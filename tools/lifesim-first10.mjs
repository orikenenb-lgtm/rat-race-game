// מסלול חיים — the first ten minutes: the first board turns of a new life, through the real game (game.dispatch, story on).
//   node tools/lifesim-first10.mjs [--seeds=200] [--turns=6] [--rules=N] [--out=file.json]
// For every background × three players it reports, turn by turn: the cash in the account, how many lives are in the red
// (overdraft or an unpaid bill), whether a debt arrangement started, and whether the turn offered a MEANINGFUL AFFORDABLE
// DECISION — one of: a job that can be applied for while there is none and no application is standing · a story card on the table with at least two
// choices that can be paid for · a decision scene the pawn landed on (shop, college, estate agent, bank) with at least one
// action that is available and costs no more than the cash in hand. (The lifestyle and the time plan can always be changed;
// they are reported separately as "plan" and are NOT counted as the turn's decision.)
// Rules ≥ 5 add a fourth kind, reported on its own (`small`, and `big` = the three kinds above without it): a small spend
// the pawn landed on that is a choice — pay for it, or give it up.
// Players: careful — applies for the best job at once, spends by the cushion (bots.js steady) · easy — comfortable
// lifestyle, the easiest job (bots.js spender, without its loans) · passive — touches nothing: no application, the opening
// lifestyle, never answers a card (a player who has not understood the game yet).
// Reads only what a player sees (boardView / sceneView / storyCard). Changes nothing in the game.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from '../js/lifesim/index.js';
import { makePilot, steadyPlan } from './lifesim-pilot.mjs';
const G = L.game;
const PLAYERS = {
  careful: steadyPlan,
  easy: (st) => { const c = L.POLICIES.spender(st), out = {}; if (c.apply) out.apply = c.apply; if (c.lifestyle !== st.household.lifestyle) out.lifestyle = c.lifestyle; return out; },
  passive: () => ({}),
};
export const BGS = ['rich', 'middle', 'poor'];
const median = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; }, p10 = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length * 0.1)] : null; };
/** One life for `turns` board turns. → per turn {cash, red, arr, job, card, scene, decision} */
export function first(seed, bg, player, turns = 6, rules = 0) {
  const st = L.generateOpening(seed, { bg, ...(rules ? { rules } : {}) }), pilot = makePilot('decliner', { turns, policy: PLAYERS[player] }), out = [];
  let scene = false, small = false, turn = 0;
  const jobOpen = () => !st.job && !st.plan.apply && L.openJobs(st).length > 0;      // a job to apply for, and no application standing yet
  const cardOpen = () => { const c = G.storyCard(st); return !!c && c.choices.filter((x) => x.enabled).length >= 2; };
  let job = jobOpen(), card = cardOpen();
  for (let n = 0; n < 4000; n++) {
    const a = pilot(st); if (!a) break;
    if (st.flow.state === 'confirm' && st.flow.cur && st.flow.cur.pending && st.flow.cur.pending.scope === 'short') small = true;      // rules ≥ 5: a small spend that is a choice (pay, or give it up)
    if (st.flow.state === 'scene-active') { const v = G.sceneView(st); if (v && v.actions.some((x) => x.state === 'available' && x.type !== 'leave' && (!x.cost || (x.cost.money || 0) <= st.household.cash))) scene = true; }
    if (player !== 'passive' && st.flow.state === 'board-ready') { const c = G.storyCard(st); if (c && (!st.plan.event || st.plan.event.id !== c.id)) { const on = c.choices.filter((x) => x.enabled), d = on.find((x) => x.id === c.default) || on[0]; if (d) { G.dispatch(st, { type: 'plan', choice: { event: { id: c.id, choice: d.id } } }); } } }
    const r = G.dispatch(st, a); if (!r.ok) throw new Error('first10: ' + JSON.stringify(a) + ' refused: ' + r.reason);
    if (st.flow.state === 'board-ready' && st.board.turn > turn) {
      turn = st.board.turn;
      out.push({ cash: st.household.cash, red: st.overdraft.balance > 0 || st.arrears.balance > 0, arrears: st.arrears.balance > 0, arr: !!st.arrangement || (st.record && st.record.arrangements > 0), job, card, scene, small, decision: job || card || scene || small, big: job || card || scene, day: st.clock.day, working: !!st.job });
      scene = false; small = false; job = jobOpen(); card = cardOpen();
    }
  }
  return { turns: out, bad: L.problems(st).length };
}
export function run({ seeds = 200, turns = 6, rules = 0 } = {}) {
  const res = { note: 'the first board turns of a new life (tools/lifesim-first10.mjs); story on', seeds, turns, rules: rules || L.ECON.rules, rows: [], unhealthy: 0 };
  for (const bg of BGS) for (const player of Object.keys(PLAYERS)) {
    const lives = []; for (let s = 1; s <= seeds; s++) lives.push(first(s, bg, player, turns, rules));
    res.unhealthy += lives.reduce((n, l) => n + l.bad, 0);
    const pc = (f) => Math.round(lives.filter(f).length * 1000 / lives.length) / 10, row = { bg, player, turn: [] };
    for (let t = 0; t < turns; t++) {
      const at = lives.map((l) => l.turns[t]).filter(Boolean);
      row.turn.push({ t: t + 1, cash: Math.round(median(at.map((x) => x.cash)) / 100), cashP10: Math.round(p10(at.map((x) => x.cash)) / 100), red: Math.round(at.filter((x) => x.red).length * 1000 / at.length) / 10,
        decision: Math.round(at.filter((x) => x.decision).length * 1000 / at.length) / 10, job: Math.round(at.filter((x) => x.job).length * 1000 / at.length) / 10, card: Math.round(at.filter((x) => x.card).length * 1000 / at.length) / 10, scene: Math.round(at.filter((x) => x.scene).length * 1000 / at.length) / 10, small: Math.round(at.filter((x) => x.small).length * 1000 / at.length) / 10, big: Math.round(at.filter((x) => x.big).length * 1000 / at.length) / 10 });
    }
    row.everRed = pc((l) => l.turns.some((x) => x.red)); row.everArrears = pc((l) => l.turns.some((x) => x.arrears)); row.arrangement = pc((l) => l.turns.some((x) => x.arr));
    row.allTurnsDecision = pc((l) => l.turns.every((x) => x.decision)); row.turnsWithDecision = Math.round(lives.reduce((n, l) => n + l.turns.filter((x) => x.decision).length, 0) * 10 / lives.length) / 10;
    row.workingAtEnd = pc((l) => l.turns.length && l.turns[l.turns.length - 1].working);
    res.rows.push(row);
  }
  return res;
}
export function table(res) {
  const pad = (s, n) => String(s).padEnd(n), lines = [`${res.seeds} seeds × ${BGS.length} backgrounds × 3 players × ${res.turns} board turns (rules ${res.rules}, story on); unhealthy: ${res.unhealthy}`,
    pad('bg', 8) + pad('player', 9) + pad('cash after each turn, ₪ median (p10 of the last)', 62) + pad('in red %', 10) + pad('unpaid %', 10) + pad('arrangement %', 14) + pad('decision turns /' + res.turns, 18) + pad('all turns %', 12) + 'decision % by turn (job·card·scene of turn 1)'];
  for (const r of res.rows) lines.push(pad(r.bg, 8) + pad(r.player, 9) + pad(r.turn.map((t) => t.cash).join(' → ') + ' (' + r.turn[r.turn.length - 1].cashP10 + ')', 62) + pad(r.everRed, 10) + pad(r.everArrears, 10) + pad(r.arrangement, 14) + pad(r.turnsWithDecision, 18) + pad(r.allTurnsDecision, 12) + r.turn.map((t) => t.decision).join(' ') + ` (${r.turn[0].job}·${r.turn[0].card}·${r.turn[0].scene})`);
  return lines.join('\n');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? Number(a.split('=')[1]) : d; }, ta = process.argv.find((x) => x.startsWith('--out='));
  const res = run({ seeds: arg('seeds', 200), turns: arg('turns', 6), rules: arg('rules', 0) });
  if (ta) writeFileSync(ta.split('=')[1], JSON.stringify(res, null, 1) + '\n');
  console.log(table(res)); process.exit(res.unhealthy ? 1 : 0);
}
