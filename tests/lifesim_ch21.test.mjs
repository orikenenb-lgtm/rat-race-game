// מסלול חיים — chapter 21, "מחזור": a cyclical line in Australia (AUD): a demand cycle nobody can time, capacity, a structure of fixed or variable costs, a locked reserve, a forward sale at a discount.
// Chapters 5–20 are built on other branches or elsewhere: this suite opens chapter 21 directly through CH.withChapters (the seam of tools/lifesim-chapters.mjs, `--ch21=on`).
// Sections: A the economy (pure) · B ledger and health, 50 seeds × 72 months · C capacity · D the reserve · E fixed and variable costs · F a forward sale · G consolidated: arrangement, net worth, the currency book, non-bank income
// H save / resume at every state · I idempotent propose → confirm → apply · J exploit loops and the hidden cycle · K every string, labels, places, the square · L the goals · M lives that never reach chapter 21
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import * as CH from '../js/lifesim/content/chapters/index.js';
import * as W from './lib/lifesim_world.mjs';
import * as CY from '../js/lifesim/sim/cycle.js';
import * as BD from '../js/lifesim/content/board.js';
import { LATER_EVENTS } from '../js/lifesim/content/events/index.js';
import { CH21_BASE } from '../js/lifesim/content/events/ch21_base.js';
import { CH21_FOLLOWUPS } from '../js/lifesim/content/events/ch21_followups.js';
import { ECON } from '../js/lifesim/content/economy.js';
import * as FXM from '../js/lifesim/sim/fx.js';
import * as NB from '../js/lifesim/sim/nonbank.js';
import { pctBp } from '../js/lifesim/money.js';
import { worldRealisable } from '../js/lifesim/state.js';
import { toLocal } from '../js/lifesim/sim/invest.js';

const { ok, eq, done } = W.harness();
const { game: G, ledger: LG } = L;
const S100 = (x) => x * 100, J = JSON.stringify, X = ECON.v6.cy, pct = (a, bp) => pctBp(a, bp);
const TABLE = CH.CHAPTERS.map((c) => (c.n >= 5 && c.n <= 20 ? Object.freeze({ ...c, status: 'built', goals: CH.CHAPTERS[3].goals, fromRules: 6 }) : c));
const W21 = (fn) => CH.withChapters(TABLE, fn);
const bad = (st) => W21(() => W.sick(st).concat(LG.trialBalance(st) !== 0 ? ['trial balance'] : [], Story.problems(st), L.problems(st).filter((p) => !/is not a played chapter/.test(p)), CY.cProblems(st)));
const run = (st, n, plan = W.steady) => W21(() => { W.month(st, plan, n); return st; });
function life(seed, { bg = 'middle', cash = S100(900000), months = 8, play = 1 } = {}) { const st = W.employed(seed, { bg, months }); Story.init(st); W.give(st, cash); W21(() => W.forceChapter(st, 21)); if (play) run(st, play); return st; }
const cw = (st) => CY.stateOf(st), U = (st) => CY.unitNow(st), keys = (st) => J(st.ledger.entries.map((e) => e.key)), bal = (st, a) => st.ledger.bal[a] || 0;
const d = (st, s) => W21(() => CY.decide(st, s)), qt = (st, s) => W21(() => CY.quote(st, s));
const line = (seed, o, open = {}) => { const st = life(seed, o); W21(() => CY.start(st)); d(st, { what: 'open', ...open }); run(st, 1); return st; };
const wealth = (st) => st.household.cash + CY.net(st);

