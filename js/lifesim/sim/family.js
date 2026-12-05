// מסלול חיים — CHAPTER 9: A HOUSEHOLD WITH A CHILD (08-CHAPTERS-4-9 §0, G6–G10). Pure: state in, state mutated; no DOM, no wall clock, no random stream (G7: the one uncertain thing, a pause in the pay
// slip, is a hash of the seed and a tag: `draw`). A partner and a child are NOT persons of a romance (out of scope): the chapter models the household's OBLIGATIONS, neutrally —
//   the child's monthly cost by age band (daycare → school) is part of the living cost (sim/family_cost.js, read by credit.js), the child allowance is a small income, the child takes time blocks (time.js),
//   parental leave lowers the pay slip for 1–4 months (work.js), two plain policies protect the household's income in a pause of the pay slip (a contract of kind 'insurance': premium, waiting period,
//   what is and is not covered), the child's savings is a plain deposit (account A:family:save, nothing added, nothing promised), a family arrangements paper is one step, the parents' monthly help is a
//   contract of kind 'support' (sim/contracts.js). Money only through the ledger (keys m<month>:fam:<k>:<line> or the contract's own), each decision propose → confirm → apply once (game.js).
//   Nothing here can make money: premiums are paid and the payout is only a share of what was cut, after a waiting period, for a pause that is fixed by the seed — buying and cancelling in a loop only costs.
import { post, balance } from '../ledger.js';
import { schedule } from '../clock.js';
import { CAL } from '../content/calendar.js';
import { ECON, rulesOf } from '../content/economy.js';
import { pctBp, fmt } from '../money.js';
import { draw } from './invest.js';
import * as K from './contracts.js';
import { unitOf } from './partnership.js';
import { monthlyOutgo, livingCost } from './credit.js';
import { netPay } from './work.js';
import { note } from './util.js';
import { remember } from './history.js';
import { famOf, kidAge, bandIndex, bandOf, famCost, famBlocks, onLeave, inGap } from './family_cost.js';
import * as T from '../content/family.js';

export { famOf, kidAge, famCost, famBlocks, onLeave, inGap };
const F = () => ECON.v6.fam, isInt = Number.isSafeInteger, MD = CAL.monthDays;
export const ITEM = Object.freeze({ month: 'family-month' });
export const stateOf = famOf;
export const opened = (st) => !!(rulesOf(st).v6 && st.world && st.world.opened && st.world.opened[9] != null);
const key = (st, k, line) => 'm' + st.month + ':fam:' + k + ':' + line;
const own = (st) => st.household.housing.cost + livingCost(st);             // what the household itself costs in a month (housing and living, the child included)
const job = (st) => (st.job && !st.job.ending ? st.job : null);
const policies = (st) => (Array.isArray(st.contracts) ? st.contracts.filter((c) => c && c.kind === 'insurance' && c.fam && c.fam.kind === 'ins') : []);
const supports = (st) => (Array.isArray(st.contracts) ? st.contracts.filter((c) => c && c.kind === 'support' && c.fam && c.fam.kind === 'sup') : []);
export const activePolicy = (st) => policies(st).find((c) => c.status === 'active') || null;
export const activeSupport = (st) => supports(st).find((c) => c.status === 'active') || null;

