// Generates src/i18n/{en,hi,bho}.json from scripts/i18n/*.mjs and checks: no duplicates, 3 non-empty strings per key,
// identical {{placeholders}} in every language.  Run: npm run i18n
import { writeFileSync } from 'node:fs';
import core from './i18n/core.mjs';
import farmer2 from './i18n/farmer2.mjs';
import pub from './i18n/public.mjs';
const parts = [core, farmer2, pub];
const S = {};
const errors = [];
for (const p of parts) for (const [k, v] of Object.entries(p)) { if (S[k]) errors.push(`duplicate key ${k}`); S[k] = v; }
const vars = (s) => [...s.matchAll(/{{(\w+)}}/g)].map((m) => m[1]).sort().join(',');
for (const [k, v] of Object.entries(S)) {
  if (!Array.isArray(v) || v.length !== 3 || v.some((x) => !x || typeof x !== 'string')) errors.push(`${k}: needs 3 non-empty strings`);
  else if (new Set(v.map(vars)).size !== 1) errors.push(`${k}: placeholders differ (${v.map(vars).join(' | ')})`);
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
['en', 'hi', 'bho'].forEach((l, i) => {
  const out = {};
  for (const [k, v] of Object.entries(S)) {
    const ps = k.split('.');
    let o = out;
    ps.slice(0, -1).forEach((p) => (o = o[p] ??= {}));
    o[ps[ps.length - 1]] = v[i];
  }
  writeFileSync(new URL(`../src/i18n/${l}.json`, import.meta.url), JSON.stringify(out, null, 1) + '\n');
});
console.log(`${Object.keys(S).length} keys × 3 languages written`);
