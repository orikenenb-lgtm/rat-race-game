// מסלול חיים — golden states of the schema-2 simulation (recorded before the board / clock work of schema 3).
//   node tools/lifesim-golden2.mjs --write    only possible while the core is schema 2 (run once on commit 450d491, work/life-a)
//   node tools/lifesim-golden2.mjs            compare the current code with the fixture, print the count
// Recorded: 100 seeds × 3 forced backgrounds × 5 scripted players, 48 months each, on the schema-2 rules (time blocks, energy,
// debt arrangement). Per life one SHA-256 over the JSON text of the state at months 12, 30 and 48. Plus six complete schema-2
// save texts (with the hash of the same life twelve months later) that serve as migration fixtures for 2 → 3.
// The players are FROZEN copies of js/lifesim/bots.js at 450d491 (do not edit them; bots.js may change).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const FIXTURE = new URL('../tests/fixtures/lifesim/golden-schema2.json', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 20);
const S = (x) => Math.round(x * 100);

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
  if (st.arrangement) { c.lifestyle = 'frugal'; if (cushion > 3) c.repay = { loanId: 'arrangement', amount: Math.floor(st.household.cash - v.outgo * 2) }; }
  c.plan = { extra: 0, study: 0, side: 0, people: 1 };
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
function grinder(L, st) { const c = steady(L, st); c.plan = { extra: st.job ? 2 : 0, study: 0, side: 0, people: 0 }; return c; }
function parttime(L, st) {
  const c = steady(L, st); delete c.apply;
  if (!st.job || st.job.ending) { const j = bestJob(L, st); if (j) c.apply = j.id; }
  c.hours = 'part'; return c;
}
export const PLAYERS = Object.freeze({ steady, spender, idle, grinder, parttime });
export const BGS = ['rich', 'middle', 'poor'];
export const SAVES = [
  ['steady-middle-m7', 11, 'middle', 'steady', 7], ['spender-poor-m26', 23, 'poor', 'spender', 26], ['grinder-poor-m14', 7, 'poor', 'grinder', 14],
  ['parttime-rich-m9', 5, 'rich', 'parttime', 9], ['idle-poor-m20', 4, 'poor', 'idle', 20], ['spender-middle-m40', 12, 'middle', 'spender', 40],
];

/** project(st) → the JSON text of the state as schema 2 stored it. */
export function goldenRun(L, { seeds = 100, months = 48, open = {}, project = (st) => JSON.stringify(st), write = false } = {}) {
  const runs = {}; let ticks = 0;
  for (const p of Object.keys(PLAYERS)) for (const bg of BGS) for (let seed = 1; seed <= seeds; seed++) {
    const st = L.generateOpening(seed, { bg, ...open }); let acc = '';
    for (let m = 1; m <= months; m++) {
      if (st.status === 'active') { L.tick(st, PLAYERS[p](L, st)); ticks++; }
      if (m === 12 || m === 30 || m === months) acc += project(st) + '\n';
    }
    runs[p + '/' + bg + '/' + seed] = sha(acc);
  }
  const saves = [];
  for (const [name, seed, bg, p, at] of SAVES) {
    const st = L.generateOpening(seed, { bg, ...open });
    for (let m = 1; m <= at && st.status === 'active'; m++) L.tick(st, PLAYERS[p](L, st));
    const text = write ? L.storage.serialize(st) : null;
    for (let m = 1; m <= 12 && st.status === 'active'; m++) L.tick(st, PLAYERS[p](L, st));
    saves.push({ name, seed, bg, player: p, month: at, text, after12: sha(project(st)) });
  }
  return { seeds, months, ticks, runs, saves };
}
export function continueSaves(L, fixture, { project = (st) => JSON.stringify(st) } = {}) {
  return fixture.saves.map((s) => {
    const r = L.storage.parse(s.text); if (!r.ok) return { name: s.name, ok: false, loaded: false, reason: r.reason };
    const st = r.state;
    for (let m = 1; m <= 12 && st.status === 'active'; m++) L.tick(st, PLAYERS[s.player](L, st));
    return { name: s.name, ok: sha(project(st)) === s.after12, loaded: true, migrated: r.migrated, state: st };
  });
}
export const readFixture = () => JSON.parse(readFileSync(FIXTURE, 'utf8'));
/** How the current code plays a schema-2 life: the opening and the economy of rules 2, projected to the schema-2 shape. */
export const optsFor = (L) => (L.SCHEMA === 2 ? {} : L.legacy2 || { project: (st) => JSON.stringify(L.toSchema2(st)) });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const L = await import('../js/lifesim/index.js');
  if (process.argv.includes('--write')) {
    if (L.SCHEMA !== 2) { console.error('refused: the fixture is the record of schema 2 and can only be written by schema-2 code'); process.exit(2); }
    const g = goldenRun(L, { write: true });
    writeFileSync(FIXTURE, JSON.stringify({ note: 'schema-2 golden states — written once by tools/lifesim-golden2.mjs on commit 450d491 (work/life-a). Do not regenerate.', ...g }) + '\n');
    console.log(`written: ${Object.keys(g.runs).length} lives, ${g.ticks} months, ${g.saves.length} saves`);
  } else {
    const f = readFixture(); const g = goldenRun(L, optsFor(L));
    let same = 0; for (const k in f.runs) if (g.runs[k] === f.runs[k]) same++;
    console.log(`${same}/${Object.keys(f.runs).length} lives identical (${g.ticks} months)`);
    process.exit(same === Object.keys(f.runs).length ? 0 : 1);
  }
}