/* ------------------------------------------------------------------ the record and the months */
/** Create the household record (once) and queue the first month. Called every month by sim/chapters.js while chapter 9 is open; a life that never opened it has no record. */
export function start(st) {
  if (!opened(st) || !st.world || st.world.fam) return false;
  const b = st.world.opened[9], C = F().gap, hit = draw(st, 'fam:gap') * 10000 < C.chanceBp;
  st.world.fam = { b, k: 0, leave: null, gap: hit ? { from: b + C.after + Math.floor(draw(st, 'fam:gapAt') * (C.span + 1)), months: C.months } : null, will: null, plan: null, outN: 0, cov: 0, sv: { lvl: 0, streak: 0, last: -1, paid: 0 } };
  schedule(st, { id: 'fam:1', due: st.clock.day + MD, kind: ITEM.month, data: { k: 1 } }, { late: true });
  remember(st, 'il', null, 'family-open', { b });
  return true;
}
const saveAmount = (st, lvl) => pctBp(unitOf(st), F().save.levelsBp[lvl]);
/** The pay that is missing in a pause of the pay slip this month, in agorot net (0 with no job): what a policy pays a share of. */
function missingNet(st) { const j = job(st); if (!j) return 0; return Math.max(0, netPay(j.gross) - netPay(pctBp(j.gross, F().gap.payBp))); }
function runMonth(st, k) {
  const f = famOf(st), out = [], a = indexedAllowance(st);
  if (a > 0) { post(st, key(st, k, 'allow'), 'family-allowance', 'קצבת ילדים', [['A:cash', a], ['I:family:allowance', -a]]); st.household.cash += a; }
  // the child's savings: a deposit when the account can bear it (a month's costs stay), never inside an arrangement, never into the red
  if (f.sv.lvl > 0) {
    const d = saveAmount(st, f.sv.lvl);
    if (!st.arrangement && d > 0 && st.household.cash >= d + monthlyOutgo(st) && st.overdraft.balance === 0 && st.arrears.balance === 0) {
      post(st, key(st, k, 'save'), 'family-save', 'חיסכון לילד', [['A:family:save', d], ['A:cash', -d]]); st.household.cash -= d; f.sv.last = st.month; f.sv.streak += 1; f.sv.paid += 1; out.push(`חיסכון לילד: ${fmt(d)}`);
    } else f.sv.streak = 0;
  }
  // a pause of the pay slip: the policy (if it was in force for the waiting period before the pause began) pays a share of what is missing
  const p = activePolicy(st), g = f.gap;
  if (p && g && inGap(st) && job(st) && p.fam.since + p.fam.wait <= g.from) {
    const i = st.month - g.from, C = F().ins[p.fam.prod];
    if (i < C.cap) { const pay = pctBp(missingNet(st), C.covBp); if (pay > 0) { post(st, key(st, k, 'cover'), 'family-cover', 'תגמול מהפוליסה על ההפסקה בתלוש', [['A:cash', pay], ['I:family:cover', -pay]]); st.household.cash += pay; f.cov += pay; out.push(T.END_TEXT.cover(i + 1, pay)); note(st, 'family-cover', pay); } }
  }
  return out;
}
const indexedAllowance = (st) => Math.round(F().allowance * 100 * st.macro.cpiPpm / 1000000);
const onMonth = (st, it) => {
  const f = famOf(st); if (!f || f.k >= it.data.k) return { text: null };
  const out = runMonth(st, it.data.k); f.k = it.data.k;
  schedule(st, { id: 'fam:' + (f.k + 1), due: it.due + MD, kind: ITEM.month, data: { k: f.k + 1 } }, { late: true });
  return { text: out.length ? out.join(' · ') : null };
};
export const handlers = Object.freeze({ [ITEM.month]: onMonth });

/* ------------------------------------------------------------------ parental leave */
export function leaveQuote(st, months) {
  const f = famOf(st), L = F().leave, j = job(st);
  if (!f) return { ok: false, reason: 'closed', text: 'משק הבית עוד לא כאן.' };
  if (!isInt(months) || months < 1 || months > L.maxMonths) return { ok: false, reason: 'bad-spec', text: 'חופשת לידה היא בין חודש לארבעה חודשים.' };
  if (f.leave) return { ok: false, reason: 'done', text: 'חופשת הלידה כבר הוזמנה.' };
  if (kidAge(st) >= L.maxAge) return { ok: false, reason: 'late', text: 'חופשת לידה מזמינים רק בשנה הראשונה של הילד.' };
  if (!j) return { ok: false, reason: 'no-job', text: 'אין משכורת שיורדת בחופשה, ולכן אין מה להזמין.' };
  const perMonth = netPay(j.gross) - netPay(pctBp(j.gross, L.payBp));
  return { ok: true, months, payBp: L.payBp, lossPerMonth: perMonth, loss: perMonth * months };
}
export function leave(st, months) {
  const q = leaveQuote(st, months); if (!q.ok) return q.reason === 'done' && famOf(st).leave.months === months ? { ok: true, repeat: true } : q;
  famOf(st).leave = { from: st.month + 1, months }; note(st, 'family-leave', months); remember(st, 'il', null, 'family-leave', { months });
  return { ok: true, from: st.month + 1, months };
}

