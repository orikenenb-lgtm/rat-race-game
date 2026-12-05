// מסלול חיים — CHAPTER 13: A THIRD CURRENCY (08-CHAPTERS-4-9 §0 G1–G12, rules ≥ 6). Pure: state in, state mutated; no DOM, no wall clock, no random stream (G7: the pound's path is a pure function of the seed and the month).
//   The line: a client in London pays in pounds, `payM` months after each monthly invoice. What is sold costs shekels at once, or (a UK supplier: the natural hedge) pounds a little later. Money held in pounds is a foreign-currency account.
//   The player's tools (each one propose → confirm → apply once, G8; money only through the ledger, G6, keys m<month>:fx:…):
//   · a forward on one invoice (a receivable: sell pounds) or one UK supplier bill (buy pounds): today's rate for a fee that never comes back; a duty that settles when the invoice does, whichever way the rate went; it can be closed early for the day's difference and a second fee;
//   · a floor (receivable) or a ceiling (supplier bill): a premium for the right, not the duty, to a rate some distance from today's — it pays only when the rate ends beyond it, and the premium is never returned;
//   · keeping receipts in a pound account (converting later, or paying the UK supplier from it) with the conversion fee each way; converting by hand either way;
//   · a limit on the net open exposure (pounds still to arrive, plus pounds held, less pounds still to pay, none of it hedged), in shares of one monthly invoice.
//   Nothing here can make money by itself: every conversion pays the spread, a hedge is a fee, a premium is a cost, and the rate path does not depend on anything the player does.
//   Ledger: A:fx:recv (invoices at the book rate), A:fx:acct (the pound account at cost), L:fx:pay (supplier bills at the book rate), I:fx:sales, X:fx:cogs, X:fx:fee (spreads, forward fees, premiums), I:fx / X:fx (the difference of a rate).
import { post, balance } from '../ledger.js';
import { schedule } from '../clock.js';
import { ECON, rulesOf } from '../content/economy.js';
import { CAL } from '../content/calendar.js';
import { pctBp } from '../money.js';
import { draw, toLocal, toForeign, floorMulDiv, ceilMulDiv, feeBp } from './invest.js';
import { forwardDiff, ordersOf as exportOrders } from './export.js';
import { currencyLine as voLine } from './volatile.js';      // [ch17]
import { currencyLine as qlLine } from './quality.js';      // [ch18]
import { currencyLine as hdLine } from './holding.js';      // [ch19]
import { currencyLine as cyLine } from './cycle.js';      // [ch21]
import { currencyLine as rmLine } from './remote.js';      // [ch20]
import { pay } from './credit.js';
import { unitOf } from './partnership.js';
import { note } from './util.js';
import { remember } from './history.js';
import { MARKET } from '../content/invest/fund.js';
import { gbp, SIDE_NAME, openLines, hedgeLines, optLines, unwindLines, convertLines, closeLines, PHASE } from '../content/fx.js';

const X = () => ECON.v6.fx, isInt = Number.isSafeInteger, MD = CAL.monthDays;
export const ITEM = Object.freeze({ month: 'fx-month' });
export const stateOf = (st) => (st.world && st.world.fx ? st.world.fx : null);
export const opened = (st) => !!(rulesOf(st).v6 && st.world && st.world.opened && st.world.opened[13] != null);
const key = (st, k, line) => 'm' + st.month + ':fx:' + k + ':' + line;
const hundred = (n) => Math.floor(n / 100) * 100;

