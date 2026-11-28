// Unit tests for js/saves.js (Node, no browser). Run: node tests/saves.test.mjs
// Every version is relative to E.SAVE_VERSION, so this suite keeps passing after the engine moves to v4.
import * as E from '../js/engine.js';
import * as SV from '../js/saves.js';

let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`);

/** in-memory Storage: length, key(i), byte limit (throws QuotaExceededError), call log, optional per-key thrower */
function mkStore({ limit = Infinity, throwFor = null } = {}) {
  const m = new Map(); const log = [];
  const size = () => { let s = 0; for (const [k, v] of m) s += k.length + v.length; return s; };
  return {
    m, log,
    get length() { return m.size; },
    key(i) { return [...m.keys()][i] ?? null; },
    getItem(k) { log.push(['get', k]); return m.has(k) ? m.get(k) : null; },
    setItem(k, v) {
      v = String(v); log.push(['set', k]);
      if (throwFor && throwFor(k)) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; }
      const prev = m.get(k); m.set(k, v);
      if (size() > limit) { if (prev == null) m.delete(k); else m.set(k, prev); const e = new Error('full'); e.name = 'QuotaExceededError'; e.code = 22; throw e; }
    },
    removeItem(k) { log.push(['del', k]); m.delete(k); },
  };
}
const V = E.SAVE_VERSION;
const game = (seed = 7, extra = {}) => { const st = E.createGame({ worldId: 'w1', seed }); Object.assign(st, extra); st.ui = { seq: 0, coach: {}, firstPayday: false }; return st; };
const wrap = (st, v = 3, cfg = { worldId: 'w1', mode: 'free', seed: st.seed }) => JSON.stringify(v == null ? { cfg, state: st, savedAt: 1 } : { v, cfg, state: st, savedAt: 1 });
const K = 'rr2-save-free-w1';
/** v1 fixture built from the live engine: v:1, no life, without the last 3 RNG streams */
function v1Raw(seed = 7) {
  const st = game(seed); st.v = 1; delete st.life;
  const ks = Object.keys(st.rng); for (const k of ks.slice(-3)) delete st.rng[k];
  return wrap(st, 2);
}
const bakOf = (s, k = K) => JSON.parse(s.m.get(SV.BAK + k) || 'null');

/* ---------- classify */
{
  eq(SV.classify(null).status, 'empty', 'null → empty');
  eq(SV.classify('{"v":2,"cfg":{"worldId":"w1"').status, 'corrupt', 'truncated → corrupt');
  eq(SV.classify('[1,2]').status, 'corrupt', 'array → corrupt');
  eq(SV.classify('{"v":3,"cfg":{}}').status, 'corrupt', 'no state → corrupt');
  eq(SV.classify(wrap(game())).status, 'current', 'wrapper v3 current');
  eq(SV.classify(wrap(game(), null)).status, 'current', 'legacy wrapper (no v) current');
  eq(SV.classify(wrap(game(), 2)).status, 'current', 'legacy wrapper v2 current');
  eq(SV.classify(wrap(game(), 4)).status, 'future', 'wrapper v4 → future');
  eq(SV.classify(wrap(game(7, { v: V + 1 }))).status, 'future', 'state.v = SAVE_VERSION+1 → future');
  eq(SV.classify(wrap(game(7, { over: 'won' }))).status, 'over', 'over');
  eq(SV.classify(v1Raw()).status, 'old', 'v1 → old');
  eq(SV.classify(wrap(game(7, { v: 'x' }))).status, 'old', 'non-number v → old');
}

/* ---------- load */
{
  const s = mkStore(); SV._setStorage(s);
  eq(SV.load(K).status, 'empty', 'load empty');
  const raw = wrap(game(11)); s.m.set(K, raw);
  const r = SV.load(K); eq(r.status, 'ok', 'load current ok'); eq(r.state.seed, 11, 'load returns state'); eq(r.cfg.worldId, 'w1', 'load returns cfg');
  ok(!s.m.has(SV.BAK + K), 'no backup for a current load');
}
{ // old: backup is written BEFORE deserialize, raw byte-identical, slot untouched until the next write
  const s = mkStore(); SV._setStorage(s);
  const raw = v1Raw(); s.m.set(K, raw);
  const r = SV.load(K);
  eq(r.status, 'migrated', 'v1 → migrated'); eq(r.state.v, V, 'migrated state has SAVE_VERSION');
  const b = bakOf(s); eq(b.items[0].reason, 'migrate', 'backup reason migrate'); ok(b.items[0].raw === raw, 'backup raw identical');
  ok(s.m.get(K) === raw, 'slot untouched by load');
  const iBak = s.log.findIndex((x) => x[0] === 'set' && x[1] === SV.BAK + K);
  ok(iBak >= 0 && s.log.slice(0, iBak).filter((x) => x[0] === 'set').length === 0, 'backup is the first write');
  // deserialize happens after the backup: a backup failure → backup_failed and no deserialize
  const s2 = mkStore({ throwFor: (k) => k.startsWith(SV.BAK) }); SV._setStorage(s2); s2.m.set(K, raw);
  eq(SV.load(K).status, 'backup_failed', 'backup failure → backup_failed');
  eq(SV.load(K, { allowNoBackup: true }).status, 'migrated', 'allowNoBackup → migrated');
}
{ // future: no writes at all
  const s = mkStore(); SV._setStorage(s);
  const raw = wrap(game(7, { v: V + 1, month: 10 })); s.m.set(K, raw);
  const r = SV.load(K); eq(r.status, 'future', 'load future');
  eq(s.log.filter((x) => x[0] !== 'get').length, 0, 'future load: no writes/removes');
  ok(s.m.get(K) === raw, 'future slot identical');
  // write() over a future slot backs it up first (never overwrites without a backup)
  const w = SV.write(K, { worldId: 'w1' }, game(8)); ok(w.ok, 'write ok');
  eq(bakOf(s).items[0].reason, 'future', 'write over future → backup future'); ok(bakOf(s).items[0].raw === raw, 'future backup raw identical');
}
{ // truncated JSON → corrupt + backup + removed
  const s = mkStore(); SV._setStorage(s);
  const raw = '{"v":2,"cfg":{"worldId":"w1"'; s.m.set(K, raw);
  eq(SV.load(K).status, 'corrupt', 'load truncated → corrupt'); ok(!s.m.has(K), 'corrupt slot removed');
  eq(bakOf(s).items[0].reason, 'corrupt', 'corrupt backup reason'); ok(bakOf(s).items[0].raw === raw, 'corrupt raw identical');
}
{ // unknown world → corrupt/incompatible + backup
  const s = mkStore(); SV._setStorage(s);
  const raw = wrap(game(7, { worldId: 'w9' })); s.m.set(K, raw);
  const r = SV.load(K); ok(r.status === 'corrupt' || r.status === 'incompatible', 'w9 → corrupt/incompatible (' + r.status + ')');
  ok(!s.m.has(K), 'w9 slot removed'); ok(bakOf(s).items[0].raw === raw, 'w9 backup raw identical');
}

/* ---------- clear / claimSlot */
{
  const s = mkStore(); SV._setStorage(s);
  s.m.set(K, wrap(game(7, { over: 'lost' }))); ok(SV.clear(K), 'clear over'); ok(!s.m.has(SV.BAK + K), 'clear over: no backup'); ok(!s.m.has(K), 'clear over removed');
  const raw = wrap(game(3)); s.m.set(K, raw); SV.clear(K); eq(bakOf(s).items[0].reason, 'clear', 'clear unfinished → backup clear'); ok(!s.m.has(K), 'cleared');
  const fr = wrap(game(7, { v: V + 1 })); s.m.set(K, fr); SV.clear(K); eq(bakOf(s).items[0].reason, 'future', 'clear future → backup future'); ok(bakOf(s).items[0].raw === fr, 'future raw kept');
}
{
  const s = mkStore(); SV._setStorage(s);
  const fr = wrap(game(7, { v: V + 1 })); s.m.set(K, fr);
  const c1 = SV.claimSlot(K, 99); ok(c1.ok && c1.reason === 'future', 'claim over future → backup future'); ok(bakOf(s).items[0].raw === fr, 'claim future raw identical');
  s.m.set(K, wrap(game(5))); SV.claimSlot(K, 6); eq(bakOf(s).items[0].reason, 'overwrite', 'claim over a different seed → overwrite');
  const before = JSON.stringify(bakOf(s)); s.m.set(K, wrap(game(6))); SV.claimSlot(K, 6); eq(JSON.stringify(bakOf(s)), before, 'claim same seed → no backup');
  const s2 = mkStore({ throwFor: (k) => k.startsWith(SV.BAK) }); SV._setStorage(s2); s2.m.set(K, fr);
  const c2 = SV.claimSlot(K, 1); ok(!c2.ok && c2.future, 'claim future with no room → not ok');
}

/* ---------- caps (A-30): 12 backups across 5 slots → ≤2 per slot, ≤8 total, oldest first, future survives */
{
  const s = mkStore(); SV._setStorage(s);
  const slots = [1, 2, 3, 4, 5].map((i) => `rr2-save-free-x${i}`);
  ok(SV.backup(slots[0], wrap(game(1000)), 'future'), 'first backup (future)');
  const order = [];
  for (let i = 1; i < 12; i++) { const k = slots[i % 5]; SV.backup(k, wrap(game(1000 + i)), 'overwrite'); order.push([k, 1000 + i]); }
  const list = SV.listBackups();
  ok(list.length <= SV.MAX_BAK_TOTAL, 'total ≤ 8 (' + list.length + ')');
  const per = {}; for (const b of list) per[b.key] = (per[b.key] || 0) + 1;
  ok(Object.values(per).every((c) => c <= SV.MAX_BAK_PER_SLOT), 'per slot ≤ 2 ' + JSON.stringify(per));
  ok(list.some((b) => b.reason === 'future'), 'future item survives although older');
  eq(list.filter((b) => b.reason === 'future').length, 1, 'exactly one future item');
  // per slot: x1 {future,1010} x2 {1006,1011} x3 {1002,1007} x4 {1003,1008} x5 {1004,1009} = 10 → the 2 oldest (1002, 1003) go
  const seeds = []; for (const k of slots) { const r = bakOf(s, k); if (r) for (const it of r.items) if (it.reason !== 'future') seeds.push(JSON.parse(it.raw).state.seed); }
  eq(seeds.sort((a, b) => a - b), [1004, 1006, 1007, 1008, 1009, 1010, 1011], 'oldest evicted first');
}
{ // bytes cap
  const s = mkStore(); SV._setStorage(s);
  const big = (i) => { const st = game(i); st.pad = 'x'.repeat(70 * 1024); return wrap(st); };
  for (let i = 0; i < 5; i++) SV.backup('rr2-save-free-b' + i, big(i), 'overwrite');
  let bytes = 0; for (const [k, v] of s.m) if (k.startsWith(SV.BAK)) bytes += k.length + v.length;
  ok(bytes <= SV.BAK_BYTES_SOFT, 'bytes ≤ 256 KB (' + bytes + ')');
}

/* ---------- quota: evict backups (non-future first) then quarantine; never the live keys */
{
  const s = mkStore({ limit: 60000 }); SV._setStorage(s);
  s.m.set('rr2-progress', JSON.stringify({ v: 1, stars: { w1: 3 } })); s.m.set('rr-player', '{"id":"x"}'); s.m.set('rr2-energy', '{"e":5}');
  const pad = (i) => { const st = game(i); st.pad = 'y'.repeat(9000); return wrap(st); };
  SV.backup('rr2-save-free-a', pad(1), 'future');
  SV.backup('rr2-save-free-b', pad(2), 'overwrite');
  SV.backup('rr2-save-free-c', pad(3), 'clear');
  s.m.set(SV.QUAR + 'rr2-library', JSON.stringify({ v: 1, at: 1, raw: 'z'.repeat(8000) }));
  const st = game(50); st.pad = 'w'.repeat(14000);
  const r = SV.write(K, { worldId: 'w1' }, st);
  ok(r.ok, 'write succeeds after eviction ' + JSON.stringify(r));
  ok(s.m.has('rr2-progress') && s.m.has('rr-player') && s.m.has('rr2-energy'), 'never-evict keys kept');
  ok(SV.listBackups().some((b) => b.reason === 'future'), 'future backup kept while others could go');
  const big = game(51); big.pad = 'q'.repeat(80000);
  const r2 = SV.write('rr2-save-free-w2', { worldId: 'w1' }, big);
  ok(!r2.ok && r2.quota, 'impossible write → {ok:false, quota:true}');
  ok(s.m.has(K) && s.m.has('rr2-progress'), 'live saves never evicted');
}

/* ---------- sweep (A-22 / A-23) */
{
  const s = mkStore(); SV._setStorage(s);
  const slotRaw = '{"v":2,"cfg":{"worldId":"w1"';
  s.m.set(K, slotRaw); s.m.set('rr2-save-free-w2', wrap(game(4)));
  s.m.set('rr2-progress', '{bad'); s.m.set('rr-player', '[1]'); s.m.set('rr2-settings', '{oops');
  s.m.set('rr2-pending-finish', '[{"resultId":"r1","status":"won"},5,"x"]');
  s.m.set('rr2-onboarded', '1'); s.m.set('rr2-ref', 'abc');
  const r = SV.sweep();
  eq(r.corruptSlots, 1, 'one corrupt slot'); ok(!s.m.has(K) && s.m.has('rr2-save-free-w2'), 'only the corrupt slot removed');
  ok(bakOf(s).items[0].raw === slotRaw && bakOf(s).items[0].reason === 'corrupt', 'slot backup identical, reason corrupt');
  ok(JSON.parse(s.m.get(SV.QUAR + 'rr2-progress')).raw === '{bad' && !s.m.has('rr2-progress'), 'progress quarantined');
  ok(r.quarantined.includes('rr-player'), 'rr-player (not an object) quarantined');
  ok(r.quarantined.includes('rr2-settings'), 'settings quarantined (silent)');
  eq(JSON.parse(s.m.get('rr2-pending-finish')), [{ resultId: 'r1', status: 'won' }], 'pending keeps the valid item');
  eq(JSON.parse(s.m.get(SV.QUAR + 'rr2-pending-finish')).items, [5, 'x'], 'pending invalid items quarantined');
  eq(r.pendingItems, 2, 'pending item count');
  ok(s.m.get('rr2-onboarded') === '1' && s.m.get('rr2-ref') === 'abc', 'plain-string keys not swept');
  s.m.set('rr2-pending-finish', '[{bad');
  const r2 = SV.sweep(); ok(r2.quarantined.includes('rr2-pending-finish'), 'pending whole raw quarantined');
  const q = JSON.parse(s.m.get(SV.QUAR + 'rr2-pending-finish')); ok(q.raw === '[{bad', 'pending raw identical'); eq(q.items, [5, 'x'], 'earlier items kept');
}

/* ---------- restore / autoRestoreFuture */
{
  const s = mkStore(); SV._setStorage(s);
  const raw = wrap(game(21)); SV.backup(K, raw, 'clear');
  ok(SV.restoreBackup(K, 0), 'restore into empty slot'); ok(s.m.get(K) === raw, 'restored raw identical');
  ok(!SV.restoreBackup(K, 0), 'no restore over an unfinished game');
  s.m.delete(K); const fr = wrap(game(22)); SV.backup(K, fr, 'future'); // a former future save that this engine can now read
  eq(SV.autoRestoreFuture(), 1, 'autoRestoreFuture restores a readable future backup'); ok(s.m.get(K) === fr, 'auto-restored raw identical');
  const s2 = mkStore(); SV._setStorage(s2); SV.backup(K, wrap(game(23, { v: V + 1 })), 'future');
  eq(SV.autoRestoreFuture(), 0, 'still-future backup not restored');
}

/* ---------- normalizeUi / isQuotaError */
{
  eq(SV.normalizeUi(null), { seq: 0, coach: {}, firstPayday: false }, 'normalizeUi(null)');
  const u = SV.normalizeUi({ seq: '4', coach: [], firstPayday: 'yes', hist: new Array(300).fill(1), pensionHist: 'x', trackMonth: 'a', weddingAge: 31, lifeSeen: 1, extra: 'keep' });
  eq([u.seq, u.coach, u.firstPayday, u.hist.length, 'pensionHist' in u, 'trackMonth' in u, u.weddingAge, 'lifeSeen' in u, u.extra], [4, {}, false, 240, false, false, 31, false, 'keep'], 'normalizeUi repairs types');
  eq(SV.normalizeUi({ seq: -2 }).seq, 0, 'negative seq → 0');
  eq(SV.normalizeUi({ seq: 17, coach: { roll: true } }), { seq: 17, coach: { roll: true }, firstPayday: false }, 'valid ui kept');
  ok(SV.isQuotaError({ name: 'QuotaExceededError' }) && SV.isQuotaError({ name: 'NS_ERROR_DOM_QUOTA_REACHED' }) && SV.isQuotaError({ code: 22 }) && SV.isQuotaError({ code: 1014 }), 'isQuotaError variants');
  ok(!SV.isQuotaError(new Error('x')) && !SV.isQuotaError(null), 'isQuotaError negatives');
}
/* ---------- write wrapper */
{
  const s = mkStore(); SV._setStorage(s);
  SV.write(K, { worldId: 'w1' }, game(30));
  const w = JSON.parse(s.m.get(K)); eq([w.v, w.app, w.sv, typeof w.savedAt], [SV.WRAP_V, SV.APP_VERSION, V, 'number'], 'wrapper v3 fields');
  eq(SV.classifyState({ v: V, junk: 1 }).status, 'current', 'classifyState of a junk state = current (deserialize decides)');
  eq(SV.classifyState(JSON.stringify(game(1, { v: V + 1 }))).status, 'future', 'classifyState string future');
}

/* ---------- review fixes */
{ // m-1: the soft caps never evict future backups or quarantined data
  const s = mkStore(); SV._setStorage(s);
  const fr = wrap(game(70, { v: V + 1 })); SV.backup('rr2-save-free-w2', fr, 'future');
  s.m.set(SV.QUAR + 'rr-player', JSON.stringify({ v: 1, at: 1, raw: '{oops' }));
  const st = game(71); st.pad = 'p'.repeat(270 * 1024);
  SV.backup(K, wrap(st), 'overwrite');
  ok(SV.listBackups().some((b) => b.reason === 'future' && b.key === 'rr2-save-free-w2'), 'm-1 byte cap keeps the future backup');
  ok(s.m.has(SV.QUAR + 'rr-player'), 'm-1 byte cap keeps quarantined rr-player');
  const s2 = mkStore(); SV._setStorage(s2);
  for (let i = 0; i < 10; i++) SV.backup('rr2-save-free-f' + i, wrap(game(80 + i)), 'future');
  eq(SV.listBackups().length, 10, 'm-1 item cap never evicts future backups');
  const s3 = mkStore(); SV._setStorage(s3);
  SV.backup(K, wrap(game(90)), 'future'); SV.backup(K, wrap(game(91)), 'future'); SV.backup(K, wrap(game(92)), 'overwrite');
  eq(SV.listBackups(K).filter((b) => b.reason === 'future').length, 2, 'per-slot cap never drops a future item');
}
{ // m-2: storage that throws on access (blocked site data)
  const blocked = new Proxy({}, { get() { const e = new Error('blocked'); e.name = 'SecurityError'; throw e; } });
  SV._setStorage(blocked);
  let threw = false, r = null, w = null;
  try { r = SV.sweep(); w = SV.write(K, { worldId: 'w1' }, game(1)); } catch (e) { threw = true; }
  ok(!threw, 'm-2 sweep/write never throw on blocked storage');
  eq(r, { quarantined: [], corruptSlots: 0, pendingItems: 0 }, 'm-2 sweep result on blocked storage');
  ok(w && w.ok === false && !w.quota && !w.future, 'm-2 write → {ok:false} (not quota, not future)');
  eq(SV.load(K).status, 'empty', 'm-2 load on blocked storage → empty');
}
{ // m-3: an unloadable save is never overwritten without a backup (same seed or not)
  const s = mkStore({ throwFor: (k) => k.startsWith(SV.BAK) }); SV._setStorage(s);
  const raw = wrap(game(7, { worldId: 'w9' })); s.m.set(K, raw);
  eq(SV.load(K).status === 'incompatible' || SV.load(K).status === 'corrupt', true, 'm-3 unloadable save');
  ok(s.m.get(K) === raw, 'm-3 slot kept when its backup fails');
  const c = SV.claimSlot(K, 7);
  ok(!c.ok && c.keep, 'm-3 claimSlot same seed on an unloadable save without room → keep ' + JSON.stringify(c));
  const s2 = mkStore(); SV._setStorage(s2); s2.m.set(K, raw);
  const c2 = SV.claimSlot(K, 7); ok(c2.ok && c2.reason === 'incompatible', 'm-3 claimSlot backs up an unloadable same-seed save ' + JSON.stringify(c2));
  ok(JSON.parse(s2.m.get(SV.BAK + K)).items[0].raw === raw, 'm-3 backup raw identical');
}
{ // write() refuses to overwrite a future save whose backup fails; clear() keeps a slot whose backup fails
  const s = mkStore({ throwFor: (k) => k.startsWith(SV.BAK) }); SV._setStorage(s);
  const fr = wrap(game(7, { v: V + 1 })); s.m.set(K, fr);
  const w = SV.write(K, { worldId: 'w1' }, game(8));
  ok(!w.ok && w.future && s.m.get(K) === fr, 'write refuses over a future save without a backup');
  const s2 = mkStore({ throwFor: (k) => k.startsWith(SV.BAK) }); SV._setStorage(s2);
  const raw = wrap(game(9)); s2.m.set(K, raw);
  ok(SV.clear(K) === false && s2.m.get(K) === raw, 'clear keeps the slot when its backup fails');
}

/* ---------- A1 T05: a save from a newer rule set / balance stamp is 'future' (read-only, backed up, never deleted) */
{
  ok(Number.isInteger(E.RULES_CURRENT), 'engine exports RULES_CURRENT');
  const s = mkStore(); SV._setStorage(s);
  const r9 = game(21, { rules: E.RULES_CURRENT + 2 }); const raw = wrap(r9); s.m.set(K, raw);
  const c = SV.classify(raw); ok(c.status === 'future' && c.rules === true, 'T05 rules > RULES_CURRENT → future ' + c.status);
  eq(SV.classifyState(r9).status, 'future', 'T05 classifyState (ranked checkpoint) → future');
  eq(SV.classify(wrap(game(21, { rules: E.RULES_CURRENT }))).status, 'current', 'T05 rules = RULES_CURRENT → current');
  eq(SV.classify(wrap(game(21, { rules: 3 }))).status, 'current', 'T05 an older rule set → current (replays under its own rules)');
  eq(SV.load(K).status, 'future', 'T05 load → future (opened read-only: game.js futureModal "נשמר בגרסה חדשה יותר")');
  ok(s.m.get(K) === raw, 'T05 load leaves it untouched');
  eq(SV.sweep().corruptSlots, 0, 'T05 the boot sweep keeps it');
  const cl = SV.claimSlot(K, 22); ok(cl.ok && cl.future, 'T05 a new game in its slot backs it up first (reason future) ' + JSON.stringify(cl));
  SV.write(K, { worldId: 'w1' }, game(22));
  ok(SV.listBackups(K).some((b) => b.reason === 'future') && JSON.parse(s.m.get(SV.BAK + K)).items.some((x) => x.raw === raw), 'T05 its byte copy survives as a future backup');
  for (let i = 0; i < 12; i++) SV.backup('rr2-save-free-z' + i, wrap(game(100 + i)), 'overwrite');
  ok(JSON.parse(s.m.get(SV.BAK + K)).items.some((x) => x.raw === raw), 'T05 the caps never drop the future backup');
  const s2 = mkStore({ throwFor: (k) => k.startsWith(SV.BAK) }); SV._setStorage(s2); s2.m.set(K, raw);
  const w = SV.write(K, { worldId: 'w1' }, game(23)); ok(!w.ok && w.future && s2.m.get(K) === raw, 'T05 no room for its backup → never overwritten');
  ok(SV.clear(K) === false && s2.m.get(K) === raw, 'T05 clear without room for a backup → kept');
}
{ // T05: module balance stamps (st.world[M].bv above the module's own bv) — a loaded lazy world
  const { ensureWorld, getWorld } = await import('../js/worlds/index.js');
  let wid = null; let M = null;
  for (const id of ['w20', 'w21']) { try { await ensureWorld(id); const w = getWorld(id); const m = (w.mech || []).find((x) => x && Number.isInteger(x.bv)); if (m) { wid = id; M = m; break; } } catch (e) { /* not in this tree */ } }
  ok(!!M, 'T05 a stamped module world loads in Node (' + wid + ')');
  if (M) {
    const st = E.createGame({ worldId: wid, seed: 5 }); st.ui = { seq: 0 };
    const S0 = st.world[M.bvState || M.id];
    eq(SV.classifyState(st).status, 'current', `T05 ${wid} at its own stamp → current`);
    const st2 = JSON.parse(JSON.stringify(st)); st2.world[M.bvState || M.id] = { ...S0, bv: M.bv + 1 };
    eq(SV.classifyState(st2).status, 'future', `T05 ${wid} stamp bv ${M.bv + 1} > ${M.bv} → future`);
  }
}

/* ---------- A1 T04: two tabs on one slot (two module instances, one shared storage) — never a silent rollback */
{
  const s = mkStore(); SV._setStorage(s);
  const SB = await import('../js/saves.js?tab=b'); SB._setStorage(s);   // "tab B": its own page memory, the same localStorage
  const cfg = { worldId: 'w1', charId: E.getWorld('w1').characters[0].id, seed: 4242, mode: 'free' };
  SV.write(K, cfg, E.createGame(cfg));
  const tabA = SV.load(K).state; const tabB = SB.load(K).state;
  const adv = (st, n) => { for (let i = 0; i < n && !st.over; i++) { try { if (st.phase === 'roll') E.rollDice(st); const ev = E.landing(st) || E.currentEvent(st); if (ev && ev.options) { const o = ev.options.find((x) => x.enabled !== false); if (o) E.choose(st, ev, o.id, { qty: 1 }); } } catch (e) { break; } } return st; };
  adv(tabA, 4); ok(SV.write(K, cfg, tabA).ok, 'T04 tab A plays on and saves');
  const nA = tabA.actions.length; ok(nA > 0, 'T04 tab A has moves (' + nA + ')');
  ok(SB.stale(K, tabB), 'T04 tab B sees that its slot moved on (the storage-event check)');
  const rB = SB.write(K, cfg, tabB);
  ok(!rB.ok && rB.conflict && rB.behind && rB.backedUp === false, 'T04 idle tab B saving its older state is refused ' + JSON.stringify(rB));
  const slot = JSON.parse(s.m.get(K)).state; eq(slot.actions.length, nA, 'T04 the slot keeps tab A\'s newer game');
  eq(SV.listBackups(K).length, 0, 'T04 B was only behind: nothing of B to keep, no backup used');
  // diverged: B plays its own moves from the old point → refused, and B's line is kept as a 'conflict' backup
  const tabB2 = SB.load(K).state; void tabB2;
  const SC = await import('../js/saves.js?tab=c'); SC._setStorage(s);
  const tabC = SC.load(K).state;                         // tab C loads A's state …
  adv(tabA, 3); ok(SV.write(K, cfg, tabA).ok, 'T04 A again');
  const cIn = JSON.parse(JSON.stringify(tabC)); cIn.actions = [...cIn.actions, ['c', 'a-different-choice']];   // … and plays a different line from there
  const rC = SC.write(K, cfg, cIn);
  ok(!rC.ok && rC.conflict && !rC.behind && rC.backedUp, 'T04 a diverged tab is refused and its own line backed up ' + JSON.stringify(rC));
  eq(JSON.parse(s.m.get(K)).state.actions.length, tabA.actions.length, 'T04 the slot still holds A');
  const bk = JSON.parse(s.m.get(SV.BAK + K)).items; ok(bk[0].reason === 'conflict' && JSON.parse(bk[0].raw).state.actions.length === cIn.actions.length, 'T04 the conflict backup holds C\'s moves');
  // after re-loading (the lobby's "להמשיך"), B writes normally again
  const fresh = SB.load(K).state; adv(fresh, 2); ok(SB.write(K, cfg, fresh).ok, 'T04 a tab that re-loaded the slot writes again');
  ok(!SV.write(K, cfg, tabA).ok, 'T04 … and now A is the one behind: refused too');
  // the slot removed in another tab (finished / deleted there): the stale tab never resurrects it
  const s2 = mkStore(); SV._setStorage(s2); SB._setStorage(s2);
  SV.write(K, cfg, E.createGame(cfg)); const a2 = SV.load(K).state; SB.load(K);
  ok(SB.clear(K) && !s2.m.has(K), 'T04 tab B clears the slot');
  const r2 = SV.write(K, cfg, adv(a2, 1)); ok(!r2.ok && r2.conflict, 'T04 tab A cannot resurrect a slot removed elsewhere');
  // the same tab: unchanged behaviour (new game in the slot, a lobby rewrite of the same game with ui.endSent, a branch replaced)
  const s3 = mkStore(); SV._setStorage(s3);
  const g1 = E.createGame(cfg); g1.ui = { seq: 0 }; ok(SV.claimSlot(K, g1.seed).ok && SV.write(K, cfg, g1).ok, 'T04 same tab: a new game');
  adv(g1, 2); ok(SV.write(K, cfg, g1).ok, 'T04 same tab: every later write');
  const w0 = JSON.parse(s3.m.get(K)); w0.state.ui = { ...(w0.state.ui || {}), endSent: true }; s3.m.set(K, JSON.stringify(w0));   // lobby.js repairUnrecordedEnds
  ok(SV.write(K, cfg, g1).ok, 'T04 a rewrite of the same game (same log) by another writer is not a conflict');
  const g2 = E.createGame({ ...cfg, seed: 99 }); ok(SV.claimSlot(K, 99).ok && SV.write(K, cfg, g2).ok, 'T04 same tab: the next new game');
  SV.forget(K); s3.m.set(K, wrap(game(5))); ok(SV.write(K, cfg, g2).ok, 'T04 an unguarded slot (forget) is written as before');
}

/* ---------- A1 T03: progress + the pending ranked results go through the quota path; a failure is reported */
{
  const evs = []; const hadDE = globalThis.dispatchEvent; const hadCE = globalThis.CustomEvent;
  globalThis.CustomEvent = class { constructor(type, o) { this.type = type; this.detail = o && o.detail; } };
  globalThis.dispatchEvent = (e) => { evs.push(e); return true; };
  const s = mkStore({ limit: 60000 }); SV._setStorage(s);
  s.m.set('rr-player', '{"id":"x","secret":"y"}');
  const pad = (i) => { const st = game(i); st.pad = 'y'.repeat(9000); return wrap(st); };
  SV.backup('rr2-save-free-a', pad(1), 'overwrite'); SV.backup('rr2-save-free-b', pad(2), 'clear'); SV.backup('rr2-save-free-c', pad(3), 'future');
  s.m.set('rr2-ghosts', '[' + '"g",'.repeat(2000) + '"g"]');
  const prog = JSON.stringify({ v: 1, stars: { w1: 3, w5: 2 }, pad: 'p'.repeat(20000) });
  const r = SV.writeKey('rr2-progress', prog);
  ok(r.ok && r.evicted && s.m.get('rr2-progress') === prog, 'T03 progress write makes room (ghosts / old backups) and succeeds ' + JSON.stringify(r));
  ok(!s.m.has('rr2-ghosts'), 'T03 the ghost cache went first');
  ok(SV.listBackups().some((b) => b.reason === 'future'), 'T03 future backups are never evicted for it');
  const item = { resultId: 'r-1', status: 'won', months: 30, actions: [['r'], ['l']], pad: 'a'.repeat(9000) };
  const rp = SV.writePending([item]);
  ok(rp.ok && SV.readPending().length === 1 && SV.readPending()[0].resultId === 'r-1', 'T03 the pending ranked result survives full storage ' + JSON.stringify(rp));
  ok(s.m.has('rr-player') && s.m.get('rr2-progress') === prog, 'T03 never at the cost of the identity or the progress');
  eq(evs.length, 0, 'T03 no warning when it worked');
  const rbig = SV.writePending([item, { resultId: 'r-2', pad: 'b'.repeat(90000) }]);
  ok(!rbig.ok && rbig.quota && SV.readPending().length === 1, 'T03 an impossible pending write fails and keeps the old queue');
  ok(evs.length === 1 && evs[0].type === 'rr:save-failed' && evs[0].detail.what === 'pending' && evs[0].detail.quota && /לא נשמרה/.test(evs[0].detail.text), 'T03 → rr:save-failed {what:pending} with the Hebrew text');
  const rq = SV.writeKey('rr2-progress', 'z'.repeat(90000), { report: false }); ok(!rq.ok && evs.length === 1, 'T03 writeKey report:false stays silent (progress.js reports once per streak)');
  ok(s.m.get('rr2-progress') === prog, 'T03 a failed progress write leaves the last good one');
  // the identity backup (net.restore) is never evicted or capped
  const idb = JSON.stringify({ v: 1, items: [{ at: 1, reason: 'restore', raw: '{"id":"old","secret":"s"}' }] }); s.m.set('rr2-id-bak', idb);
  for (let i = 0; i < 12; i++) SV.backup('rr2-save-free-q' + i, wrap(game(200 + i)), 'overwrite');
  SV.writeKey('rr2-progress', 'k'.repeat(30000)); SV.writeKey('rr2-progress', 'k'.repeat(90000));
  ok(s.m.get('rr2-id-bak') === idb && !SV.listBackups().some((b) => b.key === 'rr-player'), 'T06 the identity backup (rr2-id-bak) is outside every cap / eviction list');
  globalThis.dispatchEvent = hadDE; globalThis.CustomEvent = hadCE;
}

{ // review 1: a progress write on full storage never evicts the practice branch THIS page is playing (it would look like "another tab")
  const s = mkStore({ limit: 70000 }); SV._setStorage(s);
  const bst = (seed) => { const st = game(seed); st.pad = 'b'.repeat(15000); return st; };
  const KB = 'rr2-save-branch-w1', KO = 'rr2-save-branch-w2';
  ok(SV.write(KB, { worldId: 'w1', mode: 'free', learn: true, slot: 'branch' }, bst(1)).ok, 'R1 this page plays branch w1');
  s.m.set(KO, wrap(bst(2)));   // another (idle) branch
  const live = SV.load(KB).state; void live;
  const used = () => { let n = 0; for (const [k, v] of s.m) n += k.length + v.length; return n; };
  const free = 70000 - used(); const koSize = KO.length + s.m.get(KO).length; ok(free > 0 && koSize > 5000, 'R1 fixture sizes ' + free + ' / ' + koSize);
  const r = SV.writeKey('rr2-progress', 'p'.repeat(free + 2000));
  ok(r.ok && s.m.has(KB) && !s.m.has(KO), 'R1 room is made from the OTHER branch, the live one stays ' + JSON.stringify(r));
  const r2 = SV.writeKey('rr2-progress', 'p'.repeat(free + koSize + 3000), { report: false });
  ok(!r2.ok && s.m.has(KB), 'R1 when only the live branch could make room: the progress write fails, the branch stays');
  const st2 = bst(1); st2.actions = [...live.actions]; ok(SV.write(KB, { worldId: 'w1', mode: 'free', learn: true, slot: 'branch' }, st2).ok, 'R1 the next persist of the branch is not a conflict');
  SV.takeRemovedBranches();
}

console.log(`${n - fails} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
