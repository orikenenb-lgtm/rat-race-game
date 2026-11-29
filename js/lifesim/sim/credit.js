// מסלול חיים — household bills and credit: living costs, the bank's loan checks, paying a bill (cash → overdraft → unpaid),
// the amortising prime-linked loan, missed payments, early repayment, clearing debts, the collapse check
// (docs/life-sim/03-ECONOMY.md §4–5). 2 draws of the `shock` stream every month. Pure.
import { next, intStep } from '../rng.js';
import { S, pctBp, monthInterest, indexed, annuity } from '../money.js';
import { post } from '../ledger.js';
import { ECON, rulesOf } from '../content/economy.js';
import { note } from './util.js';
import { netPay } from './work.js';

const C = ECON.credit;

export const livingCost = (st, lifestyle = st.household.lifestyle) => indexed(S(ECON.living[st.household.housing.kind][lifestyle]), st.macro.cpiPpm);
export const loanPayments = (st) => st.loans.reduce((s, l) => s + Math.min(l.payment, l.balance + monthInterest(l.balance, l.rateBp)), 0);
/** This month's payment of a running debt arrangement (0 when there is none). */
export const arrangementDue = (st) => { const a = st.arrangement; if (!a) return 0; const i = monthInterest(a.balance, a.rateBp); return Math.min(Math.max(a.payment, i + 1), a.balance + i); };
/** What a normal month costs now: housing + living + family + loan payments (+ the payment of a debt arrangement). */
export const monthlyOutgo = (st) => st.household.housing.cost + livingCost(st) + (st.household.obligation ? st.household.obligation.amount : 0) + loanPayments(st) + arrangementDue(st);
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
  if (amount > np * C.maxSalaryMultiple) return { ok: false, reason: 'too-large' };
  const rateBp = st.macro.primeBp + (st.household.guarantor ? C.spreadGuarBp : C.spreadBp);
  const payment = annuity(amount, rateBp, months);
  const maxPayment = pctBp(np, C.maxDtiBp) - loanPayments(st);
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
  post(st, key, kind, memo, [[acct, amount], ['A:cash', -fromCash], ['L:overdraft', -fromOd], ['L:arrears', -unpaid]]);
  h.cash -= fromCash; od.balance += fromOd; st.arrears.balance += unpaid;
  return { paid: fromCash + fromOd, unpaid };
}

