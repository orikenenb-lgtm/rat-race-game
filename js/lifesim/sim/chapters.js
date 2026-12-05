// מסלול חיים — chapters 2 and up: goals as data, the 80 % rule, and the one-time move to the next chapter (brief v2 §20).
// Pure. Chapter 1 keeps its own engine (sim/goals.js, state.goals) byte for byte; this file starts where it ends.
//   state.world.chapter      the chapter being played (1, 2, 3 …)
//   state.world.opened       {chapter: the month it was opened} — written once per chapter and never removed
//   state.world.goals[n]     the working memory of chapter n ≥ 2: {done:{goal: month}, lost:{goal: month}, c:{counters},
//                            base:{nw, m} (the net worth and the month at its opening), completed: month | null}
//   state.world.countries    the countries that are open — a list that only grows
// A chapter opens the next one when ceil(needBp) of its counted goals hold on the same bills day (goalsNeeded of
// sim/goals.js), with no unpaid bill and no running debt arrangement. The move happens ONCE: `opened[n]` is written in the
// same step, a later month finds it and does nothing, and a save made at any point carries it. Opening a chapter never
// removes a country, an asset, a job or a goal that was reached before. A chapter whose data says 'planned' is never
// opened: the last built chapter is then shown as complete and the next one as not built yet.
// Goal kinds (content/chapters/ch2.js, ch3.js give the numbers and the Hebrew text):
//   step     once  job level ≥ level, or a certificate, or a business that ran bizMonths months
//   lead     once  job level ≥ level, or `months` months in which something of the player's that is run by someone else
//                  (a property with an agent, a shop with its employee) left a profit
//   second   once  `months` months with income that is not a salary: a tenant who paid, or a business that ran
//   abroad   once  `months` months in which a tenant paid for a property in another country
//   sources  once  `months` months with at least `sources` different sources of income (salary, business, rent)
//   reserve  held  no overdraft, and cash ≥ months × the ordinary outgo + propMonths × the fixed costs of every property
//   clean    held  `months` clean months in a row inside the chapter; lost by an unpaid bill, regained after `regain`
//   grow     held  conservative net worth ≥ the net worth when the chapter opened + months × the ordinary outgo
import { fmt, S, indexed } from '../money.js';
import { netWorth } from '../state.js';
import { CHAPTERS, chapterOf, chapterTable, TRACKS, goalsFor } from '../content/chapters/index.js';
import { ECON, rulesOf } from '../content/economy.js';
import { goalsNeeded, chapterStatus, spentIn } from './goals.js';
import { monthlyOutgo, livingCost } from './credit.js';
import { remember } from './history.js';
import { carryCost } from './property.js';
import { lessonHeld, partnerBestMonths } from './partnership.js';
import { protectedDone as xpDone, tickMonths as xpTick, monthPaid as xpPaid, exposureBp as xpExpo } from './export.js';      // [ch8]
import { tickMonths as homeTick, shareBp as homeShare, stateOf as homeRecord, homeOf } from './home.js';      // [ch7]
import { start as famStart, tickMonths as famTick, planParts, savedMonths, savedOf } from './family.js';      // [ch9]
import { famCost } from './family_cost.js';
import { lessonRun as supRun, profit as supProfit, monthPaid as supPaid, stateOf as supState, stockMonthsBp } from './supply.js';      // [ch10]
import { unitOf } from './partnership.js';      // [ch10]
import { start as licStart, lesson as licLesson, certified as licCert, stateOf as licState, monthSold as licSold } from './licence.js';      // [ch12]
import { start as recStart, through as recThrough, ready as recReady, stateOf as recState } from './recession.js';      // [ch11]
import { start as fxStart, lessonRun as fxRun, lessonDone as fxDone, paidInvoices as fxPaidN, monthPaid as fxPaid, stateOf as fxState, result as fxResult } from './fx.js';      // [ch13]
import { start as scStart, lessonRun as scRun, lessonDone as scDone, monthPaid as scPaid, result as scResult, claimsHandled as scClaims, legalHeld as scLegal, months as scMonths, stateOf as scState } from './scale.js';      // [ch15]
import { start as cmStart, lessonRun as cmRun, lessonDone as cmDone, monthPaid as cmPaid, result as cmResult, months as cmMonths, stateOf as cmState } from './commercial.js';      // [ch16]
import { start as hdStart, lessonDone as hdDone, marginRun as hdMargin, homeUnits as hdHome, incomeFor as hdIncome, stateOf as hdState, lessonRun as hdRun, result as hdResult } from './holding.js';      // [ch19]
import { start as cyStart, lessonDone as cyDone, lessonInfo as cyInfo, fundRun as cyFundRun, yearUnits as cyYear, incomeFor as cyIncome, stateOf as cyState, result as cyResult } from './cycle.js';      // [ch21]
import { start as qlStart, lessonDone as qlDone, marginRun as qlMargin, warrRun as qlWarr, lessonRun as qlRun, incomeFor as qlIncome, stateOf as qlState } from './quality.js';      // [ch18]
import { start as lgStart, lessonDone as lgDone, lessonRun as lgRun, mentMonths as lgMent, depTotal as lgDep, grantMonths as lgGm, ageCheck as lgAge, finish as lgFinish, stateOf as lgState } from './legacy22.js';      // [ch22]
import { start as rmStart, lessonDone as rmDone, lessonRun as rmRun, qualityRun as rmQual, marginRun as rmMargin, incomeFor as rmIncome, stateOf as rmState } from './remote.js';      // [ch20]
import { start as voStart, lessonRun as voRun, lessonDone as voDone, incomeFor as voIncome, sentLately as voSent, priceRun as voPrice, holdRun as voHold, stateOf as voState } from './volatile.js';      // [ch17]
import { start as frStart, lessonRun as frRun, lessonDone as frDone, monthPaid as frPaid, result as frResult, months as frMonths, stateOf as frState } from './franchise.js';      // [ch14]
import { render, formOf } from '../lang.js';
import { CH5_HOLDS, CH5_PROGRESS } from './staff_goals.js';       // [ch5]
import { CH6_HOLDS, CH6_PROGRESS, tick6 } from './branch_goals.js';     // [ch6]

export { CHAPTERS, chapterOf, TRACKS, remember, goalsFor };
/** The goals of chapter `ch` that this life counts (its rules number decides — content/chapters/index.js goalsFor). */
export const goalsOfLife = (st, ch) => goalsFor(ch, st.rules);
const v4 = (st) => !!rulesOf(st).v4;
/** The wording of a goal for this life: `text4` on rules ≥ 4 where the goal has one. */
const textOf = (st, g) => { const t = rulesOf(st).v5 && g.text5 ? g.text5 : v4(st) && g.text4 ? g.text4 : g.text; return render(t.includes('{months}') ? t.replace('{months}', monthsWord(g, numOf(st, g, 'months'))) : t, { player: formOf(st) }); };      // G11: the player's form
/** The number of a goal as it is written in its sentence: the goal's own Hebrew word for it, else digits ("ב־15"). */
const monthsWord = (g, n) => (g.words && g.words[n] != null ? g.words[n] : '־' + n);
const newGoals = (st) => ({ done: {}, lost: {}, c: { second: 0, abroad: 0, sources: 0, lead: 0, clean: 0, biz: 0, strong: 0 }, base: { nw: netWorth(st), m: st.month, ...(rulesOf(st).v5 ? { sup: supportTotal(st) } : {}) }, completed: null });
/** Everything the family has paid in support since the life began (the ledger keeps it; rules ≥ 5, the growth goal). */
const supportTotal = (st) => -((st.ledger && st.ledger.bal && st.ledger.bal['I:support']) | 0);
/**
 * rules ≥ 5 — THE GROWTH GOAL COUNTS WHAT THE PLAYER GREW (03-ECONOMY §23): (1) a month of the goal is the household's
 * ordinary outgo, but never less than living on one's own in the cheapest way the game knows — a room in a shared flat at
 * the frugal level (`floor5`): a life still in the family home is measured in the months it will have to pay for later;
 * (2) money the family gave during the chapter does not count as growth (`ownOnly5`). → the unit, in agorot
 */
export const growUnit = (st, g) => {
  if (!(rulesOf(st).v5 && g.floor5)) return monthlyOutgo(st);
  const own = g.unit5 === 'own' ? st.household.housing.cost + livingCost(st) : monthlyOutgo(st);       // 'own': what the household itself costs — housing and living, not the family's help or the payments of debts
  return Math.max(own, indexed(S(ECON.housing.room.rent), st.macro.cpiPpm) + indexed(S(ECON.v5.roomLiving.frugal), st.macro.cpiPpm));
};
const supportSince = (st, g, gw) => (rulesOf(st).v5 && g.ownOnly5 && gw.base && gw.base.sup != null ? Math.max(0, supportTotal(st) - gw.base.sup) : 0);
/** rules ≥ 5 (`baseBp5`): the growth is also relative to the starting point — at least this share of the net worth the chapter opened with. */
export const growBy = (st, g, gw) => Math.max(growUnit(st, g) * numOf(st, g, 'months'), rulesOf(st).v5 && g.baseBp5 && gw.base.nw > 0 ? Math.floor(gw.base.nw * g.baseBp5 / 10000) : 0);
export const growNeed = (st, g, gw) => gw.base.nw + growBy(st, g, gw) + supportSince(st, g, gw);
const bizActive = (st) => st.assets.some((a) => a && a.status === 'active');
const bizMonths = (st) => st.assets.reduce((mx, a) => Math.max(mx, a && a.kind === 'business' ? a.months | 0 : 0), 0);
/** A number of a goal for this life: `<key>5` on rules ≥ 5, `<key>4` on rules ≥ 4, where the goal has one. */
const numOf = (st, g, key) => (rulesOf(st).v5 && g[key + '5'] != null ? g[key + '5'] : v4(st) && g[key + '4'] != null ? g[key + '4'] : g[key]);
const reserveNeed = (st, g) => monthlyOutgo(st) * numOf(st, g, 'months') + st.world.props.reduce((s, p) => s + (p.status === 'sold' ? 0 : carryCost(st, p) * g.propMonths), 0);
/**
 * RULES ≥ 6 — THE CAPITAL TEST AND THE CHAPTER'S WINDOW (balance pass 2; the numbers: `cap6` of content/chapters/index.js).
 * A must of its own, next to the six counted goals: capital that sits still does not complete a chapter. It holds while
 * EITHER the net worth grew by `bp` of what the chapter opened with (never less than three months of the household's own
 * cost, family money excluded — the growth goal's own rules) OR the money in the account above twelve months of ordinary
 * outgo is at most `idle` of the net worth (it was put to work: a property, a business, the fund, a deposit, a debt paid
 * early — the game does not say which). A chapter not completed `w` months after it opened closes as missed: the life moves
 * on to the next chapter, and the missed one stays on record with what was missing. A chapter whose own goals were reached
 * waits at most CAP_GRACE months for the capital test (`goals[n].ready`), so missing it costs little time. Rules ≤ 5 never reach these chapters.
 */
