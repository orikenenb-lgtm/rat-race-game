// מסלול חיים — time blocks and energy (task T3-03; docs/life-sim/01-GDD.md §4). Pure: no DOM, no clock, no randomness.
//
// A month has 8 blocks. Sleep and errands are outside them.
//   work        full-time 5 blocks (energy −2; −3 in a 48-hour job) · part-time 3 blocks (−1, 60 % of the pay)
//   extra       extra shifts in a full-time job: 0–2 blocks, each pays a fifth of the monthly gross, each costs −2
//   study       2 or 3 blocks, −1 (needs a study track)          side   1–3 blocks, −1 per block above the first (needs a business)
//   people      1 block, +1                                       story  blocks an event of the month took (no energy of their own)
//   rest        automatic: if at least one block is left free the month gives +2 (once)
// Energy is 0–10 and starts at 7. In one month it can fall by 2 at most, so burnout builds over months, never in one.
// Low energy has exactly TWO effects, and both are printed on the plan screen and in the month summary:
//   1. energy ≤ 3 at the start of a month: an application is harder (¾ of the usual chance) and a study month does not count
//   2. energy 0 at the start of a month: one activity is given up for that month — the player's choice (choice.drop), by
//      default the first of: extra shifts, side project, study, work (a month of work given up is a month without pay).
//      A player who already eased the plan — something that ran last month is not in this month's plan, or full-time became
//      part-time — has made that choice, and nothing more is taken.
// Nothing else reads energy. It comes back with rest (a free block), time with people, part-time work, or a lighter plan.
//
// The plan (choice.plan = {extra, study, side, people}) is kept from month to month until it is changed. A plan that cannot
// be carried out is REJECTED WITH A REASON: the month then runs on the previous plan (trimmed if that no longer fits).
import { ECON, rulesOf } from './content/economy.js';
import { jobById } from './content/jobs.js';
import { famBlocks } from './sim/family_cost.js';      // [ch9] the child takes blocks from the month
import { lgBlocks, lgGrant } from './sim/legacy22_cost.js';      // [ch22] mentoring (and a managed transition) take blocks from the month
import { rmBlocks, rmGrant } from './sim/remote_cost.js';      // [ch20] the remote team's overlap hours take blocks from the month

const T = ECON.time;
export const BLOCKS = T.blocks;
export const PLAN_KEYS = Object.freeze(['extra', 'study', 'side', 'people']);
export const DROP_ORDER = Object.freeze(['extra', 'side', 'study', 'work']);
export const NAMES = Object.freeze({ work: 'עבודה', extra: 'משמרות נוספות', study: 'לימודים', side: 'עבודה מהצד', people: 'זמן עם אנשים', story: 'אירוע החודש', rest: 'מנוחה', family: 'משפחה', remote: 'צוות רחוק', legacy: 'חניכה' });
export const REASONS = Object.freeze({
  'bad-value': 'התוכנית מכילה ערך לא תקין',
  'blocks': 'אין מספיק זמן: בחודש יש 8 בלוקים',
  'extra-no-job': 'משמרות נוספות אפשריות רק במשרה מלאה שכבר משלמת',
  'extra-max': 'אפשר לקחת עד 2 בלוקים של משמרות נוספות בחודש',
  'study-unavailable': 'אין כרגע מסלול לימודים פעיל',
  'study-blocks': 'לימודים דורשים 2 או 3 בלוקים',
  'side-unavailable': 'אין כרגע עבודה מהצד או עסק שאפשר להשקיע בו זמן',
  'side-max': 'עבודה מהצד מקבלת עד 3 בלוקים בחודש',
  'people-max': 'זמן עם אנשים הוא בלוק אחד בחודש',
});
/** The rules as the plan screen prints them (the whole rule — there is no hidden effect). */
export const RULES_TEXT = Object.freeze([
  'בחודש יש 8 בלוקים של זמן. משרה מלאה תופסת 5, משרה חלקית 3.',
  'בלוק פנוי אחד לפחות = מנוחה (+2 אנרגיה). זמן עם אנשים: בלוק אחד, +1.',
  'האנרגיה יורדת ב־2 לכל היותר בחודש.',
  'אנרגיה 3 ומטה: קשה יותר להתקבל לעבודה, וחודש לימודים לא נספר.',
  'אנרגיה 0: בחודש הבא מוותרים על פעילות אחת — לבחירתך.',
]);

