// מסלול חיים — CHAPTER 18: QUALITY (08-CHAPTERS-4-9 §0 G1–G12, rules ≥ 6). Pure: state in, state mutated; no DOM, no wall clock, no random stream (G7: every uncertain thing is a hash of the seed and a tag).
//   The player opens a trade line from Japan (goods bought in yen, sold at home) and chooses how to buy:
//   · SPOT — cheap suppliers by opportunity: the lowest price, but a share of the goods reaches customers defective (a hashed wobble and, now and then, a bad batch) and a delivery is sometimes late (a stock-out loses sales).
//   · LONG-TERM — one supplier on a contract of `term` months: a higher price, far fewer defects (the supplier credits most of the defective goods), no late deliveries, a commitment to a minimum volume every month (a month below it pays a share of the shortfall), a guarantee held in yen (returned at the end at that day's rate)
//     and a fee for leaving early. The first months of a contract are worse (onboarding): nothing is bought by switching.
//   · REPUTATION — the business's score (0..10000): it rises slowly while the defects that reach customers stay low and falls faster when they do not; it moves the price that can be asked (±) and the demand (±). Only goods that reached customers move it, so no switch, signature or toggle can farm it.
//   · QUALITY CONTROL — an investment (once, then yearly): after `lag` clean months the defects reaching customers fall by a share; stopping loses the effect at once, never refunds, and a restart pays the first payment again.
//   · THE YEN — a hashed monthly path of the yen from the seed, starting at the month the chapter opens (reload-safe); every purchase and the guarantee are in yen, converted with a spread. The guarantee is a currency position (the currency book; an arrangement counts it at a haircut).
//   Nothing here can make money by itself: every conversion pays the spread, the setup never comes back, a fee is paid on every signing, a leave costs a penalty, stopping the investment refunds nothing. Everything is a ledger entry with a key
//   m<month>:ql:<k>:<line> (A:q:adv; I:q:sales, I:q:fxres; X:q:goods / fee / return / warr / pen / run / tax / inv / setup / fxres).
import { post, balance } from '../ledger.js';
import { schedule } from '../clock.js';
import { ECON, rulesOf } from '../content/economy.js';
import { CAL } from '../content/calendar.js';
import { pctBp, mulDiv } from '../money.js';
import { hashStr } from '../rng.js';
import { draw, toLocal, floorMulDiv, ceilMulDiv, feeBp } from './invest.js';
import { pay } from './credit.js';
import { unitOf } from './partnership.js';
import { note } from './util.js';
import { remember } from './history.js';
import { openLines, ltLines, leaveLines, invLines, invStopLines, closeLines } from '../content/quality.js';

const Q = () => ECON.v6.ql, isInt = Number.isSafeInteger, MD = CAL.monthDays;
export const ITEM = Object.freeze({ month: 'ql-month' });
export const stateOf = (st) => (st.world && st.world.q ? st.world.q : null);
export const opened = (st) => !!(rulesOf(st).v6 && st.world && st.world.opened && st.world.opened[18] != null);
const key = (st, k, line) => 'm' + st.month + ':ql:' + k + ':' + line, dkey = (st, w, line) => 'm' + st.month + ':ql:d' + w.hn + ':' + line;
const hashN = (st, tag) => (hashStr(st.seed + ':ql:' + tag) >>> 0);
const step3 = (h, [lo, hi, s]) => lo + s * ((h >>> 0) % ((hi - lo) / s + 1));
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x)), smul = (a, n, d) => { const neg = (a < 0) !== (n < 0), v = floorMulDiv(Math.abs(a), Math.abs(n), d); return neg ? -v : v; };
const unit = (st) => unitOf(st);

