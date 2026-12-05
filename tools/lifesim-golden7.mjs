// מסלול חיים — complete schema-6 save texts, recorded before schema 7 (the migration fixtures for 6 → 7).
//   node tools/lifesim-golden7.mjs --write    only possible while the core is schema 6 (run once on commit 622a01a, work/life-rc)
//   node tools/lifesim-golden7.mjs            load every stored save with the current code, migrate, check
// Lives on rules 3, 4 and 5 stopped in different places: the first day, a steady year, chapter 2, chapter 3 with a flat abroad,
// a studio on a mortgage with fund units, a dice roll in flight. tests/lifesim_contracts.test.mjs plays each one on.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const FIXTURE = new URL('../tests/fixtures/lifesim/golden-schema6.json', import.meta.url);
export const readFixture = () => JSON.parse(readFileSync(FIXTURE, 'utf8'));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const L = await import('../js/lifesim/index.js');
  if (process.argv.includes('--write')) {
    if (L.SCHEMA !== 6) { console.error('refused: the fixture is the record of schema 6 and can only be written by schema-6 code'); process.exit(2); }
    const W = await import('../tests/lib/lifesim_world.mjs'), P = L.property, saves = [], S = (x) => x * 100;
    const keep = (name, st, note) => { const p = L.problems(st); if (p.length) throw new Error(name + ': ' + p.join('; ')); saves.push({ name, note, seed: st.seed, flow: st.flow.state, month: st.month, day: st.clock.day, rules: st.rules, chapter: st.world ? st.world.chapter : 1, text: L.storage.serialize(st) }); };
    { const st = L.generateOpening(201, { bg: 'middle', rules: 5 }); keep('r5-day-one', st, 'rules 5, nothing played'); }
    { const st = L.generateOpening(202, { bg: 'poor', rules: 5 }); W.month(st, W.steady, 14); keep('r5-steady-14', st, 'rules 5, fourteen steady months'); }
    { let st = null; for (let seed = 203; seed < 280 && !st; seed++) { const s = L.generateOpening(seed, { bg: 'middle', rules: 5 }); W.month(s, W.steady, 70); if (s.world.chapter >= 2 && s.status === 'active') st = s; } if (!st) throw new Error('no chapter 2'); keep('r5-chapter2', st, 'rules 5, chapter 2 or later'); }
    { const st = W.employed(204, { months: 6, cash: S(600000) }); W.forceChapter(st, 3); W.month(st, W.steady, 1); const o = L.worldDecisions.offerOf(st, 'flat_pt'); st.world.offerN.flat_pt = o.n; const r = P.buy(st, o, {}); if (!r.ok) throw new Error('flat ' + r.reason); W.month(st, W.steady, 4); keep('r5-flat-abroad', st, 'rules 5, chapter 3, a flat in Portugal'); }
    { const st = W.employed(205, { months: 8, cash: S(200000) }); const o = P.genOffer(st, 'studio', 1), r = P.buy(st, o, { down: Math.ceil(o.price * 0.3), months: 240 }); if (!r.ok) throw new Error('studio ' + r.reason); W.month(st, W.steady, 6); L.invest.buyFund(st, S(3000)); keep('r5-studio-fund', st, 'rules 5, a studio on a mortgage and fund units'); }
    { const st = L.generateOpening(206, { bg: 'rich', rules: 4 }); W.month(st, W.steady, 20); keep('r4-steady-20', st, 'rules 4, twenty steady months'); }
    { const st = L.generateOpening(207, { bg: 'middle', rules: 3 }); W.month(st, W.steady, 12); keep('r3-steady-12', st, 'rules 3, twelve steady months'); }
    { const st = L.generateOpening(208, { bg: 'poor', rules: 5 }); W.month(st, W.steady, 3); L.game.dispatch(st, { type: 'roll' }); keep('r5-mid-rolling', st, 'rules 5, dice drawn, animation not finished'); }
    writeFileSync(FIXTURE, JSON.stringify({ note: 'schema-6 save texts — written once by tools/lifesim-golden7.mjs on commit 622a01a (work/life-rc). Do not regenerate.', saves }) + '\n');
    console.log(`written: ${saves.length} saves — ` + saves.map((s) => s.name + ' [' + s.flow + ', m' + s.month + ', rules ' + s.rules + ', ch ' + s.chapter + ']').join(', '));
  } else {
    const f = readFixture(); let ok = 0;
    for (const s of f.saves) { const r = L.storage.parse(s.text); if (r.ok && !L.problems(r.state).length) ok++; else console.log('FAIL ' + s.name + ' ' + (r.reason || '') + ' ' + JSON.stringify(r.problems || '').slice(0, 300)); }
    console.log(`${ok}/${f.saves.length} schema-6 saves load healthy on schema ${L.SCHEMA}`);
    process.exit(ok === f.saves.length ? 0 : 1);
  }
}
