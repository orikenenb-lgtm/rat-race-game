// מסלול חיים — tests of the independent-review fixes (/docs/life-sim/PROGRESS.md "review fixes"). Run: node tests/lifesim_review.test.mjs
// One section per finding of the review of work/life-c @ 2db43d7:
//   N  the NITs (inherited keys, id memory of the clock, date text)        S  storage: a bad: copy before an overwrite (finding 9)
//   P  problems(): flow states that cannot move, a clock / month behind what was processed (finding 8)
// Later sections are added by the commits that fix the other findings.
import * as L from '../js/lifesim/index.js';
import { mem, inShop, makePilot, play, steadyPlan, capital } from '../tools/lifesim-pilot.mjs';
import { readFixture as fixture3 } from '../tools/lifesim-golden3.mjs';

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL ' + msg); } };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), msg + ' — got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b));
const clone = (x) => JSON.parse(JSON.stringify(x));
const { game: G, storage: ST, clock: C } = L;
const NOSTORY = { hooks: {} };
/** A state changed by hand and signed again (what a bug or a hand-edited save could produce): does load accept it? */
const resigned = (st, edit) => { const s = clone(st); edit(s); return ST.parse(ST.serialize(s)); };

/* ------------------------------------------------------------------ N — NITs */
{
  const st = L.generateOpening(3, { bg: 'middle' }), snap = JSON.stringify(st);
  for (const kind of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf']) {
    const r = G.dispatch(st, { type: 'propose', kind });
    eq([r.ok, r.reason, JSON.stringify(st) === snap], [false, 'bad-kind', true], 'N board: propose kind "' + kind + '" is an unknown kind, not an engine failure');
  }
  const sh = inShop(21, { cash: 9000000 }), snap2 = JSON.stringify(sh);
  for (const what of ['__proto__', 'constructor', 'toString']) {
    const r = G.dispatch(sh, { type: 'propose', kind: 'inspect', args: { what } });
    ok(!r.ok && r.reason !== 'failed' && JSON.stringify(sh) === snap2, 'N shop: inspection "' + what + '" is refused as unknown (' + r.reason + ')');
  }
  G.dispatch(sh, { type: 'talk' });
  for (const q of ['__proto__', 'constructor', 'toString']) { const r = G.dispatch(sh, { type: 'ask', q }); eq([r.ok, r.reason], [false, 'bad-question'], 'N shop: question "' + q + '" is refused as unknown'); }
  eq(L.shopScene.instanceOf(sh, '__proto__'), null, 'N shop: an inherited key is not an instance');
  // the clock remembers a processed id for the whole life
  const c = L.generateOpening(5); C.schedule(c, { id: 'once', due: 3, kind: 'probe' });
  const H = { handlers: { probe: () => ({}) }, hooks: {} };
  C.advance(c, 10, H); for (let i = 0; i < 6; i++) C.advance(c, 400, H);
  eq([c.clock.day, C.isDone(c, 'once'), C.schedule(c, { id: 'once', due: c.clock.day + 1, kind: 'probe' }).reason], [2410, true, 'duplicate'], 'N clock: an id processed 2,400 days ago still cannot be scheduled again');
  eq([C.dateText(0), C.dateText(71), C.dateText(360 + 29)], ['1.1, שנה 1', '12.3, שנה 1', '30.1, שנה 2'], 'N clock: the date is written day.month, year');
  ok(!/בחודש \d/.test(G.boardView(c).dateText), 'N the board view no longer says "12 בחודש 3"');
}

/* ------------------------------------------------------------------ S — storage keeps a copy of what it cannot read */
{
  const st = L.generateOpening(8, { bg: 'poor' });
  for (const [name, junk] of [['truncated', ST.serialize(st).slice(0, 300)], ['foreign', '{"app":"other","state":{}}'], ['flipped', ST.serialize(st).replace('"month":0', '"month":1')], ['not json', 'hello']]) {
    const s = mem(); s.setItem(ST.PREFIX + 'a', junk);
    const r = ST.save(s, 'a', st);
    eq([r.ok, s.getItem(ST.PREFIX + 'bad:a') === junk, ST.load(s, 'a').ok, s.getItem(ST.PREFIX + 'bak:a')], [true, true, true, null], 'S save() over a ' + name + ' main save keeps it as bad: and never as the backup');
  }
  const s = mem(); ST.save(s, 'a', st); const first = s.getItem(ST.PREFIX + 'a'); L.tick(st, {}); ST.save(s, 'a', st);
  eq([s.getItem(ST.PREFIX + 'bak:a') === first, s.getItem(ST.PREFIX + 'bad:a')], [true, null], 'S save() over a good save: it becomes the backup, no bad: copy');
  const newer = ST.serialize({ ...clone(st), schema: 99 });
  const s2 = mem(); s2.setItem(ST.PREFIX + 'a', newer); ST.save(s2, 'a', st);
  ok(s2.getItem(ST.PREFIX + 'bad:a') === newer, 'S a save this build cannot read at all is also copied before it is written over');
}

