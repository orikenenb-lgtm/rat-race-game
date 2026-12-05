// מסלול חיים — the simulation core, public facade. The code lives in js/lifesim/sim/:
//   month.js   tick / step / view — the order of a month          macro.js   the wider economy
//   work.js    pay slip, hiring, layoff, income, raise            credit.js  bills, loans, overdraft, unpaid bills, collapse
//   goals.js   chapter goals and the 80 % rule                   legacy.js  lives on older rules (golden test, upgradeRules)
// Time blocks and energy are in ../time.js. The story engine is called from one place: sim/month.js step 3b
// (docs/life-sim/CONTRACT-story.md).
// Everything that used to be imported from './sim.js' still is.
export { tick, step, view, tickOpen, tickClose } from './sim/month.js';
export { taxOn, netPay, supportDue, canApply, openJobs, hireChanceBp, layoffChanceBp, grossFor } from './sim/work.js';
export { livingCost, loanPayments, monthlyOutgo, loanOffer, arrangementDue, collapseWarning } from './sim/credit.js';
export { debtCap as creditCap, capArrangement, stepMove } from './sim/credit.js';
export { toSchema1, toSchema2, toSchema6, legacy1, legacy2, upgradeRules } from './sim/legacy.js';
export { goalsNeeded, CHAPTER1_GOALS, chapterStatus } from './sim/goals.js';
