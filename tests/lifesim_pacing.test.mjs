// מסלול חיים — pacing (rules 6): the board turn grows with the chapter, the quiet-stretch skip, the hero's grey hair. Run: node tests/lifesim_pacing.test.mjs
// Sections: A the turn length schedule (rules ≤ 5 untouched) · B pay day and bills day exactly once per month across variable turn lengths
// (50 seeds × 300 months) · C skip = the same turns played by hand · D save / resume around a skip · E when the skip is allowed ·
// F no money from pacing (per-turn flows grow with the turn) · G goals r6 seam · H the grey of the hair ·
// I the month items of chapters 17–22 are the same on 5 / 10 / 15 / 30-day turns.
import * as L from '../js/lifesim/index.js';
import * as board from '../js/lifesim/board.js';
import { greyOf } from '../js/lifesim/content/aging.js';
import { goalsFor, CHAPTERS } from '../js/lifesim/content/chapters/index.js';

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL ' + msg); } };
const eq = (a, b, msg) => { const x = JSON.stringify(a), y = JSON.stringify(b); ok(x === y, msg + (x === y ? '' : `\n     got      ${String(x).slice(0, 300)}\n     expected ${String(y).slice(0, 300)}`)); };
const { game: G, CAL } = L;
const E = { hooks: {} };                       // the economy and the board alone (no story card waiting)
const clone = (x) => JSON.parse(JSON.stringify(x));
const mk = (seed, rules = 6, chapter = null) => { const st = L.generateOpening(seed, { bg: 'middle', rules }); if (chapter != null) st.world.chapter = chapter; return st; };

/* ------------------------------------------------------------------ A. the schedule */
{
  eq([1, 3, 4, 9, 10, 15, 16, 22].map((n) => CAL.turnDaysFor(n)), [5, 5, 10, 10, 15, 15, 30, 30], 'A schedule by chapter');
  for (const n of [1, 4, 10, 16]) eq(board.turnDaysOf(mk(1, 5, n)), 5, 'A rules 5 life: a turn is 5 days in chapter ' + n);
  eq([1, 4, 10, 16].map((n) => board.turnDaysOf(mk(1, 6, n))), [5, 10, 15, 30], 'A rules 6 life: by the chapter played');
  eq(G.boardView(mk(2, 6, 10)).turnDays, 15, 'A the board view says the real turn length');
  eq(G.boardView(mk(2, 5, 10)).turnDays, 5, 'A rules 5 board view');
  ok(CAL.turnDays === 5 && CAL.monthDays === 30, 'A CAL.turnDays stays 5');
}

/* ------------------------------------------------------------------ B. pay day / bills day: exactly once, whatever the turn */
{
  let bad = 0, total = 0, order = 0;
  for (let seed = 1; seed <= 50; seed++) {
    const st = mk(seed, 6, 1); st.household.cash = 5000000000;           // a life that can pay for 25 years: this section counts the cycle, not the money
    const MONTHS = 300, seen = new Map(); let guard = 0, lastDay = -1;
    while (st.status === 'active' && st.month < MONTHS && guard++ < 20000) {
      st.world.chapter = [1, 4, 10, 16][Math.floor(st.month / 7 + seed) % 4];       // the chapter (so the turn length) changes every ~7 months, in a different phase per seed
      const r = G.advance(st, board.turnDaysOf(st), E);
      for (const row of r.processed) { if (row.kind === 'payday' || row.kind === 'bills') { seen.set(row.id, (seen.get(row.id) || 0) + 1); if (row.day < lastDay) order++; lastDay = row.day; } }
    }
    ok(st.status === 'active', 'B seed ' + seed + ' lived through');
    total += seen.size; for (const [id, n] of seen) if (n !== 1) bad++;
    let missing = 0; for (let m = 1; m < st.month; m++) { if (!seen.has('cyc:' + m + ':open')) missing++; if (!seen.has('cyc:' + m + ':close')) missing++; }
    bad += missing;
  }
  eq([bad, order], [0, 0], 'B every pay day and bills day ran exactly once, in order (50 seeds × 300 months, turns of 5/10/15/30 days)');
  ok(total >= 50 * 590, 'B ' + total + ' cycle halves counted');
}

