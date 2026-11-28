// Unit tests for js/progress.js (Node, no browser). Run: node tests/progress.test.mjs
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const P = await import('../js/progress.js');
let fails = 0; let n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`);

P._reset();
eq(P.unlockedWorlds(), ['w1'], 'fresh: only w1');
eq(P.title(), 'עכבר', 'fresh title');
ok(P.nextGoal().text.includes('השכונה') || P.nextGoal().text.includes('בשכונה'), 'next goal mentions w1');
ok(P.nextGoal().text.includes('העיר הגדולה'), 'next goal mentions w2');
ok(P.pawnUnlocked('classic') && !P.pawnUnlocked('car'), 'pawns at 0★');

// a loss changes nothing but counters + tutorial
P.beginSession();
let r = P.recordGame({ status: 'lost', stars: 0, months: 60, worldId: 'w1', charId: 'teacher', mode: 'free', netWorth: 1000 });
eq([r.newStars, r.unlockedWorld, P.getProgress().gamesPlayed, P.getProgress().tutorialDone], [0, null, 1, true], 'loss');

// hotfix 2026-11-23: an escape slower than the ★ limit (0★ win) still opens the next world (the map says "לפתוח: לצאת מהשכונה")
{ const snap = JSON.stringify(P.getProgress());
  P.beginSession();
  const r0 = P.recordGame({ status: 'won', stars: 0, months: 55, worldId: 'w1', charId: 'teacher', mode: 'free', netWorth: 50000 });
  eq([r0.newStars, r0.unlockedWorld, P.isUnlocked('w2'), P.isUnlocked('w3')], [0, 'w2', true, false], '0★ escape unlocks w2 only');
  P._reset(JSON.parse(snap)); }
eq(P.unlockedWorlds(), ['w1'], 'restored after the 0★ case');
// in-game achievement then a 2★ win in w1 → w2 unlocks, car pawn, title חוסך, achievements reported
P.beginSession();
const fresh = P.addAchievements(['first_asset', 'nope', 'first_asset']);
eq(fresh.map((a) => a.id), ['first_asset'], 'addAchievements dedupes + ignores unknown');
r = P.recordGame({ status: 'won', stars: 2, months: 22, worldId: 'w1', charId: 'teacher', mode: 'free', netWorth: 90000, end: { achievements: ['zero_debt_win'] } });
eq(r.unlockedWorld, 'w2', 'w2 unlocked');
eq(r.newPawns, ['car'], 'car pawn unlocked at 2★');
eq([r.titleBefore, r.titleAfter], ['עכבר', 'חוסך'], 'title up');
eq(r.newAchievements.map((a) => a.id).sort(), ['first_asset', 'zero_debt_win'], 'session achievements');
eq(P.getProgress().best.w1, 22, 'best months');
ok(P.isUnlocked('w2') && !P.isUnlocked('w3'), 'unlock chain');

// same payload twice → recorded once
const before = P.getProgress().gamesPlayed;
P.recordGame({ status: 'won', stars: 2, months: 24, worldId: 'w1', charId: 'teacher', mode: 'free', netWorth: 90000 });
P.recordGame({ status: 'won', stars: 2, months: 24, worldId: 'w1', charId: 'teacher', mode: 'free', netWorth: 90000 });
eq(P.getProgress().gamesPlayed, before + 1, 'idempotent on duplicate game:end');

// faster win → new best; fewer stars never lowers
r = P.recordGame({ status: 'won', stars: 1, months: 19, worldId: 'w1', charId: 'driver', mode: 'free', netWorth: 1 });
eq([r.newStars, r.newBest, r.prevBest, r.best], [2, true, 22, 19], 'stars max + new best');

// daily in a locked world: banked, does not unlock w4 until w3 is reachable
r = P.recordGame({ status: 'won', stars: 3, months: 20, worldId: 'w3', charId: 'importer', mode: 'daily', resultId: 'x1', netWorth: 1e7 });
eq([r.bankedLocked, P.isUnlocked('w3'), P.isUnlocked('w4')], [true, false, false], 'banked stars in locked world');
r = P.recordGame({ status: 'won', stars: 1, months: 50, worldId: 'w2', charId: 'lawyer', mode: 'free', netWorth: 1 });
eq([r.unlockedWorld, P.isUnlocked('w3'), P.isUnlocked('w4')], ['w3', true, true], 'chain opens w3 and the banked w4');
eq(P.totalStars(), 6, 'total 6');
ok(P.getProgress().achievements.includes('stars6'), 'meta achievement stars6');

// pawns + colours
ok(P.setPawn('rocket'), 'rocket at 6★'); ok(!P.setPawn('crown'), 'crown locked at 6★');
ok(P.setPawnColor('#3b82f6') && !P.setPawnColor('#123456'), 'colour whitelist');

// server merge: max per world + union
P.mergeProfile({ stars: { w1: 3, w2: 0 }, achievements: ['golden', 'bogus'], pawn: 'car', daily_streak: 4, best_streak: 9, last_daily: P.israelDate() });
const pp = P.getProgress();
eq([pp.stars.w1, pp.stars.w2, pp.pawn], [3, 1, 'rocket'], 'merge keeps max + local pawn choice');
ok(pp.achievements.includes('golden') && !pp.achievements.includes('bogus'), 'merge achievements');
eq(P.streakInfo(), { streak: 4, best: 9, playedToday: true, alive: true }, 'streak today');
P.setDaily({ last: '2020-01-01' });
eq(P.streakInfo().streak, 0, 'old streak is broken');

// server meta (games/wins/best) merges as max/max/min
P.mergeProfile({ meta: { games: 99, wins: 40, best: { w1: 12, w2: 80, w3: 30 } } });
const mp = P.getProgress();
eq([mp.gamesPlayed, mp.wins, mp.best.w1, mp.best.w2, mp.best.w3], [99, 40, 12, 50, 20], 'meta merge (max games/wins, min best)');
// bankruptcy → no more bail-out
ok(P.bailoutAvailable(), 'bail-out available before any bankruptcy');
P.recordGame({ status: 'lost', stars: 0, months: 20, worldId: 'w1', charId: 'driver', mode: 'free', netWorth: -79790, end: { reason: 'bankrupt' } });
ok(!P.bailoutAvailable() && P.getProgress().hadBankruptcy, 'bankruptcy recorded');

// Hebrew helpers
eq([P.inW('השכונה'), P.inW('עמק העתיד'), P.fromW('השכונה')], ['בשכונה', 'בעמק העתיד', 'מהשכונה'], 'hebrew prepositions');

// persistence
const saved = JSON.parse(store['rr2-progress']);
eq(saved.stars.w1, 3, 'persisted to localStorage');
// "מה למדתי" — learning across games (engine end.learning, v3.2 shape)
P._reset();
eq(P.recordLearning(null), null, 'learning: missing block → null');
eq(P.recordLearning({ decisionQuality: null, principles: {} }), null, 'learning: empty block → null');
let L1 = P.recordLearning({ decisionQuality: 72, decisions: 10, principles: { cashflow: { mastery: 0.8, n: 4, shown: true }, cushion: { mastery: 0.4, n: 3, shown: true } }, luck: { total: -5000, parts: {} } }, 'g1');
eq([L1.improved, L1.missed && L1.missed.id, L1.strongest && L1.strongest.id], [null, 'cushion', 'cashflow'], 'learning: first game → strongest + missed, nothing improved');
eq(P.recordLearning({ decisionQuality: 72, principles: { cashflow: 0.1 } }, 'g1'), L1, 'learning: same game twice is counted once');
const L2 = P.recordLearning({ decisionQuality: 84, principles: { cushion: 0.75, '<img>': 1, cashflow: { mastery: 'x' } } }, 'g2');
eq([L2.improved && L2.improved.id, L2.improved && L2.improved.from, L2.missed], ['cushion', 0.4, null], 'learning: improvement vs the stored mastery; bad ids / values ignored');
const LS = P.learningSummary();
eq([LS.games, LS.dqAvg, LS.dqLast, LS.dqTrend, LS.principles.map((x) => x.id)], [2, 78, 84, 12, ['cashflow', 'cushion']], 'learning summary');
ok(Math.abs(LS.principles[1].mastery - (0.4 * 3 + 0.75) / 4) < 0.002, 'learning: mastery is decision-weighted');
for (let i = 0; i < 30; i++) P.recordLearning({ decisionQuality: 50 + i, principles: { time: 0.5 } }, 'x' + i);
eq(P.learningSummary().dqHistory.length, 20, 'learning: decision-quality history capped at 20 games');
const stored = JSON.parse(store['rr2-progress']).learn;
ok(stored && stored.principles.time && stored.games === 32, 'learning persisted');
store['rr2-progress'] = JSON.stringify({ learn: { games: 'x', dq: [50, 'y', 900], principles: { ok_id: { m: 2, n: 3 }, 'bad id': { m: 0.5 } } } });
const P2 = await import('../js/progress.js?reload=' + Date.now());
const S2 = P2.learningSummary();
eq([S2.games, S2.dqHistory, S2.principles.map((x) => [x.id, x.mastery])], [0, [50], [['ok_id', 1]]], 'learning: corrupt storage is cleaned on load');


// ---- P0 2026-11-24: finishing a world opens the next one by every route; stuck saves are repaired; rewards once
{
  P._reset({});
  eq(P.unlockedWorlds(), ['w1'], 'P0 fresh: only w1');
  const r = P.recordLearnGame({ worldId: 'w1', charId: 'teacher', status: 'won', stars: 2, months: 40, seed: 7, netWorth: 1 });
  eq([r.unlockedWorld, P.isUnlocked('w2'), P.getProgress().stars.w1, P.getProgress().best.w1 ?? null], ['w2', true, 0, null], 'P0 practice escape opens w2 (no stars, no best)');
  const lost = P.recordLearnGame({ worldId: 'w2', charId: 'teacher', status: 'lost', months: 60, seed: 8, netWorth: 1 });
  eq([lost.unlockedWorld, P.isUnlocked('w3')], [null, false], 'P0 a practice loss opens nothing');
  // every boundary w1→w2→w3→w4 in normal games, 0★ escapes, reward once on a duplicate end
  P._reset({});
  for (const [w, nx] of [['w1', 'w2'], ['w2', 'w3'], ['w3', 'w4']]) {
    const g = { worldId: w, charId: 'x', mode: 'free', status: 'won', stars: 0, months: 99, netWorth: 5 };
    const a = P.recordGame(g); const games = P.getProgress().gamesPlayed; const b = P.recordGame(g);
    eq([a.unlockedWorld, P.isUnlocked(nx), b === a, P.getProgress().gamesPlayed === games], [nx, true, true, true], `P0 ${w} → ${nx} opens, a duplicate end is recorded once`);
  }
  // stuck save from before the fix: a practice escape left only its learning signature
  P._reset({ learn: { games: 1, dq: [70], principles: {}, lastSig: '|learn|w1|123|38|won' } });
  eq([P.isUnlocked('w2'), P.getProgress().cleared], [true, { w1: true }], 'P0 repair: the last practice escape (learning signature) opens w2');
  P._reset({ learn: { games: 1, dq: [70], principles: {}, lastSig: '|learn|w1|123|38|lost' } });
  eq(P.isUnlocked('w2'), false, 'P0 repair: a practice loss is not an escape');
  P._reset({ cleared: { w1: 'yes', w99: true, w2: true } });
  eq(P.getProgress().cleared, { w2: true }, 'P0 cleared keeps only known worlds with a literal true');
  // pre-hotfix 0★ escape (best recorded, 0 stars) is healed by the rule itself
  P._reset({ stars: { w1: 0 }, best: { w1: 61 } });
  eq(P.isUnlocked('w2'), true, 'P0 repair: a 0★ escape from before PR #7 opens w2');
  P._reset({});
}

// ---- P0b 2026-11-24: a game end is recorded once, also across a reload (persistent end signatures)
{
  P._reset({});
  const g = { worldId: 'w1', charId: 'teacher', mode: 'free', status: 'won', stars: 1, months: 50, netWorth: 9, seed: 4242 };
  const a = P.recordGame(g);
  P._reset(P.getProgress());   // = a reload (in-memory dedupe gone)
  const b = P.recordGame(g);
  const p = P.getProgress();
  eq([a.unlockedWorld, b.duplicate, b.unlockedWorld, p.gamesPlayed, p.wins, P.isUnlocked('w2')], ['w2', true, null, 1, 1, true], 'P0b the same win after a reload is not counted twice');
  const c = P.recordGame({ ...g, seed: 4243 });
  eq([c.duplicate || false, P.getProgress().gamesPlayed], [false, 2], 'P0b another game (other seed) counts');
  const l = { worldId: 'w2', charId: 'lawyer', status: 'won', stars: 1, months: 60, netWorth: 9, seed: 77 };
  P.recordLearnGame(l); P._reset(P.getProgress()); const l2 = P.recordLearnGame(l);
  eq([l2.duplicate, P.getProgress().learnGames], [true, 1], 'P0b a practice end after a reload is not counted twice');
  P._reset({ endSigs: [1, 'x'.repeat(300), 'ok', ...Array.from({ length: 50 }, (_, i) => 's' + i)] });
  const s = P.getProgress().endSigs;
  eq([s.length <= 40, s.includes('ok') || s.length === 40, s.every((x) => typeof x === 'string' && x.length < 200)], [true, true, true], 'P0b endSigs is bounded and cleaned');
  P._reset({});
}

/* ---------------- A1 T01: device transfer of every map (recovery code v2) · T06 restore of another account · T08 helpers · T03 quota */
{
  const { net } = await import('../js/net.js');
  const W = P.WIDS; const ok5 = W.includes('w5') && W.includes('w8');
  ok(ok5, 'T01 lazy maps are playable in this tree (w5…w8)');
  // device A: ★ on w1–w6 (w5 / w6 are unranked lazy maps), w7 escaped in PRACTICE only (cleared) → w8 open; a kept map; ∞ open
  const A0 = { v: 1, stars: Object.fromEntries(W.map((w) => [w, ['w1', 'w2', 'w3', 'w4', 'w5', 'w6'].includes(w) ? 2 : 0])), best: { w1: 40, w2: 50, w3: 50, w4: 50, w5: 55, w6: 60 },
    cleared: { w7: true }, achievements: ['explorer'], pawn: 'classic', onboarded: true, tutorialDone: true, gamesPlayed: 6, wins: 6, groupsV: 1, kept: ['w12'], open: { unlocked: true } };
  P._reset(JSON.parse(JSON.stringify(A0)));
  const snap = () => ({ open: P.unlockedWorlds(), total: P.totalStars(), cleared: P.getProgress().cleared, best: P.getProgress().best, inf: P.openUnlocked(), stars: P.getProgress().stars });
  const a = snap();
  ok(a.open.includes('w8') && a.open.includes('w12') && a.inf, 'T01 fixture: w8 (after the practice clear), kept w12 and ∞ are open on A');
  const blob = P.transferBlob();
  eq([blob.v, blob.w5, blob.w7, blob.w12, blob.open, 'w9' in blob], [1, { s: 2, b: 55 }, { c: 1 }, { k: 1 }, 1, false], 'T01 transferBlob: compact, only maps with something');
  // the code: v2 = [id, secret, nickname, progress] (net.js asks progress.js through setProgressSource)
  const store0 = {}; const ls0 = globalThis.localStorage;
  const mkLS = (o) => ({ getItem: (k) => (k in o ? o[k] : null), setItem: (k, v) => { o[k] = String(v); }, removeItem: (k) => { delete o[k]; }, get length() { return Object.keys(o).length; }, key: (i) => Object.keys(o)[i] ?? null });
  globalThis.localStorage = mkLS(store0);
  const prof = (id, extra = {}) => ({ id, nickname: 'ניק-' + id, stars: { w1: 2, w2: 2, w3: 2, w4: 2 }, achievements: ['explorer'], pawn: 'classic', meta: { games: 6, wins: 6, best: { w1: 40, w2: 50, w3: 50, w4: 50 } }, ...extra });
  const calls = []; let srv = { A: prof('A'), B: prof('B', { stars: { w1: 3 }, meta: { games: 1, wins: 1, best: { w1: 20 } } }) };
  globalThis.fetch = async (url, o) => { const b = JSON.parse(o.body); calls.push([url.split('/').pop(), b]); const p = srv[b.p_id]; return p && b.p_secret === 's-' + b.p_id ? { ok: true, json: async () => p } : { ok: false, json: async () => ({ message: 'unauthorized' }) }; };
  // A is on this device
  store0['rr-player'] = JSON.stringify({ id: 'A', secret: 's-A', nickname: 'ניק-A' });
  const NM = await import('../js/net.js?fresh=1'); const netA = NM.net;   // a module instance that read rr-player now
  netA.setProgressSource({ blob: () => P.transferBlob(), raw: () => JSON.stringify(P.getProgress()) });
  const code = netA.recoveryCode();
  const live = (c) => { const arr = JSON.parse(decodeURIComponent(escape(atob(String(c).trim())))); return { id: arr[0], secret: arr[1], nickname: arr[2] }; };   // js/net.js before v2 (the live site)
  eq(live(code), { id: 'A', secret: 's-A', nickname: 'ניק-A' }, 'T01 the live parser (arr[0..2]) reads a v2 code: the account restores on the old site');
  const pc = netA.parseRecoveryCode(code); eq([pc.v, pc.id, pc.same, pc.progress.w7], [2, 'A', true, { c: 1 }], 'T01 parseRecoveryCode: v2 with the progress');
  ok(net.recoveryCode() === null || typeof net.recoveryCode() === 'string', 'the default instance still answers');
  // device B: a clean device restores A's code → every map exactly as on A
  for (const k of Object.keys(store0)) delete store0[k];
  const NB = await import('../js/net.js?fresh=2'); const netB = NB.net;
  P._reset({});
  const pr = await netB.restore(code);
  ok(pr.transfer && pr.transfer.w5 && pr.differentId === false && pr.previous === null, 'T01 restore → profile + transfer; no other identity here');
  P.mergeProfile(pr);   // the lobby's current call (A4 switches to adoptRestore)
  const b = snap();
  eq([b.open, b.total, b.cleared, b.best, b.inf], [a.open, a.total, a.cleared, a.best, a.inf], 'T01 a clean device reproduces unlockedWorlds, totalStars, cleared, best and ∞ exactly');
  // never lowered: a device that is further keeps its own; a crafted / foreign blob changes nothing it should not
  P._reset({ stars: { w5: 3, w1: 3 }, best: { w5: 30 }, cleared: {}, kept: [] });
  ok(P.mergeTransfer(blob) && P.getProgress().stars.w5 === 3 && P.getProgress().stars.w1 === 3 && P.getProgress().best.w5 === 30 && P.getProgress().stars.w2 === 2, 'T01 max-merge: ★ and best never lowered, missing ones raised');
  const before = JSON.stringify(P.getProgress());
  ok(!P.mergeTransfer({ v: 1, w5: { s: 1, b: 99 }, zz9: { s: 3 }, w1: { s: 'x', b: -4, c: 0 }, w6: [3], open: 0 }) || true, 'T01 junk does not throw');
  eq(JSON.stringify(P.getProgress()), before, 'T01 lower / unknown / junk values change nothing');
  ok(!P.mergeTransfer(null) && !P.mergeTransfer('x') && !P.mergeTransfer([1]), 'T01 non-objects ignored');
  ok(P.mergeProfile({ stars: {}, transfer: { v: 1, w9: { s: 1 } } }) && P.getProgress().stars.w9 === 1 && P.mergeProfile({ progress: { v: 1, w10: { c: 1 } } }) && P.getProgress().cleared.w10, 'T01/T02 mergeProfile reads prof.transfer and the future server prof.progress');
  // an old 3-field code still restores (no progress)
  for (const k of Object.keys(store0)) delete store0[k];
  const N3 = await import('../js/net.js?fresh=3');
  const old = btoa(unescape(encodeURIComponent(JSON.stringify(['A', 's-A', 'ניק-A']))));
  const po = await N3.net.restore(old); ok(po.id === 'A' && po.transfer === null && N3.net.parseRecoveryCode(old).v === 1, 'T01 an old 3-field code restores (v1, no transfer)');
  let bad = 0; for (const c of ['', 'xx', btoa('[1]'), btoa('{"a":1}'), btoa(JSON.stringify(['A']))]) { try { await N3.net.restore(c); } catch (e) { if (/קוד שחזור לא תקין/.test(e.message)) bad++; } }
  eq(bad, 5, 'T01 malformed codes → "קוד שחזור לא תקין"');
  let wrong = null; try { await N3.net.restore(btoa(JSON.stringify(['A', 'nope', 'x']))); } catch (e) { wrong = e.message; }
  ok(/לא תקין/.test(wrong) && JSON.parse(store0['rr-player']).id === 'A', 'T01 a code the server refuses changes nothing');

  /* T06: restoring B on a device holding A — A is backed up first (with its progress), nothing is pushed, A stays recoverable */
  for (const k of Object.keys(store0)) delete store0[k];
  store0['rr-player'] = JSON.stringify({ id: 'A', secret: 's-A', nickname: 'ניק-A' });
  P._reset(JSON.parse(JSON.stringify(A0)));
  const N6 = await import('../js/net.js?fresh=6'); const n6 = N6.net;
  n6.setProgressSource({ blob: () => P.transferBlob(), raw: () => JSON.stringify(P.getProgress()) });
  const codeB = btoa(unescape(encodeURIComponent(JSON.stringify(['B', 's-B', 'ניק-B']))));
  const pk = n6.parseRecoveryCode(codeB); ok(pk.differentId && !pk.same && pk.id === 'B', 'T06 parseRecoveryCode tells the UI it is another account (ask first)');
  ok(!('rr2-id-bak' in store0) && JSON.parse(store0['rr-player']).id === 'A', 'T06 parsing changes nothing');
  calls.length = 0;
  const pB = await n6.restore(codeB);
  ok(pB.differentId === true && pB.previous && pB.previous.id === 'A', 'T06 restore reports differentId + previous');
  ok(calls.every(([fn]) => fn === 'rr_profile'), 'T06 restore itself pushes nothing (only rr_profile): ' + calls.map((c) => c[0]).join(','));
  const bak = JSON.parse(store0['rr2-id-bak']);
  ok(bak.items.length === 1 && JSON.parse(bak.items[0].raw).secret === 's-A' && JSON.parse(bak.items[0].progress).stars.w5 === 2, 'T06 A (identity + its progress) is in rr2-id-bak');
  eq(n6.identityBackups().map((x) => [x.id, x.nickname, x.hasProgress, 'secret' in x]), [['A', 'ניק-A', true, false]], 'T06 identityBackups: no secrets');
  P.adoptRestore(pB, { keepLocal: false });
  const pb = P.getProgress();
  eq([pb.stars.w1, pb.stars.w5, pb.cleared.w7 || false, pb.onboarded, P.unlockedWorlds().includes('w8')], [3, 0, false, true, false], 'T06 adoptRestore (default): the device becomes B — A\'s local maps are not mixed in; device settings kept');
  srv.B = prof('B', { stars: { w1: 3 }, meta: { games: 1, wins: 1, best: { w1: 20 } } });
  ok((pb.stars.w2 || 0) === 0 && (pb.stars.w3 || 0) === 0 && !pb.best.w2, 'T06 the next sync to B carries B\'s stars only (A\'s w2–w4 ★ / best are not in local progress)');
  // back to A from the device backup: A's whole local progress comes back, B is backed up in turn
  const pA = await n6.restoreBackup(0);
  ok(pA.differentId && pA.previous.id === 'B' && typeof pA.localProgress === 'string', 'T06 restoreBackup → A, with its stored progress');
  P.adoptRestore(pA);
  eq([P.unlockedWorlds().includes('w8'), P.getProgress().stars.w5, P.getProgress().cleared.w7], [true, 2, true], 'T06 A is recovered whole on this device');
  eq(n6.identityBackups().map((x) => x.id), ['B'], 'T06 B is now the backed-up one (one entry per id)');
  // keepLocal: true = the old behaviour (this device's progress merged into the restored account)
  P._reset(JSON.parse(JSON.stringify(A0)));
  P.adoptRestore({ ...prof('B', { stars: { w1: 3 } }), differentId: true }, { keepLocal: true });
  eq([P.getProgress().stars.w1, P.getProgress().stars.w5], [3, 2], 'T06 keepLocal merges both');
  // the deleted account's own backup entries go with it (net.deleteAccount); other accounts' stay
  srv.A = { ...prof('A') }; globalThis.fetch = async (url, o) => { const bd = JSON.parse(o.body); calls.push([url.split('/').pop(), bd]); return { ok: true, json: async () => (url.endsWith('rr_delete_account') ? { deleted: true } : srv[bd.p_id]) }; };
  store0['rr2-id-bak'] = JSON.stringify({ v: 1, items: [{ at: 2, raw: JSON.stringify({ id: 'A', secret: 's-A' }) }, { at: 1, raw: JSON.stringify({ id: 'C', secret: 's-C' }) }] });
  await n6.deleteAccount('ניק-A');
  eq(n6.identityBackups().map((x) => x.id), ['C'], 'T06 deleting A drops A\'s own backup entry, keeps C');
  // review 2: A was backed up (with its w5+ progress) — restoring A later by its OLD v1 code still brings that progress back
  const srvFetch = async (url, o) => { const bd = JSON.parse(o.body); calls.push([url.split('/').pop(), bd]); const pp = srv[bd.p_id]; return pp && bd.p_secret === 's-' + bd.p_id ? { ok: true, json: async () => pp } : { ok: false, json: async () => ({ message: 'unauthorized' }) }; };
  globalThis.fetch = srvFetch; srv.A = prof('A'); srv.B = prof('B', { stars: { w1: 3 } });
  for (const k of Object.keys(store0)) delete store0[k];
  store0['rr-player'] = JSON.stringify({ id: 'A', secret: 's-A', nickname: 'ניק-A' });
  P._reset(JSON.parse(JSON.stringify(A0)));
  const N7 = await import('../js/net.js?fresh=7'); const n7 = N7.net;
  n7.setProgressSource({ blob: () => P.transferBlob(), raw: () => JSON.stringify(P.getProgress()) });
  P.adoptRestore(await n7.restore(codeB));                              // A → B (A backed up with its progress)
  eq(P.getProgress().stars.w5, 0, 'R2 the device is B now');
  const v1A = btoa(unescape(encodeURIComponent(JSON.stringify(['A', 's-A', 'ניק-A']))));
  const pA1 = await n7.restore(v1A);
  ok(typeof pA1.localProgress === 'string' && pA1.transfer === null, 'R2 a v1 code of a backed-up account carries its stored progress copy');
  eq(n7.identityBackups().map((x) => [x.id, x.current]), [['B', false], ['A', true]], 'R2 A\'s entry is still there until adoptRestore used it');
  P.adoptRestore(pA1);
  eq([P.getProgress().stars.w5, P.getProgress().cleared.w7, P.unlockedWorlds().includes('w8')], [2, true, true], 'R2 A\'s w5+ progress is back');
  eq(n7.identityBackups().map((x) => x.id), ['B'], 'R2 … and only then its backup entry goes');
  // a guest device (no identity) restoring a backed-up account: the copy is MERGED, the guest's own progress stays
  store0['rr2-id-bak'] = JSON.stringify({ v: 1, items: [{ at: Date.now(), raw: JSON.stringify({ id: 'A', secret: 's-A' }), progress: JSON.stringify({ v: 1, stars: { w6: 3 }, cleared: {} }) }] });
  delete store0['rr-player']; const N8 = await import('../js/net.js?fresh=8');
  P._reset({ stars: { w9: 1 }, kept: [] });
  const pg = await N8.net.restore(v1A); ok(pg.differentId === false && typeof pg.localProgress === 'string', 'R2 guest restore: localProgress offered');
  P.adoptRestore(pg); eq([P.getProgress().stars.w6, P.getProgress().stars.w9], [3, 1], 'R2 guest restore merges the copy (keeps the guest\'s w9)');
  // nit: the live identity is untouched while rr_profile is pending; a failed rr-player write is an error, not "restored"
  store0['rr-player'] = JSON.stringify({ id: 'A', secret: 's-A', nickname: 'ניק-A' });
  const N9 = await import('../js/net.js?fresh=9'); const n9 = N9.net;
  let seenMe = null; globalThis.fetch = async (url, o) => { seenMe = n9.me() && n9.me().id; return srvFetch(url, o); };
  await n9.restore(codeB); ok(seenMe === 'A', 'nit: me is still A while rr_profile for B is in flight');
  globalThis.fetch = srvFetch;
  const realSet = globalThis.localStorage.setItem; globalThis.localStorage.setItem = (k, v) => { if (k === 'rr-player') { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } return realSet(k, v); };
  let werr = null; try { await n9.restore(v1A); } catch (e) { werr = e.message; }
  globalThis.localStorage.setItem = realSet;
  ok(/לא הצלחנו לשמור את החשבון/.test(werr || '') && n9.me().id === 'B' && JSON.parse(store0['rr-player']).id === 'B', 'nit: a failed rr-player write throws and keeps the current account ' + werr);
  // nit: backupIdentity on a full storage drops only the NEW item's progress copy (older entries untouched)
  store0['rr2-id-bak'] = JSON.stringify({ v: 1, items: [{ at: Date.now() - 1000, raw: JSON.stringify({ id: 'C', secret: 's-C' }), progress: '{"v":1,"keep":true}' }] });
  n9.setProgressSource({ blob: () => null, raw: () => 'x'.repeat(50), write: (k, v) => (JSON.parse(v).items[0].progress ? { ok: false } : (store0[k] = v, { ok: true })) });
  await n9.restore(v1A);
  const items9 = JSON.parse(store0['rr2-id-bak']).items;
  ok(items9[0].progress === undefined && JSON.parse(items9[0].raw).id === 'B' && items9.find((x) => JSON.parse(x.raw).id === 'C').progress === '{"v":1,"keep":true}', 'nit: quota → only the new entry loses its progress copy');
  // (b) forgetBackup / forgetAllBackups · (c) 90-day expiry at module load · short v1 code
  n9.setProgressSource({ blob: () => null, raw: () => '{}' });
  const fb5 = n9.forgetBackup(5), fb0 = n9.forgetBackup(0); ok(fb5 === false && fb0 && n9.identityBackups().map((x) => x.id).join() === 'C', '(b) forgetBackup(i) ' + JSON.stringify([fb5, fb0, n9.identityBackups()]));
  ok(n9.forgetAllBackups() && !('rr2-id-bak' in store0), '(b) forgetAllBackups');
  store0['rr2-id-bak'] = JSON.stringify({ v: 1, items: [{ at: Date.now() - 91 * 864e5, raw: '{"id":"old","secret":"s"}' }, { at: Date.now() - 89 * 864e5, raw: '{"id":"young","secret":"s"}' }] });
  const N10 = await import('../js/net.js?fresh=10');
  eq(N10.net.identityBackups().map((x) => x.id), ['young'], '(c) entries older than 90 days expire when the module loads');
  n9.setProgressSource({ blob: () => ({ v: 1, w5: { s: 2 } }), raw: () => '{}' });
  ok(n9.parseRecoveryCode(n9.recoveryCode()).v === 2 && n9.parseRecoveryCode(n9.recoveryCode({ short: true })).v === 1 && n9.recoveryCode({ short: true }).length < n9.recoveryCode().length && /קוד קצר/.test(n9.SHORT_CODE_LABEL), 'short v1 code on request');
  // net.retryable: what the lobby keeps queued
  eq([n6.retryable({ code: 'offline' }), n6.retryable({ code: 'engine_unavailable' }), n6.retryable({ code: 'http_503', status: 503 }), n6.retryable({ code: 'challenge_closed' }), n6.retryable({ code: 'bad_values' }), n6.retryable(null)],
    [true, true, true, false, false, false], 'T03 net.retryable: network / 5xx yes; challenge_closed / bad_values no');
  globalThis.localStorage = ls0; delete globalThis.fetch;
}
{ // T08 helpers
  P._reset({ stars: { w1: 0 }, best: {}, cleared: { w1: true, w2: true, w3: true, w4: true, w5: true } });
  eq([P.starsMax(), P.mapsDone()], [P.WIDS.length * 3, { done: 5, total: P.WIDS.length }], 'T08 starsMax = 3 per playable map; mapsDone counts practice clears');
  eq(P.totalStars(), 0, 'T08 P.stars unchanged (0★ + 5 cleared)');
}
{ // T03: rr2-progress under a full storage — room is made (old backups), else one rr:save-failed and progressSaved() false; it retries
  const SV = await import('../js/saves.js');
  const o = {}; let limit = 40000; const size = () => Object.entries(o).reduce((s, [k, v]) => s + k.length + v.length, 0);
  const ls0 = globalThis.localStorage;
  globalThis.localStorage = { getItem: (k) => (k in o ? o[k] : null), removeItem: (k) => { delete o[k]; }, get length() { return Object.keys(o).length; }, key: (i) => Object.keys(o)[i] ?? null,
    setItem: (k, v) => { const prev = o[k]; o[k] = String(v); if (size() > limit) { if (prev == null) delete o[k]; else o[k] = prev; const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } } };
  SV._setStorage(null);
  const evs = []; const hadDE = globalThis.dispatchEvent, hadCE = globalThis.CustomEvent;
  globalThis.CustomEvent = class { constructor(t, x) { this.type = t; this.detail = x && x.detail; } }; globalThis.dispatchEvent = (e) => { evs.push(e); return true; };
  o['rr2-bak:rr2-save-free-w3'] = JSON.stringify({ v: 1, items: [{ at: 1, reason: 'overwrite', raw: '{"v":3,"state":{"v":4}}' + ' '.repeat(30000) }] });
  P._reset({});
  P._reset({ stars: { w1: 3 }, best: { w1: 20 }, history: { big: { plays: 1, best: null, pad: 'x'.repeat(12000) } } });   // changed() → save
  ok(P.progressSaved() && JSON.parse(o['rr2-progress']).stars.w1 === 3 && !('rr2-bak:rr2-save-free-w3' in o), 'T03 the unlock is stored after evicting an old backup');
  ok(evs.length === 0, 'T03 no warning when room was made');
  limit = size() + 50;   // now nothing more fits
  P._reset({ ...P.getProgress(), cleared: { w2: true }, history: { big: { plays: 2, best: null, pad: 'y'.repeat(14000) } } });
  ok(!P.progressSaved(), 'T03 a write that cannot fit → progressSaved() false');
  ok(evs.length === 1 && evs[0].detail.what === 'progress' && /השמירה נכשלה — האחסון במכשיר מלא/.test(evs[0].detail.text) && evs[0].detail.quota, 'T03 → one rr:save-failed {what:progress, quota} with the Hebrew warning (A4: worded by what happened)');
  P.setDream('biz'); P.setDream('family');
  eq(evs.length, 1, 'T03 one warning per failure streak (not one per change)');
  limit = 1e9; P.setDream('stable');
  ok(P.progressSaved() && JSON.parse(o['rr2-progress']).cleared.w2 === true, 'T03 the next change retries and stores everything');
  globalThis.localStorage = ls0; globalThis.dispatchEvent = hadDE; globalThis.CustomEvent = hadCE; SV._setStorage(null);
  P._reset({});
}

console.log(fails ? `${fails}/${n} FAILED` : `all ${n} progress tests passed`);
process.exit(fails ? 1 : 0);
