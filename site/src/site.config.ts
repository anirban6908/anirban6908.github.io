export const themeColors = {
  light: '#fbfbf9',
  dark: '#0e1013',
} as const;

export const site = {
  name: 'Anirban Nandi',
  handle: 'ani',
  host: 'lab',
  description:
    'Anirban Nandi: computational scientist. Ph.D. in electrical engineering from Washington University in St. Louis, formerly a scientist at the Allen Institute for Brain Science.',
  email: 'ani.nandi989@gmail.com',
  github: 'anirban6908',
  twitter: 'anirban6908',
  linkedin: 'anirban-nandi',
  scholar: 'https://scholar.google.com/citations?user=iRq4Y8wAAAAJ&hl=en',
  orcid: '0000-0002-5794-5553',
  openalexAuthor: 'A5083458987',
  cv: '/assets/pdfs/Anirban_Nandi_CV.pdf',
  resume: '/assets/pdfs/Resume_Ani_Nandi.pdf',

  hero: {
    command: 'whoami',
    lines: [
      'Computational neuroscientist by profession, electrical engineer by training.',
      'neuron models | optimization | machine learning | control theory',
    ],
  },
};

export const social = {
  email: `mailto:${site.email}`,
  github: `https://github.com/${site.github}`,
  linkedin: `https://www.linkedin.com/in/${site.linkedin}`,
  twitter: `https://twitter.com/${site.twitter}`,
  scholar: site.scholar,
  orcid: `https://orcid.org/${site.orcid}`,
};

export const nav = [
  { label: 'research', href: '/research/' },
  { label: 'publications', href: '/publications/' },
  { label: 'blog', href: '/blog/' },
  { label: 'contact', href: '/contact/' },
];
