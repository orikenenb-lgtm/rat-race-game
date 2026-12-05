// מסלול חיים — CHAPTER 11: A HARD YEAR (08-CHAPTERS-4-9 §0 G1–G12, rules ≥ 6). Pure: state in, state mutated; no DOM, no wall clock, no random stream (G7: every uncertain thing is a hash of the seed and a tag: `draw`).
//   The year: when the chapter opens (month b) the life's macro path is bent for `len` months, starting `lead` months later (a hash of the seed): the regime is `slow` (demand falls through the existing tables), prime's target is raised,
//   the bank's overdraft base and loan sizes shrink for those months and a few after (`tight`). The economy of a seed never depends on what the player chose; a life that never opens chapter 11 has no record and is untouched.
//   The player's tools (each one propose → confirm → apply once, G8; money only through the ledger, G6, keys m<month>:rec:…):
//   · a committed credit line, negotiated BEFORE the downturn starts: an opening fee that never comes back and a monthly fee on the unused part; it enlarges the overdraft limit and is not cut when the bank tightens (it cannot make money:
//     the fees are a cost, a draw is the overdraft at its usual rate, an opened and cancelled line cost the fee, and a second line in the same downturn is refused);
//   · asking a landlord / a supplier to wait: a hashed answer (none / half / all) per target, once; what is deferred is a liability (L:recession:defer) paid back in instalments with a premium — it buys time, never money;
//   · the shop's worker: hours cut by agreement, or let go with severance (and hired back, with a cost, when the downturn is over);
//   · a salaried job faces one layoff draw (a hash) in the first months; severance is paid on the day; finding the next job is the ordinary job market in a high-unemployment economy.
import { post, balance } from '../ledger.js';
import { schedule } from '../clock.js';
import { ECON, rulesOf } from '../content/economy.js';
import { CAL } from '../content/calendar.js';
import { pctBp, mulDiv, fmt } from '../money.js';
import { draw } from './invest.js';
import * as K from './contracts.js';
import { pay, enforcedOf } from './credit.js';
import { netPay } from './work.js';
import { unitOf } from './partnership.js';
import { activeBusiness, businessOf } from './business.js';
import { note } from './util.js';
import { remember } from './history.js';
import { LINE_NAME, lineLines, LINE_CANCEL_SHEET, askLines, ASK_RESULT, STAFF_NAME, staffLines, PHASE_TEXT } from '../content/recession.js';

const X = () => ECON.v6.rec, isInt = Number.isSafeInteger, MD = CAL.monthDays;
export const ITEM = Object.freeze({ month: 'rec-month' });
export const stateOf = (st) => (st.world && st.world.rec ? st.world.rec : null);
export const opened = (st) => !!(rulesOf(st).v6 && st.world && st.world.opened && st.world.opened[11] != null);
const key = (st, k, line) => 'm' + st.month + ':rec:' + k + ':' + line;
const lineAmount = (st, size) => pctBp(unitOf(st) * X().line.sizes[size], 10000);

/* ------------------------------------------------------------------ the record (created once, in the month after the chapter opens) */
export function start(st) {
  if (!opened(st) || !st.world || st.world.rec) return false;
  const C = X(), b = st.world.opened[11], lead = C.lead[0] + Math.floor(draw(st, 'rec:lead') * (C.lead[1] - C.lead[0] + 1)), from = b + lead, to = from + C.len;
  st.world.rec = { b, from, to, k: 0, done: 0, dirty: 0, enf: 0, peak: 0, ready: null, line: null, lineEver: false, ren: {}, staff: null, lay: null, layAt: from + C.lay.at + Math.floor(draw(st, 'rec:layAt') * (C.lay.span + 1)), owed: 0, nCut: 0 };
  schedule(st, { id: 'rec:1', due: st.clock.day + 1, kind: ITEM.month, data: { k: 1 } }, { late: true });
  remember(st, 'il', null, 'recession-open', { b, from });
  return true;
}
/** The phase of the downturn at month `m`: 'soon' (news, the window to prepare) · 'down' · 'after'. */
export const phaseAt = (r, m) => (m < r.from ? 'soon' : m < r.to ? 'down' : 'after');
export const phaseOf = (st) => { const r = stateOf(st); return r ? phaseAt(r, st.month) : null; };
/** Is the economy bent this month? (sim/macro.js reads this) → {primeAddBp} | null. The same month for every life of the seed that opened the chapter. */
export function bendOf(st) {
  const r = stateOf(st); if (!r || st.month < r.from || st.month > r.to) return null;
  return st.month === r.to ? { recover: true, primeAddBp: 0 } : { primeAddBp: X().primeAddBp };      // the month the downturn ends the economy is back to normal (it does not stay slow by chance)
}
/** The bank's tightness, bp of the usual limit, for the month `ahead` months from now (the limit written at a month's end is the next month's): 10000 when it is not tight. */
export function tightBp(st, ahead = 0) {
  const r = stateOf(st); if (!r) return 10000; const m = st.month + ahead;
  return m >= r.from && m < r.to + X().tightAfter ? X().tightBp : 10000;
}