/* ------------------------------------------------------------------ the policy */
export function insQuote(st, prod) {
  const C = F().ins, P = C[prod], f = famOf(st);
  if (!f) return { ok: false, reason: 'closed', text: 'משק הבית עוד לא כאן.' };
  if (!P) return { ok: false, reason: 'bad-spec', text: 'אין פוליסה כזאת.' };
  const have = activePolicy(st);
  if (have) return have.fam.prod === prod ? { ok: false, reason: 'done', text: 'הפוליסה הזאת כבר פעילה.' } : { ok: false, reason: 'have-one', text: 'כבר יש פוליסה פעילה. מחליפים אותה רק אחרי שהיא נגמרה.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא חותמים על התחייבות חדשה.' };
  return { ok: true, prod, monthly: pctBp(unitOf(st), P.premBp), covBp: P.covBp, cap: P.cap, wait: C.waitMonths, hasJob: !!job(st) };
}
export function insure(st, prod) {
  const q = insQuote(st, prod); if (!q.ok) return q.reason === 'done' ? { ok: true, repeat: true, id: activePolicy(st).id } : q;
  const n = policies(st).length + 1, r = K.propose(st, { tag: 'fam:ins:' + prod + ':' + n, kind: 'insurance', party: 'insurer', dir: 'pay', monthly: q.monthly, noticeMonths: C_NOTICE(), label: T.PROD[prod].name });
  if (!r.ok) return { ok: false, reason: r.reason, text: 'אי אפשר לפתוח את הפוליסה עכשיו.' };
  const c = st.contracts.find((x) => x.id === r.proposal.id); c.fam = { kind: 'ins', prod, since: st.month + 1, wait: q.wait };
  const cf = K.confirm(st, c.id); if (!cf.ok) { K.decline(st, c.id); return { ok: false, reason: cf.reason, text: 'אי אפשר לפתוח את הפוליסה עכשיו.' }; }
  note(st, 'family-insure', c.id); return { ok: true, id: c.id };
}
const C_NOTICE = () => F().ins.noticeMonths;

