// מסלול חיים — CHAPTER 20: A REMOTE TEAM (08-CHAPTERS-4-9 §0 G1–G12, rules ≥ 6). Pure: state in, state mutated; no DOM, no wall clock, no random stream (G7: every uncertain thing is a hash of the seed and a tag).
//   The player runs a small service desk whose work is done by a team in India, a few time zones ahead: work units sold to clients at home. The team is hired in one of two ways:
//   · AGENCY — the wage plus a margin, a placement fee per hire, a notice of one month, no employer duties, a lead who is replaced by the agency (a short dip), a minimum term;
//   · DIRECT — the wage alone plus the employer's costs there and a payroll service every month, a recruiting fee per hire, two months' notice (an obligation while it runs), and a longer dip when the lead leaves.
//   Output = work units made (a member's hashed skill, a ramp for a new member) less rework (a base rate, a hashed wobble, a misunderstood spec now and then — more often on a narrow overlap), sold up to the demand. The player's own time: blocks a month for the overlap hours
//   (`remote_cost.js`), fewer with a playbook. A playbook (and later a full process) is an investment once; it takes effect after a lag and lowers the errors, the blocks and the dip of a lost lead. The lead leaves at a hashed month unless retained (a raise costs every month).
//   Payroll is in rupees (paise), converted at the month's rate with a spread; a float held in rupees comes back at the end at that day's rate. Nothing can make money by itself: a hire pays a fee and ramps, a cut pays its notice, a playbook is paid once, a change of overlap pays a sync fee and applies next month, a hired slot has its own hashed skill (no re-roll), the festival, the dip and the failures are hashes of (seed, month).
//   Everything is a ledger entry with a key m<month>:rm:<k>:<line> (A:rm:float; I:rm:sales; X:rm:pay / fee / comp / acc / run / cred / tax / setup / doc / sev / rec / sync).
import { post, balance } from '../ledger.js';
import { schedule } from '../clock.js';
import { ECON, rulesOf } from '../content/economy.js';
import { CAL } from '../content/calendar.js';
import { pctBp, mulDiv } from '../money.js';
import { hashStr } from '../rng.js';
import { draw, toLocal, floorMulDiv, ceilMulDiv, feeBp } from './invest.js';
import { pay } from './credit.js';
import { unitOf } from './partnership.js';
import { activeBusiness } from './business.js';
import { note } from './util.js';
import { remember } from './history.js';
import { rmOf, docLevel, crew, rmBlocks } from './remote_cost.js';
import { openLines, hireLines, cutLines, docLines, ovLines, closeLines } from '../content/remote.js';

const Q = () => ECON.v6.rm, isInt = Number.isSafeInteger, MD = CAL.monthDays;
export { docLevel, crew, rmBlocks };
export const ITEM = Object.freeze({ month: 'rm-month' });
export const stateOf = rmOf;
export const opened = (st) => !!(rulesOf(st).v6 && st.world && st.world.opened && st.world.opened[20] != null);
const key = (st, k, line) => 'm' + st.month + ':rm:' + k + ':' + line, dkey = (st, w, line) => 'm' + st.month + ':rm:d' + w.hn + ':' + line;
const hashN = (st, tag) => (hashStr(st.seed + ':rm:' + tag) >>> 0);
const step3 = (h, [lo, hi, s]) => lo + s * ((h >>> 0) % ((hi - lo) / s + 1));
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x)), smul = (a, n, d) => { const neg = (a < 0) !== (n < 0), v = floorMulDiv(Math.abs(a), Math.abs(n), d); return neg ? -v : v; };
const unit = (st) => unitOf(st);

