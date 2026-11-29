// מסלול חיים — the central clock (brief v2 §14, §27 "בדיקות זמן"). Run: node tests/lifesim_clock.test.mjs
// Pure Node. Sections: A calendar · B the month cycle on its dates · C any split of a period = one jump · D the clock and the
// month tick agree · E scheduled items: once, in order, never lost · F one-time requests in the standing plan · G schema 2 →
// 3 (golden + migration of six real schema-2 saves) · H preview = what then happens · I a life that ended · J signals.
import * as L from '../js/lifesim/index.js';
import { goldenRun, continueSaves, readFixture, optsFor, PLAYERS } from '../tools/lifesim-golden2.mjs';
import { mem, capital, inShop, makePilot, play, steadyPlan } from '../tools/lifesim-pilot.mjs';

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL ' + msg); } };
const eq = (a, b, msg) => { const x = JSON.stringify(a), y = JSON.stringify(b); ok(x === y, msg + (x === y ? '' : `\n     got      ${String(x).slice(0, 400)}\n     expected ${String(y).slice(0, 400)}`)); };
const throws = (f, msg) => { let t = false; try { f(); } catch (e) { t = true; } ok(t, msg); };
const { clock: C, game: G, storage: ST, ledger: LG, CAL } = L;
const clone = (x) => JSON.parse(JSON.stringify(x));
const noLast = (st) => { const s = clone(st); s.clock.last = null; return JSON.stringify(s); };
const adv = (st, days, env) => G.advance(st, days, env || { hooks: {} });   // this file measures the clock and the economy alone; the story on the board: tests/lifesim_board_story.test.mjs
/** A counter-based generator for the tests' own choices (never Math.random). */
const rnd = (seed) => { let x = seed >>> 0; return () => { x = (Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0; return ((x ^ (x >>> 13)) >>> 0) / 4294967296; }; };

/* ------------------------------------------------------------------ A. calendar */
{
  eq([C.dateOf(0), C.dateOf(29), C.dateOf(30), C.dateOf(359), C.dateOf(360)],
    [{ day: 0, year: 1, month: 1, dom: 1 }, { day: 29, year: 1, month: 1, dom: 30 }, { day: 30, year: 1, month: 2, dom: 1 }, { day: 359, year: 1, month: 12, dom: 30 }, { day: 360, year: 2, month: 1, dom: 1 }], 'A dateOf: 30-day months, 12-month years, day 0 is 1.1 of year 1');
  let rt = true; for (let d = 0; d < 2000; d += 7) if (C.dayOf(C.dateOf(d)) !== d) rt = false; ok(rt, 'A dayOf(dateOf(d)) = d');
  eq(C.dateText(69), '10.3, שנה 1', 'A dateText');
  const st = L.generateOpening(3); eq([st.clock.day, st.month, st.cycle, C.cycleNext(st)], [0, 0, null, { id: 'cyc:1:open', kind: 'payday', due: 30 }], 'A a new life starts on day 0; the first pay day is day 30');
}

/* ------------------------------------------------------------------ B. the month cycle on its dates */
{
  const st = L.generateOpening(11, { bg: 'middle' }); st.plan = { apply: 'service', lifestyle: 'frugal' };
  const seen = []; let healthy = true, mid = true;
  for (let d = 1; d <= 130; d++) {
    const r = adv(st, 1); for (const row of r.processed) seen.push([row.kind, row.day, row.id]);
    if (L.problems(st).length) healthy = false;
    if ((st.cycle != null) !== (st.month >= 1 && st.clock.day % 30 < 9)) mid = false;
  }
  eq(seen, [['payday', 30, 'cyc:1:open'], ['bills', 39, 'cyc:1:close'], ['payday', 60, 'cyc:2:open'], ['bills', 69, 'cyc:2:close'], ['payday', 90, 'cyc:3:open'], ['bills', 99, 'cyc:3:close'], ['payday', 120, 'cyc:4:open'], ['bills', 129, 'cyc:4:close']],
    'B day by day: pay day on the 1st, bills day on the 10th, every month, each once');
  ok(healthy && mid, 'B the state is healthy on every one of 130 days; a month is open exactly between pay day and bills day');
  // pay day posts income only; the bills wait for their day
  const s2 = L.generateOpening(11, { bg: 'middle' });
  for (let i = 0; i < 12 && !s2.job; i++) { s2.plan = { apply: 'service' }; adv(s2, i === 0 ? 39 : 30); }   // apply (once a month) until hired; now on a bills day
  adv(s2, 21);                                                                                              // the next pay day: the first salary
  const kinds = LG.entriesOf(s2, s2.month).map((e) => e.kind);
  ok(kinds.includes('salary') && !kinds.includes('housing') && !kinds.includes('living'), 'B on pay day the salary of the month is in the ledger and no bill is: ' + kinds.join(','));
  const cashMid = s2.household.cash; adv(s2, 8); eq(s2.household.cash, cashMid, 'B nothing is charged between pay day and bills day');
  adv(s2, 1); const k2 = LG.entriesOf(s2, s2.month).map((e) => e.kind);
  ok(k2.includes('housing') && k2.includes('living') && s2.household.cash < cashMid && s2.cycle === null, 'B on bills day housing and living are charged and the month closes');
  // the summary says what happened
  const s3 = L.generateOpening(11, { bg: 'middle' }); s3.plan = { apply: 'service' }; const sum = adv(s3, 75), lines = C.describe(sum);
  ok(sum.processed.length === 4 && lines.length === 5 && lines[0].includes('75') && lines.some((l) => l.includes('יום משכורת')) && lines.some((l) => l.includes('יום חיובים')), 'B a 75-day jump: two pay days and two bills days, each a line of the summary');
  eq(C.describe(s3.clock.last).length, 5, 'B the last summary is kept in the save for the screen after a reload');
  throws(() => adv(s3, -1), 'B time never goes back'); throws(() => adv(s3, 1.5), 'B a fraction of a day is refused'); throws(() => adv(s3, 9999), 'B an absurd jump is refused');
}

/* ------------------------------------------------------------------ C. any split of a period gives the same state as one jump */
{
  let same = 0, n = 0, healthy = true;
  for (let seed = 1; seed <= 40; seed++) for (const bg of ['rich', 'middle', 'poor']) {
    const mk = () => { const st = L.generateOpening(seed, { bg }); st.plan = { apply: seed % 2 ? 'service' : 'trade', lifestyle: 'normal', borrow: { amount: 600000, months: 24 } }; return st; };
    const a = mk(), b = mk(), c = mk(), r = rnd(seed * 31 + bg.length);
    adv(a, 400);
    for (let i = 0; i < 400; i++) adv(b, 1);
    for (let left = 400; left > 0;) { const d = Math.min(left, 1 + Math.floor(r() * 47)); adv(c, d); left -= d; }
    n++; if (noLast(a) === noLast(b) && noLast(a) === noLast(c)) same++;
    if (L.problems(a).length) healthy = false;
  }
  eq([same, healthy], [n, true], `C ${n} lives × 400 days: one jump = 400 single days = a random split (whole state, byte for byte)`);
  // the same with a shop that was bought: monthly results, the lease renewal, a repair, a new neighbour, the seller's instalments
  let sameB = 0, nb = 0, rows = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const st = inShop(seed, { bg: 'rich', cash: 6000000 }); play(st, makePilot('naive', { turns: 0 }));
    if (!L.business.activeBusiness(st)) continue;
    const a = clone(st), b = clone(st), c = clone(st), r = rnd(seed);
    const sa = adv(a, 380); rows += sa.processed.length;
    for (let i = 0; i < 380; i++) adv(b, 1);
    for (let left = 380; left > 0;) { const d = Math.min(left, 1 + Math.floor(r() * 90)); adv(c, d); left -= d; }
    nb++; if (noLast(a) === noLast(b) && noLast(a) === noLast(c) && !L.problems(a).length) sameB++;
  }
  ok(nb >= 30 && sameB === nb, `C with an owned shop: ${sameB}/${nb} lives identical for one jump, single days and a random split (${rows} processed rows in the single jumps)`);
}

