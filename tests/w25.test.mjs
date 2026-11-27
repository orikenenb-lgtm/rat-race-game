#!/usr/bin/env node
// w25 מגדל העולם (engine side, the finale): lazy registration, the rule adapter `apex` (fixed draws on stream `world`: 4 at init — the
// regime, the pact partner's sealed exit, the twins' sealed discord, the fx start —, 10 per payday — the regime, fx, one shock per division,
// an event target —, 3 per 'W' landing), the share price (EV − net debt, × confidence), the stake net of the pledge loan, control, the
// pledge's margin call that sells shares and presses the price (a 'default' event), guarantees vs ring-fences (contagion), the bank run,
// capex, rights issues and placements (dilution), the goal (stake ₪10B + control 50.1 % + 24 clean paydays + 12 months of HQ cover, hold 3),
// the W acquisition (cash / shares / pass; pass is safe), Z actions replayed and verified, saves, fuzz, the public view, the pack.
// 2026-11-27 (gates round 3): the goal counts the stake at a NORMAL market's price (stakeFair), the pledge overhang lowers board confidence,
// the guide owns its majority itself when it leans on a pact partner (no pledge / repay ping-pong).
// Run: node tests/w25.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../js/engine.js';
import { prng } from './lib/random-player.mjs';
import { DRAWS, DIVS, CP, REG, price, stakeValue, stakeFair, stakeGross, control, ltv, liqMonths, leverage, ev } from '../js/worlds/adapters/apex.js';

let passed = 0, failed = 0;
async function test(name, fn) { const t0 = Date.now(); try { await fn(); passed++; console.log(`✔ ${name} (${Date.now() - t0}ms)`); } catch (e) { failed++; console.log(`✘ ${name}\n   ${String(e && e.stack || e).split('\n').slice(0, 6).join('\n   ')}`); } }