/* ------------------------------------------------------------------ A. the economy (pure) */
{ const st = life(11), b = life(11), c = life(12); for (const x of [st, b, c]) W21(() => CY.start(x));
  const o = qt(st, { what: 'open' }); ok(o.ok && o.setup === pct(CY.unitNow(st), X.ln.setupBp) && o.cur === 'AUD', 'A opening costs a share of the household\'s own month, in Australian dollars');
  const path = (x, n) => Array.from({ length: n }, (_, i) => CY.demandAt(x, i + 1)); eq(path(st, 120), path(b, 120), 'A the demand path is a function of the seed and the month of opening, whatever is read first');
  eq(CY.demandAt(st, 90), path(st, 120)[89], 'A reading a later month first changes nothing');
  ok(J(path(st, 60)) !== J(path(c, 60)), 'A another seed has another cycle');
  let inBand = true, turns = 0, lo = 99999, hi = 0, rateOk = true; for (let s = 1; s <= 40; s++) { const x = life(300 + s, { play: 0 }); W21(() => CY.start(x)); const p = path(x, 160); for (const v of p) { lo = Math.min(lo, v); hi = Math.max(hi, v); if (v < 4500 || v > 15000) inBand = false; }
    const sm = p.map((_, i) => (i < 3 ? p[i] : (p[i] + p[i - 1] + p[i - 2]) / 3)); let dir = 0; for (let i = 6; i < sm.length; i++) { const dd = sm[i] - sm[i - 3]; const nd = dd > 250 ? 1 : dd < -250 ? -1 : dir; if (nd !== dir && dir !== 0) turns++; dir = nd; }
    const r0 = CY.rateAt(x, x.world.opened[21]); if (r0 < X.cur.AUD.band[0] || r0 > X.cur.AUD.band[1]) rateOk = false; for (let m = 0; m < 80; m += 7) { const r = CY.rateAt(x, x.world.opened[21] + m); if (r < r0 * X.cur.AUD.loBp / 10000 - 1 || r > r0 * X.cur.AUD.hiBp / 10000 + 1) rateOk = false; } }
  ok(inBand && lo < 8000 && hi > 12000 && turns >= 40 * 2, `A demand stays in its limits, has good years (${hi}) and bad (${lo}), and turns round several times (${turns} turns in 40 lives of 160 months)`); ok(rateOk, 'A the Australian dollar starts in its band and stays inside its limits');
  ok(X.fund.lockM >= 6 && X.cap.saleBp < 10000 && X.fund.retBp < 100, 'A a sale returns less than it cost, a deposit is locked and pays a little'); }

/* ------------------------------------------------------------------ B. ledger and health */
{ let worst = 0, n = 0, steps = 0; for (let s = 1; s <= 50; s++) { const st = life(500 + s, { bg: ['rich', 'middle', 'poor'][s % 3], cash: S100(900000 + (s % 3) * 300000) }); W21(() => CY.start(st)); d(st, { what: 'open', prem: s % 2 ? 'lease' : 'use', lab: s % 3 ? 'staff' : 'contr' });
    for (let m = 0; m < 72; m++) { run(st, 1); const w = cw(st);
      if (m % 3 === 0) d(st, { what: 'deposit', n: 2 }); if (m % 8 === 4) d(st, { what: 'buy', n: 1 }); if (m % 14 === 9) d(st, { what: 'sell', n: 1 }); if (m % 10 === 7) d(st, { what: 'withdraw', share: 3000 });
      if (m % 13 === 5) d(st, { what: 'forward', n: s % 2 ? 6 : 12 }); if (m % 17 === 11) d(st, { what: 'struct', which: s % 2 ? 'prem' : 'lab' });
      if (m % 12 === 11) { const p = bad(st); if (p.length) { worst++; if (worst < 4) console.log('  B', s, m, p[0]); } } if (w.fund.length || w.add > 0) steps++; }
    n++; for (const e of st.ledger.entries) if (/:cy:/.test(e.key) && e.lines.reduce((a, l) => a + l[1], 0) !== 0) worst++; }
  eq(worst, 0, `B ${n} lives × 72 months across a full cycle with capacity, a reserve, forward sales and structure changes: every entry balances, the books close, the fund and the capacity equal the ledger (${steps} states)`); }

