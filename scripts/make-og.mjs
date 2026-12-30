// One-off: Open Graph images (1200 × 630) in the site's style, with the site's own fonts and
// pictograms. Each image is a small HTML page captured with headless Chrome.
//   node scripts/make-og.mjs
// Needs Chrome (set CHROME_PATH if it is not in the usual macOS place) and `npm install` for the fonts.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PICTOGRAMS } from '../src/lib/pictograms.ts';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'public/og');
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const file = (p) => pathToFileURL(join(ROOT, p)).href;
const font = (pkg, name) => file(`node_modules/@fontsource/${pkg}/files/${name}.woff2`);

// The line under each product name: written for the share card, shorter than the store tagline.
const TAGLINES = {
  'relaypad': 'Remote Play controller and console streaming for PS5 and PS4 on Android.',
  'gamepad-pro': 'Map controller keys to touch. Sticks, triggers, macros, turbo. No root.',
  'whendo': 'AI automation, auto clicker and macro maker for Android. No root needed.',
  'joylink': 'Your phone as a Bluetooth gamepad, touchpad and TV remote. Nothing to install on the other side.',
  'apk-extractor': 'Extract, back up, install and move Android apps as APK and XAPK files. No root.',
  'slopswipe': 'Swipes away AI-generated videos in Shorts, TikTok and Reels, with a reason for every skip and one-tap undo.',
  'wasdo': 'Play mobile games with a keyboard and mouse: WASD, mouse look, key mapping. No root, no ADB.',
  'gamepad-tester': 'Test any controller on your phone: buttons, stick drift, input lag, vibration. No PC needed.',
};

const CSS = `
@font-face{font-family:D;font-weight:700;src:url(${font('bricolage-grotesque', 'bricolage-grotesque-latin-700-normal')})}
@font-face{font-family:S;font-weight:400;src:url(${font('instrument-sans', 'instrument-sans-latin-400-normal')})}
@font-face{font-family:S;font-weight:500;src:url(${font('instrument-sans', 'instrument-sans-latin-500-normal')})}
@font-face{font-family:M;font-weight:500;src:url(${font('jetbrains-mono', 'jetbrains-mono-latin-500-normal')})}
*{box-sizing:border-box;margin:0}
html,body{width:1200px;height:630px;background:#14120E;color:#F5EFE2;font:400 30px/1.35 S,sans-serif;overflow:hidden}
.block{position:absolute;inset:36px;background:#211E17;padding:52px 56px;display:grid;grid-template-columns:minmax(0,1fr) var(--art);gap:44px;align-items:center;
  clip-path:polygon(44px 0,100% 0,100% calc(100% - 44px),calc(100% - 44px) 100%,0 100%,0 44px)}
.block::before{content:"";position:absolute;inset:0;background:radial-gradient(rgba(255,236,200,.08) 1px,transparent 1.7px) 0 0/26px 26px;
  -webkit-mask:radial-gradient(ellipse at 80% 40%,#000 25%,transparent 75%)}
.block::after{content:"";position:absolute;inset:24px;--h:linear-gradient(var(--c),var(--c)) no-repeat;
  background:var(--h) 100% 0/30px 3px,var(--h) 100% 0/3px 30px,var(--h) 0 100%/30px 3px,var(--h) 0 100%/3px 30px}
.txt{position:relative;display:flex;flex-direction:column;height:100%}
.brand{display:flex;align-items:center;gap:14px;font:700 30px/1 D,sans-serif;letter-spacing:-.02em}
.brand svg{width:40px;height:40px}
.mid{margin-block:auto;padding-bottom:10px}
.id{display:flex;align-items:center;gap:22px;margin-bottom:22px}
.id img{width:104px;height:104px;border-radius:22%}
h1{font:700 var(--h1) / 1.02 D,sans-serif;letter-spacing:-.035em}
h1 em{font-style:normal;color:#F2C14E}
p{color:#B8B09F;max-width:18.5em}
.url{font:500 20px/1 M,monospace;letter-spacing:.07em;text-transform:uppercase;color:var(--c)}
.art{position:relative;color:#F5EFE2}
.tile{--tilebg:color-mix(in srgb,var(--c) 15%,#27231B);background:var(--tilebg);aspect-ratio:4/3;
  clip-path:polygon(18px 0,100% 0,100% calc(100% - 18px),calc(100% - 18px) 100%,0 100%,0 18px)}
.art svg{display:block;width:100%;height:100%}
.pg .ln{fill:none;stroke:currentColor;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}
.pg .fb{fill:var(--tilebg)}
.pg .fa{fill:var(--c);stroke:currentColor;stroke-width:2.5;stroke-linejoin:round}
.pg .so{fill:currentColor}
.pg .da{fill:none;stroke:currentColor;stroke-width:2.5;stroke-linecap:round;stroke-dasharray:.1 7.5}
.pg .dim{opacity:.38}
.pg .thick{stroke-width:7}
.pg .tx{font:700 14px S,sans-serif;text-anchor:middle;fill:currentColor}
.pg .tx.on{fill:#14130f}
`;

