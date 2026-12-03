// מסלול חיים — THE GENERIC CONTRACT (08-CHAPTERS-4-9 §10.3, G6–G9). Pure: state in, state mutated; no DOM, no wall clock, no random stream.
// One obligation between the player and a party (a person of the story, or 'bank' / 'lender' / 'client'):
//   {id, kind, party, status: proposed | declined | active | ended | breached, tag, label, months | null, asset | null,
//    start (day) | null, end (day) | null, ending: {at, reason} | null, k (instalments charged), missed (in a row, unpaid),
//    terms: {dir 'pay' | 'receive', monthly, upfront, exitPenalty (agorot ≥ 0), shareBp (0…10000), noticeMonths}, history: [[month, tag, agorot]], result}
// It lives in state.contracts (schema 7). A contract is opened in two steps — propose (deterministic id from the seed and the caller's
// tag, so asking twice names the same proposal) and confirm (applies ONCE; a repeat returns the stored result) — and then runs as
// clock items: 'contract-month' (the k-th instalment, which schedules its successor, like the shop) and 'contract-end'.
// Money goes through the ledger only, keyed `m<month>:ctr:<id>:<k>:<line>` (a repeated key throws); a payment the household cannot
// make is an unpaid bill like any other (sim/credit.js pay) and counts as a missed instalment; `breachMonths` in a row breach it.
// Exits: the player gives notice (`noticeMonths`, no penalty) or leaves at once (`exitPenalty`, and an advance received is paid back
// in proportion to what is left of the term) — so opening and closing a contract can never make money. Only a life on rules ≥ 6 can propose.
import { post } from '../ledger.js';
import { schedule, cancel } from '../clock.js';
import { CAL } from '../content/calendar.js';
import { ECON, rulesOf } from '../content/economy.js';
import { KIND_NAME, PARTY_NAME, STATUS_NAME, END_REASON } from '../content/contracts.js';
import { fmt } from '../money.js';
import { hashStr } from '../rng.js';
import { pay } from './credit.js';
import { settle as settlePartnership } from './partnership.js';          // (a cycle: used inside functions only)
import { note } from './util.js';

const MD = CAL.monthDays, isInt = Number.isSafeInteger, CC = () => ECON.v6.contracts;
const TAG = /^[a-z0-9][a-z0-9:._-]{0,40}$/;
export const ITEM = Object.freeze({ month: 'contract-month', end: 'contract-end' });
const own = (st, id) => (Array.isArray(st.contracts) ? st.contracts.find((c) => c && c.id === id) || null : null);
export const contractOf = own;
const hist = (st, c, tag, amount) => { c.history.push([st.month, tag, amount | 0]); if (c.history.length > CC().maxHistory) c.history.shift(); };
const due = (c, k) => c.start + k * MD;                                // the day the k-th instalment falls due (k ≥ 1)
/** Does this party exist? A person of the story (by id) or one of the three fixed ones. */
export function partyExists(st, party) {
  if (typeof party !== 'string') return false;
  if (PARTY_NAME[party]) return true;
  const P = st.story && st.story.people; return !!P && typeof P === 'object' && (Object.prototype.hasOwnProperty.call(P, party) || Object.values(P).some((q) => q && q.id === party));
}
export function partyName(st, party) { if (PARTY_NAME[party]) return PARTY_NAME[party]; const P = st.story && st.story.people; const q = P && (P[party] || Object.values(P).find((x) => x && x.id === party)); return q && q.name ? q.name : 'הצד השני'; }
const acct = (c, side) => side + ':contract:' + c.kind;

// ---------------------------------------------------------------- propose / confirm
/**
 * spec = {tag, kind, party, dir?: 'pay'|'receive', monthly?, upfront?, exitPenalty?, shareBp?, noticeMonths?, months?, asset?, label?} — amounts in integer agorot.
 * → {ok:true, proposal, repeat?} | {ok:false, reason: 'rules'|'bad-spec'|'bad-kind'|'no-party'|'too-many'}. The id is a hash of the seed and `tag`:
 * the same tag names the same proposal for ever (a reload or a second dispatch finds it, never makes a second one).
 */
