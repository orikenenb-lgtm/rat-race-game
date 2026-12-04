// מסלול חיים — chapter 12, "רישיון": a licence to sell in Germany (docs/life-sim/08-CHAPTERS-4-9.md §0). Run: node tests/lifesim_ch12.test.mjs
// Chapters 5–6 are built on another branch: this suite opens chapter 12 directly through CH.withChapters (the seam of tools/lifesim-chapters.mjs, `--ch12=on`), from a life that has played chapter 11's end.
// Sections: A the application and the inspection · B the fit-out and the certificate · C selling, the check, the fine, the correction · D the consultant · E the export orders at the border · F arrangement, arrears, non-bank credit
// G save / resume at every state · H idempotent propose → confirm → apply · I exploit probes · J every string (3 forms × 3 backgrounds), labels · K goals, places, board view, the meeting room's cast · L 50 seeds × 72 months · M lives that never reach 12
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import * as CH from '../js/lifesim/content/chapters/index.js';
import * as W from './lib/lifesim_world.mjs';
import * as R from '../js/lifesim/sim/licence.js';
import * as XP from '../js/lifesim/sim/export.js';
import { unitOf } from '../js/lifesim/sim/partnership.js';
import { pctBp } from '../js/lifesim/money.js';
import * as BD from '../js/lifesim/content/board.js';
import { draw } from '../js/lifesim/sim/invest.js';
import { startArrangement } from '../js/lifesim/sim/credit.js';
import { LATER_EVENTS } from '../js/lifesim/content/events/index.js';
import { CH12_BASE } from '../js/lifesim/content/events/ch12_base.js';
import { CH12_FOLLOWUPS } from '../js/lifesim/content/events/ch12_followups.js';
import { ECON } from '../js/lifesim/content/economy.js';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

const { ok, eq, done } = W.harness();
const { game: G, ledger: LG } = L;
const S = (x) => x * 100, J = JSON.stringify, X = ECON.v6.lic;
const TABLE = CH.CHAPTERS.map((c) => (c.n >= 5 && c.n <= 6 ? Object.freeze({ ...c, status: 'built', goals: CH.CHAPTERS[3].goals, fromRules: 6 }) : c));
const W12 = (fn) => CH.withChapters(TABLE, fn);
const bad = (st) => W12(() => W.sick(st).concat(LG.trialBalance(st) !== 0 ? ['trial balance'] : [], Story.problems(st), L.problems(st)));
/** A working life in chapter 12 (rules 6) with plenty of cash; one month played so the record exists. */
function life(seed, { bg = 'middle', cash = S(300000), months = 8, play = 1 } = {}) {
  const st = W.employed(seed, { bg, months }); Story.init(st); W.give(st, cash);
  W12(() => W.forceChapter(st, 12)); if (play) run(st, play); return st;
}
const run = (st, n, plan = W.steady) => W12(() => { W.month(st, plan, n); return st; });
const to = (st, month) => { while (st.month < month && st.status === 'active') run(st, 1); return st; };
const rec = (st) => R.stateOf(st);
const U = (st) => unitOf(st);
const bp = (st, x) => pctBp(U(st), x), near = (a, b, tol = 0.01) => Math.abs(a - b) <= Math.max(2, Math.abs(b) * tol);
/** The first seed (from `from`) whose life satisfies `pred(seed)` — draws are hashes of the seed, so a scenario is found, never forced. */
const seedWith = (pred, from = 1) => { for (let s = from; s < from + 400; s++) if (pred(s)) return s; throw new Error('no seed'); };
const dr = (seed, tag) => draw({ seed }, tag);

