// מסלול חיים — pacing measurement (rules 6): when each chapter opens / completes, how many board turns it takes, and how many of
// those turns carry no decision.  Two stages, so the heavy one runs once:
//   node tools/lifesim-pacing.mjs collect --out=/tmp/raw.json [--seeds=100] [--months=480] [--styles=steady,random,greedy] [--tracks=…] [--bgs=middle]
//   node tools/lifesim-pacing.mjs table --in=/tmp/raw.json --out=docs/life-sim/data/pacing-before.json [--sched=engine|fixed5]
// COLLECT plays the same scripted lives as tools/lifesim-chapters.mjs (the real engine, chapters 4–16 in order) and keeps, per life, the day
// every chapter opened / completed and the days of the one-off scheduled items (not pay/bills) that fired.
// TABLE turns that timeline into board turns under a turn-length schedule. The bots never roll a die, so the turn count is the clock:
// a turn of L days is played for every L days of the chapter being played. A turn is MEANINGFUL when it crosses a pay day, a bills day or
// a scheduled item, or lands on a square that asks for a decision (the real ring's share of scene squares, wanted errands and chapter
// places, DEC below); the rest are quiet turns. With the quiet-stretch skip the player plays at most SKIP_AFTER quiet turns of a stretch and
// then presses the one button, which counts as one (meaningful) action.
import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { life } from './lifesim-chapters.mjs';
import * as L from '../js/lifesim/index.js';

