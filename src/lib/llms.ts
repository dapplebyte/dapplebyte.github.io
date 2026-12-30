import { getEntry } from 'astro:content';
import { liveProducts, getCopy } from './content';
import { SITE } from './jsonld';
import { useT } from '../i18n/t';
import { hasPresets } from './presets';
import { gamePages } from './games';
import { hasAutomations } from './automations';
import { getGuides } from './guides';

/** Some readers only take the start of a text file: every app's essentials have to end within this many bytes. */
const MAX_BYTES = 10000;

/**
 * "Apps at a glance", the first section on the apps in llms.txt and llms-full.txt: one entry per live product with
 * what it is, its selling points, requirements, price and main links. `before` is the text already in the file;
 * the build fails when the section ends past MAX_BYTES (shorten the entries, don't drop a product).
 */
export async function appsAtAGlance(file: string, before: string[]): Promise<string[]> {
  const { t, tp, listp, pairs } = useT('en');
  const lines = ['## Apps at a glance', ''];
  for (const p of await liveProducts()) {
    const copy = await getCopy(p.slug, 'en');
    const compare = (await getEntry('compare', p.slug))?.data;
    const latest = p.versions.at(-1);
    const games = gamePages(p.slug).map((g) => g.name);
    const url = `${SITE}/${p.slug}/`;
    const answer = pairs(`products.${p.slug}.answer`).length > 0;
    lines.push(`- [${p.name}](${url}): ${answer ? `${tp(p.slug, 'answer.what')} ${tp(p.slug, 'answer.how')}` : copy.tagline}`);
    // The answer copy already says what the selling points say.
    if (!answer) for (const point of listp<string>(p.slug, 'heroPoints')) lines.push(`  - ${point}`);
    const facts = [
      p.minOs && `Requires: ${t('facts.minOs', { version: p.minOs })}`,
      latest && `Current version: ${latest.name}`,
      !p.playUrl && 'Not released yet, coming soon to Google Play',
    ].filter(Boolean);
    if (facts.length) lines.push(`  - ${facts.join('. ')}`);
    lines.push(`  - Pricing: ${tp(p.slug, 'press.priceValue', { name: p.name })}`);
    if (games.length) lines.push(`  - Games with a ready-made preset: ${games.join(', ')}`);
    const links = [
      `[FAQ](${url}faq/)`,
      (await getGuides(p.slug, 'en')) && `[Guides](${url}guides/)`,
      hasPresets(p.slug) && `[Game presets](${url}presets/)`,
      hasAutomations(p.slug) && `[Ready-made automations](${url}presets/)`,
      compare && !compare.draft && `[Compared with other apps](${url}compare/)`,
    ].filter(Boolean);
    lines.push(`  - More: ${links.join(', ')}`);
  }
  lines.push('');
  const end = Buffer.byteLength([...before, ...lines].join('\n'));
  if (end > MAX_BYTES) throw new Error(`${file}: "Apps at a glance" ends at byte ${end}, limit ${MAX_BYTES} (shorten the entries in src/lib/llms.ts)`);
  return lines;
}
