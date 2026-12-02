// מסלול חיים — the life board (brief v2 §1, §11). Pure.
// A turn is: roll (the dice and the small detail of the landing are drawn at once, 3 draws of the `board` stream, and stored
// in the turn record before any animation) → the pawn moves → the landing square is handled. Level A squares are applied
// here through the ledger; level B / C squares open a scene (flow.js + scenes/*).
// The dice choose circumstances; nothing in a scene reads them.
import { next, int, ensureStream } from './rng.js';
import { S, indexed, fmt } from './money.js';
import { post } from './ledger.js';
import { pay } from './sim/credit.js';
import { note } from './sim/util.js';
import { signal } from './clock.js';
import { BOARD } from './content/board.js';
import { promoQuote } from './sim/career.js';
import { ECON, rulesOf } from './content/economy.js';

export const SIZE = BOARD.ring.length;
export const LEVELS = BOARD.levels;
/** {pos, type, level, name, scene|null} */
export function squareAt(pos) {
  const p = ((pos % SIZE) + SIZE) % SIZE, type = BOARD.ring[p], t = BOARD.types[type];
  return { pos: p, type, level: t.level, name: t.name, scene: t.scene || null };
}
/** Every square, for the board view. */
export const squares = () => BOARD.ring.map((_, i) => squareAt(i));

/** Roll for the next turn: exactly 3 draws. Nothing moves yet. → {dice:[a,b], steps, from, to, lap, type, level, detail} */
export function rollTurn(st) {
  ensureStream(st, 'board');
  const a = int(st, 'board', 1, BOARD.sides), b = int(st, 'board', 1, BOARD.sides), detail = Math.floor(next(st, 'board') * 1000000);
  const from = st.board.pos, plan = rulesOf(st).v5 && st.board.laps === 0 ? BOARD.first[st.board.turn] : null;
  if (plan) {                                                     // rules ≥ 5: a scheduled turn of the first month (content/board.js `first`)
    const steps = plan.to - from;
    if (steps >= 2 && steps <= 2 * BOARD.sides) {
      const d1 = Math.min(BOARD.sides, Math.ceil(steps / 2)), sq = squareAt(plan.to), n = BOARD.types.errand.memos.length;
      const det = plan.memo == null ? detail : Math.min(999999 - ((999999 - plan.memo) % n), detail - (detail % n) + plan.memo);
      return { dice: [d1, steps - d1], steps, from, to: sq.pos, lap: false, type: sq.type, level: sq.level, detail: det, planned: true };
    }
  }
  const raw = from + a + b, sq = squareAt(raw);
  return { dice: [a, b], steps: a + b, from, to: sq.pos, lap: raw >= SIZE, type: sq.type, level: sq.level, detail };
}
/** Put the pawn on the square of the turn (idempotent). */
export function movePawn(st, turn) { if (!turn.moved) { st.board.pos = turn.to; if (turn.lap) st.board.laps += 1; turn.moved = true; } }

