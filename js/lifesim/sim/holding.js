// מסלול חיים — CHAPTER 19: THE CENTRE (08-CHAPTERS-4-9 §0 G1–G12, rules ≥ 6). Pure: state in, state mutated; no DOM, no wall clock, no random stream (G7: every uncertain thing is a hash of the seed and a tag).
//   The player sets up a holding company in Singapore (the hub, in Singapore dollars) that owns the foreign activities of the household, each in its own money: a branch in Europe (euro), one in the UK (pound), one in Brazil (real).
//   · ENTITIES — each has its own cash in its own money, a monthly cost (payroll, rent), and (a branch) a revenue that is a hashed wobble around its cost after a ramp. The hub earns nothing: it lives on what the branches send up.
//   · THE ROUTES (each one plain rule, each one needs a business reason, and the game says so): capital in (the owner funds an entity that needs cash), capital back (only what the owner put in), a dividend (only out of profit the entity actually earned; a branch pays the hub, the hub pays the owner at home and tax is due there),
//     an intercompany loan (to an entity that needs cash for its costs; a yearly paper fee on the principal), a repayment. Every conversion pays a spread; every route a fee; a loan or a dividend never returns what it cost, so a loop only loses.
//   · THE TREASURY — deposits (cash above the buffer earns a little; the buffer is two months of an entity's costs) or a credit line (no yield, a monthly commitment fee, a shortfall is covered at a low fee; the buffer is one month). Changing costs and holds for a few months.
//   · TRAPPED CASH — Brazil has hashed episodes in which only a share of its cash can leave, or none (and it reads chapter 17's limit too). OVER-CENTRALISING — when one pool holds most of the group's cash, a hashed review freezes the group's transfers for a while.
//   · CONSOLIDATED — the group's cash across currencies in shekels at today's rates; an arrangement counts every entity's cash (at a haircut) before any write-off.
//   Nothing here can make money by itself: every conversion pays the spread, every route a fee, a dividend home pays tax, deposits pay less than a loop costs, a change of treasury costs, and the rate paths do not depend on anything the player does.
//   Ledger: A:h:<sg|eu|uk|br> (an entity's cash at book cost in shekels), I:h:rev, I:h:int, X:h:ops, X:h:fee, X:h:wht, X:h:tax, X:h:setup, X:h:fxres / I:h:fxres. Keys m<month>:hd:<k>:<line> (a month) and m<month>:hd:d<n>:<line> (a decision).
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
import { limitState as voLimit } from './volatile.js';
import { holdLines } from '../content/holding.js';

const H = () => ECON.v6.hd, isInt = Number.isSafeInteger, MD = CAL.monthDays;
export const ITEM = Object.freeze({ month: 'hd-month' });
export const ENT = Object.freeze(['sg', 'eu', 'uk', 'br']);
export const CUR = Object.freeze({ sg: 'SGD', eu: 'EUR', uk: 'GBP', br: 'BRL' });
export const stateOf = (st) => (st.world && st.world.hd ? st.world.hd : null);
export const opened = (st) => !!(rulesOf(st).v6 && st.world && st.world.opened && st.world.opened[19] != null);
const key = (st, k, line) => 'm' + st.month + ':hd:' + k + ':' + line, dkey = (st, w, line) => 'm' + st.month + ':hd:d' + w.hn + ':' + line;
const hashN = (st, tag) => (hashStr(st.seed + ':hd:' + tag) >>> 0);
const step3 = (h, [lo, hi, s]) => lo + s * ((h >>> 0) % ((hi - lo) / s + 1));
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x)), smul = (a, n, d) => { const neg = (a < 0) !== (n < 0), v = floorMulDiv(Math.abs(a), Math.abs(n), d); return neg ? -v : v; };
const unit = (st) => unitOf(st);

/* ------------------------------------------------------------------ the currencies: pure functions of the seed and the month of opening */
const CACHE = new Map();
function pathOf(st) {
  const b = st.world.opened[19], id = String(st.seed >>> 0) + ':' + b; let P = CACHE.get(id);
  if (!P) { P = { r0: {}, rate: {} }; for (const c of Object.values(CUR)) { P.r0[c] = step3(hashN(st, 'r0:' + c), H().cur[c].band); P.rate[c] = [P.r0[c]]; } CACHE.set(id, P); if (CACHE.size > 64) CACHE.delete(CACHE.keys().next().value); }
  return P;
}
function extend(st, P, c, a) {
  const Y = H().cur, S = Y[c];
  for (let i = P.rate[c].length; i <= a; i++) {
    const r = P.rate[c][i - 1], noise = Math.round((draw(st, 'hd:ya:' + c + i) + draw(st, 'hd:yb:' + c + i) - 1) * Y.noiseBp), pull = smul(r - P.r0[c], Y.pullBp, 10000);
    P.rate[c].push(clamp(r + smul(r, noise, 10000) - pull, floorMulDiv(P.r0[c], S.loBp, 10000), floorMulDiv(P.r0[c], S.hiBp, 10000)));
  }
}
const ageAt = (st, m) => Math.max(0, m - st.world.opened[19]);
export const rateAt = (st, c, m) => { const P = pathOf(st), a = ageAt(st, m); extend(st, P, c, a); return P.rate[c][a]; };
const rt = (st, e) => rateAt(st, CUR[e], st.month), r0 = (st, e) => pathOf(st).r0[CUR[e]];
const ils = (st, e, x) => toLocal(x, rt(st, e));

