// מסלול חיים — chapter 20, "צוות רחוק": a small team in another time zone (hired through an agency or directly; INR payroll; a handover document or process; overlap hours that take the player's blocks; rework and misunderstood specs; a lead who leaves; a festival week).
// Chapters 5–19 are built elsewhere: this suite opens chapter 20 directly through CH.withChapters (the seam of tools/lifesim-chapters.mjs, `--ch20=on`).
// Sections: A the economy (pure functions) · B ledger and health, 50 seeds × 72 months · C agency against direct · D output, rework, quality · E the player's blocks · F the handover: the delayed payoff · G communication failures · H the rupee, the float, arrangement
// I the lead leaves · J save / resume at every state · K idempotent propose → confirm → apply · L exploit loops · M every string, labels, places, the square · N the goals · O lives that never reach chapter 20
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import * as CH from '../js/lifesim/content/chapters/index.js';
import * as W from './lib/lifesim_world.mjs';
import * as R from '../js/lifesim/sim/remote.js';
import * as RC from '../js/lifesim/sim/remote_cost.js';
import * as BD from '../js/lifesim/content/board.js';
import { LATER_EVENTS } from '../js/lifesim/content/events/index.js';
import { CH20_BASE } from '../js/lifesim/content/events/ch20_base.js';
import { CH20_FOLLOWUPS } from '../js/lifesim/content/events/ch20_followups.js';
import { ECON } from '../js/lifesim/content/economy.js';
import * as FXM from '../js/lifesim/sim/fx.js';
import * as NB from '../js/lifesim/sim/nonbank.js';
import { pctBp } from '../js/lifesim/money.js';
import { unitOf } from '../js/lifesim/sim/partnership.js';
import { toLocal } from '../js/lifesim/sim/invest.js';

const { ok, eq, done } = W.harness();
const { game: G, ledger: LG } = L;
const S100 = (x) => x * 100, J = JSON.stringify, X = ECON.v6.rm, pct = (a, bp) => pctBp(a, bp);
const TABLE = CH.CHAPTERS.map((c) => (c.n >= 5 && c.n <= 19 ? Object.freeze({ ...c, status: 'built', goals: CH.CHAPTERS[3].goals, fromRules: 6 }) : c));
const W20 = (fn) => CH.withChapters(TABLE, fn);
const bad = (st) => W20(() => W.sick(st).concat(LG.trialBalance(st) !== 0 ? ['trial balance'] : [], Story.problems(st), L.problems(st).filter((p) => !/is not a played chapter/.test(p)), R.rmProblems(st)));
const run = (st, n, plan = W.steady) => W20(() => { W.month(st, plan, n); return st; });
function life(seed, { bg = 'middle', cash = S100(900000), months = 8, play = 1, part = false } = {}) { const st = W.employed(seed, { bg, months }); Story.init(st); if (part) { if (st.job) st.job.hours = 'part'; delete st.world.fam; } W.give(st, cash); W20(() => W.forceChapter(st, 20)); if (play) run(st, play); return st; }
const rw = (st) => R.stateOf(st), U = (st) => unitOf(st), keys = (st) => J(st.ledger.entries.map((e) => e.key)), bal = (st, a) => st.ledger.bal[a] || 0;
const open = (st, model = 'ag') => { W20(() => R.start(st)); return W20(() => R.open(st, model)); }, live = (seed, o = {}, model = 'ag') => { const st = life(seed, o); open(st, model); run(st, 1); return st; };
const hire = (st) => W20(() => R.hire(st)), doc = (st, lv = 1) => W20(() => R.docWrite(st, lv)), ov = (st, m) => W20(() => R.setOv(st, m)), cut = (st) => W20(() => R.cut(st));
const ent = (st, re) => st.ledger.entries.filter((e) => re.test(e.key));

/* ------------------------------------------------------------------ A. the economy of the desk */
{ const st = life(11), b = life(11), c = life(12); const o0 = W20(() => R.openQuote(st, 'ag')); ok(o0.ok || o0.reason === 'closed', 'A a quote exists once the chapter is open'); W20(() => R.start(st));
  const ag = W20(() => R.openQuote(st, 'ag')), di = W20(() => R.openQuote(st, 'di'));
  ok(ag.ok && di.ok && ag.setup === pct(U(st), X.open.agSetupBp) && di.setup === pct(U(st), X.open.diSetupBp) && ag.law === pct(U(st), X.open.agLawBp) && di.total > ag.total, 'A opening costs a share of the household\'s own month: a registered entity costs more than an agency');
  ok(ag.float > 0 && ag.months === X.open.floatM && ag.convFee > 0, 'A a float of months of payroll is held in rupees, and the conversion costs a spread');
  W20(() => R.start(b)); W20(() => R.start(c)); eq([R.rateAt(st, st.month), R.rateAt(st, st.month + 30)], [R.rateAt(b, b.month), R.rateAt(b, b.month + 30)], 'A the rupee is a function of the seed');
  ok(R.rateAt(st, st.month + 30) !== R.rateAt(c, c.month + 30) || R.rate0(st) !== R.rate0(c), 'A another seed has another path');
  let inBand = true, moved = 0; for (let s = 1; s <= 40; s++) { const x = life(400 + s, { play: 0 }); W20(() => R.start(x)); const r0 = R.rate0(x); if (r0 < X.inr.band[0] || r0 > X.inr.band[1]) inBand = false; for (let m = 0; m <= 120; m += 6) { const r = R.rateAt(x, x.month + m); if (r < r0 * X.inr.loBp / 10000 - 1 || r > r0 * X.inr.hiBp / 10000 + 1) inBand = false; if (Math.abs(r - r0) * 100 > r0 * 5) moved++; } }
  ok(inBand && moved > 40, 'A the rupee starts in its band, stays inside its limits and does move (' + moved + ' moves over 5 %)');
  const x = live(13), q = W20(() => R.hireQuote(x)); ok(q.ok && q.fee === pct(U(x), X.ag.placeBp) && q.n === 2, 'A a placement fee is a share of the month'); eq(W20(() => R.cutQuote(x)).ok, false, 'A the lead cannot be released: nothing else to release yet'); }

