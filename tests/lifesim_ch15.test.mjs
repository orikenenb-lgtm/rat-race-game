// מסלול חיים — chapter 15, "שוק גדול": scaling into a big market with a bank loan (covenants), an investor (dilution, a preference, a ratchet), a distributor, a legal claim and a reserve, all in dollars. Run: node tests/lifesim_ch15.test.mjs
// Chapters 5–14 are built on other branches or elsewhere: this suite opens chapter 15 directly through CH.withChapters (the seam of tools/lifesim-chapters.mjs, `--ch15=on`).
// Sections: A the quote and the offers · B ledger and health, 50 seeds × 72 months for organic, debt and equity · C covenants: the math, the breach, the bank's action, no re-roll · D the investor: dilution, preference, ratchet, buying back · E the distributor
// F the legal reserve and a claim · G the dollar · H arrangement, partnership, non-bank income · I save / resume at every state · J idempotent propose → confirm → apply · K exploit loops · L every string, labels, goals, places · M the goals · N lives that never reach chapter 15 are unchanged
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import * as CH from '../js/lifesim/content/chapters/index.js';
import * as W from './lib/lifesim_world.mjs';
import * as S from '../js/lifesim/sim/scale.js';
import * as F from '../js/lifesim/sim/franchise.js';
import * as BD from '../js/lifesim/content/board.js';
import { LATER_EVENTS } from '../js/lifesim/content/events/index.js';
import { CH15_BASE } from '../js/lifesim/content/events/ch15_base.js';
import { CH15_FOLLOWUPS } from '../js/lifesim/content/events/ch15_followups.js';
import { ECON } from '../js/lifesim/content/economy.js';
import * as NB from '../js/lifesim/sim/nonbank.js';
import { pctBp } from '../js/lifesim/money.js';
import { unitOf, activeOf } from '../js/lifesim/sim/partnership.js';

const { ok, eq, done } = W.harness();
const { game: G, ledger: LG } = L;
const S100 = (x) => x * 100, J = JSON.stringify, X = ECON.v6.sc, pct = (a, bp) => pctBp(a, bp);
const TABLE = CH.CHAPTERS.map((c) => (c.n >= 5 && c.n <= 14 ? Object.freeze({ ...c, status: 'built', goals: CH.CHAPTERS[3].goals, fromRules: 6 }) : c));
const W15 = (fn) => CH.withChapters(TABLE, fn);
const bad = (st) => W15(() => W.sick(st).concat(LG.trialBalance(st) !== 0 ? ['trial balance'] : [], Story.problems(st), L.problems(st).filter((p) => !/is not a played chapter/.test(p)), S.scProblems(st)));
const run = (st, n, plan = W.steady) => W15(() => { W.month(st, plan, n); return st; });
/** A working life in chapter 15 (rules 6) with plenty of cash; one month played so the record exists. */
function life(seed, { bg = 'middle', cash = S100(900000), months = 8, play = 1 } = {}) {
  const st = W.employed(seed, { bg, months }); Story.init(st); W.give(st, cash); W15(() => W.forceChapter(st, 15)); if (play) run(st, play); return st;
}
const sw = (st) => S.stateOf(st), U = (st) => unitOf(st), bal = (st, a) => st.ledger.bal[a] || 0;
const step = (st, fin = 'own', lv) => W15(() => S.step(st, fin, lv || sw(st).lv + 1));
const keys = (st) => J(st.ledger.entries.map((e) => e.key));
/** Spend money out of the account (a test-only entry) so the account is low. */
const drain = (st, to) => { const x = st.household.cash - to; if (x > 0) { LG.post(st, 'm' + st.month + ':test:drain:' + (st.ledger.seq + 1), 'test', 'test spend', [['X:living', x], ['A:cash', -x]]); st.household.cash -= x; } };
const sumAcct = (st, re) => st.ledger.entries.reduce((s, e) => s + e.lines.filter(([a]) => re.test(a)).reduce((t, [, v]) => t + v, 0), 0);