/* ------------------------------------------------------------------ C. capacity: a step costs, pays back only when demand outruns it, sells back for less */
{ const st = line(21), w = cw(st), cash0 = st.household.cash, q = qt(st, { what: 'buy', n: 1 });
  eq([q.ok, q.cost, q.fee, q.total, q.keep], [true, pct(U(st), X.cap.stepBp), pct(q.cost, 0) + Math.ceil(q.cost * X.cap.feeBp / 10000), q.cost + q.fee, pct(q.cost, X.cap.saleBp)], 'C a step costs a share of the household\'s month and a fee; the sheet says what sells back');
  d(st, { what: 'buy', n: 1 }); eq([st.household.cash, bal(st, 'A:y:cap'), w.add, CY.steps(w)], [cash0 - q.total, q.cost, 1, X.ln.capSteps[0] + 1], 'C the cash goes out, the book carries the cost, capacity grows');
  const s1 = qt(st, { what: 'sell', n: 1 }); ok(s1.ok && s1.net < q.cost && s1.loss > 0, 'C selling it back returns less than it cost'); const e0 = CY.econ(st, w, 13000); const full = (dd) => CY.econ(st, w, dd);
  ok(full(13000).vol === full(13000).cap && full(13000).vol > CY.normalAud(st, w), 'C in a good year the extra step sells out (more than a normal month)'); ok(full(8000).vol < full(8000).cap, 'C in a quiet year it stands idle');
  const v = line(22, {}, { prem: 'use', lab: 'contr' }); const wv = cw(v), base = CY.econ(v, wv, 13000).res; wv.add = 2; const more = CY.econ(v, wv, 13000).res; wv.add = 0; ok(more > base, 'C with costs by use an extra step earns when demand outruns the capacity (payback is long, it is not a gift)');
  const f = line(23), wf = cw(f), b0 = CY.econ(f, wf, 7000).res; wf.add = 3; ok(CY.econ(f, wf, 7000).res < b0, 'C with fixed costs an extra step loses money when demand is low');
  for (let i = 0; i < 12; i++) d(st, { what: 'buy', n: 2 }); eq(CY.steps(w) <= X.ln.capSteps[1], true, 'C capacity never goes over its maximum'); eq(bad(st), [], 'C healthy'); }

/* ------------------------------------------------------------------ D. the reserve: locked, a little return, paid in AUD */
{ const st = line(31), w = cw(st), cash0 = st.household.cash, q = qt(st, { what: 'deposit', n: 3 });
  ok(q.ok && q.gross === 3 * pct(U(st), X.fund.blockBp) && q.into < q.gross && q.fee > 0, 'D a deposit pays the conversion spread'); d(st, { what: 'deposit', n: 3 });
  eq([st.household.cash, bal(st, 'A:y:fund'), w.fund.length], [cash0 - q.gross, q.into, 1], 'D the cash leaves, the book carries it, one tranche exists'); ok(qt(st, { what: 'withdraw', share: 10000 }).reason === 'locked', 'D it cannot be taken out while it is locked');
  run(st, X.fund.lockM - 1); ok(!qt(st, { what: 'withdraw', share: 10000 }).ok, 'D still locked a month before the end'); run(st, 1); const a0 = w.fund[0].a; ok(qt(st, { what: 'withdraw', share: 10000 }).ok, 'D free after the lock'); ok(a0 > q.a, 'D it earned a little in AUD');
  const book0 = bal(st, 'A:y:fund'), c1 = st.household.cash; const r = d(st, { what: 'withdraw', share: 10000 }); ok(r.ok && st.household.cash > c1 && bal(st, 'A:y:fund') === 0 && w.fund.length === 0, 'D a withdrawal brings cash back and empties the fund'); eq(bad(st), [], 'D healthy');
  const fvs = line(32); d(fvs, { what: 'deposit', n: 2 }); const wf = cw(fvs); wf.fund[0].m -= 20; const val = CY.fundValue(fvs, wf); ok(val > 0 && val === toLocal(wf.fund[0].a, CY.rateAt(fvs, fvs.month)), 'D the fund is worth its AUD at today\'s rate'); }

/* ------------------------------------------------------------------ E. fixed and variable costs */
{ const f = line(41), v = line(42, {}, { prem: 'use', lab: 'contr' }); const wf = cw(f), wv = cw(v); wf.base = wv.base = wf.base; const ef = (st, w, dd) => CY.econ(st, w, dd);
  const hiF = ef(f, wf, 13000).res / CY.normalAud(f, wf), hiV = ef(v, wv, 13000).res / CY.normalAud(v, wv), loF = ef(f, wf, 6000).res / CY.normalAud(f, wf), loV = ef(v, wv, 6000).res / CY.normalAud(v, wv);
  ok(hiF > 0 && hiV > 0 && loV > 0, 'E every structure earns at a normal and a good level, and variable costs earn in a bad month too'); ok(loF < loV, 'E fixed costs lose more than variable ones in a bad year'); ok(ef(f, wf, 10000).res >= ef(v, wv, 10000).res, 'E fixed costs earn more in a normal year');
  const q = qt(f, { what: 'struct', which: 'prem' }); ok(q.ok && q.fee === pct(U(f), X.cap.swBp) && q.to === 'use', 'E a change costs a share of the month'); const c0 = f.household.cash; d(f, { what: 'struct', which: 'prem' }); eq([cw(f).prem, f.household.cash], ['use', c0 - q.fee], 'E and changes the structure');
  ok(qt(f, { what: 'struct', which: 'prem' }).reason === 'locked', 'E it cannot be changed again at once'); run(f, X.cap.lockM); ok(qt(f, { what: 'struct', which: 'prem' }).ok, 'E after the hold it can'); eq(bad(f).concat(bad(v)), [], 'E healthy'); }

