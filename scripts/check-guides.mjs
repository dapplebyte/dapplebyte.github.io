// Every translated guide file (src/content/guides/<product>/<locale>.json) has the same structure as the English one:
// the same guides, the same sections and block types in the same order, the same number of steps, rows and columns,
// the same `related` slugs, the same links and email addresses in each text, and no empty strings.
// Usage: node scripts/check-guides.mjs [product] [locale]
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, LOCALES } from './lib.mjs';
import { linkParts } from '../src/lib/guide-links.mjs';

const DIR = join(ROOT, 'src/content/guides');
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const [onlyProduct, onlyLocale] = process.argv.slice(2);
const known = new Set(LOCALES.map((l) => l.slug));

/** The fields each object must have, no more and no less (same as the schema in src/content.config.ts). */
const FIELDS = {
  file: ['slug', 'locale', 'updatedAt', 'guides'],
  guide: ['slug', 'question', 'description', 'answer', 'sections', 'related'],
  section: ['heading', 'blocks'],
  related: ['games', 'faq', 'guides'],
  p: ['type', 'text'],
  steps: ['type', 'items'],
  table: ['type', 'head', 'rows'],
};

/** Checks one file on its own. Returns its problems. */
function checkShape(data, product, locale) {
  const out = [];
  const fields = (o, kind, where) => {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return out.push(`${where}: must be an object`), false;
    const missing = FIELDS[kind].filter((k) => !(k in o));
    const extra = Object.keys(o).filter((k) => !FIELDS[kind].includes(k));
    if (missing.length) out.push(`${where}: missing ${missing.join(', ')}`);
    if (extra.length) out.push(`${where}: unknown field ${extra.join(', ')}`);
    return !missing.length;
  };
  const text = (s, where) => {
    if (typeof s !== 'string' || !s.trim()) out.push(`${where}: empty string`);
  };
  const list = (a, where, each) => {
    if (!Array.isArray(a) || !a.length) return void out.push(`${where}: must be a list with at least one item`);
    a.forEach((x, i) => each(x, `${where}[${i}]`));
  };
  if (!fields(data, 'file', 'file')) return out;
  if (data.slug !== product) out.push(`slug is "${data.slug}", expected "${product}"`);
  if (data.locale !== locale) out.push(`locale is "${data.locale}", expected "${locale}"`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.updatedAt)) out.push('updatedAt must be YYYY-MM-DD');
  const seen = new Set();
  list(data.guides, 'guides', (g, at) => {
    if (!fields(g, 'guide', g?.slug ?? at)) return;
    if (!SLUG.test(g.slug)) out.push(`${at}: bad slug "${g.slug}"`);
    if (seen.has(g.slug)) out.push(`${g.slug}: listed twice`);
    seen.add(g.slug);
    for (const k of ['question', 'description', 'answer']) text(g[k], `${g.slug} ${k}`);
    if (fields(g.related, 'related', `${g.slug} related`)) for (const k of FIELDS.related) if (!Array.isArray(g.related[k])) out.push(`${g.slug} related.${k}: must be a list`);
    list(g.sections, `${g.slug} sections`, (s, w) => {
      if (!fields(s, 'section', w)) return;
      text(s.heading, `${w} heading`);
      list(s.blocks, `${w} blocks`, (b, bw) => {
        if (!['p', 'steps', 'table'].includes(b?.type)) return void out.push(`${bw}: unknown block type "${b?.type}"`);
        if (!fields(b, b.type, bw)) return;
        if (b.type === 'p') text(b.text, bw);
        if (b.type === 'steps') list(b.items, `${bw} items`, text);
        if (b.type === 'table') {
          list(b.head, `${bw} head`, text);
          list(b.rows, `${bw} rows`, (r, rw) => {
            list(r, rw, text);
            if (r?.length !== b.head?.length) out.push(`${rw}: ${r?.length} cells, the head has ${b.head?.length}`);
          });
        }
      });
    });
  });
  return out;
}

/** The texts of a guide that end up on the page, as [where, text], in order. */
function texts(g) {
  const out = [['question', g.question], ['description', g.description], ['answer', g.answer]];
  g.sections.forEach((s, i) => {
    const at = `section ${i + 1}`;
    out.push([`${at} heading`, s.heading]);
    s.blocks.forEach((b, j) => {
      const w = `${at} block ${j + 1}`;
      if (b.type === 'p') out.push([w, b.text]);
      if (b.type === 'steps') b.items.forEach((x, k) => out.push([`${w} step ${k + 1}`, x]));
      if (b.type === 'table') [b.head, ...b.rows].forEach((r, k) => r.forEach((x, c) => out.push([`${w} ${k ? `row ${k}` : 'head'} column ${c + 1}`, x])));
    });
  });
  return out;
}