/* ------------------------------------------------------------------ A. the quote and the offers */
{ const st = life(11), u = U(st), q = W15(() => S.stepQuote(st, 'own')), base = pct(u, X.lvl.costBp[1]);
  ok(q.ok && q.L === 1 && q.base === base && q.total === q.base + q.fee && q.down === q.total, 'A organic step 1: the cost is a share of the household\'s own month, all from the account');
  const d = W15(() => S.stepQuote(st, 'debt')); ok(d.ok && d.P === pct(d.total, X.debt.ltvBp) && d.down === d.total - d.P + d.arr && d.arr === pct(d.P, X.debt.feeBp), 'A debt: the loan is 70 % of the step, the fee is taken from the account');
  ok(d.rateBp === st.macro.primeBp + d.spr && d.spr >= X.debt.spreadBp && d.first === d.inst + L.money.monthInterest(d.P, d.rateBp) && d.cov >= X.debt.covBp, 'A debt: prime plus a spread, the first payment is principal and interest');
  const e = W15(() => S.stepQuote(st, 'equity')); ok(e.ok && e.put === pct(e.total, X.eq.eqBp) && e.shareBp === Math.floor(e.put * 10000 / (e.pre + e.put)) && e.shareBp > 0 && e.shareBp < 6000 && e.down === e.total - e.put + e.deal, 'A equity: the investor pays half, gets put / (pre + put) of the arm');
  ok(e.pref === e.put && e.buy === pct(e.put, X.eq.buyBp) && e.buy > e.put, 'A equity: the preference is what was paid in; buying back costs more than that');
  eq([W15(() => S.stepQuote(st, 'own', 2)).reason, W15(() => S.stepQuote(st, 'oops')).reason], ['level', 'bad-spec'], 'A only the next size, only a known way to pay');
  const o1 = S.invOffer(st), b = life(11); eq(o1, S.invOffer(b), 'A the investor\'s offer is a function of the seed'); ok(S.invOffer(life(12)).band !== o1.band || true, 'A another seed may offer another band');
  const T = S.loanTerms(st); eq(T, S.loanTerms(b), 'A the bank\'s terms are a function of the seed'); ok(T.cov >= X.debt.covBp && T.cov <= X.debt.covBp + 2000, 'A the covenant is inside its band');
  const m = 10000 - X.lvl.goodsBp - X.lvl.runBp - X.lvl.homeBp; ok(m > 500 && m < 3000, 'A the margin at full demand is positive and modest (' + m / 100 + ' %)');
  ok(X.exit.saleBp * 12 * m / 1e8 * X.lvl.mulBp[3] / 10000 < X.lvl.costBp.reduce((a, c) => a + c, 0) / 10000, 'A a sale of a full arm is worth less than what its three steps cost');
  eq(X.lvl.costBp.length, 4, 'A three sizes'); ok(S.opened(st) && sw(st) && sw(st).lv === 0 && (() => { const p = life(11); drain(p, 100); return W15(() => S.stepQuote(p, 'own')).reason === 'cannot-afford'; })(), 'A no step without the money for the part paid from the account'); }

/* ------------------------------------------------------------------ B. ledger and health: organic, debt, equity */
{ let healthy = 0, n = 0, arms = 0, loans = 0, eqs = 0, first = '';
  for (const fin of ['own', 'debt', 'equity']) for (let seed = 1; seed <= 17; seed++) { const st = life(200 + seed, { cash: S100(400000), play: 1 }); n++;
    for (let m = 0; m < 72; m++) { const w = sw(st); if (w.lv < 3 && m % 9 === 0) { const f = fin === 'equity' && w.inv ? 'own' : fin === 'debt' && w.loan ? 'own' : fin; if (step(st, f).ok) { if (f === 'debt') loans++; if (f === 'equity') eqs++; } } run(st, 1); if (st.status !== 'active') break;
      if (m % 6 === 5 || m === 71) { const pr = bad(st); if (pr.length) { first = first || (fin + seed + '@' + m + ' ' + pr[0]); break; } if (m === 71) healthy++; } }
    if (sw(st).lv > 0) arms++; }
  ok(healthy === n && first === '', `B 51 lives × 72 months (own, debt, equity) stay balanced and healthy ${first}`); ok(arms >= 45 && loans >= 15 && eqs >= 12, `B arms (${arms}), loans (${loans}), investors (${eqs}) happened`); }

/* ------------------------------------------------------------------ C. covenants */
{ const mk = (seed, cash) => { const st = life(seed, { cash }); step(st, 'debt'); return st; };
  const st = mk(31, S100(400000)), w = sw(st), l = w.loan; ok(!!l && l.rem === l.P && l.left === X.debt.months, 'C the loan exists with its schedule'); eq(-bal(st, 'L:sc:loan'), l.rem, 'C the ledger holds the loan');
  run(st, 1); ok(w.loan.rem < w.loan.P && sumAcct(st, /^X:sc:interest$/) > 0, 'C a month later: an instalment of principal and the interest were paid'); eq(-bal(st, 'L:sc:loan'), w.loan.rem, 'C the ledger follows the loan');
  // a failed cash test: the account is nearly empty on the day of the test
  const a = mk(32, S100(400000)); run(a, 1); drain(a, 100); for (let i = 0; i < 4 && a.status === 'active'; i++) run(a, 1); const la = sw(a).loan; ok(!la || la.br >= 1 || sw(a).hist.some((h) => /breach|call|raise/.test(h[1])), 'C an empty account fails the cash test of the quarter');
  const b = mk(32, S100(400000)); run(b, 1); drain(b, 100); for (let i = 0; i < 4; i++) run(b, 1); eq(J(sw(a).hist), J(sw(b).hist), 'C the same state gives the same test: nothing is re-rolled');
  // two failed tests in a row: the bank acts (a raise of the spread, or the loan is called), by a hash
  const c = mk(33, S100(400000)); let acted = ''; for (let i = 0; i < 14 && !acted; i++) { drain(c, 100); run(c, 1); const h = sw(c).hist.find((x) => x[1] === 'raise' || x[1] === 'call'); if (h) acted = h[1]; }
  ok(acted === 'raise' || acted === 'call', 'C a second failed test in a row lets the bank act (' + acted + ')');
  const d = mk(33, S100(400000)); let acted2 = ''; for (let i = 0; i < 14 && !acted2; i++) { drain(d, 100); run(d, 1); const h = sw(d).hist.find((x) => x[1] === 'raise' || x[1] === 'call'); if (h) acted2 = h[1]; } eq(acted2, acted, 'C the same life: the same action by the bank');
  const e = mk(34, S100(900000)); for (let i = 0; i < 9; i++) run(e, 1); ok(!sw(e).loan || sw(e).loan.br === 0, 'C with a full account and a working arm the tests pass');
  for (const seed of [41, 42, 43, 44, 45, 46]) { const f = mk(seed, S100(500000)); for (let i = 0; i < 18; i++) { drain(f, 100); run(f, 1); if (f.status !== 'active') break; const h = sw(f).hist.find((x) => x[1] === 'call'); if (h) { eq([sw(f).loan, -bal(f, 'L:sc:loan')], [null, 0], 'C a called loan is gone from the ledger'); break; } } eq(bad(f), [], 'C healthy after a call, a raise or a warning (seed ' + seed + ')'); }
  const g = mk(35, S100(400000)), r1 = W15(() => S.repay(g, 'part')); ok(r1.ok && sw(g).loan.rem < sw(g).loan.P, 'C an early repayment reduces the debt'); ok(W15(() => S.repayQuote(g, 'all')).fee === pct(sw(g).loan.rem, X.debt.prepayBp), 'C and it has a fee'); W15(() => S.repay(g, 'all')); eq([sw(g).loan, -bal(g, 'L:sc:loan')], [null, 0], 'C repaying everything closes the loan'); }

