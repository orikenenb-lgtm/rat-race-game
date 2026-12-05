// מסלול חיים — the game state: its shape, its schema version, validation and migration. Pure: no DOM, no clock, no storage.
// The state is plain JSON (numbers, strings, arrays, objects) — JSON.parse(JSON.stringify(state)) IS a faithful save, and the
// random streams live inside it (state.rng). Nothing about wall-clock time, time zone, frame rate or the renderer is stored.
import { newLedger, trialBalance, balance } from './ledger.js';
import { makeStreams, STREAMS, ensureStream } from './rng.js';
import { ECON, RULES } from './content/economy.js';
import { CAL } from './content/calendar.js';
import { BOARD } from './content/board.js';
import { propsRealisable, propsBook } from './sim/property.js';
import { fundRealisable, fundBook } from './sim/invest.js';
import { MARKET } from './content/invest/fund.js';
import { PROPERTY, HOME_KIND } from './content/property/market.js';
import { homeProblems } from './sim/home.js';                   // [ch7]
import { net as exportNet, bookNet as exportBookNet, exportProblems } from './sim/export.js';      // [ch8]
import { net as famNet, familyProblems } from './sim/family.js';      // [ch9]
import { net as supNet, bookNet as supBookNet, supplyProblems } from './sim/supply.js';
import { net as recNet, recProblems } from './sim/recession.js';      // [ch11]
import { licProblems } from './sim/licence.js';      // [ch12]      // [ch10]
import { net as fxNet, bookNet as fxBookNet, fxProblems } from './sim/fx.js';      // [ch13]      // [ch10]
import { net as scNet, bookNet as scBookNet, scProblems } from './sim/scale.js';      // [ch15]
import { net as voNet, bookNet as voBookNet, voProblems } from './sim/volatile.js';      // [ch17]
import { net as qlNet, bookNet as qlBookNet, qProblems } from './sim/quality.js';      // [ch18]
import { net as hdNet, bookNet as hdBookNet, hProblems } from './sim/holding.js';      // [ch19]
import { net as cyNet, bookNet as cyBookNet, cProblems } from './sim/cycle.js';      // [ch21]
import { net as rmNet, bookNet as rmBookNet, rmProblems } from './sim/remote.js';      // [ch20]
import { net as lgNet, bookNet as lgBookNet, lgProblems } from './sim/legacy22.js';      // [ch22]
import { net as frNet, bookNet as frBookNet, frProblems } from './sim/franchise.js';      // [ch14]      // [ch10]
import { net as cmNet, bookNet as cmBookNet, cmProblems } from './sim/commercial.js';      // [ch16]      // [ch10]
import { chapterOf, goalsFor } from './content/chapters/index.js';
import { problems as staffProblems } from './sim/staff_check.js';       // [ch5]
import { problems as branchProblems } from './sim/branch_check.js';     // [ch6]
import { CHAPTER1_GOALS } from './content/chapters/ch1.js';

export const SCHEMA = 7;
export const FLOW_STATES = Object.freeze(['board-ready', 'rolling', 'moving', 'landing', 'scene-loading', 'scene-active', 'dialogue', 'confirm', 'applying', 'returning']);
export const STATUSES = ['active', 'bankrupt', 'complete'];      // [ch22] 'complete': the story of the life ended (chapter 22 done, the age cap, or the player's choice): world.end says how

/** An empty state for a seed (the opening generator fills person / household / loans). */
export function blankState(seed, rules = ECON.rules) {
  const s = (seed >>> 0) || 1;
  return {
    schema: SCHEMA, rules: RULES[rules] ? rules : ECON.rules, seed: s, month: 0, status: 'active', endedMonth: null,
    rng: makeStreams(s),
    person: null,
    household: { cash: 0, housing: null, support: null, obligation: null, lifestyle: 'normal', guarantor: false },
    job: null,                                 // {id, gross (agorot, what is paid now), since (month hired), raises, ending, hours 'full'|'part', base (full-time gross)}
    work: { employedMonths: 0, expMonths: 0, lastLayoff: null, applied: 0, partMonths: 0 },
    loans: [], nextLoanId: 1,
    overdraft: { limit: 0, balance: 0 },
    arrears: { balance: 0, streak: 0 },
    macro: { ...ECON.macro.start },
    shock: { quiet: 0, count: 0 },
    goals: { chapter: 1, done: {}, selfStreak: 0, cleanStreak: 0, openNetWorth: 0, completedMonth: null },
    advisor: { quota: 3, used: 0, pending: null, answered: {}, granted: [] },
    ...schema2Fields(),
    ...schema3Fields(0),
    ...schema4Fields(),
    ...schema5Fields(0),
    ...{ world: schema6World(schema5Fields(0).world) },
    log: [],                                   // short human-readable month notes [{m, t, d}] (capped)
    ledger: newLedger(),
    ...schema7Fields(),
  };
}

/** What schema 7 added (also what the migration from schema 6 creates): `contracts` — the generic obligations of sim/contracts.js (chapters 4–9). Empty for every life until a chapter of rules 6 opens one. */
function schema7Fields() { return { contracts: [] }; }

/** What schema 2 added (also what the migration from schema 1 creates). */
function schema2Fields() {
  return {
    time: { energy: ECON.time.energyStart, plan: { extra: 0, study: 0, side: 0, people: 0 }, last: null },   // js/lifesim/time.js
    arrangement: null,                         // a running debt arrangement {start, restart, count, total, balance, rateBp, months, monthsLeft, payment, missed, paid}
    record: { arrangements: 0, lastEnd: null },
    story: { seen: {}, pending: [], cooldown: {}, current: null, flags: {} },   // the inside belongs to js/lifesim/story.js
    people: {},                                // recurring characters — filled by the story engine
  };
}

/**
 * What schema 3 added (also what the migration from schema 2 creates): the central clock, the board, the flow state machine,
 * scenes, owned assets, neutral signals for the story engine, and the standing monthly plan. `month` = months already lived.
 */
function schema3Fields(month) {
  return {
    clock: { day: month > 0 ? month * CAL.monthDays + CAL.billsDom - 1 : 0, seq: 0, items: [], done: {}, last: null },   // js/lifesim/clock.js
    cycle: null,                               // the open month cycle between pay day and bills day {m, rec, netSalary} (sim/month.js)
    plan: {},                                  // the standing monthly choice the clock passes to the month cycle (board mode)
    board: { pos: 0, turn: 0, laps: 0, visits: 0 },   // js/lifesim/board.js
    flow: { state: 'board-ready', cur: null }, // js/lifesim/flow.js
    scenes: { n: 0, open: null, lastClosed: null, list: {} },   // scene instances by id (js/lifesim/scenes/*)
    assets: [],                                // owned businesses (sim/business.js)
    signals: [],                               // neutral descriptors for the story engine [{id, day, type, data}] (CONTRACT-story §7)
  };
}

