// מסלול חיים — the month: one call to tick() = one month of life. Pure: state + the player's choices in, the same state
// mutated out. No DOM, no clock, no renderer, no storage, no Math.random — the only randomness is state.rng.
//
// Order of a month (docs/life-sim/02-ARCHITECTURE.md §4) — the order is part of the rules:
//   0 the time plan of the month is fixed (time.js; rules ≥ 2)
//   1 the economy moves (3 draws of `macro`)                      sim/macro.js
//   2 work: layoff / application (2 draws of `job`, always)       sim/work.js
//   3 income: salary (gross → tax → net), family support          sim/work.js
//   3b THE STORY HOOK: 2 draws of `story` (always), then hooks.story(state, ctx) if one is installed
//      — the single place the story engine is called; docs/life-sim/CONTRACT-story.md
//   4 the player's borrowing choice                               sim/credit.js
//   5b (schema 5) the market's month, tuition and study progress, every owned property, the fund's fee   sim/invest.js, study.js, property.js
//   5 bills in a fixed priority: housing, living, family, interest on the overdraft and on unpaid bills, loans,
//     the debt-arrangement payment, an unplanned expense (2 draws of `shock`, always)      sim/credit.js
//   6 early repayment choice                                      sim/credit.js
//   7 cash clears unpaid bills, then the overdraft                sim/credit.js
//   8 month end: raise, rent indexation, job ending, overdraft limit, energy, chapter goals (chapter 1: sim/goals.js;
//     chapters 2 and up and the one-time move to the next chapter: sim/chapters.js), collapse check
//     (rules 1: the game ends · rules ≥ 2: a debt arrangement and the life goes on), ledger compaction
// The streams are consumed the same number of times every month whatever the player chose, so the ECONOMY of a seed is the
// same for every player (macro path, shock months); only "did my application succeed" depends on what was applied for.
import { mulDiv, pctBp } from '../money.js';
import { compact, post } from '../ledger.js';
import { netWorth, netWorthBook } from '../state.js';
import { next, mix32, hashStr, ensureStream } from '../rng.js';
import { ECON, rulesOf } from '../content/economy.js';
import { CAL } from '../content/calendar.js';
import { planMonth, openMonth, closeMonth, takeBlocks, addStoryEnergy, BLOCKS } from '../time.js';
import { note } from './util.js';
import { stepMacro } from './macro.js';
import { netPay, supportDue, stepWork, stepIncome, stepAdvance, yearlyRaise } from './work.js';
import { livingCost, loanPayments, monthlyOutgo, arrangementDue, collapseWarning, pay, stepBorrow, stepBills, stepRepay, stepSettle, monthEndCredit, stepCollapse, stepMove, arrangementAssets, lifestyleCreep, earnedNow, stepGarnish, enforcedView } from './credit.js';
import { nonbankView } from './nonbank.js';
import { updateGoals, markOwn } from './goals.js';
import { openStake, yieldStake, closeStake } from './business.js';
import * as contracts from './contracts.js';
import * as partnership from './partnership.js';
import * as staff from './staff.js';                                  // [ch5]
import * as branch from './branch.js';                                // [ch6]
import * as home from './home.js';                                // [ch7]
import * as xp from './export.js';                                // [ch8]
import * as fm from './family.js';                                // [ch9]
import * as sp from './supply.js';                                // [ch10]
import * as rc from './recession.js';                            // [ch11]
import * as lc from './licence.js';                              // [ch12]
import * as fxm from './fx.js';                                 // [ch13]
import * as frm from './franchise.js';                                 // [ch14]
import * as scm from './scale.js';                                    // [ch15]
import * as cmm from './commercial.js';                                 // [ch16]
import * as vom from './volatile.js';                                 // [ch17]
import * as qlm from './quality.js';                                  // [ch18]
import * as rmm from './remote.js';                                   // [ch20]
import * as lgm from './legacy22.js';                                // [ch22]
import { milestones } from '../advisor.js';
import { stepMarket, stepFund, draw } from './invest.js';
import { S, indexed, fmt } from '../money.js';
import { stepStudy } from './study.js';
import { stepProperty } from './property.js';
import { updateChapters, markBusiness } from './chapters.js';

/** rules ≥ 4: the month (since 18) in which the contribution to the family home becomes the market rent of a room — the
 *  21st or the 22nd birthday, fixed by the life's seed. */
