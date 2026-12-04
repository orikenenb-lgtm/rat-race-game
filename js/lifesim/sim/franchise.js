// מסלול חיים — CHAPTER 14: A NAME THAT IS SOMEONE ELSE'S (08-CHAPTERS-4-9 §0 G1–G12, rules ≥ 6). Pure: state in, state mutated; no DOM, no wall clock, no random stream (G7: every uncertain thing is a hash of the seed and a tag).
//   Two sides, both contracts of sim/contracts.js (kinds 'franchise' and 'franchisee', each with its own record):
//   · FRANCHISE (c.fr) — the player runs a unit in Dubai under a brand owner's name: an entry fee and a fit-out to the standard, a royalty and a marketing levy on the turnover, goods only from the owner's suppliers (priced in dollars: the dirham is pegged,
//     so the dollar's price is a fixed number of dirhams — the peg removes the dirham/dollar risk and nothing else: the dirham moves against the shekel as the dollar does), a territory clause (protected costs more; open lets the owner open another unit
//     nearby), a standards audit every six months (fail = a fine, twice in a row = the agreement ends; the chance depends on how many of the last six months were kept to the full standard, so a month of good behaviour before the audit buys nothing),
//     a renewal near the end of the term at a higher royalty and a renewal fee (no answer = the term ends), an exit penalty, and the owner's own financing of the entry fee (a premium; not a bank loan).
//   · FRANCHISEE (c.fe) — the player's own concept (an active business) runs abroad under an operator: an entry fee and a royalty received, the owner's set-up, training and support costs, an operator who is good, average or a corner-cutter by a hash
//     (a check of references shows which), late royalties (3 in a row end the agreement; what was owed is lost), a brand incident (the owner pays the repair), an audit of the operator that finds shortcuts and corrects for a while, an end with or without cause
//     (without cause part of the entry fee goes back).
//   Nothing here can make money by itself: an entry fee and a fit-out never come back, an exit has a penalty, signing and ending a licence returns the fee in proportion and costs the set-up, every conversion pays the spread, and a reload cannot re-roll an audit,
//   a late month, an incident or the rate (all hashes of the seed, the contract and the month). Ledger (keys m<month>:fr:<id>:<k>:<line>): I:fr:sales, X:fr:goods / run / std / royalty / levy / fine / tax / fee / entry / fit / fin / renew, L:fr:fin, I:fr:roy, X:fr:cost / refund.
import { post, balance } from '../ledger.js';
import { schedule } from '../clock.js';
import { ECON, rulesOf } from '../content/economy.js';
import { CAL } from '../content/calendar.js';
import { MARKET } from '../content/invest/fund.js';
import { pctBp, mulDiv } from '../money.js';
import { hashStr } from '../rng.js';
import { draw, toLocal, toForeign, floorMulDiv, ceilMulDiv, feeBp } from './invest.js';
import * as K from './contracts.js';
import { pay } from './credit.js';
import { unitOf } from './partnership.js';
import { activeBusiness } from './business.js';
import { taxOn } from './work.js';
import { note } from './util.js';
import { remember } from './history.js';
import { CONCEPTS, rateText, signLines, stdLines, renewLines, leaveLines, licLines, licCheckLines, licAuditLines, licEndLines, PHASE, OP_HINT } from '../content/franchise.js';

const X = () => ECON.v6.fr, isInt = Number.isSafeInteger, MD = CAL.monthDays;
export const ITEM = Object.freeze({ month: 'fr-month' });
export const stateOf = (st) => (st.world && st.world.fr ? st.world.fr : null);
export const opened = (st) => !!(rulesOf(st).v6 && st.world && st.world.opened && st.world.opened[14] != null);
const key = (st, c, k, line) => 'm' + st.month + ':fr:' + c.id + ':' + k + ':' + line, wkey = (st, w, line) => 'm' + st.month + ':fr:w:' + w.hn + ':' + line;
const list = (st, kind) => (Array.isArray(st.contracts) ? st.contracts.filter((c) => c && c.kind === kind && (kind === 'franchise' ? c.fr : c.fe)) : []);
const live = (st, kind) => list(st, kind).filter((c) => c.status === 'active');

/* ------------------------------------------------------------------ the dirham: pegged to the dollar, so a pure function of the seed and the month */
const CACHE = new Map();
const signed = (v, bp) => Math.max(1, v + (bp >= 0 ? floorMulDiv(v, bp, 10000) : -floorMulDiv(v, -bp, 10000)));
const swing = (st, ta, tb, amp) => Math.round((draw(st, ta) + draw(st, tb) - 1) * amp);
/** The dollar in agorot for one cent (ppm) in month m ≥ 0: pulled back to the middle, following part of the euro's noise of the month, plus its own. Never reads the state of the life. */
export function usdAt(st, m) {
  const R = X().rate, E = MARKET.eur, id = String(st.seed >>> 0); let arr = CACHE.get(id);
  if (!arr) { arr = [R.start]; CACHE.set(id, arr); if (CACHE.size > 64) CACHE.delete(CACHE.keys().next().value); }
  for (let i = arr.length; i <= m; i++) {
    const r = arr[i - 1], eurSw = swing(st, 'mkt:eur:a:' + i, 'mkt:eur:b:' + i, E.noiseBp), own = swing(st, 'fr:usd:a:' + i, 'fr:usd:b:' + i, R.noiseBp), pull = Math.round((R.mid - r) * R.pullBp / R.mid);
    arr.push(Math.min(R.max, Math.max(R.min, signed(r, pull + Math.round(eurSw * R.eurBp / 10000) + own))));
  }
  return arr[Math.max(0, m)];
}
/** The peg: dollars (cents) → dirhams (fils), always the same ratio (3.6725). */
export const pegAed = (usdCents) => floorMulDiv(usdCents, X().rate.pegBp, 10000);
export const pegUsd = (fils) => floorMulDiv(fils, 10000, X().rate.pegBp);
/** The dirham in agorot for one fils (ppm) in month m: the dollar's rate divided by the peg. */
export const aedAt = (st, m) => floorMulDiv(usdAt(st, m), 10000, X().rate.pegBp);
export const spot = (st) => aedAt(st, st.month);
const inLocal = (fils, st) => toLocal(fils, spot(st)), cost = (fils, st) => ceilMulDiv(fils, spot(st), 1000000);

