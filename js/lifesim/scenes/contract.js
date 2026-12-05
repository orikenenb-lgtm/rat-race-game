// מסלול חיים — THE SCENE CONTRACT (brief v2 §8, §12, §13, §15, §24). Pure. docs/life-sim/CONTRACT-scene.md is the prose.
// A life scene has two halves that never mix:
//   LOGIC  (js/lifesim/scenes/<id>.js)  — a module of this shape; owns every number, every rule, every outcome
//   VIEW   (3D: js/lifesim/view3d/*, 2D / accessible: js/lifesim/ui/*) — draws view(), sends actions through flow.dispatch()
// The view never changes the state and never decides an outcome: a button, an animation or a collider only SENDS an action;
// money moves in apply(), through the ledger.
//
// A logic module:
//   id, level ('B' | 'C'), version
//   enter(st, {turnId})                → {ok:true, instance, created} | {ok:false, none:true, text}   idempotent per turn; never pays or rewards
//   view(st, instance, {dialogue})     → SceneView (below) — a pure function of the saved state
//   talk(st, instance, action)         → {ok:true, line} | {ok:false, reason, text}    free dialogue steps (no time, no money); repeatable without effect
//   propose(st, instance, action)      → {ok:true, proposal} | {ok:false, reason, text} changes NOTHING; the proposal carries its unique id and its cost
//   apply(st, instance, proposal, env) → {ok:true, exit, repeat, result} | {ok:false, reason, text}   idempotent by proposal.id; env.advance(days) moves the clock
//   handlers                           → {kind: (st, item) => ({text})}                 clock handlers of the scene's scheduled items
//
// SceneView — everything a renderer or a screen reader needs:
//   scene, instance, level, title, status ('open' | 'closed')
//   place     {env, entry, exit, variant}          which environment, where the character enters and leaves, which dressing
//   cast      [{id, name, role, mood}]
//   facts     [{id, label, value, source}]         every number the player may know, as text — never only inside the 3D scene
//   numbers   {…}                                  optional: the same knowledge as numbers (agorot, days) — player-known only
//   changes   [text]                               what changed since the last visit, each with its explanation
//   actions   [{id, type, label, state, reason, cost:{money, days}, confirm, essential, exit, args}]
//             THE COMPLETE LIST of what can be done. It is the accessible, non-3D equivalent: a screen that renders this
//             list as buttons is a full way to play the scene. state 'blocked' always comes with a reason in Hebrew.
//   points    [{id, kind, label, anchor, action}]  interaction points for the 3D scene; each one only triggers an entry of `actions`
//   dialogue  null | {with, lines:[{who, text}], options:[{id, label, state}]}
//   save      {safe:true, note}                    the state is a safe save point (a scene never holds unsaved progress)
import { FLOW_STATES } from '../state.js';

export const CONTRACT_VERSION = 1;
export const LEVELS = Object.freeze(['B', 'C']);
export const POINT_KINDS = Object.freeze(['talk', 'inspect', 'paper', 'offer', 'consult', 'exit']);
export const ACTION_STATES = Object.freeze(['available', 'blocked', 'done']);
export const FACT_SOURCES = Object.freeze(['owner', 'seen', 'checked']);
export { FLOW_STATES };

const FNS = ['enter', 'view', 'talk', 'propose', 'apply'];
/** Check a logic module's shape and freeze it. Throws on a module that does not follow the contract. */
export function defineScene(def) {
  if (!def || typeof def.id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(def.id)) throw new Error('scene: id');
  if (!LEVELS.includes(def.level)) throw new Error('scene ' + def.id + ': level must be B or C');
  if (!Number.isInteger(def.version) || def.version < 1) throw new Error('scene ' + def.id + ': version');
  for (const f of FNS) if (typeof def[f] !== 'function') throw new Error('scene ' + def.id + ': missing ' + f + '()');
  if (!def.handlers || typeof def.handlers !== 'object') throw new Error('scene ' + def.id + ': handlers');
  return Object.freeze({ ...def, handlers: Object.freeze({ ...def.handlers }) });
}

