// מסלול חיים — CHAPTER 9, the leaf of the household (sim/family.js): what a child costs by age, the time it takes, the pay slip of a leave or a pause. Pure, no imports of the simulation
// (credit.js, work.js and time.js read it, so it must not read them). A life that never reached chapter 9 has no `world.fam`: every function answers 0 / 10000 and nothing changes.   [ch9]
import { ECON } from '../content/economy.js';
import { S, indexed } from '../money.js';

const F = () => ECON.v6.fam;
export const famOf = (st) => (st && st.world && st.world.fam ? st.world.fam : null);
/** The child's age in months (−1 when there is no household record). */
export const kidAge = (st) => { const f = famOf(st); return f ? Math.max(0, st.month - f.b) : -1; };
export const bandIndex = (age) => Math.max(0, F().bands.findIndex((b) => age < b.to));
export const bandOf = (age) => F().bands[bandIndex(age)];
/** What the child costs this month (agorot, indexed to prices): part of the household's living cost (sim/credit.js livingCost). */
export function famCost(st, lifestyle = st.household.lifestyle) {
  const f = famOf(st); if (!f) return 0;
  const b = bandOf(kidAge(st)), bp = F().lifeBp[lifestyle] || 10000;
  return indexed(S(Math.round(b.cost * bp / 10000)), st.macro.cpiPpm);
}
/** The time blocks the child takes from the month (0 for a life with no household). */
export const famBlocks = (st) => { const f = famOf(st); return f ? bandOf(kidAge(st)).blocks : 0; };
const inside = (st, r) => !!r && st.month >= r.from && st.month < r.from + r.months;
export const onLeave = (st) => { const f = famOf(st); return !!f && inside(st, f.leave); };
export const inGap = (st) => { const f = famOf(st); return !!f && inside(st, f.gap); };
/** The share of the usual gross a pay slip of this month carries (bp): a leave or a pause lowers it; both at once → the lower. */
export function payBp(st) {
  const f = famOf(st); if (!f) return 10000;
  return Math.min(10000, onLeave(st) ? F().leave.payBp : 10000, inGap(st) ? F().gap.payBp : 10000);
}