/* ------------------------------------------------------------------ the record */
const blank = (st) => ({ b: st.world.opened[14], n: 1, nextM: st.month, on: 1, onM: st.month, k: 0, chain: false, hn: 0, best: 0, altBest: 0, pl: 0, paidM: -9, chk: 0, hist: [], aud: { pass: 0, fail: 0 }, inc: 0 });
export function start(st) { if (!opened(st) || !st.world || st.world.fr) return false; st.world.fr = blank(st); remember(st, 'ae', null, 'fr-open', { b: st.world.fr.b }); return true; }
const W = (st) => { if (!st.world.fr) st.world.fr = blank(st); return st.world.fr; };
const hist = (st, w, tag, n) => { w.hist.push([st.month, tag, n | 0]); if (w.hist.length > 24) w.hist.shift(); };
const chain = (st, w) => { if (!w.chain && (live(st, 'franchise').length || live(st, 'franchisee').length || list(st, 'franchise').some((c) => c.fr.fin && c.fr.fin.rem > 0))) { w.chain = schedule(st, { id: 'fr:' + (w.k + 1), due: st.clock.day + MD, kind: ITEM.month, data: { k: w.k + 1 } }, { late: true }).ok !== false; } };
const hashN = (st, tag) => (hashStr(st.seed + ':fr:' + tag) >>> 0);
const step = (h, [lo, hi, s]) => lo + s * ((h >>> 0) % ((hi - lo) / s + 1));

/* ------------------------------------------------------------------ what the brand owner offers (a pure function of the seed and the offer's number) */
export function offerOf(st, n) {
  const C = X().offer, h = hashN(st, 'offer:' + n);
  return { n, concept: CONCEPTS[(n - 1) % CONCEPTS.length], entryBp: step(h >>> 3, C.entry), royBp: step(h >>> 9, C.roy), levyBp: step(h >>> 15, C.levy), term: C.terms[(h >>> 21) % C.terms.length] };
}
export function currentOffer(st) { const w = stateOf(st); if (!w || !opened(st) || w.n > X().offer.max || st.month < w.nextM) return null; return offerOf(st, w.n); }
const fixOf = (st, size) => pctBp(unitOf(st), X().size.mul[size]);

