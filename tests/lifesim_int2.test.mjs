// מסלול חיים — [life-int2] the four work / Lisbon places wired to story cards (content/story_places_work.js, story_place_work.js):
// which card opens where, with whom, for which life; parity of the picture with the card's list; the plain card otherwise.
// Run: node tests/lifesim_int2.test.mjs      Pure Node, a few seconds.
import { L, G, harness, clone } from './lib/lifesim_world.mjs';
import * as Story from '../js/lifesim/story.js';
import { WORK_PLACES, WORK_CAST, PERSON_CAST, WORK_DRESS } from '../js/lifesim/content/story_places_work.js';
import { STORY_PLACES } from '../js/lifesim/content/story_places.js';
import { storyPlace } from '../js/lifesim/story_place.js';
import { readFileSync } from 'node:fs';
import { saves } from '../tools/lifesim-int2-saves.mjs';
import { createTapGuard } from '../js/lifesim/view3d/tap-guard.js';

const { ok, eq, done } = harness();
const SV = saves(), state = (k) => L.storage.parse(SV[k].text).state, viewOf = (st) => { const c = G.storyCard(st); return c ? storyPlace(st, c) : null; };
const CAST_SRC = readFileSync(new URL('../js/lifesim/view3d/character.js', import.meta.url), 'utf8'), inCast = (id) => CAST_SRC.includes("'" + id + "': { role:");   // (character.js imports three)
const ENVS = ['work-cafe', 'office-open', 'meet-room', 'lisbon-street', 'home-new']   // [ch7] home-new;

/* ------------------------------------------------------------------ W1. the data */
{
  const ids = Object.keys(WORK_PLACES);
  ok(ids.length >= 9 && ids.every((id) => !!Story.eventById(id)), `W1 ${ids.length} cards have a work / Lisbon place, and every one is a card of the story`);
  ok(ids.every((id) => !Object.prototype.hasOwnProperty.call(STORY_PLACES, id)), 'W1 no card has both a room and a work place');
  ok(ids.every((id) => WORK_PLACES[id].every((P) => ENVS.includes(P.env) && (P.who ? Story.eventById(id).cast.includes(P.who) : P.npc && P.npc.name && P.npc.role && P.npc.g))), 'W1 each place is one of the four, and shows a person the card casts (or names someone the card speaks of)');
  ok(ids.every((id) => WORK_PLACES[id].every((P) => !P.variant || (Story.eventById(id).variants || []).some((v) => v.id === P.variant))), 'W1 a place bound to a variant names a variant of that card');
  ok(Object.values(WORK_CAST).every((m) => Object.values(m).every(inCast)) && ENVS.every((e) => WORK_DRESS[e]), 'W1 every model the places ask for is in the cast of view3d/character.js');
  const per = (env) => ids.filter((id) => WORK_PLACES[id].some((P) => P.env === env)).length;
  eq(ENVS.map(per), [4, 6, 47, 1, 6], 'W1 four café cards, four office cards, three with the mentor and three with the partner of chapter 4, one in Lisbon, three of chapter 8 [ch8], three family cards of chapter 9 [ch9], three with the supplier or the mentor of chapter 10 [ch10], three of chapter 13 [ch13], three of chapter 14 [ch14], three of chapter 15 [ch15], three of chapter 16 [ch16], three each of chapters 17, 18, 19, 20, 21 and 22 [ch17] [ch18] [ch19] [ch20] [ch21] [ch22]');
}

