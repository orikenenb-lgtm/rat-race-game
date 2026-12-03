// מסלול חיים — chapter 7 ("בית"): a home to live in. Pure: state in, state mutated; no DOM, no wall clock, no random stream (G7: every uncertain thing is a
// hash of the seed and a tag — sim/invest.js `draw` — so a reload cannot re-roll). GAME ASSUMPTIONS (ECON.v6.home): prices, the purchase-tax rule, the agent's fee and the
// three mortgage tracks are simplified; the sheets say so.
// THE HOME IS A PROPERTY OF THE GAME (`world.props[i].home === true`, kind 'home', ledger `A:property:<id>`), so everything the engine already does with a property
// that has a mortgage holds without a second copy: the conservative value in the net worth, the quick sale (sim/property.js `list`), the forced sale of a collapse
// (credit.js `seizeAssets` / `enforce`), the mortgage that stays a loan of its own next to a debt arrangement (`securedLoan`), the ledger and the save checks. What is different:
//   • it is not income: no tenant, no rent, no vacancy (stepProperty hands the month to `stepHome` and skips the rest) — it SAVES the rent: `household.housing` becomes
//     {kind: 'own', cost: the running costs} and the old housing waits in `p.h.prev` for the day it is sold;
//   • the mortgage is a loan of kind 'mortgage' with a TRACK (`l.track`): prime (moves with the prime — the existing loan behaviour), fixed (the rate of the signing day for ever),
//     cpi (a real rate; every bills day the balance is indexed by the CPI, `indexLoan`);
//   • a purchase is the player's decision (board decision, propose → confirm → apply once), refinancing is allowed once per home with a fee, and a documented decision to keep renting
//     is a real decision too (`world.home.decision`) — it is what the chapter's `must` goal asks for.
// `world.home` (optional, exists only after the first viewing): {n: the offer on the table, viewM: the month of the last viewing, insp: the offer that was inspected, decision: {m, n, choice}|null}.
// Money: purchase = one balanced entry (price, costs, moving, cash, the loan); every month = the loan's own payment (credit.js payLoan) and the housing line; a repair = `pay`.
// Keys are the month's own (`m<month>:prop:<id>:…`, `m<month>:home:…`); a repeated key throws (02 §6).
import { post } from '../ledger.js';
import { ECON, rulesOf } from '../content/economy.js';
import { PROPERTY } from '../content/property/market.js';
import { S, pctBp, mulDiv, indexed, annuity, fmt, monthInterest } from '../money.js';
import { hashStr } from '../rng.js';
import { draw, feeBp } from './invest.js';
import { propOf, ownedProps, list as listProperty, unlist, listQuote, saleQuote, payInspection } from './property.js';
import { pay, loanPayments, earnedNow, monthlyOutgo } from './credit.js';
import { note } from './util.js';
import { remember } from './history.js';
import { trackName, buyLines, RENT_LINES, REFI_LINES, SELL_LINES } from '../content/home.js';

const P = PROPERTY, H = () => ECON.v6.home, isInt = Number.isSafeInteger;
const step = (r, u) => r[0] + r[2] * Math.floor(u * (Math.floor((r[1] - r[0]) / r[2]) + 1));
export const TRACKS = Object.freeze(['prime', 'fixed', 'cpi']);
export const homeOf = (st) => (st.world && Array.isArray(st.world.props) ? st.world.props.find((p) => p && p.home && p.status !== 'sold') || null : null);
export const stateOf = (st) => (st.world && st.world.home ? st.world.home : null);
const ensure = (st) => { const w = st.world; if (!w.home) w.home = { n: 1, viewM: -1, insp: 0, decision: null }; return w.home; };
const ix = (st, shekels) => indexed(S(shekels), st.macro.cpiPpm);
const ev = (st, p, t, d = null) => { p.events.push({ m: st.month, t, d }); if (p.events.length > P.eventsKeep) p.events.splice(1, p.events.length - P.eventsKeep); remember(st, 'il', p.id, t, d); };

