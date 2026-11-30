// מסלול חיים — chapters 2 and up: goals as data, the 80 % rule, and the one-time move to the next chapter (brief v2 §20).
// Pure. Chapter 1 keeps its own engine (sim/goals.js, state.goals) byte for byte; this file starts where it ends.
//   state.world.chapter      the chapter being played (1, 2, 3 …)
//   state.world.opened       {chapter: the month it was opened} — written once per chapter and never removed
//   state.world.goals[n]     the working memory of chapter n ≥ 2: {done:{goal: month}, lost:{goal: month}, c:{counters},
//                            base:{nw, m} (the net worth and the month at its opening), completed: month | null}
//   state.world.countries    the countries that are open — a list that only grows
// A chapter opens the next one when ceil(needBp) of its counted goals hold on the same bills day (goalsNeeded of
// sim/goals.js), with no unpaid bill and no running debt arrangement. The move happens ONCE: `opened[n]` is written in the
// same step, a later month finds it and does nothing, and a save made at any point carries it. Opening a chapter never
// removes a country, an asset, a job or a goal that was reached before. A chapter whose data says 'planned' is never
// opened: the last built chapter is then shown as complete and the next one as not built yet.
// Goal kinds (content/chapters/ch2.js, ch3.js give the numbers and the Hebrew text):
//   step     once  job level ≥ level, or a certificate, or a business that ran bizMonths months
//   lead     once  job level ≥ level, or `months` months in which something of the player's that is run by someone else
//                  (a property with an agent, a shop with its employee) left a profit
//   second   once  `months` months with income that is not a salary: a tenant who paid, or a business that ran
//   abroad   once  `months` months in which a tenant paid for a property in another country
//   sources  once  `months` months with at least `sources` different sources of income (salary, business, rent)
//   reserve  held  no overdraft, and cash ≥ months × the ordinary outgo + propMonths × the fixed costs of every property
//   clean    held  `months` clean months in a row inside the chapter; lost by an unpaid bill, regained after `regain`
//   grow     held  conservative net worth ≥ the net worth when the chapter opened + months × the ordinary outgo
import { fmt } from '../money.js';
import { netWorth } from '../state.js';
import { CHAPTERS, chapterOf, TRACKS } from '../content/chapters/index.js';
import { goalsNeeded, chapterStatus } from './goals.js';
import { monthlyOutgo } from './credit.js';
import { remember } from './history.js';
import { carryCost } from './property.js';

export { CHAPTERS, chapterOf, TRACKS, remember };
const newGoals = (st) => ({ done: {}, lost: {}, c: { second: 0, abroad: 0, sources: 0, lead: 0, clean: 0, biz: 0 }, base: { nw: netWorth(st), m: st.month }, completed: null });
const bizActive = (st) => st.assets.some((a) => a && a.status === 'active');
const bizMonths = (st) => st.assets.reduce((mx, a) => Math.max(mx, a && a.kind === 'business' ? a.months | 0 : 0), 0);
const reserveNeed = (st, g) => monthlyOutgo(st) * g.months + st.world.props.reduce((s, p) => s + (p.status === 'sold' ? 0 : carryCost(st, p) * g.propMonths), 0);