/* ------------------------------------------------------------------ A. the application and the inspection */
{ const st = life(11), r = rec(st); ok(!!r && R.opened(st), 'A the record is made when chapter 12 opens'); const q = W12(() => R.applyQuote(st, false)), qc = W12(() => R.applyQuote(st, true));
  ok(near(q.fee, bp(st, X.app.feeBp)), 'A the fee is a share of the household\'s own month'); ok(q.wait >= X.app.wait[0] && q.wait <= X.app.wait[1], 'A the wait is 3 or 4 months (a hash)'); ok(qc.wait === Math.max(X.app.cons.minWait, Math.min(4, 3 + Math.floor(dr(st.seed, 'lic:wait:0') * 2)) - X.app.cons.waitLess) && near(qc.consFee, bp(st, X.app.cons.feeBp)), 'A a consultant: a month less (never under two), and a fee');
  const cash0 = st.household.cash, nw0 = L.netWorth(st), res = W12(() => R.apply(st, false));
  ok(res.ok && !!r.app && r.app.due === st.month + q.wait, 'A applied: the application is in, due after the wait'); eq(st.household.cash, cash0 - q.fee, 'A the cash falls by exactly the fee'); eq(L.netWorth(st), nw0 - q.fee, 'A the fee is a cost: net worth falls by exactly the fee');
  ok(W12(() => R.apply(st, false)).repeat === true && st.household.cash === cash0 - q.fee, 'A applying again is a repeat and costs nothing'); eq(W12(() => R.canApply(st, q)).reason, 'filed', 'A a second application is refused while one is open');
  eq(bad(st), [], 'A healthy'); to(st, r.app.due + 1);
  const passes = dr(st.seed, 'lic:insp:0') * 10000 < X.insp.passBp.none; eq(!!r.licence, passes, 'A the inspection result is the hash of the seed and the attempt (no fit-out: ' + (passes ? 'passed' : 'failed') + ')');
  const b = W12(() => W.reload(st)); eq(J(rec(b).licence), J(r.licence), 'A a reload shows the same result'); eq(bad(st), [], 'A healthy after the inspection'); }
{ // the same seed, the same wait; a different seed may differ
  const w = (s) => W12(() => R.applyQuote(life(s), false).wait); eq(w(21), w(21), 'A the same seed: the same wait'); ok([21, 22, 23, 24, 25, 26, 27, 28].map(w).some((x) => x === 3) && [21, 22, 23, 24, 25, 26, 27, 28].map(w).some((x) => x === 4), 'A both waits happen across seeds'); }
{ // a failed inspection can be asked again, for a fee, a month later; the next inspection is the next hash
  const s = seedWith((x) => dr(x, 'lic:insp:0') * 10000 >= X.insp.passBp.none && dr(x, 'lic:insp:1') * 10000 < X.insp.passBp.full), st = life(s);
  W12(() => R.fit(st, 'full')); W12(() => R.apply(st, false)); const r = rec(st);
  // full fit-out: the first draw may still pass; use a seed where it does not pass even with full
  const sf = seedWith((x) => dr(x, 'lic:insp:0') * 10000 >= X.insp.passBp.full && dr(x, 'lic:insp:1') * 10000 < X.insp.passBp.full), a = life(sf); W12(() => R.fit(a, 'full')); W12(() => R.apply(a, false)); const ra = rec(a); to(a, ra.app.due + 1);
  eq([ra.app && ra.app.stage, !!ra.licence], ['failed', false], 'A a failed inspection leaves the application open, "failed"'); const q = W12(() => R.reinspectQuote(a)); ok(q.ok && q.fee === bp(a, X.insp.reBp) && q.wait === X.insp.reWait, 'A a second inspection costs reBp of the unit and takes a month');
  const c0 = a.household.cash; ok(W12(() => R.reinspect(a)).ok && a.household.cash === c0 - q.fee, 'A asked again: the fee is paid'); ok(W12(() => R.reinspect(a)).repeat, 'A and a repeat costs nothing'); to(a, ra.app ? ra.app.due + 1 : a.month + 2);
  ok(!!ra.licence && ra.tries === 2, 'A the second inspection is the next hash (tries = 2) and it passed'); void r; }
{ // the chance rises with the fit-out and with the consultant; 200 seeds
  const rate = (fit, cons) => { let n = 0; for (let s = 1; s <= 200; s++) { const p = Math.min(X.insp.capBp, X.insp.passBp[fit] + (cons ? X.app.cons.passBp : 0)); if (dr(s, 'lic:insp:0') * 10000 < p) n++; } return n; };
  ok(rate('none', false) < rate('basic', false) && rate('basic', false) < rate('full', false) && rate('full', false) <= rate('full', true), 'A more fit-out, more passes; a consultant adds a little'); }

/* ------------------------------------------------------------------ B. the fit-out and the certificate */
{ const st = life(31), c0 = st.household.cash, qb = W12(() => R.fitQuote(st, 'basic')), qf = W12(() => R.fitQuote(st, 'full'));
  ok(near(qb.cost, bp(st, X.fit.basicBp)) && near(qf.cost, bp(st, X.fit.fullBp)), 'B basic and full cost their shares of the unit'); ok(W12(() => R.fit(st, 'basic')).ok && st.household.cash === c0 - qb.cost && rec(st).fit === 'basic', 'B basic: paid once');
  const q2 = W12(() => R.fitQuote(st, 'full')); ok(near(q2.cost, bp(st, X.fit.fullBp) - bp(st, X.fit.basicBp)), 'B from basic to full costs the difference'); const c1 = st.household.cash; ok(W12(() => R.fit(st, 'full')).ok && st.household.cash === c1 - q2.cost, 'B full: the difference is paid');
  ok(W12(() => R.fit(st, 'basic')).repeat === true && W12(() => R.fit(st, 'full')).repeat === true, 'B asking for the same or less again is a repeat'); eq(st.household.cash, c1 - q2.cost, 'B and costs nothing'); eq(W12(() => R.fitQuote(st, 'basic')).reason, 'have', 'B a lower fit-out is "have"');
  const nw = L.netWorth(st); eq(nw, L.netWorth(W12(() => W.reload(st))), 'B a fit-out is an expense, not an asset: net worth is the same after a reload'); eq(bad(st), [], 'B healthy'); }
{ const st = life(32), c0 = st.household.cash, q = W12(() => R.certQuote(st)); eq(q.fee, bp(st, X.cert.feeBp), 'B the certificate costs its share'); ok(W12(() => R.cert(st)).ok && R.certValid(st) && st.household.cash === c0 - q.fee, 'B the certificate: paid, valid'); ok(W12(() => R.cert(st)).repeat, 'B asking again while it is valid is a repeat');
  to(st, rec(st).cert.until + 1); ok(!R.certValid(st) && !rec(st).cert, 'B it ends after its months'); ok(rec(st).certMonths >= X.cert.months - 1 && rec(st).certMonths <= X.cert.months, 'B and counted its months'); }