/* ------------------------------------------------------------------ P — problems(): no stuck flow, nothing behind "now" */
{
  const shop = inShop(31, { cash: 9000000 });
  const r1 = resigned(shop, (s) => { s.flow.state = 'applying'; });
  ok(!r1.ok && r1.reason === 'invalid' && r1.problems.some((p) => /applying without a pending/.test(p)), 'P a save in "applying" with nothing pending is refused at load (' + (r1.problems || []).join('; ') + ')');
  const r2 = resigned(shop, (s) => { s.flow.state = 'confirm'; });
  ok(!r2.ok && r2.problems.some((p) => /confirm without a pending/.test(p)), 'P … and so is "confirm" with nothing pending');
  const r3 = resigned(shop, (s) => { s.flow.cur.scene.instance = 'shop-9'; });
  ok(!r3.ok && r3.problems.some((p) => /without its scene instance/.test(p)), 'P a scene state whose instance does not exist is refused');
  const r4 = resigned(shop, (s) => { s.flow.cur.scene = null; });
  ok(!r4.ok, 'P a scene state without a scene is refused');
  const r5 = resigned(shop, (s) => { s.scenes.open = 'nope'; });
  ok(!r5.ok && r5.problems.some((p) => /open offer/.test(p)), 'P an open offer that points nowhere is refused');
  const turn = L.generateOpening(4); G.dispatch(turn, { type: 'roll' });
  ok(!resigned(turn, (s) => { s.flow.cur.id = 't7'; }).ok, 'P a rolled turn whose id is not the next turn is refused');
  ok(!resigned(turn, (s) => { s.flow.cur.to = 99; }).ok, 'P a rolled turn that points off the board is refused');
  ok(!resigned(turn, (s) => { s.flow.cur.pending = { id: 'x', kind: 'buy', scope: 'scene' }; }).ok, 'P a pending decision outside confirm / applying is refused');
  ok(!resigned(turn, (s) => { s.board.pos = 24; }).ok, 'P a pawn off the board is refused');
  // even if such a state reaches resume() (problems() skipped), the game is not stuck
  for (const state of ['applying', 'confirm']) {
    const s = clone(shop); s.flow.state = state; const res = G.resume(s);
    eq([res.state, res.recovered, L.problems(s)], ['scene-active', 'no-pending', []], 'P resume() of "' + state + '" with nothing pending returns to the scene, healthy');
    ok(G.dispatch(s, { type: 'leave' }).ok && G.dispatch(s, { type: 'returned' }).ok && G.dispatch(s, { type: 'roll' }).ok, 'P … and the game goes on from there');
  }
  { const s = L.generateOpening(4); s.flow.state = 'applying'; s.flow.cur = { id: 'b:x', kind: 'board', pending: null }; const res = G.resume(s); eq([res.state, s.flow.cur, L.problems(s)], ['board-ready', null, []], 'P resume() of a board decision with nothing pending returns to the board'); }

  // the clock or the month moved back behind what was already processed
  const life = L.generateOpening(12, { bg: 'middle' }); play(life, makePilot('decliner', { turns: 40, policy: steadyPlan }), NOSTORY);
  ok(L.problems(life).length === 0 && life.month >= 5, 'P (a healthy life of ' + life.month + ' months to start from)');
  const back = resigned(life, (s) => { s.clock.day -= 60; s.month -= 2; if (s.cycle) s.cycle.m -= 2; if (s.job && s.job.since > s.month) s.job.since = s.month; });
  ok(!back.ok && back.reason === 'invalid' && back.problems.some((p) => /later month|after today|from the future/.test(p)), 'P clock.day −60 (with the month to match) is refused: ' + (back.problems || []).slice(0, 2).join('; '));
  const back2 = resigned(life, (s) => { s.clock.day -= 60; });
  ok(!back2.ok, 'P clock.day −60 alone is refused');
  const back3 = resigned(life, (s) => { s.clock.done['x:late'] = s.clock.day + 5; });
  ok(!back3.ok && back3.problems.some((p) => /processed after today/.test(p)), 'P an item processed "tomorrow" is refused');
  const back4 = resigned(life, (s) => { s.signals.push({ id: 'z', day: s.clock.day + 1, type: 'board.people', data: null }); });
  ok(!back4.ok, 'P a signal from the future is refused');
  // every refused save falls back to the backup instead of a stuck or reset game
  const store = mem(); ST.save(store, 'a', life); const good = store.getItem(ST.PREFIX + 'a');
  const bad = clone(life); bad.clock.day -= 60; bad.month -= 2; store.setItem(ST.PREFIX + 'bak:a', good); store.setItem(ST.PREFIX + 'a', ST.serialize(bad));
  const ld = ST.load(store, 'a');
  eq([ld.ok, ld.source, ld.recoveredFrom, JSON.stringify(ld.state) === JSON.stringify(life)], [true, 'backup', 'invalid', true], 'P load() of a moved-back save recovers the backup and says so');
  const turns0 = ld.state.board.turn; play(ld.state, makePilot('decliner', { turns: turns0 + 12, policy: steadyPlan }), NOSTORY);
  eq([ld.state.board.turn, L.problems(ld.state)], [turns0 + 12, []], 'P … and that game plays on (12 more turns, healthy)');
  // the stored schema-3 saves are all still accepted (no false alarm from the new checks)
  let n = 0; for (const s of fixture3().saves) { const r = ST.parse(s.text); if (r.ok) n++; else console.log('   ' + s.name + ': ' + r.reason + ' ' + JSON.stringify(r.problems || '')); }
  eq(n, fixture3().saves.length, 'P every stored schema-3 save still loads');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
