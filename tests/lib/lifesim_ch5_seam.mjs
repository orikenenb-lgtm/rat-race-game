// TEST SEAM for chapter 5 while chapter 4 is not on this branch: put a life (a state at the end of chapter 3, from the harness)
// into chapter 5 with the same fields openChapter writes — chapter 4 stays unopened (it is only a plan here), the memory of chapter 5 is fresh.
import * as L from '../../js/lifesim/index.js';
import * as story from '../../js/lifesim/story.js';
import { withChapters, chapterTable, chapterOf } from '../../js/lifesim/content/chapters/index.js';
/** Chapter 4 exists only as a plan on this branch: a fake BUILT chapter 4 behind the table, so that a life that passed through it is a valid save.
 *  Once the real chapter 4 is merged (status 'built') this is the identity. */
const fake4 = Object.freeze({ n: 4, name: 'שותף אמיתי', country: 'il', status: 'built', needBp: 8000, fromRules: 6, goals: Object.freeze([{ id: 'clean', kind: 'clean', tracks: ['stability'], keep: 'held', months: 12, regain: 3, text: 'x' }]), adds: Object.freeze(['x']), opens: Object.freeze([]) });
export const withSeam = (fn) => (chapterOf(4, 6).status === 'built' ? fn() : withChapters(chapterTable().map((c) => (c.n === 4 ? fake4 : c)), fn));
export function startChapter5(st, { person = true } = {}) {
  const w = st.world;
  if (st.goals.completedMonth == null) st.goals.completedMonth = st.month;
  for (const k of [2, 3]) if (w.opened[k] == null) {
    if (k > 2 && w.goals[k - 1]) w.goals[k - 1].completed = st.month;
    w.chapter = k; w.opened[k] = st.month; w.goals[k] = { done: {}, lost: {}, c: { second: 0, abroad: 0, sources: 0, lead: 0, clean: 0, biz: 0, strong: 0 }, base: { nw: L.netWorth(st), m: st.month, sup: 0 }, completed: null };
    const c = L.chapters.chapterOf(k).country; if (!w.countries.includes(c)) w.countries.push(c);
  }
  if (w.goals[3]) w.goals[3].completed = w.goals[3].completed == null ? st.month : w.goals[3].completed;
  if (chapterOf(4, st.rules).status === 'built' && w.opened[4] == null) { w.opened[4] = st.month; w.goals[4] = { done: {}, lost: {}, c: { second: 0, abroad: 0, sources: 0, lead: 0, clean: 0, biz: 0, strong: 0 }, base: { nw: L.netWorth(st), m: st.month, sup: 0 }, completed: st.month }; }
  w.chapter = 5; w.opened[5] = st.month;
  w.goals[5] = { done: {}, lost: {}, c: { second: 0, abroad: 0, sources: 0, lead: 0, clean: 0, biz: 0, strong: 0 }, base: { nw: L.netWorth(st), m: st.month, sup: -((st.ledger.bal['I:support']) | 0) }, completed: null };
  if (person) { story.init(st); story.step(st, { u: { card: 0.99, followUp: 0.99, variant: 0.5, delay: 0.5 } }); }
  return st;
}