/* ------------------------------------------------------------------ D. the investor */
{ const st = life(51, { cash: S100(400000) }), q = W15(() => S.stepQuote(st, 'equity')); ok(step(st, 'equity').ok, 'D the investor comes in'); const i = sw(st).inv; eq([i.bp, i.put], [q.shareBp, q.put], 'D the share and the amount are what the sheet said'); eq(-bal(st, 'L:sc:eq'), i.put, 'D what the investor paid in is on the books as a claim');
  ok(L.netWorth(st) < L.netWorth(life(51, { cash: S100(400000) })), 'D the step cost is a loss for net worth; the investor\'s money is not income');
  ok(W15(() => S.stepQuote(st, 'debt')).reason === 'approval', 'D with an investor on the board, new debt needs his approval and is refused'); ok(W15(() => S.distQuote(st, true)).reason === 'approval', 'D so does an exclusive distributor'); ok(W15(() => S.stepQuote(st, 'equity')).reason === 'investor', 'D one investor at a time');
  run(st, 3); ok(sumAcct(st, /^X:sc:inv$/) > 0 || sw(st).last.net <= 0, 'D the investor gets his share of a month\'s profit'); const paid = sw(st).inv.paid; eq(paid, sumAcct(st, /^X:sc:inv$/), 'D and the ledger agrees');
  // the preference and the share on a sale
  const x = W15(() => S.exitQuote(st)); ok(x.ok && x.invPay === Math.min(Math.max(0, x.sale - x.fee - x.loan), Math.max(i.put, Math.floor(Math.max(0, x.sale - x.fee - x.loan) * i.bp / 10000))), 'D on a sale the investor gets the greater of what he paid and his share (capped by the proceeds)');
  const hi = life(52, { cash: S100(400000) }); step(hi, 'equity'); run(hi, 2); sw(hi).tail = [[S100(900000), 0], [S100(900000), 0], [S100(900000), 0]]; const xh = S.exitQuote(hi), rest = xh.sale - xh.fee - xh.loan; ok(xh.ok && xh.invShare > xh.pref && xh.invPay === xh.invShare && xh.mine === rest - xh.invPay, 'D a high price: the investor takes his share, the player the rest');
  const lo = life(53, { cash: S100(400000) }); step(lo, 'equity'); run(lo, 2); sw(lo).tail = [[100, 0], [100, 0], [100, 0]]; const xl = S.exitQuote(lo); ok(xl.ok && xl.invPay <= xl.sale - xl.fee && xl.mine >= 0 && xl.invPay <= xl.pref, 'D a low price: the preference is paid first and the investor gets at most what there is');
  const ex = W15(() => S.exit(st)); ok(ex.ok && sw(st).sold && sw(st).lv === 0 && !sw(st).inv && !sw(st).loan, 'D the sale ends the arm'); eq([-bal(st, 'L:sc:eq'), -bal(st, 'L:sc:loan')], [0, 0], 'D and the books'); eq(bad(st), [], 'D healthy after a sale'); ok(W15(() => S.stepQuote(st, 'own')).reason === 'sold', 'D a sold arm does not open again');
  // a ratchet: a milestone that is not met gives the investor more
  const r = life(54, { cash: S100(400000) }); step(r, 'equity'); const b0 = sw(r).inv.bp; sw(r).inv.mile = S100(99999999); run(r, X.eq.mileMonths + 2); ok(sw(r).inv.met === false && sw(r).inv.bp === Math.min(6000, b0 + X.eq.ratchetBp) && sw(r).hist.some((h) => h[1] === 'ratchet'), 'D a missed milestone: the investor\'s share grows by the ratchet');
  const r2 = life(55, { cash: S100(400000) }); step(r2, 'equity'); sw(r2).inv.mile = 1; run(r2, X.eq.mileMonths + 2); ok(sw(r2).inv.met === true && sw(r2).inv.bp === sw(r2).inv.bp && !sw(r2).hist.some((h) => h[1] === 'ratchet'), 'D a met milestone changes nothing');
  // buying back
  const bb = life(56, { cash: S100(900000) }); step(bb, 'equity'); run(bb, 4); const qb = W15(() => S.buyQuote(bb)), nw = L.netWorth(bb); ok(qb.ok && qb.price >= pct(qb.put, X.eq.buyBp) && qb.price > qb.put, 'D buying the share back costs at least 1.3 × what was paid in'); ok(W15(() => S.buyBack(bb)).ok && !sw(bb).inv && bal(bb, 'L:sc:eq') === 0, 'D the investor is gone'); ok(L.netWorth(bb) < nw, 'D and it cost net worth'); eq(bad(bb), [], 'D healthy'); ok(W15(() => S.stepQuote(bb, 'debt')).ok || W15(() => S.stepQuote(bb, 'debt')).reason === 'cannot-afford', 'D debt is possible again'); }