const pickBy = (arr, detail) => arr[detail % arr.length];
const amountBy = (r, detail) => r[0] + r[2] * Math.floor(detail / 1000000 * (Math.floor((r[1] - r[0]) / r[2]) + 1));
/** What a level-A square does, without doing it. → {type, text, amount (agorot, signed; 0 = no money), memo} */
export function shortEffect(st, type, detail) {
  const t = BOARD.types[type];
  if (!t || t.level !== 'A') throw new Error('board: not a short square — ' + type);
  if (type === 'errand') {
    const amt = indexed(S(amountBy(t.amount, detail)), st.macro.cpiPpm), memo = pickBy(t.memos, detail);
    if (!rulesOf(st).v5) return { type, amount: -amt, memo, text: `${memo}: ${fmt(amt)}` };
    // rules ≥ 5: a small spend never becomes a debt. A want is a choice (flow.js asks; `choice`), a need is paid from the account only.
    const cash = st.household.cash, want = t.wants.includes(detail % t.memos.length);
    if (want) return cash >= amt ? { type, amount: -amt, memo, choice: true, energy: t.energy, text: `${memo}: ${fmt(amt)}` }
      : { type, amount: 0, memo, text: `${memo} (${fmt(amt)}): בחשבון אין מספיק לזה כרגע, אז הפעם זה ירד מהפרק. שום חוב לא נרשם.` };
    if (cash >= amt) return { type, amount: -amt, memo, text: `${memo}: ${fmt(amt)}` };
    return cash > 0 ? { type, amount: -cash, memo, text: `${memo}: המחיר ${fmt(amt)}, ובחשבון היו רק ${fmt(cash)}. נמצא פתרון זול יותר ב־${fmt(cash)}. שום חוב לא נרשם.` }
      : { type, amount: 0, memo, text: `${memo} (${fmt(amt)}): אין כסף בחשבון, אז זה נדחה. שום חוב לא נרשם.` };
  }
  if (type === 'refund') { const amt = indexed(S(amountBy(t.amount, detail)), st.macro.cpiPpm), memo = pickBy(t.memos, detail); return { type, amount: amt, memo, text: `${memo}: ${fmt(amt)}` }; }
  if (type === 'news') {
    const m = st.macro, pc = (bp) => (bp / 100).toFixed(2).replace(/\.?0+$/, '') + '%';
    const mood = m.regime === 'boom' ? 'המשק בצמיחה' : m.regime === 'slow' ? 'המשק בהאטה' : 'המשק יציב';
    return { type, amount: 0, memo: null, text: `${mood}. ריבית הפריים ${pc(m.primeBp)}, עליית המחירים השנתית ${pc(m.inflBp)}, האבטלה ${pc(m.unempBp)}.` };
  }
  if (type === 'career') {                                         // schema 5: where the job stands — the request itself is a decision (game.js 'promo-ask')
    const q = st.world ? promoQuote(st) : { ok: false, reason: 'no-job', missing: [] };
    const text = q.ok ? `שיחה במקום העבודה: אפשר לבקש קידום ל${q.title}. מבקשים במסך "גלובוס", בכרטיס של ישראל.`
      : q.reason === 'no-job' ? 'עברת ליד מקום עבודה. אין לך כרגע עבודה שאפשר להתקדם בה.' : q.reason === 'top' ? 'שיחה במקום העבודה: הגעת לדרגה הגבוהה ביותר במסלול הזה.'
        : `שיחה במקום העבודה. לקידום ל${q.title} עוד חסר: ${q.missing.join('; ')}.`;
    return { type, amount: 0, memo: null, text };
  }
  return { type, amount: 0, memo: null, text: pickBy(t.texts, detail) };
}
/**
 * Apply a level-A square, once: `turn.applied` is set and the ledger key carries the turn id, so a second call changes
 * nothing and returns the stored result. → {type, text, amount, paid?, unpaid?}
 */
/** rules ≥ 5: is the short square of this turn a CHOICE (a want that can be paid for)? → the effect, or null */
export const shortChoice = (st, turn) => { const t = BOARD.types[turn.type]; if (!t || t.level !== 'A') return null; const e = shortEffect(st, turn.type, turn.detail); return e.choice ? e : null; };
/** What giving up a want leaves in the turn record (nothing is paid, nothing changes). */
export const skipShort = (st, turn) => { const e = shortEffect(st, turn.type, turn.detail); return { type: e.type, text: `${e.memo}: הפעם לא. לא שולם כלום.`, amount: 0, skipped: true }; };
export function applyShort(st, turnId, turn) {
  if (turn.applied) return turn.applied;
  const e = shortEffect(st, turn.type, turn.detail), key = 'm' + st.month + ':board:' + turnId, res = { type: e.type, text: e.text, amount: e.amount };
  if (e.amount < 0) { const r = pay(st, key, 'board', e.memo, BOARD.types[turn.type].account, -e.amount); res.unpaid = r.unpaid; }
  if (e.choice && e.energy && st.time && Number.isInteger(st.time.energy)) {      // rules ≥ 5: a want that was paid for is also a rest
    const was = st.time.energy; st.time.energy = Math.min(ECON.time.energyMax, was + e.energy);
    if (st.time.energy > was) { res.energy = st.time.energy - was; res.text += ` · אנרגיה +${res.energy}`; }
  }
  else if (e.amount > 0) { post(st, key, 'board', e.memo, [['A:cash', e.amount], [BOARD.types[turn.type].account, -e.amount]]); st.household.cash += e.amount; }
  if (turn.type === 'people') signal(st, 'board:' + turnId, 'board.people', { turn: turnId });
  if (e.amount) note(st, 'board-' + turn.type, e.amount);
  turn.applied = res;
  return res;
}
