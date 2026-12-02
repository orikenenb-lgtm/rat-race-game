// מסלול חיים — step 1 of the month: the wider economy. Exactly 3 draws of the `macro` stream every month, whatever the
// player did (docs/life-sim/03-ECONOMY.md §6). Pure: state in, state mutated.
import { next, int } from '../rng.js';
import { mulDiv } from '../money.js';
import { ECON } from '../content/economy.js';
import { clamp } from './util.js';

export function stepMacro(st) {
  const M = ECON.macro, m = st.macro;
  const row = M.trans[m.regime]; let r = Math.floor(next(st, 'macro') * 1000);
  for (const k of ['boom', 'normal', 'slow']) { r -= row[k]; if (r < 0) { m.regime = k; break; } }
  const t = M.target[m.regime];
  const toward = (v, goal, step) => (v < goal ? Math.min(goal, v + step) : Math.max(goal, v - step));
  m.inflBp = clamp(toward(m.inflBp, t.inflBp, M.inflStepBp) + int(st, 'macro', -M.noiseBp, M.noiseBp), 0, 900);
  m.unempBp = clamp(toward(m.unempBp, t.unempBp, M.unempStepBp) + int(st, 'macro', -M.noiseBp, M.noiseBp), 150, 1500);
  m.cpiPpm += mulDiv(m.cpiPpm, m.inflBp, 120000);
  if (st.month % M.primeEvery === 0) {
    const want = Math.round((m.inflBp + M.primeOverInflBp) / M.primeStepBp) * M.primeStepBp;
    m.primeBp = clamp(toward(m.primeBp, want, M.primeStepBp), M.primeMinBp, M.primeMaxBp);
  }
}
