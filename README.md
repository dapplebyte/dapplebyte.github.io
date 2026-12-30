# dapplebyte.com

Source of the DappleByte studio website: a static, multilingual (19 languages) Astro site deployed to GitHub Pages on every push to `main`.

```sh
npm install
npm run dev        # http://localhost:4321
npm run build      # output in dist/, then checks internal links, hreflang and JSON-LD
npm run check:i18n # every locale has the same UI string keys as English
npm run check:guides # every translated guide has the same structure as the English one
npm run check:game-pages # language files of the Wasdo game pages
```

## How content gets here

- `src/content/products/*.json` — one file per app: links, versions, accent colours. Hand-written.
- `src/content/product-copy`, `faq`, `changelog`, `privacy` — generated from each app's own repository (store listing, in-app FAQ strings, release notes, privacy policy) by `npm run extract`. Do not edit by hand; fix the source and re-run.
- `src/content/features`, `videos`, `compare` — hand-written structure; text comes from the generated copy or `src/i18n`.
- `src/content/guides/<slug>/<locale>.json` — question pages, one per guide. Hand-written; a language gets its pages once its file has every English guide.
- `src/i18n/<locale>.json` — the website's own words. English is the source; the other 18 files mirror its keys.
- `src/content/game-pages/<locale>.json` — the words of the Wasdo game pages. A language gets those pages when its file is there. A missing sentence or key name fails the build; a missing action or scene name only leaves out that language's pages of the games that use it, with a warning (`npm run check:game-pages -- --strict` treats it as an error).
- `products.local.json` (gitignored) tells the extract scripts where each app's repository lives on this machine. See `products.local.example.json`.

English pages live at the root, other languages under a prefix (`/ja/`, `/zh-tw/`, …). Every page links its translations with `hreflang`, and `/llms.txt` lists the site for language models.
