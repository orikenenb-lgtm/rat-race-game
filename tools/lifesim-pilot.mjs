// מסלול חיים — scripted players for the board game (tests, the text driver, the shop outcome table).
// A pilot is a pure function of the saved state: pilot(state) → the next action for game.dispatch(), or null to stop.
// It reads only what a player sees: boardView / sceneView (action states, known numbers, odds) — never state.scenes hidden
// fields, never the random streams. Because it keeps no memory of its own, a game can be saved and loaded between any two
// actions and the pilot goes on exactly as if nothing happened.
import * as L from '../js/lifesim/index.js';

const G = L.game;
/** A Map-backed stand-in for localStorage. */
export function mem() { const m = new Map(); return { _m: m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } }; }
/** Test capital: money put into a life at the opening THROUGH THE LEDGER (opening equity), so the books still balance. */
export function capital(st, amount) {
  L.ledger.post(st, 'm' + st.month + ':test-capital:' + st.ledger.seq, 'opening', 'הון לבדיקה', [['A:cash', amount], ['Q:opening', -amount]]);
  st.household.cash += amount; st.goals.openNetWorth += amount; return st;
}
const STEP = { rolling: 'rollDone', moving: 'moveDone', landing: 'land', returning: 'returned', 'scene-loading': 'sceneReady', applying: 'apply' };
const QUESTIONS = { careful: ['finance', 'reason', 'lease', 'equip', 'area', 'debt', 'revenue'], naive: ['finance'], haggler: ['finance'], decliner: [] };
const CHECKS = { careful: ['look', 'watch', 'books', 'lease', 'tech'], naive: [], haggler: ['look'], decliner: [] };
const avail = (v, id) => { const a = v.actions.find((x) => x.id === id); return a && a.state === 'available' ? a : null; };

/** What a style does inside the shop scene, from the scene view alone. → an action */
export function shopMove(v, style) {
  const n = v.numbers, has = (id) => !!avail(v, id);
  if (v.status !== 'open') return { type: 'leave' };
  if (style === 'decliner') return { type: 'leave' };
  if (QUESTIONS[style].some((q) => !n.asked.includes(q)) && has('talk')) return { type: 'talk' };
  for (const what of CHECKS[style]) if (has('inspect-' + what)) return { type: 'propose', kind: 'inspect', args: { what } };
  const profit = n.checkedProfit != null ? n.checkedProfit : n.statedProfit;
  if (style === 'careful' && profit <= 0) return { type: 'propose', kind: 'decline' };
  if (style !== 'naive' && n.offers < 3 && !n.agreed && !n.final) {
    // the lowest ready-made offer that still has at least an even chance; the haggler takes any chance above a fifth
    const want = style === 'haggler' ? 2000 : 5000;
    const o = v.actions.filter((a) => a.type === 'offer' && a.state === 'available' && !a.insult && a.oddsBp >= want).sort((a, b) => a.args.amount - b.args.amount)[0];   // never an insulting offer: its risk is stated
    if (o && o.oddsBp < 10000) return { type: 'propose', kind: 'offer', args: o.args };
  }
  if (style === 'careful') {
    const oneOff = n.repair || 0;                             // a checked supplier debt is closed by the owner before the handover
    if (n.price + oneOff > profit * 24) return { type: 'propose', kind: 'decline' };      // the price does not come back in two years
  }
  if (has('buy-cash')) return { type: 'propose', kind: 'buy', args: { pay: 'cash' } };
  if (has('buy-seller')) return { type: 'propose', kind: 'buy', args: { pay: 'seller' } };
  return { type: 'propose', kind: 'decline' };
}
/**
 * pilot(state) for a style: 'careful' asks, checks everything, bargains at even odds, buys only what pays back in two years ·
 * 'naive' asks about instalments and buys at the asking price · 'haggler' looks, bargains hard, buys · 'decliner' always walks out.
 * opts: {turns: stop after this many board turns (default 40), policy: (state) → monthly choice to keep in state.plan,
 *        stopAfterScene: stop on the board once a shop offer is closed}
 */
export function makePilot(style = 'careful', { turns = 40, policy = null, stopAfterScene = false } = {}) {
  return function pilot(st) {
    const s = st.flow.state;
    if (STEP[s]) return { type: STEP[s] };
    if (s === 'confirm') return { type: 'confirm', id: st.flow.cur.pending.id };
    if (s === 'board-ready') {
      if (st.status !== 'active' || st.board.turn >= turns) return null;
      if (stopAfterScene && st.scenes.n > 0 && !st.scenes.open) return null;
      if (policy) { const want = policy(st), have = JSON.stringify(st.plan); const merged = { ...st.plan, ...want }; if (JSON.stringify(merged) !== have) return { type: 'plan', choice: want }; }
      return { type: 'roll' };
    }
    const v = G.sceneView(st);
    if (s === 'dialogue') { const q = QUESTIONS[style].find((x) => !v.numbers.asked.includes(x)); return q ? { type: 'ask', q } : { type: 'closeDialogue' }; }
    return shopMove(v, style);                                   // scene-active
  };
}
/** Play until the pilot stops. onStep(result, action) after every dispatch. → number of actions. Throws on a refused action. */
export function play(st, pilot, { hooks, onStep, max = 100000 } = {}) {
  let n = 0;
  for (; n < max; n++) {
    const a = pilot(st); if (!a) break;
    const r = G.dispatch(st, a, { hooks });
    if (!r.ok) throw new Error('pilot: ' + JSON.stringify(a) + ' refused in ' + r.state + ' — ' + r.reason + (r.error ? ' / ' + r.error : '') + (r.text ? ' / ' + r.text : ''));
    if (onStep) onStep(r, a);
  }
  return n;
}
/** A life standing inside a fresh shop scene (scene-active), reached through the real flow: for scene tests. */
export function inShop(seed, { bg = 'middle', cash = 0 } = {}) {
  const st = L.generateOpening(seed, { bg }); if (cash > 0) capital(st, cash);
  const c = st.flow, id = 't1';
  st.flow = { state: 'landing', cur: { id, kind: 'turn', dice: [3, 4], steps: 7, from: 0, to: 7, lap: false, type: 'shop', level: 'B', detail: 0, timed: false, moved: false, applied: null, time: null, scene: null, dialogue: false, pending: null, last: null } };
  for (const type of ['land', 'sceneReady']) { const r = G.dispatch(st, { type }); if (!r.ok) throw new Error('inShop: ' + type + ' ' + r.reason + ' ' + (r.error || '')); }
  return st;
}
/** The steady job-seeker's monthly plan, in the shape state.plan wants (only what changed is sent). */
export function steadyPlan(st) {
  const c = L.POLICIES.steady(st), out = {};
  if (c.apply) out.apply = c.apply;
  if (c.lifestyle && c.lifestyle !== st.household.lifestyle) out.lifestyle = c.lifestyle;
  const side = L.business.activeBusiness(st) ? 1 : 0, tp = st.time.plan;
  if (tp.people !== 1 || tp.side !== side) out.plan = { extra: 0, study: 0, side, people: 1 };
  return out;
}