export function propose(st, spec) {
  if (!rulesOf(st).v6) return { ok: false, reason: 'rules' };
  if (!spec || typeof spec !== 'object' || typeof spec.tag !== 'string' || !TAG.test(spec.tag)) return { ok: false, reason: 'bad-spec' };
  if (!Array.isArray(st.contracts)) return { ok: false, reason: 'bad-spec' };
  const have = st.contracts.find((c) => c.tag === spec.tag);
  if (have) return { ok: true, repeat: true, proposal: proposalOf(st, have) };
  if (!CC().kinds.includes(spec.kind)) return { ok: false, reason: 'bad-kind' };
  if (!partyExists(st, spec.party)) return { ok: false, reason: 'no-party' };
  const T = { dir: spec.dir === 'receive' ? 'receive' : 'pay', monthly: spec.monthly | 0, upfront: spec.upfront | 0, exitPenalty: spec.exitPenalty | 0, shareBp: spec.shareBp | 0, noticeMonths: spec.noticeMonths | 0 };
  for (const k of ['monthly', 'upfront', 'exitPenalty', 'shareBp', 'noticeMonths']) if (spec[k] != null && (!isInt(spec[k]) || spec[k] < 0)) return { ok: false, reason: 'bad-spec' };
  if (T.shareBp > 10000 || T.noticeMonths > CC().maxNoticeMonths || (spec.dir != null && spec.dir !== 'pay' && spec.dir !== 'receive')) return { ok: false, reason: 'bad-spec' };
  if (spec.months != null && (!isInt(spec.months) || spec.months < 1 || spec.months > 600)) return { ok: false, reason: 'bad-spec' };
  if (spec.asset != null && (typeof spec.asset !== 'string' || !TAG.test(spec.asset))) return { ok: false, reason: 'bad-spec' };
  if (st.contracts.filter((c) => c.status === 'proposed').length >= 8) return { ok: false, reason: 'too-many' };
  let id = 'c' + (hashStr(st.seed + ':ctr:' + spec.tag) >>> 0).toString(36).slice(0, 9);
  for (let n = 1; st.contracts.some((c) => c.id === id); n++) id = 'c' + (hashStr(st.seed + ':ctr:' + spec.tag + ':' + n) >>> 0).toString(36).slice(0, 9);
  const c = { id, kind: spec.kind, party: spec.party, status: 'proposed', tag: spec.tag, label: typeof spec.label === 'string' ? spec.label.slice(0, 80) : '', months: spec.months == null ? null : spec.months, asset: spec.asset == null ? null : spec.asset,
    start: null, end: null, ending: null, k: 0, missed: 0, terms: T, history: [], result: null };
  st.contracts.push(c);
  return { ok: true, proposal: proposalOf(st, c) };
}
function proposalOf(st, c) {
  const T = c.terms, who = partyName(st, c.party), lines = [];
  lines.push(`${KIND_NAME[c.kind]} עם ${who}${c.label ? ': ' + c.label : ''}.`);
  if (T.monthly > 0) lines.push(T.dir === 'pay' ? `תשלום חודשי: ${fmt(T.monthly)}.` : `תקבול חודשי: ${fmt(T.monthly)}.`);
  if (T.upfront > 0) lines.push(T.dir === 'pay' ? `תשלום מראש: ${fmt(T.upfront)}.` : `מקדמה שתתקבל: ${fmt(T.upfront)} (חוזרת לצד השני אם יוצאים לפני הזמן).`);
  lines.push(c.months ? `משך: ${c.months} חודשים.` : 'בלי תאריך סיום.');
  if (T.noticeMonths > 0) lines.push(`יציאה בהודעה מראש של ${T.noticeMonths} חודשים, בלי קנס.`);
  if (T.exitPenalty > 0) lines.push(`יציאה מיידית עולה ${fmt(T.exitPenalty)}.`);
  lines.push(`אחרי ${CC().breachMonths} תשלומים שלא שולמו ברצף ההסכם מופר.`);
  return { id: c.id, tag: c.tag, kind: c.kind, party: c.party, status: c.status, terms: { ...T }, months: c.months, lines, ...(c.result ? { result: c.result } : {}) };
}
/** Apply a proposal ONCE. → {ok:true, id, start, repeat?} | {ok:false, reason: 'no-contract'|'declined'|'ended'|'cannot-afford'|'arrangement'|'too-many'|'inactive'}. A repeat returns the stored result. */
export function confirm(st, id) {
  const c = own(st, id); if (!c) return { ok: false, reason: 'no-contract' };
  if (c.status === 'declined') return { ok: false, reason: 'declined' };
  if (c.status !== 'proposed') return c.result ? { ...c.result, repeat: true } : { ok: false, reason: 'ended' };
  if (st.status !== 'active') return { ok: false, reason: 'inactive' };
  const T = c.terms, h = st.household;
  if (T.dir === 'pay' && st.arrangement) return { ok: false, reason: 'arrangement' };            // nobody takes on a new obligation inside a debt arrangement
  if (st.contracts.filter((x) => x.status === 'active').length >= CC().maxActive) return { ok: false, reason: 'too-many' };
  if (T.dir === 'pay' && T.upfront > h.cash + Math.max(0, st.overdraft.limit - st.overdraft.balance)) return { ok: false, reason: 'cannot-afford' };
  c.status = 'active'; c.start = st.clock.day; c.end = c.months ? c.start + c.months * MD : null;
  c.result = { ok: true, id: c.id, start: c.start };
  const K = (line) => 'm' + st.month + ':ctr:' + c.id + ':0:' + line, who = partyName(st, c.party), memo = `${KIND_NAME[c.kind]} — ${who}`;
  if (T.upfront > 0) {
    if (T.dir === 'pay') pay(st, K('upfront'), 'contract-upfront', memo + ' — תשלום מראש', acct(c, 'X'), T.upfront);
    else { post(st, K('upfront'), 'contract-upfront', memo + ' — מקדמה', [['A:cash', T.upfront], [acct(c, 'I'), -T.upfront]]); h.cash += T.upfront; }
    hist(st, c, 'upfront', T.dir === 'pay' ? -T.upfront : T.upfront);
  }
  hist(st, c, 'start', 0);
  scheduleNext(st, c);
  if (c.end != null) schedule(st, { id: 'ctr:' + c.id + ':end', due: c.end, kind: ITEM.end, data: { id: c.id, reason: 'expiry', label: memo + ' — סוף ההסכם' } });
  note(st, 'contract-open', c.kind);
  return { ...c.result };
}
/** The player turns a proposal down (nothing was charged). */
export function decline(st, id) { const c = own(st, id); if (!c) return { ok: false, reason: 'no-contract' }; if (c.status === 'declined') return { ok: true, repeat: true }; if (c.status !== 'proposed') return { ok: false, reason: 'started' }; c.status = 'declined'; return { ok: true }; }

