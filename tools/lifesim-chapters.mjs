// מסלול חיים — balance of chapters 1–3: scripted lives through the real engine, by background and by track.
//   node tools/lifesim-chapters.mjs [--seeds=200] [--months=144] [--styles=steady,random,…] [--tracks=…] [--bgs=…]
//        [--story=on|off] [--rules=4] [--out=file.json] [--write]
//   STORY ON IS THE DEFAULT MEASUREMENT (since rules 5): the story hook of the game runs every pay day and every style
//   answers the cards (answerCard below); --story=off is the economy alone, kept as the comparison column.
//   (--write: docs/life-sim/data/chapters-<seeds>[-r<rules>][-storyoff].json; chapters-200.json is the rules-4 record made
//    with the story off, chapters-500.json the rules-3 one)
// Every life moves time ONLY through game.advance() (the central clock with every handler), and takes its decisions through
// the same functions the board decisions call (sim/study.js, career.js, property.js, invest.js, business.js). The players
// read only what a player sees (view(st), the open jobs, the quotes) — never a random stream, never a hidden fact.
// Styles: 'steady' and 'spender' are the monthly policies of js/lifesim/bots.js (careful / easy-going: comfortable
// lifestyle, borrows as soon as the bank agrees) — the same track decisions on top of each.
// Tracks:
//   career   a job, the course, a promotion whenever it can be asked — and NOTHING else (no asset, no business)
//   career+  the same, and from chapter 3 one rented storage unit (the cheapest second source of income) — run by an
//            agent while the job is below level 3
//   assets   a job; a storage unit as soon as it can be paid for with a cushion left; the fund with what is above the
//            cushion; a managing agent; in chapter 3 the flat abroad
//   business a job; the first shop whose asking price is covered by cash and by 30 months of the profit the owner states
//            (a buyer who does not check — the engine's own hidden facts then arrive); in chapter 3 the same as career+
//   mixed    course + promotion + storage unit + fund + flat abroad
// HUMAN-LIKE STYLES (the review of work/life-globe, S5) — imperfect players, kept here so every later balance pass is
// measured against them and not only against the two scripted extremes. They read only what a player sees, and their
// "whims" are fixed numbers of the seed, the style and the month (never a stream of the game, never Math.random):
//   random    acts on whim: a third of the months nothing is decided; the lifestyle changes every half year for no reason;
//             the cushion it keeps before buying is anything between none and three months; half the time nothing is
//             inspected; money goes into the fund in arbitrary parts and is pulled out again in a bad month
//   greedy    wants the most, now: every extra shift the body stands and no block for people (until it is worn out),
//             less than half the careful cushion, never inspects, everything above it into the fund — AND LEVERAGE, with
//             what the game already offers: the biggest property the bank will finance at the smallest own share (a
//             studio on a 20-year mortgage, else a storage unit on an 8-year one — up to three), a shop on the seller's instalments
//             at the smallest down payment, and a bank loan that goes into the fund. Its risks are the model's own:
//             the payment moves with prime, an empty month, a repair, a layoff, a fund that falls while the loan stays.
//   hustler   the greedy style as it was measured on rules 4 (extra shifts, a small cushion, no inspection, NO debt) —
//             not in the default grid; kept so the two definitions can be compared (--styles=hustler)
//   cautious  afraid of every mistake: frugal until three months are in hand, a cushion one and a half times the careful
//             one, never borrows, decides only every second month, studies only when rested, always inspects
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from '../js/lifesim/index.js';
import * as PT from '../js/lifesim/sim/partnership.js';
import * as SF from '../js/lifesim/sim/staff.js';
import * as BR from '../js/lifesim/sim/branch.js';          // [ch6]
import { monthlyOutgo } from '../js/lifesim/sim/credit.js';
import * as HM from '../js/lifesim/sim/home.js';                       // [ch7]
import * as CHAP from '../js/lifesim/content/chapters/index.js';      // [ch7] the seam: chapters 5 and 6 are built on other branches
import { seamOpen } from '../js/lifesim/sim/chapters.js';            // [ch7]
import * as XP from '../js/lifesim/sim/export.js';                    // [ch8]
import * as FM from '../js/lifesim/sim/family.js';                    // [ch9]
import * as RC from '../js/lifesim/sim/recession.js';                // [ch11]
import * as LC from '../js/lifesim/sim/licence.js';                  // [ch12]
import * as FX from '../js/lifesim/sim/fx.js';                        // [ch13]
import * as FR from '../js/lifesim/sim/franchise.js';                // [ch14]
import * as SCL from '../js/lifesim/sim/scale.js';                    // [ch15]
import * as CM from '../js/lifesim/sim/commercial.js';               // [ch16]
import * as VOL from '../js/lifesim/sim/volatile.js';                 // [ch17]
import * as QLM from '../js/lifesim/sim/quality.js';                  // [ch18]
import * as HDM from '../js/lifesim/sim/holding.js';                  // [ch19]
import * as CYM from '../js/lifesim/sim/cycle.js';                    // [ch21]
import * as RMM from '../js/lifesim/sim/remote.js';                   // [ch20]
import * as LGM from '../js/lifesim/sim/legacy22.js';                 // [ch22]
import * as SP from '../js/lifesim/sim/supply.js';                    // [ch10]

const G = L.game, P = L.property, S = (x) => x * 100;
/** A fixed number in [0, 1) for a seed, a tag and a month — the "whim" of a human-like style. */
const whim = (st, tag, m = st.month) => { let h = 2166136261 >>> 0; const t = st.seed + ':' + tag + ':' + m; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; };
export const HUMAN = ['random', 'greedy', 'cautious'];
/** What a style changes in the track decisions: how many times the careful cushion, whether it inspects, whether it acts this month. */
const KNOBS = {
  steady: { cushion: () => 1, inspect: () => true, acts: () => true, fund: () => 1, lag: 3 },
  spender: { cushion: () => 1, inspect: () => true, acts: () => true, fund: () => 1, lag: 0 },
  random: { cushion: (st) => whim(st, 'cushion', Math.floor(st.month / 6)) * 1.5, inspect: (st) => whim(st, 'inspect') < 0.5, acts: (st) => whim(st, 'acts') >= 0.33, fund: (st) => whim(st, 'fund'), lag: 18 },
  greedy: { cushion: () => 0.4, inspect: () => false, acts: () => true, fund: () => 1, lag: 12, lever: true },
  hustler: { cushion: () => 0.4, inspect: () => false, acts: () => true, fund: () => 1, lag: 12 },
  cautious: { cushion: () => 1.5, inspect: () => true, acts: (st) => st.month % 2 === 0, fund: () => 0.5, lag: 6 },
};
/**
 * A human looks at the goals screen — late. Once the chapter being played has been open for `lag` months, a human-like
 * style reads what is missing (the same rows the screen shows: sim/chapters.js goalsOf) and, when it is the reserve, keeps
 * the reserve the goal asks for instead of its own habit. → the cash it now wants to hold (0: nothing to hold yet)
 */
function reserveFocus(st, style) {
  const K = KNOBS[style]; if (!K || !K.lag || !st.world || st.world.chapter < 2) return 0;
  const n = st.world.chapter, opened = st.world.opened[n]; if (opened == null || st.month - opened < K.lag) return 0;
  const g = L.chapters.goalsOf(st, n), row = g && g.rows.find((r) => r.id === 'reserve');
  return row && !row.done ? row.need + S(500) : 0;
}
/** The monthly policy of a human-like style (lifestyle, job, credit) on top of what bots.js gives the careful player. */
const HUMAN_POLICY = {
  random(st) {
    const c = L.POLICIES.steady(st); delete c.borrow; delete c.repay;
    const w = whim(st, 'life', Math.floor(st.month / 6)); c.lifestyle = st.arrears.balance > 0 || st.arrangement ? 'frugal' : w < 0.2 ? 'frugal' : w < 0.7 ? 'normal' : 'comfortable';
    if (c.apply && whim(st, 'apply') < 0.3) delete c.apply;                                    // does not get round to it this month
    if (st.job && !st.loans.length && !st.arrangement && whim(st, 'loan') < 0.03) c.borrow = { amount: S(8000), months: 24, label: 'הלוואה' };
    return c;
  },
  greedy(st) {
    const c = L.POLICIES.steady(st), v = L.view(st);
    c.lifestyle = st.arrears.balance > 0 || st.arrangement || st.overdraft.balance > 0 ? 'frugal' : 'normal'; void v;      // never comfortable: every spare shekel is put to work
    return c;
  },
  hustler(st) { return HUMAN_POLICY.greedy(st); },
  cautious(st) {
    const c = L.POLICIES.steady(st), v = L.view(st); delete c.borrow;
    c.lifestyle = st.household.cash >= v.outgo * 3 && !st.arrangement && st.arrears.balance === 0 ? 'normal' : 'frugal';
    return c;
  },
};
const policyOf = (style) => HUMAN_POLICY[style] || L.POLICIES[style];
export const TRACKS = ['career', 'career+', 'assets', 'business', 'mixed'];
export const BGS = ['rich', 'middle', 'poor'];