/* ------------------------------------------------------------------ the rupee: a pure function of the seed and the month of opening */
const CACHE = new Map();
function pathOf(st) {
  const b = st.world.opened[20], id = String(st.seed >>> 0) + ':' + b; let P = CACHE.get(id);
  if (!P) { P = { r0: step3(hashN(st, 'r0'), Q().inr.band), rate: [] }; P.rate.push(P.r0); CACHE.set(id, P); if (CACHE.size > 64) CACHE.delete(CACHE.keys().next().value); }
  return P;
}
function extend(st, P, a) {
  const Y = Q().inr;
  for (let i = P.rate.length; i <= a; i++) {
    const r = P.rate[i - 1], noise = Math.round((draw(st, 'rm:ya:' + i) + draw(st, 'rm:yb:' + i) - 1) * Y.noiseBp), pull = smul(r - P.r0, Y.pullBp, 10000);
    P.rate.push(clamp(r + smul(r, noise, 10000) - pull, floorMulDiv(P.r0, Y.loBp, 10000), floorMulDiv(P.r0, Y.hiBp, 10000)));
  }
}
const ageAt = (st, m) => Math.max(0, m - st.world.opened[20]);
/** The rupee in ppm (agorot for one paisa) in month m; the same at the opening and now. */
export const rateAt = (st, m) => { const P = pathOf(st), a = ageAt(st, m); extend(st, P, a); return P.rate[a]; };
export const spot = (st) => rateAt(st, st.month);
export const rate0 = (st) => pathOf(st).r0;

/* ------------------------------------------------------------------ the record */
const blank = (st) => ({ given: null, b: st.world.opened[20], hn: 0, lv: 0, closed: false, k: 0, am: 0, chain: false, cpi0: 0, base: 0, model: 'ag', team: [], docs: { 1: null, 2: null }, ov: 'narrow', ovN: 'narrow', ovC: 0,
  lead: { at: 0, raised: 0, gone: null, dipTo: -1, left: 0 }, fest: {}, flt: null, last: null, run0: 0, alt0: 0, best: 0, altBest: 0, done: 0, qs0: 0, qBest: 0, mg0: 0, mgBest: 0, inN: 0, outN: 0, paidM: -9, opens: 0, hires: 0, cuts: 0, fails: 0, dipN: 0, festN: 0, hist: [], uT: 0 });
export function start(st) { if (!opened(st) || !st.world || st.world.rm) return false; st.world.rm = blank(st); remember(st, 'in', null, 'rm-open', { b: st.world.rm.b }); return true; }
const hist = (st, w, tag, n) => { w.hist.push([st.month, tag, n | 0]); if (w.hist.length > 24) w.hist.shift(); };
const live = (w) => !!w && w.lv > 0 && !w.closed;
const idx = (st, w, x) => mulDiv(x, st.macro.cpiPpm, w.cpi0 || st.macro.cpiPpm);
const chain = (st, w) => { if (!w.chain && live(w)) { w.chain = schedule(st, { id: 'rm:' + (w.k + 1), due: st.clock.day + MD, kind: ITEM.month, data: { k: w.k + 1 } }, { late: true }).ok !== false; } };
const fxPart = (st, paise, r) => { const g = toLocal(paise, r); return { g, fee: feeBp(g, Q().open.spreadBp) }; };
const isAg = (w) => w.model === 'ag';
const noticeM = (w) => (isAg(w) ? Q().ag.notice : Q().di.notice);

/** A member's wage in paise a month at the opening rate, indexed to prices; the lead earns a multiple, and more after a raise. */
const wageOf = (st, w, m) => {
  const T = Q().team; let b = pctBp(idx(st, w, w.base), T.payBp);
  if (m.lead) { b = pctBp(b, T.leadMul); if (w.lead.raised) b = pctBp(b, 10000 + Q().lead.raiseBp); }
  return ceilMulDiv(b, 1000000, rate0(st));
};
/** What a month of a member costs the household in paise (the agency's wage plus its margin, or the wage alone). */
const billOf = (st, w, m) => { const x = wageOf(st, w, m); return isAg(w) ? pctBp(x, 10000 + Q().ag.marginBp) : x; };
const onPay = (w) => w.team.filter((m) => !m.vac);
const payroll = (st, w) => onPay(w).reduce((s, m) => s + billOf(st, w, m), 0);
const hireFee = (st, w) => pctBp(unit(st), isAg(w) ? Q().ag.placeBp : Q().di.recBp);

