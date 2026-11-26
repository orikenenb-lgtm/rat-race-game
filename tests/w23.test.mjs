#!/usr/bin/env node
// w23 בית המסחר העולמי (engine side): lazy registration, the rule adapter `carry` (fixed draws on stream `world`: 9 at init — 4 regimes,
// the fx start, 4 for the sealed buyer PDs —, 11 per payday — per commodity the regime and the price, the fx, the event target, the buyers'
// payment —, 3 per 'W' landing), the curve (glut = contango, tight = backwardation), a carry locks the spread whatever the spot does, the
// exchange hedge's variation margin and the forced close when cash runs out, the buyer who does not pay (a letter of credit covers it),
// the line cut in a squeeze, the dollar hedge, the goal (NW ₪4B + 24 paydays without a forced close or an unpaid buyer, hold 3), the W
// offers (offtake / tender; pass is safe), Z actions replayed and verified, saves, fuzz, the public view, the pack. Run: node tests/w23.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../js/engine.js';
import { prng } from './lib/random-player.mjs';
import { DRAWS, COM, BUYERS, RG, CP, TENORS, fwd, netCarry, bookValue, exposure, lineLimit, cushionNeed } from '../js/worlds/adapters/carry.js';

let passed = 0, failed = 0;
async function test(name, fn) { const t0 = Date.now(); try { await fn(); passed++; console.log(`✔ ${name} (${Date.now() - t0}ms)`); } catch (e) { failed++; console.log(`✘ ${name}\n   ${String(e && e.stack || e).split('\n').slice(0, 6).join('\n   ')}`); } }

