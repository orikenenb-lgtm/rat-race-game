// מסלול חיים — the investment fund, the market numbers and foreign currency (brief v2 §17, §27). Run: node tests/lifesim_invest.test.mjs
// Pure Node. Sections: A the market: fixed by the seed, tied to the economy, no promise · B buying · C the same-day round
// trip always loses · D selling: liquidity, tax, loss · E the monthly fee · F net worth · G foreign currency: rounding and
// the spread · H save → load · I the bank desk and the board decisions through the flow.
import { L, G, LG, M, harness, sick, month, steady, employed, afterBills, give, land, send, decide, reload, clone, J, POS, bal } from './lib/lifesim_world.mjs';

const { ok, eq, done } = harness();
const I = L.invest, F = L.FUND, S = (x) => x * 100;
const rich = (seed, cash = 5000000) => { const st = L.generateOpening(seed, { bg: 'middle' }); give(st, cash); return st; };
const rnd = (() => { let x = 12345; return () => { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return x / 4294967296; }; })();   // the TEST's own fixed sequence

/* ------------------------------------------------------------------ A. the market */
{
  const a = rich(11), b = rich(11), c = rich(12);
  I.buyFund(b, S(20000));
  for (let m = 0; m < 36; m++) { month(a, steady); month(b, steady); month(c, steady); if (m === 10) I.buyFund(b, S(5000)); if (m === 20) I.sellFund(b, b.world.fund.units); }
  eq(b.world.market, a.world.market, 'A the path of prices is the same for a life that trades and one that does not (same seed)');
  ok(J(c.world.market.hist) !== J(a.world.market.hist), 'A another seed has another path');
  afterBills(a); const k = clone(a.world.market); eq([I.stepMarket(a), a.world.market], [false, k], 'A a second market step in the same month changes nothing');
  // tied to the economy, and not a promise
  const by = { boom: [], normal: [], slow: [] }; let neg12 = 0, win12 = 0, minEur = 1e9, maxEur = 0, badPpm = 0, sick0 = 0, worst = 0, best = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const st = L.generateOpening(seed, { bg: 'middle' }); let prev = st.world.market.fundPpm; const path = [prev];
    for (let m = 0; m < 96; m++) { month(st, steady); const p = st.world.market.fundPpm; by[st.macro.regime].push((p - prev) / prev); prev = p; path.push(p); minEur = Math.min(minEur, st.world.market.eurPpm); maxEur = Math.max(maxEur, st.world.market.eurPpm); if (!(st.world.market.propPpm > 0 && p > 0)) badPpm++; }
    for (let i = 12; i < path.length; i += 12) { win12++; const r = (path[i] - path[i - 12]) / path[i - 12]; if (r < 0) neg12++; worst = Math.min(worst, r); best = Math.max(best, r); }
    if (L.problems(st).length) sick0++;
  }
  const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  ok(avg(by.slow) < 0 && avg(by.normal) > 0 && avg(by.boom) > avg(by.normal), `A the average month follows the economy: slowdown ${(avg(by.slow) * 100).toFixed(2)} %, normal ${(avg(by.normal) * 100).toFixed(2)} %, boom ${(avg(by.boom) * 100).toFixed(2)} % (${by.slow.length} / ${by.normal.length} / ${by.boom.length} months)`);
  ok(neg12 / win12 > 0.15 && neg12 / win12 < 0.6, `A no guaranteed return: ${(neg12 * 100 / win12).toFixed(1)} % of the 12-month periods ended lower (worst ${(worst * 100).toFixed(0)} %, best +${(best * 100).toFixed(0)} %)`);
  eq([badPpm, sick0, minEur >= L.MARKET.eur.min, maxEur <= L.MARKET.eur.max], [0, 0, true, true], `A prices stay positive, the euro stays in its band (${(minEur / 1e6).toFixed(2)}–${(maxEur / 1e6).toFixed(2)} ₪), 300 lives healthy`);
  ok(maxEur - minEur > 300000, 'A the euro really moves');
}

