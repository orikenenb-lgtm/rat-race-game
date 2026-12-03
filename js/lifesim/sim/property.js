// מסלול חיים — a property that is really operated (brief v2 §17 "נדל"ן: רכישה, מימון, תחזוקה, שוכרים, תקופות ריקות ומכירה
// שאינה מיידית"). Pure: state in, state mutated; no DOM, no clock of its own, no Math.random.
// GAME ASSUMPTIONS (content/property/market.js): prices, yields and every rate are synthetic; the purchase tax, the tax on
// rent and the tax on a gain are single flat rates of this game, not the law.
//   OFFER     fixed by the life's seed, the kind and a running number — a reload shows the same flat at the same price
//   BUYING    price + purchase tax + lawyer (+ the conversion spread abroad); with a mortgage: a minimum own share, and a
//             payment the bank accepts (35 % of net pay + 70 % of the expected rent, less the other loan payments). The
//             mortgage is an ordinary prime-linked loan of the simulation (kind 'mortgage') and is paid on bills day.
//   A MONTH   (bills day, once — the ledger keys carry the month) rent from a tenant, or an empty month with its own costs
//             and a chance to find a tenant; insurance; the tax on rent; the agent's fee; a repair that is asked for and
//             is fixed now (care 'prompt') or left to wait (care 'minimal': cheaper today, dearer later, and the tenant
//             remembers); the end of a lease, where staying depends on how the tenant was treated.
//   DELEGATION a managing agent costs 8 % of the rent and a month's rent for a new tenant, marks repairs up, and takes
//             tenants that miss a payment more often; looking after it yourself is free but waits when you are worn out.
//   SELLING   takes months (how many depends on the economy), or one month at a lower price; agent, lawyer and tax on a
//             gain come off; the mortgage is paid from the proceeds; then the property is not owned and brings nothing.
//   VALUE     the conservative value (state.js netWorth) is what a sale today would leave before the mortgage.
// Ledger: A:property:<id> (what was paid) · L:loan:<n> (mortgage) · I:property:rent · I:property:gain · X:property:buy /
// agent / insurance / repair / vacant / sell / loss · X:fx · X:tax.
import { S, pctBp, mulDiv, indexed, annuity, fmt } from '../money.js';
import { post } from '../ledger.js';
import { hashStr } from '../rng.js';
import { ECON, rulesOf } from '../content/economy.js';
import { PROPERTY } from '../content/property/market.js';
import { pay, loanPayments, toArrangement, settleArrangement, addToArrangement } from './credit.js';
import { netPay } from './work.js';
import { note } from './util.js';
import { endForAsset } from './contracts.js';             // (a cycle: used inside functions only)
import { draw, feeBp, payCost, receiveNet, toLocal } from './invest.js';
import { remember } from './history.js';
import { openSecond, afterSale } from './nonbank.js';        // (a cycle, like credit.js ↔ property.js: used inside functions only)
import { stepHome, afterHomeSale } from './home.js';           // [ch7] (a cycle: used inside functions only)

const P = PROPERTY;
export const propOf = (st, id) => st.world.props.find((p) => p.id === id) || null;
export const ownedProps = (st) => st.world.props.filter((p) => p.status !== 'sold');
const foreign = (x) => x.cur !== 'ILS';
const rateOf = (st) => st.world.market.eurPpm;
const step = (r, u) => r[0] + r[2] * Math.floor(u * (Math.floor((r[1] - r[0]) / r[2]) + 1));
const ev = (st, p, t, d = null) => { p.events.push({ m: st.month, t, d }); if (p.events.length > P.eventsKeep) p.events.splice(1, p.events.length - P.eventsKeep); remember(st, p.country, p.id, t, d); };
/** An amount in the property's own currency → agorot (rounded down). */
const localOf = (st, p, amount) => (foreign(p) ? toLocal(amount, rateOf(st)) : amount);

