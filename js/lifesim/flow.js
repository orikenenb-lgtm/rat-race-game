// מסלול חיים — THE FLOW STATE MACHINE (brief v2 §15): board → life scene → board. Pure; no DOM, no timers.
//
//   board-ready ─roll→ rolling ─rollDone→ moving ─moveDone→ landing ─land→ ┬ (level A square) ───────────────→ returning ─returned→ board-ready
//        │                 └────────skip──────────┘                         └ scene-loading ─sceneReady / useLite→ scene-active
//        ├─revisit→ scene-loading                                             scene-active ─talk→ dialogue ─closeDialogue→ scene-active
//        └─propose→ confirm (a board-level decision)                          scene-active ─propose→ confirm ─confirm→ applying ─apply→ scene-active | returning
//                                                                             scene-active / dialogue / scene-loading ─leave→ returning
//
// Rules the machine enforces (each has a test in tests/lifesim_flow.test.mjs):
//   • One action at a time, and only the actions of the current state: a second `roll` while the dice are rolling, a `buy`
//     during a transition, an `apply` with nothing confirmed — all answer {ok:false, reason:'not-allowed'} and change nothing.
//   • The outcome of a roll (dice, square, the detail of a short square) is drawn and stored when `roll` is accepted, before
//     any animation. A reload in the middle of the animation finds the same turn.
//   • Every decision has a unique id. `confirm` must name the id that was proposed; `apply` runs it through the engine
//     exactly once (the scene keeps the ids it applied; the clock keeps the ids it processed; a turn keeps what it applied).
//   • Money, time and ownership change only inside the engine calls made here (board.applyShort, scene.apply, clock.advance)
//     — never in a view. A view sends actions; it cannot write the state.
//   • dispatch() is atomic: it works on a copy and commits only a completed transition. An error inside the engine leaves
//     the state exactly as it was and answers {ok:false, reason:'failed'}.
//   • There is no state in which leaving loses a decision: before `confirm` nothing was decided; after it the state is
//     'applying', where the only move is to finish applying (resume() does it after a reload).
//   • Every state is a safe save point. The caller saves after every {ok:true}. resume() brings a loaded state to the
//     nearest state that needs no animation and no half-open sheet, with the same outcome.
import { FLOW_STATES } from './state.js';
import { CAL } from './content/calendar.js';
import * as clock from './clock.js';
import * as board from './board.js';
import { fmt as fmtMoney } from './money.js';
import { checkProposal } from './scenes/contract.js';
import { markOwn } from './sim/goals.js';
import { rulesOf } from './content/economy.js';

export const STATES = FLOW_STATES;
/** state → the action types it accepts (the single source for allowed(), the tests and the documentation). */
export const ACTIONS = Object.freeze({
  'board-ready': ['roll', 'plan', 'revisit', 'propose'],
  rolling: ['rollDone', 'skip'],
  moving: ['moveDone', 'skip'],
  landing: ['land'],
  'scene-loading': ['sceneReady', 'sceneFailed', 'useLite', 'leave'],
  'scene-active': ['talk', 'propose', 'leave'],
  dialogue: ['ask', 'closeDialogue', 'leave'],
  confirm: ['confirm', 'cancel'],
  applying: ['apply'],
  returning: ['returned'],
});
const PLAN_KEYS = ['lifestyle', 'apply', 'quit', 'hours', 'plan', 'drop', 'event', 'move', 'borrow', 'repay'];
const clone = (x) => JSON.parse(JSON.stringify(x));
/** A lookup that never answers with something inherited ('__proto__', 'constructor', 'toString' are not kinds). */
const own = (obj, key) => (typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : null);
const commit = (st, work) => { for (const k of Object.keys(st)) delete st[k]; Object.assign(st, work); };
const publicTurn = (c) => (c && c.kind === 'turn' ? { id: c.id, dice: c.dice, steps: c.steps, from: c.from, to: c.to, type: c.type, level: c.level, name: board.squareOfTurn(c).name } : null);
const skipText = (n, days, day, cash, stopped) => `דילגתי על ${n === 1 ? 'תור שקט אחד' : n + ' תורות שקטים'} (${days} ימים). היום ${clock.dateText(day)}.` + (cash ? ` בחשבון ${cash > 0 ? '+' : '−'}${fmtMoney(Math.abs(cash))}.` : '') + (stopped === 'decision' ? ' בתור האחרון מחכה לך החלטה.' : stopped === 'event' ? ' התור הבא פוגש יום משכורת, יום חיובים או מועד.' : '');
const timeRows = (sum) => (sum && sum.ok ? { from: sum.from, to: sum.to, days: sum.days, ended: sum.ended, lines: clock.describe(sum) } : null);

