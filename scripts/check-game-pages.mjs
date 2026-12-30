// Checks src/content/game-pages/<locale>.json with the rules of the build (scripts/game-pages.mjs).
// Errors: a page sentence or key name is missing, a {placeholder} or plural form is wrong, or en.json differs from the
// preset library. Warnings: a game's action or scene name is not translated; that language just has no page for the game.
// `npm run check:game-pages [-- [--strict] <locale>…]`; `--strict` makes warnings fail too (for finished translations).
import { ROOT } from './lib.mjs';
import { gapLines, readGamePageFiles } from './game-pages.mjs';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const only = args.filter((a) => a !== '--strict');
const { reports } = readGamePageFiles(ROOT);
const unknown = only.filter((s) => !reports.some((r) => r.slug === s));
for (const slug of unknown) console.error(`[game-pages] ${slug}: file missing`);
let errorCount = unknown.length;
let warningCount = 0;
let pageCount = 0;
for (const report of reports) {
  const { slug, keys, errors, warnings, gaps, same } = report;
  if (only.length && !only.includes(slug)) continue;
  const problems = [errors.length && `${errors.length} error(s)`, warnings.length && `${warnings.length} warning(s)`].filter(Boolean);
  console.log(`[game-pages] ${slug}: ${problems.length ? problems.join(', ') : `ok, ${keys} keys`}`);
  for (const e of errors) console.error(`  - error: ${e}`);
  for (const w of warnings) console.warn(`  - warning: ${w}`);
  for (const line of gapLines(report)) console.warn(`  > ${line}`);
  if (same.length) console.log(`  ${same.length} identical to English (fine for names like Tab or Esc): ${same.join(', ')}`);
  errorCount += errors.length;
  warningCount += warnings.length;
  pageCount += gaps.length;
}
console.log(`[game-pages] total: ${errorCount} error(s), ${warningCount} warning(s), ${pageCount} page(s) left out`);
if (errorCount || (strict && warningCount)) {
  console.error('[game-pages] FAILED');
  process.exit(1);
}