/* ------------------------------------------------------------------ offers */
/** Offer number `n` of a kind for this life. Pure function of the seed, the kind, n and the price level of the day it is made. */
export function genOffer(st, kind, n) {
  const K = P.kinds[kind]; if (!K) throw new Error('property: kind ' + kind);
  const u = (t) => draw(st, 'offer:' + kind + ':' + n + ':' + t), round = (x, to) => Math.max(to, Math.round(x / to) * to), unit = (x) => round(mulDiv(x * 100, st.world.market.propPpm, 1000000), 10000);   // whole hundreds
  const price = unit(step(K.price, u('price'))), yieldBp = step(K.yieldBp, u('yield'));
  const defect = u('defect') * 10000 < K.defectBp ? unit(step(K.defect, u('defect-cost'))) : 0;
  return { id: kind + '-' + n, kind, n, country: K.country, cur: K.cur, name: K.name + ' ' + K.places[Math.floor(u('place') * K.places.length)], price, yieldBp, rent: round(mulDiv(price, yieldBp, 120000), 1000),
    tenantMonths: u('tenant') < 0.5 ? 3 + Math.floor(u('tenant-months') * 8) : 0, defect, sub: hashStr(st.seed + ':' + kind + ':' + n) };
}
export const inspectFee = (st, offer) => { const f = indexed(S(P.kinds[offer.kind].inspect), st.macro.cpiPpm); return foreign(offer) ? payCost(f, rateOf(st)).total : f; };

/** Pay for an inspection of an offer (the desk scene and the offer abroad both come here). */
export function payInspection(st, offer, fee = inspectFee(st, offer)) {
  post(st, 'm' + st.month + ':prop:check:' + offer.id, 'inspection', 'בדיקת מהנדס — ' + offer.name, [['X:property:inspection', fee], ['A:cash', -fee]]); st.household.cash -= fee;
  return fee;
}
/**
 * What buying would take. opt = {price (the agreed price in the offer's currency; default the asking price), down (agorot of
 * your own money toward the price; default all of it), months (of the mortgage), manage: 'self'|'agent'}. Changes nothing.
 * → {ok, price, priceLocal, tax, lawyer, fx, down, owed, months, rateBp, payment, cash (everything that leaves the account now), manage} | {ok:false, reason, text}
 */
