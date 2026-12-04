// מסלול חיים — CHAPTER 21: THE CYCLE (08-CHAPTERS-4-9 §0 G1–G12, rules ≥ 6). Pure: state in, state mutated; no DOM, no wall clock, no random stream (G7: every uncertain thing is a hash of the seed and a tag).
//   A line in Australia (a supplier to building and tourism, in Australian dollars) whose demand follows a cycle of several years. The cycle is a hashed path of turning points (peaks and troughs) fixed by the seed and the month the line opened:
//   the player sees only the months that have passed (`hist`), never a month ahead, and a reload cannot show more — the same seed gives the same path whatever is read.
//   · CAPACITY — a step of capacity costs a share of the household's month and sells back for half its book less a fee; the starting capacity is a normal month of sales. Sales = what demand asks, up to the capacity (a forward contract keeps its volume).
//   · STRUCTURE — premises: a lease (a cost per step of capacity, idle or not) or rent by use (a cost per unit sold, higher); labour: staff (per step) or contractors (per unit, higher). Fixed pays more in a good year and loses more in a bad one. A change costs and holds.
//   · THE RESERVE — cash locked in a fund (AUD) for six months at a small return; deposits and withdrawals pay the spread; it is the cushion of a bad year and a loop through it only loses.
//   · A FORWARD SALE — a volume at a discount for 6 or 12 months: it smooths the revenue and gives up part of a good year.
//   · THE LESSON — one down-phase lived through whole (demand under the bar for a few months, then back): the reserve at its rule through all of it and no unpaid bill — or the variable way (rent by use, contractors) with no loss month and no unpaid bill.
//   Nothing here makes money by a trick: the demand path does not depend on anything the player does, every conversion pays the spread, capacity sells back for less than it cost, the fund pays less than its fees on a loop.
//   Ledger: A:y:fund (the fund at book cost), A:y:cap (capacity bought, at cost), I:y:rev, I:y:int, I:y:fxres / X:y:fxres, X:y:ops, X:y:fee, X:y:setup, X:y:loss. Keys m<month>:cy:<k>:<line> (a month) and m<month>:cy:d<n>:<line> (a decision).
import { post, balance } from '../ledger.js';
import { schedule } from '../clock.js';
import { ECON, rulesOf } from '../content/economy.js';
import { CAL } from '../content/calendar.js';
import { pctBp, mulDiv } from '../money.js';
import { hashStr } from '../rng.js';
import { draw, toLocal, toForeign, floorMulDiv, ceilMulDiv, feeBp } from './invest.js';
import { pay } from './credit.js';
import { unitOf } from './partnership.js';
import { note } from './util.js';
import { remember } from './history.js';
import { cyLines } from '../content/cycle.js';

const Y = () => ECON.v6.cy, isInt = Number.isSafeInteger, MD = CAL.monthDays;
export const ITEM = Object.freeze({ month: 'cy-month' });
export const stateOf = (st) => (st.world && st.world.cy ? st.world.cy : null);
export const opened = (st) => !!(rulesOf(st).v6 && st.world && st.world.opened && st.world.opened[21] != null);
const key = (st, k, line) => 'm' + st.month + ':cy:' + k + ':' + line, dkey = (st, w, line) => 'm' + st.month + ':cy:d' + w.cn + ':' + line;
const hashN = (st, tag) => (hashStr(st.seed + ':cy:' + tag) >>> 0);
const step3 = (h, [lo, hi, s]) => lo + s * ((h >>> 0) % ((hi - lo) / s + 1));
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const smul = (a, n, d) => { const neg = (a < 0) !== (n < 0), v = floorMulDiv(Math.abs(a), Math.abs(n), d); return neg ? -v : v; };
const unit = (st) => unitOf(st);