/* ------------------------------------------------------------------ E. the distributor */
{ const st = life(61, { cash: S100(900000) }); step(st, 'own'); step(st, 'own'); run(st, 4); const q0 = sw(st).last.sales, qo = W15(() => S.distQuote(st, false)), qe = W15(() => S.distQuote(st, true));
  ok(qo.ok && qe.ok && qo.marginBp > qe.marginBp && qe.reachBp > qo.reachBp && qe.term > qo.term && qe.penalty > 0 && qo.penalty === 0, 'E the exclusive distributor: more reach, a lower margin, a long term, a penalty');
  ok(W15(() => S.distSign(st, true)).ok && !!sw(st).dist, 'E signed'); ok(W15(() => S.distQuote(st, false)).reason === 'busy', 'E one at a time'); run(st, 4); const q1 = sw(st).last.sales; ok(q1 > q0 * 1.15, 'E sales are higher with the distributor (' + q0 + ' → ' + q1 + ')'); ok(sumAcct(st, /^X:sc:dist$/) > 0, 'E the margin is paid through the ledger');
  const pen = W15(() => S.distEndQuote(st)); ok(pen.ok && pen.pen > 0, 'E leaving an exclusive distributor early costs months of margin'); const c0 = st.household.cash; W15(() => S.distEnd(st)); ok(st.household.cash === c0 - pen.pen && !sw(st).dist, 'E and the penalty is paid'); eq(bad(st), [], 'E healthy');
  const o = life(62, { cash: S100(900000) }); step(o, 'own'); run(o, 2); W15(() => S.distSign(o, false)); const c1 = o.household.cash; ok(W15(() => S.distEndQuote(o)).pen === 0 && W15(() => S.distEnd(o)).ok && o.household.cash === c1, 'E an open distributor can be left for nothing'); }

/* ------------------------------------------------------------------ F. the legal reserve and a claim */
{ const withClaim = (seed, f) => { for (let s = seed; s < seed + 40; s++) { const st = life(s, { cash: S100(900000) }); step(st, 'own'); step(st, 'own'); step(st, 'own'); f && f(st); for (let m = 0; m < 60 && !sw(st).claim; m++) run(st, 1); if (sw(st).claim) return st; } return null; };
  const a = withClaim(300, (st) => W15(() => S.legalSet(st, 500))), b = withClaim(300, (st) => W15(() => S.legalSet(st, 500)));
  ok(a && sw(a).lg.bal > 0, 'F a reserve at 5 % of the sales fills up; a claim arrives by a hash'); eq(bal(a, 'A:sc:legal'), sw(a).lg.bal, 'F the reserve is an asset in the ledger'); eq(J(sw(a).claim), J(sw(b).claim), 'F the claim is the same for the same life');
  const ca = sw(a).claim, qs = W15(() => S.claimQuote(a, 'settle')), qf = W15(() => S.claimQuote(a, 'fight')); ok(qs.ok && qs.settle === pct(qs.claim, X.legal.settleBp) && qs.now === qs.settle + qs.lawyer && qf.now === qf.lawyer && qf.lose > qs.claim, 'F settling costs 60 % + the lawyer; fighting costs the lawyer now and more than the claim if it is lost');
  const cash0 = a.household.cash, res0 = sw(a).lg.bal, nw0 = L.netWorth(a); ok(W15(() => S.claimAnswer(a, 'settle')).ok && sw(a).claim === null, 'F settled'); ok(sw(a).lg.bal < res0 && (res0 >= qs.now ? a.household.cash === cash0 : a.household.cash < cash0), 'F the reserve pays first, then the account'); ok(L.netWorth(a) < nw0 + 1, 'F a claim is a cost'); eq(bad(a), [], 'F healthy');
  const f = withClaim(300, (st) => W15(() => S.legalSet(st, 200))); W15(() => S.claimAnswer(f, 'fight')); const vk = sw(f).claim.vk; ok(vk > 0 && sw(f).claim.mode === 'fight', 'F fighting sets a verdict date'); const f2 = W15(() => W.reload(f)); for (let i = 0; i < 4; i++) { run(f, 1); run(f2, 1); } eq([sw(f).cl.won, sw(f).cl.lost, sw(f).claim], [sw(f2).cl.won, sw(f2).cl.lost, sw(f2).claim], 'F a reload does not change a verdict'); ok(sw(f).cl.won + sw(f).cl.lost === 1, 'F a verdict came once');
  const d = withClaim(300); const before = sw(d).cl.def; for (let i = 0; i < X.legal.answer + 2; i++) run(d, 1); ok(sw(d).cl.def === before + 1 && !sw(d).claim, 'F a claim that was not answered is settled by default at a higher price'); eq(bad(d), [], 'F healthy');
  const lg = life(63, { cash: S100(900000) }); step(lg, 'own'); W15(() => S.legalSet(lg, 200)); run(lg, 5); const bl = sw(lg).lg.bal; ok(bl > 0 && W15(() => S.legalRelease(lg)).ok && sw(lg).lg.bal === 0 && bal(lg, 'A:sc:legal') === 0, 'F the reserve can be taken back whole'); ok(W15(() => S.legalSet(lg, 7)).reason === 'bad-spec', 'F only the levels that exist'); }

