#!/usr/bin/env node
// ∞ הכלכלה הפתוחה (js/worlds/open-economy.js + the local record in js/progress.js + the net.finish guard): season ids, the composer is pure
// and deterministic (own PRNG, never a game stream), rising difficulty (traits, clock, map pool), the season world is an overlay that never
// mutates its base map, a season game is created / saved / replayed byte-identically, fuzz on many seasons (integer money, no NaN), the
// local record (only the current season counts, once; a clear opens the next season, anything else ends the run; best seasons / score),
// the unlock after the last built map (strict linear chain; admin unlockAll memory-only), and net.finish refuses every season id.
// Run: node tests/open_economy.test.mjs
import assert from 'node:assert/strict';
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const E = await import('../js/engine.js');
await import('../js/worlds/all.js');
const OE = await import('../js/worlds/open-economy.js');
const { prng, playOut } = await import('./lib/random-player.mjs');
const { LAZY_IDS } = await import('../js/worlds/index.js');

let passed = 0, failed = 0;
const GOLDEN_BASES = ['6,11,8,12,8,11,21,20,11,23,15,23', '11,14,16,20,17,15,23,22,15,10,20,13', '11,5,16,8,19,9,15,9,14,15,22,24'];   // base map numbers of (seed 1 / 777 / 31337) × seasons 1–12, pool 1
async function test(name, fn) { const t0 = Date.now(); try { await fn(); passed++; console.log(`✔ ${name} (${Date.now() - t0}ms)`); } catch (e) { failed++; console.log(`✘ ${name}\n   ${String(e && e.stack || e).split('\n').slice(0, 6).join('\n   ')}`); } }

await test('season ids: x<season>-<seed base 36>; parse round-trips; map ids and junk are not season ids; only the canonical form counts', () => {
  for (const [seed, s] of [[1, 1], [4294967295, 999], [123456789, 17]]) { const id = OE.openId(seed, s); assert.ok(OE.isOpenId(id), id); assert.deepEqual(OE.parseOpenId(id), { season: s, runSeed: seed, pool: 1 }); }
  for (const x of ['w1', 'w25', 'h', 'x0-1', 'x1000-1', 'x1-', 'x1-ABC', '', null, undefined, 7]) assert.equal(OE.isOpenId(x), false, String(x));
  // non-canonical spellings of a real season (leading zeros, a seed past 2^32 − 1 that wraps, an explicit pool 1) and an unknown pool
  for (const x of ['x1-01', 'x01-1', 'x1-00001', 'x1-zzzzzzz', 'x1-1-p1', 'x1-1-p2', 'x1-1-p01']) { assert.equal(OE.isOpenId(x), false, x); assert.equal(OE.parseOpenId(x), null, x); assert.equal(OE.looksOpen(x), true, x); }
  assert.equal(OE.openId(5, 3, 2), 'x3-5-p2'); assert.equal(OE.openId(5, 3, 1), 'x3-5');
  assert.equal(OE.looksOpen('w5'), false); assert.equal(OE.looksOpen('x'), false);
});

await test('the composer is pure and deterministic: same (seed, season) → the same spec; a different seed → other seasons; ≤ 1 KB; never a game stream', () => {
  const a = OE.composeSeason(777, 5), b = OE.composeSeason(777, 5); assert.deepEqual(a, b); assert.ok(JSON.stringify(a).length <= 1024);
  const bases = new Set(); for (let s = 1; s <= 40; s++) bases.add(OE.composeSeason(91, s).base); assert.ok(bases.size >= 8, 'variety ' + bases.size);
  let diff = 0; for (let s = 1; s <= 10; s++) if (JSON.stringify(OE.composeSeason(1, s)) !== JSON.stringify(OE.composeSeason(2, s))) diff++; assert.ok(diff >= 8);
  for (let seed = 1; seed < 30; seed++) for (let s = 2; s <= 12; s++) assert.notEqual(OE.composeSeason(seed, s).base, OE.composeSeason(seed, s - 1).base, `repeat ${seed}/${s}`);
  const st = E.createGame({ worldId: 'w5', seed: 5 }); const rng0 = JSON.stringify(st.rng); OE.composeSeason(5, 3); assert.equal(JSON.stringify(st.rng), rng0);
});