/* ------------------------------------------------------------------ the Australian dollar and the demand cycle: pure functions of the seed and the month of opening */
const CACHE = new Map();
function pathOf(st) {
  const id = String(st.seed >>> 0) + ':' + st.world.opened[21]; let P = CACHE.get(id);
  if (!P) { P = { r0: step3(hashN(st, 'r0'), Y().cur.AUD.band), pts: [] }; P.rate = [P.r0]; CACHE.set(id, P); if (CACHE.size > 64) CACHE.delete(CACHE.keys().next().value); }
  return P;
}
function extendRate(st, P, a) {
  const Q = Y().cur, S = Q.AUD;
  for (let i = P.rate.length; i <= a; i++) {
    const r = P.rate[i - 1], noise = Math.round((draw(st, 'cy:ya' + i) + draw(st, 'cy:yb' + i) - 1) * Q.noiseBp), pull = smul(r - P.r0, Q.pullBp, 10000);
    P.rate.push(clamp(r + smul(r, noise, 10000) - pull, floorMulDiv(P.r0, S.loBp, 10000), floorMulDiv(P.r0, S.hiBp, 10000)));
  }
}
const ageAt = (st, m) => Math.max(0, m - st.world.opened[21]);
export const rateAt = (st, m) => { const P = pathOf(st), a = ageAt(st, m); extendRate(st, P, a); return P.rate[a]; };
const r0 = (st) => pathOf(st).r0;
/** The turning points of the cycle, extended as far as an age needs: [age, level in bp from normal]; the first lies before the opening, a hashed way into a half-cycle. */
function turning(st, a) {
  const P = pathOf(st), Z = Y().cyc; if (!P.pts.length) { const up0 = hashN(st, 'k0') % 2 === 0, back = hashN(st, 'b0') % (Z.halfM[1] + 1); P.pts.push({ t: -back, up: up0, v: 0 }); P.pts[0].v = lvl(st, 0, up0); }
  while (P.pts[P.pts.length - 1].t <= a + 1) { const L = P.pts[P.pts.length - 1], i = P.pts.length, up = !L.up, len = Z.halfM[0] + (hashN(st, 'len' + i) % (Z.halfM[1] - Z.halfM[0] + 1)); P.pts.push({ t: L.t + len, up, v: lvl(st, i, up) }); }
  return P.pts;
}
const lvl = (st, i, up) => { const Z = Y().cyc, r = up ? Z.upBp : Z.dnBp, v = r[0] + (hashN(st, 'amp' + i) % (r[1] - r[0] + 1)); return up ? v : -v; };
/** The demand index (10000 = a normal year) at an age in months since the opening. Never read for a month that has not been lived, except by the engine itself. */
export function demandAt(st, a) {
  const pts = turning(st, a); let i = 0; while (i + 2 < pts.length && pts[i + 1].t <= a) i++;
  const A = pts[i], B = pts[i + 1], base = A.v + smul(B.v - A.v, a - A.t, Math.max(1, B.t - A.t)), noise = Math.round((draw(st, 'cy:n' + a) * 2 - 1) * Y().cyc.noiseBp);
  return clamp(10000 + base + noise, 4500, 15000);
}

/* ------------------------------------------------------------------ the record */
const blank = (st) => ({ b: st.world.opened[21], cn: 0, on: 0, closed: false, k: 0, chain: false, base: 0, cpi0: 0, am: 0, add: 0, capBook: 0, prem: 'lease', lab: 'staff', swM: -99, fund: [], contract: null, hist: [], last: null, buys: [],
  fr0: 0, frBest: 0, yearBest: 0, ph: null, downs: 0, mainOk: 0, altOk: 0, done: 0, inN: 0, outN: 0, incM: -9, incV: 0, missM: -9, missN: 0, lossN: 0, sells: 0, deps: 0, wds: 0, fwds: 0, sw: 0, tried: 0 });
