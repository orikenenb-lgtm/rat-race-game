// מסלול חיים — household bills and credit: living costs, the bank's loan checks, paying a bill (cash → overdraft → unpaid),
// the amortising prime-linked loan, missed payments, early repayment, clearing debts, the collapse check
// (docs/life-sim/03-ECONOMY.md §4–5). 2 draws of the `shock` stream every month. Pure.
import { next, intStep } from '../rng.js';
import { S, pctBp, monthInterest, indexed, annuity, fmt } from '../money.js';
import { post } from '../ledger.js';
import { famCost } from './family_cost.js';                  // [ch9] the child's monthly cost is part of the living cost (0 for a life with no household)
import { ECON, rulesOf } from '../content/economy.js';
import { note } from './util.js';
import { netPay } from './work.js';
import { fundRealisable, sellFund } from './invest.js';              // (a cycle with property.js / invest.js: every use is inside a function)
import { propRealisable, forceList, releaseForced } from './property.js';
import { assetsRealisable } from '../state.js';
import { closeBusiness, closeQuote } from './business.js';        // (a cycle, like the two above: used inside functions only)
import { stepNonbank, accrueCalled } from './nonbank.js';       // (a cycle: used inside functions only)
import { receivables } from './export.js';                  // [ch8] (a cycle: used inside functions only)
import { limitFor as recLimitFor, tightBp as recTight } from './recession.js';          // [ch11] (a cycle: used inside functions only)
import { cover as supplyCover } from './supply.js';          // [ch10] (a cycle: used inside functions only)
import { cover as fxCover } from './fx.js';                  // [ch13] (a cycle: used inside functions only)
import { indexLoan } from './home.js';                          // [ch7] (a cycle: used inside functions only)
import { payFor as cmPay, cover as cmCover, forceSale as cmForce } from './commercial.js';      // [ch16] (a cycle: used inside functions only)

const C = ECON.credit;

/** What the player earns in an ordinary month now: the net pay of the job, and what a shop left after tax last month. */
const extraGross = (st) => (rulesOf(st).v5 && ECON.v5.creepExtraBp > 0 && st.job && (st.job.hours || 'full') === 'full' && st.time && st.time.plan ? pctBp((st.time.plan.extra | 0) * Math.floor((st.job.base || st.job.gross) / ECON.time.extra.payDivisor), ECON.v5.creepExtraBp) : 0);   // rules ≥ 5: the planned extra shifts are income too
export const earnedNow = (st) => (st.job ? netPay(st.job.gross + extraGross(st)) : 0) + (Array.isArray(st.assets) ? st.assets.reduce((s, a) => s + (a && a.kind === 'business' && a.status === 'active' && a.last && a.last.net > 0 ? a.last.net : 0), 0) : 0);
/**
 * rules ≥ 4 — A LIFESTYLE GROWS WITH THE INCOME: on top of the table, a "normal" or a "comfortable" month costs a share
 * (ECON.v4.creep.bp) of what is earned above ECON.v4.creep.above (at this month's prices). A frugal month costs the table
 * alone — living below one's means is the frugal lifestyle, and it is always available. It starts with chapter 2: the
 * first year (chapter 1) keeps the economy it was tuned to (03-ECONOMY §16). The status screen prints it.
 */
export const lifestyleCreep = (st, lifestyle = st.household.lifestyle) => (rulesOf(st).v4 && st.world && st.world.chapter >= 2 ? pctBp(Math.max(0, earnedNow(st) - indexed(S(ECON.v4.creep.above), st.macro.cpiPpm)), ECON.v4.creep.bp[lifestyle] || 0) : 0);
/** The living table of where the life lives: on rules ≥ 5 a room in a shared flat has its own (ECON.v5.roomLiving). */
export const livingTable = (st) => (rulesOf(st).v5 && st.household.housing.kind === 'room' ? ECON.v5.roomLiving : ECON.living[st.household.housing.kind === 'own' ? 'rent' : st.household.housing.kind]);      // [ch7] an own home lives like a renter's flat
export const livingCost = (st, lifestyle = st.household.lifestyle) => indexed(S(livingTable(st)[lifestyle]), st.macro.cpiPpm) + lifestyleCreep(st, lifestyle) + famCost(st, lifestyle);      // [ch9] + the child
export const loanPayments = (st) => st.loans.reduce((s, l) => s + Math.min(l.payment, l.balance + monthInterest(l.balance, l.rateBp)), 0) + cmPay(st);      // [ch16] + the commercial mortgage (it is a bank loan of the household, kept outside st.loans)
/** This month's payment of a running debt arrangement (0 when there is none). */
export const arrangementDue = (st) => { const a = st.arrangement; if (!a || a.enforced) return 0; const i = monthInterest(a.balance, a.rateBp); return Math.min(Math.max(a.payment, i + 1), a.balance + i); };
/** What a normal month costs now: housing + living + family + loan payments (+ the payment of a debt arrangement). */
/** What the contracts the player pays cost each month (sim/contracts.js; 0 for every life without one) — they count in the arrangement like any other outgo. */
const contractOutgo = (st) => (Array.isArray(st.contracts) ? st.contracts.reduce((s, c) => s + (c && c.status === 'active' && c.terms.dir === 'pay' ? c.terms.monthly : 0), 0) : 0);
export const monthlyOutgo = (st) => st.household.housing.cost + livingCost(st) + (st.household.obligation ? st.household.obligation.amount : 0) + loanPayments(st) + arrangementDue(st) + contractOutgo(st);
/** How close a collapse is: unpaid bills as a share (bp) of the collapse threshold, the worst run of missed loan payments, out of how many. */
export function collapseWarning(st) {
  const limit = monthlyOutgo(st) * C.collapseArrearsMonths;
  return { arrearsBp: limit > 0 ? Math.min(10000, Math.floor(st.arrears.balance * 10000 / limit)) : 0, arrearsMonths: Math.min(C.collapseArrearsMonths, st.arrears.streak),
    missed: st.loans.reduce((mx, l) => Math.max(mx, l.missed), 0), of: C.collapseMissed };
}

