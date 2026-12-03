// מסלול חיים — chapter 5: EMPLOYEES (08-CHAPTERS-4-9 G1–G9). Pure: state in, state mutated; no DOM, no wall clock, no stream.
// One or two people work in the player's business. Each is a contract of kind 'employment' (sim/contracts.js: propose → confirm,
// notice, an end that is recorded) and a payroll that is its own clock item per employee — `staff-month`, which schedules its
// successor like the shop does. What lives here and not in the contract: the gross wage (a contract's `monthly` is charged by the
// contract engine, so the employment keeps `monthly: 0`), the employer's extra percentage, a trial, sick-free "absent months", morale,
// the severance, and what the employee does to the shop (turnover from longer opening hours, the owner's own time freed, and the
// dependency on an experienced "key" employee).
//   state.world.staff   {v, next, list: [employee], c: counters of the chapter, keyLeft: month | null}   (exists only once somebody was hired)
//   employee            {id, slot 'f'|'m', role 'junior'|'key', cid (contract id), shop (asset id), wage (gross agorot a month), since (month),
//                        months (months paid), morale 0–5, late (unpaid months in a row), owe (a late-payment addition to charge), abs (the
//                        month is an absent one) | why, status 'active'|'ended', endWhy, ended {m, why}, sev (severance paid), settled}
// MONEY: every posting is through the ledger, keyed `m<month>:stf:<id>:<k>:<line>` (a repeated key throws). A wage that cannot be
// paid is an unpaid bill (the arrears of sim/credit.js) — also inside an enforced arrangement: the minimum the arrangement covers is for
// the household, never for a payroll, so wages are paid from the account or they are late. Late wages are a breach: an addition on
// what was missing, the employee's morale falls, and `quitLate` months in a row make the employee leave with a severance owed.
// UNCERTAINTY: a hash of the seed, the employee and the month (invest.js `draw`) — fixed per life, so a reload cannot re-roll.
// Only a life on rules ≥ 6 whose chapter 5 was opened can hire.
import { post } from '../ledger.js';
import { schedule, cancel } from '../clock.js';
import { CAL } from '../content/calendar.js';
import { rulesOf } from '../content/economy.js';
import { STAFF, WORDS } from '../content/staff.js';
import { fmt, S, mulDiv, pctBp } from '../money.js';
import { hashStr } from '../rng.js';
import { propose, confirm, end as endContract, contractOf } from './contracts.js';
import { pay } from './credit.js';
import { draw } from './invest.js';
import { note } from './util.js';
import { openBusiness } from './business.js';              // (a cycle: used inside functions only)

const MD = CAL.monthDays, ITEM = 'staff-month';
export const staffOf = (st) => (st.world && st.world.staff) || null;
const ensure = (st) => {
  const w = st.world;
  if (!w.staff) w.staff = { v: 1, next: 1, list: [], c: { paid: 0, best: 0, cm: -1, bad: -1, profit: 0, pm: -1, late: 0, hired: 0 }, keyLeft: null };
  return w.staff;
};
const shopOf = (st) => (Array.isArray(st.assets) ? st.assets.find((a) => a && a.kind === 'business' && a.status === 'active') || null : null);
const opened = (st) => !!(rulesOf(st).v6 && st.world && st.world.opened && st.world.opened[5] != null);
export const activeStaff = (st) => { const s = staffOf(st); return s ? s.list.filter((e) => e.status === 'active') : []; };
const idxWage = (st, a, x) => mulDiv(x, st.macro.cpiPpm, a.cpiAt);
const round50 = (x) => Math.round(x / 5000) * 5000;
const inTrial = (e) => e.months < STAFF.trialMonths;
const gross = (e) => e.wage, employerCost = (e) => pctBp(e.wage, STAFF.employerBp);
/** What one month of this employee costs the business: the gross wage and the employer's extra percentage. */
export const monthCost = (e) => gross(e) + employerCost(e);
/** Severance owed if the employer ends the employment (or the business is closed) today: one gross month for each full year, from `severanceFrom` months on. */
export const severanceOf = (e) => (e.months >= STAFF.severanceFrom ? e.wage * Math.floor(e.months / 12) : 0);
const roomLeft = (st) => st.household.cash + Math.max(0, st.overdraft.limit - st.overdraft.balance);
const peopleOf = (st) => (st.story && st.story.people) || {};
export const nameOf = (st, e) => { const p = peopleOf(st)[STAFF.slots[e.slot].person]; return p && p.name ? p.name : 'העובד'; };

