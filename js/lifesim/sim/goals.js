// מסלול חיים — chapter goals and the 80 % rule (docs/life-sim/01-GDD.md §10). Pure.
import { monthTotals } from '../ledger.js';
import { netWorth } from '../state.js';
import { ECON } from '../content/economy.js';
import { monthlyOutgo } from './credit.js';

/** How many of `n` counted goals open the next chapter at `bp` (8000 = 80 %): rounded UP, integer arithmetic. */
export const goalsNeeded = (n, bp = ECON.chapter1.needBp) => Math.floor((n * bp + 9999) / 10000);
export const CHAPTER1_GOALS = Object.freeze([
  { id: 'work', track: 'career', text: 'תשעה חודשי עבודה' },
  { id: 'cushion', track: 'stability', text: 'כרית של חודשיים הוצאות בחשבון' },
  { id: 'self', track: 'stability', text: 'ארבעה חודשים רצופים שבהם השכר נטו מכסה את כל ההוצאות' },
  { id: 'clean', track: 'stability', text: 'תשעה חודשים רצופים בלי חשבון שלא שולם ובלי פיגור בהלוואה' },
  { id: 'grow', track: 'assets', text: 'השווי הנקי גדל בשלושה חודשי הוצאות מאז גיל 18' },
]);
export function updateGoals(st, netSalary, missedNow) {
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
  if (g.completedMonth == null && chapterStatus(st).open && st.arrears.balance === 0 && !st.arrangement) g.completedMonth = m;   // once; not while a debt arrangement runs
}
/** What is counted, what is done, what is missing (brief §10: "הצג בדיוק מה נספר ומה חסר"). */
export function chapterStatus(st) {
  const total = CHAPTER1_GOALS.length, need = goalsNeeded(total);
  const done = CHAPTER1_GOALS.filter((x) => st.goals.done[x.id] != null).map((x) => x.id);
  return { chapter: 1, total, need, done, missing: CHAPTER1_GOALS.filter((x) => st.goals.done[x.id] == null).map((x) => x.id), open: done.length >= need, completedMonth: st.goals.completedMonth };
}
