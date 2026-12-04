// מסלול חיים — CHAPTER 10: A SUPPLIER FAR AWAY (08-CHAPTERS-4-9 §0 G1–G12, rules ≥ 6). A contract of kind 'import' (sim/contracts.js) with a `po` record: one purchase order from a supplier in Spain, priced in euro,
// and the stock line (`world.sup`) that the goods feed. Pure: state in, state mutated; no DOM, no wall clock, no random stream (G7: every uncertain thing is a hash of the seed and a tag: `draw`).
//   An order: a size (months of sales), terms (a deposit and the balance when the goods ship · supplier credit: the balance 60 days after arrival at a higher price · full prepayment with the cheaper supplier), freight
//   (sea / air) and an optional forward on the balance in euro (the export module's fee, `forwardFee`, and the same duty: it settles when the balance is paid, or when the order is cancelled).
//   Money (all through the ledger, keys m<month>:ctr:<id>:<k>:<line>): order — the deposit leaves in euro at today's rate less the spread, it is an ASSET (A:supply:prepaid) · ship day — the deposit and the freight and the balance
//   become goods on the way (A:supply:transit) · arrival (after a delay that is a hash of the order and the economy of the day) — the goods are checked: a share may be unsellable (X:supply:defect), the rest is stock (A:supply:stock);
//   supplier credit becomes a debt in euro (L:supply:<id>) that is paid, at the rate of that day, on its day · every month the line sells what the stock allows: a stock-out loses the sale and part of the customers (loyalty),
//   a full shelf costs storage. Tax on the line's profit follows the shop's rule (a loss is carried). A shop with a partner shares the line's profit like its own.
//   Nothing here can make money by itself: every conversion pays the spread, the forward is a duty, a cancelled order gives back only part of the deposit, a claim returns at most part of what was written off.
import { post, balance } from '../ledger.js';
import { schedule, cancel as cancelItem } from '../clock.js';
import { ECON, rulesOf } from '../content/economy.js';
import { CAL } from '../content/calendar.js';
import { fmt, pctBp, mulDiv } from '../money.js';
import { draw, toLocal, toForeign, payCost, receiveNet, floorMulDiv } from './invest.js';
import * as K from './contracts.js';
import { pay } from './credit.js';
import { taxOn } from './work.js';
import { unitOf, cutOf } from './partnership.js';
import { activeBusiness } from './business.js';
import { nonbankLoans } from './nonbank.js';
import { forwardFee, forwardDiff } from './export.js';
import { note } from './util.js';
import { remember } from './history.js';
import { orderLines, HEDGE_SHEET, CANCEL_SHEET, CLAIM_SHEET, STAGE_NAME, REC_TEXT, KIND_TEXT, SIZE_NAME, TERMS_NAME, eur, rateText } from '../content/supply.js';

const X = () => ECON.v6.sup, isInt = Number.isSafeInteger;
export const ITEM = Object.freeze({ stage: 'sup-stage', month: 'sup-month' });
export const stateOf = (st) => (st.world && st.world.sup ? st.world.sup : null);
const ensure = (st) => {
  const w = st.world;
  if (!w.sup) w.sup = { n: 1, nextM: 0, done: 0, chk: 0, dem0: 0, cpi0: 0, stock: 0, loy: 10000, started: null, on: false, mon: 0, streak: 0, best: 0, out: 0, sold: 0, soldM: -9, lost: 0, pl: 0, acc: 0, carry: 0, idle: 0, last: null };
  return w.sup;
};
export const opened = (st) => !!(rulesOf(st).v6 && st.world && st.world.opened && st.world.opened[10] != null);
const orders = (st) => (Array.isArray(st.contracts) ? st.contracts.filter((c) => c && c.kind === 'import' && c.po) : []);
export const ordersOf = orders;
const spot = (st) => st.world.market.eurPpm;
const pick = (list, u) => list[Math.min(list.length - 1, Math.floor(u * list.length))];
const key = (st, c, k, line) => 'm' + st.month + ':ctr:' + c.id + ':' + k + ':' + line;
const hist = (st, c, tag, n) => { c.history.push([st.month, tag, n | 0]); if (c.history.length > ECON.v6.contracts.maxHistory) c.history.shift(); };
const TK = { std: 's', credit: 'c', prepay: 'p' };
export const quoteKey = (a) => a.size + TK[a.terms] + a.ship[0] + (a.hedge ? 1 : 0);
const isOpenStage = (s) => s === 'prod' || s === 'sea' || s === 'port' || s === 'owed';
const openCount = (st) => orders(st).filter((c) => c.status === 'active' && isOpenStage(c.po.stage)).length;
/** A result that is not part of a month (freight, spreads, a write-off, a forward) belongs to the line's profit and to the next tax month. */
const book = (st, v) => { const w = ensure(st); w.acc += v; w.pl += v; };

