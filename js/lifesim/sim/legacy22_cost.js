// מסלול חיים — CHAPTER 22, the leaf of handing on and giving (sim/legacy22.js): the time blocks that mentoring (and a managed transition) take from the player's month. Pure, no imports of the simulation
// (time.js reads it, so it must not read time.js). A life that never reached chapter 22 has no `world.lg`: every function answers 0 and nothing changes.   [ch22]
import { ECON } from '../content/economy.js';

export const lgOf = (st) => (st && st.world && st.world.lg ? st.world.lg : null);
/** The blocks of the month: one for mentoring, one more while a managed transition pays its instalments. */
export function lgBlocks(st) {
  const w = lgOf(st); if (!w || (st.world.end && st.world.end.m != null)) return 0;
  return (w.ment.on ? ECON.v6.lg.ment.blocks : 0) + (w.succ && w.succ.kind === 'trans' && w.succ.recv > 0 ? 1 : 0);
}
/** time.js: the blocks the month really gave (a missing block is a month without a meeting, or without an instalment). */
export function lgGrant(st, got) { const w = lgOf(st); if (!w) return; w.given = got; }
