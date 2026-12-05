// מסלול חיים — investments and the market numbers that follow the wider economy (brief v2 §17 "השקעות: סיכון, תנודתיות,
// עמלות ונזילות"). Pure: state in, state mutated; no DOM, no clock of its own, no Math.random.
//   • THE MARKET (state.world.market) moves once a month, on bills day, from the state of the economy (state.macro.regime,
//     prime) and from fixed draws of the life's seed (`draw`: a hash of seed + a tag, no stream is consumed) — so the path
//     of a seed is the same for every player, it does not depend on what was bought, and a reload cannot re-roll a month.
//       fundPpm  the price of one fund unit (ppm of the price at the opening) — can fall; a slowdown has a negative average
//       propPpm  the price level of property · eurPpm  agorot for one euro cent (ppm)
//   • THE FUND: units are bought with a fee and sold with a fee and with tax on a nominal gain; a sale reaches the account
//     only after FUND.settleDays days (a clock item); a management fee is taken from the holding every month. Every
//     rounding is against the player: buying and selling the same day always loses the two fees, never gains an agora.
//   • FOREIGN CURRENCY: toLocal / toForeign round down, payCost rounds the price of a payment abroad up, and every
//     conversion pays the spread — a round trip can only lose.
// Ledger: A:invest:fund (what the units cost) · A:invest:pending (a sale on its way) · X:invest:fee · X:invest:loss ·
// I:invest:gain · X:fx (conversion spread) · X:tax.
import { mulDiv, fmt } from '../money.js';
import { post } from '../ledger.js';
import { mix32, hashStr } from '../rng.js';
import { schedule } from '../clock.js';
import { FUND, MARKET } from '../content/invest/fund.js';
import { ECON, rulesOf } from '../content/economy.js';
import { clamp, note } from './util.js';
import { toArrangement, settleArrangement } from './credit.js';   // (a cycle: used inside onSettle only)

/** A fixed number in [0, 1) for this life and this tag. Stateless: the same call gives the same number for ever. */
export const draw = (st, tag) => mix32((mix32(((st.seed >>> 0) ^ hashStr(String(tag))) >>> 0) + 0x9e3779b9) >>> 0) / 4294967296;
/** floor(a × n / d) for non-negative safe integers, exact. */
export function floorMulDiv(a, n, d) {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(n) || !Number.isSafeInteger(d) || a < 0 || n < 0 || d <= 0) throw new Error('floorMulDiv: bad input');
  const q = Math.floor(a / d), r = a % d, v = q * n + Math.floor(r * n / d);
  if (!Number.isSafeInteger(v)) throw new Error('floorMulDiv: overflow');
  return v;
}
/** ceil(a × n / d), exact. */
export const ceilMulDiv = (a, n, d) => floorMulDiv(a, n, d) + (((a % d) * n) % d === 0 ? 0 : 1);
/** A fee of `bp` on an amount, rounded UP (a fee never rounds in the player's favour). */
export const feeBp = (amount, bp) => ceilMulDiv(amount, bp, 10000);

/* ------------------------------------------------------------------ the market */
const signed = (v, bp) => Math.max(1, v + (bp >= 0 ? mulDiv(v, bp, 10000) : -mulDiv(v, -bp, 10000)));
/** The swing of a month: two fixed draws added — between −amp and +amp, the middle the likeliest. */
const swing = (st, what, amp) => Math.round((draw(st, 'mkt:' + what + ':a:' + st.month) + draw(st, 'mkt:' + what + ':b:' + st.month) - 1) * amp);
/** One month of the market. Runs once a month (bills day); a second call in the same month changes nothing. */
export function stepMarket(st) {
  const k = st.world.market; if (k.m >= st.month) return false;
  k.m = st.month;
  const reg = st.macro.regime, P = MARKET.prop, E = MARKET.eur, V5 = rulesOf(st).v5 ? ECON.v5 : null;      // rules ≥ 5: the swing of the fund and the path of property prices are ECON.v5's
  k.fundPpm = signed(k.fundPpm, FUND.driftBp[reg] + swing(st, 'fund', V5 ? V5.fundNoiseBp : FUND.noiseBp));
  k.propPpm = signed(k.propPpm, (V5 ? V5.prop.driftBp : P.driftBp)[reg] + swing(st, 'prop', V5 ? V5.prop.noiseBp : P.noiseBp) - Math.round((st.macro.primeBp - P.primeMidBp) * P.primePullBp / 100));
  k.eurPpm = clamp(signed(k.eurPpm, Math.round((E.mid - k.eurPpm) * E.pullBp / E.mid) + swing(st, 'eur', E.noiseBp)), E.min, E.max);
  k.hist.push([st.month, k.fundPpm, k.propPpm, k.eurPpm]); if (k.hist.length > 36) k.hist.shift();
  return true;
}

