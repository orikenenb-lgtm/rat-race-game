// מסלול חיים — the personal history of places and assets (brief v2 §20: the country card and the asset card show "what
// happened along the way" from the real state — nothing is written for the screen). Pure; no imports.
// state.world.history is a capped list of plain facts {m, day, c: country id, a: asset id | null, t: type, d: data}, written
// by the engine at the moment something happens (a purchase, a tenant, a repair, a promotion, a chapter opening).
export const HISTORY_KEEP = 160;
export function remember(st, country, asset, type, data = null) {
  const h = st.world.history;
  h.push({ m: st.month, day: st.clock ? st.clock.day : null, c: country, a: asset, t: type, d: data });
  if (h.length > HISTORY_KEEP) h.splice(0, h.length - HISTORY_KEEP);
}
