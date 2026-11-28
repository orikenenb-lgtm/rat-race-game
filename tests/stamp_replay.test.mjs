#!/usr/bin/env node
// World balance stamps (js/engine.js stampMechs / replayConfig → cfg.wbv): saves made by the engine BEFORE the stamps (the live engine of
// 2026-11-27, origin/main 77a1a04 — tests/fixtures/stamp1-saves.json.gz, made by tests/fixtures/make_stamp1_saves.mjs on an extracted copy
// of it) replay here via E.replay(E.replayConfig(save), save.actions) to the old engine's own state byte for byte; such a save played on here
// stays on stamp 1 and still replays; a new game carries the newest stamp and replays; every registered module that declares `bv` gets
// the same treatment (generic: a world with stamped modules → cfg.wbv, a world without → cfg unchanged). Run: node tests/stamp_replay.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as E from '../js/engine.js';
import { LAZY_IDS } from '../js/worlds/index.js';
import '../js/worlds/all.js';
import { prng } from './lib/random-player.mjs';

let pass = 0, fail = 0;
async function test(name, fn) { try { await fn(); pass++; console.log('ok   ' + name); } catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + (e && e.stack || e).toString().split('\n').slice(0, 4).join('\n     ')); } }
const BIAS = ['gate', 'hug', 'recap', 'lev'];
function steps(st, r, turns) { // the fixture generator's player
  for (let t = 0; t < turns && !st.over; t++) {
    const acts = E.worldActions(st).filter((a) => a.enabled); const pref = acts.filter((a) => BIAS.includes(a.id));
    if (pref.length && r() < 0.45) { const a = pref[Math.floor(r() * pref.length)]; E.worldAction(st, a.id, a.param); }
    if (acts.length && r() < 0.2) { const a = acts[Math.floor(r() * acts.length)]; if (E.worldActions(st).some((x) => x.id === a.id && x.param === a.param && x.enabled)) E.worldAction(st, a.id, a.param); }
    if (st.over) break;
    if (r() < 0.03) E.takeLoan(st);
    if (st.pending) { let ev = E.currentEvent(st); let k = 0; while (ev && k++ < 20 && !st.over) { const en = ev.options.filter((o) => o.enabled); ev = E.choose(st, ev, en[Math.floor(r() * en.length)].id, {}).event; } if (st.over) break; }
    E.rollDice(st); let ev = E.landing(st); let k = 0;
    while (ev && !st.over) { const en = ev.options.filter((o) => o.enabled); const o = k > 3 ? (en.find((x) => ['ok', 'done', 'pass', 'decline'].includes(x.id)) || en[0]) : en[Math.floor(r() * en.length)]; ev = E.choose(st, ev, o.id, o.needsQty ? { qty: 1 } : {}).event; k++; }
  }
  return st;
}
const SAVES = JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/stamp1-saves.json.gz', import.meta.url))).toString());
const MOD = { w20: 'funds', w21: 'lbo' };
for (const w of new Set(SAVES.map((s) => s.wid))) await E.ensureWorld(w);

await test(`${SAVES.length} saves of the pre-stamp engine replay via replayConfig byte-identically (stamp 1, no bv key)`, () => {
  assert.ok(SAVES.length >= 6 && SAVES.some((s) => s.wid === 'w20') && SAVES.some((s) => s.wid === 'w21'));
  for (const s of SAVES) { const st = E.deserialize(s.json); const m = MOD[s.wid]; assert.ok(!('bv' in st.world[m]), 'an old save has no stamp');
    const rc = E.replayConfig(st); assert.deepEqual(rc.wbv, { [m]: 1 }, `${s.wid}/${s.ch}`);
    assert.ok(st.actions.some((a) => a[0] === 'Z' && BIAS.includes(a[1])), `${s.wid}/${s.ch}: the save exercises a stamped lever`);
    assert.equal(E.serialize(E.replay(rc, st.actions)), s.json, `${s.wid}/${s.ch}: replay = the old engine's state`); }
});

await test('an old save played on here keeps stamp 1 and replays (also through serialize → deserialize)', () => {
  SAVES.forEach((s, i) => { const st = steps(E.deserialize(s.json), prng(70 + i), 25); const m = MOD[s.wid];
    assert.ok(!('bv' in st.world[m])); const rc = E.replayConfig(E.deserialize(E.serialize(st))); assert.equal(rc.wbv[m], 1);
    assert.equal(E.serialize(E.replay(rc, st.actions)), E.serialize(st), `${s.wid}/${s.ch}`); });
});

await test('a new game carries the newest stamp of each stamped module and replays; stamp 1 via cfg.wbv equals the old rules', () => {
  for (const wid of Object.keys(MOD)) { const w = E.getWorld(wid); const m = MOD[wid]; const M = w.mech.find((x) => x.id === m); assert.ok(M.bv >= 2);
    w.characters.forEach((c, i) => { const st = steps(E.createGame({ worldId: wid, charId: c.id, seed: 610 + i, mode: 'free' }), prng(5 + i), 40);
      assert.equal(st.world[m].bv, M.bv); const rc = E.replayConfig(E.deserialize(E.serialize(st))); assert.deepEqual(rc.wbv, { [m]: M.bv });
      assert.equal(E.serialize(E.replay(rc, st.actions)), E.serialize(st), `${wid}/${c.id}`); }); }
  // the old save's own config with an explicit stamp 1 rebuilds the same state as replayConfig does
  const s = SAVES[0]; const st = E.deserialize(s.json); const { wbv, ...rest } = E.replayConfig(st); void wbv;
  assert.equal(E.serialize(E.replay({ ...rest, wbv: { [MOD[s.wid]]: 1 } }, st.actions)), s.json);
});

await test('generic over modules: every registered world — cfg.wbv lists exactly its modules that declare bv; none → no wbv key', async () => {
  const ids = ['w1', 'w2', 'w3', 'w4', ...LAZY_IDS]; let stamped = 0;
  for (const id of ids) { if (LAZY_IDS.includes(id)) await E.ensureWorld(id); const w = E.getWorld(id);
    const want = (w.mech || []).filter((M) => M.bv).map((M) => M.id).sort();
    const st = E.createGame({ worldId: id, charId: w.characters[0].id, seed: 77, mode: 'free' }); const rc = E.replayConfig(st);
    if (!want.length) { assert.equal(rc.wbv, undefined, id); continue; } stamped++;
    assert.deepEqual(Object.keys(rc.wbv).sort(), want, id);
    const one = Object.fromEntries(want.map((k) => [k, 1])); const old = E.createGame({ worldId: id, charId: w.characters[0].id, seed: 77, mode: 'free', wbv: one });
    assert.deepEqual(E.replayConfig(old).wbv, one, id); for (const M of w.mech.filter((x) => x.bv)) assert.ok(!('bv' in old.world[M.bvState || M.id]), id); }
  assert.ok(stamped >= 2, 'w20 and w21 are stamped: ' + stamped);
});

console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
