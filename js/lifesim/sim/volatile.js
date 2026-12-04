// מסלול חיים — CHAPTER 17: A VOLATILE MARKET (08-CHAPTERS-4-9 §0 G1–G12, rules ≥ 6). Pure: state in, state mutated; no DOM, no wall clock, no random stream (G7: every uncertain thing is a hash of the seed and a tag).
//   The player opens a branch in a high-inflation economy (the real, BRL) with capital controls. What is NEW is that money loses value just by standing still:
//   · PRICES — prices in reais rise every month (a hashed monthly rate, in phases); a price list does not move by itself, so the real price falls and the margin erodes. Repricing costs a fee and needs a few months between two repricings;
//     volume reacts to the REAL price, so a price set far above the index loses customers (nothing here pays to reprice more often than needed). A local customer may take part of the volume at a FIXED price (more volume, the price stays) or at a price LINKED to the index (a lag, less volume).
//   · THE REAL — the rate path is a hashed function of the seed and the month (it follows part of the inflation gap, with noise and a rare jump), starting at the month the chapter opens.
//   · CAPITAL CONTROLS — profit is earned in reais and stays in the branch. Sending it home (repatriation) has a monthly limit (a share of the household's own month), a fee and a transfer tax; a hashed episode (tight limits or a freeze, announced a month ahead) can come, and a reload cannot re-roll it.
//   · MONEY LEFT THERE — plain reais lose value to inflation; an inflation-linked deposit keeps up (index + a small real rate, taxed, an early exit costs a penalty). Local money is a currency position of the household (the currency book); an arrangement counts it at a haircut; non-bank credit counts only what was sent home.
//   · TWO PROFITS — the NOMINAL profit (what the books say in today's reais) and the REAL profit (the same, less what inflation took from the money held and the real yield of deposits): the goal reads the real one.
//   Nothing here can make money by itself: every conversion pays the spread, a transfer pays a fee and a tax, a deposit left early pays a penalty, the setup never comes back and a sale pays less than a few years of the branch's profit. Everything is a ledger entry with a key
//   m<month>:vo:<k>:<line> (A:vo:local, A:vo:dep, I:vo:sales / interest / sale / fxres, X:vo:goods / run / home / tax / fee / xtax / setup / fxres).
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
import { openLines, repriceLines, contractLines, repLines, injectLines, depLines, wdrLines, exitLines } from '../content/volatile.js';

const VO = () => ECON.v6.vo, isInt = Number.isSafeInteger, MD = CAL.monthDays;
export const ITEM = Object.freeze({ month: 'vo-month' });
export const stateOf = (st) => (st.world && st.world.vo ? st.world.vo : null);
export const opened = (st) => !!(rulesOf(st).v6 && st.world && st.world.opened && st.world.opened[17] != null);
const key = (st, k, line) => 'm' + st.month + ':vo:' + k + ':' + line, dkey = (st, w, line) => 'm' + st.month + ':vo:d' + w.hn + ':' + line;
const hashN = (st, tag) => (hashStr(st.seed + ':vo:' + tag) >>> 0);
const step3 = (h, [lo, hi, s]) => lo + s * ((h >>> 0) % ((hi - lo) / s + 1));
const sLocal = (x, r) => (x >= 0 ? toLocal(x, r) : -toLocal(-x, r)), clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x)), smul = (a, n, d) => (n >= 0 ? floorMulDiv(a, n, d) : -floorMulDiv(a, -n, d));

/* ------------------------------------------------------------------ the economy of the branch: pure functions of the seed and the month of opening */
const CACHE = new Map();
function pathOf(st) {
  const b = st.world.opened[17], id = String(st.seed >>> 0) + ':' + b; let P = CACHE.get(id);
  if (!P) { P = { r0: step3(hashN(st, 'r0'), VO().rate.band), rate: [], pi: [1000000], infl: [0], lvl: [1 + (hashN(st, 'l0') % 2)] }; P.rate.push(P.r0); CACHE.set(id, P); if (CACHE.size > 64) CACHE.delete(CACHE.keys().next().value); }
  return P;
}
function extend(st, P, a) {
  const R = VO().rate, I = VO().infl;
  for (let i = P.pi.length; i <= a; i++) {
    const ph = Math.floor((i - 1) / I.phase);
    while (P.lvl.length <= ph) { const prev = P.lvl[P.lvl.length - 1], s = hashN(st, 'ph:' + P.lvl.length) % 3 - 1; P.lvl.push(clamp(prev + s, 0, I.levels.length - 1)); }
    const infl = Math.max(10, I.levels[P.lvl[ph]] + Math.round((draw(st, 'vo:in:' + i) * 2 - 1) * I.noiseBp));
    const j = draw(st, 'vo:j:' + i), jump = j * 10000 < R.jumpBp ? R.jumpSize : j * 10000 < R.jumpBp + R.upBp ? -R.upSize : 0;
    const dep = Math.round((infl - R.ilsBp) * R.passBp / 10000 + (draw(st, 'vo:da:' + i) + draw(st, 'vo:db:' + i) - 1) * R.noiseBp) + jump, r = P.rate[i - 1];
    P.infl.push(infl); P.pi.push(P.pi[i - 1] + floorMulDiv(P.pi[i - 1], infl, 10000));
    P.rate.push(Math.max(floorMulDiv(P.r0, R.floorBp, 10000), r - (dep >= 0 ? floorMulDiv(r, dep, 10000) : -floorMulDiv(r, -dep, 10000))));
  }
}
const ageAt = (st, m) => Math.max(0, m - st.world.opened[17]);
const at = (st, m, f) => { const P = pathOf(st), a = ageAt(st, m); extend(st, P, a); return f(P, a); };
/** The real in ppm (agorot for one centavo) in month m; the price index in ppm (1 000 000 at the opening); the month's price rise in bp; the dollar-linked index (what a fixed amount of foreign money costs in reais, ppm of the opening). */
export const rateAt = (st, m) => at(st, m, (P, a) => P.rate[a]);
export const piAt = (st, m) => at(st, m, (P, a) => P.pi[a]);
export const inflAt = (st, m) => at(st, m, (P, a) => P.infl[a]);
export const dollarAt = (st, m) => at(st, m, (P, a) => floorMulDiv(P.r0, 1000000, P.rate[a]));
export const spot = (st) => rateAt(st, st.month);
/** The real fell by `fall` bp or more over the last `look` months (the pressure that makes controls more likely). */
export const fell = (st, m = st.month) => { const C = VO().ctl, a = rateAt(st, Math.max(st.world.opened[17], m - C.look)), b = rateAt(st, m); return b * 10000 < a * (10000 - C.fall); };