const CAP_OWN = Object.freeze({ floor5: true, unit5: 'own', ownOnly5: true });
export const CAP_KEEP = 12;
/** Months the capital test may still take once the chapter's own goals are reached (`goals[n].ready`): then the chapter closes either way, so a missed test costs a life little time. */
export const CAP_GRACE = 6;
export const capOf = (st, ch) => (rulesOf(st).v6 && ch && ch.cap6 ? ch.cap6 : null);
export const capIdle = (st) => Math.max(0, st.household.cash - CAP_KEEP * monthlyOutgo(st));
export const capNeed = (st, cp, gw) => gw.base.nw + Math.max(3 * growUnit(st, CAP_OWN), Math.floor(Math.max(0, gw.base.nw) * cp.bp / 10000)) + supportSince(st, CAP_OWN, gw);
const capGrew = (st, cp, gw) => netWorth(st) >= capNeed(st, cp, gw);
const capWorks = (st, cp) => capIdle(st) * 10000 <= cp.idle * Math.max(0, netWorth(st));
export const capHolds = (st, cp, gw) => capGrew(st, cp, gw) || capWorks(st, cp);
const pctText = (bp) => (bp % 100 === 0 ? String(bp / 100) : (bp / 100).toFixed(1)) + '%';
/** The capital test as a row of the goals screen (the same shape as a goal's row; goalsOf().capital). */
function capRow(st, ch, cp, gw) {
  const nw = netWorth(st), need = capNeed(st, cp, gw), idle = capIdle(st), share = nw > 0 ? Math.floor(idle * 10000 / nw) : 0, grew = capGrew(st, cp, gw), works = capWorks(st, cp), sup = supportSince(st, CAP_OWN, gw);
  return { id: 'capital', must: true, gate: true, track: 'stability', tracks: ['stability', 'assets', 'business', 'career'], trackNames: ['stability', 'assets', 'business', 'career'].map((t) => TRACKS[t]),
    text: `ההון עובד: השווי הנקי גדל ב־${pctText(cp.bp)} לפחות מאז שהפרק נפתח, או שהכסף בחשבון מעבר לשנה של הוצאות הוא עד ${pctText(cp.idle)} מהשווי הנקי`,
    keep: 'held', done: grew || works, since: null, lost: null, have: nw, need, unit: 'agorot',
    progress: `שווי נקי ${fmt(nw)}; יעד הגדילה ${fmt(need)} · כסף פנוי מעבר לשנה של הוצאות: ${fmt(idle)}, ${pctText(share)} מהשווי (עד ${pctText(cp.idle)})` + (grew ? ' · השווי גדל מספיק' : works ? ' · ההון מושקע' : ''),
    counts: `מבחן ההון של הפרק, והוא חובה: בלעדיו הפרק לא מושלם, גם כשכל היעדים האחרים מתקיימים. ככל שיש יותר הון, חיסכון מהמשכורת לבד כבר לא מספיק — ההון עצמו צריך לעבוד. נספר כל עוד אחת משתי דרכים מתקיימת: (1) השווי הנקי גבוה ממה שהיה כשהפרק נפתח (${fmt(gw.base.nw)}) ב־${pctText(cp.bp)} לפחות, ולא פחות משלושה חודשי הוצאות של הבית` + (sup > 0 ? `; כסף שהגיע מהמשפחה מאז הפתיחה (${fmt(sup)}) לא נספר כגדילה` : '') + `; (2) הכסף בחשבון, מעבר ל־${CAP_KEEP} חודשי הוצאות רגילות (${fmt(CAP_KEEP * monthlyOutgo(st))}), הוא עד ${pctText(cp.idle)} מהשווי הנקי. כסף שנמצא בנכס, בעסק, בקרן, בפיקדון או בחוב שנפרע מוקדם לא נספר כפנוי. איך לעשות את זה — ההחלטה שלך; המשחק לא ממליץ על מוצר.` };
}

