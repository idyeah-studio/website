// Update metadata in the source documents, then keep their public copies in sync.
// Run with --check to verify without writing. No browser-side code is needed.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const origin = 'https://www.idyeah.studio';
const organizationId = `${origin}/#organization`;
const personId = `${origin}/person#person`;
const websiteId = `${origin}/#website`;
const publicPages = JSON.parse(fs.readFileSync(path.join(__dirname, 'public-pages.json'), 'utf8'));
const pages = { '/': '/magazine/index.html', ...publicPages,
  '/terms': '/terms.html', '/privacy': '/privacy.html', '/a-to-z': '/a-to-z.html' };

const copy = {
  '/': {
    title: 'idyeah · Product Audit & Design Studio',
    description: 'Product audits and design, brand storytelling, and pitch decks by Vishal Mehta. Based in Cupertino, serving the Bay Area and clients remotely.',
  },
  '/inside': {
    title: 'Inside idyeah · Product Audit & Design Studio',
    description: 'Explore idyeah’s product audit and design practice, selected client work, independent products, and founder Vishal Mehta.',
  },
  '/practice': {
    title: 'Product Audits, UX, Brand & Pitch Deck Design · idyeah',
    description: 'Review your product and brand through eight lenses. Work with Vishal Mehta on apps, websites, design systems, brand identity, storytelling, and pitch decks.',
  },
  '/person': {
    title: 'Vishal Mehta · Product Designer & Founder of idyeah',
    description: 'Meet Vishal Mehta, founder of idyeah: a product designer and storyteller with twenty-five years of experience in product design, brands, and pitch decks.',
  },
  '/proof': {
    title: 'Product Audit & Design Case Studies · idyeah',
    description: 'Selected work for Mosaix, Rialty, Ionate, Liquid UI, Configuratori, and FirecrackerPR: product audits, product design, brand communication, and pitch decks.',
  },
  '/proof/mosaix': {
    title: 'Mosaix · Product Audit & Onboarding Design · idyeah',
    description: 'An audit and employee onboarding experience for Mosaix, from a new hire’s first day to the six-month journey. Explore the design, showreel, and client feedback.',
  },
  '/proof/rialty': {
    title: 'Rialty · Real Estate Product & Brand Design · idyeah',
    description: 'Web and mobile product design, brand identity, and communication for Rialty’s real estate experience. Explore the work, showreel, and founder feedback.',
  },
  '/proof/ionate': {
    title: 'Ionate MIRA · Product Design & Storytelling · idyeah',
    description: 'Product design, naming, and storytelling for MIRA, Ionate’s legacy modernization agent. Explore the product film, design work, and CEO feedback.',
  },
  '/proof/liquid-ui': {
    title: 'Liquid UI · iOS Trial & Conversion Design · idyeah',
    description: 'Trial-to-license design for Liquid UI’s iOS app, turning an SAP demo into qualified leads. Explore the showreel and the app screens.',
  },
  '/proof/configuratori': {
    title: 'Configuratori · B2B Brand & Product Experience Audit · idyeah',
    description: 'A B2B product audit for Configuratori across brand and experience. Explore the eight-lens review and why the recommendation was to realign, rather than rebuild.',
  },
  '/proof/firecracker': {
    title: 'FirecrackerPR · Sales Pitch Deck Design · idyeah',
    description: 'A sales proposal for FirecrackerPR that puts their story and evidence in focus. Explore selected slides, the showreel, and feedback from CEO Edward Yang.',
  },
  '/products/crit8': { title: 'Crit8 · Product & Website Audits · idyeah' },
  '/products/diya': { title: 'DIYA · Components & Patterns in Code · idyeah' },
};

const cases = [
  { slug: 'mosaix', client: 'Mosaix', image: '/magazine/assets/mosaix/showreel-poster.webp' },
  { slug: 'rialty', client: 'Rialty', image: '/magazine/assets/rialty/showreel-poster.webp' },
  { slug: 'ionate', client: 'Ionate', image: '/assets/idyeah/work/mira-action-poster.jpg' },
  { slug: 'liquid-ui', client: 'Liquid UI', image: '/magazine/assets/liquid-ui/showreel-poster.webp' },
  { slug: 'configuratori', client: 'Configuratori', image: '/magazine/assets/configuratori-audit-cover.webp' },
  { slug: 'firecracker', client: 'FirecrackerPR', image: '/magazine/assets/firecracker/showreel-poster.webp' },
];

