// מסלול חיים — the game state: its shape, its schema version, validation and migration. Pure: no DOM, no clock, no storage.
// The state is plain JSON (numbers, strings, arrays, objects) — JSON.parse(JSON.stringify(state)) IS a faithful save, and the
// random streams live inside it (state.rng). Nothing about wall-clock time, time zone, frame rate or the renderer is stored.
import { newLedger, trialBalance, balance } from './ledger.js';
import { makeStreams, STREAMS, ensureStream } from './rng.js';
import { ECON, RULES } from './content/economy.js';

export const SCHEMA = 2;
export const STATUSES = ['active', 'bankrupt'];

/** An empty state for a seed (the opening generator fills person / household / loans). */
export function blankState(seed) {
  const s = (seed >>> 0) || 1;
  return {
    schema: SCHEMA, rules: ECON.rules, seed: s, month: 0, status: 'active', endedMonth: null,
    rng: makeStreams(s),
    person: null,
    household: { cash: 0, housing: null, support: null, obligation: null, lifestyle: 'normal', guarantor: false },
    job: null,                                 // {id, gross (agorot, what is paid now), since (month hired), raises, ending, hours 'full'|'part', base (full-time gross)}
    work: { employedMonths: 0, expMonths: 0, lastLayoff: null, applied: 0, partMonths: 0 },
    loans: [], nextLoanId: 1,
    overdraft: { limit: 0, balance: 0 },
    arrears: { balance: 0, streak: 0 },
    macro: { ...ECON.macro.start },
    shock: { quiet: 0, count: 0 },
    goals: { chapter: 1, done: {}, selfStreak: 0, cleanStreak: 0, openNetWorth: 0, completedMonth: null },
    advisor: { quota: 3, used: 0, pending: null, answered: {}, granted: [] },
    ...schema2Fields(),
    log: [],                                   // short human-readable month notes [{m, t, d}] (capped)
    ledger: newLedger(),
  };
}

/** What schema 2 added (also what the migration from schema 1 creates). */
function schema2Fields() {
  return {
    time: { energy: ECON.time.energyStart, plan: { extra: 0, study: 0, side: 0, people: 0 }, last: null },   // js/lifesim/time.js
    arrangement: null,                         // a running debt arrangement {start, restart, count, total, balance, rateBp, months, monthsLeft, payment, missed, paid}
    record: { arrangements: 0, lastEnd: null },
    story: { seen: {}, pending: [], cooldown: {}, current: null, flags: {} },   // the inside belongs to js/lifesim/story.js
    people: {},                                // recurring characters — filled by the story engine
  };
}

export const ageMonths = (st) => ECON.startAgeMonths + st.month;
export const ageYears = (st) => Math.floor(ageMonths(st) / 12);
/** Game calendar: {year ≥ 1, month 1–12}. Month 0 (the opening) is year 1, month 1. Not a real date. */
export const gameDate = (st) => ({ year: Math.floor(st.month / 12) + 1, month: (st.month % 12) + 1 });

export const loansBalance = (st) => st.loans.reduce((s, l) => s + l.balance, 0);
export const liabilities = (st) => loansBalance(st) + st.overdraft.balance + st.arrears.balance + (st.arrangement ? st.arrangement.balance : 0);
export const netWorth = (st) => st.household.cash - liabilities(st);

const isInt = Number.isSafeInteger;
/**
 * Every rule a healthy state obeys. → list of problems ([] = healthy). Used by load() (a bad save goes to recovery, never to a
 * silent reset) and by the tests after every simulated month.
 */