/* ------------------------------------------------------------------ the record */
const blank = (st) => ({ b: st.world.opened[17], hn: 0, on: 1, lv: 0, since: 0, am: 0, k: 0, chain: false, cap0: 0, pl: 0, plM: -9, cash: 0, book: 0, dep: null, ct: null, parc: 0, usd: 0, sweep: 0,
  rp: { m: -1, used: 0 }, ep: null, nt: null, recv: [], last: null, tail: [], run0: 0, rh: [], repCur: 0, best: 0, alt0: 0, done: 0, pr0: 0, prBest: 0, h0: 0, hBest: 0, inN: 0, outN: 0, repT: 0, nomS: [], hist: [], sold: false, paidM: -9, repM: -9, repLast: 0, opens: 0, reprices: 0, cts: 0, cpi0: 0 });
export function start(st) { if (!opened(st) || !st.world || st.world.vo) return false; st.world.vo = blank(st); remember(st, 'br', null, 'vo-open', { b: st.world.vo.b }); return true; }
const W = (st) => { if (!st.world.vo) st.world.vo = blank(st); return st.world.vo; };
const hist = (st, w, tag, n) => { w.hist.push([st.month, tag, n | 0]); if (w.hist.length > 24) w.hist.shift(); };
const live = (w) => !!w && w.lv > 0 && !w.sold;
const idx = (st, w, x) => mulDiv(x, st.macro.cpiPpm, w.cpi0 || st.macro.cpiPpm);
const chain = (st, w) => { if (!w.chain && (live(w) || w.cash > 0 || (w.dep && w.dep.bal > 0))) { w.chain = schedule(st, { id: 'vo:' + (w.k + 1), due: st.clock.day + MD, kind: ITEM.month, data: { k: w.k + 1 } }, { late: true }).ok !== false; } };
const unit = (st) => unitOf(st);
const sentYear = (w) => w.rh.reduce((t, x) => t + x, 0), sumTail = (w) => w.tail.reduce((s, x) => s + x, 0);

/* ------------------------------------------------------------------ the controls: the limit of the month, an episode and its notice */
export const limitState = (st) => { const w = stateOf(st); return w && w.ep ? (w.ep.kind === 2 ? 'freeze' : 'tight') : 'normal'; };
export function limitOf(st) {
  const w = stateOf(st), C = VO().ctl; if (!w) return { state: 'normal', gross: 0, used: 0, left: 0, notice: null };
  const state = limitState(st), full = pctBp(unit(st), C.limitBp), gross = state === 'freeze' ? 0 : state === 'tight' ? pctBp(full, C.tightBp) : full, used = w.rp.m === st.month ? w.rp.used : 0;
  return { state, gross, used, left: Math.max(0, gross - used), full, notice: w.nt ? { kind: w.nt.kind === 2 ? 'freeze' : 'tight', dur: w.nt.dur } : null, left0: w.ep ? Math.max(0, w.ep.to - w.k) : 0 };
}
function controls(st, w) {
  const C = VO().ctl;
  if (w.ep && w.k > w.ep.to) { w.ep = null; hist(st, w, 'ctl-end', 0); }
  if (w.nt && w.nt.from === w.k) { w.ep = { from: w.k, to: w.k + w.nt.dur - 1, kind: w.nt.kind }; w.nt = null; hist(st, w, 'ctl-' + w.ep.kind, w.ep.to - w.ep.from + 1); note(st, 'vo-ctl', w.ep.kind === 2 ? 'freeze' : 'tight'); }
  if (!w.ep && !w.nt && w.am >= 2) {
    const chance = C.chanceBp + (fell(st) ? C.pressBp : 0);
    if (draw(st, 'vo:ep:' + w.k) * 10000 < chance) { const kind = draw(st, 'vo:ek:' + w.k) * 10000 < C.freezeBp ? 2 : 1, dur = C.dur[0] + Math.floor(draw(st, 'vo:ed:' + w.k) * (C.dur[1] - C.dur[0] + 1)); w.nt = { from: w.k + 1, kind, dur }; hist(st, w, 'ctl-notice', kind); note(st, 'vo-ctl', 'notice'); }
  }
}