/** Would the bank lend `amount` for `months`? → {ok, rateBp, payment, fee, maxPayment} | {ok:false, reason} */
export function loanOffer(st, amount, months) {
  if (!Number.isSafeInteger(amount) || amount < S(1000)) return { ok: false, reason: 'amount' };
  if (!Number.isInteger(months) || months < C.minMonths || months > C.maxMonths) return { ok: false, reason: 'months' };
  if (st.arrangement) return { ok: false, reason: 'arrangement' };                                   // no new credit while a debt arrangement runs
  if (st.record && st.record.lastEnd != null && st.month - st.record.lastEnd < ECON.arrangement.coolMonths) return { ok: false, reason: 'record' };
  if (st.loans.length >= C.maxLoans) return { ok: false, reason: 'too-many-loans' };
  if (st.arrears.balance > 0 || st.loans.some((l) => l.missed > 0)) return { ok: false, reason: 'arrears' };
  if (!st.job) return { ok: false, reason: 'no-income' };
  const tenure = st.month - st.job.since;
  if (tenure < ECON.job.tenureForLoan && !st.household.guarantor) return { ok: false, reason: 'tenure' };
  const np = netPay(st.job.gross);
  const tight = st.world && st.world.rec ? recTight(st) : 10000;      // [ch11] the bank is tight in the hard year
  if (amount > (tight === 10000 ? np * C.maxSalaryMultiple : pctBp(np * C.maxSalaryMultiple, tight))) return { ok: false, reason: 'too-large' };
  const rateBp = st.macro.primeBp + (st.household.guarantor ? C.spreadGuarBp : C.spreadBp);
  const payment = annuity(amount, rateBp, months);
  const maxPayment = pctBp(np, tight === 10000 ? C.maxDtiBp : pctBp(C.maxDtiBp, tight)) - loanPayments(st);
  if (payment > maxPayment) return { ok: false, reason: 'dti', maxPayment };
  return { ok: true, rateBp, payment, fee: pctBp(amount, C.feeBp), maxPayment };
}

/** Pay a bill: from cash, then from the overdraft up to its limit; what cannot be paid becomes an unpaid bill (arrears). */
export function pay(st, key, kind, memo, acct, amount) {
  if (amount <= 0) return { paid: 0, unpaid: 0 };
  const h = st.household, od = st.overdraft;
  const fromCash = Math.min(h.cash, amount);
  const fromOd = Math.min(amount - fromCash, Math.max(0, od.limit - od.balance));
  const unpaid = amount - fromCash - fromOd;
  if (unpaid > 0 && st.arrangement && st.arrangement.enforced) {
    // rules ≥ 5, the enforced arrangement: nobody lends to this household, so a bill it cannot pay does not become a new
    // debt — the minimum is covered ("קצבת קיום מינימלית") and recorded; the debt cannot grow from here
    post(st, key, kind, memo, [[acct, amount], ['A:cash', -fromCash], ['L:overdraft', -fromOd], ['I:support:minimum', -unpaid]]);
    h.cash -= fromCash; od.balance += fromOd; const e = st.arrangement.enforced; e.covered = (e.covered || 0) + unpaid;
    if (e.hit !== st.month && st.time && Number.isInteger(st.time.energy)) { e.hit = st.month; st.time.energy = Math.max(0, st.time.energy - 1); }      // a month lived on the minimum wears: energy −1 (once a month)
    return { paid: fromCash + fromOd, unpaid: 0, covered: unpaid };
  }
  post(st, key, kind, memo, [[acct, amount], ['A:cash', -fromCash], ['L:overdraft', -fromOd], ['L:arrears', -unpaid]]);
  h.cash -= fromCash; od.balance += fromOd; st.arrears.balance += unpaid;
  return { paid: fromCash + fromOd, unpaid };
}

function payLoan(st, l, K) {
  if (l.track === 'cpi') indexLoan(st, l, K);                      // [ch7] a CPI-linked mortgage: the balance follows the CPI before the month's interest
  const rateBp = l.track === 'fixed' || l.track === 'cpi' ? l.rateBp : st.macro.primeBp + l.spreadBp;      // [ch7] only the prime track moves with the prime
  if (rateBp !== l.rateBp && l.monthsLeft > 0) { l.rateBp = rateBp; l.payment = annuity(l.balance, rateBp, l.monthsLeft); }   // prime-linked
  const interest = monthInterest(l.balance, l.rateBp);
  const last = l.monthsLeft <= 1;
  const due = last ? l.balance + interest : Math.min(Math.max(l.payment, interest + 1), l.balance + interest);
  const h = st.household, od = st.overdraft;
  const room = h.cash + Math.max(0, od.limit - od.balance);
  if (room >= due) {
    const principal = due - interest;
    const fromCash = Math.min(h.cash, due), fromOd = due - fromCash;
    post(st, K('loan-pay:' + l.id), 'loan-payment', l.label, [['X:interest', interest], ['L:loan:' + l.id, principal], ['A:cash', -fromCash], ['L:overdraft', -fromOd]]);
    h.cash -= fromCash; od.balance += fromOd;
    l.balance -= principal; l.paidPrincipal += principal; l.paidInterest += interest; l.missed = 0;
    l.monthsLeft = Math.max(0, l.monthsLeft - 1);
    if (l.balance > 0 && l.monthsLeft === 0) l.monthsLeft = 1;   // a rounding remainder: one more (small) payment
    return { paid: due, principal, interest, missed: false };
  }
  // missed payment: nothing is paid; the month's interest and a late fee are added to the debt, and the plan is re-spread
  const fee = S(C.lateFee);
  post(st, K('loan-miss:' + l.id), 'loan-missed', l.label, [['X:interest', interest], ['X:fees', fee], ['L:loan:' + l.id, -(interest + fee)]]);
  l.balance += interest + fee; l.missed += 1; l.monthsLeft = Math.max(1, l.monthsLeft);
  if (l.kind === 'nonbank') l.late = (l.late || 0) + 1;            // a lender outside the bank counts every payment that was missed, in a row or not (sim/nonbank.js)
  l.payment = annuity(l.balance, l.rateBp, l.monthsLeft);
  note(st, 'loan-missed', l.id);
  return { paid: 0, principal: 0, interest, missed: true };
}

