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
export * as contracts from './sim/contracts.js';
export * as home from './sim/home.js';                            // [ch7]
export * as xport from './sim/export.js';                         // [ch8] the client abroad
export * as licence from './sim/licence.js';                        // [ch12] a licence to sell in Germany
export * as recession from './sim/recession.js';                    // [ch11] the hard year
export * as fx from './sim/fx.js';                                // [ch13] the third currency
export * as scale from './sim/scale.js';                          // [ch15] a big market
export * as commercial from './sim/commercial.js';                // [ch16] a commercial property with business tenants
export * as volatile from './sim/volatile.js';                    // [ch17] a volatile market
export * as quality from './sim/quality.js';                      // [ch18] quality
export * as holding from './sim/holding.js';                      // [ch19] holding
export * as cycle from './sim/cycle.js';                          // [ch21] cycle
export * as remote from './sim/remote.js';                        // [ch20] a remote team
export * as legacy22 from './sim/legacy22.js';                    // [ch22] handing on and giving, the end of a life
export * as franchise from './sim/franchise.js';                  // [ch14] a name that is someone else's
export * as supply from './sim/supply.js';                        // [ch10] the supplier far away
export * as family from './sim/family.js';                        // [ch9] the household with a child
export * as study from './sim/study.js';
export * as career from './sim/career.js';
export * as property from './sim/property.js';
export * as nonbank from './sim/nonbank.js';
export * as invest from './sim/invest.js';
export * as chapters from './sim/chapters.js';
export * as world from './globe/model.js';
export * as worldDecisions from './globe/decisions.js';
export * as deskScenes from './scenes/desk.js';
export { COUNTRIES, countryById, LAND } from './content/chapters/countries.js';
export { PROPERTY } from './content/property/market.js';
export { FUND, MARKET } from './content/invest/fund.js';
export { worldLogLine, eurText } from './globe/model.js';
export * as sceneContract from './scenes/contract.js';
export * as shopScene from './scenes/shop.js';
export { CAL } from './content/calendar.js';
export { BOARD } from './content/board.js';
export { SHOP } from './content/scenes/shop.js';
export { SCHEMA, blankState, problems, migrate, MIGRATIONS, netWorth, netWorthBook, assetsBook, assetsRealisable, realisable, FLOW_STATES, liabilities, loansBalance, ageYears, ageMonths, gameDate, BANDS } from './state.js';
export { generateOpening, templatesOf } from './opening.js';
export { tick, step, view, loanOffer, openJobs, canApply, hireChanceBp, layoffChanceBp, netPay, taxOn, livingCost, monthlyOutgo, chapterStatus, goalsNeeded, CHAPTER1_GOALS,
  supportDue, loanPayments, arrangementDue, collapseWarning, grossFor, creditCap, toSchema1, toSchema2, toSchema6, legacy1, legacy2, upgradeRules, tickOpen, tickClose } from './sim.js';
export { POLICIES } from './bots.js';
export { ECON, RULES, rulesOf } from './content/economy.js';
export { JOBS, jobById } from './content/jobs.js';
export * as openings from './content/openings.js';
