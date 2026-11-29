// T63 (owner report 2026-11-28): the right quiz answer was always the MIDDLE button (data lists answers ascending, correct: 1).
// The UI now shows answers in a display order keyed by the question (+ the game seed): js/quizorder.js, used by ui.quizView (world
// mystery quizzes, w1–w25) and ui.practiceChip (js/practice.js items). No engine change: the ids / indexes the engine receives are the
// ORIGINAL ones. This test covers EVERY quiz generator in the game.
// Node, no browser:  node tests/quiz_order.test.mjs [-v]
import * as E from '../js/engine.js';
import { PRACTICE, fillItem, checkAnswer } from '../js/practice.js';
import { playableMeta } from '../js/worlds/meta.js';
import { displayOrder, practiceOrder, quizKey } from '../js/quizorder.js';

const VERBOSE = process.argv.includes('-v');
let n = 0, fails = 0;
const ok = (c, msg, extra) => { n++; if (!c) { fails++; console.log('FAIL', msg, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); } else if (VERBOSE) console.log('ok  ', msg); };

// ui.js needs a DOM only for its event handlers: a minimal stub lets node import the real quizView
const noop = () => {}; const el = () => ({ addEventListener: noop, setAttribute: noop, classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, style: {} });
Object.assign(globalThis, { window: globalThis, addEventListener: noop, innerWidth: 1280, innerHeight: 800, matchMedia: () => ({ matches: false, addEventListener: noop }) });
globalThis.document = { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: el, documentElement: el(), body: el() };
if (!globalThis.localStorage) globalThis.localStorage = { getItem: () => null, setItem: noop, removeItem: noop };
const ui = await import('../js/ui.js');

// --- the pure order
for (const k of [3, 4, 5]) {
  const o = displayOrder(k, 'x'); ok(o.slice().sort().join() === [...Array(k).keys()].join(), `displayOrder(${k}) is a permutation`, o);
  ok(displayOrder(k, 'x').join() === o.join(), `displayOrder(${k}) is deterministic`);
}
ok(quizKey('a', 'q', ['1', '2'], 7) !== quizKey('a', 'q', ['1', '2'], 8), 'the game seed is part of the key');

const SEEDS = Array.from({ length: 40 }, (_, i) => 1000003 * (i + 1));
const spread = (pos, k) => { const c = Array(k).fill(0); pos.forEach((p) => c[p]++); return c; };

// --- generator 1: world mystery quizzes (every playable map, the real ui.quizView)
const quizzes = [];
for (const m of playableMeta()) {
  await E.ensureWorld(m.id);
  const W = E.getWorld(m.id);
  (W.mystery || []).filter((c) => c.kind === 'quiz').forEach((c, qi) => quizzes.push({ w: m.id, qi, c }));
}
ok(quizzes.length >= 50, `found the world quizzes (${quizzes.length})`);
const middleBefore = quizzes.filter((q) => q.c.correct === Math.floor(q.c.answers.length / 2)).length;
if (VERBOSE) console.log(`world quizzes with the right answer in the data's middle: ${middleBefore}/${quizzes.length}`);
const allPos = []; const perSeed = new Map();
for (const { w, qi, c } of quizzes) {
  const k = c.answers.length; const pos = [];
  SEEDS.forEach((seed, si) => {
    const ev = { id: 17 + si, type: 'mystery', title: c.title, data: { kind: 'quiz', question: c.text }, options: c.answers.map((a, i) => ({ id: 'a' + i, label: a, enabled: true, primary: false })) };
    const v = ui.quizView(ev, seed);
    if (si === 0) {
      ok(v.options.map((o) => o.id).sort().join() === ev.options.map((o) => o.id).sort().join(), `${w} q${qi}: same option ids (the engine gets the original ids)`);
      ok(v.options.every((o) => !o.primary), `${w} q${qi}: no pre-highlighted answer`);
      ok(v.options.every((o) => o.label === c.answers[+o.id.slice(1)]), `${w} q${qi}: each id keeps its own label`);
      ok(ui.quizView(ev, seed).options.map((o) => o.id).join() === v.options.map((o) => o.id).join(), `${w} q${qi}: stable across re-renders`);
    }
    const p = v.options.findIndex((o) => o.id === 'a' + c.correct); pos.push(p); allPos.push(p);
    const s = perSeed.get(seed) || []; s.push(p); perSeed.set(seed, s);
  });
  const sp = spread(pos, k);
  ok(sp.every((x) => x > 0), `${w} q${qi}: across games the right answer lands in every position`, sp);
}
const all = spread(allPos, 3);
ok(all.every((x) => x / allPos.length > 0.25 && x / allPos.length < 0.42), 'world quizzes: positions ~uniform overall', all);
let worstSeed = 0;
for (const [, s] of perSeed) { const sp = spread(s, 3); worstSeed = Math.max(worstSeed, Math.max(...sp) / s.length); ok(sp.every((x) => x > 0), 'world quizzes, one game: the right answer is in every position across the questions', sp); }
ok(worstSeed < 0.6, `world quizzes, one game: no position holds > 60 % of the right answers (worst ${Math.round(worstSeed * 100)} %)`);

// --- generator 2: practice items (js/practice.js; {E}/{3E}/{6E} filled with the game's expenses), the order ui.practiceChip uses
const ppos = [];
for (const it of PRACTICE) {
  const pos = [];
  for (const [si, seed] of SEEDS.entries()) {
    const q = fillItem(it, 3000 + si * 1700);
    const ord = practiceOrder(q, seed);
    ok(ord.slice().sort().join() === [...q.answers.keys()].join(), `${it.id}: the order is a permutation`);
    const shown = ord.indexOf(it.c); pos.push(shown); ppos.push(shown);
    // the button's data-pa is the ORIGINAL index → checkAnswer still says right for the right button
    ok(checkAnswer(it.id, ord[shown]).right === true, `${it.id}: the button at position ${shown} answers index ${it.c} (right)`);
  }
  const sp = spread(pos, q3(it));
  ok(sp.every((x) => x > 0), `practice ${it.id}: across games the right answer lands in every position`, sp);
}
function q3(it) { return it.answers.length; }
const pall = spread(ppos, 3);
ok(pall.every((x) => x / ppos.length > 0.25 && x / ppos.length < 0.42), 'practice: positions ~uniform overall', pall);
// the owner's case: fund_a (₪60,400 / ₪181,200 / ₪362,400) is not always in the middle
const fundA = PRACTICE.find((x) => x.id === 'fund_a'); const fa = SEEDS.map((s) => practiceOrder(fillItem(fundA, 60400), s).indexOf(1));
ok(new Set(fa).size === 3, 'fund_a (the screenshot question): the ×3 answer is not always the middle one', spread(fa, 3));

console.log(`quiz_order: ${n - fails}/${n} passed${fails ? `, ${fails} FAILED` : ''}`);
process.exit(fails ? 1 : 0);
