import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * One English page per common controller for a controller tester: `/<product>/controllers/<id>/`, plus a hub.
 *
 * Source: `src/content/controller-facts/<slug>.json`, exported from the app's own rules for which test works over
 * Bluetooth and over USB on which Android version. Each cell is a word from `CELL` below; an unknown word, a missing
 * test or a duplicate id fails the build.
 */

const ROOT = process.cwd();
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const HEX4 = /^[0-9A-F]{4}$/;

/** Cell word → what the page says. */
const CELL: Record<string, string> = {
  yes: 'Yes',
  yes_android12: 'Yes, on Android 12 or newer',
  yes_android8: 'Yes, on Android 8.0 or newer',
  yes_android10: 'Yes, on Android 10 or newer',
  depends: 'Depends on the controller; Device Info shows what yours reports',
  depends_android12: "On Android 12 or newer, when the phone's driver exposes the light",
  usually_no: 'Usually not on Android',
  no: 'No',
  no_use_bluetooth: 'Not over USB; connect over Bluetooth instead',
  not_applicable: "This controller doesn't have one",
};

/** Test id → row name, in table order. */
const TESTS: Record<string, string> = {
  buttons: 'Buttons',
  sticks: 'Sticks and stick drift',
  triggers: 'Triggers',
  vibration: 'Vibration',
  led: 'LED / light bar',
  motion: 'Motion sensors (gyroscope)',
  touchpad: 'Touchpad',
  battery: 'Battery level',
};

type Brand = 'playstation' | 'xbox' | 'nintendo' | 'generic';

interface RawController {
  id: string;
  name: string;
  aliases?: string[];
  brand: Brand;
  maker: string;
  vendorId?: string;
  productIds?: string[];
  cells: Record<string, { bluetooth: string; usb: string }>;
  notes?: string[];
  lastTested?: { on: string; device: string; what: string };
}

interface RawFacts {
  app: string;
  generatedAt: string;
  tests: string[];
  controllers: RawController[];
}

export interface ControllerRow {
  test: string;
  name: string;
  bluetooth: string;
  usb: string;
}

export interface ControllerPage {
  product: string;
  id: string;
  name: string;
  aliases: string[];
  brand: Brand;
  maker: string;
  /** `VID:PID` pairs, upper-case hex. Empty when the page covers no single model. */
  usbIds: string[];
  rows: ControllerRow[];
  notes: string[];
  lastTested?: { on: string; device: string; what: string };
  generatedAt: string;
}

const cache = new Map<string, ControllerPage[]>();

/** Every controller page of a product, in the file's order. Empty when it publishes none. */
export function controllerPages(slug: string): ControllerPage[] {
  const cached = cache.get(slug);
  if (cached) return cached;
  const rel = `src/content/controller-facts/${slug}.json`;
  const file = join(ROOT, rel);
  const out: ControllerPage[] = [];
  if (existsSync(file)) {
    const raw = JSON.parse(readFileSync(file, 'utf8')) as RawFacts;
    if (!DATE.test(raw.generatedAt ?? '')) throw new Error(`${rel}: generatedAt must be YYYY-MM-DD`);
    const unknownTest = raw.tests.find((t) => !TESTS[t]);
    if (unknownTest) throw new Error(`${rel}: test "${unknownTest}" has no row name (add it to TESTS in src/lib/controllers.ts)`);
    const missingTest = Object.keys(TESTS).find((t) => !raw.tests.includes(t));
    if (missingTest) throw new Error(`${rel}: tests must include "${missingTest}"`);
    const seen = new Set<string>();
    for (const c of raw.controllers) {
      const where = `${rel} controller ${c.id}`;
      if (!ID.test(c.id ?? '')) throw new Error(`${where}: bad id`);
      if (seen.has(c.id)) throw new Error(`${rel}: id "${c.id}" used twice`);
      seen.add(c.id);
      if (!c.name?.trim() || !c.maker?.trim()) throw new Error(`${where}: name and maker are required`);
      if (!['playstation', 'xbox', 'nintendo', 'generic'].includes(c.brand)) throw new Error(`${where}: unknown brand "${c.brand}"`);
      if (c.lastTested && !DATE.test(c.lastTested.on ?? '')) throw new Error(`${where}: lastTested.on must be YYYY-MM-DD`);
      const usbIds: string[] = [];
      if (c.vendorId) {
        const vid = c.vendorId.toUpperCase();
        if (!HEX4.test(vid)) throw new Error(`${where}: bad vendorId "${c.vendorId}"`);
        for (const p of c.productIds ?? []) {
          const pid = p.toUpperCase();
          if (!HEX4.test(pid)) throw new Error(`${where}: bad productId "${p}"`);
          usbIds.push(`${vid}:${pid}`);
        }
      }
      const rows = raw.tests.map((test) => {
        const cell = c.cells?.[test];
        if (!cell) throw new Error(`${where}: no cell for test "${test}"`);
        const show = (word: string, how: string) => {
          const text = CELL[word];
          if (!text) throw new Error(`${where}: ${test}.${how} "${word}" is not a known cell word (add it to CELL in src/lib/controllers.ts)`);
          return text;
        };
        return { test, name: TESTS[test], bluetooth: show(cell.bluetooth, 'bluetooth'), usb: show(cell.usb, 'usb') };
      });
      out.push({
        product: slug,
        id: c.id,
        name: c.name,
        aliases: c.aliases ?? [],
        brand: c.brand,
        maker: c.maker,
        usbIds,
        rows,
        notes: c.notes ?? [],
        lastTested: c.lastTested,
        generatedAt: raw.generatedAt,
      });
    }
  }
  cache.set(slug, out);
  return out;
}

export function hasControllers(slug: string): boolean {
  return controllerPages(slug).length > 0;
}

/** "a PS5 DualSense", "an Xbox One Wireless Controller". */
export function withArticle(name: string): string {
  return `${/^(Xbox|[AEIOU])/i.test(name) ? 'an' : 'a'} ${name}`;
}

/** The page's H1, also used as its link text elsewhere. */
export function controllerHeading(p: Pick<ControllerPage, 'brand' | 'name'>): string {
  return p.brand === 'generic' ? 'How to test any Bluetooth or USB controller on Android' : `How to test ${withArticle(p.name)} on Android`;
}
