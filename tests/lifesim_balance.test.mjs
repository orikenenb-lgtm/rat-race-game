// מסלול חיים — the balance pass of rules 5 (docs/life-sim/03-ECONOMY.md §19, docs/life-sim/data/balance-log.md).
// Run: node tests/lifesim_balance.test.mjs      (about a minute; the 15,000-life table is section J of lifesim_chapters.test.mjs)
// Pure Node. Sections:
//   A  a life keeps the economy it started with: the golden lives of rules 3, 4 and 5 (tools/lifesim-golden6.mjs) are byte-identical
//   B  every number of ECON.v5 is read ONLY by a life on rules ≥ 5 — the same state on rules 4 gives the rules-4 result
//   C  upgradeRules moves a rules-4 life to rules 5, healthy
//   D  the first board turns (tools/lifesim-first10.mjs): nobody is in the red before the first bills day, and the first
//      bills day of a poor background no longer ends with an unpaid bill for half of the careful players
import { L, G, harness, month, steady, employed, clone, forceChapter } from './lib/lifesim_world.mjs';
import * as credit from '../js/lifesim/sim/credit.js';
import { goldenRun, readFixture, hasFixture } from '../tools/lifesim-golden6.mjs';
import { run as first10 } from '../tools/lifesim-first10.mjs';

const { ok, eq, done } = harness();
const S = (x) => x * 100, V5 = L.ECON.v5, M = L.money;
const on = (st, rules) => { const c = clone(st); c.rules = rules; return c; };

/* ------------------------------------------------------------------ A. golden lives by rules number */
{
  for (const n of [3, 4, 5, 6]) {
    ok(hasFixture(n), `A the golden lives of rules ${n} are recorded (tests/fixtures/lifesim/golden-rules${n}.json)`);
    if (!hasFixture(n)) continue;
    const f = readFixture(n), g = goldenRun(L, n), keys = Object.keys(f.runs), exempt = (k) => n === 6 && g.reached && g.reached.has(k.split('/').slice(0, 3).join('/')), diff = keys.filter((k) => g.runs[k] !== f.runs[k] && !exempt(k));   // [life-ch] rules 6: a life that opened chapter 4 plays a new chapter, the others are byte-identical
    eq([keys.length, diff.length], [720, 0], `A rules ${n}: 240 lives × 3 marks through game.advance with the story on — every state byte-identical to the record` + (diff.length ? ` (first: ${diff[0]})` : ''));
  }
  eq([L.ECON.rules, !!L.RULES[5].v5, !!L.RULES[5].v4, !!L.RULES[4].v5, !!L.RULES[6].v6, !!L.RULES[6].v5, !!L.RULES[5].v6], [6, true, true, false, true, true, false], 'A a new life starts on rules 6: everything of rules 5 (v4, v5) plus v6; rules 4 has no v5 and rules 5 no v6');
}