/* ------------------------------------------------------------------ W2. the saved lives open where they should */
{
  const want = { cafe_trial: ['work-cafe', 'shift', 'cafe-manager-f', 'employer'], cafe_contract: ['work-cafe', 'shift', 'cafe-manager-f', 'employer'], office_team: ['office-open', 'workday', 'colleague-m', 'employer'], office_crisis: ['office-open', 'workday', 'colleague-m', null],
    meet_lisbon: ['meet-room', 'meeting', 'mentor-m', 'mentor'], meet_dream: ['meet-room', 'meeting', 'mentor-m', 'mentor'], meet_partner_f: ['meet-room', 'meeting', 'partner-f', 'partner'], meet_partner_m: ['meet-room', 'meeting', 'partner-m', 'partner'], lisbon_m: ['lisbon-street', 'evening', 'local-m', null], lisbon_f: ['lisbon-street', 'evening', 'local-m', null], lisbon_n: ['lisbon-street', 'evening', 'local-m', null] };
  for (const [k, w] of Object.entries(want)) {
    const st = state(k), card = G.storyCard(st), v = viewOf(st), ids = v ? v.actions.map((x) => x.id) : [];
    eq(v && [v.place.env, v.place.variant, (PERSON_CAST[v.place.env] && PERSON_CAST[v.place.env][v.cast[0].person] || WORK_CAST[v.place.env])[v.cast[0].g], v.cast[0].person], w, `W2 ${k}: "${card.title}" opens in ${w[0]} with ${w[2]}`);
    eq(L.sceneContract.checkView(v), [], `W2 ${k}: the view obeys the scene contract`);
    ok(v.points.length === 2 && v.points.every((p) => ids.includes(p.action)) && card.choices.every((c) => ids.includes('choice-' + c.id)) && v.actions.filter((x) => x.type === 'decide').length === card.choices.length, `W2 ${k}: two points, each an entry of the list; every choice of the card is in the list`);
    ok(v.actions.every((x) => x.cost.money === 0 && x.cost.days === 0) && v.actions.some((x) => x.exit), `W2 ${k}: nothing in the picture costs money or time, and it can be closed`);
    ok(!/[{}|]/.test(v.actions.map((a) => a.label).join(' ') + v.cast[0].name + v.cast[0].role), `W2 ${k}: no unrendered token in the labels`);
  }
  eq(['lisbon_m', 'lisbon_f', 'lisbon_n'].map((k) => state(k).person.gender), ['m', 'f', 'n'], 'W2 the three Lisbon lives are one of each form of the player (the UI asks for hero-<form>-30)');
  const before = SV.cafe_trial.text, st = state('cafe_trial'); viewOf(st); eq(L.storage.serialize(st), before, 'W2 reading the view changes nothing in the state');
}

