import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { getCollection, type CollectionEntry } from 'astro:content';
import { DEFAULT_LOCALE } from '../i18n/locales';
import { getFaq, localesFor } from './content';
import { gamePage, type InputKind } from './games';

/**
 * Question pages: `/<product>/guides/` lists them, `/<product>/guides/<guide slug>/` answers one question each.
 *
 * Source: `src/content/guides/<product>/<locale>.json`. A product without an English file has no guides. Another
 * language gets its pages once its file exists, and that file has to hold every English guide or the build fails.
 */

export type GuideSet = CollectionEntry<'guides'>['data'];
export type Guide = GuideSet['guides'][number];
export type GuideBlock = Guide['sections'][number]['blocks'][number];

/** The guides of a product in one language, in the file's order. Undefined when it has none. */
export async function getGuides(slug: string, locale: string): Promise<GuideSet | undefined> {
  // Most products have none: getEntry() would log a warning for each of their pages.
  return (await getCollection('guides')).find((e) => e.id === `${slug}/${locale}`)?.data;
}

/** Locales with guide pages for a product. Throws when a file misses a guide or points at a page that doesn't exist. */
export async function guideLocales(slug: string): Promise<string[]> {
  const locales = await localesFor('guides', slug);
  if (!locales.length) return [];
  const en = await getGuides(slug, DEFAULT_LOCALE);
  if (!en) throw new Error(`src/content/guides/${slug}/${DEFAULT_LOCALE}.json is missing`);
  const slugs = en.guides.map((g) => g.slug);
  const sections = new Set((await getFaq(slug, DEFAULT_LOCALE))?.sections.map((s) => s.id));
  for (const locale of locales) {
    const file = `src/content/guides/${slug}/${locale}.json`;
    const set = await getGuides(slug, locale);
    if (!set) throw new Error(`src/content/guides: the file with slug "${slug}" and locale "${locale}" must be ${file}`);
    const own = set.guides.map((g) => g.slug);
    const missing = slugs.filter((s) => !own.includes(s));
    const extra = own.filter((s, i) => !slugs.includes(s) || own.indexOf(s) !== i);
    if (missing.length) throw new Error(`${file}: missing guides ${missing.join(', ')}`);
    if (extra.length) throw new Error(`${file}: guides not in the English file or listed twice: ${extra.join(', ')}`);
    for (const g of set.guides) {
      const bad = [
        ...g.related.games.filter((s) => !gamePage(slug, s)).map((s) => `game ${s}`),
        ...g.related.faq.filter((s) => !sections.has(s)).map((s) => `FAQ section ${s}`),
        ...g.related.guides.filter((s) => s === g.slug || !slugs.includes(s)).map((s) => `guide ${s}`),
      ];
      if (bad.length) throw new Error(`${file} ${g.slug}: related pages don't exist: ${bad.join(', ')}`);
      for (const b of g.sections.flatMap((s) => s.blocks)) {
        if (b.type === 'table' && b.rows.some((r) => r.length !== b.head.length)) throw new Error(`${file} ${g.slug}: a table row and its head differ in length`);
      }
    }
  }
  return locales;
}

/** Language of a game page to link to: this one when keyboard and mouse pages exist in it, else English. */
export function gamePageLocale(input: InputKind, locale: string): string {
  return input === 'kbm' && existsSync(join(process.cwd(), 'src/content/game-pages', `${locale}.json`)) ? locale : DEFAULT_LOCALE;
}

/** One block as Markdown lines, for llms-full.txt. */
export function guideMarkdown(b: GuideBlock): string[] {
  if (b.type === 'p') return [b.text];
  if (b.type === 'steps') return b.items.map((s, i) => `${i + 1}. ${s}`);
  const row = (cells: string[]) => `| ${cells.map((c) => c.replaceAll('|', '\\|')).join(' | ')} |`;
  return [row(b.head), row(b.head.map(() => '---')), ...b.rows.map(row)];
}