/* ---------------------------------------------------------------- the quote and the hire */
/** What hiring into this slot would cost and mean, today. Changes nothing. → {ok, reason?, wage, employerBp, employerCost, monthly, fee, trialMonths, noticeMonths, boostBp, lines} */
export function quote(st, slot) {
  const sl = STAFF.slots[slot], a = shopOf(st);
  if (!sl || !a) return { ok: false, reason: sl ? 'no-business' : 'bad-slot' };
  const wage = Math.max(round50(idxWage(st, a, pctBp(a.model.wages, sl.wageMulBp))), round50(mulDiv(S(sl.wageMin), st.macro.cpiPpm, 1000000)));
  const fee = mulDiv(S(sl.feeShekels), st.macro.cpiPpm, 1000000), extra = pctBp(wage, STAFF.employerBp);
  const lines = [`שכר ברוטו: ${fmt(wage)} בחודש. ועוד ${STAFF.employerBp / 100}% מהשכר על המעסיק (פנסיה, ביטוח לאומי ועוד): ${fmt(extra)}. סך הכול ${fmt(wage + extra)} בחודש (${WORDS.assumption}).`,
    `${STAFF.trialMonths} החודשים הראשונים הם תקופת ניסיון: כל צד יכול לסיים מיד.`, `אחריה, הודעה מראש של חודש. פיצויים: משכורת אחת לכל שנה מלאה, מ־${STAFF.severanceFrom} חודשים (${WORDS.assumption}).`,
    `דמי גיוס: ${fmt(fee)}.`];
  return { ok: true, slot, role: sl.role, wage, employerBp: STAFF.employerBp, employerCost: extra, monthly: wage + extra, fee, trialMonths: STAFF.trialMonths, noticeMonths: STAFF.noticeMonths, boostBp: sl.boostBp, lines };
}
/** May this life hire into this slot now? → {ok:true} | {ok:false, reason: 'rules'|'chapter'|'bad-slot'|'inactive'|'arrangement'|'no-business'|'no-person'|'used'|'too-many'|'cannot-afford'} */
export function canHire(st, slot, feePaid = false) {
  if (!rulesOf(st).v6) return { ok: false, reason: 'rules' };
  if (!opened(st)) return { ok: false, reason: 'chapter' };
  if (!STAFF.slots[slot]) return { ok: false, reason: 'bad-slot' };
  if (st.status !== 'active') return { ok: false, reason: 'inactive' };
  if (st.arrangement) return { ok: false, reason: 'arrangement' };
  const s = staffOf(st), have = s && s.list.find((e) => e.slot === slot);
  if (have) return { ok: false, reason: have.status === 'active' ? 'exists' : 'used' };         // one person for each slot, once in a life: nobody is hired, fired and hired again
  if (!shopOf(st)) return { ok: false, reason: 'no-business' };
  if (!peopleOf(st)[STAFF.slots[slot].person]) return { ok: false, reason: 'no-person' };
  if (activeStaff(st).length >= STAFF.maxActive) return { ok: false, reason: 'too-many' };
  const q = quote(st, slot);
  if (!feePaid && q.fee > roomLeft(st)) return { ok: false, reason: 'cannot-afford' };
  return { ok: true };
}
/**
 * Hire (once per slot; a repeat returns the stored result). The contract is proposed and confirmed here, the fee is paid, the first
 * payroll is scheduled. → {ok:true, id, slot, wage, repeat?} | {ok:false, reason}
 */