/** The smallest own share (bp of the price) the bank asks for this kind of property, for this life (rules ≥ 5: ECON.v5.letDownBp for the one-room flat). */
export const minDownOf = (st, kind) => (rulesOf(st).v5 && kind === 'studio' ? ECON.v5.letDownBp : P.kinds[kind].minDownBp);
/** How much of the expected rent the bank counts toward the payment it accepts (bp). */
export const rentCountsOf = (st) => (rulesOf(st).v5 ? ECON.v5.rentCountsBp : P.mortgage.rentCountsBp);
export function buyQuote(st, offer, opt = {}) {
  const K = P.kinds[offer.kind], price = opt.price == null ? offer.price : opt.price, no = (reason, text) => ({ ok: false, reason, text });
  if (st.arrangement) return no('arrangement', 'בזמן הסדר חוב אי אפשר לקנות נכס.');
  const conv = foreign(offer) ? payCost(price, rateOf(st)) : { base: price, fee: 0, total: price }, priceLocal = conv.base;
  const tax = feeBp(priceLocal, P.buy.taxBp), lawyer = feeBp(priceLocal, P.buy.lawyerBp);
  const down = opt.down == null ? priceLocal : opt.down, owed = priceLocal - down, manage = K.agentOnly ? 'agent' : opt.manage === 'agent' ? 'agent' : 'self';
  if (!Number.isSafeInteger(down) || down < 0 || owed < 0) return no('bad-down', 'סכום לא תקין.');
  let rateBp = 0, payment = 0, months = 0;
  if (owed > 0) {
    if (!K.maxMonths) return no('no-mortgage', 'לנכס הזה אין משכנתה: קונה מחוץ למדינה משלם את כל המחיר.');
    if (down < pctBp(priceLocal, minDownOf(st, offer.kind))) return no('down', `ההון העצמי המינימלי לנכס הזה הוא ${fmt(pctBp(priceLocal, minDownOf(st, offer.kind)))}.`);
    months = opt.months | 0; if (months < 12 || months > K.maxMonths) return no('months', `תקופת המשכנתה היא בין 12 ל־${K.maxMonths} חודשים.`);
    if (st.arrears.balance > 0 || st.loans.some((l) => l.missed > 0)) return no('arrears', 'הבנק לא נותן משכנתה כשיש חשבון שלא שולם או תשלום הלוואה שלא שולם.');
    if (st.record && st.record.lastEnd != null && st.month - st.record.lastEnd < ECON.arrangement.coolMonths) return no('record', 'אחרי הסדר חוב צריך לחכות לפני שהבנק נותן אשראי חדש.');
    if (!st.job || st.job.ending || st.month - st.job.since < P.mortgage.minIncomeMonths) return no('income', `משכנתה דורשת עבודה של ${P.mortgage.minIncomeMonths} חודשים לפחות.`);
    if (st.loans.length >= ECON.credit.maxLoans + 1) return no('too-many-loans', 'יש כבר יותר מדי הלוואות פתוחות.');
    rateBp = st.macro.primeBp + P.mortgage.spreadBp; payment = annuity(owed, rateBp, months);
    const room = pctBp(netPay(st.job.gross) + pctBp(localOf(st, offer, offer.rent), rentCountsOf(st)), P.mortgage.dtiBp) - loanPayments(st);
    if (payment > room) return no('dti', `ההחזר החודשי (${fmt(payment)}) גבוה ממה שהבנק מאשר לפי ההכנסה שלך (${fmt(Math.max(0, room))}).`);
  }
  // rules ≥ 5: a second mortgage from a lender outside the bank completes the own share (sim/nonbank.js topUpQuote builds opt.second)
  const sec = opt.second && rulesOf(st).v5 && owed >= 0 && Number.isSafeInteger(opt.second.amount) && opt.second.amount > 0 && opt.second.amount < down ? opt.second : null;
  const cash = down + tax + lawyer + conv.fee - (sec ? sec.amount - sec.fee : 0);
  if (cash > st.household.cash) return { ...no('no-cash', `צריך ${fmt(cash)} בחשבון (הון עצמי, מס רכישה ועורך דין), ויש ${fmt(st.household.cash)}.`), cash };
  return { ok: true, price, priceLocal, tax, lawyer, fx: conv.fee, down, owed, months, rateBp, payment, cash, manage, ...(sec ? { second: sec } : {}) };
}
/** Buy. opt as buyQuote, plus `checked` (the inspection was done — recorded in the history). → {ok, id, …quote} */
export function buy(st, offer, opt = {}) {
  const q = buyQuote(st, offer, opt); if (!q.ok) return q;
  const w = st.world, id = 'p' + w.nextProp++, K = P.kinds[offer.kind], h = st.household, lines = [['A:property:' + id, q.priceLocal], ['X:property:buy', q.tax + q.lawyer], ['X:fx', q.fx], ['A:cash', -q.cash]];
  let loanId = null;
  if (q.owed > 0) {
    loanId = st.nextLoanId++;
    st.loans.push({ id: loanId, kind: 'mortgage', label: 'משכנתה — ' + offer.name, principal: q.owed, balance: q.owed, spreadBp: P.mortgage.spreadBp, rateBp: q.rateBp, months: q.months, monthsLeft: q.months,
      payment: q.payment, start: st.month, missed: 0, paidPrincipal: 0, paidInterest: 0 });
    lines.push(['L:loan:' + loanId, -q.owed]);
  }
  if (q.second) { const sid = openSecond(st, q.second, id, offer.name); lines.push(['X:fees', q.second.fee], ['L:loan:' + sid, -q.second.amount]); }
  post(st, 'm' + st.month + ':prop:' + id + ':buy', 'property-buy', 'רכישת ' + offer.name, lines);
  h.cash -= q.cash;
  const p = { id, kind: offer.kind, country: K.country, cur: K.cur, name: offer.name, status: 'active', since: st.clock.day, sinceM: st.month, offer: offer.id, sub: offer.sub,
    priceCur: q.price, book: q.priceLocal, paid: q.priceLocal, buyCosts: q.tax + q.lawyer + q.fx, down: q.down, owed0: q.owed, loanId, ppmAt: w.market.propPpm, fxAt: foreign(offer) ? rateOf(st) : null, yieldBp: offer.yieldBp,
    rent: offer.rent, lease: offer.tenantMonths > 0 ? { until: st.month + offer.tenantMonths, n: 1, late: 0 } : null, tenants: offer.tenantMonths > 0 ? 1 : 0, vacant: 0, rel: P.care.relStart, care: 'prompt', manage: q.manage,
    request: null, defect: offer.defect > 0 ? { m: st.month + 1 + Math.floor(draw(st, 'defect-when:' + id) * 3), cost: offer.defect, known: !!opt.checked } : null, listing: null, sold: null,
    months: 0, last: null, total: { rent: 0, costs: 0, repairs: 0, tax: 0, net: 0, vacant: 0 }, events: [] };
  if (q.second) p.own = q.cash;                                 // the buyer's own money in it (what a forced sale can wipe out)
  w.props.push(p);
  if (!w.countries.includes(p.country)) w.countries.push(p.country);
  ev(st, p, 'bought', { price: q.priceLocal, down: q.down, owed: q.owed, months: q.months, costs: p.buyCosts, checked: !!opt.checked, tenant: !!p.lease, manage: p.manage }); note(st, 'property-bought', q.priceLocal);
  return { ...q, ok: true, id };
}

