// מסלול חיים — chapter goals and the 80 % rule (docs/life-sim/01-GDD.md §10). Pure.
//
// RULES ≥ 3 (`tracks`) — goals by track; the screen shows exactly what counts (chapterStatus().rows):
//   work     once   state.chapter.earn ≥ 9: months with EARNED INCOME — a month a salary was paid, or a month in which a
//                   business of the player ran (a shop that posted its monthly result, a season of the stand). One month counts once.
//   cushion  held   no overdraft and cash ≥ 2 × the ordinary monthly outgo. Lost when the cash is spent; regained when it is back.
//   self     once   4 months in a row in which earned income (net salary + what the businesses left after tax) covered every
//                   household expense of the month. A milestone: it proves the player can carry themselves.
//   clean    held   9 months in a row with no unpaid bill and no missed payment. Lost the month a bill is not paid; regained
//                   after 3 clean months in a row (ECON.chapter1.cleanRegain) — not the whole nine again.
//   grow     held   CONSERVATIVE net worth (cash + what the assets would fetch today − debts; state.js netWorth) ≥ the opening
//                   net worth + 3 × the monthly outgo. A shop bought at its asking price does not count as growth.
// The chapter opens when ceil(80 %) of the counted goals hold at the same bills day, with no unpaid bill and no running
// debt arrangement. The opening is recorded once (goals.completedMonth) and stays: an opened chapter is never taken back.
// RULES ≤ 2 — the schema-1 / schema-2 goals, unchanged byte for byte (golden tests): only a salary counts, every goal is a milestone.
import { monthTotals } from '../ledger.js';
import { netWorth } from '../state.js';
import { fmt } from '../money.js';
import { ECON, rulesOf } from '../content/economy.js';
import { monthlyOutgo } from './credit.js';
import { note } from './util.js';
import { CHAPTER1_GOALS, TRACKS, OWN_KINDS } from '../content/chapters/ch1.js';

/** How many of `n` counted goals open the next chapter at `bp` (8000 = 80 %): rounded UP, integer arithmetic. */
export const goalsNeeded = (n, bp = ECON.chapter1.needBp) => Math.floor((n * bp + 9999) / 10000);
export { CHAPTER1_GOALS, TRACKS, OWN_KINDS };
/** The goals of chapter 1 that this life counts: a goal that carries `rules: n` exists from rules n on. */
export const goals1 = (st) => CHAPTER1_GOALS.filter((x) => x.rules == null || (st.rules | 0) >= x.rules);
/** How many different kinds of own decision this life has taken so far (rules ≥ 5; state.chapter.own = {kind: month}). */
export const ownKinds = (st) => (st.chapter && st.chapter.own ? Object.keys(OWN_KINDS).filter((k) => st.chapter.own[k] != null).length : 0);
/**
 * Rules ≥ 5: remember that the player took a decision of this kind (once per kind; the month it was first taken).
 * Called by the month (job, plan, card — sim/month.js) and by the flow machine (place — flow.js). Nothing else changes.
 */
export function markOwn(st, kind) {
  if (!rulesOf(st).v5 || !st.chapter || !Object.prototype.hasOwnProperty.call(OWN_KINDS, kind)) return false;
  if (!st.chapter.own) st.chapter.own = {};
  if (st.chapter.own[kind] != null) return false;
  st.chapter.own[kind] = st.month; return true;
}