/* ------------------------------------------------------------------ D. the clock and the month tick agree */
{
  let same = 0, n = 0;
  for (let seed = 1; seed <= 60; seed++) for (const bg of ['rich', 'middle', 'poor']) for (const p of ['steady', 'spender', 'grinder']) {
    const a = L.generateOpening(seed, { bg }), b = L.generateOpening(seed, { bg });
    for (let m = 1; m <= 30; m++) {
      L.tick(a, PLAYERS[p](L, a));
      b.plan = PLAYERS[p](L, b); adv(b, (m === 1 ? 39 : 30));       // decided at the same moment: after the previous month closed
    }
    n++; if (JSON.stringify(L.toSchema2(a)) === JSON.stringify(L.toSchema2(b)) && a.clock.day === b.clock.day) same++;
  }
  eq(same, n, `D ${n} lives × 30 months: moving the clock gives month for month the economy of tick() (and the same day)`);
  const st = L.generateOpening(5); L.tick(st, {}); L.tick(st, {});
  eq([st.clock.day, st.month, L.problems(st)], [69, 2, []], 'D tick() carries the clock to the bills day of the month it closed');
  const half = L.generateOpening(5); adv(half, 33); const m0 = half.month; L.tick(half, {});
  eq([m0, half.month, half.cycle, half.clock.day], [1, 1, null, 39], 'D tick() on a month that is already open only closes it');
}