export const familyFullMonth = (st) => (ECON.v4.familyFullAge[draw(st, 'family-full') < 0.5 ? 0 : 1] * 12 - ECON.startAgeMonths);
/** The lifestyle that grows with the income (sim/credit.js lifestyleCreep) as the status screen prints it: null when the
 *  rule does not apply to this life. → {now (agorot this month), earned, above, bp, text} */
export function lifestyleNote(st) {
  if (!rulesOf(st).v4 || !st.world || st.world.chapter < 2) return null;
  const C = ECON.v4.creep, above = indexed(S(C.above), st.macro.cpiPpm), now = lifestyleCreep(st), ls = st.household.lifestyle, pcOf = (k) => C.bp[k] / 100;
  return { now, earned: earnedNow(st), above, bp: C.bp[ls] || 0,
    text: `מפרק 2 המחיה מתייקרת עם ההכנסה: ברמה "רגילה" נוספים למחיר הבסיס ${pcOf('normal')}% מכל מה שמרוויחים מעל ${fmt(above)} נטו בחודש, וברמה "נוחה" — ${pcOf('comfortable')}%. ברמה "חסכונית" משלמים את מחיר הבסיס בלבד.` + (now > 0 ? ` החודש זה מוסיף ${fmt(now)} למחיה.` : ls === 'frugal' ? ' ברמה החסכונית של היום אין תוספת.' : ' ההכנסה של היום מתחת לסכום הזה, ולכן אין תוספת.') };
}
/** What the plan and status screens say about it: null when it does not apply (not a family home, older rules, already done). */
export function familyFull(st) {
  const h = st.household.housing; if (!rulesOf(st).v4 || !h || h.kind !== 'family') return null;
  const m = familyFullMonth(st), rent = indexed(S(ECON.housing.rent.rent), st.macro.cpiPpm), room = indexed(S(ECON.housing.room.rent), st.macro.cpiPpm);
  const living = indexed(S(ECON.living.rent[st.household.lifestyle]), st.macro.cpiPpm);
  return { month: m, inMonths: Math.max(0, m - st.month), age: Math.floor((ECON.startAgeMonths + m) / 12), rent, room, living, now: h.cost,
    text: `בגיל ${Math.floor((ECON.startAgeMonths + m) / 12)} (בעוד ${Math.max(0, m - st.month)} חודשים) ההנחה של בית ההורים נגמרת: מאותו חודש משלמים שכר דירה של השוק — היום ${fmt(rent)} בחודש — והמחיה עולה כמו של מי ששוכר (${fmt(living)} ברמת החיים של היום). אפשר אז לעבור לחדר בדירת שותפים (${fmt(room)}).` };
}
/** The numbers a screen, a bot, the advisor or the story engine may read. Nothing here changes the state. */
export function view(st) {
  const np = st.job ? netPay(st.job.gross) : 0, R = rulesOf(st), a = st.arrangement;
  const p = R.time ? planMonth(st) : null;
  return { netPay: np, support: supportDue(st), outgo: monthlyOutgo(st), payments: loanPayments(st), living: livingCost(st),
    netWorth: netWorth(st), netWorthBook: netWorthBook(st), odRoom: Math.max(0, st.overdraft.limit - st.overdraft.balance),
    // time (null on rules 1): the plan that would run next month if nothing is changed
    energy: p ? p.energy.before : null, lowEnergy: p ? p.low : false, hours: st.job ? st.job.hours || 'full' : null,
    blocks: p ? p.blocks : null, freeBlocks: p ? p.free : null,
    // credit trouble: how close a collapse is, and the arrangement that follows one
    // rules ≥ 4, from chapter 2: what the lifestyle costs on top of the table because of the income, and the rule in words
    creep: lifestyleNote(st),
    familyFull: familyFull(st),                                  // rules ≥ 4: when the family-home discount ends, and what it becomes
    collapse: collapseWarning(st),
    arrangement: a ? { balance: a.balance, payment: arrangementDue(st), monthsLeft: a.monthsLeft, count: a.count, start: a.start, ...arrangementAssets(st), enforced: enforcedView(st) } : null,
    nonbank: nonbankView(st),                                    // rules ≥ 5: loans from lenders outside the bank, how close a call is, what the last call did
    // what a collapse would do to what is owned (printed with the collapse warning, before it happens)
    collapseAssets: !a && st.world ? arrangementAssets(st) : null };
}

