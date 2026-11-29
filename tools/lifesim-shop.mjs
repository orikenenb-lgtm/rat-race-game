// מסלול חיים — the 500-seed table of the reference scene (brief v2 §27: "הרץ סימולציות על seeds רבים לאיזון").
//   node tools/lifesim-shop.mjs [--seeds=500] [--out=docs/life-sim/data/shop-500.json]
// Part 1 — the offers themselves: for every seed the first shop offer, judged by the TRUTH of the model over two years
//          (scenes/shop.js truth()): at the asking price and at the owner's lowest price.
// Part 2 — four ways to play the scene, each through the real state machine with a life that can afford any shop
//          (test capital through the ledger): what was decided, what was paid, what the deal was really worth.
// Part 3 — real lives (no test capital): can an 18-year-old of each background pay at all on the day the offer appears?
// "gain" = two-year result of the shop (every hidden fact arriving on its day) minus the price paid. ₪, whole numbers.
import * as L from '../js/lifesim/index.js';
import { inShop, makePilot, play } from './lifesim-pilot.mjs';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const { shopScene: SH } = L;
const median = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]; };
const pct = (n, d) => (d ? Math.round(n * 1000 / d) / 10 : 0), sh = (ag) => (ag == null ? null : Math.round(ag / 100));
const VERDICTS = ['good', 'fair', 'poor', 'loss'];
const share = (list) => Object.fromEntries(VERDICTS.map((v) => [v, pct(list.filter((x) => x === v).length, list.length)]));

export function shopTable({ seeds = 500, firstSeed = 1 } = {}) {
  const offers = { n: seeds, atAsk: [], atFloor: [], ask: [], trueProfit: [], statedProfit: [], honesty: {}, reason: {}, type: {}, overstated: 0, withHiddenCost: 0, withUpside: 0 };
  for (let i = 0; i < seeds; i++) {
    const inst = SH.generate(firstSeed + i, 1, 1000000, 0);
    offers.atAsk.push(SH.truth(inst, inst.ask).verdict); offers.atFloor.push(SH.truth(inst, SH.effectiveFloor(inst)).verdict);
    offers.ask.push(inst.ask); offers.trueProfit.push(inst.truth.profit); offers.statedProfit.push(inst.stated.profit);
    for (const k of ['honesty', 'reason', 'type']) offers[k][inst[k]] = (offers[k][inst[k]] || 0) + 1;
    if (inst.stated.profit > inst.truth.profit + 20000) offers.overstated++;
    const h = inst.hidden; if (h.equip.cost > 0 || h.debt > 0 || h.lease.riseBp >= 800 || h.area.kind === 'chain') offers.withHiddenCost++;
    if (h.area.kind === 'anchor' || inst.stated.profit < inst.truth.profit - 20000) offers.withUpside++;
  }
  const part1 = { n: seeds, verdictAtAskPct: share(offers.atAsk), verdictAtOwnerFloorPct: share(offers.atFloor),
    askMedian: sh(median(offers.ask)), askP10: sh(offers.ask.slice().sort((a, b) => a - b)[Math.floor(seeds * 0.1)]), askP90: sh(offers.ask.slice().sort((a, b) => a - b)[Math.floor(seeds * 0.9)]),
    trueMonthlyProfitMedian: sh(median(offers.trueProfit)), statedMonthlyProfitMedian: sh(median(offers.statedProfit)), losingShopsPct: pct(offers.trueProfit.filter((p) => p < 0).length, seeds),
    overstatedPct: pct(offers.overstated, seeds), withHiddenCostPct: pct(offers.withHiddenCost, seeds), withHiddenUpsidePct: pct(offers.withUpside, seeds), honesty: offers.honesty, reason: offers.reason, type: offers.type };

  const styles = {};
  for (const style of ['naive', 'haggler', 'careful', 'decliner']) {
    const r = { bought: 0, declined: 0, left: 0, verdicts: [], gains: [], paidBp: [], fees: [], days: [], unhealthy: 0, questions: 0 };
    for (let i = 0; i < seeds; i++) {
      const st = inShop(firstSeed + i, { bg: 'middle', cash: 20000000 }), day0 = st.clock.day, q0 = st.advisor.used;
      play(st, makePilot(style, { turns: 0 }));
      if (L.problems(st).length) r.unhealthy++;
      const inst = st.scenes.list['shop-1'];
      r.fees.push(st.ledger.entries.filter((e) => e.kind === 'inspection').reduce((s, e) => s + e.lines[0][1], 0)); r.days.push(st.clock.day - day0); r.questions += st.advisor.used - q0;
      if (inst.status === 'bought') {
        const t = SH.truth(inst, inst.result.price, { debtTransfers: inst.known.checked.debt == null, buyDay: inst.result.day });
        r.bought++; r.verdicts.push(t.verdict); r.gains.push(t.gain); r.paidBp.push(Math.round(inst.result.price * 10000 / inst.ask));
      } else if (inst.status === 'declined') r.declined++; else r.left++;
    }
    styles[style] = { boughtPct: pct(r.bought, seeds), declinedPct: pct(r.declined, seeds), leftOpenPct: pct(r.left, seeds), verdictOfBoughtPct: r.bought ? share(r.verdicts) : null,
      gainMedian: sh(median(r.gains)), gainMean: r.gains.length ? sh(r.gains.reduce((s, x) => s + x, 0) / r.gains.length) : null, priceNotBackInTwoYearsPct: pct(r.gains.filter((g) => g < 0).length, r.bought),
      paidOfAskPctMedian: r.paidBp.length ? median(r.paidBp) / 100 : null, feesMedian: sh(median(r.fees)), daysMedian: median(r.days), unhealthy: r.unhealthy };
  }

  const real = {};
  for (const bg of ['rich', 'middle', 'poor']) {
    let cash = 0, down = 0, asked = 0; const n = Math.min(seeds, 300);
    for (let i = 0; i < n; i++) {
      const st = inShop(firstSeed + i, { bg }), inst = st.scenes.list['shop-1'];
      if (st.household.cash >= inst.ask) cash++;
      if (inst.finance.ok) { asked++; if (st.household.cash >= Math.round(inst.ask * inst.finance.minDownBp / 10000)) down++; }
    }
    real[bg] = { n, canPayAskInCashPct: pct(cash, n), ownerTakesInstalmentsPct: pct(asked, n), canPayTheDownPaymentPct: pct(down, n) };
  }
  return { seeds, firstSeed, rules: L.ECON.rules, schema: L.SCHEMA, horizonMonths: L.SHOP.horizonMonths, offers: part1, styles, atAge18: real };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : d; };
  const t = shopTable({ seeds: Number(arg('seeds', 500)) }), out = arg('out', null);
  console.log(JSON.stringify(t, null, 1));
  if (out) { writeFileSync(out, JSON.stringify(t, null, 1) + '\n'); console.log('written: ' + out); }
}