export function start(st) { if (!opened(st) || !st.world || st.world.cy) return false; st.world.cy = blank(st); remember(st, 'au', null, 'cy-open', { b: st.world.cy.b }); return true; }
const live = (w) => !!w && w.on === 1 && !w.closed;
const idx = (st, w, x) => mulDiv(x, st.macro.cpiPpm, w.cpi0 || st.macro.cpiPpm);
const chain = (st, w) => { if (!w.chain && live(w)) { w.chain = schedule(st, { id: 'cy:' + (w.k + 1), due: st.clock.day + MD, kind: ITEM.month, data: { k: w.k + 1 } }, { late: true }).ok !== false; } };
const fxLine = (d) => (d === 0 ? null : d > 0 ? ['X:y:fxres', d] : ['I:y:fxres', d]);
const spread = () => Y().cur.spreadBp;
/** The household's month as the line counts it: at the opening, indexed to prices. */
export const unitNow = (st) => { const w = stateOf(st); return w && w.on ? idx(st, w, w.base) : unit(st); };
export const steps = (w) => Y().ln.capSteps[0] + w.add;
/** A normal month of sales at the starting capacity, in Australian cents (indexed to prices at the rate of the opening). */
export const normalAud = (st, w) => ceilMulDiv(idx(st, w, pctBp(w.base, Y().ln.revBp)), 1000000, r0(st));
const capAud = (st, w) => floorMulDiv(normalAud(st, w), steps(w), Y().ln.capSteps[0]);
/** The month's numbers in Australian cents at demand index d (the engine and the sheets share it). */
export function econ(st, w, d) {
  const L = Y().ln, V0 = normalAud(st, w), cap = capAud(st, w), F = w.contract ? pctBp(V0, w.contract.vol) : 0, vol = Math.max(F, Math.min(cap, pctBp(V0, d))), fv = Math.min(vol, F);
  const rev = vol - fv + pctBp(fv, 10000 - (w.contract ? w.contract.disc : 0)), mat = pctBp(vol, L.matBp), prem = w.prem === 'lease' ? pctBp(cap, L.leaseBp) : pctBp(vol, L.useBp), lab = w.lab === 'staff' ? pctBp(cap, L.staffBp) : pctBp(vol, L.contrBp);
  return { V0, cap, F, vol, rev, cost: mat + prem + lab, res: rev - mat - prem - lab };
}
/** The reserve rule: ruleM months of a normal month's costs with the fixed structure, in shekels at today's rate. */
export const ruleNeed = (st, w) => toLocal(pctBp(normalAud(st, w), Y().ln.matBp + Y().ln.leaseBp + Y().ln.staffBp), rateAt(st, st.month)) * Y().fund.ruleM;
const fundA = (w) => w.fund.reduce((s, t) => s + t.a, 0), fundBook = (w) => w.fund.reduce((s, t) => s + t.book, 0);
export const fundValue = (st, w) => toLocal(fundA(w), rateAt(st, st.month));
const freeA = (st, w) => w.fund.reduce((s, t) => s + (t.m + Y().fund.lockM <= st.month ? t.a : 0), 0);
const lastD = (w) => (w.hist.length ? w.hist[w.hist.length - 1][1] : 10000);