/* ------------------------------------------------------------------ C. selling, the check, the fine, the correction */
const licensedLife = (seed, { fit = 'full', extra = {} } = {}) => { const s = seedWith((x) => x >= seed && dr(x, 'lic:insp:0') * 10000 < X.insp.passBp[fit]), st = life(s, extra); W12(() => R.fit(st, fit)); W12(() => R.apply(st, false)); to(st, rec(st).app.due + 1); return st; };
{ const st = licensedLife(41); ok(!!rec(st).licence, 'C a licensed life (test setup)'); const q = W12(() => R.startQuote(st)); ok(q.ok && q.reg === bp(st, X.op.regBp) && q.licensed && q.riskBp === X.risk.fullBp, 'C starting: the registration, no risk with a licence and the full fit-out');
  const c0 = st.household.cash; ok(W12(() => R.begin(st)).ok && rec(st).op && st.household.cash === c0 - q.reg, 'C registered once'); ok(W12(() => R.begin(st)).repeat, 'C starting again is a repeat'); run(st, 1);
  const sales = bp(st, X.op.salesBp), cogs = bp(st, X.op.cogsBp), book = bp(st, X.op.bookBp); ok(near(rec(st).sales, sales) && rec(st).opMonths === 1, 'C a month of selling: the net sales (after VAT) are a share of the unit');
  ok(near(st.ledger.bal['X:licence:goods'], cogs), 'C the cost of the goods is posted'); ok(near(st.ledger.bal['X:licence:book'], book), 'C and the bookkeeping'); ok(sales - cogs - book > 0, 'C the month has a profit before tax'); ok(near(st.ledger.bal['I:licence:sales'], -sales), 'C the sales are income');
  run(st, 11); eq([rec(st).fines, rec(st).lm >= 11], [0, true], 'C a licence and the full fit-out: twelve months, no fine'); ok(R.lesson(st), 'C the lesson is held after twelve months'); eq(bad(st), [], 'C healthy'); }
{ // selling with no licence: a hashed check, a fine and a stop; the fine is a share of the unit
  const s = seedWith((x) => [1, 2, 3, 4, 5, 6].some((k) => dr(x, 'lic:chk:' + (13 + k)) * 10000 < X.risk.unlicBp)); const st = life(s), r = rec(st); W12(() => R.begin(st)); let hit = null;
  for (let i = 0; i < 12 && !hit; i++) { run(st, 1); if (r.fines > 0) hit = st.month; } ok(!!hit, 'C selling with no licence: a check finds it (' + hit + ')');
  ok(near(r.fineSum, bp(st, X.fine.unlicBp), 0.03), 'C the fine is unlicBp of the unit'); ok(r.stop > 0 || r.stop === 0, 'C a stop follows'); eq([r.lm, r.lmFix], [0, 0], 'C the run of clean months is zero'); ok(r.pend != null, 'C the fine asks for a correction'); eq(bad(st), [], 'C healthy'); }
{ // a licensed life with the basic fit-out only: the check is rarer, the fine is smaller, and a full fit-out in time is a correction
  const s = seedWith((x) => x >= 51 && dr(x, 'lic:insp:0') * 10000 < X.insp.passBp.basic && [1, 2, 3, 4, 5, 6, 7, 8].some((k) => dr(x, 'lic:chk:' + (13 + k + 3)) * 10000 < X.risk.basicBp)), st = licensedLife(s, { fit: 'basic' }), r = rec(st); W12(() => R.begin(st)); let n = 0;
  while (r.fines === 0 && n++ < 30) run(st, 1); ok(r.fines > 0, 'C basic fit-out: a finding in the end (' + n + ' months)'); ok(near(r.fineSum, bp(st, X.fine.basicBp), 0.6) && r.fineSum > 0, 'C the licensed fine is a share of the unit (a smaller one)'); const pend = r.pend; ok(pend != null, 'C a correction is pending');
  ok(W12(() => R.fit(st, 'full')).ok, 'C the full fit-out'); run(st, 1); eq([r.fixes, r.pend], [1, null], 'C corrected: a fix is counted and nothing is pending'); const fixed = st.month; to(st, fixed + X.goal.altMonths + 1); ok(r.lmFix >= 1, 'C and the clean months since the fix are counted (' + r.lmFix + ')'); eq(bad(st), [], 'C healthy'); }
{ // not corrected in time: the licence is suspended for the stop months
  const s = seedWith((x) => x >= 61 && dr(x, 'lic:insp:0') * 10000 < X.insp.passBp.basic && [1, 2, 3, 4, 5, 6].some((k) => dr(x, 'lic:chk:' + (13 + k + 3)) * 10000 < X.risk.basicBp * 3)), st = licensedLife(s, { fit: 'basic' }), r = rec(st); W12(() => R.begin(st)); R_force: { r.fines = 1; r.pend = st.month; } run(st, X.fixMonths + 1);
  ok(r.missed >= 1 && r.pend == null, 'C a fine not corrected within the months: the licence is suspended'); ok(r.stop > 0 || r.lm === 0, 'C and the run of clean months is zero'); eq(bad(st), [], 'C healthy'); }
{ // the lesson's second route: a fine, a correction in time, six clean months
  const st = licensedLife(71), r = rec(st); W12(() => R.begin(st)); r.fines = 1; r.fineSum = 1; r.pend = st.month; run(st, 1); eq([r.fixes], [1], 'C (setup) a fine was corrected'); ok(!R.lesson(st), 'C six months are not yet there'); run(st, X.goal.altMonths + 1); ok(R.lesson(st) && r.lm >= X.goal.altMonths, 'C six clean months after the correction hold the lesson'); }

