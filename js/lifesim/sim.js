// מסלול חיים — the simulation core: one call to tick() = one month of life. Pure: state + the player's choices in, the same
// state mutated out. No DOM, no clock, no renderer, no storage, no Math.random — the only randomness is state.rng.
//
// Order of a month (docs/life-sim/02-ARCHITECTURE.md §4):
//   1 the economy moves (3 draws of `macro`)         2 work: layoff / application (2 draws of `job`, always)
//   3 income: salary (gross → tax → net), family support
//   4 the player's borrowing choice                    5 bills in a fixed priority: housing, living, family, interest on the
//   overdraft and on unpaid bills, loans, an unplanned expense (2 draws of `shock`, always)
//   6 early repayment choice                           7 cash clears unpaid bills, then the overdraft
//   8 month end: raise, rent indexation, job ending, overdraft limit, bankruptcy check, chapter goals, ledger compaction
// The streams are consumed the same number of times every month whatever the player chose, so the ECONOMY of a seed is the
// same for every player (macro path, shock months); only "did my application succeed" depends on what was applied for.
import { next, int, intStep } from './rng.js';
import { S, pctBp, mulDiv, monthInterest, indexed, annuity } from './money.js';
import { post, compact, monthTotals } from './ledger.js';
import { netWorth } from './state.js';
import { ECON } from './content/economy.js';
import { JOBS, jobById } from './content/jobs.js';

const C = ECON.credit;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const note = (st, t, d = null) => { st.log.push({ m: st.month, t, d }); if (st.log.length > 60) st.log.splice(0, st.log.length - 60); };

/* ---------------------------------------------------------------- derived numbers (no state change) */
export const taxOn = (gross) => pctBp(gross, ECON.tax.socialBp) + pctBp(Math.max(0, gross - S(ECON.tax.threshold)), ECON.tax.aboveBp);
export const netPay = (gross) => gross - taxOn(gross);
export const livingCost = (st, lifestyle = st.household.lifestyle) => indexed(S(ECON.living[st.household.housing.kind][lifestyle]), st.macro.cpiPpm);
export const loanPayments = (st) => st.loans.reduce((s, l) => s + Math.min(l.payment, l.balance + monthInterest(l.balance, l.rateBp)), 0);
/** What a normal month costs now: housing + living + family + loan payments. */
export const monthlyOutgo = (st) => st.household.housing.cost + livingCost(st) + (st.household.obligation ? st.household.obligation.amount : 0) + loanPayments(st);
export const supportDue = (st, working = !!st.job) => {
  const s = st.household.support; if (!s || (s.monthsLeft != null && s.monthsLeft <= 0)) return 0;
  return s.condition === 'active' && !working ? 0 : s.amount;
};
/** The numbers a screen, a bot or the advisor may read. */
export function view(st) {
  const np = st.job ? netPay(st.job.gross) : 0;
  return { netPay: np, support: supportDue(st), outgo: monthlyOutgo(st), payments: loanPayments(st), living: livingCost(st),
    netWorth: netWorth(st), odRoom: Math.max(0, st.overdraft.limit - st.overdraft.balance) };
}

function meets(st, n) {
  if (n.skill && (st.person.skills[n.skill] || 0) < n.min) return false;
  if (n.edu && st.person.edu !== n.edu) return false;
  if (n.conn && !st.person.connections.includes(n.conn)) return false;
  return true;
}
export const canApply = (st, job) => !!job && (!job.needAny || job.needAny.some((n) => meets(st, n)));
export const openJobs = (st) => JOBS.filter((j) => canApply(st, j));
const CONN_HELP = { service: ['ex_boss', 'community'], trade: ['ex_boss', 'cousin_trade'], office: ['teacher', 'family_lawyer', 'club'], family: [] };
/** Chance (bp) that an application succeeds this month: the job's base, scaled by unemployment, plus a contact and experience. */
export function hireChanceBp(st, job) {
  if (job.hireBp >= 10000) return 10000;
  let bp = mulDiv(job.hireBp, ECON.macro.start.unempBp, st.macro.unempBp);
  if ((CONN_HELP[job.track] || []).some((c) => st.person.connections.includes(c))) bp += ECON.job.connHireBp;
  bp += Math.floor(st.work.expMonths / 12) * ECON.job.expHireBpPerYear;
  return clamp(bp, ECON.job.hireMinBp, ECON.job.hireMaxBp);
}
export const layoffChanceBp = (st, job) => mulDiv(job.layoffBp, st.macro.unempBp, ECON.macro.start.unempBp);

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

