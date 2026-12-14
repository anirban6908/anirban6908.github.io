import { defineCollection } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    slug: z.string(),
    excerpt: z.string(),
    date: z.coerce.date(),
    teaser: z.string().optional(),
    categories: z.array(z.string()).default([]),
    tags: z.array(z.string()).default([]),
  }),
});

const publications = defineCollection({
  loader: file('./src/data/publications.yaml'),
  schema: z.object({
    kind: z.enum(['journal', 'conference', 'thesis']),
    title: z.string(),
    authors: z.array(z.string()),
    venue: z.string(),
    year: z.number(),
    details: z.string().optional(),
    doi: z.string().optional(),
    url: z.string().optional(),
    preprint: z.string().optional(),
  }),
});

const presentations = defineCollection({
  loader: file('./src/data/presentations.yaml'),
  schema: z.object({
    kind: z.enum(['talk', 'poster']),
    title: z.string(),
    event: z.string(),
    place: z.string(),
    date: z.string(),
    url: z.string().optional(),
  }),
});

export const collections = { posts, publications, presentations };