/* ------------------------------------------------------------------ E. scheduled items */
{
  const st = L.generateOpening(21, { bg: 'rich' });
  const hits = {}; const H = { handlers: { probe: (s, it) => { hits[it.id] = (hits[it.id] || []).concat(s.clock.day); return { text: 'probe ' + it.id }; } } };
  const A = (days) => C.advance(st, days, H);
  eq([C.schedule(st, { id: 'a', due: 10, kind: 'probe' }).ok, C.schedule(st, { id: 'a', due: 12, kind: 'probe' }).reason, C.schedule(st, { id: 'A b', due: 12, kind: 'probe' }).reason,
    C.schedule(st, { id: 'c', due: 1.5, kind: 'probe' }).reason, C.schedule(st, { id: 'cyc:1:open', due: 5, kind: 'probe' }).reason, C.schedule(st, { id: 'd', due: 5, kind: '' }).reason],
  [true, 'duplicate', 'bad-id', 'bad-due', 'bad-id', 'bad-kind'], 'E schedule(): a queued id, a bad id, a bad day, a cycle id and an empty kind are refused');
  A(10); eq([hits.a, C.isDone(st, 'a'), C.schedule(st, { id: 'a', due: 50, kind: 'probe' }).reason, C.schedule(st, { id: 'e', due: 3, kind: 'probe' }).reason], [[10], true, 'duplicate', 'past'], 'E processed on its day; a processed id cannot be scheduled again; the past is refused');
  // 300 items on random days over two years, walked with random jumps: every id once, on its own day
  const r = rnd(77), due = {}; for (let i = 0; i < 300; i++) { const d = 11 + Math.floor(r() * 700); due['x' + i] = d; C.schedule(st, { id: 'x' + i, due: d, kind: 'probe' }); }
  const order = []; let lateSeen = false;
  while (st.clock.day < 730) { const s = A(1 + Math.floor(r() * 80)); for (const row of s.processed) { order.push(row); if (row.late) lateSeen = true; } }
  const items = order.filter((x) => x.kind === 'probe');
  ok(Object.keys(due).every((id) => hits[id] && hits[id].length === 1 && hits[id][0] === due[id]) && items.length === 300 && !lateSeen, 'E 300 scheduled items across random jumps: each processed exactly once, on its due day, none late');
  ok(order.every((x, i) => i === 0 || order[i - 1].day <= x.day), 'E everything is processed in date order (' + order.length + ' rows incl. ' + order.filter((x) => x.kind === 'payday').length + ' pay days)');
  eq([order.filter((x) => x.kind === 'payday').length, order.filter((x) => x.kind === 'bills').length, st.month], [Math.floor(st.clock.day / 30), Math.floor((st.clock.day - 9) / 30), Math.floor(st.clock.day / 30)], 'E no pay day and no bills day was skipped or repeated in two years of jumps');
  // same day: the month cycle first, then items in the order they were scheduled
  const s2 = L.generateOpening(22); const log = []; const H2 = { handlers: { probe: (s, it) => { log.push(it.id); return {}; } } };
  C.schedule(s2, { id: 'late-first', due: 30, kind: 'probe' }); C.schedule(s2, { id: 'second', due: 30, kind: 'probe' }); C.schedule(s2, { id: 'early', due: 29, kind: 'probe' });
  const sm = C.advance(s2, 31, H2);
  eq(sm.processed.map((x) => x.id), ['early', 'cyc:1:open', 'late-first', 'second'], 'E on one day: the month cycle, then the items in scheduling order');
  // a handler that schedules inside the window is met in the same advance
  const s3 = L.generateOpening(23); const H3 = { handlers: { chain: (s, it) => { if (it.data.k < 5) C.schedule(s, { id: 'ch' + (it.data.k + 1), due: it.due + 3, kind: 'chain', data: { k: it.data.k + 1 } }); return {}; } } };
  C.schedule(s3, { id: 'ch1', due: 2, kind: 'chain', data: { k: 1 } });
  eq(C.advance(s3, 20, H3).processed.map((x) => [x.id, x.day]), [['ch1', 2], ['ch2', 5], ['ch3', 8], ['ch4', 11], ['ch5', 14]], 'E an item scheduled by a handler inside the jump is processed in the same jump, on its day');
  // a missing handler is an error, and the item is still queued
  const s4 = L.generateOpening(24); C.schedule(s4, { id: 'orphan', due: 3, kind: 'nobody-handles-this' });
  throws(() => C.advance(s4, 5), 'E an item without a handler throws (never a silent skip)');
  ok(C.isQueued(s4, 'orphan') && !C.isDone(s4, 'orphan'), 'E …and stays in the queue');
  // month mode leaves an item behind: it is processed late, not lost
  const s5 = L.generateOpening(25); const got = []; C.schedule(s5, { id: 'mid', due: 45, kind: 'probe' }); L.tick(s5, {}); L.tick(s5, {}); L.tick(s5, {});
  const lateSum = C.advance(s5, 0, { handlers: { probe: (s, it) => { got.push(it.id); return {}; } } });
  eq([got, lateSum.processed[0].late, s5.clock.day], [['mid'], true, 99], 'E an item that tick() jumped over is processed at the next advance and marked late');
  // cancel
  const s6 = L.generateOpening(26); C.schedule(s6, { id: 'gone', due: 4, kind: 'probe' });
  eq([C.cancel(s6, 'gone'), C.cancel(s6, 'gone'), C.advance(s6, 10, {}).processed.length], [true, false, 0], 'E a cancelled item is never processed');
  // processed ids are remembered for the whole life: an id that ran two years ago still cannot be scheduled again (review NIT)
  eq([C.isDone(st, 'a'), C.schedule(st, { id: 'a', due: st.clock.day + 5, kind: 'probe' }).reason, Object.values(st.clock.done).some((d) => st.clock.day - d > CAL.doneKeepDays)], [true, 'duplicate', true],
    'E an id processed long ago is never forgotten and never scheduled twice (' + Object.keys(st.clock.done).length + ' ids after two years)');
}