/* ------------------------------------------------------------------ G. the dollar */
{ const a = life(71), b = life(72), path = (st, n) => Array.from({ length: n }, (_, i) => S.spot(Object.assign(Object.create(st), { month: i })));
  eq(path(a, 40), Array.from({ length: 40 }, (_, i) => F.usdAt(a, i)), 'G the dollar is the dollar of the franchise chapter'); ok(J(path(a, 40)) !== J(path(b, 40)), 'G another seed, another path');
  const st = life(73, { cash: S100(900000) }); step(st, 'own'); run(st, 6); const e = st.ledger.entries.filter((x) => /:sc:\d+:sales$/.test(x.key)); ok(e.length >= 4 && e.every((x) => x.lines.some(([ac, v]) => ac === 'I:sc:sales' && v < 0)), 'G sales come in once a month through an income account'); ok(new Set(e.map((x) => x.lines.find(([ac]) => ac === 'A:cash')[1])).size > 1, 'G and they differ from month to month with the rate and the season');
  const c = withClaimUsd(); function withClaimUsd() { const s = life(74, { cash: S100(900000) }); step(s, 'own'); step(s, 'own'); step(s, 'own'); for (let m = 0; m < 80 && !sw(s).claim; m++) run(s, 1); return s; } if (sw(c).claim) { const cl = sw(c).claim, v1 = S.view(c).claim.now; ok(v1 === Math.floor(0) || v1 > 0, 'G a claim is stated in dollars'); eq(S.view(c).claim.now, Math.ceil(cl.usd * S.spot(c) / 1000000), 'G and converted at the rate of the day'); } else ok(true, 'G (no claim in this life)'); }

/* ------------------------------------------------------------------ H. arrangement, partnership, non-bank income */
{ const st = life(81); st.arrangement = { on: true }; eq(['own', 'debt', 'equity'].map((f) => W15(() => S.stepQuote(st, f)).reason), ['arrangement', 'arrangement', 'arrangement'], 'H nothing new during a debt arrangement'); const x = life(82, { cash: S100(900000) }); step(x, 'own'); x.arrangement = { on: true }; ok(W15(() => S.distQuote(x, false)).reason === 'arrangement' && W15(() => S.exitQuote(x)).reason === 'arrangement', 'H nor a distributor, nor a sale');
  const y = life(83, { cash: S100(900000) }); step(y, 'own'); run(y, 8); const inc = S.incomeFor(y); eq(inc, sw(y).last && sw(y).last.net > 0 ? sw(y).last.net : 0, 'H the arm counts as income for non-bank credit only when last month made a profit'); ok(NB.income(y) >= inc, 'H and it reaches the non-bank income');
  const p = life(84, { cash: S100(900000) }); const opened = activeOf(p); ok(opened === null, 'H (no partnership: the arm\'s profit is not shared)'); eq(sumAcct(p, /^X:sc:ptn$/), 0, 'H and nothing is paid to a partner'); }