export function problems(st) {
  const p = []; const bad = (m) => p.push(m);
  if (!st || typeof st !== 'object') return ['not an object'];
  if (st.schema !== SCHEMA) bad('schema ' + st.schema);
  if (!isInt(st.seed) || st.seed <= 0) bad('seed');
  if (!isInt(st.month) || st.month < 0) bad('month');
  if (!STATUSES.includes(st.status)) bad('status');
  if (!st.rng || typeof st.rng !== 'object') bad('rng'); else for (const n of STREAMS) if (!isInt(st.rng[n]) || st.rng[n] < 0 || st.rng[n] > 0xffffffff) bad('rng.' + n);
  const h = st.household || {};
  if (!isInt(h.cash)) bad('cash not an integer'); else if (h.cash < 0) bad('cash below zero');
  if (!h.housing || !['family', 'rent'].includes(h.housing.kind) || !isInt(h.housing.cost) || h.housing.cost < 0) bad('housing');
  if (!ECON.lifestyles.includes(h.lifestyle)) bad('lifestyle');
  if (!st.person || typeof st.person !== 'object') bad('person');
  const od = st.overdraft || {};
  if (!isInt(od.limit) || !isInt(od.balance) || od.balance < 0 || od.limit < 0) bad('overdraft');
  // the limit can drop after a job loss while the balance stays: balance > limit is allowed, a NEW draw above the limit is not (sim.js)
  const ar = st.arrears || {};
  if (!isInt(ar.balance) || ar.balance < 0 || !isInt(ar.streak) || ar.streak < 0) bad('arrears');
  if (!Array.isArray(st.loans)) bad('loans'); else {
    const ids = new Set();
    for (const l of st.loans) {
      if (!isInt(l.id) || ids.has(l.id)) bad('loan id'); ids.add(l.id);
      if (!isInt(l.balance) || l.balance <= 0) bad('loan ' + l.id + ' balance ' + l.balance);
      if (!isInt(l.principal) || l.principal <= 0) bad('loan ' + l.id + ' principal');
      if (!isInt(l.monthsLeft) || l.monthsLeft < 0) bad('loan ' + l.id + ' monthsLeft');
      if (!isInt(l.payment) || l.payment <= 0) bad('loan ' + l.id + ' payment');
      if (!isInt(l.paidPrincipal) || !isInt(l.paidInterest) || l.paidPrincipal < 0 || l.paidInterest < 0) bad('loan ' + l.id + ' totals');
    }
  }
  if (st.job) {
    if (!isInt(st.job.gross) || st.job.gross <= 0) bad('job gross'); if (!isInt(st.job.since) || st.job.since > st.month) bad('job since');
    if (st.job.hours != null && !['full', 'part'].includes(st.job.hours)) bad('job hours');
    if (st.job.base != null && (!isInt(st.job.base) || st.job.base < st.job.gross)) bad('job base');
  }
  if (!RULES[st.rules]) bad('rules ' + st.rules);
  const t = st.time || {}, T = ECON.time;
  if (!isInt(t.energy) || t.energy < 0 || t.energy > T.energyMax) bad('energy');
  if (!t.plan || typeof t.plan !== 'object') bad('time plan'); else {
    const pl = t.plan;
    for (const k of ['extra', 'study', 'side', 'people']) if (!isInt(pl[k]) || pl[k] < 0 || pl[k] > T.blocks) bad('time plan.' + k);
  }
  const arr = st.arrangement;
  if (arr != null) {
    if (typeof arr !== 'object' || !isInt(arr.balance) || arr.balance <= 0) bad('arrangement balance');
    else if (!isInt(arr.payment) || arr.payment <= 0 || !isInt(arr.monthsLeft) || arr.monthsLeft < 1 || !isInt(arr.rateBp) || arr.rateBp < 0 || !isInt(arr.count) || arr.count < 1) bad('arrangement terms');
    if (Array.isArray(st.loans) && st.loans.length) bad('a loan next to an arrangement');
    if (isInt(od.balance) && od.balance > 0) bad('an overdraft next to an arrangement');
  }
  const rec = st.record || {};
  if (!isInt(rec.arrangements) || rec.arrangements < 0 || (arr != null && rec.arrangements < 1)) bad('record');
  if (!st.story || typeof st.story !== 'object' || !st.people || typeof st.people !== 'object') bad('story / people');
  const m = st.macro || {};
  for (const k of ['inflBp', 'primeBp', 'unempBp', 'cpiPpm']) if (!isInt(m[k])) bad('macro.' + k);
  if (isInt(m.unempBp) && (m.unempBp < 100 || m.unempBp > 2000)) bad('unemployment out of range');
  if (isInt(m.primeBp) && (m.primeBp < ECON.macro.primeMinBp || m.primeBp > ECON.macro.primeMaxBp)) bad('prime out of range');
  if (isInt(m.cpiPpm) && m.cpiPpm <= 0) bad('price index');
  const a = st.advisor || {};
  if (!isInt(a.quota) || !isInt(a.used) || a.used < 0 || a.used > a.quota) bad('advisor quota');
  if (st.status === 'bankrupt' && !isInt(st.endedMonth)) bad('bankrupt without endedMonth');
  // ---- the books agree with the state
  if (!st.ledger || !st.ledger.bal) bad('ledger'); else {
    if (trialBalance(st) !== 0) bad('ledger does not balance');
    if (balance(st, 'A:cash') !== h.cash) bad('ledger cash ' + balance(st, 'A:cash') + ' ≠ state cash ' + h.cash);
    if (-balance(st, 'L:overdraft') !== od.balance) bad('ledger overdraft');
    if (-balance(st, 'L:arrears') !== ar.balance) bad('ledger arrears');
    if (-balance(st, 'L:arrangement') !== (arr && isInt(arr.balance) ? arr.balance : 0)) bad('ledger arrangement');
    if (Array.isArray(st.loans)) for (const l of st.loans) if (-balance(st, 'L:loan:' + l.id) !== l.balance) bad('ledger loan ' + l.id);
    for (const k in st.ledger.bal) {
      const v = st.ledger.bal[k];
      if (!isInt(v)) bad('ledger ' + k + ' not an integer');
      if (k.startsWith('L:') && v > 0) bad('liability ' + k + ' is positive');
      if (k.startsWith('L:loan:') && v !== 0 && Array.isArray(st.loans) && !st.loans.some((l) => 'L:loan:' + l.id === k)) bad('ledger has a loan the state does not: ' + k);
      if (k.startsWith('I:') && v > 0) bad('income account ' + k + ' is a debit');
      if (k.startsWith('X:') && v < 0) bad('expense account ' + k + ' is a credit');
    }
  }
  return p;
}

