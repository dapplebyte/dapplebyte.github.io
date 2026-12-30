// Language files of the Wasdo game pages (src/content/game-pages/<locale>.json): loading and checks.
// Used by the build (src/lib/games.ts) and by scripts/check-game-pages.mjs, so both apply the same rules.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const GAME_PAGES_DIR = 'src/content/game-pages';
/** The product with keyboard and mouse presets. */
const PRODUCT = 'wasdo';
/** Every plural must have the forms its language needs for 2 to this many layouts. */
const MAX_LAYOUTS = 10;
const CATEGORIES = ['zero', 'one', 'two', 'few', 'many', 'other'];

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
/** `{ "few": "…", "many": "…" }`: only plural category names as keys. */
export const isPlural = (v) => isObject(v) && Object.keys(v).length > 0 && Object.keys(v).every((k) => CATEGORIES.includes(k));

/** `a.b.c` → string or plural object. Array items get their index as key. */
function flatten(value, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(value)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (key === '$comment') continue;
    if (v && typeof v === 'object' && !isPlural(v)) flatten(v, key, out);
    else out[key] = v;
  }
  return out;
}

const names = (s) => [...new Set(s.match(/\{[^{}]*\}/g) ?? [])].sort();
const LINK = /^[^<>]*<a>[^<>]+<\/a>[^<>]*$/;

/** Problems of one string against its English source. `optional`: placeholders this one may leave out. */
function textProblems(en, text, optional = []) {
  if (typeof text !== 'string') return ['must be a string'];
  if (!text.trim()) return ['is empty'];
  const out = [];
  if (text !== text.trim()) out.push('starts or ends with a space');
  const want = names(en);
  const have = names(text);
  const missing = want.filter((n) => !have.includes(n) && !optional.includes(n));
  const unknown = have.filter((n) => !want.includes(n));
  if (missing.length) out.push(`lacks ${missing.join(', ')}`);
  if (unknown.length) out.push(`has unknown ${unknown.join(', ')}`);
  if (/[{}]/.test(text.replace(/\{[^{}]*\}/g, ''))) out.push('has an unpaired { or }');
  if (en.includes('<a>') ? !LINK.test(text) : /[<>]/.test(text)) out.push(en.includes('<a>') ? 'needs exactly one <a>…</a>' : 'has a stray < or >');
  return out;
}

/** Plural category → the numbers of layouts it covers in this language. */
function neededForms(lang) {
  const rules = new Intl.PluralRules(lang);
  const out = new Map();
  for (let n = 2; n <= MAX_LAYOUTS; n++) out.set(rules.select(n), [...(out.get(rules.select(n)) ?? []), n]);
  return out;
}

function pluralProblems(en, value, lang) {
  const needed = neededForms(lang);
  const wanted = [...needed.keys()].join(', ');
  if (!isPlural(value)) return [`must be an object with these plural forms: ${wanted}`];
  const out = [];
  const missing = [...needed.keys()].filter((c) => !(c in value));
  if (missing.length) out.push(`lacks plural form ${missing.join(', ')} (${lang} needs: ${wanted})`);
  const known = new Intl.PluralRules(lang).resolvedOptions().pluralCategories;
  const source = Object.values(en)[0];
  for (const [form, text] of Object.entries(value)) {
    if (!known.includes(form)) {
      out.push(`has plural form ${form}, which ${lang} doesn't use`);
      continue;
    }
    // A form that stands for one number only (Arabic "two") may say it in words.
    const optional = needed.get(form)?.length === 1 ? ['{n}'] : [];
    out.push(...textProblems(source, text, optional).map((p) => `${form}: ${p}`));
  }
  return out;
}

/** Words about games (names from the preset library), as opposed to the page's own sentences and key names. */
const isGameWord = (key) => /^(actions|scenes|games)\./.test(key);

/**
 * Every action, scene name and public note the published presets put on a page, with its English source:
 * game id → `{ name, slug, words: [{ kind, id, source }], notes }`.
 */
function gameNeeds(root) {
  const read = (file) => JSON.parse(readFileSync(join(root, file), 'utf8'));
  const library = `public/${PRODUCT}/presets/v1`;
  const dir = `${library}/${read(`${library}/latest.json`).version}`;
  const info = read('src/content/games.json').games;
  const roles = read('src/content/game-roles.json').roles;
  const out = new Map();
  for (const { gameId, schemes } of read(`${dir}/manifest.json`).games ?? []) {
    const game = info[gameId];
    if (!game) throw new Error(`${PRODUCT} ${gameId}: add this game to src/content/games.json`);
    const words = new Map();
    const add = (kind, id, source) => words.set(`${kind}.${id}`, { kind, id, source });
    const names = new Map(read(`${dir}/games/${gameId}/game.json`).schemes.map((s) => [s.id, s.displayNames?.en ?? s.id]));
    for (const scheme of schemes) {
      // A single scene has no name of its own on the page.
      if (schemes.length > 1) add('scenes', scheme, game.scenes?.[scheme] ?? names.get(scheme));
      for (const { role, control } of read(`${dir}/games/${gameId}/schemes/${scheme}.json`).bindings) {
        const used = control.type === 'scene' ? [] : [role, ...(typeof control.sprintKey === 'number' ? ['sprint'] : [])];
        for (const r of used) add('actions', r, game.productRoles?.[PRODUCT]?.[r] ?? game.roles?.[r] ?? roles[r]);
      }
    }
    const notes = read(`src/content/game-facts/${PRODUCT}/${gameId}.json`).publicNotes ?? [];
    out.set(gameId, { name: game.name, slug: game.slug, words: [...words.values()], notes });
  }
  return out;
}