/* ------------------------------------------------------------------ the rates of the three tracks (today) */
/** The annual rate (bp) a track would be signed at today. */
export function rateOf(st, track) {
  const T = H().tracks, prime = st.macro.primeBp, c = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  if (track === 'prime') return prime + T.prime.spreadBp;
  if (track === 'fixed') return c(prime + T.fixed.overBp, T.fixed.min, T.fixed.max);
  if (track === 'cpi') return c(prime - T.cpi.underBp, T.cpi.min, T.cpi.max);
  throw new Error('home: track ' + track);
}

/* ------------------------------------------------------------------ offers */
/** Offer number n for this life: a pure function of the seed, n and the price level of the day. */
export function offerOf(st, n) {
  if (!isInt(n) || n < 1) throw new Error('home: offer ' + n);
  const u = (t) => draw(st, 'home:' + n + ':' + t), kind = u('kind') < 0.5 ? 'small' : 'regular', K = H().kinds[kind];
  const unit = (x) => Math.max(10000, Math.round(mulDiv(x * 100, st.world.market.propPpm, 1000000) / 10000) * 10000);
  const price = unit(step(K.price, u('price'))), place = H().places[Math.floor(u('place') * H().places.length)];
  const defect = u('defect') * 10000 < H().defectBp ? unit(step(H().defect, u('defect-cost'))) : 0;
  return { id: 'home-' + n, kind: 'home', sub: kind, n, name: K.name + ' ' + place, price, defect, run: ix(st, K.run), seed: hashStr(st.seed + ':home:' + n) };
}
/** The offer that is on the table (the one the next sheet is about). */
export const currentOffer = (st) => offerOf(st, stateOf(st) ? stateOf(st).n : 1);
export const inspectionFee = (st) => ix(st, H().inspect);

/* ------------------------------------------------------------------ the quote */
const otherProperty = (st) => ownedProps(st).some((p) => !p.home);
export const minDownBp = (st) => (otherProperty(st) ? H().downOtherBp : H().downBp);
/** The net income the bank counts: pay (and a shop's result), not the family's help. */
export const incomeOf = (st) => earnedNow(st);
/**
 * What buying offer `offer` would take, with a track and a term. opt = {track, months, downBp, checked}. Changes nothing.
 * → {ok, offer, price, priceFull, discount, tax, lawyer, agent, move, down, downBp, owed, months, track, rateBp, spreadBp, payment, paymentRise, cpiGrowth, running, rentNow, cash, room} | {ok:false, reason, text}
 */