/* ------------------------------------------------------------------ F. one-time requests in the standing plan */
{
  const st = L.generateOpening(31, { bg: 'middle' }); let calls = 0; const answers = [];
  const hooks = { story: (s, ctx) => { calls++; answers.push(ctx.answer); } };
  st.plan = { apply: 'service', lifestyle: 'frugal', event: { id: 'card', choice: 'yes' }, plan: { extra: 0, study: 0, side: 0, people: 1 } };
  adv(st, 100, { hooks });
  eq([calls, answers, st.work.applied, st.plan, st.household.lifestyle, st.time.plan.people], [3, [{ id: 'card', choice: 'yes' }, null, null], 1, {}, 'frugal', 1],
    'F across a 100-day jump: the story hook ran once per month, the answer and the application were used once, lasting choices stayed');
  const b = L.generateOpening(32, { bg: 'rich' }); b.plan = { apply: 'service' }; adv(b, 160);
  const can = L.loanOffer(b, 500000, 12).ok; b.plan = { borrow: { amount: 500000, months: 12 } }; adv(b, 120);
  ok(can && b.loans.filter((l) => l.kind === 'bank').length === 1 && b.plan.borrow === undefined, 'F a loan asked once is taken once, although four bills days passed');
  const before = b.loans.find((l) => l.kind === 'bank').paidPrincipal; adv(b, 60);
  ok(b.loans.find((l) => l.kind === 'bank').paidPrincipal > before && LG.entriesOf(b, b.month).filter((e) => e.kind === 'loan-payment').length === 1, 'F the loan is paid once a month, on bills day');
}

