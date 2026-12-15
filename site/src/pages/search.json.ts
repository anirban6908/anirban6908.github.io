import { doiUrl, getPosts, getPublications, getPresentations } from '../lib/data';
import { site } from '../site.config';

type Doc = { type: string; title: string; url: string; text: string; meta?: string };

function plain(markdown = '') {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^\|?(?:\s*:?-+:?\s*\|)+\s*$/gm, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#*_>`|-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const pages: Doc[] = [
  {
    type: 'page',
    title: 'Research snapshot',
    url: '/research/',
    text: 'Biophysically detailed models of single neurons, all-active models, evolutionary optimization, ion channels, cell types. Networks of neuron models, chandelier cells, electron microscopy, extracellular signatures. Control theory, neurocontrol, point process generalized linear models, optimal control.',
  },
  { type: 'page', title: 'Publications', url: '/publications/', text: 'Journal articles, conference papers, talks, posters, citation counts.' },
  { type: 'page', title: 'Contact', url: '/contact/', text: 'Email, GitHub, LinkedIn, Twitter, Google Scholar, ORCID.' },
  { type: 'page', title: 'CV (PDF)', url: site.cv, text: 'Curriculum vitae, academic experience, education, publications.' },
  { type: 'page', title: 'Résumé (PDF)', url: site.resume, text: 'Résumé, industry experience, education, skills.' },
];

export async function GET() {
  const posts = await getPosts();
  const pubs = await getPublications();
  const presentations = await getPresentations();

  const docs: Doc[] = [
    ...posts.map((post) => ({
      type: 'post',
      title: post.data.title,
      url: `/blog/${post.id}/`,
      meta: post.data.tags.join(', '),
      text: `${post.data.excerpt}. ${plain(post.body)}`,
    })),
    ...pubs.map((pub) => ({
      type: pub.kind === 'conference' ? 'conference paper' : pub.kind === 'thesis' ? 'dissertation' : 'paper',
      title: pub.title,
      url: pub.doi ? doiUrl(pub.doi) : (pub.url ?? (pub.kind === 'conference' ? '/publications/conferences/' : '/publications/')),
      meta: `${pub.venue}, ${pub.year}`,
      text: pub.authors.join(', '),
    })),
    ...presentations.map((p) => ({
      type: p.kind,
      title: p.title,
      url: p.url ?? `/publications/${p.kind}s/`,
      meta: `${p.event}, ${p.date}`,
      text: p.place,
    })),
    ...pages,
  ];

  return new Response(JSON.stringify(docs), { headers: { 'Content-Type': 'application/json' } });
}