// ---------------------------------------------------------------- the months
function scheduleNext(st, c) {
  const k = c.k + 1;
  if (c.status !== 'active' || c.terms.monthly <= 0 || (c.end != null && due(c, k) > c.end)) return;
  schedule(st, { id: 'ctr:' + c.id + ':' + k, due: Math.max(due(c, k), st.clock.day), kind: ITEM.month, data: { id: c.id, k, label: KIND_NAME[c.kind] + ' — ' + partyName(st, c.party) } }, { late: true });
}
/** Charge instalment k (the ledger, once). */
function charge(st, c, k) {
  const T = c.terms, K = (line) => 'm' + st.month + ':ctr:' + c.id + ':' + k + ':' + line, memo = `${KIND_NAME[c.kind]} — ${partyName(st, c.party)} — חודש ${k}`;
  c.k = k;
  if (T.monthly <= 0) return;
  if (T.dir === 'receive') { post(st, K('receive'), 'contract', memo, [['A:cash', T.monthly], [acct(c, 'I'), -T.monthly]]); st.household.cash += T.monthly; c.missed = 0; hist(st, c, 'receive', T.monthly); return; }
  const r = pay(st, K('pay'), 'contract', memo, acct(c, 'X'), T.monthly);
  if (r.unpaid > 0) { c.missed += 1; hist(st, c, 'missed', -r.unpaid); note(st, 'contract-missed', c.id); } else { c.missed = 0; hist(st, c, 'pay', -T.monthly); }
}
/** Every instalment that fell due on or before `day` and was not charged yet, in order, once each; a breach or the end of the term stops it. */
function catchUp(st, c, day) {
  while (c.status === 'active' && c.terms.monthly > 0 && due(c, c.k + 1) <= day && (c.end == null || due(c, c.k + 1) <= c.end)) {
    charge(st, c, c.k + 1);
    if (c.terms.dir === 'pay' && c.missed >= CC().breachMonths) { finish(st, c, 'breach'); return; }
  }
}
/** THE CLOCK ITEM of the module — all contracts up to `day` (idempotent: an instalment that was charged is never charged again). */
export function monthly(st, day = st.clock.day) {
  if (!Array.isArray(st.contracts)) return 0;
  let n = 0;
  for (const c of st.contracts) if (c.status === 'active') { const k0 = c.k; catchUp(st, c, day); n += c.k - k0; if (c.status === 'active') scheduleNext(st, c); }
  return n;
}
const onMonth = (st, it) => {
  const c = own(st, it.data.id); if (!c || c.status !== 'active') return { text: null };
  const k0 = c.k; catchUp(st, c, it.due); if (c.status === 'active') scheduleNext(st, c);
  const done = c.k > k0 ? `${KIND_NAME[c.kind]} — ${partyName(st, c.party)}: ${c.terms.dir === 'pay' ? 'שולם' : 'התקבל'} ${fmt(c.terms.monthly)}` : null;
  return { text: c.status === 'breached' ? `${KIND_NAME[c.kind]} — ${partyName(st, c.party)}: ההסכם הופר` : done };
};
const onEnd = (st, it) => {
  const c = own(st, it.data.id); if (!c || c.status !== 'active') return { text: null };
  const reason = it.data.reason === 'notice' && c.ending ? c.ending.reason : it.data.reason || 'expiry';
  finish(st, c, reason, { notice: it.data.reason === 'notice' });
  return { text: `${KIND_NAME[c.kind]} — ${partyName(st, c.party)}: ${END_REASON[reason] || END_REASON.expiry}` };
};
/** The clock handlers to merge into the game's HANDLERS (game.js). */
export const handlers = Object.freeze({ [ITEM.month]: onMonth, [ITEM.end]: onEnd });