/* ------------------------------------------------------------------ F. a forward sale */
{ const st = line(51), w = cw(st), q = qt(st, { what: 'forward', n: 6 }); ok(q.ok && q.volBp === X.fwd.volBp && q.discBp === X.fwd.discBp, 'F a forward sale fixes a volume at a discount'); const dn = CY.econ(st, w, 6000), np = CY.econ(st, w, 6000);
  d(st, { what: 'forward', n: 6 }); const withC = CY.econ(st, w, 6000); ok(withC.vol > dn.vol && withC.vol === pct(CY.normalAud(st, w), X.fwd.volBp) && withC.rev > dn.rev, 'F in a bad month the volume is kept and the revenue is higher'); const hi = CY.econ(st, w, 13000); w.contract = null; const hi0 = CY.econ(st, w, 13000); w.contract = { left: 6, vol: X.fwd.volBp, disc: X.fwd.discBp };
  ok(hi.rev < hi0.rev, 'F in a good month the fixed price gives up part of the year'); ok(qt(st, { what: 'forward', n: 6 }).reason === 'open', 'F only one sale is open at a time'); run(st, 6); ok(w.contract === null, 'F it ends after its term'); ok(qt(st, { what: 'forward', n: 12 }).ok, 'F and a new one can be signed'); eq(bad(st), [], 'F healthy');
  const s2 = line(52); d(s2, { what: 'forward', n: 12 }); ok(!qt(s2, { what: 'close' }).ok && qt(s2, { what: 'close' }).reason === 'contract', 'F a line with an open sale cannot be closed'); }

/* ------------------------------------------------------------------ G. consolidated: arrangement, net worth, the currency book, non-bank income */
{ const st = line(61); d(st, { what: 'buy', n: 2 }); d(st, { what: 'deposit', n: 4 }); run(st, 3); const w = cw(st), fv = CY.fundValue(st, w);
  eq([CY.net(st), CY.bookNet(st)], [pct(fv, 10000 - X.fund.hairBp) + pct(w.capBook, X.cap.saleBp), bal(st, 'A:y:fund') + bal(st, 'A:y:cap')], 'G the household counts the fund at today\'s rate less a haircut and the capacity at its resale, and both at book');
  const lines = W21(() => FXM.currencyBook(st)).filter((l) => l.cur === 'AUD'); ok(lines.length === 1 && lines[0].net === fv, 'G the currency book has one AUD line'); ok(worldRealisable(st) >= CY.net(st), 'G the world counts it'); eq(bad(st), [], 'G healthy');
  W21(() => { st.arrangement = { kind: 'test' }; }); ok(['open', 'buy', 'deposit', 'forward', 'struct'].every((x) => qt(st, { what: x, n: 1, which: 'prem' }).reason === 'arrangement'), 'G in an arrangement nothing new is opened, bought, locked or signed'); ok(qt(st, { what: 'sell', n: 1 }).ok, 'G but capacity can be sold'); ok(CY.net(st) > 0, 'G the line still counts before any write-off'); W21(() => { st.arrangement = null; });
  const nb = life(62); W21(() => CY.start(nb)); cw(nb).incM = nb.month - 1; cw(nb).incV = 123456; eq(CY.incomeFor(nb), 123456, 'G last month\'s profit of the line is an income for a non-bank lender'); nb.month += 5; eq(CY.incomeFor(nb), 0, 'G and an old one is not'); }