// Registered 2026-11-27 (all required gates met, docs/full-upgrade/worlds/w25-apex.md). The REGISTERED switch stays so that a checkout
// without the registration still runs every engine test of the adapter.
const { LAZY_IDS, registerWorld } = await import('../js/worlds/index.js');
const REGISTERED = LAZY_IDS.includes('w25');
if (!REGISTERED) { registerWorld((await import('../js/worlds/w25.js')).default); console.log('· w25 is an unregistered draft: registry, meta and verifier-pin tests skipped'); }
const reg = REGISTERED ? test : async (name) => console.log('- skipped (draft): ' + name.slice(0, 80));
await reg('lazy registry: w25 is not loaded by the engine; ensureWorld loads it; meta agrees (tier 12, 1 of w12/w21/w22 + 1 of w23/w24); its lessons arrive with its pack', async () => {
  assert.equal(E.isLoaded('w25'), false); assert.throws(() => E.getWorld('w25'), /world_not_loaded/); assert.equal(E.LESSONS.some((l) => l.id === 'pledge_loop'), false);
  const w = await E.ensureWorld('w25'); assert.equal(w.mechanic, 'apex'); assert.equal(w.minRules, 7); assert.deepEqual(w.mech[0].uses, ['holding', 'market', 'portfolio', 'credit', 'multinational']);
  for (const id of ['pledge_loop', 'control_cost']) assert.ok(E.LESSONS.some((l) => l.id === id), id);
  const { metaOf, isUnlockedBy } = await import('../js/worlds/meta.js'); const m = metaOf('w25'); assert.equal(m.status, 'lazy'); assert.equal(m.tier, 12); assert.deepEqual(m.characters.map((c) => c.id), w.characters.map((c) => c.id));
  assert.equal(m.maxMonths, w.maxMonths); assert.deepEqual(m.stars, w.stars);
  const base = Object.fromEntries(['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'w9', 'w10', 'w11', 'w13', 'w14', 'w15', 'w16', 'w17', 'w18', 'w19', 'w20'].map((k) => [k, 1]));
  for (const a of ['w21', 'w22']) for (const b of ['w23', 'w24']) assert.equal(isUnlockedBy('w25', { ...base, [a]: 1, [b]: 1, w21: 1 }), true, a + b);
  assert.equal(isUnlockedBy('w25', { ...base, w21: 1, w22: 1 }), false, 'needs w23 or w24'); assert.equal(isUnlockedBy('w25', { ...base, w23: 1 }), false, 'needs w12, w21 or w22');
});

const W = E.getWorld('w25'); const CH = W.characters.map((c) => c.id);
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
const A_ = (st) => st.world.apex;
const tower = (st) => st.assets.find((a) => a.op && a.op.ck === 'apex');

await test('start: rules 7; the goal (stake ₪10B + control 50.1 % + 24 clean paydays + 12 months of HQ cover, hold 3); the stake asset = your shares at the price, the pledge its debt', () => {
  assert.equal(E.createGame({ worldId: 'w25', seed: 3, rules: 4 }).rules, 7);
  assert.deepEqual(W.goal.of.map((g) => [g.type, g.key || null]), [['modValue', 'stakeFair'], ['modValue', 'control'], ['noDefault', 'default'], ['liquidity', null]]); assert.equal(W.goal.hold, 3);
  const want = { founderChair: [0.6, true], heirTwins: [0.55, false], outsiderCeo: [0.45, false] };
  for (const ch of CH) { const st = E.createGame({ worldId: 'w25', charId: ch, seed: 9 }); const S = A_(st); const m = E.metrics(st);
    assert.equal(m.worldIndicators.panel.id, 'apex'); assert.equal(control(st), want[ch][0]); assert.equal(S.pl > 0, want[ch][1]); assert.equal(tower(st).value, stakeGross(st)); assert.equal(tower(st).debt, S.pl);
    assert.equal(stakeValue(st), stakeGross(st) - S.pl); assert.ok(stakeValue(st) >= 2e9 && stakeValue(st) <= 6e9, ch + ' ' + stakeValue(st)); assert.ok(leverage(S) < 3.5); assert.ok(liqMonths(st) >= 12); assert.equal(m.netWorth, m.totalAssets - m.totalLiabilities); }
});

await test('fixed draws on stream `world`: 4 at init, exactly 10 per payday + 3 per W landing — opposite players stay aligned', () => {
  assert.deepEqual({ init: DRAWS.init, month: DRAWS.month, W: DRAWS.landing.W }, { init: 4, month: 10, W: 3 });
  for (const ch of CH) { const A = E.createGame({ worldId: 'w25', charId: ch, seed: 77 }); const B = E.createGame({ worldId: 'w25', charId: ch, seed: 77 });
    for (let t = 0; t < 110 && !A.over && !B.over; t++) { for (const a of E.worldActions(A).filter((x) => x.enabled).slice(0, 4)) E.worldAction(A, a.id, a.param);
      E.rollDice(A); E.rollDice(B); let a = E.landing(A); let b = E.landing(B);
      let k = 0; while (a && !A.over && k++ < 12) { const en = a.options.filter((o) => o.enabled); const o = en.find((x) => x.id === 'shares') || en[0]; a = E.choose(A, a, o.id, o.needsQty ? { qty: 1 } : {}).event; }
      k = 0; while (b && !B.over && k++ < 12) { const en = b.options.filter((o) => o.enabled); const o = en.find((x) => ['pass', 'decline', 'ok', 'done', 'skip'].includes(x.id)) || en[0]; b = E.choose(B, b, o.id, o.needsQty ? { qty: 1 } : {}).event; }
      if (A.over || B.over) break; assert.equal(A.rng.world, B.rng.world, `${ch} turn ${t}`); } }
});

await test('the goal\'s stake = your shares at a NORMAL market\'s price − the pledge: the regime moves the market stake, not the goal\'s; confidence and cash do', () => {
  const st = E.createGame({ worldId: 'w25', charId: 'heirTwins', seed: 4 }); const S = A_(st); const mech = E.getWorld('w25').mech[0];
  S.reg = 'normal'; const f0 = stakeFair(st); assert.equal(f0, stakeValue(st), 'normal market: the same'); assert.equal(mech.goalValue(st, 'stakeFair'), f0);
  S.reg = 'bull'; assert.ok(stakeValue(st) > f0 * 1.05); assert.equal(stakeFair(st), f0); S.reg = 'bear'; assert.ok(stakeValue(st) < f0 * 0.95); assert.equal(stakeFair(st), f0);
  assert.equal(price(st, 1), price({ world: { apex: { ...S, reg: 'normal' } } })); assert.equal(REG.normal.k, 1);
  S.conf = 0.8; assert.ok(stakeFair(st) < f0 * 0.85, 'confidence counts'); S.conf = 1; S.hq += 500000000; assert.ok(stakeFair(st) > f0, 'HQ cash counts');
  const ind = E.metrics(st).worldIndicators; assert.equal(ind.apex.stakeFair, stakeFair(st)); assert.equal(ind.apex.stakeTarget, 10000000000); assert.equal(ind.panel.gauges[0].value, stakeFair(st)); assert.equal(ind.panel.gauges[0].market, stakeValue(st));
});

await test('the pledge overhang: board confidence drifts to 1 − ½ × loan ÷ stake (the market prices a forced seller in waiting); without a loan back to 1', () => {
  const run = (pledge) => { const st = E.createGame({ worldId: 'w25', charId: 'heirTwins', seed: 12 }); const S = A_(st); if (pledge) { let n = 0; while (E.worldAction(st, 'pledge', null).ok && n++ < 50); }
    const share = S.pl / stakeGross(st); for (let k = 0; k < 30; k++) { S.reg = 'normal'; S.short = -1; mon(st); } return { S, share }; };
  const mon = (st) => { const out = { news: [] }; E.getWorld('w25').mech[0].monthly(st, out, { draw: () => 0.5, mentorLine: () => '', lesson: () => {}, cashFx: () => {} }); };
  const a = run(false), b = run(true); assert.ok(Math.abs(a.S.conf - 1) < 0.01, 'no loan ' + a.S.conf); assert.ok(b.share > 0.15 && b.share < 0.21, 'share ' + b.share);
  assert.ok(b.S.conf < 1 - CP.ovh * b.S.pl / stakeGross({ world: { apex: b.S } }) + 0.04 && b.S.conf < 0.95, 'overhang ' + b.S.conf);
});

await test('the guide with a pact partner buys its OWN majority (51.5 %) and never pledges and repays in the same breath', () => {
  const st = E.createGame({ worldId: 'w25', charId: 'outsiderCeo', seed: 8 }); const S = A_(st); const sug = () => E.worldActions(st).filter((a) => a.suggested && a.enabled).map((a) => a.id);
  assert.ok(sug().includes('buy'), 'buys with its own cash'); st.cash = 1000000; assert.ok(!sug().includes('buy'));
  const p = sug(); if (p.includes('pledge')) { assert.ok(E.worldAction(st, 'pledge', null).ok); assert.ok(!sug().includes('unpledge'), 'no ping-pong'); assert.ok(sug().includes('buy')); }
  S.own = Math.round(S.n * 0.52); st.cash = 900000000; S.pl = 200000000; assert.ok(!sug().includes('buy') || control(st) < 0.53); assert.ok(sug().includes('unpledge'), 'safe again: repay');
});

await test('the price = (EV − net debt) × confidence ÷ shares; capex lifts a division after its lag; a placement or a skipped rights issue dilutes control, a rights issue taken keeps it (lesson control_cost)', () => {
  const st = E.createGame({ worldId: 'w25', charId: 'heirTwins', seed: 5 }); const S = A_(st); S.reg = 'normal';
  const p0 = price(st); S.hq += 1000000000; assert.ok(price(st) > p0, 'cash at HQ is in the equity'); S.hq -= 1000000000;
  const d = S.divs[1]; const e0 = d.e; assert.ok(E.worldAction(st, 'capex', '1').ok); assert.equal(d.cap[0].at, st.month + CP.capLag); d.cap[0].at = st.month + 1; untilPay(st, 1); assert.ok(d.e > e0 + d.cap[0].add * 0.5, 'capex online');
  const c0 = control(st); assert.ok(E.worldAction(st, 'place', null).ok); assert.ok(control(st) < c0); assert.ok(st.lessons.includes('control_cost'));
  const c1 = control(st); st.cash += 2000000000; assert.ok(E.worldAction(st, 'rights', 'take').ok); assert.ok(Math.abs(control(st) - c1) < 0.002, 'taken: kept'); const c2 = control(st); assert.ok(E.worldAction(st, 'rights', 'skip').ok); assert.ok(control(st) < c2 - 0.03);
});

await test('the pledge: a personal loan up to 40 % of half your shares; a price drop past 50 % → a margin call sells your shares, the price drops further (lesson pledge_loop, a default event)', () => {
  const st = E.createGame({ worldId: 'w25', charId: 'founderChair', seed: 6 }); const S = A_(st); S.reg = 'normal'; let n = 0; while (E.worldAction(st, 'pledge', null).ok && n++ < 50);
  assert.ok(S.pf === CP.pfMax && ltv(st) <= CP.pledgeLtv + 0.01 && ltv(st) >= CP.pledgeLtv - 0.06, 'ltv ' + ltv(st)); assert.equal(stakeValue(st), stakeGross(st) - S.pl);
  const own0 = S.own; S.conf = 0.6; const p1 = price(st); untilPay(st, 1); assert.ok(S.calls >= 1); assert.ok(S.own < own0); assert.ok(price(st) < p1 * 1.02); assert.ok(st.lessons.includes('pledge_loop')); assert.ok(S.lastDef > 0);
  assert.ok(ltv(st) <= CP.pledgeCall + 0.01, 'back under the call ' + ltv(st));
});

await test('guarantees vs fences: a fenced division that cannot pay defaults alone (lastEvent default); a guaranteed one is carried by HQ; the bank\'s depositors run when the rating is BB or worse', () => {
  const st = E.createGame({ worldId: 'w25', charId: 'heirTwins', seed: 7 }); const S = A_(st); S.reg = 'normal'; const d = S.divs[3]; d.gtd = false; d.e = 1000000;
  untilPay(st, 1); assert.ok(d.gone && d.def); assert.ok(S.lastDef > 0 && S.defaults === 1); assert.equal(E.getWorld('w25').mech[0].goalValue(st, 'lastEvent:default'), S.lastDef);
  const hDelta = (e, gtd) => { const g = E.createGame({ worldId: 'w25', charId: 'heirTwins', seed: 7 }); const G = A_(g); G.reg = 'normal'; const x = G.divs[3]; x.gtd = gtd; if (e) x.e = e; const h0 = G.hq; untilPay(g, 1); return { d: G.hq - h0, x, G }; };
  const weak = hDelta(1000000, true), fine = hDelta(0, true); assert.ok(!weak.x.gone, 'carried'); assert.ok(weak.d < fine.d, 'HQ paid'); assert.equal(weak.G.defaults, 0);
  const b = E.createGame({ worldId: 'w25', charId: 'founderChair', seed: 7 }); const B = A_(b); B.reg = 'normal'; B.hqDebt = 9000000000; B.hq = 2000000000; const bank = B.divs[4]; const e0 = bank.e; untilPay(b, 1); assert.ok(B.runs >= 1 && bank.e < e0);
});

await test('W: a company for sale — in HQ cash (the EBITDA arrives, quality revealed) or in new shares (dilution); pass (the safe option) changes nothing', () => {
  let cash = 0, sh = 0;
  for (let s = 1; s < 80 && (!cash || !sh); s++) { const st = E.createGame({ worldId: 'w25', charId: 'founderChair', seed: s }); const e0 = toW(st); if (!e0) continue; const S = A_(st);
    if (!cash && e0.options.find((o) => o.id === 'cash' && o.enabled)) { const h = S.hq; E.choose(st, E.currentEvent(st), 'cash'); assert.ok(S.hq < h); cash++; }
    else if (!sh) { const n0 = S.n; const c0 = control(st); E.choose(st, E.currentEvent(st), 'shares'); assert.ok(S.n > n0 && control(st) < c0); sh++; } }
  assert.ok(cash && sh, `cash ${cash} shares ${sh}`);
  const f = E.createGame({ worldId: 'w25', charId: 'outsiderCeo', seed: 22 }); toW(f); const snap = JSON.stringify(f.world.apex); const cx = f.cash; E.choose(f, E.currentEvent(f), 'pass'); assert.equal(JSON.stringify(f.world.apex), snap); assert.equal(f.cash, cx);
});

await test('Z actions logged, replayed byte-identically, refused ones never logged; serialize round-trip at rest points', () => {
  for (let i = 0; i < 6; i++) { const st = play({ worldId: 'w25', charId: CH[i % 3], seed: 500 + i, mode: 'free' }, prng(100 + i), { zRate: 0.35, maxTurns: 140, onTurn: (s) => { if (!s.pending && !s.over) assert.equal(E.serialize(E.deserialize(E.serialize(s))), E.serialize(s)); } });
    assert.ok(st.actions.some((a) => a[0] === 'Z'), 'game ' + i); assert.equal(E.serialize(E.replay(E.replayConfig(st), st.actions)), E.serialize(st), 'replay of game ' + i); }
  const st = E.createGame({ worldId: 'w25', charId: 'heirTwins', seed: 2 }); const n0 = st.actions.length;
  for (const [a, p] of [['capex', '9'], ['sell', '99'], ['fence', '6'], ['unpledge', null]]) assert.equal(E.worldAction(st, a, p).ok, false, a + ' ' + p);
  assert.equal(st.actions.length, n0); assert.ok(E.worldAction(st, 'capex', '0').ok); assert.equal(st.actions.length, n0 + 1);
});

await test('fuzz (G-big): integer money, no NaN, NW = assets − liabilities, the stake asset = your shares and the pledge, control in [0, 1], the price positive, goal progress in [0, 1]', () => {
  for (let i = 0; i < 9; i++) play({ worldId: 'w25', charId: CH[i % 3], seed: 900 + i, mode: 'free' }, prng(700 + i), { zRate: 0.4, maxTurns: 160, onTurn: (s) => { if (s.over) return; const m = E.metrics(s);
    for (const k of ['cash', 'netWorth', 'passive', 'expenses', 'cashflow', 'totalAssets', 'totalLiabilities']) assert.ok(Number.isInteger(m[k]), `${k} = ${m[k]}`);
    assert.equal(m.netWorth, m.totalAssets - m.totalLiabilities); assert.ok(m.goalProgress >= 0 && m.goalProgress <= 1); const S = A_(s);
    assert.equal(tower(s).value, stakeGross(s)); assert.equal(tower(s).debt, S.pl); assert.ok(Number.isInteger(S.pl) && S.pl >= 0 && Number.isInteger(S.hq) && Number.isInteger(S.own) && S.own >= 0);
    assert.ok(control(s) >= 0 && control(s) <= 1); assert.ok(price(s) > 0 && Number.isFinite(ev(S))); assert.ok(Number.isFinite(liqMonths(s))); for (const d of S.divs) assert.ok(Number.isInteger(d.e) && d.e >= 0); } });
});

await test('rooms: the public view carries no sealed value (the partner\'s exit month, the twins\' discord, the landing draws)', () => {
  for (const ch of CH) { const st = play({ worldId: 'w25', charId: ch, seed: 77, mode: 'free' }, prng(3), { zRate: 0.3, maxTurns: 120 }); toW(st); const js = JSON.stringify(E.publicView(st));
    assert.ok(!js.includes('"wr"'), ch + ' wr'); assert.ok(!js.includes('"exitAt"') && !js.includes('"discord"'), ch + ' sealed'); }
});

await test('lint + validator: exact arithmetic in the adapter (≤ 350 lines, uses:); fictional division names (A-fict); the validator is clean', async () => {
  const V = await import('../tools/validate-worlds.mjs'); assert.deepEqual(V.lintModules(), []); assert.deepEqual(V.checkAdapters(), []); assert.deepEqual(V.checkApex(), []); if (REGISTERED) assert.deepEqual(V.validate().errors, []);
  assert.equal(DIVS.length, 7); assert.deepEqual(DIVS.map((d) => d.home), ['w5', 'w6', 'w7', 'w9', 'w14', 'w18', 'w15']);
});

await reg('verifier: core bundle + the w25 pack (the world, the apex adapter); a w25 game verifies; a tampered result fails', async () => {
  const { collectAll, MAX_CORE, MAX_PACK } = await import('../tools/build-edge.mjs');
  const { loadEngine, loadWorldPack } = await import('../supabase/functions/verify-result/engine_loader.js');
  const V = await import('../supabase/functions/verify-result/verify_core.js');
  const all = collectAll(); assert.ok(all.core.text.length <= MAX_CORE); const pk = all.packs.w25; assert.ok(pk && pk.text.length <= MAX_PACK && pk.text.length <= V.MAX_PACK, 'pack ' + (pk && pk.text.length));
  assert.ok(['worlds/w25.js', 'worlds/adapters/apex.js'].every((f) => f in pk.files), Object.keys(pk.files).join(','));
  const pin = readFileSync(new URL('../supabase/functions/verify-result/engine_pin.js', import.meta.url), 'utf8'); assert.ok(pin.includes(pk.hash), 'the w25 pack is pinned');
  const EE = await loadEngine(all.core.text); await loadWorldPack(EE, all.core.text, pk.text); assert.equal(EE.getWorld('w25').id, 'w25');
  let ok = 0;
  for (let i = 0; i < 12 && ok < 4; i++) {
    const ch = CH[i % 3]; const seed = 1000 + i * 17;
    const st = play({ worldId: 'w25', charId: ch, seed, mode: 'challenge', dateKey: '2026-12-22' }, prng(seed), { zRate: 0.3, maxTurns: 600 });
    if (!st.over) continue;
    const row = { mode: 'challenge', world: 'w25', profession: ch, seed: String(seed), max_months: null, challenge_day: '2026-12-22', status: st.result.status, months: st.result.months, passive: Math.round(st.result.passive), expenses: Math.round(st.result.expenses), net_worth: Math.round(st.result.netWorth), claim_stars: st.result.stars || 0, claim_progress: st.result.progress };
    const out = V.verifyGame(EE, row, st.actions); assert.ok(out.ok, `w25 game ${i} should verify: ${out.error}`); ok++;
    assert.equal(V.verifyGame(EE, { ...row, net_worth: row.net_worth + 1000 }, st.actions).ok, false);
  }
  assert.ok(ok >= 2, 'verified games: ' + ok); console.log(`   pack ${pk.text.length} chars · core ${all.core.text.length} chars`);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