/* ------------------------------------------------------------------ the pound: a pure function of the seed and the month */
const CACHE = new Map();
const signed = (v, bp) => Math.max(1, v + (bp >= 0 ? floorMulDiv(v, bp, 10000) : -floorMulDiv(v, -bp, 10000)));
const swing = (st, ta, tb, amp) => Math.round((draw(st, ta) + draw(st, tb) - 1) * amp);
/** The rate (agorot for one penny, in ppm) in month m ≥ 0: starts at the middle, is pulled back to it, follows part of the euro's own noise of the month, has its own noise and a rare jump (more often down). Never reads the state of the life. */
export function rateAt(st, m) {
  const R = X().rate, E = MARKET.eur, id = String(st.seed >>> 0); let arr = CACHE.get(id);
  if (!arr) { arr = [R.start]; CACHE.set(id, arr); if (CACHE.size > 64) CACHE.delete(CACHE.keys().next().value); }
  for (let i = arr.length; i <= m; i++) {
    const r = arr[i - 1], eurSw = swing(st, 'mkt:eur:a:' + i, 'mkt:eur:b:' + i, E.noiseBp), own = swing(st, 'fx:gbp:a:' + i, 'fx:gbp:b:' + i, R.noiseBp), pull = Math.round((R.mid - r) * R.pullBp / R.mid), j = draw(st, 'fx:jump:' + i);
    const jump = j * 10000 < R.jumpDownBp ? -R.jumpDownSize : j * 10000 < R.jumpDownBp + R.jumpUpBp ? R.jumpUpSize : 0;
    arr.push(Math.min(R.max, Math.max(R.min, signed(r, pull + Math.round(eurSw * R.eurBp / 10000) + own + jump))));
  }
  return arr[Math.max(0, m)];
}
export const spot = (st) => rateAt(st, st.month);
/** The rate moved by more than `bp` over the last two months: −1 down, 1 up, 0 neither. */
export function moved(st, bp = 300) { const a = rateAt(st, Math.max(0, st.month - 2)), b = spot(st), d = Math.round((b - a) * 10000 / a); return d <= -bp ? -1 : d >= bp ? 1 : 0; }
/** Pounds → what it costs to buy them (spread added, rounded against the player) and what selling them leaves. */
export function buyCost(g, ppm) { const base = ceilMulDiv(g, ppm, 1000000), fee = feeBp(base, X().rate.spreadBp); return { base, fee, total: base + fee }; }
export function sellNet(g, ppm) { const base = toLocal(g, ppm), fee = Math.min(base, feeBp(base, X().rate.spreadBp)); return { base, fee, net: base - fee }; }

/* ------------------------------------------------------------------ the record */
const blank = (st) => ({ b: st.world.opened[13], k: 0, n: 0, line: null, inv: [], pay: [], acct: { gbp: 0, book: 0 }, hed: [], hn: 0, res: 0, fees: 0, run: 0, streak: 0, best: 0, over: 0, win: null, alt: null, paidN: 0, paidM: -9, skipped: 0, hist: [] });
export function start(st) { if (!opened(st) || !st.world || st.world.fx) return false; st.world.fx = blank(st); remember(st, 'uk', null, 'fx-open', { b: st.world.fx.b }); return true; }
const W = (st) => { if (!st.world.fx) st.world.fx = blank(st); return st.world.fx; };
const hist = (st, w, tag, n) => { w.hist.push([st.month, tag, n | 0]); if (w.hist.length > 24) w.hist.shift(); };
const lineV = (st, size) => pctBp(unitOf(st), X().line.sales[size]);
const live = (w) => !!w.line && w.line.on;
const hedOf = (w, ref) => w.hed.find((h) => h.ref === ref && h.open);

/* ------------------------------------------------------------------ the positions and the exposure */
/** Pounds still to arrive (unhedged), pounds held, pounds still to pay (unhedged): the net open exposure in pounds and in shekels at today's rate, and in bp of one invoice. */
export function exposure(st) {
  const w = stateOf(st), r = spot(st); if (!w) return { long: 0, held: 0, short: 0, gbp: 0, base: 0, bp: 0 };
  const long = w.inv.filter((i) => !hedOf(w, 'i' + i.id)).reduce((s, i) => s + i.gbp, 0), short = w.pay.filter((p) => !hedOf(w, 'p' + p.id)).reduce((s, p) => s + p.gbp, 0), held = w.acct.gbp, g = long + held - short;
  const base = g >= 0 ? toLocal(g, r) : -toLocal(-g, r), V = w.line ? Math.max(1, w.line.V) : 1;
  return { long, held, short, gbp: g, base, bp: Math.floor(Math.abs(base) * 10000 / V) };
}
const unrealised = (st, w) => {
  const r = spot(st); let u = 0;
  for (const i of w.inv) u += toLocal(i.gbp, r) - i.book;
  u += toLocal(w.acct.gbp, r) - w.acct.book;
  for (const p of w.pay) u -= toLocal(p.gbp, r) - p.book;
  return u;
};
/** The result of the pound positions so far, after every conversion fee, forward fee and premium: what was made on a rate (realised) and what the open positions are worth against what they cost. */
const hedgeMtm = (st, h) => {
  const r = spot(st);
  if (h.kind === 'f') { const d = forwardDiff(h.gbp, h.rate, r); return h.side === 'sell' ? d : -d; }
  return h.side === 'sell' ? Math.max(0, toLocal(h.gbp, h.rate) - toLocal(h.gbp, r)) : Math.max(0, toLocal(h.gbp, r) - toLocal(h.gbp, h.rate));
};