export function quote(st, offer, opt = {}) {
  const no = (reason, text, more = {}) => ({ ok: false, reason, text, ...more }), h = st.household, K = H();
  if (!rulesOf(st).v6) return no('rules', 'הפרק הזה פתוח רק בחוקים החדשים.');
  if (homeOf(st)) return no('has-home', 'יש כבר בית שאתה גר בו. קודם מוכרים אותו.');
  if (st.arrangement) return no('arrangement', 'בזמן הסדר חוב אי אפשר לקנות בית.');
  const track = TRACKS.includes(opt.track) ? opt.track : 'prime', months = opt.months == null ? K.months[1] : opt.months | 0;
  if (!K.months.includes(months)) return no('months', 'תקופת המשכנתה היא 15, 20 או 25 שנה.');
  const checked = !!opt.checked && st.world.home && st.world.home.insp === offer.n, discount = checked && offer.defect > 0 ? Math.floor(offer.defect * 0.8) : 0, price = offer.price - discount;
  const other = otherProperty(st), minBp = other ? K.downOtherBp : K.downBp, downBp = Math.max(minBp, Math.min(10000, opt.downBp == null ? minBp : opt.downBp | 0));
  const down = pctBp(price, downBp), owed = price - down;
  const tax = feeBp(price, other ? P.buy.taxBp : K.taxBp), lawyer = feeBp(price, K.lawyerBp), agent = feeBp(price, K.agentBp), move = ix(st, K.move), cash = down + tax + lawyer + agent + move;
  const rateBp = rateOf(st, track), payment = owed > 0 ? annuity(owed, rateBp, months) : 0, running = offer.run, rentNow = h.housing.kind === 'own' ? 0 : h.housing.cost;
  const base = { offer, price, priceFull: offer.price, discount, tax, lawyer, agent, move, down, downBp, owed, months, track, rateBp, spreadBp: track === 'prime' ? K.tracks.prime.spreadBp : 0, payment, running, rentNow, cash, riseBp: K.riseBp, cpiYearBp: K.cpiYearBp,
    paymentRise: owed > 0 && track === 'prime' ? annuity(owed, rateBp + K.riseBp, months) : payment, cpiGrowth: owed > 0 && track === 'cpi' ? pctBp(owed, K.cpiYearBp) : 0, other };
  if (cash > h.cash) return no('no-cash', `צריך ${fmt(cash)} בחשבון (הון עצמי, מס רכישה, עורך דין, תיווך והובלה), ויש ${fmt(h.cash)}.`, base);
  if (owed > 0) {
    if (st.arrears.balance > 0 || st.loans.some((l) => l.missed > 0)) return no('arrears', 'הבנק לא נותן משכנתה כשיש חשבון שלא שולם או תשלום הלוואה שלא שולם.', base);
    if (st.record && st.record.lastEnd != null && st.month - st.record.lastEnd < ECON.arrangement.coolMonths) return no('record', 'אחרי הסדר חוב צריך לחכות לפני שהבנק נותן אשראי חדש.', base);
    if (!st.job || st.job.ending || st.month - st.job.since < K.minIncomeMonths) return no('income', `משכנתה דורשת עבודה של ${K.minIncomeMonths} חודשים לפחות.`, base);
    if (st.loans.length >= ECON.credit.maxLoans + 1) return no('too-many-loans', 'יש כבר יותר מדי הלוואות פתוחות.', base);
    const room = Math.max(0, pctBp(incomeOf(st), K.dtiBp) - loanPayments(st));
    base.room = room;
    if (payment > room) return no('dti', `ההחזר החודשי (${fmt(payment)}) גבוה ממה שהבנק מאשר לפי ההכנסה (${fmt(room)}): לא יותר מ־${K.dtiBp / 100}% מההכנסה נטו, אחרי תשלומי הלוואות אחרים.`, base);
  }
  return { ok: true, ...base };
}
/** The three tracks side by side for one offer, term and own share (what the sheet of the board shows before a choice). */
export const compare = (st, offer, opt = {}) => TRACKS.map((track) => ({ track, ...quote(st, offer, { ...opt, track }) }));