/* ------------------------------------------------------------------ foreign currency (euro cents ↔ agorot) */
/** What an amount of euro cents is worth in agorot at a rate — rounded DOWN. */
export const toLocal = (cents, ppm) => floorMulDiv(cents, ppm, 1000000);
/** How many euro cents an amount of agorot buys at a rate — rounded DOWN. */
export const toForeign = (agorot, ppm) => floorMulDiv(agorot, 1000000, ppm);
/** What it costs, in agorot, to PAY `cents` abroad: the amount at the rate rounded UP, plus the spread. → {base, fee, total} */
export function payCost(cents, ppm) { const base = ceilMulDiv(cents, ppm, 1000000), fee = feeBp(base, MARKET.eur.spreadBp); return { base, fee, total: base + fee }; }
/** What RECEIVING `cents` from abroad leaves in agorot: the amount at the rate rounded down, less the spread. → {base, fee, net} */
export function receiveNet(cents, ppm) { const base = toLocal(cents, ppm), fee = Math.min(base, feeBp(base, MARKET.eur.spreadBp)); return { base, fee, net: base - fee }; }

/* ------------------------------------------------------------------ the fund */
const fundOf = (st) => st.world.fund;
const ev = (f, st, t, d) => { f.events.push({ m: st.month, day: st.clock.day, t, d }); if (f.events.length > 30) f.events.shift(); };
/** What the units are worth at today's price, before any cost of selling. */
export const fundValue = (st) => floorMulDiv(fundOf(st).units, st.world.market.fundPpm, 1000000);
/** Would this order be accepted, and what would it buy? Changes nothing. */
export function buyQuote(st, amount) {
  if (!Number.isSafeInteger(amount) || amount < FUND.minOrder * 100) return { ok: false, reason: 'amount', text: `קנייה בקרן מתחילה מ־${fmt(FUND.minOrder * 100)}.` };
  if (amount > st.household.cash) return { ok: false, reason: 'no-cash', text: 'אין מספיק כסף בחשבון להזמנה הזאת.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב אי אפשר לקנות יחידות בקרן.' };
  const fee = feeBp(amount, FUND.buyFeeBp), units = floorMulDiv(amount - fee, 1000000, st.world.market.fundPpm);
  if (units <= 0) return { ok: false, reason: 'amount', text: 'הסכום קטן מדי.' };
  return { ok: true, amount, fee, invested: amount - fee, units, pricePpm: st.world.market.fundPpm };
}
export function buyFund(st, amount) {
  const q = buyQuote(st, amount); if (!q.ok) return q;
  const f = fundOf(st); f.n += 1;
  post(st, 'm' + st.month + ':fund:buy:' + f.n, 'invest', 'קניית יחידות ב' + FUND.name, [['A:invest:fund', q.invested], ['X:invest:fee', q.fee], ['A:cash', -amount]]);
  st.household.cash -= amount; f.units += q.units; f.cost += q.invested; f.paidIn += amount; f.fees += q.fee; if (f.since == null) f.since = st.month;
  ev(f, st, 'buy', { amount, fee: q.fee, units: q.units, ppm: q.pricePpm }); note(st, 'fund-buy', amount);
  return { ...q, ok: true };
}
/** What selling `units` would bring today. Changes nothing. → {ok, units, gross, fee, cost, gain, tax, net} */
export function sellQuote(st, units = fundOf(st).units) {
  const f = fundOf(st);
  if (!Number.isSafeInteger(units) || units <= 0 || units > f.units) return { ok: false, reason: 'units', text: 'אין כמות כזאת של יחידות.' };
  const gross = floorMulDiv(units, st.world.market.fundPpm, 1000000), fee = Math.min(gross, feeBp(gross, FUND.sellFeeBp));
  const cost = units === f.units ? f.cost : ceilMulDiv(f.cost, units, f.units), gain = gross - fee - cost, tax = gain > 0 ? feeBp(gain, FUND.taxBp) : 0;
  return { ok: true, units, gross, fee, cost, gain, tax, net: gross - fee - tax, days: FUND.settleDays };
}
/** Sell: the units leave now at today's price; the money arrives after FUND.settleDays days. */
export function sellFund(st, units) {
  const q = sellQuote(st, units); if (!q.ok) return q;
  const f = fundOf(st); f.n += 1; const id = 'fs' + f.n, due = st.clock.day + FUND.settleDays, diff = q.gross - q.cost;
  post(st, 'm' + st.month + ':fund:sell:' + f.n, 'invest', 'מכירת יחידות ב' + FUND.name, [['A:invest:pending', q.net], ['X:invest:fee', q.fee], ['X:tax', q.tax], ['A:invest:fund', -q.cost],
    diff >= 0 ? ['I:invest:gain', -diff] : ['X:invest:loss', -diff]]);
  f.units -= q.units; f.cost -= q.cost; f.fees += q.fee; f.tax += q.tax; if (f.units === 0) f.since = null;
  f.pending.push({ id, amount: q.net, due });
  const r = schedule(st, { id: 'fund:' + id, due, kind: 'fund-settle', data: { id, label: 'כסף ממכירת יחידות בקרן' } }); if (!r.ok) throw new Error('invest: could not schedule the settlement (' + r.reason + ')');
  ev(f, st, 'sell', { units: q.units, gross: q.gross, fee: q.fee, tax: q.tax, net: q.net, gain: q.gain, due }); note(st, 'fund-sell', q.net);
  return { ...q, ok: true, id, due };
}
function onSettle(st, it) {
  const f = fundOf(st), i = f.pending.findIndex((p) => p.id === it.data.id); if (i < 0) return { text: null };
  const p = f.pending[i]; f.pending.splice(i, 1);
  // while a debt arrangement runs, money from a sale pays the arrangement first (sim/credit.js) — the rest reaches the account
  const toDebt = toArrangement(st, p.amount), cash = p.amount - toDebt;
  post(st, 'm' + st.month + ':fund:settle:' + p.id, 'invest', 'התקבל כסף ממכירת יחידות בקרן', [['A:cash', cash], ...(toDebt ? [['L:arrangement', toDebt]] : []), ['A:invest:pending', -p.amount]]);
  st.household.cash += cash; f.paidOut += p.amount; ev(f, st, 'settled', { amount: p.amount, ...(toDebt ? { toDebt } : {}) });
  settleArrangement(st);
  return { text: toDebt ? (cash > 0 ? 'הכסף ממכירת היחידות בקרן הגיע: חלק סגר את הסדר החוב, והשאר נכנס לחשבון' : 'הכסף ממכירת היחידות בקרן הגיע והלך להסדר החוב') : 'הכסף ממכירת היחידות בקרן הגיע לחשבון' };
}
export const handlers = Object.freeze({ 'fund-settle': onSettle });
/** The month's management fee: units leave the holding (rounded up), and their share of the cost is written off as a fee. */
export function stepFund(st) {
  const f = fundOf(st); if (f.units <= 0 || f.feeM >= st.month) return 0;
  f.feeM = st.month;
  const out = Math.min(f.units, ceilMulDiv(f.units, FUND.mgmtBp, 120000)), cost = out === f.units ? f.cost : ceilMulDiv(f.cost, out, f.units);
  post(st, 'm' + st.month + ':fund:mgmt', 'invest', 'דמי ניהול חודשיים — ' + FUND.name, [['X:invest:fee', cost], ['A:invest:fund', -cost]]);
  f.units -= out; f.cost -= cost; f.fees += cost;
  return cost;
}
/** What the holding and the sales on their way would leave in the account today (the conservative number of the net worth). */
export function fundRealisable(st) { const f = fundOf(st), q = f.units > 0 ? sellQuote(st) : null; return (q && q.ok ? q.net : 0) + f.pending.reduce((s, p) => s + p.amount, 0); }
/** The accountant's number: what the units cost, plus sales on their way. */
export const fundBook = (st) => { const f = fundOf(st); return f.cost + f.pending.reduce((s, p) => s + p.amount, 0); };
export const pendingTotal = (st) => fundOf(st).pending.reduce((s, p) => s + p.amount, 0);