const CH = 16, MD = 30;
const med = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const pct = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : null; };
export const ringShare = (n) => {                        // the share of the 24 ring squares that ask for a decision when chapter n is played
  const sceneSq = 5, errands = 6, places = n >= 4 ? Math.min(6, n - 3) : 0;
  return (sceneSq + (errands - places) * (2 / 6) + places) / 24;
};
export function collect({ seeds = 100, months = 480, styles = ['steady', 'random', 'greedy'], tracks = ['career', 'career+', 'assets', 'business', 'mixed'], bgs = ['middle'], rules = 6 } = {}) {
  const lives = [];
  for (const style of styles) for (const track of tracks) for (const bg of bgs) for (let s = 1; s <= seeds; s++) {
    const items = [];
    const r = life(s, bg, track, months, style, { story: true, rules, stop: (st) => { for (const x of (st.clock.last ? st.clock.last.rows : [])) if (x.kind !== 'payday' && x.kind !== 'bills') items.push(x.day); return false; } });
    const open = { 1: 0 }, done = {};
    for (let n = 2; n <= CH; n++) { if (r['opened' + n] != null) open[n] = r['opened' + n]; }
    for (let n = 1; n <= CH; n++) { const d = n <= 2 ? r['opened' + (n + 1)] : r['done' + n]; if (d != null) done[n] = d; }
    lives.push({ style, track, bg, seed: s, open, done, items: [...new Set(items)].sort((a, b) => a - b), end: months });
  }
  return { note: 'raw pacing timeline (months) per life', seeds, months, rules, lives };
}
/** turn length in days of chapter n under a schedule */
export const SCHED = { fixed5: () => 5, engine: (n) => (L.CAL.turnDaysFor ? L.CAL.turnDaysFor(n, 6) : 5) };
/** Walk one life's chapter n from day a to day b in turns of len L. → {turns, quiet, played} (`quiet` = turns with no decision, `played` = turns the player plays with the skip). */
function walk(life, n, a, b, Ld, skipAfter) {
  let turns = 0, quiet = 0, played = 0, run = 0; const f = ringShare(n), items = life.items;
  let ii = 0; while (ii < items.length && items[ii] < a) ii++;
  for (let d = a; d < b; d += Ld) {
    const e = Math.min(b, d + Ld); turns++;
    let ev = false;
    for (let m = Math.floor(d / MD); m * MD < e; m++) { const p = m * MD, bl = m * MD + 9; if ((p >= d && p < e) || (bl >= d && bl < e)) ev = true; }
    while (ii < items.length && items[ii] < e) { if (items[ii] >= d) ev = true; ii++; }
    // a quiet turn is one without an event and whose landing is not a decision square: expected share (1 - f), counted fractionally
    const q = ev ? 0 : 1 - f; quiet += q;
    if (ev || skipAfter == null) { played++; run = 0; }
    else { if (run < skipAfter) { played++; run++; } else { if (run === skipAfter) { played++; run++; } /* the button press itself, one action; later quiet turns of the stretch are skipped */ } }
  }
  return { turns, quiet, played };
}
export function table(raw, sched = 'engine', skipAfter = null) {
  const f = SCHED[sched] || SCHED.engine, out = { note: 'pacing table (median life; day = 30 * month)', sched, skipAfter, seeds: raw.seeds, rules: raw.rules, rows: [] };
  const by = {};
  for (const l of raw.lives) { const k = l.style + '/' + l.track; (by[k] = by[k] || []).push(l); }
  const chapters = [];
  for (let n = 1; n <= CH; n++) {
    const L0 = f(n), per = { n, turnDays: L0 };
    const open = [], done = [], dur = [], turns = [], idle = [];
    let quietT = 0, allT = 0, playedT = 0;
    for (const l of raw.lives) {
      if (l.open[n] == null) continue;
      open.push(l.open[n]);
      if (l.done[n] != null) {
        done.push(l.done[n]); dur.push(l.done[n] - l.open[n]);
        const w = walk(l, n, l.open[n] * MD, l.done[n] * MD, L0, skipAfter);
        turns.push(w.turns); quietT += w.quiet; allT += w.turns; playedT += w.played;
      }
    }
    per.reached = open.length; per.completed = done.length; per.completePctOfReached = open.length ? Math.round(done.length * 1000 / open.length) / 10 : null;
    per.openMonthMedian = med(open); per.doneMonthMedian = med(done); per.durationMonthsMedian = med(dur); per.durationP90 = pct(dur, 0.9);
    per.turnsMedian = med(turns); per.idleShare = allT ? Math.round(quietT * 1000 / allT) / 10 : null;
    per.idleShareWithSkip = skipAfter == null || !allT ? null : Math.round(Math.max(0, quietT - (allT - playedT)) * 1000 / Math.max(1, playedT)) / 10;
    chapters.push(per);
  }
  out.chapters = chapters;
  // cumulative turns to the end of chapter n for lives that finished it (median)
  const cum = {};
  for (const n of [4, 9, 16]) {
    const v = [];
    for (const l of raw.lives) if (l.done[n] != null) { let t = 0; for (let c = 1; c <= n; c++) { const a = (c === 1 ? 0 : l.open[c]) * MD, b = (l.done[c] != null ? l.done[c] : l.end) * MD; t += walk(l, c, a, b, f(c), skipAfter).turns; } v.push(t); }
    cum['turnsToEndOf' + n] = { median: med(v), p90: pct(v, 0.9), n: v.length };
  }
  out.cumulative = cum;
  const ch = (n) => chapters[n - 1];
  out.headline = { month_done9_median: ch(9).doneMonthMedian, month_done16_median: ch(16).doneMonthMedian, turns_to_ch16_median: cum.turnsToEndOf16.median, ch16_completed_of_all_lives: Math.round(ch(16).completed * 1000 / raw.lives.length) / 10 };
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd] = process.argv.slice(2), a = (k, d) => { const x = process.argv.find((y) => y.startsWith('--' + k + '=')); return x ? x.split('=')[1] : d; };
  if (cmd === 'collect') {
    const t0 = Date.now(), raw = collect({ seeds: +a('seeds', 100), months: +a('months', 480), styles: a('styles', 'steady,random,greedy').split(','), tracks: a('tracks', 'career,career+,assets,business,mixed').split(','), bgs: a('bgs', 'middle').split(','), rules: +a('rules', 6) });
    writeFileSync(a('out', '/tmp/pacing-raw.json'), JSON.stringify(raw)); console.log('lives', raw.lives.length, ((Date.now() - t0) / 1000).toFixed(0) + ' s');
  } else if (cmd === 'table') {
    const raw = JSON.parse(readFileSync(a('in', '/tmp/pacing-raw.json'), 'utf8')), skip = a('skip', null), out = table(raw, a('sched', 'engine'), skip == null ? null : +skip);
    if (a('styles', null)) raw.lives = raw.lives.filter((l) => a('styles').split(',').includes(l.style));
    if (a('out', null)) writeFileSync(a('out'), JSON.stringify(out, null, 1) + '\n');
    console.log(JSON.stringify(out.headline)); for (const c of out.chapters) console.log(JSON.stringify(c));
    console.log(JSON.stringify(out.cumulative));
  }
}