/* ------------------------------------------------------------------ the decisions */
/** A viewing: the next offer comes to the table (once a month — the offers themselves are fixed by the seed, a reload shows the same one). */
export function viewing(st) {
  if (!rulesOf(st).v6 || homeOf(st)) return { ok: false, reason: homeOf(st) ? 'has-home' : 'rules' };
  const w = ensure(st);
  if (w.viewM === st.month) return { ok: true, repeat: true, n: w.n };
  w.viewM = st.month; w.n += 1; note(st, 'home-viewing', w.n);
  return { ok: true, n: w.n };
}
/** An engineer's check of the offer on the table (once per offer): its fee, and the defect it may hide is shown — and negotiated down by 80 %. */
export function inspect(st, n = null) {
  const w = ensure(st), o = offerOf(st, n == null ? w.n : n);
  if (w.insp === o.n) return { ok: true, repeat: true, defect: o.defect };
  const fee = inspectionFee(st);
  if (fee > st.household.cash) return { ok: false, reason: 'no-cash', text: `הבדיקה עולה ${fmt(fee)}, ובחשבון יש ${fmt(st.household.cash)}.` };
  payInspection(st, { id: 'h' + o.n, name: o.name }, fee); w.insp = o.n; note(st, 'home-inspected', o.defect);
  return { ok: true, fee, defect: o.defect };
}
/** Buy. opt as `quote`. → {ok, id, …quote} */
export function buy(st, offer, opt = {}) {
  const q = quote(st, offer, opt); if (!q.ok) return q;
  const w = st.world, id = 'p' + w.nextProp++, h = st.household, hw = ensure(st), K = H();
  let loanId = null;
  const lines = [['A:property:' + id, q.price], ['X:property:buy', q.tax + q.lawyer + q.agent], ['X:home:move', q.move], ['A:cash', -q.cash]];
  if (q.owed > 0) {
    loanId = st.nextLoanId++;
    st.loans.push({ id: loanId, kind: 'mortgage', track: q.track, label: `משכנתה — ${trackName(q.track, q.spreadBp)} — ${offer.name}`, principal: q.owed, balance: q.owed, spreadBp: q.spreadBp, rateBp: q.rateBp, months: q.months, monthsLeft: q.months,
      payment: q.payment, start: st.month, missed: 0, paidPrincipal: 0, paidInterest: 0, ...(q.track === 'cpi' ? { cpiAt: st.macro.cpiPpm } : {}) });
    lines.push(['L:loan:' + loanId, -q.owed]);
  }
  post(st, 'm' + st.month + ':prop:' + id + ':buy', 'property-buy', 'רכישת ' + offer.name, lines);
  h.cash -= q.cash;
  const checked = !!opt.checked && hw.insp === offer.n;
  const p = { id, kind: 'home', home: true, country: 'il', cur: 'ILS', name: offer.name, status: 'active', since: st.clock.day, sinceM: st.month, offer: offer.id, sub: offer.seed,
    priceCur: q.price, book: q.price, paid: q.price, buyCosts: q.tax + q.lawyer + q.agent, down: q.down, owed0: q.owed, loanId, ppmAt: w.market.propPpm, fxAt: null, yieldBp: 0,
    rent: 0, lease: null, tenants: 0, vacant: 0, rel: 0, care: 'prompt', manage: 'self', request: null,
    defect: offer.defect > 0 && !checked ? { m: st.month + 1 + Math.floor(draw(st, 'home-defect-when:' + id) * 3), cost: offer.defect, known: false } : null, listing: null, sold: null,
    months: 0, last: null, total: { rent: 0, costs: 0, repairs: 0, tax: 0, net: 0, vacant: 0 }, events: [],
    h: { track: q.track, prev: { kind: h.housing.kind, cost: h.housing.cost }, run: offer.run, refi: 0, primeAt: st.macro.primeBp, rate0: q.rateBp, months0: q.months, sizeOf: offer.sub, moveCost: q.move } };
  w.props.push(p);
  h.housing = { kind: 'own', cost: offer.run, cpiAt: st.macro.cpiPpm, since: st.month };
  hw.decision = { m: st.month, n: offer.n, choice: 'buy' };
  ev(st, p, 'bought', { price: q.price, down: q.down, owed: q.owed, months: q.months, costs: p.buyCosts, track: q.track, checked }); note(st, 'home-bought', q.price);
  void K;
  return { ...q, ok: true, id };
}
/** The documented decision to keep renting, with the offer on the table as the basis. → {ok, decision} (a repeat for the same offer returns the stored one) */
export function decideRent(st) {
  if (!rulesOf(st).v6 || homeOf(st)) return { ok: false, reason: homeOf(st) ? 'has-home' : 'rules' };
  const hw = ensure(st);
  if (hw.decision && hw.decision.choice === 'rent' && hw.decision.n === hw.n) return { ok: true, repeat: true, decision: hw.decision };
  hw.decision = { m: st.month, n: hw.n, choice: 'rent' }; note(st, 'home-rent-decision', hw.n);
  return { ok: true, decision: hw.decision };
}

/* ------------------------------------------------------------------ the loan's own months */
/** CPI-linked track: the balance follows the CPI (called by credit.js payLoan before the interest). One entry a month, keyed by the loan. */
export function indexLoan(st, l, K) {
  const now = st.macro.cpiPpm, was = l.cpiAt == null ? now : l.cpiAt;
  if (now === was) { l.cpiAt = now; return 0; }
  const add = mulDiv(l.balance, now - was, was);
  l.cpiAt = now;
  if (add <= 0) return 0;
  post(st, K('loan-index:' + l.id), 'loan-index', l.label + ' — הצמדה למדד', [['X:indexation', add], ['L:loan:' + l.id, -add]]);
  l.balance += add; l.payment = annuity(l.balance, l.rateBp, Math.max(1, l.monthsLeft));
  return add;
}

