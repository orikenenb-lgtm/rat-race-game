// מסלול חיים — CHAPTER 12: A LICENCE (08-CHAPTERS-4-9 §0 G1–G12, rules ≥ 6). Pure: state in, state mutated; no DOM, no wall clock, no random stream (G7: every uncertain thing is a hash of the seed and a tag: `draw`).
//   Selling in Germany needs a licence. The player's tools (each one propose → confirm → apply once, G8; money only through the ledger, G6, keys m<month>:lic:<seq>:<k>):
//   · the application: a fee, a wait (a hash), an inspection at the end whose result is a hash of the seed and the attempt number (a reload cannot re-roll it); a local consultant costs a fee and buys a month and a better chance; a failed inspection can be asked again; a withdrawn application gets nothing back
//   · the fit-out to the standards (basic or full: a one-time cost, an expense) and a yearly audit (a fee; with less than the full fit-out it can find a fault)
//   · selling in Germany: net sales (VAT is passed on and is not income: one plain rule), the cost of the goods, bookkeeping, tax; with no licence or a short fit-out every month has a hashed chance of a check: a fine (and, with no licence, a stop); a fine asks to be corrected within months or the licence is suspended
//   · the product certificate for the EU: without it a shipment of a chapter 8 export order may be held at the border (a hashed draw, once per order, a fee)
//   Nothing here makes money by itself: every step costs; selling is the only income and its expected margin is lower than its fines when no licence is held; an application withdrawn and filed again pays again.
import { post } from '../ledger.js';
import { schedule } from '../clock.js';
import { ECON, rulesOf } from '../content/economy.js';
import { CAL } from '../content/calendar.js';
import { pctBp } from '../money.js';
import { draw } from './invest.js';
import { pay } from './credit.js';
import { taxOn } from './work.js';
import { unitOf } from './partnership.js';
import { ordersOf } from './export.js';
import { note } from './util.js';
import { remember } from './history.js';
import { applyLines, WITHDRAW_SHEET, fitLines, REINSPECT_SHEET, certLines, startLines } from '../content/licence.js';

const X = () => ECON.v6.lic, isInt = Number.isSafeInteger, MD = CAL.monthDays;
export const ITEM = Object.freeze({ month: 'lic-month' });
export const stateOf = (st) => (st.world && st.world.lic ? st.world.lic : null);
export const opened = (st) => !!(rulesOf(st).v6 && st.world && st.world.opened && st.world.opened[12] != null);
const amt = (st, bp) => pctBp(unitOf(st), bp);
const key = (st, r, k) => 'm' + st.month + ':lic:' + (r.seq = (r.seq | 0) + 1) + ':' + k;
const FITS = ['none', 'basic', 'full'];