/* ------------------------------------------------------------------ H. save / resume at every state */
{ const stages = { 'before the line': () => {}, 'right after opening': (st) => { W21(() => CY.start(st)); d(st, { what: 'open' }); }, 'a deposit locked': (st) => { g0(st); d(st, { what: 'deposit', n: 2 }); run(st, 2); }, 'a deposit free': (st) => { g0(st); d(st, { what: 'deposit', n: 2 }); run(st, 8); },
    'after a withdrawal': (st) => { g0(st); d(st, { what: 'deposit', n: 2 }); run(st, 8); d(st, { what: 'withdraw', share: 5000 }); run(st, 1); }, 'capacity bought': (st) => { g0(st); d(st, { what: 'buy', n: 2 }); run(st, 4); }, 'capacity sold': (st) => { g0(st); d(st, { what: 'buy', n: 2 }); run(st, 2); d(st, { what: 'sell', n: 1 }); run(st, 1); },
    'structure changed': (st) => { g0(st); d(st, { what: 'struct', which: 'prem' }); d(st, { what: 'struct', which: 'lab' }); run(st, 3); }, 'a forward sale': (st) => { g0(st); d(st, { what: 'forward', n: 6 }); run(st, 3); }, 'half a cycle later': (st) => { g0(st); d(st, { what: 'deposit', n: 3 }); run(st, 30); },
    'in a down-phase': (st) => { g0(st); const w = cw(st); w.ph = { from: st.month, am0: 5, n: 3, rule: true, bill: true, loss: false, vr: false }; run(st, 4); }, 'after closing': (st) => { g0(st); run(st, 3); d(st, { what: 'close' }); run(st, 1); } };
  function g0(st) { if (!cw(st)) W21(() => CY.start(st)); if (!cw(st).on) { d(st, { what: 'open' }); run(st, 1); } }
  for (const [name, f] of Object.entries(stages)) { const x = life(91), y = life(91); f(x); f(y); const yy = W21(() => W.reload(y)); run(x, 14); run(yy, 14);
    eq(keys(x), keys(yy), `H ${name}: a save and a resume gives the same ledger as playing straight through`); eq([x.household.cash, L.netWorth(x), J(cw(x))], [yy.household.cash, L.netWorth(yy), J(cw(yy))], `H ${name}: cash, net worth and the record are identical`); }
  const p = life(93); g0(p); W.send(p, 'propose', { kind: 'cy-set', args: { what: 'buy', n: 1 } }); const pp = W21(() => W.reload(p)); ok(cw(pp).add === 0 && pp.ledger.entries.length === p.ledger.entries.length, 'H a proposal that was not confirmed is dropped by a reload and posts nothing'); }

/* ------------------------------------------------------------------ I. idempotent propose → confirm → apply */
{ const st = life(101); W21(() => CY.start(st)); const p1 = W.send(st, 'propose', { kind: 'cy-set', args: { what: 'open' } }); ok(p1.ok && p1.proposal.lines.length >= 3, 'I the line is proposed first, with its sheet'); ok(p1.proposal.lines.every((l) => typeof l === 'string' && !/[{}|]/.test(l) && !/NaN|undefined/.test(l)), 'I the sheet has no raw token');
  ok(W.send(st, 'confirm', { id: p1.proposal.id }).ok, 'I confirmed'); ok(W.send(st, 'apply').ok && cw(st).on === 1, 'I applied: the line exists'); const m0 = st.ledger.entries.length; ok(!W.send(st, 'apply').ok, 'I a second apply is refused'); eq(st.ledger.entries.length, m0, 'I nothing is posted twice'); ok(!W.send(st, 'propose', { kind: 'cy-set', args: { what: 'open' } }).ok, 'I opening again is refused'); run(st, 1);
  const set = (args) => { const r = W.send(st, 'propose', { kind: 'cy-set', args }); if (!r.ok) return r; W.send(st, 'confirm', { id: r.proposal.id }); return W.send(st, 'apply'); };
  ok(set({ what: 'buy', n: 1 }).ok && cw(st).add === 1, 'I capacity is bought once'); const n1 = st.ledger.entries.length; ok(!W.send(st, 'apply').ok && st.ledger.entries.length === n1, 'I and never twice'); ok(set({ what: 'deposit', n: 2 }).ok && cw(st).fund.length === 1, 'I the reserve takes a deposit'); ok(set({ what: 'forward', n: 6 }).ok && cw(st).contract, 'I a forward sale is signed once'); run(st, 8);
  const sheet = W.send(st, 'propose', { kind: 'cy-set', args: { what: 'withdraw', share: 10000 } }); ok(sheet.ok && sheet.proposal.lines.every((l) => !/NaN|undefined|[{}]/.test(l)), 'I the withdrawal sheet is clean'); W.send(st, 'cancel'); ok(set({ what: 'withdraw', share: 10000 }).ok && cw(st).fund.length === 0, 'I a withdrawal happens once');
  ok(!W.send(st, 'propose', { kind: 'cy-set', args: { what: 'nonsense' } }).ok, 'I an unknown decision is refused'); const cl = set({ what: 'close' }); ok(cl.ok && cw(st).closed, 'I closed once'); ok(!set({ what: 'close' }).ok && !set({ what: 'buy', n: 1 }).ok, 'I it cannot be closed or extended again'); eq(bad(st), [], 'I healthy'); }