/* ------------------------------------------------------------------ G. schema 2 → 3 */
{
  const f = readFixture(), g = goldenRun(L, optsFor(L));
  const keys = Object.keys(f.runs), diff = keys.filter((k) => g.runs[k] !== f.runs[k]);
  eq([keys.length, diff.length, g.ticks], [1500, 0, f.ticks], 'G golden: 1,500 schema-2 lives (5 players × 3 backgrounds × 100 seeds × 48 months) are byte-identical with the split month');
  eq([L.SCHEMA >= 3, typeof L.MIGRATIONS[2], f.saves.length], [true, 'function', 6], 'G schema ≥ 3, a migration from 2, six schema-2 save texts in the fixture');
  for (const s of f.saves) {
    const raw = JSON.parse(s.text), r = ST.parse(s.text);
    ok(raw.schema === 2 && r.ok && r.migrated && r.from === 2, `G "${s.name}" (schema 2, month ${raw.state.month}) loads through the migration`);
    if (!r.ok) continue; const st = r.state;
    eq([st.schema, st.rules, L.problems(st), st.clock, st.cycle, st.plan, st.board, st.flow, st.scenes, st.assets, st.signals, st.rng.board],
      [L.SCHEMA, raw.state.rules, [], { day: raw.state.month * 30 + 9, seq: 0, items: [], done: {}, last: null }, null, {}, { pos: 0, turn: 0, laps: 0, visits: 0 }, { state: 'board-ready', cur: null }, { n: 0, open: null, lastClosed: null, list: {} }, [], [], L.rng.streamSeed(st.seed, 'board')],
      `G "${s.name}": healthy, the clock stands on the bills day of the last month lived, the board stream comes from the seed`);
    ok(JSON.stringify(L.toSchema2(st)) === JSON.stringify(raw.state), `G "${s.name}": nothing of the old save was lost or changed`);
    // the first save writes schema 3 and keeps the schema-2 text as the backup; the migrated life can go straight to the board
    const store = mem(); store._m.set('rr2-life:a', s.text);
    ok(ST.save(store, 'a', st).ok && JSON.parse(store.getItem('rr2-life:a')).schema === L.SCHEMA && store.getItem('rr2-life:bak:a') === s.text, `G "${s.name}": saved as the current schema with the schema-2 text kept as the backup`);
    const b = ST.load(store, 'a').state; play(b, makePilot('decliner', { turns: 12 }));
    ok(b.board.turn === 12 && b.clock.day === raw.state.month * 30 + 9 + 12 * CAL.turnDays && !L.problems(b).length, `G "${s.name}": plays 12 board turns after the migration, healthy`);
  }
  for (const r of continueSaves(L, f, optsFor(L))) ok(r.loaded && r.ok, `G "${r.name}": its next 12 months are the months schema 2 would have given`);
  const one = ST.parse(f.saves[0].text).state; one.schema = L.SCHEMA + 1; eq(ST.parse(ST.serialize(one)).reason, 'newer', 'G a save of a newer schema is refused, not guessed');
  const mg = L.migrate(JSON.parse(f.saves[0].text).state); eq([mg.ok, mg.from, mg.steps, mg.state.schema], [true, 2, L.SCHEMA - 2, L.SCHEMA], 'G migrate(): 2 → the current schema, one step per schema');
  const mg3 = L.migrate(JSON.parse(f.saves[0].text).state, L.MIGRATIONS, 3); eq([mg3.ok, mg3.steps, mg3.state.schema], [true, 1, 3], 'G migrate(): one step, 2 → 3');
}

