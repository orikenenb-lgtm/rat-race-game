// מסלול חיים — CHAPTER 8: A CLIENT ABROAD (08-CHAPTERS-4-9 §0, G6–G9). A contract of kind 'export' (sim/contracts.js) with an `ex` record: one order from a client in Greece, priced in
// euro. Pure: state in, state mutated; no DOM, no wall clock, no random stream (G7: every uncertain thing is a hash of the seed and a tag: `draw`).
//   An order: a pack of terms (advance share + balance due 30 / 60 / 90 days after delivery), freight (sea / air), an optional letter of credit (the client's bank pays: no credit risk, a fee)
//   and an optional forward on the open balance (`hedge`: today's rate for a fee; a duty that settles on the due day, paid or received, whether or not the client pays; it cannot be cancelled).
//   Money (all through the ledger, keys m<month>:ctr:<id>:<k>:<line>):  confirm — the goods and the freight leave the account (A:export:<id>), the advance arrives (L:export:<id>, euro converted at
//   today's rate less the spread) · delivery — the goods become sales and cost of goods, the balance becomes a receivable in the same account at that day's rate · the due day — the client pays on time
//   / late (+lateDays) / part (the rest is written off after chaseDays) / not at all (written off after chaseDays); the euro is converted at the rate of the day it arrives (the difference from the book is
//   I:fx / X:fx) · the forward settles on the due day (I:fx / X:fx) · the order closes: tax on its profit (the pay-slip rule), the contract ends.
//   Nothing here can make money by itself: every conversion pays the spread, the forward is a duty, a cancelled order gives the advance back at the day's rate and sells the goods at a loss.
import { post } from '../ledger.js';
import { schedule, cancel as cancelItem } from '../clock.js';
import { ECON, rulesOf } from '../content/economy.js';
import { fmt, pctBp } from '../money.js';
import { draw, toLocal, toForeign, payCost, receiveNet, feeBp, floorMulDiv } from './invest.js';
import * as K from './contracts.js';
import { pay } from './credit.js';
import { taxOn } from './work.js';
import { unitOf } from './partnership.js';
import { balance } from '../ledger.js';
import { note } from './util.js';
import { remember } from './history.js';
import { orderLines, HEDGE_SHEET, CANCEL_SHEET, STAGE_NAME, REC_TEXT, ASK_TEXT, eur, rateText, PACK_NAME } from '../content/export.js';

const X = () => ECON.v6.exp, isInt = Number.isSafeInteger;
export const ITEM = Object.freeze({ stage: 'export-stage', fwd: 'export-fwd' });
export const stateOf = (st) => (st.world && st.world.exp ? st.world.exp : null);
const ensure = (st) => { const w = st.world; if (!w.exp) w.exp = { n: 1, nextM: 0, done: 0, chk: 0 }; return w.exp; };
export const opened = (st) => !!(rulesOf(st).v6 && st.world && st.world.opened && st.world.opened[8] != null);
const orders = (st) => (Array.isArray(st.contracts) ? st.contracts.filter((c) => c && c.kind === 'export' && c.ex) : []);
export const ordersOf = orders;
const spot = (st) => st.world.market.eurPpm;
const pick = (list, u) => list[Math.min(list.length - 1, Math.floor(u * list.length))];
const key = (st, c, k, line) => 'm' + st.month + ':ctr:' + c.id + ':' + k + ':' + line;
const hist = (st, c, tag, n) => { c.history.push([st.month, tag, n | 0]); if (c.history.length > ECON.v6.contracts.maxHistory) c.history.shift(); };
const conv = (st, cents) => receiveNet(cents, spot(st));

/* ------------------------------------------------------------------ offers */
/** Offer n of this life: the client, the goods, the size (months of the household's own month), what the client asks for, and the client's own record — all fixed by the seed. */
export function offerOf(st, n) {
  if (!isInt(n) || n < 1) throw new Error('export: offer ' + n);
  const C = X(), u = (t) => draw(st, 'exp:' + n + ':' + t), r = u('rec'), rec = r * 10000 < C.recCut[0] ? 0 : r * 10000 < C.recCut[1] ? 1 : 2;
  return { n, tag: 'x' + n, client: pick(C.clients, u('client')), goods: pick(C.goods, u('goods')), k: pick(C.k, u('k')), ask: pick(C.asks, u('ask')), rec };
}
export const currentOffer = (st) => offerOf(st, stateOf(st) ? stateOf(st).n : 1);
const openCount = (st) => orders(st).filter((c) => c.status === 'active' && c.ex.stage !== 'closed').length;

