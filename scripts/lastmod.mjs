// Sitemap `lastmod` for every page: the newest git commit date among the source files that
// actually feed that page (its content JSON, its page template, the preset or rule library it
// lists). Layout and CSS changes don't count, so the date only moves when the page's content does.
//
// A restyle has to edit the page templates too. Such a commit carries the trailer `Lastmod: skip`
// in its message and is left out here, so a change of looks does not date every page as updated.
//
// Needs the git history: CI checks out with `fetch-depth: 0`. In a shallow or missing history the
// map is empty and pages get no `lastmod`, which is better than a wrong one.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const PAGES = 'src/pages/[...lang]';

/** path → newest commit date (ISO 8601) that touched it. */
function commitDates() {
  const out = new Map();
  let log = '';
  try {
    log = execFileSync('git', ['log', '--format=%x00%cI', '--name-only', '--no-renames', '--invert-grep', '--grep=^Lastmod: skip$', 'HEAD'], {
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
    case 'guides':
      return [`src/content/guides/${slug}/${locale}.json`, tpl(sub ? 'guides/[guide].astro' : 'guides/index.astro')];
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
    case 'presets': {
      // Ready-made automations (src/lib/automations.ts) or a game preset library (src/lib/games.ts).
      const automations = `src/content/automations/${slug}.json`;
      if (existsSync(automations)) {
        if (sub)
          return [
            automations,
            'src/content/automation-applets.json',
            'src/content/automation-capabilities.json',
            tpl('presets/[slug].astro'),
            'src/components/AutomationPresetPage.astro',
          ];
        return [automations, tpl('presets.astro'), 'src/components/AutomationsHub.astro'];
      }
      if (sub) return [...gamePageSources(slug, sub, tpl('presets/[slug].astro'), locale), 'src/components/GamePresetPage.astro'];
      return [
        `public/${slug}/presets/v1/latest.json`,
        'src/content/games.json',
        `src/content/game-facts/${slug}/_catalog.json`,
        tpl('presets.astro'),
        'src/components/PresetLibraryHub.astro',
      ];
    }
    case 'controllers': {
      const facts = `src/content/controller-facts/${slug}.json`;
      return sub ? [facts, tpl('controllers/[controller].astro')] : [facts, tpl('controllers.astro')];
    }
    case 'rules':
      return [`public/${slug}/rules/v1/`, tpl('rules.astro')];
    default:
      return [];
  }
}

const versionKey = (v) => v.split('.').map(Number);
const byVersion = (a, b) => {
  const pa = versionKey(a);
  const pb = versionKey(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
};

/**
 * A game page (`/<slug>/presets/<game slug>/`, see src/lib/games.ts): its facts file, the name tables, the template,
 * the language file (keyboard and mouse pages only),
 * and the manifest of the oldest library version still online whose files for that game match the current ones.
 * A library release that leaves the game unchanged doesn't move the date.
 */
function gamePageSources(slug, gameSlug, template, locale) {
  const out = ['src/content/games.json', 'src/content/game-roles.json', template];
  let games = {};
  try {
    games = JSON.parse(readFileSync('src/content/games.json', 'utf8')).games ?? {};
  } catch {
    return out;
  }
  const gameId = Object.keys(games).find((id) => games[id].slug === gameSlug);
  if (!gameId) return out;
  out.push(`src/content/game-facts/${slug}/${gameId}.json`);
  const root = `public/${slug}/presets/v1`;
  if (!existsSync(`${root}/latest.json`)) return out;
  const latest = JSON.parse(readFileSync(`${root}/latest.json`, 'utf8')).version;
  const schemes = `${root}/${latest}/games/${gameId}/schemes`;
  if (existsSync(schemes) && readdirSync(schemes).some((f) => 'bindings' in JSON.parse(readFileSync(`${schemes}/${f}`, 'utf8'))))
    out.push(`src/content/game-pages/${locale}.json`);
  const files = (v) =>
    JSON.parse(readFileSync(`${root}/${v}/manifest.json`, 'utf8'))
      .files.filter((f) => f.path.startsWith(`games/${gameId}/`))
      .map((f) => `${f.path}:${f.sha256}`)
      .sort()
      .join('\n');
  const current = files(latest);
  const stable = readdirSync(root)
    .filter((v) => /^\d+(\.\d+){1,5}$/.test(v) && existsSync(`${root}/${v}/manifest.json`) && byVersion(v, latest) <= 0)
    .sort(byVersion)
    .find((v) => files(v) === current);
  out.push(`${root}/${stable ?? latest}/manifest.json`);
  return out;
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
