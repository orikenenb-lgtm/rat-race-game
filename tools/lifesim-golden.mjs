// מסלול חיים — golden states of the schema-1 simulation (task T2-04).
//   node tools/lifesim-golden.mjs --write     only possible while the core is schema 1 (it was run once, on commit f2d4b97,
//                                             with the one-file js/lifesim/sim.js) — the fixture can never be re-made by newer code
//   node tools/lifesim-golden.mjs             compare the current code with the fixture, print the count
// What is recorded: 200 seeds × 3 forced backgrounds × 4 scripted players, 60 months each. Per life one SHA-256 over the
// full JSON text of the state at months 12, 36 and at the end. Plus eight complete schema-1 save texts (with the hash of the
// same life twelve months later) that serve as migration fixtures.
// The players are FROZEN copies (do not edit: js/lifesim/bots.js may change, these may not), plus a "chaos" player that sends
// every kind of choice — valid and invalid — from a counter-based generator of its own (no Math.random).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const FIXTURE = new URL('../tests/fixtures/lifesim/golden-schema1.json', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 20);
const S = (x) => Math.round(x * 100);

/* ---- frozen players (copied from js/lifesim/bots.js at f2d4b97) ---- */
const bestJob = (L, st, min = 0) => L.openJobs(st).filter((j) => S(j.gross) > min).sort((a, b) => b.gross * L.hireChanceBp(st, b) - a.gross * L.hireChanceBp(st, a) || (a.id < b.id ? -1 : 1))[0] || null;
const topPay = (L, st) => L.openJobs(st).sort((a, b) => b.gross - a.gross || (a.id < b.id ? -1 : 1))[0] || null;
function steady(L, st) {
  const v = L.view(st), c = {};
  const cushion = v.outgo > 0 ? st.household.cash / v.outgo : 99;
  c.lifestyle = cushion < 1 || st.overdraft.balance > 0 || st.arrears.balance > 0 ? 'frugal' : 'normal';
  if (!st.job || st.job.ending) { const j = bestJob(L, st); if (j) c.apply = j.id; }
  else { const t = topPay(L, st); if (t && t.id !== st.job.id && S(t.gross) > st.job.gross && cushion >= 1) c.apply = t.id; }
  if (st.job && !st.loans.length && st.overdraft.balance > 0 && st.overdraft.balance >= v.odRoom) {
    const amt = S(6000); if (L.loanOffer(st, amt, 24).ok) c.borrow = { amount: amt, months: 24, label: 'הלוואת גישור' };
  }
  if (st.loans.length && cushion > 4) c.repay = { loanId: st.loans[0].id, amount: Math.floor(st.household.cash - v.outgo * 3) };
  return c;
}
function spender(L, st) {
  const c = { lifestyle: st.arrears.balance > 0 ? 'normal' : 'comfortable' };
  if (!st.job || st.job.ending) { const j = L.openJobs(st).sort((a, b) => L.hireChanceBp(st, b) - L.hireChanceBp(st, a) || (a.id < b.id ? -1 : 1))[0]; if (j) c.apply = j.id; }
  if (st.job && st.loans.length < 2 && st.month % 6 === 0) {
    const amt = S(15000); if (L.loanOffer(st, amt, 36).ok) c.borrow = { amount: amt, months: 36, label: 'הלוואה לצריכה' };
  }
  return c;
}
const idle = () => ({ lifestyle: 'frugal' });
/** Every kind of choice, valid and not, from a hash of (seed, month, slot). */
function chaos(L, st) {
  const u = (slot) => { let x = (Math.imul(st.seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(st.month + 1, 0xc2b2ae35) ^ Math.imul(slot + 1, 0x27d4eb2f)) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d) >>> 0; x ^= x >>> 12; x = Math.imul(x, 0x297a2d39) >>> 0; x ^= x >>> 15; return (x >>> 0) / 4294967296; };
  const pick = (slot, arr) => arr[Math.floor(u(slot) * arr.length)];
  const c = {};
  const ls = pick(0, ['frugal', 'normal', 'comfortable', 'lavish', null, null]); if (ls) c.lifestyle = ls;
  const ap = pick(1, ['service', 'trade', 'office', 'family_firm', 'astronaut', null, null]); if (ap && (u(2) < 0.6 || !st.job)) c.apply = ap;
  if (u(3) < 0.04) c.quit = true;
  if (u(4) < 0.15) c.borrow = { amount: pick(5, [S(500), S(1000), S(3000), S(6000), S(12000), S(25000), S(60000), 123456.5]), months: pick(6, [3, 6, 12, 24, 36, 60, 72]) };
  if (u(7) < 0.15) c.repay = { loanId: st.loans.length && u(8) < 0.8 ? st.loans[Math.floor(u(9) * st.loans.length)].id : 99, amount: pick(10, [S(100), S(2000), S(50000), -5, 7.5]) };
  return c;
}
export const PLAYERS = Object.freeze({ steady, spender, idle, chaos });
export const BGS = ['rich', 'middle', 'poor'];
/** Which lives are kept as complete saves: [name, seed, bg, player, month saved]. */
export const SAVES = [
  ['steady-middle-m7', 11, 'middle', 'steady', 7], ['spender-middle-m13', 12, 'middle', 'spender', 13], ['steady-poor-loan-m5', 11, 'poor', 'steady', 5],
  ['chaos-rich-m30', 21, 'rich', 'chaos', 30], ['idle-poor-m3', 4, 'poor', 'idle', 3], ['spender-poor-m40', 23, 'poor', 'spender', 40],
  ['chaos-poor-m18', 33, 'poor', 'chaos', 18], ['steady-rich-m59', 5, 'rich', 'steady', 59],
];

