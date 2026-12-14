import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';

export default defineConfig({
  site: 'https://anirban6908.github.io',
  // Astro 7 defaults to JSX whitespace rules, which drops the space between inline elements.
  compressHTML: true,
  integrations: [mdx()],
  markdown: {
    shikiConfig: { theme: 'css-variables' },
  },
});