/* ------------------------------------------------------------------ the line's own numbers */
/** What the line sells in a month at cost (agorot), before the season, the economy and the customers: fixed by the first order, indexed to prices. */
export const demandNow = (st) => { const w = stateOf(st); return w && w.dem0 > 0 ? mulDiv(w.dem0, st.macro.cpiPpm, w.cpi0) : pctBp(unitOf(st), X().demBp); };
const regimeBp = (st) => X().regime[st.macro.regime] || 10000;
const seasonOf = (st, k) => { const S = X().seasonBp; return 10000 - S + Math.floor(draw(st, 'sup:season:' + k) * (2 * S + 1)); };
const staffed = (st) => { const b = activeBusiness(st); return !!b && b.model && b.model.wages > 0; };
const nonbankOn = (st) => nonbankLoans(st).length > 0;
export const stockMonthsBp = (st) => { const w = stateOf(st); if (!w) return 0; const base = pctBp(demandNow(st), regimeBp(st)); return base > 0 ? Math.floor(w.stock * 10000 / base) : 0; };

/* ------------------------------------------------------------------ offers */
/** Offer n of this life: the supplier, the goods, the kind (a normal supplier or the cheaper one that wants full prepayment), the supplier's own record and its production time — all fixed by the seed. */
export function offerOf(st, n) {
  if (!isInt(n) || n < 1) throw new Error('supply: offer ' + n);
  const C = X(), u = (t) => draw(st, 'sup:' + n + ':' + t), r = u('rec') * 10000, rec = r < C.recCut[0] ? 0 : r < C.recCut[1] ? 1 : 2, cheap = n > 1 && u('kind') * 10000 < C.cheapShare;
  return { n, tag: 's' + n, sup: pick(C.suppliers, u('sup')), goods: pick(C.goods, u('goods')), kind: cheap ? 'cheap' : 'std', rec, prod: C.prod[0] + Math.floor(u('prod') * (C.prod[1] + 1)) };
}
export const currentOffer = (st) => offerOf(st, stateOf(st) ? stateOf(st).n : 1);
const creditOpen = (st) => orders(st).reduce((s, c) => (c.status === 'active' && c.po.terms === 'credit' && isOpenStage(c.po.stage) && !c.po.balPaid ? s + toLocal(c.po.balEur, spot(st)) : s), 0);