/** Does a goal hold now? `gw` is the chapter's working memory, `now` what this bills day saw. */
const HOLDS = {
  step: (st, g) => st.world.career.top >= g.level || (g.cert && Object.keys(st.world.certs).length > 0) || bizMonths(st) >= g.bizMonths,
  lead: (st, g, gw) => st.world.career.top >= g.level || gw.c.lead >= g.months,
  second: (st, g, gw) => gw.c.second >= g.months,
  abroad: (st, g, gw) => gw.c.abroad >= g.months,
  sources: (st, g, gw) => gw.c.sources >= g.months || (v4(st) && !!g.strong4 && (gw.c.strong | 0) >= g.strong4.months),
  depth: (st, g) => (st.world.career.top >= g.level && (!g.cert || Object.keys(st.world.certs).length > 0)) || (st.world.career.senior | 0) >= g.seniorMonths || ((st.world.bizRanN | 0) >= g.bizMonths && (st.world.bizProfitN | 0) >= g.bizProfitMonths) || (g.rentMonths != null && (st.world.rentN | 0) >= g.rentMonths),
  reserve: (st, g) => st.overdraft.balance === 0 && st.household.cash >= reserveNeed(st, g),
  clean: (st, g, gw, now) => (gw.done.clean != null ? now.clean : gw.c.clean >= (gw.lost.clean != null ? g.regain : g.months)),
  grow: (st, g, gw) => netWorth(st) >= growNeed(st, g, gw),
  partner: (st) => lessonHeld(st),                                 // chapter 4 (sim/partnership.js): the `must` goal
  ...CH5_HOLDS,                                                // [ch5]
  ...CH6_HOLDS,                                                // [ch6]
  export: (st, g) => xpDone(st) >= g.orders,                       // [ch8] chapter 8 (sim/export.js): the `must` goal — three orders paid in full under terms that protected
  expo: (st, g, gw) => (gw.c.expo | 0) >= g.months,                // [ch8] a limit on what is owed without protection
  chain: (st, g) => supRun(st) >= g.months,                        // [ch10] chapter 10 (sim/supply.js): the `must` goal — a year of selling with no empty shelf, lean or cushioned
  licensed: (st) => licLesson(st),                                 // [ch12] chapter 12 (sim/licence.js): the `must` goal — twelve months of selling with a licence and no fine, or six after a fine that was corrected in time
  certified: (st) => licCert(st),                                  // [ch12] the product certificate held for six months
  fxlimit: (st) => fxDone(st),                                     // [ch13] chapter 13 (sim/fx.js): the `must` goal — twelve months with the open exposure inside the limit that was set, or the open way that ended ahead
  ukline: (st, g) => fxPaidN(st) >= g.invoices,                     // [ch13] invoices from London paid in pounds
  scgrow: (st) => scDone(st),                                      // [ch15] chapter 15 (sim/scale.js): the `must` goal — twelve months of sales abroad at three times the household's month with the loan's covenants and the investor's milestone kept, or at one and a half times with no outside money and no claim waiting
  voreal: (st) => voDone(st),                                      // [ch17] chapter 17 (sim/volatile.js): the `must` goal — twelve months of a positive real profit in the branch with three household months sent home, or with the money held in a deposit tied to the index
  lgdone: (st) => lgDone(st),                                      // [ch22] chapter 22 (sim/legacy22.js): the `must` goal — a plan for continuity and a fund that covers twelve months ahead, twelve months in a row, or the same plan with twelve months of mentoring
  lgment: (st, g) => lgMent(st) >= g.months,                       // [ch22] months of mentoring
  lggrant: (st, g) => lgGm(st) >= g.months,                        // [ch22] the fund paid a grant in twelve months (not in a row)
  lgfund: (st, g) => lgDep(st) >= g.units * unitOf(st),            // [ch22] what was set aside for giving, relative to the household's month
  rmrun: (st) => rmDone(st),                                       // [ch20] chapter 20 (sim/remote.js): the `must` goal — twelve months with the units sold and the player's blocks low, or the open way with a bigger team and a good monthly result
  rmqual: (st, g) => rmQual(st) >= g.months,                       // [ch20] little rework for months in a row
  rmmargin: (st, g) => rmMargin(st) >= g.months,                   // [ch20] the desk's margin held for months in a row
  qrep: (st) => qlDone(st),                                        // [ch18] chapter 18 (sim/quality.js): the `must` goal — twelve months with the reputation high under a running long-term contract, or the open way with returns kept low
  cylesson: (st) => cyDone(st),                                    // [ch21] chapter 21 (sim/cycle.js): the `must` goal — a whole down-phase lived through with the reserve at its rule and no unpaid bill, or the variable way
  cyfund: (st, g) => cyFundRun(st) >= g.months,                    // [ch21] the reserve held its rule for months in a row
  cyyear: (st, g) => cyYear(st) >= g.yearUnits * 100,              // [ch21] twelve months that covered their costs and then some
  cypaid: (st, g) => { const w = cyState(st); return !!w && w.on === 1 && cyResult(st) >= Math.floor(unitOf(st) * g.units); },      // [ch21] the line has paid for itself
  hdlesson: (st) => hdDone(st),                                    // [ch19] chapter 19 (sim/holding.js): the `must` goal — twelve months with every entity at its buffer and little idle cash, or the lean way without a shortfall
  hdmargin: (st, g) => hdMargin(st) >= g.months,                   // [ch19] the group's operating margin held for months in a row
  hdhome: (st, g) => hdHome(st) >= g.homeUnits * 100,
  hdpaid: (st, g) => { const w = hdState(st); return !!w && w.on === 1 && hdResult(st) >= Math.floor(unitOf(st) * g.units); },      // [ch19] the group has paid for itself              // [ch19] profit brought home, in units of the month
  qmargin: (st, g) => qlMargin(st) >= g.months,                    // [ch18] the line's operating margin held for months in a row
  qwarr: (st, g) => qlWarr(st) >= g.months,                        // [ch18] returns and warranty kept small for months in a row
  voprice: (st, g) => voPrice(st) >= g.months,      // [ch17] the price list stayed close to the index for months in a row
  vohold: (st, g) => voHold(st) >= g.months,      // [ch17] money did not stand idle in plain reais
  scpaid: (st, g) => scResult(st) >= g.units * unitOf(st) && scMonths(st) >= g.after,      // [ch15] the arm paid for itself, after every cost
  sclegal: (st, g) => scClaims(st) || scLegal(st) >= g.months * unitOf(st),      // [ch15] a claim answered in time, or a legal reserve of months of the household's own costs
  cmspread: (st) => cmDone(st),                                    // [ch16] chapter 16 (sim/commercial.js): the `must` goal — twelve months with two paying tenants, none above the share, every lease indexed, or an anchor tenant that paid on time twelve months
  cmpaid: (st, g) => cmResult(st) >= g.units * unitOf(st) && cmMonths(st) >= g.after,         // [ch16] the property paid for itself in cash, after every cost
  frstand: (st) => frDone(st),                                     // [ch14] chapter 14 (sim/franchise.js): the `must` goal — twelve months under a franchise agreement with every audit passed and the royalty paid, or an operator of the player's own concept who paid on time twelve months
  frpaid: (st, g) => frResult(st) >= g.units * unitOf(st) && frMonths(st) >= g.after,         // [ch14] the franchise paid for itself, after every fee, levy, fine and penalty
  through: (st) => recThrough(st),                                 // [ch11] chapter 11 (sim/recession.js): the `must` goal — the twelve months of the hard year with no unpaid bill and no enforced arrangement, or credit that was used and repaid
  ready: (st) => recReady(st),                                     // [ch11] a committed line, or six months of the household's costs, on the day the downturn started
  margin: (st, g) => supProfit(st) >= g.units * unitOf(st),         // [ch10] the line's own profit, after every cost, relative to the household's own month
  plan: (st, g, gw) => (gw.c.fam | 0) >= g.months,                 // [ch9] chapter 9 (sim/family.js): the `must` goal — a household plan held for a year
  kidsave: (st, g) => savedMonths(st) >= g.fundMonths,             // [ch9] the child's savings covers months of the child's own cost
  home: (st, g, gw) => (gw.c.home | 0) >= g.months,                // [ch7] chapter 7 (sim/home.js): the `must` goal — a documented decision, held a year within the share of the income, with a cushion
};
function openChapter(st, n) {
  const w = st.world, c = chapterOf(n, st.rules);
  w.chapter = n; w.opened[n] = st.month; w.goals[n] = newGoals(st);
  if (!w.countries.includes(c.country)) w.countries.push(c.country);
  remember(st, c.country, null, 'chapter-open', { n });       // never st.log: a life on older rules keeps its log byte for byte (golden tests)
}
/**
 * The chapters' part of bills day, after the goals of chapter 1 (sim/goals.js updateGoals). netSalary / missedNow are the
 * month's own numbers. → {opened: n | null}
 */
export function updateChapters(st, netSalary, missedNow, more = {}) {
  const w = st.world, out = { opened: null };
  if (w.lastM >= st.month) return out;                             // once a month, whatever calls it
  w.lastM = st.month;
  if (netSalary > 0 && (more.level | 0) >= 2) w.career.senior = (w.career.senior | 0) + 1;      // a salary month at level 2 or above (the depth goal), whatever chapter is played
  if (w.month && w.month.m === st.month && w.month.rent) w.rentN = (w.rentN | 0) + 1;            // a month in which a tenant paid (the depth goal), whatever chapter is played
  if (w.chapter === 1) {
    if (st.goals.completedMonth != null && w.opened[2] == null && chapterOf(2, st.rules).status === 'built') { openChapter(st, 2); out.opened = 2; }
    return out;
  }
  if (w.opened[12] != null) licStart(st);                          // [ch12] the licence's record and its first month (once)
  if (w.opened[21] != null) cyStart(st);                           // [ch21] the cycle record (once)
  if (w.opened[19] != null) hdStart(st);                           // [ch19] the holding record (once)
  if (w.opened[22] != null) lgStart(st);                           // [ch22] the handing-on record and its first clock item (once)
  if (lgAge(st)) return out;                                       // [ch22] the age cap: the life is summarised (rules ≥ 6 only)
  if (w.opened[20] != null) rmStart(st);                           // [ch20] the remote-team record (once)
  if (w.opened[18] != null) qlStart(st);                           // [ch18] the quality record (once)
  if (w.opened[17] != null) voStart(st);                           // [ch17] the volatile-market record (once)
  if (w.opened[14] != null) frStart(st);                           // [ch14] the franchise record (once)
  if (w.opened[15] != null) scStart(st);                           // [ch15] the scale record (once)
  if (w.opened[16] != null) cmStart(st);                           // [ch16] the commercial property's record (once)
  if (w.opened[13] != null) fxStart(st);                           // [ch13] the pound positions' record (once)
  if (w.opened[11] != null) recStart(st);                          // [ch11] the hard year's record and its first month (once)
  if (w.opened[9] != null) famStart(st);                           // [ch9] the household record and its first month (once)
  const ch = chapterOf(w.chapter, st.rules), gw = w.goals[w.chapter]; if (!ch || !ch.goals || !gw) return out;
  const mo = w.month && w.month.m === st.month ? w.month : { rent: false, abroad: false, delegated: false }, biz = w.bizRan === st.month;
  const now = { clean: st.arrears.balance === 0 && !missedNow };
  gw.c.clean = now.clean ? gw.c.clean + 1 : 0;
  if (mo.rent || biz) gw.c.second += 1;
  if (mo.abroad) gw.c.abroad += 1;
  if ((netSalary > 0 ? 1 : 0) + (biz ? 1 : 0) + (mo.rent ? 1 : 0) + (xpPaid(st) ? 1 : 0) + (supPaid(st) ? 1 : 0) + (licSold(st) ? 1 : 0) + (fxPaid(st) ? 1 : 0) + (frPaid(st) ? 1 : 0) + (scPaid(st) ? 1 : 0) + (cmPaid(st) ? 1 : 0) + (voIncome(st) > 0 ? 1 : 0) + (qlIncome(st) > 0 ? 1 : 0) + (hdIncome(st) > 0 ? 1 : 0) + (cyIncome(st) > 0 ? 1 : 0) + (rmIncome(st) > 0 ? 1 : 0) >= 2) gw.c.sources += 1;      // [ch8] an order abroad that paid this month is a source   [ch10] and so is the line from Spain that sold      // [ch17] money sent home from the branch is an income source (stuck money is not)
  // one strong source: what work and business brought this month covered everything the household spent, 1.2 times over
  const sg = goalsOfLife(st, ch).find((g) => g.strong4); if (sg && v4(st)) { const earned = netSalary + (more.bizNet | 0), spent = spentIn(st, st.month); if (earned > 0 && earned * 10000 >= spent * sg.strong4.bp) gw.c.strong = (gw.c.strong | 0) + 1; }
  if (mo.delegated || (w.bizProfit === st.month)) gw.c.lead += 1;
  if (ch.n === 6 && rulesOf(st).v6) tick6(st, gw, mo);                                  // [ch6] the second route of its lesson
  { const xg = goalsOfLife(st, ch).find((g) => g.kind === 'expo'); if (xg) gw.c.expo = xpTick(st, gw.c.expo | 0, xg); }      // [ch8]
  if (goalsOfLife(st, ch).some((g) => g.kind === 'plan')) famTick(st, gw);      // [ch9]
  if (goalsOfLife(st, ch).some((g) => g.kind === 'home')) gw.c.home = homeTick(st, gw.c.home | 0, now);      // [ch7]
  const goals = goalsOfLife(st, ch);
  for (const g of goals) {
    const ok = !!HOLDS[g.kind](st, g, gw, now);
    if (ok && gw.done[g.id] == null) { gw.done[g.id] = st.month; if (gw.lost[g.id] != null) { delete gw.lost[g.id]; remember(st, ch.country, null, 'goal-regained', { n: ch.n, goal: g.id }); } }
    else if (!ok && g.keep === 'held' && gw.done[g.id] != null) { delete gw.done[g.id]; gw.lost[g.id] = st.month; remember(st, ch.country, null, 'goal-lost', { n: ch.n, goal: g.id }); }
  }
  const cp = capOf(st, ch);      // rules ≥ 6: the capital test (a must of its own) and the chapter's window
  const need = goalsNeeded(goals.length, ch.needBp), mustOk = goals.every((g) => !g.must || gw.done[g.id] != null), goalsOk = goals.filter((g) => gw.done[g.id] != null).length >= need && mustOk, holding = goalsOk && (!cp || capHolds(st, cp, gw));      // G4: a chapter cannot be completed without its `must` goal
  if (gw.completed == null && gw.missed == null && holding && st.arrears.balance === 0 && !st.arrangement) {
    gw.completed = st.month; remember(st, ch.country, null, 'chapter-done', { n: ch.n });
    if (ch.n === 22) { lgFinish(st, 'chapter'); return out; }      // [ch22] the last chapter: its completion ends the story of the life
    const next = chapterOf(ch.n + 1, st.rules);
    if (next && next.status === 'built' && w.opened[next.n] == null) { openChapter(st, next.n); out.opened = next.n; }
  } else if (gw.completed == null && gw.missed == null && cp && cp.w > 0) {      // rules ≥ 6: the chapter's time
    if (goalsOk && gw.ready == null) gw.ready = st.month;                       // its own goals are reached: the capital test has CAP_GRACE months to follow
    const grace = gw.ready != null && st.month - gw.ready >= CAP_GRACE;
    if (grace || st.month - w.opened[ch.n] >= cp.w) {                            // missed: the life moves on to the next chapter
      gw.missed = st.month;
      remember(st, ch.country, null, 'chapter-missed', { n: ch.n, miss: Math.max(0, need - goals.filter((g) => gw.done[g.id] != null).length), must: mustOk ? 0 : 1, cap: capHolds(st, cp, gw) ? 0 : 1, ...(grace ? { grace: 1 } : {}) });
      const next = chapterOf(ch.n + 1, st.rules);
      if (next && next.status === 'built' && w.opened[next.n] == null) { openChapter(st, next.n); out.opened = next.n; }
    }
  }
  return out;
}
/** What sim/month.js saw of the businesses on this bills day (before the goals of chapter 1 cleared their counters): a
 *  business posted a result or a season is running (`ran`), and a shop with its employee ended the month with a profit. */
