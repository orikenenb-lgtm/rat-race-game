// מסלול חיים — golden-state test (task T2-04). Run: node tests/lifesim_golden.test.mjs
// The fixture tests/fixtures/lifesim/golden-schema1.json was written ONCE by the one-file js/lifesim/sim.js of commit f2d4b97
// (schema 1). This test plays the same 2,400 lives (200 seeds × 3 backgrounds × 4 scripted players × 60 months) with the
// current code under the schema-1 rules and requires byte-identical states (compared by SHA-256 of the JSON text at months
// 12, 36 and 60), and continues eight stored schema-1 saves for twelve months each.
import * as L from '../js/lifesim/index.js';
import { goldenRun, continueSaves, readFixture, optsFor } from '../tools/lifesim-golden.mjs';

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL ' + msg); } };
const f = readFixture(), opt = optsFor(L);
const g = goldenRun(L, opt);
const keys = Object.keys(f.runs); const diff = keys.filter((k) => g.runs[k] !== f.runs[k]);
ok(keys.length === 2400 && Object.keys(g.runs).length === 2400, 'golden: 2,400 lives in the fixture and in this run');
ok(g.ticks === f.ticks, `golden: the same number of months was lived (${g.ticks} vs ${f.ticks})`);
for (const p of ['steady', 'spender', 'idle', 'chaos']) for (const bg of ['rich', 'middle', 'poor']) {
  const bad = diff.filter((k) => k.startsWith(p + '/' + bg + '/'));
  ok(bad.length === 0, `golden: ${p} / ${bg}: 200 lives byte-identical to schema 1` + (bad.length ? ` — ${bad.length} differ, first ${bad[0]}` : ''));
}
for (const r of continueSaves(L, f, opt)) ok(r.loaded && r.ok, `golden: schema-1 save "${r.name}" loads and its next 12 months are identical` + (r.loaded ? '' : ' — did not load'));
for (let i = 0; i < f.saves.length; i++) ok(g.saves[i].after12 === f.saves[i].after12, `golden: life "${f.saves[i].name}" replayed from the opening reaches the same state`);
console.log(`schema ${L.SCHEMA}: ${keys.length - diff.length}/${keys.length} lives identical, ${g.ticks} months`);
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