// ---------------------------------------------------------------- the end
function finish(st, c, reason, { notice = false } = {}) {
  catchUp(st, c, st.clock.day);
  if (c.status !== 'active') return;
  const T = c.terms, day = st.clock.day, K = (line) => 'm' + st.month + ':ctr:' + c.id + ':' + c.k + ':' + line, memo = `${KIND_NAME[c.kind]} — ${partyName(st, c.party)}`;
  // what leaving or breaking costs: the exit penalty (not after notice, not when the other side or the asset ended it, not at the end of the term)…
  if ((reason === 'exit' && !notice) || reason === 'breach') { if (T.exitPenalty > 0) { pay(st, K('penalty'), 'contract-penalty', memo + ' — קנס יציאה', acct(c, 'X'), T.exitPenalty); hist(st, c, 'penalty', -T.exitPenalty); } }
  // …and an advance that was received for a term that is not served is paid back in proportion to what is left of it
  if ((reason === 'exit' || reason === 'breach') && T.dir === 'receive' && T.upfront > 0) {
    const total = c.months ? c.months : 0, left = total ? Math.max(0, total - c.k) : 0, back = total ? Math.floor(T.upfront * left / total) : T.upfront;
    if (back > 0) { pay(st, K('claw'), 'contract-penalty', memo + ' — החזר מקדמה', acct(c, 'X'), back); hist(st, c, 'claw', -back); }
  }
  if (c.kind === 'partnership' && c.pt) settlePartnership(st, c, reason);        // chapter 4: the buy-out is settled before the contract closes
  c.status = reason === 'breach' ? 'breached' : 'ended'; c.ending = null; c.end = c.end == null ? day : Math.min(c.end, day);
  hist(st, c, 'end:' + reason, 0);
  for (const id of ['ctr:' + c.id + ':' + (c.k + 1), 'ctr:' + c.id + ':end', 'ctr:' + c.id + ':fin']) cancel(st, id);
  note(st, 'contract-end', reason);
}
/**
 * The player (or the other side) ends an active contract. reason: 'exit' (the player) · 'party' · 'mutual' · 'asset' · 'expiry'.
 * `exit` with a notice period serves the notice (instalments go on, no penalty) unless opts.immediate; a second `exit` while serving is a repeat.
 * → {ok:true, ended?, ending?: {at}, repeat?} | {ok:false, reason: 'no-contract'|'not-active'|'bad-reason'}
 */