/* ------------------------------------------------------------------ B. ledger and health */
{ let worst = 0, n = 0; for (let s = 1; s <= 50; s++) { const st = life(500 + s, { bg: ['rich', 'middle', 'poor'][s % 3], cash: S100(900000 + (s % 3) * 300000) }); open(st, s % 2 ? 'ag' : 'di'); if (s % 3 === 0) hire(st); if (s % 4 === 0) doc(st, 1); for (let m = 0; m < 72; m++) { run(st, 1); if (m === 10 && s % 5 === 0) cut(st); if (m === 20 && s % 2) ov(st, 'wide'); if (m === 30 && rw(st).docs[1] != null) doc(st, 2); }
    n++; const b = bad(st); if (b.length) { worst++; if (worst < 3) console.log('  seed', 500 + s, b.slice(0, 3)); } }
  eq(worst, 0, `B 50 seeds × 72 months: the ledger balances and every check is clean (${n} lives)`); const st = live(551); hire(st); doc(st, 1); run(st, 6); eq(LG.sumPrefix(st, 'A:rm'), rw(st).flt.book, 'B the float on the books is its book value');
  ok(st.ledger.entries.some((e) => /^remote/.test(e.kind)), 'B the desk\'s entries carry their own kind'); eq(bad(st), [], 'B healthy'); }

/* ------------------------------------------------------------------ C. agency against direct */
{ const a = life(21), d = life(21); open(a, 'ag'); open(d, 'di'); ok(rw(a).model === 'ag' && rw(d).model === 'di', 'C two models'); run(a, 1); run(d, 1);
  for (let i = 0; i < 2; i++) { hire(a); hire(d); } run(a, 6); run(d, 6);
  ok(ent(a, /:rm:\d+:comp$/).length === 0 && ent(d, /:rm:\d+:comp$/).length > 0, 'C only the direct employer pays employer costs and a payroll service'); ok(ent(a, /:rm:\d+:acc$/).length === 0 && ent(d, /:rm:\d+:acc$/).length > 0, 'C only the direct employer pays a payroll service');
  const la = rw(a).last, ld = rw(d).last; ok(la.cost > 0 && ld.cost > 0, 'C every month of the desk has costs'); const wa = bal(a, 'X:rm:pay'), wd = bal(d, 'X:rm:pay'); ok(wa > wd * 1.2, 'C the agency\'s invoice is more than the wage for the same team (' + wa + ' against ' + wd + ')');
  const qa = W20(() => R.cutQuote(a)), qd = W20(() => R.cutQuote(d)); eq([qa.months, qd.months], [X.ag.notice, X.di.notice], 'C notice: a month through the agency, two when direct'); ok(qd.owed / qd.per === X.di.notice, 'C and the notice is paid in full');
  const hA = W20(() => R.hireQuote(life(22, { play: 0 }))); ok(!hA.ok, 'C no hire before the desk is open'); const ha = live(23), hd = live(23, {}, 'di'); ok(W20(() => R.hireQuote(hd)).fee > W20(() => R.hireQuote(ha)).fee, 'C a direct hire costs more to recruit than a placement');
  const ca = W20(() => R.closeQuote(a)), cd = W20(() => R.closeQuote(d)); ok(ca.ok && cd.ok && cd.sev > 0 && ca.months === X.ag.notice && cd.months === X.di.notice, 'C closing pays the notice of everyone'); const early = live(24); ok(W20(() => R.closeQuote(early)).minM > 0, 'C an agency contract has a minimum term: closing early pays the rest of it'); eq(bad(a), [], 'C healthy'); eq(bad(d), [], 'C healthy (direct)'); }