/* ------------------------------------------------------------------ the record */
const ent = () => ({ open: 0, cash: 0, book: 0, cap: 0, ret: 0, since: 0, owed: 0, sent: 0, loc: 0 });
const blank = (st) => ({ b: st.world.opened[19], hn: 0, on: 0, closed: false, k: 0, chain: false, base: 0, cpi0: 0, am: 0, mode: 'dep', swM: -99, e: { sg: ent(), eu: ent(), uk: ent(), br: ent() }, loans: [], lid: 0, ep: null, fz: null, last: null,
  run0: 0, alt0: 0, best: 0, altBest: 0, done: 0, mg0: 0, mgBest: 0, homeNet: 0, homeM: -9, homeLast: 0, inN: 0, outN: 0, paidM: -9, hist: [], sets: 0, covers: 0, freezes: 0, trapped: 0, swaps: 0, divs: 0, loansN: 0, urgentN: 0, auditM: 0 });
export function start(st) { if (!opened(st) || !st.world || st.world.hd) return false; st.world.hd = blank(st); remember(st, 'sg', null, 'hd-open', { b: st.world.hd.b }); return true; }
const hist = (st, w, tag, n) => { w.hist.push([st.month, tag, n | 0]); if (w.hist.length > 24) w.hist.shift(); };
const live = (w) => !!w && w.on === 1 && !w.closed;
const idx = (st, w, x) => mulDiv(x, st.macro.cpiPpm, w.cpi0 || st.macro.cpiPpm);
const chain = (st, w) => { if (!w.chain && live(w)) { w.chain = schedule(st, { id: 'hd:' + (w.k + 1), due: st.clock.day + MD, kind: ITEM.month, data: { k: w.k + 1 } }, { late: true }).ok !== false; } };
const actives = (w) => ENT.filter((e) => w.e[e].open);
/** The monthly cost of an entity in its own money (at the opening rate, indexed to prices) and its buffer. */
export const costOf = (st, w, e) => ceilMulDiv(idx(st, w, pctBp(w.base, H().ent[e].costBp)), 1000000, r0(st, e));
export const bufM = (w) => (w.mode === 'line' ? H().buf.lineM : H().buf.depM);
export const bufOf = (st, w, e) => costOf(st, w, e) * bufM(w);
const take = (E, x) => { const b = x >= E.cash ? E.book : floorMulDiv(E.book, x, E.cash); E.cash -= x; E.book -= b; return b; };
const fxLine = (d) => (d === 0 ? null : d > 0 ? ['X:h:fxres', d] : ['I:h:fxres', d]);
const groupIls = (st, w) => actives(w).reduce((s, e) => s + ils(st, e, w.e[e].cash), 0);
const groupCost = (st, w) => actives(w).reduce((s, e) => s + ils(st, e, costOf(st, w, e)), 0);
const monthlyFixed = (st, w) => pctBp(w.base, H().set.adminBp + H().set.subAdminBp * (actives(w).length - 1));
const lineLimit = (st, w) => H().tr.limM * groupCost(st, w);

/* ------------------------------------------------------------------ limits: trapped cash and a frozen group */
export const limitState = (st) => { const w = stateOf(st); if (!w) return 'normal'; const a = w.ep ? (w.ep.kind === 2 ? 'freeze' : 'tight') : 'normal', b = voLimit(st); return a === 'freeze' || b === 'freeze' ? 'freeze' : a === 'tight' || b === 'tight' ? 'tight' : 'normal'; };
export const frozen = (st) => { const w = stateOf(st); return !!w && !!w.fz; };
/** What may leave an entity this month, in its own money: Brazil under a limit, any entity when the group is frozen. */
function mayLeave(st, w, e) {
  const E = w.e[e]; if (w.fz) return { x: 0, why: 'fz' };
  if (e !== 'br') return { x: E.cash };
  const s = limitState(st); if (s === 'normal') return { x: E.cash };
  if (s === 'freeze') return { x: 0, why: 'ep' };
  return { x: Math.max(0, Math.min(E.cash, pctBp(E.cash + E.sent, H().ep.tightBp) - E.sent)), why: 'tight' };
}