/** The rules of the life in front of the player (rules ≥ 3 add what wear costs). RULES_TEXT above is the common part. */
export const rulesText = (st) => (rulesOf(st).v4 ? [RULES_TEXT[0], RULES_TEXT[1], RULES_TEXT[2],
  'אנרגיה 3 ומטה: קשה יותר להתקבל לעבודה, הסיכון לאבד את העבודה כפול, וחודש כזה הוא חודש חופש מהלימודים — בלי שכר לימוד ובלי התקדמות.',
  'אנרגיה 0: בחודש הבא מוותרים על פעילות אחת — לבחירתך — וימי מחלה מורידים עשירית מהשכר של אותו חודש.',
  'לימודים לצד משרה מלאה מורידים את האנרגיה בנקודה אחת כל חודש (עבודה −2, לימודים −1, מנוחה +2). כשהיא מגיעה ל־3 מגיע חודש חופש מהלימודים, שהוא מנוחה של ממש (+3 במקום +2) ומחזיר נקודה — ואז ממשיכים. במשרה חלקית האנרגיה לא יורדת.']
  : rulesOf(st).wear ? [...RULES_TEXT.slice(0, 3), 'אנרגיה 3 ומטה: קשה יותר להתקבל לעבודה, חודש לימודים לא נספר, והסיכון לאבד את העבודה כפול.',
  'אנרגיה 0: בחודש הבא מוותרים על פעילות אחת — לבחירתך — וימי מחלה מורידים עשירית מהשכר של אותו חודש.'] : RULES_TEXT.slice());

const isInt = Number.isInteger;
/** Blocks and energy of holding a job. hours: 'full' | 'part'. */
export function jobLoad(job, hours = job ? job.hours || 'full' : 'full') {
  if (!job) return { blocks: 0, energy: 0, kind: null };
  if (hours === 'part') return { blocks: T.job.part.blocks, energy: T.job.part.energy, kind: 'part' };
  const j = jobById(job.id);
  // job.hoursAdd: the weekly hours a position above the entry level adds (sim/career.js writes it at a promotion on rules ≥ 4)
  return j && j.hoursWeek + (job.hoursAdd | 0) >= T.job.long.fromHoursWeek ? { blocks: T.job.long.blocks, energy: T.job.long.energy, kind: 'long' } : { blocks: T.job.full.blocks, energy: T.job.full.energy, kind: 'full' };
}
export const studyAvailable = (st) => !!st.study && !st.study.paused;
export const sideAvailable = (st) => Array.isArray(st.assets) && st.assets.some((a) => a && a.kind === 'business' && a.status === 'active');
export const energyOf = (st) => (st.time && isInt(st.time.energy) ? st.time.energy : T.energyStart);

/** Generic check, independent of the state: do these activities fit in a month? items: [{kind:'job', hours:'full'|'part'|'long'} | {kind:'extra'|'study'|'side'|'people', blocks}]. → {ok, blocks, free} | {ok:false, reason:'blocks', blocks, over} */
export function fits(items) {
  let blocks = 0;
  for (const it of items) blocks += it.kind === 'job' ? (it.hours === 'part' ? T.job.part.blocks : T.job.full.blocks) : (it.blocks | 0);
  return blocks <= BLOCKS ? { ok: true, blocks, free: BLOCKS - blocks } : { ok: false, reason: 'blocks', blocks, over: blocks - BLOCKS, text: `${REASONS.blocks} — התוכנית דורשת ${blocks}` };
}