/* ------------------------------------------------------------------ B. buying */
{
  const st = rich(21), cash0 = st.household.cash, q = I.buyQuote(st, S(10000)), snap = J(st);
  eq([q.fee, q.invested], [5000, 995000], 'B the buying fee is 0.5 % of the order');
  eq(J(st), snap, 'B a quote changes nothing');
  const r = I.buyFund(st, S(10000));
  eq([r.ok, cash0 - st.household.cash, bal(st, 'A:invest:fund'), bal(st, 'X:invest:fee'), st.world.fund.cost, sick(st)], [true, 1000000, 995000, 5000, 995000, []], 'B the order leaves the account whole: the fee is an expense, the rest is the holding, at cost');
  ok(I.fundValue(st) <= 995000 && I.fundValue(st) > 994990, 'B the units are worth what was put in, rounded down');
  eq([I.buyQuote(st, S(100)).reason, I.buyQuote(st, st.household.cash + 1).reason, I.buyQuote(st, 12.5).reason], ['amount', 'no-cash', 'amount'], 'B too small, more than the account holds, not an integer: refused');
  const arr = rich(22); arr.arrangement = { balance: 1 }; eq(I.buyQuote(arr, S(1000)).reason, 'arrangement', 'B no buying while a debt arrangement runs');
}

/* ------------------------------------------------------------------ C. the same-day round trip always loses; splitting never helps */
{
  let gain = 0, splitWins = 0, n = 0, minLoss = 1e9;
  for (let i = 0; i < 4000; i++) {
    const st = rich(31); st.world.market.fundPpm = 200000 + Math.floor(rnd() * 4000000);
    const amount = S(500) + Math.floor(rnd() * 3000000), b = I.buyQuote(st, amount); if (!b.ok) continue; n++;
    const one = clone(st); I.buyFund(one, amount); const s = I.sellQuote(one);
    if (s.net >= amount) gain++; minLoss = Math.min(minLoss, amount - s.net);
    if (amount - s.net < b.fee + s.fee) gain++;                                             // never less than the two fees
    const parts = clone(st), k = 2 + Math.floor(rnd() * 8), each = Math.floor(amount / k); if (each < S(500)) continue;
    for (let j = 0; j < k; j++) I.buyFund(parts, each);
    if (parts.world.fund.units > I.buyQuote(st, each * k).units) splitWins++;
  }
  eq([gain, splitWins], [0, 0], `C ${n} random orders at random prices: buying and selling the same day always loses at least the two fees (smallest loss ${M.fmt(minLoss, { agorot: true })}), and splitting an order into parts never buys more units`);
}

/* ------------------------------------------------------------------ D. selling */
{
  const st = rich(41); month(st, steady, 2); G.advance(st, 12, { hooks: {} }); I.buyFund(st, S(20000));
  st.world.market.fundPpm = Math.floor(st.world.market.fundPpm * 1.3);                         // a price the test sets, to have a gain
  const cash0 = st.household.cash, q = I.sellQuote(st), units = st.world.fund.units;
  ok(q.gain > 0 && q.tax === Math.ceil(q.gain * 0.25) && q.net === q.gross - q.fee - q.tax, 'D a gain: tax of 25 % on it (rounded up), after the fee');
  const r = I.sellFund(st, units);
  eq([st.household.cash, st.world.fund.units, st.world.fund.cost, bal(st, 'A:invest:pending'), sick(st)], [cash0, 0, 0, q.net, []], 'D liquidity: the units leave at once, the money is NOT in the account yet — it is on its way, in the books');
  ok(L.netWorth(st) === cash0 + q.net - L.liabilities(st) + L.assetsRealisable(st), 'D the money on its way counts in the net worth');
  G.advance(st, 2, { hooks: {} }); eq(st.household.cash, cash0, 'D two days later: still not there');
  const mid = reload(st); eq(J(mid), J(st), 'D a save with a sale on its way loads identical');
  G.advance(st, 1, { hooks: {} }); G.advance(mid, 1, { hooks: {} });
  eq([st.household.cash - cash0, mid.household.cash - cash0, bal(st, 'A:invest:pending'), st.world.fund.pending.length], [q.net, q.net, 0, 0], `D on day ${F.settleDays} the money arrives — exactly what was quoted, also in the loaded copy`);
  G.advance(st, 40, { hooks: {} }); const c1 = st.household.cash; ok(st.world.fund.paidOut === q.net && !st.clock.items.some((x) => x.kind === 'fund-settle'), 'D it arrives once: nothing is left in the queue');
  void c1; void r;
  // a loss
  const lo = rich(42); I.buyFund(lo, S(20000)); lo.world.market.fundPpm = Math.floor(lo.world.market.fundPpm * 0.7); const ql = I.sellQuote(lo); I.sellFund(lo, lo.world.fund.units);
  ok(ql.gain < 0 && ql.tax === 0 && bal(lo, 'X:invest:loss') === ql.cost - ql.gross && bal(lo, 'I:invest:gain') === 0 && sick(lo).length === 0, 'D a loss: no tax, the loss is written as an expense, the books balance');
  // part of the holding
  const pt = rich(43); I.buyFund(pt, S(20000)); const u = pt.world.fund.units, c = pt.world.fund.cost; I.sellFund(pt, Math.floor(u / 2));
  ok(pt.world.fund.units === u - Math.floor(u / 2) && pt.world.fund.cost <= c - Math.floor(c / 2) && sick(pt).length === 0, 'D selling half leaves half the units and at most half the cost');
  eq([I.sellQuote(pt, pt.world.fund.units + 1).ok, I.sellQuote(pt, 0).ok], [false, false], 'D more units than held, or none: refused');
}