/* ------------------------------------------------------------------ quotes (propose) and decisions (confirm). One spec: {what, e, to, n, share, id}. */
const no = (reason, text) => ({ ok: false, reason, text });
const NM = Object.freeze({ sg: 'החברה בסינגפור', eu: 'הסניף באירופה', uk: 'הסניף בבריטניה', br: 'הסניף בברזיל' });
export const nameOf = (e) => NM[e];
const spread = () => H().cur.spreadBp;
function gate(st, w, what) {
  if (!w || !opened(st)) return no('closed', 'עוד אין חברת אחזקות להחליט עליה.');
  if (w.closed) return no('sold', 'חברת האחזקות כבר נסגרה.');
  if (what !== 'setup' && !live(w)) return no('no-hold', 'קודם מקימים את חברת האחזקות.');
  if (st.arrangement && !['div', 'back', 'close'].includes(what)) return no('arrangement', 'בזמן הסדר חוב לא מקימים ישויות, לא מזרימים כסף פנימה ולא חותמים על התחייבות חדשה.');
  return null;
}
export function quote(st, s) {
  const w = stateOf(st), C = H(), what = s && s.what, g0 = gate(st, w, what); if (g0) return g0;
  const U = w.on ? idx(st, w, w.base) : unit(st);
  if (what === 'setup') {
    if (w.on) return no('open', 'חברת האחזקות כבר פועלת.'); const setup = pctBp(unit(st), C.set.setupBp), law = pctBp(unit(st), C.set.lawBp), total = setup + law;
    if (st.arrangement) return no('arrangement', 'בזמן הסדר חוב לא מקימים חברה חדשה.');
    if (total > st.household.cash) return no('cannot-afford', 'אין בחשבון מספיק כסף להקמה.'); return { ok: true, what, setup, law, total, admin: pctBp(unit(st), C.set.adminBp), audit: pctBp(unit(st), C.set.auditBp) };
  }
  const e = s.e, E = e && w.e[e];
  if (what === 'sub') {
    if (!E || e === 'sg') return no('bad-spec', 'אין ישות כזאת.'); if (E.open) return no('open', 'הסניף כבר פועל.');
    const setup = pctBp(w.base ? U : unit(st), C.set.subBp), law = pctBp(U, C.set.subLawBp), total = setup + law;
    if (total > st.household.cash) return no('cannot-afford', 'אין בחשבון מספיק כסף לפתיחת סניף.');
    return { ok: true, what, e, setup, law, total, cost: costOf(st, w, e), costIls: ils(st, e, costOf(st, w, e)), cur: CUR[e], subAdmin: pctBp(U, C.set.subAdminBp) };
  }
  if (what === 'mode') {
    const to = w.mode === 'dep' ? 'line' : 'dep', fee = pctBp(U, C.tr.swBp), left = Math.max(0, w.swM + C.tr.lockM - st.month);
    if (left > 0) return no('locked', 'עברו פחות מ־' + C.tr.lockM + ' חודשים מהשינוי האחרון. אפשר לשנות שוב בעוד ' + left + '.'); if (fee > st.household.cash) return no('cannot-afford', 'אין בחשבון מספיק כסף לעלות השינוי.');
    return { ok: true, what, to, fee, limit: lineLimit(st, w), commit: pctBp(lineLimit(st, w), C.tr.lineFeeBp), bufFrom: bufM(w), bufTo: to === 'line' ? C.buf.lineM : C.buf.depM };
  }
  if (what === 'close') {
    if (w.loans.length) return no('loans', 'יש הלוואות בין חברות שלא הוחזרו. קודם מחזירים אותן.'); if (w.fz || limitState(st) !== 'normal') return no('limit', 'אי אפשר לסגור בזמן הקפאה או מגבלה על העברת כסף.');
    let tot = 0, cap = 0, fee = 0; for (const x of actives(w)) { const v = ils(st, x, w.e[x].cash); tot += v; cap += w.e[x].cap; fee += feeBp(v, spread()); }
    const gain = Math.max(0, tot - fee - cap), tax = pctBp(gain, C.rt.homeBp); return { ok: true, what, tot, fee, tax, net: tot - fee - tax };
  }
  if (!E || !E.open) return no('bad-spec', 'אין ישות כזאת פעילה.');
  const r = rt(st, e), cost = costOf(st, w, e), minV = pctBp(U, C.rt.minBp);
  if (what === 'cap') {
    const n = clamp(s.n | 0, 1, 3), room = C.buf.capM * cost - E.cash; if (room <= 0) return no('enough', 'לישות כבר יש מספיק מזומן לעלויות של ' + C.buf.capM + ' חודשים. אין סיבה עסקית להוסיף.');
    const x = Math.min(n * cost, room), gI = ceilMulDiv(x, r, 1000000), fee = feeBp(gI, C.rt.capBp + spread());
    if (gI + fee > st.household.cash) return no('cannot-afford', 'אין בחשבון מספיק כסף להזרמה.'); return { ok: true, what, e, n, x, g: gI, fee, total: gI + fee, rate: r };
  }
  const out = mayLeave(st, w, e);
  if (what === 'back') {
    if (E.cap <= 0) return no('nothing', 'אין הון שהבעלים הזרים לישות, ולכן אין מה להחזיר. רווח מחלקים כדיבידנד.'); if (out.x <= 0) return no('limit', out.why === 'fz' ? 'הקבוצה מוקפאת עכשיו. אפשר להעביר שוב כשהבדיקה תסתיים.' : 'בברזיל אי אפשר להוציא כסף עכשיו.');
    const share = clamp(s.share | 0, 1, 10000), vMax = Math.min(E.cap, ils(st, e, Math.min(E.cash, out.x))), Va = pctBp(vMax, share); if (Va < minV) return no('small', 'הסכום קטן מדי להעברה.');
    const x = Math.min(E.cash, out.x, ceilMulDiv(Va, 1000000, r)), V2 = toLocal(x, r), fee = feeBp(V2, C.rt.retBp + spread()); return { ok: true, what, e, x, Va: V2, fee, net: V2 - fee, rate: r };
  }
  if (what === 'div') {
    if (E.ret <= 0) return no('no-profit', 'אין לישות רווח שאפשר לחלק. דיבידנד משולם רק מרווח שהישות הרוויחה.'); if (out.x <= 0) return no('limit', out.why === 'fz' ? 'הקבוצה מוקפאת עכשיו. אפשר להעביר שוב כשהבדיקה תסתיים.' : 'בברזיל אי אפשר להוציא כסף עכשיו.');
    const share = clamp(s.share | 0, 1, 10000), xMax = Math.min(E.cash, E.ret, out.x), x = pctBp(xMax, share), Va = toLocal(x, r); if (Va < minV) return no('small', 'הסכום קטן מדי לדיבידנד.');
    const home = e === 'sg', whtL = home ? 0 : pctBp(x, C.ent[e].whtBp), wht = toLocal(whtL, r), fee = feeBp(Va - wht, spread()), tax = home ? pctBp(Va, C.rt.homeBp) : 0;
    return { ok: true, what, e, home, x, Va, wht, whtL, fee, tax, net: Va - wht - fee - tax, rate: r, whtBp: home ? 0 : C.ent[e].whtBp, taxBp: home ? C.rt.homeBp : 0 };
  }
  if (what === 'loan') {
    const f = s.to, F = f && w.e[f]; if (!F || !F.open || f === e) return no('bad-spec', 'צריך שתי ישויות שונות.'); if (out.x <= 0) return no('limit', out.why === 'fz' ? 'הקבוצה מוקפאת עכשיו. אפשר להעביר שוב כשהבדיקה תסתיים.' : 'בברזיל אי אפשר להוציא כסף עכשיו.');
    const n = clamp(s.n | 0, 1, 3), costF = costOf(st, w, f), room = C.buf.capM * costF - F.cash; if (room <= 0) return no('enough', 'לישות המקבלת כבר יש מספיק מזומן. הלוואה בין חברות צריכה סיבה עסקית: צורך בכסף לעלויות.');
    const need = ils(st, f, Math.min(n * costF, room)), tot = C.rt.loanBp + spread(), Va = Math.ceil(need * 10000 / (10000 - tot)), x = Math.min(toForeign(Va, r) + 1, out.x), V2 = toLocal(x, r);
    if (V2 < minV) return no('small', 'הסכום קטן מדי.'); const fee = feeBp(V2, tot); return { ok: true, what, e, to: f, x, Va: V2, fee, net: V2 - fee, rate: r, docYear: pctBp(V2 - fee, C.rt.docBp) };
  }
  if (what === 'repay') {
    const L = w.loans.find((l) => l.id === s.id); if (!L) return no('bad-spec', 'אין הלוואה כזאת.'); const b = L.b, B = w.e[b], a = L.a; if (!B.open) return no('bad-spec', 'הישות לא פעילה.');
    const outB = mayLeave(st, w, b); if (outB.x <= 0) return no('limit', outB.why === 'fz' ? 'הקבוצה מוקפאת עכשיו. אפשר להעביר שוב כשהבדיקה תסתיים.' : 'בברזיל אי אפשר להוציא כסף עכשיו.');
    const share = clamp(s.share | 0, 1, 10000), want = Math.max(1, pctBp(L.p, share)), tot = spread(), Va = Math.ceil(want * 10000 / (10000 - tot)), rb = rt(st, b), x = Math.min(toForeign(Va, rb) + 1, outB.x, B.cash), V2 = toLocal(x, rb);
    if (V2 < Math.min(minV, L.p)) return no('small', 'הסכום קטן מדי להחזר.'); const fee = feeBp(V2, tot); return { ok: true, what, e: b, to: a, id: L.id, x, Va: V2, fee, net: V2 - fee, rate: rb, left: Math.max(0, L.p - (V2 - fee)) };
  }
  return no('bad-spec', 'אין החלטה כזאת.');
}
export const sheet = (st, s) => { const q = quote(st, s); return q.ok ? holdLines(q, stateOf(st)) : null; };
/** Moves `x` of entity e out: the book goes out, the shekel value at today's rate is split by the caller; returns the lines up to the currency result and the value. */
function leave(w, e, x, r) { const E = w.e[e], Bo = take(E, x), Va = toLocal(x, r); E.sent += x; return { lines: [['A:h:' + e, -Bo], fxLine(Bo - Va)].filter(Boolean), Va, Bo }; }
export function decide(st, s) {
  const w = stateOf(st), q = quote(st, s); if (!q.ok) return q; const C = H(), what = s.what; w.hn += 1; const k = dkey(st, w, what);
  if (what === 'setup') {
    post(st, k, 'holding', 'אחזקות — הקמת חברה בסינגפור', [['X:h:setup', q.setup], ['X:h:fee', q.law], ['A:cash', -q.total]]); st.household.cash -= q.total; w.inN += q.total;
    w.on = 1; w.base = unit(st); w.cpi0 = st.macro.cpiPpm; w.e.sg.open = 1; w.sets += 1; w.auditM = 0; hist(st, w, 'setup', q.total); note(st, 'hd-open', null); remember(st, 'sg', null, 'hd-opened', {}); chain(st, w); return { ok: true, total: q.total };
  }
  if (what === 'sub') {
    post(st, k, 'holding', 'אחזקות — פתיחת ' + NM[s.e], [['X:h:setup', q.setup], ['X:h:fee', q.law], ['A:cash', -q.total]]); st.household.cash -= q.total; w.inN += q.total; w.e[s.e].open = 1; w.e[s.e].since = 0; hist(st, w, 'sub-' + s.e, q.total); note(st, 'hd-sub', s.e); return { ok: true };
  }
  if (what === 'mode') {
    post(st, k, 'holding-fee', 'אחזקות — שינוי בניהול המזומן', [['X:h:fee', q.fee], ['A:cash', -q.fee]]); st.household.cash -= q.fee; w.inN += q.fee; w.mode = q.to; w.swM = st.month; w.swaps += 1; hist(st, w, 'mode-' + q.to, q.fee); note(st, 'hd-mode', q.to); return { ok: true };
  }
  if (what === 'cap') {
    const E = w.e[s.e]; post(st, k, 'holding', 'אחזקות — הזרמת הון ל' + NM[s.e], [['A:h:' + s.e, q.g], ['X:h:fee', q.fee], ['A:cash', -q.total]]); st.household.cash -= q.total; w.inN += q.total;
    E.cash += q.x; E.book += q.g; E.cap += q.g; hist(st, w, 'cap-' + s.e, q.total); return { ok: true };
  }
  if (what === 'back' || what === 'div' && q.home) {
    const E = w.e[s.e], r = q.rate, L = leave(w, s.e, q.x, r), tax = what === 'div' ? q.tax : 0, lines = L.lines.concat([['A:cash', q.net], ['X:h:fee', q.fee]]); if (tax > 0) lines.push(['X:h:tax', tax]);
    post(st, k, 'holding-move', what === 'back' ? 'אחזקות — החזר הון מ' + NM[s.e] : 'אחזקות — דיבידנד הביתה', lines); st.household.cash += q.net; w.outN += q.net; if (what === 'div') { w.homeNet += q.net; w.homeM = st.month; w.homeLast = q.net; }
    if (what === 'back') E.cap = Math.max(0, E.cap - q.Va); else { E.ret -= q.x; w.divs += 1; } hist(st, w, what + '-' + s.e, q.net); return { ok: true, net: q.net };
  }
  if (what === 'div') {
    const E = w.e[s.e], H0 = w.e.sg, r = q.rate, L = leave(w, s.e, q.x, r), toL = toForeign(q.Va - q.wht - q.fee, rt(st, 'sg')), bk = q.Va - q.wht - q.fee;
    post(st, k, 'holding-move', 'אחזקות — דיבידנד מ' + NM[s.e] + ' לחברה בסינגפור', L.lines.concat([['A:h:sg', bk], ['X:h:wht', q.wht], ['X:h:fee', q.fee]])); H0.cash += toL; H0.book += bk; H0.ret += toL; E.ret -= q.x; w.divs += 1; hist(st, w, 'div-' + s.e, bk); return { ok: true };
  }
  if (what === 'loan') {
    const F = w.e[s.to], r = q.rate, L = leave(w, s.e, q.x, r), bk = q.net, y = toForeign(bk, rt(st, s.to));
    post(st, k, 'holding-move', 'אחזקות — הלוואה מ' + NM[s.e] + ' ל' + NM[s.to], L.lines.concat([['A:h:' + s.to, bk], ['X:h:fee', q.fee]])); F.cash += y; F.book += bk; w.lid += 1; w.loans.push({ id: w.lid, a: s.e, b: s.to, p: bk, m0: st.month }); w.loansN += 1; hist(st, w, 'loan', bk); return { ok: true };
  }
  if (what === 'repay') {
    const Lo = w.loans.find((l) => l.id === s.id), r = q.rate, Lv = leave(w, q.e, q.x, r), bk = q.net, y = toForeign(bk, rt(st, q.to));
    post(st, k, 'holding-move', 'אחזקות — החזר הלוואה', Lv.lines.concat([['A:h:' + q.to, bk], ['X:h:fee', q.fee]])); w.e[q.to].cash += y; w.e[q.to].book += bk; Lo.p = Math.max(0, Lo.p - bk); if (Lo.p <= 100) w.loans = w.loans.filter((l) => l !== Lo); hist(st, w, 'repay', bk); return { ok: true };
  }
  if (what === 'close') {
    const lines = []; let tot = 0, fee = 0; for (const x of actives(w)) { const E = w.e[x], Bo = E.book, Va = ils(st, x, E.cash), f = feeBp(Va, spread()); lines.push(['A:h:' + x, -Bo]); const d = fxLine(Bo - Va); if (d) lines.push(d); tot += Va; fee += f; E.cash = 0; E.book = 0; }
    const cap = actives(w).reduce((a, x) => a + w.e[x].cap, 0), tax = pctBp(Math.max(0, tot - fee - cap), C.rt.homeBp), net = tot - fee - tax; lines.push(['A:cash', net], ['X:h:fee', fee]); if (tax > 0) lines.push(['X:h:tax', tax]);
    post(st, k, 'holding-move', 'אחזקות — סגירת הקבוצה והחזרת הכסף', lines); st.household.cash += net; w.outN += net; w.homeNet += net; w.closed = true; for (const x of ENT) w.e[x].open = 0; hist(st, w, 'close', net); note(st, 'hd-close', null); return { ok: true, net };
  }
  return no('bad-spec', 'אין החלטה כזאת.');
}
export const setMode = (st, to) => { const w = stateOf(st); if (!live(w) || (to !== 'dep' && to !== 'line') || w.mode === to) return { ok: false, reason: 'no-op' }; return decide(st, { what: 'mode' }); };

