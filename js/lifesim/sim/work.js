// מסלול חיים — work and income: pay slip, who may apply, hiring and layoff chances, steps 2 and 3 of the month and the yearly
// raise. Exactly 2 draws of the `job` stream every month (docs/life-sim/03-ECONOMY.md §3). Pure.
import { next } from '../rng.js';
import { S, pctBp, mulDiv, indexed } from '../money.js';
import { post } from '../ledger.js';
import { ECON, rulesOf } from '../content/economy.js';
import { JOBS, jobById } from '../content/jobs.js';
import { clamp, note } from './util.js';
import { payBp as famPayBp } from './family_cost.js';     // [ch9] a leave or a pause lowers the pay slip of the month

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
// rules ≥ 3: only a contact the person rolled for themselves helps an application (one per track); the contacts a family
// brings open other doors (the family firm, a guarantor, who the mentor is) — never a better chance on the open job market
const CONN_HELP_FAIR = { service: ['friend_biz'], trade: ['cousin_trade'], office: ['teacher'], family: [] };
/** Chance (bp) that an application succeeds this month: the job's base, scaled by unemployment, plus a contact and experience. */
export function hireChanceBp(st, job) {
  if (job.hireBp >= 10000) return 10000;
  let bp = mulDiv(job.hireBp, ECON.macro.start.unempBp, st.macro.unempBp);
  if (((rulesOf(st).fairOpen ? CONN_HELP_FAIR : CONN_HELP)[job.track] || []).some((c) => st.person.connections.includes(c))) bp += ECON.job.connHireBp;
  bp += Math.floor(st.work.expMonths / 12) * ECON.job.expHireBpPerYear;
  if (rulesOf(st).time && st.time.energy <= ECON.time.lowAt) bp = pctBp(bp, ECON.time.lowHireBp);   // low energy, effect 1 (time.js)
  return clamp(bp, ECON.job.hireMinBp, ECON.job.hireMaxBp);
}
/** What a position pays: the full-time gross, or the part-time share of it. */
export const grossFor = (base, hours) => (hours === 'part' ? pctBp(base, ECON.time.job.part.payBp) : base);
/**
 * Chance (bp) of losing the job this month: the job's base, scaled by unemployment. Rules ≥ 3 (`wear`): every job is a
 * little less safe (× v3.layoffBp), and a month that starts worn out — energy ≤ 3 — doubles the chance (× v3.lowLayoffBp).
 */
export function layoffChanceBp(st, job) {
  let bp = mulDiv(job.layoffBp, st.macro.unempBp, ECON.macro.start.unempBp);
  if (rulesOf(st).wear) { bp = pctBp(bp, ECON.v3.layoffBp); if (st.time.energy <= ECON.time.lowAt) bp = pctBp(bp, ECON.v3.lowLayoffBp); }
  // a position above the entry level is harder to lose: job.stableBp is written at a promotion on rules ≥ 4 (sim/career.js)
  if (st.job && st.job.id === job.id && Number.isInteger(st.job.stableBp)) bp = pctBp(bp, st.job.stableBp);
  return bp;
}

/**
 * Step 2 — quit / layoff / application (always two draws). → the job that pays this month, or null.
 * `rec` is the month's time record (time.js openMonth) on rules ≥ 2, null on rules 1: it carries the hours asked for and
 * whether work was given up this month (energy 0).
 */
export function stepWork(st, choice, rec = null) {
  const m = st.month;
  const layoffRoll = Math.floor(next(st, 'job') * 10000), hireRoll = Math.floor(next(st, 'job') * 10000);
  if (rec && st.job && st.job.base != null && rec.hours && (st.job.hours || 'full') !== rec.hours) {            // a change of hours in the same job, from this month
    st.job.hours = rec.hours; st.job.gross = grossFor(st.job.base, rec.hours); note(st, 'hours', rec.hours);
  }
  let payer = st.job && st.job.since < m ? st.job : null;        // a job pays from the month after hiring
  if (st.job && choice.quit) { st.job.ending = true; note(st, 'quit', st.job.id); }
  else if (st.job && st.job.since < m && !st.job.ending && layoffRoll < layoffChanceBp(st, jobById(st.job.id))) {
    st.job.ending = true; st.work.lastLayoff = m; note(st, 'laid-off', st.job.id);   // this month is the notice month: it is still paid
  }
  const want = jobById(choice.apply);
  if (want && canApply(st, want) && (!st.job || st.job.id !== want.id)) {
    st.work.applied += 1;
    const base = indexed(S(want.gross), st.macro.cpiPpm), hours = rec && choice.hours === 'part' ? 'part' : 'full', offer = grossFor(base, hours);
    if (hireRoll < hireChanceBp(st, want) && (!st.job || st.job.ending || offer > st.job.gross)) {
      st.job = rec ? { id: want.id, gross: offer, since: m, raises: 0, ending: false, hours, base } : { id: want.id, gross: offer, since: m, raises: 0, ending: false };
      note(st, 'hired', want.id);
    }
  }
  if (payer && rec && rec.dropped === 'work') { payer = null; note(st, 'unpaid-leave'); }   // energy 0: the month of work was given up
  return payer;
}

