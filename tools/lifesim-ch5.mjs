#!/usr/bin/env node
// מסלול חיים — balance of chapter 5 ("עובדים"). Chapter 4 is not on every branch, so every life is played by tools/lifesim-chapters.mjs through
// chapters 1–3 up to the day chapter 3 is completed (`stop`), then put into chapter 5 by the test seam (tests/lib/lifesim_ch5_seam.mjs: the state
// at the end of chapter 3, chapter 4 stepped over) and played on for `--months` months by the policies below. Usage:
//   node tools/lifesim-ch5.mjs [--seeds=200] [--months=72] [--styles=cautious,steady,greedy,random] [--bgs=rich,middle,poor] [--tracks=mixed,business,career+] [--out=file.json]
// Policies (what a goal-seeking player does with the staff; the cards are answered as in the chapters harness):
//   cautious  opens a stall when it has none and a year of reserve; hires the younger employee only with six months of the whole payroll in the account
//   steady    stall at six months of reserve; hires the younger employee at three months; the experienced one after a year, with a year's payroll
//   greedy    stall and both employees as soon as the fee is there
//   random    hires when a hash says so
import { life, BGS } from './lifesim-chapters.mjs';
import * as L from '../js/lifesim/index.js';
import * as W from '../tests/lib/lifesim_world.mjs';
import { withSeam, startChapter5 } from '../tests/lib/lifesim_ch5_seam.mjs';
import * as SF from '../js/lifesim/sim/staff.js';
import { monthlyOutgo } from '../js/lifesim/sim/credit.js';
import { mix32, hashStr } from '../js/lifesim/rng.js';
import { writeFileSync } from 'node:fs';
const { game: G, CAL } = L;
const u = (st, tag) => mix32((st.seed ^ hashStr(tag)) >>> 0) / 4294967296;
const payroll = (st) => SF.activeStaff(st).reduce((t, e) => t + SF.monthCost(e), 0);
const shop = (st) => st.assets.some((a) => a.kind === 'business' && a.status === 'active');
function hiring(st, style) {
  const cash = st.household.cash, out = monthlyOutgo(st), k = (n) => n * (out + payroll(st) + 400000), q = (s) => (SF.quote(st, s).monthly || 0);
  const age = st.month - st.world.opened[5];
  if (!shop(st)) { const r = { cautious: 12, steady: 6, greedy: 1, random: 4 }[style]; if (cash >= 800000 + r * out && (style !== 'random' || u(st, 'stall:' + st.month) < 0.15)) SF.openStall(st); return; }
  const want = (slot, months) => SF.canHire(st, slot).ok && cash >= SF.quote(st, slot).fee + months * (out + payroll(st) + q(slot));
  if (style === 'cautious') { if (want('f', 6)) SF.hire(st, 'f'); }
  else if (style === 'steady') { if (want('f', 3)) SF.hire(st, 'f'); else if (age >= 12 && want('m', 12)) SF.hire(st, 'm'); }
  else if (style === 'greedy') { if (want('f', 1)) SF.hire(st, 'f'); if (want('m', 1)) SF.hire(st, 'm'); }
  else if (u(st, 'hire:' + st.month) < 0.2) { const slot = u(st, 'slot:' + st.month) < 0.7 ? 'f' : 'm'; if (want(slot, 1)) SF.hire(st, slot); }
}
function answer(st, style) {
  const c = G.storyCard(st); if (!c) return; const on = c.choices.filter((x) => x.enabled); if (!on.length) return;
  const cash = (x) => (x.now ? x.now.cash : 0), def = on.find((x) => x.id === c.default) || null;
  const least = () => on.slice().sort((a, b) => cash(b) - cash(a))[0], most = () => on.slice().sort((a, b) => cash(a) - cash(b))[0];
  let pick;
  if (style === 'steady') pick = on.find((x) => x.kind === 'check') || def || least(); else if (style === 'cautious') pick = least(); else if (style === 'greedy') pick = most();
  else { if (u(st, 'card:' + st.month) < 0.33) return; pick = on[Math.floor(u(st, 'pick:' + st.month) * on.length)]; }
  st.plan.event = { id: c.id, choice: pick.id };
}
export function chapter5(st, style, months) {
  startChapter5(st); const st0 = { month: st.month }, w = st.world;
  for (let m = 0; m < months && st.status === 'active'; m++) {
    delete st.plan.move; Object.assign(st.plan, W.steady(st)); answer(st, style); hiring(st, style); G.advance(st, CAL.monthDays);
    if (w.goals[5].completed != null) break;
  }
  const g = w.goals[5], s = w.staff;
  return { done: g.completed != null, month: g.completed == null ? null : g.completed - st0.month, goals: Object.keys(g.done), hired: s ? s.c.hired : 0, late: s ? s.c.late : 0, ended: s ? s.list.filter((e) => e.status === 'ended').length : 0, sev: s ? s.list.reduce((t, e) => t + e.sev, 0) : 0,
    active: s ? s.list.filter((e) => e.status === 'active').length : 0, alive: st.status === 'active', problems: L.problems(st).length, nw: L.netWorth(st) };
}
export function run({ seeds = 200, months = 72, styles = ['cautious', 'steady', 'greedy', 'random'], bgs = BGS, tracks = ['mixed', 'business', 'career+'] } = {}) {
  const rows = [];
  withSeam(() => {
    for (const style of styles) for (const bg of bgs) {
      const res = []; let tried = 0;
      for (const track of tracks) for (let seed = 1; seed <= seeds; seed++) {
        tried++; let r = null;
        life(seed, bg, track, 140, style === 'cautious' ? 'cautious' : style, { stop: (st) => st.world.goals[3] && st.world.goals[3].completed != null, peek: (st) => { if (st.world.goals[3] && st.world.goals[3].completed != null && st.status === 'active') r = chapter5(st, style, months); } });
        if (r) res.push(r);
      }
      const pct = (f) => (res.length ? Math.round(res.filter(f).length * 1000 / res.length) / 10 : null), avg = (f) => (res.length ? Math.round(res.reduce((t, x) => t + f(x), 0) * 10 / res.length) / 10 : null);
      const miss = {}; for (const id of ['payroll', 'tenure', 'cushion', 'clean', 'grow', 'steady']) miss[id] = pct((x) => !x.goals.includes(id));
      rows.push({ style, bg, reached: Math.round(res.length * 1000 / tried) / 10, n: res.length, done: pct((x) => x.done), hired: pct((x) => x.hired > 0), late: avg((x) => x.late), ended: avg((x) => x.ended), problems: res.reduce((t, x) => t + x.problems, 0), missing: miss });
    }
  });
  return { note: 'chapter 5 on lives that completed chapter 3 (tools/lifesim-ch5.mjs)', seeds, months, rows };
}
if (process.argv[1] && process.argv[1].endsWith('lifesim-ch5.mjs')) {
  const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : d; };
  const t0 = Date.now(), out = run({ seeds: Number(arg('seeds', 200)), months: Number(arg('months', 72)), styles: arg('styles', 'cautious,steady,greedy,random').split(','), bgs: arg('bgs', 'rich,middle,poor').split(','), tracks: arg('tracks', 'mixed,business,career+').split(',') });
  console.log('style     bg      reached  n    done%  hired%  late  ended  problems  missing(%)'); for (const r of out.rows) console.log([r.style.padEnd(9), r.bg.padEnd(7), String(r.reached).padStart(6), String(r.n).padStart(5), String(r.done).padStart(6), String(r.hired).padStart(7), String(r.late).padStart(5), String(r.ended).padStart(6), String(r.problems).padStart(8), JSON.stringify(r.missing)].join(' '));
  console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s'); if (arg('out', '')) writeFileSync(arg('out', ''), JSON.stringify(out, null, 1));
}