/**
 * Migrations: MIGRATIONS[n] turns a schema-n state into schema n+1 (pure, on a copy). → {ok, state, from, steps} | {ok:false, reason}
 *
 * 1 → 2 (time blocks, energy, debt arrangement, story fields, the `story` stream):
 *   field map   nothing is renamed or removed; every schema-1 field keeps its value
 *   defaults    time {energy 7, empty plan, last null} · arrangement null · record {0, null} · story (empty) · people {} ·
 *               work.partMonths 0 · rng.story from the seed (by migrate() below)
 *   rules       stays 1: the life keeps the economy it started with, month for month (tests/lifesim_golden.test.mjs).
 *               A collapsed ('bankrupt') schema-1 life stays as it is until the player accepts the new rules
 *               (sim/legacy.js upgradeRules), which turns the collapse into a debt arrangement and lets the life go on.
 *   fixture     tests/fixtures/lifesim/golden-schema1.json → saves[] (eight complete schema-1 save texts)
 */
export const MIGRATIONS = {
  1: (st) => ({ ...st, schema: 2, work: { ...st.work, partMonths: 0 }, ...schema2Fields() }),
};
export function migrate(raw, table = MIGRATIONS, target = SCHEMA) {
  if (!raw || typeof raw !== 'object' || !Number.isInteger(raw.schema)) return { ok: false, reason: 'no-schema' };
  if (raw.schema > target) return { ok: false, reason: 'newer', schema: raw.schema };
  let st = JSON.parse(JSON.stringify(raw)); const from = st.schema; let steps = 0;
  while (st.schema < target) {
    const f = table[st.schema]; if (typeof f !== 'function') return { ok: false, reason: 'no-migration-from-' + st.schema };
    const before = st.schema; st = f(st);
    if (!st || st.schema !== before + 1) return { ok: false, reason: 'migration-' + before + '-did-not-advance' };
    steps++;
  }
  if (st.rng && typeof st.rng === 'object' && Number.isInteger(st.seed)) for (const n of STREAMS) ensureStream(st, n);   // streams added by a newer build
  return { ok: true, state: st, from, steps };
}