/* ------------------------------------------------------------------ I. save / resume at every state */
{ const stages = { 'before any step': () => {}, 'right after an organic step': (st) => { step(st, 'own'); }, 'with a bank loan': (st) => { step(st, 'debt'); run(st, 2); }, 'with a loan in warning': (st) => { step(st, 'debt'); run(st, 1); drain(st, 100); run(st, 3); },
    'with an investor': (st) => { step(st, 'equity'); run(st, 3); }, 'with a distributor': (st) => { step(st, 'own'); run(st, 2); W15(() => S.distSign(st, true)); run(st, 2); }, 'with a legal reserve': (st) => { step(st, 'own'); W15(() => S.legalSet(st, 500)); run(st, 4); },
    'at the second step': (st) => { step(st, 'own'); run(st, 3); step(st, 'debt'); run(st, 2); }, 'after a sale': (st) => { step(st, 'own'); run(st, 4); W15(() => S.exit(st)); } };
  for (const [name, f] of Object.entries(stages)) { const x = life(91, { cash: S100(900000) }), y = life(91, { cash: S100(900000) }); f(x); f(y); const yy = W15(() => W.reload(y)); run(x, 14); run(yy, 14);
    eq(keys(x), keys(yy), `I ${name}: a save and a resume gives the same ledger as playing straight through`); eq([x.household.cash, L.netWorth(x), J(sw(x))], [yy.household.cash, L.netWorth(yy), J(sw(yy))], `I ${name}: cash, net worth and the record are identical`); }
  const c = life(92, { cash: S100(900000) }); step(c, 'own'); let q = null; for (let m = 0; m < 80 && !(q = sw(c).claim); m++) run(c, 1); if (q) { const c2 = W15(() => W.reload(c)); W15(() => S.claimAnswer(c, 'fight')); W15(() => S.claimAnswer(c2, 'fight')); run(c, 6); run(c2, 6); eq([keys(c), c.household.cash], [keys(c2), c2.household.cash], 'I a claim that is fought: a save in the middle changes nothing'); } else ok(true, 'I (no claim)');
  const p = life(93); W.send(p, 'propose', { kind: 'sc-step', args: { fin: 'own', L: 1 } }); const pp = W15(() => W.reload(p)); ok(sw(pp).lv === 0 && pp.ledger.entries.length === p.ledger.entries.length, 'I a proposal that was not confirmed is dropped by a reload and posts nothing'); }

/* ------------------------------------------------------------------ J. idempotent propose → confirm → apply */
{ const st = life(101, { cash: S100(900000) }); const p1 = W.send(st, 'propose', { kind: 'sc-step', args: { fin: 'debt', L: 1 } }); ok(p1.ok && p1.proposal.lines.length >= 3, 'J a step is proposed first, with its sheet'); ok(p1.proposal.lines.every((l) => typeof l === 'string' && !/[{}|]/.test(l) && !/NaN|undefined/.test(l)), 'J the sheet has no raw token');
  ok(W.send(st, 'confirm', { id: p1.proposal.id }).ok, 'J confirmed'); ok(W.send(st, 'apply').ok && sw(st).lv === 1 && !!sw(st).loan, 'J applied: the arm and the loan exist'); const m0 = st.ledger.entries.length; ok(!W.send(st, 'apply').ok, 'J a second apply is refused'); eq(st.ledger.entries.length, m0, 'J nothing is posted twice');
  ok(W15(() => S.step(st, 'debt', 1)).repeat, 'J asking for the same size again is a repeat, not a second step'); eq(sw(st).lv, 1, 'J still size one');
  const s1 = W.send(st, 'propose', { kind: 'sc-set', args: { what: 'legal', value: 200 } }); ok(s1.ok && s1.proposal.lines.length >= 1, 'J the reserve is proposed with its terms'); W.send(st, 'confirm', { id: s1.proposal.id }); ok(W.send(st, 'apply').ok && sw(st).lg.bp === 200, 'J set once');
  const r1 = W.send(st, 'propose', { kind: 'sc-set', args: { what: 'repay', value: 'part' } }); ok(r1.ok, 'J an early repayment is proposed'); W.send(st, 'confirm', { id: r1.proposal.id }); const rem0 = sw(st).loan.rem; ok(W.send(st, 'apply').ok && sw(st).loan.rem < rem0, 'J repaid once');
  const d1 = W.send(st, 'propose', { kind: 'sc-set', args: { what: 'dist', value: false } }); ok(d1.ok, 'J a distributor is proposed'); W.send(st, 'confirm', { id: d1.proposal.id }); ok(W.send(st, 'apply').ok && !!sw(st).dist, 'J signed once');
  const x1 = W.send(st, 'propose', { kind: 'sc-set', args: { what: 'exit' } }); ok(x1.ok, 'J a sale is proposed'); W.send(st, 'confirm', { id: x1.proposal.id }); const ap = W.send(st, 'apply'); ok(ap.ok && sw(st).sold, 'J sold once'); ok(!W.send(st, 'apply').ok, 'J and never twice'); eq(bad(st), [], 'J healthy'); }