/* ------------------------------------------------------------------ value */
/** Market value today in the property's own currency, and in agorot. */
export const marketCur = (st, p) => mulDiv(p.priceCur, st.world.market.propPpm, p.ppmAt);
export const marketValue = (st, p) => localOf(st, p, marketCur(st, p));
export const marketRent = (st, p) => mulDiv(marketCur(st, p), p.yieldBp, 120000);
/** What a sale at `bp` of the market value would leave. → {price, agent, lawyer, fx, gain, tax, loan, net (to the account, after the mortgage)} */
export function saleQuote(st, p, bp = 10000) {
  const cur = pctBp(marketCur(st, p), bp), conv = foreign(p) ? receiveNet(cur, rateOf(st)) : { base: cur, fee: 0 }, price = conv.base;
  const agent = feeBp(price, P.sale.agentBp), lawyer = feeBp(price, P.sale.lawyerBp), gain = price - agent - lawyer - conv.fee - p.paid - p.buyCosts, tax = gain > 0 && !p.home ? feeBp(gain, P.sale.gainTaxBp) : 0;      // [ch7] the home the player lives in: no tax on a gain (a game assumption, said on the sheet)
  const l = p.loanId == null ? null : st.loans.find((x) => x.id === p.loanId), loan = l ? l.balance : 0;
  return { price, agent, lawyer, fx: conv.fee, gain, tax, loan, net: price - agent - lawyer - conv.fee - tax - loan };
}
/** The conservative value of an owned property: what a sale today at 95 % of the market value would leave, before the mortgage (debts are counted on their own). */
export function propRealisable(st, p) { if (!p || p.status === 'sold') return 0; const q = saleQuote(st, p, P.value.haircutBp); return Math.max(0, q.net + q.loan); }
export const propsRealisable = (st) => st.world.props.reduce((s, p) => s + propRealisable(st, p), 0);
export const propsBook = (st) => st.world.props.reduce((s, p) => s + (p.status === 'sold' ? 0 : p.book), 0);
/** The fixed cost of a month of owning it with nobody paying rent (insurance + what an empty month costs) — the reserve the chapter goals ask for. */
export function carryCost(st, p) { if (p.home) return 0; const K = P.kinds[p.kind];      // [ch7] a home's costs are the household's own month (monthlyOutgo), not a property's reserve
   return Math.floor(p.paid * K.insureBp / 120000) + localOf(st, p, indexed(K.vacantCost * 100, st.macro.cpiPpm)) + (p.loanId != null ? (st.loans.find((l) => l.id === p.loanId) || { payment: 0 }).payment : 0); }

