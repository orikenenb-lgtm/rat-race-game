// מסלול חיים — promotion inside a job (brief v2 §17 "עבודה: כישורים, שעות, שכר, קידום ויציבות"). Pure.
// The entry level of a track — its pay, weekly hours (time.js), chance of being hired and of losing the job (sim/work.js) —
// is the job of content/jobs.js. This file adds the steps above it (content/jobs/ladders.js):
//   • a promotion is ASKED for — a decision of the player, never a monthly lottery;
//   • whether the request is even possible is a rule with no luck in it: months in the job at this level (halved by the
//     certificate), and the skill the step needs — or the certificate, or the long experience, that replaces it — and not
//     being worn out (energy > 3);
//   • whether there is an open position that month depends on the economy (SLOT_BP by state.macro.regime) and on a fixed
//     draw of the life's seed for that job and month — shown to the player as a chance before asking; a refusal costs
//     nothing but WAIT months until the next request;
//   • the step raises the full-time base pay (the part-time share follows) and is kept in state.job.level. A new job starts
//     again at level 1; the highest level ever reached stays in state.world.career.top (the chapter goals read it).
import { pctBp, fmt } from '../money.js';
import { ECON, rulesOf } from '../content/economy.js';
import { jobById } from '../content/jobs.js';
import { LADDERS, SLOT_BP, WAIT, HALF_WITH } from '../content/jobs/ladders.js';
import { SKILL_NAMES } from '../content/openings.js';
import { pick, formOf } from '../lang.js';
import { grossFor } from './work.js';
import { note } from './util.js';
import { draw } from './invest.js';
import { remember } from './history.js';

export { LADDERS };
export const levelOf = (st) => (st.job ? st.job.level || 1 : 0);
export const ladderOf = (st) => (st.job ? LADDERS[jobById(st.job.id).track] || null : null);
export const titleOf = (st, level = levelOf(st)) => { const l = ladderOf(st); const row = l && l.levels.find((x) => x.level === level); return row ? pick(row.title, formOf(st)) : null; };
/** Months at the current level of the current job. */
const monthsAtLevel = (st) => st.month - (st.job.levelSince != null ? st.job.levelSince : st.job.since);

/**
 * Can a promotion be asked for now, and what are the odds? Changes nothing.
 * → {ok:true, level, to, title, raise (agorot a month, gross), chanceBp, duty} | {ok:false, reason, text, missing:[text]}
 */