export function markBusiness(st, ran, profit) {
  const w = st.world;
  if (ran && w.bizRan !== st.month) { w.bizRan = st.month; w.bizRanN = (w.bizRanN | 0) + 1; }
  if (profit && w.bizProfit !== st.month) { w.bizProfit = st.month; w.bizProfitN = (w.bizProfitN | 0) + 1; }
}

const PROGRESS = {
  licensed: (st, g) => { const r = licState(st), lm = r ? r.lm : 0, alt = !!r && r.fines > 0 && r.fixes > 0; return { have: Math.min(lm, g.months), need: g.months, unit: 'months', progress: !r ? 'הפרק עוד לא התחיל' : `${r.licence ? 'יש רישיון' : r.app ? 'הבקשה אצל הרשות' : 'עוד אין רישיון'} · חודשי מכירה ברצף בלי קנס: ${lm} מתוך ${g.months}` + (alt ? ` · אחרי קנס שתוקן: ${r.lmFix} מתוך ${g.altMonths}` : '') + (licLesson(st) ? ' · נספר' : ''),      // [ch12]
    counts: `נספר כשיש רישיון בתוקף ויש ${g.months} חודשים ברצף של מכירה בגרמניה בלי קנס ובלי הפסקה שנכפתה. דרך שנייה: אחרי קנס שתוקן במועד (התאמה מלאה ורישיון בתוך שלושה חודשים) נספרים ${g.altMonths} חודשי מכירה ברצף בלי קנס נוסף. הפסקת מכירה בחירה לא מאפסת, וקנס מאפס.` }; },
  certified: (st, g) => { const r = licState(st), have = r ? r.certMonths : 0; return { have: Math.min(have, g.months), need: g.months, unit: 'months', progress: r ? `חודשים עם תעודת מוצר בתוקף: ${Math.min(have, g.months)} מתוך ${g.months}` : 'הפרק עוד לא התחיל',
    counts: `נספר כשתעודת המוצר לאיחוד האירופי הייתה בתוקף ${g.months} חודשים (לא חייבים ברצף). נשאר לתמיד.` }; },
  cylesson: (st, g) => { const w = cyState(st), i = cyInfo(st); return { have: w && w.done ? 1 : 0, need: 1, unit: 'phase', progress: w && w.on ? (w.done ? 'עברו שנה רעה שלמה' : i.phase > 0 ? `שנה רעה בעיצומה: ${i.phase} חודשים` + (i.rule ? ' · הקרן מחזיקה את הכלל' : ' · הקרן ירדה מתחת לכלל') + (i.bill ? '' : ' · היה חשבון שלא שולם') : 'עוד לא הייתה שנה רעה מלאה מאז שהקו נפתח') : 'עוד אין קו באוסטרליה',      // [ch21]
    counts: 'נספרת תקופה אחת שבה הביקוש בענף נמוך, מתחילתה ועד שהוא חוזר, בזמן שהקו פועל, כשקרן הרזרבה מחזיקה את הכלל שלה בכל חודש בה (שישה חודשי עלויות של חודש רגיל בקו) ואין חשבון שלא שולם. או אותה תקופה עם שכירות לפי שימוש וקבלני משנה, בלי חודש אחד של הפסד ובלי חשבון שלא שולם. נשאר לתמיד.' }; },
  cyfund: (st, g) => { const have = cyFundRun(st); return { have, need: g.months, unit: 'months', progress: `חודשים ברצף עם כרית בקרן: ${Math.min(have, g.months)} מתוך ${g.months}`, counts: `נספרים ${g.months} חודשים ברצף שבהם שווי הקרן, לפי השער של החודש, לא יורד משישה חודשי עלויות של חודש רגיל בקו. נשאר לתמיד.` }; },
  cyyear: (st, g) => { const have = cyYear(st); return { have, need: g.yearUnits * 100, unit: 'pct', progress: `השנה הטובה ביותר: ${Math.min(Math.floor(have / 100), g.yearUnits)} מתוך ${g.yearUnits} חודשי הוצאות`, counts: `נספרים שנים עשר חודשים רצופים שבהם הרווח של הקו, אחרי עלויות, עמלות והמרות, הגיע לחמישה חודשי הוצאות של הבית. נשאר לתמיד.` }; },
  cypaid: (st, g) => { const have = cyResult(st), want = Math.floor(unitOf(st) * g.units); return { have, need: want, unit: 'agorot', progress: `התוצאה של הקו עד עכשיו: ${Math.max(0, Math.min(100, Math.floor(have * 100 / Math.max(1, want))))}% מהיעד`, counts: 'נספר מה שיצא מהקו הביתה ומה ששווה היום בקרן ובקיבולת, פחות כל מה שהושקע בקו ושולם בו. כשזה עובר חודש הוצאות של הבית, הקו הצדיק את עצמו. נשאר לתמיד.' }; },
  hdlesson: (st, g) => { const w = hdState(st), have = hdRun(st); return { have, need: g.months, unit: 'months', progress: w && w.on ? `חודשים ברצף: ${Math.min(have, g.months)} מתוך ${g.months}` + (w.last ? (w.last.buffered ? ' · בכל ישות יש כרית' : ' · יש ישות מתחת לכרית') + (w.last.idleOk ? '' : ' · יש מזומן פנוי רב מדי') : '') : 'עוד אין חברת אחזקות',      // [ch19]
    counts: `נספרים ${g.months} חודשים ברצף שבהם בכל ישות בקבוצה יש כרית ביטחון (חודשיים של עלויות עם פיקדונות, חודש עם מסגרת אשראי), המזומן הפנוי מעל הכריות עד ${g.idlePct}% מעלויות של חודש של הקבוצה, ואין חשבון שלא שולם או כיסוי דחוף של הבעלים; או ${g.months} חודשים ברצף בלי חוסר באף ישות, כשהקבוצה מרוויחה. חודש שלא עומד בזה מאפס את הרצף. נשאר לתמיד.` }; },
  hdmargin: (st, g) => { const have = hdMargin(st); return { have, need: g.months, unit: 'months', progress: `חודשים ברצף עם רווח של ${g.marginPct}% ומעלה מההכנסות: ${Math.min(have, g.months)} מתוך ${g.months}`, counts: `נספרים ${g.months} חודשים ברצף שבהם הרווח של הקבוצה, אחרי עלויות, ניהול, ביקורת, עמלות וריבית, הוא לפחות ${g.marginPct}% מההכנסות של החודש. נשאר לתמיד.` }; },
  hdhome: (st, g) => { const have = hdHome(st); return { have, need: g.homeUnits * 100, unit: 'pct', progress: `הגיע הביתה: ${Math.min(Math.floor(have / 100), g.homeUnits)} מתוך ${g.homeUnits} חודשי הוצאות`, counts: `נספר רווח שהגיע מהקבוצה לחשבון, אחרי ניכוי במקור, מס ועמלות: ${g.homeUnits} חודשי הוצאות של הבית בסך הכול. החזר הון שהוזרם לא נספר. נשאר לתמיד.` }; },
  hdpaid: (st, g) => { const have = hdResult(st), want = Math.floor(unitOf(st) * g.units); return { have, need: want, unit: 'agorot', progress: `התוצאה של הקבוצה עד עכשיו: ${fmt(have)}; היעד ${fmt(want)}`, counts: `נספר ברגע שזה קורה, ונשאר: מה שהקבוצה החזירה לחשבון ושווה היום בחשבונות שלה, פחות כל מה שהושקע בה ועלה לנהל אותה, גדול מחצי חודש הוצאות של הבית (${fmt(want)}).` }; },      // [ch19]
  lgdone: (st, g) => { const w = lgState(st), have = lgRun(st); return { have, need: g.months, unit: 'months', progress: w ? `חודשים ברצף: ${Math.min(have, g.months)} מתוך ${g.months}` + (w.heirs ? ' · תכנון ההמשכיות חתום' : ' · התכנון עוד לא נחתם') : 'עוד אין נתינה', counts: `נספרים ${g.months} חודשים ברצף שבהם תכנון להמשכיות חתום (ואם יש עסק שרץ מספיק זמן, גם ההחלטה עליו), וקרן הנתינה מכסה ${12} חודשי חלוקה קדימה; או ${g.altMent} חודשים ברצף של חניכה עם אותו תכנון. חודש בלי כיסוי או בלי פגישה מאפס את הרצף.` }; },
  lgment: (st, g) => { const have = lgMent(st); return { have, need: g.months, unit: 'months', progress: `חודשי חניכה: ${Math.min(have, g.months)} מתוך ${g.months}`, counts: `נספרים ${g.months} חודשים שבהם הייתה פגישה עם תמר, גם לא ברצף. נשאר לתמיד.` }; },
  lggrant: (st, g) => { const have = lgGm(st); return { have, need: g.months, unit: 'months', progress: `חודשי חלוקה: ${Math.min(have, g.months)} מתוך ${g.months}`, counts: `נספרים ${g.months} חודשים שבהם הקרן חילקה, גם לא ברצף. נשאר לתמיד.` }; },
  lgfund: (st, g) => { const have = lgDep(st), need = g.units * unitOf(st); return { have, need, unit: 'agorot', progress: `הופרש לקרן ${fmt(have)}; היעד ${fmt(need)}`, counts: `נספרת הפרשה לקרן נתינה בסך ${g.units} חודשי הוצאות של הבית, בכל פעם שמפרישים. נשאר לתמיד.` }; },
  rmrun: (st, g) => { const w = rmState(st), have = rmRun(st); return { have, need: g.months, unit: 'months', progress: w ? `חודשים ברצף: ${Math.min(have, g.months)} מתוך ${g.months}` + (w.last ? ` · בחודש האחרון נמכרו ${Math.floor(w.last.sold / 100)} יחידות, והצוות לקח ${w.last.blocks} ${w.last.blocks === 1 ? 'בלוק' : 'בלוקים'}` : '') : 'עוד אין צוות רחוק',      // [ch20]
    counts: `נספרים ${g.months} חודשים ברצף שבהם הצוות הרחוק מוכר לפחות ${g.units} יחידות עבודה ולוקח מהזמן שלך עד ${g.blocks === 1 ? 'בלוק אחד' : g.blocks + ' בלוקים'} בחודש; או ${g.months} חודשים ברצף עם לפחות ${g.altUnits} יחידות ותוצאה חודשית של ${g.altPct}% מהחודש של משק הבית ומעלה. חודש שלא עומד בזה מאפס את הרצף. נשאר לתמיד.` }; },
  rmqual: (st, g) => { const have = rmQual(st); return { have, need: g.months, unit: 'months', progress: `חודשים ברצף עם מעט עבודה חוזרת: ${Math.min(have, g.months)} מתוך ${g.months}`, counts: `נספרים ${g.months} חודשים ברצף שבהם עד ${g.errPct}% מהיחידות שהצוות עשה חזרו לתיקון. נשאר לתמיד.` }; },
  rmmargin: (st, g) => { const have = rmMargin(st); return { have, need: g.months, unit: 'months', progress: `חודשים ברצף עם רווח של ${g.marginPct}% ומעלה מהמכירות: ${Math.min(have, g.months)} מתוך ${g.months}`, counts: `נספרים ${g.months} חודשים ברצף שבהם הרווח של הצוות הרחוק, אחרי שכר, עלויות מעסיק, המרה, זיכויים ועלויות, הוא לפחות ${g.marginPct}% מהמכירות של החודש. נשאר לתמיד.` }; },
  qrep: (st, g) => { const w = qlState(st), have = qlRun(st); return { have, need: g.months, unit: 'months', progress: w ? `חודשים ברצף: ${Math.min(have, g.months)} מתוך ${g.months} · המוניטין עכשיו ${Math.round(w.rep / 100)} מתוך 100` + (w.ct ? ' · חוזה ארוך פועל' : ' · אין חוזה ארוך') : 'עוד אין קו יפני',      // [ch18]
    counts: `נספרים ${g.months} חודשים ברצף שבהם המוניטין של העסק הוא ${Math.round(g.repBp / 100)} מתוך 100 ומעלה בזמן שחוזה ארוך עם ספק פועל; או ${g.months} חודשים ברצף בלי חוזה ארוך שבהם ההחזרות מלקוחות, בממוצע של שישה חודשים, נשארות מתחת ל־${Math.round(g.altBp / 100)}% מהמכירות והקו מרוויח. חודש שלא עומד בזה מאפס את הרצף. נשאר לתמיד.` }; },
  qmargin: (st, g) => { const have = qlMargin(st); return { have, need: g.months, unit: 'months', progress: `חודשים ברצף עם רווח של ${g.marginPct}% ומעלה מהמכירות: ${Math.min(have, g.months)} מתוך ${g.months}`, counts: `נספרים ${g.months} חודשים ברצף שבהם הרווח התפעולי של הקו, אחרי סחורה, החזרות, אחריות ועלויות, הוא לפחות ${g.marginPct}% מהמכירות של החודש. נשאר לתמיד.` }; },
  qwarr: (st, g) => { const have = qlWarr(st); return { have, need: g.months, unit: 'months', progress: `חודשים ברצף עם החזרות נמוכות: ${Math.min(have, g.months)} מתוך ${g.months}`, counts: `נספרים ${g.months} חודשים ברצף שבהם עלות ההחזרות והאחריות, אחרי זיכוי מהספק, היא עד ${g.warrPct}% מהמכירות של החודש. נשאר לתמיד.` }; },
  voreal: (st, g) => { const w = voState(st), have = voRun(st); return { have, need: g.months, unit: 'months', progress: w ? `חודשים ברצף של רווח ריאלי חיובי: ${Math.min(have, g.months)} מתוך ${g.months}` + (w.lv > 0 ? ` · הועבר הביתה ב־12 החודשים האחרונים ${fmt(voSent(st))}; היעד ${fmt(Math.floor(unitOf(st) * g.sendUnits))}` : ' · עוד אין סניף') : 'עוד אין סניף בברזיל',      // [ch17]
    counts: `נספרים ${g.months} חודשים ברצף שבהם הרווח הריאלי של הסניף חיובי (הרווח הנקוב פחות מה שהאינפלציה לקחה מכסף שעמד, ועוד ריבית אמיתית על הפקדה), ובהם הועברו הביתה לפחות ${g.sendWords} חודשי הוצאות של הבית; או ${g.months} חודשים ברצף של רווח ריאלי חיובי כשהריאלים הלא־מושקעים בסניף הם פחות מחודש וקצת של עלויות, ויש בסניף חיסכון של חודשיים של הוצאות. חודש שלא עומד בזה מאפס את הרצף. נשאר לתמיד.` }; },
  voprice: (st, g) => { const have = voPrice(st); return { have, need: g.months, unit: 'months', progress: `חודשים ברצף עם מחירון קרוב למדד: ${Math.min(have, g.months)} מתוך ${g.months}`, counts: `נספרים ${g.months} חודשים ברצף שבהם המחירון של הסניף עומד בטווח של ${g.band} אחוזים מהמדד (לא יותר מדי נמוך ולא יותר מדי גבוה). נשאר לתמיד.` }; },
  vohold: (st, g) => { const have = voHold(st); return { have, need: g.months, unit: 'months', progress: `חודשים ברצף בלי כסף שעומד: ${Math.min(have, g.months)} מתוך ${g.months}`, counts: `נספרים ${g.months} חודשים ברצף שבהם הריאלים שעומדים בסניף בלי ריבית הם פחות מחודש וקצת של עלויות הסניף (העברה הביתה או הפקדה צמודה). נשאר לתמיד.` }; },
  scgrow: (st, g) => { const w = scState(st), have = scRun(st); return { have, need: g.months, unit: 'months', progress: w ? `חודשים ברצף בשוק הגדול: ${Math.min(have, g.months)} מתוך ${g.months}` + (w.lv > 0 ? ` · שלב ${w.lv} מתוך 3` : ' · עוד אין פעילות') + (w.loan ? ` · הלוואה: ${w.loan.br > 0 ? 'אזהרה מהבנק' : 'התנאים נשמרים'}` : '') : 'עוד אין פעילות בארה"ב',      // [ch15]
    counts: `נספרים ${g.months} חודשים ברצף שבהם המכירות בארה"ב הן לפחות פי ארבעה מהוצאות החודש של הבית, בלי אזהרה מהבנק על התנאים של ההלוואה ובלי אבן דרך שהוחמצה אצל משקיע; או ${g.months} חודשים ברצף במכירות של פי אחד וחצי, כשאין הלוואה, אין משקיע ואין דרישה משפטית שמחכה. חודש שלא עומד בזה מאפס את הרצף. נשאר לתמיד.` }; },
  scpaid: (st, g) => { const have = scResult(st), need = g.units * unitOf(st); return { have, need, unit: 'agorot', progress: `תוצאת הפעילות עד עכשיו ${fmt(have)}; היעד ${fmt(need)}; חודשי פעילות: ${Math.min(scMonths(st), g.after)} מתוך ${g.after}`, counts: `נספרת התוצאה של כל מה שקשור לפרק, אחרי הקמה ועמלות, ריבית, חלק של משקיע וקנייה בחזרה, חלק של שותף, מס, עמלות המרה ודרישות משפטיות. נספרת רק אחרי ${g.after} חודשים של פעילות, ונשארת לתמיד.` }; },
  sclegal: (st, g) => { const have = scLegal(st), need = g.months * unitOf(st); return { have, need, unit: 'agorot', progress: `בקרן המשפטית ${fmt(have)}; היעד ${fmt(need)} · דרישה שנענתה בזמן: ${scClaims(st) ? 'כן' : 'עוד לא'}`, counts: `נספר ברגע שדרישה משפטית נענתה בזמן (פשרה, או הליך שהוחלט להילחם בו) בלי שאחרת נסגרה מעצמה, או כשבקרן המשפטית יש ${g.months} חודשי הוצאות של הבית. נשאר לתמיד.` }; },
  cmspread: (st, g) => { const w = cmState(st), have = cmRun(st); return { have, need: g.months, unit: 'months', progress: w ? `חודשים ברצף: ${Math.min(have, g.months)} מתוך ${g.months} · איחורים בתשלום: ${w.cnt.late}, שוכרים שעזבו: ${w.cnt.gone}` : 'עוד אין נכס מסחרי',      // [ch16]
    counts: `נספרים ${g.months} חודשים ברצף שבהם לפחות שני שוכרים שילמו, אף שוכר לא עבר 55% מהשכירות של החודש, כל החוזים צמודים והמשכנתה שולמה בזמן (איחור או שוכר שעזב מאפסים את הרצף), או ${g.months} חודשים ברצף שבהם שוכר עוגן, 60% מהשכירות ומעלה, שילם בזמן. נשאר לתמיד.` }; },
  cmpaid: (st, g) => { const have = cmResult(st), need = g.units * unitOf(st); return { have, need, unit: 'agorot', progress: `התוצאה במזומן עד עכשיו ${fmt(have)}; היעד ${fmt(need)}; חודשים עם נכס: ${Math.min(cmMonths(st), g.after)} מתוך ${g.after}`, counts: `נספרת התוצאה במזומן של כל מה שקשור לפרק: שכירות שהגיעה, פחות מיסים, ביטוח ואחזקה, יחידות ריקות, חברת ניהול, ריבית, השקעה בשטח לשוכרים, עמלות, מס, ועוד רווח או הפסד ממכירה. שינוי בשווי לא נספר, כי הוא לא כסף. נספרת רק אחרי ${g.after} חודשים עם נכס, ונשארת לתמיד.` }; },
  frstand: (st, g) => { const w = frState(st), have = frRun(st); return { have, need: g.months, unit: 'months', progress: w ? `חודשים ברצף תחת שם של אחר: ${Math.min(have, g.months)} מתוך ${g.months} · ביקורות שנעברו: ${w.aud.pass}, שנכשלו: ${w.aud.fail}` : 'עוד אין זיכיון',      // [ch14]
    counts: `נספרים ${g.months} חודשים ברצף תחת הסכם זיכיון שבהם כל הביקורות נעברו והתמלוגים שולמו (ביקורת שנכשלה, או תמלוג שלא שולם, מאפסים את הרצף), או ${g.months} חודשים ברצף שבהם מפעיל של הרעיון שלך שילם תמלוגים בזמן. נשאר לתמיד.` }; },
  frpaid: (st, g) => { const have = frResult(st), need = g.units * unitOf(st); return { have, need, unit: 'agorot', progress: `תוצאת הזיכיון עד עכשיו ${fmt(have)}; היעד ${fmt(need)}; חודשים תחת הסכם: ${Math.min(frMonths(st), g.after)} מתוך ${g.after}`, counts: `נספרת התוצאה של כל מה שקשור לפרק, אחרי דמי כניסה והתאמה, תמלוגים, מס שיווק, קנסות, עמלות המרה, מס וקנס יציאה, וכולל תמלוגים שהתקבלו מהמפעיל. נספרת רק אחרי ${g.after} חודשים של זיכיון, ונשארת לתמיד.` }; },
  fxlimit: (st, g) => { const w = fxState(st), have = fxRun(st); return { have, need: g.months, unit: 'months', progress: w ? `חודשים ברצף בתוך המגבלה: ${Math.min(have, g.months)} מתוך ${g.months}` + (w.line ? ` · עכשיו: ${w.streak} ברצף · ${w.line.limit == null ? 'עוד לא נקבעה מגבלה' : 'מגבלה שנקבעה'}` : ' · עוד אין קו ללונדון') + (w.win ? (w.win.ok ? ' · השנה הפתוחה נגמרה ברווח' : ' · השנה הראשונה של הקו נגמרה בלי שהדרך הפתוחה התקיימה') : '') : 'עוד אין קו ללונדון',      // [ch13]
    counts: `נספרים ${g.months} חודשים ברצף שבהם בסוף החודש החשיפה הפתוחה — הלירות שעוד יגיעו, ועוד הלירות בחשבון, פחות הלירות שעוד צריך לשלם, בלי מה שקבעת עליו שער או רצפה — לא עברה את המגבלה שנקבעה מראש, ושהיא לא יותר מחשבונית אחת של הקו. חודש מחוץ למגבלה מאפס את הרצף, וגם שינוי המגבלה. דרך שנייה: להשאיר את החשיפה פתוחה (מעל חשבונית אחת בלפחות שישה מתוך 12 החודשים הראשונים של הקו) ולסיים את החודש ה־12 עם תוצאה חיובית של הלירות, אחרי כל עמלות ההמרה, הקיבוע והפרמיות. נשאר לתמיד.` }; },
  ukline: (st, g) => { const have = fxPaidN(st); return { have, need: g.invoices, unit: 'count', progress: `חשבוניות מלונדון ששולמו: ${Math.min(have, g.invoices)} מתוך ${g.invoices}`, counts: `נספרת חשבונית שהלקוח מלונדון שילם בלירות, והלירות הגיעו לחשבון (כשהן הומרו או כשהן נשארו בחשבון הלירות). ${g.invoices} כאלה נספרות לתמיד.` }; },
  through: (st, g) => { const r = recState(st), done = r ? r.done : 0, ok = recThrough(st); return { have: r ? r.done - r.dirty : 0, need: g.months, unit: 'months', progress: r ? `חודשי האטה שעברו: ${done} מתוך ${g.months} · בלי חשבון שלא שולם: ${r.done - r.dirty}` + (ok ? ' · נספר' : '') : 'ההאטה עוד לא התחילה',      // [ch11]
    counts: `נספר כשעברו ${g.months} חודשי ההאטה, וכל אחד מהם בלי חשבון שלא שולם ובלי הסדר חוב כפוי. דרך שנייה: אשראי של ממש (לפחות חצי חודש של הוצאות הבית) שנלקח ואוחזר כולו עד סוף ההאטה, בלי הסדר חוב כפוי בשום שלב ובלי חשבון שלא שולם בסוף.` }; },
  ready: (st) => { const r = recState(st); return { have: r && r.ready ? 1 : 0, need: 1, unit: 'count', progress: !r || r.ready == null ? 'ההאטה עוד לא התחילה' : r.ready ? 'היה מוכן' : 'לא הייתה מסגרת מסוכמת וגם לא כרית של שישה חודשים',      // [ch11]
    counts: 'נספר אם ביום שלפני תחילת ההאטה הייתה מסגרת אשראי מחויבת שסוכמה מראש, או שבחשבון (בלי מינוס) היו ארבעה חודשי הוצאות של הבית. נשאר לתמיד.' }; },
  plan: (st, g, gw) => { const p = planParts(st), have = gw.c.fam | 0, yes = (b) => (b ? 'כן' : 'עוד לא');
    return { have, need: g.months, unit: 'months', progress: `חודשים שהתוכנית החזיקה: ${Math.min(have, g.months)} מתוך ${g.months} · מסמך הסדרים: ${yes(p.doc)} · הפקדה לילד החודש: ${yes(p.funded)} · הגנה: ${p.protect ? (p.large && !(p.policy && p.small) ? 'כרית גדולה' : 'פוליסה וכרית') : 'עוד לא'} · כרית עכשיו: ${p.cushionM} חודשי הוצאות`,
      counts: `נספר חודש שבו כל אלה נכונים יחד: מסמך ההסדרים המשפחתי נחתם; הופקד החודש (או בחודש שלפניו) חיסכון לילד; ויש הגנה על ההכנסה — פוליסה שכבר בתוקף (אחרי תקופת ההמתנה) וכרית של חודשיים הוצאות, או כרית של שישה חודשי הוצאות בלי פוליסה; בלי מינוס, בלי חשבון שלא שולם ובלי הסדר חוב. חודשיים רצופים שבהם זה לא נכון מתחילים את הספירה מחדש. ${g.months} חודשים נספרים והיעד נשאר.` }; },
  chain: (st, g) => { const have = supRun(st), w = supState(st); return { have, need: g.months, unit: 'months', progress: `${Math.min(have, g.months)} מתוך ${g.months} חודשים ברצף` + (w ? ` · עכשיו: ${w.streak} ברצף, מלאי של ${Math.round(stockMonthsBp(st) / 100) / 100} חודשי מכירות` : ' · עוד לא נכנסה סחורה'),
    counts: `נספר חודש שבו הקו מספרד מכר, לא נגמר בו המלאי, ובסוף החודש המלאי הוא עד ארבעה חודשי מכירות — או עד שישה חודשי מכירות כשבחשבון יש שישה חודשי הוצאות של הבית. חודש אחד של מדף ריק מאפס את הרצף, וגם חודש עם יותר מדי מלאי. ${g.months} חודשים כאלה ברצף נספרים לתמיד.` }; },
  margin: (st, g) => { const need = g.units * unitOf(st), have = supProfit(st); return { have, need, unit: 'agorot', progress: `רווח מצטבר של הקו ${fmt(have)}; היעד ${fmt(need)}`,
    counts: `נספר כשהרווח המצטבר של הקו מספרד — מכירות פחות עלות הסחורה, שילוח, עמלות המרה וקיבוע שער, אחסון, פריטים שלא נמכרו, חלק של שותף ומס — מגיע ל־${g.units} חודשי הוצאות של הבית. כסף שלא נמכר עוד לא נספר. נשאר לתמיד.` }; },
  kidsave: (st, g) => ({ have: Math.round(savedMonths(st) * 10) / 10, need: g.fundMonths, unit: 'months', progress: `בחיסכון של הילד ${fmt(savedOf(st))} · זה ${Math.round(savedMonths(st) * 10) / 10} מתוך ${g.fundMonths} חודשים של העלות החודשית של הילד (${fmt(famCost(st, 'normal'))})`,
    counts: `נספר ברגע שהכסף בחיסכון של הילד מכסה ${g.fundMonths} חודשים של מה שהילד עולה בחודש. הפקדה נעשית רק כשנשאר בחשבון חודש הוצאות, ואין הפקדה בזמן הסדר חוב. נשאר לתמיד.` }),
  export: (st, g) => { const have = xpDone(st); return { have, need: g.orders, unit: 'orders', progress: `${Math.min(have, g.orders)} מתוך ${g.orders} הזמנות ששולמו במלואן בתנאים שהגנו`,
    counts: 'נספרת הזמנה שהלקוח שילם עליה את כולה, כשהיו לה מקדמה של 30% לפחות, מכתב אשראי או שער קבוע ליתרה. הזמנה שנמחק ממנה חוב, או שבוטלה, לא נספרת. ההתקדמות נרשמת ביום שההזמנה נסגרת.' }; },
  expo: (st, g, gw) => ({ have: gw.c.expo | 0, need: g.months, unit: 'months', progress: `${Math.min(gw.c.expo | 0, g.months)} מתוך ${g.months} חודשים · עכשיו: ${Math.round(xpExpo(st) / 100) / 100} חודשי הוצאות חשופים`,
    counts: `נספר חודש שיש בו הזמנה פתוחה, ומה שהלקוחות עוד חייבים בה, בלי מכתב אשראי ובלי שער קבוע, לא עובר ${g.expoBp / 10000} חודשי הוצאות של הבית. חודש מעל המגבלה מאפס את הספירה.` }),
  home: (st, g, gw) => { const have = gw.c.home | 0, rec = homeRecord(st), own = homeOf(st), sh = Math.round(homeShare(st) / 100);
    return { have, need: g.months, unit: 'months', progress: `${rec && rec.decision ? (rec.decision.choice === 'buy' ? 'החלטה: קנייה' : 'החלטה: להמשיך לשכור') : 'עוד לא נרשמה החלטה'} · חודשים בתוך המסגרת: ${Math.min(have, g.months)} מתוך ${g.months} · הבית עולה ${sh}% מההכנסה נטו${own ? '' : ' (שכירות)'}`,
      counts: `נספר חודש שבו נרשמה החלטה על בית (קנייה, או להמשיך לשכור — עם המספרים של דירה אמיתית שהוצעה), מה שהבית עולה בחודש לא עובר ${g.shareBp / 100}% מההכנסה נטו, בחשבון יש ${g.cushion} חודשי הוצאות, ואין חשבון שלא שולם או הסדר חוב. ${g.months} חודשים כאלה ברצף, ונספר` }; },
  partner: (st, g) => { const have = partnerBestMonths(st); return { have, need: g.months, unit: 'months', progress: `שותפות בכתב: ${Math.min(have, g.months)} מתוך ${g.months} חודשים` + (lessonHeld(st) ? ' · נספר' : ''),
    counts: `נספר כשהייתה שותפות כתובה, עם סעיף יציאה, שנמשכה ${g.months} חודשים בלי מחלוקת שלא נסגרה בזמן; או כשסעיף היציאה שלה כובד עד הסוף אחרי ${g.lessonMonths} חודשים. שותפות בעל פה, בלי נייר, לא נספרת. זה היעד שאי אפשר להשלים את הפרק בלעדיו, ויש לו דרך לכל מסלול: שותף בחנות, או מיזם משותף שאפשר להיכנס אליו בעבודה בלבד.` }; },
  step: (st, g) => ({ have: st.world.career.top, need: g.level, unit: 'level', progress: `דרגה ${Math.max(1, st.world.career.top)} מתוך ${g.level}` + (Object.keys(st.world.certs).length ? ' · יש תעודה' : ' · אין תעודה') + ` · עסק: ${Math.min(bizMonths(st), g.bizMonths)} מתוך ${g.bizMonths} חודשים`,
    counts: 'נספר ברגע שקרה אחד משלושה: קיבלת קידום לדרגה 2 (גם אם החלפת עבודה אחר כך), סיימת את לימודי התעודה, או שעסק בבעלותך פעל 12 חודשים. נשאר לתמיד.' + (v4(st) ? ' קידום לדרגה 2 אפשר לבקש גם בלי הכישור ובלי תעודה, אחרי 24 חודשים באותה עבודה.' : '') }),
  lead: (st, g, gw) => ({ have: gw.c.lead, need: g.months, unit: 'months', progress: `דרגה ${Math.max(1, st.world.career.top)} מתוך ${g.level} · ניהול בידי אחר: ${Math.min(gw.c.lead, g.months)} מתוך ${g.months} חודשים`,
    counts: 'נספר ברגע שהגעת לדרגה 3 בעבודה, או אחרי שישה חודשים (לא חייבים ברצף) שבכל אחד מהם נכס שמנוהל בידי סוכן השאיר יותר ממה שעלה, או שעסק עם עובד סיים חודש ברווח.' }),
  second: (st, g, gw) => ({ have: gw.c.second, need: g.months, unit: 'months', progress: `${Math.min(gw.c.second, g.months)} מתוך ${g.months} חודשים`,
    counts: 'נספר חודש שבו שוכר שילם שכר דירה על נכס שלך, או שעסק שלך סיים חודש פעילות. משכורת, תמיכה מהמשפחה ויחידות בקרן לא נספרות כאן. החודשים לא חייבים להיות רצופים, ונספרים מפתיחת הפרק.' }),
  abroad: (st, g, gw) => ({ have: gw.c.abroad, need: g.months, unit: 'months', progress: `${Math.min(gw.c.abroad, g.months)} מתוך ${g.months} חודשים`,
    counts: 'נספר חודש שבו שוכר שילם על נכס שלך במדינה שאינה ישראל. חודש ריק או חודש שהשוכר לא שילם לא נספר. לא צריך להחזיק שום חלק מסוים מנכסי המדינה — נכס אחד מספיק.' }),
  sources: (st, g, gw) => { const alt = v4(st) && g.strong4 ? g.strong4 : null; return { have: gw.c.sources, need: g.months, unit: 'months', progress: `שני מקורות: ${Math.min(gw.c.sources, g.months)} מתוך ${g.months} חודשים` + (alt ? ` · מקור אחד חזק: ${Math.min(gw.c.strong | 0, alt.months)} מתוך ${alt.months} חודשים` : ''),
    counts: 'נספר חודש שבו הגיעה הכנסה משניים לפחות מאלה: משכורת, תוצאת חודש של עסק, שכר דירה משוכר. תמיכה מהמשפחה, הלוואות ורווח ממכירה לא נספרים.' + (alt ? ` דרך שנייה: ${alt.months} חודשים (לא חייבים ברצף) שבכל אחד מהם השכר נטו ומה שהעסק השאיר אחרי מס כיסו יחד את כל הוצאות הבית של אותו חודש פי ${alt.bp / 10000}.` : '') }; },
  depth: (st, g) => { const w = st.world, cert = Object.keys(w.certs).length > 0; return { have: w.career.senior | 0, need: g.seniorMonths, unit: 'months',
    progress: `דרגה ${Math.max(1, w.career.top)} מתוך ${g.level}${cert ? ' · יש תעודה' : ' · אין תעודה'} · משכורת בדרגה 2 ומעלה: ${Math.min(w.career.senior | 0, g.seniorMonths)} מתוך ${g.seniorMonths} חודשים · עסק: ${Math.min(w.bizRanN | 0, g.bizMonths)} מתוך ${g.bizMonths} חודשים, ${Math.min(w.bizProfitN | 0, g.bizProfitMonths)} מתוך ${g.bizProfitMonths} ברווח · שכר דירה משוכר: ${Math.min(w.rentN | 0, g.rentMonths)} מתוך ${g.rentMonths} חודשים`,
    counts: `נספר ברגע שקרה אחד משלושה: הגעת לדרגה ${g.level} ויש לך תעודה מקצועית; שולמה לך משכורת בדרגה 2 ומעלה ב־${g.seniorMonths} חודשים (בכל עבודה, לא חייבים ברצף); עסק שלך פעל ${g.bizMonths} חודשים ו־${g.bizProfitMonths} מהם הסתיימו ברווח; או ששוכר שילם לך שכר דירה ב־${g.rentMonths} חודשים (בכל נכס, בכל מדינה, לא חייבים ברצף). הספירה היא מתחילת החיים, והיעד נשאר לתמיד. הוא לא דורש מדינה שנייה.` }; },
  reserve: (st, g) => { const want = reserveNeed(st, g), props = st.world.props.filter((p) => p.status !== 'sold').length; return { have: st.household.cash, need: want, unit: 'agorot', progress: `בחשבון ${fmt(st.household.cash)} מתוך ${fmt(want)}` + (st.overdraft.balance > 0 ? ' · יש מינוס' : ''),
    counts: `נספר רק כל עוד זה נכון: אין מינוס, ובחשבון יש ${numOf(st, g, 'months')} חודשי הוצאות רגילות (${fmt(monthlyOutgo(st))} לחודש)` + (props ? `, ועוד ${g.propMonths} חודשים של העלויות הקבועות של ${props === 1 ? 'הנכס' : props + ' הנכסים'} (ביטוח, חודש ריק, החזר משכנתה)` : '') + '. כל נכס שנוסף מגדיל את הסכום.' }; },
  clean: (st, g, gw) => { const want = gw.lost.clean != null ? g.regain : g.months; return { have: gw.c.clean, need: want, unit: 'months', progress: `${Math.min(gw.c.clean, want)} מתוך ${want} חודשים רצופים` + (gw.lost.clean != null ? ' (כדי לחזור)' : ''),
    counts: `נספר חודש בלי חשבון שלא שולם ובלי תשלום הלוואה שלא שולם, מאז פתיחת הפרק. אחרי ${g.months} כאלה ברצף היעד נספר — כל עוד אין חשבון שלא שולם. חשבון שלא שולם מפסיק את הספירה, ו־${g.regain} חודשים נקיים מחזירים אותה.` }; },
  grow: (st, g, gw) => { const want = growNeed(st, g, gw), nw = netWorth(st), sup = supportSince(st, g, gw), floor = rulesOf(st).v5 && g.floor5; return { have: nw, need: want, unit: 'agorot', progress: `שווי נקי ${fmt(nw)}; היעד ${fmt(want)}`,
    counts: `נספר רק כל עוד זה נכון: השווי הנקי — מזומן, ועוד מה שאפשר לקבל היום על נכסים, עסקים ויחידות בקרן אחרי עלויות המכירה, פחות כל החובות — גבוה ממה שהיה כשהפרק נפתח (${fmt(gw.base.nw)}) ב־${numOf(st, g, 'months')} חודשי הוצאות לפחות` + (rulesOf(st).v5 && g.baseBp5 ? `, ולא פחות מ${g.baseBp5 === 10000 ? 'השווי שהיה אז' : ' ' + g.baseBp5 / 100 + '% מהשווי שהיה אז'} (${fmt(growBy(st, g, gw))} בסך הכול)` : '') + '.' + (floor ? ` חודש נספר לפי ההוצאות הרגילות, ולא פחות מחדר בדירת שותפים ברמה חסכונית (${fmt(growUnit(st, g))}).` : '') + (sup > 0 ? ` כסף שהגיע מהמשפחה מאז שהפרק נפתח (${fmt(sup)}) לא נספר כגדילה.` : '') }; },
  ...CH5_PROGRESS,                                             // [ch5]
  ...CH6_PROGRESS,                                             // [ch6]
};
/**
 * The goals of one chapter with exactly what counts and what is missing. For chapter 1 this is chapterStatus() of
 * sim/goals.js; for a later chapter the same shape. → null for a chapter that is not built or was never opened.
 * {chapter, name, total, need, done:[ids], missing:[ids], holding, completedMonth, opened, rows:[…], tracks, rule}
 */