/** Step 4 — the player's borrowing choice. A refused loan creates nothing and is noted. */
export function stepBorrow(st, choice, K) {
  if (!choice.borrow) return;
  const h = st.household, m = st.month;
  const { amount, months } = choice.borrow; const o = loanOffer(st, amount, months);
  if (o.ok) {
    const id = st.nextLoanId++;
    const spreadBp = o.rateBp - st.macro.primeBp;
    st.loans.push({ id, kind: 'bank', label: choice.borrow.label || 'הלוואה מהבנק', principal: amount, balance: amount, spreadBp, rateBp: o.rateBp,
      months, monthsLeft: months, payment: o.payment, start: m, missed: 0, paidPrincipal: 0, paidInterest: 0 });
    post(st, K('loan-new:' + id), 'loan-new', 'קבלת הלוואה', [['A:cash', amount - o.fee], ['X:fees', o.fee], ['L:loan:' + id, -amount]]);
    h.cash += amount - o.fee; note(st, 'loan-new', id);
  } else note(st, 'loan-refused', o.reason);
}

/**
 * The player moves (choice.move, at the start of a month). Only someone who pays rent can: to a room in a shared flat
 * ('room') or back to a place of their own ('rent'). The rent is the table's, at this month's prices; the one-time cost of
 * the move is paid like any bill. → true when the move happened. Refused (and noted) while a debt arrangement runs for the
 * dearer direction, for a life in the family home, and for a move to where one already lives.
 */
export function stepMove(st, choice, K) {
  const to = choice.move, h = st.household, H = ECON.housing;
  if (to == null) return false;
  if (!Object.prototype.hasOwnProperty.call(H, to) || h.housing.kind === 'family' || h.housing.kind === 'own' || h.housing.kind === to || (to === 'rent' && st.arrangement)) { note(st, 'move-refused', String(to)); return false; }
  const rent = indexed(S(H[to].rent), st.macro.cpiPpm), was = h.housing.cost;
  h.housing = { kind: to, cost: rent, cpiAt: st.macro.cpiPpm, since: st.month };
  pay(st, K('move'), 'housing', to === 'room' ? 'מעבר לחדר בדירת שותפים' : 'מעבר לדירה משלך', 'X:housing:move', indexed(S(H[to].cost), st.macro.cpiPpm));
  note(st, 'moved-' + to, was - rent);
  return true;
}

/** Step 5 — bills in a fixed priority: housing, living, family, interest, loans, an unplanned expense. → a loan was missed this month */
export function stepBills(st, K) {
  const h = st.household;
  const odInterest = monthInterest(st.overdraft.balance, st.macro.primeBp + C.overdraftSpreadBp);
  const arInterest = monthInterest(st.arrears.balance, st.macro.primeBp + C.arrearsSpreadBp);
  pay(st, K('housing'), 'housing', h.housing.kind === 'family' ? 'השתתפות בהוצאות הבית' : h.housing.kind === 'room' ? 'שכר דירה — חדר בדירת שותפים' : h.housing.kind === 'own' ? 'ועד בית, ארנונה וביטוח מבנה' : 'שכר דירה', 'X:housing', h.housing.cost);
  pay(st, K('living'), 'living', 'מחיה', 'X:living', livingCost(st));
  if (h.obligation) pay(st, K('family'), 'family', h.obligation.label, 'X:family', h.obligation.amount);
  pay(st, K('od-interest'), 'interest', 'ריבית על המינוס', 'X:interest', odInterest);
  if (arInterest > 0) { post(st, K('arrears-interest'), 'interest', 'ריבית פיגורים', [['X:interest', arInterest], ['L:arrears', -arInterest]]); st.arrears.balance += arInterest; }
  let missedNow = false;
  // rules ≥ 5: a loan that was paid out THIS month has its first instalment next month — not on the day the money arrived,
  // with a whole month's interest (the second review, S13)
  const fresh = (l) => !!rulesOf(st).v5 && l.start === st.month;
  for (const l of st.loans.slice()) { if (fresh(l)) continue; if (l.called != null) { accrueCalled(st, l, K); continue; } if (payLoan(st, l, K).missed) missedNow = true; }
  stepNonbank(st, K);                                            // rules ≥ 5: a loan outside the bank that was missed twice in a row is called (sim/nonbank.js)
  if (st.arrangement && !st.arrangement.enforced && payArrangement(st, K)) missedNow = true;
  const shockRoll = Math.floor(next(st, 'shock') * 10000);
  const shockSize = intStep(st, 'shock', ECON.shock.cost[0], ECON.shock.cost[1], ECON.shock.cost[2]);
  // rules ≥ 3 use their own table; the two draws above are the same draws — the size is re-read from the second one
  const SH = rulesOf(st).wear ? ECON.v3.shock : ECON.shock;
  const size = SH === ECON.shock ? shockSize : SH.cost[0] + SH.cost[2] * Math.floor((shockSize - ECON.shock.cost[0]) / ECON.shock.cost[2] * (Math.floor((SH.cost[1] - SH.cost[0]) / SH.cost[2]) + 1) / (Math.floor((ECON.shock.cost[1] - ECON.shock.cost[0]) / ECON.shock.cost[2]) + 1));
  if (st.shock.quiet > 0) st.shock.quiet -= 1;
  else if (shockRoll < SH.chanceBp) {
    pay(st, K('shock'), 'shock', 'הוצאה לא צפויה', 'X:shock', indexed(S(size), st.macro.cpiPpm));
    st.shock.quiet = SH.quietMonths; st.shock.count += 1; note(st, 'shock', size);
  }
  return missedNow;
}

