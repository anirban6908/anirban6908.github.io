// Fetches data that changes between deploys (GitHub activity, citation counts,
// newly indexed papers) and writes it to src/data/generated/. Every section
// falls back to the previously committed snapshot, so a flaky API never breaks
// the build.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { parse } from 'yaml';
import { site } from '../src/site.config.ts';

const root = new URL('../', import.meta.url);
const outDir = new URL('src/data/generated/', root);
const token = process.env.GITHUB_TOKEN;
const openalexKey = process.env.OPENALEX_API_KEY;

const MAX_ACTIVITY_ITEMS = 12;
const MAX_PR_LOOKUPS = 12;

async function getJSON(url, { headers = {}, method = 'GET', body } = {}) {
  const res = await fetch(url, {
    method,
    body,
    headers: { 'user-agent': `${site.github}-site-build (mailto:${site.email})`, ...headers },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return res.json();
}

async function readPrevious(name) {
  try {
    return JSON.parse(await readFile(new URL(name, outDir), 'utf8'));
  } catch {
    return {};
  }
}

async function section(name, previous, run) {
  try {
    const data = await run();
    console.log(`[fetch-data] ${name}: updated`);
    return data;
  } catch (err) {
    console.warn(`[fetch-data] ${name}: kept previous snapshot (${err.message})`);
    return previous;
  }
}

// ---------- GitHub ----------

const githubHeaders = {
  accept: 'application/vnd.github+json',
  ...(token && { authorization: `Bearer ${token}` }),
};
const gh = (path) => getJSON(`https://api.github.com${path}`, { headers: githubHeaders });

async function fetchCalendar() {
  const query = `query($login: String!) {
    user(login: $login) {
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount } }
        }
      }
    }
  }`;
  const res = await getJSON('https://api.github.com/graphql', {
    method: 'POST',
    headers: { ...githubHeaders, 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables: { login: site.github } }),
  });
  if (res.errors) throw new Error(res.errors.map((e) => e.message).join('; '));
  const cal = res.data.user.contributionsCollection.contributionCalendar;
  return {
    total: cal.totalContributions,
    weeks: cal.weeks.map((w) => w.contributionDays.map((d) => [d.date, d.contributionCount])),
  };
}

// Same data a visitor sees on the GitHub profile page; needs no token and never
// includes private contributions unless the profile setting exposes them.
async function fetchPublicCalendar() {
  const res = await fetch(`https://github.com/users/${site.github}/contributions`, {
    headers: { 'user-agent': `${site.github}-site-build` },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for contributions page`);
  const html = await res.text();

  const dates = new Map();
  for (const [tag] of html.matchAll(/<td\b[^>]*ContributionCalendar-day[^>]*>/g)) {
    const date = /\bdata-date="(\d{4}-\d{2}-\d{2})"/.exec(tag)?.[1];
    const id = /\bid="([^"]+)"/.exec(tag)?.[1];
    if (date && id) dates.set(id, date);
  }
  const counts = new Map();
  for (const m of html.matchAll(/<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
    const n = /^([\d,]+) contributions?/.exec(m[2].trim());
    counts.set(m[1], n ? Number(n[1].replace(/,/g, '')) : 0);
  }

  const days = [...dates]
    .map(([id, date]) => [date, counts.get(id) ?? 0])
    .sort((a, b) => a[0].localeCompare(b[0]));
  if (days.length < 300) throw new Error('unexpected contributions page markup');

  const weeks = [];
  let week = [];
  for (const day of days) {
    if (new Date(`${day[0]}T00:00:00Z`).getUTCDay() === 0 && week.length) {
      weeks.push(week);
      week = [];
    }
    week.push(day);
  }
  if (week.length) weeks.push(week);
  return { total: days.reduce((sum, d) => sum + d[1], 0), weeks };
}

function eventKey(e) {
  const p = e.payload;
  const ref = e.type === 'PushEvent' || e.type === 'CreateEvent' ? `${p.ref_type ?? ''}:${p.ref ?? ''}` : '';
  const number = p.pull_request?.number ?? p.number ?? p.issue?.number ?? ref;
  return `${e.type}|${e.repo.name}|${number}`;
}

async function summarizeEvents(events) {
  const groups = new Map();
  for (const e of events) {
    if (['DeleteEvent', 'MemberEvent', 'PublicEvent', 'GollumEvent'].includes(e.type)) continue;
    const type =
      e.type === 'PullRequestReviewCommentEvent' ? 'PullRequestReviewEvent' : e.type;
    const key = eventKey({ ...e, type });
    const g = groups.get(key);
    if (g) {
      g.count += 1;
      if (e.created_at > g.date) {
        g.date = e.created_at;
        g.event = e;
      }
    } else {
      groups.set(key, { type, event: e, count: 1, date: e.created_at });
    }
  }

  const prCache = new Map();
  let lookups = 0;
  async function pull(repo, number) {
    const key = `${repo}#${number}`;
    if (!prCache.has(key)) {
      if (lookups++ >= MAX_PR_LOOKUPS) return null;
      prCache.set(key, await gh(`/repos/${repo}/pulls/${number}`).catch(() => null));
    }
    return prCache.get(key);
  }

  const items = [];
  const sorted = [...groups.values()].sort((a, b) => b.date.localeCompare(a.date));
  for (const { type, event: e, count, date } of sorted) {
    if (items.length >= MAX_ACTIVITY_ITEMS) break;
    const repo = e.repo.name;
    const p = e.payload;
    const base = { date, repo, repoUrl: `https://github.com/${repo}` };

    if (type === 'PullRequestReviewEvent' || type === 'PullRequestEvent') {
      const number = p.pull_request?.number ?? p.number;
      const pr = await pull(repo, number);
      let verb = 'Reviewed';
      if (type === 'PullRequestEvent') {
        verb =
          p.action === 'opened' ? 'Opened' : pr?.merged_at ? 'Merged' : p.action === 'closed' ? 'Closed' : 'Updated';
      }
      items.push({
        ...base,
        kind: type === 'PullRequestEvent' ? 'pr' : 'review',
        text: `${verb} pull request #${number}`,
        title: pr?.title ?? null,
        url: pr?.html_url ?? `https://github.com/${repo}/pull/${number}`,
        count,
      });
    } else if (type === 'IssueCommentEvent' || type === 'IssuesEvent') {
      const isPr = Boolean(p.issue?.pull_request);
      const what = isPr ? 'pull request' : 'issue';
      items.push({
        ...base,
        kind: 'comment',
        text:
          type === 'IssuesEvent'
            ? `${p.action === 'opened' ? 'Opened' : 'Updated'} ${what} #${p.issue.number}`
            : `Commented on ${what} #${p.issue.number}`,
        title: p.issue?.title ?? null,
        url: p.issue?.html_url ?? base.repoUrl,
        count,
      });
    } else if (type === 'PushEvent') {
      const branch = (p.ref ?? '').replace('refs/heads/', '');
      items.push({
        ...base,
        kind: 'push',
        text: count > 1 ? `Pushed ${count} times to ${branch}` : `Pushed to ${branch}`,
        title: null,
        url: base.repoUrl,
        count,
      });
    } else if (type === 'CreateEvent') {
      items.push({
        ...base,
        kind: 'create',
        text: p.ref_type === 'repository' ? 'Created repository' : `Created ${p.ref_type} ${p.ref}`,
        title: null,
        url: base.repoUrl,
        count,
      });
    } else if (type === 'ForkEvent') {
      items.push({ ...base, kind: 'fork', text: 'Forked', title: null, url: base.repoUrl, count });
    } else if (type === 'WatchEvent') {
      items.push({ ...base, kind: 'star', text: 'Starred', title: null, url: base.repoUrl, count });
    } else if (type === 'ReleaseEvent') {
      items.push({
        ...base,
        kind: 'release',
        text: `Released ${p.release?.tag_name ?? ''}`.trim(),
        title: p.release?.name ?? null,
        url: p.release?.html_url ?? base.repoUrl,
        count,
      });
    }
  }
  return items;
}

async function fetchGitHub(previous) {
  const events = await gh(`/users/${site.github}/events/public?per_page=100`);

  const calendar = await (token ? fetchCalendar() : Promise.reject(new Error('no token')))
    .catch(() => fetchPublicCalendar())
    .catch((err) => {
      console.warn(`[fetch-data] contribution calendar: kept previous (${err.message})`);
      return previous.calendar ?? null;
    });

  return {
    fetchedAt: new Date().toISOString(),
    activity: await summarizeEvents(events),
    calendar,
  };
}

// ---------- Publications ----------

const normDoi = (doi) =>
  String(doi).toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, '').trim();

const normTitle = (t) =>
  String(t ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

function nameKey(name) {
  const parts = String(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z\s-]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length < 2) return parts[0] ?? '';
  return `${parts[0][0]} ${parts.at(-1)}`;
}

const openalex = (path) =>
  getJSON(
    `https://api.openalex.org${path}${path.includes('?') ? '&' : '?'}mailto=${site.email}${
      openalexKey ? `&api_key=${openalexKey}` : ''
    }`,
  );

async function crossrefCitations(doi) {
  const res = await getJSON(
    `https://api.crossref.org/works/${encodeURIComponent(doi)}?mailto=${site.email}`,
  );
  return res.message['is-referenced-by-count'] ?? null;
}

function workKind(w) {
  const sourceType = w.primary_location?.source?.type;
  if (w.type === 'conference-paper' || sourceType === 'conference') return 'conference';
  return 'journal';
}

async function discoverWorks(curated) {
  const self = nameKey(site.name);
  const knownDois = new Set(
    curated.flatMap((p) => [p.doi, p.preprint].filter(Boolean).map(normDoi)),
  );
  const knownTitles = new Set(curated.map((p) => normTitle(p.title)));
  const collaborators = new Set(
    curated.flatMap((p) => p.authors.map(nameKey)).filter((k) => k && k !== self),
  );

  const res = await openalex(
    `/works?filter=author.id:${site.openalexAuthor},type:article|preprint|review|letter|conference-paper` +
      `&per-page=100&sort=publication_date:desc` +
      `&select=id,doi,display_name,publication_year,type,primary_location,authorships,cited_by_count`,
  );

  const found = new Map();
  for (const w of res.results) {
    const title = w.display_name;
    const key = normTitle(title);
    if (!title || knownTitles.has(key)) continue;
    if (w.doi && knownDois.has(normDoi(w.doi))) continue;

    const authors = w.authorships.map((a) => a.author.display_name);
    // OpenAlex merges several people named "Anirban Nandi" into one profile, so
    // only trust a work if it shares a co-author with the curated list.
    const sharesCoauthor = authors.some((a) => collaborators.has(nameKey(a)));
    if (!sharesCoauthor) continue;

    const existing = found.get(key);
    if (existing && !(existing.type === 'preprint' && w.type !== 'preprint')) continue;
    found.set(key, {
      id: w.id.split('/').at(-1),
      type: w.type,
      kind: workKind(w),
      title,
      authors,
      venue:
        w.primary_location?.source?.display_name ?? (w.type === 'preprint' ? 'Preprint' : ''),
      year: w.publication_year,
      doi: w.doi ? normDoi(w.doi) : undefined,
      citations: w.cited_by_count,
      source: 'OpenAlex',
    });
  }
  return [...found.values()].map(({ type, ...rest }) => {
    const low = rest.venue.toLowerCase();
    const needsTag = type === 'preprint' && rest.venue && !low.includes('rxiv') && !low.includes('preprint');
    return { ...rest, venue: needsTag ? `${rest.venue} (preprint)` : rest.venue };
  });
}

async function fetchScholar(previous) {
  const curated = parse(await readFile(new URL('src/data/publications.yaml', root), 'utf8'));
  const dois = curated.filter((p) => p.doi).map((p) => normDoi(p.doi));
  const citations = { ...(previous.citations ?? {}) };

  let source = 'OpenAlex';
  let fetched = 0;
  try {
    // OpenAlex limits OR-joined filter values to 50 per request.
    for (let i = 0; i < dois.length; i += 50) {
      const batch = dois.slice(i, i + 50);
      const res = await openalex(
        `/works?filter=doi:${batch.join('|')}&per-page=100&select=doi,cited_by_count`,
      );
      for (const w of res.results) {
        if (!w.doi) continue;
        citations[normDoi(w.doi)] = w.cited_by_count;
        fetched += 1;
      }
    }
  } catch (err) {
    console.warn(`[fetch-data] OpenAlex citations failed, trying Crossref (${err.message})`);
    source = 'Crossref';
  }

  const missing = dois.filter((d) => citations[d] === undefined || source === 'Crossref');
  for (const doi of missing) {
    const count = await crossrefCitations(doi).catch(() => null);
    if (count !== null) {
      citations[doi] = count;
      fetched += 1;
    }
  }

  if (dois.length > 0 && fetched === 0) {
    throw new Error('neither OpenAlex nor Crossref returned citation counts');
  }

  const discovered = await discoverWorks(curated).catch((err) => {
    console.warn(`[fetch-data] discovery: kept previous (${err.message})`);
    return previous.discovered ?? [];
  });

  return { fetchedAt: new Date().toISOString(), source, citations, discovered };
}

// ---------- main ----------

await mkdir(outDir, { recursive: true });

const [prevGitHub, prevScholar] = await Promise.all([
  readPrevious('github.json'),
  readPrevious('scholar.json'),
]);

const [github, scholar] = await Promise.all([
  section('github', prevGitHub, () => fetchGitHub(prevGitHub)),
  section('publications', prevScholar, () => fetchScholar(prevScholar)),
]);

await writeFile(new URL('github.json', outDir), `${JSON.stringify(github, null, 2)}\n`);
await writeFile(new URL('scholar.json', outDir), `${JSON.stringify(scholar, null, 2)}\n`);
