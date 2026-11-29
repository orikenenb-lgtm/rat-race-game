// מסלול חיים — complete schema-3 save texts (the board / clock / scene state of schema 3), recorded before schema 4.
//   node tools/lifesim-golden3.mjs --write    only possible while the core is schema 3 (run once on commit 2db43d7, work/life-c)
//   node tools/lifesim-golden3.mjs            load every stored save with the current code, migrate, check, play on
// The saves are the migration fixtures for 3 → 4: board lives stopped in every kind of place — on the board, in the middle
// of a roll, inside the shop scene, on the confirmation sheet, with a shop that was bought (cash / instalments), closed,
// declined, with a debt arrangement, and one life that came from a schema-1 save. They are played by the pilots of
// tools/lifesim-pilot.mjs WITHOUT a story hook (schema 3 had none wired in).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const FIXTURE = new URL('../tests/fixtures/lifesim/golden-schema3.json', import.meta.url);
export const readFixture = () => JSON.parse(readFileSync(FIXTURE, 'utf8'));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const L = await import('../js/lifesim/index.js');
  if (process.argv.includes('--write')) {
    if (L.SCHEMA !== 3) { console.error('refused: the fixture is the record of schema 3 and can only be written by schema-3 code'); process.exit(2); }
    const P = await import('./lifesim-pilot.mjs'), G = L.game, saves = [];
    const keep = (name, st, note) => { const p = L.problems(st); if (p.length) throw new Error(name + ': ' + p.join('; ')); saves.push({ name, note, seed: st.seed, flow: st.flow.state, month: st.month, day: st.clock.day, text: L.storage.serialize(st) }); };
    const until = (st, pilot, stop, max = 20000) => { for (let n = 0; n < max; n++) { if (stop(st)) return true; const a = pilot(st); if (!a) return false; const r = G.dispatch(st, a); if (!r.ok) throw new Error('refused ' + JSON.stringify(a) + ' ' + r.reason); } return false; };
    // 1–3: plain board lives of each background, 30 turns, stopped on the board
    for (const [seed, bg] of [[11, 'rich'], [12, 'middle'], [13, 'poor']]) { const st = L.generateOpening(seed, { bg }); P.play(st, P.makePilot('decliner', { turns: 30, policy: P.steadyPlan })); keep('board-' + bg + '-30turns', st, 'steady plan, every offer declined'); }
    // 4: in the middle of a roll · 5: moving · 6: landing
    { const st = L.generateOpening(21, { bg: 'middle' }); P.play(st, P.makePilot('decliner', { turns: 7, policy: P.steadyPlan })); G.dispatch(st, { type: 'roll' }); keep('mid-rolling', st, 'dice drawn, animation not finished');
      G.dispatch(st, { type: 'rollDone' }); keep('mid-moving', st, 'pawn on its way'); G.dispatch(st, { type: 'moveDone' }); keep('mid-landing', st, 'before the landing is applied'); }
    // 7: inside the scene with questions and inspections · 8: on the confirmation sheet · 9: applying
    { const st = P.inShop(31, { bg: 'middle', cash: 9000000 }), pilot = P.makePilot('careful', { turns: 0 });
      until(st, pilot, (s) => s.flow.state === 'scene-active' && Object.keys(s.scenes.list['shop-1'].inspections).length >= 2); keep('scene-active-inspected', st, 'two inspections done, offer open');
      until(st, pilot, (s) => s.flow.state === 'confirm'); keep('scene-confirm', st, 'a proposal on the confirmation sheet');
      G.dispatch(st, { type: 'confirm', id: st.flow.cur.pending.id }); keep('scene-applying', st, 'confirmed, not applied yet'); }
    // 10: dialogue open
    { const st = P.inShop(32, { bg: 'rich' }); G.dispatch(st, { type: 'talk' }); G.dispatch(st, { type: 'ask', q: 'reason' }); keep('scene-dialogue', st, 'talking to the owner'); }
    // 11: bought in cash, 8 months on · 12: bought with instalments · 13: bought and closed · 14: bargained and declined · 15: left open
    { const st = P.inShop(41, { bg: 'middle', cash: 20000000 }); P.play(st, P.makePilot('naive', { turns: 0 })); P.play(st, P.makePilot('decliner', { turns: 48, policy: P.steadyPlan })); keep('shop-cash-48turns', st, 'shop bought at the asking price, months of results'); }
    { let st = null; for (let seed = 50; seed < 90 && !st; seed++) { const s = P.inShop(seed, { bg: 'middle', cash: 2500000 }); const inst = s.scenes.list['shop-1']; if (!inst.finance.ok || s.household.cash >= inst.ask) continue;
        G.dispatch(s, { type: 'talk' }); G.dispatch(s, { type: 'ask', q: 'finance' }); G.dispatch(s, { type: 'closeDialogue' }); const r = G.dispatch(s, { type: 'propose', kind: 'buy', args: { pay: 'seller' } }); if (!r.ok) continue;
        G.dispatch(s, { type: 'confirm', id: r.proposal.id }); G.dispatch(s, { type: 'apply' }); G.dispatch(s, { type: 'returned' }); if (s.assets.length) st = s; }
      P.play(st, P.makePilot('decliner', { turns: 20, policy: P.steadyPlan })); keep('shop-instalments-20turns', st, 'shop bought with payments to the former owner'); }
    { const st = P.inShop(43, { bg: 'middle', cash: 20000000 }); P.play(st, P.makePilot('haggler', { turns: 0 })); P.play(st, P.makePilot('decliner', { turns: 14, policy: P.steadyPlan }));
      const r = G.dispatch(st, { type: 'propose', kind: 'close-business', args: { id: st.assets[0].id } }); G.dispatch(st, { type: 'confirm', id: r.proposal.id }); G.dispatch(st, { type: 'apply' });
      P.play(st, P.makePilot('decliner', { turns: 18, policy: P.steadyPlan })); keep('shop-closed', st, 'bought after bargaining, closed after a few months (the follow-up item of schema 3 may still be queued)'); }
    { let st = null; for (let seed = 44; seed < 140 && !st; seed++) { const s = P.inShop(seed, { bg: 'rich', cash: 20000000 }), pilot = P.makePilot('haggler', { turns: 0 });
        if (until(s, pilot, (x) => x.scenes.list['shop-1'].offers.length >= 2 && x.flow.state === 'scene-active' && x.scenes.list['shop-1'].status === 'open')) st = s; }
      keep('scene-bargained-open', st, 'two offers made, talks open');
      const r = G.dispatch(st, { type: 'propose', kind: 'decline' }); G.dispatch(st, { type: 'confirm', id: r.proposal.id }); G.dispatch(st, { type: 'apply' }); G.dispatch(st, { type: 'returned' }); P.play(st, P.makePilot('decliner', { turns: 10, policy: P.steadyPlan })); keep('shop-declined', st, 'walked away; follow-up signal on its way or delivered'); }
    { const st = P.inShop(45, { bg: 'poor' }); G.dispatch(st, { type: 'leave' }); G.dispatch(st, { type: 'returned' }); keep('offer-left-open', st, 'left the scene with the offer open'); }
    // 16: a life in a debt arrangement on the board · 17: a schema-1 life (rules 1) that reached the board
    { const st = L.generateOpening(4, { bg: 'poor', tpl: 'p2' }); P.play(st, P.makePilot('decliner', { turns: 60, policy: () => ({ lifestyle: 'frugal' }) })); if (!st.arrangement && !st.record.arrangements) throw new Error('expected an arrangement'); keep('arrangement-on-board', st, 'never worked: a debt arrangement runs'); }
    { const st = L.legacy1.prep(L.generateOpening(9, { bg: 'middle', tpl: 'm1' })); for (let i = 0; i < 6; i++) L.tick(st, L.POLICIES.steady(st)); P.play(st, P.makePilot('decliner', { turns: 12, policy: P.steadyPlan })); keep('rules1-on-board', st, 'a life on the schema-1 rules that moved to the board'); }
    writeFileSync(FIXTURE, JSON.stringify({ note: 'schema-3 save texts — written once by tools/lifesim-golden3.mjs on commit 2db43d7 (work/life-c). Do not regenerate.', saves }) + '\n');
    console.log(`written: ${saves.length} saves — ` + saves.map((s) => s.name + ' [' + s.flow + ']').join(', '));
  } else {
    const f = readFixture(); let ok = 0;
    for (const s of f.saves) { const r = L.storage.parse(s.text); if (r.ok && !L.problems(r.state).length) ok++; else console.log('FAIL ' + s.name + ' ' + (r.reason || '') + ' ' + JSON.stringify(r.problems || '')); }
    console.log(`${ok}/${f.saves.length} schema-3 saves load healthy on schema ${L.SCHEMA}`);
    process.exit(ok === f.saves.length ? 0 : 1);
  }
}