/* ------------------------------------------------------------------ the yen: a pure function of the seed and the month of opening */
const CACHE = new Map();
function pathOf(st) {
  const b = st.world.opened[18], id = String(st.seed >>> 0) + ':' + b; let P = CACHE.get(id);
  if (!P) { P = { r0: step3(hashN(st, 'r0'), Q().yen.band), rate: [] }; P.rate.push(P.r0); CACHE.set(id, P); if (CACHE.size > 64) CACHE.delete(CACHE.keys().next().value); }
  return P;
}
function extend(st, P, a) {
  const Y = Q().yen;
  for (let i = P.rate.length; i <= a; i++) {
    const r = P.rate[i - 1], noise = Math.round((draw(st, 'ql:ya:' + i) + draw(st, 'ql:yb:' + i) - 1) * Y.noiseBp), pull = smul(r - P.r0, Y.pullBp, 10000);
    P.rate.push(clamp(r + smul(r, noise, 10000) - pull, floorMulDiv(P.r0, Y.loBp, 10000), floorMulDiv(P.r0, Y.hiBp, 10000)));
  }
}
const ageAt = (st, m) => Math.max(0, m - st.world.opened[18]);
/** The yen in ppm (agorot for one sen) in month m; the same at the opening and now. */
export const rateAt = (st, m) => { const P = pathOf(st), a = ageAt(st, m); extend(st, P, a); return P.rate[a]; };
export const spot = (st) => rateAt(st, st.month);
export const rate0 = (st) => pathOf(st).r0;

/* ------------------------------------------------------------------ the record */
const blank = (st) => ({ b: st.world.opened[18], hn: 0, lv: 0, since: 0, am: 0, k: 0, chain: false, base: 0, cpi0: 0, rep: Q().rep.startBp, src: 'spot', ct: null, inv: null, invN: 0, ep: null, last: null, rt: [],
  run0: 0, alt0: 0, best: 0, done: 0, mg0: 0, mgBest: 0, wr0: 0, wrBest: 0, inN: 0, outN: 0, closed: false, paidM: -9, opens: 0, cts: 0, leaves: 0, hist: [], repHi: Q().rep.startBp, repLo: Q().rep.startBp, lateN: 0, badN: 0, penN: 0, retT: 0, salesT: 0 });
export function start(st) { if (!opened(st) || !st.world || st.world.q) return false; st.world.q = blank(st); remember(st, 'jp', null, 'ql-open', { b: st.world.q.b }); return true; }
const hist = (st, w, tag, n) => { w.hist.push([st.month, tag, n | 0]); if (w.hist.length > 24) w.hist.shift(); };
const live = (w) => !!w && w.lv > 0 && !w.closed;
const idx = (st, w, x) => mulDiv(x, st.macro.cpiPpm, w.cpi0 || st.macro.cpiPpm);
const chain = (st, w) => { if (!w.chain && live(w)) { w.chain = schedule(st, { id: 'ql:' + (w.k + 1), due: st.clock.day + MD, kind: ITEM.month, data: { k: w.k + 1 } }, { late: true }).ok !== false; } };
const fxPart = (st, sen, r) => { const g = toLocal(sen, r); return { g, fee: feeBp(g, Q().open.spreadBp) }; };