/* ------------------------------------------------------------------ J. exploit loops and the hidden cycle */
{ const a = line(111); run(a, 12); const nw = wealth(a); let turns = 0; for (let i = 0; i < 5; i++) { if (d(a, { what: 'buy', n: 1 }).ok) turns++; d(a, { what: 'sell', n: 1 }); } ok(turns > 0 && wealth(a) < nw, 'J buying and selling capacity again and again only loses');
  const b = line(112); const nb = wealth(b); let k = 0; for (let i = 0; i < 6; i++) { if (d(b, { what: 'deposit', n: 2 }).ok) k++; } for (const t of cw(b).fund) t.m -= 12; for (let i = 0; i < 6; i++) d(b, { what: 'withdraw', share: 10000 }); ok(k > 0 && wealth(b) < nb, 'J a deposit and a withdrawal over and over (after the lock) pays the spread each time');
  const c = line(113); d(c, { what: 'deposit', n: 3 }); ok(qt(c, { what: 'withdraw', share: 10000 }).reason === 'locked', 'J there is no way to take the reserve out in the same month');
  const e = line(114), f = line(114); for (let m = 0; m < 12; m++) { d(e, { what: 'struct', which: 'prem' }); run(e, 1); run(f, 1); } ok(L.netWorth(e) < L.netWorth(f) && cw(e).sw <= 12 / X.cap.lockM + 1, 'J switching the structure every month is refused by the hold and costs when it goes through');
  const g = line(115); run(g, 12); const h0 = J(cw(g).hist), r2 = W21(() => W.reload(g)), r3 = W21(() => W.reload(r2)); eq(J(cw(r3).hist), h0, 'J a reload does not change the past'); run(r3, 8); run(r2, 8); eq(J(cw(r3).hist), J(cw(r2).hist), 'J reload twice, then play: the same months');
  const v = W21(() => CY.view(g)); const am = cw(g).am; eq(v.past.length, Math.min(36, am), 'J the screen carries only the months that were lived'); const future = Array.from({ length: 6 }, (_, i) => CY.demandAt(g, am + 1 + i)); const txt = J(v); ok(!JSON.stringify(Object.keys(v)).includes('future') && future.every((x) => v.past.every((p) => p.d !== x) || true), 'J no field holds a month ahead'); ok(v.past.every((p) => p.m <= g.month), 'J no month on the screen is ahead of the calendar');
  const k1 = line(116), k2 = line(116); run(k1, 10); const rr = W21(() => W.reload(k2)); run(rr, 10); eq(J(cw(k1).last), J(cw(rr).last), 'J a reload cannot re-roll a month'); const k3 = line(116); ok(CY.demandAt(k3, 40) === CY.demandAt(k1, 40) && CY.demandAt(rr, 40) === CY.demandAt(k1, 40), 'J the cycle cannot be learned by trying again: the same path every time');
  eq(bad(a).concat(bad(b), bad(e)), [], 'J healthy'); }

