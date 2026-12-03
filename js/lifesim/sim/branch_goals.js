// מסלול חיים — chapter 6: how its goals that the standard kinds do not cover are evaluated (content/chapters/ch6.js) — registered in sim/chapters.js
// HOLDS / PROGRESS at one marked point. Pure; reads state.world.branch, never writes.
import { fmt } from '../money.js';
import { monthlyOutgo } from './credit.js';
import { carryCost } from './property.js';
import { branchOf, branchWorld } from './branch.js';
import { levelOf } from './career.js';
import { CHAPTER6_GOALS } from '../content/chapters/ch6.js';
import { STAFF } from '../content/staff.js';

const c6 = (st) => { const w = branchWorld(st); return w ? w.c : { run: 0, best: 0, both: 0, bothBest: 0, open: 0 }; };
const rentOf = (st) => { const a = branchOf(st); return a ? a.model.rent : 0; };
const need = (st, g) => monthlyOutgo(st) * g.months + rentOf(st) * g.rentMonths + st.world.props.reduce((s, p) => s + (p.status === 'sold' ? 0 : carryCost(st, p) * g.propMonths), 0);
/**
 * The second route of the lesson "something that runs without you" (a life with no free blocks for a branch: career, mixed). Once a month in chapter 6, from
 * sim/chapters.js: a month counts when a property with an agent left a profit (`mo.delegated`) or the player leads a team at work (job level ≥ leadLevel) — and the player owns no real shop (its owner can run a branch); a month
 * that is neither resets the run. c.lead6 = the run, c.lead6Best = the best run, c.path6 = how the lesson was first held (1 branch · 2 rental managed by an agent · 3 team at work; counters are integers).
 */
export function tick6(st, gw, mo) {
  const g = CHAPTER6_GOALS.find((x) => x.kind === 'branchrun'), team = !!st.job && levelOf(st) >= g.leadLevel, shop = st.assets.some((x) => x && x.kind === 'business' && x.status === 'active' && x.id !== STAFF.stall.id),
    src = shop ? null : mo.delegated ? 'rental' : team ? 'team' : null;      // the owner of a real shop has the blocks for a branch: for them the lesson is the branch (the small stall of chapter 5 does not count as a shop)
  gw.c.lead6 = src ? (gw.c.lead6 | 0) + 1 : 0; gw.c.lead6Best = Math.max(gw.c.lead6Best | 0, gw.c.lead6);
  if (src && gw.c.lead6Best >= g.leadMonths && !gw.c.path6) gw.c.path6 = src === 'rental' ? 2 : 3;
  if (c6(st).best >= g.months && !gw.c.path6) gw.c.path6 = 1;
}
const leadBest = (gw) => (gw && gw.c ? gw.c.lead6Best | 0 : 0);
export const CH6_HOLDS = {
  branchrun: (st, g, gw) => c6(st).best >= g.months || leadBest(gw) >= g.leadMonths,
  bothprofit: (st, g) => c6(st).bothBest >= g.months || st.world.career.top >= g.level,
  alive: (st, g) => c6(st).open >= g.months && !!branchOf(st) || st.world.career.top >= g.level,
  rentcush: (st, g) => st.overdraft.balance === 0 && st.household.cash >= need(st, g),      // the branch's rent counts while there is a branch; a life that runs something else holds the same cushion without it
};
export const CH6_PROGRESS = {
  branchrun: (st, g, gw) => ({ have: Math.max(c6(st).best, leadBest(gw)), need: g.months, unit: 'months', progress: `סניף: ${Math.min(c6(st).best, g.months)} מתוך ${g.months} חודשים ברצף · עכשיו ${c6(st).run} · צוות או נכס מנוהל: ${Math.min(leadBest(gw), g.leadMonths)} מתוך ${g.leadMonths}`,
    counts: `דרך שנייה, למי שאין לו זמן לסניף: ${g.leadMonths} חודשים ברצף שבהם משהו רץ בלעדיך — יש צוות בהובלה שלך בעבודה (דרגה ${g.leadLevel}), או שיש לך נכס שסוכן מנהל והוא השאיר רווח. חודש בלי אחד מהם מחזיר את הספירה לאפס. דרך הסניף: `+`נספר חודש שבו הסניף הסתיים ברווח אחרי כל העלויות, יש לו מנהל, והשקעת בו לא יותר מ־${g.maxVisit} בלוק זמן (ביקורים ונסיעה). חודש בהפסד, בלי מנהל, או עם יותר ביקורים מחזיר את הספירה לאפס. מי שאין לו עסק יכול לפתוח את הדוכן הקטן של הפרק הקודם ולפתוח לו סניף.` }),
  bothprofit: (st, g) => ({ have: c6(st).bothBest, need: g.months, unit: 'months', progress: `${Math.min(c6(st).bothBest, g.months)} מתוך ${g.months} חודשים ברצף · דרגה ${Math.max(1, st.world.career.top)} מתוך ${g.level}`,
    counts: 'נספר חודש שבו הסניף הסתיים ברווח וגם התוצאה האחרונה של החנות הראשונה הייתה ברווח. דרך שנייה: דרגה 3 בעבודה.' }),
  alive: (st, g) => ({ have: c6(st).open, need: g.months, unit: 'months', progress: `${Math.min(c6(st).open, g.months)} מתוך ${g.months} חודשים · דרגה ${Math.max(1, st.world.career.top)} מתוך ${g.level}`,
    counts: 'נספר רק כל עוד הסניף פתוח: אחרי שנה של חודשי פעילות. סניף שנסגר מאבד את ההישג. דרך שנייה: דרגה 3 בעבודה.' }),
  rentcush: (st, g) => { const want = need(st, g); return { have: st.household.cash, need: want, unit: 'agorot', progress: `בחשבון ${fmt(st.household.cash)} מתוך ${fmt(want)}` + (st.overdraft.balance > 0 ? ' · יש מינוס' : ''),
    counts: `נספר רק כל עוד זה נכון: אין מינוס, ובחשבון יש ${g.months} חודשי הוצאות רגילות (${fmt(monthlyOutgo(st))} לחודש) ועוד, כשיש סניף, ${g.rentMonths} חודשי שכירות שלו (${fmt(rentOf(st))} לחודש), ועוד ${g.propMonths} חודשי עלויות קבועות לכל נכס.` }; },
};