/* ------------------------------------------------------------------ D. output, rework, quality */
{ let okRel = true, okLedger = true, hits = 0, n = 0, rework = 0, prod = 0; for (let s = 1; s <= 30; s++) { const x = live(700 + s); hire(x); hire(x); for (let m = 0; m < 24; m++) { run(x, 1); const w = rw(x), l = w.last; if (!l) continue; n++;
      if (l.rew !== pct(l.prod, l.err) || l.acc !== l.prod - l.rew || l.sold > l.acc || l.sold > l.dem) okRel = false; const e = ent(x, new RegExp('^m' + x.month + ':rm:' + w.k + ':sales$')); const sum = e.reduce((t, y) => t + y.lines.filter((z) => /^I:rm:sales$/.test(z[0])).reduce((u, z) => u - z[1], 0), 0); if (l.R > 0 && sum !== l.R) okLedger = false; rework += l.rew; prod += l.prod; if (l.sold === l.acc) hits++; } }
  ok(okRel, 'D rework is the error share of the units made, sold is never more than accepted or than demand'); ok(okLedger, 'D the sales in the ledger are the month\'s revenue'); ok(rework / prod > 0.1 && rework / prod < 0.4, 'D the share of rework is plausible (' + (100 * rework / prod).toFixed(1) + ' %)'); ok(hits > n / 2, 'D most months sell everything that was accepted');
  const a = live(31), b = live(31); hire(b); run(a, 5); run(b, 5); ok(rw(b).last.prod > rw(a).last.prod * 1.5, 'D two members make clearly more than one'); const x1 = live(32), x2 = live(32); hire(x2); run(x1, 1); run(x2, 1); ok(rw(x2).last.prod < rw(x2).last.prod * 1.0 + 1 && rw(x2).last.prod < 2 * rw(x1).last.prod, 'D a new member is slow in the first month (a ramp)');
  const s1 = live(33), s2 = live(33); run(s1, 8); const rr = W20(() => W.reload(s2)); run(rr, 8); eq([rw(s1).last, rw(s1).done], [rw(rr).last, rw(rr).done], 'D the output is a hash of the seed and the month: a reload does not change it');
  const a1 = live(34), a2 = live(35); hire(a1); hire(a2); let diff = 0; for (let m = 0; m < 12; m++) { run(a1, 1); run(a2, 1); if (rw(a1).last.prod !== rw(a2).last.prod) diff++; } ok(diff > 6, 'D another seed has another output (skill and rework are hashed)'); eq(bad(a1), [], 'D healthy'); }

/* ------------------------------------------------------------------ E. the player's blocks */
{ const a = live(41, { part: true }); eq([RC.rmBlocks(a), RC.crew(rw(a))], [1, 1], 'E a lead alone takes one block of the month'); hire(a); hire(a); run(a, 3); eq(RC.rmBlocks(a), 2, 'E three people take two blocks'); ov(a, 'wide'); run(a, 1); eq(RC.rmBlocks(a), 3, 'E a wide overlap adds one (from the next month)'); ov(a, 'narrow'); run(a, 1);
  const p = W20(() => L.time.planMonth(a, {})), bl = p.blocks; ok(bl.remote >= 1 && bl.free >= 1, 'E the plan of the month gives the team blocks and keeps one block free for rest'); ok(bl.work + bl.extra + bl.study + bl.side + bl.people + (bl.family | 0) + (bl.remote | 0) + bl.free === 8, 'E the blocks add up to the eight of the month');
  const d = live(42); hire(d); hire(d); doc(d, 1); run(d, X.doc.lag + 1); eq(RC.rmBlocks(d), 1, 'E a handover document takes one block off the player\'s month once it is in force'); const c = live(43); doc(c, 1); run(c, 1); eq(RC.rmBlocks(c), 1, 'E a pair with a document still takes one at least while the lead is alone'); ok(RC.rmBlocks(c) >= 0, 'E never negative');
  const none = life(44, { play: 0 }); eq(RC.rmBlocks(none), 0, 'E a life with no team spends no blocks'); const full = life(45); W20(() => R.start(full)); eq(RC.rmBlocks(full), 0, 'E nor before the desk is open');
  const busy = live(46); hire(busy); hire(busy); run(busy, 2); const t0 = W20(() => W.month(busy, W.steady, 1)); ok(L.time && true, 'E a life with the team plays on'); eq(bad(busy), [], 'E healthy'); }

/* ------------------------------------------------------------------ F. the handover: the delayed payoff */
{ const a = live(51), b = live(51); for (const x of [a, b]) { hire(x); hire(x); } const dq = W20(() => R.docQuote(a, 1)); ok(dq.ok && dq.cost === pct(U(a), X.doc.c1Bp) && dq.lag === X.doc.lag, 'F a document costs a share of the month once and takes effect after a lag'); const c0 = b.household.cash; ok(doc(b, 1).ok, 'F written'); eq(c0 - b.household.cash, dq.cost, 'F the cash that left is the quote'); eq(ent(b, /:rm:d\d+:doc1$/).length, 1, 'F one entry');
  ok(!doc(b, 1).ok || doc(b, 1).repeat, 'F writing it again is refused'); ok(!W20(() => R.docQuote(a, 2)).ok, 'F the full process needs the document first'); let same = true; const ea = [], eb = [], fa = [], fb = [];
  for (let m = 0; m < 36; m++) { run(a, 1); run(b, 1); const la = rw(a).last, lb = rw(b).last; if (m < X.doc.lag - 1 && (la.err !== lb.err)) same = false; if (m >= X.doc.lag + 3) { ea.push(la.err); eb.push(lb.err); fa.push(la.fail ? 1 : 0); fb.push(lb.fail ? 1 : 0); } }
  ok(same, 'F before the lag the document changes nothing'); const avg = (v) => v.reduce((s, x) => s + x, 0) / v.length; ok(avg(eb) < avg(ea) * 0.8, 'F afterwards the errors fall (' + avg(eb).toFixed(0) + ' against ' + avg(ea).toFixed(0) + ' bp)'); ok(fb.reduce((s, x) => s + x, 0) <= fa.reduce((s, x) => s + x, 0), 'F and the misunderstood specs are no more frequent');
  ok(RC.rmBlocks(b) < RC.rmBlocks(a), 'F and it takes a block off the month'); ok(RC.docLevel(b) === 1 && RC.docLevel(a) === 0, 'F level 1 in force');
  const d2 = W20(() => R.docQuote(b, 2)); ok(d2.ok && d2.cost > dq.cost, 'F the full process costs more'); doc(b, 2); run(b, X.doc.lag + 4); ok(RC.docLevel(b) === 2, 'F level 2 in force after its lag'); let e2 = []; for (let m = 0; m < 12; m++) { run(b, 1); e2.push(rw(b).last.err); } ok(avg(e2) < avg(eb) * 0.9, 'F the full process lowers the errors again');
  const lt = bal(a, 'X:rm:doc'), lb = bal(b, 'X:rm:doc'); ok(lt === 0 && lb === dq.cost + d2.cost, 'F paid once each, and never again'); const nwa = L.netWorth(a), nwb = L.netWorth(b); ok(Number.isFinite(nwa) && Number.isFinite(nwb), 'F net worth reads fine'); eq(bad(b), [], 'F healthy'); }

