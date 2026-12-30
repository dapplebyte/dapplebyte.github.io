import { DEFAULT_LOCALE, getLocale } from '../i18n/locales';
import { formatList } from '../i18n/t';
import { gapLines, readGamePageFiles } from '../../scripts/game-pages.mjs';

/**
 * Words of the Wasdo game pages, one file per language: `src/content/game-pages/<locale>.json`. A language has the
 * pages when its file exists. A file that lacks a page sentence, a key name, a placeholder or a plural form fails the
 * build (scripts/game-pages.mjs). One that lacks an action or scene name goes without the pages of the games that use
 * it, with a warning, so a preset release never waits for translations and a page never mixes in English.
 */
export type GameWords = typeof import('../content/game-pages/en.json');
/** What one game words differently from the shared `actions` and `scenes`, plus its public notes. */
export interface GameOverrides {
  actions?: Record<string, string>;
  scenes?: Record<string, string>;
  notes?: string[];
}

interface LanguageFile {
  words: GameWords;
  /** Games without a page in this language. */
  gaps: Set<string>;
}

let cache: Record<string, LanguageFile> | undefined;
function languageFiles(): Record<string, LanguageFile> {
  if (!cache) {
    const { files, reports } = readGamePageFiles(process.cwd());
    const errors = reports.flatMap((r) => r.errors.map((e) => `  ${r.slug}: ${e}`));
    if (errors.length) throw new Error(`src/content/game-pages has ${errors.length} error(s):\n${errors.join('\n')}`);
    for (const line of reports.flatMap(gapLines)) console.warn(`[game-pages] ${line}`);
    cache = Object.fromEntries(
      reports.map((r) => [r.slug, { words: (files as Record<string, GameWords>)[r.slug], gaps: new Set(r.gaps.map((g) => g.gameId)) }]),
    );
  }
  return cache;
}

/** Locales that have every word of this game's page, in the site's locale order. English always does. */
export function gameWordLocales(gameId: string): string[] {
  return Object.entries(languageFiles())
    .filter(([, file]) => !file.gaps.has(gameId))
    .map(([locale]) => locale);
}

export function gameWords(locale: string): GameWords {
  const words = languageFiles()[locale]?.words;
  if (!words) throw new Error(`src/content/game-pages/${locale}.json does not exist`);
  return words;
}

function gameOverrides(locale: string, gameId: string): GameOverrides {
  return (gameWords(locale).games as Record<string, GameOverrides> | undefined)?.[gameId] ?? {};
}

/**
 * Name of an action or scene. It comes from the place English has it in: a game's own name that isn't translated yet
 * must not turn into the shared one.
 */
export function gameWord(locale: string, gameId: string, kind: 'actions' | 'scenes', id: string): string {
  const own = gameOverrides(DEFAULT_LOCALE, gameId)[kind]?.[id] !== undefined;
  const name = own ? gameOverrides(locale, gameId)[kind]?.[id] : (gameWords(locale)[kind] as Record<string, string>)[id];
  if (!name) throw new Error(`src/content/game-pages/${locale}.json: no ${kind} "${id}" for ${gameId}`);
  return name;
}

/** The public notes of a game, in the order of its facts file. */
export function gameNotes(locale: string, gameId: string): string[] {
  return gameOverrides(locale, gameId).notes ?? [];
}

/** Replaces `{name}`. A value that ends with a full stop ("KRAFTON, Inc.") also ends the sentence it closes. */
export function fill(text: string, vars: Record<string, string | number>): string {
  if (!text) throw new Error('src/content/game-pages/en.json lacks a text the game page needs');
  return text.replace(/\{(\w+)\}(\.?)/g, (_, name: string, stop: string) => {
    if (!(name in vars)) throw new Error(`game page text "${text}": no value for {${name}}`);
    const value = String(vars[name]);
    return stop && value.endsWith('.') ? value : value + stop;
  });
}

/** The form of a plural text for `n`, by the language's own rules. */
export function pluralForm(forms: object, locale: string, n: number): string {
  const category = new Intl.PluralRules(getLocale(locale).lang).select(n);
  const text = (forms as Record<string, string>)[category];
  if (!text) throw new Error(`src/content/game-pages/${locale}.json: no "${category}" form for ${n} in ${JSON.stringify(forms)}`);
  return text;
}

/** Scene names and scene keys in a row. English lists them with commas only. */
export function enumerate(locale: string, items: string[]): string {
  return locale === DEFAULT_LOCALE ? items.join(', ') : formatList(getLocale(locale).lang, items);
}

/** Puts sentences together: no space between them in Chinese and Japanese. */
export function sentences(locale: string, ...items: string[]): string {
  return items.filter(Boolean).join(/^(zh|ja)/.test(getLocale(locale).lang) ? '' : ' ');
}
