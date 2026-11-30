// מסלול חיים — helpers shared by the schema-5 suites (study, property, invest, chapters, globe). Pure Node.
import * as L from '../../js/lifesim/index.js';
import { mem } from '../../tools/lifesim-pilot.mjs';

export { L, mem };
export const { game: G, storage: ST, ledger: LG, clock: C, money: M, CAL } = L;
export const clone = (x) => JSON.parse(JSON.stringify(x)), J = (x) => JSON.stringify(x);
export function harness() {
  let pass = 0, fail = 0;
  const ok = (c, msg) => { if (c) { pass++; if (process.env.VERBOSE) console.log('PASS ' + msg); } else { fail++; console.log('FAIL ' + msg); } };      // VERBOSE=1 prints every line
  const eq = (a, b, msg) => { const x = J(a), y = J(b); ok(x === y, msg + (x === y ? '' : `\n     got      ${String(x).slice(0, 500)}\n     expected ${String(y).slice(0, 500)}`)); };
  const done = () => { console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); };
  return { ok, eq, done };
}
/** Every entry held in detail sums to zero, and the state is healthy. → list of problems */
export function sick(st) {
  const p = L.problems(st).slice();
  for (const e of st.ledger.entries) { let s = 0; for (const [, a] of e.lines) s += a; if (s !== 0) { p.push('entry ' + e.key + ' does not balance'); break; } }
  return p;
}
/** One month of board time: the plan is left in state.plan, the clock runs 30 days with every handler, no story hook. */
export function month(st, plan = null, n = 1) { for (let i = 0; i < n; i++) { if (plan) Object.assign(st.plan, typeof plan === 'function' ? plan(st) : clone(plan)); G.advance(st, CAL.monthDays, { hooks: {} }); } return st; }
/** month() leaves the clock on a pay day (the month is open). This passes the bills day of the open month. */
export const afterBills = (st) => { G.advance(st, 10, { hooks: {} }); return st; };
/** The steady plan with people-time, as state.plan wants it (only what changed). */
export function steady(st, extra = {}) {
  const c = L.POLICIES.steady(st), out = {};
  if (c.apply) out.apply = c.apply; if (c.lifestyle && c.lifestyle !== st.household.lifestyle) out.lifestyle = c.lifestyle;
  const want = { extra: 0, study: 0, side: L.business.activeBusiness(st) ? 1 : 0, people: 1, ...(extra.plan || {}) };
  if (J(want) !== J(st.time.plan)) out.plan = want;
  return out;
}
/** A life with a job that has been held for `months` months (played with the steady plan). */
export function employed(seed, { bg = 'middle', months = 6, cash = 0 } = {}) {
  const st = L.generateOpening(seed, { bg });
  if (cash > 0) give(st, cash);
  for (let i = 0; i < 40 && !(st.job && st.month - st.job.since >= months); i++) month(st, steady);
  return st;
}
/** Test capital: an explicit, balanced gift (I:other) — never a silent edit of the cash. */
export function give(st, amount) { LG.post(st, 'm' + st.month + ':test:gift:' + (st.ledger.seq + 1), 'test', 'test capital', [['A:cash', amount], ['I:other', -amount]]); st.household.cash += amount; return st; }
/** Put the pawn on a square and land there through the real flow. */
export function land(st, pos) {
  const type = L.BOARD.ring[pos];
  st.flow = { state: 'landing', cur: { id: 't' + (st.board.turn + 1), kind: 'turn', dice: [1, 1], steps: 2, from: st.board.pos, to: pos, lap: false, type, level: L.BOARD.types[type].level, detail: 0, timed: false, moved: false, applied: null, time: null, scene: null, dialogue: false, pending: null, last: null } };
  const r = G.dispatch(st, { type: 'land' }, { hooks: {} }); if (!r.ok) throw new Error('land: ' + r.reason + ' ' + (r.error || ''));
  if (st.flow.state === 'scene-loading') G.dispatch(st, { type: 'useLite' });
  return r;
}
export const send = (st, type, more = {}) => G.dispatch(st, { type, ...more }, { hooks: {} });
/** propose (+ confirm) + apply. → the apply result, or the refused proposal. */
export function decide(st, kind, args = {}) {
  const p = send(st, 'propose', { kind, args }); if (!p.ok) return p;
  if (st.flow.state === 'confirm') { const c = send(st, 'confirm', { id: p.proposal.id }); if (!c.ok) throw new Error('confirm ' + c.reason); }
  const a = send(st, 'apply'); if (!a.ok) throw new Error('apply ' + a.reason + ' ' + (a.error || '')); return { ...a, proposal: p.proposal };
}
export const reload = (st) => { const s = mem(); if (!ST.save(s, 'a', st).ok) throw new Error('save'); const r = ST.load(s, 'a'); if (!r.ok) throw new Error('load ' + r.reason + ' ' + J(r.problems)); G.resume(r.state, { hooks: {} }); return r.state; };
export const POS = Object.fromEntries(['college', 'bank', 'realty', 'career', 'shop'].map((t) => [t, L.BOARD.ring.indexOf(t)]));
/** Ledger total of an account prefix over the whole life (balances). */
export const bal = (st, prefix) => LG.sumPrefix(st, prefix);
/** Open chapters up to n for a test that needs a later chapter without playing years (the same fields openChapter writes). */
export function forceChapter(st, n) {
  const w = st.world;
  if (st.goals.completedMonth == null) st.goals.completedMonth = st.month;
  for (let k = 2; k <= n; k++) if (w.opened[k] == null) { if (k > 2 && w.goals[k - 1]) w.goals[k - 1].completed = st.month; w.chapter = k; w.opened[k] = st.month; w.goals[k] = { done: {}, lost: {}, c: { second: 0, abroad: 0, sources: 0, lead: 0, clean: 0, biz: 0 }, base: { nw: L.netWorth(st), m: st.month }, completed: null }; const c = L.chapters.chapterOf(k).country; if (!w.countries.includes(c)) w.countries.push(c); }
  return st;
}