/* ------------------------------------------------------------------ the month of the home (stepProperty hands it over) */
const wearCost = (st, p) => mulDiv(step(H().wear, draw(st, 'home-wear-cost:' + p.id + ':' + st.month)) * 100, st.macro.cpiPpm, 1000000);
export function stepHome(st, p, key) {
  const K = H();
  if (!p.request) {
    if (p.defect && st.month >= p.defect.m) { p.request = { since: st.month, cost: p.defect.cost, why: 'defect' }; ev(st, p, 'repair-asked', { cost: p.defect.cost, why: 'defect' }); p.defect = null; }
    else if (draw(st, 'home-wear:' + p.id + ':' + st.month) * 10000 < K.wearBp) { p.request = { since: st.month, cost: wearCost(st, p), why: 'wear' }; ev(st, p, 'repair-asked', { cost: p.request.cost, why: 'wear' }); }
  }
  if (p.request) {
    const age = st.month - p.request.since, forced = age >= K.deferMonths;
    if ((p.care === 'prompt' && age >= 1) || forced) {
      const cost = p.request.cost + (forced && p.care !== 'prompt' ? pctBp(p.request.cost, K.deferMarkBp) : 0);
      pay(st, key('repair'), 'home-repair', p.name + ' — תיקון', 'X:home:repair', cost); p.total.repairs += cost; p.total.costs += cost;
      ev(st, p, 'repaired', { cost, waited: age, forced }); p.request = null; p.care = 'prompt';
    }
  }
}
/** The repair that was asked for, paid now (the card or the board: "לתקן עכשיו"). */
export function repairNow(st) {
  const p = homeOf(st); if (!p || !p.request) return { ok: false, reason: 'no-request' };
  const cost = p.request.cost, r = pay(st, 'm' + st.month + ':home:repair-now:' + p.id + ':' + p.request.since, 'home-repair', p.name + ' — תיקון', 'X:home:repair', cost);
  p.total.repairs += cost; p.total.costs += cost; ev(st, p, 'repaired', { cost, waited: st.month - p.request.since, forced: false, now: true }); p.request = null; p.care = 'prompt';
  return { ok: true, cost, unpaid: r.unpaid };
}
/** Two quotes for the job: 10 % off, and the work waits for the next bills day like any other. */
export function quotes(st) {
  const p = homeOf(st); if (!p || !p.request) return { ok: false, reason: 'no-request' };
  if (p.request.quotes) return { ok: true, repeat: true, cost: p.request.cost };
  p.request.quotes = true; p.request.cost -= pctBp(p.request.cost, 1000); return { ok: true, cost: p.request.cost };
}
/** Leave the repair: it waits (and costs 30 % more if it waits three months). */
export function leave(st) { const p = homeOf(st); if (!p || !p.request) return { ok: false, reason: 'no-request' }; p.care = 'minimal'; return { ok: true }; }