function monthlyPlan(st, track, mem, style, opt = {}) {
  const c = policyOf(style)(st), out = {};
  if (c.apply) out.apply = c.apply;
  if (c.lifestyle && c.lifestyle !== st.household.lifestyle) out.lifestyle = c.lifestyle;
  if (c.borrow) out.borrow = c.borrow; if (c.repay) out.repay = c.repay;
  const studying = st.study && !st.study.paused, low = st.time.energy <= (style === 'cautious' ? 5 : 4), side = L.business.activeBusiness(st) ? 1 : 0;
  let want = { extra: 0, study: studying && !low ? 2 : 0, side, people: studying && !low ? (st.job ? 0 : 1) : 1 };
  // greedy: works every hour it can stand (a course counts as such) and keeps no block for people — until it is worn out
  // (energy ≤ 3: the promotion screen says so), then it stops the extra shifts and sees people until the energy is back at 6
  if (style === 'greedy' || style === 'hustler') { const e = st.time.energy; if (e <= 3) mem.tired = true; else if (e >= 6) mem.tired = false;
    const x = st.job && (st.job.hours || 'full') === 'full' && st.job.since < st.month && !mem.tired ? (e >= 7 ? 2 : e >= 5 ? 1 : 0) : 0; want = { extra: studying ? 0 : x, study: studying ? 2 : 0, side, people: mem.tired && !studying ? 1 : 0 }; }
  if (style === 'random') { const r = whim(st, 'plan', Math.floor(st.month / 3)); want = { extra: st.job && (st.job.hours || 'full') === 'full' && st.job.since < st.month && r < 0.25 ? 1 : 0, study: studying ? 2 : 0, side, people: r > 0.6 ? 1 : 0 }; if (want.extra + want.study + want.side + want.people + (st.job ? 5 : 0) > 8) want.people = 0; if (want.extra + want.study + want.side + (st.job ? 5 : 0) > 8) want.extra = 0; }
  if (JSON.stringify(want) !== JSON.stringify(st.time.plan)) out.plan = want;
  // A SMALLER HOME FOR A WHILE (the route the game offers a budget that does not close — sim/credit.js stepMove): someone
  // who pays the rent of a place of their own moves to a room in a shared flat when the month's pay does not cover the
  // month's ordinary outgo, or when less than one month of outgo is left in the account — and moves BACK to a place of
  // their own once three months of what that would cost are in the account and the pay covers it with a twentieth to
  // spare (the same convention as the lifestyle of the careful player: frugal while in trouble, normal after).
  // steady / cautious / greedy do both as soon as they see it; random gets round to it in half of the half-years; spender never.
  // --room=stay: never moves back · --room=always: moves whenever the pay leaves less than a tenth, and stays (the
  // optimiser's route: measured once, see docs/life-sim/data/balance-log.md) · --room=off: nobody moves (the rules-4 tables)
  if (opt.room !== false && st.household.housing.kind !== 'family' && !st.arrangement && st.job && style !== 'spender' && (style !== 'random' || whim(st, 'room', Math.floor(st.month / 6)) < 0.5)) {
    const v = L.view(st), h = st.household.housing;
    // cautious (rules ≥ 5, [life-depth] goal 3): when the family-home discount ends it takes the cheapest roof the game
    // offers — a room in a shared flat — rather than a place of its own (it was measured never to move before: it never ran short)
    if (h.kind === 'rent' && style === 'cautious' && L.rulesOf(st).v5 && h.full != null && !mem.roomFirst) { mem.roomFirst = true; out.move = 'room'; }
    else if (h.kind === 'rent') { if (opt.room === 'always' ? v.netPay - v.outgo < v.netPay / 10 : v.netPay + v.support < v.outgo || st.household.cash < v.outgo) out.move = 'room'; }
    else if (opt.room !== 'always' && opt.room !== 'stay' && st.month - h.since >= 6) {
      const ix = (x) => L.money.indexed(S(x), st.macro.cpiPpm), ls = st.household.lifestyle, table = L.rulesOf(st).v5 ? L.ECON.v5.roomLiving : L.ECON.living.room;
      const own = v.outgo + ix(L.ECON.housing.rent.rent) - h.cost + ix(L.ECON.living.rent[ls] - table[ls]);      // what the same month would cost in a place of one's own
      // cautious (rules ≥ 5, [life-depth] goal 3): afraid of every mistake — it does not give up a cheap room for a dearer
      // place until twice the careful buffer is in hand and the pay covers the dearer month with the careful twentieth to
      // spare ([life-tune] L24: "a fifth to spare" was out of reach for a background without family help — a cautious poor
      // life spent 65 % of its months in a room and 75 % ended in one, which made it ₪88–105K richer than the careful
      // player and completed chapter 3 in 86–97 %; balance-log §10)
      const k = style === 'cautious' && L.rulesOf(st).v5 ? { months: 6, spare: 20 } : { months: 3, spare: 20 };
      if (st.household.cash >= own * k.months + ix(L.ECON.housing.rent.cost) && v.netPay + v.support >= own + Math.floor(own / k.spare)) out.move = 'rent';
    }
  }
  // greedy leverage: a bank loan for the fund — the largest the bank agrees to, when no consumer loan is open, once a property is owned
  if (KNOBS[style] && KNOBS[style].lever && (track === 'assets' || track === 'mixed') && st.job && !st.arrangement && st.arrears.balance === 0 && st.overdraft.balance === 0
    && !st.loans.some((l) => !l.kind) && L.property.ownedProps(st).length && st.month - (mem.lastLoan || -99) >= 12) {
    const amt = [40000, 30000, 20000, 10000].map(S).find((a) => L.loanOffer(st, a, 48).ok);
    if (amt) { out.borrow = { amount: amt, months: 48, label: 'הלוואה להשקעה' }; mem.lastLoan = st.month; }
    // (no card loan for the fund: measured — prime + 10 % against a fund that drifts 0.6 % a month loses on average, and the
    //  greedy style is defined by leverage that is rewarded on average; the card company is used for the own share of a
    //  property below, where the rent and the price carry it — tests/lifesim_depth.test.mjs D shows the fund case losing)
  }
  return out;
}
let KNOB = KNOBS.steady;
let FOCUS = 0;
const cushion = (st, months) => Math.max(FOCUS, Math.floor(L.view(st).outgo * months * KNOB.cushion(st)));
function decide(st, track, mem, style = 'steady', opt = {}) {
  KNOB = KNOBS[style] || KNOBS.steady; FOCUS = reserveFocus(st, style);
  if (!KNOB.acts(st)) return;
  if (FOCUS && st.household.cash < FOCUS && st.world.fund.units > 0) { L.invest.sellFund(st, st.world.fund.units); return; }      // read the goals: the reserve first
  const w = st.world, cash = () => st.household.cash, wantsStudy = track === 'career' || track === 'career+' || track === 'mixed';
  const wantsAsset = track === 'assets' || track === 'mixed' || ((track === 'career+' || track === 'business') && w.chapter >= 3);
  if (st.arrangement || st.arrears.balance > 0) return;
  // the course: with a job, and money for the fee and two months
  if (wantsStudy && !st.study && !Object.keys(w.certs).length && st.job && L.rulesOf(st).time) { const q = L.study.enrolQuote(st, 'tech_cert', { scholarship: L.study.scholarship(st, L.study.COURSES[0]) > 0 }); if (q.ok && cash() >= q.deposit + cushion(st, 2)) L.study.enrol(st, 'tech_cert', { scholarship: q.offBp > 0 }); }
  // a promotion whenever it can be asked
  if (track !== 'assets' && st.job && L.career.promoQuote(st).ok) L.career.askPromotion(st);
  // the first shop (business track)
  if (track === 'business' && !L.business.activeBusiness(st) && !mem.hadShop && st.month - (mem.lastShop || -99) >= 4) {
    mem.lastShop = st.month; mem.shopN = (mem.shopN || 0) + 1;
    const inst = L.shopScene.generate(st.seed, mem.shopN, st.macro.cpiPpm, st.clock.day), price = inst.price;
    const fin = KNOB.lever && inst.finance.ok ? inst.finance : null, down = fin ? L.money.pctBp(price, fin.minDownBp) : price;      // greedy: the seller's instalments at the smallest down payment
    if (cash() >= down + cushion(st, 2) && inst.stated.profit * 30 >= price) {
      const h = inst.hidden, events = [{ key: 'lease', type: 'lease', due: inst.created + h.lease.monthsLeft * L.CAL.monthDays, riseBp: h.lease.riseBp, label: 'lease' }];
      if (h.equip.cost > 0) events.push({ key: 'equip', type: 'equip', due: inst.created + h.equip.inDays, amount: h.equip.cost, label: 'equip' });
      if (h.area.kind !== 'none') events.push({ key: 'area', type: h.area.kind, due: inst.created + h.area.inDays, bp: h.area.bp, label: 'area' });
      if (h.debt > 0) events.push({ key: 'debt', type: 'debt', due: st.clock.day + L.SHOP.debtAfterDays, amount: h.debt, label: 'debt' });
      L.business.openBusiness(st, { id: 'biz' + mem.shopN, name: inst.name, type: inst.type, sub: inst.sub, offer: 'sim', price, down, finance: fin ? { months: fin.months, spreadBp: fin.spreadBp } : null, payment: fin ? L.money.annuity(price - down, st.macro.primeBp + fin.spreadBp, fin.months) : 0,
        model: { rev: inst.truth.rev, cogsBp: inst.truth.cogsBp, rent: inst.truth.rent, wages: inst.truth.wages, other: inst.truth.other }, liquidation: inst.liquidation, events });
      mem.hadShop = true;
    }
  }
  // a shop that loses money three months in a row is closed
  const biz = L.business.activeBusiness(st);
  if (biz && !(st.world.staff && st.world.staff.list.some((e) => e.status === 'active')) && biz.history.length >= 3 && biz.history.slice(-3).every((r) => r[2] < 0)) L.business.closeBusiness(st, biz.id);
  // a storage unit, checked first (the engineer's fee), bought in cash with a cushion left
  const owned = P.ownedProps(st), agentRun = track === 'assets' || track === 'mixed' || (w.chapter >= 3 && w.career.top < 3) ? 'agent' : 'self';
  // greedy: the biggest property the bank will finance, at the smallest own share — the studio (even numbers at the
  // agent's desk) on 240 months, else the storage unit on 96 — bought unchecked
  if (KNOB.lever && wantsAsset && owned.filter((p) => p.country === 'il').length < 3 && st.month - (mem.lastOffer || -99) >= 3) {      // … and again, up to three, whenever the bank agrees
    mem.lastOffer = st.month; mem.offerN = (mem.offerN || 0) + 2;
    for (const [kind, n] of [['studio', mem.offerN], ['storage', mem.offerN - 1]]) {
      if (kind === 'storage' && owned.some((p) => p.kind === 'storage')) continue;                // one storage unit at most: after it, only the studio (the bigger loan)
      const o = P.genOffer(st, kind, n), K = L.PROPERTY.kinds[kind], q = P.buyQuote(st, o, { down: L.money.pctBp(o.price, P.minDownOf(st, kind)), months: K.maxMonths, manage: agentRun });
      if (q.ok && cash() >= q.cash + cushion(st, 2)) { P.buy(st, o, { down: q.down, months: q.months, manage: agentRun }); break; }
      // … and when the bank's limit is reached (its smallest own share is not in the account, or its payment limit binds):
      // the second mortgage of a lender outside the bank, whenever one is offered (sim/nonbank.js — rules ≥ 5)
      if (!q.ok && L.rulesOf(st).v5 && opt.nonbank !== false) { let t = L.nonbank.topUpQuote(st, o, { manage: agentRun });
        
        // … all of it: no cushion of its own is kept back — only, once it has read the goals screen (`reserveFocus`, the same
        // late look every human-like style takes), the reserve the goal asks for ([life-tune] L25: the bank route already kept
        // it through cushion(); the lenders' route did not, so a greedy life spent the reserve on the next flat and completed
        // chapter 3 in 5.5–20.5 % on the borrowing tracks) — and when even the reduced own share is not in the account a loan from the card
        // company fills the gap (checked on a copy first: the purchase must still be offered after the loan is signed)
        if (!t.ok && t.reason === 'no-cash' && t.cash && !st.plan.borrow) { const gap = t.cash + FOCUS - cash(), bk = [10000, 20000, 30000, 40000, 50000, 60000].map(S).find((a) => a - L.money.pctBp(a, L.ECON.credit.feeBp) >= gap && L.loanOffer(st, a, 60).ok);
          if (bk) { st.plan.borrow = { amount: bk, months: 60, label: 'הלוואה להון עצמי' }; mem.lastOffer = st.month - 2; mem.offerN -= 2; break; } }      // the bank still lends for it: asked for on bills day, and the same flat is looked at again next month
        if (!t.ok && t.reason === 'no-cash' && t.cash && !st.plan.borrow) { const gap = t.cash + FOCUS - cash(), c = [10000, 20000, 30000, 40000, 50000, 60000].map(S).find((a) => a - L.money.pctBp(a, L.ECON.v5.nonbank.feeBp) >= gap && L.nonbank.quote(st, { sub: 'card', amount: a, months: 60 }).ok);
          if (c) { const cp = JSON.parse(JSON.stringify(st)); L.nonbank.take(cp, { sub: 'card', amount: c, months: 60 }); const t2 = L.nonbank.topUpQuote(cp, o, { manage: agentRun }); if (t2.ok && cp.household.cash >= t2.cash) { L.nonbank.take(st, { sub: 'card', amount: c, months: 60 }); t = L.nonbank.topUpQuote(st, o, { manage: agentRun }); } } }
        if (t.ok && cash() >= t.cash + FOCUS) { P.buy(st, o, t.buy); mem.nb = (mem.nb || 0) + 1; break; }
        // the owner of a shop: a loan with a personal guarantee for the own share, once a year
        if (track === 'business' && st.month - (mem.lastGuar || -99) >= 12) { const g = [60000, 40000, 20000].map(S).map((a) => L.nonbank.quote(st, { sub: 'guarantee', amount: a, months: 60 })).find((x) => x.ok); if (g) { L.nonbank.take(st, { sub: 'guarantee', amount: g.amount, months: 60 }); mem.lastGuar = st.month; mem.nb = (mem.nb || 0) + 1; } } }
    }
  }
  if (!KNOB.lever && wantsAsset && !owned.some((p) => p.kind === 'storage') && st.month - (mem.lastOffer || -99) >= 3) {
    mem.lastOffer = st.month; mem.offerN = (mem.offerN || 0) + 2; const n = mem.offerN - 1;      // odd numbers are storage units at the agent's desk
    const o = P.genOffer(st, 'storage', n), fee = P.inspectFee(st, o), price = o.defect > 0 ? o.price - Math.floor(o.defect * 0.8) : o.price, q = P.buyQuote(st, o, { price });
    const look = KNOB.inspect(st), q2 = look ? q : P.buyQuote(st, o, {});
    if (!look) { if (q2.ok && cash() >= q2.cash + cushion(st, w.chapter >= 2 ? 3 : 2)) P.buy(st, o, { manage: track === 'assets' || track === 'mixed' || (w.chapter >= 3 && w.career.top < 3) ? 'agent' : 'self' }); }
    else if (q.ok && cash() >= q.cash + fee + cushion(st, w.chapter >= 2 ? 3 : 2) + S(1500)) { P.payInspection(st, o, fee); P.buy(st, o, { price, checked: true, manage: track === 'assets' || track === 'mixed' || (w.chapter >= 3 && w.career.top < 3) ? 'agent' : 'self' }); }
  }
  // the flat abroad (chapter 3)
  if ((track === 'assets' || track === 'mixed') && w.chapter >= 3 && !owned.some((p) => p.country !== 'il')) {
    const o = L.worldDecisions.offerOf(st, 'flat_pt');
    if (o) { const q = P.buyQuote(st, o, {}); if (q.ok && cash() >= q.cash + cushion(st, 5)) { P.buy(st, o, {}); w.offerN.flat_pt = o.n; } else if (st.month % 6 === 0 && q.reason !== 'no-cash') w.offerN.flat_pt = o.n; }
  }
  // the fund: once a storage unit is owned, what is above five months of outgo goes in, in steps; it is sold when the
  // cushion is gone, and in chapter 3 when it would pay for the flat abroad (the money arrives three days later)
  if ((track === 'assets' || track === 'mixed') && P.ownedProps(st).some((p) => p.kind === 'storage' || (KNOB.lever && p.country === 'il'))) {
    const spare = cash() - cushion(st, 5), o = w.chapter >= 3 && !P.ownedProps(st).some((p) => p.country !== 'il') ? L.worldDecisions.offerOf(st, 'flat_pt') : null;
    const need = o ? L.invest.payCost(o.price, w.market.eurPpm).total + Math.floor(L.invest.payCost(o.price, w.market.eurPpm).base * 0.04) + cushion(st, 5) : 0;
    if (o && w.fund.units > 0 && cash() + L.invest.fundRealisable(st) >= need) L.invest.sellFund(st, w.fund.units);
    else if (!(o && cash() >= need) && spare >= S(3000) && L.invest.buyQuote(st, S(3000)).ok) L.invest.buyFund(st, Math.max(S(1000), Math.floor(Math.min(style === 'greedy' || style === 'hustler' ? spare : S(10000), spare) * KNOB.fund(st) / S(1000)) * S(1000)));
    else if (style === 'random' && w.fund.units > 0 && whim(st, 'panic') < 0.04) L.invest.sellFund(st, w.fund.units);
    else if (w.fund.units > 0 && cash() < cushion(st, 1)) L.invest.sellFund(st, w.fund.units);
  }
}
/**
 * THE STORY CARD ON THE TABLE (story on): every style answers it from what the card itself shows — the choices on offer,
 * whether each can be paid for, and what it costs now (game.storyCard: `enabled`, `now.cash`, `kind`). Nothing hidden is read.
 *   steady    checks first (a `check` choice when there is one), otherwise the card's own default
 *   cautious  whatever costs the least money now; on a tie the card's default
 *   greedy    whatever brings the most money now; an opportunity is joined with the largest sum it offers
 *   spender   whatever costs the most (treats, gifts, lending)
 *   random    any choice on offer, by whim
 * An unanswered card answers itself with its default after its waiting time (story.js) — `random` leaves a third of them.
 */
function answerCard(st, style, stats) {
  const c = G.storyCard(st); if (!c) return;
  const on = c.choices.filter((x) => x.enabled); if (!on.length) return;
  const cash = (x) => (x.now ? x.now.cash : 0), def = on.find((x) => x.id === c.default) || null;
  const least = () => on.slice().sort((a, b) => cash(b) - cash(a) || (a === def ? -1 : b === def ? 1 : 0))[0], most = () => on.slice().sort((a, b) => cash(a) - cash(b))[0];
  let pick;
  const has = (id) => on.find((x) => x.id === id), CH4 = {
    // chapter 4, from what the card shows: who looks for which partnership, and who signs the written sheet
    c4_partner_intro: { steady: ['shop', 'venture', 'work'], cautious: ['shop', 'work'], greedy: ['work', 'shop', 'venture'], spender: ['venture', 'shop'], random: ['shop', 'venture', 'work'] },
    c4_no_paper_gap: { steady: ['write'], cautious: ['write'], greedy: ['write'], random: ['write'] },
    c4_sheet: { steady: ['written'], cautious: ['written'], greedy: ['verbal', 'written'], spender: ['verbal'], random: ['written', 'verbal'] } };
  const CHANCE = { c4_no_paper_gap: { greedy: 0.9, random: 0.5, spender: 0 } };      // who gets round to writing it down
  if (CH4[c.id] && (style !== 'random' || whim(st, 'c4' + c.id) < 0.75) && !(CHANCE[c.id] && CHANCE[c.id][style] != null && whim(st, 'ch' + c.id) >= CHANCE[c.id][style])) { const want = (CH4[c.id][style] || []).map(has).find(Boolean); if (want) { st.plan.event = { id: c.id, choice: want.id }; if (stats) stats.cards = (stats.cards || 0) + 1; return; } }
  if (style === 'steady') pick = on.find((x) => x.kind === 'check') || def || least();
  else if (style === 'cautious') pick = least();
  else if (style === 'greedy') pick = c.kind === 'opportunity' ? most() : least();
  else if (style === 'spender') pick = most();
  else { if (whim(st, 'card') < 0.33) return; pick = on[Math.floor(whim(st, 'card-pick') * on.length)]; }
  st.plan.event = { id: c.id, choice: pick.id };
  if (stats) stats.cards = (stats.cards || 0) + 1;
}
/** Chapter 4: what each style does with the partnership's own screens (sim/partnership.js): the shared decision of the quarter and a dispute.
 *  The contract itself is proposed and signed by the story cards (answerCard). Reads only the board view the player sees. */
function partnerStep(st, style) {
  if (st.rules < 6 || !(st.world.opened && st.world.opened[4] != null)) return;
  const pv = PT.view(st), a = pv.active; if (!a) return;
  const D = PT;
  if (a.dispute) { const how = style === 'greedy' ? 'concede' : style === 'spender' ? 'concede' : style === 'random' && whim(st, 'ptd') < 0.5 ? 'concede' : 'mediate'; D.resolve(st, a.id, how); return; }
  if (a.dec) {
    const cushion = st.household.cash / Math.max(1, L.view(st).outgo);
    const o = style === 'greedy' ? 'reinvest' : style === 'spender' ? 'distribute' : style === 'cautious' ? (cushion > 3 ? 'distribute' : 'pass') : style === 'random' ? ['distribute', 'reinvest', 'pass'][Math.floor(whim(st, 'ptq') * 3)] : cushion > 2 ? 'reinvest' : 'distribute';
    D.decide(st, a.id, o);
  }
}
/** Chapter 5: what each style does with the staff (sim/staff.js): a stall when it has none, then the hires (the same policies as the chapter 5 report).
 *  cautious: a year of reserve for the stall, the younger employee only with six months of the whole payroll; steady: six months, three months, the
 *  experienced one after a year with a year's payroll; greedy: as soon as the fee is there; random: by whim; spender: like greedy, with no reserve. */
function staffStep(st, style) {
  if (st.rules < 6 || !(st.world.opened && st.world.opened[5] != null)) return;
  const pay = () => SF.activeStaff(st).reduce((t, e) => t + SF.monthCost(e), 0), cash = st.household.cash, out = monthlyOutgo(st), q = (sl) => (SF.quote(st, sl).monthly || 0);
  const shop = st.assets.some((a) => a.kind === 'business' && a.status === 'active'), age = st.month - st.world.opened[5], sty = style === 'spender' ? 'greedy' : style;
  if (!shop) { const r = { cautious: 12, steady: 6, greedy: 1, random: 4 }[sty]; if (cash >= 800000 + r * out && (sty !== 'random' || whim(st, 'stall') < 0.15)) SF.openStall(st); return; }
  // a raise for whoever's morale has slipped (the staff screen shows it): the careful styles do it when there is room in the account, random by whim, greedy and spender never
  if ((sty === 'cautious' || sty === 'steady' || (sty === 'random' && whim(st, 'raise') < 0.3))) for (const sl of ['f', 'm']) { const e = st.world.staff ? st.world.staff.list.find((x) => x.slot === sl) : null; if (e && e.status === 'active' && e.morale <= 2 && cash >= 4 * (out + pay())) SF.raise(st, sl); }
  const want = (slot, months) => SF.canHire(st, slot).ok && cash >= SF.quote(st, slot).fee + months * (out + pay() + q(slot));
  if (sty === 'cautious') { if (want('f', 6)) SF.hire(st, 'f'); }
  else if (sty === 'steady') { if (want('f', 3)) SF.hire(st, 'f'); else if (age >= 12 && want('m', 12)) SF.hire(st, 'm'); }
  else if (sty === 'greedy') { if (want('f', 1)) SF.hire(st, 'f'); if (want('m', 1)) SF.hire(st, 'm'); }
  else if (whim(st, 'hire') < 0.2) { const slot = whim(st, 'slot') < 0.7 ? 'f' : 'm'; if (want(slot, 1)) SF.hire(st, slot); }
}
/** Chapter 6: what each style does with a second branch (sim/branch.js, the functions the cards call). Reads only what the player sees (the quote, the screen).
 *  cautious: opens near, with a year of reserve, a manager at once, one visit a month, closes after six months in the red; steady: near, six months of reserve, a manager at once,
 *  one visit, closes after nine months in the red; greedy: as soon as the opening is there, far when it can, the manager only after the first quarter, two visits, never closes;
 *  random: by whim. A plan of the month keeps the blocks the visits need. */
function branchStep(st, style) {
  if (st.rules < 6 || !(st.world.opened && st.world.opened[6] != null)) return;
  const sty = style === 'spender' ? 'greedy' : style, out = monthlyOutgo(st), cash = st.household.cash, age = st.month - st.world.opened[6], a = BR.branchOf(st);
  if (!a) {
    if (!st.assets.some((x) => x.kind === 'business' && x.status === 'active')) return;
    const w = st.world.branch; if (w && w.round >= 1 && sty !== 'greedy') return;       // the careful styles try once; greedy tries again
    const r = { cautious: 12, steady: 6, greedy: 0, random: 3 }[sty], site = sty === 'greedy' && BR.canOpen(st, 'far').ok ? 'far' : 'near';
    if (sty === 'random' && whim(st, 'br') >= 0.12) return;
    const q = BR.quote(st, site); if (!q.ok || cash < q.total + r * out) return;
    if (BR.act(st, 'open', site, 'even').ok) { const x = BR.branchOf(st); BR.setVisit(st, sty === 'greedy' ? 2 : 1); if (sty !== 'greedy') BR.act(st, 'mgr', SF.activeStaff(st).some((e) => e.slot === 'f') ? 'f' : 'm'); x.br.visit = sty === 'greedy' ? 2 : 1; }
    return;
  }
  if (!a.br.mgr && BR.storyAtom('brCanMgr:f', st)) BR.act(st, 'mgr', 'f'); else if (!a.br.mgr && BR.storyAtom('brCanMgr:m', st)) BR.act(st, 'mgr', 'm');
  if (sty === 'greedy' && a.br.mgr) { const e = st.world.staff ? st.world.staff.list.find((x) => x.slot === a.br.mgr.slot) : null; if (e && e.status === 'active' && e.morale <= 2 && cash >= 3 * out) SF.raise(st, a.br.mgr.slot); }   // greedy keeps the one who runs the branch
  if (a.br.rival && !a.br.rival.how && a.months >= a.br.rival.from) BR.answerRival(st, sty === 'greedy' ? 'ignore' : 'price');
  if (a.br.visit > 0 && sty !== 'greedy' && a.months >= 8 && a.br.mgr) BR.setVisit(st, 1);
  if (a.months >= 6 && sty === 'greedy' && a.br.visit > 1) BR.setVisit(st, 1);
  const red = BR.storyValue('brRed', st), limit = { cautious: 6, steady: 9 }[sty]; if (limit && red >= limit) BR.closeBranch(st, 'player');
  if (a.months >= 3 && !a.br.promo && sty !== 'greedy' && a.months <= 5) BR.promo(st);
  void age;
}