/** Step 3 — salary (gross → tax → net; extra shifts are part of the same pay slip) and family support. → net salary of the month. */
export function stepIncome(st, payer, K, rec = null) {
  const h = st.household; let netSalary = 0;
  if (payer) {
    const extra = rec && rec.blocks.extra > 0 ? rec.blocks.extra * Math.floor((payer.base || payer.gross) / ECON.time.extra.payDivisor) : 0;
    // wear (rules ≥ 3): a month that started with energy 0 has sick days — the slip is 90 % of the month's pay
    const sick = rulesOf(st).wear && rec && rec.energy.before === 0;
    if (sick) { rec.sick = true; note(st, 'sick-days', ECON.v3.zeroPayBp); }
    const gross0 = sick ? pctBp(payer.gross + extra, ECON.v3.zeroPayBp) : payer.gross + extra, fbp = famPayBp(st), gross = fbp === 10000 ? gross0 : pctBp(gross0, fbp), tax = taxOn(gross); netSalary = gross - tax;      // [ch9] fbp: the share of the slip a leave or a pause leaves
    // rules ≥ 5: an advance that was paid on the bills day of the hiring month (stepAdvance) is taken off this slip — the
    // month's pay is the same sum, part of it simply arrived earlier
    const adv = payer.adv > 0 ? Math.min(payer.adv, netSalary) : 0;
    post(st, K('salary'), 'salary', jobById(payer.id).name + (extra ? ' (כולל משמרות נוספות)' : '') + (adv ? ' (אחרי המקדמה שכבר התקבלה)' : ''), [['A:cash', netSalary - adv], ['X:tax', tax], ['I:salary', -(gross - adv)]]);
    if (adv) { payer.adv -= adv; if (payer.adv <= 0) delete payer.adv; }
    h.cash += netSalary - adv; st.work.employedMonths += 1;
    if (payer.hours === 'part') { st.work.partMonths += 1; if (st.work.partMonths % ECON.time.job.part.expEvery === 0) st.work.expMonths += 1; }   // part-time: experience at half speed
    else st.work.expMonths += 1;
    if (rec) rec.paidExtra = extra;
  }
  const sup = supportDue(st, !!payer);
  if (sup > 0) { post(st, K('support'), 'support', 'תמיכה מהמשפחה', [['A:cash', sup], ['I:support', -sup]]); h.cash += sup; }
  if (h.support && h.support.monthsLeft != null && h.support.monthsLeft > 0) h.support.monthsLeft -= 1;
  return netSalary;
}

/**
 * Bills day of the hiring month, rules ≥ 5 (ECON.v5.advanceBp): a new worker who got no pay this month receives an advance
 * on the first salary — a share of its net — and the first pay slip is smaller by exactly that sum. → the advance (agorot)
 */
export function stepAdvance(st, K, netSalary) {
  const bp = rulesOf(st).v5 ? ECON.v5.advanceBp : 0, j = st.job;
  if (!(bp > 0) || !j || j.since !== st.month || j.ending || j.adv || netSalary > 0) return 0;
  const adv = pctBp(netPay(j.gross), bp); if (adv <= 0) return 0;
  post(st, K('advance'), 'advance', 'מקדמה על חשבון המשכורת הראשונה — ' + jobById(j.id).name, [['A:cash', adv], ['I:salary', -adv]]);
  st.household.cash += adv; j.adv = adv; note(st, 'advance', adv);
  return adv;
}

/** Step 8 (part) — the yearly raise: merit (halved in a slowdown) + inflation. */
export function yearlyRaise(st) {
  const m = st.month;
  if (st.job && st.job.since < m && !st.job.ending && (m - st.job.since) % ECON.job.raiseEvery === 0) {
    const j = jobById(st.job.id); let merit = st.macro.regime === 'slow' ? Math.floor(j.raiseBp / 2) : j.raiseBp;
    if (rulesOf(st).v4) merit = pctBp(merit, ECON.v4.meritBp);
    if (st.job.base != null) { st.job.base += pctBp(st.job.base, merit + st.macro.inflBp); st.job.gross = grossFor(st.job.base, st.job.hours); }
    else st.job.gross += pctBp(st.job.gross, merit + st.macro.inflBp);
    st.job.raises += 1; note(st, 'raise', st.job.gross);
  }
}
