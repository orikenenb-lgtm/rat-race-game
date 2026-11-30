// מסלול חיים — balance of chapters 1–3: scripted lives through the real engine, by background and by track.
//   node tools/lifesim-chapters.mjs [--seeds=500] [--months=144] [--write]     (--write: docs/life-sim/data/chapters-500.json)
// Every life moves time ONLY through game.advance() (the central clock with every handler), and takes its decisions through
// the same functions the board decisions call (sim/study.js, career.js, property.js, invest.js, business.js). The players
// read only what a player sees (view(st), the open jobs, the quotes) — never a random stream, never a hidden fact.
// Styles: 'steady' and 'spender' are the monthly policies of js/lifesim/bots.js (careful / easy-going: comfortable
// lifestyle, borrows as soon as the bank agrees) — the same track decisions on top of each.
// Tracks:
//   career   a job, the course, a promotion whenever it can be asked — and NOTHING else (no asset, no business)
//   career+  the same, and from chapter 3 one rented storage unit (the cheapest second source of income) — run by an
//            agent while the job is below level 3
//   assets   a job; a storage unit as soon as it can be paid for with a cushion left; the fund with what is above the
//            cushion; a managing agent; in chapter 3 the flat abroad
//   business a job; the first shop whose asking price is covered by cash and by 30 months of the profit the owner states
//            (a buyer who does not check — the engine's own hidden facts then arrive); in chapter 3 the same as career+
//   mixed    course + promotion + storage unit + fund + flat abroad
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from '../js/lifesim/index.js';

const G = L.game, P = L.property, S = (x) => x * 100;
export const TRACKS = ['career', 'career+', 'assets', 'business', 'mixed'];
export const BGS = ['rich', 'middle', 'poor'];

