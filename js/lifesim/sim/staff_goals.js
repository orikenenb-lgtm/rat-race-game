// מסלול חיים — chapter 5: how its goals that the standard kinds do not cover are evaluated (content/chapters/ch5.js) — registered
// in sim/chapters.js HOLDS / PROGRESS at one marked point. Pure; reads state.world.staff, never writes.
import { fmt } from '../money.js';
import { monthlyOutgo } from './credit.js';
import { carryCost } from './property.js';
import { activeStaff, staffOf, monthCost } from './staff.js';

const c5 = (st) => { const s = staffOf(st); return s ? s.c : { paid: 0, best: 0, profit: 0, late: 0 }; };
const payroll = (st) => activeStaff(st).reduce((t, e) => t + monthCost(e), 0);
const need = (st, g) => monthlyOutgo(st) * g.months + payroll(st) * g.payMonths + st.world.props.reduce((s, p) => s + (p.status === 'sold' ? 0 : carryCost(st, p) * g.propMonths), 0);
const longest = (st) => activeStaff(st).reduce((m, e) => Math.max(m, e.months), 0);
export const CH5_HOLDS = {
  payroll: (st, g) => c5(st).paid >= g.months && activeStaff(st).length > 0,
  tenure: (st, g) => longest(st) >= g.months,
  cushion: (st, g) => st.overdraft.balance === 0 && activeStaff(st).length > 0 && st.household.cash >= need(st, g),
  profit: (st, g) => c5(st).profit >= g.months || st.world.career.top >= g.level,
};
export const CH5_PROGRESS = {
  payroll: (st, g) => ({ have: c5(st).paid, need: g.months, unit: 'months', progress: `${Math.min(c5(st).paid, g.months)} מתוך ${g.months} חודשים רצופים`,
    counts: 'נספר חודש שבו כל המשכורות של העובדים שולמו ביום שלהן, כשיש בעסק עובד אחד לפחות. משכורת שלא שולמה בזמן מחזירה את הספירה לאפס. מי שאין לו עסק יכול לפתוח דוכן קטן ולהעסיק בו.' }),
  tenure: (st, g) => ({ have: longest(st), need: g.months, unit: 'months', progress: `${Math.min(longest(st), g.months)} מתוך ${g.months} חודשים`,
    counts: 'נספר ברגע שעובד שהעסקת עובד אצלך 12 חודשים. עובד שעזב לא נספר, ומי שנכנס אחריו מתחיל מחדש.' }),
  cushion: (st, g) => { const want = need(st, g); return { have: st.household.cash, need: want, unit: 'agorot', progress: `בחשבון ${fmt(st.household.cash)} מתוך ${fmt(want)}` + (st.overdraft.balance > 0 ? ' · יש מינוס' : ''),
    counts: `נספר רק כל עוד זה נכון: אין מינוס, יש עובד בעסק, ובחשבון יש ${g.months} חודשי הוצאות רגילות (${fmt(monthlyOutgo(st))} לחודש) ועוד ${g.payMonths} חודשים של שכר עובדים (${fmt(payroll(st))} לחודש, כולל עלות המעסיק)` + (st.world.props.some((p) => p.status !== 'sold') ? ', ועוד העלויות הקבועות של הנכסים' : '') + '.' }; },
  profit: (st, g) => ({ have: c5(st).profit, need: g.months, unit: 'months', progress: `${Math.min(c5(st).profit, g.months)} מתוך ${g.months} חודשים · דרגה ${Math.max(1, st.world.career.top)} מתוך ${g.level}`,
    counts: 'נספר חודש שבו העסק הסתיים ברווח אחרי המשכורות ועלות המעסיק (לא חייבים ברצף). דרך שנייה: דרגה 3 בעבודה.' }),
};