/**
 * Play the golden set with the module `L` (js/lifesim/index.js).
 *   open         → extra options of generateOpening (newer code: {rules: 1} — the opening as schema 1 rolled it)
 *   prep(st)     → called on every opening before month 1 (newer code: switch the life to the schema-1 rules)
 *   project(st)  → the JSON text of the state as schema 1 would have stored it
 *   load(text)   → a state from a schema-1 save text (newer code: through the migration)
 */
export function goldenRun(L, { seeds = 200, months = 60, open = {}, prep = (st) => st, project = (st) => JSON.stringify(st), load = (text) => L.storage.parse(text).state, write = false } = {}) {
  const runs = {}; let ticks = 0;
  for (const p of Object.keys(PLAYERS)) for (const bg of BGS) for (let seed = 1; seed <= seeds; seed++) {
    const st = prep(L.generateOpening(seed, { bg, ...open })); let acc = '';
    for (let m = 1; m <= months; m++) {
      if (st.status === 'active') { L.tick(st, PLAYERS[p](L, st)); ticks++; }
      if (m === 12 || m === 36 || m === months) acc += project(st) + '\n';
    }
    runs[p + '/' + bg + '/' + seed] = sha(acc);
  }
  const saves = [];
  for (const [name, seed, bg, p, at] of SAVES) {
    let st = prep(L.generateOpening(seed, { bg, ...open }));
    for (let m = 1; m <= at && st.status === 'active'; m++) L.tick(st, PLAYERS[p](L, st));
    const text = write ? L.storage.serialize(st) : null;
    for (let m = 1; m <= 12 && st.status === 'active'; m++) L.tick(st, PLAYERS[p](L, st));
    saves.push({ name, seed, bg, player: p, month: at, text, after12: sha(project(st)) });
  }
  return { seeds, months, ticks, runs, saves };
}
/** Continue each stored schema-1 save for twelve months with the current code. → [{name, ok, loaded}] */
export function continueSaves(L, fixture, { prep = (st) => st, project = (st) => JSON.stringify(st), load = (text) => L.storage.parse(text).state } = {}) {
  return fixture.saves.map((s) => {
    let st; try { st = load(s.text); } catch (e) { st = null; }
    if (!st) return { name: s.name, ok: false, loaded: false };
    st = prep(st);
    for (let m = 1; m <= 12 && st.status === 'active'; m++) L.tick(st, PLAYERS[s.player](L, st));
    return { name: s.name, ok: sha(project(st)) === s.after12, loaded: true };
  });
}
export const readFixture = () => JSON.parse(readFileSync(FIXTURE, 'utf8'));
/** How the current code plays a schema-1 life. Schema 1 itself: as it is. */
export function optsFor(L) {
  if (L.SCHEMA === 1) return {};
  return L.legacy1;   // {prep, project, load} — js/lifesim/sim/legacy.js
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const L = await import('../js/lifesim/index.js');
  if (process.argv.includes('--write')) {
    if (L.SCHEMA !== 1) { console.error('refused: the golden fixture is the record of schema 1 and can only be written by schema-1 code'); process.exit(2); }
    const g = goldenRun(L, { write: true });
    writeFileSync(FIXTURE, JSON.stringify({ note: 'schema-1 golden states — written once by tools/lifesim-golden.mjs on commit f2d4b97 (one-file sim.js). Do not regenerate.', ...g }) + '\n');
    console.log(`written: ${Object.keys(g.runs).length} lives, ${g.ticks} months, ${g.saves.length} saves`);
  } else {
    const f = readFixture(); const g = goldenRun(L, optsFor(L));
    let same = 0; for (const k in f.runs) if (g.runs[k] === f.runs[k]) same++;
    console.log(`${same}/${Object.keys(f.runs).length} lives identical (${g.ticks} months)`);
    process.exit(same === Object.keys(f.runs).length ? 0 : 1);
  }
}