await test('rising difficulty: traits 0 → 1 → 2 → 3, the clock 1 → 0.76, early seasons draw the earlier maps; every season draws only released maps', () => {
  assert.deepEqual([1, 2, 3, 4, 6, 7, 30].map(OE.CURVE.traits), [0, 1, 1, 2, 2, 3, 3]);
  assert.equal(OE.CURVE.clock(1), 1); assert.ok(OE.CURVE.clock(4) < OE.CURVE.clock(2)); assert.equal(OE.CURVE.clock(50), 0.76);
  assert.ok(OE.basePool(1).every((id) => +id.slice(1) <= 11)); assert.deepEqual(OE.basePool(9), [...OE.POOLS[1]]);
  for (let s = 1; s <= 25; s++) { const sp = OE.composeSeason(4242, s); assert.ok(LAZY_IDS.includes(sp.base), sp.base); assert.equal(sp.want, OE.CURVE.traits(s)); }
  assert.equal(OE.seasonPoints(3, 40, 60), 400); assert.equal(OE.seasonPoints(1, 90, 60), 100);
});

await test('the season world is an overlay: base map untouched, one scaled character (integers), the clock and ★ scaled (t3 < t2 < limit), traits applied', async () => {
  for (let s = 1; s <= 30; s++) {
    const sp = OE.composeSeason(31337, s); const base = await E.ensureWorld(sp.base); const snap = JSON.stringify(base, (k, v) => (typeof v === 'function' ? String(v) : v));
    const w = OE.buildOpenWorld(sp, base); assert.equal(JSON.stringify(base, (k, v) => (typeof v === 'function' ? String(v) : v)), snap, 'base unchanged');
    assert.equal(w.id, sp.id); assert.equal(w.baseId, base.id); assert.equal(w.assetDir, base.id); assert.equal(w.characters.length, 1); assert.deepEqual(w.goal, base.goal); assert.equal(w.mech, base.mech);
    const c = w.characters[0]; const c0 = base.characters[sp.ch % base.characters.length]; assert.equal(c.id, c0.id);
    for (const v of [c.cash, c.salary, ...c.expenses.map((x) => x[1])]) assert.ok(Number.isInteger(v), 'integer ' + v);
    const T = E.starThresholds(w, c.id, 7); assert.ok(T.t3 < T.t2 && T.t2 < T.maxMonths && T.maxMonths === w.open.limit, JSON.stringify(T));
    const tr = w.open.traits; assert.equal(tr.length, Math.min(sp.want, OE.seasonTraits(sp, base).length));
    if (tr.includes('thinCash')) assert.equal(c.cash, Math.round(c0.cash * 0.6)); else assert.equal(c.cash, c0.cash);
    if (tr.includes('dearMoney')) assert.ok(Math.abs(w.loan.pct - base.loan.pct - 0.3) < 1e-9); else assert.equal(w.loan, base.loan);
    if (tr.includes('stormy')) assert.ok(w.systems.cycle.amp > base.systems.cycle.amp);
  }
});

await test('a season game: ensureOpenWorld registers it from its id alone; created, serialized and replayed byte-identically; the same id → the same world', async () => {
  for (const [seed, s] of [[11, 1], [11, 2], [987654, 4], [5, 8]]) {
    const id = OE.openId(seed, s); const w = await OE.ensureOpenWorld(id); assert.equal(E.getWorld(id), w); assert.equal(await OE.ensureOpenWorld(id), w);
    const sp = OE.composeSeason(seed, s); const st = playOut(E, { worldId: id, charId: w.characters[0].id, seed: sp.seed, mode: 'free' }, prng(seed + s), { v4: true, stories: true });
    assert.equal(st.worldId, id); assert.equal(st.maxMonths, w.open.limit);
    assert.equal(E.serialize(E.replay(E.replayConfig(st), st.actions)), E.serialize(st), 'replay ' + id);
    assert.equal(E.serialize(E.deserialize(E.serialize(st))), E.serialize(st));
  }
  await assert.rejects(OE.ensureOpenWorld('w5x'), /not a season id/);
});

