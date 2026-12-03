// מסלול חיים — chapter 6: the checks of state.world.branch and of the branch asset that problems() of state.js runs (no imports but the data: the core stays pure).
import { BRANCH } from '../content/branch.js';
/** Does the branch block of a save hold together? (state.js problems) → a list of texts. */
export function problems(st) {
  const out = [], bad = (t) => out.push('branch: ' + t), isInt = Number.isSafeInteger, w = st.world && st.world.branch;
  if (w) {
    if (!isInt(w.round) || w.round < 0 || w.round > BRANCH.maxRounds || !w.c) bad('shape');
    else for (const k of ['run', 'best', 'both', 'bothBest', 'open', 'blunders', 'closed', 'red']) if (!isInt(w.c[k]) || w.c[k] < 0) bad('c.' + k);
  }
  for (const a of Array.isArray(st.assets) ? st.assets : []) if (a && a.type === 'branch') {
    const b = a.br;
    if (!b || !BRANCH.sites[b.site] || !BRANCH.splits[b.split] || !isInt(b.visit) || b.visit < 0 || b.visit > 2 || !b.parts) { bad('asset ' + a.id); continue; }
    if (a.status === 'active') {
      if (b.parts.fit + b.parts.stock + b.parts.dep !== a.book) bad('book ' + a.id);
      const c = Array.isArray(st.contracts) ? st.contracts.find((x) => x && x.id === b.cid) : null;
      if (!c || c.kind !== 'lease') bad('lease ' + a.id);
    }
  }
  return out;
}