function problemsOf(st, load, p) {
  const out = [];
  for (const k of PLAN_KEYS) if (!isInt(p[k]) || p[k] < 0 || p[k] > BLOCKS) return ['bad-value'];
  if (p.extra > 0 && load.kind !== 'full' && load.kind !== 'long') out.push('extra-no-job');
  if (p.extra > T.extra.max) out.push('extra-max');
  if (p.study > 0 && !studyAvailable(st)) out.push('study-unavailable');
  else if (p.study > 0 && !T.study.blocks.includes(p.study)) out.push('study-blocks');
  if (p.side > 0 && !sideAvailable(st)) out.push('side-unavailable');
  if (p.side > T.side.max) out.push('side-max');
  if (p.people > T.people.blocks) out.push('people-max');
  if (load.blocks + p.extra + p.study + p.side + p.people + famBlocks(st) + rmBlocks(st) + (rmBlocks(st) > 0 ? 1 : 0) + lgBlocks(st) + (rmBlocks(st) === 0 && lgBlocks(st) > 0 ? 1 : 0) > BLOCKS) out.push('blocks');      // [ch22] mentoring's blocks, with one block left free      // [ch9] famBlocks   [ch20] with a team abroad the plan's own activities are trimmed first so that its hours fit and one block stays free (rest)      // [ch9] famBlocks
  return out;
}
const TRIM = { 'extra-no-job': 'extra', 'extra-max': 'extra', 'study-unavailable': 'study', 'study-blocks': 'study', 'side-unavailable': 'side', 'side-max': 'side', 'people-max': 'people' };
const reasonText = (code, need) => (code === 'blocks' && need ? `${REASONS.blocks} — התוכנית דורשת ${need}` : REASONS[code] || code);

/** Energy lines of a month: [[activity, delta]], their sum, the applied change (the fall is limited) and the result. */
function energyOfMonth(before, load, blocks, storyDelta = 0, deep = false) {
  const lines = [];
  if (blocks.work > 0 && load.energy) lines.push(['work', load.energy]);
  if (blocks.extra > 0) lines.push(['extra', blocks.extra * T.extra.energy]);
  if (blocks.study > 0) lines.push(['study', T.study.energy]);
  if (blocks.side > 1) lines.push(['side', (blocks.side - 1) * T.side.energyAboveOne]);
  if (blocks.people > 0) lines.push(['people', T.people.energy]);
  if (storyDelta) lines.push(['story', storyDelta]);
  if (blocks.free > 0) lines.push(['rest', deep ? ECON.v4.restDeep.energy : T.rest.energy]);   // rules ≥ 4: a month off from the course is a real rest (+3) — every other month rests as before
  let raw = 0; for (const l of lines) raw += l[1];
  const delta = Math.max(raw, -T.maxFall);
  const after = Math.max(0, Math.min(T.energyMax, before + delta));
  return { before, lines, raw, delta, limited: delta !== raw, after };
}

/**
 * WHAT A COURSE COSTS IN ENERGY next to the job the player has now — the plain arithmetic of this file, for the college
 * desk and the plan screen (no state is changed, nothing is guessed). `blocks` = 2 or 3 study blocks a month.
 * → { job: 'none'|'part'|'full'|'long', blocks, free, perMonth (the change of energy in a month with the course),
 *     offMonth (the change in a month off from it), sustainable, text (one Hebrew sentence) }
 */
export function studyLoad(st, blocks = 2) {
  const load = jobLoad(st.job || null), v4 = !!rulesOf(st).v4, kind = load.kind || 'none';
  const b = { work: load.blocks, extra: 0, study: blocks, side: 0, people: 0, story: 0, free: BLOCKS - load.blocks - blocks, total: BLOCKS };
  const on = b.free < 0 ? null : energyOfMonth(T.energyMax, load, b, 0, false).raw, off = energyOfMonth(0, load, { ...b, study: 0, free: BLOCKS - load.blocks }, 0, v4).raw;
  const name = { none: 'בלי עבודה', part: 'במשרה חלקית', full: 'במשרה מלאה', long: 'במשרה של 48 שעות בשבוע ומעלה' }[kind];
  let text;
  if (on == null) text = `${name} אין מקום ל־${blocks} בלוקים של לימוד בחודש.`;
  else if (on >= 0) text = `${name}, ${blocks} בלוקים של לימוד בחודש לא מורידים את האנרגיה: אפשר ללמוד כל חודש.`;
  else if (v4 && off > 0) text = `${name}, ${blocks} בלוקים של לימוד מורידים את האנרגיה ב־${-on} כל חודש. כשהיא מגיעה ל־${T.lowAt} מגיע חודש חופש מהלימודים (בלי שכר לימוד, בלי התקדמות), שמחזיר ${off}. בפועל: בערך חודש לימודים מכל שניים אחרי ההתחלה — אפשרי, אבל איטי וקשה יותר מאשר במשרה חלקית.`;
  else if (v4) text = `${name}, ${blocks} בלוקים של לימוד מורידים את האנרגיה ב־${-on} כל חודש, וחודש חופש מהלימודים לא מחזיר אותה. בלי לעבור למשרה חלקית, או להוסיף זמן עם אנשים, הלימודים ייעצרו אחרי כמה חודשים ולא יחזרו.`;
  else text = `${name}, ${blocks} בלוקים של לימוד מורידים את האנרגיה ב־${-on} כל חודש. מאנרגיה ${T.lowAt} ומטה חודש הלימודים לא נספר, אבל שכר הלימוד ממשיך.`;
  return { job: kind, blocks, free: b.free, perMonth: on, offMonth: off, sustainable: on != null && (on >= 0 || (v4 && off > 0)), text };
}