await test('fuzz: 10 seasons × random play — integer money, no NaN, NW = assets − liabilities, goal progress in [0, 1]', async () => {
  for (let k = 0; k < 10; k++) { const seed = 500 + k * 13; const s = 1 + (k % 9); const id = OE.openId(seed, s); const w = await OE.ensureOpenWorld(id);
    const st = playOut(E, { worldId: id, charId: w.characters[0].id, seed: OE.composeSeason(seed, s).seed, mode: 'free' }, prng(k), { v4: true }); const m = E.metrics(st);
    for (const x of ['cash', 'netWorth', 'passive', 'expenses', 'totalAssets', 'totalLiabilities']) assert.ok(Number.isInteger(m[x]), `${id} ${x}=${m[x]}`);
    assert.equal(m.netWorth, m.totalAssets - m.totalLiabilities); assert.ok(m.goalProgress >= 0 && m.goalProgress <= 1); }
});

await test('a season world looks like its BASE map (render vocab: worldStyle by baseId, never w1 by default)', async () => {
  const V = await import('../js/render/vocab.js'); let n = 0;
  for (let s = 1; s <= 20; s++) { const id = OE.openId(2024, s); const w = await OE.ensureOpenWorld(id); assert.equal(V.WORLD_STYLE[id], undefined);
    assert.equal(V.worldStyle(w), V.WORLD_STYLE[w.baseId] || V.WORLD_STYLE.w1, id + ' → ' + w.baseId); if (V.WORLD_STYLE[w.baseId]) n++; }   // w21–w25 styles land with the maps 21–25 render branch
  assert.ok(n >= 10, 'bases with their own look ' + n);
});

await test('no existing world moves: a map game is byte-identical before and after season worlds are registered', async () => {
  const play = () => E.serialize(playOut(E, { worldId: 'w14', charId: E.getWorld('w14').characters[0].id, seed: 4321, mode: 'free' }, prng(9), { v4: true }));
  const a = play(); for (let s = 1; s <= 6; s++) await OE.ensureOpenWorld(OE.openId(77, s)); assert.equal(play(), a);
});