/* ------------------------------------------------------------------ opening and closing the line */
export function openQuote(st) {
  const w = stateOf(st), O = Q().open;
  if (!w || !opened(st)) return { ok: false, reason: 'closed', text: 'עוד אין קו יפני להחליט עליו.' };
  if (live(w)) return { ok: false, reason: 'open', text: 'הקו היפני כבר פתוח.' };
  if (w.closed) return { ok: false, reason: 'sold', text: 'הקו היפני כבר נסגר.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא פותחים קו חדש.' };
  const setup = pctBp(unit(st), O.setupBp), law = pctBp(unit(st), O.lawyerBp), total = setup + law, sales = pctBp(unit(st), O.salesBp);
  if (total > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לפתיחת קו.' };
  return { ok: true, setup, law, total, sales };
}
export const openSheet = (st) => { const q = openQuote(st); return q.ok ? openLines(q) : null; };
export function open(st) {
  const q = openQuote(st), w = stateOf(st); if (!q.ok) return w && live(w) ? { ok: true, repeat: true } : q;
  w.hn += 1; post(st, dkey(st, w, 'setup'), 'quality', 'איכות — פתיחת קו יפני', [['X:q:setup', q.setup], ['X:q:fee', q.law], ['A:cash', -q.total]]); st.household.cash -= q.total; w.inN += q.total;
  w.cpi0 = st.macro.cpiPpm; w.base = q.sales; w.lv = 1; w.since = 0; w.opens += 1; w.src = 'spot'; w.run0 = 0; w.alt0 = 0; w.mg0 = 0; w.wr0 = 0;
  hist(st, w, 'open', q.total); note(st, 'ql-open', null); remember(st, 'jp', null, 'ql-opened', {}); chain(st, w); return { ok: true, total: q.total };
}
/** The monthly purchases at the commitment, in sen (at the opening yen), and what a month of it costs now. */
const commitSen = (st, w) => { const C = Q(), v = pctBp(pctBp(idx(st, w, w.base), C.lt.minBp), C.open.goodsBp); return ceilMulDiv(pctBp(v, 10000 + C.lt.priceBp), 1000000, rate0(st)); };
export function ltQuote(st) {
  const w = stateOf(st), C = Q(), T = C.lt;
  if (!w || !live(w)) return { ok: false, reason: 'no-line', text: 'אין קו שאפשר לחתום בשבילו.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא חותמים על התחייבות חדשה.' };
  const law = pctBp(unit(st), T.feeBp), base = { ok: true, term: T.term, priceBp: T.priceBp, defBp: T.ltBp + T.wobBp / 2, credBp: T.credBp, minBp: T.minBp, penBp: T.penBp, exitBp: T.exitBp, advM: T.advM, law };
  if (w.ct) {
    const left = Math.max(0, w.ct.term - w.ct.k); if (left > 2) return { ok: false, reason: 'busy', text: 'יש חוזה פעיל. אפשר לחדש אותו בחודשיים האחרונים.' };
    if (law > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לשכר טרחה.' };
    return { ...base, renew: true, sen: w.ct.sen, adv: toLocal(w.ct.sen, spot(st)), convFee: 0 };
  }
  const sen = T.advM * commitSen(st, w), r = spot(st), f = fxPart(st, sen, r), total = f.g + f.fee + law;
  if (total > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לערבות ולשכר טרחה.' };
  return { ...base, renew: false, sen, adv: f.g, convFee: f.fee, total };
}
export const ltSheet = (st) => { const q = ltQuote(st); return q.ok ? ltLines(q) : null; };
export function lt(st) {
  const q = ltQuote(st), w = stateOf(st); if (!q.ok) return q.reason === 'busy' && w && w.ct && w.ct.k === 0 ? { ok: true, repeat: true } : q;
  w.hn += 1;
  if (q.renew) { post(st, dkey(st, w, 'renew'), 'quality-fee', 'איכות — חידוש החוזה', [['X:q:fee', q.law], ['A:cash', -q.law]]); st.household.cash -= q.law; w.inN += q.law; w.ct.term += q.term; hist(st, w, 'renew', q.term); note(st, 'ql-ct', 'renew'); return { ok: true, renew: true }; }
  post(st, dkey(st, w, 'ct'), 'quality-adv', 'איכות — חוזה ארוך וערבות במטבע יפני', [['A:q:adv', q.adv], ['X:q:fee', q.convFee + q.law], ['A:cash', -q.total]]); st.household.cash -= q.total; w.inN += q.total;
  w.ct = { m0: st.month, term: q.term, k: 0, sen: q.sen, book: q.adv }; w.src = 'lt'; w.cts += 1; hist(st, w, 'ct', q.term); note(st, 'ql-ct', 'sign'); return { ok: true };
}
/** The guarantee going back (end of the contract, leaving early, closing): the cash that comes back at today's yen, less the spread; the difference to what it was booked at is the currency result. */
function giveBack(st, w, k, pen) {
  const c = w.ct, r = spot(st), g = toLocal(c.sen, r), fee = feeBp(g, Q().open.spreadBp), net = g - fee, d = c.book - g;
  post(st, k, 'quality-adv', 'איכות — הערבות חוזרת', [['A:cash', net], ['X:q:fee', fee], ['A:q:adv', -c.book], d === 0 ? null : [d > 0 ? 'X:q:fxres' : 'I:q:fxres', d]].filter(Boolean)); st.household.cash += net; w.outN += net; w.ct = null;
  return net;
}
export function leaveQuote(st) {
  const w = stateOf(st), C = Q();
  if (!w || !w.ct) return { ok: false, reason: 'none', text: 'אין חוזה פעיל.' };
  const left = Math.max(0, w.ct.term - w.ct.k), per = toLocal(commitSen(st, w), spot(st)), pen = pctBp(per * left, C.lt.exitBp), r = spot(st), g = toLocal(w.ct.sen, r), back = g - feeBp(g, C.open.spreadBp);
  if (pen > st.household.cash + back) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לקנס.' };
  return { ok: true, left, pen, back, sen: w.ct.sen, exitBp: C.lt.exitBp };
}
export const leaveSheet = (st) => { const q = leaveQuote(st); return q.ok ? leaveLines(q) : null; };
export function leave(st) {
  const q = leaveQuote(st), w = stateOf(st); if (!q.ok) return q; w.hn += 1;
  if (q.pen > 0) { pay(st, dkey(st, w, 'leavepen'), 'quality-fee', 'איכות — קנס יציאה מהחוזה', 'X:q:pen', q.pen); w.inN += q.pen; }
  giveBack(st, w, dkey(st, w, 'leave'), q.pen); w.src = 'spot'; w.leaves += 1; w.run0 = 0; hist(st, w, 'leave', q.pen); note(st, 'ql-ct', 'leave'); return { ok: true };
}

/* ------------------------------------------------------------------ quality control: an investment with a delayed effect */
export function invQuote(st) {
  const w = stateOf(st), I = Q().inv; if (!w || !live(w)) return { ok: false, reason: 'no-line', text: 'אין קו שאפשר לבדוק בו איכות.' };
  if (w.inv) return { ok: false, reason: 'busy', text: 'בדיקת האיכות כבר פועלת.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא מתחילים השקעה חדשה.' };
  const setup = pctBp(unit(st), I.setupBp), year = pctBp(unit(st), I.yearBp); if (setup + year > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לבדיקת איכות.' };
  return { ok: true, setup, year, lag: I.lag, cutBp: I.cutBp, total: setup + year };
}
export const invSheet = (st) => { const q = invQuote(st); return q.ok ? invLines(q) : null; };
export function inv(st) {
  const q = invQuote(st), w = stateOf(st); if (!q.ok) return w && w.inv && w.inv.m0 === st.month ? { ok: true, repeat: true } : q; w.hn += 1;
  post(st, dkey(st, w, 'inv'), 'quality-fee', 'איכות — בדיקת איכות', [['X:q:inv', q.total], ['A:cash', -q.total]]); st.household.cash -= q.total; w.inN += q.total;
  w.inv = { m0: st.month, run: 0, k0: w.k }; w.invN += 1; hist(st, w, 'inv', q.total); note(st, 'ql-inv', 'on'); return { ok: true };
}
export function invStop(st) {
  const w = stateOf(st); if (!w || !w.inv) return w && w.hist.length && w.hist[w.hist.length - 1][1] === 'inv-stop' && w.hist[w.hist.length - 1][0] === st.month ? { ok: true, repeat: true } : { ok: false, reason: 'none', text: 'אין בדיקת איכות פעילה.' };
  w.hn += 1; w.inv = null; hist(st, w, 'inv-stop', 0); note(st, 'ql-inv', 'off'); return { ok: true };
}
export const invStopSheet = (st) => (stateOf(st) && stateOf(st).inv ? invStopLines() : null);
export function setInv(st, on) { return on ? inv(st) : invStop(st); }

export function closeQuote(st) {
  const w = stateOf(st); if (!w || !live(w)) return { ok: false, reason: 'no-line', text: 'אין קו לסגור.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא סוגרים כך.' };
  const l = w.ct ? leaveQuote(st) : null; if (l && !l.ok) return l;
  return { ok: true, ct: !!w.ct, pen: l ? l.pen : 0, back: l ? l.back : 0 };
}
export const closeSheet = (st) => { const q = closeQuote(st); return q.ok ? closeLines(q) : null; };
export function close(st) {
  const q = closeQuote(st), w = stateOf(st); if (!q.ok) return w && w.closed ? { ok: true, repeat: true } : q; w.hn += 1;
  if (w.ct) { if (q.pen > 0) { pay(st, dkey(st, w, 'closepen'), 'quality-fee', 'איכות — קנס יציאה מהחוזה', 'X:q:pen', q.pen); w.inN += q.pen; } giveBack(st, w, dkey(st, w, 'close'), q.pen); }
  w.lv = 0; w.closed = true; w.inv = null; w.src = 'spot'; hist(st, w, 'closed', 0); note(st, 'ql-close', null); return { ok: true };
}

/* ------------------------------------------------------------------ one month of the line */
/** The month's economy from the seed: volume, defects, lateness, commitment — pure functions of (seed, month, supplier kind, investment), so a reload re-rolls nothing. */
function amounts(st, w) {
  const C = Q(), O = C.open, k = w.k, since = w.since, ramp = since <= O.ramp.length ? O.ramp[since - 1] : 10000, R = C.rep;
  const season = 10000 + Math.round((draw(st, 'ql:s:' + k) * 2 - 1) * O.seasonBp);
  if (w.ep && k > w.ep.to) w.ep = null;
  if (!w.ep && w.am >= 3 && draw(st, 'ql:dip:' + k) * 10000 < C.dip.dipBp) { w.ep = { from: k, to: k + C.dip.dur - 1 }; hist(st, w, 'dip', C.dip.dur); }
  const dipF = w.ep ? 10000 - C.dip.dipLoseBp : 10000, demF = 10000 + smul(1, (w.rep - 5000) * R.dmBp, 5000), priF = 10000 + smul(1, (w.rep - 5000) * R.prBp, 5000), lt = !!w.ct && w.src === 'lt';
  const b0 = idx(st, w, w.base), V0 = pctBp(pctBp(pctBp(pctBp(b0, ramp), season), dipF), demF);
  const late = !lt && draw(st, 'ql:late:' + k) * 10000 < C.spot.lateBp, V = late ? V0 - pctBp(V0, C.spot.lateLoseBp) : V0;
  let d;
  if (lt) d = w.ct.k < C.lt.onboard ? C.lt.onboardBp : C.lt.ltBp + Math.floor(draw(st, 'ql:dw:' + k) * (C.lt.wobBp + 1)) + (draw(st, 'ql:lbad:' + k) * 10000 < C.lt.badBp ? C.lt.badAdd : 0);
  else { const bad = draw(st, 'ql:bad:' + k) * 10000 < C.spot.badBp; d = C.spot.baseBp + Math.floor(draw(st, 'ql:dw:' + k) * (C.spot.wobBp + 1)) + (bad ? C.spot.badAdd : 0); if (bad) w.badN += 1; }
  const matured = !!w.inv && w.inv.run >= C.inv.lag; if (matured) d = pctBp(d, 10000 - C.inv.cutBp);
  const minV = lt ? pctBp(pctBp(b0, ramp), C.lt.minBp) : 0, short = lt ? Math.max(0, minV - V) : 0, prem = lt ? 10000 + C.lt.priceBp : 10000;
  return { V, V0, late, d, lt, short, minV, priF, demF, prem, b0, matured, season };
}
function stepLine(st, w) {
  const C = Q(), O = C.open, a = amounts(st, w), r = spot(st), K = w.k, memo = 'איכות — הקו היפני', R = pctBp(a.V, a.priF);
  if (a.late) w.lateN += 1;
  const sen = ceilMulDiv(pctBp(pctBp(a.V, O.goodsBp), a.prem), 1000000, rate0(st)), f = fxPart(st, sen, r), ret = pctBp(R, a.d), warr = pctBp(ret, C.ret.warrBp), cred = a.lt ? pctBp(pctBp(f.g, a.d), C.lt.credBp) : 0;
  const pen = a.short > 0 ? pctBp(pctBp(pctBp(a.short, O.goodsBp), a.prem), C.lt.penBp) : 0, run = pctBp(a.b0, O.runBp);
  let invFee = 0; if (w.inv) { w.inv.run += 1; if ((w.k - w.inv.k0) % 12 === 0 && w.k > w.inv.k0) invFee = pctBp(unit(st), C.inv.yearBp); }
  if (R > 0) { post(st, key(st, K, 'sales'), 'quality', memo + ' — מכירות', [['A:cash', R], ['I:q:sales', -R]]); st.household.cash += R; w.outN += R; }
  const out = (k2, acct, label, x) => { if (x > 0) { pay(st, key(st, K, k2), 'quality', memo + ' — ' + label, acct, x); w.inN += x; } };
  out('goods', 'X:q:goods', 'סחורה', f.g); out('fee', 'X:q:fee', 'המרה', f.fee); out('ret', 'X:q:return', 'החזרות מלקוחות', ret); out('warr', 'X:q:warr', 'אחריות וטיפול', warr); out('run', 'X:q:run', 'צוות ומחסן', run); out('pen', 'X:q:pen', 'קנס על כמות מתחת להתחייבות', pen); out('inv', 'X:q:inv', 'בדיקת איכות', invFee);
  if (cred > 0) { post(st, key(st, K, 'cred'), 'quality', memo + ' — זיכוי מהספק', [['A:cash', cred], ['X:q:return', -cred]]); st.household.cash += cred; w.outN += cred; }
  const op = R - f.g - f.fee - ret - warr + cred - pen - run - invFee, tax = op > 0 ? pctBp(op, O.taxBp) : 0; out('tax', 'X:q:tax', 'מס', tax);
  const net = op - tax, before = w.rep;
  if (R > 0) { const R2 = C.rep, delta = clamp(a.d <= R2.okBp ? R2.upBp : R2.upBp - Math.floor((a.d - R2.okBp) * R2.slopeBp / 100), -R2.capBp, R2.capBp); w.rep = clamp(w.rep + delta, 0, 10000); if (w.rep > w.repHi) w.repHi = w.rep; if (w.rep < w.repLo) w.repLo = w.rep; }
  w.retT += ret; w.salesT += R; w.paidM = st.month; if (pen > 0) w.penN += 1;
  w.rt.push([ret, R]); if (w.rt.length > C.goal.trail) w.rt.shift();
  const trR = w.rt.reduce((s, x) => s + x[0], 0), trS = w.rt.reduce((s, x) => s + x[1], 0), trail = trS > 0 ? Math.floor(trR * 10000 / trS) : 0;
  w.last = { m: st.month, R, op, net, d: a.d, ret, warr, cred, pen, goods: f.g + f.fee, rep: w.rep, dRep: w.rep - before, late: a.late, lt: a.lt, rate: r, margin: R > 0 ? Math.floor(op * 10000 / R) : 0, trail, matured: a.matured, short: a.short > 0 };
  if (a.lt && w.rep >= C.goal.repBp) { w.run0 += 1; if (w.run0 > w.best) w.best = w.run0; } else w.run0 = 0;
  if (w.run0 >= C.goal.months) w.done = 1;
  if (!a.lt && w.rt.length >= C.goal.trail && trail <= C.goal.altBp && op > 0) { w.alt0 += 1; if (w.alt0 >= C.goal.months) w.done = 1; } else w.alt0 = 0;
  if (R > 0 && w.last.margin >= C.goal.marginBp) { w.mg0 += 1; if (w.mg0 > w.mgBest) w.mgBest = w.mg0; } else w.mg0 = 0;
  if (R > 0 && Math.floor((ret + warr - cred) * 10000 / R) <= C.goal.warrBp) { w.wr0 += 1; if (w.wr0 > w.wrBest) w.wrBest = w.wr0; } else w.wr0 = 0;
  if (w.ct) { w.ct.k += 1; if (w.ct.k >= w.ct.term) { giveBack(st, w, key(st, K, 'ctend'), 0); w.src = 'spot'; hist(st, w, 'ct-end', 0); note(st, 'ql-ct', 'end'); } }
}
function onMonth(st, it) {
  const w = stateOf(st), k = it.data.k; if (!w || k !== w.k + 1) return { text: null };
  w.k = k; w.chain = false; const was = live(w);
  if (was) { w.am += 1; w.since += 1; stepLine(st, w); }
  if (live(w)) { w.chain = true; schedule(st, { id: 'ql:' + (k + 1), due: it.due + MD, kind: ITEM.month, data: { k: k + 1 } }, { late: true }); }
  return { text: null };
}
export const handlers = Object.freeze({ [ITEM.month]: onMonth });

/* ------------------------------------------------------------------ what the goals, the screens and the other chapters read */
export const lessonRun = (st) => { const w = stateOf(st); return w ? (w.done ? Q().goal.months : Math.max(w.run0, w.alt0)) : 0; };
export const lessonDone = (st) => { const w = stateOf(st); return !!w && w.done === 1; };
export const marginRun = (st) => { const w = stateOf(st); return w ? w.mgBest : 0; };
export const warrRun = (st) => { const w = stateOf(st); return w ? w.wrBest : 0; };
export const months = (st) => { const w = stateOf(st); return w ? w.am : 0; };
export const monthPaid = (st) => { const w = stateOf(st); return !!w && w.paidM >= st.month - 1; };
/** What the line paid in last month (a positive operating result): an income source for a non-bank lender. */
export const incomeFor = (st) => { const w = stateOf(st); return w && w.last && w.last.m >= st.month - 1 && w.last.net > 0 ? w.last.net : 0; };
const advIls = (st, w) => (w && w.ct ? toLocal(w.ct.sen, spot(st)) : 0);
/** What the household counts of the guarantee held in yen: today's value with a haircut (an arrangement and the net worth read it); the book value. */
export const net = (st) => { const w = stateOf(st); return w && w.ct && st.world && st.world.opened && st.world.opened[18] != null ? pctBp(advIls(st, w), 10000 - Q().open.hairBp) : 0; };
export const bookNet = (st) => { const w = stateOf(st); return w && w.ct ? w.ct.book : 0; };
/** The guarantee as a line of the currency book: today's value in shekels. */
export const currencyLine = (st) => { const w = stateOf(st); if (!w || !w.ct) return null; const v = advIls(st, w); return { cur: 'JPY', name: 'ין יפני', long: v, short: 0, hedged: 0, net: v }; };
export const result = (st) => { const w = stateOf(st); return w ? w.outN + advIls(st, w) - w.inN : 0; };
/** The price factor and the demand factor of the reputation, in bp of the neutral. */
export const repPrice = (rep) => 10000 + smul(1, (rep - 5000) * Q().rep.prBp, 5000), repDemand = (rep) => 10000 + smul(1, (rep - 5000) * Q().rep.dmBp, 5000);
export function view(st) {
  const C = Q(), w = stateOf(st); if (!w) return { on: false };
  const lv = live(w), r = spot(st), U = unit(st), lq = ltQuote(st), iq = invQuote(st), cq = closeQuote(st), lvq = leaveQuote(st), oq = openQuote(st);
  return { on: true, live: lv, closed: w.closed, am: w.am, rate: r, rate0: rate0(st), unit: U, rep: w.rep, repPrice: repPrice(w.rep), repDemand: repDemand(w.rep), repBest: w.repHi, src: w.src,
    ct: w.ct ? { left: Math.max(0, w.ct.term - w.ct.k), term: w.ct.term, k: w.ct.k, sen: w.ct.sen, ils: advIls(st, w), book: w.ct.book, onboard: w.ct.k < C.lt.onboard } : null,
    inv: w.inv ? { run: w.inv.run, lag: C.inv.lag, matured: w.inv.run >= C.inv.lag } : null, dip: !!w.ep, last: w.last,
    can: { open: oq.ok, why: oq.ok ? null : oq.text, lt: lq.ok, renew: lq.ok && !!lq.renew, whyLt: lq.ok ? null : lq.text, leave: lvq.ok, inv: iq.ok, whyInv: iq.ok ? null : iq.text, stopInv: !!w.inv, close: cq.ok },
    sheets: { open: openSheet(st) || [], lt: ltSheet(st) || [], leave: leaveSheet(st) || [], inv: invSheet(st) || [], invStop: invStopSheet(st) || [], close: closeSheet(st) || [] },
    count: { run: w.run0, alt: w.alt0, need: C.goal.months, done: !!w.done, repNeed: C.goal.repBp, mg: w.mg0, wr: w.wr0 }, result: result(st), trail: w.last ? w.last.trail : 0, retShare: w.salesT > 0 ? Math.floor(w.retT * 10000 / w.salesT) : 0 };
}
export function qProblems(st) {
  const p = [], bad = (m) => p.push('quality ' + m), w = st.world && st.world.q; if (w === undefined || w === null) return p;
  for (const k of ['hn', 'lv', 'since', 'am', 'k', 'base', 'run0', 'alt0', 'best', 'inN', 'outN']) if (!isInt(w[k]) || w[k] < 0) bad(k);
  if (!isInt(w.rep) || w.rep < 0 || w.rep > 10000) bad('rep'); if (w.lv > 1) bad('lv'); if (w.ct && (!isInt(w.ct.sen) || w.ct.sen < 0 || !isInt(w.ct.book) || w.ct.book < 0)) bad('contract'); if (w.src !== 'spot' && w.src !== 'lt') bad('src');
  if (w.src === 'lt' && !w.ct) bad('src without contract');
  if (st.ledger && st.ledger.bal && balance(st, 'A:q:adv') !== (w.ct ? w.ct.book : 0)) bad('ledger advance');
  return p;
}
