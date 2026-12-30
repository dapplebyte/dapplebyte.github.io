import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_LOCALE } from '../i18n/locales';
import { presetLibrary, PRESETS_DIR, type PresetGame } from './presets';
import { fill, gameNotes, gameWord, gameWordLocales, gameWords, type GameWords } from './game-words';

/**
 * One page per game per product, built from the published preset library:
 * `/<product>/presets/<game slug>/` (Gamepad Pro: controller, Wasdo: keyboard and mouse).
 *
 * Sources, all read at build time:
 * - the scheme files of the current library version (`public/<slug>/presets/v1/<version>/games/<id>/schemes/*.json`);
 * - `src/content/games.json`: public slug, name, aliases, trademark owner, edition name of every package, per-game action names;
 * - `src/content/game-roles.json`: shared action names for preset roles;
 * - `src/content/game-facts/<slug>/<id>.json`: what the game was mapped on, exported by the preset build tool with each
 *   library release. `_catalog.json` next to them names the games that only get a genre template;
 * - `src/content/game-pages/<locale>.json`: every word of the keyboard and mouse pages, one file per language
 *   (src/lib/game-words.ts). Its English names must equal those of the files above
 *   (scripts/game-pages.mjs checks that). Controller pages are English only.
 * A published game, package or role missing from these files fails the build: a page never shows an internal id.
 */

const ROOT = process.cwd();
const readJson = <T>(file: string): T => JSON.parse(readFileSync(file, 'utf8')) as T;

interface GameInfo {
  slug: string;
  name: string;
  aliases: string[];
  owner: string;
  editions: Record<string, string>;
  roles?: Record<string, string>;
  /** Scene names that replace the pack's English display names (a pack can ship a placeholder such as "Br"). */
  scenes?: Record<string, string>;
  /** Action names for one product only (site slug → role → name), over `roles`. */
  productRoles?: Record<string, Record<string, string>>;
  /** Players reported that this game detects external keyboards and mice: its Wasdo page says so. */
  peripheralRisk?: boolean;
}

export interface GameFacts {
  gameId: string;
  gameVersion: string;
  mappedOn: string;
  devices: string[];
  verifiedOn?: string;
  publicNotes: string[];
}

export type InputKind = 'controller' | 'kbm';

export interface KeyRow {
  action: string;
  /** controller: [Xbox, PlayStation]; kbm: [key]. */
  keys: string[];
}

export interface SceneTable {
  id: string;
  name: string;
  rows: KeyRow[];
}