export function promoQuote(st) {
  if (!st.job || st.job.ending) return { ok: false, reason: 'no-job', text: 'קידום מבקשים במקום עבודה קיים.', missing: [] };
  const lad = ladderOf(st), lvl = levelOf(st), next = lad && lad.levels.find((x) => x.level === lvl + 1);
  if (!next) return { ok: false, reason: 'top', text: 'זו הדרגה הגבוהה ביותר במסלול הזה.', missing: [] };
  const c = st.world.career, certs = st.world.certs, missing = [];
  const need = certs[HALF_WITH] != null && lvl === 1 ? Math.ceil(next.months / 2) : next.months, have = monthsAtLevel(st);
  if (have < need) missing.push(`ותק: ${have} מתוך ${need} חודשים בדרגה הנוכחית` + (certs[HALF_WITH] == null && lvl === 1 ? ' (עם תעודה מספיק חצי)' : ''));
  // rules ≥ 4: the first step can be reached by plain tenure — ECON.v4.tenureForLevel2 months in the job replace the skill
  const orMonths = next.orMonths != null ? next.orMonths : rulesOf(st).v4 && next.level === 2 ? ECON.v4.tenureForLevel2 : null;
  const sk = st.person.skills[next.skill.id] | 0, byCert = next.cert && certs[next.cert] != null, byTime = orMonths != null && have >= orMonths;
  if (sk < next.skill.min && !byCert && !byTime) missing.push(`כישור: ${SKILL_NAMES[next.skill.id]} ${sk} מתוך ${next.skill.min}` + (next.cert ? ' (או תעודה מקצועית)' : '') + (orMonths != null ? ` (או ${orMonths} חודשים בדרגה הנוכחית — עד עכשיו ${have})` : ''));
  if (rulesOf(st).time && st.time.energy <= ECON.time.lowAt) missing.push('אנרגיה נמוכה: קשה לבקש קידום כשכבר שחוקים');
  if (c.lastAsk != null && st.month - c.lastAsk < WAIT && c.lastJob === st.job.id) missing.push(`אפשר לבקש שוב בעוד ${WAIT - (st.month - c.lastAsk)} חודשים`);
  const base = st.job.base != null ? st.job.base : st.job.gross, raise = grossFor(base + pctBp(base, next.raiseBp), st.job.hours) - st.job.gross;
  const title = pick(next.title, formOf(st));
  const lv = rulesOf(st).v4 ? ECON.v4.level[next.level] : null, j0 = jobById(st.job.id);
  const changes = lv ? [`הסיכון לאבד את העבודה יורד ל־${lv.layoffBp / 100}% ממה שהוא היום.`, lv.hoursAdd > 0 ? `שעות העבודה עולות ל־${j0.hoursWeek + lv.hoursAdd} בשבוע` + (j0.hoursWeek + lv.hoursAdd >= ECON.time.job.long.fromHoursWeek && j0.hoursWeek + (st.job.hoursAdd | 0) < ECON.time.job.long.fromHoursWeek ? ': משרה כזאת מורידה 3 נקודות אנרגיה בחודש במקום 2.' : '.') : 'שעות העבודה לא משתנות.'] : [];
  if (missing.length) return { ok: false, reason: 'not-yet', text: 'עדיין אי אפשר לבקש את הקידום ל' + title + '.', missing, to: next.level, title, raise, duty: next.duty, changes };
  return { ok: true, level: lvl, to: next.level, title, raise, chanceBp: SLOT_BP[st.macro.regime] || SLOT_BP.normal, duty: next.duty, changes };
}
/** Ask. → {ok:true, granted, level, title, raise} | {ok:false, …}. One request a month at most; a refusal starts the wait. */
export function askPromotion(st) {
  const q = promoQuote(st); if (!q.ok) return q;
  const c = st.world.career, j = st.job;
  c.lastAsk = st.month; c.lastJob = j.id; c.asks += 1;
  const granted = draw(st, 'promo:' + j.id + ':' + j.since + ':' + st.month) * 10000 < q.chanceBp;
  if (!granted) { note(st, 'promo-refused', q.to); remember(st, 'il', 'job:' + j.id, 'promo-refused', { to: q.to }); return { ok: true, granted: false, level: q.level, title: q.title, wait: WAIT }; }
  const base = j.base != null ? j.base : j.gross, up = base + pctBp(base, ladderOf(st).levels.find((x) => x.level === q.to).raiseBp), before = j.gross;
  if (j.base != null) { j.base = up; j.gross = grossFor(up, j.hours); } else j.gross = up;
  j.level = q.to; j.levelSince = st.month; c.top = Math.max(c.top, q.to); c.promos += 1;
  // rules ≥ 4: the position changes more than the pay — it is harder to lose (sim/work.js reads job.stableBp) and the top
  // one takes more hours of the week (time.js reads job.hoursAdd; 48 hours and above is a "long" job: energy −3 a month)
  if (rulesOf(st).v4 && ECON.v4.level[q.to]) { j.stableBp = ECON.v4.level[q.to].layoffBp; j.hoursAdd = ECON.v4.level[q.to].hoursAdd; }
  note(st, 'promoted', q.to); remember(st, 'il', 'job:' + j.id, 'promoted', { to: q.to, raise: j.gross - before });
  return { ok: true, granted: true, level: q.to, title: q.title, raise: j.gross - before };
}
/** What a screen shows about the job's ladder. */
export function careerView(st) {
  if (!st.job) return null;
  const lad = ladderOf(st), q = promoQuote(st);
  return { job: st.job.id, track: lad ? lad.name : null, level: levelOf(st), title: titleOf(st), levels: lad ? lad.levels.map((l) => ({ level: l.level, title: pick(l.title, formOf(st)), duty: l.duty || null })) : [],
    next: q.to ? { level: q.to, title: q.title, raise: q.raise, duty: q.duty, can: q.ok, chanceBp: q.ok ? q.chanceBp : null, missing: q.ok ? [] : q.missing, raiseText: fmt(q.raise) } : null, top: st.world.career.top };
}
