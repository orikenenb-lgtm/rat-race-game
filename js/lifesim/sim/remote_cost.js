// מסלול חיים — CHAPTER 20, the leaf of the remote team (sim/remote.js): the time blocks the team takes from the player's month. Pure, no imports of the simulation
// (time.js reads it, so it must not read time.js). A life that never reached chapter 20 has no `world.rm`: every function answers 0 and nothing changes.   [ch20]
import { ECON } from '../content/economy.js';

export const rmOf = (st) => (st && st.world && st.world.rm ? st.world.rm : null);
/** The handover level in force now: 0 none, 1 a playbook, 2 a full process — each counts only after its lag. */
export function docLevel(st, w = rmOf(st)) {
  if (!w) return 0; const lag = ECON.v6.rm.doc.lag; let lv = 0;
  if (w.docs[1] != null && st.month >= w.docs[1] + lag) lv = 1;
  if (w.docs[2] != null && st.month >= w.docs[2] + lag) lv = 2;
  return lv;
}
/** The members that count for the player's time: not on notice, not a vacant seat. */
export const crew = (w) => (w ? w.team.filter((m) => m.notice < 0 && !m.vac).length : 0);
/** time.js: the blocks the month really gave the team (never the last free block). Read by the desk's monthly step: a missing block means a thinner overlap. */
export function rmGrant(st, got) { const w = rmOf(st); if (!w) return; w.given = got; }
/** The blocks of the month the team takes (overlap hours and questions): one for a pair, two from three, one more on a wide overlap, one fewer with a playbook. */
export function rmBlocks(st) {
  const w = rmOf(st); if (!w || w.lv !== 1 || w.closed) return 0;
  const n = crew(w); if (n <= 0) return 0;
  return Math.max(0, (n >= 3 ? 2 : 1) + (w.ov === 'wide' ? 1 : 0) - (docLevel(st, w) >= 1 ? 1 : 0) - (w.ov === 'wide' && docLevel(st, w) >= 2 ? 1 : 0));   // [ch20] a written process makes the wide window cheaper
}