/* ------------------------------------------------------------------ the owner's decisions */
export function setCare(st, id, care) {
  const p = propOf(st, id); if (!p || p.status === 'sold') return { ok: false, reason: 'no-property', text: 'אין נכס כזה בבעלותך.' };
  if (!['prompt', 'minimal'].includes(care) || care === p.care) return { ok: false, reason: 'same', text: 'זו כבר הדרך שבה הנכס מטופל.' };
  p.care = care; ev(st, p, 'care', { care }); return { ok: true, care };
}
export function setManage(st, id, manage) {
  const p = propOf(st, id); if (!p || p.status === 'sold') return { ok: false, reason: 'no-property', text: 'אין נכס כזה בבעלותך.' };
  if (!['self', 'agent'].includes(manage) || manage === p.manage) return { ok: false, reason: 'same', text: 'כך הנכס כבר מנוהל.' };
  if (manage === 'self' && P.kinds[p.kind].agentOnly) return { ok: false, reason: 'agent-only', text: 'נכס במדינה אחרת מנוהל רק דרך חברת ניהול מקומית.' };
  p.manage = manage; ev(st, p, 'manage', { manage }); return { ok: true, manage };
}
/** How long a sale would take if it were listed now (months). quick = one month at P.sale.quickBp of the value.
 *  The buyer's luck is ONE fixed draw per property (not per month): taking it off the market and listing it again, or
 *  waiting for another month, cannot roll a shorter sale — only the state of the economy changes the range. */
export function listQuote(st, id, quick = false) {
  const p = propOf(st, id); if (!p || p.status === 'sold') return { ok: false, reason: 'no-property', text: 'אין נכס כזה בבעלותך.' };
  if (p.status === 'listed') return { ok: false, reason: 'listed', text: 'הנכס כבר מוצע למכירה.' };
  const r = P.sale.months[st.macro.regime] || P.sale.months.normal, months = quick ? 1 : r[0] + Math.floor(draw(st, 'sale:' + p.id) * (r[1] - r[0] + 1)), bp = quick ? P.sale.quickBp : 10000;
  return { ok: true, months, range: quick ? [1, 1] : r.slice(), bp, quick: !!quick, now: saleQuote(st, p, bp) };
}
export function list(st, id, quick = false) {
  const q = listQuote(st, id, quick); if (!q.ok) return q;
  const p = propOf(st, id); p.status = 'listed'; p.listing = { since: st.month, due: st.month + q.months, bp: q.bp, quick: q.quick };
  ev(st, p, 'listed', { months: q.months, quick: q.quick }); note(st, 'property-listed', q.months);
  return q;
}
/** A collapse puts a mortgaged property up for a quick sale (sim/credit.js seizeAssets): one month, at the quick price,
 *  and it cannot be taken off the market while the debt arrangement runs. A listing that was already open becomes this one. */