/* ------------------------------------------------------------------ opening and closing the desk */
export function openQuote(st, model) {
  const w = stateOf(st), O = Q().open, md = model === 'di' ? 'di' : 'ag';
  if (!w || !opened(st)) return { ok: false, reason: 'closed', text: 'עוד אין צוות רחוק להחליט עליו.' };
  if (live(w)) return { ok: false, reason: 'open', text: 'הצוות הרחוק כבר פועל.' };
  if (w.closed) return { ok: false, reason: 'sold', text: 'הצוות הרחוק כבר נסגר.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא פותחים צוות חדש.' };
  const U = unit(st), setup = pctBp(U, md === 'ag' ? O.agSetupBp : O.diSetupBp), law = pctBp(U, md === 'ag' ? O.agLawBp : O.diLawBp), fee = pctBp(U, md === 'ag' ? Q().ag.placeBp : Q().di.recBp);
  const leadWage = ceilMulDiv(pctBp(pctBp(U, Q().team.payBp), Q().team.leadMul), 1000000, rate0(st)), bill = md === 'ag' ? pctBp(leadWage, 10000 + Q().ag.marginBp) : leadWage;
  const sen = O.floatM * bill, f = fxPart(st, sen, spot(st)), total = setup + law + fee + f.g + f.fee;
  if (total > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לפתיחת צוות.' };
  return { ok: true, model: md, setup, law, fee, sen, float: f.g, convFee: f.fee, total, wage: toLocal(bill, spot(st)), months: O.floatM };
}
export const openSheet = (st, model) => { const q = openQuote(st, model); return q.ok ? openLines(q) : null; };
export function open(st, model) {
  const w = stateOf(st), q = openQuote(st, model); if (!q.ok) return w && live(w) ? { ok: true, repeat: true } : q;
  w.hn += 1; w.model = q.model; w.cpi0 = st.macro.cpiPpm; w.base = unit(st); w.lv = 1; w.am = 0; w.opens += 1;
  post(st, dkey(st, w, 'open'), 'remote', 'צוות רחוק — פתיחה', [['A:rm:float', q.float], ['X:rm:setup', q.setup], ['X:rm:fee', q.law + q.fee + q.convFee], ['A:cash', -q.total]]); st.household.cash -= q.total; w.inN += q.total;
  w.flt = { sen: q.sen, book: q.float }; w.team = [{ slot: 0, k0: 0, lead: true, notice: -1, vac: 0 }];
  w.lead = { at: Q().lead.lo + (hashN(st, 'lead:at') % (Q().lead.hi - Q().lead.lo + 1)), raised: 0, gone: null, dipTo: -1, left: 0 };
  hist(st, w, 'open:' + q.model, q.total); note(st, 'rm-open', q.model); remember(st, 'in', null, 'rm-opened', { model: q.model }); chain(st, w); return { ok: true, total: q.total, model: q.model };
}
const floatBack = (st, w, k) => {
  const f = w.flt; if (!f) return 0; const r = spot(st), g = toLocal(f.sen, r), fee = feeBp(g, Q().open.spreadBp), net = g - fee, d = f.book - g;
  post(st, k, 'remote-float', 'צוות רחוק — הכסף שהוחזק ברופי חוזר', [['A:cash', net], ['X:rm:fee', fee], ['A:rm:float', -f.book], d === 0 ? null : [d > 0 ? 'X:rm:fxres' : 'I:rm:fxres', d]].filter(Boolean)); st.household.cash += net; w.outN += net; w.flt = null; return net;
};
export function closeQuote(st) {
  const w = stateOf(st); if (!w || !live(w)) return { ok: false, reason: 'no-desk', text: 'אין צוות לסגור.' };
  const mo = payroll(st, w), r = spot(st), months = noticeM(w), sev = toLocal(mo, r) * months, minM = isAg(w) ? Math.max(0, Q().ag.minTerm - w.am) : 0, minPay = toLocal(mo, r) * minM;
  const back = w.flt ? toLocal(w.flt.sen, r) - feeBp(toLocal(w.flt.sen, r), Q().open.spreadBp) : 0;
  if (sev + minPay > st.household.cash + back) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לסגירה.' };
  return { ok: true, sev, minPay, months, minM, back, model: w.model };
}
export const closeSheet = (st) => { const q = closeQuote(st); return q.ok ? closeLines(q) : null; };
export function close(st) {
  const w = stateOf(st), q = closeQuote(st); if (!q.ok) return w && w.closed ? { ok: true, repeat: true } : q; w.hn += 1;
  if (q.sev + q.minPay > 0) { pay(st, dkey(st, w, 'sev'), 'remote-fee', 'צוות רחוק — הודעה מראש ותקופה מינימלית', 'X:rm:sev', q.sev + q.minPay); w.inN += q.sev + q.minPay; }
  floatBack(st, w, dkey(st, w, 'float')); w.team = []; w.lv = 0; w.closed = true; hist(st, w, 'closed', q.sev); note(st, 'rm-close', null); return { ok: true };
}

/* ------------------------------------------------------------------ hiring and cutting */
export function hireQuote(st) {
  const w = stateOf(st), T = Q().team; if (!w || !live(w)) return { ok: false, reason: 'no-desk', text: 'אין צוות שאפשר להוסיף לו.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא מגייסים.' };
  const n = w.team.length; if (n >= T.max) return { ok: false, reason: 'full', text: 'הצוות מלא.' };
  const fee = hireFee(st, w), m = { slot: -1, lead: false }, slots = w.team.map((x) => x.slot); let s = 1; while (slots.includes(s)) s++; m.slot = s;
  if (fee > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לגיוס.' };
  const wage = toLocal(billOf(st, w, m), spot(st));
  return { ok: true, fee, wage, slot: s, n: n + 1, model: w.model, ramp: Q().team.ramp };
}
export const hireSheet = (st) => { const q = hireQuote(st); return q.ok ? hireLines(q) : null; };
export function hire(st) {
  const w = stateOf(st), q = hireQuote(st); if (!q.ok) return q; w.hn += 1;
  pay(st, dkey(st, w, 'hire'), 'remote-fee', isAg(w) ? 'צוות רחוק — דמי השמה' : 'צוות רחוק — גיוס', isAg(w) ? 'X:rm:fee' : 'X:rm:rec', q.fee); w.inN += q.fee;
  w.team.push({ slot: q.slot, k0: w.am, lead: false, notice: -1, vac: 0 }); w.hires += 1; hist(st, w, 'hire', q.fee); note(st, 'rm-hire', null); return { ok: true, fee: q.fee };
}
const cutTarget = (w) => { const c = w.team.filter((m) => !m.lead && m.notice < 0).sort((a, b) => b.slot - a.slot); return c[0] || null; };
export function cutQuote(st) {
  const w = stateOf(st); if (!w || !live(w)) return { ok: false, reason: 'no-desk', text: 'אין צוות.' };
  const t = cutTarget(w); if (!t) return { ok: false, reason: 'none', text: 'אין חבר צוות שאפשר לשחרר: ראש הצוות נשאר.' };
  const left = noticeM(w), per = toLocal(billOf(st, w, t), spot(st));
  return { ok: true, months: left, per, owed: per * left, model: w.model, slot: t.slot };
}
export const cutSheet = (st) => { const q = cutQuote(st); return q.ok ? cutLines(q) : null; };
export function cut(st) {
  const w = stateOf(st), q = cutQuote(st); if (!q.ok) return q; w.hn += 1; const t = cutTarget(w); t.notice = q.months; w.cuts += 1; hist(st, w, 'cut', q.owed); note(st, 'rm-cut', null); return { ok: true };
}

/* ------------------------------------------------------------------ the playbook, the overlap, the raise */
export function docQuote(st, lv) {
  const w = stateOf(st), D = Q().doc; lv = lv === 2 ? 2 : 1; if (!w || !live(w)) return { ok: false, reason: 'no-desk', text: 'אין צוות שאפשר לתעד בשבילו.' };
  if (w.docs[lv] != null) return { ok: false, reason: 'busy', text: lv === 1 ? 'המסמך כבר נכתב.' : 'התהליך כבר כתוב.' };
  if (lv === 2 && w.docs[1] == null) return { ok: false, reason: 'order', text: 'קודם מסמך מסירה, ואחר כך תהליך מלא.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא מתחילים השקעה חדשה.' };
  const cost = pctBp(unit(st), lv === 1 ? D.c1Bp : D.c2Bp); if (cost > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף.' };
  return { ok: true, lv, cost, lag: D.lag, cutBp: lv === 1 ? D.cut1Bp : D.cut2Bp };
}
export const docSheet = (st, lv) => { const q = docQuote(st, lv); return q.ok ? docLines(q) : null; };
export function docWrite(st, lv) {
  const w = stateOf(st), q = docQuote(st, lv); if (!q.ok) return w && w.docs[lv === 2 ? 2 : 1] === st.month ? { ok: true, repeat: true } : q; w.hn += 1;
  post(st, dkey(st, w, 'doc' + q.lv), 'remote-fee', q.lv === 1 ? 'צוות רחוק — מסמך מסירה' : 'צוות רחוק — תהליך מלא', [['X:rm:doc', q.cost], ['A:cash', -q.cost]]); st.household.cash -= q.cost; w.inN += q.cost;
  w.docs[q.lv] = st.month; hist(st, w, 'doc' + q.lv, q.cost); note(st, 'rm-doc', q.lv); return { ok: true };
}
export function ovQuote(st, mode) {
  const w = stateOf(st); if (!w || !live(w)) return { ok: false, reason: 'no-desk', text: 'אין צוות.' };
  const m = mode === 'wide' ? 'wide' : 'narrow'; if (w.ovN === m) return { ok: false, reason: 'same', text: 'זה כבר ההסדר.' };
  const fee = pctBp(unit(st), Q().sync.changeBp); return { ok: true, mode: m, fee, blocksNow: rmBlocks(st) };
}
export const ovSheet = (st, mode) => { const q = ovQuote(st, mode); return q.ok ? ovLines(q) : null; };
export function setOv(st, mode) {
  const w = stateOf(st), q = ovQuote(st, mode); if (!q.ok) return q.reason === 'same' ? { ok: true, repeat: true } : q; w.hn += 1;
  pay(st, dkey(st, w, 'sync'), 'remote-fee', 'צוות רחוק — שינוי שעות חפיפה', 'X:rm:sync', q.fee); w.inN += q.fee; w.ovN = q.mode; w.ovC += 1; hist(st, w, 'ov:' + q.mode, q.fee); note(st, 'rm-ov', q.mode); return { ok: true };
}
/** A story card: the lead's raise (a monthly cost on the wage; the lead is likelier to stay) or none. Idempotent. */
export function setRaise(st, on) { const w = stateOf(st); if (!w || !live(w) || !on || w.lead.raised || w.lead.gone != null) return { ok: false }; w.lead.raised = 1; hist(st, w, 'raise', 0); note(st, 'rm-raise', null); return { ok: true }; }
/** A story card: a slowdown planned for (the festival week this year). Idempotent per year. */
export function planFest(st) { const w = stateOf(st); if (!w || !live(w)) return { ok: false }; const j = Math.floor(w.am / 12); if (w.fest[j]) return { ok: true, repeat: true }; w.fest[j] = 1; hist(st, w, 'plan', j); return { ok: true }; }

/* ------------------------------------------------------------------ one month of the desk */
const MONTH_IN_YEAR = (am) => ((am - 1) % 12) + 1;
function amounts(st, w) {
  const C = Q(), T = C.team, E = C.err, k = w.am, doc = docLevel(st, w), j = Math.floor((k - 1) / 12), Ld = w.lead;
  // the lead leaves (or is retained), and comes back replaced
  const lm = w.team.find((m) => m.lead);
  if (Ld.gone == null && k === Ld.at && lm && !lm.vac) {
    const stay = Ld.raised && draw(st, 'rm:lead2') * 10000 < C.lead.retainBp;
    if (!stay) { Ld.gone = k; const dur = isAg(w) ? C.ag.dur : C.di.dur; Ld.dipTo = k + dur - 1; lm.vac = 1; w.dipN += 1; hist(st, w, 'lead-left', 0); }
  }
  let recFee = 0;
  if (Ld.gone != null && Ld.dipTo >= 0 && k === Ld.dipTo + 1 && lm && lm.vac) { lm.vac = 0; lm.k0 = k - 1; Ld.dipTo = -1; if (!isAg(w)) recFee = pctBp(unit(st), C.di.recBp); hist(st, w, 'lead-back', recFee); }
  const dip = Ld.gone != null && Ld.dipTo >= 0 && k >= Ld.gone && k <= Ld.dipTo, dipBase = isAg(w) ? C.ag.dipBp : C.di.dipBp, dipF = dip ? 10000 - pctBp(dipBase, doc >= 2 ? C.doc.dip2 : doc === 1 ? C.doc.dip1 : 10000) : 10000;
  // the festival week of this year
  const fm = C.fest.from + Math.floor(draw(st, 'rm:fest:' + j) * (C.fest.to - C.fest.from + 1)), fest = MONTH_IN_YEAR(k) === fm;
  let festF = 10000; if (fest) { let lose = C.fest.festBp; if (w.fest[j]) lose = pctBp(lose, C.fest.planF); if (doc >= 1) lose = pctBp(lose, C.fest.docF); festF = 10000 - lose; if (!w.fest['n' + j]) { w.fest['n' + j] = 1; w.festN += 1; } }
  const miss = w.given == null ? 0 : Math.max(0, rmBlocks(st) - w.given), failP = pctBp(w.ov === 'wide' ? E.failWide : E.failBp, 10000 - (doc >= 2 ? E.failCut2 : doc === 1 ? E.failCut1 : 0)) + miss * E.shortBp;
  const fail = crew(w) > 0 && draw(st, 'rm:fail:' + k) * 10000 < failP, slipF = fail ? 10000 - E.slipBp : 10000;
  let prod = 0, full = 0;
  for (const m of w.team) {
    if (m.vac) continue; const sk = step3(hashN(st, 'skill:' + m.slot), T.skill), age = k - m.k0, rp = age <= T.ramp.length ? T.ramp[age - 1] : 10000, nf = m.notice >= 0 ? 6000 : 10000;
    prod += pctBp(pctBp(pctBp(T.per * 100, sk), rp), nf); full += T.per * 100;
  }
  prod = pctBp(pctBp(pctBp(prod, dipF), festF), slipF);
  let err = E.baseBp + Math.floor(draw(st, 'rm:ew:' + k) * (E.wobBp + 1)) + (fail ? E.failAdd : 0);
  err = pctBp(err, 10000 - (doc >= 2 ? C.doc.cut2Bp : doc === 1 ? C.doc.cut1Bp : 0));
  const rew = pctBp(prod, err), acc = prod - rew, season = 10000 + Math.round((draw(st, 'rm:s:' + k) * 2 - 1) * C.work.seasonBp), b = activeBusiness(st), biz = b && b.last && b.last.net > 0 ? C.work.bizBp : 0;
  const dem = pctBp(pctBp(pctBp(full, C.work.demBp), season), 10000 + biz), sold = Math.min(acc, dem);
  return { prod, err, rew, acc, dem, sold, fail, fest, dip, recFee, doc, season, full };
}
function stepDesk(st, w) {
  const C = Q(), a = amounts(st, w), r = spot(st), K = w.k, memo = 'צוות רחוק', pu = pctBp(idx(st, w, w.base), C.work.priceBp), R = floorMulDiv(a.sold, pu, 100), cred = pctBp(floorMulDiv(a.rew, pu, 100), C.err.credBp);
  const P = payroll(st, w), f = fxPart(st, P, r), n = onPay(w).length, comp = isAg(w) ? 0 : pctBp(f.g, C.di.compBp), acc = isAg(w) ? 0 : pctBp(idx(st, w, w.base), C.di.accBp), run = n * pctBp(idx(st, w, w.base), C.team.runBp), blocks = rmBlocks(st);
  if (R > 0) { post(st, key(st, K, 'sales'), 'remote', memo + ' — מכירות', [['A:cash', R], ['I:rm:sales', -R]]); st.household.cash += R; w.outN += R; }
  const out = (k2, ac, label, x) => { if (x > 0) { pay(st, key(st, K, k2), 'remote', memo + ' — ' + label, ac, x); w.inN += x; } };
  out('pay', 'X:rm:pay', isAg(w) ? 'חשבונית הסוכנות' : 'שכר', f.g); out('fee', 'X:rm:fee', 'המרה', f.fee); out('comp', 'X:rm:comp', 'עלויות מעסיק', comp); out('acc', 'X:rm:acc', 'שירות שכר', acc); out('run', 'X:rm:run', 'כלים ומחשבים', run);
  out('cred', 'X:rm:cred', 'זיכוי ללקוחות על עבודה חוזרת', cred); out('rec', 'X:rm:rec', 'גיוס ראש צוות חדש', a.recFee);
  const op = R - f.g - f.fee - comp - acc - run - cred - a.recFee, tax = op > 0 ? pctBp(op, C.open.taxBp) : 0; out('tax', 'X:rm:tax', 'מס', tax); const net = op - tax;
  w.paidM = st.month; if (a.fail) w.fails += 1; w.uT += a.sold;
  w.last = { m: st.month, k: K, R, op, net, prod: a.prod, rew: a.rew, acc: a.acc, sold: a.sold, dem: a.dem, err: a.err, fail: a.fail, fest: a.fest, dip: a.dip, cost: f.g + f.fee + comp + acc + run + cred + a.recFee, cred, blocks, n, rate: r, margin: R > 0 ? Math.floor(op * 10000 / R) : 0, doc: a.doc, ov: w.ov, pu };
  const G = C.goal, ge = a.sold >= G.units * 100 && blocks <= G.blocks;
  if (ge) { w.run0 += 1; if (w.run0 > w.best) w.best = w.run0; } else w.run0 = 0;
  if (w.run0 >= G.months) w.done = 1;
  if (a.sold >= G.altUnits * 100 && op >= pctBp(idx(st, w, w.base), G.altBp)) { w.alt0 += 1; if (w.alt0 > w.altBest) w.altBest = w.alt0; if (w.alt0 >= G.months) w.done = 1; } else w.alt0 = 0;
  if (a.prod > 0 && a.err <= G.qBp) { w.qs0 += 1; if (w.qs0 > w.qBest) w.qBest = w.qs0; } else w.qs0 = 0;
  if (R > 0 && w.last.margin >= G.mBp) { w.mg0 += 1; if (w.mg0 > w.mgBest) w.mgBest = w.mg0; } else w.mg0 = 0;
  for (const m of w.team) if (m.notice > 0) m.notice -= 1;
  w.team = w.team.filter((m) => m.notice !== 0 || m.lead);
  w.ov = w.ovN;
}
function onMonth(st, it) {
  const w = stateOf(st), k = it.data.k; if (!w || k !== w.k + 1) return { text: null };
  w.k = k; w.chain = false; const was = live(w);
  if (was) { w.am += 1; stepDesk(st, w); }
  if (live(w)) { w.chain = true; schedule(st, { id: 'rm:' + (k + 1), due: it.due + MD, kind: ITEM.month, data: { k: k + 1 } }, { late: true }); }
  return { text: null };
}
export const handlers = Object.freeze({ [ITEM.month]: onMonth });

/* ------------------------------------------------------------------ what the goals, the screens and the other chapters read */
export const lessonRun = (st) => { const w = stateOf(st); return w ? (w.done ? Q().goal.months : Math.max(w.run0, w.alt0)) : 0; };
export const lessonDone = (st) => { const w = stateOf(st); return !!w && w.done === 1; };
export const qualityRun = (st) => { const w = stateOf(st); return w ? w.qBest : 0; };
export const marginRun = (st) => { const w = stateOf(st); return w ? w.mgBest : 0; };
export const months = (st) => { const w = stateOf(st); return w ? w.am : 0; };
export const monthPaid = (st) => { const w = stateOf(st); return !!w && w.paidM >= st.month - 1; };
/** What the desk earned last month after everything (a positive result): an income source for a non-bank lender. */
export const incomeFor = (st) => { const w = stateOf(st); return w && w.last && w.last.m >= st.month - 1 && w.last.net > 0 ? w.last.net : 0; };
const floatIls = (st, w) => (w && w.flt ? toLocal(w.flt.sen, spot(st)) : 0);
/** What a notice still to be paid is: an obligation the household has taken on (counted against it; an arrangement reads it). */
const owed = (st, w) => (w ? w.team.reduce((s, m) => s + (m.notice > 0 ? toLocal(billOf(st, w, m), spot(st)) * m.notice : 0), 0) : 0);
export const net = (st) => { const w = stateOf(st); return w && st.world && st.world.opened && st.world.opened[20] != null ? pctBp(floatIls(st, w), 10000 - Q().open.hairBp) - owed(st, w) : 0; };
export const bookNet = (st) => { const w = stateOf(st); return w && w.flt ? w.flt.book - owed(st, w) : -owed(st, w); };
/** The float as a line of the currency book: today's value in shekels. */
export const currencyLine = (st) => { const w = stateOf(st); if (!w || !w.flt) return null; const v = floatIls(st, w); return { cur: 'INR', name: 'רופי הודי', long: v, short: 0, hedged: 0, net: v }; };
export const result = (st) => { const w = stateOf(st); return w ? w.outN + floatIls(st, w) - w.inN : 0; };
export function view(st) {
  const C = Q(), w = stateOf(st); if (!w) return { on: false };
  const lv = live(w), r = spot(st), hq = hireQuote(st), cq = cutQuote(st), clq = closeQuote(st), d1 = docQuote(st, 1), d2 = docQuote(st, 2), oq = ovQuote(st, w.ovN === 'wide' ? 'narrow' : 'wide');
  return { on: true, live: lv, closed: w.closed, am: w.am, rate: r, rate0: rate0(st), unit: unit(st), model: w.model, n: w.team.length, crew: crew(w), blocks: rmBlocks(st), given: w.given == null ? rmBlocks(st) : w.given, ov: w.ov, ovN: w.ovN,
    team: w.team.map((m) => ({ slot: m.slot, lead: m.lead, vac: !!m.vac, notice: m.notice, age: Math.max(0, w.am - m.k0) })), doc: docLevel(st, w), docs: { 1: w.docs[1], 2: w.docs[2] }, lead: { at: w.lead.at, gone: w.lead.gone != null, dip: w.lead.gone != null && w.lead.dipTo >= 0, raised: !!w.lead.raised },
    flt: w.flt ? { sen: w.flt.sen, ils: floatIls(st, w), book: w.flt.book } : null, last: w.last, owed: owed(st, w),
    can: { open: openQuote(st, 'ag').ok || openQuote(st, 'di').ok, why: openQuote(st, 'ag').ok ? null : openQuote(st, 'ag').text, hire: hq.ok, whyHire: hq.ok ? null : hq.text, cut: cq.ok, whyCut: cq.ok ? null : cq.text, doc1: d1.ok, whyDoc1: d1.ok ? null : d1.text, doc2: d2.ok, whyDoc2: d2.ok ? null : d2.text, ov: oq.ok, close: clq.ok },
    sheets: { openAg: openSheet(st, 'ag') || [], openDi: openSheet(st, 'di') || [], hire: hireSheet(st) || [], cut: cutSheet(st) || [], doc1: docSheet(st, 1) || [], doc2: docSheet(st, 2) || [], ov: ovSheet(st, w.ovN === 'wide' ? 'narrow' : 'wide') || [], close: closeSheet(st) || [] },
    count: { run: w.run0, alt: w.alt0, need: C.goal.months, done: !!w.done, q: w.qs0, mg: w.mg0 }, result: result(st) };
}
export function rmProblems(st) {
  const p = [], bad = (m) => p.push('remote ' + m), w = st.world && st.world.rm; if (w === undefined || w === null) return p;
  for (const k of ['hn', 'lv', 'am', 'k', 'base', 'run0', 'alt0', 'best', 'inN', 'outN']) if (!isInt(w[k]) || w[k] < 0) bad(k);
  if (w.lv > 1) bad('lv'); if (w.model !== 'ag' && w.model !== 'di') bad('model'); if (w.team.length > Q().team.max) bad('team size'); if (live(w) && !w.team.some((m) => m.lead)) bad('no lead');
  if (w.flt && (!isInt(w.flt.sen) || w.flt.sen < 0 || !isInt(w.flt.book) || w.flt.book < 0)) bad('float'); if (!live(w) && w.team.length) bad('team without desk');
  if (st.ledger && st.ledger.bal && balance(st, 'A:rm:float') !== (w.flt ? w.flt.book : 0)) bad('ledger float');
  return p;
}
/** True when the festival week of this year falls in the month after the one that is closing (a card can ask about it first). */
export function festSoon(st) {
  const w = stateOf(st); if (!w || !live(w)) return false; const k = w.am + 1, j = Math.floor((k - 1) / 12), C = Q().fest, fm = C.from + Math.floor(draw(st, 'rm:fest:' + j) * (C.to - C.from + 1));
  return MONTH_IN_YEAR(k) === fm;
}
