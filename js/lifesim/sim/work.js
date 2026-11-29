// מסלול חיים — work and income: pay slip, who may apply, hiring and layoff chances, steps 2 and 3 of the month and the yearly
// raise. Exactly 2 draws of the `job` stream every month (docs/life-sim/03-ECONOMY.md §3). Pure.
import { next } from '../rng.js';
import { S, pctBp, mulDiv, indexed } from '../money.js';
import { post } from '../ledger.js';
import { ECON } from '../content/economy.js';
import { JOBS, jobById } from '../content/jobs.js';
import { clamp, note } from './util.js';

export const taxOn = (gross) => pctBp(gross, ECON.tax.socialBp) + pctBp(Math.max(0, gross - S(ECON.tax.threshold)), ECON.tax.aboveBp);
export const netPay = (gross) => gross - taxOn(gross);
export const supportDue = (st, working = !!st.job) => {
  const s = st.household.support; if (!s || (s.monthsLeft != null && s.monthsLeft <= 0)) return 0;
  return s.condition === 'active' && !working ? 0 : s.amount;
};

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

/** Step 2 — quit / layoff / application (always two draws). → the job that pays this month, or null. */
export function stepWork(st, choice) {
  const m = st.month;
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
  return payer;
}

/** Step 3 — salary (gross → tax → net) and family support. → net salary of the month. */
export function stepIncome(st, payer, K) {
  const h = st.household; let netSalary = 0;
  if (payer) {
    const tax = taxOn(payer.gross); netSalary = payer.gross - tax;
    post(st, K('salary'), 'salary', jobById(payer.id).name, [['A:cash', netSalary], ['X:tax', tax], ['I:salary', -payer.gross]]);
    h.cash += netSalary; st.work.employedMonths += 1; st.work.expMonths += 1;
  }
  const sup = supportDue(st, !!payer);
  if (sup > 0) { post(st, K('support'), 'support', 'תמיכה מהמשפחה', [['A:cash', sup], ['I:support', -sup]]); h.cash += sup; }
  if (h.support && h.support.monthsLeft != null && h.support.monthsLeft > 0) h.support.monthsLeft -= 1;
  return netSalary;
}

/** Step 8 (part) — the yearly raise: merit (halved in a slowdown) + inflation. */
export function yearlyRaise(st) {
  const m = st.month;
  if (st.job && st.job.since < m && !st.job.ending && (m - st.job.since) % ECON.job.raiseEvery === 0) {
    const j = jobById(st.job.id); const merit = st.macro.regime === 'slow' ? Math.floor(j.raiseBp / 2) : j.raiseBp;
    st.job.gross += pctBp(st.job.gross, merit + st.macro.inflBp); st.job.raises += 1; note(st, 'raise', st.job.gross);
  }
}