/** Does a goal hold now? `gw` is the chapter's working memory, `now` what this bills day saw. */
const HOLDS = {
  step: (st, g) => st.world.career.top >= g.level || (g.cert && Object.keys(st.world.certs).length > 0) || bizMonths(st) >= g.bizMonths,
  lead: (st, g, gw) => st.world.career.top >= g.level || gw.c.lead >= g.months,
  second: (st, g, gw) => gw.c.second >= g.months,
  abroad: (st, g, gw) => gw.c.abroad >= g.months,
  sources: (st, g, gw) => gw.c.sources >= g.months,
  reserve: (st, g) => st.overdraft.balance === 0 && st.household.cash >= reserveNeed(st, g),
  clean: (st, g, gw, now) => (gw.done.clean != null ? now.clean : gw.c.clean >= (gw.lost.clean != null ? g.regain : g.months)),
  grow: (st, g, gw) => netWorth(st) >= gw.base.nw + monthlyOutgo(st) * g.months,
};
function openChapter(st, n) {
  const w = st.world, c = chapterOf(n);
  w.chapter = n; w.opened[n] = st.month; w.goals[n] = newGoals(st);
  if (!w.countries.includes(c.country)) w.countries.push(c.country);
  remember(st, c.country, null, 'chapter-open', { n });       // never st.log: a life on older rules keeps its log byte for byte (golden tests)
}
/**
 * The chapters' part of bills day, after the goals of chapter 1 (sim/goals.js updateGoals). netSalary / missedNow are the
 * month's own numbers. → {opened: n | null}
 */
export function updateChapters(st, netSalary, missedNow) {
  const w = st.world, out = { opened: null };
  if (w.lastM >= st.month) return out;                             // once a month, whatever calls it
  w.lastM = st.month;
  if (w.chapter === 1) {
    if (st.goals.completedMonth != null && w.opened[2] == null && chapterOf(2).status === 'built') { openChapter(st, 2); out.opened = 2; }
    return out;
  }
  const ch = chapterOf(w.chapter), gw = w.goals[w.chapter]; if (!ch || !ch.goals || !gw) return out;
  const mo = w.month && w.month.m === st.month ? w.month : { rent: false, abroad: false, delegated: false }, biz = w.bizRan === st.month;
  const now = { clean: st.arrears.balance === 0 && !missedNow };
  gw.c.clean = now.clean ? gw.c.clean + 1 : 0;
  if (mo.rent || biz) gw.c.second += 1;
  if (mo.abroad) gw.c.abroad += 1;
  if ((netSalary > 0 ? 1 : 0) + (biz ? 1 : 0) + (mo.rent ? 1 : 0) >= 2) gw.c.sources += 1;
  if (mo.delegated || (w.bizProfit === st.month)) gw.c.lead += 1;
  for (const g of ch.goals) {
    const ok = !!HOLDS[g.kind](st, g, gw, now);
    if (ok && gw.done[g.id] == null) { gw.done[g.id] = st.month; if (gw.lost[g.id] != null) { delete gw.lost[g.id]; remember(st, ch.country, null, 'goal-regained', { n: ch.n, goal: g.id }); } }
    else if (!ok && g.keep === 'held' && gw.done[g.id] != null) { delete gw.done[g.id]; gw.lost[g.id] = st.month; remember(st, ch.country, null, 'goal-lost', { n: ch.n, goal: g.id }); }
  }
  const need = goalsNeeded(ch.goals.length, ch.needBp), holding = ch.goals.filter((g) => gw.done[g.id] != null).length >= need;
  if (gw.completed == null && holding && st.arrears.balance === 0 && !st.arrangement) {
    gw.completed = st.month; remember(st, ch.country, null, 'chapter-done', { n: ch.n });
    const next = chapterOf(ch.n + 1);
    if (next && next.status === 'built' && w.opened[next.n] == null) { openChapter(st, next.n); out.opened = next.n; }
  }
  return out;
}
/** What sim/month.js saw of the businesses on this bills day (before the goals of chapter 1 cleared their counters): a
 *  business posted a result or a season is running (`ran`), and a shop with its employee ended the month with a profit. */
export function markBusiness(st, ran, profit) { if (ran) st.world.bizRan = st.month; if (profit) st.world.bizProfit = st.month; }

