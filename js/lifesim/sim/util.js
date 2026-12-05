// מסלול חיים — tiny helpers shared by the sim/* modules. Pure.
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** A short line in the month log (capped at 60). */
export const note = (st, t, d = null) => { st.log.push({ m: st.month, t, d }); if (st.log.length > 60) st.log.splice(0, st.log.length - 60); };
