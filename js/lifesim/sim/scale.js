// מסלול חיים — CHAPTER 15: A BIG MARKET (08-CHAPTERS-4-9 §0 G1–G12, rules ≥ 6). Pure: state in, state mutated; no DOM, no wall clock, no random stream (G7: every uncertain thing is a hash of the seed and a tag).
//   The player grows an arm of the life in the United States, in three sizes; every step up costs money that never comes back and is paid one of three ways, each with a price and none "the" answer:
//   · ORGANIC — from the account (own cash only; slow, nobody has a say);
//   · DEBT — a bank loan for most of the step: prime + a spread, equal instalments, COVENANTS tested every quarter (the profit of the quarter covers its debt service, and the account keeps a cash cushion). A failed test is a warning;
//     a second one in a row and the bank acts, by a hash of the loan and the test: raises the spread, or calls the loan (the rest is due now — what cannot be paid becomes an unpaid bill, with everything that follows);
//   · EQUITY — an investor pays half of the step for a share of the arm: a price from the projected profit (a hashed band), a seat on the board that must approve new debt and an exclusive distributor, a liquidation preference (on a sale the
//     investor first gets back what it paid in, or its share if that is more), a milestone a year later (missed = more shares: a ratchet), and a share of every month's profit until the share is bought back (at the greater of 1.3 × what was paid in and the share of today's value).
//   A distributor abroad (reach and a lower cost against a margin; an exclusive one: more reach, a lower margin, a long term and a penalty). A claim in dollars by hash (a commercial dispute, never an injury): settle now, fight (a verdict by hash) or let it default;
//   a legal reserve the player may build (a share of the sales moved aside; it pays claims first and is not counted by the covenant's cash test). A partnership (chapter 4) in the shop takes its share of the arm's profit; nothing is lent during an arrangement.
//   The dollar is the dollar of sim/franchise.js (usdAt: a pure function of the seed and the month). Nothing here can make money by itself: a step never comes back, a sale pays less than the step cost, a raise bought back costs more than it brought,
//   a loan costs interest and a fee, every conversion pays the spread, and a reload cannot re-roll a test, a claim, a verdict or a rate (hashes of the seed, the record and the month). Everything is a ledger entry with a key m<month>:sc:<k>:<line>
//   (X:sc:setup / fee / run / goods / home / tax / interest / dist / ptn / inv / claim, I:sc:sales / sale, L:sc:loan, L:sc:eq, A:sc:legal).
import { post, balance } from '../ledger.js';
import { schedule } from '../clock.js';
import { ECON, rulesOf } from '../content/economy.js';
import { CAL } from '../content/calendar.js';
import { pctBp, mulDiv, monthInterest } from '../money.js';
import { hashStr } from '../rng.js';
import { draw, toLocal, toForeign, floorMulDiv, ceilMulDiv, feeBp } from './invest.js';
import { pay } from './credit.js';
import { unitOf, activeOf } from './partnership.js';
import { taxOn } from './work.js';
import { note } from './util.js';
import { remember } from './history.js';
import { usdAt } from './franchise.js';
import { stepLines, loanLines, eqLines, distLines, claimLines, exitLines, buyLines, repayLines, KIND_CLAIM } from '../content/scale.js';

const SC = () => ECON.v6.sc, isInt = Number.isSafeInteger, MD = CAL.monthDays;
export const ITEM = Object.freeze({ month: 'sc-month' });
export const stateOf = (st) => (st.world && st.world.sc ? st.world.sc : null);
export const opened = (st) => !!(rulesOf(st).v6 && st.world && st.world.opened && st.world.opened[15] != null);
const key = (st, k, line) => 'm' + st.month + ':sc:' + k + ':' + line, dkey = (st, w, line) => 'm' + st.month + ':sc:d' + w.hn + ':' + line;
const hashN = (st, tag) => (hashStr(st.seed + ':sc:' + tag) >>> 0);
const step3 = (h, [lo, hi, s]) => lo + s * ((h >>> 0) % ((hi - lo) / s + 1));
export const spot = (st) => usdAt(st, st.month);
const blank = (st) => ({ b: st.world.opened[15], hn: 0, on: 1, invN: 1, invM: st.month, lv: 0, since: 0, am: 0, k: 0, chain: false, T: 0, Tp: 0, run: 0, home: 0, cpi0: st.macro.cpiPpm, rate0: 0,
  loan: null, inv: null, dist: null, lg: { bp: 0, bal: 0 }, claim: null, cl: { n: 0, paid: 0, won: 0, lost: 0, def: 0, ans: 0 }, best: 0, altBest: 0, run0: 0, alt0: 0, pl: 0, paidM: -9, sold: false, hist: [], tail: [], last: null, loans: 0, eqs: 0, steps: 0 });