const str = (x) => typeof x === 'string' && x.length > 0;
const int0 = (x) => Number.isSafeInteger(x) && x >= 0;
/** Every rule a SceneView obeys. → list of problems ([] = follows the contract). Used by the tests on every view of every seed. */
export function checkView(v) {
  const p = [], bad = (m) => p.push(m);
  if (!v || typeof v !== 'object') return ['not an object'];
  for (const k of ['scene', 'instance', 'title']) if (!str(v[k])) bad(k);
  if (!LEVELS.includes(v.level)) bad('level');
  if (!['open', 'closed'].includes(v.status)) bad('status');
  if (!v.place || !str(v.place.env) || !str(v.place.entry) || !str(v.place.exit) || !str(v.place.variant)) bad('place');
  if (!Array.isArray(v.cast) || v.cast.some((c) => !str(c.id) || !str(c.name) || !str(c.role))) bad('cast');
  if (!Array.isArray(v.facts)) bad('facts'); else for (const f of v.facts) if (!str(f.id) || !str(f.label) || !str(f.value) || !FACT_SOURCES.includes(f.source)) bad('fact ' + f.id);
  if (!Array.isArray(v.changes) || v.changes.some((c) => !str(c))) bad('changes');
  if (!v.save || v.save.safe !== true) bad('save point');
  const ids = new Set();
  if (!Array.isArray(v.actions)) { bad('actions'); return p; }
  for (const a of v.actions) {
    if (!str(a.id) || ids.has(a.id)) bad('action id ' + a.id); ids.add(a.id);
    if (!str(a.type) || !str(a.label)) bad('action ' + a.id + ': type / label');
    if (!ACTION_STATES.includes(a.state)) bad('action ' + a.id + ': state');
    if (a.state === 'blocked' && !str(a.reason)) bad('action ' + a.id + ': blocked without a reason');
    if (a.state !== 'blocked' && a.reason != null) bad('action ' + a.id + ': a reason on an action that is not blocked');
    if (!a.cost || !int0(a.cost.money) || !int0(a.cost.days)) bad('action ' + a.id + ': cost');
    if (typeof a.confirm !== 'boolean' || typeof a.essential !== 'boolean' || typeof a.exit !== 'boolean') bad('action ' + a.id + ': flags');
    if ((a.cost && (a.cost.money > 0 || a.cost.days > 0)) && a.confirm !== true) bad('action ' + a.id + ': costs something but needs no confirmation');
  }
  // a way back always exists: an exit that needs no decision is available whenever the scene is shown
  if (!v.actions.some((a) => a.exit && a.state === 'available' && a.cost.money === 0 && a.cost.days === 0)) bad('no free way back to the board');
  if (!Array.isArray(v.points)) bad('points'); else {
    const pid = new Set();
    for (const pt of v.points) {
      if (!str(pt.id) || pid.has(pt.id)) bad('point id ' + pt.id); pid.add(pt.id);
      if (!POINT_KINDS.includes(pt.kind) || !str(pt.label) || !str(pt.anchor)) bad('point ' + pt.id);
      if (!ids.has(pt.action)) bad('point ' + pt.id + ' has no entry in actions (no accessible equivalent)');
    }
  }
  if (v.dialogue != null) {
    const d = v.dialogue;
    if (!str(d.with) || !Array.isArray(d.lines) || !Array.isArray(d.options)) bad('dialogue');
    else for (const o of d.options) if (!str(o.id) || !str(o.label) || !ACTION_STATES.includes(o.state)) bad('dialogue option ' + o.id);
  }
  return p;
}
/** Every rule a proposal obeys. → problems[] */
export function checkProposal(q) {
  const p = [];
  if (!q || !str(q.id) || !str(q.scene) || !str(q.instance) || !str(q.kind) || !str(q.label)) return ['proposal identity'];
  if (!q.cost || !int0(q.cost.money) || !int0(q.cost.days)) p.push('cost');
  if (typeof q.confirm !== 'boolean' || typeof q.exit !== 'boolean') p.push('flags');
  if (!Array.isArray(q.lines) || q.lines.some((l) => !str(l))) p.push('lines');
  if (q.cost && q.cost.days > 0 && (!q.time || q.time.days !== q.cost.days)) p.push('a time cost without its preview');
  return p;
}