/** [ch7] CHAPTER 7 — what each style does with the home sheet (sim/home.js), reading only what the board shows (HM.view): cautious looks twice, has the engineer check it and buys on a fixed rate only with eight months in hand
 *  (else writes down that it keeps renting); steady buys on a fixed rate with five months left over, or writes the decision down after three looks; spender with two months, fixed; greedy the prime-linked track,
 *  the longest term, the smallest own share, no check, one month left over; random by whim. Whoever owns refinances once (cautious/steady: when the prime has risen a point; greedy never), repairs now (cautious, steady)
 *  or lets it wait (greedy, random half). */
function homeStep(st, style, mem) {
  const w = st.world; if (!w.opened || w.opened[7] == null) return;
  const v = HM.view(st), outgo = Math.max(1, L.view(st).outgo), K = L.ECON.v6.home;
  if (v.owner) {
    if (v.request && (style === 'cautious' || style === 'steady' || style === 'spender' || (style === 'random' && whim(st, 'rep') < 0.5))) HM.repairNow(st);
    if (!v.refiUsed && v.loan && v.loan.track === 'prime' && (style === 'cautious' || style === 'steady') && st.macro.primeBp >= (v.primeAt || 0) + 100) { const q = HM.refiQuote(st, 'fixed'); if (q.ok && st.household.cash >= q.fee + outgo * 3) HM.refinance(st, 'fixed'); }
    return;
  }
  if (v.decision) return;
  if (v.canView && (mem.looks || 0) < 6 && (style !== 'cautious' || st.month % 2 === 0) && !(style === 'random' && whim(st, 'look') < 0.4)) { HM.viewing(st); mem.looks = (mem.looks || 0) + 1; }
  const o = HM.currentOffer(st), look = style === 'cautious' || (style === 'steady' && whim(st, 'look7') < 0.5);
  if (look && !v.inspected) HM.inspect(st);
  const opt = style === 'greedy' ? { track: 'prime', months: 300, downBp: HM.minDownBp(st) } : { track: 'fixed', months: 240, checked: look };
  const q = HM.quote(st, o, opt), left = q.ok ? st.household.cash - q.cash : 0, need = { cautious: 8, steady: 5, spender: 2, greedy: 1, random: 2 }[style] || 5;
  if (q.ok && left >= outgo * need && !(style === 'random' && whim(st, 'buy7') < 0.5)) { HM.buy(st, o, opt); mem.bought = true; return; }
  const waited = mem.looks || 0;
  if (waited >= 3 && style !== 'greedy' && !(style === 'random' && whim(st, 'rent7') < 0.5)) HM.decideRent(st);
  else if (waited >= 6 && style === 'greedy') HM.decideRent(st);
}
/** [ch8] CHAPTER 8 — what each style does with the client abroad (sim/export.js), reading only what the board shows (XP.view): cautious asks for the client's record first, takes the 50 % advance, ships by sea, adds a letter of credit
 *  when the record is the weak one and fixes the rate, and orders only with four months in hand (it passes the offers that ask for ninety days); steady takes the 30 % advance and fixes the rate half the time (hash), with two months in hand;
 *  spender takes the 50 % advance, no extras, one month in hand; greedy takes the terms the client asks for (even ninety days with nothing), no extras, air when the client asked for 30, and orders with whatever is left; random by whim. */
function exportStep(st, style, mem) {
  const w = st.world; if (!w.opened || w.opened[8] == null) return;
  const v = XP.view(st); if (!v.on) return;
  const o = v.offer, outgo = Math.max(1, L.view(st).outgo), pack = { cautious: 'a', steady: 'b', spender: 'a', greedy: o.ask === 30 ? 'a' : o.ask === 60 ? 'b' : 'c', random: ['a', 'b', 'c'][Math.floor(whim(st, 'xpk' + o.n) * 3)] }[style] || 'a';
  if (style === 'cautious' && !o.checked) XP.check(st);
  const rec = style === 'cautious' ? XP.offerOf(st, o.n).rec : 1, cur = XP.currentOffer(st);
  const hedge = style === 'cautious' || (style === 'steady' && whim(st, 'xph' + o.n) < 0.5) || (style === 'random' && whim(st, 'xph' + o.n) < 0.3), lc = style === 'cautious' ? rec === 2 : false;
  const a = { pack, ship: style === 'greedy' && o.ask === 30 ? 'air' : 'sea', lc, hedge }, q = XP.quote(st, cur, a), need = { cautious: 4, steady: 2, spender: 1, greedy: 0.3, random: 1.5 }[style] || 2;
  if ((style === 'cautious' && o.ask === 90) || (style === 'random' && whim(st, 'xps' + o.n) < 0.25)) { XP.skip(st, o.n); return; }
  if (!q.ok || XP.canOrder(st, q) || st.household.cash + q.advNet - q.outlay < outgo * need) { if (!q.ok || (XP.canOrder(st, q) || {}).reason === 'cannot-afford') { mem.xwait = (mem.xwait || 0) + 1; if (mem.xwait >= 3) { XP.skip(st, o.n); mem.xwait = 0; } } return; }
  mem.xwait = 0; XP.order(st, cur, a); mem.orders = (mem.orders || 0) + 1;
}
/** [ch9] CHAPTER 9 — what each style does with the household (sim/family.js), reading only what the board shows (FM.view): cautious signs the family paper, sets the large monthly deposit for the child, takes the wide policy and three months of leave and
 *  keeps a cushion; steady signs the paper, the middle deposit, the basic policy and two months of leave; spender signs nothing, a small deposit, no policy, one month of leave; greedy signs the paper (it is cheap), the small deposit and the basic policy, no leave,
 *  and keeps almost no cushion (its cash goes to the market); random by whim. A decision is made only when the account can bear it (a month of the household's costs stays). */
function familyStep(st, style, mem) {
  const w = st.world; if (!w.opened || w.opened[9] == null) return;
  const v = FM.view(st); if (!v.on) return;
  const cfg = { cautious: { doc: 1, save: 3, ins: 'p2', leave: 3, keep: 3 }, steady: { doc: 1, save: 2, ins: 'p1', leave: 2, keep: 2 }, spender: { doc: 0, save: 1, ins: null, leave: 1, keep: 1 }, greedy: { doc: 1, save: 2, ins: 'p1', leave: 0, keep: 2 },
    random: { doc: whim(st, 'fd') < 0.5 ? 1 : 0, save: Math.floor(whim(st, 'fs') * 4), ins: whim(st, 'fi') < 0.4 ? 'p1' : whim(st, 'fi') < 0.6 ? 'p2' : null, leave: Math.floor(whim(st, 'fl') * 4), keep: 1.5 } }[style] || { doc: 1, save: 1, ins: 'p1', leave: 1, keep: 2 };
  const own = Math.max(1, v.own), cash = st.household.cash;
  if (cfg.leave && !v.leave.booked && v.leave.can) FM.leave(st, cfg.leave);
  if (cfg.doc && !v.doc.done && v.doc.can && cash >= v.doc.fee + own * cfg.keep) FM.signDoc(st);
  if (cfg.ins && !v.ins.active && cash >= own * (cfg.keep + 1) && !(mem.famIns >= 1)) { const r = FM.insure(st, cfg.ins); if (r.ok) mem.famIns = (mem.famIns || 0) + 1; }
  const lvl = cash >= own * (cfg.keep + 1) ? cfg.save : v.save.level > 0 && cash < own * cfg.keep ? 0 : v.save.level;
  if (lvl !== v.save.level) FM.setSave(st, lvl);
}
/** [ch10] CHAPTER 10 — what each style does with the supplier far away (sim/supply.js), reading only what the board shows (SP.view): it orders when the stock on the shelf plus what is on the way covers less than its reorder point and the account can bear the
 *  deposit with some months of the household's costs in hand. cautious asks for the supplier's record, passes a weak supplier and the cheaper one that wants full prepayment, orders the middle size by sea on the usual terms with the rate fixed and reorders at
 *  four and a half months of cover; steady the middle size, the rate fixed half the time, reorder at four; spender the big size on supplier credit, no fixed rate, reorder at four; greedy takes whatever the offer is (the cheaper supplier too), the small size on credit
 *  by air when the shelf is thin, reorder at two and a half months, almost no cash in hand; random by whim. Everyone disputes a broken batch. */
function supplyStep(st, style, mem) {
  const w = st.world; if (!w.opened || w.opened[10] == null) return;
  const v = SP.view(st); if (!v.on) return;
  const o = v.offer, outgo = Math.max(1, L.view(st).outgo), cover = v.line ? v.line.coverBp / 10000 + v.line.inboundM10 / 10 : 0 + 0;
  for (const r of v.rows) if (r.canClaim) SP.claim(st, r.id);
  const open = v.rows.filter((r) => r.stage === 'prod' || r.stage === 'sea' || r.stage === 'port').length, rp = { cautious: 4.5, steady: 4, spender: 4, greedy: 4.5, random: 3 + whim(st, 'spr') * 2 }[style] || 4;
  if (style === 'cautious' && !o.checked) SP.check(st);
  const cur = SP.currentOffer(st), rec = style === 'cautious' ? cur.rec : 1, need = { cautious: 4, steady: 2.5, spender: 1.5, greedy: 0.3, random: 1.5 }[style] || 2;
  if ((style === 'cautious' && (cur.kind === 'cheap' || rec === 2)) || (style === 'steady' && cur.kind === 'cheap') || (style === 'random' && whim(st, 'sps' + cur.n) < 0.2)) { SP.skip(st, cur.n); return; }
  if (v.line && cover > rp) return; if (open >= 2 && style !== 'greedy') return;
  const size = { cautious: 'b', steady: 'b', spender: 'c', greedy: 'a', random: ['a', 'b', 'c'][Math.floor(whim(st, 'spz' + cur.n) * 3)] }[style] || 'b';
  const terms = style === 'spender' || style === 'greedy' || (style === 'random' && whim(st, 'spc' + cur.n) < 0.4) ? 'credit' : 'std', thin = v.line && v.line.coverBp < 10000;
  const a = { size, terms, ship: style === 'greedy' && thin ? 'air' : 'sea', hedge: style === 'cautious' || (style === 'steady' && whim(st, 'sph' + cur.n) < 0.5) || (style === 'random' && whim(st, 'sph' + cur.n) < 0.3) }, q = SP.quote(st, cur, a);
  if (!q.ok || SP.canOrder(st, q) || st.household.cash - q.outlayNow < outgo * need) { if (!q.ok || (SP.canOrder(st, q) || {}).reason === 'cannot-afford') { mem.spwait = (mem.spwait || 0) + 1; if (mem.spwait >= 3) { SP.skip(st, cur.n); mem.spwait = 0; } } return; }
  mem.spwait = 0; SP.order(st, cur, a); mem.sporders = (mem.sporders || 0) + 1;
}
/** [ch11] CHAPTER 11 — what each style does with a downturn that is announced a few months ahead (sim/recession.js, R.view): cautious opens the middle committed line while the window is open and asks the landlord and the shop's lessor to wait only when
 *  it is short of cash; steady opens the small line; spender and random wait for the downturn and ask for everything; greedy never opens a line, asks everyone, cuts the worker's hours. In the downturn a shop's worker is cut by the greedy (release) and the
 *  spender (hours); the cautious keeps them. */
/** [ch12] CHAPTER 12 — what each style does with the licence to sell in Germany (sim/licence.js, LC.view): cautious files with the local consultant at once, does the full fit-out before the inspection, sells only once licensed and takes the product certificate after three months of selling;
 *  steady files alone and does the full fit-out; spender files alone, does the basic fit-out and sells when it is granted; random acts on whim; greedy files alone, sells the same month with no licence and no fit-out and completes it only after the first fine. A failed inspection is asked again by all of them. */
function licStep(st, style, mem) {
  const r = LC.stateOf(st); if (!r || !LC.opened(st)) return; const cash = st.household.cash - st.overdraft.balance, U = Math.max(1, PT.unitOf(st)), v = LC.view(st), gate = (c) => !LC.canSpend(st, c);
  const apply = (cons) => { if (!r.app && !r.licence) { const q = LC.applyQuote(st, cons); if (q.ok && !LC.canApply(st, q) && cash >= (q.fee + q.consFee) + U * 2) { LC.apply(st, cons); mem.licapp = (mem.licapp || 0) + 1; } } };
  const fit = (level) => { const q = LC.fitQuote(st, level); if (q.ok && gate(q.cost) && cash >= q.cost + U * 2) { LC.fit(st, level); mem['licfit' + level] = st.month; } };
  const sell = () => { if (!r.op && r.stop === 0) { const q = LC.startQuote(st); if (q.ok && gate(q.reg)) { LC.begin(st); mem.licsell = (mem.licsell || 0) + 1; } } };
  const redo = () => { if (r.app && r.app.stage === 'failed') { const q = LC.reinspectQuote(st); if (q.ok && gate(q.fee) && cash >= q.fee + U) LC.reinspect(st); } };
  const cert = () => { const q = LC.certQuote(st); if (q.ok && gate(q.fee) && cash >= q.fee + U * 3) { LC.cert(st); mem.liccert = 1; } };
  redo();
  if (style === 'cautious') { apply(true); if (r.app || r.licence) fit('full'); if (r.licence && r.fit === 'full') sell(); if (r.opMonths >= 3) cert(); }
  else if (style === 'steady') { apply(false); if (r.app || r.licence) fit('full'); if (r.licence) sell(); if (r.opMonths >= 6) cert(); }
  else if (style === 'spender') { apply(false); if (r.app) fit('basic'); if (r.licence) sell(); }
  else if (style === 'greedy') { apply(false); sell(); if (r.fines > 0) fit('full'); if (r.opMonths >= 4) cert(); }
  else { const w = (t) => whim(st, 'lc' + t);      // random
    if (w('a') < 0.5) apply(w('b') < 0.3); if ((r.app || r.licence) && w('f') < 0.4) fit(w('g') < 0.5 ? 'basic' : 'full'); if ((r.licence || w('s') < 0.2) && w('t') < 0.6) sell(); if (r.op && w('c') < 0.1) cert(); }
  if (r.fines > 0 && style !== 'spender' && !r.licence === false && r.fit !== 'full') fit('full'); void v;
}
function recStep(st, style, mem) {
  const w = st.world; if (!w.opened || w.opened[11] == null) return;
  const r = RC.stateOf(st); if (!r) return; const ph = RC.phaseAt(r, st.month);
  if (ph === 'soon' && !r.line && !r.lineEver) { const size = { cautious: 'b', steady: 'a' }[style] || (style === 'random' && whim(st, 'rcl') < 0.4 ? 'a' : null); if (size && !RC.canLine(st, RC.lineQuote(st, size))) { RC.openLine(st, size); mem.rcline = (mem.rcline || 0) + 1; } }
  if (ph === 'down' || (ph === 'soon' && style === 'cautious' && st.month >= r.from - 1)) {
    const outgo = Math.max(1, L.view(st).outgo), short = st.household.cash < outgo * 3;
    for (const t of RC.targets(st)) { if (r.ren[t.id]) continue; const want = style === 'greedy' || style === 'spender' || (style === 'random' && whim(st, 'rca' + t.id) < 0.5) || ((style === 'cautious' || style === 'steady') && short); if (want && ph === 'down' && !RC.askQuote(st, t.id).reason) { RC.ask(st, t.id); mem.rcasks = (mem.rcasks || 0) + 1; } }
    if (!r.staff && ph === 'down' && RC.staffQuote(st, 'hours').ok) { const mode = { greedy: 'release', spender: 'hours' }[style] || (style === 'random' && whim(st, 'rcs') < 0.3 ? 'hours' : null); if (mode) { RC.staff(st, mode); mem.rcstaff = mode; } }
  }
}
/** [ch14] CHAPTER 14 — what each style does with a brand owner's offer (sim/franchise.js): cautious and steady sign the small unit with the protected territory and keep the full standard; spender signs the big one with the owner's financing and runs lean; random tosses coins;
 *  greedy signs the small unit with the open territory and the owner's financing and runs lean. Everyone renews when asked, except greedy and random who let it run out; a life with a business hears the operator pitch: cautious and steady check the references first, the others sign at once. */