/* ------------------------------------------------------------------ C. the skip is the same turns played by hand */
const handTurn = (st) => { for (const t of ['roll', 'skip', 'land']) { const r = G.dispatch(st, { type: t }, E); if (!r.ok) throw new Error(t + ' ' + JSON.stringify(r)); } if (st.flow.state === 'returning') { G.dispatch(st, { type: 'returned' }, E); return true; } return false; };
const settle = (st) => { for (let g = 0; g < 8 && st.flow.state !== 'board-ready'; g++) { const s = st.flow.state; G.dispatch(st, { type: s === 'confirm' ? 'cancel' : s === 'returning' ? 'returned' : 'leave' }, E); } };
const settle2 = (st) => { for (let g = 0; g < 8 && st.flow.state !== 'board-ready'; g++) { const s = st.flow.state; G.dispatch(st, { type: s === 'confirm' ? 'cancel' : s === 'returning' ? 'returned' : 'leave' }); } };
/** play by hand until a quiet stretch is offered (after the first month's scheduled turns) */
const toQuiet = (st) => { for (let g = 0; g < 200 && !(st.board.turn >= 7 && G.quietStretch(st).ok); g++) { handTurn(st); settle(st); } return G.quietStretch(st).ok; };
{
  let n = 0, same = 0, stops = {}, skippedTurns = 0;
  for (const ch of [1, 2, 3]) for (let seed = 1; seed <= 8; seed++) {
    const a = mk(seed, 6, ch); if (!toQuiet(a)) continue;
    const b = clone(a), r = G.dispatch(a, { type: 'skipQuiet' }, E); ok(r.ok && r.skipped, 'C skip accepted ch' + ch + ' seed ' + seed); if (!r.ok) continue;
    const k = r.skipped.turns; skippedTurns += k; stops[r.skipped.stopped] = (stops[r.skipped.stopped] || 0) + 1;
    for (let i = 0; i < k; i++) handTurn(b);                         // the same number of turns, by hand
    n++; if (JSON.stringify(a) === JSON.stringify(b)) same++;
    ok(r.skipped.days === k * board.turnDaysOf(a) || a.flow.state !== 'board-ready', 'C the days are whole turns');
    ok(r.skipped.text.includes('דילגתי') , 'C the summary says what happened');
  }
  ok(n >= 18, 'C ' + n + ' skips compared'); eq(same, n, 'C skip = hand-played turns: identical states (' + JSON.stringify(stops) + ', ' + skippedTurns + ' turns)');
}

/* ------------------------------------------------------------------ D. save / resume */
{
  const a = mk(3, 6, 2); ok(toQuiet(a), 'D a quiet stretch exists'); const b = clone(a);
  const r = G.dispatch(a, { type: 'skipQuiet' }, E), k = r.skipped.turns;
  // the other life is saved and loaded between every two hand turns
  let c = b; for (let i = 0; i < k; i++) { handTurn(c); c = clone(c); G.resume(c, E); }
  eq(JSON.stringify(a), JSON.stringify(c), 'D skip = hand turns with a save and a resume between each');
  // a skip that stopped at a decision: save, load, resume, and the state continues exactly as the live one
  const d = mk(4, 6, 3); ok(toQuiet(d), 'D a quiet stretch (chapter 1)'); const rr = G.dispatch(d, { type: 'skipQuiet' }, E); const live = clone(d), loaded = clone(d);
  const r1 = G.resume(live, E), r2 = G.resume(loaded, E); eq(JSON.stringify(live), JSON.stringify(loaded), 'D resume of a saved state after a skip (' + rr.skipped.stopped + ') is the same state'); ok(r1.state === r2.state, 'D same resume state');
  const f1 = L.generateOpening(11, { bg: 'middle', rules: 6 }); toQuiet(f1); G.dispatch(f1, { type: 'skipQuiet' }, E); ok(L.problems(f1).length === 0, 'D a life after a skip has no problems: ' + L.problems(f1).slice(0, 2));
}

/* ------------------------------------------------------------------ E. when it is offered */
{
  const st = mk(7, 6, 1);
  eq(G.quietStretch(st).reason, 'first', 'E not during the scheduled first turns');
  ok(!G.allowed(st).includes('skipQuiet'), 'E not in allowed() then');
  ok(toQuiet(st), 'E a quiet stretch comes'); ok(G.allowed(st).includes('skipQuiet') && G.boardView(st).quiet.ok, 'E offered on a quiet stretch (allowed + view)');
  eq(G.boardView(st).quiet.label, 'לדלג עד ההחלטה הבאה', 'E the Hebrew label');
  for (const ch of [4, 10, 16]) { const x = mk(7, 6, ch); let any = false; for (let i = 0; i < 40; i++) { handTurn(x); settle(x); if (x.board.turn >= 7 && G.quietStretch(x).ok) any = true; } ok(!any, 'E turns of 10, 15 and 30 days never leave two quiet turns: not offered in chapter ' + ch); }
  const near = clone(st); near.clock.day = near.clock.items.length ? Math.min(...near.clock.items.map((i) => i.due)) - 3 : near.clock.day; ok(near.clock.items.length === 0 || !G.quietStretch(near).ok, 'E not when an item is due within two turns');
  const busy = clone(st); G.dispatch(busy, { type: 'roll' }, E); ok(!G.allowed(busy).includes('skipQuiet') && G.quietStretch(busy).reason === 'busy', 'E not in the middle of a turn');
  const r5 = L.generateOpening(7, { bg: 'middle', rules: 5 }); r5.board.turn = 9; ok(!G.allowed(r5).includes('skipQuiet') && !('quiet' in G.boardView(r5)), 'E rules 5: never offered, not in the view');
  const refused = G.dispatch(r5, { type: 'skipQuiet' }, E); ok(!refused.ok, 'E rules 5: the action is refused');
  { const c = mk(8, 6, 1); let seen = false; for (let i = 0; i < 120 && !seen; i++) { const r = G.dispatch(c, { type: 'roll' }); if (!r.ok) break; G.dispatch(c, { type: 'skip' }); G.dispatch(c, { type: 'land' }); settle2(c); if (c.flow.state === 'board-ready' && c.board.turn >= 7 && G.storyCard(c)) { seen = true; eq(G.quietStretch(c).reason, 'card', 'E not while a story card waits'); } }
    ok(seen, 'E a story card appeared in the real game'); }
  const ended = clone(st); ended.status = 'bankrupt'; ok(!G.allowed(ended).includes('skipQuiet'), 'E not after the life ended');
}