/* ------------------------------------------------------------------ the numbers of an order (nothing changes) */
/** args = {size: 'a'|'b'|'c', terms: 'std'|'credit', ship: 'sea'|'air', hedge?: bool}. A cheaper supplier sells only against full prepayment. → {ok, …numbers} | {ok:false, reason, text} */
export function quote(st, o, a = {}) {
  const C = X(), sz = C.sizes[a.size], sh = C.ship[a.ship], terms = o.kind === 'cheap' ? 'prepay' : a.terms === 'credit' ? 'credit' : 'std';
  if (!sz || !sh) return { ok: false, reason: 'bad-spec', text: 'אי אפשר לחשב הזמנה בלי גודל ושילוח.' };
  if (!opened(st) || !st.world.market) return { ok: false, reason: 'closed', text: 'הספק מספרד עוד לא כאן.' };
  const T = C.terms[terms], rate = spot(st), V0 = Math.floor(demandNow(st) * sz.m10 / 10), nb = terms === 'credit' && nonbankOn(st);
  const mult = 10000 + sz.priceBp + (o.kind === 'cheap' ? C.cheapBp : 0) + (terms === 'credit' ? T.priceBp + (nb ? T.nonbankBp : 0) : 0);
  const valueBase = pctBp(V0, mult), euro = Math.max(1000, Math.floor(toForeign(valueBase, rate) / 1000) * 1000);
  const advEur = Math.floor(euro * T.advBp / 10000), balEur = euro - advEur, adv = advEur > 0 ? payCost(advEur, rate) : { base: 0, fee: 0, total: 0 }, bal = balEur > 0 ? payCost(balEur, rate) : { base: 0, fee: 0, total: 0 };
  const S = pctBp(valueBase, sh.bp), hedge = !!a.hedge && balEur > 0, hedgeFee = hedge ? forwardFee(st, balEur) : 0, outlayNow = adv.total + hedgeFee, later = bal.total + S;
  const carry = adv.base + bal.base + S, months = sz.m10 / 10, store = Math.floor(pctBp(carry, C.storeBp) * months / 2);
  return { ok: true, size: a.size, terms, ship: a.ship, hedge, eur: euro, advEur, balEur, valueBase, S, advTotal: adv.total, balTotal: bal.total, hedgeFee, outlayNow, later, prodDays: o.prod, transit: sh.transit, leadDays: o.prod + sh.transit, m10: sz.m10, rate, nonbank: nb,
    scenario: pctBp(carry, C.marginBp) - adv.fee - bal.fee - hedgeFee - store, carry, protectedBy: [...(hedge ? ['rate'] : []), ...(terms === 'credit' ? ['credit'] : [])] };
}
/** May an order be placed now? (the deposit must be in the account) → null | {reason, text} */
export function canOrder(st, q) {
  if (!opened(st)) return { reason: 'closed', text: 'הספק מספרד עוד לא כאן.' };
  if (st.status !== 'active') return { reason: 'inactive', text: 'החיים הסתיימו.' };
  if (st.arrangement) return { reason: 'arrangement', text: 'בזמן הסדר חוב לא נכנסים להזמנה חדשה: הכסף הולך לחוב.' };
  if (openCount(st) >= X().maxOpen) return { reason: 'too-many', text: 'כבר יש שלוש הזמנות פתוחות. כדאי לחכות שאחת תגיע.' };
  if (q.terms === 'credit' && st.arrears.balance > 0) return { reason: 'record', text: 'הספק לא נותן אשראי כשיש חשבון שלא שולם.' };
  if (q.terms === 'credit' && creditOpen(st) + toLocal(q.balEur, q.rate) > pctBp(unitOf(st), X().terms.credit.capBp)) return { reason: 'credit-cap', text: 'קו האשראי של הספק מלא: צריך קודם לשלם חוב קיים.' };
  if (q.outlayNow > st.household.cash) return { reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף למקדמה.' };
  return null;
}
export const sheet = (st, o, q) => orderLines(q, o);

/* ------------------------------------------------------------------ order (propose → confirm → apply once) */
/** Place the order the sheet showed. The contract's tag names it for ever: a repeat finds it and charges nothing. → {ok, id, repeat?} | {ok:false, reason, text} */
export function order(st, o, a) {
  const q = quote(st, o, a); if (!q.ok) return q;
  const tag = 'sup:' + o.tag + ':' + a.size + TK[q.terms] + a.ship[0] + (q.hedge ? 'h' : 'n');
  const had = st.contracts.find((c) => c.tag === tag); if (had && had.po) return { ok: true, repeat: true, id: had.id };
  const other = st.contracts.find((c) => c.po && c.po.n === o.n); if (other) return { ok: true, repeat: true, id: other.id };      // an offer is taken once, in one way
  const bad = canOrder(st, q); if (bad) return { ok: false, ...bad };
  const r = K.propose(st, { tag, kind: 'import', party: 'supplier', dir: 'pay', label: o.goods });
  if (!r.ok) return { ok: false, reason: r.reason, text: 'אי אפשר לפתוח את ההזמנה עכשיו.' };
  const c = st.contracts.find((x) => x.id === r.proposal.id), cf = K.confirm(st, c.id);
  if (!cf.ok) { K.decline(st, c.id); return { ok: false, reason: cf.reason, text: 'אי אפשר לפתוח את ההזמנה עכשיו.' }; }
  const w = ensure(st); if (!w.dem0) { w.dem0 = demandNow(st); w.cpi0 = st.macro.cpiPpm; }
  const day = st.clock.day, shipDay = day + o.prod, e = c.po = { n: o.n, sup: o.sup, goods: o.goods, kind: o.kind, rec: o.rec, size: a.size, terms: q.terms, ship: a.ship, eur: q.eur, advEur: q.advEur, balEur: q.balEur, S: q.S, rate0: q.rate, stage: 'prod', day0: day, shipDay, etaDay: null, arrDay: null, dueDay: null,
    prep: 0, trans: 0, liab: 0, balPaid: q.balEur === 0, hedge: null, late: 0, defect: null, cover10: q.m10, pl: 0, since: st.month, until: null, outcome: null };
  const memo = 'הזמנה מספק רחוק — ' + o.sup;
  if (q.advEur > 0) { const rc = payCost(q.advEur, q.rate); post(st, key(st, c, 0, 'adv'), 'supply', memo + ' — מקדמה', [['A:supply:prepaid', rc.base], ['X:fx', rc.fee], ['A:cash', -rc.total]]); st.household.cash -= rc.total; e.prep = rc.base; e.pl -= rc.fee; book(st, -rc.fee); }
  if (q.hedge) setHedge(st, c, 'o');
  schedule(st, { id: 'sup:' + c.id + ':ship', due: shipDay, kind: ITEM.stage, data: { id: c.id, s: 'ship' } }, { late: true });
  if (w.n === o.n) { w.n += 1; w.nextM = st.month; } w.done += 1;
  hist(st, c, 'order', q.eur); note(st, 'supply-order', c.id); remember(st, 'es', c.id, 'supply-order', { n: o.n });
  return { ok: true, id: c.id };
}
/** Leave this offer for the next (nothing is charged). */
export function skip(st, n) { const w = ensure(st); if (w.n !== n) return { ok: true, repeat: true }; w.n += 1; w.nextM = st.month; return { ok: true }; }
/** A call to the supplier's other customers, or a reference: from now on the supplier's record is shown. */
export function check(st) { const w = ensure(st); if (w.chk === w.n) return { ok: true, repeat: true }; w.chk = w.n; return { ok: true, level: currentOffer(st).rec }; }

/* ------------------------------------------------------------------ the forward (on the balance in euro that is still to be paid) */
function setHedge(st, c, line) {
  const e = c.po, fee = forwardFee(st, e.balEur), rate = spot(st);
  if (fee > 0) { post(st, key(st, c, 5, 'hfee' + line), 'supply-fee', 'קיבוע שער — ' + e.sup, [['X:supply:fee', fee], ['A:cash', -fee]]); st.household.cash -= fee; e.pl -= fee; book(st, -fee); }
  e.hedge = { rate, eur: e.balEur, fee, day: st.clock.day, settled: false, diff: 0 };
  hist(st, c, 'hedge', fee);
}
export function hedgeQuote(st, c) {
  const e = c && c.po; if (!e || c.kind !== 'import') return { ok: false, reason: 'no-order', text: 'אין הזמנה כזאת.' };
  if (e.hedge) return { ok: false, reason: 'done', text: 'כבר נקבע שער להזמנה הזאת.' };
  if (c.status !== 'active' || e.balPaid || e.balEur <= 0) return { ok: false, reason: 'late', text: 'כבר מאוחר לקבע שער: היתרה שולמה או שאין יתרה.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא חותמים על התחייבות חדשה.' };
  const fee = forwardFee(st, e.balEur); if (fee > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לעמלה.' };
  return { ok: true, eur: e.balEur, fee, rate: spot(st) };
}
export function hedge(st, id) {
  const c = K.contractOf(st, id), q = hedgeQuote(st, c); if (!q.ok) return q.reason === 'done' ? { ok: true, repeat: true } : q;
  setHedge(st, c, 'l'); return { ok: true, fee: q.fee };
}
export const hedgeSheet = (st, c) => { const q = hedgeQuote(st, c); return q.ok ? HEDGE_SHEET(q, c) : null; };
/** The forward settles when the balance is paid (or the order is cancelled): the difference between the day's rate and the fixed one, paid or received. */
function settleFwd(st, c, line) {
  const e = c.po, h = e.hedge; if (!h || h.settled) return;
  const diff = -forwardDiff(h.eur, h.rate, spot(st)), memo = 'קיבוע שער — ' + e.sup + ' — הסדר';      // a debt in euro: the player gains when the euro costs MORE than the fixed rate
  if (diff > 0) { post(st, key(st, c, 5, 'fwd' + line), 'supply-fwd', memo, [['A:cash', diff], ['I:fx', -diff]]); st.household.cash += diff; }
  else if (diff < 0) pay(st, key(st, c, 5, 'fwd' + line), 'supply-fwd', memo, 'X:fx', -diff);
  h.settled = true; h.diff = diff; e.pl += diff; book(st, diff); hist(st, c, 'fwd', diff);
}

/* ------------------------------------------------------------------ the life of an order */
/** How late the goods are in port, fixed by hashes of the order, the supplier's record and the economy of the arrival day. → days */
export function delayOf(st, c) {
  const e = c.po, C = X().delay, p = pctBp(pctBp(pctBp(C.chanceBp, C.recBp[e.rec]), C.stress[st.macro.regime] || 10000), e.kind === 'cheap' ? C.cheapBp : 10000);
  if (draw(st, 'sup:' + c.id + ':dly') * 10000 >= p) return 0;
  return C.minDays + Math.floor(draw(st, 'sup:' + c.id + ':dlyn') * (C.maxDays - C.minDays + 1));
}
/** The share of the goods that cannot be sold (bp), fixed by hashes; a worker in the shop who checks the boxes halves it. → bp (0 = none) */
export function defectOf(st, c) {
  const e = c.po, C = X().defect, p = pctBp(pctBp(C.chanceBp, C.recBp[e.rec]), e.kind === 'cheap' ? C.cheapBp : 10000);
  if (draw(st, 'sup:' + c.id + ':def') * 10000 >= p) return 0;
  const bp = C.minBp + Math.floor(draw(st, 'sup:' + c.id + ':defn') * (C.maxBp - C.minBp + 1));
  return staffed(st) ? pctBp(bp, C.staffBp) : bp;
}
function ship(st, c) {
  const e = c.po, memo = 'משלוח יצא — ' + e.sup;
  if (e.prep > 0) { post(st, key(st, c, 1, 'rec'), 'supply', memo, [['A:supply:transit', e.prep], ['A:supply:prepaid', -e.prep]]); e.trans += e.prep; e.prep = 0; }
  if (e.S > 0) { pay(st, key(st, c, 1, 'frt'), 'supply', memo + ' — שילוח', 'A:supply:transit', e.S); e.trans += e.S; }
  if (e.terms === 'std' && e.balEur > 0) {
    const r = payCost(e.balEur, spot(st));
    pay(st, key(st, c, 1, 'bal'), 'supply', memo + ' — יתרה', 'A:supply:transit', r.base); pay(st, key(st, c, 1, 'balfx'), 'supply', memo + ' — עמלת המרה', 'X:fx', r.fee);
    e.trans += r.base; e.pl -= r.fee; book(st, -r.fee); e.balPaid = true; settleFwd(st, c, 'p');
  }
  e.stage = 'sea'; const tr = X().ship[e.ship].transit; e.etaDay = st.clock.day + tr; hist(st, c, 'ship', e.trans);
  schedule(st, { id: 'sup:' + c.id + ':arrive', due: e.etaDay, kind: ITEM.stage, data: { id: c.id, s: 'arrive' } }, { late: true });
}
function arrive(st, c) {
  const e = c.po, w = ensure(st), memo = 'הסחורה הגיעה — ' + e.sup;
  if (e.terms === 'credit' && e.balEur > 0) {                                                  // supplier credit: the debt in euro is booked at the rate of the day the goods arrive
    const lb = payCost(e.balEur, spot(st)).base; post(st, key(st, c, 2, 'liab'), 'supply', memo + ' — חוב לספק', [['A:supply:transit', lb], ['L:supply:' + c.id, -lb]]); e.liab = lb; e.trans += lb;
    e.dueDay = st.clock.day + X().terms.credit.days; schedule(st, { id: 'sup:' + c.id + ':due', due: e.dueDay, kind: ITEM.stage, data: { id: c.id, s: 'due' } }, { late: true });
  }
  const V = e.trans, dBp = defectOf(st, c), U = dBp > 0 ? pctBp(V, dBp) : 0;
  post(st, key(st, c, 2, 'qc'), 'supply', memo, [['A:supply:stock', V - U], ...(U > 0 ? [['X:supply:defect', U]] : []), ['A:supply:transit', -V]]);
  w.stock += V - U; e.trans = 0; e.arrDay = st.clock.day; e.pl -= U; book(st, -U);
  if (U > 0) { e.defect = { val: U, bp: dBp, claimed: false, got: 0 }; note(st, 'supply-defect', c.id); }
  e.stage = e.liab > 0 ? 'owed' : 'closed'; hist(st, c, 'arrive', V - U);
  if (!w.on) { w.on = true; w.idle = 0; if (w.started == null) w.started = st.month; w.streak = 0; schedule(st, { id: 'sup:m:' + (w.mon + 1), due: st.clock.day + CAL.monthDays, kind: ITEM.month, data: { k: w.mon + 1 } }, { late: true }); }
  if (e.stage === 'closed') close(st, c);
}
function close(st, c) { const e = c.po; if (c.status !== 'active') return; e.until = st.month; e.stage = 'closed'; K.end(st, c.id, 'expiry'); }
const onStage = (st, it) => {
  const c = K.contractOf(st, it.data.id), e = c && c.po; if (!e) return { text: null };
  const s = it.data.s, who = e.sup;
  if (s === 'ship') { if (e.stage !== 'prod') return { text: null }; ship(st, c); return { text: `${who}: הסחורה יצאה לדרך` }; }
  if (s === 'arrive') {
    if (e.stage !== 'sea' && e.stage !== 'port') return { text: null };
    if (e.stage === 'sea') {
      const d = delayOf(st, c);
      if (d > 0) { e.late = d; e.stage = 'port'; e.arrDay = st.clock.day + d; schedule(st, { id: 'sup:' + c.id + ':arrive2', due: e.arrDay, kind: ITEM.stage, data: { id: c.id, s: 'arrive' } }, { late: true }); note(st, 'supply-late', c.id); hist(st, c, 'delay', d); return { text: `${who}: המשלוח תקוע בנמל, עוד ${d} ימים בערך` }; }
    }
    arrive(st, c); return { text: `${who}: הסחורה הגיעה למחסן` + (e.defect ? `, חלק ממנה לא עמד בבדיקה` : '') };
  }
  if (s === 'due') {
    if (e.stage !== 'owed') return { text: null };
    const r = payCost(e.balEur, spot(st)), memo = 'תשלום לספק — ' + who, total = r.base + r.fee;
    pay(st, key(st, c, 3, 'liab'), 'supply', memo, 'L:supply:' + c.id, Math.min(e.liab, total));
    if (total > e.liab) pay(st, key(st, c, 3, 'fx'), 'supply', memo + ' — הפרשי שער והמרה', 'X:fx', total - e.liab);
    else if (total < e.liab) post(st, key(st, c, 3, 'fxg'), 'supply', memo + ' — הפרשי שער', [['L:supply:' + c.id, e.liab - total], ['I:fx', -(e.liab - total)]]);
    e.pl -= total - e.liab; book(st, e.liab - total); e.liab = 0; e.balPaid = true; settleFwd(st, c, 'd'); close(st, c);
    return { text: `${who}: שולם החוב, ${fmt(total)}` };
  }
  return { text: null };
};

/* ------------------------------------------------------------------ the months of the line */
const onMonth = (st, it) => {
  const w = stateOf(st); if (!w || !w.on) return { text: null };
  const C = X(), k = it.data.k, memo = 'הקו מספרד — חודש ' + k, K_ = (l) => 'm' + st.month + ':sup:' + k + ':' + l;
  const base = pctBp(pctBp(demandNow(st), seasonOf(st, k)), regimeBp(st)), d = pctBp(base, w.loy), soldC = Math.min(w.stock, d), lostC = d - soldC, rev = pctBp(soldC, 10000 + C.marginBp);
  if (soldC > 0) { post(st, K_('sale'), 'supply', memo + ' — מכירות', [['A:cash', rev], ['I:supply:sales', -rev], ['X:supply:cogs', soldC], ['A:supply:stock', -soldC]]); st.household.cash += rev; w.stock -= soldC; w.sold += rev; w.soldM = st.month; }
  const store = pctBp(w.stock, C.storeBp), sp = store > 0 ? pay(st, K_('store'), 'supply', memo + ' — אחסון', 'X:supply:storage', store) : { unpaid: 0 };
  const m = rev - soldC - store, shop = activeBusiness(st), cut = shop && rulesOf(st).v6 ? cutOf(st, shop) : null, share = cut && m > 0 ? pctBp(m, cut.shareBp) : 0;
  if (share > 0) pay(st, K_('share'), 'partnership', memo + ' — חלק השותף', 'X:partnership:share', share);
  const p = m - share + w.acc; w.acc = 0; let tax = 0;
  if (p < 0) w.carry += -p; else { const n = Math.max(0, p - w.carry); w.carry = Math.max(0, w.carry - p); tax = n > 0 ? taxOn(n) : 0; }
  if (tax > 0) pay(st, K_('tax'), 'supply-tax', 'מס על רווח הקו מספרד', 'X:tax', tax);
  w.pl += m - share - tax; w.mon = k;
  const out = lostC > 0; if (out) { w.out += 1; w.lost += pctBp(lostC, C.marginBp); w.loy = Math.max(C.loyFloorBp, w.loy - C.dropBp); } else w.loy = Math.min(10000, w.loy + C.recoverBp);
  const U = unitOf(st), cov = base > 0 ? Math.floor(w.stock * 10000 / base) : 0, lean = cov <= C.leanM10 * 1000, cush = cov <= C.cushM10 * 1000 && st.household.cash >= C.cashM * U;
  w.streak = !out && (lean || cush) ? w.streak + 1 : 0; if (w.streak > w.best) w.best = w.streak;
  const inbound = orders(st).some((c) => c.status === 'active' && (c.po.stage === 'prod' || c.po.stage === 'sea' || c.po.stage === 'port'));
  w.idle = w.stock === 0 && !inbound ? w.idle + 1 : 0; w.last = { m: st.month, k, d, soldC, lostC, rev, cov, out, unpaid: sp.unpaid };
  if (w.idle >= C.idleMonths) { w.on = false; note(st, 'supply-idle', k); }
  else schedule(st, { id: 'sup:m:' + (k + 1), due: it.due + CAL.monthDays, kind: ITEM.month, data: { k: k + 1 } }, { late: true });
  note(st, 'supply-month', rev);
  return { text: out ? `הקו מספרד — חודש ${k}: נגמר המלאי, מכירות של ${fmt(pctBp(lostC, 10000 + C.marginBp))} נאבדו` : `הקו מספרד — חודש ${k}: נמכר ב־${fmt(rev)}` };
};
/** Clock handlers to merge into the game's HANDLERS (game.js). */
export const handlers = Object.freeze({ [ITEM.stage]: onStage, [ITEM.month]: onMonth });

/* ------------------------------------------------------------------ cancel (before the goods ship) */
export function cancelQuote(st, c) {
  const e = c && c.po; if (!e || c.kind !== 'import') return { ok: false, reason: 'no-order', text: 'אין הזמנה כזאת.' };
  if (e.stage !== 'prod' || c.status !== 'active') return { ok: false, reason: 'late', text: 'אפשר לבטל רק לפני שהסחורה יוצאת לדרך.' };
  const fb = e.kind === 'cheap' ? X().cheapForfeitBp : X().forfeitBp, keepEur = Math.floor(e.advEur * fb / 10000), back = e.advEur - keepEur;
  return { ok: true, advEur: e.advEur, keepEur, forfeitBp: fb, backEur: back, refund: back > 0 ? receiveNet(back, spot(st)).net : 0 };
}
export const cancelSheet = (st, c) => { const q = cancelQuote(st, c); return q.ok ? CANCEL_SHEET(q) : null; };
export function cancel(st, id) {
  const c = K.contractOf(st, id), e = c && c.po;
  if (e && e.stage === 'cancelled') return { ok: true, repeat: true };
  const q = cancelQuote(st, c); if (!q.ok) return q;
  const rf = q.backEur > 0 ? receiveNet(q.backEur, spot(st)) : { base: 0, fee: 0, net: 0 }, bookV = e.prep, loss = bookV - rf.base, memo = 'ביטול הזמנה — ' + e.sup;
  const lines = [['A:cash', rf.net], ['X:fx', rf.fee], ['A:supply:prepaid', -bookV]]; if (loss > 0) lines.push(['X:supply:forfeit', loss]); else if (loss < 0) lines.push(['I:fx', loss]);
  if (bookV > 0 || rf.net > 0) post(st, key(st, c, 4, 'cancel'), 'supply', memo, lines);
  st.household.cash += rf.net; e.pl += rf.net - bookV; book(st, rf.net - bookV); e.prep = 0; e.stage = 'cancelled'; e.outcome = 'cancelled';
  cancelItem(st, 'sup:' + c.id + ':ship'); settleFwd(st, c, 'x'); hist(st, c, 'cancel', rf.net - bookV); note(st, 'supply-cancel', c.id); e.until = st.month; K.end(st, c.id, 'expiry');
  return { ok: true };
}

/* ------------------------------------------------------------------ a dispute over the unsellable part */
export function claimQuote(st, c) {
  const e = c && c.po; if (!e || c.kind !== 'import') return { ok: false, reason: 'no-order', text: 'אין הזמנה כזאת.' };
  if (!e.defect) return { ok: false, reason: 'none', text: 'אין פריטים שלא עמדו בבדיקה בהזמנה הזאת.' };
  if (e.defect.claimed) return { ok: false, reason: 'done', text: 'כבר פנו לספק על ההזמנה הזאת.' };
  if (st.clock.day > e.arrDay + X().defect.claim.days) return { ok: false, reason: 'late', text: 'עבר הזמן לפנות לספק על ההזמנה הזאת.' };
  return { ok: true, val: e.defect.val, ok_: X().defect.claim[e.kind === 'cheap' ? 'cheap' : 'std'] };
}
export const claimSheet = (st, c) => { const q = claimQuote(st, c); return q.ok ? CLAIM_SHEET({ val: q.val }, q.ok_) : null; };
export function claim(st, id) {
  const c = K.contractOf(st, id), e = c && c.po; if (e && e.defect && e.defect.claimed) return { ok: true, repeat: true, got: e.defect.got };
  const q = claimQuote(st, c); if (!q.ok) return q;
  const C = q.ok_, yes = draw(st, 'sup:' + c.id + ':claim') * 10000 < C.okBp, got = yes ? pctBp(e.defect.val, C.refundBp) : 0;
  if (got > 0) { post(st, key(st, c, 6, 'claim'), 'supply', 'זיכוי מהספק — ' + e.sup, [['A:cash', got], ['I:supply:claim', -got]]); st.household.cash += got; e.pl += got; book(st, got); }
  e.defect.claimed = true; e.defect.got = got; hist(st, c, 'claim', got); note(st, 'supply-claim', c.id);
  return { ok: true, got };
}
/** [story] The unsellable part of the last order that can still be disputed (0 when there is none). */
export const openDefect = (st) => orders(st).reduce((s, c) => (c.po.defect && !c.po.defect.claimed && st.clock.day <= c.po.arrDay + X().defect.claim.days ? s + c.po.defect.val : s), 0);

/* ------------------------------------------------------------------ what the screens and the state read */
/** What an order holds, at today's conservative value: the deposit that would come back, goods on the way, and (signed) the debt in euro and the forward. */
function worth(st, c) {
  const e = c.po; let real = 0, debt = 0, mtm = 0; const now = spot(st), C = X();
  if (e.stage === 'prod') real = cancelQuote(st, c).refund | 0;
  else if (e.stage === 'sea' || e.stage === 'port') real = pctBp(e.trans, C.transitBp);
  else if (e.stage === 'owed') debt = payCost(e.balEur, now).total;
  if (e.hedge && !e.hedge.settled) mtm = -forwardDiff(e.hedge.eur, e.hedge.rate, now);
  return { real, debt, mtm };
}
/** The signed net worth of everything the line holds (deposits, goods on the way, stock at a conservative value, less the debt in euro, plus the forward's value). 0 for a life with no order. */
export const net = (st) => { const w = stateOf(st); if (!w) return 0; return pctBp(w.stock, X().stockBp) + orders(st).reduce((s, c) => { if (c.po.pl === undefined) return s; const x = worth(st, c); return s + x.real - x.debt + x.mtm; }, 0); };
/** Book value (what the ledger holds): stock, deposits and goods on the way, less debts to suppliers. */
export const bookNet = (st) => { const w = stateOf(st); if (!w) return 0; return w.stock + orders(st).reduce((s, c) => s + c.po.prep + c.po.trans - c.po.liab, 0); };
/** What the arrangement's debt cover may count: the deposits that would come back and the stock at a conservative value (before any write-off). */
export const cover = (st) => { const w = stateOf(st); if (!w) return 0; return pctBp(w.stock, X().stockBp) + orders(st).reduce((s, c) => (c.po.stage === 'prod' ? s + Math.max(0, cancelQuote(st, c).refund || 0) : s), 0); };
/** The line sold something this month or the month before (a source of income of the `sources` goal). */
export const monthPaid = (st) => { const w = stateOf(st); return !!w && w.soldM >= st.month - 1; };
/** The lesson: the best run of months with no stock-out, holding little stock (or a bit more with a cushion in the account). */
export const lessonRun = (st) => { const w = stateOf(st); return w ? w.best : 0; };
/** The line's own profit so far (after freight, spreads, write-offs, storage and tax), in agorot. */
export const profit = (st) => { const w = stateOf(st); return w ? w.pl : 0; };
export function supplyProblems(st) {
  const p = [], bad = (m) => p.push('supply ' + m), w = st.world;
  if (w && w.sup !== undefined) { const x = w.sup; if (!x || !isInt(x.n) || x.n < 1 || !isInt(x.done) || x.done < 0 || !isInt(x.stock) || x.stock < 0 || !isInt(x.loy) || x.loy < 0 || x.loy > 10000 || !isInt(x.streak) || x.streak < 0 || !isInt(x.best) || x.best < x.streak || !isInt(x.pl) || !isInt(x.carry) || x.carry < 0 || !isInt(x.mon)) bad('record'); }
  if (!Array.isArray(st.contracts)) return p;
  let prep = 0, trans = 0;
  for (const c of st.contracts) if (c && typeof c === 'object' && c.po !== undefined) {
    const e = c.po, b = (m) => bad(c.id + ' ' + m);
    if (c.kind !== 'import' || !e || typeof e !== 'object') { b('record'); continue; }
    for (const k of ['eur', 'advEur', 'balEur', 'S', 'prep', 'trans', 'liab']) if (!isInt(e[k]) || e[k] < 0) b(k);
    if (!isInt(e.pl) || !isInt(e.shipDay) || !isInt(e.day0)) b('days');
    if (!Object.keys(STAGE_NAME).includes(e.stage)) b('stage'); if (!X().sizes[e.size]) b('size'); if (!X().terms[e.terms]) b('terms'); if (![0, 1, 2].includes(e.rec)) b('rec');
    if (e.advEur + e.balEur !== e.eur) b('euro does not add up');
    if (e.hedge && (!isInt(e.hedge.rate) || !isInt(e.hedge.eur) || e.hedge.eur < 0 || typeof e.hedge.settled !== 'boolean')) b('hedge');
    if (e.defect && (!isInt(e.defect.val) || e.defect.val < 0 || typeof e.defect.claimed !== 'boolean')) b('defect');
    if (st.ledger && st.ledger.bal && -balance(st, 'L:supply:' + c.id) !== e.liab) b('ledger debt');
    if (isOpenStage(e.stage) && c.status !== 'active') b('stage of an ended contract');
    prep += e.prep; trans += e.trans;
  }
  if (st.ledger && st.ledger.bal) {
    const w2 = w && w.sup ? w.sup.stock : 0;
    if (balance(st, 'A:supply:prepaid') !== prep || balance(st, 'A:supply:transit') !== trans || balance(st, 'A:supply:stock') !== w2) bad('ledger does not match the orders');
    for (const k in st.ledger.bal) if (k.startsWith('L:supply:') && st.ledger.bal[k] !== 0 && !st.contracts.some((c) => c && c.po && k === 'L:supply:' + c.id)) bad('ledger has a debt the state does not: ' + k);
  }
  return p;
}

/** The panel of the board and the lines of the status screen. */
export function view(st) {
  const C = X(), w = stateOf(st), o = opened(st) ? currentOffer(st) : null, rate = st.world && st.world.market ? spot(st) : 0;
  const rows = orders(st).filter((c) => c.status === 'active' || c.po.until === st.month || (c.po.until != null && st.month - c.po.until < 3) || (c.po.defect && !c.po.defect.claimed && st.clock.day <= c.po.arrDay + C.defect.claim.days)).map((c) => {
    const e = c.po, wv = worth(st, c), hq = hedgeQuote(st, c), cq = cancelQuote(st, c), cl = claimQuote(st, c);
    return { id: c.id, sup: e.sup, goods: e.goods, stage: e.stage, stageName: STAGE_NAME[e.stage], eur: e.eur, balEur: e.balEur, balPaid: e.balPaid, owedNow: e.stage === 'owed' ? toLocal(e.balEur, rate) : 0, prepaid: e.prep,
      shipInDays: e.stage === 'prod' ? Math.max(0, e.shipDay - st.clock.day) : null, arriveInDays: e.stage === 'sea' ? Math.max(0, e.etaDay - st.clock.day) : e.stage === 'port' ? Math.max(0, e.arrDay - st.clock.day) : null, dueInDays: e.stage === 'owed' ? Math.max(0, e.dueDay - st.clock.day) : null,
      late: e.late, hedged: !!e.hedge, canHedge: hq.ok, hedgeFee: hq.ok ? hq.fee : 0, canCancel: cq.ok, canClaim: cl.ok, defect: e.defect ? e.defect.val : 0, worth: wv.real,
      text: `${e.sup}: ${e.goods} · ${STAGE_NAME[e.stage]}${e.stage === 'prod' && e.advEur > 0 ? ' · מקדמה ' + eur(e.advEur) : ''}${e.stage === 'owed' ? ' · ' + eur(e.balEur) + ' (' + fmt(toLocal(e.balEur, rate)) + ' בשער של היום)' : ''}` };
  });
  const quotes = {}; if (o) for (const s of Object.keys(C.sizes)) for (const t of ['std', 'credit', 'prepay']) for (const sh of Object.keys(C.ship)) for (const hd of [0, 1]) {
    if ((o.kind === 'cheap') !== (t === 'prepay')) continue; const a = { size: s, terms: t, ship: sh, hedge: !!hd }, q = quote(st, o, a);
    quotes[quoteKey(a)] = { ...q, ...(q.ok ? { why: (canOrder(st, q) || {}).text || null, lines: sheet(st, o, q) } : {}) };
  }
  const h4 = st.world && st.world.market ? st.world.market.hist.map((h) => h[3]) : [], inb = orders(st).filter((c) => c.status === 'active' && (c.po.stage === 'prod' || c.po.stage === 'sea' || c.po.stage === 'port')).reduce((s, c) => s + c.po.cover10, 0);
  return { on: !!o, offer: o ? { ...o, kindText: KIND_TEXT[o.kind], checked: !!w && w.chk === o.n, recText: w && w.chk === o.n ? REC_TEXT[o.rec] : null } : null, quotes, sizes: Object.keys(C.sizes).map((k) => ({ id: k, name: SIZE_NAME[k] })), terms: ['std', 'credit'].map((k) => ({ id: k, name: TERMS_NAME[k] })), rows,
    rate: { ppm: rate, text: rateText(rate), min: h4.length ? Math.min(...h4) : rate, max: h4.length ? Math.max(...h4) : rate },
    line: w ? { on: w.on, stock: w.stock, coverBp: stockMonthsBp(st), inboundM10: inb, demand: demandNow(st), loyalty: w.loy, streak: w.streak, best: w.best, need: C.lesson, out: w.out, lostMargin: w.lost, sold: w.sold, profit: w.pl, last: w.last } : null,
    owedNow: rows.reduce((s, r) => s + r.owedNow, 0), prepaidNow: rows.reduce((s, r) => s + (r.stage === 'prod' ? r.prepaid : 0), 0) };
}