/* ------------------------------------------------------------------ refinancing, once */
/** What refinancing into `track` would do. Changes nothing. → {ok, track, balance, months, rateBp, spreadBp, payment, rateOld, paymentOld, fee} | {ok:false, reason, text} */
export function refiQuote(st, track) {
  const no = (reason, text) => ({ ok: false, reason, text }), p = homeOf(st), K = H();
  if (!p) return no('no-home', 'אין בית שבבעלותך.');
  const l = p.loanId == null ? null : st.loans.find((x) => x.id === p.loanId);
  if (!l) return no('no-loan', 'אין משכנתה לשנות.');
  if (!TRACKS.includes(track)) return no('track', 'מסלול לא מוכר.');
  if (p.h.refi >= 1) return no('used', 'מחזור משכנתה כבר נעשה לבית הזה. אפשר פעם אחת.');
  if (st.month - p.sinceM < K.refi.minMonths) return no('too-soon', `אפשר למחזר רק אחרי ${K.refi.minMonths} חודשים מהרכישה.`);
  if (st.arrangement || st.arrears.balance > 0 || l.missed > 0 || p.status !== 'active') return no('blocked', 'הבנק לא מאשר מחזור כשיש חשבון שלא שולם, הסדר חוב או מכירה בדרך.');
  if (l.monthsLeft < 12) return no('short', 'נשארה פחות משנה: אין מה למחזר.');
  const rateBp = rateOf(st, track), months = l.monthsLeft, payment = annuity(l.balance, rateBp, months), fee = feeBp(l.balance, K.refi.feeBp) + ix(st, K.refi.fee);
  if (fee > st.household.cash) return no('no-cash', `עמלת המחזור ${fmt(fee)}, ובחשבון יש ${fmt(st.household.cash)}.`);
  return { ok: true, track, balance: l.balance, months, rateBp, spreadBp: track === 'prime' ? K.tracks.prime.spreadBp : 0, payment, rateOld: l.rateBp, paymentOld: l.payment, fee, trackOld: l.track || 'prime' };
}
export function refinance(st, track) {
  const q = refiQuote(st, track); if (!q.ok) return q;
  const p = homeOf(st), old = st.loans.find((x) => x.id === p.loanId), id = st.nextLoanId++, h = st.household;
  post(st, 'm' + st.month + ':home:refi:' + p.id, 'home-refi', 'מחזור משכנתה — ' + trackName(track, q.spreadBp), [['L:loan:' + old.id, q.balance], ['L:loan:' + id, -q.balance], ['X:fees', q.fee], ['A:cash', -q.fee]]);
  h.cash -= q.fee;
  st.loans = st.loans.filter((x) => x !== old);
  st.loans.push({ id, kind: 'mortgage', track, label: `משכנתה — ${trackName(track, q.spreadBp)} — ${p.name}`, principal: q.balance, balance: q.balance, spreadBp: q.spreadBp, rateBp: q.rateBp, months: q.months, monthsLeft: q.months,
    payment: q.payment, start: st.month, missed: 0, paidPrincipal: old.paidPrincipal, paidInterest: old.paidInterest, ...(track === 'cpi' ? { cpiAt: st.macro.cpiPpm } : {}) });
  p.loanId = id; p.h.refi = 1; p.h.track = track; p.h.primeAt = st.macro.primeBp;
  ev(st, p, 'refinanced', { track, rateBp: q.rateBp, fee: q.fee }); note(st, 'home-refi', q.fee);
  return { ...q, ok: true, loan: id };
}

/* ------------------------------------------------------------------ selling */
export function sellQuote(st, quick = false) {
  const p = homeOf(st); if (!p) return { ok: false, reason: 'no-home', text: 'אין בית למכור.' };
  const q = listQuote(st, p.id, quick); if (!q.ok) return q;
  return { ok: true, ...q, price: q.now.price, agent: q.now.agent, lawyer: q.now.lawyer, loan: q.now.loan, net: q.now.net };
}
export function unlistHome(st) { const p = homeOf(st); if (!p) return { ok: false, reason: 'no-home', text: 'אין בית.' }; return unlist(st, p.id); }
export function sell(st, quick = false) { const p = homeOf(st); if (!p) return { ok: false, reason: 'no-home' }; return listProperty(st, p.id, quick); }
/** The sale closed (sim/property.js closeSale): the household rents again — at a room while a debt arrangement runs — and pays for moving out. */
export function afterHomeSale(st, p, key) {
  const h = st.household, a = !!st.arrangement, prev = p.h && p.h.prev;
  const cost = a ? indexed(S(ECON.arrangement.cheapRoom), st.macro.cpiPpm) : indexed(S(ECON.housing.rent.rent), st.macro.cpiPpm);
  h.housing = { kind: a ? 'room' : 'rent', cost, cpiAt: st.macro.cpiPpm, since: st.month };
  void prev;
  pay(st, key('move-out'), 'home-move', 'מעבר דירה אחרי מכירת הבית', 'X:home:move', ix(st, H().move));
  const w = st.world.home; if (w) { w.n += 1; w.decision = null; }
}