const size = (b) => (b.type === 'steps' ? `${b.items.length} steps` : b.type === 'table' ? `${b.head.length} columns × ${b.rows.length} rows` : '');
const links = (s) => linkParts(s).flatMap((p) => (p.href ? [p.href] : [])).sort().join(' ');

/** Compares a translated file with the English one. Returns [problems, number of texts left in English]. */
function compare(en, data) {
  const out = [];
  let same = 0;
  const own = new Map(data.guides.map((g) => [g.slug, g]));
  for (const slug of own.keys()) if (!en.guides.some((g) => g.slug === slug)) out.push(`${slug}: not in the English file`);
  for (const e of en.guides) {
    const g = own.get(e.slug);
    if (!g) {
      out.push(`${e.slug}: missing`);
      continue;
    }
    if (JSON.stringify(FIELDS.related.map((k) => g.related[k])) !== JSON.stringify(FIELDS.related.map((k) => e.related[k]))) out.push(`${e.slug}: related differs from English (these are slugs, don't translate them)`);
    if (g.sections.length !== e.sections.length) {
      out.push(`${e.slug}: ${g.sections.length} sections, English has ${e.sections.length}`);
      continue;
    }
    let aligned = true;
    e.sections.forEach((s, i) => {
      const want = s.blocks.map((b) => b.type).join(', ');
      const got = g.sections[i].blocks.map((b) => b.type).join(', ');
      if (want !== got) {
        aligned = false;
        return void out.push(`${e.slug} section ${i + 1}: blocks are ${got}, English has ${want}`);
      }
      s.blocks.forEach((b, j) => {
        const c = g.sections[i].blocks[j];
        if (size(b) === size(c)) return;
        aligned = false;
        out.push(`${e.slug} section ${i + 1} block ${j + 1}: ${size(c)}, English has ${size(b)}`);
      });
    });
    if (!aligned) continue;
    const mine = texts(g);
    texts(e).forEach(([where, text], i) => {
      if (links(text) !== links(mine[i][1])) out.push(`${e.slug} ${where}: links are "${links(mine[i][1])}", English has "${links(text)}"`);
      if (text.length > 12 && text === mine[i][1]) same++;
    });
  }
  return [out, same];
}

const read = (file) => {
  try {
    return [JSON.parse(readFileSync(file, 'utf8')), []];
  } catch (e) {
    return [undefined, [`does not parse: ${e.message}`]];
  }
};

let failed = false;
let files = 0;
const report = (name, problems, note = 'ok') => {
  files++;
  if (problems.length) failed = true;
  console.log(`[guides] ${name}: ${problems.length ? `${problems.length} problem${problems.length > 1 ? 's' : ''}` : note}`);
  for (const p of problems) console.log(`  - ${p}`);
};

for (const product of existsSync(DIR) ? readdirSync(DIR).filter((d) => !d.startsWith('.')).sort() : []) {
  if (onlyProduct && product !== onlyProduct) continue;
  const dir = join(DIR, product);
  const [en, broken] = existsSync(join(dir, 'en.json')) ? read(join(dir, 'en.json')) : [undefined, ['file missing']];
  const enProblems = en ? checkShape(en, product, 'en') : broken;
  report(`${product}/en`, enProblems, `ok, ${en?.guides?.length} guides`);
  if (enProblems.length) continue;
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json') && x !== 'en.json').sort()) {
    const locale = f.replace(/\.json$/, '');
    if (onlyLocale && locale !== onlyLocale) continue;
    const [data, bad] = read(join(dir, f));
    const problems = known.has(locale) ? bad : [...bad, `"${locale}" is not in src/i18n/locales.json`];
    if (data) problems.push(...checkShape(data, product, locale));
    if (problems.length) {
      report(`${product}/${locale}`, problems);
      continue;
    }
    const [diff, same] = compare(en, data);
    report(`${product}/${locale}`, diff, same ? `ok; ${same} texts identical to English (warning)` : 'ok');
  }
}
if (!files || (onlyLocale && onlyLocale !== 'en' && files < 2)) {
  console.error(`[guides] nothing to check for ${[onlyProduct, onlyLocale].filter(Boolean).join('/') || 'src/content/guides'}`);
  failed = true;
}
if (failed) {
  console.error('[guides] FAILED');
  process.exit(1);
}
