import type { APIContext } from 'astro';
import { getPosts } from '../lib/data';

const staticPaths = [
  '/',
  '/research/',
  '/publications/',
  '/publications/journals/',
  '/publications/conferences/',
  '/publications/talks/',
  '/publications/posters/',
  '/blog/',
  '/contact/',
  '/tags/',
  '/categories/',
];

export async function GET(context: APIContext) {
  const posts = await getPosts();
  const urls = [...staticPaths, ...posts.map((p) => `/blog/${p.id}/`)]
    .map((path) => `  <url><loc>${new URL(path, context.site!).href}</loc></url>`)
    .join('\n');
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml' } });
}
