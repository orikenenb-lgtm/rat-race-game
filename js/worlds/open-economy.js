// ∞ הכלכלה הפתוחה — the continuation mode after the last map (owner brief "מצב המשך אחרי המפה האחרונה"; CATALOG-25 §5, scoped).
//
// An endless run of SEASONS (עונות). Each season is one game on a released map (w5 … the last one), drawn from the run's seed, with 0–3
// map TRAITS (less starting cash, dearer living, a smaller salary, a stormier business cycle, dearer bank loans) and a shorter clock as
// the seasons climb. Escape a season within its time and the next one opens; run out of time or go bankrupt and the run ends. The run has
// its own record (the most seasons cleared, the best score) — local only: no stars, no map progress, no leaderboard, no real money or
// prizes, never sent to the server (js/net.js unrankedWorld refuses every season id).
//
// Pure data + pure functions; no DOM, no engine import (only the world registry and the cycle table, both already in the engine core).
// DETERMINISTIC: composeSeason(runSeed, season) uses its own PRNG from seedFrom('open:' + runSeed + ':' + season + ':' + what), never a game
// stream; the season's world (buildOpenWorld) is a pure overlay of the base world (characters scaled with Math.round, the time limit and
// stars scaled, systems/loan tweaked) registered under its own id, so a season game is created, saved, resumed and replayed exactly like a
// map game: E.replay(E.replayConfig(st), st.actions) is byte-identical once ensureOpenWorld(id) has registered the world. No existing world
// changes: the base world object is never mutated and the engine has no branch for this mode.
//
// Season id: 'x<season>-<runSeed base 36>' (e.g. x3-1k2f9q) — js/net.js, js/lobby.js and js/game.js recognise it with isOpenId(). Only the
// canonical form counts (openId(parseOpenId(id)) === id: no leading zeros, no seed above 2^32 − 1), so one season has exactly one id.
// FROZEN MAP POOL: a season's base map is drawn from a versioned, frozen list (POOLS[v]), never from the live list of released maps — so
// releasing a w26 never moves the base map (and with it the world, the save and the replay) of a season that already exists. A run keeps its
// pool version (progress run.pool); pool 1 has the plain id above, a later pool v ≥ 2 adds '-p<v>' to the id (x3-1k2f9q-p2).
import { registerWorld, ensureWorld, isLoaded, getWorld } from './index.js';
import { seedFrom } from '../rng.js';
import { cycleCfg } from '../systems/cycle.js';

export const OPEN_NAME = 'הכלכלה הפתוחה';
export const MAX_SEASON = 999;
/** The frozen map pools (data; append a new version, never edit one): pool 1 = the maps released when the mode shipped (w5 … w25). */
export const POOLS = Object.freeze({ 1: Object.freeze(['w5', 'w6', 'w7', 'w8', 'w9', 'w10', 'w11', 'w12', 'w13', 'w14', 'w15', 'w16', 'w17', 'w18', 'w19', 'w20', 'w21', 'w22', 'w23', 'w24', 'w25']) });
/** The pool a NEW run gets (an existing run keeps the one it was started with). */
export const POOL = 1;
const ID_RE = /^x([1-9]\d{0,2})-([0-9a-z]{1,7})(?:-p([1-9]\d{0,2}))?$/;
/** The season id of (runSeed, season[, pool]). */
export function openId(runSeed, season, pool = 1) { return `x${season}-${(runSeed >>> 0).toString(36)}${(pool | 0) > 1 ? '-p' + (pool | 0) : ''}`; }
/** {runSeed, season, pool} of a canonical season id with a known pool, or null. */
export function parseOpenId(id) {
  const m = typeof id === 'string' ? ID_RE.exec(id) : null; if (!m) return null;
  const p = { season: +m[1], runSeed: parseInt(m[2], 36) >>> 0, pool: m[3] ? +m[3] : 1 };
  return POOLS[p.pool] && p.season <= MAX_SEASON && openId(p.runSeed, p.season, p.pool) === id ? p : null;
}
/** Is this (canonical) season id of the continuation mode? */
export const isOpenId = (id) => !!parseOpenId(id);
/** Anything shaped like a season id, canonical or not (the net guards refuse all of them: none may reach the server). */
export const looksOpen = (id) => typeof id === 'string' && /^x\d/.test(id);