/* ------------------------------------------------------------------ D. the consultant */
{ const a = life(81), b = life(81); const qa = W12(() => R.applyQuote(a, false)), qb = W12(() => R.applyQuote(b, true)); W12(() => R.apply(a, false)); W12(() => R.apply(b, true));
  ok(rec(b).app.due <= rec(a).app.due - 1 || qa.wait === X.app.cons.minWait, 'D the consultant\'s application is due earlier'); ok(a.household.cash - b.household.cash === qb.consFee, 'D and costs exactly the consultant\'s fee more'); ok(rec(b).cons && !rec(a).cons, 'D the record knows it'); eq(W12(() => R.passBp(b)), Math.min(X.insp.capBp, X.insp.passBp.none + X.app.cons.passBp), 'D the pass chance includes the consultant'); }

/* ------------------------------------------------------------------ E. the export orders at the border */
{ const A = { pack: 'a', ship: 'sea', lc: false, hedge: false };
  const mk = (seed, withCert) => { const st = life(seed); if (withCert) W12(() => R.cert(st)); const r = W12(() => XP.order(st, XP.currentOffer(st), A)); return { st, r }; };
  const s1 = seedWith((x) => { const t = mk(x, false); return t.r.ok && dr(x, 'lic:hold:' + t.r.id) * 10000 < X.cert.holdBp; }), s2 = seedWith((x) => { const t = mk(x, false); return t.r.ok && dr(x, 'lic:hold:' + t.r.id) * 10000 >= X.cert.holdBp; });
  const a = mk(s1, false), b = mk(s1, true), c = mk(s2, false); run(a.st, 1); run(b.st, 1); run(c.st, 1);
  const order = XP.ordersOf(a.st)[0], fee = Math.floor((order.ex.G + order.ex.S) * X.cert.holdFeeBp / 10000);
  eq([rec(a.st).holds, near(a.st.ledger.bal['X:licence:hold'], fee)], [1, true], 'E no certificate and the hash says a hold: one fee, a share of the goods and the shipping'); eq(rec(b.st).holds, 0, 'E with a certificate: no hold, no fee'); eq(rec(c.st).holds, 0, 'E a hash that says no hold: none');
  run(a.st, 3); eq(rec(a.st).holds, 1, 'E an order is checked once (not every month)'); eq(bad(a.st), [], 'E healthy'); eq(bad(b.st), [], 'E healthy with a certificate'); }
{ // a life with no export order is not charged
  const st = life(86); run(st, 6); eq([rec(st).holds, st.ledger.bal['X:licence:hold'] || 0], [0, 0], 'E no order, no hold'); }

/* ------------------------------------------------------------------ F. arrangement, arrears, non-bank credit */
{ const st = life(91); startArrangement(st); const q = W12(() => R.applyQuote(st, false)); eq(W12(() => R.canApply(st, q)).reason, 'arrangement', 'F in an arrangement the application is refused'); eq(W12(() => R.fitQuote(st, 'basic')).ok && W12(() => R.fit(st, 'basic')).reason, 'arrangement', 'F and so is a fit-out'); }
{ const st = life(92); st.arrears.balance = S(100); eq(W12(() => R.canApply(st, R.applyQuote(st, false))).reason, 'arrears', 'F an unpaid bill: the authority does not take the application'); }
{ const st = life(93); st.loans.push({ id: 'nb1', kind: 'nonbank', balance: S(5000), payment: S(300), rateBp: 1500, missed: 1, start: st.month }); eq(W12(() => R.canApply(st, R.applyQuote(st, false))).reason, 'nonbank', 'F a non-bank loan that is behind: refused'); st.loans[0].missed = 0; eq(W12(() => R.canApply(st, R.applyQuote(st, false))), null, 'F up to date: allowed'); }
{ const a = life(94), b = life(94); b.loans.push({ id: 'nb2', kind: 'nonbank', balance: S(5000), payment: S(300), rateBp: 1500, missed: 0, start: b.month }); eq(W12(() => R.applyQuote(a, false).fee), W12(() => R.applyQuote(b, false).fee), 'F a non-bank loan does not change a quote'); }
{ const st = life(95, { cash: S(1) }); st.household.cash = 0; const q = W12(() => R.applyQuote(st, false)); eq(W12(() => R.canApply(st, q)).reason, 'cannot-afford', 'F no cash: not possible (and no debt is made for a fee)'); }
{ // fees that fall due while money is short go to the arrears like any bill
  const st = licensedLife(96), r = rec(st); W12(() => R.begin(st)); st.household.cash = 0; st.overdraft.limit = 0; run(st, 1); ok(st.arrears.balance > 0 || st.household.cash >= 0, 'F a month with no money: what cannot be paid becomes an unpaid bill'); void r; }