/* ------------------------------------------------------------------ the child's savings */
export function saveQuote(st, level) {
  const f = famOf(st); if (!f) return { ok: false, reason: 'closed', text: 'משק הבית עוד לא כאן.' };
  if (!isInt(level) || level < 0 || level >= F().save.levelsBp.length) return { ok: false, reason: 'bad-spec', text: 'אין רמת הפקדה כזאת.' };
  if (level > 0 && st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב ההפקדות מושהות.' };
  return { ok: true, level, deposit: level > 0 ? saveAmount(st, level) : 0, earlyBp: F().save.earlyBp };
}
export function setSave(st, level) {
  const q = saveQuote(st, level); if (!q.ok) return q;
  const f = famOf(st); if (f.sv.lvl === level) return { ok: true, repeat: true };
  f.sv.lvl = level; if (level === 0) f.sv.streak = 0; return { ok: true, level };
}
export const savedOf = (st) => balance(st, 'A:family:save');
export function takeOutQuote(st) {
  const f = famOf(st), bal = savedOf(st); if (!f || bal <= 0) return { ok: false, reason: 'empty', text: 'אין בחיסכון של הילד כסף למשוך.' };
  const fee = pctBp(bal, F().save.earlyBp); return { ok: true, balance: bal, fee, net: bal - fee };
}
export function takeOut(st) {
  const q = takeOutQuote(st); if (!q.ok) return q.reason === 'empty' ? { ok: true, repeat: true } : q;
  const f = famOf(st), n = ++f.outN;
  post(st, key(st, 'out' + n, 'out'), 'family-save-out', 'משיכה מחיסכון הילד', [['A:cash', q.net], ['X:family:fee', q.fee], ['A:family:save', -q.balance]]); st.household.cash += q.net;
  f.sv.lvl = 0; f.sv.streak = 0; return { ok: true, fee: q.fee, net: q.net };
}

/* ------------------------------------------------------------------ the family arrangements paper */
export function docQuote(st) {
  const f = famOf(st); if (!f) return { ok: false, reason: 'closed', text: 'משק הבית עוד לא כאן.' };
  if (f.will != null) return { ok: false, reason: 'done', text: 'המסמך כבר נחתם.' };
  const fee = pctBp(unitOf(st), F().save.docBp); if (fee > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לעורך הדין.' };
  return { ok: true, fee };
}
export function signDoc(st) {
  const q = docQuote(st); if (!q.ok) return q.reason === 'done' ? { ok: true, repeat: true } : q;
  post(st, key(st, 'doc', 'fee'), 'family-doc', 'מסמך הסדרים משפחתי', [['X:family:doc', q.fee], ['A:cash', -q.fee]]); st.household.cash -= q.fee; famOf(st).will = st.month; return { ok: true, fee: q.fee };
}

/* ------------------------------------------------------------------ the parents' help (a contract of kind 'support') */
export function supportQuote(st, level) {
  const S = F().support;
  if (!famOf(st)) return { ok: false, reason: 'closed', text: 'משק הבית עוד לא כאן.' };
  if (!isInt(level) || level < 0 || level >= S.levelsBp.length) return { ok: false, reason: 'bad-spec', text: 'אין סכום כזה.' };
  if (activeSupport(st)) return { ok: false, reason: 'done', text: 'העזרה להורים כבר קבועה.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא חותמים על התחייבות חדשה.' };
  return { ok: true, level, monthly: pctBp(unitOf(st), S.levelsBp[level]), notice: S.noticeMonths };
}
export function support(st, level) {
  const q = supportQuote(st, level); if (!q.ok) return q.reason === 'done' ? { ok: true, repeat: true, id: activeSupport(st).id } : q;
  const n = supports(st).length + 1, r = K.propose(st, { tag: 'fam:sup:' + n, kind: 'support', party: 'family', dir: 'pay', monthly: q.monthly, noticeMonths: q.notice, label: 'עזרה להורים' });
  if (!r.ok) return { ok: false, reason: r.reason, text: 'אי אפשר לקבוע את העזרה עכשיו.' };
  const c = st.contracts.find((x) => x.id === r.proposal.id); c.fam = { kind: 'sup', level };
  const cf = K.confirm(st, c.id); if (!cf.ok) { K.decline(st, c.id); return { ok: false, reason: cf.reason, text: 'אי אפשר לקבוע את העזרה עכשיו.' }; }
  note(st, 'family-support', c.id); return { ok: true, id: c.id };
}
/** End a policy or the parents' help (by notice, no penalty). */
export function endOne(st, id) {
  const c = K.contractOf(st, id); if (!c || !c.fam) return { ok: false, reason: 'no-contract', text: 'אין התחייבות כזאת.' };
  if (c.status !== 'active') return { ok: true, repeat: true };
  const r = K.end(st, id, 'exit'); return r.ok ? { ok: true, ...(r.ending ? { ending: r.ending } : {}), ...(r.repeat ? { repeat: true } : {}) } : { ok: false, reason: r.reason, text: 'אי אפשר לסיים עכשיו.' };
}
export const endSheet = (st, id) => { const c = K.contractOf(st, id); if (!c || !c.fam || c.status !== 'active') return null; return T.endSheet({ name: c.fam.kind === 'ins' ? T.PROD[c.fam.prod].name : 'העזרה להורים', notice: c.terms.noticeMonths }); };

/* ------------------------------------------------------------------ the plan (the lesson of the chapter) */
/** What the household plan is made of this month: the paper, a funded child's savings, and protection — a policy that is in force with a small cushion, or a large cushion on its own. */
export function planParts(st) {
  const f = famOf(st); if (!f) return { doc: false, funded: false, policy: false, cushionM: 0, small: false, large: false, protect: false, holds: false };
  const U = own(st), cushionM = U > 0 ? st.household.cash / U : 0, N = F().needMonths;
  const p = activePolicy(st), inForce = !!p && st.month >= p.fam.since + p.fam.wait;
  const doc = f.will != null, funded = f.sv.lvl > 0 && f.sv.last >= st.month - 1, small = st.household.cash >= U * N.path, large = st.household.cash >= U * N.cushion;
  const protect = (inForce && small) || large;
  return { doc, funded, policy: inForce, cushionM: Math.floor(cushionM * 10) / 10, small, large, protect, holds: doc && funded && protect && st.overdraft.balance === 0 && st.arrears.balance === 0 && !st.arrangement };
}
/** One more month of the plan goal (the `must`): a month that holds adds one; two months in a row that do not start the count again. */
export function tickMonths(st, gw) {
  const h = planParts(st).holds;
  if (h) { gw.c.fam = (gw.c.fam | 0) + 1; gw.c.famMiss = 0; } else { gw.c.famMiss = (gw.c.famMiss | 0) + 1; if (gw.c.famMiss >= 2) gw.c.fam = 0; }
  return gw.c.fam;
}
/** The child's savings as the goal reads it: how many months of the child's own cost it covers. */
export const savedMonths = (st) => { const c = famCost(st, 'normal'); return c > 0 ? savedOf(st) / c : 0; };
/** What the child's savings is worth to net worth (everything in it) and what the ledger holds (the same). */
export const net = (st) => (famOf(st) ? savedOf(st) : 0);
export const bookNet = net;

/* ------------------------------------------------------------------ the screens */
export function view(st) {
  const f = famOf(st), C = F();
  if (!f) return { on: false };
  const age = kidAge(st), bi = bandIndex(age), U = unitOf(st), p = activePolicy(st), sp = activeSupport(st), parts = planParts(st);
  const prods = Object.keys(C.ins).filter((k) => k !== 'waitMonths' && k !== 'noticeMonths').map((id) => { const q = insQuote(st, id); return { id, name: T.PROD[id].name, short: T.PROD[id].short, monthly: pctBp(U, C.ins[id].premBp), covBp: C.ins[id].covBp, cap: C.ins[id].cap, active: !!p && p.fam.prod === id, canBuy: q.ok, why: q.ok ? null : q.text }; });
  return { on: true, age, ageText: age < 12 ? `${age} חודשים` : `${Math.floor(age / 12)} שנים ו־${age % 12} חודשים`, band: bi, bandName: T.BAND_NAME[bi], bandLine: T.BAND_LINE[bi], cost: famCost(st), blocks: famBlocks(st), allowance: indexedAllowance(st), unit: U, own: own(st),
    cushionM: parts.cushionM, parts, leave: { booked: f.leave, can: leaveQuote(st, 1).ok, why: leaveQuote(st, 1).ok ? null : leaveQuote(st, 1).text, options: [1, 2, 3, 4], onNow: onLeave(st) },
    gap: f.gap && st.month >= f.gap.from ? { from: f.gap.from, months: f.gap.months, now: inGap(st), cover: f.cov } : null,
    ins: { prods, wait: C.ins.waitMonths, covers: T.WHAT_COVERS, active: p ? { id: p.id, prod: p.fam.prod, name: T.PROD[p.fam.prod].name, monthly: p.terms.monthly, since: p.fam.since, inForce: st.month >= p.fam.since + p.fam.wait, ending: !!p.ending } : null },
    save: { level: f.sv.lvl, levels: C.save.levelsBp.map((bp, i) => ({ level: i, name: T.SAVE_NAME[i], deposit: pctBp(U, bp) })), balance: savedOf(st), months: Math.round(savedMonths(st) * 10) / 10, streak: f.sv.streak, canTakeOut: takeOutQuote(st).ok, earlyBp: C.save.earlyBp },
    doc: { done: f.will != null, can: docQuote(st).ok, fee: pctBp(U, C.save.docBp), why: docQuote(st).ok ? null : docQuote(st).text },
    support: { active: sp ? { id: sp.id, monthly: sp.terms.monthly, ending: !!sp.ending } : null, levels: C.support.levelsBp.map((bp, i) => ({ level: i, name: T.SUPPORT_NAME[i], monthly: pctBp(U, bp) })) } };
}

/* ------------------------------------------------------------------ the checks of problems() */
export function familyProblems(st) {
  const p = [], bad = (m) => p.push('family ' + m), f = st.world && st.world.fam;
  if (f === undefined || f === null) return p;
  if (typeof f !== 'object' || !isInt(f.b) || f.b < 0 || !isInt(f.k) || f.k < 0 || !isInt(f.outN) || f.outN < 0 || !isInt(f.cov) || f.cov < 0) { bad('record'); return p; }
  if (!f.sv || !isInt(f.sv.lvl) || f.sv.lvl < 0 || f.sv.lvl >= F().save.levelsBp.length || !isInt(f.sv.streak) || f.sv.streak < 0 || !isInt(f.sv.last) || !isInt(f.sv.paid) || f.sv.paid < 0) bad('savings record');
  for (const r of [f.leave, f.gap]) if (r != null && (typeof r !== 'object' || !isInt(r.from) || !isInt(r.months) || r.months < 1 || r.months > 12)) bad('leave or pause');
  if (f.will != null && !isInt(f.will)) bad('paper'); if (st.world.opened[9] == null) bad('a household in a life that never opened chapter 9');
  if (st.ledger && st.ledger.bal && (st.ledger.bal['A:family:save'] | 0) < 0) bad('savings below zero');
  if (Array.isArray(st.contracts)) for (const c of st.contracts) if (c && c.fam !== undefined) { const r = c.fam; if (!r || (r.kind !== 'ins' && r.kind !== 'sup') || (c.kind !== (r.kind === 'ins' ? 'insurance' : 'support'))) bad(c.id + ' record'); else if (r.kind === 'ins' && (!F().ins[r.prod] || !isInt(r.since) || !isInt(r.wait))) bad(c.id + ' policy'); }
  return p;
}