export function hire(st, slot, feePaid = false) {
  const s0 = staffOf(st), have = s0 && s0.list.find((e) => e.slot === slot);
  if (have && have.status === 'active') return { ok: true, repeat: true, id: have.id, slot, wage: have.wage };
  const can = canHire(st, slot, feePaid); if (!can.ok) return can;
  const a = shopOf(st), sl = STAFF.slots[slot], q = quote(st, slot), s = ensure(st);
  const pr = propose(st, { tag: 'emp:' + slot, kind: 'employment', party: sl.person, dir: 'pay', monthly: 0, noticeMonths: STAFF.noticeMonths, asset: a.id, label: sl.title });
  if (!pr.ok) return { ok: false, reason: 'contract-' + pr.reason };
  const cf = confirm(st, pr.proposal.id); if (!cf.ok) return { ok: false, reason: 'contract-' + cf.reason };
  const e = { id: 'e' + s.next++, slot, role: sl.role, cid: pr.proposal.id, shop: a.id, wage: q.wage, since: st.month, months: 0, morale: STAFF.moraleStart, late: 0, owe: 0, abs: false, why: null,
    status: 'active', endWhy: null, ended: null, sev: 0, settled: false, raises: 0 };
  s.list.push(e); s.c.hired += 1;
  if (!feePaid) pay(st, 'm' + st.month + ':stf:' + e.id + ':0:fee', 'payroll-hire', 'דמי גיוס — ' + nameOf(st, e), 'X:business:hiring', q.fee);       // a card that charged its own fee says 'paid'
  const r = schedule(st, { id: 'stf:' + e.id + ':1', due: st.clock.day + MD, kind: ITEM, data: { emp: e.id, k: 1, label: 'שכר — ' + nameOf(st, e) } });
  if (!r.ok) throw new Error('staff: could not schedule (' + r.reason + ')');
  note(st, 'staff-hired', e.slot);
  return { ok: true, id: e.id, slot, wage: e.wage };
}
const byId = (st, id) => { const s = staffOf(st); return s ? s.list.find((e) => e.id === id) || null : null; };
const bySlot = (st, slot) => { const s = staffOf(st); return s ? s.list.find((e) => e.slot === slot) || null : null; };

/* ---------------------------------------------------------------- the payroll (the clock item) */
// the arrangement's "minimum" is for the household: a payroll never uses it — so the bypass is only the flag, put back at once
function wagePay(st, key, kind, memo, acct, amount) {
  const arr = st.arrangement, en = arr && arr.enforced;
  if (en) arr.enforced = null;
  try { return pay(st, key, kind, memo, acct, amount); } finally { if (en) arr.enforced = en; }
}
const credit = (st, ok) => {
  const c = staffOf(st).c, m = st.month;
  if (!opened(st)) return;
  if (!ok) { c.paid = 0; c.bad = m; c.late += 1; } else if (c.cm !== m && c.bad !== m) { c.paid += 1; c.cm = m; if (c.paid > c.best) c.best = c.paid; }
};
const lastEnd = (c) => { const h = c && Array.isArray(c.history) ? c.history.slice().reverse().find((x) => typeof x[1] === 'string' && x[1].startsWith('end:')) : null; return h ? h[1].slice(4) : null; };
/** An employment whose contract is over (the notice ran out, the business was closed under it, …) becomes an ended employee; and what an ended one is owed is paid. */
export function sync(st) {
  const s = staffOf(st); if (!s) return 0;
  let n = 0;
  for (const e of s.list) {
    if (e.status === 'active') {
      const c = contractOf(st, e.cid);
      if (c && c.status !== 'active') {
        const t = lastEnd(c);
        e.status = 'ended'; e.ended = { m: st.month, why: e.endWhy || (t === 'asset' ? 'asset' : t === 'exit' ? 'dismissed' : 'quit') };
        if (e.role === 'key' && e.ended.why !== 'asset') s.keyLeft = st.month;
        cancel(st, 'stf:' + e.id + ':' + (e.months + 1));                  // its payroll leaves the queue with it
        note(st, 'staff-ended', e.ended.why);
      }
    }
    if (e.status === 'ended' && !e.settled) { settle(st, e); n++; }
  }
  return n;
}
function settle(st, e) {
  e.settled = true;
  const why = e.ended.why, sev = why === 'dismissed' || why === 'unpaid' || why === 'asset' ? severanceOf(e) : 0;
  if (sev > 0) { wagePay(st, 'm' + st.month + ':stf:' + e.id + ':sev', 'payroll-severance', 'פיצויי פיטורים — ' + nameOf(st, e), 'X:business:severance', sev); e.sev = sev; note(st, 'staff-severance', sev); }
  if (e.owe > 0) { wagePay(st, 'm' + st.month + ':stf:' + e.id + ':late', 'payroll-penalty', 'תוספת הלנה — ' + nameOf(st, e), 'X:business:latepay', e.owe); e.owe = 0; }
}
function onMonth(st, it) {
  const e = byId(st, it.data.emp), s = staffOf(st); if (!e || !s) return { text: null };
  sync(st);
  if (e.status !== 'active') return { text: null };
  const k = it.data.k, K = (line) => 'm' + st.month + ':stf:' + e.id + ':' + k + ':' + line, who = nameOf(st, e);
  e.months = k;
  if (e.owe > 0) { wagePay(st, K('late'), 'payroll-penalty', 'תוספת הלנה — ' + who, 'X:business:latepay', e.owe); e.owe = 0; }
  const u = wagePay(st, K('wage'), 'payroll', 'שכר — ' + who, 'X:business:payroll', gross(e)).unpaid + wagePay(st, K('employer'), 'payroll', 'עלות מעסיק — ' + who, 'X:business:payroll-cost', employerCost(e)).unpaid;
  if (u > 0) { e.late += 1; e.owe = pctBp(u, STAFF.lateBp); e.morale = Math.max(0, e.morale - 2); note(st, 'staff-late', u); } else e.late = 0;
  credit(st, u === 0);
  const a = st.assets.find((x) => x && x.id === e.shop);
  if (opened(st) && u === 0 && a && a.last && a.last.net >= 0 && s.c.pm !== st.month) { s.c.profit += 1; s.c.pm = st.month; }
  // the next month's absence is a draw fixed by the seed, the employee and the month
  e.abs = k > 1 && draw(st, 'stf:abs:' + e.id + ':' + k) < STAFF.absentBp / 10000;
  e.why = e.abs ? STAFF.absentWhy[Math.floor(draw(st, 'stf:why:' + e.id + ':' + k) * STAFF.absentWhy.length)] : null;
  if (e.late >= STAFF.quitLate) { e.endWhy = 'unpaid'; endContract(st, e.cid, 'party'); }
  else if (!inTrial(e) && e.morale <= STAFF.quitMoraleMax && draw(st, 'stf:quit:' + e.id + ':' + k) < STAFF.quitBp / 10000) { e.endWhy = 'quit'; endContract(st, e.cid, 'party'); }
  sync(st);
  if (e.status === 'active') schedule(st, { id: 'stf:' + e.id + ':' + (k + 1), due: it.due + MD, kind: ITEM, data: { emp: e.id, k: k + 1, label: 'שכר — ' + who } }, { late: true });
  return { text: u > 0 ? `${who}: המשכורת לא שולמה בזמן` : `${who}: שולמה משכורת ${fmt(gross(e))}${e.abs ? ' · חודש הבא: ' + e.why : ''}` };
}
export const handlers = Object.freeze({ [ITEM]: onMonth });

