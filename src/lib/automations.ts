import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * One English page per ready-made automation (preset) of an automation app: `/<product>/presets/<slug>/`,
 * plus a hub page listing them all.
 *
 * Sources, all read at build time:
 * - `src/content/automations/<slug>.json`: the app's preset library, exported from the app's own preset
 *   definitions (question, category, what it needs, and the task's When / If / Do / Otherwise flow by applet id);
 * - `src/content/automation-applets.json`: an English phrase for every applet id;
 * - `src/content/automation-capabilities.json`: an English name for every permission id.
 * An unknown applet, permission or category fails the build: a page never shows an internal id.
 */

const ROOT = process.cwd();
const readJson = <T>(file: string): T => JSON.parse(readFileSync(file, 'utf8')) as T;

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const APPLETS_FILE = 'src/content/automation-applets.json';
const CAPABILITIES_FILE = 'src/content/automation-capabilities.json';

type Section = 'when' | 'if' | 'do' | 'else';
const SECTIONS: Section[] = ['when', 'if', 'do', 'else'];
const SECTION_LABEL: Record<Section, string> = { when: 'When', if: 'If', do: 'Do', else: 'Otherwise' };

/** Applets whose children are conditions (the rest hold actions). */
const CONDITION_PARENTS = new Set(['ifAction', 'waitUntil', 'currentWindowContainsUiObjectMatches']);
/** Triggers that don't count toward the free resident-task limit when they are a task's only triggers. */
const FREE_TRIGGERS = new Set(['floatingButtonClicked', 'keyPressed']);

interface RawItem {
  applet: string;
  inverted?: boolean;
  children?: RawItem[];
}

interface RawPreset {
  id: string;
  slug: string;
  question: string;
  category: string;
  order: number;
  type: 'resident' | 'oneshot';
  tags: string[];
  title: string;
  description: string;
  capabilities: string[];
  pro: boolean;
  setup: { label: string; type: string }[];
  flow: { section: Section; items: RawItem[] }[];
}

interface RawLibrary {
  app: string;
  appVersion: number | string;
  generatedAt: string;
  categories: { id: string; name: string }[];
  applets: string[];
  presets: RawPreset[];
}

export interface FlowNode {
  text: string;
  children: FlowNode[];
}

export interface FlowSection {
  section: Section;
  label: string;
  items: FlowNode[];
}

export interface AutomationCategory {
  id: string;
  name: string;
}

export interface AutomationPage {
  product: string;
  id: string;
  slug: string;
  question: string;
  category: AutomationCategory;
  order: number;
  type: 'resident' | 'oneshot';
  title: string;
  description: string;
  /** English permission names, in the preset's order. */
  permissions: string[];
  pro: boolean;
  /** What the user fills in when adding it, one entry per distinct label. */
  setup: string[];
  flow: FlowSection[];
  /** A resident task whose only triggers are floating buttons or physical keys. */
  freeTriggersOnly: boolean;
  appVersion: string;
  generatedAt: string;
}

export interface AutomationLibrary {
  appVersion: string;
  generatedAt: string;
  categories: (AutomationCategory & { pages: AutomationPage[] })[];
  pages: AutomationPage[];
}

let phrasesCache: { applets: Record<string, string>; inverted: Record<string, string> } | undefined;
function phrases() {
  phrasesCache ??= readJson<{ applets: Record<string, string>; inverted?: Record<string, string> }>(join(ROOT, APPLETS_FILE)) as {
    applets: Record<string, string>;
    inverted: Record<string, string>;
  };
  phrasesCache.inverted ??= {};
  return phrasesCache;
}

let capabilitiesCache: Record<string, string> | undefined;
function capabilityNames(): Record<string, string> {
  capabilitiesCache ??= readJson<{ capabilities: Record<string, string> }>(join(ROOT, CAPABILITIES_FILE)).capabilities;
  return capabilitiesCache;
}

function flowNode(item: RawItem, condition: boolean, where: string): FlowNode {
  const { applets, inverted } = phrases();
  const phrase = applets[item.applet];
  if (!phrase) throw new Error(`${where}: applet "${item.applet}" has no English phrase (add it to ${APPLETS_FILE} under "applets")`);
  let text = phrase;
  if (item.inverted) {
    if (condition) text = `Not: ${phrase}`;
    else {
      const off = inverted[item.applet];
      if (!off) throw new Error(`${where}: action "${item.applet}" runs inverted and has no wording for that (add it to ${APPLETS_FILE} under "inverted")`);
      text = off;
    }
  }
  const childCondition = CONDITION_PARENTS.has(item.applet);
  return { text, children: (item.children ?? []).map((c) => flowNode(c, childCondition, where)) };
}

const cache = new Map<string, AutomationLibrary | undefined>();

/** The product's ready-made automations, or undefined when it publishes none. Throws on a malformed file. */
export function automationLibrary(slug: string): AutomationLibrary | undefined {
  if (cache.has(slug)) return cache.get(slug);
  const file = join(ROOT, 'src/content/automations', `${slug}.json`);
  let out: AutomationLibrary | undefined;
  if (existsSync(file)) {
    const where0 = `src/content/automations/${slug}.json`;
    const raw = readJson<RawLibrary>(file);
    if (!DATE.test(raw.generatedAt ?? '')) throw new Error(`${where0}: generatedAt must be YYYY-MM-DD`);
    const categories = new Map(raw.categories.map((c) => [c.id, { id: c.id, name: c.name }]));
    const capabilities = capabilityNames();
    const seen = new Set<string>();
    const appVersion = String(raw.appVersion);
    const pages: AutomationPage[] = raw.presets.map((p) => {
      const where = `${where0} preset ${p.id}`;
      if (!SLUG.test(p.slug ?? '')) throw new Error(`${where}: bad slug "${p.slug}"`);
      if (seen.has(p.slug)) throw new Error(`${where0}: slug "${p.slug}" used twice`);
      seen.add(p.slug);
      if (!p.question?.trim()) throw new Error(`${where}: question is empty`);
      if (!p.title?.trim() || !p.description?.trim()) throw new Error(`${where}: title and description are required`);
      const category = categories.get(p.category);
      if (!category) throw new Error(`${where}: category "${p.category}" is not in the file's categories`);
      if (p.type !== 'resident' && p.type !== 'oneshot') throw new Error(`${where}: type must be resident or oneshot, not "${p.type}"`);
      const permissions = p.capabilities
        .filter((c) => c !== 'pro')
        .map((c) => {
          const name = capabilities[c];
          if (!name) throw new Error(`${where}: capability "${c}" has no English name (add it to ${CAPABILITIES_FILE})`);
          return name;
        });
      const flow = p.flow.map((s) => {
        if (!SECTIONS.includes(s.section)) throw new Error(`${where}: unknown flow section "${s.section}"`);
        const condition = s.section === 'when' || s.section === 'if';
        return { section: s.section, label: SECTION_LABEL[s.section], items: s.items.map((i) => flowNode(i, condition, where)) };
      });
      const triggers = p.flow.filter((s) => s.section === 'when').flatMap((s) => s.items.map((i) => i.applet));
      return {
        product: slug,
        id: p.id,
        slug: p.slug,
        question: p.question.trim(),
        category,
        order: p.order,
        type: p.type,
        title: p.title,
        description: p.description,
        permissions,
        pro: p.pro === true,
        setup: [...new Set(p.setup.map((x) => x.label))],
        flow,
        freeTriggersOnly: triggers.length > 0 && triggers.every((a) => FREE_TRIGGERS.has(a)),
        appVersion,
        generatedAt: raw.generatedAt,
      };
    });
    const catOrder = raw.categories.map((c) => c.id);
    pages.sort((a, b) => catOrder.indexOf(a.category.id) - catOrder.indexOf(b.category.id) || a.order - b.order);
    out = {
      appVersion,
      generatedAt: raw.generatedAt,
      categories: raw.categories
        .map((c) => ({ id: c.id, name: c.name, pages: pages.filter((p) => p.category.id === c.id) }))
        .filter((c) => c.pages.length > 0),
      pages,
    };
  }
  cache.set(slug, out);
  return out;
}

export function hasAutomations(slug: string): boolean {
  return automationLibrary(slug) !== undefined;
}

/** Every automation page of a product, by category then the app's own order. Empty when it publishes none. */
export function automationPages(slug: string): AutomationPage[] {
  return automationLibrary(slug)?.pages ?? [];
}

/** Categories that have at least one preset, in the app's order, each with its pages. */
export function automationCategories(slug: string): AutomationLibrary['categories'] {
  return automationLibrary(slug)?.categories ?? [];
}

/** "a", "a and b", "a, b and c". */
export function joinAnd(items: string[]): string {
  return items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : (items[0] ?? '');
}