/* ------------------------------------------------------------------ the numbers of an order (nothing changes) */
/** args = {pack: 'a'|'b'|'c', ship: 'sea'|'air', lc?: bool, hedge?: bool}. → {ok, …numbers} | {ok:false, reason, text} */
export function quote(st, o, a = {}) {
  const C = X(), pk = C.packs[a.pack], sh = C.ship[a.ship];
  if (!pk || !sh) return { ok: false, reason: 'bad-spec', text: 'אי אפשר לחשב הזמנה בלי תנאי תשלום ושילוח.' };
  if (!opened(st) || !st.world.market) return { ok: false, reason: 'closed', text: 'הלקוח מעבר לים עוד לא כאן.' };
  const U = unitOf(st), rate = spot(st), steps = Math.max(0, Math.round((o.ask - pk.days) / 30)), sizeBp = 10000 - C.shorterBp * steps;
  const V = pctBp(U * o.k, sizeBp), valueBase = pctBp(V, 10000 + pk.priceBp), euro = Math.max(1000, Math.floor(toForeign(valueBase, rate) / 1000) * 1000);
  const advEur = Math.floor(euro * pk.advBp / 10000), balEur = euro - advEur, base = toLocal(euro, rate);
  const G = pctBp(V, C.costBp), S = pctBp(base, sh.bp), lc = !!a.lc && balEur > 0, lcFee = lc ? pctBp(base, C.lcBp) : 0, hedge = !!a.hedge && balEur > 0, hedgeFee = hedge ? feeBp(toLocal(balEur, rate), C.hedgeBp) : 0;
  const advNet = conv(st, advEur).net, outlay = G + S + lcFee + hedgeFee, bal = conv(st, balEur).net;
  return { ok: true, pack: a.pack, ship: a.ship, lc, hedge, eur: euro, advEur, balEur, valueBase: base, G, S, lcFee, hedgeFee, outlay, advNet, sizeBp, days: pk.days, transit: sh.transit, rate, scenario: advNet + bal - outlay, dueIn: sh.transit + pk.days, protectedBy: protection({ advBp: pk.advBp, lc, hedge }) };
}
/** What makes an order "with terms that protect": an advance of at least 30 %, a letter of credit, or a fixed rate on the balance. */
const protection = (e) => [...(e.advBp >= 3000 ? ['advance'] : []), ...(e.lc ? ['lc'] : []), ...(e.hedge ? ['rate'] : [])];
/** May an order be placed now? (the cash check is part of it) → null | {reason, text} */
export function canOrder(st, q) {
  if (!opened(st)) return { reason: 'closed', text: 'הלקוח מעבר לים עוד לא כאן.' };
  if (st.status !== 'active') return { reason: 'inactive', text: 'החיים הסתיימו.' };
  if (st.arrangement) return { reason: 'arrangement', text: 'בזמן הסדר חוב לא נכנסים להזמנה חדשה: הכסף הולך לחוב.' };
  if (openCount(st) >= X().maxOpen) return { reason: 'too-many', text: 'כבר יש שלוש הזמנות פתוחות. כדאי לחכות שאחת תיסגר.' };
  if (q.outlay > st.household.cash + q.advNet) return { reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לסחורה ולשילוח.' };
  return null;
}
export const sheet = (st, o, q) => orderLines(q, o);

/* ------------------------------------------------------------------ order (propose → confirm → apply once) */
/** Place the order the sheet showed. The contract's tag names it for ever: a repeat finds it and charges nothing. → {ok, id, repeat?} | {ok:false, reason, text} */
export function order(st, o, a) {
  const q = quote(st, o, a); if (!q.ok) return q;
  const tag = 'exp:' + o.tag + ':' + a.pack + (q.lc ? 'l' : 'n') + a.ship[0] + (q.hedge ? 'h' : 'n');
  const had = st.contracts.find((c) => c.tag === tag); if (had && had.ex) return { ok: true, repeat: true, id: had.id };
  const other = st.contracts.find((c) => c.ex && c.ex.n === o.n);
  if (other) return { ok: true, repeat: true, id: other.id };                                  // an offer is taken once, in one way
  const bad = canOrder(st, q); if (bad) return { ok: false, ...bad };
  const r = K.propose(st, { tag, kind: 'export', party: 'client', dir: 'receive', label: o.goods });
  if (!r.ok) return { ok: false, reason: r.reason, text: 'אי אפשר לפתוח את ההזמנה עכשיו.' };
  const c = st.contracts.find((x) => x.id === r.proposal.id), cf = K.confirm(st, c.id);
  if (!cf.ok) { K.decline(st, c.id); return { ok: false, reason: cf.reason, text: 'אי אפשר לפתוח את ההזמנה עכשיו.' }; }
  const day = st.clock.day, pk = X().packs[a.pack], e = c.ex = { n: o.n, client: o.client, goods: o.goods, pack: a.pack, ship: a.ship, advBp: pk.advBp, days: pk.days, lc: q.lc, rec: o.rec, eur: q.eur, advEur: q.advEur, balEur: q.balEur, open: 0,
    G: q.G, S: q.S, rate0: q.rate, stage: 'prod', day0: day, deliverDay: day + q.transit, dueDay: day + q.transit + pk.days, book: 0, adv: 0, hedge: null, got: 0, wo: 0, pl: 0, taxed: false, since: st.month, until: null, outcome: null };
  const memo = 'הזמנה ללקוח מעבר לים — ' + o.client;
  const rc = conv(st, q.advEur);
  if (q.advEur > 0) {                                                                         // the advance arrives first: euro converted at today's rate, less the spread
    post(st, key(st, c, 0, 'adv'), 'export', memo + ' — מקדמה', [['A:cash', rc.net], ['X:fx', rc.fee], ['L:export:' + c.id, -rc.base]]); st.household.cash += rc.net; e.adv = rc.base; e.pl += rc.net;
  }
  const out = [['A:export:' + c.id, q.G + q.S], ['A:cash', -(q.G + q.S)]]; post(st, key(st, c, 0, 'goods'), 'export', memo + ' — סחורה ושילוח', out); st.household.cash -= q.G + q.S; e.book = q.G + q.S; e.pl -= q.G + q.S;
  if (q.lcFee > 0) { post(st, key(st, c, 0, 'lc'), 'export-fee', memo + ' — מכתב אשראי', [['X:export:fee', q.lcFee], ['A:cash', -q.lcFee]]); st.household.cash -= q.lcFee; e.pl -= q.lcFee; }
  schedule(st, { id: 'exp:' + c.id + ':deliver', due: e.deliverDay, kind: ITEM.stage, data: { id: c.id, s: 'deliver' } }, { late: true });
  schedule(st, { id: 'exp:' + c.id + ':pay', due: e.dueDay, kind: ITEM.stage, data: { id: c.id, s: 'pay' } }, { late: true });
  if (q.hedge) setHedge(st, c, 'o');
  const w = ensure(st); if (w.n === o.n) { w.n += 1; w.nextM = st.month; } w.done += 1;
  hist(st, c, 'order', q.eur); note(st, 'export-order', c.id); remember(st, 'gr', c.id, 'export-order', { n: o.n });
  return { ok: true, id: c.id };
}
/** Leave this offer for the next (nothing is charged). */
export function skip(st, n) { const w = ensure(st); if (w.n !== n) return { ok: true, repeat: true }; w.n += 1; w.nextM = st.month; return { ok: true }; }
/** A talk with the client, a reference or a credit report: from now on the record of this client is shown. */
export function check(st) { const w = ensure(st); if (w.chk === w.n) return { ok: true, repeat: true }; w.chk = w.n; return { ok: true, level: currentOffer(st).rec }; }

/* ------------------------------------------------------------------ the forward */
function setHedge(st, c, line) {
  const e = c.ex, amount = e.stage === 'prod' ? e.balEur : e.open, rate = spot(st), fee = feeBp(toLocal(amount, rate), X().hedgeBp);
  if (fee > 0) { post(st, key(st, c, 5, 'hfee' + line), 'export-fee', 'קיבוע שער — ' + e.client, [['X:export:fee', fee], ['A:cash', -fee]]); st.household.cash -= fee; e.pl -= fee; }
  e.hedge = { rate, eur: amount, fee, day: st.clock.day, settled: false, diff: 0 };
  schedule(st, { id: 'exp:' + c.id + ':fwd', due: e.dueDay, kind: ITEM.fwd, data: { id: c.id } }, { late: true });
  hist(st, c, 'hedge', fee);
}
export function hedgeQuote(st, c) {
  const e = c && c.ex; if (!e || c.kind !== 'export') return { ok: false, reason: 'no-order', text: 'אין הזמנה כזאת.' };
  if (e.hedge) return { ok: false, reason: 'done', text: 'כבר נקבע שער להזמנה הזאת.' };
  if (!['prod', 'due'].includes(e.stage) || e.dueDay <= st.clock.day) return { ok: false, reason: 'late', text: 'כבר מאוחר לקבע שער: התשלום מגיע.' };
  const amount = e.stage === 'prod' ? e.balEur : e.open; if (amount <= 0) return { ok: false, reason: 'none', text: 'אין יתרה לקבע.' };
  const fee = feeBp(toLocal(amount, spot(st)), X().hedgeBp);
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא חותמים על התחייבות חדשה.' };
  if (fee > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לעמלה.' };
  return { ok: true, eur: amount, fee, rate: spot(st), inDays: e.dueDay - st.clock.day };
}
export function hedge(st, id) {
  const c = K.contractOf(st, id), q = hedgeQuote(st, c); if (!q.ok) return q.reason === 'done' ? { ok: true, repeat: true } : q;
  setHedge(st, c, 'l'); return { ok: true, fee: q.fee };
}
export const hedgeSheet = (st, c) => { const q = hedgeQuote(st, c); return q.ok ? HEDGE_SHEET(q, c) : null; };
const onFwd = (st, it) => {
  const c = K.contractOf(st, it.data.id), h = c && c.ex && c.ex.hedge; if (!h || h.settled) return { text: null };
  const now = spot(st), diff = toLocal(h.eur, h.rate) - toLocal(h.eur, now), memo = 'קיבוע שער — ' + c.ex.client + ' — הסדר';
  if (diff > 0) { post(st, key(st, c, 6, 'fwd'), 'export-fwd', memo, [['A:cash', diff], ['I:fx', -diff]]); st.household.cash += diff; }
  else if (diff < 0) pay(st, key(st, c, 6, 'fwd'), 'export-fwd', memo, 'X:fx', -diff);
  h.settled = true; h.diff = diff; c.ex.pl += diff; hist(st, c, 'fwd', diff); tryClose(st, c);
  return { text: diff === 0 ? null : diff > 0 ? `${memo}: התקבלו ${fmt(diff)}` : `${memo}: שולמו ${fmt(-diff)}` };
};

/* ------------------------------------------------------------------ the months of an order */
function receive(st, c, cents, line) {
  const e = c.ex, r = conv(st, cents), bookPart = cents >= e.open ? e.book : floorMulDiv(e.book, cents, e.open), diff = r.base - bookPart;
  const lines = [['A:cash', r.net], ['X:fx', r.fee], ['A:export:' + c.id, -bookPart]]; if (diff > 0) lines.push(['I:fx', -diff]); else if (diff < 0) lines.push(['X:fx', -diff]);
  post(st, key(st, c, line, 'in'), 'export', 'תשלום מהלקוח — ' + e.client, lines); st.household.cash += r.net;
  e.book -= bookPart; e.open -= Math.min(cents, e.open); e.got += cents; e.pl += r.net; hist(st, c, 'in', r.net); return r;
}
function deliver(st, c) {
  const e = c.ex, memo = 'משלוח הגיע ללקוח — ' + e.client, recv = toLocal(e.balEur, spot(st)), gs = e.book, adv = e.adv;
  post(st, key(st, c, 1, 'inv'), 'export', memo, [['A:export:' + c.id, recv - gs], ['L:export:' + c.id, adv], ['I:export:sales', -(adv + recv)], ['X:export:cogs', gs]]);
  e.book = recv; e.adv = 0; e.open = e.balEur; e.stage = 'due'; e.rateInv = spot(st); hist(st, c, 'deliver', recv);
  if (e.balEur <= 0) { e.stage = 'paid'; e.outcome = 'ontime'; tryClose(st, c); }
}
/** How the client pays, fixed by hashes of the seed and the order, the terms and the economy of the day. → 'ontime' | 'late' | 'part' | 'lost' */
export function outcomeOf(st, c) {
  const e = c.ex, C = X(); if (e.lc) return 'ontime';
  const R = C.risk[e.days], m = (C.stress[st.macro.regime] || 10000) * C.rec[e.rec] / 10000, u = draw(st, 'exp:' + c.id + ':pay') * 10000, lost = pctBp(R.lost, m), part = pctBp(R.part, m), late = pctBp(R.late, m);
  return u < lost ? 'lost' : u < lost + part ? 'part' : u < lost + part + late ? 'late' : 'ontime';
}
const onStage = (st, it) => {
  const c = K.contractOf(st, it.data.id), e = c && c.ex; if (!e) return { text: null };
  const s = it.data.s, who = e.client;
  if (s === 'deliver') { if (e.stage !== 'prod') return { text: null }; deliver(st, c); return { text: `${who}: המשלוח הגיע` }; }
  if (s === 'pay') {
    if (e.stage !== 'due') return { text: null };
    const o = e.outcome = outcomeOf(st, c);
    if (o === 'ontime') { const r = receive(st, c, e.open, 2); e.stage = 'paid'; tryClose(st, c); return { text: `${who}: שולם ${eur(e.balEur)}, התקבלו ${fmt(r.net)}` }; }
    if (o === 'late') { e.stage = 'late'; e.lateDay = st.clock.day + X().lateDays; schedule(st, { id: 'exp:' + c.id + ':late', due: e.lateDay, kind: ITEM.stage, data: { id: c.id, s: 'late' } }, { late: true }); note(st, 'export-late', c.id); return { text: `${who}: התשלום מתעכב` }; }
    const C = X(), u = draw(st, 'exp:' + c.id + ':part');
    if (o === 'part') { const bp = C.partBp[0] + Math.floor(u * (C.partBp[1] - C.partBp[0] + 1)), cents = Math.max(1, Math.min(e.open - 1, pctBp(e.balEur, bp))); receive(st, c, cents, 2); e.stage = 'part'; }
    else e.stage = 'lost';
    e.woDay = st.clock.day + C.chaseDays; schedule(st, { id: 'exp:' + c.id + ':wo', due: e.woDay, kind: ITEM.stage, data: { id: c.id, s: 'wo' } }, { late: true }); note(st, 'export-unpaid', c.id);
    return { text: o === 'part' ? `${who}: שולם רק חלק` : `${who}: התשלום לא הגיע` };
  }
  if (s === 'late') { if (e.stage !== 'late') return { text: null }; const r = receive(st, c, e.open, 3); e.stage = 'paid'; tryClose(st, c); return { text: `${who}: התשלום המאוחר הגיע, ${fmt(r.net)}` }; }
  if (s === 'wo') {
    if (e.stage !== 'part' && e.stage !== 'lost') return { text: null };
    const w = e.book; if (w > 0) { post(st, key(st, c, 4, 'wo'), 'export-writeoff', 'חשבון שלא שולם — ' + who, [['X:export:writeoff', w], ['A:export:' + c.id, -w]]); }
    e.wo = w; e.book = 0; e.open = 0; e.stage = 'closed'; hist(st, c, 'writeoff', -w); note(st, 'export-writeoff', c.id); tryClose(st, c);
    return { text: `${who}: חוב של ${fmt(w)} נמחק מהספרים` };
  }
  return { text: null };
};
/** The order is over when its money is settled (and the forward, if there is one): the profit is taxed once, the contract ends. */
function tryClose(st, c) {
  const e = c.ex; if (!['paid', 'closed', 'cancelled'].includes(e.stage) || c.status !== 'active') return;
  if (e.hedge && !e.hedge.settled) return;
  if (!e.taxed) { e.taxed = true; if (e.pl > 0) { const tax = taxOn(e.pl); if (tax > 0) { pay(st, key(st, c, 7, 'tax'), 'export-tax', 'מס על רווח ההזמנה — ' + e.client, 'X:tax', tax); hist(st, c, 'tax', -tax); } } }
  if (e.stage === 'paid') e.stage = 'closed';
  e.until = st.month; K.end(st, c.id, 'expiry');
}
/** Clock handlers to merge into the game's HANDLERS (game.js). */
export const handlers = Object.freeze({ [ITEM.stage]: onStage, [ITEM.fwd]: onFwd });

/* ------------------------------------------------------------------ cancel (before the goods arrive) */
export function cancelQuote(st, c) {
  const e = c && c.ex; if (!e || c.kind !== 'export') return { ok: false, reason: 'no-order', text: 'אין הזמנה כזאת.' };
  if (e.stage !== 'prod' || c.status !== 'active') return { ok: false, reason: 'late', text: 'אפשר לבטל רק לפני שהמשלוח מגיע ללקוח.' };
  const refund = e.advEur > 0 ? payCost(e.advEur, spot(st)).total : 0, salvage = pctBp(e.G, X().salvageBp);
  return { ok: true, advEur: e.advEur, refund, salvage, S: e.S, G: e.G };
}
export const cancelSheet = (st, c) => { const q = cancelQuote(st, c); return q.ok ? CANCEL_SHEET(q) : null; };
export function cancel(st, id) {
  const c = K.contractOf(st, id), e = c && c.ex;
  if (e && e.stage === 'cancelled') return { ok: true, repeat: true };
  const q = cancelQuote(st, c); if (!q.ok) return q;
  const memo = 'ביטול הזמנה — ' + e.client, book = e.book, adv = e.adv, rf = e.advEur > 0 ? payCost(e.advEur, spot(st)) : { base: 0, fee: 0, total: 0 };
  const diff = rf.base - adv, lines = [['L:export:' + c.id, adv], ['X:fx', rf.fee], ['A:cash', -rf.total + q.salvage], ['A:export:' + c.id, -book], ['X:export:cogs', book - q.salvage]];
  if (diff > 0) lines.push(['X:fx', diff]); else if (diff < 0) lines.push(['I:fx', diff]);
  post(st, key(st, c, 8, 'cancel'), 'export', memo, lines);
  st.household.cash += q.salvage - rf.total; e.pl += q.salvage - rf.total; e.book = 0; e.adv = 0; e.open = 0; e.stage = 'cancelled'; e.outcome = 'cancelled';
  for (const s of ['deliver', 'pay']) cancelItem(st, 'exp:' + c.id + ':' + s);
  hist(st, c, 'cancel', q.salvage - rf.total); note(st, 'export-cancel', c.id); tryClose(st, c);
  return { ok: true };
}

/* ------------------------------------------------------------------ what the screens and the state read */
/** What a receivable (or goods on the way) would fetch today, conservatively, less what the advance would cost to give back; + the forward's value today (signed). */
function worth(st, c) {
  const e = c.ex; let real = 0, debt = 0, mtm = 0; const now = spot(st);
  if (e.stage === 'prod') { real = pctBp(e.G, X().salvageBp); debt = e.advEur > 0 ? payCost(e.advEur, now).total : 0; }
  else if (['due', 'late', 'part', 'lost'].includes(e.stage) && e.open > 0) { const r = conv(st, e.open); real = pctBp(r.net, 10000 - (e.stage === 'due' ? (e.lc ? 200 : X().haircutBp) : X().overdueHaircutBp)); }
  if (e.hedge && !e.hedge.settled) mtm = toLocal(e.hedge.eur, e.hedge.rate) - toLocal(e.hedge.eur, now);
  return { real, debt, mtm };
}
/** The signed net worth of everything the orders hold (receivables and goods at today's conservative value, less advances owed back, plus the forward's value). 0 for a life with no order. */
export const net = (st) => (Array.isArray(st.contracts) ? st.contracts.reduce((s, c) => { if (!c || c.kind !== 'export' || !c.ex || c.ex.pl === undefined) return s; const w = worth(st, c); return s + w.real - w.debt + w.mtm; }, 0) : 0);
/** What the receivables alone are worth today (what the debt cover of an arrangement may count, before any write-off). */
export const receivables = (st) => (Array.isArray(st.contracts) ? st.contracts.reduce((s, c) => (c && c.kind === 'export' && c.ex ? s + Math.max(0, worth(st, c).real) : s), 0) : 0);
/** Book value (what the ledger holds): goods and receivables less advances received. */
export const bookNet = (st) => (Array.isArray(st.contracts) ? st.contracts.reduce((s, c) => (c && c.kind === 'export' && c.ex ? s + c.ex.book - c.ex.adv : s), 0) : 0);
/** Money from a client abroad reached the account this month or the month before (a source of income of the `sources` goal). */
export const monthPaid = (st) => orders(st).some((c) => c.history.some((h) => h[0] >= st.month - 1 && h[1] === 'in'));
/** Orders that were paid in full with terms that protected (an advance of 30 % or more, a letter of credit, or a fixed rate on the balance) — the lesson of the chapter. */
export const protectedDone = (st) => orders(st).filter((c) => c.ex.stage === 'closed' && c.ex.wo === 0 && c.ex.outcome !== 'cancelled' && c.ex.got >= c.ex.balEur && protection({ advBp: c.ex.advBp, lc: c.ex.lc, hedge: !!c.ex.hedge }).length > 0).length;
export const writtenOff = (st) => orders(st).reduce((s, c) => s + c.ex.wo, 0);
/** The exposure the goal `expo` limits: the euro the clients still owe on orders with neither a letter of credit nor a fixed rate, in bp of the household's own month. */
export function exposureBp(st) {
  const U = unitOf(st) || 1; let v = 0;
  for (const c of orders(st)) { const e = c.ex; if (c.status !== 'active' || !['prod', 'due', 'late', 'part', 'lost'].includes(e.stage) || e.lc || e.hedge) continue; v += toLocal(e.stage === 'prod' ? e.balEur : e.open, spot(st)); }
  return Math.floor(v * 10000 / U);
}
/** One more month of the exposure goal: a month with an order on the table and the open, unprotected balance kept within `bp` of the household's month. */
export function tickMonths(st, prev, g) {
  const live = orders(st).some((c) => c.status === 'active');
  return live && exposureBp(st) <= g.expoBp ? prev + 1 : live ? 0 : prev;
}
export function exportProblems(st) {
  const p = [], bad = (m) => p.push('export ' + m), w = st.world;
  if (w && w.exp !== undefined) { const x = w.exp; if (!x || !isInt(x.n) || x.n < 1 || !isInt(x.nextM) || !isInt(x.done) || x.done < 0 || !isInt(x.chk) || x.chk < 0) bad('record'); }
  if (!Array.isArray(st.contracts)) return p;
  for (const c of st.contracts) if (c && typeof c === 'object' && c.ex !== undefined) {
    const e = c.ex, b = (m) => bad(c.id + ' ' + m);
    if (c.kind !== 'export' || !e || typeof e !== 'object') { b('record'); continue; }
    for (const k of ['eur', 'advEur', 'balEur', 'open', 'G', 'S', 'book', 'adv', 'got', 'wo']) if (!isInt(e[k]) || e[k] < 0) b(k);
    if (!isInt(e.pl) || !isInt(e.dueDay) || !isInt(e.deliverDay) || !isInt(e.day0)) b('days');
    if (!Object.keys(STAGE_NAME).includes(e.stage)) b('stage'); if (!X().packs[e.pack]) b('pack'); if (![0, 1, 2].includes(e.rec)) b('rec');
    if (e.advEur + e.balEur !== e.eur) b('euro does not add up');
    if (e.hedge && (!isInt(e.hedge.rate) || !isInt(e.hedge.eur) || e.hedge.eur < 0 || typeof e.hedge.settled !== 'boolean')) b('hedge');
    if (st.ledger && st.ledger.bal && (balance(st, 'A:export:' + c.id) !== e.book || -balance(st, 'L:export:' + c.id) !== e.adv)) b('ledger');
    if (['prod', 'due', 'late', 'part', 'lost'].includes(e.stage) && c.status !== 'active') b('stage of an ended contract');
  }
  if (st.ledger && st.ledger.bal) for (const k in st.ledger.bal) if ((k.startsWith('A:export:') || k.startsWith('L:export:')) && st.ledger.bal[k] !== 0 && !st.contracts.some((c) => c && c.ex && k.endsWith(':' + c.id))) bad('ledger has an order the state does not: ' + k);
  return p;
}

/** The panel of the board and the lines of the status screen. */
export function view(st) {
  const C = X(), w = stateOf(st), o = opened(st) ? currentOffer(st) : null, rate = st.world && st.world.market ? spot(st) : 0;
  const rows = orders(st).filter((c) => c.status === 'active' || c.ex.until === st.month || (c.ex.stage === 'closed' && c.ex.until != null && st.month - c.ex.until < 3)).map((c) => {
    const e = c.ex, wv = worth(st, c), open = e.stage === 'prod' ? e.balEur : e.open, hq = hedgeQuote(st, c), cq = cancelQuote(st, c);
    return { id: c.id, client: e.client, goods: e.goods, stage: e.stage, stageName: STAGE_NAME[e.stage], eur: e.eur, openEur: open, openNow: open > 0 ? toLocal(open, rate) : 0, locked: e.hedge && !e.hedge.settled ? toLocal(e.hedge.eur, e.hedge.rate) : null, dueInDays: ['prod', 'due'].includes(e.stage) ? Math.max(0, e.dueDay - st.clock.day) : null,
      lateInDays: e.stage === 'late' ? Math.max(0, e.lateDay - st.clock.day) : null, hedged: !!e.hedge, lc: e.lc, protectedBy: protection({ advBp: e.advBp, lc: e.lc, hedge: !!e.hedge }), worth: wv.real, canHedge: hq.ok, hedgeFee: hq.ok ? hq.fee : 0, canCancel: cq.ok, written: e.wo,
      text: `${e.client}: ${e.goods} · ${STAGE_NAME[e.stage]}${open > 0 ? ' · ' + eur(open) + ' (' + fmt(toLocal(open, rate)) + ' בשער של היום)' : ''}` };
  });
  const quotes = {}; if (o) for (const p of Object.keys(C.packs)) for (const sh of Object.keys(C.ship)) for (const lc of [0, 1]) for (const hd of [0, 1]) { const q = quote(st, o, { pack: p, ship: sh, lc: !!lc, hedge: !!hd }); quotes[p + sh[0] + lc + hd] = { ...q, ...(q.ok ? { why: (canOrder(st, q) || {}).text || null, lines: sheet(st, o, q) } : {}) }; }
  const h4 = st.world && st.world.market ? st.world.market.hist.map((h) => h[3]) : [];
  return { on: !!o, offer: o ? { ...o, askText: ASK_TEXT[o.ask], checked: !!w && w.chk === o.n, recText: w && w.chk === o.n ? REC_TEXT[o.rec] : null } : null, quotes, packs: Object.keys(C.packs).map((k) => ({ id: k, name: PACK_NAME[k] })), rows,
    rate: { ppm: rate, text: rateText(rate), min: h4.length ? Math.min(...h4) : rate, max: h4.length ? Math.max(...h4) : rate }, done: protectedDone(st), need: C.lesson, written: writtenOff(st), owedNow: rows.reduce((s, r) => s + (r.stage === 'prod' ? 0 : r.openNow), 0) };
}

/* ------------------------------------------------------------------ [ch10] the forward, for the chapter that pays in euro (sim/supply.js reuses these two, it does not copy the rule) */
/** The fee of a forward on `cents` of euro at today's rate (rounded up, against the player). */
export const forwardFee = (st, cents) => feeBp(toLocal(cents, spot(st)), X().hedgeBp);
/** What a forward on `cents` of euro fixed at `locked` is worth at `now`, for someone who is OWED euro: locked − now, in agorot (positive = received). Someone who OWES euro takes the opposite sign. */
export const forwardDiff = (cents, locked, now) => toLocal(cents, locked) - toLocal(cents, now);