/* ------------------------------------------------------------------ the committed line */
export const lineOf = (st) => { const r = stateOf(st); return r && r.line ? r.line : null; };
/** The limit the committed line adds to the overdraft (0 when there is none). */
export const lineLimit = (st) => { const l = lineOf(st); return l ? l.limit : 0; };
/** The overdraft limit of the month's end: the usual one, made tighter while the bank is tight, plus the committed line. sim/credit.js monthEndCredit calls it ONLY for a life that has a record. */
export function limitFor(st, usual) { const r = stateOf(st); if (!r || usual === 0) return usual; const t = tightBp(st, 1); return (t === 10000 ? usual : pctBp(usual, t)) + lineLimit(st); }
const hasIncome = (st) => (st.job && !st.job.ending && st.month - st.job.since >= 3) || (() => { const b = activeBusiness(st); return !!b && b.months >= 3; })();
export function lineQuote(st, size) {
  const C = X(), r = stateOf(st), L = C.line;
  if (!opened(st) || !r) return { ok: false, reason: 'closed', text: 'ההאטה עוד לא כאן.' };
  if (!L.sizes[size]) return { ok: false, reason: 'bad-spec', text: 'אין מסגרת כזאת.' };
  const limit = lineAmount(st, size), open = pctBp(limit, L.openBp), commit = pctBp(limit, L.commitBp);
  return { ok: true, size, limit, open, commit, spreadBp: ECON.credit.overdraftSpreadBp, after: L.after, windowLeft: Math.max(0, r.from - st.month) };
}
export function canLine(st, q) {
  const r = stateOf(st);
  if (st.status !== 'active') return { reason: 'inactive', text: 'החיים הסתיימו.' };
  if (r.line) return { reason: 'have', text: 'כבר יש מסגרת מחויבת.' };
  if (r.lineEver) return { reason: 'once', text: 'מסגרת אחת בכל האטה: זו שנסגרה לא נפתחת שוב.' };
  if (st.month >= r.from) return { reason: 'late', text: 'ההאטה כבר התחילה, והבנק לא פותח מסגרות חדשות.' };
  if (st.arrangement) return { reason: 'arrangement', text: 'בזמן הסדר חוב הבנק לא פותח מסגרת.' };
  if (st.arrears.balance > 0) return { reason: 'arrears', text: 'הבנק לא פותח מסגרת כשיש חשבון שלא שולם.' };
  if (!hasIncome(st)) return { reason: 'no-income', text: 'הבנק פותח מסגרת למי שיש לו הכנסה קבועה כבר כמה חודשים.' };
  if (q.open > st.household.cash) return { reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לעמלת הפתיחה.' };
  return null;
}
export const lineSheet = (st, q) => lineLines(q);
/** Open the line the sheet showed. A repeat of the same size finds it and charges nothing. */
export function openLine(st, size) {
  const r = stateOf(st), q = lineQuote(st, size); if (!q.ok) return q;
  if (r.line && r.line.size === size) return { ok: true, repeat: true };
  const bad = canLine(st, q); if (bad) return { ok: false, ...bad };
  const p = pay(st, key(st, 'line', 'open'), 'recession-fee', 'מסגרת אשראי מחויבת — עמלת פתיחה', 'X:recession:fee', q.open);
  r.line = { size, limit: q.limit, since: st.month, until: r.to + q.after, fee: q.open, paid: q.open - p.unpaid }; r.lineEver = true; r.fee = (r.fee | 0) + q.open;
  st.overdraft.limit += q.limit;                       // the same month: the limit is written again at the month's end, with the line in it
  note(st, 'recession-line', q.limit); remember(st, 'il', null, 'recession-line', { size });
  return { ok: true, limit: q.limit, open: q.open };
}
export function cancelQuote(st) {
  const l = lineOf(st); if (!l) return { ok: false, reason: 'none', text: 'אין מסגרת מחויבת.' };
  const base = st.overdraft.limit - l.limit;
  if (st.overdraft.balance > Math.max(0, base)) return { ok: false, reason: 'in-use', text: 'אי אפשר לסגור מסגרת שיש בה משיכה פתוחה. קודם מחזירים.' };
  return { ok: true, limit: l.limit };
}
export function cancelLine(st) {
  const r = stateOf(st); if (r && !r.line && r.lineEver) return { ok: true, repeat: true };
  const q = cancelQuote(st); if (!q.ok) return q;
  r.line = null; st.overdraft.limit = Math.max(0, st.overdraft.limit - q.limit); note(st, 'recession-line-end', q.limit);
  return { ok: true };
}
export const cancelSheet = (st) => { const q = cancelQuote(st); return q.ok ? LINE_CANCEL_SHEET(q) : null; };

/* ------------------------------------------------------------------ asking to wait (a landlord, a lease, a supplier) */
const CONTRACT_KINDS = ['lease', 'supply', 'custom'];
/** What can be asked to wait: the home's rent, the shop's rent, and every running obligation of the right kind. → [{id, who, base, kind, ref}] */
export function targets(st) {
  const out = [], h = st.household, b = activeBusiness(st);
  if (h.housing.kind === 'rent' && h.housing.cost > 0) out.push({ id: 'home', who: 'בעל הדירה', label: 'שכר הדירה', base: h.housing.cost, kind: 'home' });
  if (b && b.model.rent > 0) out.push({ id: 'shop', who: 'בעל החנות', label: 'השכירות של ' + b.name, base: b.model.rent, kind: 'shop' });
  if (Array.isArray(st.contracts)) for (const c of st.contracts) if (c && c.status === 'active' && c.terms.dir === 'pay' && c.terms.monthly > 0 && CONTRACT_KINDS.includes(c.kind)) out.push({ id: c.id, who: K.partyName(st, c.party), label: c.label || 'ההסכם', base: c.terms.monthly, kind: 'contract' });
  return out;
}
const targetOf = (st, id) => targets(st).find((t) => t.id === id) || null;
export function askQuote(st, id) {
  const C = X().ren, r = stateOf(st);
  if (!opened(st) || !r) return { ok: false, reason: 'closed', text: 'ההאטה עוד לא כאן.' };
  const t = targetOf(st, id), had = r.ren[id];
  if (had) return { ok: false, reason: 'asked', text: 'כבר פנו לצד הזה בהאטה הזאת, והתשובה שלו נשארת.' };
  if (!t) return { ok: false, reason: 'none', text: 'אין עם מי לדבר על זה.' };
  if (st.month >= r.to) return { ok: false, reason: 'late', text: 'ההאטה נגמרה, ואין מה לבקש.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא מנהלים משא ומתן על חוזים.' };
  if (st.arrears.balance > 0) return { ok: false, reason: 'arrears', text: 'מי שיש לו חשבון שלא שולם לא מקבל דחייה. קודם משלמים.' };
  const cut = pctBp(t.base, C.cutBp), deferred = cut * C.months;
  return { ok: true, id, who: t.who, label: t.label, base: t.base, cutBp: C.cutBp, cut, months: C.months, back: C.back, premBp: C.premBp, deferred, prem: pctBp(deferred, C.premBp) };
}
/** A line in the contract's history, capped like every other writer (ECON.v6.contracts.maxHistory; state.problems() refuses a longer one). */
const hist = (st, id, tag, n) => { const c = K.contractOf(st, id); if (!c) return; c.history.push([st.month, tag, n | 0]); if (c.history.length > ECON.v6.contracts.maxHistory) c.history.shift(); };
export const askSheet = (st, q) => askLines(q);
/** The answer of a target: a hash of the seed and the target — never of what the player did, never re-rolled. → 'no' | 'half' | 'full' */
export function answerOf(st, id) { const C = X().ren, u = draw(st, 'rec:ren:' + id) * 10000; return u < C.noBp ? 'no' : u < C.noBp + C.halfBp ? 'half' : 'full'; }
export function ask(st, id) {
  const r = stateOf(st); if (r && r.ren[id]) return { ok: true, repeat: true, tier: r.ren[id].tier };
  const q = askQuote(st, id); if (!q.ok) return q;
  const C = X().ren, tier = answerOf(st, id), months = tier === 'no' ? 0 : tier === 'half' ? Math.max(1, Math.floor(C.months / 2)) : C.months;
  r.ren[id] = { m: st.month, tier, base: q.base, cut: q.cut, months, j: 0, def: 0, p: 0, back: C.back, prem: 0, who: q.who, kind: targetOf(st, id).kind };
  hist(st, id, 'ask-' + tier, 0);
  note(st, 'recession-ask', tier); remember(st, 'il', null, 'recession-ask', { tier });
  return { ok: true, tier, months, text: ASK_RESULT[tier](q.who, months) };
}
/** One month of a running agreement: the discount of the month (a loan from the other side: L:recession:defer), then, when the discount months are over, the instalments back with the premium. */
function stepRen(st, id, e) {
  if (e.tier === 'no' || e.done) return;
  const C = X().ren, r = stateOf(st), memo = (e.kind === 'home' ? 'שכר הדירה' : e.kind === 'shop' ? 'השכירות של החנות' : 'הסכם') + ' — דחייה שהוסכמה';
  const t = targetOf(st, id), live = !!t && (e.kind !== 'home' || st.household.housing.kind === 'rent');
  if (e.j < e.months && live && e.p === 0) {
    e.j += 1; e.def += e.cut;
    post(st, key(st, 'ren:' + id, 'relief'), 'recession-relief', memo + ` — חודש ${e.j} של הנחה`, [['A:cash', e.cut], ['L:recession:defer', -e.cut]]); st.household.cash += e.cut; r.owed += e.cut;
    hist(st, id, 'relief', e.cut);
    return;
  }
  if (e.p === 0) { e.prem = pctBp(e.def, C.premBp); e.months = e.j; e.repaid = 0; e.premPaid = 0; }       // the discount months are over (or the target is gone): from here only paying back
  if (e.def === 0) { e.done = true; return; }
  e.p += 1; const last = e.p >= e.back, part = last ? e.def - e.repaid : Math.floor(e.def / e.back), pm = last ? e.prem - e.premPaid : Math.floor(e.prem / e.back);
  if (part > 0) { pay(st, key(st, 'ren:' + id, 'back'), 'recession-payback', memo + ` — החזר ${e.p} מתוך ${e.back}`, 'L:recession:defer', part); e.repaid += part; r.owed -= part; }
  if (pm > 0) { pay(st, key(st, 'ren:' + id, 'prem'), 'recession-payback', memo + ' — תוספת על הסכום שנדחה', 'X:recession:premium', pm); e.premPaid += pm; }
  if (last) e.done = true;
}
const renActive = (r) => Object.values(r.ren).some((e) => e.tier !== 'no' && !e.done);

/* ------------------------------------------------------------------ the shop's worker */
const idx = (st, a, x) => mulDiv(x, st.macro.cpiPpm, a.cpiAt);
export function staffQuote(st, mode) {
  const C = X().staff, r = stateOf(st), a = activeBusiness(st);
  if (!opened(st) || !r) return { ok: false, reason: 'closed', text: 'ההאטה עוד לא כאן.' };
  if (!a || !(a.model.wages > 0) && !(r.staff && r.staff.assetId === (a && a.id))) return { ok: false, reason: 'none', text: 'אין עובד בחנות.' };
  if (mode === 'restore') {
    if (!r.staff || r.staff.back) return { ok: false, reason: 'none', text: 'אין מה להחזיר.' };
    const rehire = r.staff.mode === 'release' ? idx(st, a, pctBp(r.staff.w0 * C.rehireMonths, 10000)) : 0;
    return { ok: true, mode, was: r.staff.mode, rehire };
  }
  if (!['hours', 'release'].includes(mode)) return { ok: false, reason: 'bad-spec', text: 'אין החלטה כזאת.' };
  if (r.staff) return { ok: false, reason: 'once', text: 'החלטה אחת בכל האטה, ועוד החלטה אחת להחזיר.' };
  if (st.month >= r.to) return { ok: false, reason: 'late', text: 'ההאטה נגמרה.' };
  const w = idx(st, a, a.model.wages), rev = idx(st, a, a.model.rev), cutBp = mode === 'hours' ? C.hoursCutBp : 10000, revBp = mode === 'hours' ? C.hoursRevBp : C.releaseRevBp;
  const sev = mode === 'release' ? w * C.sevMonths : 0, rehire = mode === 'release' ? w * C.rehireMonths : 0;
  return { ok: true, mode, cutBp, revBp, saveWages: pctBp(w, cutBp), loseRev: pctBp(rev, revBp), sevMonths: C.sevMonths, sev, rehireMonths: C.rehireMonths, rehire };
}
export const staffSheet = (st, mode) => { const q = staffQuote(st, mode); return q.ok ? staffLines(q) : null; };
export function staff(st, mode) {
  const r = stateOf(st), had = r && r.staff;
  if (had && (had.mode === mode || (mode === 'restore' && had.back))) return { ok: true, repeat: true };
  const q = staffQuote(st, mode); if (!q.ok) return q;
  const a = activeBusiness(st), C = X().staff;
  if (mode === 'restore') return restoreStaff(st, a, 'early');
  const w0 = a.model.wages, rev0 = a.model.rev, dW = pctBp(w0, q.cutBp), dR = pctBp(rev0, q.revBp);
  if (mode === 'release') { const p = pay(st, key(st, 'staff', 'sev'), 'recession-severance', 'פיצויים לעובד בחנות', 'X:recession:severance', q.sev); r.sevPaid = q.sev - p.unpaid; }
  a.model.wages = w0 - dW; a.model.rev = rev0 - dR; r.staff = { mode, assetId: a.id, w0, dW, dR, m: st.month, back: false };
  note(st, 'recession-staff', mode); remember(st, 'il', a.id, 'recession-staff', { mode });
  void C; return { ok: true, mode };
}
function restoreStaff(st, a, why) {
  const r = stateOf(st), s = r.staff; if (!s || s.back) return { ok: true, repeat: true };
  const live = a && a.id === s.assetId && a.status === 'active';
  if (live) {
    a.model.wages += s.dW; a.model.rev += s.dR;
    if (s.mode === 'release') { const fee = idx(st, a, s.w0 * X().staff.rehireMonths); pay(st, key(st, 'staff', 'rehire'), 'recession-staff', 'גיוס והכשרה של עובד חדש לחנות', 'X:recession:rehire', fee); }
  }
  s.back = true; note(st, 'recession-staff-back', why); return { ok: true, back: true };
}

/* ------------------------------------------------------------------ a layoff draw for a salaried job */
/** Seniority severance: `perYear` months of net pay for every year of work, at least `minMonths`, at most `maxMonths` (a game assumption, not law). */
export const severanceFor = (st, job) => { const L = X().lay; return netPay(job.gross) * Math.min(L.maxMonths, Math.max(L.minMonths, Math.floor((st.month - job.since) / 12) * L.perYear)); };
function layoff(st, r) {
  const L = X().lay, j = st.job; let hit = false;
  if (j && !j.ending && j.since < st.month) hit = draw(st, 'rec:lay') * 10000 < pctBp(L.chanceBp, j.stableBp != null ? j.stableBp : 10000);
  r.lay = { m: st.month, hit: false, sev: 0, till: null };
  if (!hit) return;
  const sev = severanceFor(st, j); j.ending = true; st.work.lastLayoff = st.month;
  post(st, key(st, 'lay', 'sev'), 'recession-severance', 'פיצויים — התפקיד נסגר', [['A:cash', sev], ['I:recession:severance', -sev]]); st.household.cash += sev;
  r.lay = { m: st.month, hit: true, sev, till: null }; note(st, 'recession-layoff', sev);
}

/* ------------------------------------------------------------------ the month (a clock item; once a month, between bills day and the next pay day) */
const creditOwed = (st, r) => st.overdraft.balance + st.loans.reduce((s, l) => s + (l.start >= r.b ? l.balance : 0), 0);
const onMonth = (st, it) => {
  const r = stateOf(st); if (!r) return { text: null };
  const C = X(), m = st.month, k = it.data.k; r.k = k; let text = null;
  // 1. the line: the monthly fee on what is not used, and the end of its term
  const l = r.line;
  if (l) {
    if (m >= l.until) { st.overdraft.limit = Math.max(0, st.overdraft.limit - l.limit); r.line = null; note(st, 'recession-line-end', l.limit); text = 'המסגרת המחויבת הסתיימה.'; }
    else { const used = Math.min(l.limit, Math.max(0, st.overdraft.balance - (st.overdraft.limit - l.limit))), fee = pctBp(l.limit - used, C.line.commitBp);
      if (fee > 0) { pay(st, key(st, 'line', 'fee'), 'recession-fee', 'מסגרת אשראי מחויבת — עמלה על החלק שלא נוצל', 'X:recession:fee', fee); r.fee = (r.fee | 0) + fee; } }
  }
  // 2. agreements to wait
  for (const id of Object.keys(r.ren)) stepRen(st, id, r.ren[id]);
  // 3. before the downturn starts: was the household ready?
  if (m >= r.from - 1 && r.ready == null) { const U = unitOf(st); r.ready = !!r.line || st.household.cash - st.overdraft.balance >= U * C.goal.readyMonths; }
  // 4. the layoff draw (once) and the counters of the downturn
  if (m >= r.layAt - 1 && r.lay == null) layoff(st, r);
  if (m >= r.from && m < r.to) { r.done += 1; const enf = !!enforcedOf(st); if (enf) r.enf += 1; if (st.arrears.balance > 0 || enf) r.dirty += 1; }
  if (m >= r.b) r.peak = Math.max(r.peak, creditOwed(st, r));
  if (r.lay && r.lay.hit && r.lay.till == null && st.job && !st.job.ending && st.job.since > r.lay.m) r.lay.till = m;      // the next job
  // 5. when the downturn is over, the shop's worker is back
  if (m >= r.to && r.staff && !r.staff.back) restoreStaff(st, businessOf(st, r.staff.assetId), 'end');
  if (m < r.to || r.line || renActive(r) || (r.staff && !r.staff.back)) schedule(st, { id: 'rec:' + (k + 1), due: it.due + MD, kind: ITEM.month, data: { k: k + 1 } }, { late: true });
  return { text };
};
export const handlers = Object.freeze({ [ITEM.month]: onMonth });

/* ------------------------------------------------------------------ what the goals and the state read */
/** The lesson: every month of the downturn with no unpaid bill and no enforced arrangement — or credit that was used (a real amount) and is fully repaid, with no enforced arrangement ever. */
export function through(st) {
  const r = stateOf(st); if (!r || r.done < X().len || st.arrears.balance > 0 || st.arrangement) return false;
  if (r.dirty === 0) return true;
  return r.enf === 0 && r.peak >= pctBp(unitOf(st), X().goal.creditBp) && creditOwed(st, r) === 0;
}
/** Was the household ready when the downturn started (a committed line, or six months of its costs in the account)? */
export const ready = (st) => { const r = stateOf(st); return !!r && r.ready === true; };
/** What is owed to the other side of an agreement (deferred, not yet paid back): a debt in the net worth. */
export const net = (st) => { const r = stateOf(st); return r ? -r.owed : 0; };
export const bookNet = net;
export function recProblems(st) {
  const p = [], bad = (m) => p.push('recession ' + m), w = st.world;
  if (!w || w.rec === undefined) { if (st.ledger && st.ledger.bal && balance(st, 'L:recession:defer') !== 0) bad('ledger has a debt the state does not'); return p; }
  const r = w.rec; if (!r || typeof r !== 'object') { bad('record'); return p; }
  for (const k of ['b', 'from', 'to', 'k', 'done', 'dirty', 'enf', 'peak', 'owed', 'layAt']) if (!isInt(r[k]) || r[k] < 0) bad(k);
  if (r.to - r.from !== X().len || r.from <= r.b) bad('the downturn does not fit its months'); if (r.done > X().len || r.dirty > r.done || r.enf > r.done) bad('counters');
  if (r.line && (!isInt(r.line.limit) || r.line.limit <= 0 || !LINE_NAME[r.line.size])) bad('line'); if (w.opened[11] == null) bad('a record in a life that never opened chapter 11');
  let owed = 0; for (const id of Object.keys(r.ren)) { const e = r.ren[id]; if (!e || !['no', 'half', 'full'].includes(e.tier) || !isInt(e.def) || e.def < 0 || !isInt(e.cut) || e.cut < 0) { bad('agreement ' + id); continue; } owed += e.def - (e.repaid | 0); }
  if (owed !== r.owed) bad('owed ' + r.owed + ' ≠ agreements ' + owed);
  if (st.ledger && st.ledger.bal && -balance(st, 'L:recession:defer') !== r.owed) bad('ledger does not match what is owed');
  if (r.staff && (!['hours', 'release'].includes(r.staff.mode) || !isInt(r.staff.dW) || !isInt(r.staff.dR))) bad('staff');
  return p;
}

/** The panel of the board and the lines of the status screen. */
export function view(st) {
  const C = X(), r = stateOf(st); if (!r) return { on: false };
  const m = st.month, phase = phaseAt(r, m), a = activeBusiness(st), canL = (size) => { const q = lineQuote(st, size); return { ...q, why: q.ok ? (canLine(st, q) || {}).text || null : q.text, lines: q.ok ? lineLines(q) : [] }; };
  const tg = targets(st).map((t) => { const e = r.ren[t.id], q = askQuote(st, t.id); return { id: t.id, label: t.label, who: t.who, base: t.base, asked: !!e, tier: e ? e.tier : null, can: q.ok, why: q.ok ? null : q.text, lines: q.ok ? askLines(q) : [] }; });
  const sm = (mode) => { const q = staffQuote(st, mode); return { mode, name: STAFF_NAME[mode], can: q.ok, why: q.ok ? null : q.text, lines: q.ok ? staffLines(q) : [] }; };
  const l = r.line, deferred = Object.values(r.ren).filter((e) => e.tier !== 'no' && !e.done).map((e) => ({ who: e.who, left: e.def - (e.repaid | 0), j: e.j, months: e.months, p: e.p, back: e.back }));
  return { on: true, phase, phaseText: PHASE_TEXT[phase], from: r.from, to: r.to, monthsToStart: Math.max(0, r.from - m), monthIn: phase === 'down' ? m - r.from + 1 : 0, len: C.len, tight: tightBp(st) !== 10000, prime: st.macro.primeBp,
    line: l ? { size: l.size, name: LINE_NAME[l.size], limit: l.limit, used: Math.min(l.limit, Math.max(0, st.overdraft.balance - (st.overdraft.limit - l.limit))), until: l.until, canCancel: cancelQuote(st).ok } : null, lineOffers: r.line || r.lineEver ? [] : ['a', 'b'].map((s) => ({ size: s, name: LINE_NAME[s], ...canL(s) })),
    targets: tg, deferred, owed: r.owed, staff: a && (a.model.wages > 0 || r.staff) ? { have: r.staff ? r.staff.mode : null, back: r.staff ? r.staff.back : false, options: r.staff ? (r.staff.back ? [] : [sm('restore')]) : [sm('hours'), sm('release')] } : null,
    lay: r.lay ? { hit: r.lay.hit, sev: r.lay.sev, m: r.lay.m, searching: r.lay.hit && r.lay.till == null && !(st.job && !st.job.ending) } : null,
    count: { done: r.done, dirty: r.dirty, clean: r.done - r.dirty, need: C.len }, ready: r.ready, peak: r.peak, text: fmt(r.owed) };
}
