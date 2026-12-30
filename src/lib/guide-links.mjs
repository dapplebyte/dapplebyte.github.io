// Guide text is plain: a page of this site written as `dapplebyte.com/wasdo/privacy/` and a studio address such as
// `feedback@dapplebyte.com` become links when the page renders. Shared by the pages and scripts/check-guides.mjs.
const LINK = /[a-z0-9._-]+@dapplebyte\.com|(?:https:\/\/)?dapplebyte\.com\/(?:[a-z0-9-]+\/)*/g;

/**
 * Splits a text into plain and linked parts, in order. `href` is a site path (`/wasdo/privacy/`, no locale prefix) or `mailto:`.
 * @param {string} text
 * @returns {{ text: string, href?: string }[]}
 */
export function linkParts(text) {
  const out = [];
  let at = 0;
  for (const m of text.matchAll(LINK)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    out.push({ text: m[0], href: m[0].includes('@') ? `mailto:${m[0]}` : m[0].slice(m[0].indexOf('/', m[0].indexOf('dapplebyte.com'))) });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}