function payLoan(st, l, K) {
  const rateBp = st.macro.primeBp + l.spreadBp;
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
  if (!Object.prototype.hasOwnProperty.call(H, to) || h.housing.kind === 'family' || h.housing.kind === to || (to === 'rent' && st.arrangement)) { note(st, 'move-refused', String(to)); return false; }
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
  pay(st, K('housing'), 'housing', h.housing.kind === 'family' ? 'השתתפות בהוצאות הבית' : h.housing.kind === 'room' ? 'שכר דירה — חדר בדירת שותפים' : 'שכר דירה', 'X:housing', h.housing.cost);
  pay(st, K('living'), 'living', 'מחיה', 'X:living', livingCost(st));
  if (h.obligation) pay(st, K('family'), 'family', h.obligation.label, 'X:family', h.obligation.amount);
  pay(st, K('od-interest'), 'interest', 'ריבית על המינוס', 'X:interest', odInterest);
  if (arInterest > 0) { post(st, K('arrears-interest'), 'interest', 'ריבית פיגורים', [['X:interest', arInterest], ['L:arrears', -arInterest]]); st.arrears.balance += arInterest; }
  let missedNow = false;
  for (const l of st.loans) { if (payLoan(st, l, K).missed) missedNow = true; }
  if (st.arrangement && payArrangement(st, K)) missedNow = true;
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
  st.loans = st.loans.filter((l) => { if (l.balance > 0) return true; note(st, 'loan-closed', l.id); return false; });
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
  st.overdraft.limit = st.arrangement ? 0 : Math.max(S(C.overdraftBase), st.job && st.job.since < m ? pctBp(netPay(st.job.gross), C.overdraftSalaryBp) : 0);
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
 */
/** The ceiling of a debt arrangement on rules ≥ 3: `capMonths` months of what this household itself costs (no debt payments). */
export const debtCap = (st) => (st.household.housing.cost + livingCost(st, 'frugal') + (st.household.obligation ? st.household.obligation.amount : 0)) * ECON.v3.arrangement.capMonths;
/** rules ≥ 3: whatever of a capped arrangement is above the ceiling is written off (and recorded). → the amount written off */
export function capArrangement(st, K = (s) => 'm' + st.month + ':' + s) {
  const a = st.arrangement; if (!a || !a.capped) return 0;
  const cap = debtCap(st), over = a.balance - cap; if (over <= 0) return 0;
  post(st, K('arrangement-cap'), 'arrangement-cap', 'הסדר חוב — מחיקה מעל התקרה', [['L:arrangement', over], ['I:relief', -over]]);
  a.balance = cap; a.written = (a.written || 0) + over; a.payment = annuity(a.balance, a.rateBp, Math.max(1, a.monthsLeft));
  st.record.written = (st.record.written || 0) + over; note(st, 'debt-capped', over);
  return over;
}
export function startArrangement(st, K = (s) => 'm' + st.month + ':' + s) {
  const A = ECON.arrangement, m = st.month, h = st.household, od = st.overdraft, ar = st.arrears, a0 = st.arrangement;
  if (a0 && rulesOf(st).debtCap && a0.count >= ECON.v3.arrangement.maxCount) {
    // the arrangement was already re-spread as often as it can be: the new unpaid bills join it WITHOUT a fee and without
    // a new plan, and the total is held under the ceiling. The debt can no longer grow from here.
    const lines = []; let moved = 0;
    for (const l of st.loans) { lines.push(['L:loan:' + l.id, l.balance]); moved += l.balance; }
    if (od.balance > 0) { lines.push(['L:overdraft', od.balance]); moved += od.balance; }
    if (ar.balance > 0) { lines.push(['L:arrears', ar.balance]); moved += ar.balance; }
    lines.push(['L:arrangement', -moved]);
    post(st, K('arrangement'), 'arrangement', 'הסדר חוב — צירוף חשבונות שלא שולמו', lines);
    st.loans = []; od.balance = 0; od.limit = 0; ar.balance = 0; ar.streak = 0;
    a0.balance += moved; a0.total += moved; a0.capped = true; a0.folds = (a0.folds || 0) + 1;
    a0.payment = annuity(a0.balance, a0.rateBp, Math.max(1, a0.monthsLeft));
    h.lifestyle = 'frugal'; note(st, 'arrangement-fold', moved);
    capArrangement(st, K);
    return a0;
  }
  const lines = []; let moved = 0;
  for (const l of st.loans) { lines.push(['L:loan:' + l.id, l.balance]); moved += l.balance; }
  if (od.balance > 0) { lines.push(['L:overdraft', od.balance]); moved += od.balance; }
  if (ar.balance > 0) { lines.push(['L:arrears', ar.balance]); moved += ar.balance; }
  const fee = pctBp(moved, A.feeBp);
  lines.push(['X:fees', fee], ['L:arrangement', -(moved + fee)]);
  post(st, K('arrangement'), 'arrangement', a0 ? 'הסדר חוב — פריסה מחדש' : 'הסדר חוב', lines);
  st.loans = []; od.balance = 0; od.limit = 0; ar.balance = 0; ar.streak = 0;
  const balance = (a0 ? a0.balance : 0) + moved + fee, rateBp = a0 ? a0.rateBp : st.macro.primeBp;
  st.arrangement = { start: a0 ? a0.start : m, restart: m, count: (a0 ? a0.count : 0) + 1, total: balance, balance, rateBp, months: A.months, monthsLeft: A.months,
    payment: annuity(balance, rateBp, A.months), missed: 0, paid: a0 ? a0.paid : 0 };
  st.record.arrangements += 1;
  const cheap = indexed(S(A.cheapRoom), st.macro.cpiPpm);
  if (h.housing.kind === 'rent' && h.housing.cost > cheap) { note(st, 'moved', h.housing.cost - cheap); h.housing.cost = cheap; h.housing.cpiAt = st.macro.cpiPpm; h.housing.since = m; }
  h.lifestyle = 'frugal';
  note(st, a0 ? 'arrangement-more' : 'arrangement-start', balance);
  return st.arrangement;
}
function endArrangement(st) { st.arrangement = null; st.record.lastEnd = st.month; note(st, 'arrangement-end'); }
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