export function goalsOf(st, n) {
  const ch = chapterOf(n, st.rules), w = st.world; if (!ch || ch.status !== 'built' || w.opened[n] == null) return null;
  if (n === 1) { const s = chapterStatus(st); return { ...s, name: ch.name, opened: 0 }; }
  const gw = w.goals[n], goals = goalsOfLife(st, ch), total = goals.length, need = goalsNeeded(total, ch.needBp);
  const mustOk = goals.every((g) => !g.must || gw.done[g.id] != null);
  const rows = goals.map((g) => ({ id: g.id, ...(g.must ? { must: true } : {}), track: g.tracks[0], tracks: g.tracks.slice(), trackNames: g.tracks.map((t) => TRACKS[t]), text: textOf(st, g), keep: g.keep, done: gw.done[g.id] != null,
    since: gw.done[g.id] == null ? null : gw.done[g.id], lost: gw.lost[g.id] == null ? null : gw.lost[g.id], ...PROGRESS[g.kind](st, g, gw) }));
  const tracks = {}; for (const t of Object.keys(TRACKS)) { const of = rows.filter((r) => r.tracks.includes(t)); tracks[t] = { name: TRACKS[t], total: of.length, done: of.filter((r) => r.done).length }; }
  const done = rows.filter((r) => r.done).map((r) => r.id), missing = rows.filter((r) => !r.done).map((r) => r.id);
  const cp = capOf(st, ch), cap = cp ? capRow(st, ch, cp, gw) : null, capOk = !cap || cap.done;      // rules ≥ 6: the capital test is a row of its own (`capital`), outside the six counted `rows`
  const left = cp && cp.w > 0 ? Math.max(0, Math.min(w.opened[n] + cp.w, gw.ready != null ? gw.ready + CAP_GRACE : Infinity) - st.month) : null;
  return { chapter: n, name: ch.name, total, need, done, missing, holding: done.length >= need && mustOk && capOk, mustOk, open: gw.completed != null, completedMonth: gw.completed, opened: w.opened[n], rows, tracks,
    ...(cp ? { capital: cap, capOk, winM: cp.w, left, missed: gw.missed == null ? null : gw.missed } : {}),
    rule: `הפרק הבא נפתח כש־${need} מתוך ${total} היעדים מתקיימים באותו יום חיובים, בלי חשבון שלא שולם ובלי הסדר חוב פעיל` + (goals.some((g) => g.must) ? ', ויעד אחד מהם הוא חובה: בלעדיו הפרק לא נסגר' : '') + (cp ? ', וגם מבחן ההון מתקיים' : '') + '. פרק שהושלם נשאר כזה, ומה שנקנה נשאר שלך.'
      + (cp && cp.w > 0 ? (gw.missed != null ? (gw.ready != null && gw.missed - gw.ready >= CAP_GRACE ? ` יעדי הפרק הושגו, אבל מבחן ההון לא התקיים ב־${CAP_GRACE} החודשים שאחריהם: הפרק נסגר בלי שהושלם, מה שהושג נשאר, והחיים המשיכו לפרק הבא.` : ` החלון של הפרק (${cp.w} חודשים) נסגר לפני שהוא הושלם, והחיים המשיכו לפרק הבא.`) : gw.completed != null ? '' : gw.ready != null ? ` יעדי הפרק הושגו; למבחן ההון נשארו ${left} חודשים, ואחר כך הפרק נסגר בכל מקרה והחיים ממשיכים לפרק הבא.` : ` לפרק יש חלון של ${cp.w} חודשים מהפתיחה (נשארו ${left}); כשהיעדים שלו מושגים, למבחן ההון יש עוד ${CAP_GRACE} חודשים. אם הזמן נגמר לפני שהפרק הושלם, הפרק נסגר בלי שהושלם והחיים ממשיכים לפרק הבא.`) : '') };
}
/**
 * Every chapter with its state — what a progress screen lists. status: 'done' (its goals opened the next chapter) ·
 * 'current' · 'locked' (built, not reached yet) · 'planned' (not built: never available, never done).
 */