/* ------------------------------------------------------------------ buying a franchise */
/** The numbers of signing offer `n` as a unit of `size` with a territory clause `terr` ('prot' | 'open') and the owner's financing or not. */
export function quote(st, n, size, terr, fin) {
  const C = X(), w = stateOf(st), o = w && n === w.n ? currentOffer(st) : null;
  if (!w || !opened(st)) return { ok: false, reason: 'closed', text: 'עוד אין הצעה של בעל מותג.' };
  if (!o) return { ok: false, reason: 'no-offer', text: 'אין הצעה כזאת עכשיו.' };
  if (!C.size.mul[size] || !['prot', 'open'].includes(terr)) return { ok: false, reason: 'bad-spec', text: 'אי אפשר לחשב הצעה בלי גודל וסעיף שטח.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא חותמים על התחייבות חדשה.' };
  if (live(st, 'franchise').length) return { ok: false, reason: 'busy', text: 'יש כבר זיכיון פעיל. אחד בכל פעם.' };
  const U = unitOf(st), m = C.size.mul[size], entry = pctBp(pctBp(U, pctBp(o.entryBp, m)), 10000 + (terr === 'prot' ? C.offer.protBp : 0)), fitout = pctBp(pctBp(U, C.offer.fitout), m), base = entry + fitout, fee = feeBp(base, C.rate.spreadBp), total = base + fee;
  const down = fin ? pctBp(total, C.fin.downBp) : total, rest = total - down, prem = fin ? pctBp(rest, C.fin.premBp) : 0, owe = rest + prem, ipay = fin ? Math.ceil(owe / C.fin.months) : 0;
  const T = pctBp(pctBp(U, C.size.T), m), penalty = pctBp(T, o.royBp) * C.offer.penaltyMonths;
  if (down > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לתשלום הראשון.' };
  return { ok: true, n, size, terr, fin: !!fin, concept: o.concept, entry, fitout, fee, total, down, owe, prem, inst: { n: fin ? C.fin.months : 0, pay: ipay, total: owe }, royBp: o.royBp, levyBp: o.levyBp, term: o.term, T, ramp: C.size.ramp, every: C.aud.every, fine: pctBp(U, C.aud.fine), penalty, rate: spot(st), spreadBp: C.rate.spreadBp, U };
}
export const signSheet = (st, n, size, terr, fin) => { const q = quote(st, n, size, terr, fin); return q.ok ? signLines(q) : null; };
export function sign(st, n, size, terr, fin) {
  const q = quote(st, n, size, terr, fin), w = stateOf(st);
  if (!q.ok) return w && n < w.n ? { ok: true, repeat: true } : q;
  const C = X(), tag = 'fr:' + n + ':' + size + terr[0] + (fin ? 'f' : 'n'), r = K.propose(st, { tag, kind: 'franchise', party: 'franchisor', dir: 'pay', label: q.concept.name, exitPenalty: q.penalty });
  if (!r.ok) return { ok: false, reason: r.reason, text: 'אי אפשר לפתוח את ההסכם עכשיו.' };
  const c = st.contracts.find((x) => x.id === r.proposal.id), cf = K.confirm(st, c.id);
  if (!cf.ok) { K.decline(st, c.id); return { ok: false, reason: cf.reason, text: 'אי אפשר לפתוח את ההסכם עכשיו.' }; }
  const o = offerOf(st, n), h = hashN(st, 'terr:' + c.id), rate = spot(st), m = C.size.mul[size], T = toForeign(q.T, rate);
  const hit = terr === 'open' && (h % 10000) < C.offer.terr.hitBp ? C.offer.terr.from + ((h >>> 14) % (C.offer.terr.to - C.offer.terr.from + 1)) : null;
  const f = c.fr = { n, concept: o.concept.name, size, terr, T, run: toForeign(pctBp(pctBp(q.U, C.size.run), m), rate), up: { full: toForeign(pctBp(pctBp(q.U, C.size.up.full), m), rate), lean: toForeign(pctBp(pctBp(q.U, C.size.up.lean), m), rate) },
    entry: q.entry, U0: q.U, cpi0: st.macro.cpiPpm, rate0: rate, royBp: o.royBp, levyBp: o.levyBp, term: o.term, term0: o.term, k: 0, std: 'full', stdH: '', fails: 0, reaudit: null, aud: [], missed: 0, run0: 0, hitK: hit, ren: null, renewed: 0, fin: q.fin ? { rem: q.owe, pay: q.inst.pay } : null, fxn: 0, pl: 0, last: null, since: st.month, fine: q.fine };
  const L = (line) => key(st, c, 0, line), memo = 'זיכיון — ' + q.concept.name;
  post(st, L('open'), 'franchise-fee', memo + ' — דמי כניסה והתאמה', [['X:fr:entry', q.entry], ['X:fr:fit', q.fitout], ['X:fr:fee', q.fee], ['X:fr:fin', q.prem], ['A:cash', -q.down], ['L:fr:fin', -q.owe]]);
  st.household.cash -= q.down; w.pl -= q.entry + q.fitout + q.fee + q.prem; f.pl -= q.entry + q.fitout + q.fee + q.prem;
  w.n += 1; w.nextM = st.month + C.offer.gap; w.hn += 1; hist(st, w, 'sign', q.total); note(st, 'fr-sign', c.id); remember(st, 'ae', c.id, 'fr-sign', { n }); chain(st, w);
  return { ok: true, id: c.id, total: q.total };
}
/** Leave this offer for the next (nothing is charged). */
export function skip(st, n) { const w = W(st); if (w.n !== n) return { ok: true, repeat: true }; w.n += 1; w.nextM = st.month + X().offer.gap; w.hn += 1; return { ok: true }; }

const unitOfC = (st) => { const c = live(st, 'franchise')[0] || null; return c; };
export function setStd(st, mode) {
  const c = unitOfC(st); if (!c || !['full', 'lean'].includes(mode)) return { ok: false, reason: 'no-unit', text: 'אין יחידה פעילה.' };
  if (c.fr.std === mode) return { ok: true, repeat: true }; c.fr.std = mode; W(st).hn += 1; return { ok: true };
}
export function stdQuote(st, mode) {
  const c = unitOfC(st); if (!c || !['full', 'lean'].includes(mode)) return { ok: false, reason: 'no-unit', text: 'אין יחידה פעילה.' };
  const f = c.fr, up = (m) => cost(f.up[m], st); return { ok: true, mode, cost: up('full'), save: up('full') - up('lean'), window: 6 };
}
export const stdSheet = (st, mode) => { const q = stdQuote(st, mode); return q.ok ? stdLines(q) : null; };
/* the renewal */
export function renewQuote(st) {
  const c = unitOfC(st), f = c && c.fr; if (!f || !f.ren || f.ren.ok !== null) return { ok: false, reason: 'no-renewal', text: 'עוד אין הצעת חידוש.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא חותמים על התחייבות חדשה.' };
  if (f.ren.fee > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לדמי החידוש.' };
  return { ok: true, term: f.term0, fee: f.ren.fee, royBp: f.ren.royBp, oldBp: f.royBp };
}
export const renewSheet = (st) => { const q = renewQuote(st); return q.ok ? renewLines(q) : null; };
export function renew(st) {
  const q = renewQuote(st); if (!q.ok) return q.reason === 'no-renewal' && unitOfC(st) && unitOfC(st).fr.renewed > 0 && !unitOfC(st).fr.ren ? { ok: true, repeat: true } : q;
  const c = unitOfC(st), f = c.fr, w = W(st);
  pay(st, key(st, c, f.k, 'renew'), 'franchise-fee', 'זיכיון — דמי חידוש', 'X:fr:renew', q.fee); f.pl -= q.fee; w.pl -= q.fee;
  f.term += f.term0; f.royBp = q.royBp; f.ren = null; f.renewed += 1; w.hn += 1; hist(st, w, 'renew', q.fee); return { ok: true, fee: q.fee };
}
export function leaveQuote(st) {
  const c = unitOfC(st); if (!c) return { ok: false, reason: 'no-unit', text: 'אין יחידה פעילה.' };
  return { ok: true, penalty: c.terms.exitPenalty, owed: c.fr.fin ? c.fr.fin.rem : 0 };
}
export const leaveSheet = (st) => { const q = leaveQuote(st); return q.ok ? leaveLines(q) : null; };
export function leave(st) {
  const c = unitOfC(st); if (!c) return { ok: true, repeat: true };
  const r = K.end(st, c.id, 'exit', { immediate: true }); if (!r.ok) return r; const w = W(st); w.pl -= c.terms.exitPenalty; c.fr.pl -= c.terms.exitPenalty; c.fr.run0 = 0; w.hn += 1; hist(st, w, 'leave', c.terms.exitPenalty); return { ok: true };
}

/* ------------------------------------------------------------------ one month of a unit */
function amounts(st, c, f, k) {
  const C = X(), idx = (x) => mulDiv(x, st.macro.cpiPpm, f.cpi0), reg = ECON.v5.bizDemandBp[st.macro.regime] || 10000;
  const season = 10000 + Math.round((draw(st, 'fr:s:' + c.id + ':' + k) * 2 - 1) * C.size.seasonBp), ramp = k <= C.size.ramp.length ? C.size.ramp[k - 1] : 10000, terr = f.hitK != null && k >= f.hitK ? 10000 - C.offer.terr.cutBp : 10000;
  const T = pctBp(pctBp(pctBp(pctBp(idx(f.T), reg), season), ramp), terr), goods = pegAed(pegUsd(pctBp(T, C.size.goodsBp)));
  return { T, goods, run: idx(f.run), up: idx(f.up[f.std]), roy: pctBp(T, f.royBp), levy: pctBp(T, f.levyBp), dem: pctBp(pctBp(reg, season), terr) };
}
function failBp(f) { const A = X().aud, win = (f.stdH + 'llllll').slice(0, 6), full = [...win].filter((x) => x === 'f').length; return A.full + floorMulDiv(A.lean - A.full, 6 - full, 6); }
function auditUnit(st, w, c, f, k) {
  const A = X().aud, bad = draw(st, 'fr:aud:' + c.id + ':' + k) * 10000 < failBp(f);
  f.aud.push([k, bad ? 0 : 1]); if (f.aud.length > 12) f.aud.shift();
  if (!bad) { f.fails = 0; w.aud.pass += 1; note(st, 'fr-audit', 'ok'); return; }
  const fine = f.fine; f.fails += 1; w.aud.fail += 1; f.run0 = 0; f.reaudit = k + A.again; note(st, 'fr-audit', 'fail');
  pay(st, key(st, c, k, 'fine'), 'franchise-fine', 'זיכיון — קנס ביקורת סטנדרטים', 'X:fr:fine', fine); f.pl -= fine; w.pl -= fine; hist(st, w, 'fine', fine);
  if (f.fails >= 2) { K.end(st, c.id, 'party'); hist(st, w, 'cut', 0); f.run0 = 0; }
}
function stepUnit(st, w, c) {
  const f = c.fr, C = X(); if (c.status === 'active') {
    const k = ++f.k, a = amounts(st, c, f, k), memo = 'זיכיון — ' + f.concept, K0 = (l) => key(st, c, k, l), r = spot(st);
    const sales = toLocal(a.T, r), parts = [['goods', a.goods, 'X:fr:goods', 'סחורה מספקי המותג'], ['run', a.run, 'X:fr:run', 'שכירות ושכר'], ['std', a.up, 'X:fr:std', 'עמידה בסטנדרטים'], ['roy', a.roy, 'X:fr:royalty', 'תמלוגים'], ['levy', a.levy, 'X:fr:levy', 'מס שיווק']];
    post(st, K0('sales'), 'franchise', memo + ' — מחזור', [['A:cash', sales], ['I:fr:sales', -sales]]); st.household.cash += sales;
    let spend = 0, royUnpaid = 0;
    for (const [id, v, acct, label] of parts) { const amt = ceilMulDiv(v, r, 1000000); spend += amt; const p = pay(st, K0(id), id === 'roy' || id === 'levy' ? 'franchise-royalty' : 'franchise', memo + ' — ' + label, acct, amt); if (id === 'roy') royUnpaid = p.unpaid; }
    const profit = sales - spend, tax = profit > 0 ? taxOn(profit) : 0, fee = profit - tax > 0 ? feeBp(profit - tax, C.rate.spreadBp) : 0;
    if (tax > 0) pay(st, K0('tax'), 'franchise', memo + ' — מס', 'X:fr:tax', tax); if (fee > 0) pay(st, K0('spread'), 'franchise', memo + ' — עמלת המרה', 'X:fr:fee', fee);
    const net = profit - tax - fee; f.pl += net; w.pl += net; f.last = { m: st.month, net, sales }; w.paidM = st.month;
    f.stdH = (f.stdH + (f.std === 'full' ? 'f' : 'l')).slice(-6);
    if (royUnpaid > 0) { f.missed += 1; f.run0 = 0; } else { f.missed = 0; f.run0 += 1; if (f.run0 > w.best) w.best = f.run0; }
    if (f.fin && f.fin.rem > 0) { const due = Math.min(f.fin.pay, f.fin.rem); pay(st, K0('fin'), 'franchise-fin', memo + ' — תשלום מימון', 'L:fr:fin', due); f.fin.rem -= due; }
    if (k % C.aud.every === 0 || k === f.reaudit) { if (k === f.reaudit) f.reaudit = null; auditUnit(st, w, c, f, k); }
    if (c.status === 'active' && f.missed >= C.lic.breach) { K.end(st, c.id, 'exit', { immediate: true }); w.pl -= c.terms.exitPenalty; f.pl -= c.terms.exitPenalty; f.run0 = 0; hist(st, w, 'cut', 1); }
    if (c.status === 'active' && !f.ren && k >= f.term - C.renew.ask && k < f.term) f.ren = { ok: null, royBp: f.royBp + C.renew.royUp, fee: pctBp(f.entry, C.renew.feeBp) };
    if (c.status === 'active' && k >= f.term) { K.end(st, c.id, 'expiry'); hist(st, w, 'expiry', 0); }
  } else if (f.fin && f.fin.rem > 0) { const due = Math.min(f.fin.pay, f.fin.rem); pay(st, key(st, c, 'x' + (++f.fxn), 'fin'), 'franchise-fin', 'זיכיון — תשלום מימון', 'L:fr:fin', due); f.fin.rem -= due; }
}

/* ------------------------------------------------------------------ giving the concept to an operator abroad */
export function opOf(st, n) {
  const C = X().lic, h = hashN(st, 'op:' + n) % 10000, q = h < C.mixBp[0] ? 0 : h < C.mixBp[0] + C.mixBp[1] ? 1 : 2; return { n, q };
}
export function currentOp(st) { const w = stateOf(st); if (!w || !opened(st) || w.on > X().offer.max || st.month < w.onM) return null; return opOf(st, w.on); }
export function licQuote(st, size) {
  const C = X(), w = stateOf(st), o = currentOp(st), biz = activeBusiness(st);
  if (!w || !opened(st)) return { ok: false, reason: 'closed', text: 'עוד אין מפעיל.' };
  if (!o) return { ok: false, reason: 'no-offer', text: 'אין מפעיל שמבקש עכשיו.' };
  if (!C.lic.mul[size]) return { ok: false, reason: 'bad-spec', text: 'אי אפשר לחשב בלי גודל.' };
  if (!biz) return { ok: false, reason: 'no-business', text: 'רעיון אפשר לתת רק לעסק שקיים: אין עסק פעיל.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא חותמים על התחייבות חדשה.' };
  if (live(st, 'franchisee').length) return { ok: false, reason: 'busy', text: 'יש כבר מפעיל פעיל. אחד בכל פעם.' };
  const U = unitOf(st), m = C.lic.mul[size], entry = pctBp(pctBp(U, C.lic.entry), m), fee = feeBp(entry, C.rate.spreadBp), setup = pctBp(U, C.lic.setup) + pctBp(U, C.lic.train), T = pctBp(pctBp(U, C.size.T), m);
  if (setup > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף להכנת ההסכם ולהדרכה.' };
  return { ok: true, size, n: o.n, q: o.q, known: w.chk === w.on, biz: biz.name || 'העסק', entry, fee, setup, support: pctBp(U, C.lic.support), royBp: C.lic.roy, term: C.lic.term, T, chk: pctBp(U, C.lic.chk), inc: pctBp(U, C.lic.inc), aud: pctBp(U, C.lic.aud), U, bizId: biz.id };
}
export const licSheet = (st, size) => { const q = licQuote(st, size); return q.ok ? licLines(q) : null; };
export function licCheckQuote(st) {
  const w = stateOf(st), o = currentOp(st); if (!w || !o) return { ok: false, reason: 'no-offer', text: 'אין מפעיל שמבקש עכשיו.' };
  if (w.chk === w.on) return { ok: false, reason: 'done', text: 'ההפניות כבר נבדקו.' };
  const chk = pctBp(unitOf(st), X().lic.chk); if (chk > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לבדיקה.' };
  return { ok: true, chk };
}
export const licCheckSheet = (st) => { const q = licCheckQuote(st); return q.ok ? licCheckLines(q) : null; };
export function licCheck(st) {
  const q = licCheckQuote(st); if (!q.ok) return q.reason === 'done' ? { ok: true, repeat: true } : q; const w = W(st);
  pay(st, wkey(st, w, 'chk'), 'franchise-lic', 'זיכיון שניתן — בדיקת הפניות', 'X:fr:cost', q.chk); w.pl -= q.chk; w.chk = w.on; w.hn += 1; return { ok: true, chk: q.chk };
}
export function licSign(st, size) {
  const q = licQuote(st, size); if (!q.ok) return q; const C = X(), w = W(st), biz = activeBusiness(st);
  const r = K.propose(st, { tag: 'fe:' + q.n + ':' + size, kind: 'franchisee', party: 'franchisee', dir: 'receive', label: biz.name || 'העסק', asset: biz.id });
  if (!r.ok) return { ok: false, reason: r.reason, text: 'אי אפשר לפתוח את ההסכם עכשיו.' };
  const c = st.contracts.find((x) => x.id === r.proposal.id), cf = K.confirm(st, c.id);
  if (!cf.ok) { K.decline(st, c.id); return { ok: false, reason: cf.reason, text: 'אי אפשר לפתוח את ההסכם עכשיו.' }; }
  const rate = spot(st), f = c.fe = { n: q.n, q: q.q, size, T: toForeign(q.T, rate), entry: q.entry - q.fee, entry0: q.entry, setup: q.setup, support: q.support, royBp: q.royBp, term: q.term, k: 0, late: 0, owed: 0, run0: 0, fix: null, audK: -99, found: 0, inc: 0, pl: 0, last: null, since: st.month, U0: q.U, cpi0: st.macro.cpiPpm, known: q.known, lost: 0 };
  post(st, key(st, c, 0, 'open'), 'franchise-lic', 'זיכיון שניתן — דמי כניסה', [['A:cash', q.entry - q.fee], ['X:fr:fee', q.fee], ['I:fr:roy', -q.entry]]); st.household.cash += q.entry - q.fee;
  pay(st, key(st, c, 0, 'setup'), 'franchise-lic', 'זיכיון שניתן — הסכם והדרכה', 'X:fr:cost', q.setup);
  const net = q.entry - q.fee - q.setup; f.pl += net; w.pl += net; w.on += 1; w.onM = st.month + C.offer.gap; w.hn += 1; hist(st, w, 'lic', q.entry); note(st, 'fr-lic', c.id); remember(st, 'ae', c.id, 'fr-lic', { n: q.n }); chain(st, w);
  return { ok: true, id: c.id };
}
export function licSkip(st) { const w = W(st), o = currentOp(st); if (!o) return { ok: true, repeat: true }; w.on += 1; w.onM = st.month + X().offer.gap; w.hn += 1; return { ok: true }; }
const feOf = (st) => live(st, 'franchisee')[0] || null;
export function licAuditQuote(st) {
  const c = feOf(st); if (!c) return { ok: false, reason: 'no-op', text: 'אין מפעיל פעיל.' }; const C = X().lic;
  if (c.fe.k - c.fe.audK < X().aud.every) return { ok: false, reason: 'soon', text: 'ביקורת אחת בחצי שנה.' };
  const cost2 = pctBp(c.fe.U0, C.aud); if (cost2 > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לביקורת.' };
  return { ok: true, cost: cost2, fine: pctBp(c.fe.U0, C.fine), fix: C.fix };
}
export const licAuditSheet = (st) => { const q = licAuditQuote(st); return q.ok ? licAuditLines(q) : null; };
export function licAudit(st) {
  const q = licAuditQuote(st); if (!q.ok) return q; const c = feOf(st), f = c.fe, w = W(st), C = X().lic;
  pay(st, key(st, c, f.k, 'audit'), 'franchise-lic', 'זיכיון שניתן — ביקורת על המפעיל', 'X:fr:cost', q.cost); f.pl -= q.cost; w.pl -= q.cost; f.audK = f.k; f.fix = f.k + C.fix;
  if (f.q === 2) { f.found += 1; post(st, key(st, c, f.k, 'finei'), 'franchise-lic', 'זיכיון שניתן — קנס מהמפעיל', [['A:cash', q.fine], ['I:fr:roy', -q.fine]]); st.household.cash += q.fine; f.pl += q.fine; w.pl += q.fine; }
  w.hn += 1; hist(st, w, 'op-audit', f.found); return { ok: true, found: f.q === 2 };
}
export function licEndQuote(st) {
  const c = feOf(st); if (!c) return { ok: false, reason: 'no-op', text: 'אין מפעיל פעיל.' }; const f = c.fe, cause = f.found > 0 || f.late >= 2 || f.inc >= 2, left = Math.max(0, f.term - f.k);
  const refund = cause ? 0 : floorMulDiv(f.entry0, left, f.term);
  if (refund > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף להחזר.' };
  return { ok: true, cause, refund };
}
export const licEndSheet = (st) => { const q = licEndQuote(st); return q.ok ? licEndLines(q) : null; };
export function licEnd(st) {
  const c = feOf(st); if (!c) return { ok: true, repeat: true }; const q = licEndQuote(st); if (!q.ok) return q; const f = c.fe, w = W(st);
  if (q.refund > 0) { pay(st, key(st, c, f.k, 'refund'), 'franchise-lic', 'זיכיון שניתן — החזר חלקי של דמי הכניסה', 'X:fr:refund', q.refund); f.pl -= q.refund; w.pl -= q.refund; }
  K.end(st, c.id, q.cause ? 'party' : 'exit', { immediate: true }); w.hn += 1; hist(st, w, 'lic-end', q.refund); return { ok: true, refund: q.refund };
}
function stepFe(st, w, c) {
  const f = c.fe, C = X(), L = C.lic; if (c.status !== 'active') return;
  const k = ++f.k, idx = (x) => mulDiv(x, st.macro.cpiPpm, f.cpi0), reg = ECON.v5.bizDemandBp[st.macro.regime] || 10000, season = 10000 + Math.round((draw(st, 'fr:s:' + c.id + ':' + k) * 2 - 1) * C.size.seasonBp), ramp = k <= C.size.ramp.length ? C.size.ramp[k - 1] : 10000;
  const T = pctBp(pctBp(pctBp(idx(f.T), reg), season), ramp), roy = toLocal(pctBp(T, f.royBp), spot(st)), fixing = f.fix != null && k <= f.fix, third = (bp) => (fixing ? Math.floor(bp / 3) : bp), memo = 'זיכיון שניתן — ' + (c.label || 'העסק');
  const late = draw(st, 'fr:late:' + c.id + ':' + k) * 10000 < third(L.lateBp[f.q]), inc = draw(st, 'fr:inc:' + c.id + ':' + k) * 10000 < third(L.incBp[f.q]);
  const sup = pctBp(f.U0, f.support); pay(st, key(st, c, k, 'sup'), 'franchise-lic', memo + ' — תמיכה במפעיל', 'X:fr:cost', sup); let net = -sup;
  if (late) { f.owed += roy; f.late += 1; f.run0 = 0; hist(st, w, 'late', roy); }
  else {
    const got = roy + f.owed, fee = feeBp(got, C.rate.spreadBp), tax = taxOn(Math.max(0, got - fee - sup)), cash = got - fee;
    post(st, key(st, c, k, 'roy'), 'franchise-lic', memo + ' — תמלוגים', [['A:cash', cash], ['X:fr:fee', fee], ['I:fr:roy', -got]]); st.household.cash += cash;
    if (tax > 0) pay(st, key(st, c, k, 'tax'), 'franchise-lic', memo + ' — מס', 'X:fr:tax', tax);
    net += cash - tax; f.owed = 0; f.late = 0; f.run0 += 1; if (f.run0 > w.altBest) w.altBest = f.run0; w.paidM = st.month;
  }
  if (inc) { const v = pctBp(f.U0, L.inc); pay(st, key(st, c, k, 'inc'), 'franchise-lic', memo + ' — תיקון תקרית במותג', 'X:fr:cost', v); net -= v; f.inc += 1; w.inc += 1; note(st, 'fr-incident', c.id); }
  f.pl += net; w.pl += net; f.last = { m: st.month, net, late };
  if (c.status === 'active' && f.late >= L.breach) { f.lost = f.owed; f.owed = 0; K.end(st, c.id, 'party'); hist(st, w, 'op-default', f.lost); }
  else if (c.status === 'active' && k >= f.term) { K.end(st, c.id, 'expiry'); hist(st, w, 'expiry', 1); }
}

/* ------------------------------------------------------------------ the months (one clock chain for both sides) */
function onMonth(st, it) {
  const w = stateOf(st), k = it.data.k; if (!w || k !== w.k + 1) return { text: null };
  w.k = k; w.chain = false;
  for (const c of list(st, 'franchise')) stepUnit(st, w, c);
  for (const c of list(st, 'franchisee')) stepFe(st, w, c);
  w.hist = w.hist.slice(-24);
  if (live(st, 'franchise').length || live(st, 'franchisee').length || list(st, 'franchise').some((c) => c.fr.fin && c.fr.fin.rem > 0)) { w.chain = true; schedule(st, { id: 'fr:' + (k + 1), due: it.due + MD, kind: ITEM.month, data: { k: k + 1 } }, { late: true }); }
  return { text: null };
}
export const handlers = Object.freeze({ [ITEM.month]: onMonth });

/* ------------------------------------------------------------------ what the goals and the screens read */
/** The lesson: twelve months in a row under an agreement with every audit passed and the royalty paid — or an operator who paid the royalty on time twelve months in a row. */
export const lessonRun = (st) => { const w = stateOf(st); return w ? Math.max(w.best, w.altBest) : 0; };
export const lessonDone = (st) => lessonRun(st) >= X().goal.months;
/** Months of the chapter's own clock with a unit or an operator running. */
export const months = (st) => { const w = stateOf(st); return w ? w.k : 0; };
export const unitRun = (st) => { const w = stateOf(st); return w ? w.best : 0; };
/** Money from either side reached the account this month or the month before (a source of income). */
export const monthPaid = (st) => { const w = stateOf(st); return !!w && w.paidM >= st.month - 1; };
/** The result of everything of the chapter so far, after every fee, fine, levy, spread, tax and penalty. */
export const result = (st) => { const w = stateOf(st); return w ? w.pl : 0; };
/** What the franchise adds to what the lender counts as income: the last month's net of the unit, and of the royalties (a lender looks at income that has been earned, like the shop's). */
export function incomeFor(st) { let x = 0; for (const c of live(st, 'franchise')) if (c.fr.last && c.fr.last.net > 0) x += c.fr.last.net; for (const c of live(st, 'franchisee')) if (c.fe.last && c.fe.last.net > 0) x += c.fe.last.net; return x; }
/** What is still owed to the brand owner for the entry fee (a debt that is not a bank loan). */
export const owedFin = (st) => list(st, 'franchise').reduce((s, c) => s + (c.fr.fin ? c.fr.fin.rem : 0), 0);
export const net = (st) => -owedFin(st);
export const bookNet = net;
export function view(st) {
  const C = X(), w = stateOf(st); if (!w) return { on: false };
  const units = list(st, 'franchise'), ops = list(st, 'franchisee'), u = units.find((c) => c.status === 'active') || null, o = ops.find((c) => c.status === 'active') || null, r = spot(st), offer = currentOffer(st), op = currentOp(st), biz = activeBusiness(st);
  const var1 = (size, terr, fin) => { const q = quote(st, offer ? offer.n : 0, size, terr, fin); return { size, terr, fin, can: q.ok, why: q.ok ? null : q.text, lines: q.ok ? signLines(q) : [], total: q.ok ? q.total : 0, down: q.ok ? q.down : 0 }; };
  const unit = u ? { id: u.id, name: u.fr.concept, size: u.fr.size, terr: u.fr.terr, k: u.fr.k, term: u.fr.term, std: u.fr.std, royBp: u.fr.royBp, levyBp: u.fr.levyBp, run: u.fr.run0, fails: u.fr.fails, aud: u.fr.aud.slice(), hit: u.fr.hitK != null && u.fr.k >= u.fr.hitK, last: u.fr.last, ren: u.fr.ren && u.fr.ren.ok === null ? { royBp: u.fr.ren.royBp, fee: u.fr.ren.fee, lines: renewSheet(st) || [] } : null, fin: u.fr.fin ? u.fr.fin.rem : 0, pl: u.fr.pl,
    stdQ: { full: stdSheet(st, 'full') || [], lean: stdSheet(st, 'lean') || [] }, leave: leaveSheet(st) || [], missed: u.fr.missed } : null;
  const oper = o ? { id: o.id, name: o.label || 'העסק', size: o.fe.size, k: o.fe.k, term: o.fe.term, late: o.fe.late, owed: o.fe.owed, run: o.fe.run0, found: o.fe.found, inc: o.fe.inc, known: o.fe.known, hint: o.fe.known ? OP_HINT[o.fe.q] : null, fixing: o.fe.fix != null && o.fe.k <= o.fe.fix, last: o.fe.last, pl: o.fe.pl, audit: licAuditSheet(st) || [], audWhy: licAuditQuote(st).ok ? null : licAuditQuote(st).text, end: licEndSheet(st) || [] } : null;
  const phase = u && o ? 'both' : u ? 'unit' : o ? 'lic' : 'none';
  return { on: true, phase, phaseText: PHASE[phase], rate: r, rateText: rateText(r), peg: '3.67', hist: [1, 2, 3, 4, 5, 6].map((i) => aedAt(st, Math.max(0, st.month - 6 + i))), moved: Math.round((r - aedAt(st, Math.max(0, st.month - 2))) * 10000 / aedAt(st, Math.max(0, st.month - 2))),
    offer: offer ? { n: offer.n, name: offer.concept.name, up: offer.concept.up, royBp: offer.royBp, levyBp: offer.levyBp, term: offer.term, variants: u ? [] : ['a', 'b'].flatMap((s) => ['prot', 'open'].flatMap((t) => [var1(s, t, false), var1(s, t, true)])) } : null,
    op: op && !o ? { n: op.n, hint: w.chk === w.on ? OP_HINT[op.q] : null, checked: w.chk === w.on, checkWhy: licCheckQuote(st).ok ? null : licCheckQuote(st).text, checkLines: licCheckSheet(st) || [], variants: ['a', 'b'].map((s) => { const q = licQuote(st, s); return { size: s, can: q.ok, why: q.ok ? null : q.text, lines: q.ok ? licLines(q) : [] }; }), hasBiz: !!biz } : null,
    unit, oper, count: { run: w.best, alt: w.altBest, need: C.goal.months, pass: w.aud.pass, fail: w.aud.fail, inc: w.inc }, result: w.pl, owed: owedFin(st) };
}
export function frProblems(st) {
  const p = [], bad = (m) => p.push('franchise ' + m), w = st.world && st.world.fr; if (w === undefined || w === null) return p;
  for (const k of ['n', 'on', 'k', 'hn', 'best', 'altBest', 'inc']) if (!isInt(w[k]) || w[k] < 0) bad(k);
  if (!isInt(w.pl)) bad('pl'); if (w.best > 0 && w.best > 600) bad('best');
  let owe = 0;
  for (const c of Array.isArray(st.contracts) ? st.contracts : []) {
    if (!c || typeof c !== 'object') continue;
    if (c.kind === 'franchise' && c.fr !== undefined) {
      const f = c.fr, b = (m) => bad(c.id + ' ' + m); if (!f || typeof f !== 'object') { b('record'); continue; }
      for (const k of ['T', 'run', 'entry', 'U0', 'cpi0', 'rate0', 'term', 'term0', 'k', 'fails', 'missed', 'run0', 'renewed']) if (!isInt(f[k]) || f[k] < 0) b(k);
      if (!['a', 'b'].includes(f.size) || !['prot', 'open'].includes(f.terr) || !['full', 'lean'].includes(f.std)) b('settings');
      if (f.fin && (!isInt(f.fin.rem) || f.fin.rem < 0 || !isInt(f.fin.pay))) b('fin'); if (f.fin) owe += f.fin.rem;
      if (c.status === 'active' && f.k > f.term) b('past the term');
    } else if (c.kind === 'franchisee' && c.fe !== undefined) {
      const f = c.fe, b = (m) => bad(c.id + ' ' + m); if (!f || typeof f !== 'object') { b('record'); continue; }
      for (const k of ['T', 'entry', 'term', 'k', 'late', 'owed', 'run0', 'found', 'inc', 'U0', 'cpi0']) if (!isInt(f[k]) || f[k] < 0) b(k);
      if (![0, 1, 2].includes(f.q) || !['a', 'b'].includes(f.size)) b('settings');
    }
  }
  if (st.ledger && st.ledger.bal && -balance(st, 'L:fr:fin') !== owe) bad('ledger debt');
  return p;
}
