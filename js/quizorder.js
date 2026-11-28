// T63 (owner report 2026-11-28): quiz answers are written with the right one in the middle (answers sorted ascending, ×1 / ×3 / ×6;
// 17 of 24 practice items and most world quizzes have `correct: 1`). The UI shows them in a display order derived from a hash of the
// question (id + text + answers) and an optional per-game seed. Pure: no DOM, no Math.random, no engine RNG draw — the engine and the
// ids it receives (the ORIGINAL answer index / option id) never change, so saves, replays and the verifier are untouched.

/** FNV-1a over a string → uint32 */
export function hash32(s, h = 2166136261) {
  const t = String(s ?? '');
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** a small local generator (mulberry32) seeded by the hash — used only to order buttons on screen */
function gen(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** The display order of n answers: an array `order` where order[k] = the original index shown at position k. Deterministic per key. */
export function displayOrder(n, key) {
  const order = Array.from({ length: Math.max(0, n | 0) }, (_, i) => i);
  const r = gen(hash32(key));
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = order[i]; order[i] = order[j]; order[j] = t; }
  return order;
}
/** the key of a question: what the player sees (id, text, answers) + the game seed (optional; a number or string) */
export const quizKey = (id, text, answers, seed = '') => `${id ?? ''}|${text ?? ''}|${(answers || []).join('|')}|${seed ?? ''}`;
/** the practice chip's order (js/practice.js item {id, q, answers}) for a game seed */
export const practiceOrder = (q, seed = '') => displayOrder((q.answers || []).length, quizKey(q.id, q.q, q.answers, seed));
