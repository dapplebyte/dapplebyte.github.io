import type { APIRoute } from 'astro';
import { getEntry } from 'astro:content';
import { liveProducts, getCopy, getFaq } from '../lib/content';
import { SITE } from '../lib/jsonld';
import { appsAtAGlance } from '../lib/llms';
import { useT } from '../i18n/t';
import { hasPresets } from '../lib/presets';
import { gamePages } from '../lib/games';
import { automationLibrary } from '../lib/automations';
import { controllerPages, controllerHeading } from '../lib/controllers';
import { getGuides } from '../lib/guides';

// https://llmstxt.org — a short, plain-text map of the site for language models.
export const GET: APIRoute = async () => {
  const { t, tp, list } = useT('en');
  const lines: string[] = [];
  lines.push('# DappleByte', '', `> ${t('site.definition')} ${t('site.tagline')}`, '');
  const principles = list<{ title: string; body: string }>('home.principles').map((p) => p.title.replace(/\.$/, ''));
  lines.push(`${principles.join('. ')}. Contact: ${t('site.email')}. Pages exist in 19 languages; English is at the root, other languages under a prefix such as /ja/ or /zh-tw/.`, '');
  lines.push('## Studio', '', `- [About DappleByte](${SITE}/about/): what the studio is and how it works`, `- [Website privacy](${SITE}/privacy/): no cookies, no analytics`, '');
  lines.push(...(await appsAtAGlance('llms.txt', lines)));
  for (const p of await liveProducts()) {
    const copy = await getCopy(p.slug, 'en');
    const faq = await getFaq(p.slug, 'en');
    const compare = (await getEntry('compare', p.slug))?.data;
    const videos = (await getEntry('videos', p.slug))?.data.items ?? [];
    const features = (await getEntry('features', p.slug))?.data.items ?? [];
    const log = (await getEntry('changelog', `${p.slug}/en`))?.data;
    lines.push(`## ${p.name}`, '', `> ${copy.tagline}`, '');
    if (!p.playUrl) lines.push(`${p.name} is not released yet; it is coming soon to Google Play.`, '');
    if (copy.requires) lines.push(copy.requires, '');
    lines.push(`Pricing: ${tp(p.slug, 'press.priceValue', { name: p.name })}`, '');
    lines.push(`- [${p.name} overview](${SITE}/${p.slug}/): features, screenshots, requirements, pricing model`);
    lines.push(`- [Features](${SITE}/${p.slug}/features/): one page per feature`);
    for (const f of features) {
      const s = copy.sections.find((x) => x.id === f.sectionId);
      if (s) lines.push(`  - [${s.title}](${SITE}/${p.slug}/features/${f.id}/)`);
    }
    if (faq) {
      lines.push(`- [FAQ](${SITE}/${p.slug}/faq/): ${faq.sections.reduce((n, s) => n + s.entries.length, 0)} questions in ${faq.sections.length} sections`);
      for (const s of faq.sections) lines.push(`  - [${s.title}](${SITE}/${p.slug}/faq/${s.id}/): ${s.entries.length} questions`);
    }
    const guides = (await getGuides(p.slug, 'en'))?.guides ?? [];
    if (guides.length) {
      lines.push(`- [Guides](${SITE}/${p.slug}/guides/): ${guides.length} questions, one page each`);
      for (const g of guides) lines.push(`  - [${g.question}](${SITE}/${p.slug}/guides/${g.slug}/): ${g.description}`);
    }
    lines.push(`- [Support](${SITE}/${p.slug}/support/): how to get help, what to include, refunds`);
    lines.push(`- [Privacy policy](${SITE}/${p.slug}/privacy/)`);
    if (log?.entries.length) lines.push(`- [Release notes](${SITE}/${p.slug}/changelog/)`);
    if (hasPresets(p.slug)) {
      lines.push(`- [Game presets](${SITE}/${p.slug}/presets/): official per-game key layouts and genre templates`);
      for (const g of gamePages(p.slug)) {
        const how = g.input === 'controller' ? 'with a controller' : 'with keyboard and mouse';
        lines.push(`  - [How to play ${g.name} ${how}](${SITE}/${p.slug}/presets/${g.slug}/): ${g.scenes.length === 1 ? 'key table' : `key tables for ${g.scenes.length} ${g.input === 'controller' ? 'phases' : 'layouts'}`}`);
      }
    }
    const automations = automationLibrary(p.slug);
    if (automations) {
      lines.push(`- [Ready-made automations](${SITE}/${p.slug}/presets/): ${automations.pages.length} presets in ${automations.categories.length} categories`);
      for (const a of automations.pages) lines.push(`  - [${a.question}](${SITE}/${p.slug}/presets/${a.slug}/)`);
    }
    const controllers = controllerPages(p.slug);
    if (controllers.length) {
      lines.push(`- [Controllers you can test](${SITE}/${p.slug}/controllers/): which tests work over Bluetooth and USB for common controllers`);
      for (const c of controllers) lines.push(`  - [${controllerHeading(c)}](${SITE}/${p.slug}/controllers/${c.id}/)`);
    }
    lines.push(`- [Press kit](${SITE}/${p.slug}/press/): fact sheet, boilerplate, assets`);
    if (videos.length) lines.push(`- [Videos](${SITE}/${p.slug}/videos/)`);
    if (compare && !compare.draft) lines.push(`- [Compared with other apps](${SITE}/${p.slug}/compare/)`);
    if (p.playUrl) lines.push(`- [Google Play listing](${p.playUrl})`);
    if (p.sourceUrl) lines.push(`- [Source code](${p.sourceUrl})`);
    lines.push('');
  }
  lines.push('## Full text', '', `- [llms-full.txt](${SITE}/llms-full.txt): the English product pages, guides and FAQ in one file`, '');
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