export function chapterList(st) {
  const w = st.world;
  return chapterTable().map((c0) => {
    const c = chapterOf(c0.n, st.rules), completed = c.n === 1 ? st.goals.completedMonth : w.goals[c.n] ? w.goals[c.n].completed : null;
    const missed = c.n > 1 && w.goals[c.n] && w.goals[c.n].missed != null && completed == null;      // rules ≥ 6: its window closed before it was completed
    const status = c.status !== 'built' ? 'planned' : w.opened[c.n] == null ? 'locked' : completed != null ? 'done' : missed ? 'missed' : 'current';
    return { n: c.n, name: c.name, country: c.country, status, built: c.status === 'built', opened: w.opened[c.n] == null ? null : w.opened[c.n], completed: status === 'done' ? completed : null, ...(missed ? { missed: w.goals[c.n].missed } : {}), adds: c.adds.slice(), current: c.n === w.chapter };
  });
}
/** True when the last built chapter was completed and the next one is only a plan. */
export const atEndOfBuilt = (st) => { const l = chapterList(st), cur = l.find((c) => c.n === st.world.chapter); return !!cur && cur.status === 'done' && !l.some((c) => c.status === 'current'); };

/**
 * TEST SEAM [ch7]: open chapter `n` of this life NOW, as if every chapter before it was played and completed this month. The real order is 4 → 5 → 6 → 7; until the
 * chapters in between exist this is how the chapter is tested and balanced (tests/lifesim_ch7.test.mjs, tools/lifesim-chapters.mjs). Call it inside `withChapters` with a table in
 * which the chapters between are `built` (a life that is saved and loaded is checked against the table that is current then). Nothing in the game calls it. → true when it opened
 */
export function seamOpen(st, n) {
  const w = st.world; if (!w || w.opened[n] != null || n <= w.chapter) return false;
  for (let k = w.chapter + 1; k < n; k++) { w.opened[k] = st.month; w.goals[k] = { ...newGoals(st), completed: st.month }; }
  const cur = w.goals[w.chapter]; if (cur && cur.completed == null) cur.completed = st.month;
  openChapter(st, n); return true;
}