const PROGRESS = {
  step: (st, g) => ({ have: st.world.career.top, need: g.level, unit: 'level', progress: `דרגה ${Math.max(1, st.world.career.top)} מתוך ${g.level}` + (Object.keys(st.world.certs).length ? ' · יש תעודה' : ' · אין תעודה') + ` · עסק: ${Math.min(bizMonths(st), g.bizMonths)} מתוך ${g.bizMonths} חודשים`,
    counts: 'נספר ברגע שאחד משלושה קרה: קיבלת קידום לדרגה 2 (גם אם החלפת עבודה אחר כך), סיימת את לימודי התעודה, או שעסק בבעלותך פרסם 12 תוצאות חודשיות. נשאר לתמיד.' }),
  lead: (st, g, gw) => ({ have: gw.c.lead, need: g.months, unit: 'months', progress: `דרגה ${Math.max(1, st.world.career.top)} מתוך ${g.level} · ניהול בידי אחר: ${Math.min(gw.c.lead, g.months)} מתוך ${g.months} חודשים`,
    counts: 'נספר ברגע שהגעת לדרגה 3 בעבודה, או אחרי שישה חודשים (לא חייבים ברצף) שבכל אחד מהם נכס שמנוהל בידי סוכן השאיר יותר ממה שעלה, או שעסק עם עובד סיים חודש ברווח.' }),
  second: (st, g, gw) => ({ have: gw.c.second, need: g.months, unit: 'months', progress: `${Math.min(gw.c.second, g.months)} מתוך ${g.months} חודשים`,
    counts: 'נספר חודש שבו שוכר שילם שכר דירה על נכס שלך, או שעסק שלך פרסם תוצאת חודש. משכורת, תמיכה מהמשפחה ויחידות בקרן לא נספרות כאן. החודשים לא חייבים להיות רצופים, ונספרים מפתיחת הפרק.' }),
  abroad: (st, g, gw) => ({ have: gw.c.abroad, need: g.months, unit: 'months', progress: `${Math.min(gw.c.abroad, g.months)} מתוך ${g.months} חודשים`,
    counts: 'נספר חודש שבו שוכר שילם על נכס שלך במדינה שאינה ישראל. חודש ריק או חודש שהשוכר לא שילם לא נספר. לא צריך להחזיק שום חלק מסוים מנכסי המדינה — נכס אחד מספיק.' }),
  sources: (st, g, gw) => ({ have: gw.c.sources, need: g.months, unit: 'months', progress: `${Math.min(gw.c.sources, g.months)} מתוך ${g.months} חודשים`,
    counts: 'נספר חודש שבו הגיעה הכנסה משניים לפחות מאלה: משכורת, תוצאת חודש של עסק, שכר דירה משוכר. תמיכה מהמשפחה, הלוואות ורווח ממכירה לא נספרים.' }),
  reserve: (st, g) => { const want = reserveNeed(st, g), props = st.world.props.filter((p) => p.status !== 'sold').length; return { have: st.household.cash, need: want, unit: 'agorot', progress: `בחשבון ${fmt(st.household.cash)} מתוך ${fmt(want)}` + (st.overdraft.balance > 0 ? ' · יש מינוס' : ''),
    counts: `נספר רק כל עוד זה נכון: אין מינוס, ובחשבון יש ${g.months} חודשי הוצאות רגילות (${fmt(monthlyOutgo(st))} לחודש)` + (props ? `, ועוד ${g.propMonths} חודשים של העלויות הקבועות של ${props === 1 ? 'הנכס' : props + ' הנכסים'} (ביטוח, חודש ריק, החזר משכנתה)` : '') + '. כל נכס שנוסף מגדיל את הסכום.' }; },
  clean: (st, g, gw) => { const want = gw.lost.clean != null ? g.regain : g.months; return { have: gw.c.clean, need: want, unit: 'months', progress: `${Math.min(gw.c.clean, want)} מתוך ${want} חודשים רצופים` + (gw.lost.clean != null ? ' (כדי לחזור)' : ''),
    counts: `נספר חודש בלי חשבון שלא שולם ובלי תשלום הלוואה שהוחמץ, מאז פתיחת הפרק. אחרי ${g.months} כאלה ברצף היעד נספר — כל עוד אין חשבון פתוח. חשבון שלא שולם מפסיק את הספירה, ו־${g.regain} חודשים נקיים מחזירים אותה.` }; },
  grow: (st, g, gw) => { const want = gw.base.nw + monthlyOutgo(st) * g.months, nw = netWorth(st); return { have: nw, need: want, unit: 'agorot', progress: `שווי נקי ${fmt(nw)}; היעד ${fmt(want)}`,
    counts: `נספר רק כל עוד זה נכון: השווי הנקי — מזומן, ועוד מה שאפשר לקבל היום על נכסים, עסקים ויחידות בקרן אחרי עלויות המכירה, פחות כל החובות — גבוה ממה שהיה כשהפרק נפתח (${fmt(gw.base.nw)}) ב־${g.months} חודשי הוצאות לפחות.` }; },
};
/**
 * The goals of one chapter with exactly what counts and what is missing. For chapter 1 this is chapterStatus() of
 * sim/goals.js; for a later chapter the same shape. → null for a chapter that is not built or was never opened.
 * {chapter, name, total, need, done:[ids], missing:[ids], holding, completedMonth, opened, rows:[…], tracks, rule}
 */