/** Household spending of month `m`: every expense except the pay-slip tax and what a business paid from its own turnover. */
export function spentIn(st, m) {
  const t = monthTotals(st, m); let spent = 0;
  for (const k in t) if (k.startsWith('X:') && k !== 'X:tax' && !k.startsWith('X:business:')) spent += t[k];
  return spent;
}
export function updateGoals(st, netSalary, missedNow) {
  const g = st.goals, c = ECON.chapter1, m = st.month, spent = spentIn(st, m);
  if (!rulesOf(st).tracks) {                                    // ---- rules ≤ 2: exactly the goals of schema 1 / 2
    g.selfStreak = netSalary > 0 && netSalary >= spent ? g.selfStreak + 1 : 0;
    g.cleanStreak = st.arrears.balance === 0 && !missedNow ? g.cleanStreak + 1 : 0;
    const outgo = monthlyOutgo(st);
    const hit = (id, ok) => { if (ok && g.done[id] == null) g.done[id] = m; };
    hit('work', st.work.employedMonths >= c.workMonths);
    hit('cushion', st.overdraft.balance === 0 && st.household.cash >= outgo * c.cushionMonths);
    hit('self', g.selfStreak >= c.selfMonths);
    hit('clean', g.cleanStreak >= c.cleanMonths);
    hit('grow', st.household.cash + (Array.isArray(st.assets) ? st.assets.reduce((s, a) => s + (a && a.status === 'active' ? a.book : 0), 0) : 0) - debts(st) >= g.openNetWorth + outgo * c.growMonths);
    if (g.completedMonth == null && chapterStatus(st).open && st.arrears.balance === 0 && !st.arrangement) g.completedMonth = m;   // once; not while a debt arrangement runs
    return;
  }
  // ---- rules ≥ 3: tracks
  const ch = st.chapter, bizNet = ch.bizNet, bizRan = ch.bizRan > 0 || inSeason(st, m);
  ch.bizNet = 0; ch.bizRan = 0;
  const earned = netSalary + bizNet;
  if (netSalary > 0 || bizRan) ch.earn += 1;
  g.selfStreak = earned > 0 && earned >= spent ? g.selfStreak + 1 : 0;
  const cleanNow = st.arrears.balance === 0 && !missedNow;
  g.cleanStreak = cleanNow ? g.cleanStreak + 1 : 0;
  const outgo = monthlyOutgo(st);
  const set = (id, ok) => {
    const held = CHAPTER1_GOALS.find((x) => x.id === id).keep === 'held';
    if (ok && g.done[id] == null) { g.done[id] = m; if (ch.lost[id] != null) { delete ch.lost[id]; note(st, 'goal-regained', id); } }
    else if (!ok && held && g.done[id] != null) { delete g.done[id]; ch.lost[id] = m; note(st, 'goal-lost', id); }
  };
  set('work', ch.earn >= c.workMonths);
  set('cushion', st.overdraft.balance === 0 && st.household.cash >= outgo * c.cushionMonths);
  set('self', g.selfStreak >= c.selfMonths);
  set('clean', g.done.clean != null ? cleanNow : g.cleanStreak >= (ch.lost.clean != null ? c.cleanRegain : c.cleanMonths));
  set('grow', netWorth(st) >= g.openNetWorth + outgo * c.growMonths);
  if (rulesOf(st).v5) set('own', ownKinds(st) >= ECON.v5.ownKinds);
  if (g.completedMonth == null && chapterStatus(st).holding && st.arrears.balance === 0 && !st.arrangement) { g.completedMonth = m; note(st, 'chapter-open', 1); }
}
const debts = (st) => st.loans.reduce((s, l) => s + l.balance, 0) + st.overdraft.balance + st.arrears.balance + (st.arrangement ? st.arrangement.balance : 0);
/** A partnership share whose season is running this month (sim/business.js openStake). */
const inSeason = (st, m) => Array.isArray(st.assets) && st.assets.some((a) => a && a.status === 'active' && a.kind === 'stake' && a.season && m <= a.season.until);

/**
 * What is counted, what is done, what is missing (brief §10: "הצג בדיוק מה נספר ומה חסר").
 * → { chapter, total, need, done:[ids], missing:[ids], open, completedMonth,                       (as before; `open` stays true once the chapter was opened)
 *     holding — enough goals hold right now ·
 *     rows:[{id, track, tracks, trackNames, text, keep, done, since, lost, have, need, unit, progress, counts}],   (new, additive)
 *     tracks:{career|business|assets|stability: {name, total, done}}, rule }
 *   rows[].progress  one Hebrew line with the numbers ("5 מתוך 9 חודשים") · rows[].counts  what exactly is counted
 *   rows[].lost      the month a held goal stopped counting (null when it holds or was never reached)
 */