/* ------------------------------------------------------------------ quotes (propose) and decisions (confirm). One spec: {what, n, share, prem, lab, which}. */
const no = (reason, text) => ({ ok: false, reason, text });
function gate(st, w, what) {
  if (!w || !opened(st)) return no('closed', 'עוד אין קו בענף מחזורי להחליט עליו.');
  if (w.closed) return no('sold', 'הקו כבר נסגר.');
  if (what !== 'open' && !live(w)) return no('no-line', 'קודם פותחים את הקו.');
  if (st.arrangement && !['sell', 'withdraw', 'close'].includes(what)) return no('arrangement', 'בזמן הסדר חוב לא פותחים קו, לא מרחיבים, לא נועלים כסף בקרן ולא חותמים על התחייבות חדשה.');
  return null;
}
export function quote(st, s) {
  const w = stateOf(st), C = Y(), what = s && s.what, g0 = gate(st, w, what); if (g0) return g0;
  const U = w.on ? idx(st, w, w.base) : unit(st), r = rateAt(st, st.month);
  if (what === 'open') {
    if (w.on) return no('open', 'הקו כבר פועל.'); const setup = pctBp(unit(st), C.ln.setupBp); if (setup > st.household.cash) return no('cannot-afford', 'אין בחשבון מספיק כסף לפתיחת הקו.');
    const prem = s.prem === 'use' ? 'use' : 'lease', lab = s.lab === 'contr' ? 'contr' : 'staff'; return { ok: true, what, setup, prem, lab, month: toLocal(pctBp(normalAud0(st), 10000), r), cur: 'AUD' };
  }
  if (what === 'buy') {
    const n = clamp(s.n | 0, 1, 2), room = C.ln.capSteps[1] - steps(w); if (room <= 0) return no('full', 'הקו כבר בקיבולת המקסימלית.');
    const k = Math.min(n, room), cost = k * pctBp(U, C.cap.stepBp), fee = feeBp(cost, C.cap.feeBp); if (cost + fee > st.household.cash) return no('cannot-afford', 'אין בחשבון מספיק כסף להרחבה.');
    return { ok: true, what, n: k, cost, fee, total: cost + fee, keep: pctBp(cost, C.cap.saleBp), fixedIdle: toLocal(pctBp(floorMulDiv(normalAud(st, w), k, C.ln.capSteps[0]), (w.prem === 'lease' ? C.ln.leaseBp : 0) + (w.lab === 'staff' ? C.ln.staffBp : 0)), r) };
  }
  if (what === 'sell') {
    const n = clamp(s.n | 0, 1, 2); if (w.add <= 0) return no('nothing', 'אין קיבולת שנוספה, ולכן אין מה למכור.');
    const k = Math.min(n, w.add), cap2 = floorMulDiv(normalAud(st, w), steps(w) - k, C.ln.capSteps[0]); if (w.contract && pctBp(cap2, C.fwd.maxBp) < pctBp(normalAud(st, w), w.contract.vol)) return no('contract', 'יש מכירה עתידית פתוחה, והקיבולת שנשארת לא מספיקה לה.');
    const book = k >= w.add ? w.capBook : floorMulDiv(w.capBook, k, w.add), got = pctBp(book, C.cap.saleBp), fee = feeBp(got, C.cap.feeBp); return { ok: true, what, n: k, book, got, fee, net: got - fee, loss: book - (got - fee) };
  }
  if (what === 'deposit') {
    const n = clamp(s.n | 0, 1, 6), gross = n * pctBp(U, C.fund.blockBp), fee = feeBp(gross, spread()); if (gross > st.household.cash) return no('cannot-afford', 'אין בחשבון מספיק כסף להפקדה.');
    return { ok: true, what, n, gross, fee, into: gross - fee, a: toForeign(gross - fee, r), lockM: C.fund.lockM, retBp: C.fund.retBp };
  }
  if (what === 'withdraw') {
    const fa = freeA(st, w); if (fa <= 0) return no(w.fund.length ? 'locked' : 'nothing', w.fund.length ? 'הכסף בקרן נעול עוד כמה חודשים.' : 'אין כסף בקרן.');
    const share = clamp(s.share | 0, 1, 10000), a = Math.max(1, pctBp(fa, share)), val = toLocal(a, r), fee = feeBp(val, spread() + C.fund.wdBp); return { ok: true, what, a, val, fee, net: val - fee, share };
  }
  if (what === 'struct') {
    const which = s.which === 'lab' ? 'lab' : 'prem', left = Math.max(0, w.swM + C.cap.lockM - st.month), fee = pctBp(U, C.cap.swBp); if (left > 0) return no('locked', 'עברו פחות מ־' + C.cap.lockM + ' חודשים מהשינוי האחרון. אפשר לשנות שוב בעוד ' + left + '.');
    if (fee > st.household.cash) return no('cannot-afford', 'אין בחשבון מספיק כסף לעלות השינוי.'); const to = which === 'prem' ? (w.prem === 'lease' ? 'use' : 'lease') : (w.lab === 'staff' ? 'contr' : 'staff'); return { ok: true, what, which, to, fee };
  }
  if (what === 'forward') {
    const n = C.fwd.terms.includes(s.n | 0) ? s.n | 0 : 6; if (w.contract) return no('open', 'יש כבר מכירה עתידית פתוחה.'); if (pctBp(capAud(st, w), C.fwd.maxBp) < pctBp(normalAud(st, w), C.fwd.volBp)) return no('capacity', 'הקיבולת קטנה מכדי להתחייב על הכמות הזאת.');
    return { ok: true, what, n, volBp: C.fwd.volBp, discBp: C.fwd.discBp, vol: toLocal(pctBp(normalAud(st, w), C.fwd.volBp), r) };
  }
  if (what === 'close') {
    if (w.contract) return no('contract', 'יש מכירה עתידית פתוחה. קודם היא מסתיימת.'); if (w.fund.length) return no('fund', 'יש כסף בקרן. קודם מושכים אותו, אחרי הנעילה.');
    const got = pctBp(w.capBook, C.cap.saleBp), fee = feeBp(got, C.cap.feeBp); return { ok: true, what, book: w.capBook, got, fee, net: got - fee };
  }
  return no('bad-spec', 'אין החלטה כזאת.');
}
const normalAud0 = (st) => ceilMulDiv(pctBp(unit(st), Y().ln.revBp), 1000000, r0(st));
export const sheet = (st, s) => { const q = quote(st, s); return q.ok ? cyLines(q, stateOf(st)) : null; };
export function decide(st, s) {
  const w = stateOf(st), q = quote(st, s); if (!q.ok) return q; const C = Y(), what = s.what; w.cn += 1; const k = dkey(st, w, what);
  if (what === 'open') {
    post(st, k, 'cycle', 'מחזור — פתיחת הקו באוסטרליה', [['X:y:setup', q.setup], ['A:cash', -q.setup]]); st.household.cash -= q.setup; w.inN += q.setup; w.on = 1; w.base = unit(st); w.cpi0 = st.macro.cpiPpm; w.prem = q.prem; w.lab = q.lab;
    note(st, 'cy-open', null); remember(st, 'au', null, 'cy-opened', {}); chain(st, w); return { ok: true, total: q.setup };
  }
  if (what === 'buy') {
    post(st, k, 'cycle', 'מחזור — הרחבת קיבולת', [['A:y:cap', q.cost], ['X:y:fee', q.fee], ['A:cash', -q.total]]); st.household.cash -= q.total; w.inN += q.total; w.add += q.n; w.capBook += q.cost; w.buys.push({ m: st.month, d: lastD(w), n: q.n, after: null }); if (w.buys.length > 8) w.buys.shift(); if (w.am > 0) w.tried += 1; return { ok: true };
  }
  if (what === 'sell') {
    const lines = [['A:cash', q.net], ['A:y:cap', -q.book]]; if (q.loss > 0) lines.push(['X:y:loss', q.loss]); post(st, k, 'cycle', 'מחזור — מכירת קיבולת', lines); st.household.cash += q.net; w.outN += q.net; w.add -= q.n; w.capBook -= q.book; w.sells += 1; return { ok: true, net: q.net };
  }
  if (what === 'deposit') {
    post(st, k, 'cycle', 'מחזור — הפקדה לקרן הרזרבה', [['A:y:fund', q.into], ['X:y:fee', q.fee], ['A:cash', -q.gross]]); st.household.cash -= q.gross; w.inN += q.gross; w.fund.push({ m: st.month, a: q.a, book: q.into }); w.deps += 1; return { ok: true };
  }
  if (what === 'withdraw') {
    let need = q.a, bookOut = 0; for (const t of w.fund) { if (need <= 0) break; if (t.m + C.fund.lockM > st.month) continue; const x = Math.min(need, t.a), b = x >= t.a ? t.book : floorMulDiv(t.book, x, t.a); t.a -= x; t.book -= b; need -= x; bookOut += b; }
    w.fund = w.fund.filter((t) => t.a > 0); const lines = [['A:cash', q.net], ['A:y:fund', -bookOut], ['X:y:fee', q.fee], fxLine(bookOut - q.val)].filter(Boolean); post(st, k, 'cycle', 'מחזור — משיכה מקרן הרזרבה', lines); st.household.cash += q.net; w.outN += q.net; w.wds += 1; return { ok: true, net: q.net };
  }
  if (what === 'struct') { post(st, k, 'cycle', 'מחזור — שינוי במבנה העלויות', [['X:y:fee', q.fee], ['A:cash', -q.fee]]); st.household.cash -= q.fee; w.inN += q.fee; w[q.which] = q.to; w.swM = st.month; w.sw += 1; return { ok: true }; }
  if (what === 'forward') { w.contract = { left: q.n, vol: q.volBp, disc: q.discBp, m0: st.month }; w.fwds += 1; remember(st, 'au', null, 'cy-forward', { n: q.n }); return { ok: true }; }
  if (what === 'close') {
    const lines = [['A:cash', q.net]]; if (q.book > 0) lines.push(['A:y:cap', -q.book]); const loss = q.book - q.net; if (loss > 0) lines.push(['X:y:loss', loss]); post(st, k, 'cycle', 'מחזור — סגירת הקו ומכירת הקיבולת', lines); st.household.cash += q.net; w.outN += q.net; w.capBook = 0; w.add = 0; w.closed = true; note(st, 'cy-close', null); return { ok: true, net: q.net };
  }
  return no('bad-spec', 'אין החלטה כזאת.');
}

