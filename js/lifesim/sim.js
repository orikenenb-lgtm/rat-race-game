// מסלול חיים — the simulation core, public facade. The code lives in js/lifesim/sim/:
//   month.js   tick / step / view — the order of a month          macro.js   the wider economy
//   work.js    pay slip, hiring, layoff, income, raise            credit.js  bills, loans, overdraft, unpaid bills, collapse
//   goals.js   chapter goals and the 80 % rule
// Everything that used to be imported from './sim.js' still is.
export { tick, step, view } from './sim/month.js';
export { taxOn, netPay, supportDue, canApply, openJobs, hireChanceBp, layoffChanceBp } from './sim/work.js';
export { livingCost, loanPayments, monthlyOutgo, loanOffer } from './sim/credit.js';
export { goalsNeeded, CHAPTER1_GOALS, chapterStatus } from './sim/goals.js';
