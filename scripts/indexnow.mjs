// IndexNow: tell Bing (and the other IndexNow engines) which pages changed in a deploy.
//
//   node scripts/indexnow.mjs list [--since <commit>] [--out <file>]
//       After `astro build`: reads dist/sitemap-*.xml and lists the URLs whose lastmod is newer than
//       the commit date of <commit> (the last deployed commit). Without --since, or when the commit
//       can't be found, lists every URL.
//   node scripts/indexnow.mjs submit <file>
//       After the deploy: POSTs those URLs to api.indexnow.org in batches.
//
// The key is public by design: public/<KEY>.txt holds it so engines can check we own the host.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';

const HOST = 'dapplebyte.com';
const KEY = '42d2b1c38708ca80f78f6a0a7f604aba';
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const BATCH = 10000;

function arg(name) {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
}

function commitDate(sha) {
  if (!sha || /^0+$/.test(sha)) return undefined;
  try {
    const iso = execFileSync('git', ['show', '-s', '--format=%cI', sha], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return iso ? new Date(iso) : undefined;
  } catch {
    return undefined;
  }
}

function sitemapEntries() {
  const out = [];
  for (const file of readdirSync('dist').filter((f) => /^sitemap-\d+\.xml$/.test(f))) {
    const xml = readFileSync(`dist/${file}`, 'utf8');
    for (const [, body] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
      const loc = body.match(/<loc>([^<]+)<\/loc>/)?.[1];
      const lastmod = body.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1];
      if (loc) out.push({ loc, lastmod: lastmod ? new Date(lastmod) : undefined });
    }
  }
  return out;
}

function list() {
  const since = commitDate(arg('--since'));
  const entries = sitemapEntries();
  if (entries.length === 0) throw new Error('no URLs in dist/sitemap-*.xml: run `astro build` first');
  // A page without lastmod can't tell whether it changed: send it only on a full submission.
  const urls = since ? entries.filter((e) => e.lastmod && e.lastmod > since).map((e) => e.loc) : entries.map((e) => e.loc);
  const text = urls.join('\n') + (urls.length ? '\n' : '');
  const out = arg('--out');
  if (out) writeFileSync(out, text);
  else process.stdout.write(text);
  console.error(`indexnow: ${urls.length} of ${entries.length} URLs ${since ? `changed since ${since.toISOString()}` : '(full list)'}`);
}

async function submit() {
  const file = process.argv[3];
  if (!file || !existsSync(file)) throw new Error('usage: indexnow.mjs submit <file>');
  const urls = readFileSync(file, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);
  if (urls.length === 0) {
    console.log('indexnow: nothing changed, nothing to submit');
    return;
  }
  for (let i = 0; i < urls.length; i += BATCH) {
    const urlList = urls.slice(i, i + BATCH);
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }),
    });
    // 200 OK and 202 Accepted (key not checked yet) are both success.
    if (res.status !== 200 && res.status !== 202) {
      throw new Error(`indexnow: HTTP ${res.status} ${await res.text()}`);
    }
    console.log(`indexnow: submitted ${urlList.length} URLs (HTTP ${res.status})`);
  }
}

const cmd = process.argv[2];
if (cmd === 'list') list();
else if (cmd === 'submit') await submit();
else {
  console.error('usage: indexnow.mjs list [--since <commit>] [--out <file>] | submit <file>');
  process.exit(2);
}