/**
 * What schema 4 added (also what the migration from schema 3 creates): the working memory of the chapter goals by track.
 *   earn     months with earned income so far — a paid month of work or a month with an active business (counted once a month)
 *   bizNet   what the businesses brought in (after tax) since the last bills day, and bizRan how many results that was;
 *            both are read and cleared by the goals of the month (sim/goals.js)
 *   lost     {goal id: the month a held goal stopped counting} — cleared when it is regained
 *   regain   months in a row without an unpaid bill since the `clean` goal was lost
 * (state.person.gender — the Hebrew form the game speaks in — is also new in schema 4; it lives in the person.)
 */
function schema4Fields() {
  return { chapter: { earn: 0, bizNet: 0, bizRan: 0, lost: {}, regain: 0 } };
}

/**
 * What schema 5 added (also what the migration from schema 4 creates): the study track, and `world` — chapters 2 and up,
 * the open countries, properties, the investment fund, the market numbers, promotions, certificates and the personal
 * history that the globe shows. Nothing here changes a life that does not use it: the market moves in its own numbers only.
 *   study    null | the course in progress (sim/study.js)
 *   world    chapter / opened / goals / countries (sim/chapters.js) · props / nextProp / offerN (sim/property.js) ·
 *            fund / market (sim/invest.js) · career / certs (sim/career.js, sim/study.js) · history (sim/history.js) ·
 *            lastM, month, bizRan, bizProfit, bizSeen — what the last bills day saw (sim/chapters.js)
 */
function schema5Fields(month) {
  const m = Math.max(0, month - 1);
  return { study: null, world: { chapter: 1, opened: { 1: 0 }, goals: {}, countries: ['il'], lastM: m, month: null, bizRan: -1, bizProfit: -1, bizSeen: 0,
    props: [], nextProp: 1, offerN: {},
    fund: { units: 0, cost: 0, n: 0, since: null, feeM: m, paidIn: 0, paidOut: 0, fees: 0, tax: 0, pending: [], events: [] },
    market: { m, fundPpm: 1000000, propPpm: 1000000, eurPpm: MARKET.eur.start, hist: [] },
    career: { top: 1, lastAsk: null, lastJob: null, asks: 0, promos: 0 }, certs: {}, studyN: 0, history: [] } };
}

/**
 * What schema 6 added (the review of work/life-globe; also what the migration from schema 5 creates) — all inside
 * state.world, all counters that start at 0 for a new life:
 *   career.senior   months in which a salary was paid at level 2 or above (chapter 3's depth goal)
 *   bizRanN / bizProfitN   months in which a shop of the player posted a result / ended with a profit (the same goal)
 *   rentN           months in which a tenant paid rent on a property of the player (the same goal)
 *   goals[n].c.strong      months of the chapter in which earned income alone covered the month 1.2 times over
 * Optional fields that appear only when they are used: a property listing's `forced` (a collapse put it up for a quick
 * sale), a fund sale's `toDebt`, an arrangement's `seized` / `fromSales`, world.offerN['<kind>:until'] (the month from
 * whose bills day the next offer abroad is shown), household.housing.full (the month the family-home discount ended).
 */
export function schema6World(w) {
  const out = { ...w, career: { senior: 0, ...w.career }, bizRanN: w.bizRanN | 0, bizProfitN: w.bizProfitN | 0, rentN: w.rentN | 0, goals: { ...w.goals } };
  for (const n of Object.keys(out.goals)) { const g = out.goals[n]; if (g && typeof g === 'object' && g.c && typeof g.c === 'object') out.goals[n] = { ...g, c: { strong: 0, ...g.c } }; }
  return out;
}

export const ageMonths = (st) => ECON.startAgeMonths + st.month;
export const ageYears = (st) => Math.floor(ageMonths(st) / 12);
/** Game calendar: {year ≥ 1, month 1–12}. Month 0 (the opening) is year 1, month 1. Not a real date. */
export const gameDate = (st) => ({ year: Math.floor(st.month / 12) + 1, month: (st.month % 12) + 1 });

export const loansBalance = (st) => st.loans.reduce((s, l) => s + l.balance, 0);
/** chapter 4: what a partner of the shop has put in and is owed back (the ledger's L:partner:<id>). 0 for every life that never had one. */
export const partnerDebt = (st) => (Array.isArray(st.contracts) ? st.contracts.reduce((s, c) => s + (c && c.status === 'active' && c.pt && c.pt.mode === 'shop' ? c.pt.capLeft | 0 : 0), 0) : 0);
export const liabilities = (st) => loansBalance(st) + st.overdraft.balance + st.arrears.balance + (st.arrangement ? st.arrangement.balance : 0) + partnerDebt(st);
/** Book value of what the player owns besides cash (a business is carried in the ledger at what was paid for it — 03-ECONOMY §15). */
export const assetsBook = (st) => (Array.isArray(st.assets) ? st.assets.reduce((s, a) => s + (a && a.status === 'active' ? a.book : 0), 0) : 0);
/** What one owned asset would bring in if it were given up today: a shop's stock and equipment at their liquidation value,
 *  less the rent that ending the lease costs; a share in a partnership at the part of it that could be sold. Never below 0,
 *  never above the book value's own cash-out (sim/business.js closeQuote is the same arithmetic). */
export const realisable = (a) => (a && a.status === 'active' ? Math.max(0, (a.liquidation | 0) - (a.model ? a.model.rent * (a.breakLease == null ? 1 : a.breakLease) : 0)) : 0);
export const assetsRealisable = (st) => (Array.isArray(st.assets) ? st.assets.reduce((s, a) => s + realisable(a), 0) : 0);
/**
 * NET WORTH — the conservative one: cash + what the assets would fetch today − every debt. This is the number the screens
 * show as "שווי נקי" and the number the `grow` goal counts, so paying the asking price for a shop does not look like wealth.
 * netWorthBook() is the accountant's number (assets at what was paid): it is what the ledger balances to, and it is shown
 * next to the conservative one wherever a business is owned.
 */
/** Properties and fund units (schema 5): what selling them today would leave, and what they cost. 0 for a life that owns none. */
export const worldRealisable = (st) => (st.world ? propsRealisable(st) + fundRealisable(st) + exportNet(st) + famNet(st) + supNet(st) + recNet(st) + fxNet(st) + frNet(st) + scNet(st) + cmNet(st) + voNet(st) + qlNet(st) + hdNet(st) + cyNet(st) + rmNet(st) + lgNet(st) : 0);      // [ch16] + the commercial property after its mortgage and the deposits      // [ch15] + the legal reserve − the bank loan − what the investor paid in      // [ch14] − what is still owed to the brand owner  [ch13] + the pound positions      // [ch11] − what is deferred and still to be paid back      // [ch10] + the line from Spain      // [ch9] + the child's savings      // [ch8] + the orders abroad (receivables and goods, less advances owed back, signed)
export const worldBook = (st) => (st.world ? propsBook(st) + fundBook(st) + exportBookNet(st) + famNet(st) + supBookNet(st) + recNet(st) + fxBookNet(st) + frBookNet(st) + scBookNet(st) + cmBookNet(st) + voBookNet(st) + qlBookNet(st) + hdBookNet(st) + cyBookNet(st) + rmBookNet(st) + lgBookNet(st) : 0);      // [ch16] [ch15]      // [ch14] [ch13] + the pound positions at book      // [ch11]      // [ch10]      // [ch9]      // [ch8]
export const netWorth = (st) => st.household.cash + assetsRealisable(st) + worldRealisable(st) - liabilities(st);
export const netWorthBook = (st) => st.household.cash + assetsBook(st) + worldBook(st) - liabilities(st);

