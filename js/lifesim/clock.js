// מסלול חיים — THE central game clock (brief v2 §14). Pure: state in, state mutated; no DOM, no wall clock, no Math.random.
//
// Unit: one DAY (state.clock.day, an integer that only grows). Calendar: content/calendar.js — 30-day months, 12-month years.
// Five things the brief keeps apart, and where each lives:
//   steps on the board      state.board.pos            — never converted to days (board.js)
//   duration of an activity a number of days named by the action itself (a board turn, an inspection) → advance(st, days)
//   day and date            state.clock.day → dateOf() — the only "now" of the game
//   pay and bills cycles    the month cycle of sim/month.js: opens on pay day (the 1st), closes on bills day (the 10th);
//                           derived from state.month / state.cycle, so it cannot be scheduled twice or forgotten
//   future payments, deadlines, events   state.clock.items — one-off scheduled items {id, due, kind, data}
//
// advance(st, days, env) walks from today to today + days and processes EVERYTHING that falls due on the way, strictly in
// date order (same day: the month cycle first, then items in the order they were scheduled), each exactly once:
//   • a month-cycle half is identified by state.month + state.cycle — once it ran, the state itself says so;
//   • an item leaves the queue and its id enters state.clock.done BEFORE its handler runs; an id that is queued or done can
//     never be scheduled again (schedule() answers 'duplicate').
// So a jump of 3 days and a jump of 75 days meet the same charges, deadlines and events on the same dates
// (tests/lifesim_clock.test.mjs: any split of a period gives the same state as one jump).
// A handler that is missing is an error, never a silent skip. advance() is not atomic by itself: flow.js (and step-style
// callers) run it on a copy and commit the result.
import { CAL } from './content/calendar.js';
import { fmt } from './money.js';
import { tickOpen, tickClose } from './sim/month.js';

const MD = CAL.monthDays, isInt = Number.isSafeInteger;
const ID_RE = /^[a-z0-9][a-z0-9:._-]*$/;
export const SIGNALS_KEEP = 80;

/** day → {day, year ≥ 1, month 1–12, dom 1–30}. */
export const dateOf = (day) => { const mi = Math.floor(day / MD); return { day, year: Math.floor(mi / CAL.yearMonths) + 1, month: (mi % CAL.yearMonths) + 1, dom: (day % MD) + 1 }; };
export const dayOf = ({ year = 1, month = 1, dom = 1 }) => ((year - 1) * CAL.yearMonths + (month - 1)) * MD + (dom - 1);
/** "12.3, שנה 1" — day.month of the game calendar (30-day months; not a real calendar, so no month names). */
export const dateText = (day) => { const d = dateOf(day); return `${d.dom}.${d.month}, שנה ${d.year}`; };
export const today = (st) => st.clock.day;

/** The next half of the month cycle and its day (null when the life has ended). */
export function cycleNext(st) {
  if (st.status !== 'active') return null;
  return st.cycle ? { id: 'cyc:' + st.month + ':close', kind: 'bills', due: st.month * MD + CAL.billsDom - 1 }
    : { id: 'cyc:' + (st.month + 1) + ':open', kind: 'payday', due: (st.month + 1) * MD + CAL.payDom - 1 };
}

/**
 * Schedule a one-off item. → {ok:true, item} | {ok:false, reason:'bad-id'|'bad-due'|'past'|'bad-kind'|'duplicate'}
 * `id` is unique for the whole life: while it is queued and for ever after it ran (state.clock.done is never pruned); `due` is a day ≥ today; `data` must be plain JSON.
 */
export function schedule(st, { id, due, kind, data = null }, { late = false } = {}) {
  const c = st.clock;
  if (typeof id !== 'string' || !ID_RE.test(id) || id.startsWith('cyc:')) return { ok: false, reason: 'bad-id' };
  if (!isInt(due)) return { ok: false, reason: 'bad-due' };
  if (due < c.day && !late) return { ok: false, reason: 'past' };        // `late`: a handler that is itself running late chains its successor
  if (typeof kind !== 'string' || !kind) return { ok: false, reason: 'bad-kind' };
  if (c.done[id] != null || c.items.some((x) => x.id === id)) return { ok: false, reason: 'duplicate' };
  const item = { id, due, kind, data, n: ++c.seq };
  let i = c.items.length; while (i > 0 && c.items[i - 1].due > due) i--;
  c.items.splice(i, 0, item);
  return { ok: true, item };
}
/** Remove a queued item (a deal that closed takes its deadline with it). → true when it was queued. */
export function cancel(st, id) { const c = st.clock, i = c.items.findIndex((x) => x.id === id); if (i < 0) return false; c.items.splice(i, 1); return true; }
export const isQueued = (st, id) => st.clock.items.some((x) => x.id === id);
export const isDone = (st, id) => st.clock.done[id] != null;

const KIND_LABEL = { payday: 'יום משכורת', bills: 'יום חיובים' };
/**
 * What `days` more days will meet — for "this takes N days" before a significant action (brief v2 §14). Changes nothing.
 * → {from, to, days, fromText, toText, due:[{id, kind, day, text}]}  (items a handler would schedule on the way are not known yet)
 */
