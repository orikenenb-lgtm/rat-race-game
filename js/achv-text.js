// UI display texts for achievements (T15, audit R1-08 / R2-06). The engine's own copy lives in js/achievements.js, which is part of the
// pinned verify bundle (tools/build-edge.mjs) — editing it, even its text, changes the pin. Until the next engine re-pin (Batch B1) updates
// that copy, every place that SHOWS an achievement passes it through achText(): ids, icons, flags and unlock logic stay the engine's.
// Never add an id here that is not in ACHIEVEMENTS, and never rename an id (ids are stored and synced).
//   explorer / legend: their conditions check w1–w4, which since 2026-11-25 are the four maps of the first world — not "all the worlds".
//   no_panic / steady_hand: "ולא מכרת בהפסד" taught "never sell at a loss"; the lesson is "don't sell in panic during a drop".
export const ACHV_TEXT = Object.freeze({
  no_panic: { desc: 'החזקת בקרן המדד גם כשהיא ירדה 20% — לא מכרת בפאניקה בירידה.' },
  steady_hand: { desc: 'במכונת הזמן: ניצחת את "קנה והחזק" ולא מכרת בפאניקה בירידה.' },
  explorer: { desc: 'שיחקת בכל ארבע המפות של העולם הראשון.' },
  legend: { desc: '★★★ בכל ארבע המפות של העולם הראשון.' },
});

/** The achievement as the UI shows it: the engine's object with the display overrides on top (same id, icon, hidden, world, meta). */
export function achText(a) {
  if (!a || typeof a !== 'object') return a;
  const o = Object.hasOwn(ACHV_TEXT, a.id) ? ACHV_TEXT[a.id] : null;
  return o ? { ...a, ...o } : a;
}