/* ------------------------------------------------------------------ E. the monthly fee */
{
  const st = afterBills(rich(51)); I.buyFund(st, S(50000)); let bad = 0, fees = 0;
  for (let m = 0; m < 24; m++) { const u0 = st.world.fund.units, x0 = bal(st, 'X:invest:fee'); month(st, steady); const out = u0 - st.world.fund.units; if (out !== Math.ceil(u0 * F.mgmtBp / 120000)) bad++; fees += bal(st, 'X:invest:fee') - x0; if (sick(st).length) bad++; }
  eq(bad, 0, 'E every month the management fee takes exactly 0.8 % / 12 of the units (rounded up), once, and the books agree');
  ok(fees > 0 && I.stepFund(st) === 0, 'E the fee is an expense in the ledger, and it cannot be taken twice in a month');
}

/* ------------------------------------------------------------------ F. net worth */
{
  const st = rich(61), nw0 = L.netWorth(st), b0 = L.netWorthBook(st); I.buyFund(st, S(30000));
  ok(L.netWorth(st) < nw0 && nw0 - L.netWorth(st) === 15000 + I.sellQuote(st).fee && I.sellQuote(st).fee >= 14925, 'F buying units lowers the conservative net worth by the two fees — it never raises it');
  eq(b0 - L.netWorthBook(st), 15000, 'F the accountant\'s net worth falls by the buying fee only');
  st.world.market.fundPpm *= 2; const q = I.sellQuote(st);
  eq(L.netWorth(st), st.household.cash + q.net - L.liabilities(st), 'F after a rise the units count at what a sale today would leave — after the fee and the tax, not at the screen price');
}

/* ------------------------------------------------------------------ G. foreign currency */
{
  let back = 0, cheap = 0, piecesBuy = 0, piecesPay = 0, spread = 0, n = 0;
  for (let i = 0; i < 6000; i++) {
    const ppm = 3200000 + Math.floor(rnd() * 1600000), x = 1 + Math.floor(rnd() * 50000000), cents = 1 + Math.floor(rnd() * 10000000); n++;
    if (I.toLocal(I.toForeign(x, ppm), ppm) > x) back++;                                       // agorot → euro → agorot never grows
    const pay = I.payCost(cents, ppm), get = I.receiveNet(cents, ppm);
    if (get.net >= pay.total) cheap++;                                                         // paying an amount abroad always costs more than receiving it brings
    if (pay.total - get.net < pay.fee + get.fee) spread++;                                     // …by at least the two spreads
    const k = 2 + Math.floor(rnd() * 9), part = Math.floor(cents / k), rest = cents - part * (k - 1);
    let sumGet = I.receiveNet(rest, ppm).net, sumPay = I.payCost(rest, ppm).total; for (let j = 1; j < k; j++) { sumGet += I.receiveNet(part, ppm).net; sumPay += I.payCost(part, ppm).total; }
    if (sumGet > get.net) piecesBuy++; if (sumPay < pay.total) piecesPay++;                    // converting in pieces never beats converting once
  }
  eq([back, cheap, spread, piecesBuy, piecesPay], [0, 0, 0, 0, 0], `G ${n} random amounts and rates: a round trip never gains, each way pays its spread, and splitting a conversion into pieces never gains an agora`);
  eq([I.toLocal(1, 3999999), I.toForeign(3, 4000000), I.payCost(1, 3999999).base], [3, 0, 4], 'G the edges: receiving rounds down, paying rounds up');
  eq([I.floorMulDiv(7, 3, 2), I.ceilMulDiv(7, 3, 2), I.ceilMulDiv(8, 3, 2), I.feeBp(1, 50)], [10, 11, 12, 1], 'G exact integer arithmetic; a fee never rounds to less than it is');
  let threw = 0; for (const a of [[1.5, 1, 1], [-1, 1, 1], [1, 1, 0]]) try { I.floorMulDiv(...a); } catch (e) { threw++; } eq(threw, 3, 'G a fraction, a negative amount or a zero divisor is refused, not rounded');
}