/* ------------------------------------------------------------------ one month */
function stepGroup(st, w) {
  const C = H(), K = w.k, fx = { rev: 0, ops: 0, fees: 0, cover: 0, urgent: 0, owed: 0, int: 0 }, memo = 'אחזקות — ';
  const U = idx(st, w, w.base); if (w.ep && K > w.ep.to) w.ep = null; if (w.fz && K > w.fz.to) w.fz = null;
  if (!w.ep && w.am >= 4 && draw(st, 'hd:ep:' + K) * 10000 < C.ep.startBp) { const d = C.ep.dur[0] + Math.floor(draw(st, 'hd:epd:' + K) * (C.ep.dur[1] - C.ep.dur[0] + 1)); w.ep = { from: K, to: K + d - 1, kind: draw(st, 'hd:epk:' + K) * 10000 < C.ep.freezeBp ? 2 : 1 }; hist(st, w, 'ep', d); }
  const tot0 = groupIls(st, w); if (!w.fz && tot0 >= C.fz.minUnits * U && ils(st, 'sg', w.e.sg.cash) * 10000 >= tot0 * C.fz.concBp && draw(st, 'hd:fz:' + K) * 10000 < C.fz.bp) { w.fz = { from: K, to: K + C.fz.dur - 1 }; w.freezes += 1; hist(st, w, 'fz', C.fz.dur); note(st, 'hd-freeze', null); }
  if (w.ep && w.e.br.open && w.e.br.cash > 0 && limitState(st) !== 'normal') w.trapped += 1;
  let blocked = false;
  for (const e of actives(w)) {
    const E = w.e[e], c = costOf(st, w, e), r = rt(st, e); E.sent = 0; E.since += 1; let rev = 0;
    if (e !== 'sg') { const O = C.ent[e], ramp = E.since <= C.ent.ramp.length ? C.ent.ramp[E.since - 1] : 10000, wob = Math.round((draw(st, 'hd:w:' + e + K) * 2 - 1) * O.wobBp), sea = 10000 + Math.round((draw(st, 'hd:s:' + e + K) * 2 - 1) * C.ent.seasonBp);
      rev = pctBp(pctBp(pctBp(c, 10000 + O.mBp + wob), ramp), sea); }
    if (rev > 0) { const v = toLocal(rev, r); post(st, key(st, K, 'rev:' + e), 'holding', memo + 'הכנסות של ' + NM[e], [['A:h:' + e, v], ['I:h:rev', -v]]); E.cash += rev; E.book += v; E.ret += rev; fx.rev += v; }
    const due = c + E.owed;
    if (E.cash < due) {      // a short month: the line covers it at a low fee, else the owner covers it in a hurry; what the owner cannot cover stays an unpaid bill
      const need = due - E.cash, gI = ceilMulDiv(need, r, 1000000), line = w.mode === 'line' && gI <= lineLimit(st, w), fee = feeBp(gI, spread() + (line ? C.rt.lineBp : C.rt.urgentBp)), total = gI + fee, can = Math.min(total, st.household.cash);
      const part = can >= total ? need : Math.max(0, Math.floor(need * can / Math.max(1, total))), gp = Math.min(can, part >= need ? gI : ceilMulDiv(part, r, 1000000)), fp = Math.max(0, can - gp);
      if (part > 0) { post(st, key(st, K, 'cover:' + e), 'holding', memo + 'כיסוי חוסר ב' + NM[e], [['A:h:' + e, gp], ['X:h:fee', fp], ['A:cash', -(gp + fp)]]); st.household.cash -= gp + fp; E.cash += part; E.book += gp; fx.fees += fp; fx.cover += 1; if (!line) { fx.urgent += 1; w.urgentN += 1; } w.covers += 1; w.inN += gp + fp; }
      else fx.cover += 1;
    }
    const pay1 = Math.min(E.cash, due); if (pay1 > 0) { const Bo = take(E, pay1), Va = toLocal(pay1, r); post(st, key(st, K, 'ops:' + e), 'holding', memo + 'עלויות של ' + NM[e], [['X:h:ops', Va], ['A:h:' + e, -Bo], fxLine(Bo - Va)].filter(Boolean)); fx.ops += Va; }
    E.ret -= pay1; const rest = due - pay1; E.owed = rest; if (rest > 0) { blocked = true; fx.owed += 1; }
    const exc = Math.max(0, E.cash - bufOf(st, w, e));
    if (w.mode === 'dep' && exc > 0) { const i = pctBp(exc, C.tr.depBp), v = toLocal(i, r); if (v > 0) { post(st, key(st, K, 'int:' + e), 'holding', memo + 'ריבית על פיקדון', [['A:h:' + e, v], ['I:h:int', -v]]); E.cash += i; E.book += v; E.ret += i; fx.int += v; } }
  }
  const fixed = monthlyFixed(st, w), audit = (w.am % 12 === 0 && w.am > 0) ? pctBp(U, C.set.auditBp) : 0, commit = w.mode === 'line' ? pctBp(lineLimit(st, w), C.tr.lineFeeBp) : 0, doc = w.loans.reduce((s, l) => s + Math.floor(pctBp(l.p, C.rt.docBp) / 12), 0), review = w.fz ? pctBp(U, C.fz.feeBp) : 0;
  const out = (k2, acct, label, x) => { if (x > 0) { pay(st, key(st, K, k2), 'holding-fee', memo + label, acct, x); w.inN += x; fx.fees += x; } };
  out('admin', 'X:h:fee', 'ניהול החברה', fixed); out('audit', 'X:h:fee', 'ביקורת שנתית', audit); out('line', 'X:h:fee', 'עמלת התחייבות על מסגרת אשראי', commit); out('doc', 'X:h:fee', 'מסמכים להלוואות בין חברות', doc); out('review', 'X:h:fee', 'בדיקה של הבנק', review);
  const op = fx.rev + fx.int - fx.ops - fx.fees, mg = fx.rev > 0 ? Math.floor(op * 10000 / fx.rev) : -10000;
  const act = actives(w), all = act.every((e) => w.e[e].cash >= bufOf(st, w, e)), idle = act.reduce((s, e) => s + ils(st, e, Math.max(0, w.e[e].cash - bufOf(st, w, e))), 0), gc = groupCost(st, w), idleOk = idle <= pctBp(gc, C.goal.idleBp), multi = act.length >= 2, clean = fx.cover === 0 && !blocked;
  w.paidM = st.month; w.last = { m: st.month, op, rev: fx.rev, ops: fx.ops, fees: fx.fees, margin: mg, buffered: all, idle, idleOk, covers: fx.cover, urgent: fx.urgent, owed: fx.owed, total: groupIls(st, w), cost: gc, home: w.homeM === st.month ? w.homeLast : 0, frozen: !!w.fz, limit: limitState(st) };
  if (multi && all && idleOk && clean) { w.run0 += 1; if (w.run0 > w.best) w.best = w.run0; } else w.run0 = 0;
  if (w.run0 >= C.goal.months) w.done = 1;
  if (multi && clean && op > 0) { w.alt0 += 1; if (w.alt0 > w.altBest) w.altBest = w.alt0; if (w.alt0 >= C.goal.months) w.done = 1; } else w.alt0 = 0;
  if (multi && fx.rev > 0 && mg >= C.goal.marginBp) { w.mg0 += 1; if (w.mg0 > w.mgBest) w.mgBest = w.mg0; } else w.mg0 = 0;
  for (const e of ENT) w.e[e].loc = w.e[e].open ? 1 : 0;
}
function onMonth(st, it) {
  const w = stateOf(st), k = it.data.k; if (!w || k !== w.k + 1) return { text: null };
  w.k = k; w.chain = false; if (live(w)) { w.am += 1; stepGroup(st, w); }
  if (live(w)) { w.chain = true; schedule(st, { id: 'hd:' + (k + 1), due: it.due + MD, kind: ITEM.month, data: { k: k + 1 } }, { late: true }); }
  return { text: null };
}
export const handlers = Object.freeze({ [ITEM.month]: onMonth });