export function forceList(st, id, by = null) {
  const p = propOf(st, id); if (!p || p.status === 'sold') return { ok: false, reason: 'no-property' };
  const due = p.listing ? Math.min(p.listing.due, st.month + 1) : st.month + 1, lender = (by && by.lender) || (p.listing && p.listing.lender), bp = lender ? Math.min(by && by.bp ? by.bp : P.sale.quickBp, p.listing && p.listing.lender ? p.listing.bp : P.sale.quickBp) : P.sale.quickBp;
  p.status = 'listed'; p.listing = { since: p.listing ? p.listing.since : st.month, due, bp, quick: true, forced: true, ...(lender ? { lender: true } : {}) };      // lender: a lender outside the bank called a second mortgage (sim/nonbank.js)
  ev(st, p, 'forced-sale', { bp }); return { ok: true, due };
}
/** The arrangement that forced a sale ended before a buyer was found: the property comes off the market and stays the player's. */
export function releaseForced(st, id) {
  const p = propOf(st, id); if (!p || p.status !== 'listed' || !p.listing || !p.listing.forced) return false;
  p.status = 'active'; p.listing = null; ev(st, p, 'forced-released'); return true;
}
export function unlist(st, id) {
  const p = propOf(st, id); if (!p || p.status !== 'listed') return { ok: false, reason: 'not-listed', text: 'הנכס לא מוצע למכירה.' };
  if (p.listing.forced && st.arrangement) return { ok: false, reason: 'forced', text: 'הנכס נמכר כחלק מהסדר החוב: המשכנתה שלו נפרעת מהמכירה, ואי אפשר להוריד אותו מהשוק כל עוד ההסדר פעיל.' };
  if (p.listing.lender) return { ok: false, reason: 'forced', text: 'הנכס במכירה כפויה: המלווה של המשכנתה השנייה דרש את כל החוב, ואי אפשר להוריד את הנכס מהשוק.' };
  p.status = 'active'; p.listing = null; ev(st, p, 'unlisted'); return { ok: true };
}

/* ------------------------------------------------------------------ the month */
function closeSale(st, p, K) {
  const lender = !!p.listing.lender && !st.arrangement;          // a second mortgage was called: the sale closes whatever it brings; what the price does not cover is a bill that was not paid
  const q = saleQuote(st, p, p.listing.bp), h = st.household, forced = (!!p.listing.forced && !!st.arrangement) || lender;
  // the price would not even close the mortgage, and there is no cash to add: an ordinary sale waits; a sale forced by a
  // collapse closes anyway, and what the price did not cover joins the debt arrangement (the property is gone by then)
  if (q.net < 0 && h.cash < -q.net && !forced) { p.listing.due += 1; ev(st, p, 'sale-stuck', { short: -q.net - h.cash }); return null; }
  const short = q.net < 0 && forced ? -q.net : 0, toDebt = q.net > 0 ? toArrangement(st, q.net) : 0, cash = short ? 0 : q.net - toDebt;
  const diff = q.price - p.book, lines = [['A:cash', cash], lender ? ['L:arrears', -short] : ['L:arrangement', toDebt - short], ['X:property:sell', q.agent + q.lawyer], ['X:fx', q.fx], ['X:tax', q.tax], ['A:property:' + p.id, -p.book], diff >= 0 ? ['I:property:gain', -diff] : ['X:property:loss', -diff]];
  if (q.loan > 0) { const l = st.loans.find((x) => x.id === p.loanId); lines.push(['L:loan:' + l.id, q.loan]); l.paidPrincipal += q.loan; st.loans = st.loans.filter((x) => x !== l); }
  post(st, K('sale'), 'property-sale', 'מכירת ' + p.name, lines.filter((l) => l[1] !== 0 || l[0] === 'A:cash'));
  h.cash += cash; if (short) { if (lender) st.arrears.balance += short; else addToArrangement(st, short); }
  const wasLender = !!p.listing.lender;
  p.sold = { m: st.month, day: st.clock.day, price: q.price, net: q.net, gain: q.gain, tax: q.tax, costs: q.agent + q.lawyer + q.fx, loan: q.loan, ...(toDebt || short ? { toDebt, short } : {}), ...(p.listing.forced ? { forced: true } : {}), ...(wasLender ? { lender: true } : {}) };
  p.status = 'sold'; endForAsset(st, p.id); p.book = 0; p.lease = null; p.request = null; p.defect = null; p.listing = null; p.loanId = null;
  if (p.home) afterHomeSale(st, p, K);                          // [ch7] the household rents again
  if (rulesOf(st).v5) afterSale(st, p, K, cash, p.sold);
  ev(st, p, 'sold', { price: q.price, net: q.net, gain: q.gain, loan: q.loan, toDebt, short }); note(st, 'property-sold', q.net);
  settleArrangement(st);
  return q;
}
/**
 * The property part of bills day — every owned property, once a month. → the month's summary, also kept in
 * state.world.month = {m, rent (a tenant paid somewhere), abroad (a tenant paid in another country), delegated (an
 * agent-run property left a profit), net} for the chapter goals.
 */
