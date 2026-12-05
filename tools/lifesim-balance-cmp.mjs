// מסלול חיים — compact view of one or two runs of tools/lifesim-chapters.mjs (the JSON written with --out / --write).
//   node tools/lifesim-balance-cmp.mjs run.json [other.json] [--styles=…] [--nw]
// One line per style × background: chapter 3 completed (%) on the five tracks; with a second file "a→b".
// --nw: median net worth at the end, ₪ thousands, with the 10th and 90th percentile.
import { readFileSync } from 'node:fs';
const files = process.argv.slice(2).filter((a) => !a.startsWith('--')), A = JSON.parse(readFileSync(files[0], 'utf8')), B = files[1] ? JSON.parse(readFileSync(files[1], 'utf8')) : null;
const sa = process.argv.find((x) => x.startsWith('--styles=')), nw = process.argv.includes('--nw');
const tracks = [...new Set(A.rows.map((r) => r.track))], styles = sa ? sa.split('=')[1].split(',') : [...new Set(A.rows.map((r) => r.style))], bgs = [...new Set(A.rows.map((r) => r.bg))];
const find = (o, s, t, b) => o.rows.find((r) => r.style === s && r.track === t && r.bg === b), k = (x) => Math.round(x / 1000);
const cell = (r) => (!r ? '—' : nw ? `${k(r.nw)} (${k(r.nwP10)}…${k(r.nwP90)})` : String(r.done3));
console.log(`${files[0]}: rules ${A.rules || '?'}, story ${A.story || 'off'}, ${A.seeds} seeds, unhealthy ${A.unhealthy}` + (B ? `  →  ${files[1]}: rules ${B.rules || '?'}, story ${B.story || 'off'}, unhealthy ${B.unhealthy}` : ''));
console.log('style'.padEnd(9) + 'bg'.padEnd(8) + tracks.map((t) => t.padEnd(nw ? (B ? 44 : 22) : (B ? 14 : 8))).join(''));
for (const s of styles) for (const b of bgs) console.log(s.padEnd(9) + b.padEnd(8) + tracks.map((t) => (cell(find(A, s, t, b)) + (B ? '→' + cell(find(B, s, t, b)) : '')).padEnd(nw ? (B ? 44 : 22) : (B ? 14 : 8))).join(''));