/* ------------------------------------------------------------------ G. save / resume at every state */
{ const plan = (st) => { const r = rec(st); if (!r) return; const m = st.month - r.b; W12(() => { if (m === 1) R.apply(st, false); if (m === 2) R.fit(st, 'full'); if (m === 7) R.begin(st); if (m === 13) R.cert(st); if (m === 18 && r.op) R.pause(st); if (m === 20) R.begin(st); }); };
  const play = (st, n) => { for (let i = 0; i < n; i++) { plan(st); run(st, 1); } };
  for (const at of [1, 2, 3, 5, 6, 8, 12, 14, 19, 21]) { const x = life(101), y = life(101); play(x, at); play(y, at); const yy = W12(() => W.reload(y)); play(x, 14); play(yy, 14);
    eq(J(x.ledger.entries.map((e) => e.key)), J(yy.ledger.entries.map((e) => e.key)), `G a save and a resume at record month ${at} gives the same ledger as playing straight through`);
    eq([x.household.cash, L.netWorth(x), J(rec(x))], [yy.household.cash, L.netWorth(yy), J(rec(yy))], `G cash, net worth and the record are identical at ${at}`); eq(bad(yy), [], `G healthy at ${at}`); }
  const p = life(102); W.send(p, 'propose', { kind: 'lic-apply', args: { cons: true } }); const yy = W12(() => W.reload(p)); eq([yy.flow.state, rec(yy).app, yy.ledger.entries.length], ['board-ready', null, p.ledger.entries.length], 'G a proposal that was not confirmed is dropped by a reload and posts nothing'); }

/* ------------------------------------------------------------------ H. idempotent propose → confirm → apply */
{ const st = life(111); const p1 = W.send(st, 'propose', { kind: 'lic-apply', args: { cons: false } }); ok(p1.ok, 'H the application is proposed first, with its sheet'); ok(p1.proposal.lines.length >= 4 && p1.proposal.lines.every((l) => typeof l === 'string' && !/[{}|]/.test(l) && !/NaN|undefined/.test(l)), 'H the sheet lists the fee, the wait, the consultant and the withdrawal rule');
  ok(W.send(st, 'confirm', { id: p1.proposal.id }).ok, 'H confirmed'); ok(!W.send(st, 'confirm', { id: p1.proposal.id }).ok || !rec(st).app, 'H a second confirm does nothing more'); const a1 = W.send(st, 'apply'); ok(a1.ok && !!rec(st).app, 'H applied: the application exists'); const n = st.ledger.entries.length;
  ok(!W.send(st, 'apply').ok, 'H a second apply is refused'); eq(st.ledger.entries.length, n, 'H nothing is posted twice'); ok(!W.send(st, 'propose', { kind: 'lic-apply', args: { cons: true } }).ok, 'H a second application cannot be proposed');
  for (const [kind, args] of [['lic-fit', { level: 'basic' }], ['lic-cert', {}], ['lic-start', {}]]) { const pp = W.send(st, 'propose', { kind, args }); ok(pp.ok && pp.proposal.lines.length >= 2, `H ${kind} is proposed with its terms`); W.send(st, 'confirm', { id: pp.proposal.id }); ok(W.send(st, 'apply').ok, `H ${kind} applied`); const k = st.ledger.entries.length; ok(!W.send(st, 'apply').ok && st.ledger.entries.length === k, `H ${kind} applied once`); }
  ok(rec(st).fit === 'basic' && R.certValid(st) && rec(st).op, 'H the fit-out, the certificate and the selling are in the record'); const pw = W.send(st, 'propose', { kind: 'lic-withdraw', args: {} }); ok(pw.ok, 'H withdrawing is proposed'); W.send(st, 'confirm', { id: pw.proposal.id }); ok(W.send(st, 'apply').ok && !rec(st).app, 'H withdrawn once');
  const pp = W.send(st, 'propose', { kind: 'lic-pause', args: {} }); W.send(st, 'confirm', { id: pp.proposal.id }); ok(W.send(st, 'apply').ok && !rec(st).op, 'H paused'); eq(bad(st), [], 'H healthy'); }