export interface GamePage {
  product: string;
  input: InputKind;
  gameId: string;
  slug: string;
  name: string;
  aliases: string[];
  owner: string;
  editions: { name: string; packageName: string }[];
  scenes: SceneTable[];
  /** kbm only: scene id → the key that switches to it. */
  sceneKeys: Record<string, string>;
  /** kbm only: some control is on the mouse. */
  usesMouse: boolean;
  peripheralRisk: boolean;
  facts: GameFacts;
  libraryVersion: string;
  /** YYYY-MM-DD: release of the oldest library version still online whose files for this game match the current ones. */
  layoutDate: string;
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

let gamesCache: Record<string, GameInfo> | undefined;
function gamesInfo(): Record<string, GameInfo> {
  if (!gamesCache) {
    gamesCache = readJson<{ games: Record<string, GameInfo> }>(join(ROOT, 'src/content/games.json')).games;
    const seen = new Set<string>();
    for (const [id, g] of Object.entries(gamesCache)) {
      if (!SLUG.test(g.slug)) throw new Error(`games.json ${id}: bad slug "${g.slug}"`);
      if (seen.has(g.slug)) throw new Error(`games.json: slug "${g.slug}" used twice`);
      seen.add(g.slug);
    }
  }
  return gamesCache;
}

let rolesCache: Record<string, string> | undefined;
function sharedRoles(): Record<string, string> {
  rolesCache ??= readJson<{ roles: Record<string, string> }>(join(ROOT, 'src/content/game-roles.json')).roles;
  return rolesCache;
}

// ---------------------------------------------------------------- key names

/** Android keyCode → [Xbox, PlayStation] label. 299 and 300 are the app's virtual left and right stick keys. */
const PAD: Record<number, [string, string]> = {
  96: ['A', 'Cross (✕)'],
  97: ['B', 'Circle (○)'],
  99: ['X', 'Square (□)'],
  100: ['Y', 'Triangle (△)'],
  102: ['LB', 'L1'],
  103: ['RB', 'R1'],
  104: ['LT', 'L2'],
  105: ['RT', 'R2'],
  106: ['L3', 'L3'],
  107: ['R3', 'R3'],
  108: ['Menu', 'Options'],
  109: ['View', 'Share'],
  19: ['D-pad ↑', 'D-pad ↑'],
  20: ['D-pad ↓', 'D-pad ↓'],
  21: ['D-pad ←', 'D-pad ←'],
  22: ['D-pad →', 'D-pad →'],
  299: ['Left stick', 'Left stick'],
  300: ['Right stick', 'Right stick'],
};

function padLabels(codes: number[], where: string): [string, string] {
  const parts = codes.map((c) => {
    const l = PAD[c];
    if (!l) throw new Error(`${where}: no controller label for keyCode ${c} (add it to PAD in src/lib/games.ts)`);
    return l;
  });
  return [parts.map((p) => p[0]).join(' + '), parts.map((p) => p[1]).join(' + ')];
}

type KeyId = keyof GameWords['keys'];
/** Android KeyEvent keyCode → keyboard label, for the keys that read the same in every language. */
const KEYS: Record<number, string> = {
  19: '↑', 20: '↓', 21: '←', 22: '→',
  55: ',', 56: '.', 68: '`', 69: '-', 70: '=', 71: '[', 72: ']', 73: '\\', 74: ';', 75: "'", 76: '/',
};
/** keyCode → `keys` entry of the language file; 310–316 are Wasdo's mouse buttons and wheel. */
const NAMED_KEYS: Record<number, KeyId> = {
  57: 'alt', 58: 'rightAlt', 59: 'shift', 60: 'rightShift', 61: 'tab', 62: 'space', 66: 'enter', 67: 'backspace',
  111: 'esc', 112: 'delete', 113: 'ctrl', 114: 'rightCtrl', 115: 'capsLock',
  310: 'leftClick', 311: 'rightClick', 312: 'middleClick', 313: 'mouse4', 314: 'mouse5', 315: 'wheelUp', 316: 'wheelDown',
};
const isMouseKey = (code: number) => code >= 310 && code <= 316;
for (let i = 0; i <= 9; i++) KEYS[7 + i] = String(i);
for (let i = 0; i < 26; i++) KEYS[29 + i] = String.fromCharCode(65 + i);
for (let i = 0; i < 12; i++) KEYS[131 + i] = `F${i + 1}`;
const MODIFIERS: Record<string, KeyId> = { SHIFT: 'shift', CTRL: 'ctrl', ALT: 'alt' };

function keyLabel(code: number, words: GameWords, where: string): string {
  const l = KEYS[code] ?? words.keys[NAMED_KEYS[code]];
  if (!l) throw new Error(`${where}: no keyboard label for keyCode ${code} (add it to KEYS or NAMED_KEYS in src/lib/games.ts)`);
  return l;
}

function comboLabel(keys: { keyCode: number; modifiers?: string[] }[], words: GameWords, where: string): string {
  return keys
    .map((k) => [...(k.modifiers ?? []).map((m) => words.keys[MODIFIERS[m]] ?? m), keyLabel(k.keyCode, words, where)].join(' + '))
    .join(' + ');
}

// ---------------------------------------------------------------- scheme files

interface PadKeymap {
  keyCodes: number[];
  kind: string;
  role: string;
  pointRoles?: string[];
  rockerMode?: string;
  releaseHold?: boolean;
  aimDrag?: boolean;
}
interface KbmBinding {
  role: string;
  keys: { keyCode: number; modifiers?: string[] }[];
  control: { type: string; target?: string; sprintKey?: number | null; up?: number; left?: number; down?: number; right?: number };
}

const WASD_DEFAULT = { up: 51, left: 29, down: 47, right: 32 };

function padRows(keymaps: PadKeymap[], name: (role: string) => string, where: string): KeyRow[] {
  return keymaps.map((k) => {
    // One key that taps several on-screen buttons (whichever is showing): list every action it covers.
    const roles = k.pointRoles?.length ? k.pointRoles : [k.role];
    let action = [...new Set(roles.map(name))].join(' / ');
    if (k.aimDrag) action += ' (hold and move the right stick to turn the camera)';
    return { action, keys: padLabels(k.keyCodes, where) };
  });
}

function kbmRows(
  bindings: KbmBinding[],
  name: (role: string) => string,
  sceneName: (id: string) => string,
  sceneKeys: Record<string, string>,
  words: GameWords,
  where: string,
): KeyRow[] {
  const rows: KeyRow[] = [];
  const byKey = new Map<string, KeyRow>();
  for (const b of bindings) {
    const c = b.control;
    if (c.type === 'wasd') {
      const k = { ...WASD_DEFAULT, ...Object.fromEntries(Object.entries(c).filter(([key, v]) => key in WASD_DEFAULT && typeof v === 'number')) };
      rows.push({ action: name(b.role), keys: [[k.up, k.left, k.down, k.right].map((x) => keyLabel(x as number, words, where)).join(' ')] });
      if (typeof c.sprintKey === 'number') rows.push({ action: name('sprint'), keys: [fill(words.page.holdWhileMoving, { key: keyLabel(c.sprintKey, words, where) })] });
      continue;
    }
    if (c.type === 'look') {
      rows.push({ action: name(b.role), keys: [fill(words.keys.mouse, {})] });
      continue;
    }
    if (b.keys.length === 0) throw new Error(`${where}: ${b.role} (${c.type}) has no key`);
    let action: string;
    if (c.type === 'scene') {
      if (!c.target) throw new Error(`${where}: scene key ${b.role} has no target`);
      action = fill(words.page.switchTo, { scene: sceneName(c.target) });
    } else {
      action = name(b.role);
      if (c.type === 'smart_cast') action = fill(words.page.aimAndCast, { action });
    }
    const label = comboLabel(b.keys, words, where);
    if (c.type === 'scene') {
      if (sceneKeys[c.target!] && sceneKeys[c.target!] !== label) throw new Error(`${where}: two keys switch to ${c.target}`);
      sceneKeys[c.target!] = label;
    }
    // Several bindings on one key tap whichever of their buttons is on screen: one row.
    const same = byKey.get(label);
    if (same) {
      if (!same.action.split(' / ').includes(action)) same.action += ` / ${action}`;
      continue;
    }
    const row = { action, keys: [label] };
    byKey.set(label, row);
    rows.push(row);
  }
  return rows;
}

// ---------------------------------------------------------------- library versions

interface Manifest {
  files: { path: string; sha256: string }[];
}

/** `2026.12.04.1` / `2026.12.4.1` → `2026-12-04`. */
export function versionDate(version: string): string {
  const [y, m, d] = version.split('.');
  return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

/** Oldest version directory still online whose files for this game equal the current version's (its sha256 list). */
function stableVersion(slug: string, latest: string, gameId: string): string {
  const root = join(ROOT, 'public', slug, PRESETS_DIR);
  const prefix = `games/${gameId}/`;
  const files = (v: string) => {
    const m = readJson<Manifest>(join(root, v, 'manifest.json'));
    return m.files.filter((f) => f.path.startsWith(prefix)).map((f) => `${f.path}:${f.sha256}`).sort().join('\n');
  };
  const current = files(latest);
  const versions = readdirSync(root)
    .filter((v) => /^\d+(\.\d+){1,5}$/.test(v) && existsSync(join(root, v, 'manifest.json')) && compareVersions(v, latest) <= 0)
    .sort(compareVersions);
  return versions.find((v) => files(v) === current) ?? latest;
}

// ---------------------------------------------------------------- pages

function readFacts(slug: string, gameId: string): GameFacts {
  const file = join(ROOT, 'src/content/game-facts', slug, `${gameId}.json`);
  if (!existsSync(file)) throw new Error(`${slug} ${gameId}: ${file} is missing (export the game facts again)`);
  const f = readJson<GameFacts>(file);
  if (f.gameId !== gameId) throw new Error(`${file}: gameId "${f.gameId}" doesn't match`);
  if (!DATE.test(f.mappedOn) || (f.verifiedOn && !DATE.test(f.verifiedOn))) throw new Error(`${file}: dates must be YYYY-MM-DD`);
  if (!f.gameVersion || !f.devices?.length) throw new Error(`${file}: gameVersion and devices are required`);
  return { ...f, publicNotes: f.publicNotes ?? [] };
}

/** Pack language code for English scheme names. */
const schemeEn = (s: PresetGame['schemes'][number]) => s.displayNames.en ?? s.id;

const pagesCache = new Map<string, GamePage[]>();

/** Locales a game page exists in: those with all its words for keyboard and mouse, English only for controllers. */
export function gamePageLocales(page: GamePage): string[] {
  return page.input === 'kbm' ? gameWordLocales(page.gameId) : [DEFAULT_LOCALE];
}

/**
 * Every game page of a product, in the library's order (by name). Empty when it publishes no preset library.
 * With a `locale`: the keyboard and mouse games that have a page in it, with action, scene and key names in that language.
 */
export function gamePages(slug: string, locale: string = DEFAULT_LOCALE): GamePage[] {
  const cacheKey = `${slug} ${locale}`;
  const cached = pagesCache.get(cacheKey);
  if (cached) return cached;
  const library = presetLibrary(slug);
  const out: GamePage[] = [];
  if (library) {
    const version = library.latest.version;
    const dir = join(ROOT, 'public', slug, PRESETS_DIR, version);
    const manifest = readJson<{ games: { gameId: string; packageNames: string[] }[] }>(join(dir, 'manifest.json'));
    const info = gamesInfo();
    for (const g of library.games) {
      // Not translated yet: no page in this language.
      if (locale !== DEFAULT_LOCALE && !gameWordLocales(g.id).includes(locale)) continue;
      const where = `${slug} ${g.id}`;
      const gi = info[g.id];
      if (!gi) throw new Error(`${where}: add this game to src/content/games.json`);
      const packages = manifest.games.find((m) => m.gameId === g.id)?.packageNames ?? [];
      const editions = packages.map((p) => {
        const name = gi.editions[p];
        if (!name) throw new Error(`${where}: package ${p} has no edition name in src/content/games.json`);
        return { name, packageName: p };
      });
      const roleName = (role: string) => {
        const n = gi.productRoles?.[slug]?.[role] ?? gi.roles?.[role] ?? sharedRoles()[role];
        if (!n) throw new Error(`${where}: role "${role}" has no name in src/content/game-roles.json`);
        return n;
      };
      const sceneName = (id: string) => {
        const s = g.schemes.find((x) => x.id === id);
        if (!s) throw new Error(`${where}: scene key points at unknown scheme "${id}"`);
        return gi.scenes?.[id] ?? schemeEn(s);
      };
      const facts = readFacts(slug, g.id);
      let input: InputKind | undefined;
      let usesMouse = false;
      const sceneKeys: Record<string, string> = {};
      const scenes = g.schemes.map((s) => {
        const file = join(dir, 'games', g.id, 'schemes', `${s.id}.json`);
        const data = readJson<{ keymaps?: PadKeymap[]; bindings?: KbmBinding[] }>(file);
        const w = `${where}/${s.id}`;
        let rows: KeyRow[];
        if (data.keymaps) {
          input = 'controller';
          rows = padRows(data.keymaps, roleName, w);
        } else if (data.bindings) {
          input = 'kbm';
          usesMouse ||= data.bindings.some((b) => ['look', 'smart_cast'].includes(b.control.type) || b.keys.some((k) => isMouseKey(k.keyCode)));
          const sceneWord = (id: string) => sceneName(id) && gameWord(locale, g.id, 'scenes', id);
          rows = kbmRows(data.bindings, (role) => gameWord(locale, g.id, 'actions', role), sceneWord, sceneKeys, gameWords(locale), w);
          // A single scene has no name of its own on the page.
          return { id: s.id, name: g.schemes.length > 1 ? sceneWord(s.id) : gi.name, rows };
        } else throw new Error(`${w}: neither keymaps nor bindings`);
        return { id: s.id, name: sceneName(s.id), rows };
      });
      out.push({
        product: slug,
        input: input!,
        gameId: g.id,
        slug: gi.slug,
        name: gi.name,
        aliases: gi.aliases,
        owner: gi.owner,
        editions,
        scenes,
        sceneKeys,
        usesMouse,
        peripheralRisk: gi.peripheralRisk === true,
        facts: input === 'kbm' ? { ...facts, publicNotes: gameNotes(locale, g.id) } : facts,
        libraryVersion: version,
        layoutDate: versionDate(stableVersion(slug, version, g.id)),
      });
    }
  }
  pagesCache.set(cacheKey, out);
  return out;
}

export function gamePage(slug: string, gameSlug: string): GamePage | undefined {
  return gamePages(slug).find((p) => p.slug === gameSlug);
}

/**
 * Names of the games in the library's catalog that only get a genre template (no preset of their own),
 * sorted by name. Ids missing from `_catalog.json` are left out.
 */
export function templateGameNames(slug: string): string[] {
  const library = presetLibrary(slug);
  if (!library) return [];
  const names = join(ROOT, 'src/content/game-facts', slug, '_catalog.json');
  if (!existsSync(names)) return [];
  const byId = readJson<Record<string, string>>(names);
  const catalog = readJson<{ games: { id: string; genres: string[] }[] }>(
    join(ROOT, 'public', slug, PRESETS_DIR, library.latest.version, 'catalog.json'),
  );
  const own = new Set(library.games.map((g) => g.id));
  return catalog.games
    .filter((g) => g.genres.length > 0 && !own.has(g.id) && byId[g.id])
    .map((g) => byId[g.id])
    .sort((a, b) => a.localeCompare(b));
}