/* ------------------------------------------------------------------ H. preview = what then happens */
{
  let okAll = true, n = 0;
  for (let seed = 1; seed <= 30; seed++) for (const start of [0, 17, 31, 44, 130]) for (const days of [1, 5, 9, 30, 75]) {
    const st = L.generateOpening(seed, { bg: 'middle' }); st.plan = { apply: 'service' }; adv(st, start);
    C.schedule(st, { id: 'fu', due: st.clock.day + 3, kind: 'signal', data: { type: 'test.x', label: 'בדיקה' } });
    const pv = C.preview(st, days), before = noLast(st); if (noLast(st) !== before) okAll = false;
    const sum = adv(st, days); n++;
    if (JSON.stringify(pv.due.map((d) => [d.id, d.day])) !== JSON.stringify(sum.processed.map((r) => [r.id, r.day])) || pv.to !== sum.to) okAll = false;
  }
  ok(okAll, `H preview() names exactly what advance() then processes, on the same days, and changes nothing (${n} cases)`);
  const bv = G.boardView(L.generateOpening(9)); eq([bv.turnDays, bv.nextTurn.days, bv.nextCycle.kind, bv.nextCycle.inDays], [CAL.turnDays, CAL.turnDays, 'payday', 30], 'H the board view states what the next turn costs in days and when the next pay day is');
}

/* ------------------------------------------------------------------ I. a life that ended (rules 1) */
{
  let found = null;
  for (let seed = 1; seed <= 400 && !found; seed++) { const st = L.generateOpening(seed, { bg: 'poor' }); st.rules = 1; const r = adv(st, 400); if (r.ended) found = { st, r }; }
  ok(!!found, 'I a rules-1 life that goes bankrupt was found');
  if (found) {
    const { st, r } = found;
    eq([st.status, L.problems(st), st.clock.day % 30, r.to < r.from + 400, adv(st, 30)], ['bankrupt', [], 9, true, { ok: false, reason: 'ended' }], 'I the clock stops on the bills day of the collapse; the state is healthy; time does not move afterwards');
    eq(G.dispatch(st, { type: 'roll' }).reason, 'ended', 'I …and the board refuses a roll');
  }
}

/* ------------------------------------------------------------------ J. signals */
{
  const st = L.generateOpening(41);
  eq([C.signal(st, 's1', 'x.y', { a: 1 }), C.signal(st, 's1', 'x.y', { a: 2 }), st.signals], [true, false, [{ id: 's1', day: 0, type: 'x.y', data: { a: 1 } }]], 'J a signal id is recorded once');
  for (let i = 0; i < 200; i++) C.signal(st, 'n' + i, 't', null);
  eq([st.signals.length, st.signals[st.signals.length - 1].id], [C.SIGNALS_KEEP, 'n199'], 'J the list is bounded; the newest are kept');
  C.schedule(st, { id: 'later', due: 12, kind: 'signal', data: { type: 'x.later', data: { k: 1 }, label: 'אחר כך' } }); adv(st, 12);
  const sg = st.signals.find((s) => s.id === 'later'); eq([sg && sg.day, sg && sg.type, sg && sg.data], [12, 'x.later', { k: 1 }], 'J a scheduled signal appears on its day');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