/** The map traits (data). Each says what changes, and the lesson it teaches; `ok(base)` = compatible with a base world. */
export const TRAITS = Object.freeze([
  Object.freeze({ id: 'thinCash', icon: '🪙', name: 'הון מועט', text: 'מתחילים עם 60% מהמזומן — ויש 10% יותר זמן.', lesson: 'עם מעט כסף בהתחלה, הצעד הראשון צריך להיות קטן ובטוח: קודם כרית, אחר כך הימור.', cash: 0.6, months: 1.1 }),
  Object.freeze({ id: 'dearLife', icon: '🛒', name: 'יוקר מחיה', text: 'כל ההוצאות הקבועות גבוהות ב־15%.', lesson: 'הוצאה קבועה גבוהה אוכלת כל חודש את הכסף שהיה הולך לנכסים.', expenses: 1.15 }),
  Object.freeze({ id: 'lowPay', icon: '💼', name: 'משכורת קטנה', text: 'המשכורת נמוכה ב־20%.', lesson: 'כשהמשכורת קטנה, כל שקל של הכנסה מנכסים שווה יותר — ופחות מקום לטעויות.', salary: 0.8 }),
  Object.freeze({ id: 'stormy', icon: '🌪️', name: 'כלכלה סוערת', text: 'מחזור העסקים חזק פי 1.4: מיתון עמוק יותר, גאות גבוהה יותר.', lesson: 'במחזור חזק, מי שלא השאיר מזומן בצד נאלץ למכור בזול בדיוק כשהמחיר נמוך.', cycle: 1.4,
    ok: (b) => !!(b.systems && b.systems.cycle && typeof b.systems.cycle === 'object') }),
  Object.freeze({ id: 'dearMoney', icon: '🏦', name: 'כסף יקר', text: 'הלוואות הבנק יקרות ב־0.3% לחודש.', lesson: 'ריבית גבוהה הופכת חוב "זול" לכבד. לוקחים הלוואה רק כשהתשואה גבוהה מהריבית.', loanPct: 0.3,
    ok: (b) => !!(b.loan && Number.isFinite(b.loan.pct)) }),
]);
const TRAIT_BY = Object.fromEntries(TRAITS.map((t) => [t.id, t]));
export const traitOf = (id) => TRAIT_BY[id] || null;

/** Rising difficulty (data): traits per season, the clock factor, and which maps a season may draw (by map number). */
export const CURVE = Object.freeze({ traits: (s) => (s <= 1 ? 0 : s <= 3 ? 1 : s <= 6 ? 2 : 3), clock: (s) => Math.max(0.76, 1 - 0.04 * (s - 1)),
  maxMap: (s) => (s >= 6 ? 99 : 8 + 3 * s) });
/** Points for a cleared season: 100 × the season + 5 per month to spare. */
export const seasonPoints = (season, months, limit) => 100 * season + 5 * Math.max(0, (limit | 0) - (months | 0));

/** The maps a season may draw: the frozen pool's maps (w5 …) up to the season's map number, in id order. `pool` = a version (or, in
 *  tests only, a list). */
export function basePool(season, pool = POOL) {
  const ids = Array.isArray(pool) ? pool : POOLS[pool]; if (!ids) throw new Error('unknown season pool ' + pool);
  const all = ids.filter((id) => /^w\d+$/.test(id) && +id.slice(1) >= 5).sort((a, b) => +a.slice(1) - +b.slice(1));
  const cap = CURVE.maxMap(season); const p = all.filter((id) => +id.slice(1) <= cap);
  return p.length ? p : all;
}
/** A small PRNG (mulberry32) on its own seed — never a game stream. */
function prng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rOf = (runSeed, season, what) => prng(seedFrom(`open:${runSeed >>> 0}:${season}:${what}`));

/**
 * The season's spec (pure, deterministic; ≤ 1 KB of JSON): {v, id, runSeed, season, base, ch (character index), traits:[ids], clock, seed}.
 * The base never repeats the previous season's. Traits are chosen later against the base (buildOpenWorld) from `pick` (a shuffled order).
 */