/**
 * What the month would look like with this choice — the plan screen calls it before the player commits; tick() calls the same
 * code. Reads the state as it is BEFORE the month. Changes nothing.
 * → { ok, hours, plan, blocks:{work, extra, study, side, people, story, free, total}, free, rejected:[{code, text, from}],
 *     dropped, eased, energy:{before, lines, raw, delta, limited, after}, low, studyCounts, extraPay }
 *   ok is false when choice.plan was rejected (rejected[].from === 'choice'); the returned plan is then the one that will run.
 */
export function planMonth(st, choice = {}) {
  const job = st.job || null, before = energyOf(st), rejected = [];
  let hours = job ? job.hours || 'full' : null;
  if (job && (choice.hours === 'full' || choice.hours === 'part') && (!choice.apply || choice.apply === job.id)) hours = choice.hours;
  const load = jobLoad(job, hours || 'full');
  const stored = st.time && st.time.plan ? st.time.plan : {};
  let plan = { extra: stored.extra | 0, study: stored.study | 0, side: stored.side | 0, people: stored.people | 0 };
  if (choice.plan != null) {
    const w = choice.plan, cand = {};
    for (const k of PLAN_KEYS) cand[k] = w && typeof w === 'object' && w[k] != null ? w[k] : 0;
    const bad = w && typeof w === 'object' ? problemsOf(st, load, cand) : ['bad-value'];
    if (bad.length) { const need = bad.includes('blocks') ? load.blocks + cand.extra + cand.study + cand.side + cand.people : 0; for (const code of bad) rejected.push({ code, text: reasonText(code, need), from: 'choice' }); }
    else plan = cand;
  }
  // the plan that was kept may no longer fit (the job was lost, the track ended): trim it, and say so
  for (let guard = 0; guard < 12; guard++) {
    const bad = problemsOf(st, load, plan); if (!bad.length) break;
    const code = bad[0];
    if (code === 'bad-value') { plan = { extra: 0, study: 0, side: 0, people: 0 }; rejected.push({ code, text: reasonText(code), from: 'kept' }); continue; }
    const k = TRIM[code] || ['extra', 'side', 'study', 'people'].find((x) => plan[x] > 0);
    if (!k) break;
    if (code === 'extra-max') plan.extra = T.extra.max; else if (code === 'side-max') plan.side = T.side.max; else if (code === 'people-max') plan.people = T.people.blocks;
    else if (code === 'blocks') plan[k] -= 1; else plan[k] = 0;
    if (!rejected.some((r) => r.code === code && r.from === 'kept')) rejected.push({ code, text: reasonText(code), from: 'kept' });
  }
  // energy 0: one activity is given up this month
  let dropped = null, eased = null;
  if (before === 0) {
    const ran = st.time && st.time.last ? st.time.last.blocks : null;      // what actually ran last month
    if (ran) eased = ['extra', 'side', 'study'].find((k) => ran[k] > 0 && plan[k] === 0) || (ran.work > load.blocks ? 'work' : null);
    if (!eased) {
      const have = DROP_ORDER.filter((k) => (k === 'work' ? load.blocks > 0 : plan[k] > 0));
      dropped = have.includes(choice.drop) ? choice.drop : have[0] || null;
    }
  }
  const blocks = { work: dropped === 'work' ? 0 : load.blocks, extra: dropped === 'extra' || dropped === 'work' ? 0 : plan.extra, study: dropped === 'study' ? 0 : plan.study,
    side: dropped === 'side' ? 0 : plan.side, people: plan.people, story: 0, free: 0, total: BLOCKS };
  const low = before <= T.lowAt, v4 = !!rulesOf(st).v4;
  // rules ≥ 4: a month that starts worn out is a month OFF from the course — its blocks stay free (rest), no tuition is
  // charged (sim/study.js) and the month summary says so. Before: the blocks were spent and paid for, and did not count.
  const studyOff = v4 && low && blocks.study > 0;
  if (studyOff) blocks.study = 0;
  const fb = famBlocks(st); if (fb > 0) blocks.family = fb;      // [ch9] only a life with a household has the key
  const rbWant = rmBlocks(st), rb = Math.min(rbWant, Math.max(0, BLOCKS - 1 - blocks.work - blocks.extra - blocks.study - blocks.side - blocks.people - fb)); if (rb > 0) blocks.remote = rb;      // [ch20] only a life with a team has the key: the overlap hours take what is free but never the last free block (rest); what does not fit is attended less (sim/remote.js reads the grant)
  const lbWant = lgBlocks(st), lb = Math.min(lbWant, Math.max(0, BLOCKS - 1 - blocks.work - blocks.extra - blocks.study - blocks.side - blocks.people - fb - rb)); if (lb > 0) blocks.legacy = lb;      // [ch22] mentoring takes what is free, never the last free block
  blocks.free = BLOCKS - blocks.work - blocks.extra - blocks.study - blocks.side - blocks.people - fb - rb - lb;
  return { ok: !rejected.some((r) => r.from === 'choice'), hours, load, plan, blocks, free: blocks.free, rejected, dropped, eased, ...(studyOff ? { studyOff: true } : {}),
    energy: energyOfMonth(before, load, blocks, 0, studyOff), low, studyCounts: blocks.study > 0 && !low,
    extraPay: blocks.extra > 0 && job ? blocks.extra * Math.floor((job.base || job.gross) / T.extra.payDivisor) : 0 };
}