/* ------------------------------------------------------------------ the record (created once, in the month after the chapter opens) */
export function start(st) {
  if (!opened(st) || !st.world || st.world.lic) return false;
  st.world.lic = { b: st.world.opened[12], k: 0, seq: 0, app: null, tries: 0, apps: 0, fit: 'none', licence: null, audits: 0, cert: null, certMonths: 0, reg: false, op: false, stop: 0, fines: 0, fineSum: 0, pend: null, fixes: 0, missed: 0, lm: 0, lmFix: 0,
    opMonths: 0, holds: 0, hold: {}, sales: 0, spent: 0, visits: 0, cons: false };
  schedule(st, { id: 'lic:1', due: st.clock.day + 1, kind: ITEM.month, data: { k: 1 } }, { late: true });
  remember(st, 'de', null, 'licence-open', { b: st.world.lic.b });
  return true;
}
export const licensed = (st) => { const r = stateOf(st); return !!r && !!r.licence; };
/** Full fit-out and a licence in force: what a fine asks to reach. */
export const compliant = (st) => { const r = stateOf(st); return !!r && !!r.licence && r.fit === 'full'; };
const spend = (st, r, k, kind, memo, acct, cents) => { const p = pay(st, key(st, r, k), kind, memo, acct, cents); r.spent += cents; return p; };
/** Why a spending decision is not possible now (a reason + a text), or null. The same rules for every decision: an arrangement, an unpaid bill, a non-bank loan that is behind. */
export function canSpend(st, cents) {
  if (!opened(st) || !stateOf(st)) return { reason: 'closed', text: 'הפרק עוד לא התחיל.' };
  if (st.status !== 'active') return { reason: 'inactive', text: 'החיים הסתיימו.' };
  if (st.arrangement) return { reason: 'arrangement', text: 'בזמן הסדר חוב אין מגישים בקשות ולא מתחייבים להוצאות חדשות.' };
  if (st.arrears.balance > 0) return { reason: 'arrears', text: 'הרשות לא מקבלת בקשה ממי שיש לו חשבון שלא שולם. קודם משלמים.' };
  if (Array.isArray(st.loans) && st.loans.some((l) => l && l.kind === 'nonbank' && l.missed > 0)) return { reason: 'nonbank', text: 'יש הלוואה מחוץ לבנק שבפיגור. הרשות לא מאשרת בקשה עד שמסדירים אותה.' };
  if (cents > st.household.cash) return { reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לזה.' };
  return null;
}

/* ------------------------------------------------------------------ the application */
export function applyQuote(st, cons) {
  const C = X(), r = stateOf(st); if (!opened(st) || !r) return { ok: false, reason: 'closed', text: 'הפרק עוד לא התחיל.' };
  const k = r.apps, base = C.app.wait[0] + Math.floor(draw(st, 'lic:wait:' + k) * (C.app.wait[1] - C.app.wait[0] + 1));
  const wait = cons ? Math.max(C.app.cons.minWait, base - C.app.cons.waitLess) : base;
  return { ok: true, cons: !!cons, fee: amt(st, C.app.feeBp), consFee: cons ? amt(st, C.app.cons.feeBp) : 0, wait, n: k };
}
export function canApply(st, q) {
  const r = stateOf(st); if (r.licence) return { reason: 'have', text: 'כבר יש רישיון.' };
  if (r.app) return { reason: 'filed', text: 'בקשה אחת פתוחה בכל רגע.' };
  return canSpend(st, q.fee + q.consFee);
}
export const applySheet = (st, q) => applyLines(q);
export function apply(st, cons) {
  const r = stateOf(st), q = applyQuote(st, !!cons); if (!q.ok) return q;
  if (r.app || r.licence) return { ok: true, repeat: true };
  const bad = canApply(st, q); if (bad) return { ok: false, ...bad };
  spend(st, r, 'app', 'licence-fee', 'בקשה לרישיון בגרמניה — אגרה', 'X:licence:fee', q.fee);
  if (q.consFee > 0) spend(st, r, 'cons', 'licence-fee', 'יועץ מקומי לבקשה לרישיון', 'X:licence:consultant', q.consFee);
  r.app = { m: st.month, due: st.month + q.wait, cons: q.cons, stage: 'wait', n: r.apps }; r.apps += 1; if (q.cons) r.cons = true;
  note(st, 'licence-apply', q.wait); remember(st, 'de', null, 'licence-apply', { cons: q.cons });
  return { ok: true, wait: q.wait };
}
export function withdraw(st) {
  const r = stateOf(st); if (!r || !r.app) return { ok: true, repeat: true };
  r.app = null; note(st, 'licence-withdraw'); return { ok: true };
}
export const withdrawSheet = (st) => { const r = stateOf(st); return r && r.app ? WITHDRAW_SHEET(r.app) : null; };
export function reinspectQuote(st) {
  const r = stateOf(st), C = X().insp; if (!r || !r.app || r.app.stage !== 'failed') return { ok: false, reason: 'none', text: 'אין ביקורת שנכשלה.' };
  return { ok: true, fee: amt(st, C.reBp), wait: C.reWait };
}
export function reinspect(st) {
  const r = stateOf(st), q = reinspectQuote(st); if (!q.ok) return r && r.app && r.app.stage === 'wait' ? { ok: true, repeat: true } : q;
  const bad = canSpend(st, q.fee); if (bad) return { ok: false, ...bad };
  spend(st, r, 'reinsp', 'licence-fee', 'ביקורת חוזרת לרישיון', 'X:licence:fee', q.fee); r.app.stage = 'wait'; r.app.due = st.month + q.wait; return { ok: true };
}
export const reinspectSheet = (st) => { const q = reinspectQuote(st); return q.ok ? REINSPECT_SHEET(q) : null; };
/** The chance, bp, that the next inspection passes. */
export const passBp = (st) => { const r = stateOf(st), C = X().insp; return Math.min(C.capBp, C.passBp[r.fit] + (r.app && r.app.cons ? X().app.cons.passBp : 0)); };

/* ------------------------------------------------------------------ the fit-out and the certificate */
export function fitQuote(st, level) {
  const r = stateOf(st), C = X().fit; if (!opened(st) || !r) return { ok: false, reason: 'closed', text: 'הפרק עוד לא התחיל.' };
  if (!['basic', 'full'].includes(level)) return { ok: false, reason: 'bad-spec', text: 'אין התאמה כזאת.' };
  if (FITS.indexOf(r.fit) >= FITS.indexOf(level)) return { ok: false, reason: 'have', text: 'ההתאמה הזאת כבר נעשתה, או מלאה ממנה.' };
  const cost = amt(st, level === 'basic' ? C.basicBp : C.fullBp - (r.fit === 'basic' ? C.basicBp : 0));
  return { ok: true, level, from: r.fit, cost };
}
export const fitSheet = (st, q) => fitLines(q);
export function fit(st, level) {
  const r = stateOf(st); if (r && FITS.indexOf(r.fit) >= FITS.indexOf(level)) return { ok: true, repeat: true };
  const q = fitQuote(st, level); if (!q.ok) return q;
  const bad = canSpend(st, q.cost); if (bad) return { ok: false, ...bad };
  spend(st, r, 'fit', 'licence-fit', level === 'basic' ? 'התאמה בסיסית לתקנים' : 'התאמה מלאה לתקנים', 'X:licence:fit', q.cost); r.fit = level; note(st, 'licence-fit', level); return { ok: true };
}
export const certValid = (st) => { const r = stateOf(st); return !!r && !!r.cert && st.month < r.cert.until; };
export function certQuote(st) {
  const C = X().cert; if (!opened(st) || !stateOf(st)) return { ok: false, reason: 'closed', text: 'הפרק עוד לא התחיל.' };
  if (certValid(st)) return { ok: false, reason: 'have', text: 'התעודה בתוקף.' };
  return { ok: true, fee: amt(st, C.feeBp), months: C.months, holdBp: C.holdBp, holdFeeBp: C.holdFeeBp };
}
export const certSheet = (st, q) => certLines(q);
export function cert(st) {
  const r = stateOf(st); if (certValid(st)) return { ok: true, repeat: true };
  const q = certQuote(st); if (!q.ok) return q; const bad = canSpend(st, q.fee); if (bad) return { ok: false, ...bad };
  spend(st, r, 'cert', 'licence-cert', 'תעודת מוצר לאיחוד האירופי', 'X:licence:cert', q.fee); r.cert = { since: st.month, until: st.month + q.months }; note(st, 'licence-cert'); return { ok: true };
}

/* ------------------------------------------------------------------ selling in Germany */
/** The monthly chance (bp) of a check this month, by what the life has. */
export function riskBp(st) {
  const r = stateOf(st), C = X().risk; return !r.licence ? C.unlicBp : r.fit === 'full' ? C.fullBp : r.fit === 'basic' ? C.basicBp : C.noneBp;
}
const fineOf = (st, r) => amt(st, r.licence ? X().fine.basicBp : X().fine.unlicBp);
export function startQuote(st) {
  const C = X().op, r = stateOf(st); if (!opened(st) || !r) return { ok: false, reason: 'closed', text: 'הפרק עוד לא התחיל.' };
  if (r.op) return { ok: false, reason: 'have', text: 'כבר מוכרים בגרמניה.' };
  return { ok: true, sales: amt(st, C.salesBp), cogs: amt(st, C.cogsBp), book: amt(st, C.bookBp), reg: r.reg ? 0 : amt(st, C.regBp), licensed: !!r.licence, fit: r.fit, riskBp: riskBp(st), fine: fineOf(st, r), stop: X().stopMonths };
}
export const startSheet = (st, q) => startLines(q);
export function begin(st) {
  const r = stateOf(st); if (r && r.op) return { ok: true, repeat: true };
  const q = startQuote(st); if (!q.ok) return q; const bad = canSpend(st, q.reg); if (bad) return { ok: false, ...bad };
  if (q.reg > 0) spend(st, r, 'reg', 'licence-fee', 'רישום מע"מ בגרמניה', 'X:licence:fee', q.reg);
  r.reg = true; r.op = true; note(st, 'licence-start'); return { ok: true };
}
export function pause(st) { const r = stateOf(st); if (!r || !r.op) return { ok: true, repeat: true }; r.op = false; note(st, 'licence-pause'); return { ok: true }; }
function fine(st, r, why) {
  const f = fineOf(st, r), unl = !r.licence; spend(st, r, 'fine', 'licence-fine', 'קנס — ' + why, 'X:licence:fine', f);
  r.fines += 1; r.fineSum += f; r.lm = 0; r.lmFix = 0; if (r.pend == null) r.pend = st.month; if (unl) r.stop = Math.max(r.stop, X().stopMonths);
  note(st, 'licence-fine', f); remember(st, 'de', null, 'licence-fine', { unl });
}
/** An unannounced visit (a card): the same check as a month's, with a tag of its own; a life with full compliance has nothing to find. → {hit} */
export function visit(st) {
  const r = stateOf(st); if (!r || !r.op || r.stop > 0) return { ok: true, hit: false };
  const n = r.visits; r.visits += 1; if (draw(st, 'lic:visit:' + n) * 10000 < Math.min(10000, riskBp(st) * 3)) { fine(st, r, 'ביקור בלי הודעה'); return { ok: true, hit: true }; }
  return { ok: true, hit: false };
}

/* ------------------------------------------------------------------ the month (a clock item; once a month) */
function inspect(st, r) {
  const a = r.app, n = r.tries; r.tries += 1;
  if (draw(st, 'lic:insp:' + n) * 10000 < passBp(st)) { r.licence = { since: st.month, nextAudit: st.month + X().audit.every }; r.app = null; note(st, 'licence-granted'); remember(st, 'de', null, 'licence-granted', { cons: a.cons }); return 'granted'; }
  a.stage = 'failed'; note(st, 'licence-failed'); return 'failed';
}
function holds(st, r) {
  const C = X().cert; let n = 0;
  for (const c of ordersOf(st)) {
    const e = c.ex; if (!e || e.stage !== 'prod') continue; if (r.hold[c.id] != null) continue;
    r.hold[c.id] = 1; if (certValid(st) || draw(st, 'lic:hold:' + c.id) * 10000 >= C.holdBp) continue;
    spend(st, r, 'hold', 'licence-hold', 'משלוח שנעצר בגבול — ' + e.client, 'X:licence:hold', pctBp(e.G + e.S, C.holdFeeBp)); r.holds += 1; n += 1;
  }
  return n;
}
const onMonth = (st, it) => {
  const r = stateOf(st); if (!r) return { text: null };
  const C = X(), m = st.month, k = it.data.k; r.k = k; let text = null, fined = false, stopped = false;
  // 1. the application: the inspection at the end of the wait
  if (r.app && r.app.stage === 'wait' && m >= r.app.due) text = inspect(st, r) === 'granted' ? 'הרישיון אושר.' : 'הביקורת לא עברה.';
  // 2. the yearly audit
  if (r.licence && m >= r.licence.nextAudit) {
    const n = r.audits; r.audits += 1; r.licence.nextAudit += C.audit.every; spend(st, r, 'audit', 'licence-audit', 'ביקורת שנתית', 'X:licence:audit', amt(st, C.audit.feeBp));
    if (draw(st, 'lic:aud:' + n) * 10000 < C.audit.findBp[r.fit]) { fine(st, r, 'ליקוי בביקורת השנתית'); fined = true; text = 'בביקורת השנתית נמצא ליקוי.'; }
  }
  // 3. selling: the month's check, then the month's money
  if (r.stop > 0) { r.stop -= 1; stopped = true; }
  else if (r.op) {
    if (!fined && draw(st, 'lic:chk:' + m) * 10000 < riskBp(st)) { fine(st, r, r.licence ? 'חוסר בהתאמה לתקנים' : 'מכירה בלי רישיון'); fined = true; text = 'בדיקה: נרשם קנס.'; }
    if (!fined) {
      const o = C.op, net = amt(st, o.salesBp), cogs = amt(st, o.cogsBp), book = amt(st, o.bookBp);
      post(st, key(st, r, 'sales'), 'licence-sales', 'מכירות בגרמניה (אחרי מע"מ)', [['A:cash', net], ['I:licence:sales', -net]]); st.household.cash += net; r.sales += net;
      pay(st, key(st, r, 'cogs'), 'licence-goods', 'עלות הסחורה שנמכרה בגרמניה', 'X:licence:goods', cogs); pay(st, key(st, r, 'book'), 'licence-book', 'הנהלת חשבונות והגשת מע"מ', 'X:licence:book', book);
      const profit = net - cogs - book; if (profit > 0) { const t = taxOn(profit); if (t > 0) pay(st, key(st, r, 'tax'), 'licence-tax', 'מס על הרווח מגרמניה', 'X:tax', t); }
      r.opMonths += 1; r.soldM = m;
    }
  }
  // 4. a fine asks to be corrected: the full fit-out and a licence, within months — or the licence is suspended
  if (r.pend != null) {
    if (compliant(st)) { r.fixes += 1; r.lmFix = 0; r.pend = null; note(st, 'licence-fixed'); }
    else if (m >= r.pend + C.fixMonths) { r.missed += 1; r.pend = null; r.stop = Math.max(r.stop, C.stopMonths); stopped = true; note(st, 'licence-suspended'); }
  }
  // 5. the counters of the lesson, the certificate, the export orders at the border
  if (r.op && r.licence && !fined && !stopped) { r.lm += 1; r.lmFix += 1; } else if (fined || stopped) { r.lm = 0; r.lmFix = 0; }
  if (r.cert && m >= r.cert.until) r.cert = null; if (r.cert) r.certMonths += 1;
  holds(st, r);
  schedule(st, { id: 'lic:' + (k + 1), due: it.due + MD, kind: ITEM.month, data: { k: k + 1 } }, { late: true });
  return { text };
};
export const handlers = Object.freeze({ [ITEM.month]: onMonth });

/* ------------------------------------------------------------------ what the goals and the state read */
/** The lesson: twelve months of selling in a row with a licence and no fine — or, after a fine that was corrected in time, six such months since. */
export function lesson(st) {
  const r = stateOf(st); if (!r || !r.licence) return false;
  return r.lm >= X().goal.months || (r.fines > 0 && r.fixes > 0 && r.lmFix >= X().goal.altMonths);
}
/** Did selling in Germany bring money this month or the last (a source of income for the goals)? */
export const monthSold = (st) => { const r = stateOf(st); return !!r && r.soldM != null && r.soldM >= st.month - 1; };
export const certified = (st) => { const r = stateOf(st); return !!r && r.certMonths >= X().goal.certMonths; };
export function licProblems(st) {
  const p = [], bad = (m) => p.push('licence ' + m), w = st.world;
  if (!w || w.lic === undefined) return p;
  const r = w.lic; if (!r || typeof r !== 'object') { bad('record'); return p; }
  for (const k of ['b', 'k', 'seq', 'tries', 'apps', 'audits', 'certMonths', 'stop', 'fines', 'fineSum', 'fixes', 'missed', 'lm', 'lmFix', 'opMonths', 'holds', 'sales', 'spent', 'visits']) if (!isInt(r[k]) || r[k] < 0) bad(k);
  if (!FITS.includes(r.fit)) bad('fit'); if (w.opened[12] == null) bad('a record in a life that never opened chapter 12');
  if (r.app && (!['wait', 'failed'].includes(r.app.stage) || !isInt(r.app.due))) bad('application'); if (r.app && r.licence) bad('an application and a licence together');
  if (r.licence && !isInt(r.licence.nextAudit)) bad('licence'); if (r.cert && !isInt(r.cert.until)) bad('certificate'); if (r.pend != null && !isInt(r.pend)) bad('pend');
  if (r.lmFix > r.opMonths || r.lm > r.opMonths) bad('counters'); if (r.fixes > r.fines) bad('fixes');
  return p;
}

/** The panel of the board and the lines of the status screen. */
export function view(st) {
  const C = X(), r = stateOf(st); if (!r) return { on: false };
  const m = st.month, stage = r.licence ? 'granted' : r.app ? r.app.stage : 'none';
  const ap = (cons) => { const q = applyQuote(st, cons), bad = q.ok ? canApply(st, q) : null; return { cons, ...q, can: q.ok && !bad, why: bad ? bad.text : q.ok ? null : q.text, lines: q.ok ? applyLines(q) : [] }; };
  const ft = (level) => { const q = fitQuote(st, level), bad = q.ok ? canSpend(st, q.cost) : null; return { level, ...q, can: q.ok && !bad, why: bad ? bad.text : q.ok ? null : q.text, lines: q.ok ? fitLines(q) : [] }; };
  const ce = certQuote(st), ceBad = ce.ok ? canSpend(st, ce.fee) : null, sq = startQuote(st), sqBad = sq.ok ? canSpend(st, sq.reg) : null, rq = reinspectQuote(st);
  return { on: true, stage, fit: r.fit, applyOffers: !r.licence && !r.app ? [ap(false), ap(true)] : [],
    app: r.app ? { stage: r.app.stage, left: Math.max(0, r.app.due - m), cons: r.app.cons, passBp: passBp(st), canWithdraw: true, reinspect: rq.ok ? { ...rq, can: !canSpend(st, rq.fee), lines: REINSPECT_SHEET(rq) } : null } : null,
    licence: r.licence ? { since: r.licence.since, nextAudit: r.licence.nextAudit, auditIn: Math.max(0, r.licence.nextAudit - m) } : null,
    fitOffers: ['basic', 'full'].map(ft).filter((o) => o.ok), cert: { valid: certValid(st), until: r.cert ? r.cert.until : null, offer: ce.ok ? { ...ce, can: !ceBad, why: ceBad ? ceBad.text : null, lines: certLines(ce) } : null },
    sell: r.op ? { on: true, stop: r.stop, riskBp: riskBp(st), licensed: !!r.licence } : { on: false, offer: sq.ok ? { ...sq, can: !sqBad, why: sqBad ? sqBad.text : null, lines: startLines(sq) } : null },
    pend: r.pend != null ? { by: r.pend + C.fixMonths, left: Math.max(0, r.pend + C.fixMonths - m) } : null,
    count: { lm: r.lm, need: C.goal.months, fines: r.fines, fixes: r.fixes, lmFix: r.lmFix, altNeed: C.goal.altMonths, certMonths: r.certMonths, certNeed: C.goal.certMonths }, spent: r.spent, sales: r.sales, holds: r.holds };
}
