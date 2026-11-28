#!/usr/bin/env node
// w24 אוצר המדינה (engine side): lazy registration, the world module `public` (fixed draws on stream `world`: 3 at init — the regime, the
// sealed multiplier, the sealed tech-hub threshold —, 4 per payday — the regime, growth noise, an event target, spare —, 3 per 'W' landing),
// r vs g (the debt ratio falls only while nominal growth beats the coupon), the levers with both of their costs, programmes with lags, the
// spread (debt, the 12-month deficit, credibility) and the rating, the fiscal rule (kept: credibility up; broken: down), stop-go, state
// companies, the global fund's programme, the goal (per resident +25 % + debt ≤ 60 % + rating ≥ A + satisfaction ≥ 50, hold 3), the W
// offers (port / investor; pass is safe), Z actions replayed and verified, saves, fuzz, the public view, N-neutral, the pack.
// Run: node tests/w24.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../js/engine.js';
import { prng } from './lib/random-player.mjs';
import { DRAWS, LEV, PROG, COS, CP, potential, primary, debtGdp, spread, ratingIx, perRes, satTarget, def12, privPrice } from '../js/worlds/mech/public.js';

let passed = 0, failed = 0;
async function test(name, fn) { const t0 = Date.now(); try { await fn(); passed++; console.log(`✔ ${name} (${Date.now() - t0}ms)`); } catch (e) { failed++; console.log(`✘ ${name}\n   ${String(e && e.stack || e).split('\n').slice(0, 6).join('\n   ')}`); } }