/* ------------------------------------------------------------------ B. every lever is gated by the rules number */
{
  // B1 the overdraft frame of someone with no pay yet
  let same = 0, lim4 = new Set(), lim5 = new Set();
  for (let seed = 1; seed <= 30; seed++) {
    const a = L.generateOpening(seed, { bg: 'poor', rules: 4 }), b = L.generateOpening(seed, { bg: 'poor' });
    lim4.add(a.overdraft.limit); lim5.add(b.overdraft.limit);
    const strip = (st) => { const c = clone(st); delete c.rules; c.overdraft.limit = 0; return JSON.stringify(c); };
    if (strip(a) === strip(b)) same++;
  }
  eq([[...lim4], [...lim5], same], [[S(L.ECON.credit.overdraftBase)], [S(V5.overdraftBase)], 30], `B1 the opening of rules 5 is the opening of rules 4 with one number changed: the overdraft frame before the first pay is ₪${V5.overdraftBase} (rules 4: ₪${L.ECON.credit.overdraftBase})`);
  ok(V5.overdraftBase > L.ECON.credit.overdraftBase && V5.overdraftBase <= 4000, 'B1 … more than before and still a small frame (at most ₪4,000)');

  // B2 the living costs of a room in a shared flat
  const base = employed(7, { bg: 'poor' }); base.household.housing.kind = 'room';
  const ix = (x) => M.indexed(S(x), base.macro.cpiPpm), r5 = on(base, 5), r4 = on(base, 4);
  eq(['frugal', 'normal', 'comfortable'].map((l) => L.livingCost(r5, l) - L.livingCost(r4, l)), ['frugal', 'normal', 'comfortable'].map((l) => ix(V5.roomLiving[l]) - ix(L.ECON.living.room[l])), 'B2 a room in a shared flat: rules 5 reads ECON.v5.roomLiving, rules 4 the old table');
  eq([V5.roomLiving.frugal, V5.roomLiving.normal, V5.roomLiving.comfortable], [L.ECON.living.room.frugal, L.ECON.living.rent.normal, L.ECON.living.rent.comfortable], 'B2 a room splits the rent, not the life: a frugal month costs what it did, a normal or comfortable month costs what it costs in a place of one\'s own');
  { const own5 = on(base, 5), own4 = on(base, 4); own5.household.housing.kind = own4.household.housing.kind = 'rent';
    eq(L.livingCost(own5, 'normal'), L.livingCost(own4, 'normal'), 'B2 a place of one\'s own costs the same on both rules'); }

  // B3 the lifestyle grows with the pay of the extra shifts too
  const w = forceChapter(employed(9, { bg: 'middle' }), 2); w.job.gross = w.job.base = S(10000); w.job.hours = 'full';
  const withExtra = (rules, extra) => { const c = on(w, rules); c.time.plan.extra = extra; return credit.lifestyleCreep(c, 'normal'); };
  const add = M.pctBp(L.netPay(S(10000) + 2 * Math.floor(S(10000) / L.ECON.time.extra.payDivisor)) - L.netPay(S(10000)), L.ECON.v4.creep.bp.normal);
  eq([withExtra(5, 2) - withExtra(5, 0), withExtra(4, 2) - withExtra(4, 0), withExtra(5, 0) - withExtra(4, 0)], [M.pctBp(add, V5.creepExtraBp), 0, 0], `B3 two planned extra shifts at ₪10,000 gross: a normal month costs ₪${Math.round(M.pctBp(add, V5.creepExtraBp) / 100)} more on rules 5 and nothing more on rules 4; without extra shifts the two rules agree`);
  { const c = on(w, 5); c.time.plan.extra = 2; eq(credit.lifestyleCreep(c, 'frugal'), 0, 'B3 a frugal month still costs the table alone'); }

  // B4 property prices: the path of rules 5 falls in a slowdown and swings more; the fund's path is the same on both rules
  const path = (rules, regime) => { const d = [], fund = []; for (let seed = 1; seed <= 150; seed++) { const st = L.generateOpening(seed, { bg: 'middle', rules }); st.macro.regime = regime; st.month = 5; st.world.market.m = 4; const p0 = st.world.market.propPpm, f0 = st.world.market.fundPpm; L.invest.stepMarket(st); d.push((st.world.market.propPpm - p0) / 100); fund.push(st.world.market.fundPpm - f0); } return { avg: d.reduce((a, b) => a + b, 0) / d.length, lo: Math.min(...d), hi: Math.max(...d), fund: JSON.stringify(fund) }; };
  for (const reg of ['boom', 'normal', 'slow']) {
    const a = path(4, reg), b = path(5, reg), want4 = L.MARKET.prop.driftBp[reg], want5 = V5.prop.driftBp[reg];
    ok(Math.abs(a.avg - want4) <= 8 && Math.abs(b.avg - want5) <= 14, `B4 ${reg}: the average month of property is ${a.avg.toFixed(0)} bp on rules 4 (${want4}) and ${b.avg.toFixed(0)} bp on rules 5 (${want5})`);
    ok(b.hi - b.lo > (a.hi - a.lo) * 1.5 && b.hi - b.lo <= 2 * V5.prop.noiseBp + 2, `B4 ${reg}: a month swings within ±${V5.prop.noiseBp} bp on rules 5 (rules 4: ±${L.MARKET.prop.noiseBp})`);
    eq(a.fund, b.fund, `B4 ${reg}: the fund moves exactly as on rules 4 (its swing was measured and left alone)`);
  }
  ok(V5.prop.driftBp.slow < 0 && V5.prop.driftBp.slow >= -100 && V5.prop.driftBp.boom <= 100, 'B4 a slowdown takes less than 1 % a month off property, a boom adds less than 1 %');

  // B5 a shop sells with the economy
  const shop = employed(11, { bg: 'middle' }), a = { sub: 77, months: 4, cpiAt: shop.macro.cpiPpm, model: { rev: S(24000), cogsBp: 6000, rent: S(2400), wages: S(3200), other: S(700) } };
  const rev = (rules, regime) => { const c = on(shop, rules); c.macro.regime = regime; return L.business.monthResult(c, a).rev; };
  for (const reg of ['boom', 'normal', 'slow']) eq([rev(5, reg), rev(4, reg)], [M.pctBp(rev(4, 'normal'), V5.bizDemandBp[reg]), rev(4, 'normal')], `B5 ${reg}: the month's turnover is × ${V5.bizDemandBp[reg] / 10000} on rules 5, and does not look at the economy on rules 4`);
  { const c = on(shop, 5); c.macro.regime = 'slow'; const r = L.business.monthResult(c, a), n = L.business.monthResult(on(shop, 5), a);
    ok(r.profit < n.profit && r.goods < n.goods && r.rent === n.rent && r.wages === n.wages, `B5 a slowdown takes the turnover and the goods down together; rent and wages stay — the month's profit falls from ₪${Math.round(n.profit / 100)} to ₪${Math.round(r.profit / 100)}`); }
  eq([V5.bizDemandBp.normal, V5.bizDemandBp.slow < 10000, V5.bizDemandBp.boom > 10000], [10000, true, true], 'B5 an ordinary month is not touched');
}