const MARK = `<svg viewBox="0 0 28 28"><rect width="28" height="28" rx="6" fill="#F2C14E"/><circle cx="10" cy="11" r="3.2" fill="#14120E"/><circle cx="18.5" cy="9.5" r="2.2" fill="#14120E"/><circle cx="17" cy="18" r="3.6" fill="#14120E"/><circle cx="9" cy="19.5" r="1.8" fill="#14120E"/></svg>`;
const pictogram = (name) => `<svg class="pg" viewBox="${PICTOGRAMS[name].viewBox}">${PICTOGRAMS[name].body}</svg>`;
const page = (vars, body) => `<!doctype html><meta charset="utf-8"><style>${CSS}</style><div class="block" style="${vars}">${body}</div>`;

const pages = {
  dapplebyte: page(
    '--c:#F2C14E;--art:470px',
    `<div class="txt"><div class="brand">${MARK}DappleByte</div>
      <div class="mid"><h1 style="--h1:74px">Small, useful apps, <em>made with care.</em></h1></div>
      <div class="url">An independent studio building Android apps</div></div>
     <div class="art" style="--tilebg:#2B271E">${pictogram('hero')}</div>`,
  ),
};

for (const f of readdirSync(join(ROOT, 'src/content/products')).filter((n) => n.endsWith('.json'))) {
  const product = JSON.parse(readFileSync(join(ROOT, 'src/content/products', f), 'utf8'));
  const { slug, name } = product;
  if (!TAGLINES[slug]) throw new Error(`make-og: no tagline for ${slug}`);
  const art = PICTOGRAMS[slug]
    ? `<div class="art"><div class="tile">${pictogram(slug)}</div></div>`
    : `<div class="art"><img src="${file(`public/${slug}/icon.png`)}" style="width:100%;border-radius:22%"></div>`;
  // Long names step down so they stay on one or two lines beside the icon.
  const size = name.length > 14 ? 54 : name.length > 10 ? 64 : 76;
  pages[slug] = page(
    `--c:${product.accent.bright};--art:400px`,
    `<div class="txt"><div class="brand">${MARK}DappleByte</div>
      <div class="mid"><div class="id"><img src="${file(`public/${slug}/icon.png`)}"><h1 style="--h1:${size}px">${name}</h1></div><p>${TAGLINES[slug]}</p></div>
      <div class="url">dapplebyte.com/${slug}</div></div>${art}`,
  );
}

if (!existsSync(CHROME)) throw new Error(`make-og: Chrome not found at ${CHROME} (set CHROME_PATH)`);
mkdirSync(OUT, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'og-'));
try {
  for (const [name, html] of Object.entries(pages)) {
    const src = join(tmp, `${name}.html`);
    writeFileSync(src, html);
    execFileSync(CHROME, ['--headless=new', '--hide-scrollbars', '--allow-file-access-from-files', '--force-device-scale-factor=1',
      '--virtual-time-budget=3000', '--window-size=1200,630', `--user-data-dir=${join(tmp, 'profile')}`, `--screenshot=${join(OUT, `${name}.png`)}`, pathToFileURL(src).href], { stdio: 'ignore' });
    console.log('og', name);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
}