export function end(st, id, reason = 'exit', opts = {}) {
  const c = own(st, id); if (!c) return { ok: false, reason: 'no-contract' };
  if (!['exit', 'party', 'mutual', 'asset', 'expiry'].includes(reason)) return { ok: false, reason: 'bad-reason' };
  if (c.status !== 'active') return c.status === 'ended' || c.status === 'breached' ? { ok: false, reason: 'not-active', status: c.status } : { ok: false, reason: 'not-active' };
  if (c.ending && reason === 'exit' && !opts.immediate) return { ok: true, repeat: true, ending: { at: c.ending.at } };
  if (reason === 'exit' && c.terms.noticeMonths > 0 && !opts.immediate) {
    const at = st.clock.day + c.terms.noticeMonths * MD;
    if (c.end != null && c.end <= at) return { ok: true, ending: { at: c.end }, note: 'term-ends-first' };
    c.ending = { at, reason: 'exit' }; hist(st, c, 'notice', 0);
    schedule(st, { id: 'ctr:' + c.id + ':fin', due: at, kind: ITEM.end, data: { id: c.id, reason: 'notice', label: `${KIND_NAME[c.kind]} — ${partyName(st, c.party)} — סוף ההודעה מראש` } });
    return { ok: true, ending: { at } };
  }
  finish(st, c, reason, { notice: false });
  return { ok: true, ended: true, status: c.status };
}
/** The asset a contract was about is gone (sold, forced sale, closed): its contracts end without a penalty. → how many. */
export function endForAsset(st, assetId) {
  if (!Array.isArray(st.contracts)) return 0;
  let n = 0; for (const c of st.contracts) if (c.status === 'active' && c.asset === assetId) { finish(st, c, 'asset'); n++; }
  return n;
}

// ---------------------------------------------------------------- what the screens read
/** What the player owes (pay) and is owed (receive) every month by contracts that run — for the household's outgo. */
export const owedMonthly = (st) => (Array.isArray(st.contracts) ? st.contracts.reduce((s, c) => s + (c.status === 'active' && c.terms.dir === 'pay' ? c.terms.monthly : 0), 0) : 0);
export const receivedMonthly = (st) => (Array.isArray(st.contracts) ? st.contracts.reduce((s, c) => s + (c.status === 'active' && c.terms.dir === 'receive' ? c.terms.monthly : 0), 0) : 0);
/**
 * The obligations list of the status screen. Read only. → {rows: [{id, kind, name, party, who, dir, monthly, upfront, status, statusName, nextDay, ending, endsAt, missed, text}], owed, received, proposals}
 * `text` is Hebrew with the player's form tokens resolved by the caller (lang.render).
 */
export function view(st) {
  const rows = [], list = Array.isArray(st.contracts) ? st.contracts : [];
  for (const c of list) {
    if (c.status !== 'active') continue;
    const T = c.terms, who = partyName(st, c.party), nextDay = T.monthly > 0 && (c.end == null || due(c, c.k + 1) <= c.end) ? due(c, c.k + 1) : null;
    const parts = [`${KIND_NAME[c.kind]} עם ${who}`, T.monthly > 0 ? `${fmt(T.monthly)} בחודש ${T.dir === 'pay' ? '{g:שאתה משלם|שאת משלמת|שמשולם}' : 'שמתקבל'}` : null, c.ending ? 'ההודעה מראש כבר נמסרה' : null, c.missed > 0 ? `${c.missed} תשלומים שלא שולמו` : null].filter(Boolean);
    rows.push({ id: c.id, kind: c.kind, name: KIND_NAME[c.kind], party: c.party, who, dir: T.dir, monthly: T.monthly, upfront: T.upfront, status: c.status, statusName: STATUS_NAME[c.status], nextDay, ending: !!c.ending, endsAt: c.ending ? c.ending.at : c.end, missed: c.missed, text: parts.join(' · ') });
  }
  return { rows, owed: owedMonthly(st), received: receivedMonthly(st), proposals: list.filter((c) => c.status === 'proposed').length };
}
