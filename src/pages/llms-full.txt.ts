import type { APIRoute } from 'astro';
import { getEntry } from 'astro:content';
import { liveProducts, getCopy, getFaq } from '../lib/content';
import { SITE } from '../lib/jsonld';
import { appsAtAGlance } from '../lib/llms';
import { getGuides, guideMarkdown } from '../lib/guides';
import { useT } from '../i18n/t';

// The English product pages, guides and FAQ as one Markdown document.
export const GET: APIRoute = async () => {
  const { t, tp, list } = useT('en');
  const out: string[] = [];
  out.push('# DappleByte', '', t('site.definition'), '', t('site.tagline'), '');
  out.push(...(await appsAtAGlance('llms-full.txt', out)));
  out.push('## How we work', '');
  for (const p of list<{ title: string; body: string }>('home.principles')) out.push(`- **${p.title}** ${p.body.replace('{email}', 'hello@dapplebyte.com')}`);
  out.push('');
  for (const p of await liveProducts()) {
    const copy = await getCopy(p.slug, 'en');
    const faq = await getFaq(p.slug, 'en');
    const log = (await getEntry('changelog', `${p.slug}/en`))?.data;
    out.push(`# ${p.name}`, '', `${copy.tagline}`, '');
    out.push(`- Website: ${SITE}/${p.slug}/`);
    out.push(p.playUrl ? `- Google Play: ${p.playUrl}` : '- Google Play: coming soon (not released yet)');
    if (p.sourceUrl) out.push(`- Source code (${p.sourceLicense}): ${p.sourceUrl}`);
    if (p.minOs) out.push(`- Requires: ${p.minOs} or later. ${copy.requires ?? ''}`.trim());
    if (p.versions.length) out.push(`- Current version: ${p.versions.at(-1)!.name}`);
    out.push(`- Price: ${tp(p.slug, 'press.priceValue', { name: p.name })}`);
    out.push('');
    for (const s of copy.sections) {
      if (s.id === 'intro') continue;
      out.push(`## ${s.title}`, '');
      for (const para of s.paragraphs) out.push(para, '');
      for (const b of s.bullets) out.push(`- ${b}`);
      if (s.bullets.length) out.push('');
    }
    if (faq) {
      out.push(`# ${p.name} FAQ`, '');
      for (const s of faq.sections) {
        out.push(`## ${s.title}`, '', `${SITE}/${p.slug}/faq/${s.id}/`, '');
        for (const e of s.entries) {
          out.push(`### ${e.q}`, '', ...e.a.flatMap((a) => [a, '']));
        }
      }
    }
    const guides = (await getGuides(p.slug, 'en'))?.guides ?? [];
    if (guides.length) {
      out.push(`# ${p.name} guides`, '');
      for (const g of guides) {
        out.push(`## ${g.question}`, '', `${SITE}/${p.slug}/guides/${g.slug}/`, '', g.answer, '');
        for (const s of g.sections) out.push(`### ${s.heading}`, '', ...s.blocks.flatMap((b) => [...guideMarkdown(b), '']));
      }
    }
    if (log?.entries.length) {
      out.push(`# ${p.name} release notes`, '');
      for (const e of log.entries) {
        out.push(`## Version ${e.name}${e.date ? ` (${e.date})` : ''}`, '', ...e.items.map((i) => `- ${i}`), '');
      }
    }
  }
  return new Response(out.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