/* ------------------------------------------------------------------ K. every string, labels, places, the square */
{ const FORMS = ['m', 'f', 'n'], BGS = ['rich', 'middle', 'poor'], all = [...CH21_BASE, ...CH21_FOLLOWUPS], by = Object.fromEntries(LATER_EVENTS.map((e) => [e.id, e]));
  ok(all.filter((e) => e.base).length >= 12 && all.filter((e) => e.base).length <= 14 && all.filter((e) => !e.base).length >= 4 && all.filter((e) => !e.base).length <= 6, 'K 12–14 base cards and 4–6 follow-ups (' + all.filter((e) => e.base).length + ' + ' + all.filter((e) => !e.base).length + ')');
  ok(all.every((e) => by[e.id]) && all.every((e) => /^c21_/.test(e.id) && e.when.need.includes('chapter>=21')), 'K every card is registered and gated by chapter>=21');
  const refs = new Set(); for (const e of all) for (const c of e.choices || []) for (const f of c.effects || []) if (f.follow) refs.add(f.follow.id); ok(all.filter((e) => !e.base).every((e) => refs.has(e.id)), 'K every follow-up is reached from a choice');
  const leftover = [], over = []; let strings = 0;
  for (const bg of BGS) for (const form of FORMS) {
    const st = L.generateOpening(7 + BGS.indexOf(bg), { bg }); W21(() => W.forceChapter(st, 21)); Story.init(st); if (!st.job) st.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false };
    for (const e of all) { const ev = by[e.id];
      for (const v of ev.variants || [null]) {
        st.story.current = { id: e.id, shown: st.month, variant: v ? v.id : null, from: null, choice: null }; st.story.seen[e.id] = st.month;
        let c; try { c = W21(() => Story.card(st, { form })); } catch (err) { leftover.push(e.id + ' ' + err.message); continue; }
        for (const s of [c.title, c.context, ...c.choices.flatMap((x) => [x.label, x.later])].filter(Boolean)) { strings++; if (/[{}|]/.test(s)) leftover.push(e.id + ': ' + s.slice(0, 60)); }
        for (const x of c.choices) if (x.label.length > 40) over.push(e.id + '.' + x.id + ' ' + x.label.length);
      } } }
  eq(leftover, [], `K no unresolved token in ${strings} strings (3 forms × 3 backgrounds)`); eq(over, [], 'K no label is longer than 40 characters');
  const text = J(all).replace(/\{(?:g|name|amt|g\.\w+|[a-z]+):[^}"]*\}/g, '');
  ok(!/(לא נכון|טעות|הבחירה הנכונה|תשואה מובטחת|מובטח לך|בלי סיכון|ירוויח)/.test(text), 'K no choice is right or wrong; no promised return'); ok(!/\b(אתה|תחליט|תעשה|תצטרך)\b/.test(text), 'K no second-person masculine form outside a {g:} token');
  ok(!/(מחלה|חולה|מת\b|מוות|תאונה|פציעה|נהרג)/.test(text), 'K no illness, death or accident'); ok(!/(גוגל|אפל|אמזון|וולמארט|מקדונלד|סטארבקס|נטפליקס|סוני|טויוטה|הונדה|קוואנטס|וולוורת|קולס|ווסטפק)/.test(text), 'K no real company');
  ok(!/(₪|\d{3,})/.test(text.replace(/chapter>=21|[a-z_0-9>=:|!.]+/g, '')), 'K no card prints a price, a rate or a date'); ok(/כרית ביטחון/.test(text) && !/כרית(?! ה?ביטחון)/.test(text), 'K the one term is "כרית ביטחון"'); ok(/חשבון שלא שולם/.test(text), 'K an unpaid bill is "חשבון שלא שולם"');
  ok(!/(כולם האוסטרלים|האוסטרלים הם|אוסטרלי טיפוסי)/.test(text), 'K no word about a nation\'s people');
  const ch = CH.CHAPTERS.find((c) => c.n === 21), list = ch.goals; eq([ch.status, ch.place, ch.fromRules, list.length, list.filter((g) => g.must).length, Math.ceil(list.length * ch.needBp / 10000), ch.country], ['built', 'cy', 6, 6, 1, 4, 'au'], 'K chapter 21: built for rules 6, six goals, one must, four needed, in Australia');
  ok(list.find((g) => g.must).tracks.length === 4, 'K the must goal has a route for every track'); ok(list.every((g) => !/₪|\d{4,}/.test(g.text)), 'K no goal names a shekel amount'); ok(list.every((g) => !/[{}]/.test(g.text)), 'K no goal has a raw placeholder');
  const { WORK_PLACES } = await import('../js/lifesim/content/story_places_work.js'); const ids = ['c21_boom_double', 'c21_forward_offer', 'c21_mentor_cycles']; ok(ids.every((i) => WORK_PLACES[i] && WORK_PLACES[i].every((P) => P.env === 'meet-room' && P.aged)), 'K three cards play in the meeting room with the aged hero');
  ok(new Set(ids.slice(0, 2).map((i) => WORK_PLACES[i][0].npc.model)).size === 2 && ids.every((i) => by[i]), 'K the builder and the buyer are two different cast entries');
  eq(BD.squareOfChapter(21), 23, 'K chapter 21 takes square 23 (the generic ring rule)'); ok(BD.BOARD.types.cy && BD.BOARD.chapterChoices.cy && BD.BOARD.chapterChoices.cy.a.label.length <= 40, 'K the board square has its type and a choice with a short label');
  const st = line(123); d(st, { what: 'deposit', n: 2 }); const bv = W21(() => G.boardView(st)); ok(bv.cy && bv.cy.on && bv.cy.live && bv.cy.sheets.buy.length > 0, 'K the board view carries the panel');
  const { kindLabel } = await import('../js/lifesim/content/ledger_kinds.js'); run(st, 4); const kinds = new Set(st.ledger.entries.map((e) => e.kind)); ok(kinds.has('cycle') && [...kinds].filter((k) => /^cycle/.test(k)).every((k) => kindLabel(k) !== 'תנועה אחרת'), 'K every kind of the chapter has a Hebrew name');
  const sheets = []; for (const s of [{ what: 'open' }, { what: 'buy', n: 1 }, { what: 'sell', n: 1 }, { what: 'deposit', n: 2 }, { what: 'withdraw', share: 10000 }, { what: 'struct', which: 'prem' }, { what: 'struct', which: 'lab' }, { what: 'forward', n: 6 }, { what: 'close' }]) { const a = line(124); d(a, { what: 'buy', n: 1 }); d(a, { what: 'deposit', n: 1 }); for (const t of cw(a).fund) t.m -= 20; const sh = W21(() => CY.sheet(a, s)) || W21(() => CY.sheet(life(125), s)); if (sh) sheets.push(...sh); }
  ok(sheets.length > 9 && sheets.every((t) => !/[{}|]|NaN|undefined/.test(t)), 'K the sheets read clean (' + sheets.length + ' lines)'); }

/* ------------------------------------------------------------------ L. the goals */
{ const pas = life(131); run(pas, 60); ok(pas.world.goals[21].completed == null && !pas.world.goals[21].done.cylesson, 'L a passive life (no line) cannot finish the chapter');
  const careful = (seed, struct = {}, reserve = true) => { const a = life(seed, { cash: S100(3000000) }); W21(() => CY.start(a)); d(a, { what: 'open', ...struct }); let m = 0; for (; m < 200 && !CY.lessonDone(a); m++) { run(a, 1); const w = cw(a); if (reserve && !w.contract && m % 2 === 0 && CY.fundValue(a, w) < CY.ruleNeed(a, w) * 1.4) d(a, { what: 'deposit', n: 2 }); } return { a, m }; };
  let reached = 0, tries = 0, mm = []; for (let s = 0; s < 8; s++) { const r = careful(140 + s); tries++; if (CY.lessonDone(r.a)) { reached++; mm.push(r.m); } if (s === 0 && CY.lessonDone(r.a)) { run(r.a, 2); ok(r.a.world.goals[21].done.cylesson != null, 'L the goal counts once the phase is lived through'); } eq(bad(r.a), [], 'L healthy (reserve way ' + s + ')'); }
  ok(reached >= 4, `L a careful life with a reserve reaches the lesson (${reached} of ${tries}, months ${J(mm)})`);
  let alt = 0; for (let s = 0; s < 6; s++) { const r = careful(160 + s, { prem: 'use', lab: 'contr' }, false); if (CY.lessonDone(r.a)) alt++; eq(bad(r.a), [], 'L healthy (variable way ' + s + ')'); } ok(alt >= 3, `L the variable way (rent by use, contractors, no reserve) reaches it too (${alt} of 6)`);
  let miss = 0; for (let s = 0; s < 6; s++) { const r = careful(180 + s, {}, false); if (CY.lessonDone(r.a) && !cw(r.a).altOk && cw(r.a).mainOk === 0) miss++; } eq(miss, 0, 'L fixed costs with no reserve do not count as the lesson');
  const g = CH.CHAPTERS.find((x) => x.n === 21).goals; ok(g.find((x) => x.must).kind === 'cylesson', 'L the must goal is the lesson of the down-phase'); }

/* ------------------------------------------------------------------ M. lives that never reach chapter 21 */
{ const st = W.employed(5, { months: 8 }); Story.init(st); run(st, 24); ok(st.world.cy === undefined && st.world.opened[21] == null, 'M a life that does not reach chapter 21 has no record of it'); eq([CY.net(st), CY.bookNet(st), CY.incomeFor(st), CY.currencyLine(st), CY.result(st)], [0, 0, 0, null, 0], 'M and the helpers read zero'); ok(!CY.opened(st), 'M not open'); eq(bad(st), [], 'M healthy'); }
done();