/* ------------------------------------------------------------------ opening the branch */
export function openQuote(st) {
  const w = stateOf(st), O = VO().open;
  if (!w || !opened(st)) return { ok: false, reason: 'closed', text: 'עוד אין שוק תנודתי להחליט עליו.' };
  if (live(w)) return { ok: false, reason: 'open', text: 'הסניף כבר פתוח.' };
  if (w.sold) return { ok: false, reason: 'sold', text: 'הסניף כבר נמכר.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא פותחים סניף חדש.' };
  const r = spot(st), base = pctBp(unit(st), O.setupBp), fee = feeBp(base, O.spreadBp), law = pctBp(unit(st), O.lawyerBp), total = base + fee + law, sales = pctBp(unit(st), O.salesBp);
  if (total > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לפתיחת סניף.' };
  return { ok: true, base, fee, law, total, sales, rate: r };
}
export const openSheet = (st) => { const q = openQuote(st); return q.ok ? openLines(q) : null; };
export function open(st) {
  const q = openQuote(st), w = stateOf(st); if (!q.ok) return w && live(w) ? { ok: true, repeat: true } : q;
  w.hn += 1; const D = (l) => dkey(st, w, l);
  post(st, D('setup'), 'volatile', 'שוק תנודתי — פתיחת סניף', [['X:vo:setup', q.base], ['X:vo:fee', q.fee + q.law], ['A:cash', -q.total]]); st.household.cash -= q.total; w.inN += q.total;
  w.cpi0 = st.macro.cpiPpm; w.lv = 1; w.since = 0; w.cap0 = toForeign(q.sales, q.rate); w.pl = piAt(st, st.month); w.plM = st.month; w.opens += 1; w.run0 = 0; w.alt0 = 0; w.pr0 = 0; w.h0 = 0;
  hist(st, w, 'open', q.total); note(st, 'vo-open', null); remember(st, 'br', null, 'vo-opened', {}); chain(st, w); return { ok: true, total: q.total };
}

/* ------------------------------------------------------------------ prices: repricing, a customer with a fixed or a linked price */
export const realPrice = (st, w) => (w && w.pl ? Math.floor(w.pl * 10000 / piAt(st, st.month)) : 10000);
export function repriceQuote(st, mode) {
  const w = stateOf(st), P = VO().price; if (!w || !live(w)) return { ok: false, reason: 'no-branch', text: 'אין סניף שאפשר לתמחר.' };
  if (!['cpi', 'plus'].includes(mode)) return { ok: false, reason: 'bad-spec', text: 'צריך לבחור איך מתמחרים.' };
  if (st.month < w.plM + P.cool) return { ok: false, reason: 'cool', text: 'תמחרו מחדש לפני זמן קצר. מחירון חדש כל חודשיים לכל היותר.' };
  const ci = piAt(st, st.month), target = mode === 'plus' ? ci + pctBp(ci, P.plusBp) : ci, now = realPrice(st, w), tbp = Math.floor(target * 10000 / ci);
  if (Math.abs(now - tbp) < 100) return { ok: false, reason: 'same', text: 'המחירון כבר עומד על זה.' };
  const fee = pctBp(unit(st), P.feeBp); if (fee > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לעדכון מחירון.' };
  return { ok: true, mode, fee, target, now, tbp, infl: inflAt(st, st.month), months: Math.max(0, st.month - w.plM) };
}
export const repriceSheet = (st, mode) => { const q = repriceQuote(st, mode); return q.ok ? repriceLines(q) : null; };
export function reprice(st, mode) {
  const q = repriceQuote(st, mode), w = stateOf(st); if (!q.ok) return q.reason === 'same' || (q.reason === 'cool' && w && w.plM === st.month) ? { ok: true, repeat: true } : q;
  w.hn += 1; post(st, dkey(st, w, 'price'), 'volatile-fee', 'שוק תנודתי — מחירון חדש', [['X:vo:fee', q.fee], ['A:cash', -q.fee]]); st.household.cash -= q.fee; w.inN += q.fee; w.pl = q.target; w.plM = st.month; w.reprices += 1; hist(st, w, 'price', q.tbp); note(st, 'vo-price', mode); return { ok: true, mode };
}
export function contractQuote(st, kind) {
  const w = stateOf(st), C = VO().ct; if (!w || !live(w)) return { ok: false, reason: 'no-branch', text: 'אין סניף שיכול לחתום.' };
  if (!['fixed', 'linked'].includes(kind)) return { ok: false, reason: 'bad-spec', text: 'צריך לבחור סוג חוזה.' };
  if (w.ct) return { ok: false, reason: 'busy', text: 'יש כבר חוזה עם לקוח מקומי. אחד בכל פעם.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא חותמים על התחייבות חדשה.' };
  const fee = pctBp(unit(st), C.feeBp); if (fee > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לעורך דין.' };
  const T = C[kind]; return { ok: true, kind, fee, shareBp: C.shareBp, volBp: T.volBp, term: T.term, lag: kind === 'linked' ? T.lag : 0, infl: inflAt(st, st.month) };
}
export const contractSheet = (st, kind) => { const q = contractQuote(st, kind); return q.ok ? contractLines(q) : null; };
export function contract(st, kind) {
  const q = contractQuote(st, kind), w = stateOf(st); if (!q.ok) return w && w.ct && w.ct.kind === kind ? { ok: true, repeat: true } : q;
  w.hn += 1; post(st, dkey(st, w, 'ct'), 'volatile-fee', 'שוק תנודתי — חוזה עם לקוח מקומי', [['X:vo:fee', q.fee], ['A:cash', -q.fee]]); st.household.cash -= q.fee; w.inN += q.fee;
  w.ct = { kind, pr: piAt(st, st.month), term: q.term, k: 0 }; w.cts += 1; hist(st, w, 'ct', kind === 'fixed' ? 1 : 2); note(st, 'vo-ct', kind); return { ok: true, kind };
}
export function setFlag(st, what, v) { const w = stateOf(st); if (!w || !['usd', 'parc'].includes(what)) return { ok: false, reason: 'bad-spec', text: 'אין הגדרה כזאת.' }; const x = v ? 1 : 0; if (w[what] === x) return { ok: true, repeat: true }; w[what] = x; w.hn += 1; hist(st, w, what, x); return { ok: true }; }
export function sweepSet(st, bp) { const w = stateOf(st); if (!w) return { ok: false, reason: 'closed', text: 'עוד אין סניף.' }; if (![0, 2500, 5000].includes(bp)) return { ok: false, reason: 'bad-spec', text: 'אין רמה כזאת.' }; if (w.sweep === bp) return { ok: true, repeat: true }; w.sweep = bp; w.hn += 1; return { ok: true }; }

/* ------------------------------------------------------------------ the local money: spending it, sending it home, putting ₪ in, a deposit */
const bookShare = (w, brl) => (brl >= w.cash ? w.book : floorMulDiv(w.book, brl, w.cash));
/** Pay `brl` centavos for `acct` from the branch's own money first, the rest from the household's account (at the rate and with the spread); a gain or a loss on the old rate is booked once. */
function spend(st, w, k, kind, memo, acct, brl) {
  if (brl <= 0) return 0; const r = spot(st), take = Math.min(w.cash, brl);
  if (take > 0) { const exp = ceilMulDiv(take, r, 1000000), bo = bookShare(w, take), d = bo - exp; post(st, key(st, k, acct.split(':').pop() + 'l'), kind, memo, [[acct, exp], ['A:vo:local', -bo], d === 0 ? null : [d > 0 ? 'X:vo:fxres' : 'I:vo:fxres', d]].filter(Boolean)); w.cash -= take; w.book -= bo; }
  const rest = brl - take; let h = 0;
  if (rest > 0) { const base = ceilMulDiv(rest, r, 1000000), fee = feeBp(base, VO().open.spreadBp); h = base + fee; pay(st, key(st, k, acct.split(':').pop() + 'h'), kind, memo + ' (מהחשבון)', acct, h); w.inN += h; }
  return h;
}
export function repQuote(st, share) {
  const w = stateOf(st), C = VO().ctl, bp = { a: 2500, b: 5000, all: 10000 }[share];
  if (!w) return { ok: false, reason: 'closed', text: 'עוד אין סניף.' }; if (!bp) return { ok: false, reason: 'bad-spec', text: 'צריך לבחור כמה להעביר.' };
  const L = limitOf(st);
  if (L.state === 'freeze') return { ok: false, reason: 'freeze', text: 'העברות לחו"ל מוקפאות עכשיו. הכסף נשאר בסניף עד שהחסימה מסתיימת.' };
  if (w.cash <= 0) return { ok: false, reason: 'none', text: 'אין ריאלים במזומן בסניף.' };
  if (L.left <= 0) return { ok: false, reason: 'limit', text: 'התקרה של החודש מלאה. אפשר להעביר שוב בחודש הבא.' };
  const r = spot(st); let brl = pctBp(w.cash, bp), base = toLocal(brl, r), capped = false; if (base > L.left) { brl = toForeign(L.left, r); base = toLocal(brl, r); capped = true; } if (brl <= 0 || base <= 0) return { ok: false, reason: 'none', text: 'הסכום קטן מדי להעברה.' };
  const fee = feeBp(base, VO().open.spreadBp + C.feeBp), tax = feeBp(base, C.taxBp), net = base - fee - tax, bo = bookShare(w, brl);
  return { ok: true, share, brl, base, fee, tax, net, bookOut: bo, rate: r, capped, state: L.state, left: L.left, gross: L.gross, notice: L.notice };
}
export const repSheet = (st, share) => { const q = repQuote(st, share); return q.ok ? repLines(q) : null; };
function repDo(st, w, q, k) {
  const d = q.bookOut - q.base;
  post(st, k, 'volatile-ctl', 'שוק תנודתי — העברה לישראל', [['A:cash', q.net], ['X:vo:fee', q.fee], ['X:vo:xtax', q.tax], ['A:vo:local', -q.bookOut], d === 0 ? null : [d > 0 ? 'X:vo:fxres' : 'I:vo:fxres', d]].filter(Boolean));
  st.household.cash += q.net; w.cash -= q.brl; w.book -= q.bookOut; w.outN += q.net; w.repT += q.net; w.repCur += q.net; if (w.repM !== st.month) w.repLast = 0; w.repLast += q.net; w.repM = st.month;
  if (w.rp.m !== st.month) w.rp = { m: st.month, used: 0 }; w.rp.used += q.base; hist(st, w, 'rep', q.net); note(st, 'vo-rep', q.state);
}
export function repatriate(st, share) { const q = repQuote(st, share), w = stateOf(st); if (!q.ok) return q; w.hn += 1; repDo(st, w, q, dkey(st, w, 'rep')); return { ok: true, net: q.net, capped: q.capped }; }
export function injectQuote(st, size) {
  const w = stateOf(st), bp = { a: 5000, b: 10000 }[size]; if (!w || !live(w)) return { ok: false, reason: 'no-branch', text: 'אין סניף שאפשר להעביר אליו.' }; if (!bp) return { ok: false, reason: 'bad-spec', text: 'צריך לבחור סכום.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא מעבירים כסף לחו"ל.' };
  const base = pctBp(unit(st), bp), fee = feeBp(base, VO().open.spreadBp), total = base + fee; if (total > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף.' };
  return { ok: true, size, base, fee, total, brl: toForeign(base, spot(st)), rate: spot(st) };
}
export const injectSheet = (st, size) => { const q = injectQuote(st, size); return q.ok ? injectLines(q) : null; };
export function inject(st, size) {
  const q = injectQuote(st, size), w = stateOf(st); if (!q.ok) return q; w.hn += 1;
  post(st, dkey(st, w, 'inj'), 'volatile-ctl', 'שוק תנודתי — העברת כסף לסניף', [['A:vo:local', q.base], ['X:vo:fee', q.fee], ['A:cash', -q.total]]); st.household.cash -= q.total; w.cash += q.brl; w.book += q.base; w.inN += q.total; hist(st, w, 'inject', q.total); return { ok: true, brl: q.brl };
}
export function depQuote(st, share) {
  const w = stateOf(st), bp = { a: 2500, b: 5000, all: 10000 }[share]; if (!w) return { ok: false, reason: 'closed', text: 'עוד אין סניף.' }; if (!bp) return { ok: false, reason: 'bad-spec', text: 'צריך לבחור כמה להפקיד.' };
  const brl = pctBp(w.cash, bp); if (brl <= 0) return { ok: false, reason: 'none', text: 'אין ריאלים במזומן להפקדה.' };
  const D = VO().dep; return { ok: true, share, brl, ils: toLocal(brl, spot(st)), bookOut: bookShare(w, brl), term: D.term, realBp: D.realBp, taxBp: D.taxBp, penBp: D.penBp, infl: inflAt(st, st.month) };
}
export const depSheet = (st, share) => { const q = depQuote(st, share); return q.ok ? depLines(q) : null; };
export function deposit(st, share) {
  const q = depQuote(st, share), w = stateOf(st); if (!q.ok) return q; w.hn += 1;
  post(st, dkey(st, w, 'dep'), 'volatile-dep', 'שוק תנודתי — הפקדה צמודה למדד', [['A:vo:dep', q.bookOut], ['A:vo:local', -q.bookOut]]); w.cash -= q.brl; w.book -= q.bookOut;
  w.dep = w.dep || { bal: 0, book: 0, m0: st.month }; w.dep.bal += q.brl; w.dep.book += q.bookOut; w.dep.m0 = st.month; hist(st, w, 'dep', q.brl); return { ok: true, brl: q.brl };
}
export function wdrQuote(st) {
  const w = stateOf(st), d = w && w.dep; if (!d || d.bal <= 0) return { ok: false, reason: 'none', text: 'אין הפקדה.' };
  const D = VO().dep, early = st.month < d.m0 + D.term, pen = early ? pctBp(d.bal, D.penBp) : 0; return { ok: true, brl: d.bal, pen, net: d.bal - pen, early, left: Math.max(0, d.m0 + D.term - st.month), penBp: D.penBp, ils: toLocal(d.bal - pen, spot(st)) };
}
export const wdrSheet = (st) => { const q = wdrQuote(st); return q.ok ? wdrLines(q) : null; };
export function withdraw(st) {
  const q = wdrQuote(st), w = stateOf(st); if (!q.ok) return q; w.hn += 1; const d = w.dep, penBook = q.pen > 0 ? floorMulDiv(d.book, q.pen, d.bal) : 0, bn = d.book - penBook;
  post(st, dkey(st, w, 'wdr'), 'volatile-dep', 'שוק תנודתי — משיכה מההפקדה', [['A:vo:local', bn], ['X:vo:fee', penBook], ['A:vo:dep', -d.book]].filter((x) => x[1] !== 0));
  w.cash += q.net; w.book += bn; w.dep = null; hist(st, w, 'wdr', q.net); return { ok: true, net: q.net };
}

/* ------------------------------------------------------------------ selling the branch */
export function exitQuote(st) {
  const w = stateOf(st), O = VO().open; if (!w || !live(w)) return { ok: false, reason: 'no-branch', text: 'אין סניף למכור.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא מוכרים כך.' };
  const per = w.tail.length ? Math.max(0, Math.floor(sumTail(w) / w.tail.length)) : 0, sale = Math.max(0, pctBp(per * 12, O.exitBp)), fee = feeBp(sale, O.exitFeeBp), net = sale - fee, r = spot(st);
  return { ok: true, sale, fee, net, ils: toLocal(net, r), setup: pctBp(unit(st), O.setupBp) };
}
export const exitSheet = (st) => { const q = exitQuote(st); return q.ok ? exitLines(q) : null; };
export function exit(st) {
  const q = exitQuote(st), w = stateOf(st); if (!q.ok) return w && w.sold ? { ok: true, repeat: true } : q; w.hn += 1; const r = spot(st), net = toLocal(q.net, r), fee = toLocal(q.fee, r);
  post(st, dkey(st, w, 'sale'), 'volatile', 'שוק תנודתי — מכירת הסניף', [['A:vo:local', net], ['X:vo:fee', fee], ['I:vo:sale', -(net + fee)]]); w.cash += q.net; w.book += net; w.lv = 0; w.sold = true; w.tail = []; w.ct = null; w.recv = [];
  hist(st, w, 'sold', q.net); note(st, 'vo-exit', null); chain(st, w); return { ok: true };
}

/* ------------------------------------------------------------------ one month of the branch */
function amounts(st, w) {
  const C = VO(), O = C.open, m = st.month, ci = piAt(st, m), gi = w.usd ? dollarAt(st, m) : ci, since = w.since, ramp = since <= O.ramp.length ? O.ramp[since - 1] : 10000;
  const season = 10000 + Math.round((draw(st, 'vo:s:' + w.k) * 2 - 1) * O.seasonBp), q0 = pctBp(pctBp(w.cap0, ramp), season);
  const rp = Math.floor(w.pl * 10000 / ci), vf = clamp(10000 - smul(C.price.elasBp, rp - 10000, 10000) + (w.parc ? C.parc.volBp : 0), C.price.volMin, C.price.volMax + C.parc.volBp);
  const ct = w.ct, share = ct ? C.ct.shareBp : 0, cb = ct ? C.ct[ct.kind].volBp : 0, cpr = ct ? (ct.kind === 'fixed' ? ct.pr : piAt(st, Math.max(w.b, m - C.ct.linked.lag))) : 0;
  const qS = pctBp(pctBp(q0, 10000 - share), vf), qC = pctBp(pctBp(q0, share), 10000 + cb), revS = floorMulDiv(qS, w.pl, 1000000), revC = floorMulDiv(qC, cpr, 1000000);
  const defer = w.parc ? pctBp(revS, C.parc.shareBp) : 0, goods = floorMulDiv(pctBp(qS + qC, O.goodsBp), gi, 1000000), run = floorMulDiv(pctBp(w.cap0, O.runBp), ci, 1000000);
  return { ci, rp, vf, qS, qC, revS, revC, defer, goods, run, home: idx(st, w, pctBp(pctBp(unit(st), O.salesBp), O.homeBp)), infl: inflAt(st, m) };
}
function stepBranch(st, w) {
  const C = VO(), a = amounts(st, w), r = spot(st), K = w.k, memo = 'שוק תנודתי — הסניף', U = unit(st);
  let inst = 0; if (w.recv.length) { inst = w.recv.shift(); }
  const per = Math.floor(a.defer / C.parc.n); if (a.defer > 0) { for (let i = 0; i < C.parc.n; i++) { if (w.recv.length <= i) w.recv.push(0); w.recv[i] += per; } }
  const R = a.revS - a.defer + a.revC + inst, cashOpen = w.cash, depOpen = w.dep ? w.dep.bal : 0;
  if (R > 0) { const base = toLocal(R, r); post(st, key(st, K, 'sales'), 'volatile', memo + ' — מכירות', [['A:vo:local', base], ['I:vo:sales', -base]]); w.cash += R; w.book += base; }
  spend(st, w, K, 'volatile', memo + ' — סחורה', 'X:vo:goods', a.goods); spend(st, w, K, 'volatile', memo + ' — צוות ומשרד בסניף', 'X:vo:run', a.run);
  if (a.home > 0) { pay(st, key(st, K, 'home'), 'volatile', memo + ' — עלויות בבית', 'X:vo:home', a.home); w.inN += a.home; }
  const homeB = toForeign(a.home, r), op = R - a.goods - a.run - homeB, tax = op > 0 ? pctBp(op, C.open.taxBp) : 0; if (tax > 0) spend(st, w, K, 'volatile', memo + ' — מס מקומי', 'X:vo:tax', tax);
  let dInt = 0; if (w.dep && w.dep.bal > 0) { const D = C.dep, gross = pctBp(w.dep.bal, a.infl + D.realBp), net = gross - pctBp(gross, D.taxBp), base = toLocal(net, r); if (base > 0) { post(st, key(st, K, 'dint'), 'volatile-dep', memo + ' — ריבית על ההפקדה', [['A:vo:dep', base], ['I:vo:interest', -base]]); w.dep.bal += net; w.dep.book += base; } dInt = net; }
  const nom = op - tax, erosion = pctBp(cashOpen, a.infl) + pctBp(depOpen, a.infl), real = nom - erosion + dInt;
  w.last = { m: st.month, R, op, nom, real, rp: a.rp, infl: a.infl, rate: r, nomIls: sLocal(nom, r), realIls: sLocal(real, r), margin: R > 0 ? Math.floor(real * 10000 / R) : 0, goods: a.goods + a.run, vf: a.vf };
  w.paidM = st.month; w.tail.push(op); if (w.tail.length > 3) w.tail.shift(); w.nomS.push([w.last.nomIls, w.last.realIls]); if (w.nomS.length > 12) w.nomS.shift();
  if (real > 0) { w.run0 += 1; } else { w.run0 = 0; }
  w.rh.push(w.repCur); w.repCur = 0; if (w.rh.length > C.goal.months) w.rh.shift();
  const need = pctBp(U, C.goal.repBp), idle = toLocal(w.cash, r), idleOk = idle <= pctBp(toLocal(a.goods + a.run, r), C.goal.idleBp), saveOk = toLocal(w.cash + (w.dep ? w.dep.bal : 0), r) >= pctBp(U, C.goal.altBp);
  if (w.run0 >= C.goal.months && sentYear(w) >= need) w.done = 1; if (w.run0 > w.best) w.best = w.run0;
  if (real > 0 && idleOk && saveOk) { w.alt0 += 1; if (w.alt0 >= C.goal.months) w.done = 1; } else w.alt0 = 0;
  if (Math.abs(a.rp - 10000) <= C.goal.priceBand) { w.pr0 += 1; if (w.pr0 > w.prBest) w.prBest = w.pr0; } else w.pr0 = 0;
  if (idleOk) { w.h0 += 1; if (w.h0 > w.hBest) w.hBest = w.h0; } else w.h0 = 0;
  if (w.ct) { w.ct.k += 1; if (w.ct.k >= w.ct.term) { hist(st, w, 'ct-end', 0); w.ct = null; } }
}
function onMonth(st, it) {
  const w = stateOf(st), k = it.data.k; if (!w || k !== w.k + 1) return { text: null };
  w.k = k; w.chain = false; const was = w.lv > 0 && !w.sold;
  if (was) { w.am += 1; w.since += 1; }
  controls(st, w);
  if (was) { stepBranch(st, w); if (w.sweep > 0) { const q = repQuote(st, w.sweep === 2500 ? 'a' : 'b'); if (q.ok) repDo(st, w, q, key(st, w.k, 'sweep')); } }
  else if (w.dep && w.dep.bal > 0) { const a = inflAt(st, st.month), g = pctBp(w.dep.bal, a + VO().dep.realBp), net = g - pctBp(g, VO().dep.taxBp), base = toLocal(net, spot(st)); if (base > 0) { post(st, key(st, w.k, 'dint'), 'volatile-dep', 'שוק תנודתי — ריבית על ההפקדה', [['A:vo:dep', base], ['I:vo:interest', -base]]); w.dep.bal += net; w.dep.book += base; } }
  if (live(w) || w.cash > 0 || (w.dep && w.dep.bal > 0)) { w.chain = true; schedule(st, { id: 'vo:' + (k + 1), due: it.due + MD, kind: ITEM.month, data: { k: k + 1 } }, { late: true }); }
  return { text: null };
}
export const handlers = Object.freeze({ [ITEM.month]: onMonth });

/* ------------------------------------------------------------------ what the goals, the screens and the other chapters read */
export const lessonRun = (st) => { const w = stateOf(st); return w ? (w.done ? VO().goal.months : Math.max(w.run0, w.alt0)) : 0; };
export const lessonDone = (st) => { const w = stateOf(st); return !!w && w.done === 1; };
/** What was sent home in the last twelve months (the lesson's second part). */
export const sentLately = (st) => { const w = stateOf(st); return w ? sentYear(w) + w.repCur : 0; };
export const priceRun = (st) => { const w = stateOf(st); return w ? w.prBest : 0; };
export const holdRun = (st) => { const w = stateOf(st); return w ? w.hBest : 0; };
export const months = (st) => { const w = stateOf(st); return w ? w.am : 0; };
export const monthPaid = (st) => { const w = stateOf(st); return !!w && w.paidM >= st.month - 1; };
const localIls = (st, w) => (w ? toLocal(w.cash + (w.dep ? w.dep.bal : 0), spot(st)) : 0);
/** What the household counts of the local money: today's value with a haircut (an arrangement and the net worth read it); the book value. */
export const net = (st) => { const w = stateOf(st); return w && st.world && st.world.opened && st.world.opened[17] != null ? pctBp(localIls(st, w), 10000 - VO().hair.bp) : 0; };
export const bookNet = (st) => { const w = stateOf(st); return w ? w.book + (w.dep ? w.dep.book : 0) : 0; };
/** What the branch sent home last month (earned income for a non-bank lender: money in the account, not money stuck over there). */
export const incomeFor = (st) => { const w = stateOf(st); return w && w.repM >= st.month - 1 && w.repM <= st.month ? w.repLast : 0; };
/** The local money as a line of the currency book: today's value in shekels. */
export const currencyLine = (st) => { const w = stateOf(st); if (!w || (!w.cash && !w.dep)) return null; const v = localIls(st, w); return { cur: 'BRL', name: 'ריאל ברזילאי', long: v, short: 0, hedged: 0, net: v }; };
export const result = (st) => { const w = stateOf(st); return w ? w.outN + localIls(st, w) - w.inN : 0; };
export function view(st) {
  const C = VO(), w = stateOf(st); if (!w) return { on: false };
  const L = limitOf(st), r = spot(st), U = unit(st), lv = live(w), d = w.dep;
  const sh = { open: openSheet(st), repA: repSheet(st, 'a') || [], repB: repSheet(st, 'b') || [], repAll: repSheet(st, 'all') || [], injA: injectSheet(st, 'a') || [], injB: injectSheet(st, 'b') || [], depA: depSheet(st, 'a') || [], depB: depSheet(st, 'b') || [], depAll: depSheet(st, 'all') || [], wdr: wdrSheet(st) || [], exit: exitSheet(st) || [] };
  const tail = w.nomS.reduce((s, x) => [s[0] + x[0], s[1] + x[1]], [0, 0]);
  return { on: true, live: lv, sold: w.sold, am: w.am, rate: r, rate0: pathOf(st).r0, infl: inflAt(st, st.month), pi: piAt(st, st.month), rp: realPrice(st, w), plAgo: Math.max(0, st.month - w.plM), unit: U, fell: fell(st),
    can: { open: openQuote(st).ok, why: openQuote(st).ok ? null : openQuote(st).text, repA: repQuote(st, 'a').ok, repB: repQuote(st, 'b').ok, repAll: repQuote(st, 'all').ok, whyRep: repQuote(st, 'a').ok ? null : repQuote(st, 'a').text, injA: injectQuote(st, 'a').ok, injB: injectQuote(st, 'b').ok, whyInj: injectQuote(st, 'a').ok ? null : injectQuote(st, 'a').text,
      depA: depQuote(st, 'a').ok, depB: depQuote(st, 'b').ok, depAll: depQuote(st, 'all').ok, wdr: wdrQuote(st).ok, exit: exitQuote(st).ok, cpi: repriceQuote(st, 'cpi').ok, plus: repriceQuote(st, 'plus').ok, whyPrice: repriceQuote(st, 'cpi').ok ? null : repriceQuote(st, 'cpi').text, fixed: contractQuote(st, 'fixed').ok, linked: contractQuote(st, 'linked').ok, whyCt: contractQuote(st, 'fixed').ok ? null : contractQuote(st, 'fixed').text },
    sheets: sh, limit: L, cash: { brl: w.cash, ils: toLocal(w.cash, r), book: w.book }, dep: d ? { brl: d.bal, ils: toLocal(d.bal, r), left: Math.max(0, d.m0 + C.dep.term - st.month) } : null, ct: w.ct ? { kind: w.ct.kind, left: Math.max(0, w.ct.term - w.ct.k) } : null, parc: w.parc, usd: w.usd, sweep: w.sweep,
    last: w.last, trailing: { nom: tail[0], real: tail[1], n: w.nomS.length }, count: { run: w.run0, alt: w.alt0, need: C.goal.months, rep: sentYear(w) + w.repCur, repNeed: pctBp(U, C.goal.repBp), done: !!w.done }, result: result(st), sent: w.repT, local: localIls(st, w) };
}
export function voProblems(st) {
  const p = [], bad = (m) => p.push('volatile ' + m), w = st.world && st.world.vo; if (w === undefined || w === null) return p;
  for (const k of ['hn', 'lv', 'since', 'am', 'k', 'cash', 'book', 'run0', 'repCur', 'best', 'alt0', 'inN', 'outN', 'repT']) if (!isInt(w[k]) || w[k] < 0) bad(k);
  if (w.lv > 1) bad('lv'); if (w.dep && (!isInt(w.dep.bal) || w.dep.bal < 0 || !isInt(w.dep.book) || w.dep.book < 0)) bad('deposit'); if (w.ct && !['fixed', 'linked'].includes(w.ct.kind)) bad('contract');
  if (st.ledger && st.ledger.bal) { if (balance(st, 'A:vo:local') !== w.book) bad('ledger local'); if (balance(st, 'A:vo:dep') !== (w.dep ? w.dep.book : 0)) bad('ledger deposit'); }
  return p;
}
