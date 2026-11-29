// מסלול חיים — the board game assembled: the flow machine with the built scenes, every clock handler, and the board-level
// decisions. This is what a UI, the 3D layer and the text driver (tools/lifesim-play.mjs) talk to:
//   dispatch(state, action, {hooks})   one action through the state machine (flow.js) — the only way the game moves;
//                                      the story hook is installed by default (HOOKS below)
//   allowed(state)                     the action types the current state accepts
//   resume(state)                      after a load
//   boardView(state) / sceneView(state)   what to draw — pure functions of the saved state
//   advance(state, days, {hooks})      the clock with every handler installed (tools and tests; the game itself uses dispatch)
import { makeFlow } from './flow.js';
import * as clock from './clock.js';
import * as board from './board.js';
import { fmt } from './money.js';
import { netWorth, netWorthBook, realisable, ageYears } from './state.js';
import { CAL } from './content/calendar.js';
import { shop } from './scenes/shop.js';
import * as business from './sim/business.js';
import { view as simView } from './sim/month.js';
import * as story from './story.js';

export const SCENES = Object.freeze({ shop });
export const HANDLERS = Object.freeze({ ...shop.handlers, ...business.handlers });

/** Board-level decisions that need a confirmation (the same confirm → applying path as a scene decision). */
const BOARD_DECISIONS = {
  'close-business': {
    propose(st, args) {
      const q = business.closeQuote(st, args.id), a = business.businessOf(st, args.id);
      if (!q) return { ok: false, reason: 'no-business', text: 'אין עסק פעיל כזה.' };
      const lines = [`מכירת המלאי והציוד: ${fmt(q.proceeds)} לחשבון.`, `סיום חוזה השכירות: ${fmt(q.lease)}.`,
        q.writeOff > 0 ? `מהמחיר ששילמת (${fmt(a.price)}) יירשם הפסד של ${fmt(q.writeOff)}.` : 'בלי הפסד על ההשקעה.'];
      if (q.loanLeft > 0) lines.push(`החוב לבעלים הקודם (${fmt(q.loanLeft)}) נשאר וממשיכים לשלם אותו.`);
      lines.push(q.net >= 0 ? `בסך הכול ייכנסו ${fmt(q.net)} — זה השווי שהחנות נספרת בו היום בשווי הנקי שלך.` : `בסך הכול הסגירה תעלה ${fmt(-q.net)}: סיום החוזה יקר ממה שהמלאי והציוד שווים.`);
      lines.push('אי אפשר לבטל סגירה.');
      return { ok: true, proposal: { id: 'close:' + a.id, scene: 'board', instance: a.id, kind: 'close-business', args: { id: a.id }, label: 'לסגור את ' + a.name, lines, cost: { money: 0, days: 0 }, confirm: true, exit: false } };
    },
    apply(st, p) { const r = business.closeBusiness(st, p.args.id); return r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: 'העסק כבר לא פעיל.' }; },
  },
};

const flow = makeFlow({ scenes: SCENES, handlers: HANDLERS, boardDecisions: BOARD_DECISIONS });
/**
 * THE STORY IS PART OF THE GAME: every month that passes on the board runs the story hook (js/lifesim/story.js) on pay
 * day — it reads state.signals (what the board and the scenes did), puts a card on the table, applies the answer the
 * player left in state.plan.event = {id, choice}. A caller passes nothing to get it. env.hooks replaces it:
 *   dispatch(st, action)                          the game, with the story
 *   dispatch(st, action, {hooks: {}})             the economy alone (balance tools, tests that measure only the simulation)
 *   dispatch(st, action, {hooks: {story: fn}})    another hook
 */
export const HOOKS = Object.freeze({ story: story.hook });
const withHooks = (env) => (env && env.hooks !== undefined ? env : { ...(env || {}), hooks: HOOKS });
export const { allowed, sceneView } = flow;
export const dispatch = (st, action, env) => flow.dispatch(st, action, withHooks(env));
export const resume = (st, env) => flow.resume(st, withHooks(env));
export const advance = (st, days, env) => clock.advance(st, days, { handlers: HANDLERS, hooks: withHooks(env).hooks || {} });
/** The story card on the table, rendered for this player (null when there is none) — the same object story.card() gives. */
export const storyCard = (st) => story.card(st, { freeBlocks: simView(st).freeBlocks == null ? undefined : simView(st).freeBlocks });

/** What the board screen shows. Pure. */
export function boardView(st) {
  const v = simView(st), open = st.scenes.open ? st.scenes.list[st.scenes.open] : null, biz = business.activeBusiness(st), next = clock.cycleNext(st);
  return {
    date: clock.dateOf(st.clock.day), dateText: clock.dateText(st.clock.day), age: ageYears(st), status: st.status,
    flow: st.flow.state, allowed: allowed(st), turn: st.board.turn, pos: st.board.pos, laps: st.board.laps,
    squares: board.squares(), current: st.flow.cur ? { id: st.flow.cur.id, kind: st.flow.cur.kind, dice: st.flow.cur.dice || null, to: st.flow.cur.to == null ? null : st.flow.cur.to } : null,
    cash: st.household.cash, netWorth: netWorth(st), netWorthBook: netWorthBook(st), outgo: v.outgo, job: st.job ? st.job.id : null,
    // netWorth is the conservative number (assets at what they would fetch today); netWorthBook carries them at what was paid
    assets: st.assets.filter((a) => a.status === 'active').map((a) => ({ id: a.id, kind: a.kind, name: a.name, book: a.book, realisable: realisable(a) })),
    turnDays: CAL.turnDays, nextTurn: clock.preview(st, CAL.turnDays),                // "the next turn takes 5 days and meets: pay day"
    nextCycle: next ? { kind: next.kind, day: next.due, text: clock.dateText(next.due), inDays: next.due - st.clock.day } : null,
    plan: st.plan,
    openScene: open ? { scene: open.scene, instance: open.id, title: open.name, price: open.price, deadline: open.deadline, daysLeft: open.deadline - st.clock.day, visitDays: CAL.visitDays } : null,
    business: biz ? { id: biz.id, name: biz.name, months: biz.months, last: biz.last, book: biz.book, realisable: realisable(biz) } : null,
    lastTime: clock.describe(st.clock.last),
    // the story (additive): the card that waits for an answer — answered with {type:'plan', choice:{event:{id, choice}}},
    // which the next pay day reads — and what the story did on the last pay day
    card: storyCard(st), storyEvents: st.story && st.story.last ? st.story.last.events : [],
  };
}