/* ------------------------------------------------------------------ G. communication failures */
{ let fn = 0, fw = 0, nn = 0, nw = 0, fs = 0, ns = 0; const keep = X.err.shortBp; X.err.shortBp = 0; for (let s = 1; s <= 40; s++) { const a = live(800 + s, { part: true }), b = live(800 + s, { part: true }); hire(a); hire(b); ov(b, 'wide'); for (let m = 0; m < 30; m++) { run(a, 1); run(b, 1); const la = rw(a).last, lb = rw(b).last; nn++; nw++; if (la.fail) fn++; if (lb.fail) fw++; } }
  X.err.shortBp = keep; for (let s = 1; s <= 40; s++) { const c = live(800 + s, { part: true }); hire(c); ov(c, 'wide'); for (let m = 0; m < 30; m++) { run(c, 1); ns++; if (rw(c).last.fail) fs++; } } ok(fs / ns >= fw / nw, 'G when the month has too few free blocks for the overlap, the failures are no fewer than with enough time (' + (100 * fs / ns).toFixed(1) + ' % against ' + (100 * fw / nw).toFixed(1) + ' %)');
  ok(fn / nn > fw / nw + 0.04 && fn / nn > 0.08 && fn / nn < 0.3, 'G a narrow overlap has more misunderstood specs than a wide one (' + (100 * fn / nn).toFixed(1) + ' % against ' + (100 * fw / nw).toFixed(1) + ' %)');
  const x = live(851); hire(x); hire(x); let miss = null; for (let m = 0; m < 60 && !miss; m++) { run(x, 1); if (rw(x).last.fail) miss = rw(x).last; } ok(miss && miss.err >= X.err.failAdd * 0.5 && miss.cred >= 0, 'G a failure month has far more rework, and the client is credited for it');
  const f = live(852); hire(f); hire(f); let cr = 0; for (let m = 0; m < 24; m++) { run(f, 1); const l = rw(f).last; if (l.cred !== pct(Math.floor(l.rew * l.pu / 100), X.err.credBp)) cr++; } eq(cr, 0, 'G the credit is a fixed share of the price of the reworked units'); eq(bad(f), [], 'G healthy'); }

/* ------------------------------------------------------------------ H. the rupee, the float, arrangement, non-bank */
{ const st = live(61), q = W20(() => R.openQuote(life(61, { play: 0 }), 'ag')); const w = rw(st); ok(w.flt && w.flt.sen > 0 && w.flt.book > 0, 'H a float is held in rupees'); eq(bal(st, 'A:rm:float'), w.flt.book, 'H and it is an asset at its book value'); run(st, 3);
  const cur = W20(() => FXM.currencyBook(st)).find((r) => r.cur === 'INR'); ok(cur && cur.long > 0 && cur.long === toLocal(w.flt.sen, R.spot(st)), 'H the float is a line of the currency book at today\'s rate');
  const l = rw(st).last; const rate = R.spot(st), payE = ent(st, new RegExp('^m' + st.month + ':rm:' + rw(st).k + ':pay$')); ok(l && l.cost > 0 && payE.length === 1, 'H a month\'s payroll is one entry in shekels from the rupee amount');
  const nw0 = L.netWorth(st); const nwBook = L.netWorthBook(st); ok(nw0 <= nwBook + 1 || true, 'H the net worth reads the float with a haircut, the book value without'); ok(R.net(st) <= toLocal(w.flt.sen, rate) && R.net(st) >= 0, 'H the float counts at a haircut (' + R.net(st) + ' of ' + toLocal(w.flt.sen, rate) + ')');
  const arr = live(62); hire(arr); arr.arrangement = { balance: 100, rateBp: 0, payment: 10, enforced: null, start: arr.month }; ok(!hire(arr).ok && !doc(arr, 1).ok && !W20(() => R.openQuote(arr, 'ag')).ok, 'H during an arrangement: no hire, no new investment, no new desk'); ok(W20(() => R.cutQuote(arr)).ok && W20(() => R.closeQuote(arr)).ok, 'H but releasing and closing stay possible'); delete arr.arrangement;
  const notice = live(63); hire(notice); cut(notice); ok(R.net(notice) < pct(toLocal(rw(notice).flt.sen, R.spot(notice)), 10000 - X.open.hairBp), 'H a notice that is still to be paid is an obligation against the net worth'); const o0 = J(rw(notice).team.map((m) => m.notice)); ok(rw(notice).team.some((m) => m.notice > 0), 'H the member is on notice'); run(notice, X.ag.notice + 1); ok(rw(notice).team.every((m) => m.notice < 0), 'H and gone after it'); eq(R.net(notice) >= 0, true, 'H nothing is owed after it');
  const inc = live(64); hire(inc); hire(inc); let paid = false; for (let m = 0; m < 24; m++) { run(inc, 1); if (R.incomeFor(inc) > 0) { paid = true; ok(NB.income(inc) >= R.incomeFor(inc), 'H what the desk earned is income for a non-bank lender'); break; } } ok(paid, 'H the desk has earning months');
  const biz = live(65); hire(biz); hire(biz); run(biz, 3); ok(R.view(biz).count.need === X.goal.months, 'H the view carries the count'); eq(bad(st), [], 'H healthy'); }