/* ------------------------------------------------------------------ W3. the plain card */
{
  eq(SV.rules4_cafe.view, null, 'W3 a life on rules 4 with the café card on the table gets the plain card');
  { const st = state('cafe_trial'); st.rules = 4; eq(viewOf(st), null, 'W3 … and so does the same rules-5 life read on rules 4'); }
  { const st = state('cafe_trial'); st.story.people.employer.g = 'm'; eq(viewOf(st), null, 'W3 a café card whose employer is a man: no model for him (the café has one manager, cafe-manager-f)'); }
  { const st = state('cafe_trial'); st.job.ending = true; eq(viewOf(st), null, 'W3 in the notice month the work place is not shown'); }
  { const st = state('cafe_trial'); st.job.id = 'trade'; eq(viewOf(st), null, 'W3 a life whose job is not a shift job gets the plain café card'); }
  { const st = state('cafe_contract'); st.job.id = 'office'; st.story.people.employer.g = 'm'; const v = viewOf(st); eq(v && v.place.env, 'office-open', 'W3 the first contract of an office job opens in the office instead'); }
  { const st = state('office_team'); st.story.people.employer.g = 'f'; eq(viewOf(st), null, 'W3 an office card whose employer is a woman: no model (the office has colleague-m)'); }
  { const st = state('office_crisis'); st.job.id = 'service'; eq(viewOf(st), null, 'W3 the newcomer\'s request outside an office job is the plain card'); }
  { const st = state('meet_lisbon'); st.story.people.mentor.g = 'f'; eq(viewOf(st), null, 'W3 a mentor who is a woman: no model (the meeting room has mentor-m)'); }
  { const st = state('lisbon_m'); st.story.current.variant = 'calls'; eq(viewOf(st), null, 'W3 the Lisbon card of a life that only had video calls is the plain card'); }
  { const st = state('lisbon_m'); delete st.story.flags.saw_lisbon; eq(viewOf(st), null, 'W3 … and so is one without the flag of the trip'); }
}
/* ------------------------------------------------------------------ T. [life-int2] the tap guard claims one release, not 450 ms
   (the flake of env_e2e walk "meet-room 1280: a real tap on the floor walks there": the floor tap came < 450 ms after the
   tap on the cooler, which acts at once beside the player, and the stage took it for the cooler's) */
{
  let t = 1000; const L = {}, used = [];
  const host = { addEventListener: (k, f) => { L[k] = f; }, removeEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0 }) };
  const pts = [{ id: 'pt-cooler', x: 100, y: 50, shown: true }];
  const G = createTapGuard(host, { points: () => pts, use: (id) => used.push(id), now: () => t });
  const ev = (type, x, y, id = 1, extra = {}) => ({ type, clientX: x, clientY: y, pointerId: id, button: 0, target: {}, ...extra });
  const tap = (x, y, id = 1) => { const d = ev('pointerdown', x, y, id), u = ev('pointerup', x, y, id); L.pointerdown(d); L.pointerup(u); return u; };
  const up1 = tap(101, 51); t += 5;
  eq(used, ['pt-cooler'], 'T a tap on the marker fires it once, at pointerup');
  ok(G.claimed(up1) && G.claimed(ev('click', 101, 51, 1, { detail: 1 })), 'T … its own release and the click after it are claimed (the stage and the button do nothing more)');
  t += 120; const up2 = tap(300, 200);
  ok(!G.claimed(up2), 'T a tap on the floor 125 ms later is not the marker\'s: the stage walks there');
  ok(!G.claimed(ev('click', 300, 200, 1, { detail: 1 })) && G.stats().unclaimed === 1, 'T … and its click is not swallowed either (the claim ended with that release)');
  const up3 = tap(100, 50); t += 600;
  ok(G.claimed(up3) && !G.claimed(ev('click', 100, 50, 1, { detail: 1 })), 'T a click 600 ms after the marker\'s release is no longer claimed (the window still closes)');
  ok(!G.claimed(ev('click', 100, 50, 1, { detail: 0 })), 'T a click without a pointer (keyboard) is never claimed');
}
/* ------------------------------------------------------------------ X. [life-tap] a tap meant for an action never kicks the player out through the exit */
{
  let t = 5000; const L = {}, used = [];
  const host = { addEventListener: (k, f) => { L[k] = f; }, removeEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0 }) };
  const pts = [{ id: 'pt-desk', kind: 'inspect', x: 100, y: 50, shown: true }, { id: 'pt-exit', kind: 'exit', x: 200, y: 50, shown: true }];
  const G = createTapGuard(host, { points: () => pts, use: (id) => used.push(id), sensitive: (id) => id === 'pt-exit', now: () => t });
  const ev = (type, x, y, id = 1, extra = {}) => ({ type, clientX: x, clientY: y, pointerId: id, button: 0, target: {}, ...extra });
  const tap = (x, y, gap = 0) => { const d = ev('pointerdown', x, y), u = ev('pointerup', x, y); L.pointerdown(d); t += gap; L.pointerup(u); t += 5; return u; };
  t += 1000;
  // 1. the layout swaps the two markers just before the finger comes down where the action was: the action is what is hit (grace), never the exit
  const d = pts[0], e = pts[1]; G.moved(d, 200, 50); d.x = 200; G.moved(e, 100, 50); e.x = 100;   // swapped
  tap(100, 50);
  eq(used, ['pt-desk'], 'X1 markers swapped a moment before the tap: the tap lands on the action it was aimed at, not on the exit that now stands there');
  // 2. the marker set changes (built again) and the finger comes down on the exit within the quiet window: no exit
  t += 1000; used.length = 0; G.changed(); t += 100; const up = tap(100, 50);
  eq(used, [], 'X2 100 ms after the set of markers changed a tap on the exit is not taken');
  ok(G.claimed(up) && G.stats().dropped === 1, 'X2 … and it is claimed (the stage does not walk, the click is swallowed)');
  t += 600; tap(100, 50); eq(used, ['pt-exit'], 'X2 600 ms after the change the exit works');
  // 3. the set changes between pointerdown and pointerup on the exit: dropped
  t += 1000; used.length = 0; const d3 = ev('pointerdown', 100, 50), u3 = ev('pointerup', 100, 50); L.pointerdown(d3); t += 60; G.changed(); t += 20; L.pointerup(u3);
  eq(used, [], 'X3 the markers changed while the finger was down on the exit: dropped');
  // 4. the finger came down on the floor; an exit appears under it before the click: the click is swallowed; a keyboard click is not
  t += 1000; L.pointerdown(ev('pointerdown', 300, 300)); L.pointerup(ev('pointerup', 300, 300));
  ok(G.claimed(ev('click', 300, 300, 1, { detail: 1 }), true) && !G.claimed(ev('click', 300, 300, 1, { detail: 0 })), 'X4 a pointer\'s stray click is swallowed, a keyboard click (detail 0) never');
  // 5. an action tap is not delayed by a change
  t += 1000; used.length = 0; pts[0].x = 100; pts[1].x = 200; G.changed(); t += 10; tap(100, 50);
  eq(used, ['pt-desk'], 'X5 an action marker is tappable at once after a change (only the exit sits out)');
}
/* ------------------------------------------------------------------ Y. [life-tap] the label, drift, feedback */
{
  let t = 9000; const L = {}, used = []; let pulsed = 0;
  const host = { addEventListener: (k, f) => { L[k] = f; }, removeEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0 }) };
  const pts = [{ id: 'pt-desk', kind: 'inspect', x: 100, y: 50, shown: true, el: { id: 'desk' } }, { id: 'pt-exit', kind: 'exit', x: 220, y: 50, shown: true, el: { animate: () => { pulsed++; } } }];
  const G = createTapGuard(host, { points: () => pts, use: (id) => used.push(id), now: () => t });
  const ev = (type, x, y, extra = {}) => ({ type, clientX: x, clientY: y, pointerId: 1, button: 0, target: {}, ...extra });
  // label: the finger is 60 px from the disc's middle, on the label span of the marker's button
  const onLabel = { closest: (q) => (q === '.s3-pt' ? pts[0].el : null) };
  L.pointerdown(ev('pointerdown', 160, 50, { target: onLabel })); const up = ev('pointerup', 160, 50, { target: onLabel }); L.pointerup(up); t += 5;
  eq(used, ['pt-desk'], 'Y1 a tap on the label of a marker (outside its disc) fires that marker');
  ok(G.claimed(up) && G.claimed(ev('click', 160, 50, { detail: 1 }), true), 'Y1 … and its click is swallowed once');
  // drift: both markers follow the camera by 1-3 px a frame for a second; the exit still works at once
  used.length = 0; t += 2000;
  for (let i = 0; i < 60; i++) { t += 16; for (const p of pts) { G.moved(p, p.x + 2, p.y + 1); p.x += 2; p.y += 1; } }
  const ex = pts[1]; L.pointerdown(ev('pointerdown', ex.x, ex.y)); L.pointerup(ev('pointerup', ex.x, ex.y)); t += 5;
  eq(used, ['pt-exit'], 'Y2 markers drifting smoothly do not hold the exit back (also while drifting)');
  // a jump of a slot (swap) does
  used.length = 0; t += 1000; G.moved(pts[0], pts[0].x - 120, pts[0].y); pts[0].x -= 120; t += 50;
  L.pointerdown(ev('pointerdown', ex.x, ex.y)); L.pointerup(ev('pointerup', ex.x, ex.y)); t += 5;
  eq(used, [], 'Y3 a marker that jumped to another slot holds the exit back'); ok(pulsed === 1, 'Y3 … and the exit answers with one pulse');
  t += 600; L.pointerdown(ev('pointerdown', ex.x, ex.y)); L.pointerup(ev('pointerup', ex.x, ex.y)); eq(used, ['pt-exit'], 'Y3 later it works');
}
done();