export const result = (st) => { const w = stateOf(st); return w ? w.res + unrealised(st, w) + w.hed.filter((h) => h.open).reduce((s, h) => s + hedgeMtm(st, h), 0) : 0; };
/** What the pound positions are worth today, signed: invoices net of a conversion, the account at today's rate, supplier bills at the cost of buying, and what the hedges would pay. */
export function net(st) {
  const w = stateOf(st); if (!w) return 0; const r = spot(st); let v = 0;
  for (const i of w.inv) v += sellNet(i.gbp, r).net;
  v += toLocal(w.acct.gbp, r);
  for (const p of w.pay) v -= ceilMulDiv(p.gbp, r, 1000000);
  for (const h of w.hed) if (h.open) v += hedgeMtm(st, h);
  return v;
}
export const bookNet = (st) => { const w = stateOf(st); return w ? w.acct.book + w.inv.reduce((s, i) => s + i.book, 0) - w.pay.reduce((s, p) => s + p.book, 0) : 0; };
/** What an arrangement may count: the account net of the cost of selling, and the invoices with a tenth off. */
export const cover = (st) => { const w = stateOf(st); if (!w) return 0; const r = spot(st); return sellNet(w.acct.gbp, r).net + w.inv.reduce((s, i) => s + pctBp(sellNet(i.gbp, r).net, 9000), 0); };

/** The currency book (the status screen): per currency the net position in shekels at today's rate. The euro reads the orders of chapters 8 and 10. */
export function currencyBook(st) {
  const w = stateOf(st), r = spot(st), eurR = st.world && st.world.market ? st.world.market.eurPpm : 0; let eurLong = 0, eurShort = 0, eurHedged = 0;
  for (const c of exportOrders(st)) { const e = c.ex; if (c.status !== 'active') continue; const open = e.stage === 'prod' ? e.balEur : ['due', 'late', 'part'].includes(e.stage) ? e.open : 0; if (open > 0) { if (e.hedge && !e.hedge.settled) eurHedged += open; else eurLong += open; } }
  for (const c of (Array.isArray(st.contracts) ? st.contracts : [])) { const e = c && c.kind === 'import' ? c.po : null; if (!e || c.status !== 'active') continue; const owed = e.stage === 'owed' ? e.balEur : e.terms === 'std' && ['prod', 'sea', 'port'].includes(e.stage) ? e.balEur : 0; if (owed > 0) { if (e.hedge && !e.hedge.settled) eurHedged += owed; else eurShort += owed; } }
  const ex = exposure(st), eurNet = eurLong - eurShort;
  return [
    { cur: 'EUR', name: 'יורו', long: eurR ? toLocal(eurLong, eurR) : 0, short: eurR ? toLocal(eurShort, eurR) : 0, hedged: eurR ? toLocal(eurHedged, eurR) : 0, net: eurR ? (eurNet >= 0 ? toLocal(eurNet, eurR) : -toLocal(-eurNet, eurR)) : 0 },
    { cur: 'GBP', name: 'לירה שטרלינג', long: w ? toLocal(ex.long + ex.held, r) : 0, short: w ? toLocal(ex.short, r) : 0, hedged: w ? w.hed.filter((h) => h.open).reduce((s, h) => s + toLocal(h.gbp, r), 0) : 0, net: ex.base },
  ].concat(voLine(st) ? [voLine(st)] : []).concat(qlLine(st) ? [qlLine(st)] : []).concat(hdLine(st) ? [hdLine(st)] : []).concat(cyLine(st) ? [cyLine(st)] : []).concat(rmLine(st) ? [rmLine(st)] : []);      // [ch21]      // [ch19]      // [ch17] the money held in the branch in Brazil is one more line of the book
}