/** tick(): the month begins. Stores the plan that runs and returns the working record of the month. */
export function openMonth(st, choice) {
  const p = planMonth(st, choice);
  st.time.plan = p.plan; rmGrant(st, p.blocks.remote | 0); lgGrant(st, p.blocks.legacy | 0);      // [ch22]      // [ch20] the team's blocks this month are granted (or fewer than wanted)
  return { ...p, storyEnergy: 0, storyLabels: [] };
}
/** tick(): a story event takes `n` free blocks. → true (taken) | false (not enough free time; nothing changed) */
export function takeBlocks(rec, n) {
  if (!isInt(n) || n < 0 || n > rec.blocks.free) return false;
  rec.blocks.story += n; rec.blocks.free -= n; rec.free = rec.blocks.free;
  return true;
}
/** tick(): energy from a story event; the month's total from the story stays within ±storyEnergyCap. */
export function addStoryEnergy(rec, delta, label) {
  if (!isInt(delta) || delta === 0) return 0;
  const next = Math.max(-T.storyEnergyCap, Math.min(T.storyEnergyCap, rec.storyEnergy + delta)), applied = next - rec.storyEnergy;
  rec.storyEnergy = next; if (applied && label) rec.storyLabels.push(String(label));
  return applied;
}
/** tick(): the month ends. Sets the new energy and the record the summary is written from. → events ['low-energy', 'burnout-drop', …] */
export function closeMonth(st, rec) {
  const e = energyOfMonth(rec.energy.before, rec.load, rec.blocks, rec.storyEnergy, !!rec.studyOff), events = [];
  st.time.energy = e.after;
  st.time.last = { m: st.month, hours: rec.hours, blocks: { ...rec.blocks }, dropped: rec.dropped, eased: rec.eased, rejected: rec.rejected.map((r) => [r.code, r.from]),
    energy: { before: e.before, after: e.after, raw: e.raw, lines: e.lines }, storyLabels: rec.storyLabels, studyCounts: rec.studyCounts, extraPay: rec.paidExtra || 0, ...(rec.sick ? { sick: true } : {}), ...(rec.studyOff ? { studyOff: true } : {}) };
  if (rec.studyOff) events.push('study-month-off');
  if (rec.dropped) events.push('burnout-drop');
  if (e.after <= T.lowAt && e.before > T.lowAt) events.push('low-energy');
  if (rec.rejected.length) events.push('plan-rejected');
  return events;
}