function frStep(st, style, mem) {
  const w = st.world; if (!w.opened || w.opened[14] == null) return; FR.start(st);
  const f = FR.stateOf(st); if (!f) return; const outgo = Math.max(1, L.view(st).outgo);
  const u = st.contracts.find((c) => c.kind === 'franchise' && c.status === 'active');
  if (!u) {
    const o = FR.currentOffer(st);
    if (o) {
      const size = style === 'spender' ? 'b' : style === 'random' && whim(st, 'frs' + o.n) < 0.4 ? 'b' : 'a', terr = style === 'greedy' || (style === 'random' && whim(st, 'frt' + o.n) < 0.5) ? 'open' : 'prot', fin = style === 'spender' || style === 'greedy' || (style === 'random' && whim(st, 'frf' + o.n) < 0.5);
      const q = FR.quote(st, o.n, size, terr, fin);
      if (q.ok && st.household.cash - q.down >= outgo * (style === 'cautious' ? 8 : style === 'steady' ? 6 : 3)) { if (FR.sign(st, o.n, size, terr, fin).ok) { mem.fru = (mem.fru || 0) + 1; FR.setStd(st, style === 'spender' || (style === 'random' && whim(st, 'frl' + o.n) < 0.5) ? 'lean' : 'full'); } }
      else if (!q.ok && q.reason !== 'cannot-afford' && q.reason !== 'arrangement' && q.reason !== 'busy') FR.skip(st, o.n);
    }
  } else if (u.fr.ren && u.fr.ren.ok === null) { if (style !== 'greedy' && !(style === 'random' && whim(st, 'frr' + u.fr.renewed) < 0.5) && FR.renew(st).ok) mem.frren = (mem.frren || 0) + 1; }
  if (st.contracts.some((c) => c.kind === 'franchisee' && c.status === 'active')) { if (style === 'cautious' && FR.licAuditQuote(st).ok && st.household.cash > outgo * 6) FR.licAudit(st); return; }
  const op = FR.currentOp(st), biz = st.assets && Object.values(st.assets).some((a) => a && a.status === 'active');
  if (op && biz && !st.arrangement) { if ((style === 'cautious' || style === 'steady') && FR.licCheckQuote(st).ok) FR.licCheck(st); if (FR.licQuote(st, 'a').ok && st.household.cash > outgo * 5) { if (FR.licSign(st, 'a').ok) mem.frop = (mem.frop || 0) + 1; } }
}
/** [ch16] CHAPTER 16 — what each style does with a broker's listing (sim/commercial.js): cautious takes a strip of small tenants (or a unit if none comes) with the higher own share and a property manager, checks the references of a new tenant and signs indexed;
 *  steady takes a strip or a centre with the lower own share and a manager; spender and greedy take the centre with the anchor tenant (greedy with the lower own share and no manager, and says no to a cut); random tosses coins. A cut is accepted by cautious and steady. */
function cmStep(st, style, mem) {
  const w = st.world; if (!w.opened || w.opened[16] == null) return; CM.start(st);
  const f = CM.stateOf(st); if (!f) return; const outgo = Math.max(1, L.view(st).outgo), c = CM.propOf(st);
  if (!c) {
    const o = CM.currentOffer(st); if (!o || st.arrangement) return;
    const want = style === 'cautious' ? ['strip'] : style === 'steady' ? ['strip', 'anchor'] : style === 'random' ? ['strip', 'anchor', 'unit'] : ['anchor'];
    const mgr = style === 'cautious' || style === 'steady' || (style === 'random' && whim(st, 'cmm' + o.n) < 0.5), down = style === 'cautious' || (style === 'random' && whim(st, 'cmd' + o.n) < 0.5) ? 5500 : 4000;
    if (!want.includes(o.kind) && o.n < (style === 'greedy' ? 2 : 4)) { CM.skip(st, o.n); return; }
    const q = CM.buyQuote(st, o.n, mgr, down);
    if (q.ok && st.household.cash - q.need >= outgo * (style === 'cautious' ? 6 : style === 'steady' ? 4 : 2)) { if (style === 'cautious' && !q.known && CM.checkQuote(st, null).ok) CM.check(st, null); if (CM.buy(st, o.n, mgr, down).ok) mem.cmbuy = (mem.cmbuy || 0) + 1; }
    else if (!q.ok && q.reason !== 'cannot-afford' && q.reason !== 'arrangement' && q.reason !== 'busy') CM.skip(st, o.n);
    return;
  }
  if (CM.askOf(st)) { if (style === 'cautious' || style === 'steady' || (style === 'random' && whim(st, 'cmc' + f.k) < 0.5)) CM.answer(st, 'cut'); else CM.answer(st, 'hold'); mem.cmask = (mem.cmask || 0) + 1; }
  for (const s of c.cmp.slots) if (!s.tid && s.voidK >= s.wait && st.month >= s.skipM) {
    if (style === 'cautious' && CM.checkQuote(st, s.i).ok && st.household.cash > outgo * 4) CM.check(st, s.i);
    const idx = !(style === 'spender' || style === 'greedy' || (style === 'random' && whim(st, 'cmx' + f.k + s.i) < 0.5)), q = CM.letQuote(st, s.i, idx);
    if (q.ok && st.household.cash > outgo * 2) { if (CM.let_(st, s.i, idx).ok) mem.cmlet = (mem.cmlet || 0) + 1; } else if (!q.ok && q.reason === 'no-offer') { /* wait */ } else if (!q.ok && q.reason !== 'cannot-afford') CM.letSkip(st, s.i);
  }
}
/** [ch13] CHAPTER 13 — what each style does with the line to London (sim/fx.js, FX.view): cautious opens the small line with a UK supplier, sets the smaller limit and fixes the rate on every invoice; steady opens the small line, sets the wider limit and fixes the rate on an invoice only when the exposure is above it;
 *  spender and random open the large line, sit on the pounds and hedge now and then; greedy opens the small line, sets no limit, keeps the pounds and never hedges. */
function fxStep(st, style, mem) {
  const w = st.world; if (!w.opened || w.opened[13] == null) return; FX.start(st);
  const f = FX.stateOf(st); if (!f) return;
  if (!f.line) {
    const outgo = Math.max(1, L.view(st).outgo), size = style === 'cautious' || style === 'steady' || style === 'greedy' ? 'a' : 'b', uk = style === 'cautious';
    if (st.household.cash >= outgo * (size === 'a' ? 3 : 5) && !FX.openQuote(st, size, uk).reason) { FX.open(st, size, uk); mem.fxopen = st.month; }
    const lim = { cautious: 5000, steady: 10000, spender: 10000, random: whim(st, 'fxl') < 0.5 ? 10000 : null }[style]; if (f.line && lim != null) FX.setLimit(st, lim);
    if (f.line && style === 'greedy') FX.setKeep(st, 'keep');
    return;
  }
  if (!f.line.on) return;
  const lim = f.line.limit || 10000;
  if (style === 'cautious' || style === 'steady') {                                  // hedge the side the exposure that will be carried through the month leans to, until it is inside the limit (cautious: well inside)
    const open = (r) => f.hed.some((h) => h.ref === r && h.open), V = Math.max(1, f.line.V);
    const carry = () => { const inv = f.inv.filter((i) => i.due > f.k + 1 && !open('i' + i.id)), pay = f.pay.filter((p) => p.due > f.k + 1 && !open('p' + p.id)), g = inv.reduce((t, i) => t + i.gbp, 0) + f.acct.gbp - pay.reduce((t, p) => t + p.gbp, 0); return { g, bp: Math.floor(Math.abs(g) * FX.spot(st) / 1000000 * 10000 / V), inv, pay }; };
    for (let n = 0; n < 6; n++) {
      const c = carry(); if (c.bp * 10 <= lim * (style === 'cautious' ? 3 : 9)) break;
      const list = (c.g > 0 ? c.inv.map((i) => 'i' + i.id) : c.pay.map((p) => 'p' + p.id)).reverse(), ref = list.find((r) => !FX.hedgeQuote(st, r, 'f').reason); if (!ref) break;
      FX.hedge(st, ref, 'f'); mem.fxh = (mem.fxh || 0) + 1;
    }
    return;
  }
  for (const i of f.inv.slice()) {
    const ref = 'i' + i.id, hed = f.hed.some((h) => h.ref === ref && h.open); if (hed) continue;
    const want = (style === 'spender' && whim(st, 'fxh' + i.id) < 0.25) || (style === 'random' && whim(st, 'fxh' + i.id) < 0.4);
    if (want && !FX.hedgeQuote(st, ref, 'f').reason) { FX.hedge(st, ref, style === 'random' && whim(st, 'fxo' + i.id) < 0.5 ? 'o' : 'f'); mem.fxh = (mem.fxh || 0) + 1; }
  }
}
/** [ch15] CHAPTER 15 — what each style does with the big market (sim/scale.js): cautious pays each step from the account when a cushion remains, builds the small legal reserve and settles every claim; steady does the same but borrows when the account is short;
 *  spender borrows for every step, takes an open distributor, no reserve, and fights half the claims; greedy borrows or sells a share for every step, signs the exclusive distributor, fights every claim and never repays early; random tosses coins.
 *  A life with a loan or an investor that has money to spare repays early or buys back (cautious and steady). */
function scStep(st, style, mem) {
  const w = st.world; if (!w.opened || w.opened[15] == null) return; SCL.start(st);
  const f = SCL.stateOf(st); if (!f || f.sold) return; const outgo = Math.max(1, L.view(st).outgo), cash = st.household.cash, ra = (t) => whim(st, t);
  if (f.claim && !f.claim.mode) { const fight = style === 'greedy' || (style === 'spender' && ra('scc' + f.claim.id) < 0.5) || (style === 'random' && ra('scc' + f.claim.id) < 0.5); const r = SCL.claimAnswer(st, fight ? 'fight' : 'settle'); if (!r.ok && fight) SCL.claimAnswer(st, 'settle'); }
  if (f.lv > 0 && f.lg.bp === 0 && (style === 'cautious' || style === 'steady' || (style === 'random' && ra('scl') < 0.4))) SCL.legalSet(st, style === 'cautious' ? 500 : 200);
  if (f.lv < 3) {
    const want = f.lv === 0 || style === 'greedy' || style === 'spender' || cash > outgo * (style === 'cautious' ? 14 : style === 'steady' ? 10 : 6), order = style === 'cautious' || style === 'steady' ? ['own', 'debt', 'equity'] : style === 'greedy' ? ['debt', 'equity', 'own'] : style === 'spender' ? ['debt', 'own', 'equity'] : ra('scf' + f.lv) < 0.5 ? ['equity', 'debt', 'own'] : ['own', 'debt', 'equity'];
    if (want && cash > outgo * (style === 'cautious' ? 10 : style === 'steady' ? 8 : 3) && !st.arrangement) { for (const fin of order) { if ((style === 'cautious' || style === 'steady') && fin !== 'own' && f.lv === 0 && cash > outgo * 14) continue; const q = SCL.stepQuote(st, fin); if (q.ok && cash - q.down >= outgo * (style === 'cautious' ? 6 : style === 'steady' ? 4 : 1)) { if (SCL.step(st, fin, q.L).ok) { mem['scs' + fin] = (mem['scs' + fin] || 0) + 1; break; } } } }
  }
  if (f.lv > 0 && !f.dist && (style === 'greedy' || style === 'spender' || (style === 'random' && ra('scd') < 0.4))) { const ex = style === 'greedy'; if (SCL.distQuote(st, ex).ok && SCL.distSign(st, ex).ok) mem.scd = (mem.scd || 0) + 1; else if (ex && SCL.distQuote(st, false).ok) { SCL.distSign(st, false); mem.scd = (mem.scd || 0) + 1; } }
  if (f.loan && (style === 'cautious' || style === 'steady') && cash > outgo * (style === 'cautious' ? 12 : 16) && SCL.repayQuote(st, 'all').ok) { SCL.repay(st, 'all'); mem.scr = (mem.scr || 0) + 1; }
  if (f.inv && (style === 'cautious' || style === 'steady') && cash > outgo * 20 && SCL.buyQuote(st).ok) { SCL.buyBack(st); mem.scb = (mem.scb || 0) + 1; }
}
/** [ch17] CHAPTER 17 — what each style does with the branch in a volatile market (sim/volatile.js): cautious opens it with a cushion, keeps the price list on the index, signs a linked contract, sends half home each month and puts the rest in the deposit when a limit is announced;
 *  steady does the same with a quarter; spender never reprices on time, signs a fixed contract, accepts instalments and the supplier's dollars, and sends everything home every second month; greedy prices above the index, signs fixed contracts, keeps the money local in the deposit and never sends it home;
 *  random tosses coins. */
function voStep(st, style, mem) {
  const w = st.world; if (!w.opened || w.opened[17] == null) return; VOL.start(st);
  const f = VOL.stateOf(st); if (!f) return; const outgo = Math.max(1, L.view(st).outgo), cash = st.household.cash, ra = (t) => whim(st, t), v = () => VOL.view(st);
  if (!f.lv && !f.sold) { const k = style === 'cautious' ? 10 : style === 'steady' ? 9 : style === 'greedy' ? 2 : 3; if (cash > outgo * k && !st.arrangement && (style !== 'random' || ra('vo0') < 0.5) && VOL.openQuote(st).ok && cash - VOL.openQuote(st).total >= outgo * (style === 'cautious' || style === 'steady' ? 5 : 1) && VOL.open(st).ok) mem.voo = st.month; return; }
  if (!f.lv) return;
  const view = v(), rp = view.rp, ctl = view.limit;
  if (style !== 'random' || ra('vor' + st.month) < 0.3) { if (rp < (style === 'spender' ? 8300 : 9400) && (style !== 'spender' || ra('vsp' + st.month) < 0.4) && VOL.repriceQuote(st, style === 'greedy' ? 'plus' : 'cpi').ok && VOL.reprice(st, style === 'greedy' ? 'plus' : 'cpi').ok) mem.vor = (mem.vor || 0) + 1; }
  if (!f.ct && (style !== 'random' || ra('voc' + st.month) < 0.1)) { const kind = style === 'cautious' || style === 'steady' ? 'linked' : 'fixed'; if (VOL.contractQuote(st, kind).ok && VOL.contract(st, kind).ok) mem.voc = (mem.voc || 0) + 1; }
  if (style === 'spender' || style === 'greedy') { if (!f.parc) VOL.setFlag(st, 'parc', 1); if (!f.usd && style === 'spender') VOL.setFlag(st, 'usd', 1); }
  const rep = (sh) => { if (VOL.repQuote(st, sh).ok && VOL.repatriate(st, sh).ok) mem.vorep = (mem.vorep || 0) + 1; }, dep = (sh) => { if (VOL.depQuote(st, sh).ok && VOL.deposit(st, sh).ok) mem.vodep = (mem.vodep || 0) + 1; };
  const cashIls = view.cash.ils, warn = ctl.state !== 'normal' || !!ctl.notice;
  if (style === 'cautious' || style === 'steady') {
    if (f.sweep === 0) VOL.sweepSet(st, 5000);
    if (warn && cashIls > outgo * 0.5) { rep('all'); dep('all'); } else if (cashIls > outgo * 2) { rep('a'); if (VOL.stateOf(st).cash > 0 && view.cash.ils > outgo * 3) dep('b'); }
  } else if (style === 'spender') { if (st.month % 2 === 0) rep('all'); }
  else if (style === 'greedy') { if (cash < outgo * 3) rep('b'); else if (cashIls > outgo * 0.25) dep('all'); }
  else { const r = ra('vom' + st.month); if (r < 0.2) rep('b'); else if (r < 0.35) dep('b'); else if (r < 0.4) VOL.sweepSet(st, 2500); }
  if (f.dep && (style === 'greedy' || style === 'spender') && f.cash <= 0 && f.last && f.last.real < 0 && VOL.wdrQuote(st).ok && !VOL.wdrQuote(st).early) VOL.withdraw(st);
}
/** [ch22] CHAPTER 22 — what each style does with handing on and giving (sim/legacy22.js): cautious signs the plan for continuity early, starts mentoring, sets aside three months of cost and a mild monthly grant, and hands the shop on through a managed transition;
 *  steady the same a little later and hands it to a manager; greedy signs nothing until late (the plan with no share for the causes), gives time (the open way) and sells the shop at once; spender gives little and late; random tosses coins. */