/* ------------------------------------------------------------------ the line */
export function openQuote(st, size, uk) {
  const C = X(), w = stateOf(st) || { line: null };
  if (!opened(st)) return { ok: false, reason: 'closed', text: 'הלקוח מלונדון עוד לא כאן.' };
  if (!C.line.sales[size]) return { ok: false, reason: 'bad-spec', text: 'אי אפשר לחשב קו בלי גודל.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא חותמים על התחייבות חדשה.' };
  if (w.line && w.line.on) return { ok: false, reason: 'done', text: 'הקו ללונדון כבר פתוח.' };
  const V = lineV(st, size), fee = pctBp(V, C.line.openBp), r = spot(st), g = hundred(toForeign(V, r));
  if (fee > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לעמלת הפתיחה.' };
  return { ok: true, size, uk: !!uk, V, fee, gbp: g, payM: C.line.payM, cost: pctBp(toLocal(g, r), uk ? C.line.ukCostBp : C.line.costBp), ukPayM: C.line.ukPayM, rate: r };
}
export function open(st, size, uk) {
  const q = openQuote(st, size, uk); if (!q.ok) return q.reason === 'done' ? { ok: true, repeat: true } : q;
  const w = W(st), prevKeep = w.line ? w.line.keep : 'convert', limit = w.line ? w.line.limit : null;
  post(st, key(st, w.k, 'open' + (++w.hn)), 'fx-fee', 'פתיחת קו ללונדון', [['X:fx:fee', q.fee], ['A:cash', -q.fee]]); st.household.cash -= q.fee; w.fees += q.fee;
  w.line = { size, uk: !!uk, keep: prevKeep, on: true, since: st.month, V: q.V, limit };
  schedule(st, { id: 'fx:' + (w.k + 1), due: st.clock.day + MD, kind: ITEM.month, data: { k: w.k + 1 } }, { late: true });
  hist(st, w, 'open', q.fee); note(st, 'fx-open', size); return { ok: true, fee: q.fee };
}
export const openSheet = (st, size, uk) => { const q = openQuote(st, size, uk); return q.ok ? openLines(q) : null; };
export function closeLine(st) {
  const w = stateOf(st); if (!w || !w.line || !w.line.on) return { ok: true, repeat: true };
  w.line.on = false; w.hn += 1; hist(st, w, 'close', 0); return { ok: true };
}
export const closeSheet = (st) => { const w = stateOf(st); return w && w.line && w.line.on ? closeLines(w) : null; };
/** The limit on the open exposure, in bp of one invoice (one of ECON.v6.fx.limits, or null for none), whether the pounds of a receipt stay in the pound account, and whether new invoices are bought from a UK supplier. */
export function setLimit(st, bp) {
  const w = W(st); if (bp !== null && !X().limits.includes(bp)) return { ok: false, reason: 'bad-spec', text: 'אין מגבלה כזאת.' };
  if (!w.line) return { ok: false, reason: 'no-line', text: 'מגבלה אפשר לקבוע רק על קו פתוח.' };
  if (w.line.limit === bp) return { ok: true, repeat: true };
  w.line.limit = bp; w.streak = 0; w.hn += 1; hist(st, w, 'limit', bp | 0); return { ok: true };
}
export function setKeep(st, mode) {
  const w = W(st); if (!['convert', 'keep'].includes(mode) || !w.line) return { ok: false, reason: 'no-line', text: 'אין קו פתוח.' };
  if (w.line.keep === mode) return { ok: true, repeat: true }; w.line.keep = mode; w.hn += 1; return { ok: true };
}
export function setUk(st, uk) {
  const w = W(st); if (!w.line) return { ok: false, reason: 'no-line', text: 'אין קו פתוח.' };
  if (w.line.uk === !!uk) return { ok: true, repeat: true }; w.line.uk = !!uk; w.hn += 1; return { ok: true };
}

/* ------------------------------------------------------------------ hedges: a forward or a floor / ceiling on one invoice or one supplier bill */
const refOf = (w, ref) => (ref && ref[0] === 'i' ? w.inv.find((i) => 'i' + i.id === ref) : ref && ref[0] === 'p' ? w.pay.find((p) => 'p' + p.id === ref) : null);
const feeFor = (st, g, bp) => feeBp(toLocal(g, spot(st)), bp);
export function hedgeQuote(st, ref, kind) {
  const C = X(), w = stateOf(st), it = w && refOf(w, ref); if (!it) return { ok: false, reason: 'no-item', text: 'אין חשבונית כזאת.' };
  if (!['f', 'o'].includes(kind)) return { ok: false, reason: 'bad-spec', text: 'אי אפשר לחשב הגנה בלי סוג.' };
  if (hedOf(w, ref)) return { ok: false, reason: 'done', text: 'כבר נקבע שער לחשבונית הזאת.' };
  const left = it.due - w.k; if (left < 1) return { ok: false, reason: 'late', text: 'כבר מאוחר: התשלום מגיע החודש.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא חותמים על התחייבות חדשה.' };
  const side = ref[0] === 'i' ? 'sell' : 'buy', r = spot(st), bp = kind === 'f' ? C.fwd.baseBp + C.fwd.perMonthBp * left : C.opt.baseBp + C.opt.perMonthBp * left, fee = feeFor(st, it.gbp, bp);
  const strike = kind === 'f' ? r : side === 'sell' ? floorMulDiv(r, 10000 - C.opt.strikeBp, 10000) : ceilMulDiv(r, 10000 + C.opt.strikeBp, 10000);
  if (fee > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לעמלה.' };
  return { ok: true, ref, kind, side, gbp: it.gbp, value: toLocal(it.gbp, r), rate: r, strike, fee, left, bp };
}
export function hedge(st, ref, kind) {
  const q = hedgeQuote(st, ref, kind); if (!q.ok) return q.reason === 'done' ? { ok: true, repeat: true } : q;
  const w = W(st), id = 'h' + (++w.hn);
  post(st, key(st, w.k, 'hfee' + id), 'fx-fee', (kind === 'f' ? 'קיבוע שער' : q.side === 'sell' ? 'רצפת שער' : 'תקרת שער') + ' — פרמיה', [['X:fx:fee', q.fee], ['A:cash', -q.fee]]); st.household.cash -= q.fee; w.fees += q.fee; w.res -= q.fee;
  w.hed.push({ id, kind, side: q.side, ref, gbp: q.gbp, rate: kind === 'f' ? q.rate : q.strike, fee: q.fee, day: st.clock.day, open: true });
  hist(st, w, kind === 'f' ? 'fwd' : 'opt', q.fee); return { ok: true, fee: q.fee, id };
}
export const hedgeSheet = (st, ref, kind) => { const q = hedgeQuote(st, ref, kind); return q.ok ? (kind === 'f' ? hedgeLines(q) : optLines(q)) : null; };
/** The duty (or the right) of a hedge on the day its invoice settles: cash both ways; it never depends on whether the client paid. */
function settleHedge(st, w, h, why) {
  const r = spot(st); let d = 0;
  if (h.kind === 'f') { d = forwardDiff(h.gbp, h.rate, r); if (h.side === 'buy') d = -d; }
  else d = hedgeMtm(st, h);
  const memo = (h.kind === 'f' ? 'קיבוע שער' : h.side === 'sell' ? 'רצפת שער' : 'תקרת שער') + ' — ' + why;
  if (d > 0) { post(st, key(st, w.k, 'hs' + h.id), 'fx-fwd', memo, [['A:cash', d], ['I:fx', -d]]); st.household.cash += d; }
  else if (d < 0) pay(st, key(st, w.k, 'hs' + h.id), 'fx-fwd', memo, 'X:fx', -d);
  w.res += d; h.open = false; h.diff = d; hist(st, w, 'hs', d); return d;
}
export function unwindQuote(st, ref) {
  const w = stateOf(st), h = w && hedOf(w, ref); if (!h || h.kind !== 'f') return { ok: false, reason: 'no-item', text: 'אין קיבוע שער פתוח על החשבונית הזאת.' };
  const r = spot(st), d0 = forwardDiff(h.gbp, h.rate, r), d = h.side === 'sell' ? d0 : -d0, fee = feeFor(st, h.gbp, X().fwd.unwindBp);
  if (fee > st.household.cash + Math.max(0, d)) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לעמלה.' };
  return { ok: true, ref, id: h.id, diff: d, fee, side: h.side, gbp: h.gbp, locked: h.rate, rate: r };
}
export function unwind(st, ref) {
  const w = stateOf(st); if (w && !hedOf(w, ref) && w.hed.some((x) => x.ref === ref && x.unwound)) return { ok: true, repeat: true };
  const q = unwindQuote(st, ref); if (!q.ok) return q;
  const hh = hedOf(w, ref); settleHedge(st, w, hh, 'נסגר מוקדם'); hh.unwound = true;
  post(st, key(st, w.k, 'ufee' + hh.id), 'fx-fee', 'קיבוע שער — עמלת סגירה', [['X:fx:fee', q.fee], ['A:cash', -q.fee]]); st.household.cash -= q.fee; w.fees += q.fee; w.res -= q.fee;
  return { ok: true, diff: q.diff, fee: q.fee };
}
export const unwindSheet = (st, ref) => { const q = unwindQuote(st, ref); return q.ok ? unwindLines(q) : null; };

/* ------------------------------------------------------------------ the pound account */
const sizeG = (st, share) => { const w = stateOf(st), V = w && w.line ? w.line.V : lineV(st, 'a'); return hundred(toForeign(share === 'b' ? V : Math.floor(V / 2), spot(st))); };
export function convertQuote(st, dir, share) {
  const w = stateOf(st), r = spot(st); if (!opened(st) || !w) return { ok: false, reason: 'closed', text: 'חשבון הלירות עוד לא פתוח.' };
  if (!['buy', 'sell'].includes(dir) || !['a', 'b', 'all'].includes(share)) return { ok: false, reason: 'bad-spec', text: 'אי אפשר לחשב המרה בלי כיוון וגודל.' };
  if (dir === 'buy') {
    if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא קונים מטבע.' };
    if (share === 'all') return { ok: false, reason: 'bad-spec', text: 'קונים בסכומים קבועים.' };
    const g = sizeG(st, share), c = buyCost(g, r); if (g <= 0) return { ok: false, reason: 'none', text: 'אין סכום להמיר.' };
    if (c.total > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף.' };
    return { ok: true, dir, gbp: g, ...c, rate: r };
  }
  const g = share === 'all' ? w.acct.gbp : Math.min(w.acct.gbp, sizeG(st, share)); if (g <= 0) return { ok: false, reason: 'none', text: 'אין לירות בחשבון.' };
  const s = sellNet(g, r), bookOut = g === w.acct.gbp ? w.acct.book : floorMulDiv(w.acct.book, g, w.acct.gbp);
  return { ok: true, dir, gbp: g, ...s, bookOut, rate: r };
}
export function convert(st, dir, share) {
  const q = convertQuote(st, dir, share); if (!q.ok) return q; const w = W(st), memo = dir === 'buy' ? 'קניית לירות לחשבון' : 'המרת לירות לשקלים';
  if (dir === 'buy') { post(st, key(st, w.k, 'cv' + (++w.n)), 'fx-conv', memo, [['A:fx:acct', q.base], ['X:fx:fee', q.fee], ['A:cash', -q.total]]); st.household.cash -= q.total; w.acct.gbp += q.gbp; w.acct.book += q.base; w.res -= q.fee; w.fees += q.fee; }
  else { const d = q.bookOut - q.base; post(st, key(st, w.k, 'cv' + (++w.n)), 'fx-conv', memo, [['A:cash', q.net], ['X:fx:fee', q.fee], ['A:fx:acct', -q.bookOut], [d >= 0 ? 'X:fx' : 'I:fx', d]]); st.household.cash += q.net; w.acct.gbp -= q.gbp; w.acct.book -= q.bookOut; w.res += q.base - q.bookOut - q.fee; w.fees += q.fee; }
  hist(st, w, 'cv', q.gbp); return { ok: true, gbp: q.gbp };
}
export const convertSheet = (st, dir, share) => { const q = convertQuote(st, dir, share); return q.ok ? convertLines(q) : null; };

/* ------------------------------------------------------------------ the months */
function settleInvoice(st, w, i) {
  const h = hedOf(w, 'i' + i.id); if (h) settleHedge(st, w, h, 'הסדר');
  const r = spot(st), base = toLocal(i.gbp, r), d = i.book - base, keep = w.line ? w.line.keep === 'keep' : false, memo = 'לקוח מלונדון — חשבונית ' + i.id;
  if (keep) { post(st, key(st, w.k, 'rc' + i.id), 'fx', memo, [['A:fx:acct', base], ['A:fx:recv', -i.book], [d >= 0 ? 'X:fx' : 'I:fx', d]]); w.acct.gbp += i.gbp; w.acct.book += base; w.res += base - i.book; }
  else { const s = sellNet(i.gbp, r); post(st, key(st, w.k, 'rc' + i.id), 'fx', memo, [['A:cash', s.net], ['X:fx:fee', s.fee], ['A:fx:recv', -i.book], [d >= 0 ? 'X:fx' : 'I:fx', d]]); st.household.cash += s.net; w.res += base - i.book - s.fee; w.fees += s.fee; }
  w.paidN += 1; w.paidM = st.month; hist(st, w, 'in', i.gbp);
}
function settleBill(st, w, p) {
  const h = hedOf(w, 'p' + p.id); if (h) settleHedge(st, w, h, 'הסדר');
  const r = spot(st), memo = 'ספק מבריטניה — חשבון ' + p.id;
  if (w.acct.gbp >= p.gbp) {
    const bookOut = p.gbp === w.acct.gbp ? w.acct.book : floorMulDiv(w.acct.book, p.gbp, w.acct.gbp), d = bookOut - p.book;
    post(st, key(st, w.k, 'pb' + p.id), 'fx', memo, [['L:fx:pay', p.book], ['A:fx:acct', -bookOut], [d >= 0 ? 'X:fx' : 'I:fx', d]]); w.acct.gbp -= p.gbp; w.acct.book -= bookOut; w.res += p.book - bookOut;
  } else {
    const c = buyCost(p.gbp, r); pay(st, key(st, w.k, 'pb' + p.id), 'fx', memo, 'L:fx:pay', c.total);
    post(st, key(st, w.k, 'pbx' + p.id), 'fx', memo + ' — הפרש שער', [['L:fx:pay', -(c.total - p.book)], ['X:fx:fee', c.fee], [c.base - p.book >= 0 ? 'X:fx' : 'I:fx', c.base - p.book]]); w.res -= c.total - p.book; w.fees += c.fee;
  }
  hist(st, w, 'out', p.gbp);
}
function issue(st, w) {
  const C = X().line, L = w.line, r = spot(st), g = hundred(toForeign(L.V, r)), book = toLocal(g, r); if (g <= 0) return;
  const cil = pctBp(book, C.costBp), cuk = pctBp(book, C.ukCostBp);
  if (!L.uk && st.household.cash < cil) { w.skipped += 1; hist(st, w, 'skip', 0); return; }
  const id = ++w.n, memo = 'לקוח מלונדון — חשבונית ' + id;
  post(st, key(st, w.k, 'sale' + id), 'fx', memo, [['A:fx:recv', book], ['I:fx:sales', -book]]);
  w.inv.push({ id, k: w.k, due: w.k + C.payM, gbp: g, book });
  if (L.uk) { const gc = hundred(toForeign(cuk, r)), bc = toLocal(gc, r); if (gc > 0) { post(st, key(st, w.k, 'cost' + id), 'fx', 'ספק מבריטניה — חשבון ' + id, [['X:fx:cogs', bc], ['L:fx:pay', -bc]]); w.pay.push({ id, k: w.k, due: w.k + C.ukPayM, gbp: gc, book: bc }); } }
  else pay(st, key(st, w.k, 'cost' + id), 'fx', 'עלות הסחורה — חשבונית ' + id, 'X:fx:cogs', cil);
  hist(st, w, 'inv', g);
}
function onMonth(st, it) {
  const w = stateOf(st), k = it.data.k; if (!w || k !== w.k + 1) return { text: null };
  w.k = k; const C = X();
  for (const i of w.inv.filter((x) => x.due <= k)) settleInvoice(st, w, i);
  w.inv = w.inv.filter((x) => x.due > k);
  for (const p of w.pay.filter((x) => x.due <= k)) settleBill(st, w, p);
  w.pay = w.pay.filter((x) => x.due > k);
  w.hed = w.hed.filter((h) => h.open || h.day >= st.clock.day - 400);
  const L = w.line;
  if (L && L.on) {                                                                                                  // the measure: what was carried through the month, before the new invoice
    w.run += 1; const ex = exposure(st); const carried = w.inv.length > 0 || w.pay.length > 0 || w.acct.gbp > 0;
    if (carried) { if (L.limit != null && ex.bp <= L.limit) { w.streak += 1; if (w.streak > w.best) w.best = w.streak; } else w.streak = 0; }
    if (w.run <= C.goal.months && carried && ex.bp > C.goal.altBp) w.over += 1;
    if (w.run === C.goal.months && !w.win) { const res = result(st); w.win = { over: w.over, res, ok: w.over >= C.goal.altOpen && res > 0 }; w.alt = w.win.ok; }
    issue(st, w);
  }
  w.hist = w.hist.slice(-24);
  const more = (w.line && w.line.on) || w.inv.length || w.pay.length || w.hed.some((h) => h.open);
  if (more) schedule(st, { id: 'fx:' + (k + 1), due: it.due + MD, kind: ITEM.month, data: { k: k + 1 } }, { late: true });
  return { text: null };
}
export const handlers = Object.freeze({ [ITEM.month]: onMonth });

/* ------------------------------------------------------------------ what the goals and the screens read */
/** The lesson: twelve months with the open exposure inside the limit that was set — or the open way (see `win`). */
export const lessonRun = (st) => { const w = stateOf(st); return w ? Math.max(w.best, w.alt ? X().goal.months : 0) : 0; };
export const lessonDone = (st) => { const w = stateOf(st); return !!w && (w.best >= X().goal.months || w.alt === true); };
export const paidInvoices = (st) => { const w = stateOf(st); return w ? w.paidN : 0; };
/** Money from London reached the account this month or the month before (a source of income). */
export const monthPaid = (st) => { const w = stateOf(st); return !!w && w.paidM >= st.month - 1; };
export function view(st) {
  const C = X(), w = stateOf(st); if (!w) return { on: false };
  const r = spot(st), ex = exposure(st), L = w.line, V = L ? L.V : lineV(st, 'a'), mon = (g) => toLocal(g, r);
  const q = (size, uk) => { const x = openQuote(st, size, uk); return { size, uk, name: size === 'a' ? 'קו קטן' : 'קו גדול', V: lineV(st, size), can: x.ok, why: x.ok ? null : x.text, lines: x.ok ? openLines(x) : [] }; };
  const inv = w.inv.map((i) => { const h = hedOf(w, 'i' + i.id), cf = hedgeQuote(st, 'i' + i.id, 'f'), co = hedgeQuote(st, 'i' + i.id, 'o'), un = unwindQuote(st, 'i' + i.id); return { ref: 'i' + i.id, id: i.id, gbp: i.gbp, now: mon(i.gbp), book: i.book, due: i.due - w.k, hedge: h ? { kind: h.kind, rate: h.rate } : null, canF: cf.ok, whyF: cf.ok ? null : cf.text, canO: co.ok, whyO: co.ok ? null : co.text, canU: un.ok, linesF: cf.ok ? hedgeLines(cf) : [], linesO: co.ok ? optLines(co) : [], linesU: un.ok ? unwindLines(un) : [], side: 'sell' }; });
  const bills = w.pay.map((p) => { const h = hedOf(w, 'p' + p.id), cf = hedgeQuote(st, 'p' + p.id, 'f'), co = hedgeQuote(st, 'p' + p.id, 'o'), un = unwindQuote(st, 'p' + p.id); return { ref: 'p' + p.id, id: p.id, gbp: p.gbp, now: mon(p.gbp), book: p.book, due: p.due - w.k, hedge: h ? { kind: h.kind, rate: h.rate } : null, canF: cf.ok, whyF: cf.ok ? null : cf.text, canO: co.ok, whyO: co.ok ? null : co.text, canU: un.ok, linesF: cf.ok ? hedgeLines(cf) : [], linesO: co.ok ? optLines(co) : [], linesU: un.ok ? unwindLines(un) : [], side: 'buy' }; });
  const cv = (dir, share) => { const x = convertQuote(st, dir, share); return { dir, share, can: x.ok, why: x.ok ? null : x.text, gbp: x.ok ? x.gbp : 0, lines: x.ok ? convertLines(x) : [] }; };
  const phase = !L ? 'none' : L.on ? 'on' : 'off';
  return { on: true, phase, phaseText: PHASE[phase], rate: r, rateText: (r / 1000000).toFixed(2), hist: [1, 2, 3, 4, 5, 6].map((i) => rateAt(st, Math.max(0, st.month - 6 + i))), moved: moved(st),
    line: L ? { size: L.size, uk: L.uk, keep: L.keep, on: L.on, V: L.V, limit: L.limit, canClose: L.on } : null, offers: L && L.on ? [] : ['a', 'b'].flatMap((s) => [q(s, false), q(s, true)]),
    inv, bills, acct: { gbp: w.acct.gbp, now: mon(w.acct.gbp), book: w.acct.book }, exposure: { ...ex, V, limit: L ? L.limit : null, limits: C.limits, within: !!L && L.limit != null && ex.bp <= L.limit },
    book: currencyBook(st), convert: w.line ? [cv('buy', 'a'), cv('buy', 'b'), cv('sell', 'a'), cv('sell', 'all')] : [],
    count: { run: w.run, streak: w.streak, best: w.best, need: C.goal.months, paid: w.paidN, win: w.win, skipped: w.skipped }, result: result(st), fees: w.fees, closeLines: L && L.on ? closeLines(w) : [] };
}
export function fxProblems(st) {
  const p = [], bad = (m) => p.push('fx ' + m), w = st.world && st.world.fx; if (w === undefined || w === null) return p;
  for (const k of ['k', 'n', 'hn', 'run', 'streak', 'best', 'over', 'paidN', 'skipped', 'fees']) if (!isInt(w[k]) || w[k] < 0) bad(k);
  if (!isInt(w.res)) bad('res');
  if (!w.acct || !isInt(w.acct.gbp) || !isInt(w.acct.book) || w.acct.gbp < 0 || w.acct.book < 0) bad('acct');
  for (const i of w.inv) if (!isInt(i.gbp) || !isInt(i.book) || i.gbp < 0 || i.book < 0 || !isInt(i.due)) bad('invoice ' + i.id);
  for (const q of w.pay) if (!isInt(q.gbp) || !isInt(q.book) || q.gbp < 0 || q.book < 0 || !isInt(q.due)) bad('bill ' + q.id);
  for (const h of w.hed) if (!isInt(h.gbp) || !isInt(h.rate) || !['f', 'o'].includes(h.kind) || !['sell', 'buy'].includes(h.side) || typeof h.open !== 'boolean') bad('hedge ' + h.id);
  if (w.line && (!['a', 'b'].includes(w.line.size) || !isInt(w.line.V) || (w.line.limit != null && !X().limits.includes(w.line.limit)))) bad('line');
  if (st.ledger && st.ledger.bal) {
    if (balance(st, 'A:fx:acct') !== w.acct.book) bad('ledger account');
    if (balance(st, 'A:fx:recv') !== w.inv.reduce((s, i) => s + i.book, 0)) bad('ledger receivables');
    if (-balance(st, 'L:fx:pay') !== w.pay.reduce((s, q) => s + q.book, 0)) bad('ledger bills');
  }
  return p;
}
