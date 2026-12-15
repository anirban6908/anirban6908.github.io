import { getCollection } from 'astro:content';
import githubJson from '../data/generated/github.json';
import scholarJson from '../data/generated/scholar.json';
import { site } from '../site.config';

export type Activity = {
  date: string;
  repo: string;
  repoUrl: string;
  kind: string;
  text: string;
  title: string | null;
  url: string;
  count: number;
};

export type GitHubData = {
  fetchedAt?: string;
  activity?: Activity[];
  calendar?: { total: number; weeks: [string, number][][] } | null;
};

export type Pub = {
  id: string;
  kind: 'journal' | 'conference' | 'thesis';
  title: string;
  authors: string[];
  venue: string;
  year: number;
  details?: string;
  doi?: string;
  url?: string;
  preprint?: string;
  citations?: number;
  discovered?: boolean;
};

type ScholarData = {
  fetchedAt?: string;
  source?: string;
  citations?: Record<string, number>;
  discovered?: Omit<Pub, 'discovered'>[];
};

export const github = githubJson as GitHubData;
export const scholar = scholarJson as ScholarData;

export const normDoi = (doi: string) =>
  doi.toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, '').trim();

export const doiUrl = (doi: string) => `https://doi.org/${doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').trim()}`;

export const termSlug = (term: string) =>
  term.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export async function getPublications(): Promise<Pub[]> {
  const citations = scholar.citations ?? {};
  const curated: Pub[] = (await getCollection('publications')).map((entry) => ({
    id: entry.id,
    ...entry.data,
    citations: entry.data.doi ? citations[normDoi(entry.data.doi)] : undefined,
  }));
  const discovered: Pub[] = (scholar.discovered ?? []).map((p) => ({ ...p, discovered: true }));
  return [...curated, ...discovered].sort(
    (a, b) => b.year - a.year || (b.citations ?? -1) - (a.citations ?? -1) || a.title.localeCompare(b.title),
  );
}

export function citationStats(pubs: Pub[]) {
  const counts = pubs
    .map((p) => p.citations)
    .filter((c): c is number => typeof c === 'number')
    .sort((a, b) => b - a);
  const total = counts.reduce((sum, c) => sum + c, 0);
  const hIndex = counts.filter((c, i) => c >= i + 1).length;
  return { total, hIndex, papers: counts.length };
}

export async function getPosts() {
  return (await getCollection('posts')).sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

// Presentation dates are written as "Month YYYY".
const monthKey = (date: string) => {
  const [month = '', year = '0'] = date.trim().split(/\s+/);
  return Number(year) * 12 + Math.max(0, MONTHS.indexOf(month.toLowerCase()));
};

export async function getPresentations() {
  return (await getCollection('presentations'))
    .map((e) => ({ id: e.id, ...e.data }))
    .sort((a, b) => monthKey(b.date) - monthKey(a.date));
}

export type PubSection = 'journals' | 'conferences' | 'talks' | 'posters';

export function formatDate(d: Date | string, opts: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' }) {
  return new Date(d).toLocaleDateString('en-US', { timeZone: 'UTC', ...opts });
}

export type AuthorToken = { name: string; me: boolean } | { gap: true };

export function authorTokens(authors: string[], me = site.name, max = 10): AuthorToken[] {
  const tokens = authors.map((name) => ({ name, me: name === me }));
  if (tokens.length <= max) return tokens;
  const mine = tokens.findIndex((t) => t.me);
  const keep = new Set([0, 1, 2, tokens.length - 1, mine].filter((i) => i >= 0));
  const out: AuthorToken[] = [];
  tokens.forEach((t, i) => {
    if (keep.has(i)) out.push(t);
    else if (!('gap' in (out.at(-1) ?? {}))) out.push({ gap: true });
  });
  return out;
}