export function stepProperty(st) {
  const w = st.world, sum = { m: st.month, rent: false, abroad: false, delegated: false, net: 0, sold: [] };
  if (w.month && w.month.m === st.month) return { ...sum, repeat: true };      // this bills day was already done: nothing is paid, received or counted twice
  for (const p of w.props) {
    if (p.status === 'sold' || p.last === st.month) continue;
    p.last = st.month; p.months += 1;
    const K = P.kinds[p.kind], u = (t) => draw(st, 'prop:' + p.id + ':' + t + ':' + st.month), key = (s) => 'm' + st.month + ':prop:' + p.id + ':' + s, agent = p.manage === 'agent';
    if (p.home) { stepHome(st, p, key); if (p.status === 'listed' && st.month >= p.listing.due) { const q = closeSale(st, p, key); if (q) sum.sold.push({ id: p.id, net: q.net }); } continue; }      // [ch7] a home: no tenant, no rent
    let net = 0; const hard = !!rulesOf(st).v5 && st.macro.regime === 'slow';      // rules ≥ 5: trouble comes together in a slowdown (ECON.v5.slowDefaultX / slowRepairX)
    /** An expense in the property's currency: converted (rounded up, with the spread) when abroad. */
    const spend = (tag, acct, memo, amount) => {
      if (amount <= 0) return 0;
      const c = foreign(p) ? payCost(amount, rateOf(st)) : { base: amount, fee: 0 };
      pay(st, key(tag), 'property', p.name + ' — ' + memo, acct, c.base); if (c.fee) pay(st, key(tag + '-fx'), 'property', p.name + ' — המרת מטבע', 'X:fx', c.fee);
      net -= c.base + c.fee; p.total.costs += c.base + c.fee; return c.base + c.fee;
    };
    // 1. something breaks (the defect that came with it, or wear)
    if (!p.request) {
      if (p.defect && st.month >= p.defect.m) { p.request = { since: st.month, cost: p.defect.cost, why: 'defect' }; ev(st, p, 'repair-asked', { cost: localOf(st, p, p.defect.cost), why: 'defect', known: p.defect.known }); p.defect = null; }
      else if (u('wear') * 10000 < K.repairBp * (hard ? ECON.v5.slowRepairX : 100) / 100) { const cost = mulDiv(step(K.repair, u('wear-cost')) * 100, st.macro.cpiPpm, 1000000); p.request = { since: st.month, cost, why: 'wear' }; ev(st, p, 'repair-asked', { cost: localOf(st, p, cost), why: 'wear' }); }
    }
    // 2. the tenant, or the empty month
    if (p.lease) {
      if (u('default') * 10000 < P.rent.defaultBp[p.manage] * (hard ? ECON.v5.slowDefaultX : 100) / 100) {
        p.lease.late += 1; ev(st, p, 'rent-missed', { late: p.lease.late });
        if (p.lease.late >= 2) { p.lease = null; p.vacant = 0; ev(st, p, 'tenant-out', { why: 'unpaid' }); }
      } else {
        const c = foreign(p) ? receiveNet(p.rent, rateOf(st)) : { base: p.rent, fee: 0, net: p.rent };
        post(st, key('rent'), 'property', p.name + ' — שכר דירה מהשוכר', [['A:cash', c.net], ['X:fx', c.fee], ['I:property:rent', -c.base]]); st.household.cash += c.net;
        net += c.net; p.total.rent += c.base; p.lease.late = 0; sum.rent = true; if (p.country !== 'il') sum.abroad = true;
        const tax = feeBp(c.base, P.rent.taxBp); pay(st, key('tax'), 'property', p.name + ' — מס על שכר הדירה', 'X:tax', tax); net -= tax; p.total.tax += tax;
        if (agent) spend('agent', 'X:property:agent', 'דמי ניהול', feeBp(p.rent, P.agent.feeBp));
      }
    } else {
      p.vacant += 1; p.total.vacant += 1;
      spend('vacant', 'X:property:vacant', 'חודש בלי שוכר (ועד בית, ארנונה)', mulDiv(K.vacantCost * 100, st.macro.cpiPpm, 1000000));
      if (p.status !== 'listed' && u('find') * 10000 < K.findBp[st.macro.regime] + (agent ? P.agent.findBonusBp : 0)) {
        p.rent = marketRent(st, p); p.tenants += 1; p.lease = { until: st.month + P.rent.leaseMonths, n: p.tenants, late: 0 }; p.rel = P.care.relStart;
        if (agent) spend('relet', 'X:property:agent', 'דמי תיווך לשוכר חדש', p.rent * P.agent.reletMonths); else spend('relet', 'X:property:agent', 'מודעה לשוכר חדש', foreign(p) ? 0 : indexed(S(P.self.adCost), st.macro.cpiPpm));
        ev(st, p, 'tenant-in', { rent: localOf(st, p, p.rent), after: p.vacant }); p.vacant = 0;
      }
    }
    // 3. insurance
    spend('insurance', 'X:property:insurance', 'ביטוח', Math.floor(p.priceCur * K.insureBp / 120000));
    // 4. the repair that was asked for
    if (p.request) {
      const age = st.month - p.request.since, tired = !agent && st.time && st.time.energy <= P.self.tiredAt && age === 0, forced = age >= P.care.deferMonths;
      if ((p.care === 'prompt' && !tired) || forced) {
        let cost = p.request.cost; if (agent) cost += pctBp(cost, P.agent.repairMarkBp); if (forced) cost += pctBp(cost, P.care.deferMarkBp);
        const paid = spend('repair', 'X:property:repair', 'תיקון', cost); p.total.repairs += paid;
        if (p.lease && age <= 1) p.rel = Math.min(P.care.relMax, p.rel + P.care.relPrompt);
        ev(st, p, 'repaired', { cost: paid, waited: age, forced }); p.request = null;
      } else if (p.lease) {
        p.rel = Math.max(0, p.rel + P.care.relOpen); ev(st, p, 'repair-waits', { months: age + 1, rel: p.rel, tired });
        if (p.rel <= P.care.leaveAt) { p.lease = null; p.vacant = 0; ev(st, p, 'tenant-out', { why: 'neglect' }); }
      }
    }
    // 5. the end of the lease
    if (p.lease && st.month >= p.lease.until) {
      if (u('renew') * 10000 < P.rent.renewBaseBp + p.rel * P.rent.renewPerRelBp) { p.lease.until += P.rent.leaseMonths; p.rent = Math.max(p.rent, marketRent(st, p)); ev(st, p, 'lease-renewed', { rent: localOf(st, p, p.rent), rel: p.rel }); }
      else { p.lease = null; p.vacant = 0; ev(st, p, 'tenant-out', { why: 'lease-end', rel: p.rel }); }
    }
    p.total.net += net; p.lastNet = net; sum.net += net;
    if (agent && net > 0) sum.delegated = true;
    // 6. a sale that was waiting for its buyer
    if (p.status === 'listed' && st.month >= p.listing.due) { const q = closeSale(st, p, key); if (q) sum.sold.push({ id: p.id, net: q.net }); }
  }
  w.month = { m: sum.m, rent: sum.rent, abroad: sum.abroad, delegated: sum.delegated, net: sum.net };
  return sum;
}
