// מסלול חיים — complete schema-4 save texts, recorded before schema 5 (the migration fixtures for 4 → 5).
//   node tools/lifesim-golden4.mjs --write    only possible while the core is schema 4 (run once on commit 4228039, work/life-3d)
//   node tools/lifesim-golden4.mjs            load every stored save with the current code, migrate, check
// Board lives stopped in different places — on the board (each background), in the middle of a roll, inside the shop scene,
// on the confirmation sheet, with a shop, with chapter 1 already opened, in a debt arrangement, and lives on rules 1 and 2.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const FIXTURE = new URL('../tests/fixtures/lifesim/golden-schema4.json', import.meta.url);
export const readFixture = () => JSON.parse(readFileSync(FIXTURE, 'utf8'));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const L = await import('../js/lifesim/index.js');
  if (process.argv.includes('--write')) {
    if (L.SCHEMA !== 4) { console.error('refused: the fixture is the record of schema 4 and can only be written by schema-4 code'); process.exit(2); }
    const P = await import('./lifesim-pilot.mjs'), G = L.game, saves = [];
    const keep = (name, st, note) => { const p = L.problems(st); if (p.length) throw new Error(name + ': ' + p.join('; ')); saves.push({ name, note, seed: st.seed, flow: st.flow.state, month: st.month, day: st.clock.day, rules: st.rules, chapterOpen: st.goals.completedMonth, text: L.storage.serialize(st) }); };
    for (const [seed, bg] of [[11, 'rich'], [12, 'middle'], [13, 'poor']]) { const st = L.generateOpening(seed, { bg }); P.play(st, P.makePilot('decliner', { turns: 30, policy: P.steadyPlan })); keep('board-' + bg + '-30turns', st, 'steady plan, 30 turns'); }
    { const st = L.generateOpening(21, { bg: 'middle' }); P.play(st, P.makePilot('decliner', { turns: 7, policy: P.steadyPlan })); G.dispatch(st, { type: 'roll' }); keep('mid-rolling', st, 'dice drawn, animation not finished'); G.dispatch(st, { type: 'rollDone' }); G.dispatch(st, { type: 'moveDone' }); keep('mid-landing', st, 'before the landing is applied'); }
    { const st = P.inShop(31, { bg: 'middle', cash: 9000000 }); keep('scene-active', st, 'inside the shop scene'); const r = G.dispatch(st, { type: 'propose', kind: 'decline' }); if (!r.ok) throw new Error('decline'); keep('scene-confirm', st, 'a proposal on the confirmation sheet'); }
    { const st = P.inShop(41, { bg: 'middle', cash: 20000000 }); P.play(st, P.makePilot('naive', { turns: 0 })); P.play(st, P.makePilot('decliner', { turns: 48, policy: P.steadyPlan })); if (!st.assets.length) throw new Error('no shop'); keep('shop-48turns', st, 'shop bought at the asking price, 48 turns on'); }
    { let st = null; for (let seed = 60; seed < 90 && !st; seed++) { const s = L.generateOpening(seed, { bg: 'middle' }); P.play(s, P.makePilot('decliner', { turns: 150, policy: P.steadyPlan })); if (s.goals.completedMonth != null && s.status === 'active') st = s; } if (!st) throw new Error('no life opened chapter 1'); keep('chapter1-open', st, 'chapter 1 was opened under schema 4 (month ' + st.goals.completedMonth + ')'); }
    { const st = L.generateOpening(4, { bg: 'poor', tpl: 'p2' }); P.play(st, P.makePilot('decliner', { turns: 60, policy: () => ({ lifestyle: 'frugal' }) })); if (!st.arrangement && !st.record.arrangements) throw new Error('expected an arrangement'); keep('arrangement', st, 'a life that never worked: debt arrangement'); }
    { const st = L.legacy1.prep(L.generateOpening(9, { bg: 'middle', tpl: 'm1' })); for (let i = 0; i < 6; i++) L.tick(st, L.POLICIES.steady(st)); P.play(st, P.makePilot('decliner', { turns: 12, policy: P.steadyPlan })); keep('rules1-on-board', st, 'a life on rules 1'); }
    { const st = L.generateOpening(10, { bg: 'rich', rules: 2 }); P.play(st, P.makePilot('decliner', { turns: 40, policy: P.steadyPlan })); keep('rules2-on-board', st, 'a life on rules 2'); }
    writeFileSync(FIXTURE, JSON.stringify({ note: 'schema-4 save texts — written once by tools/lifesim-golden4.mjs on commit 4228039 (work/life-3d). Do not regenerate.', saves }) + '\n');
    console.log(`written: ${saves.length} saves — ` + saves.map((s) => s.name + ' [' + s.flow + ', m' + s.month + ', rules ' + s.rules + ']').join(', '));
  } else {
    const f = readFixture(); let ok = 0;
    for (const s of f.saves) { const r = L.storage.parse(s.text); if (r.ok && !L.problems(r.state).length) ok++; else console.log('FAIL ' + s.name + ' ' + (r.reason || '') + ' ' + JSON.stringify(r.problems || '')); }
    console.log(`${ok}/${f.saves.length} schema-4 saves load healthy on schema ${L.SCHEMA}`);
    process.exit(ok === f.saves.length ? 0 : 1);
  }
}
