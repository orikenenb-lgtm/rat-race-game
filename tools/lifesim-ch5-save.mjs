#!/usr/bin/env node
// A life in chapter 5 with one employee and a staff card on the table, serialized as the game saves it (for the browser screenshot of the staff card).
//   node tools/lifesim-ch5-save.mjs [card=c5_interview_f] [variant=f]  → JSON { text, card, problems } on stdout. Chapter 4 is stepped over by the test seam.
import * as L from '../js/lifesim/index.js';
import * as W from '../tests/lib/lifesim_world.mjs';
import { withSeam, startChapter5 } from '../tests/lib/lifesim_ch5_seam.mjs';
import * as SF from '../js/lifesim/sim/staff.js';
const card = process.argv[2] || 'c5_raise_request', variant = process.argv[3] || 'f';
let out = null;
withSeam(() => {
  const st = W.employed(7, { bg: 'middle', months: 3, cash: 9000000 }); startChapter5(st); SF.openStall(st); SF.hire(st, 'f');
  for (let i = 0; i < 4; i++) { Object.assign(st.plan, W.steady(st)); L.game.advance(st, L.CAL.monthDays); }
  const S = st.story; delete st.plan.event; S.current = { id: card, shown: st.month, variant, from: null, choice: null }; S.seen[card] = st.month; S.count[card] = 1; S.pending = S.pending.filter((p) => p.id !== card);
  out = { text: L.storage.serialize(st), card, problems: L.problems(st) };
});
console.log(JSON.stringify(out));