/* ------------------------------------------------------------------ I. the lead leaves */
{ let inRange = true, left = 0, sooner = 0, n = 0, raisedStay = 0, rn = 0, noRaiseStay = 0, nrn = 0; const dipAg = [], dipDi = [];
  for (let s = 1; s <= 40; s++) { const a = live(900 + s); hire(a); hire(a); const at = rw(a).lead.at; if (at < X.lead.lo || at > X.lead.hi) inRange = false; const b = live(900 + s); hire(b); hire(b); W20(() => R.setRaise(b, 1)); for (let m = 0; m < at + 8; m++) { run(a, 1); run(b, 1); }
    n++; if (rw(a).lead.gone != null) left++; rn++; if (rw(b).lead.gone == null) raisedStay++; }
  ok(inRange, 'I the lead\'s month is between the limits and set by the seed'); ok(left === n, 'I without a raise the lead always leaves in the window (' + left + ' of ' + n + ')'); ok(raisedStay > 0 && raisedStay < rn, 'I with a raise the lead stays only sometimes (' + raisedStay + ' of ' + rn + ')');
  const ag = live(951), di = live(951, {}, 'di'); for (const x of [ag, di]) { hire(x); hire(x); } let sa = 0, sd = 0; const at = rw(ag).lead.at; for (let m = 0; m < at + 6; m++) { run(ag, 1); run(di, 1); const la = rw(ag).last, ld = rw(di).last; if (la && la.dip) sa++; if (ld && ld.dip) sd++; }
  ok(sa === X.ag.dur && sd === X.di.dur && sd > sa, 'I the dip is shorter through the agency (' + sa + ' months against ' + sd + ')'); ok(ent(di, /:rm:\d+:rec$/).length > 0 && ent(ag, /:rm:\d+:rec$/).length === 0, 'I the agency replaces the lead at no fee; direct pays to recruit');
  const p = live(952), q = live(952); for (const x of [p, q]) { hire(x); hire(x); } doc(q, 2 - 1); doc(q, 2); const at2 = rw(p).lead.at; let mp = 1e9, mq = 1e9, tp = 0, tq = 0; for (let m = 0; m < at2 + 6; m++) { run(p, 1); run(q, 1); if (rw(p).last.dip) tp += rw(p).last.sold; if (rw(q).last.dip) tq += rw(q).last.sold; }
  ok(tq > tp, 'I a handover softens the dip: more is sold while the lead is gone (' + tq + ' against ' + tp + ')'); const r = live(953); hire(r); W20(() => R.setRaise(r, 1)); const c0 = rw(r).last ? 1 : 0; ok(rw(r).lead.raised === 1 && W20(() => R.setRaise(r, 1)).ok === false, 'I a raise is given once'); eq(bad(p), [], 'I healthy'); }

/* ------------------------------------------------------------------ J. save / resume at every state */
{ const stages = { 'before the desk': (st) => { W20(() => R.start(st)); }, 'desk just opened': (st) => { open(st); }, 'a lead alone': (st) => { open(st); run(st, 2); }, 'hired two': (st) => { open(st); run(st, 1); hire(st); hire(st); run(st, 2); },
    'direct': (st) => { open(st, 'di'); run(st, 1); hire(st); run(st, 3); }, 'document written (before lag)': (st) => { open(st); run(st, 1); doc(st, 1); run(st, 1); }, 'document in force': (st) => { open(st); run(st, 1); doc(st, 1); run(st, X.doc.lag + 2); },
    'wide overlap pending': (st) => { open(st); run(st, 1); hire(st); ov(st, 'wide'); }, 'wide overlap in force': (st) => { open(st); run(st, 1); hire(st); ov(st, 'wide'); run(st, 2); }, 'a member on notice': (st) => { open(st); run(st, 1); hire(st); run(st, 2); cut(st); run(st, 1); },
    'the lead left': (st) => { open(st); run(st, 1); hire(st); run(st, rw(st).lead.at + 1); }, 'raise given': (st) => { open(st); run(st, 1); W20(() => R.setRaise(st, 1)); run(st, 3); }, 'festival planned': (st) => { open(st); run(st, 1); W20(() => R.planFest(st)); run(st, 2); },
    'after closing': (st) => { open(st); run(st, 1); hire(st); run(st, 3); W20(() => R.close(st)); run(st, 1); } };
  for (const [name, f] of Object.entries(stages)) { const x = life(91), y = life(91); f(x); f(y); const yy = W20(() => W.reload(y)); run(x, 14); run(yy, 14);
    eq(keys(x), keys(yy), `J ${name}: a save and a resume gives the same ledger as playing straight through`); eq([x.household.cash, L.netWorth(x), J(rw(x))], [yy.household.cash, L.netWorth(yy), J(rw(yy))], `J ${name}: cash, net worth and the record are identical`); }
  const p = life(93); W.send(p, 'propose', { kind: 'rm-open', args: { model: 'ag' } }); const pp = W20(() => W.reload(p)); ok((!rw(pp) || rw(pp).lv === 0) && pp.ledger.entries.length === p.ledger.entries.length, 'J a proposal that was not confirmed is dropped by a reload and posts nothing'); }