/* ---------------------------------------------------------------- decisions */
/** The owner ends the employment: in the trial at once (nothing owed), later with a month's notice (the severance is paid when it ends). → {ok, ended?, notice?, at?, repeat?} */
export function dismiss(st, slot) {
  const e = bySlot(st, slot); if (!e) return { ok: false, reason: 'no-employee' };
  if (e.status !== 'active') return { ok: false, reason: 'not-active' };
  const c = contractOf(st, e.cid); if (c && c.ending) return { ok: true, repeat: true, notice: true, at: c.ending.at };
  if (inTrial(e)) { e.endWhy = 'trial'; endContract(st, e.cid, 'exit', { immediate: true }); sync(st); return { ok: true, ended: true }; }
  e.endWhy = 'dismissed';
  const r = endContract(st, e.cid, 'exit');
  if (!r.ok) return { ok: false, reason: r.reason };
  sync(st);
  return { ok: true, notice: !!r.ending && e.status === 'active', at: r.ending ? r.ending.at : null, ended: e.status === 'ended' };
}
/** The employee leaves on their own initiative and the owner accepts: no severance (nothing is owed beyond what was earned), the experienced one's leaving is a dip. */
export function release(st, slot) {
  const e = bySlot(st, slot); if (!e || e.status !== 'active') return { ok: false, reason: 'no-employee' };
  e.endWhy = 'quit'; endContract(st, e.cid, 'party'); sync(st);
  return { ok: true, ended: true };
}
/** A raise (basis points of the gross wage, once per employee per `raises` count): the employee's morale rises. */
export function raise(st, slot, bp = STAFF.raiseBp) {
  const e = bySlot(st, slot); if (!e || e.status !== 'active') return { ok: false, reason: 'no-employee' };
  if (!Number.isSafeInteger(bp) || bp <= 0 || bp > 5000) return { ok: false, reason: 'bad-spec' };
  if (e.raises >= 3) return { ok: false, reason: 'enough' };
  e.wage += round50(pctBp(e.wage, bp)); e.raises += 1; e.morale = Math.min(STAFF.moraleMax, e.morale + 1);
  return { ok: true, wage: e.wage };
}
/** A small kindness, or its absence: morale up or down by one. */
export function mood(st, slot, d) { const e = bySlot(st, slot); if (!e || e.status !== 'active') return false; e.morale = Math.max(0, Math.min(STAFF.moraleMax, e.morale + d)); return true; }
/** The board square (content/board.js): the way the owner chose. */
export function onBoardChoice(st, way) { for (const e of activeStaff(st)) mood(st, e.slot, way === 'a' ? 1 : 0); }
/** A life without a business can open a small stall (once): the way into this chapter for a life whose work is somewhere else. */
export function openStall(st) {
  if (!opened(st)) return { ok: false, reason: 'chapter' };
  if (shopOf(st)) return { ok: false, reason: 'has-business' };
  if (st.assets.some((a) => a && a.id === STAFF.stall.id)) return { ok: false, reason: 'used' };
  if (st.arrangement) return { ok: false, reason: 'arrangement' };
  const T = STAFF.stall, ix = (x) => mulDiv(S(x), st.macro.cpiPpm, 1000000), price = ix(T.price);
  if (price > st.household.cash) return { ok: false, reason: 'cannot-afford' };
  openBusiness(st, { id: T.id, name: 'דוכן קטן', type: 'stall', sub: hashStr(st.seed + ':stall5') >>> 0, offer: null, price, down: price, finance: null, payment: 0,
    model: { rev: ix(T.rev), cogsBp: T.cogsBp, rent: ix(T.rent), wages: ix(T.wages), other: ix(T.other) }, liquidation: pctBp(price, 7000), events: [] });
  return { ok: true, id: T.id, price };
}
/** The story's one door (ctx.staff.act). op: 'hire' (arg 'f'|'m') · 'dismiss' · 'raise' · 'mood' · 'stall'. */
export function act(st, op, arg, arg2) {
  if (op === 'hire') return hire(st, arg, arg2 === 'paid');
  if (op === 'dismiss') return dismiss(st, arg);
  if (op === 'raise') return raise(st, arg, arg2 || STAFF.raiseBp);
  if (op === 'mood') return { ok: mood(st, arg, arg2 | 0) };
  if (op === 'release') return release(st, arg);
  if (op === 'stall') return openStall(st);
  return { ok: false, reason: 'bad-op' };
}