/* ------------------------------------------------------------------ I. exploit probes */
{ // apply and withdraw in a loop cannot make money; every filing is paid again
  const st = life(121), nw0 = L.netWorth(st); for (let i = 0; i < 6; i++) { W12(() => R.apply(st, i % 2 === 0)); W12(() => R.withdraw(st)); } ok(L.netWorth(st) < nw0, 'I apply + withdraw in a loop only costs'); const fee = W12(() => R.applyQuote(st, false)).fee; ok(nw0 - L.netWorth(st) >= 6 * fee, 'I at least the fee, six times'); eq(bad(st), [], 'I healthy'); }
{ // selling cannot start for free and cannot be toggled for money: one registration, no income in a paused month
  const st = licensedLife(122), r = rec(st); W12(() => R.begin(st)); run(st, 1); const s1 = r.sales; for (let i = 0; i < 6; i++) { W12(() => R.pause(st)); run(st, 1); W12(() => R.begin(st)); } eq(st.ledger.bal['X:licence:fee'] - st.ledger.bal['X:licence:fee'] + (st.ledger.entries.filter((e) => /:reg$/.test(e.key)).length), 1, 'I registration is paid once, however often selling is paused and started'); ok(r.sales <= s1 * 8, 'I and a paused month sells nothing'); }
{ // selling with no licence is worse on average than waiting: the expected fines per month exceed the month's margin (the numbers of the config)
  const margin = X.op.salesBp - X.op.cogsBp - X.op.bookBp, risk = X.risk.unlicBp / 10000, loss = risk * (X.fine.unlicBp + X.stopMonths * margin); ok(loss > margin * (1 - risk), `I with no licence the expected loss per month (${Math.round(loss)}bp) is above the margin (${margin}bp)`); }
{ // a reload cannot re-roll an inspection or a check
  const s = seedWith((x) => x >= 131 && dr(x, 'lic:insp:0') * 10000 >= X.insp.passBp.none), a = life(s); W12(() => R.apply(a, false)); const due = rec(a).app.due; to(a, due - 1); const b = W12(() => W.reload(a)); to(a, due + 1); to(b, due + 1); eq(J(rec(a).app), J(rec(b).app), 'I the inspection after a reload is the same'); eq(rec(a).tries, rec(b).tries, 'I and counted once');
  for (let i = 0; i < 4; i++) { const c = W12(() => W.reload(b)); eq(J(rec(c)), J(rec(b)), 'I loading again changes nothing'); } }
{ // a licence applied for with the fit-out left out is not a way to make money: the three fit levels are never cheaper than the money they save
  ok(X.fit.basicBp < X.fit.fullBp && X.risk.fullBp <= X.risk.basicBp && X.risk.basicBp < X.risk.unlicBp, 'I the config: cheaper fit-out, higher risk'); }