export function goalsOf(st, n) {
  const ch = chapterOf(n), w = st.world; if (!ch || ch.status !== 'built' || w.opened[n] == null) return null;
  if (n === 1) { const s = chapterStatus(st); return { ...s, name: ch.name, opened: 0 }; }
  const gw = w.goals[n], total = ch.goals.length, need = goalsNeeded(total, ch.needBp);
  const rows = ch.goals.map((g) => ({ id: g.id, track: g.tracks[0], tracks: g.tracks.slice(), trackNames: g.tracks.map((t) => TRACKS[t]), text: g.text, keep: g.keep, done: gw.done[g.id] != null,
    since: gw.done[g.id] == null ? null : gw.done[g.id], lost: gw.lost[g.id] == null ? null : gw.lost[g.id], ...PROGRESS[g.kind](st, g, gw) }));
  const tracks = {}; for (const t of Object.keys(TRACKS)) { const of = rows.filter((r) => r.tracks.includes(t)); tracks[t] = { name: TRACKS[t], total: of.length, done: of.filter((r) => r.done).length }; }
  const done = rows.filter((r) => r.done).map((r) => r.id);
  return { chapter: n, name: ch.name, total, need, done, missing: rows.filter((r) => !r.done).map((r) => r.id), holding: done.length >= need, open: gw.completed != null, completedMonth: gw.completed, opened: w.opened[n], rows, tracks,
    rule: `הפרק הבא נפתח כש־${need} מתוך ${total} היעדים מתקיימים באותו יום חיובים, בלי חשבון שלא שולם ובלי הסדר חוב פעיל. פרק שנפתח נשאר פתוח, ומה שנקנה נשאר שלך.` };
}
/**
 * Every chapter with its state — what a progress screen lists. status: 'done' (its goals opened the next chapter) ·
 * 'current' · 'locked' (built, not reached yet) · 'planned' (not built: never available, never done).
 */
export function chapterList(st) {
  const w = st.world;
  return CHAPTERS.map((c) => {
    const completed = c.n === 1 ? st.goals.completedMonth : w.goals[c.n] ? w.goals[c.n].completed : null;
    const status = c.status !== 'built' ? 'planned' : w.opened[c.n] == null ? 'locked' : completed != null ? 'done' : 'current';
    return { n: c.n, name: c.name, country: c.country, status, built: c.status === 'built', opened: w.opened[c.n] == null ? null : w.opened[c.n], completed: status === 'done' ? completed : null, adds: c.adds.slice(), current: c.n === w.chapter };
  });
}
/** True when the last built chapter was completed and the next one is only a plan. */
export const atEndOfBuilt = (st) => { const l = chapterList(st), cur = l.find((c) => c.n === st.world.chapter); return !!cur && cur.status === 'done' && !l.some((c) => c.status === 'current'); };