/** Step 6 — early repayment (from cash only), then closed loans leave the list. */
export function stepRepay(st, choice, K) {
  const h = st.household;
  if (choice.repay && choice.repay.loanId === 'arrangement' && st.arrangement) {
    const a = st.arrangement, amt = Number.isSafeInteger(choice.repay.amount) ? Math.min(choice.repay.amount, h.cash, a.balance) : 0;
    if (amt > 0) {
      post(st, K('arrangement-extra'), 'arrangement-extra', 'תשלום מוקדם להסדר החוב', [['L:arrangement', amt], ['A:cash', -amt]]);
      h.cash -= amt; a.balance -= amt; a.paid += amt;
      if (a.balance === 0) endArrangement(st);
    }
  } else if (choice.repay) {
    const l = st.loans.find((x) => x.id === choice.repay.loanId);
    const amt = l && Number.isSafeInteger(choice.repay.amount) ? Math.min(choice.repay.amount, h.cash, l.balance) : 0;
    if (amt > 0) {
      post(st, K('loan-extra:' + l.id), 'loan-extra', 'פירעון מוקדם', [['L:loan:' + l.id, amt], ['A:cash', -amt]]);
      h.cash -= amt; l.balance -= amt; l.paidPrincipal += amt;
      if (l.balance > 0) l.payment = annuity(l.balance, l.rateBp, Math.max(1, l.monthsLeft));
    }
  }
  st.loans = st.loans.filter((l) => { if (l.balance > 0) return true; note(st, 'loan-closed', l.id);
    if (st.world) for (const p of st.world.props) if (p.loanId === l.id) p.loanId = null;        // a mortgage that was paid off: the property is free of it
    return false; });
}

/** Step 7 — cash clears unpaid bills first, then the overdraft. */
export function stepSettle(st, K) {
  const h = st.household;
  const toAr = Math.min(h.cash, st.arrears.balance);
  if (toAr > 0) { post(st, K('arrears-pay'), 'settle', 'תשלום חשבונות שלא שולמו', [['L:arrears', toAr], ['A:cash', -toAr]]); h.cash -= toAr; st.arrears.balance -= toAr; }
  const toOd = Math.min(h.cash, st.overdraft.balance);
  if (toOd > 0) { post(st, K('od-pay'), 'settle', 'כיסוי המינוס', [['L:overdraft', toOd], ['A:cash', -toOd]]); h.cash -= toOd; st.overdraft.balance -= toOd; }
}

/** Step 8 (part) — the overdraft limit follows the pay; the unpaid-bills streak. */
export function monthEndCredit(st) {
  const m = st.month;
  st.overdraft.limit = st.arrangement ? 0 : recLimitFor(st, Math.max(S(rulesOf(st).v5 ? ECON.v5.overdraftBase : C.overdraftBase), st.job && st.job.since < m ? pctBp(netPay(st.job.gross), C.overdraftSalaryBp) : 0));      // [ch11] the hard year: tighter, plus the committed line (a life with no record: the same number)
  st.arrears.streak = st.arrears.balance > 0 ? st.arrears.streak + 1 : 0;
}
/** Collapse: unpaid bills worth three ordinary months, or one loan missed three months in a row. */
export const collapsed = (st) => st.arrears.balance >= monthlyOutgo(st) * C.collapseArrearsMonths || st.loans.some((l) => l.missed >= C.collapseMissed);

/* ---------------------------------------------------------------- the debt arrangement (rules ≥ 2; GDD §12) */
/**
 * A collapse does not end the life. Every debt — loans, the overdraft, unpaid bills — becomes ONE debt:
 *   a one-time fee (ECON.arrangement.feeBp) is added · the rate is frozen at this month's prime · the payment is fixed for
 *   ECON.arrangement.months · the overdraft is closed and no new credit is given until it is paid (and coolMonths after) ·
 *   a renter moves to a cheaper room · the lifestyle drops to frugal, and "comfortable" is not available while it runs.
 * A second collapse while one runs folds the new unpaid bills into it and spreads the whole debt again.
 * What is OWNED is dealt with first (seizeAssets below): the fund is sold toward the debt and a mortgage stays secured.
 */
/** The ceiling of a debt arrangement on rules ≥ 3: `capMonths` months of what this household itself costs (no debt payments). */
export const debtCap = (st) => (st.household.housing.cost + livingCost(st, 'frugal') + (st.household.obligation ? st.household.obligation.amount : 0)) * ECON.v3.arrangement.capMonths;
/** The mortgage that is secured by a property the player still owns (it never joins a debt arrangement). */
export const securedLoan = (st, l) => !!l && l.kind === 'mortgage' && !!st.world && st.world.props.some((p) => p.status !== 'sold' && p.loanId === l.id);
/**
 * What the player could still raise to pay an unsecured debt: the cash, the fund (units and sales on their way) at what a
 * sale today would leave, and every owned property at its conservative value less its own mortgage. A debt is never
 * written off while this covers it.
 */
export function debtCover(st) {
  let c = st.household.cash; const w = st.world; if (!w) return c;
  if (rulesOf(st).v5) c += assetsRealisable(st);                  // rules ≥ 5: a shop (or a share in one) at what closing it today would bring
  c += fundRealisable(st);
  c += receivables(st);                                           // [ch8] what clients abroad still owe, counted until it is written off
  c += fxCover(st);                                               // [ch13] the pound account (net of the cost of selling) and the invoices from London, with a tenth off
  c += cmCover(st);                                               // [ch16] the commercial property after its mortgage, the deposits and the cost of selling, with a tenth off
  c += supplyCover(st);                                           // [ch10] the deposits with a supplier that would come back, and the stock, at a conservative value
  for (const p of w.props) { if (p.status === 'sold') continue; const l = p.loanId == null ? null : st.loans.find((x) => x.id === p.loanId); c += Math.max(0, propRealisable(st, p) - (l ? l.balance : 0)); }
  return c;
}
/**
 * rules ≥ 3: whatever of a capped arrangement is above the ceiling is written off (and recorded) — but never more than the
 * part of the debt that the cash and everything that is owned could not pay (debtCover): nothing is forgiven to someone
 * who holds a fund or a property. → the amount written off
 */