export function start(st) { if (!opened(st) || !st.world || st.world.sc) return false; st.world.sc = blank(st); remember(st, 'us', null, 'sc-open', { b: st.world.sc.b }); return true; }
const W = (st) => { if (!st.world.sc) st.world.sc = blank(st); return st.world.sc; };
const hist = (st, w, tag, n) => { w.hist.push([st.month, tag, n | 0]); if (w.hist.length > 24) w.hist.shift(); };
const live = (w) => !!w && w.lv > 0 && !w.sold;
const idx = (w, x, st) => mulDiv(x, st.macro.cpiPpm, w.cpi0);
const chain = (st, w) => { if (!w.chain && (live(w) || (w.loan && w.loan.rem > 0) || w.claim)) { w.chain = schedule(st, { id: 'sc:' + (w.k + 1), due: st.clock.day + MD, kind: ITEM.month, data: { k: w.k + 1 } }, { late: true }).ok !== false; } };
const cashLeft = (st) => st.household.cash;

/* ------------------------------------------------------------------ the offers (pure functions of the seed and the offer's number) */
export function loanTerms(st) { const C = SC().debt, h = hashN(st, 'loan'); return { spr: C.spreadBp + step3(h >>> 3, [0, 150, 50]), cov: C.covBp + step3(h >>> 9, [0, 2000, 500]) }; }
export const loanRateBp = (st, l) => st.macro.primeBp + l.spr + l.raised;
export function invOffer(st) { const w = stateOf(st), C = SC().eq; if (!w || !opened(st) || w.invN > C.offerMax || st.month < w.invM) return null; return { n: w.invN, band: step3(hashN(st, 'inv:' + w.invN) >>> 5, C.valBand) }; }
const marginBp = () => 10000 - SC().lvl.goodsBp - SC().lvl.runBp - SC().lvl.homeBp;
const salesOf = (st, L) => pctBp(unitOf(st), SC().lvl.mulBp[L]);
const valueOfYear = (profitMonth) => pctBp(profitMonth * 12, SC().eq.valMul);      // what an investor pays for a year of a month's profit

/* ------------------------------------------------------------------ one step up: the quote and the deal */
/** The numbers of taking the arm to level `L` (default: the next) paid `fin` = 'own' | 'debt' | 'equity'. */
export function stepQuote(st, fin, L) {
  const C = SC(), w = stateOf(st); L = L || (w ? w.lv + 1 : 1);
  if (!w || !opened(st)) return { ok: false, reason: 'closed', text: 'עוד אין שוק גדול להחליט עליו.' };
  if (w.sold) return { ok: false, reason: 'sold', text: 'הפעילות בארה"ב נמכרה.' };
  if (L !== w.lv + 1 || L > 3) return { ok: false, reason: 'level', text: L > 3 ? 'זה כבר הגודל המלא.' : 'אפשר לעלות רק שלב אחד בכל פעם.' };
  if (!['own', 'debt', 'equity'].includes(fin)) return { ok: false, reason: 'bad-spec', text: 'צריך לבחור איך משלמים.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא לוקחים הלוואה, לא מוכרים חלק ולא מתחייבים להשקעה חדשה.' };
  const base = pctBp(unitOf(st), C.lvl.costBp[L]), fee = feeBp(base, C.lvl.spreadBp), total = base + fee, q = { ok: true, L, fin, base, fee, total, sales: salesOf(st, L), rate: spot(st), arrange: 0, down: total };
  if (fin === 'debt') {
    if (w.loan) return { ok: false, reason: 'loan', text: 'יש כבר הלוואה פעילה לפעילות בארה"ב. אחת בכל פעם.' };
    if (w.inv) return { ok: false, reason: 'approval', text: 'למשקיע יש מושב בדירקטוריון, וחוב חדש צריך את האישור שלו. קודם קונים בחזרה את החלק שלו.' };
    const T = loanTerms(st), P = pctBp(total, C.debt.ltvBp), arr = pctBp(P, C.debt.feeBp), inst = Math.ceil(P / C.debt.months), rateBp = st.macro.primeBp + T.spr;
    Object.assign(q, { P, arr, down: total - P + arr, spr: T.spr, cov: T.cov, rateBp, inst, first: inst + monthInterest(P, rateBp), months: C.debt.months, cashM: C.debt.cashM });
  } else if (fin === 'equity') {
    const o = invOffer(st); if (w.inv) return { ok: false, reason: 'investor', text: 'יש כבר משקיע בפעילות. אחד בכל פעם.' };
    if (!o) return { ok: false, reason: 'no-offer', text: 'אין משקיע שמוכן לשבת עכשיו. הצעה חדשה מגיעה בעוד חודשיים.' };
    const put = pctBp(total, C.eq.eqBp), deal = pctBp(put, C.eq.dealBp), pre = pctBp(valueOfYear(pctBp(q.sales, marginBp())), o.band), bp = floorMulDiv(put, 10000, pre + put);
    Object.assign(q, { n: o.n, put, deal, pre, shareBp: bp, down: total - put + deal, pref: pctBp(put, C.eq.prefBp), mile: pctBp(q.sales, C.eq.mileBp), mileMonths: C.eq.mileMonths, ratchetBp: C.eq.ratchetBp, buy: pctBp(put, C.eq.buyBp) });
  }
  if (q.down > cashLeft(st)) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לחלק שמשלמים מהכיס.', q };
  return q;
}
export const stepSheet = (st, fin, L) => { const q = stepQuote(st, fin, L); return q.ok ? stepLines(q) : null; };
export function step(st, fin, L) {
  const q = stepQuote(st, fin, L), w = stateOf(st);
  if (!q.ok) return w && L && w.lv >= L ? { ok: true, repeat: true } : q;
  const C = SC(), U = unitOf(st), rate = spot(st), memo = 'שוק גדול — ' + (q.L === 1 ? 'פתיחה' : 'שלב ' + q.L);
  w.hn += 1; const D = (l) => dkey(st, w, l);
  if (fin === 'debt') {
    post(st, D('loan'), 'scale-loan', memo + ' — הלוואה מהבנק', [['A:cash', q.P - q.arr], ['X:sc:fee', q.arr], ['L:sc:loan', -q.P]]); st.household.cash += q.P - q.arr; w.pl -= q.arr;
    w.loan = { id: 'l' + (hashN(st, 'lid:' + w.hn) >>> 0).toString(36).slice(0, 6), P: q.P, rem: q.P, inst: q.inst, left: C.debt.months, spr: q.spr, cov: q.cov, raised: 0, br: 0, tests: 0, called: 0, k: 0, last: null }; w.loans += 1;
  } else if (fin === 'equity') {
    post(st, D('eq'), 'scale-equity', memo + ' — כסף ממשקיע', [['A:cash', q.put - q.deal], ['X:sc:fee', q.deal], ['L:sc:eq', -q.put]]); st.household.cash += q.put - q.deal; w.pl -= q.deal;
    w.inv = { id: 'i' + (hashN(st, 'iid:' + w.hn) >>> 0).toString(36).slice(0, 6), bp: q.shareBp, put: q.put, pre: q.pre, mile: q.mile, lvl: q.L, m0: w.am, met: null, k: 0, paid: 0 }; w.eqs += 1; w.invN += 1; w.invM = st.month + 2;
  }
  post(st, D('setup'), 'scale', memo + ' — הקמה והתאמה', [['X:sc:setup', q.base], ['X:sc:fee', q.fee], ['A:cash', -q.total]]); st.household.cash -= q.total; w.pl -= q.base + q.fee;
  const prev = live(w) ? idx(w, w.T, st) : 0;
  w.Tp = prev; w.cpi0 = st.macro.cpiPpm; w.rate0 = rate; w.T = toForeign(q.sales, rate); w.run = toForeign(pctBp(q.sales, C.lvl.runBp), rate); w.home = pctBp(q.sales, C.lvl.homeBp); w.lv = q.L; w.since = 0; w.steps += 1;
  w.run0 = 0; w.alt0 = 0; hist(st, w, 'step' + q.L + fin[0], q.total); note(st, 'sc-step', fin); remember(st, 'us', null, 'sc-step', { L: q.L, fin }); chain(st, w);
  return { ok: true, L: q.L, fin, total: q.total };
}