/**
 * Build the machine. deps = {
 *   scenes:   {id: a scene logic module (scenes/contract.js)},
 *   handlers: {kind: clock handler} — every kind any scene or system schedules,
 *   boardDecisions: {kind: {propose(st, args) → {ok, proposal} | {ok:false, reason, text}, apply(st, proposal) → {ok, result}}} }
 */
/**
 * rules ≥ 6 — THE QUIET STRETCH. How many whole board turns can be played before something happens: the next pay day, bills day or scheduled
 * item. A turn that would meet one of them is never part of a stretch (it is played by hand, like every turn that asks for something).
 * `block(st)` is the game's own "a decision is waiting" (the story card). → {ok, turns, turnDays, nextDay} | {ok:false, reason, turns}
 */
export function quietStretch(st, block = null) {
  const no = (reason, turns = 0) => ({ ok: false, reason, turns });
  if (!rulesOf(st).v6) return no('rules');
  if (st.status !== 'active') return no('ended');
  if (st.flow.state !== 'board-ready') return no('busy');
  if (board.inFirstTurns(st)) return no('first');
  const why = block ? block(st) : null; if (why) return no(why);
  const nextDay = nextEventDay(st); if (!Number.isFinite(nextDay)) return no('no-event');
  const turns = turnsBeforeEvent(st);
  if (turns < CAL.quietTurns) return no('near', Math.max(0, turns));
  return { ok: true, turns: Math.min(turns, CAL.skipMaxTurns), turnDays: board.turnDaysOf(st), nextDay };
}
/** The day of the next thing the clock will meet: a pay day, a bills day or the first scheduled item (Infinity: nothing). */
const nextEventDay = (st) => { const cyc = clock.cycleNext(st), it = st.clock.items[0] || null; return Math.min(cyc ? cyc.due : Infinity, it ? it.due : Infinity); };
/** Whole turns that end before the next event (turn j ends on day + j·L; clock.advance meets an event whose day is ≤ the end of the turn). */
const turnsBeforeEvent = (st) => Math.floor((nextEventDay(st) - 1 - st.clock.day) / board.turnDaysOf(st));
export function makeFlow({ scenes = {}, handlers = {}, boardDecisions = {}, quietBlock = null } = {}) {
  const pass = (w, days, env) => clock.advance(w, days, { handlers, hooks: env.hooks });
  const sceneOf = (w) => { const s = w.flow.cur && w.flow.cur.scene; if (!s || !own(scenes, s.id)) throw new Error('flow: no scene for this turn'); return scenes[s.id]; };
  const toReturn = (w) => { w.flow.state = 'returning'; };

  const T = {
    'board-ready': {
      roll(w, a) {
        const id = 't' + (w.board.turn + 1);
        if (a.turn != null && a.turn !== id) return { ok: false, reason: 'stale', text: 'התור הזה כבר שוחק.' };
        const turn = board.rollTurn(w);
        w.flow.cur = { id, kind: 'turn', ...turn, timed: false, moved: false, applied: null, time: null, scene: null, dialogue: false, pending: null, last: null };
        w.flow.state = 'rolling';
        return { ok: true, turn: publicTurn(w.flow.cur) };
      },
      /** The standing monthly plan (job application, lifestyle, time blocks, a loan request…): read by the clock on pay day and bills day. */
      plan(w, a) {
        const c = a.choice; if (!c || typeof c !== 'object') return { ok: false, reason: 'bad-plan', text: 'תוכנית לא תקינה.' };
        for (const k of Object.keys(c)) { if (!PLAN_KEYS.includes(k)) return { ok: false, reason: 'bad-plan', text: 'שדה לא מוכר בתוכנית: ' + k }; }
        for (const k of Object.keys(c)) { if (c[k] == null) delete w.plan[k]; else w.plan[k] = clone(c[k]); }
        return { ok: true, plan: clone(w.plan) };
      },
      /** Go back to an open opportunity without rolling. Costs CAL.visitDays. */
      revisit(w, a, env) {
        const inst = w.scenes.open ? w.scenes.list[w.scenes.open] : null;
        if (!inst || inst.status !== 'open' || (a.instance != null && a.instance !== inst.id)) return { ok: false, reason: 'no-open-scene', text: 'אין כרגע הזדמנות פתוחה לחזור אליה.' };
        const scene = own(scenes, inst.scene); if (!scene) throw new Error('flow: unknown scene ' + inst.scene);
        w.board.visits += 1; const id = 'v' + w.board.visits;
        w.flow.cur = { id, kind: 'visit', type: inst.scene, level: scene.level, timed: true, moved: true, applied: null, time: null, scene: null, dialogue: false, pending: null, last: null };
        w.flow.cur.time = timeRows(pass(w, CAL.visitDays, env));
        if (w.status !== 'active') { toReturn(w); return { ok: true, time: w.flow.cur.time }; }
        scene.enter(w, { turnId: id });                             // the visit is counted even if the offer closed on the way
        w.flow.cur.scene = { id: inst.scene, instance: inst.id, lite: false, fails: 0, created: false };
        w.flow.state = 'scene-loading';
        return { ok: true, time: w.flow.cur.time, scene: { id: inst.scene, instance: inst.id } };
      },
      /**
       * rules ≥ 6: "לדלג עד ההחלטה הבאה". Plays the quiet turns that lie before the next event — each one EXACTLY as a hand-played turn
       * (roll, move, land, return: the same three draws, the same square, the same ledger lines) — and stops before a turn that would meet a
       * pay day, a bills day or a scheduled item, or after a turn that asks for something (a choice, a scene). So it is a macro of the
       * ordinary actions, not a second way to move time: N skipped turns and N hand-played turns leave identical states.
       */
      skipQuiet(w, a, env) {
        const q0 = quietStretch(w, quietBlock); if (!q0.ok) return { ok: false, reason: 'not-quiet', text: 'עכשיו אין מה לדלג עליו: משהו קורה בקרוב או מחכה להחלטה.' };
        const d0 = w.clock.day, cash0 = w.household.cash, run = (state, type) => T[state][type](w, {}, env);
        let n = 0, stopped = 'event', lines = [];
        while (n < CAL.skipMaxTurns) {
          if (turnsBeforeEvent(w) < 1) { stopped = 'event'; break; }       // the next turn would meet an event: it is played by hand
          const r = run('board-ready', 'roll'); if (!r.ok) { stopped = 'roll'; break; }
          run('rolling', 'skip'); const l = run('landing', 'land'); n += 1;
          if (w.status !== 'active') { stopped = 'ended'; break; }
          if (l && l.landed && l.landed.text) lines.push(l.landed.text);
          if (w.flow.state === 'returning') { run('returning', 'returned'); continue; }
          stopped = 'decision'; break;                                        // a choice or a scene: the next thing is the player's, as in a hand-played turn
        }
        return { ok: true, skipped: { turns: n, days: w.clock.day - d0, from: d0, to: w.clock.day, cash: w.household.cash - cash0, stopped, lines: lines.slice(-6), text: skipText(n, w.clock.day - d0, w.clock.day, w.household.cash - cash0, stopped) } };
      },
      propose(w, a) {
        const d = own(boardDecisions, a.kind); if (!d) return { ok: false, reason: 'bad-kind', text: 'פעולה לא מוכרת.' };
        const r = d.propose(w, a.args || {}); if (!r.ok) return r;
        const bad = checkProposal(r.proposal); if (bad.length) throw new Error('flow: board proposal breaks the contract — ' + bad.join(', '));
        w.flow.cur = { id: 'b:' + r.proposal.id, kind: 'board', timed: true, moved: true, applied: null, time: null, scene: null, dialogue: false, pending: { ...r.proposal, scope: 'board' }, last: null };
        w.flow.state = 'confirm';
        return { ok: true, proposal: r.proposal };
      },
    },
    rolling: {
      rollDone(w) { w.flow.state = 'moving'; return { ok: true, turn: publicTurn(w.flow.cur) }; },
      skip(w) { board.movePawn(w, w.flow.cur); w.flow.state = 'landing'; return { ok: true, turn: publicTurn(w.flow.cur) }; },
    },
    moving: {
      moveDone(w) { board.movePawn(w, w.flow.cur); w.flow.state = 'landing'; return { ok: true, turn: publicTurn(w.flow.cur) }; },
      skip(w) { board.movePawn(w, w.flow.cur); w.flow.state = 'landing'; return { ok: true, turn: publicTurn(w.flow.cur) }; },
    },
    landing: {
      land(w, a, env) {
        const c = w.flow.cur;
        board.movePawn(w, c);
        if (!c.timed) { c.time = timeRows(pass(w, board.turnDaysOf(w), env)); c.timed = true; }      // the turn takes its days whatever the dice showed
        if (w.status !== 'active') { toReturn(w); return { ok: true, time: c.time, ended: true }; }
        if (c.level === 'A') {
          const ch = board.shortChoice(w, c);                       // rules ≥ 5: a small spend that is a want is the player's choice
          if (ch && ch.two) {                                       // rules ≥ 5: a one-line square with two ways (board.smallChoice) — yes = the first, no = the second
            const t = ch.two;
            c.pending = { id: 'short:' + c.id, scene: 'board', instance: 'square-' + c.to, kind: 'short', label: t.title, yes: t.a.label, no: t.b.label, lines: t.lines, cost: { money: t.a.cost || 0, days: 0 }, confirm: true, exit: true, scope: 'short', two: true };
            w.flow.state = 'confirm';
            return { ok: true, time: c.time, choice: { id: c.pending.id, label: t.title, amount: -(t.a.cost || 0) } };
          }
          if (ch) {
            c.pending = { id: 'short:' + c.id, scene: 'board', instance: 'square-' + c.to, kind: 'short', label: ch.memo, no: 'הפעם לא',
              lines: [`${ch.memo}: המחיר ${fmtMoney(-ch.amount)}.`, 'אפשר לשלם וליהנות מזה, ואפשר לוותר הפעם. ויתור לא עולה כלום.', ch.energy ? `מי שהולך על זה מקבל גם קצת מנוחה: אנרגיה +${ch.energy}.` : null].filter(Boolean),
              cost: { money: -ch.amount, days: 0 }, confirm: true, exit: true, scope: 'short' };
            w.flow.state = 'confirm';
            return { ok: true, time: c.time, choice: { id: c.pending.id, label: ch.memo, amount: ch.amount } };
          }
          const res = board.applyShort(w, c.id, c); toReturn(w); return { ok: true, time: c.time, landed: res };
        }
        const sq = board.squareOfTurn(c), scene = scenes[sq.scene]; if (!scene) throw new Error('flow: square ' + c.to + ' needs scene ' + sq.scene);
        const r = scene.enter(w, { turnId: c.id });
        if (!r.ok) { c.applied = { type: c.type, text: r.text, amount: 0, none: true }; toReturn(w); return { ok: true, time: c.time, landed: c.applied }; }
        c.scene = { id: scene.id, instance: r.instance, lite: false, fails: 0, created: r.created };
        w.flow.state = 'scene-loading';
        return { ok: true, time: c.time, scene: { id: scene.id, instance: r.instance, created: r.created } };
      },
    },
    'scene-loading': {
      sceneReady(w) { w.flow.state = 'scene-active'; return { ok: true }; },
      /** The 3D scene did not load. Nothing is lost: the player may try again, switch to the light view, or leave. */
      sceneFailed(w, a) { const s = w.flow.cur.scene; s.fails += 1; s.error = typeof a.error === 'string' ? a.error.slice(0, 120) : null; return { ok: true, fails: s.fails, options: ['sceneReady', 'useLite', 'leave'] }; },
      /** The accessible, non-3D way to play the same scene (also the fallback after a failed load). Same logic, same outcome. */
      useLite(w) { w.flow.cur.scene.lite = true; w.flow.state = 'scene-active'; return { ok: true, lite: true }; },
      leave(w) { return leave(w); },
    },
    'scene-active': {
      talk(w) { w.flow.cur.dialogue = true; w.flow.state = 'dialogue'; return { ok: true }; },
      propose(w, a) {
        const c = w.flow.cur, r = sceneOf(w).propose(w, c.scene.instance, { kind: a.kind, args: a.args || {} });
        if (!r.ok) return r;
        const bad = checkProposal(r.proposal); if (bad.length) throw new Error('flow: proposal breaks the scene contract — ' + bad.join(', '));
        c.pending = { ...r.proposal, scope: 'scene' };
        w.flow.state = r.proposal.confirm ? 'confirm' : 'applying';
        return { ok: true, proposal: r.proposal };
      },
      leave(w) { return leave(w); },
    },
    dialogue: {
      ask(w, a) { const c = w.flow.cur, r = sceneOf(w).talk(w, c.scene.instance, a); return r.ok ? { ok: true, line: r.line, repeat: r.repeat } : r; },
      closeDialogue(w) { w.flow.cur.dialogue = false; w.flow.state = 'scene-active'; return { ok: true }; },
      leave(w) { return leave(w); },
    },
    confirm: {
      confirm(w, a) {
        const p = w.flow.cur.pending;
        if (a.id !== p.id) return { ok: false, reason: 'stale-proposal', text: 'ההצעה שאושרה אינה ההצעה שעל המסך.' };
        w.flow.state = 'applying';
        return { ok: true, proposal: p.id };
      },
      cancel(w) { return dropPending(w); },
    },
    applying: {
      apply(w, a, env) {
        const c = w.flow.cur, p = c.pending;
        if (p.scope === 'short') { const res = board.applyShort(w, c.id, c); c.pending = null; toReturn(w); return { ok: true, applied: true, landed: res, result: { lines: [res.text] } }; }
        if (p.scope === 'board') {
          const d = own(boardDecisions, p.kind); if (!d) throw new Error('flow: no board decision ' + p.kind);
          const r = d.apply(w, p);
          if (r.ok) markOwn(w, 'place');                           // rules ≥ 5: a decision taken on the board counts for chapter 1's `own` goal
          w.flow.cur = null; w.flow.state = 'board-ready';
          return r.ok ? { ok: true, applied: true, result: r.result } : { ok: true, applied: false, reason: r.reason, text: r.text };
        }
        const r = sceneOf(w).apply(w, c.scene.instance, p, { advance: (days) => timeRows(pass(w, days, env)) });
        c.pending = null;
        if (!r.ok) { w.flow.state = 'scene-active'; return { ok: true, applied: false, reason: r.reason, text: r.text }; }   // no longer possible: nothing was applied
        markOwn(w, 'place');                                       // rules ≥ 5: a decision taken in a scene (an offer, a check, a purchase, a refusal)
        c.last = { id: p.id, kind: p.kind, lines: r.result.lines || [], exit: !!r.exit };
        w.flow.state = r.exit || w.status !== 'active' ? 'returning' : 'scene-active';
        return { ok: true, applied: true, repeat: r.repeat, result: r.result };
      },
    },
    returning: {
      returned(w) {
        const c = w.flow.cur;
        if (c.kind === 'turn') w.board.turn += 1;
        const out = { ok: true, turn: publicTurn(c), landed: c.applied, last: c.last };
        w.flow.cur = null; w.flow.state = 'board-ready';
        return out;
      },
    },
  };
  function leave(w) {
    const c = w.flow.cur, s = sceneOf(w);
    if (typeof s.leave === 'function') s.leave(w, c.scene.instance);
    c.dialogue = false; c.pending = null; toReturn(w);
    return { ok: true };
  }
  function dropPending(w) {
    const c = w.flow.cur;
    if (c.pending && c.pending.scope === 'short') { c.applied = board.skipShort(w, c); c.pending = null; toReturn(w); return { ok: true, landed: c.applied }; }
    if (c.pending && c.pending.scope === 'board') { w.flow.cur = null; w.flow.state = 'board-ready'; }
    else { c.pending = null; w.flow.state = 'scene-active'; }
    return { ok: true };
  }

  /** The action types the current state accepts. */
  const allowed = (st) => (st.status === 'active' || st.flow.state !== 'board-ready' ? ACTIONS[st.flow.state].slice().concat(st.flow.state === 'board-ready' && quietStretch(st, quietBlock).ok ? ['skipQuiet'] : []) : []);

  /**
   * Send one action. → {ok:true, from, state, ...what happened} | {ok:false, reason, state, allowed, text?}
   * Reasons: 'bad-action' · 'not-allowed' (wrong state) · 'ended' · 'failed' (the engine threw; nothing changed) · a rule's own
   * reason ('stale', 'stale-proposal', 'no-cash', …). On {ok:false} the state is untouched.
   */
  function dispatch(st, action, env = {}) {
    const from = st.flow.state, no = (reason, extra = {}) => ({ ok: false, reason, state: from, allowed: allowed(st), ...extra });
    if (!action || typeof action.type !== 'string') return no('bad-action');
    const fn = T[from] && Object.prototype.hasOwnProperty.call(T[from], action.type) ? T[from][action.type] : null;
    if (!fn) return no('not-allowed');
    if (st.status !== 'active' && from === 'board-ready') return no('ended');
    const work = clone(st); let out;
    try { out = fn(work, action, env); } catch (e) { return no('failed', { error: String(e && e.message || e) }); }
    if (!out.ok) return no(out.reason || 'refused', out.text ? { text: out.text } : {});
    commit(st, work);
    return { ...out, ok: true, from, state: st.flow.state };
  }

  /**
   * After a load: bring the state to the nearest state that needs no animation and no half-open sheet. Never changes an
   * outcome: animations are skipped (the turn was already drawn), a sheet that was open but not confirmed is closed (nothing
   * was applied), a confirmed decision is applied (it would have been), a return is completed.
   * → {from, state, steps:[action types that were run]}
   */
  function resume(st, env = {}) {
    const from = st.flow.state, steps = [];
    // belt and braces (problems() already refuses such a save): a decision state with nothing to decide goes back to where
    // the decision would have been taken — nothing was applied, so nothing is lost and the game is never stuck
    const cur0 = st.flow.cur;
    if ((from === 'applying' || from === 'confirm') && (!cur0 || !cur0.pending)) {
      if (cur0 && cur0.scene) { cur0.pending = null; st.flow.state = 'scene-active'; } else { st.flow.cur = null; st.flow.state = 'board-ready'; }
      return { from, state: st.flow.state, steps: ['recover'], recovered: 'no-pending' };
    }
    const run = (type) => { const r = dispatch(st, { type }, env); if (!r.ok) throw new Error('flow.resume: ' + type + ' → ' + r.reason + (r.error ? ' (' + r.error + ')' : '')); steps.push(type); };
    for (let g = 0; g < 6; g++) {
      const s = st.flow.state;
      if (s === 'rolling' || s === 'moving') run('skip');
      else if (s === 'dialogue') run('closeDialogue');
      else if (s === 'confirm') { if (st.flow.cur.pending.scope === 'short') break; run('cancel'); }   // a small choice of the turn stays on the table: closing it would decide it
      else if (s === 'applying') run('apply');
      else if (s === 'returning') run('returned');
      else break;
    }
    if (st.flow.state === 'scene-loading' && st.flow.cur.scene.fails) { st.flow.cur.scene.fails = 0; delete st.flow.cur.scene.error; }
    return { from, state: st.flow.state, steps };
  }

  /** The view of the scene the flow is in (null on the board). */
  function sceneView(st) {
    const c = st.flow.cur; if (!c || !c.scene) return null;
    const v = scenes[c.scene.id].view(st, c.scene.instance, { dialogue: st.flow.state === 'dialogue' });
    return { ...v, lite: c.scene.lite, flow: st.flow.state, pending: c.pending, last: c.last };
  }
  return { dispatch, allowed, resume, sceneView, quiet: (st) => quietStretch(st, quietBlock) };
}
