// מסלול חיים — batch simulation over many seeds (brief §21: "הרץ סימולציות על פני seeds רבים").
//   node tools/lifesim-sim.mjs [--seeds=500] [--months=36] [--policies=steady,spender,idle,grinder,parttime] [--out=docs/life-sim/data/sim-500-s2.json]
// "collapse" = the life reached a debt arrangement at least once (rules ≥ 2; on rules 1 it was the end of the game).
// "recovered" = of those, the share with no running arrangement and no unpaid bills at the end.
// Time columns: share of lived months that ended with low energy (≤ 3), share of lives that had to give up an activity at
// least once (energy 0), median energy at the end.
// Every seed is played once per background (the background is forced, everything else is that seed's own roll) and per policy.
// The health check (problems(): integers only, books balance, nothing impossible) runs after EVERY simulated month.
import { generateOpening, tick, problems, netWorth, liabilities, chapterStatus, POLICIES } from '../js/lifesim/index.js';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const median = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]; };
const pct = (n, d) => (d ? Math.round(n * 1000 / d) / 10 : 0);

export function runBatch({ seeds = 500, months = 36, policies = ['steady', 'spender'], backgrounds = ['rich', 'middle', 'poor'], firstSeed = 1 } = {}) {
  const rows = []; const bad = []; let ticks = 0;
  for (const pol of policies) for (const bg of backgrounds) {
    const r = { policy: pol, bg, n: 0, bankrupt: 0, recovered: 0, arrangements: 0, chapter: 0, employed12: 0, doneMonths: [], nw12: [], nwEnd: [], bankruptMonths: [], byTpl: {},
      lived: 0, low: 0, dropLives: 0, drops: 0, energyEnd: [], rejected: 0, hard: 0, gap: 0, ch12: 0, debtEnd: [], debtMax: [], maxArr: 0 };
    for (let i = 0; i < seeds; i++) {
      const seed = firstSeed + i; const st = generateOpening(seed, { bg });
      const t = (r.byTpl[st.person.tpl] ||= { n: 0, bankrupt: 0, chapter: 0 });
      let firstCollapse = null, drops = 0, hard = false, worked = false, gap = false, debtMax = 0;
      for (let m = 1; m <= months && st.status === 'active'; m++) {
        const e0 = st.work.employedMonths; tick(st, POLICIES[pol](st)); ticks++; r.lived++;
        if (st.work.employedMonths > e0) worked = true; else if (worked) gap = true;                       // a month without a salary after the first one
        if (st.overdraft.balance > 0 || st.arrears.balance > 0) hard = true;                                // a month that ended in the red
        debtMax = Math.max(debtMax, liabilities(st)); if (m === 12 && st.goals.completedMonth != null) r.ch12++;
        const p = problems(st); if (p.length) { bad.push({ seed, bg, pol, month: st.month, p }); break; }
        if (m === 12) { r.nw12.push(netWorth(st)); if (st.job) r.employed12++; }
        if (firstCollapse == null && (st.arrangement || st.status === 'bankrupt')) firstCollapse = st.month;
        const L = st.time.last; if (L && L.m === st.month) { if (L.energy.after <= 3) r.low++; if (L.dropped) drops++; if (L.rejected.length) r.rejected++; }
      }
      r.n++; t.n++; if (hard) r.hard++; if (gap) r.gap++; r.debtEnd.push(liabilities(st)); r.debtMax.push(debtMax); r.maxArr = Math.max(r.maxArr, st.record.arrangements);
      if (firstCollapse != null) { r.bankrupt++; t.bankrupt++; r.bankruptMonths.push(firstCollapse); r.arrangements += st.record.arrangements;
        if (st.status === 'active' && !st.arrangement && st.arrears.balance === 0) r.recovered++; }
      if (drops) { r.dropLives++; r.drops += drops; }
      r.energyEnd.push(st.time.energy);
      const c = chapterStatus(st); if (c.completedMonth != null) { r.chapter++; t.chapter++; r.doneMonths.push(c.completedMonth); }
      r.nwEnd.push(netWorth(st));
    }
    rows.push({ policy: pol, bg, n: r.n, collapsePct: pct(r.bankrupt, r.n), recoveredPct: pct(r.recovered, r.bankrupt), arrangementsPerCollapsed: r.bankrupt ? Math.round(r.arrangements * 10 / r.bankrupt) / 10 : 0,
      chapterPct: pct(r.chapter, r.n), chapterBy12Pct: pct(r.ch12, r.n), medianChapterMonth: median(r.doneMonths), hardMonthPct: pct(r.hard, r.n), jobGapPct: pct(r.gap, r.n),
      medianDebtEnd: median(r.debtEnd), maxDebtEver: Math.max(...r.debtMax), maxArrangementsInALife: r.maxArr,
      employedAt12Pct: pct(r.employed12, r.n), medianNetWorth12: median(r.nw12), medianNetWorthEnd: median(r.nwEnd), medianCollapseMonth: median(r.bankruptMonths),
      monthsLived: r.lived, lowEnergyMonthsPct: pct(r.low, r.lived), burnoutLivesPct: pct(r.dropLives, r.n), burnoutMonths: r.drops, medianEnergyEnd: median(r.energyEnd), rejectedPlanMonths: r.rejected,
      byTemplate: Object.fromEntries(Object.entries(r.byTpl).map(([k, v]) => [k, { n: v.n, collapsePct: pct(v.bankrupt, v.n), chapterPct: pct(v.chapter, v.n) }])) });
  }
  return { seeds, months, firstSeed, ticks, rows, bad };
}
const sh = (ag) => (ag == null ? '—' : '₪' + Math.round(ag / 100).toLocaleString('en-US'));
export function table(res) {
  const head = '| policy | background | n | collapse % | recovered % of collapsed | chapter 1 opened % | median month opened | employed at month 12 % | median net worth m12 | median net worth end | low-energy months % | lives with a given-up activity % | median energy at end |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|';
  return head + '\n' + res.rows.map((r) => `| ${r.policy} | ${r.bg} | ${r.n} | ${r.collapsePct} | ${r.collapsePct ? r.recoveredPct : '—'} | ${r.chapterPct} | ${r.medianChapterMonth ?? '—'} | ${r.employedAt12Pct} | ${sh(r.medianNetWorth12)} | ${sh(r.medianNetWorthEnd)} | ${r.lowEnergyMonthsPct} | ${r.burnoutLivesPct} | ${r.medianEnergyEnd} |`).join('\n');
}
/** The measures the balance targets of rules 3 are stated in (03-ECONOMY §16). */
export function riskTable(res) {
  const out = ['| policy | background | a month in the red % | a month without a salary % | debt arrangement % | recovered % | chapter by month 12 % | chapter by the end % | median net worth end | median debt end | largest debt ever | most arrangements in one life |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  for (const r of res.rows) out.push(`| ${r.policy} | ${r.bg} | ${r.hardMonthPct} | ${r.jobGapPct} | ${r.collapsePct} | ${r.collapsePct ? r.recoveredPct : '—'} | ${r.chapterBy12Pct} | ${r.chapterPct} | ${sh(r.medianNetWorthEnd)} | ${sh(r.medianDebtEnd)} | ${sh(r.maxDebtEver)} | ${r.maxArrangementsInALife} |`);
  return out.join('\n');
}
export function templateTable(res) {
  const out = ['| policy | template | n | collapse % | chapter 1 opened % |', '|---|---|---|---|---|'];
  for (const r of res.rows) for (const [k, v] of Object.entries(r.byTemplate).sort()) out.push(`| ${r.policy} | ${k} | ${v.n} | ${v.collapsePct} | ${v.chapterPct} |`);
  return out.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : d; };
  const res = runBatch({ seeds: +arg('seeds', 500), months: +arg('months', 36), policies: arg('policies', 'steady,spender').split(',') });
  console.log(table(res)); console.log(); console.log(riskTable(res)); console.log(); console.log(templateTable(res));
  console.log(`\n${res.ticks} simulated months, ${res.bad.length} unhealthy states`);
  const out = arg('out', ''); if (out) { writeFileSync(out, JSON.stringify(res, null, 1) + '\n'); console.log('written: ' + out); }
  process.exit(res.bad.length ? 1 : 0);
}