/* ------------------------------------------------------------------ the loan: instalments, covenants, the bank's action; early repayment */
export function repayQuote(st, part) {
  const w = stateOf(st), l = w && w.loan; if (!l || l.rem <= 0) return { ok: false, reason: 'no-loan', text: 'אין הלוואה פעילה.' };
  const bp = part === 'all' ? 10000 : 2500, amt = part === 'all' ? l.rem : Math.min(l.rem, pctBp(l.P, 2500)), fee = pctBp(amt, SC().debt.prepayBp);
  if (amt + fee > cashLeft(st)) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף להחזר.' };
  return { ok: true, part: part === 'all' ? 'all' : 'part', amt, fee, rem: l.rem - amt, bp };
}
export const repaySheet = (st, part) => { const q = repayQuote(st, part); return q.ok ? repayLines(q) : null; };
export function repay(st, part) {
  const q = repayQuote(st, part), w = stateOf(st); if (!q.ok) return q;
  w.hn += 1; const D = (l) => dkey(st, w, l);
  post(st, D('repay'), 'scale-loan', 'שוק גדול — החזר מוקדם של ההלוואה', [['L:sc:loan', q.amt], ['X:sc:fee', q.fee], ['A:cash', -(q.amt + q.fee)]]); st.household.cash -= q.amt + q.fee; w.pl -= q.fee;
  w.loan.rem -= q.amt; if (w.loan.rem <= 0) { w.loan = null; hist(st, w, 'paidoff', 0); } else hist(st, w, 'repay', q.amt);
  return { ok: true, amt: q.amt };
}
function serviceLoan(st, w, l) {
  const k = key, memo = 'שוק גדול — הלוואה', int = monthInterest(l.rem, loanRateBp(st, l)), inst = Math.min(l.rem, l.k + 1 >= l.left ? l.rem : l.inst);
  l.k += 1; pay(st, k(st, w.k, 'int'), 'scale-loan', memo + ' — ריבית (פריים ועוד ' + (l.spr + l.raised) / 100 + '%)', 'X:sc:interest', int); w.pl -= int;
  pay(st, k(st, w.k, 'prin'), 'scale-loan', memo + ' — החזר קרן', 'L:sc:loan', inst); l.rem -= inst; return int + inst;
}
function testCovenant(st, w, l, op3, svc3) {
  const C = SC().debt, U = unitOf(st), ok1 = svc3 <= 0 || op3 * 10000 >= l.cov * svc3, ok2 = st.household.cash >= C.cashM * U, ok = ok1 && ok2;
  l.tests += 1; l.last = { k: w.k, ok, prof: ok1, cash: ok2 };
  if (ok) { l.br = 0; note(st, 'sc-cov', 'ok'); return; }
  l.br += 1; note(st, 'sc-cov', 'breach'); hist(st, w, 'breach', l.br);
  if (l.br < 2) return;
  const raise = l.raised / C.raiseBp < C.maxRaise && draw(st, 'sc:cov:' + l.id + ':' + l.tests) * 10000 < C.raiseChance;
  if (raise) { l.raised += C.raiseBp; l.br = 0; hist(st, w, 'raise', l.raised); note(st, 'sc-bank', 'raise'); return; }
  const due = l.rem; l.called = 1; pay(st, key(st, w.k, 'call'), 'scale-loan', 'שוק גדול — הבנק דרש את כל ההלוואה', 'L:sc:loan', due); l.rem = 0; hist(st, w, 'call', due); note(st, 'sc-bank', 'call'); w.run0 = 0; w.alt0 = 0; w.loan = null;
}