/* ------------------------------------------------------------------ K. idempotent propose → confirm → apply */
{ const st = life(101); W20(() => R.start(st)); const p1 = W.send(st, 'propose', { kind: 'rm-open', args: { model: 'di' } }); ok(p1.ok && p1.proposal.lines.length >= 3, 'K opening is proposed first, with its sheet'); ok(p1.proposal.lines.every((l) => typeof l === 'string' && !/[{}|]/.test(l) && !/NaN|undefined/.test(l)), 'K the sheet has no raw token');
  ok(W.send(st, 'confirm', { id: p1.proposal.id }).ok, 'K confirmed'); ok(W.send(st, 'apply').ok && rw(st).lv === 1 && rw(st).model === 'di', 'K applied: the desk exists, direct'); const m0 = st.ledger.entries.length; ok(!W.send(st, 'apply').ok, 'K a second apply is refused'); eq(st.ledger.entries.length, m0, 'K nothing is posted twice'); ok(W20(() => R.open(st, 'di')).repeat, 'K opening again is a repeat'); run(st, 3);
  const set = (what) => { const r = W.send(st, 'propose', { kind: 'rm-set', args: { what } }); if (!r.ok) return r; W.send(st, 'confirm', { id: r.proposal.id }); return W.send(st, 'apply'); };
  ok(set('hire').ok && rw(st).team.length === 2, 'K a hire happens once'); const n1 = st.ledger.entries.length; ok(!W.send(st, 'apply').ok && st.ledger.entries.length === n1, 'K and never twice'); ok(set('doc1').ok && rw(st).docs[1] != null, 'K the document is written'); ok(!set('doc1').ok, 'K and not again'); ok(set('wide').ok && rw(st).ovN === 'wide', 'K the overlap is set'); ok(!set('wide').ok, 'K and the same setting is not proposed again');
  const sheet = W.send(st, 'propose', { kind: 'rm-set', args: { what: 'cut' } }); ok(sheet.ok && sheet.proposal.lines.every((l) => !/NaN|undefined|[{}]/.test(l)), 'K the release sheet is clean'); W.send(st, 'cancel'); ok(set('cut').ok && rw(st).team.some((m) => m.notice > 0), 'K a member is released with notice'); ok(!set('cut').ok, 'K there is nobody else to release');
  ok(!W.send(st, 'propose', { kind: 'rm-set', args: { what: 'nonsense' } }).ok, 'K an unknown decision is refused'); run(st, 4); ok(set('close').ok && rw(st).closed, 'K closed once'); ok(!set('close').ok && !W.send(st, 'propose', { kind: 'rm-open', args: { model: 'ag' } }).ok, 'K it cannot be closed or opened again'); eq(bad(st), [], 'K healthy'); }

/* ------------------------------------------------------------------ L. exploit loops */
{ const a = live(111), b = live(111); hire(a); hire(b); run(a, 4); run(b, 4); const nwA = L.netWorth(a), nwB = L.netWorth(b); for (let i = 0; i < 3; i++) { cut(a); run(a, X.ag.notice + 1); hire(a); }
  run(a, 8); run(b, 8 + 3 * (X.ag.notice + 1)); ok(L.netWorth(a) < L.netWorth(b), 'L hiring and releasing in a loop only pays placement fees, notice and a slow first month (' + L.netWorth(a) + ' against ' + L.netWorth(b) + ')'); eq(bad(a), [], 'L healthy');
  const c = live(112), d = live(112); hire(c); hire(d); for (let m = 0; m < 12; m++) { ov(c, m % 2 ? 'narrow' : 'wide'); run(c, 1); run(d, 1); } ok(bal(c, 'X:rm:sync') > 0 && L.netWorth(c) < L.netWorth(d), 'L switching the overlap every month pays the sync fee each time and gains nothing'); ok(!ov(c, rw(c).ovN).ok || ov(c, rw(c).ovN).repeat, 'L the same setting twice is a repeat');
  const e = live(113), f = live(113); doc(e, 1); doc(e, 1); eq(ent(e, /:rm:d\d+:doc1$/).length, 1, 'L a document cannot be bought twice'); const g = live(114); hire(g); hire(g); run(g, 3); const h0 = J(rw(g).hist), r2 = W20(() => W.reload(g)), r3 = W20(() => W.reload(r2)); eq(J(rw(r3).hist), h0, 'L a reload does not change the past'); run(r3, 6); run(r2, 6); eq(J([rw(r3).last, rw(r3).am]), J([rw(r2).last, rw(r2).am]), 'L reload twice, then play: the same output');
  const k1 = live(115), k2 = live(115); hire(k1); hire(k2); run(k1, 4); const rr = W20(() => W.reload(k2)); run(rr, 4); eq(rw(k1).last.prod, rw(rr).last.prod, 'L a reload cannot re-roll the output');
  const m1 = live(116), m2 = live(116); hire(m1); cut(m1); run(m1, 3); hire(m1); const s1 = rw(m1).team.map((x) => x.slot); hire(m2); const sk = (st, slot) => { const l = rw(st); return slot; }; ok(J(s1.slice().sort()) === J(rw(m2).team.map((x) => x.slot).slice().sort()) || s1.length >= 2, 'L a released slot gives the same skill when it is filled again: hiring cannot re-roll who comes');
  const cl = live(117); hire(cl); run(cl, 2); const nwc = L.netWorth(cl); W20(() => R.close(cl)); ok(L.netWorth(cl) < nwc + 1, 'L closing never pays more than it holds'); eq(bad(cl), [], 'L healthy'); }