/* ------------------------------------------------------------------ what the goals, the screens and the other chapters read */
export const lessonRun = (st) => { const w = stateOf(st); return w ? (w.done ? H().goal.months : Math.max(w.run0, w.alt0)) : 0; };
export const lessonDone = (st) => { const w = stateOf(st); return !!w && w.done === 1; };
export const marginRun = (st) => { const w = stateOf(st); return w ? w.mgBest : 0; };
export const months = (st) => { const w = stateOf(st); return w ? w.am : 0; };
export const monthPaid = (st) => { const w = stateOf(st); return !!w && w.paidM >= st.month - 1; };
/** What the group sent home last month (net, after tax): an income source for a non-bank lender. */
export const incomeFor = (st) => { const w = stateOf(st); return w && w.homeM >= st.month - 1 && w.homeM <= st.month ? w.homeLast : 0; };
/** Net sent home over the life of the holding, in units of the month at its opening. */
export const homeUnits = (st) => { const w = stateOf(st); return w && w.base ? Math.floor(w.homeNet * 100 / idx(st, w, w.base)) : 0; };
export const homeNet = (st) => { const w = stateOf(st); return w ? w.homeNet : 0; };
const entIls = (st, w) => (w && w.on ? actives(w).reduce((s, e) => s + ils(st, e, w.e[e].cash), 0) : 0);
/** What the household counts of the group's cash: today's value in shekels with a haircut (an arrangement and the net worth read it, before any write-off); the book value. */
export const net = (st) => { const w = stateOf(st); return w && w.on && !w.closed && st.world && st.world.opened && st.world.opened[19] != null ? pctBp(entIls(st, w), 10000 - H().set.hairBp) : 0; };
export const bookNet = (st) => { const w = stateOf(st); return w ? ENT.reduce((s, e) => s + w.e[e].book, 0) : 0; };
export const currencyLine = (st) => { const w = stateOf(st); if (!w || !w.on || w.closed) return null; const v = entIls(st, w); return v > 0 ? { cur: 'GRP', name: 'מזומן של הקבוצה בחו"ל', long: v, short: 0, hedged: 0, net: v } : null; };
export const result = (st) => { const w = stateOf(st); return w ? w.outN + entIls(st, w) - w.inN : 0; };
export function view(st) {
  const C = H(), w = stateOf(st); if (!w) return { on: false };
  const U = w.on ? idx(st, w, w.base) : unit(st), setup = quote(st, { what: 'setup' }), q = (s) => quote(st, s), sh = (s) => sheet(st, s) || [];
  const ents = ENT.map((e) => { const E = w.e[e]; return { id: e, name: NM[e], cur: CUR[e], curName: C.cur[CUR[e]].name, open: !!E.open, cash: E.cash, ils: E.open ? ils(st, e, E.cash) : 0, cost: E.open ? costOf(st, w, e) : 0, buf: E.open ? bufOf(st, w, e) : 0, below: !!E.open && E.cash < bufOf(st, w, e), owed: E.owed, cap: E.cap, ret: E.ret, rate: rt(st, e),
    can: { cap: E.open && q({ what: 'cap', e, n: 1 }).ok, back: E.open && q({ what: 'back', e, share: 10000 }).ok, div: E.open && q({ what: 'div', e, share: 10000 }).ok, sub: !E.open && e !== 'sg' && q({ what: 'sub', e }).ok, whyCap: E.open ? (q({ what: 'cap', e, n: 1 }).text || null) : null, whyDiv: E.open ? (q({ what: 'div', e, share: 10000 }).text || null) : null, whySub: !E.open && e !== 'sg' ? (q({ what: 'sub', e }).text || null) : null },
    sheets: { cap: sh({ what: 'cap', e, n: 1 }), back: sh({ what: 'back', e, share: 10000 }), div: sh({ what: 'div', e, share: 10000 }), sub: E.open || e === 'sg' ? [] : sh({ what: 'sub', e }) } }; });
  const tot = entIls(st, w), act = actives(w), pool = act.length ? ils(st, 'sg', w.e.sg.cash) : 0, md = q({ what: 'mode' });
  return { on: true, live: live(w), closed: w.closed, am: w.am, unit: U, ents, mode: w.mode, bufM: bufM(w), total: tot, cost: groupCost(st, w), poolBp: tot > 0 ? Math.floor(pool * 10000 / tot) : 0, limit: limitState(st), frozen: !!w.fz, last: w.last, loans: w.loans.map((l) => ({ id: l.id, a: l.a, b: l.b, p: l.p, aName: NM[l.a], bName: NM[l.b] })),
    fixed: monthlyFixed(st, w), lineLimit: live(w) ? lineLimit(st, w) : 0, home: w.homeNet,
    can: { setup: setup.ok, whySetup: setup.ok ? null : setup.text, mode: md.ok, whyMode: md.ok ? null : md.text, close: q({ what: 'close' }).ok }, sheets: { setup: setup.ok ? sh({ what: 'setup' }) : [], mode: md.ok ? sh({ what: 'mode' }) : [], close: sh({ what: 'close' }) },
    count: { run: w.run0, alt: w.alt0, need: C.goal.months, done: !!w.done, mg: w.mg0, homeUnits: homeUnits(st), homeNeed: C.goal.homeUnits * 100 }, result: result(st) };
}
export function hProblems(st) {
  const p = [], bad = (m) => p.push('holding ' + m), w = st.world && st.world.hd; if (w === undefined || w === null) return p;
  for (const k of ['hn', 'on', 'k', 'base', 'am', 'run0', 'alt0', 'best', 'inN', 'outN', 'homeNet']) if (!isInt(w[k]) || w[k] < 0) bad(k);
  for (const e of ENT) { const E = w.e[e]; for (const f of ['cash', 'book', 'cap', 'owed']) if (!isInt(E[f]) || E[f] < 0) bad(e + '.' + f); if (!isInt(E.ret)) bad(e + '.ret'); if (!E.open && (E.cash > 0 || E.book > 0)) bad(e + ' closed with cash'); if (st.ledger && st.ledger.bal && balance(st, 'A:h:' + e) !== E.book) bad('ledger ' + e); }
  if (w.mode !== 'dep' && w.mode !== 'line') bad('mode'); for (const l of w.loans) if (!isInt(l.p) || l.p < 0 || !w.e[l.a] || !w.e[l.b]) bad('loan');
  return p;
}