function lgStep(st, style, mem) {
  const w = st.world; if (!w.opened || w.opened[22] == null) return; LGM.start(st);
  const f = LGM.stateOf(st); if (!f || LGM.ended(st)) return; const outgo = Math.max(1, L.view(st).outgo), cash = st.household.cash, ra = (t) => whim(st, t), am = f.am;
  const heirs = (sh, min) => { if (!f.heirs && cash > outgo * min && LGM.heirsQuote(st, sh).ok && LGM.heirsSign(st, sh).ok) mem.lgh = st.month; };
  const dep = (lv, min) => { if (f.daf.dep < outgo * (style === 'cautious' ? 9 : style === 'steady' ? 6 : 5) && cash > outgo * min && LGM.depQuote(st, lv).ok && LGM.dep(st, lv).ok) mem.lgd = (mem.lgd || 0) + 1; };
  const plan = (gi) => { if (!f.daf.plan && f.daf.bal > 0 && LGM.planQuote(st, gi, 'mix').ok && LGM.planSet(st, gi, 'mix').ok) mem.lgp = st.month; };
  const ment = (min) => { if (!f.ment.on && f.ment.starts === 0 && cash > outgo * min && LGM.mentQuote(st, true).ok && LGM.mentSet(st, true).ok) mem.lgm = st.month; };
  if (f.ment.on && f.given === 0 && st.plan) st.plan.people = 0;      // the month had no free block: mentoring takes the people-time
  if (process.env.LGDBG && st.seed === +process.env.LGDBG && am % 6 === 0) console.log('LG', style, 'am', am, 'm', st.month, 'nw', L.netWorth(st), 'base', st.world.goals[22] && st.world.goals[22].base.nw, 'cash', cash, 'outgo', outgo, 'dep', f.daf.dep, 'bal', f.daf.bal, 'ment', f.ment.m, 'job', st.job && st.job.hours, 'given', f.given, 'done', Object.keys(st.world.goals[22] ? st.world.goals[22].done : {}).join(','));
  const succ = (kind, after) => { if (!f.succ && am >= after && LGM.succQuote(st, kind).ok && LGM.succDo(st, kind).ok) mem.lgs = kind; };
  if (style === 'cautious') { heirs(1, 4); ment(1.5); if (f.heirs) { dep(1, 9); plan(0); if (f.daf.plan && f.daf.bal < 14 * Math.max(1, f.daf.plan.amt) && am % 6 === 5) dep(0, 12); } succ('trans', 4); }
  else if (style === 'steady') { if (am >= 1) heirs(1, 5); ment(2); if (f.heirs) { dep(1, 10); plan(0); } succ('hand', 6); }
  else if (style === 'greedy') { if (am >= 9) heirs(0, 3); if (am >= 4) ment(2); if (f.heirs && am >= 12) dep(0, 4); plan(0); succ('sell', 3); }
  else if (style === 'spender') { if (am >= 10) heirs(0, 6); if (am >= 12) ment(6); if (f.heirs) { dep(0, 8); plan(0); } }
  else if (style === 'random') { const r = ra('lg' + st.month); if (r < 0.1) heirs(r < 0.05 ? 0 : 1, 3); else if (r < 0.2) ment(3); else if (r < 0.3) dep(r < 0.25 ? 0 : 1, 5); else if (r < 0.35) plan(0); else if (r < 0.38) succ('hand', 0); }
}
/** [ch20] CHAPTER 20 — what each style does with the remote team (sim/remote.js): cautious opens through an agency with a cushion, grows to three, writes the handover as soon as it can, and the full process later; steady the same without the full process;
 *  greedy opens direct as early as cash allows, grows to four fast and writes nothing until late (the open way, if it works); spender opens late through an agency and stays small; random tosses coins. */
function rmStep(st, style, mem) {
  const w = st.world; if (!w.opened || w.opened[20] == null) return; RMM.start(st);
  const f = RMM.stateOf(st); if (!f) return; const outgo = Math.max(1, L.view(st).outgo), cash = st.household.cash, ra = (t) => whim(st, t);
  if (!f.lv && !f.closed) {
    const k = style === 'cautious' ? 10 : style === 'steady' ? 9 : style === 'greedy' ? 2 : 4, model = style === 'greedy' ? 'di' : style === 'random' ? (ra('rmmod') < 0.5 ? 'di' : 'ag') : 'ag', q = RMM.openQuote(st, model);
    if (cash > outgo * k && !st.arrangement && (style !== 'random' || ra('rm0') < 0.5) && q.ok && cash - q.total >= outgo * (style === 'cautious' || style === 'steady' ? 5 : 1) && RMM.open(st, model).ok) mem.rmo = st.month; return;
  }
  if (!f.lv) return; const n = f.team.length;
  const hire = (target, min) => { if (n < target && cash > outgo * min && RMM.hireQuote(st).ok && RMM.hire(st).ok) mem.rmh = (mem.rmh || 0) + 1; };
  const doc = (lv, min) => { if (RMM.docQuote(st, lv).ok && cash > outgo * min && RMM.docWrite(st, lv).ok) mem.rmd = (mem.rmd || 0) + 1; };
  if (style === 'cautious' || style === 'steady') { if (f.am >= 1) doc(1, 5); hire(3, 6); if (f.docs[1] != null && f.am >= (style === 'cautious' ? 8 : 10)) doc(2, style === 'cautious' ? 8 : 5); }
  else if (style === 'greedy') { hire(4, 2); if (f.am >= 10 && ra('rmd' + st.month) < 0.2) doc(1, 2); }
  else if (style === 'spender') { hire(2, 4); }
  else if (style === 'random') { const r = ra('rmm' + st.month); if (r < 0.15) hire(3, 3); else if (r < 0.25) doc(1, 3); else if (r > 0.97 && f.team.length > 1 && RMM.cutQuote(st).ok) RMM.cut(st); }
}
/** [ch18] CHAPTER 18 — what each style does with the trade line from Japan (sim/quality.js): cautious opens it with a cushion, signs the long-term contract at once and renews it every year, starts the quality check once the cash allows;
 *  steady does the same without the check unless returns hurt; spender buys from cheap suppliers only and never checks; greedy buys cheap and adds the quality check after a while (the open way), never signs; random tosses coins. */
function qlStep(st, style, mem) {
  const w = st.world; if (!w.opened || w.opened[18] == null) return; QLM.start(st);
  const f = QLM.stateOf(st); if (!f) return; const outgo = Math.max(1, L.view(st).outgo), cash = st.household.cash, ra = (t) => whim(st, t);
  if (!f.lv && !f.closed) { const k = style === 'cautious' ? 10 : style === 'steady' ? 9 : style === 'greedy' ? 2 : 3; if (cash > outgo * k && !st.arrangement && (style !== 'random' || ra('ql0') < 0.5) && QLM.openQuote(st).ok && cash - QLM.openQuote(st).total >= outgo * (style === 'cautious' || style === 'steady' ? 5 : 1) && QLM.open(st).ok) mem.qlo = st.month; return; }
  if (!f.lv) return;
  const lt = (min) => { if (cash > outgo * min && QLM.ltQuote(st).ok && QLM.lt(st).ok) mem.qlct = (mem.qlct || 0) + 1; };
  if (style === 'cautious' || style === 'steady') { if (!f.ct || f.ct.term - f.ct.k <= 2) lt(style === 'cautious' ? 6 : 5); if (style === 'cautious' && !f.inv && f.am >= 3 && cash > outgo * 8 && QLM.invQuote(st).ok) { QLM.inv(st); mem.qli = (mem.qli || 0) + 1; } if (style === 'steady' && !f.inv && f.last && f.last.d >= 600 && cash > outgo * 6 && QLM.invQuote(st).ok) { QLM.inv(st); mem.qli = (mem.qli || 0) + 1; } }
  else if (style === 'greedy') { if (!f.inv && f.am >= 4 && cash > outgo * 2 && QLM.invQuote(st).ok) { QLM.inv(st); mem.qli = (mem.qli || 0) + 1; } }
  else if (style === 'random') { const r = ra('qlm' + st.month); if (!f.ct && r < 0.12) lt(4); else if (f.ct && f.ct.term - f.ct.k <= 2 && r < 0.5) lt(4); else if (!f.inv && r > 0.9 && QLM.invQuote(st).ok) { QLM.inv(st); mem.qli = (mem.qli || 0) + 1; } else if (f.inv && r < 0.03) QLM.invStop(st); }
}
/** [ch21] CHAPTER 21 — what each style does with the line in Australia (sim/cycle.js): cautious opens it with fixed costs, builds the reserve to its rule and a half and signs a forward sale once; steady builds the reserve every other month; spender expands when the months are busy and keeps no reserve;
 *  greedy opens with costs by use, expands in a busy month and sells in a quiet one (it tries to time the cycle); random tosses coins. */
export function cyStep(st, style, mem) {
  const w = st.world; if (!w.opened || w.opened[21] == null) return; CYM.start(st);
  const f = CYM.stateOf(st); if (!f) return; const outgo = Math.max(1, L.view(st).outgo), cash = st.household.cash, ra = (t) => whim(st, t), dec = (x) => CYM.decide(st, x), ok = (x) => CYM.quote(st, x).ok;
  if (!f.on && !f.closed) { const k = style === 'cautious' ? 10 : style === 'steady' ? 9 : style === 'greedy' ? 2 : 3; const o = style === 'greedy' ? { what: 'open', prem: 'use', lab: 'contr' } : { what: 'open' }; const q = CYM.quote(st, o);
    if (cash > outgo * k && !st.arrangement && (style !== 'random' || ra('cy0') < 0.5) && q.ok && cash - q.setup >= outgo * (style === 'cautious' || style === 'steady' ? 5 : 1) && dec(o).ok) mem.cyo = st.month; return; }
  if (!f.on || f.closed) return; const d = f.hist.length ? f.hist[f.hist.length - 1][1] : 10000, rule = CYM.ruleNeed(st, f), fv = CYM.fundValue(st, f);
  if (style === 'cautious' || style === 'steady') { const every = style === 'cautious' ? 1 : 2; if (f.am % every === 0 && fv < rule * (style === 'cautious' ? 1.5 : 1.2) && cash > outgo * (style === 'cautious' ? 4 : 3) && ok({ what: 'deposit', n: 2 })) dec({ what: 'deposit', n: 2 });
    if (style === 'cautious' && f.am >= 6 && !f.contract && f.fwds === 0 && ok({ what: 'forward', n: 12 })) dec({ what: 'forward', n: 12 }); }
  if (style === 'spender' || style === 'greedy') { if (d >= 11000 && cash > outgo * 3 && ok({ what: 'buy', n: 1 })) dec({ what: 'buy', n: 1 }); if (d < 8500 && f.add > 0 && ok({ what: 'sell', n: 1 })) dec({ what: 'sell', n: 1 }); }
  if (style === 'random') { const r = ra('cyr' + st.month); if (r < 0.1 && ok({ what: 'deposit', n: 1 })) dec({ what: 'deposit', n: 1 }); else if (r < 0.18 && ok({ what: 'buy', n: 1 })) dec({ what: 'buy', n: 1 }); else if (r < 0.26 && ok({ what: 'sell', n: 1 })) dec({ what: 'sell', n: 1 }); else if (r < 0.3 && ok({ what: 'forward', n: 6 })) dec({ what: 'forward', n: 6 }); else if (r < 0.34 && ok({ what: 'withdraw', share: 5000 })) dec({ what: 'withdraw', share: 5000 }); }
  if (f.buys.length > (mem.cybuys || 0)) mem.cybuys = f.buys.length;
}
/** [ch19] CHAPTER 19 — what each style does with the holding company (sim/holding.js): cautious sets it up with a cushion, opens Europe and the UK, funds every entity to its buffer, keeps it there and sends home only what is above it;
 *  steady does the same with Europe alone at first and looks every other month; spender opens every branch and funds each once; greedy opens all three at once, moves to a credit line, funds the minimum and sends home everything it can; random tosses coins. */
export function hdStep(st, style, mem) {
  const w = st.world; if (!w.opened || w.opened[19] == null) return; HDM.start(st);
  const f = HDM.stateOf(st); if (!f) return; const outgo = Math.max(1, L.view(st).outgo), cash = st.household.cash, ra = (t) => whim(st, t), dec = (x) => HDM.decide(st, x), ok = (x) => HDM.quote(st, x).ok;
  if (!f.on && !f.closed) { const k = style === 'cautious' ? 10 : style === 'steady' ? 9 : style === 'greedy' ? 2 : 3; const q = HDM.quote(st, { what: 'setup' }); if (cash > outgo * k && !st.arrangement && (style !== 'random' || ra('hd0') < 0.5) && q.ok && cash - q.total >= outgo * (style === 'cautious' || style === 'steady' ? 5 : 1) && dec({ what: 'setup' }).ok) mem.hdo = st.month; return; }
  if (!f.on) return;
  const want = style === 'cautious' ? ['eu', 'uk'] : style === 'steady' ? ['eu', 'uk'] : style === 'greedy' || style === 'spender' ? ['eu', 'uk', 'br'] : ['eu', 'uk', 'br'].filter((e) => ra('hds' + e) < 0.6);
  const keep = style === 'cautious' ? 4 : style === 'steady' ? 3 : style === 'greedy' ? 1 : 2;
  for (const e of want) { if (!f.e[e].open && (style !== 'steady' || e === 'eu' || f.am >= 6) && cash > outgo * (keep + 2) && ok({ what: 'sub', e }) && dec({ what: 'sub', e }).ok) mem.hdsubs = (mem.hdsubs || 0) + 1; }
  if (style === 'greedy' && f.mode === 'dep' && f.am >= 1 && ok({ what: 'mode' })) dec({ what: 'mode' });
  if (style === 'random' && f.am >= 3 && ra('hdm' + st.month) < 0.04 && ok({ what: 'mode' })) dec({ what: 'mode' });
  const act = style === 'steady' ? st.month % 2 === 0 : true, ents = HDM.ENT.filter((e) => f.e[e].open);
  if (act && style !== 'spender') for (const e of ents) {
    const E = f.e[e], buf = HDM.bufOf(st, f, e), c = HDM.costOf(st, f, e), fund = style === 'greedy' ? E.cash < c : E.cash < buf + c * (style === 'random' ? 0 : 1);
    if (style === 'random' && ra('hdf' + e + st.month) > 0.4) continue;
    if (fund && cash > outgo * keep && ok({ what: 'cap', e, n: style === 'greedy' ? 1 : 2 })) { const r = dec({ what: 'cap', e, n: style === 'greedy' ? 1 : 2 }); if (r.ok) mem.hdcap = (mem.hdcap || 0) + 1; }
  }
  if (style === 'spender' && f.am < 2) for (const e of ents) if (f.e[e].cash < HDM.costOf(st, f, e) && ok({ what: 'cap', e, n: 1 })) dec({ what: 'cap', e, n: 1 });
  const send = (e, keepC) => { const E = f.e[e], c = HDM.costOf(st, f, e), keep = style === 'greedy' ? 0 : HDM.bufOf(st, f, e) + Math.floor(c * keepC), xMax = Math.min(E.cash, E.ret), spare = Math.min(E.cash - keep, xMax); if (spare <= 0 || xMax <= 0) return; const share = Math.max(1, Math.min(10000, Math.floor(spare * 10000 / xMax))); if (ok({ what: 'div', e, share })) { const r = dec({ what: 'div', e, share }); if (r.ok) { if (e === 'sg') mem.hhome = (mem.hhome || 0) + 1; else mem.hdivs = (mem.hdivs || 0) + 1; } } };
  const every = style === 'cautious' || style === 'greedy' ? 1 : style === 'steady' ? 2 : 3;
  if (style !== 'spender' && f.am % every === 0 && (style !== 'random' || ra('hdd' + st.month) < 0.6)) { const kc = style === 'steady' ? 0.5 : style === 'cautious' ? 0.8 : 1; for (const e of ['eu', 'uk', 'br']) if (f.e[e].open) send(e, kc); send('sg', style === 'steady' ? 1 : 1.5); }
}
/** One life. → {opened:{2: month|null, 3: month|null}, done3: month|null, healthy, end:{…}}. opt.story: the story hook of the
 *  game runs every pay day (the default since rules 5); false: the economy alone (`hooks: {}`), the comparison column. */