/** Where the English file has a word: the game's own `games.<id>.<kind>` entry, else the shared one. */
const wordKey = (en, gameId, { kind, id }) => {
  const own = `games.${gameId}.${kind}.${id}`;
  return own in en ? own : `${kind}.${id}`;
};

/** en.json must name everything as games.json, game-roles.json, the preset library and the facts files do. */
function sourceProblems(en, needs) {
  const out = [];
  for (const [gameId, { words, notes }] of needs) {
    for (const word of words) {
      const key = wordKey(en, gameId, word);
      if (!word.source) out.push(`${key}: ${gameId} uses it, but it has no name in src/content/game-roles.json`);
      else if (!(key in en)) out.push(`${key}: missing, ${gameId} uses it ("${word.source}")`);
      else if (en[key] !== word.source)
        out.push(`${key}: is "${en[key]}", but ${gameId} calls it "${word.source}" (a name of its own goes in games.${gameId}.${word.kind}.${word.id})`);
    }
    const prefix = `games.${gameId}.notes.`;
    const have = Object.keys(en).filter((k) => k.startsWith(prefix)).map((k) => en[k]);
    if (JSON.stringify(have) !== JSON.stringify(notes)) out.push(`games.${gameId}.notes: must equal the publicNotes of its facts file`);
  }
  return out;
}

/**
 * Reads and checks every language file. Returns, in the site's locale order:
 * - `files`: locale slug → content;
 * - `reports`, one per file:
 *   - `errors`: the file is broken, the build stops. For English that includes any difference from the preset library;
 *   - `gaps`: games this language has no page for yet, because words they use are not translated;
 *   - `warnings`: game words that are missing or no longer in en.json;
 *   - `same`: keys identical to English.
 */
export function readGamePageFiles(root) {
  const locales = JSON.parse(readFileSync(join(root, 'src/i18n/locales.json'), 'utf8'));
  const dir = join(root, GAME_PAGES_DIR);
  const found = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)) : [];
  const order = locales.map((l) => l.slug);
  const needs = gameNeeds(root);
  const files = {};
  const reports = [];
  let en;
  for (const slug of [...order.filter((s) => s === 'en' || found.includes(s)), ...found.filter((s) => !order.includes(s))]) {
    /** @type {{ slug: string, keys: number, errors: string[], gaps: { gameId: string, name: string, path: string, missing: string[] }[], warnings: string[], same: string[] }} */
    const report = { slug, keys: 0, errors: [], gaps: [], warnings: [], same: [] };
    reports.push(report);
    const locale = locales.find((l) => l.slug === slug);
    if (!locale) {
      report.errors.push(`${slug}.json: no such locale in src/i18n/locales.json`);
      continue;
    }
    let data;
    try {
      data = JSON.parse(readFileSync(join(dir, `${slug}.json`), 'utf8'));
    } catch (e) {
      report.errors.push(`cannot be read: ${e.message}`);
      if (slug === 'en') break;
      continue;
    }
    const flat = flatten(data);
    if (slug === 'en') {
      en = flat;
      report.errors.push(...sourceProblems(en, needs));
    }
    report.keys = Object.keys(flat).length;
    for (const [key, source] of Object.entries(en)) {
      if (!(key in flat)) {
        (isGameWord(key) ? report.warnings : report.errors).push(`${key}: missing`);
        continue;
      }
      const value = flat[key];
      const problems = isPlural(source) ? pluralProblems(source, value, locale.lang) : textProblems(source, value);
      report.errors.push(...problems.map((p) => `${key}: ${p}`));
      if (slug !== 'en' && JSON.stringify(value) === JSON.stringify(source)) report.same.push(key);
    }
    for (const key of Object.keys(flat)) if (!(key in en)) (isGameWord(key) ? report.warnings : report.errors).push(`${key}: not in en.json`);
    for (const [gameId, { name, slug: gameSlug, words, notes }] of needs) {
      const keys = [...words.map((w) => wordKey(en, gameId, w)), ...notes.map((_, i) => `games.${gameId}.notes.${i}`)];
      const missing = keys.filter((k) => !(k in flat));
      if (missing.length && slug !== 'en') report.gaps.push({ gameId, name, path: `/${slug}/${PRODUCT}/presets/${gameSlug}/`, missing });
    }
    files[slug] = data;
  }
  return { files, reports };
}

/** One line per page a language does without. */
export const gapLines = ({ slug, gaps }) => gaps.map((g) => `${slug}: no page for ${g.name} (${g.path}), missing ${g.missing.join(', ')}`);