export function capArrangement(st, K = (s) => 'm' + st.month + ':' + s) {
  const a = st.arrangement; if (!a || !a.capped || a.enforced) return 0;
  const cap = debtCap(st), v5 = !!rulesOf(st).v5;
  // rules ≥ 5: before anything is written off, a shop the player still owns is closed and what it brings goes to the debt
  if (v5 && a.balance > cap) for (const b of st.assets.filter((x) => x && x.kind === 'business' && x.status === 'active')) {
    const q = closeQuote(st, b.id), before = st.household.cash; if (!q || !closeBusiness(st, b.id).ok) continue;
    const part = toArrangement(st, Math.max(0, Math.min(st.household.cash, st.household.cash - before)));
    if (part > 0) { post(st, K('biz-seized:' + b.id), 'business-seized', b.name + ' — התמורה מהסגירה הולכת להסדר החוב', [['L:arrangement', part], ['A:cash', -part]]); st.household.cash -= part; }
    a.seized = { ...(a.seized || { m: st.month, fund: 0, pending: 0, props: [] }), biz: ((a.seized && a.seized.biz) || 0) + part }; note(st, 'collapse-business-closed', part);
    settleArrangement(st); if (!st.arrangement) return 0;           // the proceeds paid the whole debt
  }
  let over = Math.min(a.balance - cap, Math.max(0, a.balance - debtCover(st)));
  // rules ≥ 5: over a whole life no more than ECON.v5.writeOffLife (at the month's prices) is written off; the rest stays a debt
  const wanted = over;
  if (v5) over = Math.min(over, Math.max(0, indexed(S(ECON.v5.writeOffLife), st.macro.cpiPpm) - (st.record.written || 0)));
  if (v5 && wanted > 0 && over < wanted) {                        // the ceiling of a life is used up and the debt is still above what this household can carry: the enforced arrangement
    if (over > 0) { post(st, K('arrangement-cap'), 'arrangement-cap', 'הסדר חוב — מחיקה מעל התקרה', [['L:arrangement', over], ['I:relief', -over]]); a.balance -= over; a.written = (a.written || 0) + over; st.record.written = (st.record.written || 0) + over; note(st, 'debt-capped', over); }
    enforce(st); return over;
  }
  if (over <= 0) return 0;
  post(st, K('arrangement-cap'), 'arrangement-cap', 'הסדר חוב — מחיקה מעל התקרה', [['L:arrangement', over], ['I:relief', -over]]);
  a.balance -= over; a.written = (a.written || 0) + over; a.payment = annuity(a.balance, a.rateBp, Math.max(1, a.monthsLeft));
  st.record.written = (st.record.written || 0) + over; note(st, 'debt-capped', over);
  return over;
}
/**
 * WHAT A COLLAPSE DOES TO WHAT IS OWNED (schema ≥ 5) — before any debt is spread, and long before any is written off:
 *   • the fund: every unit is sold now, and that money — like every sale already on its way — goes to the debt
 *     arrangement when it arrives (the rest, if any, to the account);
 *   • a property with a mortgage: it is put up for a quick sale (PROPERTY.sale.quickBp of its value, one month). The
 *     mortgage is NOT part of the arrangement: it stays a loan secured by that property and is paid from the sale; what
 *     the sale leaves goes to the arrangement first. Only if the price does not cover the mortgage does the remainder
 *     join the arrangement — after the property is gone.
 * A property without a mortgage stays the player's; it counts against any write-off (debtCover). → {fund, pending, props}
 */
function seizeAssets(st) {
  const w = st.world, out = { fund: 0, pending: 0, props: [] }; if (!w) return out;
  if (w.fund.units > 0) { const r = sellFund(st, w.fund.units); if (r.ok) { out.fund = r.net; note(st, 'collapse-fund-sold', r.net); } }
  for (const x of w.fund.pending) { x.toDebt = true; out.pending += x.amount; }
  for (const p of w.props) if (p.status !== 'sold' && securedLoan(st, st.loans.find((l) => l.id === p.loanId))) { if (forceList(st, p.id).ok) { out.props.push(p.id); note(st, 'collapse-forced-sale', p.id); } }
  if (cmForce(st)) { out.props.push('commercial'); note(st, 'collapse-forced-sale', 'commercial'); }      // [ch16] a commercial property goes on a quick sale too
  return out;
}
/** Money from a sale (a property, fund units) that arrives while a debt arrangement runs: the arrangement is paid first.
 *  → the part that went to the debt (the caller posts ['L:arrangement', part] and gives the rest to the account). */
export function toArrangement(st, amount) {
  const a = st.arrangement; if (!a || amount <= 0) return 0;
  const part = Math.min(amount, a.balance);
  a.balance -= part; a.paid += part; a.fromSales = (a.fromSales || 0) + part;
  if (a.balance > 0) a.payment = annuity(a.balance, a.rateBp, Math.max(1, a.monthsLeft));
  return part;
}
/** After toArrangement() was posted: an arrangement that was paid in full ends. */
export function settleArrangement(st) { if (st.arrangement && st.arrangement.balance === 0) endArrangement(st); }
/** A forced sale whose price did not cover the mortgage: the remainder becomes part of the running arrangement (the caller posts ['L:arrangement', -short]). */
export function addToArrangement(st, short) {
  const a = st.arrangement; if (!a || short <= 0) return false;
  a.balance += short; a.total += short; a.payment = annuity(a.balance, a.rateBp, Math.max(1, a.monthsLeft));
  return true;
}
/**
 * THE ARRANGEMENT SCREEN'S DATA about what is owned (also shown with the collapse warning, before anything happened):
 * → { rules: [Hebrew lines — the whole rule], owns (anything a collapse would touch or count), cover (debtCover),
 *     fund (what the units and the sales on their way would leave today), forced: [{id, name, due}] (properties on a
 *     forced quick sale), secured: [{id, label, balance, payment}] (mortgages that stayed loans of their own),
 *     seized: {m, fund, pending, props} | null (what the collapse sold), fromSales (what sales paid into the debt),
 *     lines: [Hebrew — what happened / what would happen, with this life's numbers] }
 */
