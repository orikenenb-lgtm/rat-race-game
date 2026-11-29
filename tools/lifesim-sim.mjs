// מסלול חיים — batch simulation over many seeds (brief §21: "הרץ סימולציות על פני seeds רבים").
//   node tools/lifesim-sim.mjs [--seeds=500] [--months=36] [--policies=steady,spender] [--out=docs/life-sim/data/sim-500.json]
// Every seed is played once per background (the background is forced, everything else is that seed's own roll) and per policy.
// The health check (problems(): integers only, books balance, nothing impossible) runs after EVERY simulated month.
import { generateOpening, tick, problems, netWorth, chapterStatus, POLICIES } from '../js/lifesim/index.js';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const median = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]; };
const pct = (n, d) => (d ? Math.round(n * 1000 / d) / 10 : 0);

export function runBatch({ seeds = 500, months = 36, policies = ['steady', 'spender'], backgrounds = ['rich', 'middle', 'poor'], firstSeed = 1 } = {}) {
  const rows = []; const bad = []; let ticks = 0;
  for (const pol of policies) for (const bg of backgrounds) {
    const r = { policy: pol, bg, n: 0, bankrupt: 0, chapter: 0, employed12: 0, doneMonths: [], nw12: [], nwEnd: [], bankruptMonths: [], byTpl: {} };
    for (let i = 0; i < seeds; i++) {
      const seed = firstSeed + i; const st = generateOpening(seed, { bg });
      const t = (r.byTpl[st.person.tpl] ||= { n: 0, bankrupt: 0, chapter: 0 });
      for (let m = 1; m <= months && st.status === 'active'; m++) {
        tick(st, POLICIES[pol](st)); ticks++;
        const p = problems(st); if (p.length) { bad.push({ seed, bg, pol, month: st.month, p }); break; }
        if (m === 12) { r.nw12.push(netWorth(st)); if (st.job) r.employed12++; }
      }
      r.n++; t.n++;
      if (st.status === 'bankrupt') { r.bankrupt++; t.bankrupt++; r.bankruptMonths.push(st.endedMonth); }
      const c = chapterStatus(st); if (c.completedMonth != null) { r.chapter++; t.chapter++; r.doneMonths.push(c.completedMonth); }
      r.nwEnd.push(netWorth(st));
    }
    rows.push({ policy: pol, bg, n: r.n, bankruptPct: pct(r.bankrupt, r.n), chapterPct: pct(r.chapter, r.n), medianChapterMonth: median(r.doneMonths),
      employedAt12Pct: pct(r.employed12, r.n), medianNetWorth12: median(r.nw12), medianNetWorthEnd: median(r.nwEnd), medianBankruptMonth: median(r.bankruptMonths),
      byTemplate: Object.fromEntries(Object.entries(r.byTpl).map(([k, v]) => [k, { n: v.n, bankruptPct: pct(v.bankrupt, v.n), chapterPct: pct(v.chapter, v.n) }])) });
  }
  return { seeds, months, firstSeed, ticks, rows, bad };
}
const sh = (ag) => (ag == null ? '—' : '₪' + Math.round(ag / 100).toLocaleString('en-US'));
export function table(res) {
  const head = '| policy | background | n | bankrupt % | chapter 1 opened % | median month opened | employed at month 12 % | median net worth m12 | median net worth end |\n|---|---|---|---|---|---|---|---|---|';
  return head + '\n' + res.rows.map((r) => `| ${r.policy} | ${r.bg} | ${r.n} | ${r.bankruptPct} | ${r.chapterPct} | ${r.medianChapterMonth ?? '—'} | ${r.employedAt12Pct} | ${sh(r.medianNetWorth12)} | ${sh(r.medianNetWorthEnd)} |`).join('\n');
}
export function templateTable(res) {
  const out = ['| policy | template | n | bankrupt % | chapter 1 opened % |', '|---|---|---|---|---|'];
  for (const r of res.rows) for (const [k, v] of Object.entries(r.byTemplate).sort()) out.push(`| ${r.policy} | ${k} | ${v.n} | ${v.bankruptPct} | ${v.chapterPct} |`);
  return out.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : d; };
  const res = runBatch({ seeds: +arg('seeds', 500), months: +arg('months', 36), policies: arg('policies', 'steady,spender').split(',') });
  console.log(table(res)); console.log(); console.log(templateTable(res));
  console.log(`\n${res.ticks} simulated months, ${res.bad.length} unhealthy states`);
  const out = arg('out', ''); if (out) { writeFileSync(out, JSON.stringify(res, null, 1) + '\n'); console.log('written: ' + out); }
  process.exit(res.bad.length ? 1 : 0);
}