/* ---------------------------------------------------------------- what the shop reads (sim/business.js monthResult) */
/**
 * What the staff do to the shop this month, or null when nobody works there. → {bp (turnover, 10000 = none), relief (the owner's
 * own time is free — no effort penalty), cost (the payroll of the month, for the tax), replaces (the shop's anonymous helper is gone)}
 */
export function shopAdjust(st, a) {
  const s = staffOf(st); if (!s || !rulesOf(st).v6) return null;
  const act = s.list.filter((e) => e.status === 'active' && e.shop === a.id);
  if (!act.length) { const d = keyDip(st); return d > 0 ? { bp: 10000 - d, relief: false, cost: 0, replaces: false } : null; }       // nobody works there, but the dip after the experienced employee left is still felt
  let bp = 10000, relief = false, cost = 0;
  for (const e of act) {
    cost += monthCost(e);
    if (e.abs) { if (e.role === 'key') bp -= STAFF.absentKeyDipBp; continue; }
    const b = STAFF.slots[e.slot].boostBp;
    bp += inTrial(e) ? pctBp(b, STAFF.trialBoostBp) : b; relief = true;
  }
  if (s.keyLeft != null) { const d = st.month - s.keyLeft; if (d >= 0 && d < STAFF.keyDipBp.length) bp -= STAFF.keyDipBp[d]; }
  return { bp, relief, cost, replaces: true };
}
/** The dip after the experienced employee left (the shop alone, no employee): the same table. */
export function keyDip(st) { const s = staffOf(st); if (!s || s.keyLeft == null) return 0; const d = st.month - s.keyLeft; return d >= 0 && d < STAFF.keyDipBp.length ? STAFF.keyDipBp[d] : 0; }