export function arrangementAssets(st) {
  const w = st.world, a = st.arrangement; if (!w) return { assetRules: [], owns: false, assetLines: [] };
  const fund = fundRealisable(st), live = w.props.filter((p) => p.status !== 'sold'), mort = live.filter((p) => securedLoan(st, st.loans.find((l) => l.id === p.loanId)));
  const forced = live.filter((p) => p.listing && p.listing.forced).map((p) => ({ id: p.id, name: p.name, due: p.listing.due }));
  const secured = st.loans.filter((l) => securedLoan(st, l)).map((l) => ({ id: l.id, label: l.label, balance: l.balance, payment: l.payment }));
  const bizOwned = rulesOf(st).v5 && assetsRealisable(st) > 0;
  const owns = fund > 0 || live.length > 0 || bizOwned, lines = [];
  if (a) {
    if (a.seized && a.seized.fund > 0) lines.push(`ביום הקריסה נמכרו היחידות בקרן: ${fmt(a.seized.fund)} הלכו קודם כול לחוב.`);
    if (a.fromSales > 0) lines.push(`עד עכשיו כיסו מכירות ${fmt(a.fromSales)} מהחוב.`);
    for (const f of forced) lines.push(`${f.name} במכירה מהירה: המשכנתה תיפרע מהמכירה, ומה שיישאר ילך קודם לחוב.`);
    for (const l of secured) lines.push(`${l.label} לא נכנסה להסדר: נשארו ${fmt(l.balance)}, ${fmt(l.payment)} בחודש, עד שהנכס יימכר.`);
    if (a.seized && a.seized.biz > 0) lines.push(`החנות נסגרה לפני שנמחק שקל מהחוב: ${fmt(a.seized.biz)} ממכירת המלאי והציוד הלכו לחוב.`);
    if (rulesOf(st).v5 && a.capped) { const left = Math.max(0, indexed(S(ECON.v5.writeOffLife), st.macro.cpiPpm) - (st.record.written || 0)); lines.push(left > 0 ? `לאורך כל החיים אפשר למחוק חוב עד ${fmt(indexed(S(ECON.v5.writeOffLife), st.macro.cpiPpm))} בסך הכול. נשארו ${fmt(left)}.` : 'התקרה של מחיקת חוב לאורך החיים נוצלה עד הסוף. מה שנשאר נשאר חוב, עד שישולם.'); }
    if (a.capped && owns) lines.push(`מה שבבעלותך שווה היום ${fmt(debtCover(st) - st.household.cash)}. חוב לא נמחק כל עוד זה מכסה אותו.`);
  } else if (owns) {
    if (fund > 0) lines.push(`אם תהיה קריסה, היחידות בקרן (${fmt(fund)} אחרי עמלה ומס) יימכרו והכסף ילך קודם כול לחוב.`);
    for (const p of mort) lines.push(`אם תהיה קריסה, ${p.name} יוצע למכירה מהירה ב־92% מהשווי, והמשכנתה תיפרע מהמכירה.`);
    if (bizOwned) lines.push(`חנות שבבעלותך נספרת מול החוב לפי מה שסגירה שלה תכניס היום (${fmt(assetsRealisable(st))}). לפני ששקל אחד נמחק, היא נסגרת והתמורה הולכת לחוב.`);
    if (live.length > mort.length) lines.push('נכס בלי משכנתה נשאר שלך, אבל שום חוב לא נמחק כל עוד הוא יכול לכסות אותו.');
  }
  return { assetRules: owns || (a && (a.seized || a.fromSales)) ? ARRANGEMENT_ASSET_RULES.slice() : [], owns, cover: debtCover(st), fund, forced, secured, seized: a && a.seized ? a.seized : null, fromSales: a ? a.fromSales || 0 : 0, assetLines: lines };
}
/** The rules of a collapse for someone who owns things, as the arrangement screen prints them. */
export const ARRANGEMENT_ASSET_RULES = Object.freeze([
  'יחידות בקרן נמכרות ביום הקריסה, והכסף שמגיע מהן הולך קודם כול לחוב. מה שנשאר אחרי שהחוב נסגר חוזר לחשבון.',
  'נכס עם משכנתה מוצע למכירה מהירה, ב־92% מהשווי, ונמכר בתוך חודש. המשכנתה לא נכנסת להסדר: היא נשארת הלוואה שהנכס מבטיח, ונפרעת מהמכירה.',
  'מה שנשאר מהמכירה אחרי המשכנתה הולך קודם להסדר החוב, ורק אחריו לחשבון. אם המחיר לא מכסה את המשכנתה, היתרה מצטרפת להסדר.',
  'נכס בלי משכנתה נשאר שלך. חוב לא נמחק כל עוד יש לך מזומן, יחידות בקרן או נכס שיכולים לכסות אותו.',
  'בזמן הסדר חוב, כל כסף ממכירת נכס או יחידות בקרן הולך קודם לחוב. אם החוב נסגר לפני שנמצא קונה, המכירה המהירה מתבטלת והנכס נשאר שלך.',
]);
/* ---------------------------------------------------------------- the enforced arrangement (rules ≥ 5; 03-ECONOMY §22) */
/**
 * Once the write-off ceiling of a life is used up, a debt that is still above what the household can carry is not
 * written off and does not go on growing either. It becomes an ENFORCED arrangement:
 *   • the balance is frozen — no interest is added to it any more;
 *   • on every pay day ECON.v5.enforced.garnishBp of the net pay above a protected minimum (ECON.v5.enforced.protect ₪ at
 *     the month's prices) goes straight to the debt; the rest of the pay is the player's to live on;
 *   • nothing new is lent: no overdraft, no loan, and a bill that cannot be paid does not become a debt (pay() above) —
 *     the lifestyle is frugal and stays frugal; every property that is still owned is put up for a quick sale;
 *   • the way out: the balance is paid (from the pay-day share, from an early repayment, from a sale), or
 *     ECON.v5.enforced.exitMonths months in which a salary came in and its share was taken — then what is left is closed.
 */
