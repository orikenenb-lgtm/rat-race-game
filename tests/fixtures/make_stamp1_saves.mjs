#!/usr/bin/env node
// Helper (not a test): saves made by the engine BEFORE the world balance stamps (stamp 1: origin/main 7c45a06 … 77a1a04 for w20 / w21)
// for tests/stamp_replay.test.mjs. Run it against an extracted copy of that engine (never this tree's engine):
//   git archive <live sha> | tar -x -C /tmp/live && node tests/fixtures/make_stamp1_saves.mjs /tmp/live
// writes tests/fixtures/stamp1-saves.json.gz = [{ wid, ch, mode, turns, json }] — the old engine's serialize() of a mid-game state played by a
// player biased toward gate / hug (w20) and recap / lev (w21), 20–80 turns. The live engine's own replay of each save is checked here first.
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const OLD = resolve(process.argv[2] || ''); const HERE = dirname(fileURLToPath(import.meta.url));
const O = await import(join(OLD, 'js/engine.js')); await import(join(OLD, 'js/worlds/all.js'));
const { prng } = await import(join(HERE, '../lib/random-player.mjs'));
if (O.OUTCOME_REV !== 1) throw new Error('not the pre-stamp engine: OUTCOME_REV ' + O.OUTCOME_REV);
const BIAS = ['gate', 'hug', 'recap', 'lev'];
/** The biased player (tests/stamp_replay.test.mjs plays on with the same one): world actions first, then the card / the roll. Same calls for any engine. */
function steps(E, st, r, turns) {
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
const out = [];
for (const wid of ['w20', 'w21']) { const w = O.getWorld(wid);
  w.characters.forEach((c, i) => { const mode = i % 2 ? 'challenge' : 'free'; const turns = 20 + ((i * 23 + wid.length * 11) % 61);
    const st = steps(O, O.createGame({ worldId: wid, charId: c.id, seed: 8300 + i * 7, mode }), prng(400 + i * 13 + (wid === 'w21' ? 1 : 0)), turns);
    const json = O.serialize(st); if (O.serialize(O.replay(O.replayConfig(st), st.actions)) !== json) throw new Error(`the old engine does not replay its own save ${wid} ${c.id}`);
    out.push({ wid, ch: c.id, mode, turns: st.turn, json }); }); }
const f = join(HERE, 'stamp1-saves.json.gz'); writeFileSync(f, gzipSync(JSON.stringify(out), { level: 9 }));
console.log(`${out.length} saves → ${f} (${out.map((x) => `${x.wid}/${x.ch} ${x.turns}t`).join(', ')})`);