/* ------------------------------------------------------------------ what the screens and the goals read */
/** The share of the household's net income that the home costs now (bp): rent, or running costs plus the mortgage payment. */
export function shareBp(st) {
  const inc = incomeOf(st); if (inc <= 0) return 10000;
  const p = homeOf(st), loan = p && p.loanId != null ? st.loans.find((l) => l.id === p.loanId) : null;
  const cost = st.household.housing.cost + (loan ? Math.min(loan.payment, loan.balance + monthInterest(loan.balance, loan.rateBp)) : 0);
  return Math.floor(cost * 10000 / inc);
}
/** One more month of the chapter's lesson (called from updateChapters): a documented decision, a home cost within the share of the income, a cushion, nothing unpaid. → the new counter */
export function tickMonths(st, prev, now) {
  const w = stateOf(st), G = H();
  const ok = !!w && !!w.decision && now.clean && !st.arrangement && st.overdraft.balance === 0 && shareBp(st) <= G.shareBp && st.household.cash >= monthlyOutgo(st) * G.cushionMonths;
  return ok ? prev + 1 : 0;
}
/** The chapter's board panel / sheet. Read only. */
export function view(st) {
  const w = stateOf(st), p = homeOf(st), offer = currentOffer(st);
  const base = { n: w ? w.n : 1, canView: !p && (!w || w.viewM !== st.month), decision: w ? w.decision : null, inspected: !!w && w.insp === offer.n };
  if (p) {
    const l = p.loanId == null ? null : st.loans.find((x) => x.id === p.loanId), refi = TRACKS.map((t) => ({ track: t, ...refiQuote(st, t) }));
    return { ...base, owner: true, id: p.id, name: p.name, status: p.status, listing: p.listing, request: p.request, loan: l ? { id: l.id, track: l.track || 'prime', balance: l.balance, rateBp: l.rateBp, payment: l.payment, monthsLeft: l.monthsLeft } : null, months: st.month - p.sinceM,
      share: shareBp(st), running: st.household.housing.cost, refi, refiUsed: p.h.refi >= 1, primeAt: p.h.primeAt, prime: st.macro.primeBp };
  }
  return { ...base, owner: false, offer, rentNow: st.household.housing.cost, compare: TRACKS.flatMap((t) => H().months.map((m) => ({ track: t, ...quote(st, offer, { track: t, months: m, checked: base.inspected }) }))), minDownBp: minDownBp(st), share: shareBp(st), income: incomeOf(st) };
}
/** The lines of a sheet for the board decisions. */
export const sheet = { buy: buyLines, rent: RENT_LINES, refi: REFI_LINES, sell: SELL_LINES };
export const saleNow = (st, p, bp = 10000) => saleQuote(st, p, bp);
export { propOf };

/** The save checks of the home (state.js problems): `p.h` of a home property and `world.home`. → a list of messages */
export function homeProblems(st) {
  const out = [], w = st.world; if (!w) return out;
  const bad = (m) => out.push('home: ' + m);
  if (w.home !== undefined) {
    const x = w.home; if (!x || typeof x !== 'object' || !isInt(x.n) || x.n < 1 || !isInt(x.viewM) || !isInt(x.insp) || x.insp < 0) bad('record');
    else if (x.decision != null && (typeof x.decision !== 'object' || !isInt(x.decision.m) || x.decision.m > st.month || !isInt(x.decision.n) || !['buy', 'rent'].includes(x.decision.choice))) bad('decision');
  }
  const homes = (w.props || []).filter((p) => p && p.home && p.status !== 'sold');
  if (homes.length > 1) bad('more than one home');
  for (const p of w.props || []) {
    if (!p || !p.home) continue;
    const q = p.h; if (!q || typeof q !== 'object' || !TRACKS.includes(q.track) || !isInt(q.refi) || q.refi < 0 || q.refi > 1 || !isInt(q.run) || q.run <= 0 || !isInt(q.primeAt) || !q.prev || typeof q.prev !== 'object') { bad('shape of ' + p.id); continue; }
    if (p.kind !== 'home' || p.lease || p.rent !== 0 || p.tenants !== 0) bad(p.id + ' has a tenant');
    const l = p.loanId == null ? null : (st.loans || []).find((x) => x && x.id === p.loanId);
    if (l && (l.track !== q.track || !['prime', 'fixed', 'cpi'].includes(l.track))) bad('loan track of ' + p.id);
    if (p.status !== 'sold' && st.household.housing.kind !== 'own') bad('the household does not live in ' + p.id);
  }
  for (const l of st.loans || []) if (l && l.track !== undefined && (!TRACKS.includes(l.track) || (l.track === 'cpi' && !isInt(l.cpiAt)))) bad('loan ' + l.id + ' track');
  if (st.household.housing.kind === 'own' && homes.length !== 1) bad('lives in an own home that is not owned');
  return out;
}
