// מסלול חיים — the study track (brief v2 §17 "לימודים: משך, עלות, עומס והזדמנויות"). Pure.
// time.js already prices a study month (2 or 3 blocks, −1 energy, "a month that starts with low energy does not count") and
// accepts study blocks only while state.study exists and is not paused. This file is the engine behind it:
//   enrol      the registration fee is paid at once and is never returned; the rest of the tuition is a monthly payment
//   a month    (bills day) the payment of the month is charged like any bill — unpaid, it becomes an unpaid bill — and the
//              study blocks the month really had (time record) are added to the progress, if the month counted
//   pause      no payment and no progress; limited in total (courses.pauseMax); time.js refuses study blocks meanwhile
//   finish     when the blocks are done: what is left of the tuition is charged, the certificate is recorded
//              (state.world.certs) and the skill rises by one. A certificate opens options (content/study/courses.js
//              `opens`); it never hires anyone — an application keeps the chance of its job.
//   lapse      a course not finished within courses.maxMonths, or paused too long, ends with nothing returned
// Ledger: X:study (tuition). Every key carries the month and the enrolment number, so a month can be charged once.
import { S, indexed, pctBp, fmt } from '../money.js';
import { post } from '../ledger.js';
import { ECON, rulesOf } from '../content/economy.js';
import { fundRealisable } from './invest.js';
import { COURSES, courseById } from '../content/study/courses.js';
import { signal } from '../clock.js';
import { pay } from './credit.js';
import { note } from './util.js';
import { remember } from './history.js';

export { COURSES, courseById };
const priceOf = (st, c, what) => indexed(S(c[what]), st.macro.cpiPpm);
/** A partial scholarship is a RULE, not luck: little money in the account at registration (courses.scholarshipCash). */
/** What the scholarship's means test counts: the cash and everything that is as good as cash — the fund's units at what
 *  a sale today would leave, and sales already on their way to the account (moving the cash into the fund hides nothing). */
export const means = (st) => st.household.cash + (st.world ? fundRealisable(st) : 0);
export const scholarship = (st, c) => (means(st) < priceOf(st, c, 'scholarshipCash') ? c.scholarshipBp : 0);
/** What registering would mean today. Changes nothing. → {ok, course, tuition, deposit, monthly, payments, months:[fast, slow]} | {ok:false, reason, text} */
export function enrolQuote(st, id, { scholarship: ask = false } = {}) {
  const c = courseById(id); if (!c) return { ok: false, reason: 'no-course', text: 'אין מסלול לימודים כזה.' };
  if (!rulesOf(st).time) return { ok: false, reason: 'rules', text: 'החיים האלה מתנהלים לפי כללים ישנים, בלי תכנון זמן. אפשר לעבור לכללים החדשים ואז להירשם.' };
  if (st.study) return { ok: false, reason: 'studying', text: 'כבר יש מסלול לימודים פעיל.' };
  if (st.world.certs[c.gives.cert] != null) return { ok: false, reason: 'done', text: 'התעודה הזאת כבר אצלך.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב אי אפשר להירשם ללימודים בתשלומים.' };
  const off = ask ? scholarship(st, c) : 0, full = priceOf(st, c, 'tuition'), tuition = full - pctBp(full, off), deposit = Math.min(tuition, priceOf(st, c, 'deposit'));
  if (ask && !off) return { ok: false, reason: 'no-scholarship', text: `המלגה החלקית ניתנת למי שיש לו פחות מ־${fmt(priceOf(st, c, 'scholarshipCash'))} ביום ההרשמה — בחשבון, ביחידות בקרן ובכסף ממכירה שעוד בדרך יחד. אצלך יש ${fmt(means(st))}.` };
  if (st.household.cash < deposit) return { ok: false, reason: 'no-cash', text: `דמי ההרשמה הם ${fmt(deposit)}, ואין סכום כזה בחשבון.` };
  const monthly = Math.ceil((tuition - deposit) / c.payments);
  return { ok: true, course: c.id, tuition, full, offBp: off, deposit, monthly, payments: c.payments, need: c.need, months: [Math.ceil(c.need / 3), Math.ceil(c.need / 2)], maxMonths: c.maxMonths };
}
export function enrol(st, id, opt = {}) {
  const q = enrolQuote(st, id, opt); if (!q.ok) return q;
  const c = courseById(id), w = st.world; w.studyN += 1;
  post(st, 'm' + st.month + ':study:' + w.studyN + ':deposit', 'study', 'דמי הרשמה — ' + c.name, [['X:study', q.deposit], ['A:cash', -q.deposit]]);
  st.household.cash -= q.deposit;
  st.study = { id: c.id, n: w.studyN, start: st.month, tuition: q.tuition, paid: q.deposit, left: q.tuition - q.deposit, monthly: q.monthly, progress: 0, need: c.need, paused: false, pausedMonths: 0, months: 0, counted: 0, offBp: q.offBp };
  remember(st, 'il', 'study:' + c.id, 'study-start', { tuition: q.tuition, deposit: q.deposit, offBp: q.offBp }); note(st, 'study-start', q.tuition);
  return { ...q, ok: true };
}
export function setPaused(st, paused) {
  const s = st.study; if (!s) return { ok: false, reason: 'no-study', text: 'אין מסלול לימודים פעיל.' };
  if (!!paused === s.paused) return { ok: false, reason: 'same', text: paused ? 'הלימודים כבר בהפסקה.' : 'הלימודים כבר פעילים.' };
  const c = courseById(s.id);
  if (paused && s.pausedMonths >= c.pauseMax) return { ok: false, reason: 'pause-used', text: `כל ${c.pauseMax} חודשי ההפסקה שהמסלול מאפשר כבר נוצלו.` };
  s.paused = !!paused; note(st, paused ? 'study-paused' : 'study-resumed');
  return { ok: true, paused: s.paused, left: c.pauseMax - s.pausedMonths };
}
export function drop(st) {
  const s = st.study; if (!s) return { ok: false, reason: 'no-study', text: 'אין מסלול לימודים פעיל.' };
  end(st, 'study-dropped'); return { ok: true, paid: s.paid };
}
function end(st, why) {
  const s = st.study; remember(st, 'il', 'study:' + s.id, why, { paid: s.paid, progress: s.progress, need: s.need }); note(st, why, s.progress); st.study = null;
}
/**
 * The study part of bills day. `rec` is the month's time record (null on rules 1). → {charged, unpaid, counted, finished, lapsed} | null
 */