const STORY_X = /^X:story(:[a-z0-9_-]+)*$/, STORY_I = /^I:story(:[a-z0-9_-]+)*$/, TAG = /^[a-z0-9_-]+$/;
/** The `ctx` of the story hook — docs/life-sim/CONTRACT-story.md §2. `rec` is the month's time record (null on rules 1). */
function storyCtx(st, choice, rec, card, followUp) {
  const K = (tag) => { if (typeof tag !== 'string' || !TAG.test(tag)) throw new Error('story ctx: bad tag ' + tag); return 'm' + st.month + ':story:' + tag; };
  const amountOk = (a) => { if (!Number.isSafeInteger(a) || a <= 0) throw new Error('story ctx: amount must be a positive integer of agorot — ' + a); };
  const loose = rec ? null : { free: BLOCKS, story: 0 };              // rules 1 has no time plan: every block is free
  const pos = st.rng.story;
  return {
    month: st.month,
    answer: choice.event == null ? null : choice.event,
    rng: { card, followUp, extra: (tag) => mix32(mix32(pos ^ hashStr(String(tag))) + 0x6D2B79F5) / 4294967296 },
    energy: rec ? rec.energy.before : ECON.time.energyStart,
    low: rec ? rec.low : false,
    plan: Object.freeze(rec ? { ...rec.blocks } : { work: 0, extra: 0, study: 0, side: 0, people: 0, story: 0, free: BLOCKS, total: BLOCKS }),
    freeBlocks: () => (rec ? rec.blocks.free : loose.free),
    spendBlocks: (n, label) => {
      if (rec) { const ok = takeBlocks(rec, n); if (ok && n > 0 && label) note(st, 'story-blocks', String(label)); return ok; }
      if (!Number.isInteger(n) || n < 0 || n > loose.free) return false; loose.free -= n; loose.story += n; return true;
    },
    pay: (tag, memo, amount, account = 'X:story') => {
      amountOk(amount); if (!STORY_X.test(account)) throw new Error('story ctx: pay() account ' + account);
      return pay(st, K(tag), 'story', String(memo), account, amount);
    },
    receive: (tag, memo, amount, account = 'I:story') => {
      amountOk(amount); if (!STORY_I.test(account)) throw new Error('story ctx: receive() account ' + account);
      post(st, K(tag), 'story', String(memo), [['A:cash', amount], [account, -amount]]); st.household.cash += amount; return amount;
    },
    addEnergy: (delta, label) => (rec ? addStoryEnergy(rec, delta, label) : 0),
    // v1.2 — a share in a small partnership as a real asset (sim/business.js). amount / value / back: integer agorot ≥ 0.
    asset: Object.freeze({
      open: (id, name, amount, memo) => { if (typeof id !== 'string' || !TAG.test(id)) throw new Error('story ctx: bad asset id ' + id); return openStake(st, { id, name: String(name), amount, memo: memo == null ? null : String(memo) }); },
      yield: (id, value, memo) => yieldStake(st, id, value, memo == null ? null : String(memo)),
      close: (id, back, memo) => closeStake(st, id, back, memo == null ? null : String(memo)),
    }),
    // v1.3 — an obligation a card opens (sim/contracts.js). A card never writes state: it proposes, and the player's answer confirms.
    // Both are no-ops that answer {ok:false, reason:'rules'} for a life on rules ≤ 5. `tag` makes the proposal id (the same tag, the same proposal).
    contract: Object.freeze({
      propose: (spec) => contracts.propose(st, spec),
      confirm: (id) => contracts.confirm(st, id),
      decline: (id) => contracts.decline(st, id),
      view: () => contracts.view(st),
    }),
    // v1.4 — chapter 4: the partnership (sim/partnership.js). Same rule: a card proposes, a board decision or a card's own choice confirms.
    partner: Object.freeze({
      propose: (args) => partnership.propose(st, args), sign: (tag) => partnership.signTag(st, tag), decline: (tag) => partnership.declineTag(st, tag), signKind: (w) => partnership.signKind(st, w), declineAll: () => partnership.declineAll(st),
      leaves: () => partnership.leavesNow(st), paper: () => partnership.paperNow(st), resolve: (how) => partnership.resolveNow(st, how), view: () => partnership.view(st),
    }),
    staff: Object.freeze({ act: (op, arg, arg2) => staff.act(st, op, arg, arg2), view: () => staff.view(st) }),      // [ch5] v1.4 — hire / raise / dismiss through the same functions the screens call
    branch: Object.freeze({ act: (op, arg, arg2) => branch.act(st, op, arg, arg2), view: () => branch.view(st) }),      // [ch6] v1.5 — the second branch: open / manager / visits / stock split / close, the same functions the board decisions call
    // v1.6 — chapter 7 [ch7]: the home (sim/home.js). A card asks for a viewing, an inspection, the written decision to keep renting, or what to do with a repair; a purchase, a refinancing and a sale are board decisions.
    home: Object.freeze({ view: () => home.viewing(st), inspect: () => home.inspect(st), rent: () => home.decideRent(st), repair: () => home.repairNow(st), quotes: () => home.quotes(st), leave: () => home.leave(st) }),
    // v1.7 — chapter 8: the client abroad (sim/export.js). A card asks for the client's record (a reference); an order, a forward and a cancellation are board decisions only.   [ch8]
    xport: Object.freeze({ check: () => xp.check(st), skip: () => xp.skip(st, xp.currentOffer(st).n) }),
    // v1.8 — chapter 9: the household (sim/family.js). A card can ask for the parents' monthly help (a contract), a leave, or the family paper; a policy, the child's savings and the plan are board decisions only.   [ch9]
    fam: Object.freeze({ support: (lvl) => fm.support(st, lvl | 0), leave: (n) => fm.leave(st, n | 0), doc: () => fm.signDoc(st) }),
    // v1.9 — chapter 10: the supplier far away (sim/supply.js). A card asks for the supplier's record (a reference), leaves an offer, or disputes the unsellable part of the last order; an order, a forward and a cancellation are board decisions only.   [ch10]
    supply: Object.freeze({ check: () => sp.check(st), skip: () => sp.skip(st, sp.currentOffer(st).n), claim: () => { const c = sp.ordersOf(st).find((x) => x.po.defect && !x.po.defect.claimed); return c ? sp.claim(st, c.id) : { ok: false, reason: 'none' }; } }),
    // v1.10 — chapter 11: the hard year (sim/recession.js). A card can ask the landlord or the shop's landlord to wait (`ask`: 'home' | 'shop'), agree with the worker to cut hours (`hours`) or open the committed line of the size the card names (`line`: 'a' | 'b'); the rest are board decisions only.   [ch11]
    // v1.13 — chapter 14: a name that is someone else's (sim/franchise.js). A card can set the standard the unit is kept to (`std`: 'full' | 'lean'), check the references of the operator who asks for the concept (`check`) or turn an offer down (`skip`, `opskip`). Signing, renewing, leaving and the operator's audit are board decisions only.   [ch14]
    // v1.15 — chapter 16: a commercial property with business tenants (sim/commercial.js). A card can have the tenants' references checked (`check`: the listing, or the unit that is empty), switch the property manager (`mgr`: 'on' | 'off'), answer the big tenant's request for a cut (`cut` | `hold`) or turn a listing or a tenant down (`skip`, `oskip`). Buying, letting, selling and the sheets are board decisions only.   [ch16]
    // v1.16 — chapter 17: a volatile market (sim/volatile.js). A card can set a new price list (`reprice`: 'cpi' | 'plus'), the standing share of local money sent home each month (`sweep`: 0 | 2500 | 5000 bp), whether the supplier is paid in dollars (`usd`: 0 | 1) or customers pay in instalments (`parc`: 0 | 1). Opening the branch, contracts, transfers, deposits and the sale are board decisions only (propose → confirm).   [ch17]
    // v1.17 — chapter 18: quality (sim/quality.js). A card can start or stop the quality-control investment (`inv`: 0 | 1); signing, leaving, opening and closing are board decisions only (propose → confirm).   [ch18]
    cm: Object.freeze({ check: (slot) => cmm.check(st, Number.isInteger(slot) ? slot : cmm.firstReady(st)), mgr: (on) => cmm.setMgr(st, on === 'on'), cut: () => cmm.answer(st, 'cut'), hold: () => cmm.answer(st, 'hold'), skip: () => { const w = cmm.stateOf(st); return w ? cmm.skip(st, w.n) : { ok: false }; }, oskip: (slot) => { const i = Number.isInteger(slot) ? slot : cmm.firstReady(st); return i == null ? { ok: false } : cmm.letSkip(st, i); } }),
    ql: Object.freeze({ inv: (v) => qlm.setInv(st, Number(v) ? 1 : 0) }),
    // v1.19 — chapter 20: a remote team (sim/remote.js). A card can set the overlap hours (`ov`: 'narrow' | 'wide'; paid once, from next month), plan for the festival week (`fest`) or give the lead a raise (`raise`: 0 | 1). Opening, hiring, cutting, writing the handover and closing are board decisions only (propose → confirm).   [ch20]
    // v1.21 — chapter 22: handing on and giving (sim/legacy22.js). A card can only record the dream's ending (`dream`: 'kept' | 'moved' | 'open'); every decision with money or time is a board decision (propose → confirm).   [ch22]
    lg: Object.freeze({ dream: (out) => lgm.setDream(st, out) }),
    rm: Object.freeze({ ov: (mode) => rmm.setOv(st, mode === 'wide' ? 'wide' : 'narrow'), fest: () => rmm.planFest(st), raise: (v) => (Number(v) ? rmm.setRaise(st, 1) : { ok: true }) }),
    vo: Object.freeze({ reprice: (mode) => vom.reprice(st, mode === 'plus' ? 'plus' : 'cpi'), sweep: (bp) => vom.sweepSet(st, Number(bp) | 0), usd: (v) => vom.setFlag(st, 'usd', Number(v) ? 1 : 0), parc: (v) => vom.setFlag(st, 'parc', Number(v) ? 1 : 0) }),
    fr: Object.freeze({ std: (mode) => frm.setStd(st, mode === 'lean' ? 'lean' : 'full'), check: () => frm.licCheck(st), skip: () => { const w = frm.stateOf(st); return w ? frm.skip(st, w.n) : { ok: false }; }, opskip: () => frm.licSkip(st) }),
    // v1.14 — chapter 15: a big market (sim/scale.js). A card can set the legal reserve (`legal`: 0 | 200 | 500 bp of the sales), answer a claim (`claim`: 'settle' | 'fight') or turn the investor's offer down (`skipinv`). Steps, loans, investors, distributors, buying back and selling are board decisions only.   [ch15]
    sc: Object.freeze({ legal: (bp) => scm.legalSet(st, Number(bp) | 0), claim: (mode) => scm.claimAnswer(st, mode === 'fight' ? 'fight' : 'settle'), skipinv: () => scm.skipInv(st) }),
    recession: Object.freeze({ ask: (id) => rc.ask(st, String(id)), hours: () => rc.staff(st, 'hours'), line: (size) => rc.openLine(st, size === 'b' ? 'b' : 'a') }),
    // v1.11 — chapter 12: a licence to sell in Germany (sim/licence.js). A card can file the application (`apply`: 'solo' | 'cons'), do the fit-out (`fit`: 'basic' | 'full'), take the product certificate (`cert`), start or pause selling (`sell` | `pause`) or let a visit happen (`visit`); the rest are board decisions only.   [ch12]
    licence: Object.freeze({ apply: (how) => lc.apply(st, how === 'cons'), fit: (level) => lc.fit(st, level === 'full' ? 'full' : 'basic'), cert: () => lc.cert(st), sell: () => lc.begin(st), pause: () => lc.pause(st), visit: () => lc.visit(st) }),
    // v1.12 — chapter 13: the third currency (sim/fx.js). A card can open the line to London (`open`: 'a' | 'b'), ask for the UK supplier (`uk`) or set the limit on the open exposure (`limit`, bp of one invoice). Hedges, conversions and closing the line are board decisions only.   [ch13]
    fx: Object.freeze({ open: (size, uk) => fxm.open(st, size === 'b' ? 'b' : 'a', !!uk), uk: () => fxm.setUk(st, true), limit: (bp) => fxm.setLimit(st, Number(bp)), keep: (mode) => fxm.setKeep(st, mode === 'keep' ? 'keep' : 'convert') }),
    day: st.clock ? st.clock.day : null,
    note: (t, d = null) => note(st, String(t), d),
  };
}