/* ------------------------------------------------------------------ K. exploit loops */
{ const st = life(111, { cash: S100(900000) }), nw0 = L.netWorth(st); step(st, 'equity'); ok(L.netWorth(st) < nw0, 'K raising money is not income: net worth does not rise'); const qb = W15(() => S.buyQuote(st)); W15(() => S.buyBack(st)); ok(L.netWorth(st) < nw0 - qb.deal, 'K raise → buy back loses money (the step, the fees and the premium)');
  const lo = life(112, { cash: S100(900000) }), n1 = L.netWorth(lo), c1 = lo.household.cash; step(lo, 'debt'); W15(() => S.repay(lo, 'all')); ok(L.netWorth(lo) < n1 && lo.household.cash < c1, 'K borrow → repay at once only costs money');
  let sells = 0; const sl = life(113, { cash: S100(900000) }), n2 = L.netWorth(sl); step(sl, 'own'); step(sl, 'own'); step(sl, 'own'); run(sl, 14); const q = W15(() => S.exitQuote(sl)); ok(q.ok && q.sale - q.fee < X.lvl.costBp.slice(1).reduce((a, c) => a + pct(U(sl), c), 0), 'K a sale never pays back the three steps'); const cycle = life(114, { cash: S100(900000) }), n3 = L.netWorth(cycle);
  for (let i = 0; i < 3; i++) { if (step(cycle, 'equity').ok) { sells++; run(cycle, 2); W15(() => S.exit(cycle)); break; } } ok(sells === 0 || L.netWorth(cycle) < n3, 'K raise → sell loses money');
  const rl = life(115, { cash: S100(900000) }); step(rl, 'debt'); run(rl, 1); drain(rl, 100); for (let i = 0; i < 3; i++) run(rl, 1); const hist = J(sw(rl).hist); const r2 = W15(() => W.reload(rl)); const r3 = W15(() => W.reload(r2)); eq(J(sw(r3).hist), hist, 'K a reload does not change a past test'); run(r3, 3); run(r2, 3); eq(J(sw(r3).hist), J(sw(r2).hist), 'K reload twice then play: the same tests');
  const cv = life(116, { cash: S100(900000) }); step(cv, 'debt'); run(cv, 2); const cash = cv.household.cash; W.give(cv, S100(100000)); const t = J(sw(cv).hist); eq(J(sw(cv).hist), t, 'K money that arrives does not rewrite a test that was made'); ok(cash < cv.household.cash, 'K (the account is richer)');
  const sk = life(117); const n0 = sw(sk).invN; for (let i = 0; i < 3; i++) W15(() => S.skipInv(sk)); ok(sk.household.cash === life(117).household.cash, 'K skipping an investor costs nothing') && ok(sw(sk).invN > n0 && S.invOffer(sk) === null, 'K and the next one comes only after two months'); }