/* ---------------------------------------------------------------- the month */
function stepMacro(st) {
  const M = ECON.macro, m = st.macro;
  const row = M.trans[m.regime]; let r = Math.floor(next(st, 'macro') * 1000);
  for (const k of ['boom', 'normal', 'slow']) { r -= row[k]; if (r < 0) { m.regime = k; break; } }
  const t = M.target[m.regime];
  const toward = (v, goal, step) => (v < goal ? Math.min(goal, v + step) : Math.max(goal, v - step));
  m.inflBp = clamp(toward(m.inflBp, t.inflBp, M.inflStepBp) + int(st, 'macro', -M.noiseBp, M.noiseBp), 0, 900);
  m.unempBp = clamp(toward(m.unempBp, t.unempBp, M.unempStepBp) + int(st, 'macro', -M.noiseBp, M.noiseBp), 150, 1500);
  m.cpiPpm += mulDiv(m.cpiPpm, m.inflBp, 120000);
  if (st.month % M.primeEvery === 0) {
    const want = Math.round((m.inflBp + M.primeOverInflBp) / M.primeStepBp) * M.primeStepBp;
    m.primeBp = clamp(toward(m.primeBp, want, M.primeStepBp), M.primeMinBp, M.primeMaxBp);
  }
}

/** Pay a bill: from cash, then from the overdraft up to its limit; what cannot be paid becomes an unpaid bill (arrears). */
function pay(st, key, kind, memo, acct, amount) {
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

/**
 * One month. choice = {
 *   lifestyle: 'frugal'|'normal'|'comfortable',  apply: <job id>,  quit: true,
 *   borrow: {amount (agorot), months, label?},  repay: {loanId, amount (agorot)} }   — every field optional.
 * → st (mutated). A game that ended (bankrupt) does not move.
 */
export function tick(st, choice = {}) {
  if (st.status !== 'active') return st;
  st.month += 1;
  const m = st.month, h = st.household, K = (s) => 'm' + m + ':' + s;
  if (choice.lifestyle && ECON.lifestyles.includes(choice.lifestyle)) h.lifestyle = choice.lifestyle;

  // 1 — the economy
  stepMacro(st);

  // 2 — work (always two draws)
  const layoffRoll = Math.floor(next(st, 'job') * 10000), hireRoll = Math.floor(next(st, 'job') * 10000);
  const payer = st.job && st.job.since < m ? st.job : null;        // a job pays from the month after hiring
  if (st.job && choice.quit) { st.job.ending = true; note(st, 'quit', st.job.id); }
  else if (st.job && st.job.since < m && !st.job.ending && layoffRoll < layoffChanceBp(st, jobById(st.job.id))) {
    st.job.ending = true; st.work.lastLayoff = m; note(st, 'laid-off', st.job.id);   // this month is the notice month: it is still paid
  }
  const want = jobById(choice.apply);
  if (want && canApply(st, want) && (!st.job || st.job.id !== want.id)) {
    st.work.applied += 1;
    if (hireRoll < hireChanceBp(st, want) && (!st.job || st.job.ending || indexed(S(want.gross), st.macro.cpiPpm) > st.job.gross)) {
      st.job = { id: want.id, gross: indexed(S(want.gross), st.macro.cpiPpm), since: m, raises: 0, ending: false };
      note(st, 'hired', want.id);
    }
  }

  // 3 — income
  let netSalary = 0;
  if (payer) {
    const tax = taxOn(payer.gross); netSalary = payer.gross - tax;
    post(st, K('salary'), 'salary', jobById(payer.id).name, [['A:cash', netSalary], ['X:tax', tax], ['I:salary', -payer.gross]]);
    h.cash += netSalary; st.work.employedMonths += 1; st.work.expMonths += 1;
  }
  const sup = supportDue(st, !!payer);
  if (sup > 0) { post(st, K('support'), 'support', 'תמיכה מהמשפחה', [['A:cash', sup], ['I:support', -sup]]); h.cash += sup; }
  if (h.support && h.support.monthsLeft != null && h.support.monthsLeft > 0) h.support.monthsLeft -= 1;

  // 4 — borrowing
  if (choice.borrow) {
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

  // 5 — bills, in a fixed priority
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

  // 6 — early repayment (from cash only)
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

  // 7 — cash clears unpaid bills first, then the overdraft
  const toAr = Math.min(h.cash, st.arrears.balance);
  if (toAr > 0) { post(st, K('arrears-pay'), 'settle', 'תשלום חשבונות שלא שולמו', [['L:arrears', toAr], ['A:cash', -toAr]]); h.cash -= toAr; st.arrears.balance -= toAr; }
  const toOd = Math.min(h.cash, st.overdraft.balance);
  if (toOd > 0) { post(st, K('od-pay'), 'settle', 'כיסוי המינוס', [['L:overdraft', toOd], ['A:cash', -toOd]]); h.cash -= toOd; st.overdraft.balance -= toOd; }

  // 8 — month end
  if (st.job && st.job.since < m && !st.job.ending && (m - st.job.since) % ECON.job.raiseEvery === 0) {
    const j = jobById(st.job.id); const merit = st.macro.regime === 'slow' ? Math.floor(j.raiseBp / 2) : j.raiseBp;
    st.job.gross += pctBp(st.job.gross, merit + st.macro.inflBp); st.job.raises += 1; note(st, 'raise', st.job.gross);
  }
  if (h.housing.kind === 'rent' && (m - h.housing.since) % ECON.rentIndexEvery === 0) {
    h.housing.cost = mulDiv(h.housing.cost, st.macro.cpiPpm, h.housing.cpiAt); h.housing.cpiAt = st.macro.cpiPpm;
  }
  if (st.job && st.job.ending) st.job = null;
  st.overdraft.limit = Math.max(S(C.overdraftBase), st.job && st.job.since < m ? pctBp(netPay(st.job.gross), C.overdraftSalaryBp) : 0);
  st.arrears.streak = st.arrears.balance > 0 ? st.arrears.streak + 1 : 0;
  updateGoals(st, netSalary, missedNow);
  // collapse: unpaid bills worth three ordinary months, or one loan missed three months in a row
  if (st.arrears.balance >= monthlyOutgo(st) * C.collapseArrearsMonths || st.loans.some((l) => l.missed >= C.collapseMissed)) {
    st.status = 'bankrupt'; st.endedMonth = m; note(st, 'bankrupt');
  }
  compact(st);
  return st;
}

/** tick() on a copy: the state passed in is never touched (the UI commits the result only after the month is fully computed,
 *  so a refresh or an error in the middle of a month leaves the last saved month intact). */
export function step(st, choice = {}) { return tick(JSON.parse(JSON.stringify(st)), choice); }

/* ---------------------------------------------------------------- chapter 1 goals and the 80 % rule */
/** How many of `n` counted goals open the next chapter at `bp` (8000 = 80 %): rounded UP, integer arithmetic. */
export const goalsNeeded = (n, bp = ECON.chapter1.needBp) => Math.floor((n * bp + 9999) / 10000);
export const CHAPTER1_GOALS = Object.freeze([
  { id: 'work', track: 'career', text: 'תשעה חודשי עבודה' },
  { id: 'cushion', track: 'stability', text: 'כרית של חודשיים הוצאות בחשבון' },
  { id: 'self', track: 'stability', text: 'ארבעה חודשים רצופים שבהם השכר נטו מכסה את כל ההוצאות' },
  { id: 'clean', track: 'stability', text: 'תשעה חודשים רצופים בלי חשבון שלא שולם ובלי פיגור בהלוואה' },
  { id: 'grow', track: 'assets', text: 'השווי הנקי גדל בשלושה חודשי הוצאות מאז גיל 18' },
]);
function updateGoals(st, netSalary, missedNow) {
  const g = st.goals, c = ECON.chapter1, m = st.month;
  const t = monthTotals(st, m); let spent = 0;
  for (const k in t) if (k.startsWith('X:') && k !== 'X:tax') spent += t[k];
  g.selfStreak = netSalary > 0 && netSalary >= spent ? g.selfStreak + 1 : 0;
  g.cleanStreak = st.arrears.balance === 0 && !missedNow ? g.cleanStreak + 1 : 0;
  const outgo = monthlyOutgo(st);
  const hit = (id, ok) => { if (ok && g.done[id] == null) g.done[id] = m; };
  hit('work', st.work.employedMonths >= c.workMonths);
  hit('cushion', st.overdraft.balance === 0 && st.household.cash >= outgo * c.cushionMonths);
  hit('self', g.selfStreak >= c.selfMonths);
  hit('clean', g.cleanStreak >= c.cleanMonths);
  hit('grow', netWorth(st) >= g.openNetWorth + outgo * c.growMonths);
  if (g.completedMonth == null && chapterStatus(st).open && st.arrears.balance === 0) g.completedMonth = m;   // once
}
/** What is counted, what is done, what is missing (brief §10: "הצג בדיוק מה נספר ומה חסר"). */
export function chapterStatus(st) {
  const total = CHAPTER1_GOALS.length, need = goalsNeeded(total);
  const done = CHAPTER1_GOALS.filter((x) => st.goals.done[x.id] != null).map((x) => x.id);
  return { chapter: 1, total, need, done, missing: CHAPTER1_GOALS.filter((x) => st.goals.done[x.id] == null).map((x) => x.id), open: done.length >= need, completedMonth: st.goals.completedMonth };
}
