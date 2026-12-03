// מסלול חיים — lives that started on older rules. Pure.
//   • a schema-1 save is migrated to schema 2 with rules 1 (state.js MIGRATIONS[1]) and keeps the economy it started with:
//     no time blocks, no energy, and a collapse still ends the game. tests/lifesim_golden.test.mjs proves month-for-month
//     identity with the schema-1 code for 2,400 lives.
//   • upgradeRules(state) moves such a life to the current rules when the player accepts ("להמשיך לפי הכללים החדשים"):
//     time and energy start counting from now, and a collapsed life goes on with a debt arrangement instead of having ended.
//   • a life on rules 2 (schema 2 / 3) keeps ITS economy too — the opening, shocks, layoffs, goals and advisor quota of
//     rules 2 (tests/lifesim_clock.test.mjs section G: 1,500 lives byte-identical) — until upgradeRules() moves it to
//     rules 3: goals by track from the next bills day (held goals are re-checked), the rules-3 shocks and wear, milestones.
import { ECON, RULES } from '../content/economy.js';
import { parse } from '../storage.js';
import { startArrangement } from './credit.js';
import { note } from './util.js';

const S3_KEYS = ['clock', 'cycle', 'plan', 'board', 'flow', 'scenes', 'assets', 'signals'], S4_KEYS = ['chapter'], S5_KEYS = ['study', 'world'], S7_KEYS = ['contracts'];
/** The state as schema 2 would have stored it (a copy): for a life that never used the board, a scene or an asset. */
export function toSchema2(st) {
  const s = JSON.parse(JSON.stringify(st));
  s.schema = 2;
  for (const k of [...S3_KEYS, ...S4_KEYS, ...S5_KEYS, ...S7_KEYS]) delete s[k];
  if (s.rng) delete s.rng.board;
  if (s.person) delete s.person.gender;
  return s;
}
/** The state as schema 6 stored it (a copy): schema 7 only added `contracts` (08-CHAPTERS-4-9 G3). The golden tests hash a life on
 *  rules ≤ 5 through this, so that "byte-identical" is checked against the fixtures recorded before the bump. */
export function toSchema6(st) {
  const s = JSON.parse(JSON.stringify(st));
  s.schema = 6;
  for (const k of S7_KEYS) delete s[k];
  return s;
}
/** The state as schema 1 would have stored it (a copy). Only meaningful for a life on rules 1. */
export function toSchema1(st) {
  const s = toSchema2(st);
  s.schema = 1;
  for (const k of ['time', 'arrangement', 'record', 'story', 'people']) delete s[k];
  if (s.rng) delete s.rng.story;
  if (s.work) delete s.work.partMonths;
  if (s.job) { delete s.job.hours; delete s.job.base; }
  return s;
}
/** How the golden test plays a schema-1 life with the current code (tools/lifesim-golden.mjs). */
export const legacy1 = Object.freeze({
  open: Object.freeze({ rules: 1 }),          // generateOpening(seed, {...legacy1.open}): the opening as schema 1 rolled it
  prep: (st) => { st.rules = 1; return st; },
  project: (st) => JSON.stringify(toSchema1(st)),
  load: (text) => { const r = parse(text); return r.ok ? r.state : null; },
});

/** How the golden test plays a schema-2 life with the current code (tools/lifesim-golden2.mjs). */
export const legacy2 = Object.freeze({ open: Object.freeze({ rules: 2 }), project: (st) => JSON.stringify(toSchema2(st)) });

/** Move a life to the current rules. → {ok:true, from, revived} | {ok:false, reason}. Mutates the state. */
export function upgradeRules(st) {
  if (!RULES[st.rules]) return { ok: false, reason: 'unknown-rules' };
  if (st.rules >= ECON.rules) return { ok: false, reason: 'current' };
  const from = st.rules; st.rules = ECON.rules;
  if (st.job && st.job.base == null) { st.job.hours = 'full'; st.job.base = st.job.gross; }
  if (st.chapter && st.work) st.chapter.earn = Math.max(st.chapter.earn, st.work.employedMonths);      // rules 3 count earned months: the salary months so far
  let revived = false;
  if (st.status === 'bankrupt') {                               // the collapse becomes a debt arrangement and the life continues
    st.status = 'active'; st.endedMonth = null;
    startArrangement(st, (s) => 'm' + st.month + ':upgrade-' + s);
    revived = true;
  }
  note(st, 'rules-upgraded', from);
  return { ok: true, from, revived };
}