const escape = value => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unescape = value => value.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
function readMeta(html, key) {
  const tag = html.match(new RegExp(`<meta\\b(?=[^>]*\\b(?:name|property)=["']${key}["'])[^>]*>`, 'i'));
  return tag ? unescape(tag[0].match(/\bcontent=(["'])(.*?)\1/i)?.[2] || '') : '';
}
function setMeta(html, key, value, property = false) {
  const pattern = new RegExp(`<meta\\b(?=[^>]*\\b(?:name|property)=["']${key}["'])[^>]*>`, 'gi');
  const tag = `<meta ${property ? 'property' : 'name'}="${key}" content="${escape(value)}">`;
  const matches = html.match(pattern) || [];
  if (matches.length > 1) throw new Error(`Duplicate metadata: ${key}`);
  return matches.length ? html.replace(pattern, () => tag) : html.replace('</head>', `${tag}\n</head>`);
}

// Questions and answers are read from the page, so the search data cannot drift from it.
function readQuestions(source) {
  const text = value => unescape(value.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
  return [...source.matchAll(/<article class="ask-item"><h3>([\s\S]*?)<\/h3><div class="ask-answer">([\s\S]*?)<\/div><\/article>/g)]
    .map(match => ({ question: text(match[1]), answer: text(match[2].replace(/<\/p><p>/g, ' ')) }));
}

function graphFor(route, title, description, source = '') {
  const url = origin + route;
  const pageId = `${url}#webpage`;
  const organization = {
    '@type': 'Organization', '@id': organizationId, name: 'idyeah', legalName: 'IDYeah Studio', alternateName: 'IDYeah Studio', url: `${origin}/`,
    description: 'Product Audit & Design Studio led by Vishal Mehta. Based in Cupertino, California, serving the San Francisco Bay Area and clients remotely.',
    logo: `${origin}/magazine/assets/wordmark-dark-flat.svg`,
    email: 'vishal@idyeah.studio', founder: { '@id': personId },
    address: { '@type': 'PostalAddress', addressLocality: 'Cupertino', addressRegion: 'California', addressCountry: 'US' },
    areaServed: { '@type': 'Place', name: 'San Francisco Bay Area' },
    sameAs: ['https://x.com/idyeahstudio', 'https://github.com/idyeah-studio', 'https://idyeah.gumroad.com/', 'https://www.linkedin.com/company/idyeah-studio', 'https://www.crunchbase.com/organization/idyeah'],
    brand: [
      { '@type': 'Brand', name: 'Crit8', url: 'https://crit8.ai/' },
      { '@type': 'Brand', name: 'DIYA', url: 'https://diya13.ai/', sameAs: ['https://github.com/idyeah-studio/diya', 'https://www.npmjs.com/package/create-diya'] },
    ],
  };
  const person = {
    '@type': 'Person', '@id': personId, name: 'Vishal Mehta', url: `${origin}/person`,
    jobTitle: 'Product designer and storyteller', worksFor: { '@id': organizationId },
    image: `${origin}/magazine/assets/vishal-seated.webp`,
    sameAs: ['https://www.linkedin.com/in/vishalme/', 'https://topmate.io/vishal_idyeah', 'https://www.medium.com/@vishalme', 'https://www.instagram.com/vishal.captures'],
  };
  const website = {
    '@type': 'WebSite', '@id': websiteId, name: 'idyeah', url: `${origin}/`,
    publisher: { '@id': organizationId }, inLanguage: 'en',
  };
  const page = {
    '@type': 'WebPage', '@id': pageId, url, name: title, description,
    isPartOf: { '@id': websiteId }, publisher: { '@id': organizationId }, inLanguage: 'en',
  };
  const graph = [organization, person, website, page];
  if (route === '/') page.about = { '@id': organizationId };
  if (route === '/person') {
    page['@type'] = 'ProfilePage';
    page.mainEntity = { '@id': personId };
    graph.push({
      '@type': 'Book', '@id': `${url}#design-ai-alchemy`, name: 'Design AI Alchemy',
      author: { '@id': personId }, url: 'https://idyeah.gumroad.com/l/design-ai-alchemy',
    });
  }
  if (route === '/practice') {
    const catalogId = `${url}#services`;
    // Names, prices and timings mirror the visible Practice page and Readers Ask.
    const offer = (name, serviceType, serviceDescription, price, from = false) => ({
      '@type': 'Offer', priceCurrency: 'USD',
      ...(from ? { priceSpecification: { '@type': 'PriceSpecification', minPrice: price, priceCurrency: 'USD' } } : { price }),
      itemOffered: {
        '@type': 'Service', '@id': `${url}#${name.toLowerCase().replace(/ /g, '-')}`,
        name, description: serviceDescription, serviceType,
        provider: { '@id': organizationId }, url,
      },
    });
    graph.push({
      '@type': 'OfferCatalog', '@id': catalogId, name: 'Audit and Design',
      itemListElement: [
        offer('Product audit', 'Product and brand audit', 'Your product or app reviewed through eight lenses: UX, Visual, Copy, Brand, Marketing, Industry, Buyer, and Investor. A written report in 2 to 3 days.', 950),
        offer('Brand audit', 'Product and brand audit', 'Your product, website, deck and social presence reviewed through the same eight lenses. A written report in 5 to 7 days.', 1500),
        offer('Product design', 'Product design', 'Up to 8 screens for an app or website, designed in code, in 1 to 2 weeks.', 2500, true),
        offer('Design system', 'Product design', 'The reusable colours, type and components your developers build from, added to a product design project.', 1500),
        offer('Pitch deck design', 'Pitch deck design and storytelling', 'Up to 15 slides, with the story and the design, in 3 to 5 days.', 1400),
        offer('Brand design', 'Brand identity design', 'Product, web, deck and social presence designed as one identity, in 3 to 4 weeks.', 6000, true),
      ],
    });
    organization.hasOfferCatalog = { '@id': catalogId };
    page.mainEntity = { '@id': catalogId };
  }
  if (route === '/products/crit8') {
    const softwareId = `${url}#software`;
    page.mainEntity = { '@id': softwareId };
    graph.push({
      '@type': 'SoftwareApplication', '@id': softwareId, name: 'Crit8', url: 'https://crit8.ai/',
      applicationCategory: 'BusinessApplication', operatingSystem: 'Web',
      description: 'An AI audit tool for products and websites. Add a URL or screenshots, choose a quick read or a full audit, and get findings ranked by severity through eight lenses: UX, Visual, Copy, Brand, Marketing, Industry, Buyer, and Investor.',
      author: { '@id': personId }, publisher: { '@id': organizationId }, mainEntityOfPage: { '@id': pageId },
    });
  }
  if (route === '/products/diya') {
    const codeId = `${url}#software`;
    page.mainEntity = { '@id': codeId };
    graph.push({
      '@type': 'SoftwareSourceCode', '@id': codeId, name: 'DIYA', url: 'https://diya13.ai/',
      description: 'A free library for building React apps: 40+ components and patterns, and 30+ screens. MIT licensed, so the code is yours to own and change.',
      codeRepository: 'https://github.com/idyeah-studio/diya', license: 'https://opensource.org/licenses/MIT',
      runtimePlatform: 'React 18.3 and 19', isAccessibleForFree: true,
      sameAs: ['https://www.npmjs.com/package/create-diya'],
      author: { '@id': personId }, publisher: { '@id': organizationId }, mainEntityOfPage: { '@id': pageId },
    });
  }
  if (route === '/proof') {
    page['@type'] = 'CollectionPage';
    const listId = `${url}#cases`;
    page.mainEntity = { '@id': listId };
    graph.push({ '@type': 'ItemList', '@id': listId, name: 'Selected client work', numberOfItems: cases.length,
      itemListElement: cases.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.client, url: `${origin}/proof/${item.slug}` })),
    });
  }
  if (route === '/readers-ask') {
    page['@type'] = 'FAQPage';
    page.mainEntity = readQuestions(source).map(item => ({
      '@type': 'Question', name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    }));
  }
  const project = cases.find(item => route === `/proof/${item.slug}`);
  if (project) {
    const workId = `${url}#case-study`;
    page.mainEntity = { '@id': workId };
    graph.push({
      '@type': 'CreativeWork', '@id': workId, name: title.replace(/ · idyeah$/, ''), url, description,
      genre: 'Design case study', author: { '@id': personId }, publisher: { '@id': organizationId },
      about: { '@type': 'Organization', name: project.client },
      mainEntityOfPage: { '@id': pageId },
      ...(project.image ? { image: origin + project.image } : {}),
    });
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

function render(route, source) {
  let html = source;
  const values = copy[route] || {};
  const title = values.title || unescape(source.match(/<title>([\s\S]*?)<\/title>/i)[1]);
  const description = values.description || readMeta(source, 'description');
  if (!description) throw new Error(`Missing description: ${route}`);
  html = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escape(title)}</title>`);
  // Every public page identifies its clean URL, rather than a legacy redirect.
  const canonical = /<link\b(?=[^>]*\brel=["']canonical["'])[^>]*>/gi;
  if ((html.match(canonical) || []).length !== 1) throw new Error(`Expected one canonical URL: ${route}`);
  html = html.replace(canonical, () => `<link rel="canonical" href="${origin + route}">`);
  const shareTitle = route === '/' ? readMeta(source, 'og:title') : values.title || readMeta(source, 'og:title') || title;
  const shareDescription = values.description || readMeta(source, 'og:description') || description;
  const image = readMeta(source, 'og:image') || `${origin}/magazine/assets/social-cover.jpg`;
  const imageAlt = image.endsWith('/social-cover.jpg') ? 'idyeah magazine cover, designed by Vishal Mehta' : readMeta(source, 'og:image:alt');
  html = setMeta(html, 'description', description);
  for (const [key, value] of Object.entries({ 'og:title': shareTitle, 'og:description': shareDescription, 'og:url': origin + route,
    'og:image': image, 'og:image:alt': imageAlt || title })) html = setMeta(html, key, value, true);
  if (!readMeta(html, 'og:type')) html = setMeta(html, 'og:type', 'website', true);
  for (const [key, value] of Object.entries({ 'twitter:card': 'summary_large_image', 'twitter:title': shareTitle,
    'twitter:description': shareDescription, 'twitter:image': image, 'twitter:image:alt': imageAlt || title })) html = setMeta(html, key, value);
  // A single static graph is available on the initial response, without JS execution.
  const graph = JSON.stringify(graphFor(route, title, description, source), null, 2).replace(/</g, '\\u003c');
  const script = `<script id="idyeah-search-metadata" type="application/ld+json">\n${graph}\n</script>`;
  const pattern = /<script id="idyeah-search-metadata" type="application\/ld\+json">[\s\S]*?<\/script>/;
  html = pattern.test(html) ? html.replace(pattern, () => script) : html.replace('</head>', `${script}\n</head>`);
  return html;
}

function run(check = false) {
  const stale = [];
  for (const [route, source] of Object.entries(pages)) {
    const file = path.join(root, source);
    const original = fs.readFileSync(file, 'utf8');
    const updated = render(route, original);
    const outputs = new Set([file, path.join(root, route === '/' ? 'index.html' : `${route}.html`)]);
    for (const output of outputs) {
      if (fs.readFileSync(output, 'utf8') === updated) continue;
      stale.push(path.relative(root, output));
      if (!check) fs.writeFileSync(output, updated);
    }
  }
  if (check && stale.length) throw new Error(`Metadata or public copies are out of sync:\n${stale.join('\n')}`);
  return stale;
}

module.exports = { origin, pages, cases, render, graphFor, run };
if (require.main === module) {
  const check = process.argv.includes('--check');
  const files = run(check);
  console.log(check ? 'Search metadata and public copies are in sync.' : `Updated metadata in ${files.length} source/public files.`);
}