/* ------------------------------------------------------------------ C. upgradeRules 4 → 5 */
{
  let healthy = 0, moved = 0, kept = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const st = L.generateOpening(seed, { bg: ['rich', 'middle', 'poor'][seed % 3], rules: 4 }); month(st, steady, 14);
    const twin = clone(st); month(twin, steady, 6); if (twin.rules === 4 && L.problems(twin).length === 0) kept++;
    const up = L.upgradeRules(st); if (up.ok && up.from === 4 && st.rules === L.ECON.rules) moved++;
    month(st, steady, 12); if (L.problems(st).length === 0) healthy++;
  }
  eq([kept, moved, healthy], [12, 12, 12], 'C a rules-4 life stays on rules 4 until the player accepts; upgradeRules() moves it to the current rules and the next year is healthy');
  { const st = L.generateOpening(3, { bg: 'middle' }); eq(L.upgradeRules(st).reason, 'current', 'C a life on the current rules has nothing to accept'); }
}

/* ------------------------------------------------------------------ D. the first board turns */
{
  const t0 = Date.now(), r5 = first10({ seeds: 60, turns: 9 }), r4 = first10({ seeds: 60, turns: 9, rules: 4 }), row = (r, bg, p) => r.rows.find((x) => x.bg === bg && x.player === p);
  eq([r5.unhealthy, r4.unhealthy, r5.rules], [0, 0, L.ECON.rules], 'D 1,080 openings played for nine board turns through game.dispatch with the story on: no unhealthy state');
  ok(r5.rows.every((x) => x.turn.slice(0, 6).every((t) => t.red === 0)), 'D in the first six board turns nobody is in the red — whatever the background and whatever the player does or does not do');
  ok(r5.rows.every((x) => x.arrangement === 0), 'D … and nobody is in a debt arrangement after nine');
  const p5 = row(r5, 'poor', 'careful').everArrears, p4 = row(r4, 'poor', 'careful').everArrears;
  ok(p4 >= 30 && p5 <= 20 && p5 < p4 / 2, `D the first bills day of a poor background (it comes before the first pay can): ${p4} % of careful players ended it with an unpaid bill on rules 4, ${p5} % on rules 5`);
  ok(['rich', 'middle'].every((bg) => ['careful', 'easy', 'passive'].every((p) => row(r5, bg, p).everArrears === 0)), 'D a rich or a middle background never has an unpaid bill in these turns');
  eq(r5.rows.map((x) => x.turn[0].decision), r5.rows.map(() => 100), 'D the first turn always has a decision that can be afforded (a job to apply for)');
  console.log(`(section D: ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  void G;
}
done();