export function chapterStatus(st) {
  const LIST = goals1(st), total = LIST.length, need = goalsNeeded(total), g = st.goals, c = ECON.chapter1, v3 = !!rulesOf(st).tracks, ch = st.chapter || { earn: 0, lost: {} };
  const done = LIST.filter((x) => g.done[x.id] != null).map((x) => x.id), must = LIST.filter((x) => x.must), mustOk = must.every((x) => g.done[x.id] != null);
  const outgo = st.household && st.household.housing ? monthlyOutgo(st) : 0, nw = v3 ? netWorth(st) : st.household.cash + (Array.isArray(st.assets) ? st.assets.reduce((s, a) => s + (a && a.status === 'active' ? a.book : 0), 0) : 0) - debts(st);
  const num = {
    work: () => { const have = v3 ? ch.earn : st.work.employedMonths; return { have, need: c.workMonths, unit: 'months', progress: `${Math.min(have, c.workMonths)} מתוך ${c.workMonths} חודשים`,
      counts: v3 ? `נספר כל חודש שבו שולמה משכורת, וכל חודש שבו עסק שלך פעל (חנות שסיימה חודש פעילות, או עונה של הדוכן). חודש נספר פעם אחת. עד עכשיו: ${st.work.employedMonths} חודשי משכורת, ${Math.max(0, ch.earn - st.work.employedMonths)} חודשים של עסק בלבד.` : 'נספר כל חודש שבו שולמה משכורת.' }; },
    cushion: () => { const want = outgo * c.cushionMonths; return { have: st.household.cash, need: want, unit: 'agorot', progress: `בחשבון ${fmt(st.household.cash)} מתוך ${fmt(want)}` + (st.overdraft.balance > 0 ? ' · יש מינוס' : ''),
      counts: v3 ? `נספר רק כל עוד זה נכון: אין מינוס, ובחשבון יש לפחות פעמיים ההוצאה החודשית הרגילה (${fmt(outgo)}). כשהכסף יורד מתחת לזה היעד מפסיק להיספר, וחוזר כשהכרית חוזרת.` : `נספר בפעם הראשונה שבחשבון יש פעמיים ההוצאה החודשית הרגילה (${fmt(outgo)}) ואין מינוס.` }; },
    self: () => ({ have: g.selfStreak, need: c.selfMonths, unit: 'months', progress: `${Math.min(g.selfStreak, c.selfMonths)} מתוך ${c.selfMonths} חודשים רצופים`,
      counts: v3 ? 'נספר חודש שבו ההכנסה מעבודה ומעסק (שכר נטו, ועוד מה שהעסק השאיר אחרי מס) כיסתה את כל הוצאות הבית של אותו חודש. תמיכה מהמשפחה והלוואות לא נספרות כהכנסה. אחרי ארבעה חודשים רצופים היעד הושג ונשאר.' : 'נספר חודש שבו השכר נטו כיסה את כל הוצאות אותו חודש.' }),
    clean: () => { const wantN = v3 && ch.lost.clean != null ? c.cleanRegain : c.cleanMonths; return { have: g.cleanStreak, need: wantN, unit: 'months', progress: `${Math.min(g.cleanStreak, wantN)} מתוך ${wantN} חודשים רצופים` + (v3 && ch.lost.clean != null ? ' (כדי לחזור)' : ''),
      counts: v3 ? `נספר חודש בלי חשבון שלא שולם ובלי תשלום הלוואה שלא שולם. אחרי תשעה כאלה ברצף היעד נספר — כל עוד אין חשבון שלא שולם. חשבון שלא שולם מפסיק את הספירה, ושלושה חודשים נקיים ברצף מחזירים אותה.` : 'נספר חודש בלי חשבון שלא שולם ובלי תשלום הלוואה שלא שולם.' }; },
    grow: () => { const want = g.openNetWorth + outgo * c.growMonths; return { have: nw, need: want, unit: 'agorot', progress: `שווי נקי ${fmt(nw)}; היעד ${fmt(want)}`,
      counts: v3 ? `נספר רק כל עוד זה נכון: השווי הנקי — מזומן, ועוד מה שאפשר לקבל היום על עסק אם סוגרים אותו, פחות כל החובות — גבוה ממה שהיה בגיל 18 (${fmt(g.openNetWorth)}) בשלושה חודשי הוצאות לפחות. מחיר ששולם על חנות לא נספר כשווי.` : `נספר בפעם הראשונה שהשווי הנקי גבוה ממה שהיה בגיל 18 (${fmt(g.openNetWorth)}) בשלושה חודשי הוצאות.` }; },
  };
  if (must.length) num.own = () => { const have = ownKinds(st), want = ECON.v5.ownKinds, own = ch.own || {}; return { have, need: want, unit: 'kinds', progress: `${Math.min(have, want)} מתוך ${want} סוגי החלטות`,
    counts: 'נספר סוג של החלטה בפעם הראשונה שהיא התקבלה בידיים שלך. הסוגים: ' + Object.keys(OWN_KINDS).map((k) => (own[k] != null ? '✔ ' : '○ ') + OWN_KINDS[k]).join(' · ') + '. הטלת קובייה, וכרטיס שנענה לבד כי לא הגיעה תשובה, לא נספרים. בלי היעד הזה הפרק לא מושלם.' }; };
  const rows = LIST.map((x) => ({ id: x.id, track: x.track, tracks: v3 ? x.tracks.slice() : [x.track], trackNames: (v3 ? x.tracks : [x.track]).map((t) => TRACKS[t]), text: v3 ? x.text : x.legacy, keep: v3 ? x.keep : 'once',
    ...(x.must ? { must: true } : {}), done: g.done[x.id] != null, since: g.done[x.id] == null ? null : g.done[x.id], lost: v3 && ch.lost[x.id] != null ? ch.lost[x.id] : null, ...num[x.id]() }));
  const tracks = {}; for (const t of Object.keys(TRACKS)) { const of = rows.filter((r) => r.tracks.includes(t)); tracks[t] = { name: TRACKS[t], total: of.length, done: of.filter((r) => r.done).length }; }
  return { chapter: 1, total, need, done, missing: LIST.filter((x) => g.done[x.id] == null).map((x) => x.id), open: (done.length >= need && mustOk) || g.completedMonth != null, holding: done.length >= need && mustOk, completedMonth: g.completedMonth,
    rows, tracks, rule: `הפרק מושלם, והפרק הבא נפתח, כש־${need} מתוך ${total} היעדים מתקיימים באותו יום חיובים` + (must.length ? ` — והיעד "${must[0].text.split(':')[0]}" חייב להיות אחד מהם —` : ',') + ' בלי חשבון שלא שולם ובלי הסדר חוב פעיל. פרק שהושלם נשאר כזה.' };
}