const isInt = Number.isSafeInteger;
/** The bands the market numbers can be in (ppm): generous enough for any life the engine can play, tight enough to refuse an edited save. */
export const BANDS = Object.freeze({ fundPpm: [10000, 2000000000], propPpm: [100000, 100000000], eurPpm: [MARKET.eur.min, MARKET.eur.max] });
/**
 * Every rule a healthy state obeys. → list of problems ([] = healthy). Used by load() (a bad save goes to recovery, never to a
 * silent reset) and by the tests after every simulated month.
 */
export function problems(st) {
  try { return problemsOf(st); } catch (e) { return ['malformed state: ' + (e && e.message)]; }      // a hand-edited save (null entries, wrong types) is a problem to report, never a throw
}
function problemsOf(st) {
  const p = []; const bad = (m) => p.push(m); const ck0 = st && st.clock && typeof st.clock === 'object' ? st.clock : {};
  if (!st || typeof st !== 'object') return ['not an object'];
  if (st.schema !== SCHEMA) bad('schema ' + st.schema);
  if (!isInt(st.seed) || st.seed <= 0) bad('seed');
  if (!isInt(st.month) || st.month < 0) bad('month');
  if (!STATUSES.includes(st.status)) bad('status');
  if (!st.rng || typeof st.rng !== 'object') bad('rng'); else for (const n of STREAMS) if (!isInt(st.rng[n]) || st.rng[n] < 0 || st.rng[n] > 0xffffffff) bad('rng.' + n);
  const h = st.household || {};
  if (!isInt(h.cash)) bad('cash not an integer'); else if (h.cash < 0) bad('cash below zero');
  if (!h.housing || !['family', 'rent', 'room', 'own'].includes(h.housing.kind) || !isInt(h.housing.cost) || h.housing.cost < 0) bad('housing');
  if (!ECON.lifestyles.includes(h.lifestyle)) bad('lifestyle');
  if (!st.person || typeof st.person !== 'object') bad('person');
  else if (!['m', 'f', 'n'].includes(st.person.gender)) bad('person gender');
  const od = st.overdraft || {};
  if (!isInt(od.limit) || !isInt(od.balance) || od.balance < 0 || od.limit < 0) bad('overdraft');
  // the limit can drop after a job loss while the balance stays: balance > limit is allowed, a NEW draw above the limit is not (sim.js)
  const ar = st.arrears || {};
  if (!isInt(ar.balance) || ar.balance < 0 || !isInt(ar.streak) || ar.streak < 0) bad('arrears');
  if (!Array.isArray(st.loans)) bad('loans'); else {
    const ids = new Set();
    for (const l of st.loans) {
      if (!l || typeof l !== 'object') { bad('loan entry'); continue; }
      if (!isInt(l.id) || ids.has(l.id)) bad('loan id'); ids.add(l.id);
      if (!isInt(l.balance) || l.balance <= 0) bad('loan ' + l.id + ' balance ' + l.balance);
      if (!isInt(l.principal) || l.principal <= 0) bad('loan ' + l.id + ' principal');
      if (!isInt(l.monthsLeft) || l.monthsLeft < 0) bad('loan ' + l.id + ' monthsLeft');
      if (!isInt(l.payment) || l.payment <= 0) bad('loan ' + l.id + ' payment');
      if (!isInt(l.paidPrincipal) || !isInt(l.paidInterest) || l.paidPrincipal < 0 || l.paidInterest < 0) bad('loan ' + l.id + ' totals');
    }
  }
  if (st.job) {
    if (!isInt(st.job.gross) || st.job.gross <= 0) bad('job gross'); if (!isInt(st.job.since) || st.job.since > st.month) bad('job since');
    if (st.job.hours != null && !['full', 'part'].includes(st.job.hours)) bad('job hours');
    if (st.job.base != null && (!isInt(st.job.base) || st.job.base < st.job.gross)) bad('job base');
  }
  if (!RULES[st.rules]) bad('rules ' + st.rules);
  const t = st.time || {}, T = ECON.time;
  if (!isInt(t.energy) || t.energy < 0 || t.energy > T.energyMax) bad('energy');
  if (!t.plan || typeof t.plan !== 'object') bad('time plan'); else {
    const pl = t.plan;
    for (const k of ['extra', 'study', 'side', 'people']) if (!isInt(pl[k]) || pl[k] < 0 || pl[k] > T.blocks) bad('time plan.' + k);
  }
  const arr = st.arrangement;
  if (arr != null) {
    if (typeof arr !== 'object' || !isInt(arr.balance) || arr.balance <= 0) bad('arrangement balance');
    else if (!isInt(arr.payment) || arr.payment <= 0 || !isInt(arr.monthsLeft) || arr.monthsLeft < 1 || !isInt(arr.rateBp) || arr.rateBp < 0 || !isInt(arr.count) || arr.count < 1) bad('arrangement terms');
    // a mortgage that an owned property secures stays a loan of its own; every other loan is part of the arrangement
    if (Array.isArray(st.loans) && st.loans.some((l) => !(l && l.kind === 'mortgage' && st.world && Array.isArray(st.world.props) && st.world.props.some((p) => p && p.status !== 'sold' && p.loanId === l.id)))) bad('an unsecured loan next to an arrangement');
    if (isInt(od.balance) && od.balance > 0) bad('an overdraft next to an arrangement');
  }
  const rec = st.record || {};
  if (!isInt(rec.arrangements) || rec.arrangements < 0 || (arr != null && rec.arrangements < 1)) bad('record');
  if (!st.story || typeof st.story !== 'object' || !st.people || typeof st.people !== 'object') bad('story / people');
  const m = st.macro || {};
  for (const k of ['inflBp', 'primeBp', 'unempBp', 'cpiPpm']) if (!isInt(m[k])) bad('macro.' + k);
  if (isInt(m.unempBp) && (m.unempBp < 100 || m.unempBp > 2000)) bad('unemployment out of range');
  if (isInt(m.primeBp) && (m.primeBp < ECON.macro.primeMinBp || m.primeBp > ECON.macro.primeMaxBp)) bad('prime out of range');
  if (isInt(m.cpiPpm) && m.cpiPpm <= 0) bad('price index');
  const a = st.advisor || {};
  if (!isInt(a.quota) || !isInt(a.used) || a.used < 0 || a.used > a.quota) bad('advisor quota');
  if (st.status === 'bankrupt' && !isInt(st.endedMonth)) bad('bankrupt without endedMonth');
  // ---- schema 3: clock, cycle, board, flow, scenes, assets, signals
  const ck = st.clock || {};
  if (!isInt(ck.day) || ck.day < 0 || !Array.isArray(ck.items) || !ck.done || typeof ck.done !== 'object' || !isInt(ck.seq)) bad('clock');
  else {
    const ids = new Set();
    for (const it of ck.items) {
      if (!it || typeof it.id !== 'string' || !it.id || ids.has(it.id) || ck.done[it.id] != null) bad('clock item id ' + (it && it.id));
      else ids.add(it.id);
      if (!it || !isInt(it.due) || it.due < 0 || typeof it.kind !== 'string') bad('clock item ' + (it && it.id));
    }
    if (isInt(st.month) && st.month !== Math.floor(ck.day / CAL.monthDays)) bad('clock day ' + ck.day + ' does not match month ' + st.month);
    const mid = st.month >= 1 && ck.day % CAL.monthDays < CAL.billsDom - 1;
    if (st.status === 'active' && mid !== (st.cycle != null)) bad('month cycle ' + (st.cycle != null ? 'open' : 'closed') + ' on day ' + ck.day);
  }
  if (st.cycle != null && (typeof st.cycle !== 'object' || st.cycle.m !== st.month || !isInt(st.cycle.netSalary))) bad('cycle');
  if (!st.plan || typeof st.plan !== 'object') bad('plan');
  const bd = st.board || {};
  if (!isInt(bd.pos) || bd.pos < 0 || !isInt(bd.turn) || bd.turn < 0 || !isInt(bd.laps) || !isInt(bd.visits)) bad('board');
  const fl = st.flow || {};
  if (!FLOW_STATES.includes(fl.state)) bad('flow state ' + fl.state);
  else if ((fl.state === 'board-ready') !== (fl.cur == null)) bad('flow: ' + fl.state + (fl.cur == null ? ' without' : ' with') + ' a current turn');
  if (!st.scenes || typeof st.scenes !== 'object' || !st.scenes.list || typeof st.scenes.list !== 'object' || !isInt(st.scenes.n)) bad('scenes');
  else {
    const list = st.scenes.list, has = (id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(list, id) && list[id] && typeof list[id] === 'object';
    if (st.scenes.open != null && (!has(st.scenes.open) || list[st.scenes.open].status !== 'open')) bad('scenes: the open offer ' + st.scenes.open + ' is not an open instance');
    for (const id of Object.keys(list)) if (!list[id] || typeof list[id].scene !== 'string' || (isInt(ck.day) && (!isInt(list[id].created) || list[id].created > ck.day))) bad('scene instance ' + id);
    // the flow state and what it needs: a state the machine cannot leave is a stuck game, so a save in one is refused here
    const cur = fl.cur, s = fl.state;
    if (cur != null && FLOW_STATES.includes(s) && s !== 'board-ready') {
      const deciding = s === 'confirm' || s === 'applying', inScene = s === 'scene-loading' || s === 'scene-active' || s === 'dialogue';
      if (typeof cur !== 'object' || typeof cur.id !== 'string' || !['turn', 'visit', 'board'].includes(cur.kind)) bad('flow: the current turn has no identity');
      else {
        if (cur.kind === 'turn' && (cur.id !== 't' + (bd.turn + 1) || !isInt(cur.to) || cur.to < 0 || cur.to >= BOARD.ring.length || !Array.isArray(cur.dice))) bad('flow: turn ' + cur.id + ' does not match the board');
        if ((s === 'rolling' || s === 'moving' || s === 'landing') && cur.kind !== 'turn') bad('flow: ' + s + ' without a rolled turn');
        const pd = cur.pending;
        if (deciding && (!pd || typeof pd !== 'object' || typeof pd.id !== 'string' || typeof pd.kind !== 'string' || !['scene', 'board', 'short'].includes(pd.scope))) bad('flow: ' + s + ' without a pending decision');
        if (!deciding && pd != null) bad('flow: a pending decision in ' + s);
        if (cur.kind === 'board' && !deciding) bad('flow: a board decision in ' + s);
        if ((inScene || (deciding && pd && pd.scope === 'scene')) && (!cur.scene || !has(cur.scene.instance) || list[cur.scene.instance].scene !== cur.scene.id)) bad('flow: ' + s + ' without its scene instance');
      }
    }
  }
  if (isInt(bd.pos) && bd.pos >= BOARD.ring.length) bad('board position');
  const ch = st.chapter || {};
  if (!isInt(ch.earn) || ch.earn < 0 || !isInt(ch.bizNet) || !isInt(ch.bizRan) || ch.bizRan < 0 || !ch.lost || typeof ch.lost !== 'object' || !isInt(ch.regain) || ch.regain < 0) bad('chapter');
  if (!Array.isArray(st.signals)) bad('signals');
  else if (isInt(ck.day) && st.signals.some((x) => !x || !isInt(x.day) || x.day > ck.day)) bad('a signal from the future');
  // ---- nothing was processed after "now": a clock or a month that was moved back would post the same ledger keys again
  if (isInt(ck.day) && ck.done && typeof ck.done === 'object') {
    for (const id of Object.keys(ck.done)) if (!isInt(ck.done[id]) || ck.done[id] > ck.day) { bad('clock: item ' + id + ' was processed after today'); break; }
    if (ck.last && isInt(ck.last.to) && ck.last.to > ck.day) bad('clock: the last advance ended after today');
  }
  if (isInt(st.month) && st.ledger && Array.isArray(st.ledger.entries) && st.ledger.keys && st.ledger.archive) {
    const L = st.ledger;
    if (L.entries.some((e) => !e || !isInt(e.m) || e.m > st.month)) bad('ledger: an entry of a month after month ' + st.month);
    for (const k of Object.keys(L.keys)) if (!isInt(L.keys[k]) || L.keys[k] > st.month) { bad('ledger: key ' + k + ' of a later month'); break; }
    for (const k of Object.keys(L.archive)) if (!(Number(k) <= st.month)) { bad('ledger: archived month ' + k + ' after month ' + st.month); break; }
    if (isInt(L.archivedThrough) && L.archivedThrough > st.month) bad('ledger: archived through a later month');
    if (st.goals && st.goals.done && typeof st.goals.done === 'object') for (const k of Object.keys(st.goals.done)) if (!isInt(st.goals.done[k]) || st.goals.done[k] > st.month) bad('goal ' + k + ' reached in a later month');
    if (Array.isArray(st.loans) && st.loans.some((l) => isInt(l.start) && l.start > st.month)) bad('a loan taken in a later month');
    if (st.time && st.time.last && isInt(st.time.last.m) && st.time.last.m > st.month) bad('time: the last month is a later month');
  }
  if (!Array.isArray(st.assets)) bad('assets'); else {
    const ids = new Set();
    for (const a of st.assets) {
      if (!a || typeof a.id !== 'string' || ids.has(a.id)) { bad('asset id'); continue; } ids.add(a.id);
      if (!['business', 'stake'].includes(a.kind)) bad('asset kind ' + a.id);
      if (!['active', 'closed'].includes(a.status) || !isInt(a.book) || a.book < 0 || (a.status === 'closed' && a.book !== 0)) bad('asset ' + a.id);
      if (isInt(ck.day) && isInt(a.since) && a.since > ck.day) bad('asset ' + a.id + ' bought after today');
      if (st.ledger && st.ledger.bal && balance(st, 'A:business:' + a.id) !== a.book) bad('ledger asset ' + a.id);
    }
  }
  // ---- schema 5: study, world (chapters, countries, properties, fund, market)
  const sd = st.study;
  // (a study record without a course id only takes time — time.js — and is not this engine's: it is checked for its shape alone)
  if (sd != null && (typeof sd !== 'object' || typeof sd.paused !== 'boolean')) bad('study');
  else if (sd != null && sd.id != null && (typeof sd.id !== 'string' || !isInt(sd.left) || sd.left < 0 || !isInt(sd.progress) || sd.progress < 0 || !isInt(sd.need) || sd.progress > sd.need || typeof sd.paused !== 'boolean')) bad('study');
  const w = st.world;
  if (!w || typeof w !== 'object' || !Array.isArray(w.props) || !w.fund || !w.market || !w.opened || !w.goals || !Array.isArray(w.countries) || !Array.isArray(w.history) || !w.career || !w.certs) bad('world');
  else {
    const built = chapterOf(w.chapter, st.rules);
    if (!isInt(w.chapter) || w.chapter < 1 || !built || built.status !== 'built') bad('world chapter ' + w.chapter);
    else for (let n = 1; n <= w.chapter; n++) { if (!isInt(w.opened[n]) || w.opened[n] > st.month) bad('chapter ' + n + ' is played but was never opened'); if (n > 1 && (!w.goals[n] || typeof w.goals[n].done !== 'object' || !w.goals[n].base)) bad('chapter ' + n + ' has no goals memory'); }
    for (const k of Object.keys(w.opened)) if (Number(k) > w.chapter) bad('chapter ' + k + ' is opened but not played');
    if (!w.countries.includes('il') || new Set(w.countries).size !== w.countries.length) bad('world countries');
    const ids = new Set();
    for (const p of w.props) {
      if (!p || typeof p.id !== 'string' || ids.has(p.id)) { bad('property id'); continue; } ids.add(p.id);
      if (!['active', 'listed', 'sold'].includes(p.status) || !isInt(p.book) || p.book < 0 || (p.status === 'sold') !== (p.book === 0) || (p.status === 'sold') !== (p.sold != null)) bad('property ' + p.id);
      if ((p.status === 'listed') !== (p.listing != null)) bad('property ' + p.id + ' listing');
      if (p.status === 'sold' && (p.lease != null || p.loanId != null)) bad('property ' + p.id + ' was sold but still has a tenant or a mortgage');
      if (!w.countries.includes(p.country)) bad('property ' + p.id + ' in a country that is not open');
      if (isInt(ck.day) && isInt(p.since) && p.since > ck.day) bad('property ' + p.id + ' bought after today');
      if (st.ledger && st.ledger.bal && balance(st, 'A:property:' + p.id) !== p.book) bad('ledger property ' + p.id);
    }
    const f = w.fund, mk = w.market;
    if (!isInt(f.units) || f.units < 0 || !isInt(f.cost) || f.cost < 0 || (f.units === 0) !== (f.cost === 0) || !Array.isArray(f.pending)) bad('fund');
    else {
      const pend = f.pending.reduce((s, x) => s + (x && isInt(x.amount) && x.amount >= 0 ? x.amount : NaN), 0);
      if (!isInt(pend)) bad('fund pending');
      else if (st.ledger && st.ledger.bal && (balance(st, 'A:invest:fund') !== f.cost || balance(st, 'A:invest:pending') !== pend)) bad('ledger fund');
      if (ck.items && f.pending.some((x) => !ck.items.some((it) => it.id === 'fund:' + x.id))) bad('a fund sale on its way has no arrival date');
    }
    // the market numbers stay inside the bands the engine can reach (a save edited to a price of 1 or of a billion is refused)
    for (const k of ['fundPpm', 'propPpm', 'eurPpm']) if (!isInt(mk[k]) || mk[k] < BANDS[k][0] || mk[k] > BANDS[k][1]) bad('market.' + k + ' out of its band');
    if (!isInt(mk.m) || mk.m > st.month) bad('market month');
    if (!Array.isArray(mk.hist) || mk.hist.some((r) => !Array.isArray(r) || r.length !== 4 || r.some((x) => !isInt(x)) || r[0] > st.month)) bad('market history');
    if (st.ledger && st.ledger.bal) for (const k in st.ledger.bal) if (k.startsWith('A:property:') && st.ledger.bal[k] !== 0 && !w.props.some((p) => p && 'A:property:' + p.id === k)) bad('ledger has a property the state does not: ' + k);
    // ---- schema 6 (the review): what is owned and what is owed agree with each other and with the books
    const loans = Array.isArray(st.loans) ? st.loans : [], secures = new Set();
    for (const p of w.props) {
      if (!p || typeof p.id !== 'string') continue;
      const K = p.home === true ? HOME_KIND : PROPERTY.kinds[p.kind];      // [ch7] the home is not one of the kinds on offer
      if (!K) { bad('property ' + p.id + ' kind'); continue; }
      if (p.loanId != null) {
        const l = loans.find((x) => x && x.id === p.loanId);
        if (!l) bad('property ' + p.id + ' names a mortgage (loan ' + p.loanId + ') that does not exist');
        else if (l.kind !== 'mortgage') bad('property ' + p.id + ' names loan ' + p.loanId + ', which is not a mortgage');
        else if (secures.has(l.id)) bad('loan ' + l.id + ' is the mortgage of two properties'); else secures.add(l.id);
      }
      if (!isInt(p.priceCur) || p.priceCur <= 0 || !isInt(p.ppmAt) || p.ppmAt < BANDS.propPpm[0] || p.ppmAt > BANDS.propPpm[1] || !isInt(p.rent) || p.rent < 0 || !isInt(p.yieldBp) || p.yieldBp < K.yieldBp[0] || p.yieldBp > K.yieldBp[1]) bad('property ' + p.id + ' price, rent or yield out of its band');
      // what was paid lies between half the cheapest and a little above the dearest offer of its kind at the price level of the day it was bought
      else if (p.priceCur * 2000000 < K.price[0] * 100 * p.ppmAt || p.priceCur * 1000000 > K.price[1] * 105 * p.ppmAt) bad('property ' + p.id + ' price out of its band');
      if (p.country !== K.country || p.cur !== K.cur) bad('property ' + p.id + ' country');
      if (p.listing != null && (!isInt(p.listing.due) || !isInt(p.listing.bp) || p.listing.bp < (p.listing.lender === true ? Math.min(PROPERTY.sale.quickBp, ECON.v5.nonbank.forcedBp) : PROPERTY.sale.quickBp) || p.listing.bp > 10000)) bad('property ' + p.id + ' listing terms');
    }
    for (const l of loans) if (l && l.kind === 'mortgage' && !secures.has(l.id)) bad('mortgage ' + l.id + ' secures no owned property');
    if (st.ledger && st.ledger.bal) { let led = 0; for (const k in st.ledger.bal) if (k.startsWith('L:loan:')) led += st.ledger.bal[k]; if (-led !== loans.reduce((x, l) => x + (l && isInt(l.balance) ? l.balance : 0), 0)) bad('the loans of the state do not add up to the loans of the ledger'); }
    if (isInt(f.units) && isInt(f.cost)) {
      for (const k of ['paidIn', 'paidOut', 'fees', 'tax', 'n']) if (!isInt(f[k]) || f[k] < 0) bad('fund.' + k);
      // units can only come from money that was paid in: the cost of what is held is never above what was paid in, and at
      // the lowest price the market can show the units cannot be worth less than nothing or more than every shekel paid in bought
      if (isInt(f.paidIn) && (f.cost > f.paidIn || f.units > Math.floor(f.paidIn / BANDS.fundPpm[0] * 1000000))) bad('fund units do not agree with what was paid in');
      if (Array.isArray(f.pending) && f.pending.some((x) => !x || typeof x.id !== 'string' || !isInt(x.due))) bad('fund pending item');
    }
    // goals: only chapters that are built and were opened carry a memory, and only goals those chapters have
    for (const k of Object.keys(w.goals)) {
      const n = Number(k), c = chapterOf(n, st.rules);
      if (!c || c.status !== 'built' || n < 2 || n > w.chapter || w.opened[n] == null) { bad('goals of chapter ' + k + ', which is not a played chapter'); continue; }
      const ids = new Set(goalsFor(c, st.rules).map((g) => g.id)), gw = w.goals[k];
      for (const part of ['done', 'lost']) if (gw && gw[part] && typeof gw[part] === 'object') for (const id of Object.keys(gw[part])) { if (!ids.has(id)) bad('chapter ' + k + ' has no goal ' + id); else if (!isInt(gw[part][id]) || gw[part][id] > st.month) bad('chapter ' + k + ' goal ' + id + ' in a later month'); }
      if (!gw || !gw.c || typeof gw.c !== 'object' || Object.keys(gw.c).some((x) => !isInt(gw.c[x]) || gw.c[x] < 0)) bad('chapter ' + k + ' counters');
      if (gw && gw.missed != null && (!isInt(gw.missed) || gw.missed > st.month || gw.missed < w.opened[n] || gw.completed != null || !(c.cap6 && c.cap6.w > 0) || st.rules < 6)) bad('chapter ' + k + ' missed');      // rules ≥ 6: a window that closed (sim/chapters.js)
      if (gw && gw.ready != null && (!isInt(gw.ready) || gw.ready > st.month || gw.ready < w.opened[n] || !(c.cap6 && c.cap6.w > 0) || st.rules < 6)) bad('chapter ' + k + ' ready');      // rules ≥ 6: the month its own goals were reached
    }
    if (st.goals && st.goals.done && typeof st.goals.done === 'object') for (const id of Object.keys(st.goals.done)) if (!CHAPTER1_GOALS.some((g) => g.id === id)) bad('chapter 1 has no goal ' + id);
    if (!isInt(w.career.senior) || w.career.senior < 0 || !isInt(w.bizRanN) || w.bizRanN < 0 || !isInt(w.bizProfitN) || w.bizProfitN < 0 || w.bizProfitN > w.bizRanN || !isInt(w.rentN) || w.rentN < 0) bad('world depth counters');
    for (const m of familyProblems(st)) bad(m);                    // [ch9] the household: its record, the savings, the policy
    for (const m of licProblems(st)) bad(m);                       // [ch12] the licence: its record
    for (const m of recProblems(st)) bad(m);                       // [ch11] the hard year: its record, what is deferred, the ledger account
      for (const m of fxProblems(st)) bad(m);                        // [ch13] the pound positions: records, the ledger accounts
    for (const m of scProblems(st)) bad(m);                        // [ch15]
    for (const m of cmProblems(st)) bad(m);                        // [ch16] the commercial property: its mortgage, deposits and leases
    for (const m of voProblems(st)) bad(m);                        // [ch17]
    for (const m of qProblems(st)) bad(m);                         // [ch18]
    for (const m of hProblems(st)) bad(m);                         // [ch19]
    for (const m of cProblems(st)) bad(m);                         // [ch21]
    for (const m of rmProblems(st)) bad(m);                        // [ch20]
    for (const m of lgProblems(st)) bad(m);                        // [ch22]
    for (const m of frProblems(st)) bad(m);                        // [ch14] the pound positions: records, the ledger accounts the hard year: its record, what is deferred, the ledger account
    for (const m of supplyProblems(st)) bad(m);                    // [ch10] the line from Spain: its record, the orders, the ledger accounts
    for (const m of exportProblems(st)) bad(m);                    // [ch8] the orders abroad: records, euro, the ledger accounts
    for (const m of homeProblems(st)) bad(m);                      // [ch7] the home the player lives in: its record, its mortgage track, the housing it replaces
  }
  // ---- the books agree with the state
  if (!st.ledger || !st.ledger.bal) bad('ledger'); else {
    if (trialBalance(st) !== 0) bad('ledger does not balance');
    if (balance(st, 'A:cash') !== h.cash) bad('ledger cash ' + balance(st, 'A:cash') + ' ≠ state cash ' + h.cash);
    if (-balance(st, 'L:overdraft') !== od.balance) bad('ledger overdraft');
    if (-balance(st, 'L:arrears') !== ar.balance) bad('ledger arrears');
    if (-balance(st, 'L:arrangement') !== (arr && isInt(arr.balance) ? arr.balance : 0)) bad('ledger arrangement');
    if (Array.isArray(st.loans)) for (const l of st.loans) if (-balance(st, 'L:loan:' + l.id) !== l.balance) bad('ledger loan ' + l.id);
    for (const k in st.ledger.bal) {
      const v = st.ledger.bal[k];
      if (!isInt(v)) bad('ledger ' + k + ' not an integer');
      if (k.startsWith('L:') && v > 0) bad('liability ' + k + ' is positive');
      if (k.startsWith('A:') && v < 0) bad('asset account ' + k + ' is negative');
      if (k.startsWith('A:business:') && v !== 0 && Array.isArray(st.assets) && !st.assets.some((a) => a && 'A:business:' + a.id === k)) bad('ledger has a business the state does not: ' + k);
      if (k.startsWith('L:loan:') && v !== 0 && Array.isArray(st.loans) && !st.loans.some((l) => 'L:loan:' + l.id === k)) bad('ledger has a loan the state does not: ' + k);
      if (k.startsWith('I:') && v > 0) bad('income account ' + k + ' is a debit');
      if (k.startsWith('X:') && v < 0) bad('expense account ' + k + ' is a credit');
    }
  }
  // ---- schema 7: contracts (sim/contracts.js) — ids unique, amounts integer agorot ≥ 0, known kinds and statuses, parties that exist
  if (!Array.isArray(st.contracts)) bad('contracts');
  else {
    const C = ECON.v6.contracts, seen = new Set(), people = st.story && st.story.people && typeof st.story.people === 'object' ? st.story.people : {};
    const partyOk = (x) => typeof x === 'string' && (['bank', 'lender', 'client', 'landlord', 'insurer', 'supplier', 'franchisor', 'franchisee', 'tenant'].includes(x) || Object.prototype.hasOwnProperty.call(people, x) || Object.values(people).some((q) => q && q.id === x));      // [ch6] landlord [ch10] supplier [ch14] franchisor, franchisee [ch16] tenant
    const nn = (v) => isInt(v) && v >= 0;
    for (const c of st.contracts) {
      if (!c || typeof c !== 'object') { bad('contract shape'); continue; }
      const id = typeof c.id === 'string' ? c.id : '?', b = (m) => bad('contract ' + id + ' ' + m);
      if (!/^c[a-z0-9]{1,12}$/.test(id)) b('id'); else if (seen.has(id)) b('duplicate id'); else seen.add(id);
      if (!C.kinds.includes(c.kind)) b('kind ' + c.kind);
      if (!partyOk(c.party)) b('party ' + c.party);
      if (!['proposed', 'declined', 'active', 'ended', 'breached'].includes(c.status)) b('status ' + c.status);
      const T = c.terms;
      if (!T || typeof T !== 'object') { b('terms'); continue; }
      if (T.dir !== 'pay' && T.dir !== 'receive') b('terms.dir');
      for (const k of ['monthly', 'upfront', 'exitPenalty']) if (!nn(T[k])) b('terms.' + k + ' is not an integer of agorot ≥ 0');
      if (!nn(T.shareBp) || T.shareBp > 10000) b('terms.shareBp');
      if (!nn(T.noticeMonths) || T.noticeMonths > C.maxNoticeMonths) b('terms.noticeMonths');
      if (!nn(c.k) || !nn(c.missed)) b('counters');
      if (c.status === 'proposed' || c.status === 'declined') { if (c.start != null || c.k !== 0) b('a proposal has started'); }
      else {
        if (!nn(c.start)) b('start'); else if (isInt(ck0.day) && c.start > ck0.day) b('starts after today');
        if (c.end != null && (!nn(c.end) || c.end < c.start)) b('end');
        if (c.ending != null && (typeof c.ending !== 'object' || !nn(c.ending.at) || typeof c.ending.reason !== 'string')) b('ending');
      }
      if (!Array.isArray(c.history) || c.history.length > C.maxHistory || c.history.some((r) => !Array.isArray(r) || r.length !== 3 || !isInt(r[0]) || typeof r[1] !== 'string' || !isInt(r[2]))) b('history');
    }
    if (st.contracts.filter((c) => c && c.status === 'active').length > C.maxActive) bad('too many active contracts');
    // chapter 4: the partnership record `pt` (only a contract of kind 'partnership' has one) and its books
    const owed = {};
    for (const c of st.contracts) if (c && typeof c === 'object' && c.pt !== undefined) {
      const p = c.pt, b = (m) => bad('partnership ' + c.id + ' ' + m);
      if (c.kind !== 'partnership' || !p || typeof p !== 'object') { b('record'); continue; }
      if (!['shop', 'venture'].includes(p.mode) || typeof p.written !== 'boolean' || !['joint', 'owner'].includes(p.decide) || !['distribute', 'reinvest'].includes(p.mode3)) b('shape');
      for (const k of ['qc', 'capLeft', 'pc', 'drawM', 'revBp', 'revAdd', 'multiple', 'q', 'disputes', 'mediated']) if (!nn(p[k])) b(k);
      if (!Array.isArray(p.profits) || p.profits.length > 6 || p.profits.some((x) => !isInt(x))) b('profits');
      if (p.synced != null && !nn(p.synced)) b('synced');
      if (p.since != null && !nn(p.since)) b('since'); if (p.until != null && !nn(p.until)) b('until');
      if (c.status === 'active' && p.mode === 'shop') owed[c.id] = p.capLeft;
    }
    for (const c of st.contracts) if (c && c.pt && c.status === 'active' && c.pt.mode === 'shop' && -balance(st, 'L:partner:' + c.id) !== c.pt.capLeft) bad('ledger partner capital ' + c.id);
    for (const k in (st.ledger && st.ledger.bal) || {}) if (k.startsWith('L:partner:') && st.ledger.bal[k] !== 0 && owed[k.slice(10)] == null) bad('ledger has a partner debt the state does not: ' + k);
    for (const t of branchProblems(st)) bad(t);                                 // [ch6] state.world.branch and the branch asset (sim/branch_check.js)
    for (const t of staffProblems(st)) bad(t);                                  // [ch5] state.world.staff (sim/staff_check.js)
  }
  return p;
}

/**
 * Migrations: MIGRATIONS[n] turns a schema-n state into schema n+1 (pure, on a copy). → {ok, state, from, steps} | {ok:false, reason}
 *
 * 1 → 2 (time blocks, energy, debt arrangement, story fields, the `story` stream):
 *   field map   nothing is renamed or removed; every schema-1 field keeps its value
 *   defaults    time {energy 7, empty plan, last null} · arrangement null · record {0, null} · story (empty) · people {} ·
 *               work.partMonths 0 · rng.story from the seed (by migrate() below)
 *   rules       stays 1: the life keeps the economy it started with, month for month (tests/lifesim_golden.test.mjs).
 *               A collapsed ('bankrupt') schema-1 life stays as it is until the player accepts the new rules
 *               (sim/legacy.js upgradeRules), which turns the collapse into a debt arrangement and lets the life go on.
 *   fixture     tests/fixtures/lifesim/golden-schema1.json → saves[] (eight complete schema-1 save texts)
 *
 * 2 → 3 (central clock in days, board, flow state machine, scenes, assets, signals, the standing plan, the `board` stream):
 *   field map   nothing is renamed or removed; every schema-2 field keeps its value; `rules` stays as it was
 *   defaults    clock.day = month × 30 + 9 (the bills day of the last month that was lived; 0 for a life at month 0), empty
 *               queue · cycle null · plan {} · board at square 0, turn 0 · flow 'board-ready' · scenes empty · assets [] ·
 *               signals [] · rng.board from the seed (by migrate() below)
 *   economy     unchanged: tick() gives month for month the same state as schema 2 (tests/lifesim_clock.test.mjs section G,
 *               1,500 lives) — the month was only split into its pay-day half and its bills-day half
 *   fixture     tests/fixtures/lifesim/golden-schema2.json → saves[] (six complete schema-2 save texts)
 *
 * 3 → 4 (the review of work/life-c: goals by track, the player's Hebrew form, stricter health checks):
 *   field map   nothing is renamed or removed; every schema-3 field keeps its value; `rules` stays as it was — a life keeps
 *               the economy it started with until the player accepts the new rules (sim/legacy.js upgradeRules → rules 3)
 *   defaults    chapter {earn = work.employedMonths, bizNet 0, bizRan 0, lost {}, regain 0} · person.gender 'n' (neutral wording)
 *   repaired    a queued shop follow-up whose shop was already closed is removed from the clock queue
 *   unchanged   processed clock ids are simply never forgotten any more; an open shop offer keeps every fact, and the new
 *               bargaining rules (scenes/shop.js) read their extra numbers from the offer's own seed — nothing is stored
 *   fixture     tests/fixtures/lifesim/golden-schema3.json → saves[] (eighteen complete schema-3 save texts, from every
 *               flow state; tests/lifesim_review.test.mjs section M loads, checks and plays each one)
 *
 * 4 → 5 (the first year completed and the globe: study, promotion, property, the fund, chapters 2–3, countries):
 *   field map   nothing is renamed or removed; every schema-4 field keeps its value; `rules` stays as it was
 *   defaults    study null · world {chapter 1, opened {1: 0}, countries ['il'], no properties, an empty fund, the market at
 *               its opening level, career.top 1, no certificate, an empty history}
 *   economy     unchanged for a life that uses none of it: the market numbers move inside state.world only, and the
 *               chapters after the first write to state.world only — never to the log, the ledger or a stream
 *               (tests: lifesim_golden, lifesim_clock section G — the schema-1 and schema-2 lives are byte-identical)
 *   chapter 2   a life that had already opened chapter 1 enters chapter 2 on its next bills day, once
 *   fixture     tests/fixtures/lifesim/golden-schema4.json → saves[] (complete schema-4 save texts written by the
 *               untouched 4228039 code; tests/lifesim_chapters.test.mjs section M loads, checks and plays each one)
 *
 * 5 → 6 (the review of work/life-globe: a collapse and what is owned, the depth goal, stricter health checks):
 *   field map   nothing is renamed or removed; every schema-5 field keeps its value; `rules` stays as it was — a life keeps
 *               the economy it started with until the player accepts the new rules (sim/legacy.js upgradeRules → rules 4)
 *   defaults    world.career.senior = the months at level ≥ 2 in the present job (0 without one) · world.bizRanN /
 *               bizProfitN = what the shops' own records show · every chapter's counters get strong 0
 *   repaired    a property that names a mortgage which no longer exists (paid off — or folded into a debt arrangement by
 *               the schema-5 collapse) loses the dangling loan id; `folded` records the month when an arrangement runs
 *   fixture     tests/fixtures/lifesim/golden-schema5.json → saves[] (ten complete schema-5 save texts written by the
 *               untouched 9979282 code; tests/lifesim_fixes.test.mjs section G loads, checks and plays each one)
 *
 * 6 → 7 (chapters 4–9, docs/life-sim/08-CHAPTERS-4-9.md G3): ONE bump for all six chapters, and nothing else at the top level
 *   field map   nothing is renamed or removed; every schema-6 field keeps its value; `rules` stays as it was (upgradeRules → 6 on request)
 *   defaults    contracts = []  (sim/contracts.js: {id, kind, party, status, start, end, terms, k, missed, history …})
 *   fixture     tests/fixtures/lifesim/golden-schema6.json → saves[] (complete schema-6 save texts written by the untouched 622a01a code;
 *               tests/lifesim_contracts.test.mjs loads, checks and plays each one)
 */
export const MIGRATIONS = {
  1: (st) => ({ ...st, schema: 2, work: { ...st.work, partMonths: 0 }, ...schema2Fields() }),
  2: (st) => ({ ...st, schema: 3, ...schema3Fields(Number.isInteger(st.month) && st.month > 0 ? st.month : 0) }),
  3: migrate3,
  4: (st) => ({ ...st, schema: 5, ...schema5Fields(Number.isInteger(st.month) && st.month > 0 ? st.month : 0) }),
  5: migrate5,
  6: (st) => ({ ...st, schema: 7, ...schema7Fields() }),
};
function migrate5(st) {
  const out = { ...st, schema: 6 };
  if (!out.world || typeof out.world !== 'object') return out;
  const w = schema6World(out.world), loans = Array.isArray(out.loans) ? out.loans : [], j = out.job;
  // months at level 2 and above so far: only the present job's are known
  if (j && (j.level | 0) >= 2 && Number.isInteger(j.levelSince) && Number.isInteger(out.month)) w.career.senior = Math.max(0, out.month - j.levelSince);
  if (Array.isArray(w.props)) w.rentN = w.props.reduce((s, p) => Math.max(s, p && Number.isInteger(p.months) && p.total ? Math.max(0, p.months - (p.total.vacant | 0)) : 0), 0);      // at most: the months the longest-held property was not empty
  if (Array.isArray(out.assets)) for (const a of out.assets) if (a && a.kind === 'business') { w.bizRanN = Math.max(w.bizRanN, a.months | 0); w.bizProfitN = Math.max(w.bizProfitN, Math.min(a.months | 0, Array.isArray(a.history) ? a.history.filter((r) => Array.isArray(r) && r[2] > 0).length : 0)); }
  // a property whose mortgage no longer exists: it was paid off, or — the fault this schema repairs — a collapse folded it
  // into a debt arrangement. The property is free of the loan either way; what the arrangement still holds stays a debt,
  // and from now on it is never written off while the property (or a fund) could pay it (sim/credit.js debtCover).
  if (Array.isArray(w.props)) w.props = w.props.map((p) => (p && p.loanId != null && !loans.some((l) => l && l.id === p.loanId) ? { ...p, loanId: null, ...(out.arrangement && p.status !== 'sold' ? { folded: out.arrangement.restart == null ? out.arrangement.start : out.arrangement.restart } : {}) } : p));
  out.world = w;
  return out;
}
function migrate3(st) {
  const out = { ...st, schema: 4, ...schema4Fields() };
  if (out.person && typeof out.person === 'object') out.person = { ...out.person, gender: 'n' };
  if (out.work && Number.isInteger(out.work.employedMonths)) out.chapter.earn = out.work.employedMonths;
  // the follow-up of a shop that was closed before it arrived is taken out of the queue (schema 3 left it there)
  if (out.clock && Array.isArray(out.clock.items) && Array.isArray(out.assets)) {
    const closed = new Set(out.assets.filter((a) => a && a.status === 'closed').map((a) => a.id));
    out.clock = { ...out.clock, items: out.clock.items.filter((it) => !(it && it.kind === 'signal' && it.data && it.data.data && closed.has(it.data.data.asset))) };
  }
  return out;
}
export function migrate(raw, table = MIGRATIONS, target = SCHEMA) {
  if (!raw || typeof raw !== 'object' || !Number.isInteger(raw.schema)) return { ok: false, reason: 'no-schema' };
  if (raw.schema > target) return { ok: false, reason: 'newer', schema: raw.schema };
  let st = JSON.parse(JSON.stringify(raw)); const from = st.schema; let steps = 0;
  while (st.schema < target) {
    const f = table[st.schema]; if (typeof f !== 'function') return { ok: false, reason: 'no-migration-from-' + st.schema };
    const before = st.schema; st = f(st);
    if (!st || st.schema !== before + 1) return { ok: false, reason: 'migration-' + before + '-did-not-advance' };
    steps++;
  }
  if (st.rng && typeof st.rng === 'object' && Number.isInteger(st.seed)) for (const n of STREAMS) ensureStream(st, n);   // streams added by a newer build
  return { ok: true, state: st, from, steps };
}