/* ------------------------------------------------------------------ one month */
function stepLine(st, w) {
  const C = Y(), U = idx(st, w, w.base), K = w.k, r = rateAt(st, st.month), d = demandAt(st, w.am), E = econ(st, w, d), memo = 'מחזור — ';
  const revI = toLocal(E.rev, r), feeR = feeBp(revI, spread()), costI = toLocal(E.cost, r), feeC = feeBp(costI, spread());
  if (revI > 0) post(st, key(st, K, 'rev'), 'cycle', memo + 'מכירות באוסטרליה', [['A:cash', revI - feeR], ['I:y:rev', -revI], ['X:y:fee', feeR]]); st.household.cash += revI - feeR; w.outN += revI - feeR;
  const p = pay(st, key(st, K, 'ops'), 'cycle', memo + 'עלויות הקו', 'X:y:ops', costI + feeC); w.inN += costI + feeC; const missed = (p.unpaid | 0) > 0 || (p.covered | 0) > 0; if (missed) { w.missM = st.month; w.missN += 1; }
  let intI = 0; for (const t of w.fund) { const i = pctBp(t.a, C.fund.retBp), v = toLocal(i, r); if (v > 0) { post(st, key(st, K, 'int:' + w.fund.indexOf(t)), 'cycle', memo + 'תשואה על הקרן', [['A:y:fund', v], ['I:y:int', -v]]); t.a += i; t.book += v; intI += v; } }
  const res = revI - feeR - costI - feeC + intI; if (res < 0) w.lossN += 1; w.incM = res > 0 ? st.month : w.incM; w.incV = res > 0 ? res : w.incV;
  if (w.contract) { w.contract.left -= 1; if (w.contract.left <= 0) w.contract = null; }
  w.hist.push([st.month, d, res]); if (w.hist.length > 36) w.hist.shift(); for (const b of w.buys) if (b.after == null && st.month - b.m >= 12) b.after = d;
  const need = ruleNeed(st, w), fv = fundValue(st, w), ruleOk = fv >= need; if (ruleOk) { w.fr0 += 1; if (w.fr0 > w.frBest) w.frBest = w.fr0; } else w.fr0 = 0;
  const h = w.hist, trail = h.slice(-12).reduce((s, x) => s + x[2], 0); if (h.length >= 12) w.yearBest = Math.max(w.yearBest, Math.floor(trail * 100 / U));
  const avg3 = Math.floor(h.slice(-3).reduce((s, x) => s + x[1], 0) / Math.min(3, h.length)), varOk = w.prem === 'use' && w.lab === 'contr';
  if (!w.ph && avg3 < C.goal.downBp) w.ph = { from: st.month, am0: w.am, n: 0, rule: true, bill: true, loss: false, vr: true };
  if (w.ph) { const P = w.ph; P.n += 1; P.rule = P.rule && ruleOk; P.bill = P.bill && !missed; P.loss = P.loss || res < 0; P.vr = P.vr && varOk;
    if (avg3 >= C.goal.upBp) { if (P.n >= C.goal.minM && P.am0 >= C.goal.warmM) { w.downs += 1; if (P.rule && P.bill) { w.mainOk += 1; w.done = 1; } if (P.vr && !P.loss && P.bill) { w.altOk += 1; w.done = 1; } } w.ph = null; } }
  w.last = { m: st.month, d, rev: revI - feeR, cost: costI + feeC, res, vol: E.vol, cap: E.cap, sold: E.cap > 0 ? Math.floor(E.vol * 10000 / E.cap) : 0, missed, ruleOk, fund: fv, need, contract: !!w.contract };
}
function onMonth(st, it) {
  const w = stateOf(st), k = it.data.k; if (!w || k !== w.k + 1) return { text: null };
  w.k = k; w.chain = false; if (live(w)) { w.am += 1; stepLine(st, w); }
  if (live(w)) { w.chain = true; schedule(st, { id: 'cy:' + (k + 1), due: it.due + MD, kind: ITEM.month, data: { k: k + 1 } }, { late: true }); }
  return { text: null };
}
export const handlers = Object.freeze({ [ITEM.month]: onMonth });