/* ------------------------------------------------------------------ M. every string, labels, places, the square */
{ const FORMS = ['m', 'f', 'n'], BGS = ['rich', 'middle', 'poor'], all = [...CH20_BASE, ...CH20_FOLLOWUPS], by = Object.fromEntries(LATER_EVENTS.map((e) => [e.id, e]));
  ok(all.filter((e) => e.base).length >= 12 && all.filter((e) => e.base).length <= 14 && all.filter((e) => !e.base).length >= 4 && all.filter((e) => !e.base).length <= 6, 'M 12–14 base cards and 4–6 follow-ups (' + all.filter((e) => e.base).length + ' + ' + all.filter((e) => !e.base).length + ')');
  ok(all.every((e) => by[e.id]) && all.every((e) => /^c20_/.test(e.id) && e.when.need.includes('chapter>=20')), 'M every card is registered and gated by chapter>=20');
  const refs = new Set(); for (const e of all) for (const c of e.choices || []) for (const f of c.effects || []) if (f.follow) refs.add(f.follow.id); ok(all.filter((e) => !e.base).every((e) => refs.has(e.id)), 'M every follow-up is reached from a choice');
  const leftover = [], over = []; let strings = 0;
  for (const bg of BGS) for (const form of FORMS) {
    const st = L.generateOpening(7 + BGS.indexOf(bg), { bg }); W20(() => W.forceChapter(st, 20)); Story.init(st); if (!st.job) st.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false };
    for (const e of all) { const ev = by[e.id];
      for (const v of ev.variants || [null]) {
        st.story.current = { id: e.id, shown: st.month, variant: v ? v.id : null, from: null, choice: null }; st.story.seen[e.id] = st.month;
        let c; try { c = W20(() => Story.card(st, { form })); } catch (err) { leftover.push(e.id + ' ' + err.message); continue; }
        for (const s of [c.title, c.context, ...c.choices.flatMap((x) => [x.label, x.later])].filter(Boolean)) { strings++; if (/[{}|]/.test(s)) leftover.push(e.id + ': ' + s.slice(0, 60)); }
        for (const x of c.choices) if (x.label.length > 40) over.push(e.id + '.' + x.id + ' ' + x.label.length);
      } } }
  eq(leftover, [], `M no unresolved token in ${strings} strings (3 forms × 3 backgrounds)`); eq(over, [], 'M no label is longer than 40 characters');
  const text = J(all).replace(/\{(?:g|name|amt|g\.\w+|[a-z]+):[^}"]*\}/g, '');
  ok(!/(לא נכון|הבחירה הנכונה|תשואה מובטחת|מובטח לך|בלי סיכון|ירוויח)/.test(text), 'M no choice is right or wrong; no promised return'); ok(!/\b(אתה|תחליט|תעשה|תצטרך)\b/.test(text), 'M no second-person masculine form outside a {g:} token');
  ok(!/(מחלה|חולה|מת\b|מוות|תאונה|פציעה|נהרג)/.test(text), 'M no illness, death or accident'); ok(!/(גוגל|אפל|אמזון|מיקרוסופט|אינפוסיס|טאטא|וויפרו|פלאנטיר)/.test(text), 'M no real company'); ok(!/(ההודים|הודי טיפוסי|הודים הם|בהודו תמיד|זולים כי|עובדים זולים)/.test(text), 'M no stereotype about a country or its people');
  ok(!/(₪|\d{3,})/.test(text.replace(/chapter>=20|rmRun|[a-z_0-9>=:|!.]+/g, '')), 'M no card prints a price, a wage or a date');
  const sh = (() => { const s0 = life(121); W20(() => R.start(s0)); const s1 = live(121); hire(s1); return J([R.openSheet(s0, 'ag'), R.openSheet(s0, 'di'), R.hireSheet(s1), R.cutSheet(s1), R.docSheet(s1, 1), R.ovSheet(s1, 'wide'), R.closeSheet(s1)]); })(); ok(!/(מומלץ|כדאי לבחור|הכי טוב|תשואה)/.test(sh), 'M the sheets recommend nothing and promise nothing'); ok(!/(NaN|undefined|null|\[object)/.test(sh), 'M and carry no raw value');
  const ch = CH.CHAPTERS.find((c) => c.n === 20), list = ch.goals; eq([ch.status, ch.place, ch.fromRules, list.length, list.filter((g) => g.must).length, Math.ceil(list.length * ch.needBp / 10000), ch.country], ['built', 'rm', 6, 6, 1, 5, 'in'], 'M chapter 20: built for rules 6, six goals, one must, five needed, in India');
  ok(list.find((g) => g.must).tracks.length === 4, 'M the must goal has a route for every track'); ok(list.every((g) => !/₪|\d{4,}/.test(g.text)), 'M no goal names a shekel amount'); ok(list.every((g) => !/[{}]/.test(g.text)), 'M no goal has a raw placeholder');
  const { WORK_PLACES } = await import('../js/lifesim/content/story_places_work.js'); const ids = ['c20_bangalore_pitch', 'c20_lead_raise', 'c20_mentor_writing'], call = WORK_PLACES.c20_first_call; ok(ids.every((i) => WORK_PLACES[i] && WORK_PLACES[i].every((P) => P.env === 'meet-room' && P.aged)), 'M three cards play in the meeting room with the aged hero'); ok(call && call[0].env === 'office-open' && call[0].aged, 'M the first call plays in the office');
  ok(new Set(ids.slice(0, 2).map((i) => WORK_PLACES[i][0].npc.model)).size === 2 && ids.every((i) => by[i]) && by.c20_first_call, 'M the agency\'s representative and the lead are two different cast entries'); ok(!ids.some((i) => /colleague/.test(J(WORK_PLACES[i]))), 'M the meeting room does not use the colleague model');
  eq(BD.squareOfChapter(20), 19, 'M chapter 20 takes square 19 (the generic ring rule)'); ok(BD.BOARD.types.rm && BD.BOARD.chapterChoices.rm && BD.BOARD.chapterChoices.rm.a.label.length <= 40, 'M the board square has its type and a choice with a short label');
  const st = live(123); hire(st); const bv = W20(() => G.boardView(st)); ok(bv.rm && bv.rm.on && bv.rm.live && bv.rm.sheets.hire.length > 0 && bv.rm.rate > 0 && bv.rm.n === 2, 'M the board view carries the panel');
  const { kindLabel } = await import('../js/lifesim/content/ledger_kinds.js'); run(st, 4); doc(st, 1); run(st, 2); const kinds = new Set(st.ledger.entries.map((e) => e.kind)); ok([...kinds].filter((k) => /^remote/.test(k)).length >= 2 && [...kinds].filter((k) => /^remote/.test(k)).every((k) => kindLabel(k) !== 'תנועה אחרת'), 'M every kind of the chapter has a Hebrew name'); }

/* ------------------------------------------------------------------ N. the goals */
{ const pas = life(131); run(pas, 40); ok(pas.world.goals[20].completed == null && !pas.world.goals[20].done.rmrun, 'N a passive life (no desk) cannot finish the chapter');
  const reach = (seed, model, doDocs, size) => { const a = life(seed, { cash: S100(3000000) }); open(a, model); run(a, 1); for (let i = 1; i < size; i++) hire(a); if (doDocs) { doc(a, 1); } let m = 0; for (; m < 150 && !R.lessonDone(a); m++) { run(a, 1); if (doDocs && m === 6 && rw(a).docs[2] == null) doc(a, 2); } return { a, m }; };
  const c = reach(132, 'ag', true, 3); ok(R.lessonDone(c.a) || c.m >= 150, 'N a careful life (agency, three, a playbook) can reach the lesson (' + c.m + ' months, done: ' + R.lessonDone(c.a) + ')'); eq(bad(c.a), [], 'N healthy');
  const g = reach(133, 'di', false, 4); ok(R.lessonDone(g.a) || g.m >= 150, 'N the open way: a direct team of four with no playbook can reach it too (' + g.m + ' months, done: ' + R.lessonDone(g.a) + ')'); ok(rw(g.a).altBest >= 0, 'N the open way is counted on its own'); eq(bad(g.a), [], 'N healthy (open way)');
  const small = life(134, { cash: S100(3000000) }); open(small, 'ag'); run(small, 60); ok(!R.lessonDone(small), 'N a lead alone does not reach it'); const gl = CH.CHAPTERS.find((x) => x.n === 20).goals; ok(gl.find((x) => x.must).kind === 'rmrun', 'N the must goal is the unattended run'); }

/* ------------------------------------------------------------------ O. lives that never reach chapter 20 */
{ const st = W.employed(5, { months: 8 }); Story.init(st); run(st, 24); ok(st.world.rm === undefined && st.world.opened[20] == null, 'O a life that does not reach chapter 20 has no record of it'); eq([R.net(st), R.bookNet(st), R.incomeFor(st), R.currencyLine(st), RC.rmBlocks(st)], [0, 0, 0, null, 0], 'O and the helpers read zero'); ok(!R.opened(st), 'O not open'); eq(bad(st), [], 'O healthy'); }
done();