await test('lazy registry: w24 is not loaded by the engine; ensureWorld loads it; meta agrees (tier 11, 2 of w20/w21/w22); its lessons arrive with its pack', async () => {
  assert.equal(E.isLoaded('w24'), false); assert.throws(() => E.getWorld('w24'), /world_not_loaded/); assert.equal(E.LESSONS.some((l) => l.id === 'r_vs_g'), false);
  const w = await E.ensureWorld('w24'); assert.equal(w.mechanic, 'public'); assert.equal(w.minRules, 7); assert.deepEqual(w.mech[0].uses, ['market', 'rate', 'stages']);
  for (const id of ['r_vs_g', 'credibility']) assert.ok(E.LESSONS.some((l) => l.id === id), id);
  const { metaOf, isUnlockedBy } = await import('../js/worlds/meta.js'); const m = metaOf('w24'); assert.equal(m.status, 'lazy'); assert.equal(m.tier, 11); assert.deepEqual(m.characters.map((c) => c.id), w.characters.map((c) => c.id));
  assert.equal(m.maxMonths, w.maxMonths); assert.deepEqual(m.stars, w.stars);
  const base = Object.fromEntries(['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'w9', 'w10', 'w11', 'w12', 'w13', 'w14', 'w15', 'w16', 'w17', 'w18', 'w19'].map((k) => [k, 1]));
  for (const [a, b] of [['w20', 'w21'], ['w20', 'w22'], ['w21', 'w22']]) assert.equal(isUnlockedBy('w24', { ...base, [a]: 1, [b]: 1 }), true, a + b);
  for (const a of ['w20', 'w21', 'w22']) assert.equal(isUnlockedBy('w24', { ...base, [a]: 1 }), false, 'one is not enough: ' + a);
});

const W = E.getWorld('w24'); const CH = W.characters.map((c) => c.id);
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
const S_ = (st) => st.world.public;
const fix = (S, reg = 'normal') => { S.reg = reg; S.tantrum = -1; S.hit = -1; };

await test('start: rules 7; the goal (four ratios, hold 3); the characters\' debt, credibility and satisfaction; the state\'s money is not the player\'s cash', () => {
  assert.equal(E.createGame({ worldId: 'w24', seed: 3, rules: 4 }).rules, 7);
  assert.deepEqual(W.goal.of.map((g) => [g.key, g.target, g.cmp || 'ge']), [['gdpPerRes', 1.25, 'ge'], ['debtGdp', 0.6, 'le'], ['rating', 4, 'ge'], ['satisfaction', 50, 'ge']]); assert.equal(W.goal.hold, 3); assert.equal(W.maxMonths, 84);
  const want = { economist: [0.7, 50, 52], formerBanker: [0.75, 70, 50], reformer: [0.9, 50, 72] };
  for (const ch of CH) { const st = E.createGame({ worldId: 'w24', charId: ch, seed: 9 }); const S = S_(st); const m = E.metrics(st);
    assert.equal(m.worldIndicators.panel.id, 'public'); assert.equal(debtGdp(st), want[ch][0]); assert.equal(S.cred, want[ch][1]); assert.equal(S.sat, want[ch][2]); assert.equal(perRes(st), 1);
    assert.ok(st.cash < 1e7, 'the player\'s own cash is small'); assert.equal(m.netWorth, m.totalAssets - m.totalLiabilities); assert.equal(S.see, ch === 'economist'); }
});

await test('fixed draws on stream `world`: 3 at init, exactly 4 per payday + 3 per W landing — opposite players stay aligned', () => {
  assert.deepEqual({ init: DRAWS.init, month: DRAWS.month, W: DRAWS.landing.W }, { init: 3, month: 4, W: 3 });
  for (const ch of CH) { const A = E.createGame({ worldId: 'w24', charId: ch, seed: 77 }); const B = E.createGame({ worldId: 'w24', charId: ch, seed: 77 });
    for (let t = 0; t < 110 && !A.over && !B.over; t++) { for (const a of E.worldActions(A).filter((x) => x.enabled).slice(0, 4)) E.worldAction(A, a.id, a.param);
      E.rollDice(A); E.rollDice(B); let a = E.landing(A); let b = E.landing(B);
      let k = 0; while (a && !A.over && k++ < 12) { const en = a.options.filter((o) => o.enabled); const o = en.find((x) => x.id === 'take') || en[0]; a = E.choose(A, a, o.id, o.needsQty ? { qty: 1 } : {}).event; }
      k = 0; while (b && !B.over && k++ < 12) { const en = b.options.filter((o) => o.enabled); const o = en.find((x) => ['pass', 'decline', 'ok', 'done', 'skip'].includes(x.id)) || en[0]; b = E.choose(B, b, o.id, o.needsQty ? { qty: 1 } : {}).event; }
      if (A.over || B.over) break; assert.equal(A.rng.world, B.rng.world, `${ch} turn ${t}`); } }
});

await test('r vs g: with the same budget, a coupon above nominal growth raises the debt ratio and one below it lowers it (lesson r_vs_g)', () => {
  const run = (cpn) => { const st = E.createGame({ worldId: 'w24', charId: 'economist', seed: 5 }); const S = S_(st); const d0 = debtGdp(st); let g = 0;
    while (g++ < 400 && st.stats.paydays < 12) { fix(S); S.cpn = cpn; S.base = cpn; S.cred = 60; step(st); } return { st, d: debtGdp(st) - d0 }; };
  const hi = run(0.12), lo = run(0.005); assert.ok(hi.d > lo.d + 0.05, `${hi.d} vs ${lo.d}`); assert.ok(lo.d < 0, 'cheap money: the ratio falls');
  const l = E.createGame({ worldId: 'w24', charId: 'reformer', seed: 5 }); const L = S_(l); L.tax = 0; L.svc = 2; L.tr = 2; let k = 0; while (k++ < 400 && l.stats.paydays < 2) { fix(L); L.cpn = 0.12; step(l); } assert.ok(l.lessons.includes('r_vs_g'), 'a deficit while r > g');
});

await test('levers show both costs: taxes up = more revenue, less growth and satisfaction; services / transfers up = more spending and satisfaction; a reversal within 6 months costs credibility (stop-go)', () => {
  const st = E.createGame({ worldId: 'w24', charId: 'economist', seed: 6 }); const S = S_(st); fix(S);
  const p0 = primary(st), g0 = potential(st), s0 = satTarget(st); assert.ok(E.worldAction(st, 'tax', '2').ok); assert.ok(primary(st) > p0 && potential(st) < g0 && satTarget(st) < s0);
  const p1 = primary(st), s1 = satTarget(st); assert.ok(E.worldAction(st, 'svc', '2').ok); assert.ok(primary(st) < p1 && satTarget(st) > s1 - 3);
  const c0 = S.cred; assert.ok(E.worldAction(st, 'tax', '1').ok); assert.ok(S.cred < c0, 'tax 1 → 2 → 1 within 6 months'); assert.equal(S.stopGo, 1);
  const a = E.worldActions(st).find((x) => x.id === 'tr' && x.param === '2'); assert.ok(a.yearly > 0 && a.sat > 0); const t = E.worldActions(st).find((x) => x.id === 'tax' && x.param === '0'); assert.ok(t.yearly < 0 && t.sat > 0 && t.drag < 0);
});

await test('programmes: paid while building (the deficit rises); the growth comes after the lag; a second of a kind adds 60 %', () => {
  const st = E.createGame({ worldId: 'w24', charId: 'formerBanker', seed: 7 }); const S = S_(st); fix(S); const p0 = primary(st), g0 = potential(st);
  assert.ok(E.worldAction(st, 'prog', 'infra').ok); assert.equal(E.worldAction(st, 'prog', 'infra').ok, false, 'one at a time'); assert.ok(Math.abs(p0 - primary(st) - PROG.infra.cost) < 1e-9);
  S.prog[0].left = 1; untilPay(st, 1); assert.equal(potential(st), g0, 'in its lag'); S.prog[0].at = st.month - PROG.infra.lag; assert.ok(Math.abs(potential(st) - g0 - PROG.infra.g) < 1e-9);
  S.prog.push({ k: 'infra', left: 0, hold: 0, at: st.month - 99 }); assert.ok(Math.abs(potential(st) - g0 - PROG.infra.g * 1.6) < 1e-9); assert.equal(E.worldAction(st, 'prog', 'infra').ok, false, 'max 2');
});

await test('the spread rises with debt, the 12-month deficit and low credibility; the rating follows it; the global fund caps it for 24 months and locks low taxes / high transfers', () => {
  const st = E.createGame({ worldId: 'w24', charId: 'reformer', seed: 8 }); const S = S_(st); fix(S); const s0 = spread(st);
  S.cred = 80; assert.ok(spread(st) < s0); S.cred = 20; assert.ok(spread(st) > s0); S.debt = S.gdp * 1.2; assert.ok(spread(st) >= 0.035); assert.ok(ratingIx(st) <= 3);
  S.debt = S.gdp * 0.4; S.cred = 70; S.defs = []; assert.ok(ratingIx(st) >= 5); S.debt = S.gdp * 1.3; S.cred = 20;
  assert.ok(E.worldAction(st, 'gfund', null).ok); assert.ok(spread(st) <= CP.gfCap); assert.equal(E.worldAction(st, 'tax', '0').ok, false); assert.equal(E.worldAction(st, 'tr', '2').ok, false);
  const n = E.createGame({ worldId: 'w24', charId: 'economist', seed: 8 }); assert.equal(E.worldAction(n, 'gfund', null).ok, false, 'only when the spread is high');
});

await test('the fiscal rule: announcing raises credibility (lesson credibility); kept, it builds; broken after a year, −25 and the rule ends', () => {
  const st = E.createGame({ worldId: 'w24', charId: 'economist', seed: 10 }); const S = S_(st); fix(S); const c0 = S.cred;
  assert.ok(E.worldAction(st, 'rule', 'on').ok); assert.equal(S.cred, c0 + 5); assert.ok(st.lessons.includes('credibility'));
  S.ruleAt = st.month - 12; S.defs = Array(12).fill(Math.round(S.gdp * 0.01 / 12)); untilPay(st, 1); fix(S); assert.ok(S.rule && S.kept >= 1);
  S.defs = Array(12).fill(Math.round(S.gdp * 0.06 / 12)); const c1 = S.cred; S.tax = 0; S.svc = 2; S.tr = 2; untilPay(st, 1); assert.equal(S.rule, false); assert.equal(S.breaks, 1); assert.ok(S.cred <= c1 - 20);
});

await test('state companies: privatising cuts the debt now and loses the dividend; W: a port concession (cash now, a fee lost) and an investor (growth for a tax break); pass (the safe option) changes nothing', () => {
  const st = E.createGame({ worldId: 'w24', charId: 'reformer', seed: 11 }); const S = S_(st); const d0 = S.debt, p0 = primary(st); assert.ok(E.worldAction(st, 'priv', '0').ok);
  assert.equal(d0 - S.debt, Math.round(S.gdp * COS[0].price / 1000) * 1000); assert.ok(Math.abs(p0 - primary(st) - COS[0].div) < 1e-9); assert.equal(E.worldAction(st, 'priv', '0').ok, false);
  // a second sale within CP.rushM months fetches CP.rush of the price (buyers see a seller in a hurry); a year later the full price again
  const a1 = E.worldActions(st).find((a) => a.id === 'priv' && a.param === '1'); assert.equal(a1.rush, true); assert.equal(a1.now, privPrice(st, 1)); assert.equal(a1.now, Math.round(S.gdp * COS[1].price * CP.rush / 1000) * 1000);
  const d1 = S.debt; assert.ok(E.worldAction(st, 'priv', '1').ok); assert.equal(d1 - S.debt, a1.now); S.lastPriv = st.month - CP.rushM; const a2 = E.worldActions(st).find((a) => a.id === 'priv' && a.param === '2'); assert.equal(a2.rush, false); assert.equal(a2.now, Math.round(S.gdp * COS[2].price / 1000) * 1000);
  let port = 0, inv = 0;
  for (let s = 1; s < 80 && (!port || !inv); s++) { const g = E.createGame({ worldId: 'w24', charId: 'economist', seed: s }); const ev = toW(g); if (!ev) continue; const it = g.pending.item; const G = S_(g);
    if (it.kind === 'port' && !port) { const d = G.debt; E.choose(g, E.currentEvent(g), 'take'); assert.ok(G.debt < d && G.port); port++; }
    else if (it.kind === 'investor' && !inv) { const p = potential(g); E.choose(g, E.currentEvent(g), 'take'); assert.ok(potential(g) > p && G.taxCut > 0); inv++; } }
  assert.ok(port && inv, `port ${port} investor ${inv}`);
  const f = E.createGame({ worldId: 'w24', charId: 'formerBanker', seed: 22 }); toW(f); const snap = JSON.stringify(f.world.public); const cx = f.cash; E.choose(f, E.currentEvent(f), 'pass'); assert.equal(JSON.stringify(f.world.public), snap); assert.equal(f.cash, cx);
});

await test('Z actions logged, replayed byte-identically, refused ones never logged; serialize round-trip at rest points', () => {
  for (let i = 0; i < 6; i++) { const st = play({ worldId: 'w24', charId: CH[i % 3], seed: 500 + i, mode: 'free' }, prng(100 + i), { zRate: 0.35, maxTurns: 140, onTurn: (s) => { if (!s.pending && !s.over) assert.equal(E.serialize(E.deserialize(E.serialize(s))), E.serialize(s)); } });
    assert.ok(st.actions.some((a) => a[0] === 'Z'), 'game ' + i); assert.equal(E.serialize(E.replay(E.replayConfig(st), st.actions)), E.serialize(st), 'replay of game ' + i); }
  const st = E.createGame({ worldId: 'w24', charId: 'economist', seed: 2 }); const n0 = st.actions.length;
  for (const [a, p] of [['tax', '1'], ['tax', '5'], ['prog', 'tower'], ['priv', '9'], ['rule', 'off'], ['gfund', null], ['fund', 'off']]) assert.equal(E.worldAction(st, a, p).ok, false, a + ' ' + p);
  assert.equal(st.actions.length, n0); assert.ok(E.worldAction(st, 'tax', '2').ok); assert.equal(st.actions.length, n0 + 1);
});

await test('fuzz (G-big): integer money, no NaN, NW = assets − liabilities, the ratios finite and bounded, satisfaction and credibility in [0, 100], goal progress in [0, 1]', () => {
  for (let i = 0; i < 9; i++) play({ worldId: 'w24', charId: CH[i % 3], seed: 900 + i, mode: 'free' }, prng(700 + i), { zRate: 0.4, maxTurns: 160, onTurn: (s) => { if (s.over) return; const m = E.metrics(s);
    for (const k of ['cash', 'netWorth', 'passive', 'expenses', 'cashflow', 'totalAssets', 'totalLiabilities']) assert.ok(Number.isInteger(m[k]), `${k} = ${m[k]}`);
    assert.equal(m.netWorth, m.totalAssets - m.totalLiabilities); assert.ok(m.goalProgress >= 0 && m.goalProgress <= 1); const S = S_(s);
    for (const k of ['gdp', 'debt', 'fund', 'pop']) assert.ok(Number.isInteger(S[k]) && S[k] >= 0, k + ' ' + S[k]);
    assert.ok(Number.isFinite(debtGdp(s)) && debtGdp(s) < 5); assert.ok(Number.isFinite(perRes(s)) && perRes(s) > 0.3 && perRes(s) < 5); assert.ok(spread(s) >= 0 && spread(s) < 1); assert.ok(ratingIx(s) >= 1 && ratingIx(s) <= 6);
    assert.ok(S.sat >= 0 && S.sat <= 100 && S.cred >= 0 && S.cred <= 100); assert.ok(Number.isFinite(def12(s))); for (const k of Object.keys(LEV)) assert.ok([0, 1, 2].includes(S[k])); } });
});

await test('rooms: the public view carries no sealed value (the multiplier, the tech-hub threshold, the landing draws)', () => {
  for (const ch of CH) { const st = play({ worldId: 'w24', charId: ch, seed: 77, mode: 'free' }, prng(3), { zRate: 0.3, maxTurns: 120 }); toW(st); const js = JSON.stringify(E.publicView(st));
    assert.ok(!js.includes('"wr"'), ch + ' wr'); assert.ok(!js.includes('"hubAt"') && !js.includes('"mk":0.') && !js.includes('"mk":1'), ch + ' sealed'); }
});

await test('lint + validator: exact arithmetic in the module; N-neutral (no real country, institution, ideology, party or politician) is clean and bites; the validator is clean', async () => {
  const V = await import('../tools/validate-worlds.mjs'); assert.deepEqual(V.lintModules(), []); assert.deepEqual(V.checkPublic(), []); assert.deepEqual(V.validate().errors, []);
  assert.ok(V.checkNeutral('N', 'קיצוץ ליברלי').length === 1 && V.checkNeutral('N', 'כמו בישראל').length === 1 && V.checkNeutral('N', 'שינוי כיוון בתקציב').length === 0, 'the denylist bites, no false hit');
  const own = ['start', 'payday0', 'dealAsk', 'regime', 'ruleKept', 'ruleBroken', 'tantrum', 'hub', 'offerAsk', 'lostTime', 'won'].map((k) => W.mentor[k]); assert.ok(!/נכון|עדיף|צריך לבחור|הדרך הנכונה/.test(JSON.stringify(own) + JSON.stringify(W.lessonDefs)), 'the mentor never says which policy is right');
});

await test('verifier: core bundle + the w24 pack (the world, the public module); a w24 game verifies; a tampered result fails', async () => {
  const { collectAll, MAX_CORE, MAX_PACK } = await import('../tools/build-edge.mjs');
  const { loadEngine, loadWorldPack } = await import('../supabase/functions/verify-result/engine_loader.js');
  const V = await import('../supabase/functions/verify-result/verify_core.js');
  const all = collectAll(); assert.ok(all.core.text.length <= MAX_CORE); const pk = all.packs.w24; assert.ok(pk && pk.text.length <= MAX_PACK && pk.text.length <= V.MAX_PACK, 'pack ' + (pk && pk.text.length));
  assert.ok(['worlds/w24.js', 'worlds/mech/public.js'].every((f) => f in pk.files), Object.keys(pk.files).join(','));
  const pin = readFileSync(new URL('../supabase/functions/verify-result/engine_pin.js', import.meta.url), 'utf8'); assert.ok(pin.includes(pk.hash), 'the w24 pack is pinned');
  const EE = await loadEngine(all.core.text); await loadWorldPack(EE, all.core.text, pk.text); assert.equal(EE.getWorld('w24').id, 'w24');
  let ok = 0;
  for (let i = 0; i < 12 && ok < 4; i++) {
    const ch = CH[i % 3]; const seed = 1000 + i * 17;
    const st = play({ worldId: 'w24', charId: ch, seed, mode: 'challenge', dateKey: '2026-12-22' }, prng(seed), { zRate: 0.3, maxTurns: 600 });
    if (!st.over) continue;
    const row = { mode: 'challenge', world: 'w24', profession: ch, seed: String(seed), max_months: null, challenge_day: '2026-12-22', status: st.result.status, months: st.result.months, passive: Math.round(st.result.passive), expenses: Math.round(st.result.expenses), net_worth: Math.round(st.result.netWorth), claim_stars: st.result.stars || 0, claim_progress: st.result.progress };
    const out = V.verifyGame(EE, row, st.actions); assert.ok(out.ok, `w24 game ${i} should verify: ${out.error}`); ok++;
    assert.equal(V.verifyGame(EE, { ...row, net_worth: row.net_worth + 1000 }, st.actions).ok, false);
  }
  assert.ok(ok >= 2, 'verified games: ' + ok); console.log(`   pack ${pk.text.length} chars · core ${all.core.text.length} chars`);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