export function life(seed, bg, track, months, style = 'steady', opt = {}) {
  const st = L.generateOpening(seed, { bg, ...(opt.rules ? { rules: opt.rules } : {}) }), mem = {}, story = opt.story !== false, env = story ? undefined : { hooks: {} };
  let bad = 0, low = st.household.cash, halt = false;
  const TOP = opt.ch22 ? 22 : opt.ch21 ? 21 : opt.ch20 ? 20 : opt.ch19 ? 19 : opt.ch18 ? 18 : opt.ch17 ? 17 : opt.ch16 ? 16 : opt.ch15 ? 15 : opt.ch14 ? 14 : opt.ch13 ? 13 : opt.ch12 ? 12 : opt.ch11 ? 11 : opt.ch10 ? 10 : opt.ch9 ? 9 : opt.ch8 ? 8 : opt.ch7 ? 7 : 0, T7 = TOP ? CHAP.CHAPTERS.map((c) => (c.n >= 5 && c.n < TOP ? Object.freeze({ ...c, status: 'built', goals: CHAP.CHAPTERS[3].goals, fromRules: 6 }) : c)) : null, seam = (fn) => (T7 ? CHAP.withChapters(T7, fn) : fn());      // [ch7] opt.ch7: chapters 5 and 6 stand as copies of chapter 4's goals and chapter 7 opens when chapter 4 is done
  for (let m = 0; m < months && st.status === 'active' && !halt; m++) seam(() => {
    delete st.plan.move; Object.assign(st.plan, monthlyPlan(st, track, mem, style, opt));
    if (T7 && st.world.opened[TOP] == null && st.world.goals[4] && st.world.goals[4].completed != null) { seamOpen(st, TOP); mem.open7 = st.month; }      // [ch7] [ch8] TOP: the chapter the seam opens
    if (story) { answerCard(st, style, mem); partnerStep(st, style); if (!T7) { staffStep(st, style); branchStep(st, style); } if (!T7 || TOP === 7) homeStep(st, style, mem); if (!T7 || TOP === 8) exportStep(st, style, mem); if (!T7 || TOP === 9) familyStep(st, style, mem); if (!T7 || TOP === 10) supplyStep(st, style, mem); if (!T7 || TOP === 11) recStep(st, style, mem); if (!T7 || TOP === 12) licStep(st, style, mem); if (!T7 || TOP === 13) fxStep(st, style, mem); if (!T7 || TOP === 14) frStep(st, style, mem); if (!T7 || TOP === 15) scStep(st, style, mem); if (!T7 || TOP === 16) cmStep(st, style, mem); if (!T7 || TOP === 17) voStep(st, style, mem); if (!T7 || TOP === 18) qlStep(st, style, mem); if (!T7 || TOP === 19) hdStep(st, style, mem); if (!T7 || TOP === 20) rmStep(st, style, mem); if (!T7 || TOP === 21) cyStep(st, style, mem); if (!T7 || TOP === 22) lgStep(st, style, mem); }      // real order: every step acts only once its chapter is open; the seam (--ch7/8/9=on) keeps the old isolated measurement
    if (BR.branchOf(st) && BR.branchOf(st).br.visit > 0) st.plan.side = Math.min(3, Math.max(st.plan.side | 0, BR.branchOf(st).br.visit + BR.branchOf(st).br.visit + 0 + (BR.branchOf(st).br.site === 'far' ? 1 : 0)) );
    decide(st, track, mem, style, opt);
    G.advance(st, L.CAL.monthDays, env);
    if (opt.onMonth) opt.onMonth(st, m);
    if (opt.stop && opt.stop(st)) { halt = true; return; }                     // [ch5] a caller that plays on from a state (tools/lifesim-ch5.mjs)
    if (st.household.cash < low) low = st.household.cash;
    if (m % 12 === 11 && L.problems(st).length) bad++;
  });
  const w = st.world, g3 = w.goals[3];
  if (opt.peek) opt.peek(st, mem);
  const g4 = w.goals[4], g5 = w.goals[5], g6 = w.goals[6], g7 = w.goals[7], g8 = w.goals[8], g9 = w.goals[9], g10 = w.goals[10], g11 = w.goals[11], g12 = w.goals[12], g13 = w.goals[13], g14 = w.goals[14], g15 = w.goals[15], g16 = w.goals[16], g17 = w.goals[17], g18 = w.goals[18], g19 = w.goals[19], g21 = w.goals[21], g20 = w.goals[20], g22 = w.goals[22];
  return { path6: g6 ? (g6.c.path6 | 0) : 0, opened6: w.opened[6] == null ? null : w.opened[6], done6: g6 && g6.completed != null ? g6.completed : null, g6: g6 ? Object.keys(g6.done) : [], br6: w.branch ? w.branch.round : 0, brRun6: w.branch ? w.branch.c.best : 0, brClosed6: w.branch ? w.branch.c.closed : 0, opened5: w.opened[5] == null ? null : w.opened[5], done5: g5 && g5.completed != null ? g5.completed : null, g5: g5 ? Object.keys(g5.done) : [], hired5: w.staff ? w.staff.c.hired : 0, opened4: w.opened[4] == null ? null : w.opened[4], done4: g4 && g4.completed != null ? g4.completed : null, partnered: PT.view(st).proposals.length + (st.contracts || []).filter((c) => c.kind === 'partnership' && c.status !== 'proposed' && c.status !== 'declined').length, g4: g4 ? Object.keys(g4.done) : [],
    opened2: w.opened[2] == null ? null : w.opened[2], opened3: w.opened[3] == null ? null : w.opened[3], done3: g3 && g3.completed != null ? g3.completed : null, bad: bad + (seam(() => L.problems(st).length) ? 1 : 0),
    nw: L.netWorth(st), written: st.record.written || 0, top: w.career.top, cert: Object.keys(w.certs).length > 0, props: w.props.length, sold: w.props.filter((p) => p.status === 'sold').length, fund: w.fund.units > 0, arr: st.record.arrangements, nb: mem.nb || 0, forced: w.props.filter((p) => p.sold && p.sold.lender).length, enforced: st.record.enforced || 0, debt: L.liabilities(st),
    g2: w.goals[2] ? Object.keys(w.goals[2].done) : [], g3: g3 ? Object.keys(g3.done) : [],
    opened7: w.opened[7] == null ? null : w.opened[7], done7: g7 && g7.completed != null ? g7.completed : null, g7: g7 ? Object.keys(g7.done) : [], bought7: !!mem.bought, home7: (w.props || []).some((p) => p.home && p.status !== 'sold'),      // [ch7]
    opened8: w.opened[8] == null ? null : w.opened[8], done8: g8 && g8.completed != null ? g8.completed : null, g8: g8 ? Object.keys(g8.done) : [], opened9: w.opened[9] == null ? null : w.opened[9], done9: g9 && g9.completed != null ? g9.completed : null, g9: g9 ? Object.keys(g9.done) : [], fam9: w.fam ? { doc: w.fam.will != null, lvl: w.fam.sv.lvl, ins: !!FM.activePolicy(st), leave: !!w.fam.leave, gap: !!w.fam.gap } : null, plan9: g9 ? g9.c.fam | 0 : 0,
    opened10: w.opened[10] == null ? null : w.opened[10], done10: g10 && g10.completed != null ? g10.completed : null, g10: g10 ? Object.keys(g10.done) : [], sup10: w.sup ? { orders: mem.sporders || 0, best: w.sup.best, out: w.sup.out, pl: w.sup.pl } : null,      // [ch10]
    opened11: w.opened[11] == null ? null : w.opened[11], done11: g11 && g11.completed != null ? g11.completed : null, g11: g11 ? Object.keys(g11.done) : [], rec11: w.rec ? { line: !!mem.rcline, asks: mem.rcasks || 0, staff: mem.rcstaff || null, lay: !!(w.rec.lay && w.rec.lay.hit), dirty: w.rec.dirty, enf: w.rec.enf, through: RC.through(st) } : null,      // [ch11]
    opened12: w.opened[12] == null ? null : w.opened[12], done12: g12 && g12.completed != null ? g12.completed : null, g12: g12 ? Object.keys(g12.done) : [], lic12: w.lic ? { app: mem.licapp || 0, sell: mem.licsell || 0, granted: !!w.lic.licence, full: w.lic.fit === 'full', fines: w.lic.fines, fixes: w.lic.fixes, missed: w.lic.missed, cert: !!mem.liccert, lesson: LC.lesson(st), alt: w.lic.fines > 0 && w.lic.fixes > 0 && LC.lesson(st) && w.lic.lm < 12 } : null,      // [ch12]
    opened13: w.opened[13] == null ? null : w.opened[13], done13: g13 && g13.completed != null ? g13.completed : null, g13: g13 ? Object.keys(g13.done) : [], fx13: w.fx ? { line: !!w.fx.line, hedges: mem.fxh || 0, limit: w.fx.line ? w.fx.line.limit : null, best: w.fx.best, alt: w.fx.alt, paid: w.fx.paidN, uk: !!(w.fx.line && w.fx.line.uk), res: FX.result(st), lesson: FX.lessonDone(st) } : null,      // [ch13]
    opened14: w.opened[14] == null ? null : w.opened[14], done14: g14 && g14.completed != null ? g14.completed : null, g14: g14 ? Object.keys(g14.done) : [], fr14: w.fr ? { units: mem.fru || 0, ren: mem.frren || 0, ops: mem.frop || 0, best: w.fr.best, alt: w.fr.altBest, pass: w.fr.aud.pass, fail: w.fr.aud.fail, pl: w.fr.pl, lesson: FR.lessonDone(st) } : null,      // [ch14]
    opened15: w.opened[15] == null ? null : w.opened[15], done15: g15 && g15.completed != null ? g15.completed : null, g15: g15 ? Object.keys(g15.done) : [], sc15: w.sc ? { lv: w.sc.lv, steps: w.sc.steps, loans: w.sc.loans, eqs: w.sc.eqs, dist: !!mem.scd, own: mem.scsown || 0, best: w.sc.best, alt: w.sc.altBest, pl: w.sc.pl, claims: w.sc.cl.n, ans: w.sc.cl.ans, def: w.sc.cl.def, lg: w.sc.lg.bal > 0 || w.sc.lg.bp > 0, call: w.sc.hist.some((h) => h[1] === 'call'), raise: w.sc.hist.some((h) => h[1] === 'raise'), ratchet: w.sc.hist.some((h) => h[1] === 'ratchet'), lesson: SCL.lessonDone(st), cash: st.household.cash } : null,      // [ch15]
    opened16: w.opened[16] == null ? null : w.opened[16], done16: g16 && g16.completed != null ? g16.completed : null, g16: g16 ? Object.keys(g16.done) : [], cm16: w.cm ? { buys: mem.cmbuy || 0, lets: mem.cmlet || 0, asks: mem.cmask || 0, best: w.cm.best, alt: w.cm.altBest, late: w.cm.cnt.late, gone: w.cm.cnt.gone, sold: w.cm.cnt.sold, res: CM.result(st), lesson: CM.lessonDone(st) } : null,      // [ch16]
    opened17: w.opened[17] == null ? null : w.opened[17], done17: g17 && g17.completed != null ? g17.completed : null, g17: g17 ? Object.keys(g17.done) : [], vo17: w.vo ? { lv: w.vo.lv, opens: w.vo.opens, reprices: w.vo.reprices, cts: w.vo.cts, sent: w.vo.repT > 0, rep: mem.vorep || 0, dep: mem.vodep || 0, best: w.vo.best, alt: w.vo.alt0, done: w.vo.done === 1, prBest: w.vo.prBest, hBest: w.vo.hBest, ctl: w.vo.hist.filter((h) => String(h[1]).startsWith('ctl-') && h[1] !== 'ctl-end' && h[1] !== 'ctl-notice').length, am: w.vo.am, res: VOL.result(st), cash: st.household.cash } : null,      // [ch17]
    opened21: w.opened[21] == null ? null : w.opened[21], done21: g21 && g21.completed != null ? g21.completed : null, g21: g21 ? Object.keys(g21.done) : [], cy21: w.cy ? { on: w.cy.on, am: w.cy.am, downs: w.cy.downs, main: w.cy.mainOk, alt: w.cy.altOk, done: w.cy.done === 1, frBest: w.cy.frBest, fwds: w.cy.fwds, buys: w.cy.add, tried: w.cy.tried, sells: w.cy.sells, miss: w.cy.missN, loss: w.cy.lossN, deps: w.cy.deps, res: CYM.result(st), year: w.cy.yearBest, prem: w.cy.prem, lab: w.cy.lab } : null,      // [ch21]
    opened19: w.opened[19] == null ? null : w.opened[19], done19: g19 && g19.completed != null ? g19.completed : null, g19: g19 ? Object.keys(g19.done) : [], hd19: w.hd ? { on: w.hd.on, subs: ['eu', 'uk', 'br'].filter((e) => w.hd.e[e].open).length, best: w.hd.best, alt: w.hd.altBest, done: w.hd.done === 1, home: w.hd.homeNet, covers: w.hd.covers, urgent: w.hd.urgentN, fz: w.hd.freezes, trapped: w.hd.trapped, divs: w.hd.divs, loans: w.hd.loansN, swaps: w.hd.swaps, am: w.hd.am, res: HDM.result(st), mode: w.hd.mode } : null,      // [ch19]
    opened18: w.opened[18] == null ? null : w.opened[18], done18: g18 && g18.completed != null ? g18.completed : null, g18: g18 ? Object.keys(g18.done) : [], ql18: w.q ? { lv: w.q.lv, opens: w.q.opens, cts: w.q.cts, inv: w.q.invN, best: w.q.best, alt: w.q.alt0, done: w.q.done === 1, mgBest: w.q.mgBest, wrBest: w.q.wrBest, rep: w.q.rep, repHi: w.q.repHi, repLo: w.q.repLo, am: w.q.am, late: w.q.lateN, bad: w.q.badN, pen: w.q.penN, leaves: w.q.leaves, res: QLM.result(st), cash: st.household.cash } : null,      // [ch18]
    opened20: w.opened[20] == null ? null : w.opened[20], done20: g20 && g20.completed != null ? g20.completed : null, g20: g20 ? Object.keys(g20.done) : [], rm20: w.rm ? { lv: w.rm.lv, opens: w.rm.opens, model: w.rm.model, hires: w.rm.hires, cuts: w.rm.cuts, docs: w.rm.docs[1] != null, best: w.rm.best, alt: w.rm.altBest, done: w.rm.done === 1, qBest: w.rm.qBest, mgBest: w.rm.mgBest, am: w.rm.am, fails: w.rm.fails, dips: w.rm.dipN, res: RMM.result(st), cash: st.household.cash, n: w.rm.team.length } : null,      // [ch20]
    opened22: w.opened[22] == null ? null : w.opened[22], done22: g22 && g22.completed != null ? g22.completed : null, g22: g22 ? Object.keys(g22.done) : [], end22: w.end || null, nw22: L.netWorth(st), lg22: w.lg ? { heirs: !!w.lg.heirs, ment: w.lg.ment.m, starts: w.lg.ment.starts, stage: w.lg.ment.stage, dep: w.lg.daf.dep, out: w.lg.daf.out, cred: w.lg.daf.cred, plan: !!w.lg.daf.plan, best: w.lg.daf.best, r1: w.lg.r1, r2: w.lg.r2, done: w.lg.done === 1, succ: w.lg.succ ? w.lg.succ.kind : null, recv: w.lg.succ ? w.lg.succ.recv : 0, am: w.lg.am, cash: st.household.cash } : null,      // [ch22]
    orders8: mem.orders || 0, prot8: XP.protectedDone(st), wo8: XP.writtenOff(st) > 0 };      // [ch8]
}
const median = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const pctl = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : null; };
export const STYLES = ['steady', 'spender', ...HUMAN];
export function run({ seeds = 500, months = 144, from = 1, styles = STYLES, tracks = TRACKS, bgs = BGS, story = true, rules = 0, room = true, nonbank = true, ch7 = false, ch8 = false, ch9 = false, ch10 = false, ch11 = false, ch12 = false, ch13 = false, ch14 = false, ch15 = false, ch16 = false, ch17 = false, ch18 = false, ch19 = false, ch20 = false, ch21 = false, ch22 = false } = {}) {
  const real = !ch7 && !ch8 && !ch9 && !ch10 && !ch11 && !ch12 && !ch13 && !ch14 && !ch15 && !ch16 && !ch17 && !ch18 && !ch19 && !ch20 && !ch21 && !ch22;      // the real order 4 → 5 → … → 21: every chapter's columns are reported
  const out = { note: 'chapters 1–3, scripted lives through the real engine (tools/lifesim-chapters.mjs)', seeds, months, story: story ? 'on' : 'off', rules: rules || L.ECON.rules, rows: [], unhealthy: 0, lives: 0 };
  for (const style of styles) for (const track of tracks) for (const bg of bgs) {
    const r = []; for (let s = from; s < from + seeds; s++) r.push(life(s, bg, track, months, style, { story, rules, room, nonbank, ch7, ch8, ch9, ch10, ch11, ch12, ch13, ch14, ch15, ch16, ch17, ch18, ch19, ch20, ch21, ch22 }));
    const pctOf = (f, g) => { const d = r.filter(g); return d.length ? Math.round(d.filter(f).length * 1000 / d.length) / 10 : null; }, pct = (f) => Math.round(r.filter(f).length * 1000 / r.length) / 10, miss = (key, ids) => Object.fromEntries(ids.map((id) => [id, Math.round(r.filter((x) => x.opened2 != null && (key === 'g2' || x.opened3 != null) && !x[key].includes(id)).length * 1000 / Math.max(1, r.filter((x) => x.opened2 != null && (key === 'g2' || x.opened3 != null)).length)) / 10]));
    out.unhealthy += r.reduce((s, x) => s + x.bad, 0); out.lives += r.length;
    const r7 = r.filter((x) => x.opened7 != null), g7 = (id) => (r7.length ? Math.round(r7.filter((x) => !x.g7.includes(id)).length * 1000 / r7.length) / 10 : null);      // [ch7]
    const r9 = r.filter((x) => x.opened9 != null), g9 = (id) => (r9.length ? Math.round(r9.filter((x) => !x.g9.includes(id)).length * 1000 / r9.length) / 10 : null);      // [ch9]
    const r15 = r.filter((x) => x.opened15 != null), g15 = (id) => (r15.length ? Math.round(r15.filter((x) => !x.g15.includes(id)).length * 1000 / r15.length) / 10 : null), p15 = (f) => (r15.length ? Math.round(r15.filter(f).length * 1000 / r15.length) / 10 : null);      // [ch15]
    const r16 = r.filter((x) => x.opened16 != null), g16 = (id) => (r16.length ? Math.round(r16.filter((x) => !x.g16.includes(id)).length * 1000 / r16.length) / 10 : null), p16 = (f) => (r16.length ? Math.round(r16.filter(f).length * 1000 / r16.length) / 10 : null);      // [ch16]
    const r14 = r.filter((x) => x.opened14 != null), g14 = (id) => (r14.length ? Math.round(r14.filter((x) => !x.g14.includes(id)).length * 1000 / r14.length) / 10 : null), p14 = (f) => (r14.length ? Math.round(r14.filter(f).length * 1000 / r14.length) / 10 : null);      // [ch14]
    const r13 = r.filter((x) => x.opened13 != null), g13 = (id) => (r13.length ? Math.round(r13.filter((x) => !x.g13.includes(id)).length * 1000 / r13.length) / 10 : null), p13 = (f) => (r13.length ? Math.round(r13.filter(f).length * 1000 / r13.length) / 10 : null);      // [ch13]
    const r12 = r.filter((x) => x.opened12 != null), g12f = (id) => (r12.length ? Math.round(r12.filter((x) => !x.g12.includes(id)).length * 1000 / r12.length) / 10 : null), p12 = (f) => (r12.length ? Math.round(r12.filter(f).length * 1000 / r12.length) / 10 : null);      // [ch12]
    const r11 = r.filter((x) => x.opened11 != null), g11 = (id) => (r11.length ? Math.round(r11.filter((x) => !x.g11.includes(id)).length * 1000 / r11.length) / 10 : null), p11 = (f) => (r11.length ? Math.round(r11.filter(f).length * 1000 / r11.length) / 10 : null);      // [ch11]
    const r10 = r.filter((x) => x.opened10 != null), g10 = (id) => (r10.length ? Math.round(r10.filter((x) => !x.g10.includes(id)).length * 1000 / r10.length) / 10 : null);      // [ch10]
    const r8 = r.filter((x) => x.opened8 != null), g8 = (id) => (r8.length ? Math.round(r8.filter((x) => !x.g8.includes(id)).length * 1000 / r8.length) / 10 : null);      // [ch8]
    const r22 = r.filter((x) => x.opened22 != null), g22 = (id) => (r22.length ? Math.round(r22.filter((x) => !x.g22.includes(id)).length * 1000 / r22.length) / 10 : null), p22 = (f) => (r22.length ? Math.round(r22.filter(f).length * 1000 / r22.length) / 10 : null);      // [ch22]
    const r20 = r.filter((x) => x.opened20 != null), g20 = (id) => (r20.length ? Math.round(r20.filter((x) => !x.g20.includes(id)).length * 1000 / r20.length) / 10 : null), p20 = (f) => (r20.length ? Math.round(r20.filter(f).length * 1000 / r20.length) / 10 : null);      // [ch20]
    const r21 = r.filter((x) => x.opened21 != null), g21f = (id) => (r21.length ? Math.round(r21.filter((x) => !x.g21.includes(id)).length * 1000 / r21.length) / 10 : null), p21 = (f) => (r21.length ? Math.round(r21.filter(f).length * 1000 / r21.length) / 10 : null);      // [ch21]
    const r19 = r.filter((x) => x.opened19 != null), g19 = (id) => (r19.length ? Math.round(r19.filter((x) => !x.g19.includes(id)).length * 1000 / r19.length) / 10 : null), p19 = (f) => (r19.length ? Math.round(r19.filter(f).length * 1000 / r19.length) / 10 : null);      // [ch19]
    const r18 = r.filter((x) => x.opened18 != null), g18 = (id) => (r18.length ? Math.round(r18.filter((x) => !x.g18.includes(id)).length * 1000 / r18.length) / 10 : null), p18 = (f) => (r18.length ? Math.round(r18.filter(f).length * 1000 / r18.length) / 10 : null);      // [ch18]
    const r17 = r.filter((x) => x.opened17 != null), g17 = (id) => (r17.length ? Math.round(r17.filter((x) => !x.g17.includes(id)).length * 1000 / r17.length) / 10 : null), p17 = (f) => (r17.length ? Math.round(r17.filter(f).length * 1000 / r17.length) / 10 : null);      // [ch17]
    out.rows.push({ ...(ch22 || real ? { n22: r22.length, done22: p22((x) => x.done22 != null), heirs22: p22((x) => x.lg22 && x.lg22.heirs), ment22: p22((x) => x.lg22 && x.lg22.ment >= 12), dep22: p22((x) => x.lg22 && x.lg22.dep > 0), succ22: p22((x) => x.lg22 && x.lg22.succ), lesson22: p22((x) => x.lg22 && x.lg22.done), end22: p22((x) => x.end22 != null), nw22: median(r22.map((x) => x.nw22)), missing22: Object.fromEntries(['lgdone', 'lgment', 'lgfund', 'reserve', 'sources', 'lggrant'].map((id) => [id, g22(id)])) } : {}), ...(ch20 || real ? { n20: r20.length, done20: p20((x) => x.done20 != null), desk20: p20((x) => x.rm20 && x.rm20.opens > 0), di20: p20((x) => x.rm20 && x.rm20.opens > 0 && x.rm20.model === 'di'), docs20: p20((x) => x.rm20 && x.rm20.docs), lesson20: p20((x) => x.rm20 && x.rm20.done), alt20: p20((x) => x.rm20 && x.rm20.alt >= 12), lead20: p20((x) => x.rm20 && x.rm20.dips > 0), missing20: Object.fromEntries(['rmrun', 'rmqual', 'rmmargin', 'reserve', 'sources', 'build'].map((id) => [id, g20(id)])) } : {}), ...(ch21 || real ? { n21: r21.length, done21: p21((x) => x.done21 != null), line21: p21((x) => x.cy21 && x.cy21.on), down21: p21((x) => x.cy21 && x.cy21.downs > 0), lesson21: p21((x) => x.cy21 && x.cy21.done), main21: p21((x) => x.cy21 && x.cy21.main > 0), alt21: p21((x) => x.cy21 && x.cy21.alt > 0), fund21: p21((x) => x.cy21 && x.cy21.frBest >= 6), exp21: p21((x) => x.cy21 && x.cy21.tried > 0), miss21: p21((x) => x.cy21 && x.cy21.miss > 0), missing21: Object.fromEntries(['cylesson', 'cyfund', 'cyyear', 'reserve', 'sources', 'cypaid'].map((id) => [id, g21f(id)])) } : {}), ...(ch19 || real ? { n19: r19.length, done19: p19((x) => x.done19 != null), hold19: p19((x) => x.hd19 && x.hd19.on), subs19: p19((x) => x.hd19 && x.hd19.subs >= 2), br19: p19((x) => x.hd19 && x.hd19.subs >= 3), lesson19: p19((x) => x.hd19 && x.hd19.done), alt19: p19((x) => x.hd19 && x.hd19.alt >= 12), fz19: p19((x) => x.hd19 && x.hd19.fz > 0), trap19: p19((x) => x.hd19 && x.hd19.trapped > 0), urg19: p19((x) => x.hd19 && x.hd19.urgent > 0), missing19: Object.fromEntries(['hdlesson', 'hdmargin', 'hdhome', 'reserve', 'sources', 'hdpaid'].map((id) => [id, g19(id)])) } : {}), ...(ch18 || real ? { n18: r18.length, done18: p18((x) => x.done18 != null), line18: p18((x) => x.ql18 && x.ql18.opens > 0), ct18: p18((x) => x.ql18 && x.ql18.cts > 0), inv18: p18((x) => x.ql18 && x.ql18.inv > 0), lesson18: p18((x) => x.ql18 && x.ql18.done), alt18: p18((x) => x.ql18 && x.ql18.alt >= 12), rep18: median(r18.filter((x) => x.ql18).map((x) => x.ql18.rep)), missing18: Object.fromEntries(['qrep', 'qmargin', 'qwarr', 'reserve', 'sources', 'build'].map((id) => [id, g18(id)])) } : {}), ...(ch17 || real ? { n17: r17.length, done17: p17((x) => x.done17 != null), br17: p17((x) => x.vo17 && x.vo17.opens > 0), sent17: p17((x) => x.vo17 && x.vo17.sent), ctl17: p17((x) => x.vo17 && x.vo17.ctl > 0), ct17: p17((x) => x.vo17 && x.vo17.cts > 0), lesson17: p17((x) => x.vo17 && x.vo17.done), alt17: p17((x) => x.vo17 && x.vo17.alt >= 12), missing17: Object.fromEntries(['voreal', 'voprice', 'vohold', 'reserve', 'sources', 'build'].map((id) => [id, g17(id)])) } : {}), ...(ch16 || real ? { n16: r16.length, done16: p16((x) => x.done16 != null), buy16: p16((x) => x.cm16 && x.cm16.buys > 0), gone16: p16((x) => x.cm16 && x.cm16.gone > 0), lesson16: p16((x) => x.cm16 && x.cm16.lesson), alt16: p16((x) => x.cm16 && x.cm16.alt >= 12), missing16: Object.fromEntries(['cmspread', 'cmpaid', 'reserve', 'sources', 'build', 'grow'].map((id) => [id, g16(id)])) } : {}), ...(ch15 || real ? { n15: r15.length, done15: p15((x) => x.done15 != null), arm15: p15((x) => x.sc15 && x.sc15.lv > 0), lv3: p15((x) => x.sc15 && x.sc15.lv >= 3), loan15: p15((x) => x.sc15 && x.sc15.loans > 0), eq15: p15((x) => x.sc15 && x.sc15.eqs > 0), call15: p15((x) => x.sc15 && x.sc15.call), claim15: p15((x) => x.sc15 && x.sc15.claims > 0), lesson15: p15((x) => x.sc15 && x.sc15.lesson), alt15: p15((x) => x.sc15 && x.sc15.alt >= 12), missing15: Object.fromEntries(['scgrow', 'sclegal', 'reserve', 'sources', 'build', 'scpaid'].map((id) => [id, g15(id)])) } : {}), ...(ch14 || real ? { n14: r14.length, done14: p14((x) => x.done14 != null), unit14: p14((x) => x.fr14 && x.fr14.units > 0), op14: p14((x) => x.fr14 && x.fr14.ops > 0), lesson14: p14((x) => x.fr14 && x.fr14.lesson), alt14: p14((x) => x.fr14 && x.fr14.alt >= 12), missing14: Object.fromEntries(['frstand', 'frpaid', 'reserve', 'sources', 'build', 'grow'].map((id) => [id, g14(id)])) } : {}), ...(ch13 || real ? { n13: r13.length, done13: p13((x) => x.done13 != null), line13: p13((x) => x.fx13 && x.fx13.line), hedged13: p13((x) => x.fx13 && x.fx13.hedges > 0), lesson13: p13((x) => x.fx13 && x.fx13.lesson), alt13: p13((x) => x.fx13 && x.fx13.alt === true), missing13: Object.fromEntries(['fxlimit', 'ukline', 'reserve', 'clean', 'sources', 'grow'].map((id) => [id, g13(id)])) } : {}), ...(ch12 || real ? { n12: r12.length, done12: p12((x) => x.done12 != null), app12: p12((x) => x.lic12 && x.lic12.app > 0), gr12: p12((x) => x.lic12 && x.lic12.granted), fine12: p12((x) => x.lic12 && x.lic12.fines > 0), alt12: p12((x) => x.lic12 && x.lic12.alt), les12: p12((x) => x.lic12 && x.lic12.lesson), missing12: Object.fromEntries(['licensed', 'certified', 'reserve', 'clean', 'build', 'grow'].map((id) => [id, g12f(id)])) } : {}), ...(ch11 || real ? { n11: r11.length, done11: p11((x) => x.done11 != null), line11: p11((x) => x.rec11 && x.rec11.line), lay11: p11((x) => x.rec11 && x.rec11.lay), thr11: p11((x) => x.rec11 && x.rec11.through), enf11: p11((x) => x.rec11 && x.rec11.enf > 0), missing11: Object.fromEntries(['through', 'ready', 'reserve', 'clean', 'sources', 'grow'].map((id) => [id, g11(id)])) } : {}), ...(ch10 || real ? { n10: r10.length, done10: r10.length ? Math.round(r10.filter((x) => x.done10 != null).length * 1000 / r10.length) / 10 : null, ord10: r10.length ? Math.round(r10.reduce((t, x) => t + (x.sup10 ? x.sup10.orders : 0), 0) * 10 / r10.length) / 10 : null, out10: r10.length ? Math.round(r10.filter((x) => x.sup10 && x.sup10.out > 0).length * 1000 / r10.length) / 10 : null, missing10: Object.fromEntries(['chain', 'margin', 'reserve', 'clean', 'sources', 'grow'].map((id) => [id, g10(id)])) } : {}), ...(ch9 || real ? { n9: r9.length, done9: r9.length ? Math.round(r9.filter((x) => x.done9 != null).length * 1000 / r9.length) / 10 : null, ins9: r9.length ? Math.round(r9.filter((x) => x.fam9 && x.fam9.ins).length * 1000 / r9.length) / 10 : null, doc9: r9.length ? Math.round(r9.filter((x) => x.fam9 && x.fam9.doc).length * 1000 / r9.length) / 10 : null, missing9: Object.fromEntries(['plan', 'kidsave', 'reserve', 'clean', 'sources', 'grow'].map((id) => [id, g9(id)])) } : {}), ...(ch8 || real ? { n8: r8.length, done8: r8.length ? Math.round(r8.filter((x) => x.done8 != null).length * 1000 / r8.length) / 10 : null, ord8: r8.length ? Math.round(r8.reduce((t, x) => t + x.orders8, 0) * 10 / r8.length) / 10 : null, wo8: r8.length ? Math.round(r8.filter((x) => x.wo8).length * 1000 / r8.length) / 10 : null, missing8: Object.fromEntries(['export', 'expo', 'sources', 'reserve', 'clean', 'grow'].map((id) => [id, g8(id)])) } : {}), ...(ch7 || real ? { n7: r7.length, done7: r7.length ? Math.round(r7.filter((x) => x.done7 != null).length * 1000 / r7.length) / 10 : null, home7: r7.length ? Math.round(r7.filter((x) => x.home7).length * 1000 / r7.length) / 10 : null, bought7: r7.length ? Math.round(r7.filter((x) => x.bought7).length * 1000 / r7.length) / 10 : null, missing7: Object.fromEntries(['home', 'lead', 'sources', 'reserve', 'clean', 'grow'].map((id) => [id, g7(id)])) } : {}), style, track, bg, story: out.story, path6: pctOf((x) => x.path6 === 1, (x) => x.done6 != null), path6t: pctOf((x) => x.path6 === 3, (x) => x.done6 != null), path6r: pctOf((x) => x.path6 === 2, (x) => x.done6 != null), ch6: pct((x) => x.opened6 != null), n6: r.filter((x) => x.opened6 != null).length, done6: pctOf((x) => x.done6 != null, (x) => x.opened6 != null), branched6: pctOf((x) => x.br6 > 0, (x) => x.opened6 != null), run6: pctOf((x) => x.brRun6 >= 6, (x) => x.opened6 != null), closed6: pctOf((x) => x.brClosed6 > 0, (x) => x.br6 > 0),
      missing6: Object.fromEntries(['runs', 'both', 'alive', 'cushion', 'clean', 'grow'].map((id) => [id, (() => { const d = r.filter((x) => x.opened6 != null); return d.length ? Math.round(d.filter((x) => !x.g6.includes(id)).length * 1000 / d.length) / 10 : null; })()])),
      ch5: pct((x) => x.opened5 != null), n5: r.filter((x) => x.opened5 != null).length, done5: pctOf((x) => x.done5 != null, (x) => x.opened5 != null), hired5: pctOf((x) => x.hired5 > 0, (x) => x.opened5 != null), missing5: Object.fromEntries(['payroll', 'tenure', 'cushion', 'clean', 'grow', 'steady'].map((id) => [id, (() => { const d = r.filter((x) => x.opened5 != null); return d.length ? Math.round(d.filter((x) => !x.g5.includes(id)).length * 1000 / d.length) / 10 : null; })()])), ch2: pct((x) => x.opened2 != null), ch3: pct((x) => x.opened3 != null), ch4: pct((x) => x.opened4 != null), done4: pctOf((x) => x.done4 != null, (x) => x.opened4 != null), partnered: pctOf((x) => x.partnered > 0, (x) => x.opened4 != null), n4: r.filter((x) => x.opened4 != null).length, done3: pct((x) => x.done3 != null),
      m2: median(r.filter((x) => x.opened2 != null).map((x) => x.opened2)), m3: median(r.filter((x) => x.opened3 != null).map((x) => x.opened3)), mDone3: median(r.filter((x) => x.done3 != null).map((x) => x.done3)),
      nw: Math.round(median(r.map((x) => x.nw)) / 100), nwP10: Math.round(pctl(r.map((x) => x.nw), 0.1) / 100), nwP90: Math.round(pctl(r.map((x) => x.nw), 0.9) / 100), written: pct((x) => x.written > 0), cert: pct((x) => x.cert), lvl2: pct((x) => x.top >= 2), lvl3: pct((x) => x.top >= 3), prop: pct((x) => x.props > 0), arr: pct((x) => x.arr > 0), nb: pct((x) => x.nb > 0), forced: pct((x) => x.forced > 0), enforced: pct((x) => x.enforced > 0),
      missing2: miss('g2', ['step', 'second', 'reserve', 'clean', 'grow']), missing3: miss('g3', ['lead', 'abroad', 'sources', 'reserve', 'clean', 'grow', 'depth']),
      missing4: Object.fromEntries(['partner', 'lead', 'sources', 'reserve', 'clean', 'grow'].map((id) => [id, (() => { const d = r.filter((x) => x.opened4 != null); return d.length ? Math.round(d.filter((x) => !x.g4.includes(id)).length * 1000 / d.length) / 10 : null; })()])) });
  }
  return out;
}
export function table(out) {
  const pad = (s, n) => String(s == null ? '—' : s).padEnd(n), lines = [];
  lines.push(`${out.seeds} seeds × ${out.months} months, ${out.rows.length} cells = ${out.lives} lives; rules ${out.rules}; story ${out.story}; unhealthy checks: ${out.unhealthy}`);
  lines.push(pad('style', 9) + pad('track', 10) + pad('bg', 8) + pad('ch2 %', 8) + pad('ch3 %', 8) + pad('ch3 done %', 12) + pad('ch4 %', 7) + pad('n4', 5) + pad('part %', 8) + pad('ch4 done %', 11) + pad('m→2', 6) + pad('m→3', 6) + pad('m done3', 9) + pad('NW ₪', 10) + pad('p10', 9) + pad('p90', 10) + pad('cert%', 7) + pad('L2%', 6) + pad('L3%', 6) + pad('prop%', 7) + 'arr%');
  for (const r of out.rows) lines.push(pad(r.style, 9) + pad(r.track, 10) + pad(r.bg, 8) + pad(r.ch2, 8) + pad(r.ch3, 8) + pad(r.done3, 12) + pad(r.ch4, 7) + pad(r.n4, 5) + pad(r.partnered, 8) + pad(r.done4, 11) + pad(r.m2, 6) + pad(r.m3, 6) + pad(r.mDone3, 9) + pad(r.nw, 10) + pad(r.nwP10, 9) + pad(r.nwP90, 10) + pad(r.cert, 7) + pad(r.lvl2, 6) + pad(r.lvl3, 6) + pad(r.prop, 7) + r.arr);
  return lines.join('\n');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? Number(a.split('=')[1]) : d; };
  const sa = process.argv.find((x) => x.startsWith('--styles=')), ta = process.argv.find((x) => x.startsWith('--out='));
  const list = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.split('=')[1].split(',') : d; };
  const sm = (process.argv.find((x) => x.startsWith('--story=')) || '--story=on').split('=')[1];      // on (the default measurement) | off (the economy alone)
  const t0 = Date.now(), out = run({ seeds: arg('seeds', 500), months: arg('months', 144), from: arg('from', 1), styles: sa ? sa.split('=')[1].split(',') : STYLES, tracks: list('tracks', TRACKS), bgs: list('bgs', BGS), story: sm !== 'off', rules: arg('rules', 0), ch7: process.argv.includes('--ch7=on'), ch8: process.argv.includes('--ch8=on'), ch9: process.argv.includes('--ch9=on'), ch10: process.argv.includes('--ch10=on'), ch11: process.argv.includes('--ch11=on'), ch12: process.argv.includes('--ch12=on'), ch13: process.argv.includes('--ch13=on'), ch14: process.argv.includes('--ch14=on'), ch15: process.argv.includes('--ch15=on'), ch16: process.argv.includes('--ch16=on'), ch17: process.argv.includes('--ch17=on'), ch18: process.argv.includes('--ch18=on'), ch19: process.argv.includes('--ch19=on'), ch20: process.argv.includes('--ch20=on'), ch21: process.argv.includes('--ch21=on'), ch22: process.argv.includes('--ch22=on'), nonbank: !process.argv.includes('--nonbank=off'), room: process.argv.includes('--room=off') ? false : process.argv.includes('--room=always') ? 'always' : process.argv.includes('--room=stay') ? 'stay' : true });
  if (ta) writeFileSync(ta.split('=')[1], JSON.stringify(out) + '\n');
  console.log(table(out));
  for (const r of out.rows) console.log(r.style.padEnd(9) + r.track.padEnd(10) + r.bg.padEnd(8) + 'missing in ch2 (% of lives in it): ' + JSON.stringify(r.missing2) + '  ch3: ' + JSON.stringify(r.missing3) + '  ch4: ' + JSON.stringify(r.missing4));
  for (const r of out.rows) console.log(r.style.padEnd(9) + r.track.padEnd(10) + r.bg.padEnd(8) + 'ch5 in: ' + String(r.ch5).padEnd(6) + 'n5 ' + String(r.n5).padEnd(5) + 'done5 % ' + String(r.done5).padEnd(6) + 'hired % ' + String(r.hired5).padEnd(6) + 'missing5: ' + JSON.stringify(r.missing5));
  for (const r of out.rows) console.log(r.style.padEnd(9) + r.track.padEnd(10) + r.bg.padEnd(8) + 'ch6 in: ' + String(r.ch6).padEnd(6) + 'n6 ' + String(r.n6).padEnd(5) + 'done6 % ' + String(r.done6).padEnd(6) + 'branch % ' + String(r.branched6).padEnd(6) + 'run6 % ' + String(r.run6).padEnd(6) + 'closed % ' + String(r.closed6).padEnd(6) + ' missing6 ' + JSON.stringify(r.missing6));
  if (out.rows.some((r) => r.n7 != null)) { console.log('CHAPTER 7 (--ch7=on: chapter 7 opens at the end of chapter 4; chapters 5 and 6 are stand-ins). style track bg: lives that reached it · % done · % own a home at the end · % that bought · % missing each goal'); for (const r of out.rows) console.log(r.style.padEnd(9) + r.track.padEnd(10) + r.bg.padEnd(8) + String(r.n7).padStart(4) + ' ' + String(r.done7).padStart(6) + ' ' + String(r.home7).padStart(6) + ' ' + String(r.bought7).padStart(6) + '  ' + JSON.stringify(r.missing7)); }
  if (out.rows.some((r) => r.n8 != null)) { console.log('CHAPTER 8 (--ch8=on: chapter 8 opens at the end of chapter 4; chapters 5–7 are stand-ins). style track bg: lives that reached it · % done · orders per life · % with a write-off · % missing each goal'); for (const r of out.rows) console.log(r.style.padEnd(9) + r.track.padEnd(10) + r.bg.padEnd(8) + String(r.n8).padStart(4) + ' ' + String(r.done8).padStart(6) + ' ' + String(r.ord8).padStart(5) + ' ' + String(r.wo8).padStart(5) + '  ' + JSON.stringify(r.missing8)); }
  if (out.rows.some((r) => r.n9 != null)) { console.log('CHAPTER 9 (--ch9=on: chapter 9 opens at the end of chapter 4; chapters 5–8 are stand-ins). style track bg: lives that reached it · % done · % with a policy · % with the paper · % missing each goal'); for (const r of out.rows) console.log(r.style.padEnd(9) + r.track.padEnd(10) + r.bg.padEnd(8) + String(r.n9).padStart(4) + ' ' + String(r.done9).padStart(6) + ' ' + String(r.ins9).padStart(5) + ' ' + String(r.doc9).padStart(5) + '  ' + JSON.stringify(r.missing9)); }
  if (out.rows.some((r) => r.n10 != null)) { console.log('CHAPTER 10 (--ch10=on: chapter 10 opens at the end of chapter 4; chapters 5–9 are stand-ins). style track bg: lives that reached it · % done · orders per life · % with a stock-out · % missing each goal'); for (const r of out.rows) console.log(r.style.padEnd(9) + r.track.padEnd(10) + r.bg.padEnd(8) + String(r.n10).padStart(4) + ' ' + String(r.done10).padStart(6) + ' ' + String(r.ord10).padStart(5) + ' ' + String(r.out10).padStart(5) + '  ' + JSON.stringify(r.missing10)); }
  if (out.rows.some((r) => r.n12 != null)) { console.log('CHAPTER 12 (--ch12=on: chapter 12 opens at the end of chapter 4; chapters 5–11 are stand-ins). style track bg: lives that reached it · % done · % filed · % granted · % fined · % won through a corrected fine · % won the lesson · % missing each goal'); for (const r of out.rows) console.log(r.style.padEnd(9) + r.track.padEnd(10) + r.bg.padEnd(8) + String(r.n12).padStart(4) + ' ' + String(r.done12).padStart(6) + ' ' + String(r.app12).padStart(5) + ' ' + String(r.gr12).padStart(5) + ' ' + String(r.fine12).padStart(5) + ' ' + String(r.alt12).padStart(5) + ' ' + String(r.les12).padStart(5) + '  ' + JSON.stringify(r.missing12)); }
  if (out.rows.some((r) => r.n16 != null)) { console.log('CHAPTER 16 (--ch16=on: chapter 16 opens at the end of chapter 4; chapters 5–15 are stand-ins). style track bg: lives that reached it · % done · % bought · % with a tenant gone · % won the lesson · % won the anchor way · % missing each goal'); for (const r of out.rows) console.log(r.style.padEnd(9) + r.track.padEnd(10) + r.bg.padEnd(8) + String(r.n16).padStart(4) + ' ' + String(r.done16).padStart(6) + ' ' + String(r.buy16).padStart(5) + ' ' + String(r.gone16).padStart(5) + ' ' + String(r.lesson16).padStart(5) + ' ' + String(r.alt16).padStart(5) + '  ' + JSON.stringify(r.missing16)); }
  if (out.rows.some((r) => r.n21 != null)) { console.log('CHAPTER 21 (--ch21=on: chapter 21 opens after chapter 19/20 stand-ins; chapters 5-20 are stand-ins). style track bg: lives that reached it · % done · % with a line · % lived a whole down-phase · % won the lesson · % by the reserve · % by the variable way · % with a reserve of six months · % that expanded · % that missed a bill · % missing each goal'); for (const r of out.rows) console.log(r.style.padEnd(9) + r.track.padEnd(10) + r.bg.padEnd(8) + String(r.n21).padStart(4) + ' ' + String(r.done21).padStart(6) + ' ' + String(r.line21).padStart(5) + ' ' + String(r.down21).padStart(5) + ' ' + String(r.lesson21).padStart(5) + ' ' + String(r.main21).padStart(5) + ' ' + String(r.alt21).padStart(5) + ' ' + String(r.fund21).padStart(5) + ' ' + String(r.exp21).padStart(5) + ' ' + String(r.miss21).padStart(5) + '  ' + JSON.stringify(r.missing21)); }
  if (out.rows.some((r) => r.n19 != null)) { console.log('CHAPTER 19 (--ch19=on: chapter 19 opens at the end of chapter 4; chapters 5–18 are stand-ins). style track bg: lives that reached it · % done · % with a holding · % with two branches · % with Brazil · % won the lesson · % won the lean way · % met a freeze · % met trapped cash · % with an urgent cover · % missing each goal'); for (const r of out.rows) console.log(r.style.padEnd(9) + r.track.padEnd(10) + r.bg.padEnd(8) + String(r.n19).padStart(4) + ' ' + String(r.done19).padStart(6) + ' ' + String(r.hold19).padStart(5) + ' ' + String(r.subs19).padStart(5) + ' ' + String(r.br19).padStart(5) + ' ' + String(r.lesson19).padStart(5) + ' ' + String(r.alt19).padStart(5) + ' ' + String(r.fz19).padStart(5) + ' ' + String(r.trap19).padStart(5) + ' ' + String(r.urg19).padStart(5) + '  ' + JSON.stringify(r.missing19)); }
  if (out.rows.some((r) => r.n22 != null)) { console.log('CHAPTER 22 (--ch22=on: chapter 22 opens at the end of chapter 4; chapters 5–21 are stand-ins). style track bg: lives that reached it · % done · % with the plan signed · % with 12 mentoring months · % with a deposit · % that handed on a shop · % won the lesson · % ended · median net worth · % missing each goal'); for (const r of out.rows) console.log(r.style.padEnd(9) + r.track.padEnd(10) + r.bg.padEnd(8) + String(r.n22).padStart(4) + ' ' + String(r.done22).padStart(6) + ' ' + String(r.heirs22).padStart(5) + ' ' + String(r.ment22).padStart(5) + ' ' + String(r.dep22).padStart(5) + ' ' + String(r.succ22).padStart(5) + ' ' + String(r.lesson22).padStart(5) + ' ' + String(r.end22).padStart(5) + ' ' + String(Math.round(r.nw22 / 100)).padStart(9) + '  ' + JSON.stringify(r.missing22)); }
  if (out.rows.some((r) => r.n20 != null)) { console.log('CHAPTER 20 (--ch20=on: chapter 20 opens at the end of chapter 4; chapters 5–19 are stand-ins). style track bg: lives that reached it · % done · % with a team · % direct · % with a playbook · % won the lesson · % won the open way · % that lost a lead · % missing each goal'); for (const r of out.rows) console.log(r.style.padEnd(9) + r.track.padEnd(10) + r.bg.padEnd(8) + String(r.n20).padStart(4) + ' ' + String(r.done20).padStart(6) + ' ' + String(r.desk20).padStart(5) + ' ' + String(r.di20).padStart(5) + ' ' + String(r.docs20).padStart(5) + ' ' + String(r.lesson20).padStart(5) + ' ' + String(r.alt20).padStart(5) + ' ' + String(r.lead20).padStart(5) + '  ' + JSON.stringify(r.missing20)); }
  if (out.rows.some((r) => r.n18 != null)) { console.log('CHAPTER 18 (--ch18=on: chapter 18 opens at the end of chapter 4; chapters 5–17 are stand-ins). style track bg: lives that reached it · % done · % with a line · % with a long-term contract · % with the quality check · % won the lesson · % won the open way · median reputation · % missing each goal'); for (const r of out.rows) console.log(r.style.padEnd(9) + r.track.padEnd(10) + r.bg.padEnd(8) + String(r.n18).padStart(4) + ' ' + String(r.done18).padStart(6) + ' ' + String(r.line18).padStart(5) + ' ' + String(r.ct18).padStart(5) + ' ' + String(r.inv18).padStart(5) + ' ' + String(r.lesson18).padStart(5) + ' ' + String(r.alt18).padStart(5) + ' ' + String(r.rep18).padStart(5) + '  ' + JSON.stringify(r.missing18)); }
  if (out.rows.some((r) => r.n17 != null)) { console.log('CHAPTER 17 (--ch17=on: chapter 17 opens at the end of chapter 4; chapters 5–16 are stand-ins). style track bg: lives that reached it · % done · % with a branch · % that sent money home · % that met a limit · % with a customer contract · % won the lesson · % missing each goal'); for (const r of out.rows) console.log(r.style.padEnd(9) + r.track.padEnd(10) + r.bg.padEnd(8) + String(r.n17).padStart(4) + ' ' + String(r.done17).padStart(6) + ' ' + String(r.br17).padStart(5) + ' ' + String(r.sent17).padStart(5) + ' ' + String(r.ctl17).padStart(5) + ' ' + String(r.ct17).padStart(5) + ' ' + String(r.lesson17).padStart(5) + '  ' + JSON.stringify(r.missing17)); }
  if (out.rows.some((r) => r.n14 != null)) { console.log('CHAPTER 14 (--ch14=on: chapter 14 opens at the end of chapter 4; chapters 5–13 are stand-ins). style track bg: lives that reached it · % done · % with a unit · % with an operator · % won the lesson · % missing each goal'); for (const r of out.rows) console.log(r.style.padEnd(9) + r.track.padEnd(10) + r.bg.padEnd(8) + String(r.n14).padStart(4) + ' ' + String(r.done14).padStart(6) + ' ' + String(r.unit14).padStart(5) + ' ' + String(r.op14).padStart(5) + ' ' + String(r.lesson14).padStart(5) + '  ' + JSON.stringify(r.missing14)); }
  if (out.rows.some((r) => r.n15 != null)) { console.log('CHAPTER 15 (--ch15=on: chapter 15 opens at the end of chapter 4; chapters 5–14 are stand-ins). style track bg: lives that reached it · % done · % with an arm · % at step 3 · % with a loan · % with an investor · % bank called · % with a claim · % won the lesson · % missing each goal'); for (const r of out.rows) console.log(r.style.padEnd(9) + r.track.padEnd(10) + r.bg.padEnd(8) + String(r.n15).padStart(4) + ' ' + String(r.done15).padStart(6) + ' ' + String(r.arm15).padStart(5) + ' ' + String(r.lv3).padStart(5) + ' ' + String(r.loan15).padStart(5) + ' ' + String(r.eq15).padStart(5) + ' ' + String(r.call15).padStart(5) + ' ' + String(r.claim15).padStart(5) + ' ' + String(r.lesson15).padStart(5) + '  ' + JSON.stringify(r.missing15)); }
  if (out.rows.some((r) => r.n13 != null)) { console.log('CHAPTER 13 (--ch13=on: chapter 13 opens at the end of chapter 4; chapters 5–12 are stand-ins). style track bg: lives that reached it · % done · % with a line · % hedged · % won the lesson · % won the open way · % missing each goal'); for (const r of out.rows) console.log(r.style.padEnd(9) + r.track.padEnd(10) + r.bg.padEnd(8) + String(r.n13).padStart(4) + ' ' + String(r.done13).padStart(6) + ' ' + String(r.line13).padStart(5) + ' ' + String(r.hedged13).padStart(5) + ' ' + String(r.lesson13).padStart(5) + ' ' + String(r.alt13).padStart(5) + '  ' + JSON.stringify(r.missing13)); }
  if (out.rows.some((r) => r.n11 != null)) { console.log('CHAPTER 11 (--ch11=on: chapter 11 opens at the end of chapter 4; chapters 5–10 are stand-ins). style track bg: lives that reached it · % done · % with a line · % laid off · % won the lesson · % with an enforced arrangement · % missing each goal'); for (const r of out.rows) console.log(r.style.padEnd(9) + r.track.padEnd(10) + r.bg.padEnd(8) + String(r.n11).padStart(4) + ' ' + String(r.done11).padStart(6) + ' ' + String(r.line11).padStart(5) + ' ' + String(r.lay11).padStart(5) + ' ' + String(r.thr11).padStart(5) + ' ' + String(r.enf11).padStart(5) + '  ' + JSON.stringify(r.missing11)); }
  console.log(((Date.now() - t0) / 1000).toFixed(1) + ' s');
  if (process.argv.includes('--write')) { const dir = new URL('../docs/life-sim/data/', import.meta.url); mkdirSync(dir, { recursive: true }); writeFileSync(new URL('chapters-' + out.seeds + '-r' + out.rules + (out.story === 'off' ? '-storyoff' : '') + '.json', dir), JSON.stringify(out, null, 1) + '\n'); console.log('written'); }
  if (process.argv.includes('--quiet')) process.exit(out.unhealthy ? 1 : 0);
  process.exit(out.unhealthy ? 1 : 0);
}