export const enforcedOf = (st) => (st.arrangement && st.arrangement.enforced ? st.arrangement.enforced : null);
function enforce(st) {
  const a = st.arrangement; if (!a || a.enforced) return;
  a.enforced = { since: st.month, months: 0, taken: 0, covered: 0 }; a.rateBp = 0; a.missed = 0; st.record.enforced = (st.record.enforced || 0) + 1;
  st.household.lifestyle = 'frugal'; st.overdraft.limit = 0;
  const h = st.household; if (h.housing.kind === 'rent') { const room = indexed(S(ECON.housing.room.rent), st.macro.cpiPpm); h.housing = { kind: 'room', cost: room, cpiAt: st.macro.cpiPpm, since: st.month }; note(st, 'moved-room', room); }   // the cheapest roof the game knows
  if (st.world) for (const p of st.world.props) if (p.status !== 'sold' && !(p.listing && p.listing.forced)) { if (forceList(st, p.id).ok) note(st, 'collapse-forced-sale', p.id); }
  note(st, 'arrangement-enforced', a.balance);
}
/** Pay day (sim/month.js tickOpen, after the salary came in): the share of the pay that goes to an enforced arrangement. → the sum taken */
export function stepGarnish(st, netSalary, K) {
  const a = st.arrangement, e = a && a.enforced; if (!e || !(netSalary > 0)) return 0;
  const E = ECON.v5.enforced, protect = indexed(S(E.protect), st.macro.cpiPpm), amt = Math.min(a.balance, st.household.cash, pctBp(Math.max(0, netSalary - protect), E.garnishBp));
  if (amt > 0) { post(st, K('garnish'), 'arrangement-garnish', 'הסדר כפוי — חלק מהשכר לחוב', [['L:arrangement', amt], ['A:cash', -amt]]); st.household.cash -= amt; a.balance -= amt; a.paid += amt; e.taken += amt; }
  e.months += 1;
  if (a.balance === 0) { endArrangement(st); return amt; }
  if (e.months >= E.exitMonths && debtCover(st) - st.household.cash <= 0) {      // the years were served: what is left is closed (after whatever is in the account above one month of costs)
    const keep = monthlyOutgo(st), fromCash = Math.max(0, Math.min(a.balance, st.household.cash - keep));
    if (fromCash > 0) { post(st, K('discharge-pay'), 'arrangement-extra', 'הסדר כפוי — תשלום אחרון מהחשבון', [['L:arrangement', fromCash], ['A:cash', -fromCash]]); st.household.cash -= fromCash; a.balance -= fromCash; a.paid += fromCash; }
    const rest = a.balance;
    if (rest > 0) { post(st, K('discharge'), 'arrangement-discharge', 'הסדר כפוי — סיום אחרי התקופה שנקבעה', [['L:arrangement', rest], ['I:relief', -rest]]); a.balance = 0; st.record.discharged = (st.record.discharged || 0) + rest; note(st, 'arrangement-discharged', rest); }
    endArrangement(st);
  }
  return amt;
}
/** The rules of the enforced arrangement, as the arrangement and status screens print them. */
export function enforcedView(st) {
  const a = st.arrangement, e = a && a.enforced; if (!e) return null;
  const E = ECON.v5.enforced, protect = indexed(S(E.protect), st.macro.cpiPpm), np = st.job ? netPay(st.job.gross) : 0, next = Math.min(a.balance, pctBp(Math.max(0, np - protect), E.garnishBp)), left = Math.max(0, E.exitMonths - e.months);
  const pcT = (bp) => (bp / 100).toFixed(0) + '%';
  return { since: e.since, months: e.months, exitMonths: E.exitMonths, left, taken: e.taken, covered: e.covered || 0, protect, garnishBp: E.garnishBp, next, balance: a.balance,
    title: 'הסדר כפוי',
    rules: [
      `החוב קפוא: ${fmt(a.balance)}. לא מתווספת עליו ריבית, והוא לא יכול לגדול.`,
      `בכל יום משכורת ${pcT(E.garnishBp)} מהשכר נטו שמעל ${fmt(protect)} עוברים ישר לחוב. ${fmt(protect)} הראשונים מוגנים ונשארים למחיה.` + (np > 0 ? ` לפי השכר של היום: ${fmt(next)} בחודש.` : ' כרגע אין שכר, ולכן לא יורד כלום — וגם החודש לא נספר.'),
      'אין אשראי חדש: אין מינוס, אין הלוואה, אין קנייה בתשלומים. רמת החיים חסכונית עד שההסדר נגמר.',
      'חשבון שאין ממה לשלם אותו לא הופך לחוב חדש: המינימום מכוסה בקצבת קיום, ושום דבר לא נוסף לחוב. חודש כזה שוחק: אנרגיה −1. מי ששכר דירה עבר לחדר בדירת שותפים.',
      `הדרך החוצה: לשלם את היתרה (גם בפירעון מוקדם במסך "תוכנית"), או ${E.exitMonths} חודשים שבהם נכנסה משכורת והחלק שלה ירד. עד עכשיו נספרו ${e.months}, נשארו ${left}. אחריהם מה שנשאר מהחוב נסגר.`,
    ],
    line: `הסדר כפוי: חוב קפוא של ${fmt(a.balance)}, ${pcT(E.garnishBp)} מהשכר שמעל ${fmt(protect)} יורדים בכל יום משכורת. נשארו ${left} חודשי תשלום, או לשלם את היתרה.` };
}
export function startArrangement(st, K = (s) => 'm' + st.month + ':' + s) {
  const A = ECON.arrangement, m = st.month, h = st.household, od = st.overdraft, ar = st.arrears, a0 = st.arrangement;
  const seized = seizeAssets(st), secured = st.loans.filter((l) => securedLoan(st, l)), join = st.loans.filter((l) => !secured.includes(l));
  for (const l of secured) { l.missed = 0; l.payment = annuity(l.balance, l.rateBp, Math.max(1, l.monthsLeft)); }   // stays a secured loan; its property is on a quick sale
  const keepSeized = (a) => { if (seized.fund || seized.pending || seized.props.length) a.seized = { m, fund: (a.seized ? a.seized.fund : 0) + seized.fund, pending: seized.pending, props: [...new Set([...(a.seized ? a.seized.props : []), ...seized.props])] }; };
  if (a0 && rulesOf(st).debtCap && a0.count >= ECON.v3.arrangement.maxCount) {
    // the arrangement was already re-spread as often as it can be: the new unpaid bills join it WITHOUT a fee and without
    // a new plan, and the total is held under the ceiling. The debt can no longer grow from here.
    const lines = []; let moved = 0;
    for (const l of join) { lines.push(['L:loan:' + l.id, l.balance]); moved += l.balance; }
    if (od.balance > 0) { lines.push(['L:overdraft', od.balance]); moved += od.balance; }
    if (ar.balance > 0) { lines.push(['L:arrears', ar.balance]); moved += ar.balance; }
    lines.push(['L:arrangement', -moved]);
    post(st, K('arrangement'), 'arrangement', 'הסדר חוב — צירוף חשבונות שלא שולמו', lines);
    keepSeized(a0);
    st.loans = secured; od.balance = 0; od.limit = 0; ar.balance = 0; ar.streak = 0;
    a0.balance += moved; a0.total += moved; a0.capped = true; a0.folds = (a0.folds || 0) + 1;
    a0.payment = annuity(a0.balance, a0.rateBp, Math.max(1, a0.monthsLeft));
    h.lifestyle = 'frugal'; note(st, 'arrangement-fold', moved);
    capArrangement(st, K);
    return a0;
  }
  const lines = []; let moved = 0;
  for (const l of join) { lines.push(['L:loan:' + l.id, l.balance]); moved += l.balance; }
  if (od.balance > 0) { lines.push(['L:overdraft', od.balance]); moved += od.balance; }
  if (ar.balance > 0) { lines.push(['L:arrears', ar.balance]); moved += ar.balance; }
  const fee = pctBp(moved, A.feeBp);
  lines.push(['X:fees', fee], ['L:arrangement', -(moved + fee)]);
  post(st, K('arrangement'), 'arrangement', a0 ? 'הסדר חוב — פריסה מחדש' : 'הסדר חוב', lines);
  st.loans = secured; od.balance = 0; od.limit = 0; ar.balance = 0; ar.streak = 0;
  const balance = (a0 ? a0.balance : 0) + moved + fee, rateBp = a0 ? a0.rateBp : st.macro.primeBp;
  st.arrangement = { start: a0 ? a0.start : m, restart: m, count: (a0 ? a0.count : 0) + 1, total: balance, balance, rateBp, months: A.months, monthsLeft: A.months,
    payment: annuity(balance, rateBp, A.months), missed: 0, paid: a0 ? a0.paid : 0 };
  if (a0 && a0.seized) st.arrangement.seized = a0.seized; if (a0 && a0.fromSales) st.arrangement.fromSales = a0.fromSales;
  keepSeized(st.arrangement);
  st.record.arrangements += 1;
  const cheap = indexed(S(A.cheapRoom), st.macro.cpiPpm);
  if (h.housing.kind === 'rent' && h.housing.cost > cheap) { note(st, 'moved', h.housing.cost - cheap); h.housing.cost = cheap; h.housing.cpiAt = st.macro.cpiPpm; h.housing.since = m; }
  h.lifestyle = 'frugal';
  note(st, a0 ? 'arrangement-more' : 'arrangement-start', balance);
  return st.arrangement;
}
function endArrangement(st) {
  st.arrangement = null; st.record.lastEnd = st.month; note(st, 'arrangement-end');
  if (st.world) for (const p of st.world.props) if (p.status === 'listed' && p.listing && p.listing.forced) releaseForced(st, p.id);      // the debt is paid: nothing forces the sale any more
}
/** The fixed monthly payment, from cash only. A month that cannot pay adds its interest to the debt and makes the plan one month longer. → missed */
function payArrangement(st, K) {
  const a = st.arrangement, h = st.household, interest = monthInterest(a.balance, a.rateBp), due = arrangementDue(st);
  if (h.cash >= due) {
    const principal = due - interest;
    post(st, K('arrangement-pay'), 'arrangement-payment', 'תשלום הסדר חוב', [['X:interest', interest], ['L:arrangement', principal], ['A:cash', -due]]);
    h.cash -= due; a.balance -= principal; a.paid += principal; a.missed = 0; a.monthsLeft = Math.max(a.balance > 0 ? 1 : 0, a.monthsLeft - 1);
    if (a.balance === 0) endArrangement(st);
    return false;
  }
  if (interest > 0) post(st, K('arrangement-miss'), 'arrangement-missed', 'הסדר חוב — תשלום שלא שולם', [['X:interest', interest], ['L:arrangement', -interest]]);
  a.balance += interest; a.missed += 1; note(st, 'arrangement-missed', a.missed);
  return true;
}
/** Step 8 (part) — what a collapse does: the end of the game on rules 1, a debt arrangement on rules ≥ 2. */
export function stepCollapse(st, K) {
  if (!collapsed(st)) { if (st.arrangement && st.arrangement.capped) capArrangement(st, K); return false; }   // interest of missed payments never lifts a capped debt over the ceiling
  if (rulesOf(st).arrangement) startArrangement(st, K);
  else { st.status = 'bankrupt'; st.endedMonth = st.month; note(st, 'bankrupt'); }
  return true;
}
