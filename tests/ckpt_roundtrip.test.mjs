// wave 3a (docs/full-upgrade/ONLINE.md §13): a ranked checkpoint survives Postgres jsonb (keys re-ordered) and resumes to the
// identical game. Run: node tests/ckpt_roundtrip.test.mjs
//  C-1 the v2 payload (js/ckcodec.js packCheckpoint) round-tripped through jsonb key re-ordering → unpack → E.deserialize resumes
//      to a state that plays on byte-identically to the uninterrupted game (same final serialize, same E.replay result).
//  C-2 the old form (a bare state object, or its JSON text) is still read.
//  C-3 the wrapper keeps what readers of the raw payload use: ui.seq (lobby "which is newer"), actions (draft append-only trigger).
//  C-4 (report) how many old-form resumes diverge — the bug the v2 form removes.
import * as E from '../js/engine.js';
import { packCheckpoint, unpackCheckpoint, isPacked } from '../js/ckcodec.js';
import * as RW from '../js/rewind.js';
let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };
/** what Postgres jsonb does to an object: keys sorted shorter-first, then bytewise (recursively); numbers re-printed */
function jsonbReorder(v) {
  if (Array.isArray(v)) return v.map(jsonbReorder);
  if (!v || typeof v !== 'object') return v;
  const b = (k) => Buffer.from(k, 'utf8');
  const keys = Object.keys(v).sort((x, y) => { const X = b(x), Y = b(y); return X.length - Y.length || Buffer.compare(X, Y); });
  const o = {}; for (const k of keys) o[k] = jsonbReorder(v[k]); return o;
}
const throughJsonb = (payload) => JSON.stringify(jsonbReorder(JSON.parse(JSON.stringify(payload))));   // what rr_begin hands back
/** one roll + every card of that landing, with a deterministic but varied choice (depends only on the state) */
function step(st) {
  if (st.phase === 'roll' && !st.over) E.rollDice(st);
  let ev = st.phase === 'roll' ? null : E.landing(st) || E.currentEvent(st); let g = 0;
  while (ev && !st.over && g++ < 60) {
    const opts = (ev.options || []).filter((o) => o.enabled !== false); if (!opts.length) break;
    const k = (st.turn * 7 + g * 3 + (ev.id || 0)) % opts.length;
    let r = null;
    for (let j = 0; j < opts.length; j++) { const o = opts[(k + j) % opts.length]; r = E.choose(st, ev, o.id, { qty: 1 }); if (!r || r.ok !== false) break; }
    ev = (r && r.event) || E.currentEvent(st);
  }
}
function play(st, rolls) { for (let i = 0; i < rolls && !st.over; i++) step(st); return st; }
const fin = (st) => JSON.stringify({ month: st.month, cash: st.cash, over: st.over || null, result: st.result || null, actions: st.actions });
let diverged = 0, cases = 0, divergedResume = 0, resumeCases = 0;
for (const worldId of ['w1', 'w2', 'w3', 'w4']) {
  for (const seed of [11, 202, 3003, 40004, 7]) {
    for (const at of [6, 17]) {
      const cfg = { worldId, seed, mode: 'challenge' };
      const live = play(E.createGame(cfg), at);
      if (live.over) continue;
      live.ui = { seq: at };
      cases++;
      const wire = throughJsonb(packCheckpoint(live));                          // client → rr_checkpoint (jsonb) → rr_begin
      const raw = JSON.parse(wire);
      ok(isPacked(raw), `${worldId}/${seed}@${at}: the payload stays a v2 wrapper through jsonb`);
      ok(raw.ui && raw.ui.seq === at && Array.isArray(raw.actions) && raw.actions.length === live.actions.length, `${worldId}/${seed}@${at}: ui.seq + actions mirrored`);
      const resumed = E.deserialize(unpackCheckpoint(raw));
      ok(E.serialize(resumed) === E.serialize(live), `${worldId}/${seed}@${at}: v2 restore is byte-identical`);
      const a = play(E.deserialize(E.serialize(live)), 40), b = play(resumed, 40);   // uninterrupted vs resumed
      ok(fin(a) === fin(b), `${worldId}/${seed}@${at}: the resumed game plays on identically`);
      const rp = E.replay(E.replayConfig(b), b.actions);
      ok(E.serialize({ ...rp, ui: null }) === E.serialize({ ...a, ui: null }) || fin(rp) === fin(a), `${worldId}/${seed}@${at}: E.replay of the resumed log = the uninterrupted game`);
      // C-2 old forms still read (object and text)
      const oldObj = JSON.parse(throughJsonb(live));
      ok(unpackCheckpoint(oldObj) === oldObj && unpackCheckpoint(JSON.stringify(live)).seed === live.seed, `${worldId}/${seed}@${at}: old bare-state form still read`);
      // C-4 report: does the old (re-ordered) form diverge?
      try { const c = play(E.deserialize(oldObj), 40); if (fin(c) !== fin(a)) diverged++; } catch (e) { diverged++; }
      // C-5 (A1 T05) the REAL resume path (js/rewind.js resumeRanked = game.js startInner's selection) with an old-form server copy:
      //   another device (no local save) → the old form is rebuilt from its log; this device with an equal save → the local save wins
      const oldWire = JSON.parse(throughJsonb(live));
      try {
        const far = RW.resumeRanked(null, oldWire);
        if (far.from !== 'server' || !far.replayed || fin(play(far.state, 40)) !== fin(a)) divergedResume++;
        ok(far.state.ui && far.state.ui.seq === at, `${worldId}/${seed}@${at}: a replayed old form keeps ui.seq`);
        const localEq = E.deserialize(E.serialize(live)); localEq.ui = { seq: at };
        const near = RW.resumeRanked(localEq, oldWire);
        ok(near.from === 'local' && near.state === localEq, `${worldId}/${seed}@${at}: equal seq + same log → the local save`);
        if (fin(play(near.state, 40)) !== fin(a)) divergedResume++;
        const v2 = RW.resumeRanked(null, JSON.parse(wire));
        ok(v2.from === 'server' && !v2.replayed && E.serialize(v2.state) === E.serialize(live), `${worldId}/${seed}@${at}: a v2 checkpoint is deserialized as is`);
        resumeCases++;
      } catch (e) { divergedResume++; console.log('resume path threw', worldId, seed, at, e.message); }
    }
  }
}
ok(cases >= 30, `enough resume cases (${cases})`);
ok(unpackCheckpoint(null) === null && unpackCheckpoint('not json') === null && unpackCheckpoint({ ck: 2, json: '{bad' }) === null, 'bad payloads → null (game.js shows the ranked-fail toast)');
console.log(`C-4 report: old jsonb form diverged in ${diverged}/${cases} resumes (v2: 0)`);
console.log(`C-5 (T05) old form through the resume path diverged in ${divergedResume}/${resumeCases} cases`);
ok(resumeCases === cases && divergedResume === 0, `T05: old form through the real resume path diverged 0/${cases} (got ${divergedResume}/${resumeCases})`);
{ // T05 selection rules (pickRankedState): equal seq prefers local only when the server log is a prefix of the local one
  const l = { seed: 7, ui: { seq: 12 }, actions: [['r'], ['c', 'pass']] }, srv = { seed: 7, ui: { seq: 12 }, actions: [['r'], ['c', 'pass']] };
  ok(RW.pickRankedState(l, srv) === l, 'T05 equal seq, equal log → local');
  ok(RW.pickRankedState({ ...l, actions: [['r'], ['c', 'buy']] }, srv) === srv, 'T05 equal seq, other log → server');
  ok(RW.pickRankedState({ ...l, ui: { seq: 11 } }, srv) === srv, 'T05 older local → server');
  ok(RW.pickRankedState(l, srv, { strict: true }) === srv && RW.pickRankedState({ ...l, ui: { seq: 13 }, actions: [...l.actions, ['r']] }, srv, { strict: true }).ui.seq === 13, 'review: a migrated local save (strict) yields on a tie, wins only when newer');
  ok(RW.pickRankedState({ ...l, seed: 8 }, srv) === srv, 'T05 other seed → server');
  ok(RW.checkpointForm(null) === null && RW.checkpointForm('{"ck":2,"json":"{}"}') === 'v2' && RW.checkpointForm({ seed: 1 }) === 'old' && RW.checkpointForm('nope') === null, 'T05 checkpointForm');
  const src = (await import('node:fs')).readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
  ok(/rewind\.serverState\(cfg\.state, ckForm\)/.test(src) && /rewind\.pickRankedState\(local, srv, \{ strict: lr\.status === 'migrated' \}\)/.test(src), 'T05 game.js startInner resumes through rewind.serverState + pickRankedState');
}
console.log(`${n - fails} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