function monthlyPlan(st, track, mem, style) {
  const c = L.POLICIES[style](st), out = {};
  if (c.apply) out.apply = c.apply;
  if (c.lifestyle && c.lifestyle !== st.household.lifestyle) out.lifestyle = c.lifestyle;
  if (c.borrow) out.borrow = c.borrow; if (c.repay) out.repay = c.repay;
  const studying = st.study && !st.study.paused, low = st.time.energy <= 4, side = L.business.activeBusiness(st) ? 1 : 0;
  const want = { extra: 0, study: studying && !low ? 2 : 0, side, people: studying && !low ? (st.job ? 0 : 1) : 1 };
  if (JSON.stringify(want) !== JSON.stringify(st.time.plan)) out.plan = want;
  return out;
}
const cushion = (st, months) => L.view(st).outgo * months;
function decide(st, track, mem) {
  const w = st.world, cash = () => st.household.cash, wantsStudy = track === 'career' || track === 'career+' || track === 'mixed';
  const wantsAsset = track === 'assets' || track === 'mixed' || ((track === 'career+' || track === 'business') && w.chapter >= 3);
  if (st.arrangement || st.arrears.balance > 0) return;
  // the course: with a job, and money for the fee and two months
  if (wantsStudy && !st.study && !Object.keys(w.certs).length && st.job && L.rulesOf(st).time) { const q = L.study.enrolQuote(st, 'tech_cert', { scholarship: L.study.scholarship(st, L.study.COURSES[0]) > 0 }); if (q.ok && cash() >= q.deposit + cushion(st, 2)) L.study.enrol(st, 'tech_cert', { scholarship: q.offBp > 0 }); }
  // a promotion whenever it can be asked
  if (track !== 'assets' && st.job && L.career.promoQuote(st).ok) L.career.askPromotion(st);
  // the first shop (business track)
  if (track === 'business' && !L.business.activeBusiness(st) && !mem.hadShop && st.month - (mem.lastShop || -99) >= 4) {
    mem.lastShop = st.month; mem.shopN = (mem.shopN || 0) + 1;
    const inst = L.shopScene.generate(st.seed, mem.shopN, st.macro.cpiPpm, st.clock.day), price = inst.price;
    if (cash() >= price + cushion(st, 2) && inst.stated.profit * 30 >= price) {
      const h = inst.hidden, events = [{ key: 'lease', type: 'lease', due: inst.created + h.lease.monthsLeft * L.CAL.monthDays, riseBp: h.lease.riseBp, label: 'lease' }];
      if (h.equip.cost > 0) events.push({ key: 'equip', type: 'equip', due: inst.created + h.equip.inDays, amount: h.equip.cost, label: 'equip' });
      if (h.area.kind !== 'none') events.push({ key: 'area', type: h.area.kind, due: inst.created + h.area.inDays, bp: h.area.bp, label: 'area' });
      if (h.debt > 0) events.push({ key: 'debt', type: 'debt', due: st.clock.day + L.SHOP.debtAfterDays, amount: h.debt, label: 'debt' });
      L.business.openBusiness(st, { id: 'biz' + mem.shopN, name: inst.name, type: inst.type, sub: inst.sub, offer: 'sim', price, down: price, finance: null, payment: 0,
        model: { rev: inst.truth.rev, cogsBp: inst.truth.cogsBp, rent: inst.truth.rent, wages: inst.truth.wages, other: inst.truth.other }, liquidation: inst.liquidation, events });
      mem.hadShop = true;
    }
  }
  // a shop that loses money three months in a row is closed
  const biz = L.business.activeBusiness(st);
  if (biz && biz.history.length >= 3 && biz.history.slice(-3).every((r) => r[2] < 0)) L.business.closeBusiness(st, biz.id);
  // a storage unit, checked first (the engineer's fee), bought in cash with a cushion left
  const owned = P.ownedProps(st);
  if (wantsAsset && !owned.some((p) => p.kind === 'storage') && st.month - (mem.lastOffer || -99) >= 3) {
    mem.lastOffer = st.month; mem.offerN = (mem.offerN || 0) + 2; const n = mem.offerN - 1;      // odd numbers are storage units at the agent's desk
    const o = P.genOffer(st, 'storage', n), fee = P.inspectFee(st, o), price = o.defect > 0 ? o.price - Math.floor(o.defect * 0.8) : o.price, q = P.buyQuote(st, o, { price });
    if (q.ok && cash() >= q.cash + fee + cushion(st, w.chapter >= 2 ? 3 : 2) + S(1500)) { P.payInspection(st, o, fee); P.buy(st, o, { price, checked: true, manage: track === 'assets' || track === 'mixed' || (w.chapter >= 3 && w.career.top < 3) ? 'agent' : 'self' }); }
  }
  // the flat abroad (chapter 3)
  if ((track === 'assets' || track === 'mixed') && w.chapter >= 3 && !owned.some((p) => p.country !== 'il')) {
    const o = L.worldDecisions.offerOf(st, 'flat_pt');
    if (o) { const q = P.buyQuote(st, o, {}); if (q.ok && cash() >= q.cash + cushion(st, 5)) { P.buy(st, o, {}); w.offerN.flat_pt = o.n; } else if (st.month % 6 === 0 && q.reason !== 'no-cash') w.offerN.flat_pt = o.n; }
  }
  // the fund: once a storage unit is owned, what is above five months of outgo goes in, in steps; it is sold when the
  // cushion is gone, and in chapter 3 when it would pay for the flat abroad (the money arrives three days later)
  if ((track === 'assets' || track === 'mixed') && P.ownedProps(st).some((p) => p.kind === 'storage')) {
    const spare = cash() - cushion(st, 5), o = w.chapter >= 3 && !P.ownedProps(st).some((p) => p.country !== 'il') ? L.worldDecisions.offerOf(st, 'flat_pt') : null;
    const need = o ? L.invest.payCost(o.price, w.market.eurPpm).total + Math.floor(L.invest.payCost(o.price, w.market.eurPpm).base * 0.04) + cushion(st, 5) : 0;
    if (o && w.fund.units > 0 && cash() + L.invest.fundRealisable(st) >= need) L.invest.sellFund(st, w.fund.units);
    else if (!(o && cash() >= need) && spare >= S(3000) && L.invest.buyQuote(st, S(3000)).ok) L.invest.buyFund(st, Math.min(S(10000), Math.floor(spare / S(1000)) * S(1000)));
    else if (w.fund.units > 0 && cash() < cushion(st, 1)) L.invest.sellFund(st, w.fund.units);
  }
}
/** One life. → {opened:{2: month|null, 3: month|null}, done3: month|null, healthy, end:{…}} */
export function life(seed, bg, track, months, style = 'steady') {
  const st = L.generateOpening(seed, { bg }), mem = {};
  let bad = 0;
  for (let m = 0; m < months && st.status === 'active'; m++) {
    Object.assign(st.plan, monthlyPlan(st, track, mem, style));
    decide(st, track, mem);
    G.advance(st, L.CAL.monthDays, { hooks: {} });
    if (m % 12 === 11 && L.problems(st).length) bad++;
  }
  const w = st.world, g3 = w.goals[3];
  return { opened2: w.opened[2] == null ? null : w.opened[2], opened3: w.opened[3] == null ? null : w.opened[3], done3: g3 && g3.completed != null ? g3.completed : null, bad: bad + (L.problems(st).length ? 1 : 0),
    nw: L.netWorth(st), top: w.career.top, cert: Object.keys(w.certs).length > 0, props: w.props.length, sold: w.props.filter((p) => p.status === 'sold').length, fund: w.fund.units > 0, arr: st.record.arrangements,
    g2: w.goals[2] ? Object.keys(w.goals[2].done) : [], g3: g3 ? Object.keys(g3.done) : [] };
}
const median = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
export const STYLES = ['steady', 'spender'];
export function run({ seeds = 500, months = 144, from = 1, styles = STYLES } = {}) {
  const out = { note: 'chapters 1–3, scripted lives through the real engine (tools/lifesim-chapters.mjs)', seeds, months, rows: [], unhealthy: 0, lives: 0 };
  for (const style of styles) for (const track of TRACKS) for (const bg of BGS) {
    const r = []; for (let s = from; s < from + seeds; s++) r.push(life(s, bg, track, months, style));
    const pct = (f) => Math.round(r.filter(f).length * 1000 / r.length) / 10, miss = (key, ids) => Object.fromEntries(ids.map((id) => [id, Math.round(r.filter((x) => x.opened2 != null && (key === 'g2' || x.opened3 != null) && !x[key].includes(id)).length * 1000 / Math.max(1, r.filter((x) => x.opened2 != null && (key === 'g2' || x.opened3 != null)).length)) / 10]));
    out.unhealthy += r.reduce((s, x) => s + x.bad, 0); out.lives += r.length;
    out.rows.push({ style, track, bg, ch2: pct((x) => x.opened2 != null), ch3: pct((x) => x.opened3 != null), done3: pct((x) => x.done3 != null),
      m2: median(r.filter((x) => x.opened2 != null).map((x) => x.opened2)), m3: median(r.filter((x) => x.opened3 != null).map((x) => x.opened3)), mDone3: median(r.filter((x) => x.done3 != null).map((x) => x.done3)),
      nw: Math.round(median(r.map((x) => x.nw)) / 100), cert: pct((x) => x.cert), lvl2: pct((x) => x.top >= 2), lvl3: pct((x) => x.top >= 3), prop: pct((x) => x.props > 0), arr: pct((x) => x.arr > 0),
      missing2: miss('g2', ['step', 'second', 'reserve', 'clean', 'grow']), missing3: miss('g3', ['lead', 'abroad', 'sources', 'reserve', 'clean', 'grow']) });
  }
  return out;
}
export function table(out) {
  const pad = (s, n) => String(s == null ? '—' : s).padEnd(n), lines = [];
  lines.push(`${out.seeds} seeds × ${BGS.length} backgrounds × ${TRACKS.length} tracks × ${out.rows.length / (BGS.length * TRACKS.length)} styles × ${out.months} months = ${out.lives} lives; unhealthy checks: ${out.unhealthy}`);
  lines.push(pad('style', 9) + pad('track', 10) + pad('bg', 8) + pad('ch2 %', 8) + pad('ch3 %', 8) + pad('ch3 done %', 12) + pad('m→2', 6) + pad('m→3', 6) + pad('m done3', 9) + pad('NW ₪', 10) + pad('cert%', 7) + pad('L2%', 6) + pad('L3%', 6) + pad('prop%', 7) + 'arr%');
  for (const r of out.rows) lines.push(pad(r.style, 9) + pad(r.track, 10) + pad(r.bg, 8) + pad(r.ch2, 8) + pad(r.ch3, 8) + pad(r.done3, 12) + pad(r.m2, 6) + pad(r.m3, 6) + pad(r.mDone3, 9) + pad(r.nw, 10) + pad(r.cert, 7) + pad(r.lvl2, 6) + pad(r.lvl3, 6) + pad(r.prop, 7) + r.arr);
  return lines.join('\n');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? Number(a.split('=')[1]) : d; };
  const t0 = Date.now(), out = run({ seeds: arg('seeds', 500), months: arg('months', 144) });
  console.log(table(out));
  for (const r of out.rows) console.log(r.style.padEnd(9) + r.track.padEnd(10) + r.bg.padEnd(8) + 'missing in ch2 (% of lives in it): ' + JSON.stringify(r.missing2) + '  ch3: ' + JSON.stringify(r.missing3));
  console.log(((Date.now() - t0) / 1000).toFixed(1) + ' s');
  if (process.argv.includes('--write')) { const dir = new URL('../docs/life-sim/data/', import.meta.url); mkdirSync(dir, { recursive: true }); writeFileSync(new URL('chapters-' + out.seeds + '.json', dir), JSON.stringify(out, null, 1) + '\n'); console.log('written'); }
  process.exit(out.unhealthy ? 1 : 0);
}