/* ------------------------------------------------------------------ what the goals, the screens and the other chapters read */
export const lessonDone = (st) => { const w = stateOf(st); return !!w && w.done === 1; };
export const lessonInfo = (st) => { const w = stateOf(st); return w ? { downs: w.downs, main: w.mainOk, alt: w.altOk, phase: w.ph ? w.ph.n : 0, rule: w.ph ? w.ph.rule : true, bill: w.ph ? w.ph.bill : true } : { downs: 0, main: 0, alt: 0, phase: 0, rule: true, bill: true }; };
export const fundRun = (st) => { const w = stateOf(st); return w ? w.frBest : 0; };
/** Best trailing twelve months' result, in hundredths of a month of the household. */
export const yearUnits = (st) => { const w = stateOf(st); return w ? w.yearBest : 0; };
export const months = (st) => { const w = stateOf(st); return w ? w.am : 0; };
export const monthPaid = (st) => { const w = stateOf(st); return !!w && w.hist.length > 0 && w.hist[w.hist.length - 1][0] >= st.month - 1; };
/** What the line made last month (when it made something): an income source for a non-bank lender. */
export const incomeFor = (st) => { const w = stateOf(st); return w && w.incM >= st.month - 1 && w.incM <= st.month ? w.incV : 0; };
const capValue = (w) => (w ? pctBp(w.capBook, Y().cap.saleBp) : 0);
/** What the household counts of the line: the fund at today's rate less a haircut and the capacity at what it would sell for (before any write-off); the book value. */
export const net = (st) => { const w = stateOf(st); return w && w.on && !w.closed && st.world && st.world.opened && st.world.opened[21] != null ? pctBp(fundValue(st, w), 10000 - Y().fund.hairBp) + capValue(w) : 0; };
export const bookNet = (st) => { const w = stateOf(st); return w ? fundBook(w) + w.capBook : 0; };
export const currencyLine = (st) => { const w = stateOf(st); if (!w || !w.on || w.closed || !w.fund.length) return null; const v = fundValue(st, w); return v > 0 ? { cur: 'AUD', name: Y().cur.AUD.name, long: v, short: 0, hedged: 0, net: v } : null; };
export const result = (st) => { const w = stateOf(st); return w ? w.outN + (w.on && !w.closed ? fundValue(st, w) + capValue(w) : 0) - w.inN : 0; };
export function view(st) {
  const C = Y(), w = stateOf(st); if (!w) return { on: false };
  const U = w.on ? idx(st, w, w.base) : unit(st), q = (s) => quote(st, s), sh = (s) => sheet(st, s) || [], r = rateAt(st, st.month), lv = live(w), fv = lv ? fundValue(st, w) : 0, fa = lv ? freeA(st, w) : 0;
  const open = q({ what: 'open' }), buy = q({ what: 'buy', n: 1 }), sell = q({ what: 'sell', n: 1 }), dep = q({ what: 'deposit', n: 1 }), wd = q({ what: 'withdraw', share: 10000 }), sp = q({ what: 'struct', which: 'prem' }), sl = q({ what: 'struct', which: 'lab' }), fw6 = q({ what: 'forward', n: 6 }), fw12 = q({ what: 'forward', n: 12 }), cl = q({ what: 'close' });
  return { on: true, live: lv, closed: w.closed, am: w.am, unit: U, steps: steps(w), start: C.ln.capSteps[0], max: C.ln.capSteps[1], add: w.add, prem: w.prem, lab: w.lab, rate: r,
    fund: { value: fv, free: toLocal(fa, r), locked: Math.max(0, fv - toLocal(fa, r)), need: lv ? ruleNeed(st, w) : 0, ok: lv && fv >= ruleNeed(st, w), tranches: w.fund.length, lockM: C.fund.lockM },
    contract: w.contract ? { left: w.contract.left, volBp: w.contract.vol, discBp: w.contract.disc } : null,
    past: w.hist.map((x) => ({ m: x[0], d: x[1], res: x[2] })), last: w.last, phase: lessonInfo(st), buys: w.buys.slice(-3).map((b) => ({ m: b.m, d: b.d, after: b.after })),
    can: { open: open.ok, whyOpen: open.ok ? null : open.text, buy: buy.ok, whyBuy: buy.ok ? null : buy.text, sell: sell.ok, whySell: sell.ok ? null : sell.text, deposit: dep.ok, whyDeposit: dep.ok ? null : dep.text, withdraw: wd.ok, whyWithdraw: wd.ok ? null : wd.text,
      prem: sp.ok, whyPrem: sp.ok ? null : sp.text, lab: sl.ok, whyLab: sl.ok ? null : sl.text, fw6: fw6.ok, fw12: fw12.ok, whyFw: fw6.ok ? null : fw6.text, close: cl.ok, whyClose: cl.ok ? null : cl.text },
    sheets: { open: open.ok ? sh({ what: 'open' }) : [], buy: sh({ what: 'buy', n: 1 }), sell: sh({ what: 'sell', n: 1 }), deposit: sh({ what: 'deposit', n: 1 }), withdraw: sh({ what: 'withdraw', share: 10000 }), prem: sh({ what: 'struct', which: 'prem' }), lab: sh({ what: 'struct', which: 'lab' }), fw6: sh({ what: 'forward', n: 6 }), fw12: sh({ what: 'forward', n: 12 }), close: sh({ what: 'close' }) },
    count: { fund: w.fr0, fundBest: w.frBest, fundNeed: C.goal.fundMonths, year: w.yearBest, yearNeed: C.goal.yearUnits * 100, done: !!w.done, downs: w.downs }, result: result(st) };
}
export function cProblems(st) {
  const p = [], bad = (m) => p.push('cycle ' + m), w = st.world && st.world.cy; if (w === undefined || w === null) return p;
  for (const k of ['cn', 'on', 'k', 'base', 'am', 'add', 'capBook', 'inN', 'outN', 'missN']) if (!isInt(w[k]) || w[k] < 0) bad(k);
  for (const t of w.fund) if (!isInt(t.a) || t.a <= 0 || !isInt(t.book) || t.book < 0) bad('fund tranche');
  const S = Y().ln.capSteps; if (w.on && !w.closed && (steps(w) < S[2] || steps(w) > S[1])) bad('steps'); if ((w.prem !== 'lease' && w.prem !== 'use') || (w.lab !== 'staff' && w.lab !== 'contr')) bad('structure');
  if (st.ledger && st.ledger.bal) { if (balance(st, 'A:y:fund') !== fundBook(w)) bad('ledger fund ' + balance(st, 'A:y:fund') + ' vs ' + fundBook(w)); if (balance(st, 'A:y:cap') !== w.capBook) bad('ledger capacity'); }
  if (w.contract && (w.contract.left < 1 || w.contract.left > 12)) bad('contract'); if (w.closed && (w.fund.length || w.capBook)) bad('closed with assets');
  return p;
}
