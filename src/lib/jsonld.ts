import type { Product, ProductCopy } from './content';

export const SITE = 'https://dapplebyte.com';
export const ORG_ID = `${SITE}/#org`;
export const WEBSITE_ID = `${SITE}/#website`;

/**
 * Profiles that are the studio itself, so search engines can tie them to this site as one entity.
 * Add the Google Play developer page, the YouTube channel and the Wikidata item once they exist.
 */
const ORG_SAME_AS = [
  'https://play.google.com/store/apps/developer?id=DappleByte',
  'https://github.com/dapplebyte',
  'https://t.me/dapplebyte',
];

export function organization() {
  return {
    '@type': 'Organization',
    '@id': ORG_ID,
    name: 'DappleByte',
    url: SITE,
    logo: `${SITE}/favicon.svg`,
    email: 'hello@dapplebyte.com',
    sameAs: ORG_SAME_AS,
  };
}

export function website(lang: string) {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    url: SITE,
    name: 'DappleByte',
    inLanguage: lang,
    publisher: { '@id': ORG_ID },
  };
}

export function webPage(url: string, name: string, description: string, lang: string, dateModified?: string) {
  return {
    '@type': 'WebPage',
    '@id': url,
    url,
    name,
    description,
    inLanguage: lang,
    isPartOf: { '@id': WEBSITE_ID },
    publisher: { '@id': ORG_ID },
    ...(dateModified ? { dateModified } : {}),
  };
}

/**
 * `featureSectionIds`: the product's features.json `sectionId`s, in order. Each feature contributes its
 * bullets, or its first paragraph when it has none.
 */
export function softwareApplication(product: Product, copy: ProductCopy, langs: string[], screenshotUrls: string[], full = true, featureSectionIds: string[] = []) {
  const id = `${SITE}/${product.slug}/#app`;
  if (!full) return { '@type': 'SoftwareApplication', '@id': id };
  const latest = product.versions.at(-1);
  const features = featureSectionIds
    .map((sid) => copy.sections.find((s) => s.id === sid))
    .flatMap((s) => (!s ? [] : s.bullets.length ? s.bullets : s.paragraphs.slice(0, 1)));
  return {
    '@type': 'SoftwareApplication',
    '@id': id,
    name: product.name,
    url: `${SITE}/${product.slug}/`,
    description: copy.tagline,
    applicationCategory: product.category,
    operatingSystem: product.minOs ? `${product.minOs} or later` : product.platform,
    ...(latest ? { softwareVersion: latest.name } : {}),
    ...(product.firstReleased ? { datePublished: product.firstReleased } : {}),
    ...(copy.requires ? { softwareRequirements: copy.requires } : {}),
    ...(features.length ? { featureList: features } : {}),
    screenshot: screenshotUrls,
    inLanguage: langs,
    ...(product.playUrl ? { installUrl: product.playUrl, downloadUrl: product.playUrl } : {}),
    ...(product.playUrl && product.installPrice !== undefined
      ? { offers: { '@type': 'Offer', price: product.installPrice, priceCurrency: 'USD', url: product.playUrl, availability: 'https://schema.org/InStock' } }
      : {}),
    ...(appSameAs(product).length ? { sameAs: appSameAs(product) } : {}),
    ...(product.sourceUrl ? { codeRepository: product.sourceUrl } : {}),
    ...(product.sourceLicense ? { license: licenseUrl(product.sourceLicense) } : {}),
    publisher: { '@id': ORG_ID },
    author: { '@id': ORG_ID },
  };
}

/** The product's own pages elsewhere: its Google Play listing and its YouTube playlist. */
function appSameAs(product: Product) {
  return [
    ...(product.playUrl ? [product.playUrl] : []),
    ...(product.youtubePlaylist ? [`https://www.youtube.com/playlist?list=${product.youtubePlaylist}`] : []),
  ];
}

function licenseUrl(license: string) {
  return license === 'AGPL-3.0' ? 'https://www.gnu.org/licenses/agpl-3.0.html' : license;
}

export function faqPage(url: string, entries: { q: string; a: string[] }[], lang: string) {
  return {
    '@type': 'FAQPage',
    '@id': `${url}#faq`,
    url,
    inLanguage: lang,
    mainEntity: entries.map((e) => ({
      '@type': 'Question',
      name: e.q,
      acceptedAnswer: { '@type': 'Answer', text: e.a.join('\n\n') },
    })),
  };
}

export function breadcrumbs(items: { name: string; url: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, item: item.url })),
  };
}

/** Timezone the studio publishes from; used when a video only records the upload day. */
const UPLOAD_TZ_OFFSET = '+08:00';

/**
 * Google's VideoObject guidelines want `uploadDate` as a full ISO 8601 datetime with a timezone
 * (Search Console flags a bare date as "missing timezone" / "invalid datetime"). Accept either a
 * bare `YYYY-MM-DD` (expanded to local midnight) or an already complete datetime with offset.
 */
export function uploadDateTime(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return `${value}T00:00:00${UPLOAD_TZ_OFFSET}`;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/.test(value)) return value;
  throw new Error(`uploadDate "${value}" must be YYYY-MM-DD or an ISO 8601 datetime with timezone`);
}

export function videoObject(v: { name: string; description: string; youtubeId: string; uploadDate: string; duration: string }) {
  return {
    '@type': 'VideoObject',
    name: v.name,
    description: v.description,
    thumbnailUrl: `https://i.ytimg.com/vi/${v.youtubeId}/hqdefault.jpg`,
    uploadDate: uploadDateTime(v.uploadDate),
    duration: v.duration,
    embedUrl: `https://www.youtube-nocookie.com/embed/${v.youtubeId}`,
    contentUrl: `https://www.youtube.com/watch?v=${v.youtubeId}`,
  };
}

export function graph(...nodes: object[]) {
  return { '@context': 'https://schema.org', '@graph': nodes };
}
