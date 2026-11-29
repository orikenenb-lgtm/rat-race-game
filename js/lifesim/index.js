// מסלול חיים — public surface of the simulation core (schema 3: month economy + central clock, board, flow, scenes). UI, 3D and storage adapters import from here only.
export * as rng from './rng.js';
export * as money from './money.js';
export * as ledger from './ledger.js';
export * as advisor from './advisor.js';
export * as storage from './storage.js';
export * as time from './time.js';
export * as clock from './clock.js';
export * as board from './board.js';
export * as flow from './flow.js';
export * as game from './game.js';
export * as lang from './lang.js';
export * as business from './sim/business.js';
export * as sceneContract from './scenes/contract.js';
export * as shopScene from './scenes/shop.js';
export { CAL } from './content/calendar.js';
export { BOARD } from './content/board.js';
export { SHOP } from './content/scenes/shop.js';
export { SCHEMA, blankState, problems, migrate, MIGRATIONS, netWorth, netWorthBook, assetsBook, assetsRealisable, realisable, FLOW_STATES, liabilities, loansBalance, ageYears, ageMonths, gameDate } from './state.js';
export { generateOpening, templatesOf } from './opening.js';
export { tick, step, view, loanOffer, openJobs, canApply, hireChanceBp, layoffChanceBp, netPay, taxOn, livingCost, monthlyOutgo, chapterStatus, goalsNeeded, CHAPTER1_GOALS,
  supportDue, loanPayments, arrangementDue, collapseWarning, grossFor, creditCap, toSchema1, toSchema2, legacy1, legacy2, upgradeRules, tickOpen, tickClose } from './sim.js';
export { POLICIES } from './bots.js';
export { ECON, RULES, rulesOf } from './content/economy.js';
export { JOBS, jobById } from './content/jobs.js';
export * as openings from './content/openings.js';
