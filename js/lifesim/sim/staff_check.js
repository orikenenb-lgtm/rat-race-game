// מסלול חיים — chapter 5: the checks of state.world.staff that problems() of state.js runs (no imports but the data: the core stays pure).
import { STAFF } from '../content/staff.js';
/** Does the staff block of a save hold together? (state.js problems) → a list of texts. */
export function problems(st) {
  const s = st.world && st.world.staff; if (!s) return [];
  const out = [], bad = (t) => out.push('staff: ' + t), isInt = Number.isSafeInteger;
  if (!Array.isArray(s.list) || !s.c || !isInt(s.next)) { bad('shape'); return out; }
  const ids = new Set(), slots = new Set(), per = {};
  for (const e of s.list) {
    if (!e || typeof e.id !== 'string' || ids.has(e.id)) { bad('id'); continue; }
    ids.add(e.id);
    per[e.slot] = (per[e.slot] | 0) + 1;
    if (!STAFF.slots[e.slot] || per[e.slot] > STAFF.maxHires || (e.status === 'active' && slots.has(e.slot))) bad('slot ' + e.id); if (e.status === 'active') slots.add(e.slot);
    for (const k of ['wage', 'months', 'morale', 'late', 'owe', 'sev', 'since', 'raises']) if (!isInt(e[k]) || e[k] < 0) bad(k + ' ' + e.id);
    if (e.morale > STAFF.moraleMax || e.status !== 'active' && e.status !== 'ended') bad('status ' + e.id);
    const c = Array.isArray(st.contracts) ? st.contracts.find((x) => x && x.id === e.cid) : null;
    if (!c || c.kind !== 'employment') bad('contract ' + e.id); else if (e.status === 'active' && c.status !== 'active' && c.status !== 'ended' && c.status !== 'breached') bad('contract state ' + e.id);
  }
  for (const k of ['paid', 'best', 'profit', 'late', 'hired']) if (!isInt(s.c[k]) || s.c[k] < 0) bad('c.' + k);
  return out;
}