/* ---------------------------------------------------------------- the story reads (sim/story atoms) and the screens */
/** Numbers for the story's condition language: staff (active) · staffMonths (the longest service) · staffMorale (the lowest) · staffAbsent · staffLate · staffEnded. null = not mine. */
export function storyValue(key, st) {
  const act = activeStaff(st), s = staffOf(st);
  switch (key) {
    case 'staff': return act.length;
    case 'staffMonths': return act.reduce((m, e) => Math.max(m, e.months), 0);
    case 'staffMorale': return act.length ? act.reduce((m, e) => Math.min(m, e.morale), STAFF.moraleMax) : 5;
    case 'staffAbsent': return act.filter((e) => e.abs).length;
    case 'staffLate': return s ? s.c.late : 0;
    case 'staffEnded': return s ? s.list.filter((e) => e.status === 'ended').length : 0;
    case 'staffPaid': return s ? s.c.paid : 0;
    default: return null;
  }
}
/** Atoms: staff:f / staff:m (that slot is employed) · staffKey (the experienced one works here) · staffFree:f / staffFree:m (that slot may be hired) · staffTrial (somebody is in the trial) · canStall. null = not mine. */
export function storyAtom(c, st) {
  const [k, a] = c.split(':');
  switch (k) {
    case 'staff': { const e = bySlot(st, a); return !!e && e.status === 'active'; }
    case 'staffLow': { const e = bySlot(st, a); return !!e && e.status === 'active' && e.morale <= 2; }
    case 'staffKey': return activeStaff(st).some((e) => e.role === 'key');
    case 'staffFree': return canHire(st, a, true).ok;
    case 'staffTrial': return activeStaff(st).some(inTrial);
    case 'canStall': return opened(st) && !shopOf(st) && !st.arrangement && !st.assets.some((x) => x && x.id === STAFF.stall.id);
    default: return null;
  }
}
/** The staff list of the status screen. Read only. → {rows, monthly, c} */
export function view(st) {
  const s = staffOf(st), rows = [];
  if (s) for (const e of s.list) {
    const c = contractOf(st, e.cid), ending = !!(c && c.ending && e.status === 'active');
    const statusName = e.status === 'ended' ? WORDS.status.ended : ending ? WORDS.status.ending : inTrial(e) ? WORDS.status.trial : WORDS.status.active;
    rows.push({ id: e.id, slot: e.slot, role: WORDS.role[e.role], name: nameOf(st, e), status: e.status, statusName, wage: e.wage, monthly: monthCost(e), months: e.months, morale: e.morale, absent: e.abs ? e.why : null,
      severance: severanceOf(e), end: e.ended ? WORDS.end[e.ended.why] : null,
      text: `${nameOf(st, e)} · ${WORDS.role[e.role]} · ${statusName} · ${fmt(monthCost(e))} בחודש כולל עלות המעסיק` + (e.abs ? ` · החודש: ${e.why}` : '') });
  }
  return { rows, monthly: rows.reduce((t, r) => t + (r.status === 'active' ? r.monthly : 0), 0), c: s ? { ...s.c } : null };
}
/** Does the staff block of a save hold together? (state.js problems) → a list of texts. */
export function problems(st) {
  const s = staffOf(st); if (!s) return [];
  const out = [], bad = (t) => out.push('staff: ' + t), isInt = Number.isSafeInteger;
  if (!Array.isArray(s.list) || !s.c || !isInt(s.next)) { bad('shape'); return out; }
  const ids = new Set(), slots = new Set();
  for (const e of s.list) {
    if (!e || typeof e.id !== 'string' || ids.has(e.id)) { bad('id'); continue; }
    ids.add(e.id);
    if (!STAFF.slots[e.slot] || slots.has(e.slot)) bad('slot ' + e.id); slots.add(e.slot);
    for (const k of ['wage', 'months', 'morale', 'late', 'owe', 'sev', 'since', 'raises']) if (!isInt(e[k]) || e[k] < 0) bad(k + ' ' + e.id);
    if (e.morale > STAFF.moraleMax || e.status !== 'active' && e.status !== 'ended') bad('status ' + e.id);
    const c = contractOf(st, e.cid);
    if (!c || c.kind !== 'employment') bad('contract ' + e.id); else if (e.status === 'active' && c.status !== 'active' && c.status !== 'ended' && c.status !== 'breached') bad('contract state ' + e.id);
  }
  for (const k of ['paid', 'best', 'profit', 'late', 'hired']) if (!isInt(s.c[k]) || s.c[k] < 0) bad('c.' + k);
  return out;
}