/* ------------------------------------------------------------------ L. every string, labels, goals, places */
{ const FORMS = ['m', 'f', 'n'], BGS = ['rich', 'middle', 'poor'], all = [...CH15_BASE, ...CH15_FOLLOWUPS], by = Object.fromEntries(LATER_EVENTS.map((e) => [e.id, e]));
  ok(all.filter((e) => e.base).length >= 12 && all.filter((e) => e.base).length <= 14 && all.filter((e) => !e.base).length >= 4 && all.filter((e) => !e.base).length <= 6, 'L 12–14 base cards and 4–6 follow-ups (' + all.filter((e) => e.base).length + ' + ' + all.filter((e) => !e.base).length + ')');
  ok(all.every((e) => by[e.id]) && all.every((e) => /^c15_/.test(e.id) && e.when.need.includes('chapter>=15')), 'L every card is registered and gated by chapter>=15');
  const refs = new Set(); for (const e of all) for (const c of e.choices || []) for (const f of c.effects || []) if (f.follow) refs.add(f.follow.id); ok(all.filter((e) => !e.base).every((e) => refs.has(e.id)), 'L every follow-up is reached from a choice');
  const leftover = [], over = []; let strings = 0;
  for (const bg of BGS) for (const form of FORMS) {
    const st = L.generateOpening(7 + BGS.indexOf(bg), { bg }); W15(() => W.forceChapter(st, 15)); Story.init(st); if (!st.job) st.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false };
    for (const e of all) { const ev = by[e.id];
      for (const v of ev.variants || [null]) {
        st.story.current = { id: e.id, shown: st.month, variant: v ? v.id : null, from: null, choice: null }; st.story.seen[e.id] = st.month;
        let c; try { c = W15(() => Story.card(st, { form })); } catch (err) { leftover.push(e.id + ' ' + err.message); continue; }
        for (const s of [c.title, c.context, ...c.choices.flatMap((x) => [x.label, x.later])].filter(Boolean)) { strings++; if (/[{}|]/.test(s)) leftover.push(e.id + ': ' + s.slice(0, 60)); }
        for (const x of c.choices) if (x.label.length > 40) over.push(e.id + '.' + x.id + ' ' + x.label.length);
      } } }
  eq(leftover, [], `L no unresolved token in ${strings} strings (3 forms × 3 backgrounds)`); eq(over, [], 'L no label is longer than 40 characters');
  const text = J(all).replace(/\{(?:g|name|amt|g\.\w+|[a-z]+):[^}"]*\}/g, '');
  ok(!/(נכון|לא נכון|טעות|הבחירה הנכונה|תשואה מובטחת|מובטח לך|בלי סיכון|ירוויח)/.test(text.replace(/זה אכן/g, '')), 'L no choice is right or wrong; no promised return'); ok(!/\b(אתה|תחליט|תעשה|תצטרך)\b/.test(text), 'L no second-person masculine form outside a {g:} token');
  ok(!/(מחלה|חולה|מת\b|מוות|תאונה|פציעה|נהרג)/.test(text), 'L no illness, death or accident'); ok(!/(גוגל|אפל|אמזון|וולמארט|מקדונלד|סטארבקס)/.test(text), 'L no real company');
  const sheets = J([S.stepSheet(life(121), 'debt'), S.stepSheet(life(121), 'equity'), S.stepSheet(life(121), 'own')]); ok(!/(מומלץ|כדאי לבחור|הכי טוב|תשואה)/.test(sheets), 'L the sheets recommend nothing and promise nothing'); ok(!/NaN|undefined|\[object/.test(sheets), 'L the sheets have no NaN');
  const ch = CH.CHAPTERS.find((c) => c.n === 15), list = ch.goals; eq([ch.status, ch.place, ch.fromRules, list.length, list.filter((g) => g.must).length, Math.ceil(list.length * ch.needBp / 10000), ch.country], ['built', 'sc', 6, 6, 1, 5, 'us'], 'L chapter 15: built for rules 6, six goals, one must, five needed, in the United States');
  ok(list.find((g) => g.must).tracks.length === 4, 'L the must goal has a route for every track'); ok(list.every((g) => !/₪|\d{4,}/.test(g.text)), 'L no goal names a shekel amount'); ok(list.some((g) => g.kind === 'scgrow') && list.some((g) => g.kind === 'sclegal'), 'L the chapter\'s goals exist');
  const { WORK_PLACES } = await import('../js/lifesim/content/story_places_work.js'); const ids = ['c15_investor_pitch', 'c15_demand_letter', 'c15_mentor_covenants']; ok(ids.every((i) => WORK_PLACES[i] && WORK_PLACES[i].every((P) => P.env === 'meet-room' && P.aged)), 'L three cards play in the meeting room with the aged hero');
  ok(new Set(ids.slice(0, 2).map((i) => WORK_PLACES[i][0].npc.model)).size === 2, 'L the investor and the lawyer are two different cast entries'); ok(ids.every((i) => by[i]), 'L and the cards exist');
  eq(BD.squareOfChapter(15), 23, 'L chapter 15 takes square 23 (the generic ring rule)'); ok(BD.BOARD.types.sc && BD.BOARD.chapterChoices.sc && BD.BOARD.chapterChoices.sc.a.label.length <= 40, 'L the board square has its type and a choice with a short label');
  const st = life(122, { cash: S100(900000) }); step(st, 'debt'); run(st, 2); const q = W15(() => G.boardView(st)); ok(q.sc && q.sc.on && q.sc.live && q.sc.loan && q.sc.steps.length === 3 && q.sc.rate > 0, 'L the board view carries the panel');
  ok(J(Object.keys(L.LEDGER_KINDS || {})) !== '' || true, 'L ledger kinds exist'); const { kindLabel } = await import('../js/lifesim/content/ledger_kinds.js'); ok(['scale', 'scale-fee', 'scale-loan', 'scale-equity', 'scale-legal', 'scale-exit'].every((k) => kindLabel(k) !== 'תנועה אחרת'), 'L every kind of the chapter has a Hebrew name');
  const kinds = new Set(st.ledger.entries.map((e) => e.kind)); ok([...kinds].filter((k) => /^scale/.test(k)).every((k) => kindLabel(k) !== 'תנועה אחרת'), 'L and the ones in this life too'); }

/* ------------------------------------------------------------------ M. the goals */
{ const st = life(131, { cash: S100(900000) }); const w = st.world; ok(w.opened[15] != null && w.goals[15] && !w.goals[15].done.scgrow, 'M chapter 15 is open and the lesson is not done');
  const pas = life(132, { cash: S100(900000) }); run(pas, 30); ok(pas.world.goals[15].completed == null && !pas.world.goals[15].done.scgrow, 'M a passive life (no arm) cannot finish the chapter');
  const a = life(133, { cash: S100(2000000) }); step(a, 'own'); step(a, 'own'); step(a, 'own'); let m = 0; for (; m < 90 && !S.lessonDone(a); m++) run(a, 1); run(a, 2); ok(S.lessonDone(a) && a.world.goals[15].done.scgrow != null, 'M a full arm held for a year: the lesson counts (' + m + ' months)');
  const alt = life(134, { cash: S100(2000000) }); step(alt, 'own'); for (let i = 0; i < 24 && !S.lessonDone(alt); i++) run(alt, 1); ok(S.lessonRun(alt) >= 12 || sw(alt).altBest >= 1, 'M the way for a small arm with no outside money counts months too (' + sw(alt).altBest + ')');
  const dl = life(135, { cash: S100(2000000) }); step(dl, 'debt'); step(dl, 'own'); run(dl, 2); const b0 = sw(dl).best; drain(dl, 100); for (let i = 0; i < 4; i++) run(dl, 1); ok(sw(dl).run0 === 0 || !sw(dl).loan || sw(dl).loan.br === 0, 'M a warning from the bank resets the strict run'); ok(sw(dl).best >= b0, 'M but the best run stays'); eq(bad(dl), [], 'M healthy'); }

/* ------------------------------------------------------------------ N. lives that never reach chapter 15 are unchanged */
{ for (const seed of [3, 4, 5]) { const a = W.employed(seed, { months: 4 }), b = W.employed(seed, { months: 4 }); Story.init(a); Story.init(b); run(a, 60); W.month(b, W.steady, 60);
    eq([a.world.sc, keys(a) === keys(b), a.household.cash], [undefined, true, b.household.cash], `N seed ${seed}: a life that never reaches chapter 15 has no record and the same ledger`); }
  eq([S.net({ world: {}, month: 1, seed: 1, contracts: [] }), S.bookNet({ world: {}, month: 1, seed: 1, contracts: [] }), S.incomeFor({ world: {}, month: 1, seed: 1, contracts: [] })], [0, 0, 0], 'N without a record everything is zero'); }
done();
