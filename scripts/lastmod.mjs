// Sitemap `lastmod` for every page: the newest git commit date among the source files that
// actually feed that page (its content JSON, its page template, the preset or rule library it
// lists). Layout and CSS changes don't count, so the date only moves when the page's content does.
//
// Needs the git history: CI checks out with `fetch-depth: 0`. In a shallow or missing history the
// map is empty and pages get no `lastmod`, which is better than a wrong one.
import { execFileSync } from 'node:child_process';

const PAGES = 'src/pages/[...lang]';

/** path → newest commit date (ISO 8601) that touched it. */
function commitDates() {
  const out = new Map();
  let log = '';
  try {
    log = execFileSync('git', ['log', '--format=%x00%cI', '--name-only', '--no-renames', 'HEAD'], {
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return out;
  }
  for (const block of log.split('\0')) {
    const [date, ...files] = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!date) continue;
    // `git log` is newest first: keep the first date seen for each file.
    for (const f of files) if (!out.has(f)) out.set(f, date);
  }
  return out;
}

/** Same as commitDates() but for every file under a directory prefix. */
function newestUnder(dates, prefix) {
  let best;
  for (const [file, date] of dates) if (file.startsWith(prefix) && (!best || date > best)) best = date;
  return best;
}

/**
 * Source files of one page. `rest` is the path after the locale prefix, e.g. `/gamepad-pro/faq/setup/`.
 * Returns plain files and `dir/` prefixes (presets and rules libraries).
 */
function sources(rest, locale) {
  const i18n = `src/i18n/${locale}.json`;
  if (rest === '/') return [i18n, 'src/content/products/', `${PAGES}/index.astro`];
  if (rest === '/about/') return [i18n, `${PAGES}/about.astro`];
  if (rest === '/privacy/') return ['src/pages/privacy.astro'];

  const [slug, page = '', sub = ''] = rest.split('/').filter(Boolean);
  const product = `src/content/products/${slug}.json`;
  const copy = `src/content/product-copy/${slug}/${locale}.json`;
  const faq = `src/content/faq/${slug}/${locale}.json`;
  const tpl = (name) => `${PAGES}/[product]/${name}`;
  switch (page) {
    case '':
      return [product, copy, faq, `src/content/features/${slug}.json`, tpl('index.astro')];
    case 'features':
      return [copy, `src/content/features/${slug}.json`, tpl(sub ? 'features/[feature].astro' : 'features/index.astro')];
    case 'faq':
      return [faq, tpl(sub ? 'faq/[section].astro' : 'faq/index.astro')];
    case 'changelog':
      return [product, `src/content/changelog/${slug}/${locale}.json`, tpl('changelog.astro')];
    case 'privacy':
      return [`src/content/privacy/${slug}/${locale}.json`, tpl('privacy.astro')];
    case 'support':
    case 'press':
      return [product, copy, i18n, tpl(`${page}.astro`)];
    case 'videos':
      return [`src/content/videos/${slug}.json`, i18n, tpl('videos.astro')];
    case 'compare':
    case 'vs':
      return [`src/content/compare/${slug}.json`, i18n, tpl(page === 'vs' ? 'vs/[competitor].astro' : 'compare.astro')];
    case 'presets':
      return [`public/${slug}/presets/v1/latest.json`, tpl('presets.astro')];
    case 'rules':
      return [`public/${slug}/rules/v1/`, tpl('rules.astro')];
    default:
      return [];
  }
}

/**
 * Returns `lastmodFor(url)`: the page's lastmod as an ISO 8601 string, or undefined when none of
 * its sources is in the git history.
 * `localeSlugs`: every locale slug; the default one (`en`) has no URL prefix.
 */
export function createLastmod(localeSlugs, defaultLocale = 'en') {
  const dates = commitDates();
  const prefixed = localeSlugs.filter((s) => s !== defaultLocale);
  const prefix = new RegExp(`^/(${prefixed.join('|')})(?=/)`);
  return (url) => {
    const path = new URL(url).pathname;
    const m = path.match(prefix);
    const locale = m ? m[1] : defaultLocale;
    const rest = m ? path.slice(m[0].length) : path;
    let best;
    for (const src of sources(rest, locale)) {
      const date = src.endsWith('/') ? newestUnder(dates, src) : dates.get(src);
      if (date && (!best || date > best)) best = date;
    }
    return best;
  };
}
