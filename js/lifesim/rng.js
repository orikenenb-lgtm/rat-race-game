// מסלול חיים — seeded random streams. Pure module: no imports, no DOM, no clock.
// mulberry32 (same generator as js/rng.js, re-implemented here so the life simulator never depends on a pinned engine file).
// Every stream is a plain uint32 kept in state.rng[name], so a save carries the exact future random sequence.
// A stream's seed comes from the game seed and the stream NAME (not its position), so adding a stream later never shifts
// an existing one. Rule of use (docs/life-sim/02-ARCHITECTURE.md §5): the world's streams are consumed on a fixed schedule
// per month, never "only when the player chose X", so two players with one seed meet the same economy.

/** murmur3 finaliser. */
export function mix32(x) {
  x = x >>> 0;
  x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b) >>> 0;
  x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35) >>> 0;
  x ^= x >>> 16;
  return x >>> 0;
}
/** FNV-1a over UTF-16 code units → uint32. */
export function hashStr(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
/** The seed of one named stream of a game. */
export const streamSeed = (seed, name) => mix32((seed >>> 0) ^ mix32(hashStr(name)));

/** The streams of the game. APPEND ONLY (a name is part of the save format). Schema 1: up to `shock`. Schema 2 adds `story`
 *  (two draws every month, made by the month tick itself — docs/life-sim/CONTRACT-story.md). Schema 3 adds `board`
 *  (three draws per board turn, made when the roll is accepted — js/lifesim/board.js). */
export const STREAMS = Object.freeze([
  'open.bg', 'open.tpl', 'open.cash', 'open.housing', 'open.support', 'open.edu', 'open.skills', 'open.exp', 'open.conn',
  'open.dream', 'open.persona', 'open.debt',
  'macro', 'job', 'shock',
  'story',
  'board',
]);
export function makeStreams(seed, names = STREAMS) {
  const out = {};
  for (const n of names) out[n] = streamSeed(seed, n);
  return out;
}
/** A stream that a newer schema added: created from the game seed the first time it is needed. */
export function ensureStream(st, name) { if (typeof st.rng[name] !== 'number') st.rng[name] = streamSeed(st.seed, name); }

/** One step of stream `name`. Returns a float in [0,1). Mutates st.rng[name]. */
export function next(st, name) {
  const h = st.rng;
  if (typeof h[name] !== 'number') throw new Error('lifesim rng: unknown stream ' + name);
  let t = (h[name] = (h[name] + 0x6D2B79F5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
/** Integer in [lo, hi] inclusive. One draw. */
export const int = (st, name, lo, hi) => lo + Math.floor(next(st, name) * (hi - lo + 1));
/** Integer in [lo, hi] that is a multiple of `step` (lo must be one). One draw. */
export const intStep = (st, name, lo, hi, step) => lo + step * Math.floor(next(st, name) * (Math.floor((hi - lo) / step) + 1));
/** true with probability num/den (integers). One draw, also when the answer is certain (keeps the stream aligned). */
export const chanceOf = (st, name, num, den) => next(st, name) * den < num;
/** Weighted pick from [{w, ...}]. One draw. Weights are non-negative integers. */
export function weighted(st, name, items) {
  let total = 0; for (const x of items) total += x.w;
  let r = Math.floor(next(st, name) * total);
  for (const x of items) { r -= x.w; if (r < 0) return x; }
  return items[items.length - 1];
}
/** Uniform pick. One draw. */
export const pick = (st, name, arr) => arr[Math.floor(next(st, name) * arr.length)];
