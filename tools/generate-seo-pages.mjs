import fs from 'node:fs';
import path from 'node:path';
import { buildPageHtml, breadcrumbLabel } from './tour-page-template.mjs';

const root = process.cwd();
const siteUrl = 'https://tur-vkazan.ru';
const lastmod = '2026-06-02';

const messengerMax = 'https://max.ru/u/f9LHodD0cOKJokuphL6-wttt-3MMWtmwtz7QzxmG40DavcEPDlAozcb2nC4';
const messengerTelegram = 'https://t.me/ilnarhh';

const HAND_MAINTAINED_SLUGS = new Set(['obzornaya-kazan']);
const toursJsonPath = path.join(root, 'data', 'tours.json');

function absoluteUrl(value) {
  if (String(value || '').startsWith('http')) return value;
  return `${siteUrl}/${String(value || '').replace(/^\/+/, '')}`;
}

function priceNumber(price) {
  const value = String(price || '').replace(/[^\d]/g, '');
  return value || undefined;
}

function buildTouristTripSchema(page) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'TouristTrip',
    name: page.h1,
    description: page.description,
    url: `${siteUrl}${page.canonical}`,
    image: absoluteUrl(page.heroImage),
    touristType: ['семьи', 'пары', 'небольшие группы'],
    itinerary: {
      '@type': 'ItemList',
      itemListElement: page.route.map((name, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name,
      })),
    },
    provider: {
      '@type': 'LocalBusiness',
      name: 'Тур в Казань',
      url: siteUrl,
      telephone: '+79655885887',
      areaServed: 'Казань и Республика Татарстан',
    },
  };

  const offerPrice = priceNumber(page.price);
  if (offerPrice) {
    schema.offers = {
      '@type': 'Offer',
      price: offerPrice,
      priceCurrency: 'RUB',
      availability: 'https://schema.org/InStock',
    };
  }

  return schema;
}

function buildFaqSchema(page) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: page.faq.map(([question, answer]) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: answer },
    })),
  };
}

function buildBreadcrumbSchema(page) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Главная', item: `${siteUrl}/` },
      {
        '@type': 'ListItem',
        position: 2,
        name: breadcrumbLabel(page),
        item: `${siteUrl}${page.canonical}`,
      },
    ],
  };
}

function pageHtml(page, allPages) {
  return buildPageHtml(page, {
    siteUrl,
    messengerMax,
    messengerTelegram,
    buildTouristTripSchema,
    buildFaqSchema,
    buildBreadcrumbSchema,
    allPages,
  });
}

function shouldGeneratePage(page) {
  if (!page?.slug) return false;
  if (HAND_MAINTAINED_SLUGS.has(page.slug)) return false;
  if (page.generatePage === false) return false;
  if (page.routeType === 'walking' && page.generatePage !== true) return false;
  return true;
}

function loadTours() {
  if (!fs.existsSync(toursJsonPath)) {
    throw new Error('data/tours.json не найден');
  }
  return JSON.parse(fs.readFileSync(toursJsonPath, 'utf8'));
}

function writePages(pages) {
  const vanPages = pages.filter(shouldGeneratePage);
  for (const page of vanPages) {
    const dir = path.join(root, page.slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), pageHtml(page, vanPages), 'utf8');
  }
  return vanPages.length;
}

function updateSitemap(pages) {
  const urls = [
    { loc: `${siteUrl}/`, priority: '1.0', changefreq: 'weekly' },
    { loc: `${siteUrl}/obzornaya-kazan`, priority: '0.9', changefreq: 'weekly' },
    ...pages.filter(shouldGeneratePage).map((page) => ({
      loc: `${siteUrl}${page.canonical}`,
      priority: '0.8',
      changefreq: 'weekly',
    })),
    { loc: `${siteUrl}/personal-data-policy.html`, priority: '0.3', changefreq: 'yearly' },
    { loc: `${siteUrl}/blog/`, priority: '0.6', changefreq: 'weekly' },
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (item) => `  <url>
    <loc>${item.loc}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${item.changefreq}</changefreq>
    <priority>${item.priority}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>
`;

  fs.writeFileSync(path.join(root, 'sitemap.xml'), xml, 'utf8');
}

const pagesToGenerate = loadTours();
const generatedCount = writePages(pagesToGenerate);
updateSitemap(pagesToGenerate);

console.log(`Generated ${generatedCount} SEO pages (obzornaya hand-maintained), sitemap updated.`);