/**
 * One month. choice = {
 *   lifestyle: 'frugal'|'normal'|'comfortable',  apply: <job id>,  quit: true,
 *   borrow: {amount (agorot), months, label?},  repay: {loanId | 'arrangement', amount (agorot)},
 *   hours: 'full'|'part',  plan: {extra, study, side, people},  drop: 'extra'|'side'|'study'|'work',     (rules ≥ 2; time.js)
 *   move: 'room'|'rent' — a renter moves to a room in a shared flat, or back to a place of their own (sim/credit.js stepMove),
 *   event: <the answer to the story card; passed to the story hook untouched> }                 — every field optional.
 * hooks = { story(state, ctx) } — optional; docs/life-sim/CONTRACT-story.md.
 * → st (mutated). A game that ended (rules 1: bankrupt) does not move.
 *
 * Since schema 3 the month is two halves that the central clock (../clock.js) runs on their own days:
 *   tickOpen   steps 0–3b — "pay day" (the 1st): plan of the month, economy, work, income, the story hook
 *   tickClose  steps 4–8  — "bills day" (the 10th): borrowing, bills, repayment, clearing, month end
 * Between the two the working record of the month waits in state.cycle (plain JSON, saved with the game).
 * tick() runs both halves back to back — exactly the month of schema 2 (tests: lifesim_golden, lifesim_clock section G) — and
 * is what the bots, the balance tools and month-mode tests use. The board game never calls tick(): it moves time only
 * through clock.advance(), so that nothing scheduled between two dates is jumped over.
 */