/* ------------------------------------------------------------------ F. no money from pacing */
{
  // the same square at turn lengths 5 / 10 / 15 / 30: a plain flow grows with the turn, so a month of squares moves the same money
  const a = mk(9, 6, 3), b = mk(9, 6, 5), c = mk(9, 6, 10), d = mk(9, 6, 16);
  const amt = (st, det) => board.shortEffect(st, 'errand', det).amount;
  const det = 123456; eq([amt(b, det) / amt(a, det), amt(c, det) / amt(a, det), amt(d, det) / amt(a, det)].map((x) => Math.round(x * 100) / 100), [2, 3, 6], 'F an errand grows with the turn (×2, ×3, ×6)');
  const a5 = mk(9, 5, 10); eq(board.shortEffect(a5, 'errand', det).amount, board.shortEffect(mk(9, 5, 1), 'errand', det).amount, 'F rules 5: no change at all');
}

/* ------------------------------------------------------------------ G. the goals seam */
{
  const ch = CHAPTERS.find((c) => c.n === 4), g5 = goalsFor(ch, 5), g6 = goalsFor(ch, 6), raw = ch.goals;
  ok(g5.every((g, i) => g === raw.filter((x) => x.rules == null || 5 >= x.rules)[i]), 'G rules 5 get the goal objects themselves');
  const has = CHAPTERS.some((c) => c.goals && c.goals.some((g) => g.r6));
  ok(has, 'G some goal carries an r6 override');
  for (const c of CHAPTERS) if (c.goals) for (const g of c.goals) if (g.r6) { const o = goalsFor(c, 6).find((x) => x.id === g.id); ok(!o || Object.keys(g.r6).every((k) => o[k] === g.r6[k]), 'G r6 applied to ' + c.n + ':' + g.id); ok(goalsFor(c, 5).find((x) => x.id === g.id) === g, 'G rules 5 unchanged ' + c.n + ':' + g.id); }
}

/* ------------------------------------------------------------------ I. the month items of chapters 17–22 run on the day clock */
{
  // [life-ch] each chapter's module (volatile, quality, holding, remote team, cycle, handing on) chains one item a month by the clock day: the same twelve months, the same
  // money and a balanced ledger whether the turns are 5, 10, 15 or 30 days. Opened by the module's own first decision on a life with the chapter forced open.
  const W = await import('./lib/lifesim_world.mjs'), Story = await import('../js/lifesim/story.js');
  const M = { 17: ['volatile', 'vo', (m, st) => m.open(st)], 18: ['quality', 'q', (m, st) => m.open(st)], 19: ['holding', 'hd', (m, st) => m.decide(st, { what: 'setup' })],
    20: ['remote', 'rm', (m, st) => m.open(st, 'ag')], 21: ['cycle', 'cy', (m, st) => m.decide(st, { what: 'open' })], 22: ['legacy22', 'lg', (m, st) => m.mentSet(st, true)] };
  for (const [n, [file, key, open]] of Object.entries(M)) {
    const mod = await import('../js/lifesim/sim/' + file + '.js'), res = {};
    for (const D of [30, 15, 10, 5]) {
      const st = W.employed(11, { bg: 'middle', months: 8 }); Story.init(st); W.give(st, 90000000); W.forceChapter(st, +n); mod.start(st);
      const o = open(mod, st), m0 = st.month, day0 = st.clock.day;
      for (let g = 0; st.clock.day < day0 + 360 && g < 5000; g++) { st.world.chapter = +n; Object.assign(st.plan, W.steady(st)); G.advance(st, D, E); }
      const w = st.world[key];
      res[D] = { ok: !!(o && o.ok), months: st.month - m0, k: w && (w.k ?? w.am), cash: st.household.cash, tb: W.LG.trialBalance(st) };
    }
    ok(res[30].ok && res[30].months === 12 && res[30].tb === 0, 'I chapter ' + n + ' opens and runs twelve months with a balanced ledger');
    eq(res[15], res[30], 'I chapter ' + n + ': 15-day turns end where 30-day turns do'); eq(res[10], res[30], 'I chapter ' + n + ': 10-day turns'); eq(res[5], res[30], 'I chapter ' + n + ': 5-day turns');
  }
}

/* ------------------------------------------------------------------ H. the hero grows older */
{
  eq([30, 45, 46, 55, 70, 90].map(greyOf), [0, 0, 0.03, 0.3, 0.65, 0.65], 'H grey of the hair by age');
  eq(greyOf(NaN) + greyOf(null) + greyOf(undefined), 0, 'H no age, no grey');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
