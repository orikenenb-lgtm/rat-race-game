// TEST HELPER for chapter 6: put a life (a state from the harness) at chapter 6 — chapter 5 completed, chapter 6 open with the fields openChapter writes —
// with the story's people (the landlord is a fixed party of the contract engine, the rest of the cast comes with the story).
import * as L from '../../js/lifesim/index.js';
import * as story from '../../js/lifesim/story.js';
import { startChapter5 } from './lifesim_ch5_seam.mjs';
export function startChapter6(st, { person = true } = {}) {
  startChapter5(st, { person: false });
  const w = st.world;
  if (w.goals[5]) w.goals[5].completed = st.month;
  w.chapter = 6; w.opened[6] = st.month;
  w.goals[6] = { done: {}, lost: {}, c: { second: 0, abroad: 0, sources: 0, lead: 0, clean: 0, biz: 0, strong: 0 }, base: { nw: L.netWorth(st), m: st.month, sup: -((st.ledger.bal['I:support']) | 0) }, completed: null };
  if (person) { story.init(st); story.step(st, { u: { card: 0.99, followUp: 0.99, variant: 0.5, delay: 0.5 } }); }
  return st;
}