await test('lazy registry: w23 is not loaded by the engine; ensureWorld loads it; meta agrees (tier 11, 1 of w20/w21 + 1 of w11/w16); its lessons arrive with its pack', async () => {
  assert.equal(E.isLoaded('w23'), false); assert.throws(() => E.getWorld('w23'), /world_not_loaded/); assert.equal(E.LESSONS.some((l) => l.id === 'carry_trade'), false);
  const w = await E.ensureWorld('w23'); assert.equal(w.mechanic, 'carry'); assert.equal(w.minRules, 7); assert.deepEqual(w.mech[0].uses, ['market', 'portfolio', 'credit', 'multinational', 'auction']);
  for (const id of ['carry_trade', 'counterparty']) assert.ok(E.LESSONS.some((l) => l.id === id), id);
  const { metaOf, isUnlockedBy } = await import('../js/worlds/meta.js'); const m = metaOf('w23'); assert.equal(m.status, 'lazy'); assert.equal(m.tier, 11); assert.deepEqual(m.characters.map((c) => c.id), w.characters.map((c) => c.id));
  assert.equal(m.maxMonths, w.maxMonths); assert.deepEqual(m.stars, w.stars);
  const base = Object.fromEntries(['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'w9', 'w10', 'w13', 'w14', 'w15', 'w18', 'w19'].map((k) => [k, 1]));
  for (const a of ['w20', 'w21']) for (const b of ['w11', 'w16']) assert.equal(isUnlockedBy('w23', { ...base, w12: 0, [a]: 1, [b]: 1 }), true, a + b);
  assert.equal(isUnlockedBy('w23', { ...base, w20: 1 }), false, 'needs w11 or w16 too'); assert.equal(isUnlockedBy('w23', { ...base, w16: 1 }), false, 'needs w20 or w21 too');
});

const W = E.getWorld('w23'); const CH = W.characters.map((c) => c.id);
const settle = (st, ev) => { let k = 0; while (ev && !st.over && k++ < 12) { const en = ev.options.filter((o) => o.enabled); const o = en.find((x) => ['pass', 'decline', 'ok', 'done', 'skip'].includes(x.id)) || en[0]; ev = E.choose(st, ev, o.id, o.needsQty ? { qty: 1 } : {}).event; } };
const step = (st) => { E.rollDice(st); settle(st, E.landing(st)); };
const untilPay = (st, n) => { let g = 0; const p0 = st.stats.paydays; while (!st.over && st.stats.paydays < p0 + n && g++ < 3000) step(st); };
const play = (cfg, r, { zRate = 0.25, maxTurns = 300, onTurn } = {}) => {
  const st = E.createGame(cfg);
  for (let t = 0; t < maxTurns && !st.over; t++) {
    if (r() < zRate) { const acts = E.worldActions(st).filter((a) => a.enabled); for (let j = 0; j < 3 && acts.length; j++) { const a = acts[Math.floor(r() * acts.length)]; E.worldAction(st, a.id, a.param); } }
    if (st.over) break;
    if (st.pending) { let ev = E.currentEvent(st); let k = 0; while (ev && k++ < 20 && !st.over) { const en = ev.options.filter((o) => o.enabled); const o = en[Math.floor(r() * en.length)]; ev = E.choose(st, ev, o.id, o.needsQty ? { qty: 1 } : {}).event; } if (st.over) break; }
    E.rollDice(st); let ev = E.landing(st); let k = 0;
    while (ev && !st.over) { const en = ev.options.filter((o) => o.enabled); const o = k > 3 ? (en.find((x) => ['ok', 'done', 'pass', 'decline'].includes(x.id)) || en[0]) : en[Math.floor(r() * en.length)]; ev = E.choose(st, ev, o.id, o.needsQty ? { qty: 1 } : {}).event; k++; }
    if (onTurn) onTurn(st, t);
  }
  return st;
};
const toW = (st) => { for (let g = 0; g < 900 && !st.over; g++) { st.pending = null; st.phase = 'roll'; E.rollDice(st); const ev = E.landing(st); if (st.pending && st.pending.type === 'mech') return ev; settle(st, ev); } return null; };
const C = (st) => st.world.carry;
const book = (st) => st.assets.find((a) => a.op && a.op.ck === 'carry');
const calm = (S) => { S.rg = ['glut', 'glut', 'normal', 'normal']; S.px = [100, 100, 100, 100]; S.fx = 3.7; S.base = 0.05; S.cutTo = -1; };

await test('start: rules 7; the goal (NW ₪4B + 24 clean paydays, hold 3); the book asset = the cargos at spot, the line its debt; the line = equity × the character\'s multiple', () => {
  assert.equal(E.createGame({ worldId: 'w23', seed: 3, rules: 4 }).rules, 7);
  assert.deepEqual(W.goal.of.map((g) => [g.type, g.key || null, g.target || g.months]), [['nw', null, 4000000000], ['noDefault', 'margin', 24]]); assert.equal(W.goal.hold, 3); assert.equal(W.maxMonths, 84);
  for (const ch of CH) { const st = E.createGame({ worldId: 'w23', charId: ch, seed: 9 }); const S = C(st); const m = E.metrics(st); const c0 = W.characters.find((c) => c.id === ch);
    assert.equal(m.worldIndicators.panel.id, 'carry'); assert.equal(book(st).value, 0); assert.equal(book(st).debt, 0); assert.equal(m.netWorth, m.totalAssets - m.totalLiabilities);
    assert.equal(lineLimit(st), Math.round(c0.cash * c0.start.mult / 1000) * 1000); assert.equal(S.own + S.rent, c0.start.own + c0.start.rent); assert.equal(S.pos.length, 0); assert.equal(S.rg.length, 4); }
});

await test('fixed draws on stream `world`: 9 at init, exactly 11 per payday + 3 per W landing — opposite players stay aligned', () => {
  assert.deepEqual({ init: DRAWS.init, month: DRAWS.month, W: DRAWS.landing.W }, { init: 9, month: 11, W: 3 });
  for (const ch of CH) { const A = E.createGame({ worldId: 'w23', charId: ch, seed: 77 }); const B = E.createGame({ worldId: 'w23', charId: ch, seed: 77 });
    for (let t = 0; t < 110 && !A.over && !B.over; t++) { for (const a of E.worldActions(A).filter((x) => x.enabled).slice(0, 4)) E.worldAction(A, a.id, a.param);
      E.rollDice(A); E.rollDice(B); let a = E.landing(A); let b = E.landing(B);
      let k = 0; while (a && !A.over && k++ < 12) { const en = a.options.filter((o) => o.enabled); const o = en.find((x) => ['lc', 'credit', 'high'].includes(x.id)) || en[0]; a = E.choose(A, a, o.id, o.needsQty ? { qty: 1 } : {}).event; }
      k = 0; while (b && !B.over && k++ < 12) { const en = b.options.filter((o) => o.enabled); const o = en.find((x) => ['pass', 'decline', 'ok', 'done', 'skip'].includes(x.id)) || en[0]; b = E.choose(B, b, o.id, o.needsQty ? { qty: 1 } : {}).event; }
      if (A.over || B.over) break; assert.equal(A.rng.world, B.rng.world, `${ch} turn ${t}`); } }
});

await test('the curve: glut is contango, tight is backwardation, the short tenors earn more a month; the net carry pays in a glut and not in a tight market', () => {
  const st = E.createGame({ worldId: 'w23', charId: 'oilTrader', seed: 5 }); const S = C(st); calm(S); S.rg[3] = 'tight';
  assert.ok(fwd(S, 0, 3) > S.px[0] && fwd(S, 0, 12) > fwd(S, 0, 6)); assert.ok(fwd(S, 3, 6) < S.px[3]);
  assert.ok((fwd(S, 0, 3) / 100 - 1) / 3 > (fwd(S, 0, 12) / 100 - 1) / 12, 'concave in the tenor');
  assert.ok(netCarry(S, 0, 3) > CP.minNet); assert.ok(netCarry(S, 3, 3) < 0); assert.ok(netCarry(S, 0, 3) > netCarry(S, 2, 3));
  for (const t of TENORS) assert.ok(E.worldActions(st).some((a) => a.id === 'carry' && a.param === `0:${t}`));
});

await test('a carry: the haircut + the fee from cash, 80 % on the line; held to delivery it earns the locked spread whatever the spot did (the margin settles in cash); lesson-free', () => {
  for (const move of [0.7, 1, 1.3]) { const st = E.createGame({ worldId: 'w23', charId: 'shipOwner', seed: 6 }); const S = C(st); calm(S); st.cash = 900000000;
    const c0 = st.cash; const v = Math.round(CP.lot * CP.cargo * 3.7 * 1000000 / 1000) * 1000; assert.ok(E.worldAction(st, 'carry', '0:3').ok); assert.equal(S.pos.length, 1); assert.equal(S.pos[0].n, CP.lot);
    assert.ok(Math.abs(c0 - st.cash - v * (CP.hair + CP.fee)) < 5000); assert.equal(S.drawn, Math.round(v * (1 - CP.hair))); assert.equal(book(st).debt, S.drawn); const f0 = S.pos[0].f0;
    const nw0 = E.metrics(st).netWorth; let g = 0;
    while (S.pos.length && g++ < 400) { S.rg = ['glut', 'glut', 'normal', 'normal']; S.fx = 3.7; S.cutTo = -1; if (S.pos[0] && S.pos[0].left === 1) S.px[0] = 100 * move; step(st); }
    assert.equal(S.pos.length, 0); assert.equal(S.drawn, 0); const gain = E.metrics(st).netWorth - nw0;
    const locked = Math.round(CP.lot * (f0 - 100) * CP.cargo / 100 * 3.7 * 1000000); assert.ok(gain > locked * 0.3 && gain < locked * 1.1, `move ${move}: gain ${gain} vs locked ${locked}`); }
});

await test('margin: a spot jump makes the exchange hedge pay variation margin in cash; when cash runs out the biggest cargos are sold in a forced close (lastEvent margin, lesson carry_trade, the bank cuts the multiple)', () => {
  const st = E.createGame({ worldId: 'w23', charId: 'oilTrader', seed: 8 }); const S = C(st); calm(S);
  for (let i = 0; i < 6; i++) E.worldAction(st, 'charter', null); for (let i = 0; i < 4; i++) assert.ok(E.worldAction(st, 'carry', '0:6').ok); const c1 = st.cash; S.px[0] = 130; S.rg[0] = 'glut';
  st.cash = 1000000; const m0 = S.mult; untilPay(st, 1); assert.ok(S.calls >= 1 || S.forced >= 1); assert.ok(S.forced >= 1, 'forced'); assert.ok(st.cash >= 0); assert.ok(S.lastEvt > 0); assert.ok(st.lessons.includes('carry_trade'));
  assert.ok(S.mult < m0); assert.equal(E.getWorld('w23').mech[0].goalValue(st, 'lastEvent:margin'), S.lastEvt); void c1;
  const ok = E.createGame({ worldId: 'w23', charId: 'oilTrader', seed: 8 }); const O = C(ok); calm(O); assert.ok(E.worldAction(ok, 'carry', '0:6').ok); O.px[0] = 112; O.rg[0] = 'glut'; const k0 = ok.cash; untilPay(ok, 1);
  assert.ok(ok.cash < k0, 'a call paid from the cushion'); assert.equal(O.forced, 0); assert.equal(O.lastEvt, 0);
});

await test('counterparty: an offtake on credit to a buyer who does not pay → the cargo is sold at spot × 0.9 (lastEvent, lesson counterparty); with a letter of credit the bank pays', () => {
  const run = (lc) => { const st = E.createGame({ worldId: 'w23', charId: 'tradeFinancier', seed: 11 }); const S = C(st); calm(S); let ev = null;
    for (let s = 0; s < 400 && !ev; s++) { const e = toW(st); if (e && st.pending.item.kind === 'offtake' && e.options.find((o) => o.id === (lc ? 'lc' : 'credit') && o.enabled)) ev = e; else if (e) settle(st, e); calm(S); }
    assert.ok(ev, 'an offtake'); const b = st.pending.item.b; E.choose(st, E.currentEvent(st), lc ? 'lc' : 'credit'); const p = S.pos.find((x) => x.cp === b); assert.ok(p && p.lc === lc);
    S.pd = S.pd.map(() => 1); p.left = 1; const d0 = S.defaults; calm(S); untilPay(st, 1); return { st, S, d0 }; };
  const a = run(false); assert.equal(a.S.defaults, a.d0 + 1); assert.ok(a.S.lastEvt > 0); assert.ok(a.st.lessons.includes('counterparty'));
  const b = run(true); assert.equal(b.S.defaults, b.d0); assert.equal(b.S.lastEvt, 0);
});

await test('the squeeze: the line is cut to 60 %; over the limit at payday → forced closes until it fits; the dollar hedge locks the ₪ value of new cargos', () => {
  const st = E.createGame({ worldId: 'w23', charId: 'oilTrader', seed: 12 }); const S = C(st); calm(S); for (let i = 0; i < 50; i++) E.worldAction(st, 'charter', null);
  let n = 0; while (E.worldAction(st, 'carry', '1:3').ok && n++ < 40); assert.ok(S.drawn > lineLimit(st) * CP.cut);
  S.cutTo = st.month + 5; untilPay(st, 1); assert.ok(S.forced >= 1); assert.ok(S.drawn <= lineLimit(st));
  const h = E.createGame({ worldId: 'w23', charId: 'oilTrader', seed: 12 }); const H = C(h); calm(H); assert.ok(E.worldAction(h, 'fxh', 'on').ok); assert.ok(E.worldAction(h, 'carry', '1:6').ok);
  const v0 = bookValue(h); H.fx = 3.3; assert.equal(bookValue(h), v0, 'hedged'); assert.ok(E.worldAction(h, 'fxh', 'off').ok); assert.ok(E.worldAction(h, 'carry', '0:6').ok); const v1 = bookValue(h); H.fx = 3.0; assert.ok(bookValue(h) < v1, 'the unhedged one moves');
  assert.ok(cushionNeed(h) > 0 && exposure(h) > 0);
});

await test('W: an offtake (with a letter of credit / on credit / pass) and a storage tender (low bid may lose, high bid wins more often); pass (the safe option) changes nothing', () => {
  let off = 0, ten = 0;
  for (let s = 1; s < 80 && (!off || !ten); s++) { const st = E.createGame({ worldId: 'w23', charId: 'oilTrader', seed: s }); const ev = toW(st); if (!ev) continue; const it = st.pending.item;
    if (it.kind === 'offtake' && !off && ev.options.find((o) => o.id === 'lc' && o.enabled)) { assert.ok(ev.data.lcFee > 0 && ev.data.premium > 0 && BUYERS.includes(ev.data.buyer)); E.choose(st, E.currentEvent(st), 'lc'); assert.equal(C(st).pos.length, 1); assert.equal(C(st).pos[0].lc, true); off++; }
    else if (it.kind === 'tender' && !ten) { const o0 = C(st).own; const c0 = st.cash; E.choose(st, E.currentEvent(st), 'high'); assert.ok(C(st).own === o0 + it.tanks ? st.cash < c0 : st.cash === c0); ten++; } }
  assert.ok(off && ten, `offtake ${off} tender ${ten}`);
  const f = E.createGame({ worldId: 'w23', charId: 'shipOwner', seed: 22 }); toW(f); const snap = JSON.stringify(f.world.carry); const cx = f.cash; E.choose(f, E.currentEvent(f), 'pass'); assert.equal(JSON.stringify(f.world.carry), snap); assert.equal(f.cash, cx);
});

await test('Z actions logged, replayed byte-identically, refused ones never logged; serialize round-trip at rest points', () => {
  for (let i = 0; i < 6; i++) { const st = play({ worldId: 'w23', charId: CH[i % 3], seed: 500 + i, mode: 'free' }, prng(100 + i), { zRate: 0.35, maxTurns: 140, onTurn: (s) => { if (!s.pending && !s.over) assert.equal(E.serialize(E.deserialize(E.serialize(s))), E.serialize(s)); } });
    assert.ok(st.actions.some((a) => a[0] === 'Z'), 'game ' + i); assert.equal(E.serialize(E.replay(E.replayConfig(st), st.actions)), E.serialize(st), 'replay of game ' + i); }
  const st = E.createGame({ worldId: 'w23', charId: 'shipOwner', seed: 2 }); const n0 = st.actions.length;
  for (const [a, p] of [['carry', '9:3'], ['carry', '0:5'], ['unwind', '99'], ['release', null], ['paydown', null], ['fxh', 'off']]) assert.equal(E.worldAction(st, a, p).ok, false, a + ' ' + p);
  assert.equal(st.actions.length, n0); assert.ok(E.worldAction(st, 'fxh', 'on').ok); assert.equal(st.actions.length, n0 + 1);
});

await test('fuzz (G-big): integer money, no NaN, NW = assets − liabilities, the book asset = the cargos and the line, the line within its limit after a payday, goal progress in [0, 1]', () => {
  for (let i = 0; i < 9; i++) play({ worldId: 'w23', charId: CH[i % 3], seed: 900 + i, mode: 'free' }, prng(700 + i), { zRate: 0.4, maxTurns: 160, onTurn: (s) => { if (s.over) return; const m = E.metrics(s);
    for (const k of ['cash', 'netWorth', 'passive', 'expenses', 'cashflow', 'totalAssets', 'totalLiabilities']) assert.ok(Number.isInteger(m[k]), `${k} = ${m[k]}`);
    assert.equal(m.netWorth, m.totalAssets - m.totalLiabilities); assert.ok(m.goalProgress >= 0 && m.goalProgress <= 1); const S = C(s);
    assert.equal(book(s).value, bookValue(s)); assert.equal(book(s).debt, S.drawn); assert.ok(Number.isInteger(S.drawn) && S.drawn >= 0);
    for (const p of S.pos) { assert.ok(p.left >= 0 && p.n >= 1 && Number.isFinite(p.f0)); } assert.ok(S.own + S.rent >= S.pos.reduce((x, p) => x + p.n, 0));
    for (const c of [0, 1, 2, 3]) { assert.ok(Object.keys(RG).includes(S.rg[c])); assert.ok(S.px[c] >= 40 && S.px[c] <= 250); } assert.ok(S.fx >= 2.8 && S.fx <= 4.8); } });
});

await test('rooms: the public view carries no sealed value (the buyers\' PDs, the landing draws)', () => {
  for (const ch of CH) { const st = play({ worldId: 'w23', charId: ch, seed: 77, mode: 'free' }, prng(3), { zRate: 0.3, maxTurns: 120 }); toW(st); const pv = E.publicView(st); const js = JSON.stringify(pv);
    const mod = JSON.stringify(pv.metrics.worldIndicators) + JSON.stringify(pv.event || null);
    assert.ok(!js.includes('"wr"'), ch + ' wr'); assert.ok(!mod.includes('"pd":'), ch + ' pd'); }
});

await test('lint + validator: exact arithmetic in the adapter (≤ 350 lines, uses:); fictional buyers (C-fict); the validator is clean', async () => {
  const V = await import('../tools/validate-worlds.mjs'); assert.deepEqual(V.lintModules(), []); assert.deepEqual(V.checkAdapters(), []); assert.deepEqual(V.checkCarry(), []); assert.deepEqual(V.validate().errors, []);
  assert.ok(V.checkFict('C-fict', ['טבע']).length === 1, 'the denylist bites'); assert.equal(COM.length, 4); assert.equal(new Set(BUYERS).size, 8);
});

await test('verifier: core bundle + the w23 pack (the world, the carry adapter); a w23 game verifies; a tampered result fails', async () => {
  const { collectAll, MAX_CORE, MAX_PACK } = await import('../tools/build-edge.mjs');
  const { loadEngine, loadWorldPack } = await import('../supabase/functions/verify-result/engine_loader.js');
  const V = await import('../supabase/functions/verify-result/verify_core.js');
  const all = collectAll(); assert.ok(all.core.text.length <= MAX_CORE); const pk = all.packs.w23; assert.ok(pk && pk.text.length <= MAX_PACK && pk.text.length <= V.MAX_PACK, 'pack ' + (pk && pk.text.length));
  assert.ok(['worlds/w23.js', 'worlds/adapters/carry.js'].every((f) => f in pk.files), Object.keys(pk.files).join(','));
  const pin = readFileSync(new URL('../supabase/functions/verify-result/engine_pin.js', import.meta.url), 'utf8'); assert.ok(pin.includes(pk.hash), 'the w23 pack is pinned');
  const EE = await loadEngine(all.core.text); await loadWorldPack(EE, all.core.text, pk.text); assert.equal(EE.getWorld('w23').id, 'w23');
  let ok = 0;
  for (let i = 0; i < 12 && ok < 4; i++) {
    const ch = CH[i % 3]; const seed = 1000 + i * 17;
    const st = play({ worldId: 'w23', charId: ch, seed, mode: 'challenge', dateKey: '2026-12-22' }, prng(seed), { zRate: 0.3, maxTurns: 600 });
    if (!st.over) continue;
    const row = { mode: 'challenge', world: 'w23', profession: ch, seed: String(seed), max_months: null, challenge_day: '2026-12-22', status: st.result.status, months: st.result.months, passive: Math.round(st.result.passive), expenses: Math.round(st.result.expenses), net_worth: Math.round(st.result.netWorth), claim_stars: st.result.stars || 0, claim_progress: st.result.progress };
    const out = V.verifyGame(EE, row, st.actions); assert.ok(out.ok, `w23 game ${i} should verify: ${out.error}`); ok++;
    assert.equal(V.verifyGame(EE, { ...row, net_worth: row.net_worth + 1000 }, st.actions).ok, false);
  }
  assert.ok(ok >= 2, 'verified games: ' + ok); console.log(`   pack ${pk.text.length} chars · core ${all.core.text.length} chars`);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