await test('the map pool is FROZEN (versioned): pool 1 = w5 … w25, all released; the composer never reads the live map list, so a w26 moves no season', async () => {
  assert.ok(Object.isFrozen(OE.POOLS) && Object.isFrozen(OE.POOLS[1])); assert.equal(OE.POOL, 1);
  assert.deepEqual([...OE.POOLS[1]], Array.from({ length: 21 }, (_, i) => 'w' + (i + 5))); assert.ok(OE.POOLS[1].every((id) => LAZY_IDS.includes(id)));
  const src = (await import('node:fs')).readFileSync(new URL('../js/worlds/open-economy.js', import.meta.url), 'utf8');
  assert.ok(!/LAZY_IDS/.test(src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')), 'open-economy.js must not read LAZY_IDS');
  // a longer list (a released w26) changes a test pool, never pool 1
  assert.ok(OE.basePool(9, [...OE.POOLS[1], 'w26']).includes('w26')); assert.ok(!OE.basePool(9).includes('w26'));
  assert.throws(() => OE.composeSeason(1, 1, 7), /unknown season pool/); assert.throws(() => OE.basePool(1, 7), /unknown season pool/);
  // golden: the base maps of three runs × 12 seasons (pinned when the pool was frozen — a change here breaks saved seasons and replays)
  const got = [1, 777, 31337].map((seed) => Array.from({ length: 12 }, (_, i) => OE.composeSeason(seed, i + 1).base.slice(1)).join(','));
  assert.deepEqual(got, GOLDEN_BASES, JSON.stringify(got));
  const sp = OE.composeSeason(777, 4); assert.equal(sp.pool, 1); assert.equal(sp.id, OE.openId(777, 4)); assert.deepEqual(OE.specOf(sp.id), sp); assert.equal(OE.specOf('w5'), null);
});

const P = await import('../js/progress.js');
const rec = (e) => P.recordOpenSeason(e, { idOf: OE.openId, limit: 60, points: OE.seasonPoints });
await test('local record: only the current season counts, once; a clear in time opens the next season (+points); a late win or a loss ends the run; best seasons / score', () => {
  const r = P.startOpenRun(1234); assert.deepEqual(r, { seed: 1234, season: 1, score: 0, cleared: 0, pool: 1 }); const stars0 = JSON.stringify(P.getProgress().stars);
  assert.equal(rec({ worldId: OE.openId(1234, 2), status: 'won', months: 30 }).counted, false, 'not the current season');
  assert.equal(rec({ worldId: 'w5', status: 'won', months: 30 }).counted, false);
  const a = rec({ worldId: OE.openId(1234, 1), status: 'won', months: 40 }); assert.ok(a.counted && a.cleared); assert.equal(a.points, 200); assert.equal(a.run.season, 2);
  assert.equal(rec({ worldId: OE.openId(1234, 1), status: 'won', months: 40 }).counted, false, 'once');
  assert.equal(rec({ worldId: OE.openId(1234, 2), status: 'won', months: 30, afterWin: true }).counted, false, 'after-win ends do not count');
  const b = rec({ worldId: OE.openId(1234, 2), status: 'won', months: 59 }); assert.ok(b.cleared); assert.equal(b.score, 200 + 205);
  const c = rec({ worldId: OE.openId(1234, 3), status: 'won', months: 61 }); assert.ok(c.counted && !c.cleared && c.ended && c.newBest); assert.equal(c.run, null); assert.equal(c.bestSeasons, 2); assert.equal(c.bestScore, 405);
  P.startOpenRun(99); const d = rec({ worldId: OE.openId(99, 1), status: 'lost', months: 60 }); assert.ok(d.ended && !d.newBest); assert.equal(d.bestSeasons, 2);
  P.startOpenRun(5); assert.equal(P.openState().runs, 3); P.endOpenRun(); assert.equal(P.openState().run, null);
  assert.equal(JSON.stringify(P.getProgress().stars), stars0, 'no stars'); assert.ok(!Object.keys(P.getProgress().best).some(OE.isOpenId), 'no best');
  assert.ok(JSON.parse(store['rr2-progress']).open.bestScore === 405, 'stored locally');
});

await test('a branch end never counts; clearing the last season (999) completes the run — the same id never comes back; the run keeps its pool', () => {
  P.startOpenRun(4242); assert.equal(P.openSeasonId(OE.openId), OE.openId(4242, 1));
  assert.equal(rec({ worldId: OE.openId(4242, 1), status: 'won', months: 30, branch: true }).counted, false, 'branch');
  assert.equal(P.openState().run.season, 1);
  const o = P.openState(); P._reset({ ...P.getProgress(), open: { ...o, run: { ...o.run, season: 999, score: 50, cleared: 998 } } });
  const id = OE.openId(4242, 999); assert.equal(P.openSeasonId(OE.openId), id);
  const z = P.recordOpenSeason({ worldId: id, status: 'won', months: 30 }, { idOf: OE.openId, limit: 60, points: OE.seasonPoints, max: OE.MAX_SEASON });
  assert.ok(z.counted && z.cleared && z.ended && z.complete, JSON.stringify(z)); assert.equal(z.run, null); assert.equal(z.bestSeasons, 999); assert.equal(P.openSeasonId(OE.openId), '');
  P._reset({ ...P.getProgress(), open: { ...P.openState(), run: { seed: 9, season: 3, score: 0, cleared: 2, pool: 2 } } });
  assert.equal(P.openSeasonId(OE.openId), 'x3-9-p2', 'the run keeps its pool in its id'); assert.equal(OE.isOpenId('x3-9-p2'), false, 'an unknown pool is not playable');
  P._reset({ ...P.getProgress(), open: { ...P.openState(), run: { seed: 9, season: 3, score: 0, cleared: 2, pool: 'x' } } }); assert.equal(P.openState().run.pool, 1, 'cleaned');
  P.endOpenRun();
});

await test('unlock: after the last built map (w25) only — the strict linear chain; admin / unlockAll in memory only', () => {
  assert.equal(P.lastMapId(), 'w25'); assert.equal(P.openUnlocked(), false);
  P.setUnlockAll(true); assert.equal(P.openUnlocked(), true); P.setUnlockAll(false); assert.equal(P.openUnlocked(), false);
  P.setAdmin(true); assert.equal(P.openUnlocked(), true); P.setAdmin(false);
  for (let i = 0; i < 40 && !P.isUnlocked('w25'); i++) { const nx = P.unlockedWorlds().find((w) => !P.worldFinished(w)); if (!nx) break; P.recordGame({ worldId: nx, charId: null, status: 'won', months: 50, stars: 1, mode: 'free', seed: i + 1, netWorth: 1 }); }
  assert.equal(P.isUnlocked('w25'), true, 'the chain reached w25'); assert.equal(P.openUnlocked(), false, 'w25 not finished yet');
  P.recordGame({ worldId: 'w25', charId: null, status: 'won', months: 50, stars: 1, mode: 'free', seed: 999, netWorth: 1 }); assert.equal(P.openUnlocked(), true);
  assert.equal(JSON.parse(store['rr2-progress']).unlockAll, undefined);
  assert.equal(JSON.parse(store['rr2-progress']).open.unlocked, true, 'the unlock is latched (stored)');
  // a later last map (or anything else that makes w25 "not the finished last map") never re-locks it: model it by dropping every finish
  P._reset({ ...P.getProgress(), stars: {}, best: {}, cleared: {}, history: {} }); assert.equal(P.isUnlocked('w25'), false); assert.equal(P.openUnlocked(), true, 'stays open');
  P._reset({ open: { unlocked: 'yes' } }); assert.equal(P.openUnlocked(), false, 'only a stored true latches');
  P._reset({ open: { unlocked: true } }); assert.equal(P.openUnlocked(), true);
});

await test('rewind: a season game is never practice — no rr2-last-game written, a stored one is refused, no end rewind; map games unchanged', async () => {
  const RW = await import('../js/rewind.js'); const id = OE.openId(31, 2); const w = await OE.ensureOpenWorld(id);
  const st = playOut(E, { worldId: id, charId: w.characters[0].id, seed: OE.specOf(id).seed, mode: 'free' }, prng(3), { v4: true });
  delete store['rr2-last-game'];
  assert.equal(RW.endAllowed({ mode: 'free', worldId: 'w5' }), true, 'control'); assert.equal(RW.endAllowed({ mode: 'free', worldId: id }), false); assert.equal(RW.allowed({ mode: 'free', worldId: id, learn: true }), false);
  assert.equal(RW.saveLastGame({ cfg: { mode: 'free', worldId: id, charId: st.charId, seed: st.seed }, state: st, endLite: null }), false); assert.equal(store['rr2-last-game'], undefined);
  store['rr2-last-game'] = JSON.stringify({ v: 2, sv: E.SAVE_VERSION, rev: E.OUTCOME_REV ?? 0, cfg: { mode: 'free', worldId: id }, rcfg: E.replayConfig(st), actions: st.actions.slice(), at: 1 });
  assert.equal(RW.lastGame(), null, 'a stored season is refused');
  const m = playOut(E, { worldId: 'w5', charId: E.getWorld('w5').characters[0].id, seed: 77, mode: 'free' }, prng(4), { v4: true });
  store['rr2-last-game'] = JSON.stringify({ v: 2, sv: E.SAVE_VERSION, rev: E.OUTCOME_REV ?? 0, cfg: { mode: 'free', worldId: 'w5' }, rcfg: E.replayConfig(m), actions: m.actions.slice(), at: 1 });
  assert.ok(RW.lastGame(), 'a map game still is'); delete store['rr2-last-game'];
});

await test('net.finish refuses every season id (worldId or stats.world) and never calls the server; map ids keep the old rule', async () => {
  const { net, unrankedWorld } = await import('../js/net.js'); const f0 = globalThis.fetch; let calls = 0; globalThis.fetch = async () => { calls++; throw new Error('no network in tests'); };
  try {
    const id = OE.openId(1234, 3); assert.equal(unrankedWorld(id), true); assert.equal(unrankedWorld('w1'), false); assert.equal(unrankedWorld('w25'), true);
    for (const a of [{ worldId: id }, { worldId: 'w1', stats: { world: id } }, { stats: { world: id } }]) await assert.rejects(net.finish({ resultId: 'r', status: 'won', months: 10, passive: 0, expenses: 0, netWorth: 0, stats: {}, ...a }), (e) => e.code === 'unranked_world');
    for (const x of [id, 'x1-01', 'x1-1-p9']) { assert.equal(unrankedWorld(x), true, x); await assert.rejects(net.verify('r', [['r']], x), (e) => e.code === 'unranked_world'); }
    assert.equal(calls, 0);
  } finally { globalThis.fetch = f0; }
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