/* ------------------------------------------------------------------ the distributor */
export function distQuote(st, ex) {
  const C = SC().dist, w = stateOf(st), i = ex ? 1 : 0; if (!w || !live(w)) return { ok: false, reason: 'no-arm', text: 'מפיץ אפשר לקחת רק כשיש פעילות בארה"ב.' };
  if (w.dist) return { ok: false, reason: 'busy', text: 'יש כבר מפיץ. אחד בכל פעם.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא חותמים על התחייבות חדשה.' };
  if (ex && w.inv) return { ok: false, reason: 'approval', text: 'למשקיע יש מושב בדירקטוריון, ומפיץ בלעדי צריך את האישור שלו.' };
  const sales = pctBp(salesOf(st, w.lv), 10000), fee = pctBp(unitOf(st), SC().legal.lawyerBp);
  if (fee > cashLeft(st)) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון כסף לשכר טרחה של עורך דין.' };
  return { ok: true, ex: !!ex, reachBp: C.reachBp[i], marginBp: C.marginBp[i], cutBp: C.cutBp[i], term: C.term[i], penalty: C.penaltyMonths[i], fee, sales };
}
export const distSheet = (st, ex) => { const q = distQuote(st, ex); return q.ok ? distLines(q) : null; };
export function distSign(st, ex) {
  const q = distQuote(st, ex), w = stateOf(st); if (!q.ok) return w && w.dist && !!w.dist.ex === !!ex ? { ok: true, repeat: true } : q;
  w.hn += 1; post(st, dkey(st, w, 'fee'), 'scale-fee', 'שוק גדול — עורך דין להסכם מפיץ', [['X:sc:fee', q.fee], ['A:cash', -q.fee]]); st.household.cash -= q.fee; w.pl -= q.fee;
  w.dist = { id: 'd' + (hashN(st, 'did:' + w.hn) >>> 0).toString(36).slice(0, 6), ex: q.ex, reachBp: q.reachBp, marginBp: q.marginBp, cutBp: q.cutBp, term: q.term, k: 0, pen: q.penalty, lastMargin: 0 }; hist(st, w, 'dist', q.ex ? 1 : 0); note(st, 'sc-dist', q.ex ? 'ex' : 'open');
  return { ok: true };
}
export function distEndQuote(st) { const w = stateOf(st), d = w && w.dist; if (!d) return { ok: false, reason: 'no-dist', text: 'אין מפיץ.' }; const pen = d.ex && d.k < d.term ? d.lastMargin * d.pen : 0; if (pen > cashLeft(st)) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון כסף לקנס היציאה.' }; return { ok: true, pen, ex: d.ex, left: Math.max(0, d.term - d.k) }; }
export const distEndSheet = (st) => { const q = distEndQuote(st); return q.ok ? distLines({ ...q, end: true }) : null; };
export function distEnd(st) { const q = distEndQuote(st), w = stateOf(st); if (!q.ok) return q; w.hn += 1; if (q.pen > 0) { post(st, dkey(st, w, 'pen'), 'scale-fee', 'שוק גדול — קנס יציאה מהמפיץ', [['X:sc:dist', q.pen], ['A:cash', -q.pen]]); st.household.cash -= q.pen; w.pl -= q.pen; } w.dist = null; hist(st, w, 'distend', q.pen); return { ok: true }; }

/* ------------------------------------------------------------------ the legal reserve and a claim */
export function legalSet(st, bp) { const w = stateOf(st); if (!w) return { ok: false, reason: 'closed', text: 'עוד אין פעילות.' }; if (!SC().legal.levels.concat(0).includes(bp)) return { ok: false, reason: 'bad-spec', text: 'אין רמה כזאת.' }; if (w.lg.bp === bp) return { ok: true, repeat: true }; w.lg.bp = bp; w.hn += 1; return { ok: true }; }
export function legalRelease(st) { const w = stateOf(st); if (!w || w.lg.bal <= 0) return { ok: false, reason: 'empty', text: 'אין כסף בקרן.' }; w.hn += 1; const x = w.lg.bal; post(st, dkey(st, w, 'rel'), 'scale-legal', 'שוק גדול — הקרן המשפטית חוזרת לחשבון', [['A:cash', x], ['A:sc:legal', -x]]); st.household.cash += x; w.lg.bal = 0; return { ok: true, amt: x }; }
const claimNow = (st, w) => { const c = w.claim; return c ? ceilMulDiv(c.usd, spot(st), 1000000) : 0; };
export function claimQuote(st, mode) {
  const C = SC().legal, w = stateOf(st), c = w && w.claim; if (!c || c.mode) return { ok: false, reason: 'no-claim', text: 'אין דרישה שמחכה לתשובה.' };
  if (!['settle', 'fight'].includes(mode)) return { ok: false, reason: 'bad-spec', text: 'צריך לבחור.' };
  const U = unitOf(st), claim = claimNow(st, w), lawyer = pctBp(U, mode === 'settle' ? C.lawyerBp : C.fightBp), settle = pctBp(claim, C.settleBp), lose = pctBp(claim, C.loseBp);
  const now = mode === 'settle' ? settle + lawyer : lawyer, pool = st.household.cash + w.lg.bal;
  if (now > pool) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון ובקרן מספיק כסף לתשלום הזה.' };
  return { ok: true, mode, claim, lawyer, settle, lose, now, kind: c.kind, reserve: w.lg.bal, win: C.winBp, due: Math.max(0, c.due - w.k), verdict: C.verdictMonths };
}
export const claimSheet = (st, mode) => { const q = claimQuote(st, mode); return q.ok ? claimLines(q) : null; };
function payClaim(st, w, k, label, amount) {
  if (amount <= 0) return; const take = Math.min(w.lg.bal, amount);
  if (take > 0) { post(st, key(st, k, label + 'r'), 'scale-legal', 'שוק גדול — תשלום מהקרן המשפטית', [['X:sc:claim', take], ['A:sc:legal', -take]]); w.lg.bal -= take; }
  if (amount - take > 0) pay(st, key(st, k, label), 'scale-legal', 'שוק גדול — דרישה משפטית', 'X:sc:claim', amount - take);
  w.pl -= amount; w.cl.paid += amount;
}
export function claimAnswer(st, mode) {
  const q = claimQuote(st, mode), w = stateOf(st); if (!q.ok) return w && w.claim && w.claim.mode === mode ? { ok: true, repeat: true } : q;
  w.hn += 1; const c = w.claim, k = 'd' + w.hn; c.mode = mode; w.cl.ans += 1;
  if (mode === 'settle') { payClaim(st, w, k, 'settle', q.now); hist(st, w, 'settle', q.now); w.claim = null; } else { payClaim(st, w, k, 'lawyer', q.lawyer); c.vk = w.k + SC().legal.verdictMonths; hist(st, w, 'fight', q.lawyer); }
  note(st, 'sc-claim', mode); return { ok: true, mode };
}
function claimMonth(st, w) {
  const C = SC().legal, c = w.claim, k = 'k' + w.k;
  if (c && !c.mode && w.k > c.due) { const x = pctBp(claimNow(st, w), C.defBp) + pctBp(unitOf(st), C.lawyerBp); payClaim(st, w, k, 'def', x); w.cl.def += 1; hist(st, w, 'default', x); w.claim = null; note(st, 'sc-claim', 'default'); return; }
  if (c && c.mode === 'fight' && w.k >= c.vk) { const won = draw(st, 'sc:verdict:' + c.id) * 10000 < C.winBp; if (won) { w.cl.won += 1; hist(st, w, 'won', 0); } else { w.cl.lost += 1; const x = pctBp(claimNow(st, w), C.loseBp); payClaim(st, w, k, 'lost', x); hist(st, w, 'lost', x); } w.claim = null; note(st, 'sc-claim', won ? 'won' : 'lost'); return; }
  if (!c && live(w) && w.am >= SC().lvl.claimStart && draw(st, 'sc:claim:' + w.am) * 10000 < C.chanceBp[w.lv]) {
    w.cl.n += 1; w.claim = { id: 'q' + w.cl.n, usd: toForeign(pctBp(unitOf(st), C.claimBp[w.lv]), spot(st)), m: st.month, due: w.k + C.answer, mode: null, kind: hashN(st, 'ck:' + w.cl.n) % KIND_CLAIM.length, vk: 0 }; note(st, 'sc-claim', 'new');
  }
}

/* ------------------------------------------------------------------ leaving: buying the investor back, selling the arm */
const trailing = (w) => (w.tail.length ? Math.floor(w.tail.reduce((s, x) => s + x[0], 0) / w.tail.length) : 0);
export function buyQuote(st) {
  const w = stateOf(st), i = w && w.inv; if (!i) return { ok: false, reason: 'no-investor', text: 'אין משקיע.' };
  const now = floorMulDiv(valueOfYear(Math.max(0, trailing(w))), i.bp, 10000), price = Math.max(pctBp(i.put, SC().eq.buyBp), now), deal = pctBp(price, SC().eq.dealBp);
  if (price + deal > cashLeft(st)) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לקנייה בחזרה.' };
  return { ok: true, price, deal, put: i.put, shareBp: i.bp, share: now };
}
export const buySheet = (st) => { const q = buyQuote(st); return q.ok ? buyLines(q) : null; };
export function buyBack(st) {
  const q = buyQuote(st), w = stateOf(st); if (!q.ok) return q; w.hn += 1; const D = (l) => dkey(st, w, l);
  post(st, D('buy'), 'scale-equity', 'שוק גדול — קנייה בחזרה של החלק של המשקיע', [['L:sc:eq', q.put], ['X:sc:inv', q.price - q.put], ['X:sc:fee', q.deal], ['A:cash', -(q.price + q.deal)]]); st.household.cash -= q.price + q.deal; w.pl -= q.price - q.put + q.deal;
  w.inv = null; hist(st, w, 'buyback', q.price); note(st, 'sc-eq', 'buyback'); return { ok: true };
}
export function exitQuote(st) {
  const w = stateOf(st), C = SC().exit; if (!w || !live(w)) return { ok: false, reason: 'no-arm', text: 'אין פעילות למכור.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא מוכרים כך.' };
  const sale = Math.max(0, pctBp(trailing(w) * 12, C.saleBp)), fee = feeBp(sale, C.feeBp), net = sale - fee, loan = w.loan ? w.loan.rem : 0, loanPay = loan, rest = Math.max(0, net - loanPay), i = w.inv;
  const invPay = i ? Math.min(rest, Math.max(pctBp(i.put, SC().eq.prefBp), floorMulDiv(rest, i.bp, 10000))) : 0, mine = rest - invPay, delta = net - loanPay - invPay;
  if (st.household.cash + delta + w.lg.bal < 0 || (delta < 0 && -delta > st.household.cash)) return { ok: false, reason: 'cannot-afford', text: 'ההלוואה גדולה ממה שהמכירה מביאה, ואין בחשבון כסף להשלים.' };
  return { ok: true, sale, fee, loan, invPay, pref: i ? pctBp(i.put, SC().eq.prefBp) : 0, invShare: i ? floorMulDiv(rest, i.bp, 10000) : 0, mine, delta, put: i ? i.put : 0, reserve: w.lg.bal };
}
export const exitSheet = (st) => { const q = exitQuote(st); return q.ok ? exitLines(q) : null; };
export function exit(st) {
  const q = exitQuote(st), w = stateOf(st); if (!q.ok) return w && w.sold ? { ok: true, repeat: true } : q; w.hn += 1; const D = (l) => dkey(st, w, l), i = w.inv;
  const lines = [['A:cash', q.delta], ['I:sc:sale', -q.sale], ['X:sc:fee', q.fee]]; if (q.loan > 0) lines.push(['L:sc:loan', q.loan]); if (i) { lines.push(['L:sc:eq', i.put]); const dd = q.invPay - i.put; if (dd > 0) lines.push(['X:sc:inv', dd]); else if (dd < 0) lines.push(['I:sc:inv', dd]); }
  post(st, D('sale'), 'scale-exit', 'שוק גדול — מכירת הפעילות בארה"ב', lines); st.household.cash += q.delta; w.pl += q.sale - q.fee - (i ? q.invPay - i.put : 0);
  if (w.lg.bal > 0) legalRelease(st);
  w.loan = null; w.inv = null; w.dist = null; w.lv = 0; w.sold = true; w.run0 = 0; w.alt0 = 0; w.tail = []; hist(st, w, 'sold', q.sale); note(st, 'sc-exit', 'sold'); return { ok: true, sale: q.sale };
}
export function skipInv(st) { const w = stateOf(st); if (!w || !invOffer(st)) return { ok: true, repeat: true }; w.invN += 1; w.invM = st.month + 2; w.hn += 1; return { ok: true }; }

/* ------------------------------------------------------------------ one month of the arm */
function amounts(st, w) {
  const C = SC(), reg = ECON.v5.bizDemandBp[st.macro.regime] || 10000, season = 10000 + Math.round((draw(st, 'sc:s:' + w.k) * 2 - 1) * C.lvl.seasonBp), since = w.since;
  const ramp = since <= C.lvl.ramp.length ? C.lvl.ramp[since - 1] : 10000, d = w.dist, cap = idx(w, w.Tp + mulDiv(w.T - w.Tp, ramp, 10000), st);
  const R = pctBp(pctBp(pctBp(cap, reg), season), 10000 + (d ? d.reachBp : 0));
  return { R, goods: pctBp(R, C.lvl.goodsBp), run: pctBp(idx(w, w.run, st), 10000 - (d ? d.cutBp : 0)), home: idx(w, w.home, st), dem: reg };
}
function stepArm(st, w) {
  const C = SC(), a = amounts(st, w), r = spot(st), K = (l) => key(st, w.k, l), memo = 'שוק גדול — פעילות בארה"ב';
  const sales = toLocal(a.R, r); post(st, K('sales'), 'scale', memo + ' — מכירות', [['A:cash', sales], ['I:sc:sales', -sales]]); st.household.cash += sales;
  const d = w.dist, margin = d ? pctBp(sales, d.marginBp) : 0; if (d) { d.k += 1; d.lastMargin = margin; }
  let spend = 0; const parts = [['goods', ceilMulDiv(a.goods, r, 1000000), 'X:sc:goods', 'סחורה'], ['run', ceilMulDiv(a.run, r, 1000000), 'X:sc:run', 'צוות ומשרד בארה"ב'], ['home', a.home, 'X:sc:home', 'עלויות בבית'], ['dist', margin, 'X:sc:dist', 'עמלת המפיץ']];
  for (const [id, v, acct, label] of parts) { if (v <= 0) continue; spend += v; pay(st, K(id), 'scale', memo + ' — ' + label, acct, v); }
  const op = sales - spend, tax = op > 0 ? taxOn(op) : 0, fee = op - tax > 0 ? feeBp(op - tax, C.lvl.spreadBp) : 0; if (tax > 0) pay(st, K('tax'), 'scale', memo + ' — מס', 'X:sc:tax', tax); if (fee > 0) pay(st, K('spread'), 'scale-fee', memo + ' — עמלת המרה', 'X:sc:fee', fee);
  let net = op - tax - fee; const inv = w.inv, pt = activeOf(st);
  if (inv && net > 0) { const x = pctBp(net, inv.bp); if (x > 0) { pay(st, K('inv'), 'scale-equity', memo + ' — חלק המשקיע ברווח', 'X:sc:inv', x); inv.paid += x; net -= x; } }
  if (pt && pt.pt && pt.pt.mode === 'shop' && net > 0) { const x = pctBp(net, pt.terms.shareBp); if (x > 0) { pay(st, K('ptn'), 'scale', memo + ' — חלק השותף בחנות', 'X:sc:ptn', x); net -= x; } }
  w.pl += net; w.last = { m: st.month, net, sales, op }; w.paidM = st.month; w.tail.push([op, 0]); if (w.tail.length > 3) w.tail.shift();
  if (w.lg.bp > 0 && sales > 0) { const x = Math.min(st.household.cash, pctBp(sales, w.lg.bp)); if (x > 0) { post(st, K('legal'), 'scale-legal', 'שוק גדול — העברה לקרן המשפטית', [['A:sc:legal', x], ['A:cash', -x]]); st.household.cash -= x; w.lg.bal += x; } }
  let svc = 0; if (w.loan) { svc = serviceLoan(st, w, w.loan); w.tail[w.tail.length - 1][1] = svc; if (w.loan && w.loan.rem <= 0) { w.loan = null; hist(st, w, 'paidoff', 0); } }
  if (w.loan && w.am % C.debt.every === 0 && w.tail.length === 3) testCovenant(st, w, w.loan, w.tail.reduce((s, x) => s + x[0], 0), w.tail.reduce((s, x) => s + x[1], 0));
  if (inv && inv.met == null && w.am >= inv.m0 + C.eq.mileMonths) { const ok = sales >= pctBp(salesOf(st, inv.lvl), C.eq.mileBp) || sales >= inv.mile; inv.met = ok; if (!ok) { inv.bp = Math.min(6000, inv.bp + C.eq.ratchetBp); hist(st, w, 'ratchet', inv.bp); note(st, 'sc-eq', 'ratchet'); } else note(st, 'sc-eq', 'met'); }
  if (d && d.ex && d.k >= d.term) d.ex = false;
  const U = unitOf(st);
  if (sales >= pctBp(U, C.goal.revBp) && !(w.loan && w.loan.br > 0) && !(w.inv && w.inv.met === false)) { w.run0 += 1; if (w.run0 > w.best) w.best = w.run0; } else w.run0 = 0;
  if (sales >= pctBp(U, C.goal.altBp) && !w.loan && !w.inv && !w.claim) { w.alt0 += 1; if (w.alt0 > w.altBest) w.altBest = w.alt0; } else w.alt0 = 0;
}
function onMonth(st, it) {
  const w = stateOf(st), k = it.data.k; if (!w || k !== w.k + 1) return { text: null };
  w.k = k; w.chain = false;
  if (live(w)) { w.am += 1; w.since += 1; stepArm(st, w); } else if (w.loan && w.loan.rem > 0) { const l = w.loan; serviceLoan(st, w, l); if (l.rem <= 0) w.loan = null; }
  claimMonth(st, w);
  if (live(w) || (w.loan && w.loan.rem > 0) || w.claim) { w.chain = true; schedule(st, { id: 'sc:' + (k + 1), due: it.due + MD, kind: ITEM.month, data: { k: k + 1 } }, { late: true }); }
  return { text: null };
}
export const handlers = Object.freeze({ [ITEM.month]: onMonth });

/* ------------------------------------------------------------------ what the goals and the screens read */
export const lessonRun = (st) => { const w = stateOf(st); return w ? Math.max(w.best, w.altBest) : 0; };
export const lessonDone = (st) => lessonRun(st) >= SC().goal.months;
export const months = (st) => { const w = stateOf(st); return w ? w.am : 0; };
export const monthPaid = (st) => { const w = stateOf(st); return !!w && w.paidM >= st.month - 1; };
export const result = (st) => { const w = stateOf(st); return w ? w.pl : 0; };
/** A claim was answered (settled, fought to a verdict, or fought) and none was left to default. */
export const claimsHandled = (st) => { const w = stateOf(st); return w ? w.cl.ans > 0 && w.cl.def === 0 : false; };
export const legalHeld = (st) => { const w = stateOf(st); return w ? w.lg.bal : 0; };
export const incomeFor = (st) => { const w = stateOf(st); return w && w.last && w.last.net > 0 && live(w) ? w.last.net : 0; };
export const net = (st) => { const w = stateOf(st); return w ? w.lg.bal - (w.loan ? w.loan.rem : 0) - (w.inv ? w.inv.put : 0) : 0; };
export const bookNet = net;
export function view(st) {
  const C = SC(), w = stateOf(st); if (!w) return { on: false };
  const L = w.lv + 1, canStep = !w.sold && L <= 3, o = invOffer(st), q = (fin) => { if (!canStep) return null; const x = stepQuote(st, fin, L); return { fin, can: x.ok, why: x.ok ? null : x.text, lines: x.ok ? stepLines(x) : [], down: x.ok ? x.down : x.q ? x.q.down : 0, total: x.ok ? x.total : 0 }; };
  const l = w.loan, i = w.inv, d = w.dist, c = w.claim, U = unitOf(st);
  return { on: true, rate: spot(st), live: live(w), lv: w.lv, sold: w.sold, am: w.am, steps: canStep ? ['own', 'debt', 'equity'].map(q) : [], invOffer: o && !w.inv ? { n: o.n } : null,
    loan: l ? { rem: l.rem, left: l.left - l.k, rateBp: loanRateBp(st, l), spr: l.spr + l.raised, cov: l.cov, br: l.br, last: l.last, raised: l.raised, called: l.called, inst: l.inst, lines: loanLines(l, st.macro.primeBp, C.debt.cashM), repay: { part: repaySheet(st, 'part') || [], all: repaySheet(st, 'all') || [], canPart: repayQuote(st, 'part').ok, canAll: repayQuote(st, 'all').ok, whyAll: repayQuote(st, 'all').text } } : null,
    inv: i ? { bp: i.bp, put: i.put, met: i.met, lvl: i.lvl, m: Math.max(0, i.m0 + C.eq.mileMonths - w.am), paid: i.paid, lines: eqLines(i), buy: buySheet(st) || [], canBuy: buyQuote(st).ok, whyBuy: buyQuote(st).text } : null,
    dist: d ? { ex: d.ex, marginBp: d.marginBp, reachBp: d.reachBp, left: Math.max(0, d.term - d.k), end: distEndSheet(st) || [], canEnd: distEndQuote(st).ok } : (live(w) ? { offers: [false, true].map((ex) => ({ ex, can: distQuote(st, ex).ok, why: distQuote(st, ex).ok ? null : distQuote(st, ex).text, lines: distSheet(st, ex) || [] })) } : null),
    legal: { bp: w.lg.bp, bal: w.lg.bal, levels: C.legal.levels }, claim: c ? { id: c.id, kind: c.kind, mode: c.mode, now: claimNow(st, w), due: Math.max(0, c.due - w.k), vk: c.vk ? Math.max(0, c.vk - w.k) : 0, settle: c.mode ? [] : claimSheet(st, 'settle') || [], fight: c.mode ? [] : claimSheet(st, 'fight') || [], canSettle: claimQuote(st, 'settle').ok, canFight: claimQuote(st, 'fight').ok } : null, cl: { ...w.cl },
    exit: live(w) ? { lines: exitSheet(st) || [], can: exitQuote(st).ok, why: exitQuote(st).ok ? null : exitQuote(st).text } : null,
    last: w.last, count: { run: w.best, alt: w.altBest, need: C.goal.months, cur: Math.max(w.run0, w.alt0) }, result: w.pl, unit: U, sales: live(w) ? (w.last ? w.last.sales : 0) : 0, goalSales: pctBp(U, C.goal.revBp), altSales: pctBp(U, C.goal.altBp), partner: !!(activeOf(st) && activeOf(st).pt && activeOf(st).pt.mode === 'shop') };
}
export function scProblems(st) {
  const p = [], bad = (m) => p.push('scale ' + m), w = st.world && st.world.sc; if (w === undefined || w === null) return p;
  for (const k of ['hn', 'lv', 'since', 'am', 'k', 'T', 'Tp', 'run', 'home', 'best', 'altBest', 'run0', 'alt0', 'loans', 'eqs', 'steps']) if (!isInt(w[k]) || w[k] < 0) bad(k);
  if (!isInt(w.pl)) bad('pl'); if (w.lv > 3) bad('lv'); if (w.lg && (!isInt(w.lg.bal) || w.lg.bal < 0 || !isInt(w.lg.bp))) bad('legal');
  if (w.loan && (!isInt(w.loan.rem) || w.loan.rem < 0 || w.loan.rem > w.loan.P)) bad('loan'); if (w.inv && (!isInt(w.inv.put) || w.inv.put <= 0 || w.inv.bp <= 0 || w.inv.bp > 10000)) bad('investor');
  if (w.dist && (!isInt(w.dist.marginBp) || w.dist.marginBp < 0)) bad('distributor'); if (w.claim && !isInt(w.claim.usd)) bad('claim');
  if (st.ledger && st.ledger.bal) { if (-balance(st, 'L:sc:loan') !== (w.loan ? w.loan.rem : 0)) bad('ledger loan'); if (-balance(st, 'L:sc:eq') !== (w.inv ? w.inv.put : 0)) bad('ledger investor'); if (balance(st, 'A:sc:legal') !== w.lg.bal) bad('ledger legal'); }
  return p;
}