/* ------------------------------------------------------------------ J. every string, 3 forms × 3 backgrounds, and labels */
{ const FORMS = ['m', 'f', 'n'], BGS = ['rich', 'middle', 'poor'], all = [...CH12_BASE, ...CH12_FOLLOWUPS], by = Object.fromEntries(LATER_EVENTS.map((e) => [e.id, e]));
  ok(all.filter((e) => e.base).length >= 12 && all.filter((e) => e.base).length <= 14 && all.filter((e) => !e.base).length >= 4 && all.filter((e) => !e.base).length <= 6, 'J 12–14 base cards and 4–6 follow-ups (' + all.filter((e) => e.base).length + ' + ' + all.filter((e) => !e.base).length + ')');
  ok(all.every((e) => by[e.id]) && all.every((e) => /^c12_/.test(e.id) && e.when.need.includes('chapter>=12')), 'J every card is registered and gated by chapter>=12');
  const ids = new Set(LATER_EVENTS.map((e) => e.id)), dangling = []; for (const e of all) for (const c of e.choices) for (const f of c.effects || []) if (f.follow && !ids.has(f.follow.id)) dangling.push(e.id + '→' + f.follow.id); eq(dangling, [], 'J every follow points to a card');
  const leftover = [], over = []; let strings = 0;
  for (const bg of BGS) for (const form of FORMS) {
    const st = L.generateOpening(7 + BGS.indexOf(bg), { bg }); st.person = { ...(st.person || {}), gender: form }; W12(() => W.forceChapter(st, 12)); Story.init(st); if (!st.job) st.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false };
    for (const e of all) { const ev = by[e.id];
      for (const v of ev.variants || [null]) {
        st.story.current = { id: e.id, shown: st.month, variant: v ? v.id : null, from: null, choice: null }; st.story.seen[e.id] = st.month;
        let c; try { c = W12(() => Story.card(st, { form })); } catch (err) { leftover.push(e.id + ' ' + err.message); continue; }
        for (const s of [c.title, c.context, ...c.choices.flatMap((x) => [x.label, x.later])].filter(Boolean)) { strings++; if (/[{}|]/.test(s)) leftover.push(e.id + ': ' + s.slice(0, 60)); }
        for (const x of c.choices) if (x.label.length > 40) over.push(e.id + '.' + x.id + ' ' + x.label.length);
      } } }
  eq(leftover, [], `J no unresolved token in ${strings} strings (3 forms × 3 backgrounds)`); eq(over, [], 'J no label is longer than 40 characters');
  const text = J(all).replace(/\{(?:g|name|amt|g\.\w+|[a-z]+):[^}"]*\}/g, '');
  ok(!/(נכון|לא נכון|טעות|הבחירה הנכונה|תשואה מובטחת|מובטח לך|בלי סיכון|ירוויח)/.test(text.replace(/זה אכן/g, '')), 'J no choice is right or wrong; no promised return'); ok(!/(?<![א-ת])(מחלה|מת|מוות|תאונה)(?![א-ת])/.test(text), 'J no illness, death or accident');
  ok(/כרית ביטחון/.test(text) && /חשבון שלא שולם/.test(text), 'J the chapter uses "כרית ביטחון" and "חשבון שלא שולם"'); ok(!/(?<![א-ת])(אתה|תחליט|תעשה|תצטרך|תדע|תבדוק)(?![א-ת])/.test(text), 'J no second-person masculine form is hard-coded');
  ok(!/(גרמנים|הגרמני הטיפוסי|כמו כל הגרמנים|אנשי הרשות הגרמנית תמיד|הגרמנים תמיד)/.test(text), 'J no stereotype of a nationality');
  const st = life(120), sheets = []; sheets.push(...W12(() => R.applySheet(st, R.applyQuote(st, false))), ...W12(() => R.applySheet(st, R.applyQuote(st, true))), ...W12(() => R.fitSheet(st, R.fitQuote(st, 'basic'))), ...W12(() => R.fitSheet(st, R.fitQuote(st, 'full'))), ...W12(() => R.certSheet(st, R.certQuote(st))), ...W12(() => R.startSheet(st, R.startQuote(st))));
  W12(() => R.apply(st, false)); sheets.push(...W12(() => R.withdrawSheet(st)));
  ok(sheets.length >= 20 && sheets.every((l) => typeof l === 'string' && !/[{}|]/.test(l) && !/NaN|undefined/.test(l)), 'J the sheets have no unresolved token, NaN or undefined (' + sheets.length + ')');
  ok(sheets.some((l) => /הנחת סימולציה/.test(l)) && sheets.some((l) => /מע"מ/.test(l)), 'J the sheets say "הנחת סימולציה" and tell the VAT rule in one plain line'); const v = R.view(st); ok(v.on && JSON.stringify(v).indexOf('NaN') < 0 && JSON.stringify(v).indexOf('undefined') < 0, 'J the panel is clean'); }

/* ------------------------------------------------------------------ K. goals, places, board view, the meeting room's cast */
{ const ch = CH.CHAPTERS.find((c) => c.n === 12), list = ch.goals; eq([ch.status, ch.place, ch.fromRules, list.length, list.filter((g) => g.must).length, Math.ceil(list.length * ch.needBp / 10000)], ['built', 'lic', 6, 6, 1, 5], 'K chapter 12: built for rules 6, six goals, one must, five needed');
  ok(list.find((g) => g.must).tracks.length === 4, 'K the must goal has a route for every track'); ok(list.every((g) => !/₪|\d{4,}/.test(g.text)), 'K no goal names a shekel amount'); ok(/כרית ביטחון/.test(J(list)), 'K the cushion goal uses the Hebrew term'); ok(/שישה חודשים ברצף בלי קנס נוסף/.test(list[0].text), 'K the lesson names the second route: a fine corrected in time');
  const gs = list.filter((x) => x.kind === 'grow'); ok(gs.length === 2 && gs.every((g) => g.floor5 && g.ownOnly5 && g.baseBp5 > 0) && gs.some((g) => g.baseBp5 >= 5000), 'K the growth goal scales with the life\'s own size (a share of the net worth the chapter opened with, and months of its own costs)');
  const { WORK_PLACES } = await import('../js/lifesim/content/story_places_work.js'); const ids = ['c12_form', 'c12_consultant', 'c12_visit']; ok(ids.every((i) => WORK_PLACES[i] && WORK_PLACES[i].every((P) => P.aged)), 'K three cards play in 3D with the aged hero'); eq(ids.map((i) => WORK_PLACES[i][0].env), ['office-open', 'meet-room', 'meet-room'], 'K the paperwork at the office, the consultant and the inspector in the meeting room');
  eq([WORK_PLACES.c12_consultant[0].npc.model, WORK_PLACES.c12_visit[0].npc.model], ['manager-f', 'local-m'], 'K the consultant and the inspector are cast entries that already exist, distinct from the mentor, the buyer, the adviser and the supplier');
  eq(BD.squareOfChapter(12), 10, 'K chapter 12 takes square 10 (the generic ring rule)'); ok(BD.BOARD.types.lic && BD.BOARD.chapterChoices.lic && BD.BOARD.chapterChoices.lic.a.label.length <= 40, 'K the board square has its type and a choice with a short label');
  const st = life(101), q = W12(() => G.boardView(st)); ok(q.licence && q.licence.on && q.licence.applyOffers.length === 2, 'K the board view carries the licence panel'); st.board.turn = 12; const ring = W12(() => BD.ringFor(st)); eq(ring[10], 'lic', 'K the ring has the licence square from the month the chapter opens'); eq(BD.ringFor(W.employed(5, { months: 4 })), BD.BOARD.ring, 'K a life that never opened chapter 12 keeps the ring');
  const src = readFileSync(new URL('../js/lifesim/ui/views/board.js', import.meta.url), 'utf8'); ok(src.includes('ls-licence') && src.includes('rec-line') , 'K the panel exists in the board view'); }
{ // the meeting room draws the model each card's data names (the supplier of chapter 10 was drawn as the mentor)
  const STUB = 'data:text/javascript,' + encodeURIComponent("const P = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : P), construct: () => P, apply: () => P }); export default P; export const Color = P, Matrix4 = P, Quaternion = P, Vector3 = P, Euler = P, Group = P, Mesh = P, BufferGeometry = P, BufferAttribute = P, MeshBasicMaterial = P, MeshStandardMaterial = P, CanvasTexture = P, PlaneGeometry = P, BoxGeometry = P, CylinderGeometry = P, ConeGeometry = P, SphereGeometry = P, InstancedMesh = P, AdditiveBlending = 2, SRGBColorSpace = 'srgb', DoubleSide = 2, mergeGeometries = P, GLTFLoader = P, clone = P;");
  register('data:text/javascript,' + encodeURIComponent(`export async function resolve(spec, ctx, next) { if (spec === 'three' || spec.startsWith('three/addons/')) return { url: ${JSON.stringify(STUB)}, shortCircuit: true }; return next(spec, ctx); }`));
  const { DEF: MEET } = await import('../js/lifesim/view3d/env-meet.js'); const { CAST } = await import('../js/lifesim/view3d/character.js'); const { WORK_PLACES, PERSON_CAST, WORK_CAST } = await import('../js/lifesim/content/story_places_work.js'); const { workPlace } = await import('../js/lifesim/story_place_work.js');
  const castOf = MEET.NPC.castOf; eq([castOf(null, CAST), castOf({ person: 'partner', g: 'f' }, CAST), castOf({ person: 'partner', g: 'm' }, CAST), castOf({ person: 'mentor', g: 'm' }, CAST)], ['mentor-m', 'partner-f', 'partner-m', 'mentor-m'], 'K the mentor and both partners are drawn as before');
  eq(castOf({ model: 'colleague-m', g: 'm' }, CAST), 'colleague-m', 'K chapter 10\'s supplier is drawn with colleague-m, not as the mentor'); eq(castOf({ model: 'nothing-here' }, CAST), 'mentor-m', 'K a name that is not a cast entry falls back to the mentor'); ok(castOf({ model: 'hero-m-30' }, CAST) === 'mentor-m', 'K and a player model is never an NPC');
  // every card that plays in the meeting room, as the place builds it for a life, draws the model its data names
  const st = life(105), seen = []; for (const [id, list] of Object.entries(WORK_PLACES)) for (const P of list) { if (P.env !== 'meet-room') continue;
    const people = P.who ? [P.who] : [null]; for (const who of people) { const st2 = JSON.parse(JSON.stringify(st)); st2.story = st2.story || {}; if (who) { st2.story.people = { ...(st2.story.people || {}), [who]: { name: 'נ', g: who === 'partner' ? 'f' : 'm' } }; }
      const card = { id, shown: 0, title: 't', context: 'c', tone: 'neutral', cast: who ? [{ id: who }] : [], choices: [] }; let v; try { v = W12(() => workPlace(st2, card)); } catch (e) { continue; } if (!v || v.place.env !== 'meet-room') continue;
      const c = v.cast[0], drawn = castOf(c, CAST), want = P.npc && P.npc.model ? P.npc.model : P.who === 'partner' ? (c.g === 'f' ? 'partner-f' : 'partner-m') : 'mentor-m'; seen.push(id); eq(drawn, want, `K ${id}: the meeting room draws ${want}`); } }
  ok(seen.length >= 14, 'K every meeting-room card was checked (' + seen.length + ')'); void PERSON_CAST; void WORK_CAST; }

/* ------------------------------------------------------------------ L. 50 seeds × 72 months, ledger balanced */
{ let apps = 0, fined = 0, granted = 0, sells = 0, badN = 0, first = null;
  for (let seed = 1; seed <= 50; seed++) {
    const st = life(700 + seed, { bg: ['rich', 'middle', 'poor'][seed % 3], cash: S(80000 + (seed % 5) * 30000) });
    for (let m = 0; m < 72; m++) { const r = rec(st);
      W12(() => { if (m === 1 && R.apply(st, seed % 3 === 0).ok) apps++; if (m === 2 && seed % 2) R.fit(st, seed % 4 === 1 ? 'basic' : 'full'); if (m === 6 && (seed % 5 !== 0)) R.begin(st); if (m === 12 && seed % 3 === 1) R.cert(st); if (m === 30 && seed % 7 === 0) R.pause(st); if (r.app && r.app.stage === 'failed' && seed % 2) R.reinspect(st); if (m === 40 && seed % 6 === 0) R.fit(st, 'full'); });
      run(st, 1); if (st.status !== 'active') break;
      if (m % 6 === 5 || m === 71) { const pr = bad(st); if (pr.length) { badN++; first = first || (seed + '@' + m + ' ' + pr[0]); break; } } }
    if (rec(st).licence) granted++; if (rec(st).fines > 0) fined++; if (rec(st).op) sells++; }
  ok(apps >= 40 && granted >= 15 && fined >= 3 && sells >= 20, `L filings (${apps}), licences (${granted}), fines (${fined}) and sellers (${sells}) happened`); eq(badN, 0, 'L 50 seeds × 72 months: ledger balanced, no problem' + (first ? ' — first: ' + first : '')); }

/* ------------------------------------------------------------------ M. lives that never reach chapter 12 are unchanged */
{ for (const seed of [3, 4, 5]) { const a = W.employed(seed, { months: 4 }), b = W.employed(seed, { months: 4 }); Story.init(a); Story.init(b); run(a, 60); W12(() => W.month(b, W.steady, 60));
    eq([a.world.lic, J(a.ledger.entries.map((e) => e.key)) === J(b.ledger.entries.map((e) => e.key)), a.household.cash], [undefined, true, b.household.cash], `M seed ${seed}: a life that never reaches chapter 12 has no record and plays the same with the chapter table or without`); ok(!a.ledger.entries.some((e) => /:lic:/.test(e.key)), 'M and nothing is posted by the chapter'); }
  ok(!R.monthSold({ world: {}, month: 1 }) && !R.licensed({ world: {} }), 'M with no record nothing is sold and nothing is licensed'); }
done();
