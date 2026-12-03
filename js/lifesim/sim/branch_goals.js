// מסלול חיים — chapter 6: how its goals that the standard kinds do not cover are evaluated (content/chapters/ch6.js) — registered in sim/chapters.js
// HOLDS / PROGRESS at one marked point. Pure; reads state.world.branch, never writes.
import { fmt } from '../money.js';
import { monthlyOutgo } from './credit.js';
import { carryCost } from './property.js';
import { branchOf, branchWorld } from './branch.js';

const c6 = (st) => { const w = branchWorld(st); return w ? w.c : { run: 0, best: 0, both: 0, bothBest: 0, open: 0 }; };
const rentOf = (st) => { const a = branchOf(st); return a ? a.model.rent : 0; };
const need = (st, g) => monthlyOutgo(st) * g.months + rentOf(st) * g.rentMonths + st.world.props.reduce((s, p) => s + (p.status === 'sold' ? 0 : carryCost(st, p) * g.propMonths), 0);
export const CH6_HOLDS = {
  branchrun: (st, g) => c6(st).best >= g.months,
  bothprofit: (st, g) => c6(st).bothBest >= g.months || st.world.career.top >= g.level,
  alive: (st, g) => c6(st).open >= g.months && !!branchOf(st) || st.world.career.top >= g.level,
  rentcush: (st, g) => st.overdraft.balance === 0 && !!branchOf(st) && st.household.cash >= need(st, g),
};
export const CH6_PROGRESS = {
  branchrun: (st, g) => ({ have: c6(st).best, need: g.months, unit: 'months', progress: `${Math.min(c6(st).best, g.months)} מתוך ${g.months} חודשים ברצף · עכשיו ${c6(st).run}`,
    counts: `נספר חודש שבו הסניף הסתיים ברווח אחרי כל העלויות, יש לו מנהל, והשקעת בו לא יותר מ־${g.maxVisit} בלוק זמן (ביקורים ונסיעה). חודש בהפסד, בלי מנהל, או עם יותר ביקורים מחזיר את הספירה לאפס. מי שאין לו עסק יכול לפתוח את הדוכן הקטן של הפרק הקודם ולפתוח לו סניף.` }),
  bothprofit: (st, g) => ({ have: c6(st).bothBest, need: g.months, unit: 'months', progress: `${Math.min(c6(st).bothBest, g.months)} מתוך ${g.months} חודשים ברצף · דרגה ${Math.max(1, st.world.career.top)} מתוך ${g.level}`,
    counts: 'נספר חודש שבו הסניף הסתיים ברווח וגם התוצאה האחרונה של החנות הראשונה הייתה ברווח. דרך שנייה: דרגה 3 בעבודה.' }),
  alive: (st, g) => ({ have: c6(st).open, need: g.months, unit: 'months', progress: `${Math.min(c6(st).open, g.months)} מתוך ${g.months} חודשים · דרגה ${Math.max(1, st.world.career.top)} מתוך ${g.level}`,
    counts: 'נספר רק כל עוד הסניף פתוח: אחרי שנה של חודשי פעילות. סניף שנסגר מאבד את ההישג. דרך שנייה: דרגה 3 בעבודה.' }),
  rentcush: (st, g) => { const want = need(st, g); return { have: st.household.cash, need: want, unit: 'agorot', progress: `בחשבון ${fmt(st.household.cash)} מתוך ${fmt(want)}` + (st.overdraft.balance > 0 ? ' · יש מינוס' : ''),
    counts: `נספר רק כל עוד זה נכון: אין מינוס, יש סניף פתוח, ובחשבון יש ${g.months} חודשי הוצאות רגילות (${fmt(monthlyOutgo(st))} לחודש) ועוד ${g.rentMonths} חודשי שכירות של הסניף (${fmt(rentOf(st))} לחודש), ועוד ${g.propMonths} חודשי עלויות קבועות לכל נכס.` }; },
};