export function preview(st, days) {
  const from = st.clock.day, to = from + days, due = [];
  if (st.status === 'active') {
    let m = st.month, open = !!st.cycle;
    for (let g = 0; g < 64; g++) {
      const d = open ? m * MD + CAL.billsDom - 1 : (m + 1) * MD + CAL.payDom - 1; if (d > to) break;
      if (open) { due.push({ id: 'cyc:' + m + ':close', kind: 'bills', day: d, text: KIND_LABEL.bills }); open = false; }
      else { m += 1; due.push({ id: 'cyc:' + m + ':open', kind: 'payday', day: d, text: KIND_LABEL.payday }); open = true; }
    }
  }
  for (const it of st.clock.items) if (it.due <= to) due.push({ id: it.id, kind: it.kind, day: Math.max(it.due, from), text: (it.data && it.data.label) || it.kind });
  due.sort((a, b) => a.day - b.day);
  return { from, to, days, fromText: dateText(from), toText: dateText(to), due };
}

/** A neutral descriptor for the story engine (docs/life-sim/CONTRACT-story.md §7). An id is recorded once. → true when added. */
export function signal(st, id, type, data = null) {
  if (st.signals.some((s) => s.id === id)) return false;
  st.signals.push({ id, day: st.clock.day, type, data });
  if (st.signals.length > SIGNALS_KEEP) st.signals.splice(0, st.signals.length - SIGNALS_KEEP);
  return true;
}
/** Handlers every game has. kind 'signal': data = {id, type, data, label}. */
export const BUILTIN = Object.freeze({
  signal: (st, it) => { signal(st, it.data.id || it.id, it.data.type, it.data.data == null ? null : it.data.data); return { text: it.data.label || null }; },
});

const ONCE_OPEN = ['lifestyle', 'apply', 'quit', 'hours', 'plan', 'drop', 'event', 'move'], ONCE_CLOSE = ['borrow', 'repay'];
/**
 * Let `days` days pass. env = { handlers: {kind: (st, item, env) → {text?, ...}}, hooks: {story} }.
 * → {ok:true, from, to, days, ended, processed:[{id, kind, day, late, cash, unpaid, text}]} | {ok:false, reason:'ended'}
 * The month cycle reads the standing plan state.plan; what is a one-time request in it (an application, a loan, an answer to
 * a story card, a new time plan…) is removed once the half that uses it has run — so it can never be applied twice.
 */
export function advance(st, days, env = {}) {
  if (!Number.isInteger(days) || days < 0 || days > CAL.maxAdvance) throw new Error('clock: days must be an integer 0…' + CAL.maxAdvance + ' — ' + days);
  if (st.status !== 'active') return { ok: false, reason: 'ended' };
  const c = st.clock, from = c.day, to = from + days, processed = [];
  const handlers = { ...BUILTIN, ...(env.handlers || {}) };
  for (let guard = 0; ; guard++) {
    if (guard > 20000) throw new Error('clock: runaway schedule');
    if (st.status !== 'active') break;
    const cyc = cycleNext(st), it = c.items[0] || null;
    const useCycle = cyc && cyc.due <= to && (!it || cyc.due <= it.due);
    if (!useCycle && !(it && it.due <= to)) break;
    const h = st.household, cash0 = h.cash, unpaid0 = st.arrears.balance;
    let row;
    if (useCycle) {
      c.day = Math.max(c.day, cyc.due);
      if (cyc.kind === 'payday') { tickOpen(st, st.plan, env.hooks || {}); for (const k of ONCE_OPEN) delete st.plan[k]; }
      else { tickClose(st, st.plan); for (const k of ONCE_CLOSE) delete st.plan[k]; }
      row = { id: cyc.id, kind: cyc.kind, day: c.day, late: false, month: st.month };
    } else {
      const fn = handlers[it.kind];
      if (typeof fn !== 'function') throw new Error('clock: no handler for kind "' + it.kind + '" (item ' + it.id + ')');
      c.items.shift(); c.done[it.id] = Math.max(c.day, it.due);
      const late = it.due < from; c.day = Math.max(c.day, it.due);
      const res = fn(st, it, env) || {};
      row = { id: it.id, kind: it.kind, day: c.day, late, ...(res.text ? { text: res.text } : {}), ...(res.data ? { data: res.data } : {}) };
    }
    row.cash = h.cash - cash0; row.unpaid = st.arrears.balance - unpaid0;
    processed.push(row);
  }
  const ended = st.status !== 'active';
  if (!ended) c.day = to;
  const out = { ok: true, from, to: c.day, days: c.day - from, ended, processed };
  c.last = { from, to: c.day, rows: processed.slice(-24).map((r) => ({ id: r.id, kind: r.kind, day: r.day, cash: r.cash, unpaid: r.unpaid, ...(r.text ? { text: r.text } : {}) })) };
  return out;
}
export const advanceTo = (st, day, env) => advance(st, Math.max(0, day - st.clock.day), env);

/** The summary of an advance() in Hebrew lines (brief v2 §14: "הצג סיכום ברור"). Accepts the result or state.clock.last. */
export function describe(sum) {
  if (!sum) return [];
  const rows = sum.processed || sum.rows || [], out = [];
  const n = sum.to - sum.from;
  out.push(n === 0 ? `היום: ${dateText(sum.to)}` : `עברו ${n === 1 ? 'יום אחד' : n + ' ימים'} — היום ${dateText(sum.to)}`);
  for (const r of rows) {
    const d = dateOf(r.day), when = `${d.dom}.${d.month}`;
    const money = r.cash ? ` (${r.cash > 0 ? '+' : ''}${fmt(r.cash)} בחשבון)` : '';
    const unpaid = r.unpaid > 0 ? ` · לא שולמו ${fmt(r.unpaid)}` : '';
    out.push(`${when} · ${r.text || KIND_LABEL[r.kind] || r.kind}${money}${unpaid}`);
  }
  return out;
}