/** What low energy does, as one phrase — the whole rule of the life's rules number (rules ≥ 3 add the risk to the job). */
const lowEffects = (st) => 'קשה יותר להתקבל לעבודה, וחודש לימודים לא ייספר' + (rulesOf(st).wear ? ', והסיכון לאבד את העבודה גדל' : '');
const signed = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + (-n) : '0');
/**
 * The time and energy lines of the month summary, in Hebrew, from the record of the last month (state.time.last).
 * Every change of energy is listed with its causes; a rejected plan, a given-up activity and low energy each get their own
 * line with what it means and how to recover. → string[] ([] before the first month or for a life on rules 1)
 */
export function timeSummary(st) {
  const L = st.time && st.time.last; if (!L) return [];
  const b = L.blocks, out = [];
  const parts = ['work', 'extra', 'study', 'side', 'people', 'family', 'remote', 'legacy', 'story'].filter((k) => b[k] > 0).map((k) => `${NAMES[k]} ${b[k]}`);
  out.push(`זמן: ${parts.length ? parts.join(' · ') : 'אין פעילות קבועה'} · פנוי ${b.free} מתוך ${b.total}`);
  const e = L.energy, causes = e.lines.map(([k, d]) => `${k === 'story' && L.storyLabels.length ? L.storyLabels.join(', ') : NAMES[k]} ${signed(d)}`).join(', ');
  const applied = e.after - e.before;
  let line = `אנרגיה: ${e.before} ← ${e.after} (${signed(applied)})` + (causes ? ` — ${causes}` : ' — אין שינוי');
  if (e.raw < -T.maxFall) line += ` · החישוב נותן ${signed(e.raw)}, אבל בחודש אחד האנרגיה יורדת ב־${T.maxFall} לכל היותר`;
  else if (e.before + e.raw > T.energyMax) line += ` · המקסימום הוא ${T.energyMax}`;
  else if (e.before + e.raw < 0) line += ' · המינימום הוא 0';
  if (b.free === 0) line += ' · לא נשאר בלוק פנוי, ולכן לא הייתה מנוחה';
  out.push(line);
  for (const [code, from] of L.rejected) out.push(from === 'choice' ? `התוכנית שביקשת לא התקבלה: ${REASONS[code] || code}. החודש מתנהל לפי התוכנית הקודמת.` : `התוכנית צומצמה: ${REASONS[code] || code}.`);
  if (L.sick) out.push('התחלת את החודש עם אנרגיה 0: ימי מחלה הורידו עשירית מהשכר של החודש.');
  if (L.dropped) out.push(`התחלת את החודש עם אנרגיה 0, ולכן ויתרת החודש על: ${NAMES[L.dropped]}` + (L.dropped === 'work' ? ' (חודש בלי שכר).' : '.'));
  if (L.eased) out.push(`התחלת את החודש עם אנרגיה 0, אבל כבר הקלת בעצמך את התוכנית (${L.eased === 'work' ? 'פחות עבודה' : 'בלי ' + NAMES[L.eased]}) — לא נדרש ויתור נוסף.`);
  if (b.study > 0 && !L.studyCounts) out.push('האנרגיה הייתה נמוכה מדי בתחילת החודש: חודש הלימודים לא נספר.');
  if (L.studyOff) out.push('התחלת את החודש עם אנרגיה 3 או פחות, ולכן זה היה חודש חופש מהלימודים: לא שולם שכר לימוד, הלימודים לא התקדמו, המנוחה הייתה מנוחה של ממש (+3), והמועד האחרון לסיום נדחה בחודש. הלימודים חוזרים לבד בחודש שמתחיל עם אנרגיה 4 ומעלה.');
  if (e.after === 0) out.push('האנרגיה אפסה. בחודש הבא יהיה צריך לוותר על פעילות אחת — אפשר לבחור איזו. כדי להתאושש: להשאיר בלוק פנוי (+2), זמן עם אנשים (+1), פחות משמרות או משרה חלקית.');
  else if (e.after <= T.lowAt) out.push(`שחיקה (אנרגיה ${e.after}): ${lowEffects(st)}. כדי להתאושש: להשאיר בלוק פנוי (+2), זמן עם אנשים (+1), פחות משמרות או משרה חלקית.`);
  return out;
}
