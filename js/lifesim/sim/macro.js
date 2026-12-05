// מסלול חיים — step 1 of the month: the wider economy. Exactly 3 draws of the `macro` stream every month, whatever the
// player did (docs/life-sim/03-ECONOMY.md §6). Pure: state in, state mutated.
import { next, int } from '../rng.js';
import { mulDiv } from '../money.js';
import { ECON, rulesOf } from '../content/economy.js';
import { mix32, hashStr } from '../rng.js';
import { clamp } from './util.js';
import { bendOf } from './recession.js';          // [ch11]

/**
 * Rules ≥ 5 (ECON.v5.primeEpisode): what a rate-rise episode adds to the central rate's target this month. An episode does
 * not follow the state of the economy and consumes no random stream: every `every` months of a life one may happen, and
 * whether, when and for how long is fixed by the life's seed. 0 when there is none (and always on rules ≤ 4).
 */
export function primeEpisodeBp(st) {
  const E = rulesOf(st).v5 ? ECON.v5.primeEpisode : null; if (!E || !(E.chanceBp > 0)) return 0;
  const k = Math.floor(st.month / E.every), u = (t) => mix32((st.seed >>> 0) ^ mix32(hashStr('prime:' + k + ':' + t))) / 4294967296;
  if (u('on') * 10000 >= E.chanceBp) return 0;
  const len = E.months[0] + Math.floor(u('len') * (E.months[1] - E.months[0] + 1)), start = k * E.every + Math.floor(u('at') * (E.every - len + 1));
  return st.month >= start && st.month < start + len ? E.addBp : 0;
}
export function stepMacro(st) {
  const M = ECON.macro, m = st.macro;
  const row = M.trans[m.regime]; let r = Math.floor(next(st, 'macro') * 1000);
  for (const k of ['boom', 'normal', 'slow']) { r -= row[k]; if (r < 0) { m.regime = k; break; } }
  const bend = rulesOf(st).v6 ? bendOf(st) : null; if (bend) m.regime = bend.recover ? 'normal' : 'slow';      // [ch11] the hard year: the economy of a life that opened chapter 11 slows for its months (the draws above were consumed as always)
  const t = M.target[m.regime];
  const toward = (v, goal, step) => (v < goal ? Math.min(goal, v + step) : Math.max(goal, v - step));
  m.inflBp = clamp(toward(m.inflBp, t.inflBp, M.inflStepBp) + int(st, 'macro', -M.noiseBp, M.noiseBp), 0, 900);
  m.unempBp = clamp(toward(m.unempBp, t.unempBp, M.unempStepBp) + int(st, 'macro', -M.noiseBp, M.noiseBp), 150, 1500);
  m.cpiPpm += mulDiv(m.cpiPpm, m.inflBp, 120000);
  if (st.month % M.primeEvery === 0) {
    const want = Math.round((m.inflBp + M.primeOverInflBp + primeEpisodeBp(st) + (bend ? bend.primeAddBp : 0)) / M.primeStepBp) * M.primeStepBp;
    m.primeBp = clamp(toward(m.primeBp, want, M.primeStepBp), M.primeMinBp, M.primeMaxBp);
  }
}
