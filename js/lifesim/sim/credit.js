// מסלול חיים — household bills and credit: living costs, the bank's loan checks, paying a bill (cash → overdraft → unpaid),
// the amortising prime-linked loan, missed payments, early repayment, clearing debts, the collapse check
// (docs/life-sim/03-ECONOMY.md §4–5). 2 draws of the `shock` stream every month. Pure.
import { next, intStep } from '../rng.js';
import { S, pctBp, monthInterest, indexed, annuity } from '../money.js';
import { post } from '../ledger.js';
import { ECON } from '../content/economy.js';
import { note } from './util.js';
import { netPay } from './work.js';

const C = ECON.credit;

export const livingCost = (st, lifestyle = st.household.lifestyle) => indexed(S(ECON.living[st.household.housing.kind][lifestyle]), st.macro.cpiPpm);
export const loanPayments = (st) => st.loans.reduce((s, l) => s + Math.min(l.payment, l.balance + monthInterest(l.balance, l.rateBp)), 0);
/** What a normal month costs now: housing + living + family + loan payments. */
export const monthlyOutgo = (st) => st.household.housing.cost + livingCost(st) + (st.household.obligation ? st.household.obligation.amount : 0) + loanPayments(st);

/** Would the bank lend `amount` for `months`? → {ok, rateBp, payment, fee, maxPayment} | {ok:false, reason} */
export function loanOffer(st, amount, months) {
  if (!Number.isSafeInteger(amount) || amount < S(1000)) return { ok: false, reason: 'amount' };
  if (!Number.isInteger(months) || months < C.minMonths || months > C.maxMonths) return { ok: false, reason: 'months' };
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

/** Step 5 — bills in a fixed priority: housing, living, family, interest, loans, an unplanned expense. → a loan was missed this month */
export function stepBills(st, K) {
  const h = st.household;
  const odInterest = monthInterest(st.overdraft.balance, st.macro.primeBp + C.overdraftSpreadBp);
  const arInterest = monthInterest(st.arrears.balance, st.macro.primeBp + C.arrearsSpreadBp);
  pay(st, K('housing'), 'housing', h.housing.kind === 'rent' ? 'שכר דירה' : 'השתתפות בהוצאות הבית', 'X:housing', h.housing.cost);
  pay(st, K('living'), 'living', 'מחיה', 'X:living', livingCost(st));
  if (h.obligation) pay(st, K('family'), 'family', h.obligation.label, 'X:family', h.obligation.amount);
  pay(st, K('od-interest'), 'interest', 'ריבית על המינוס', 'X:interest', odInterest);
  if (arInterest > 0) { post(st, K('arrears-interest'), 'interest', 'ריבית פיגורים', [['X:interest', arInterest], ['L:arrears', -arInterest]]); st.arrears.balance += arInterest; }
  let missedNow = false;
  for (const l of st.loans) { if (payLoan(st, l, K).missed) missedNow = true; }
  const shockRoll = Math.floor(next(st, 'shock') * 10000);
  const shockSize = intStep(st, 'shock', ECON.shock.cost[0], ECON.shock.cost[1], ECON.shock.cost[2]);
  if (st.shock.quiet > 0) st.shock.quiet -= 1;
  else if (shockRoll < ECON.shock.chanceBp) {
    pay(st, K('shock'), 'shock', 'הוצאה לא צפויה', 'X:shock', indexed(S(shockSize), st.macro.cpiPpm));
    st.shock.quiet = ECON.shock.quietMonths; st.shock.count += 1; note(st, 'shock', shockSize);
  }
  return missedNow;
}

/** Step 6 — early repayment (from cash only), then closed loans leave the list. */
export function stepRepay(st, choice, K) {
  const h = st.household;
  if (choice.repay) {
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
  st.overdraft.limit = Math.max(S(C.overdraftBase), st.job && st.job.since < m ? pctBp(netPay(st.job.gross), C.overdraftSalaryBp) : 0);
  st.arrears.streak = st.arrears.balance > 0 ? st.arrears.streak + 1 : 0;
}
/** Collapse: unpaid bills worth three ordinary months, or one loan missed three months in a row. */
export const collapsed = (st) => st.arrears.balance >= monthlyOutgo(st) * C.collapseArrearsMonths || st.loans.some((l) => l.missed >= C.collapseMissed);
