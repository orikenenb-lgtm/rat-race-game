// מסלול חיים — the month: one call to tick() = one month of life. Pure: state + the player's choices in, the same state
// mutated out. No DOM, no clock, no renderer, no storage, no Math.random — the only randomness is state.rng.
//
// Order of a month (docs/life-sim/02-ARCHITECTURE.md §4) — the order is part of the rules:
//   1 the economy moves (3 draws of `macro`)                      sim/macro.js
//   2 work: layoff / application (2 draws of `job`, always)       sim/work.js
//   3 income: salary (gross → tax → net), family support          sim/work.js
//   4 the player's borrowing choice                               sim/credit.js
//   5 bills in a fixed priority: housing, living, family, interest on the overdraft and on unpaid bills, loans,
//     an unplanned expense (2 draws of `shock`, always)           sim/credit.js
//   6 early repayment choice                                      sim/credit.js
//   7 cash clears unpaid bills, then the overdraft                sim/credit.js
//   8 month end: raise, rent indexation, job ending, overdraft limit, chapter goals, collapse check, ledger compaction
// The streams are consumed the same number of times every month whatever the player chose, so the ECONOMY of a seed is the
// same for every player (macro path, shock months); only "did my application succeed" depends on what was applied for.
import { mulDiv } from '../money.js';
import { compact } from '../ledger.js';
import { netWorth } from '../state.js';
import { ECON } from '../content/economy.js';
import { note } from './util.js';
import { stepMacro } from './macro.js';
import { netPay, supportDue, stepWork, stepIncome, yearlyRaise } from './work.js';
import { livingCost, loanPayments, monthlyOutgo, stepBorrow, stepBills, stepRepay, stepSettle, monthEndCredit, collapsed } from './credit.js';
import { updateGoals } from './goals.js';

/** The numbers a screen, a bot or the advisor may read. */
export function view(st) {
  const np = st.job ? netPay(st.job.gross) : 0;
  return { netPay: np, support: supportDue(st), outgo: monthlyOutgo(st), payments: loanPayments(st), living: livingCost(st),
    netWorth: netWorth(st), odRoom: Math.max(0, st.overdraft.limit - st.overdraft.balance) };
}

/**
 * One month. choice = {
 *   lifestyle: 'frugal'|'normal'|'comfortable',  apply: <job id>,  quit: true,
 *   borrow: {amount (agorot), months, label?},  repay: {loanId, amount (agorot)} }   — every field optional.
 * → st (mutated). A game that ended (bankrupt) does not move.
 */
export function tick(st, choice = {}) {
  if (st.status !== 'active') return st;
  st.month += 1;
  const m = st.month, h = st.household, K = (s) => 'm' + m + ':' + s;
  if (choice.lifestyle && ECON.lifestyles.includes(choice.lifestyle)) h.lifestyle = choice.lifestyle;

  stepMacro(st);                                   // 1
  const payer = stepWork(st, choice);              // 2
  const netSalary = stepIncome(st, payer, K);      // 3
  stepBorrow(st, choice, K);                       // 4
  const missedNow = stepBills(st, K);              // 5
  stepRepay(st, choice, K);                        // 6
  stepSettle(st, K);                               // 7

  // 8 — month end
  yearlyRaise(st);
  if (h.housing.kind === 'rent' && (m - h.housing.since) % ECON.rentIndexEvery === 0) {
    h.housing.cost = mulDiv(h.housing.cost, st.macro.cpiPpm, h.housing.cpiAt); h.housing.cpiAt = st.macro.cpiPpm;
  }
  if (st.job && st.job.ending) st.job = null;
  monthEndCredit(st);
  updateGoals(st, netSalary, missedNow);
  if (collapsed(st)) { st.status = 'bankrupt'; st.endedMonth = m; note(st, 'bankrupt'); }
  compact(st);
  return st;
}

/** tick() on a copy: the state passed in is never touched (the UI commits the result only after the month is fully computed,
 *  so a refresh or an error in the middle of a month leaves the last saved month intact). */
export function step(st, choice = {}) { return tick(JSON.parse(JSON.stringify(st)), choice); }