/* ------------------------------------------------------------------ H. save → load */
{
  const a = rich(71); I.buyFund(a, S(15000)); month(a, steady, 7); const b = reload(a); eq(J(b), J(a), 'H a save with a holding loads identical');
  month(a, steady, 12); month(b, steady, 12); I.sellFund(a, a.world.fund.units); I.sellFund(b, b.world.fund.units); month(a, steady); month(b, steady);
  eq(J(b), J(a), 'H and goes on to the same prices, the same fees and the same sale');
}

/* ------------------------------------------------------------------ I. the bank desk and the board decisions */
{
  const st = rich(81); month(st, steady, 3); const cash0 = st.household.cash;
  land(st, POS.bank); const v = G.sceneView(st);
  eq([st.flow.state, L.sceneContract.checkView(v)], ['scene-active', []], 'I the bank desk is a scene that follows the contract');
  ok(v.facts.some((f) => f.id === 'promise' && /אין/.test(f.value)) && v.facts.some((f) => f.id === 'fees') && v.facts.some((f) => f.id === 'liquid'), 'I the sheet says: no promised return, the fees, when the money comes back');
  send(st, 'talk'); const a = send(st, 'ask', { q: 'lose' }); send(st, 'closeDialogue'); ok(/^כן/.test(a.line.text), 'I asked whether money can be lost, the banker says yes');
  const buy = v.actions.find((x) => x.id === 'buy-3000'), p = send(st, 'propose', { kind: 'buy', args: buy.args });
  ok(p.ok && st.flow.state === 'confirm' && p.proposal.cost.money === 300000 && p.proposal.lines.some((l) => /אין תשואה מובטחת/.test(l)), 'I buying goes through a confirmation sheet with the amount and the warning');
  send(st, 'cancel'); eq([st.household.cash, st.world.fund.units], [cash0, 0], 'I cancelling the sheet: nothing bought');
  const p2 = send(st, 'propose', { kind: 'buy', args: buy.args }); send(st, 'confirm', { id: p2.proposal.id }); send(st, 'apply');
  eq([cash0 - st.household.cash, st.flow.state], [300000, 'scene-active'], 'I confirmed: bought once, and the desk stays open');
  const twice = L.deskScenes.bank.apply(st, st.flow.cur.scene.instance, { ...p2.proposal }, {}); eq([twice.repeat, cash0 - st.household.cash], [true, 300000], 'I the same confirmed order applied again is the same order — not a second purchase');
  const p3 = send(st, 'propose', { kind: 'buy', args: buy.args }); ok(p3.ok && p3.proposal.id !== p2.proposal.id, 'I a new order has a new id'); send(st, 'cancel');
  ok(G.sceneView(st).actions.some((x) => x.id === 'sell-all' && x.state === 'available'), 'I with units in hand the desk offers to sell');
  send(st, 'leave'); send(st, 'returned');
  // selling from the globe card — a board decision
  const cash1 = st.household.cash, r = decide(st, 'fund-sell', { part: 'all' });
  ok(r.applied && st.household.cash === cash1 && st.world.fund.units === 0 && st.world.fund.pending.length === 1 && r.proposal.lines.some((l) => /לא היום/.test(l)), 'I selling from the card: applied once; the sheet says the money does not arrive today');
  eq(send(st, 'propose', { kind: 'fund-sell', args: { part: 'all' } }).ok, false, 'I nothing left to sell: refused');
  G.advance(st, F.settleDays, { hooks: {} }); ok(st.household.cash > cash1, 'I three days later the money is in the account');
  const card = L.world.assetCard(st, 'fund'); ok(card && card.events.length === 3 && /הגיע לחשבון/.test(card.events[2].text), 'I the fund card tells what happened: bought, sold, arrived');
  eq(sick(st), [], 'I healthy');
}
done();