export function composeSeason(runSeed, season, pool = 1) {
  runSeed = runSeed >>> 0; season = Math.max(1, Math.min(MAX_SEASON, season | 0)); pool = (pool | 0) || 1; if (!POOLS[pool]) throw new Error('unknown season pool ' + pool);
  let prev = null; let base = null;
  for (let k = 1; k <= season; k++) { const p = basePool(k, pool); const r = rOf(runSeed, k, 'base'); let i = Math.floor(r() * p.length) % p.length; if (p[i] === prev && p.length > 1) i = (i + 1) % p.length; base = p[i]; prev = base; }
  const r = rOf(runSeed, season, 'spec'); const ch = Math.floor(r() * 3);
  const order = TRAITS.map((t) => t.id); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return { v: 1, id: openId(runSeed, season, pool), runSeed, season, pool, base, ch, pick: order, want: CURVE.traits(season), clock: CURVE.clock(season), seed: seedFrom(`open:${runSeed}:${season}:game`) };
}
const round2 = (x) => Math.round(x * 100) / 100;
/** The season's traits against its base world (the first `want` compatible ones of the shuffled order). */
export const seasonTraits = (spec, base) => spec.pick.filter((id) => { const t = TRAIT_BY[id]; return t && (!t.ok || t.ok(base)); }).slice(0, spec.want);

/** The season's world: a pure overlay of the base world (never mutated). One character (the drawn one), scaled; the clock and ★ scaled. */
export function buildOpenWorld(spec, base) {
  const T = seasonTraits(spec, base).map((id) => TRAIT_BY[id]); const mul = (k) => T.reduce((a, t) => a * (t[k] || 1), 1);
  const ch0 = base.characters[spec.ch % base.characters.length];
  const f = spec.clock * mul('months');
  const lim = Math.max(18, Math.round((ch0.maxMonths4 || ch0.maxMonths || base.maxMonths) * f));
  const s0 = { ...(base.stars || {}), ...(ch0.stars || {}) };
  const t2 = Math.max(3, Math.min(lim - 1, Math.round((s0.t2 || lim) * f))); const t3 = Math.max(2, Math.min(t2 - 1, Math.round((s0.t3 || t2) * f)));
  const ch = { ...ch0, maxMonths: lim, maxMonths4: undefined, stars: { t2, t3 }, cash: Math.round((ch0.cash || 0) * mul('cash')), salary: Math.round((ch0.salary || 0) * mul('salary')),
    expenses: (ch0.expenses || []).map(([n, a]) => [n, Math.round(a * mul('expenses'))]) };
  if (ch0.salaryUsd) ch.salaryUsd = Math.round(ch0.salaryUsd * mul('salary'));
  const systems = { ...(base.systems || {}) }; const cyc = mul('cycle');
  if (cyc !== 1 && systems.cycle && typeof systems.cycle === 'object') systems.cycle = { ...systems.cycle, amp: round2((systems.cycle.amp ?? cycleCfg(base.id).amp) * cyc) };
  const lp = T.reduce((a, t) => a + (t.loanPct || 0), 0);
  const loan = lp ? { ...base.loan, pct: round2(base.loan.pct + lp) } : base.loan;
  return { ...base, id: spec.id, order: 1000 + spec.season, name: `${base.name} · עונה ${spec.season}`, baseId: base.id, assetDir: base.assetDir || base.id,   // the base map's 3D models
    open: { v: 1, runSeed: spec.runSeed, season: spec.season, pool: spec.pool || 1, base: base.id, traits: T.map((t) => t.id), clock: round2(f), limit: lim },
    characters: [ch], maxMonths: lim, stars: { t2, t3 }, systems, loan };
}
/** The spec of a season id (null for anything else). */
export function specOf(id) { const p = parseOpenId(id); return p ? composeSeason(p.runSeed, p.season, p.pool) : null; }
/** Register (once) and return the season world of a season id; loads its base map's rules first. Rejects a non-season id. */
export async function ensureOpenWorld(id) {
  if (isLoaded(id)) return getWorld(id);
  const p = parseOpenId(id); if (!p) throw new Error('not a season id ' + id);
  const spec = composeSeason(p.runSeed, p.season, p.pool); const base = await ensureWorld(spec.base);
  return registerWorld(buildOpenWorld(spec, base));
}
/** A season's card for the lobby (pure, from the spec + its base world). */
export function seasonCard(spec, base) {
  const w = buildOpenWorld(spec, base); const c = w.characters[0];
  return { id: spec.id, season: spec.season, base: base.id, baseName: base.name, name: w.name, charId: c.id, charName: c.name, limit: w.open.limit, seed: spec.seed,
    traits: w.open.traits.map((t) => ({ id: t, icon: TRAIT_BY[t].icon, name: TRAIT_BY[t].name, text: TRAIT_BY[t].text, lesson: TRAIT_BY[t].lesson })), lesson: base.lesson || '', goalLabel: base.goalLabel || '' };
}