export function stepStudy(st, rec) {
  const s = st.study; if (!s) return null;
  const c = courseById(s.id); if (!c) return null;               // a study record this engine did not create (it only takes time — time.js)
  const K = (x) => 'm' + st.month + ':study:' + s.n + ':' + x, out = { charged: 0, unpaid: 0, counted: 0, finished: false, lapsed: false };
  if (s.paused) { s.pausedMonths += 1; if (s.pausedMonths > c.pauseMax) { out.lapsed = true; end(st, 'study-lapsed'); } return out; }
  // rules ≥ 4: a month that started worn out is a month off (time.js planMonth took the blocks back): nothing is charged,
  // nothing counts, the deadline moves a month — up to ECON.v4.study.autoPauseMax such months, then the deadline stands
  if (rec && rec.studyOff && rulesOf(st).v4) {
    s.off = (s.off | 0) + 1; out.off = true; note(st, 'study-off', s.off);
    if (st.month - s.start >= c.maxMonths + Math.min(s.off, ECON.v4.study.autoPauseMax)) { out.lapsed = true; end(st, 'study-lapsed'); }
    return out;
  }
  s.months += 1;
  const due = Math.min(s.monthly, s.left);
  if (due > 0) { const r = pay(st, K('pay'), 'study', 'שכר לימוד — ' + c.name, 'X:study', due); s.left -= due; s.paid += due; out.charged = due; out.unpaid = r.unpaid; }
  const blocks = rec && rec.blocks ? rec.blocks.study | 0 : 0;
  if (blocks > 0 && rec.studyCounts) { s.progress = Math.min(s.need, s.progress + blocks); s.counted += 1; out.counted = blocks; }
  if (s.progress >= s.need) {
    if (s.left > 0) { const r = pay(st, K('rest'), 'study', 'יתרת שכר הלימוד — ' + c.name, 'X:study', s.left); out.charged += s.left; out.unpaid += r.unpaid; s.paid += s.left; s.left = 0; }
    st.world.certs[c.gives.cert] = st.month;
    const sk = st.person.skills, before = sk[c.gives.skill] | 0; sk[c.gives.skill] = Math.min(3, before + 1);
    signal(st, 'study:' + s.n + ':done', 'study.done', { course: c.id, months: s.months });
    remember(st, 'il', 'study:' + c.id, 'study-done', { months: s.months, paid: s.paid, skill: c.gives.skill, from: before, to: sk[c.gives.skill] }); note(st, 'study-done', c.id);
    st.study = null; out.finished = true;
  } else if (st.month - s.start >= c.maxMonths + Math.min(s.off | 0, ECON.v4.study.autoPauseMax)) { out.lapsed = true; end(st, 'study-lapsed'); }
  return out;
}
/** What a screen shows about the course in progress (null when there is none). */
export function studyView(st) {
  const s = st.study; if (!s) return null;
  const c = courseById(s.id); if (!c) return null;
  return { id: c.id, name: c.name, school: c.school, progress: s.progress, need: s.need, left: s.left, paid: s.paid, tuition: s.tuition, monthly: Math.min(s.monthly, s.left), paused: s.paused,
    pauseLeft: c.pauseMax - s.pausedMonths, months: s.months, counted: s.counted, monthsLeft: Math.max(0, c.maxMonths + Math.min(s.off | 0, ECON.v4.study.autoPauseMax) - (st.month - s.start)), off: s.off | 0, opens: c.opens.slice() };
}