export function tick(st, choice = {}, hooks = {}) {
  if (st.status !== 'active') return st;
  if (!choice || typeof choice !== 'object') choice = {};
  if (!st.cycle) tickOpen(st, choice, hooks);
  tickClose(st, choice);
  if (st.clock) st.clock.day = Math.max(st.clock.day, st.month * CAL.monthDays + CAL.billsDom - 1);   // month mode: the clock follows
  return st;
}

/** Steps 0–3b. → true when a month was opened (false: the life has ended, or a month is already open). */
export function tickOpen(st, choice = {}, hooks = {}) {
  if (st.status !== 'active' || st.cycle) return false;
  if (!choice || typeof choice !== 'object') choice = {};
  const R = rulesOf(st);
  st.month += 1;
  const m = st.month, h = st.household, K = (s) => 'm' + m + ':' + s, lifeBefore = h.lifestyle;
  if (choice.lifestyle && ECON.lifestyles.includes(choice.lifestyle)) {
    if (st.arrangement && (choice.lifestyle === 'comfortable' || (st.arrangement.enforced && choice.lifestyle !== 'frugal'))) note(st, 'lifestyle-refused', 'arrangement');   // not while a debt arrangement runs (an enforced one: frugal only)
    else h.lifestyle = choice.lifestyle;
  }
  if (choice.move != null) stepMove(st, choice, K);              // a move happens before the month's bills
  const rec = R.time ? openMonth(st, choice) : null;             // 0

  stepMacro(st);                                                 // 1
  const lifeWas = lifeBefore, appliedWas = st.work.applied;
  const payer = stepWork(st, choice, rec);                       // 2
  const netSalary = stepIncome(st, payer, K, rec);               // 3
  if (R.v5) stepGarnish(st, netSalary, K);                       // 3a (rules ≥ 5) — the pay-day share of an enforced arrangement
  ensureStream(st, 'story');                                     // 3b — two draws every month, hook or no hook
  const card = next(st, 'story'), followUp = next(st, 'story');
  if (hooks && typeof hooks.story === 'function') hooks.story(st, storyCtx(st, choice, rec, card, followUp));
  if (R.v5) {                                                    // 3d (rules ≥ 5) — the kinds of own decision chapter 1 counts (sim/goals.js markOwn)
    if (st.work.applied > appliedWas) markOwn(st, 'job');
    const p = choice.plan && typeof choice.plan === 'object' ? choice.plan : null;
    if ((p && ['extra', 'study', 'side', 'people'].some((k) => p[k] > 0)) || choice.hours === 'part' || h.lifestyle !== lifeWas || choice.move != null) markOwn(st, 'plan');
    if (st.story && st.story.last && Array.isArray(st.story.last.events) && st.story.last.events.some((e) => e.type === 'answered' && !e.auto)) markOwn(st, 'card');
  }
  st.cycle = { m, rec, netSalary };
  return true;
}

/** Steps 4–8. → true when the open month was closed. */
export function tickClose(st, choice = {}) {
  const c = st.cycle;
  if (st.status !== 'active' || !c) return false;
  if (!choice || typeof choice !== 'object') choice = {};
  const m = st.month, h = st.household, K = (s) => 'm' + m + ':' + s, rec = c.rec, netSalary = c.netSalary;
  st.cycle = null;
  const payerLevel = netSalary > 0 && st.job ? st.job.level || 1 : 0;   // the level the month's salary was paid at (read before a job that ended is cleared)
  stepAdvance(st, K, netSalary);                                 // 3c (rules ≥ 5) — a new worker's advance on the first pay
  stepBorrow(st, choice, K);                                     // 4
  const missedNow = stepBills(st, K);                            // 5
  if (st.world) { stepMarket(st); stepStudy(st, rec); stepProperty(st); stepFund(st); }   // 5b (schema 5) — the market's month, tuition and study progress, every property, the fund's fee
  stepRepay(st, choice, K);                                      // 6
  stepSettle(st, K);                                             // 7

  // 8 — month end
  yearlyRaise(st);
  if (h.housing.kind !== 'family' && m > h.housing.since && (m - h.housing.since) % ECON.rentIndexEvery === 0) {   // a year after moving in, never in the month of the move
    h.housing.cost = mulDiv(h.housing.cost, st.macro.cpiPpm, h.housing.cpiAt); h.housing.cpiAt = st.macro.cpiPpm;
    if (rulesOf(st).v5 && h.housing.kind === 'room') {           // rules ≥ 5: a flatmate moves out once a year — the cost of finding the next one, and the room re-let at the market (ECON.v5.room)
      const R5 = ECON.v5.room; h.housing.cost += pctBp(h.housing.cost, R5.riseBp);
      pay(st, K('room-churn'), 'housing', 'שותף עזב: מודעה וחודש שבו החדר עמד ריק', 'X:housing:move', indexed(S(R5.churn), st.macro.cpiPpm)); note(st, 'room-churn', h.housing.cost);
    }
  }
  if (rulesOf(st).v4 && h.housing.kind === 'family') {            // rules ≥ 4: the family home is not free for ever
    if (m >= familyFullMonth(st)) {                               // from here the life pays like any renter: market rent, a renter's living costs, and it may move to a room
      const rent = indexed(S(ECON.housing.rent.rent), st.macro.cpiPpm), was = h.housing.cost;
      h.housing = { kind: 'rent', cost: rent, cpiAt: st.macro.cpiPpm, since: m, full: m };
      note(st, 'family-full', rent - was);
    }
  }
  if (st.job && st.job.ending) st.job = null;
  monthEndCredit(st);
  if (rec) for (const ev of closeMonth(st, rec)) note(st, ev, ev === 'burnout-drop' ? rec.dropped : ev === 'plan-rejected' ? rec.rejected[0].code : st.time.energy);
  const bz = st.chapter || { bizRan: 0, bizNet: 0 }, ran0 = bz.bizRan, net0 = bz.bizNet;    // read before the goals of chapter 1 clear them
  updateGoals(st, netSalary, missedNow);
  if (st.world) {                                                // chapters 2 and up (sim/chapters.js) — state.world only
    const w = st.world, tracks = !!rulesOf(st).tracks, ran = tracks ? ran0 > 0 : ran0 > (w.bizSeen | 0), shop = st.assets.some((a) => a && a.kind === 'business' && a.status === 'active');
    const season = st.assets.some((a) => a && a.status === 'active' && a.kind === 'stake' && a.season && m <= a.season.until);
    if (!tracks) w.bizSeen = ran0;
    markBusiness(st, ran || season, ran && shop && (tracks ? net0 > 0 : true));
    if (w.staff) staff.sync(st);                                // [ch5] an employment that ended since the last payroll is settled on bills day
    updateChapters(st, netSalary, missedNow, { bizNet: tracks ? net0 : 0, level: payerLevel });
  }
  if (rulesOf(st).grants) for (const ms of milestones(st)) note(st, 'advisor-grant', ms.id);      // more questions at a milestone, once each
  stepCollapse(st, K);
  compact(st);
  return true;
}

/** tick() on a copy: the state passed in is never touched (the UI commits the result only after the month is fully computed,
 *  so a refresh or an error in the middle of a month leaves the last saved month intact). */
export function step(st, choice = {}, hooks = {}) { return tick(JSON.parse(JSON.stringify(st)), choice, hooks); }
