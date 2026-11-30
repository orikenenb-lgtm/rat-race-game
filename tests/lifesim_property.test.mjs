// מסלול חיים — the first property, really operated (brief v2 §17, §27). Run: node tests/lifesim_property.test.mjs
// Pure Node. Sections: A the offer is fixed · B buying: costs, the mortgage rules · C a month: one rent, one set of costs ·
// D empty months · E the tenant remembers: prompt against minimal care · F delegation: cost and risk · G selling takes
// time, costs money, and ends ownership and income · H value · I abroad: the euro · J save → load · K the agent's desk and
// the board decisions through the flow · L a long run of lives, healthy.
import { L, G, LG, M, harness, sick, month, steady, employed, afterBills, give, land, send, decide, reload, clone, J, POS, bal, forceChapter } from './lib/lifesim_world.mjs';

const { ok, eq, done } = harness();
const P = L.property, R = L.PROPERTY, I = L.invest, S = (x) => x * 100;
const owner = (seed, { kind = 'storage', n = 1, cash = 60000000, opt = {}, months = 6 } = {}) => { const st = afterBills(employed(seed, { months, cash })); const o = P.genOffer(st, kind, n), r = P.buy(st, o, opt); if (!r.ok) throw new Error('buy: ' + r.reason + ' ' + r.text); return { st, o, r, p: P.propOf(st, r.id) }; };
const keysOf = (st, id, m) => LG.entriesOf(st, m).filter((e) => e.key.includes(':prop:' + id + ':'));
/** A copy standing on the next bills day, for a direct call of the property month (one function, not the whole clock). */
const nextBills = (st) => { const c = clone(st); c.month += 1; return c; };
const count = (p, t, why) => p.events.filter((e) => e.t === t && (!why || (e.d && e.d.why === why))).length;

/* ------------------------------------------------------------------ A. the offer is fixed by the seed, the kind and its number */
{
  const a = L.generateOpening(5, { bg: 'middle' }), b = L.generateOpening(5, { bg: 'rich' }); give(b, 9000000); b.board.pos = 13; b.clock.seq = 99;
  eq(P.genOffer(b, 'storage', 3), P.genOffer(a, 'storage', 3), 'A the same offer for the same seed, kind and number — whatever the cash, the background or the board');
  ok(J(P.genOffer(a, 'storage', 4)) !== J(P.genOffer(a, 'storage', 3)) && J(P.genOffer(L.generateOpening(6, { bg: 'middle' }), 'storage', 3)) !== J(P.genOffer(a, 'storage', 3)), 'A another number or another seed is another offer');
  const snap = J(a); P.genOffer(a, 'studio', 2); P.buyQuote(a, P.genOffer(a, 'studio', 2), {}); eq(J(a), snap, 'A looking at an offer and asking for a quote changes nothing (no stream, no state)');
  let bad = 0, defects = 0, tenants = 0;
  for (let seed = 1; seed <= 300; seed++) { const st = L.generateOpening(seed, { bg: 'middle' }); for (const kind of ['storage', 'studio']) { const o = P.genOffer(st, kind, 1), K = R.kinds[kind];
    if (o.price < S(K.price[0]) || o.price > S(K.price[1]) || o.price % 10000 || o.rent <= 0 || o.rent % 1000 || o.yieldBp < K.yieldBp[0] || o.yieldBp > K.yieldBp[1]) bad++; if (o.defect > 0) defects++; if (o.tenantMonths > 0) tenants++; } }
  ok(bad === 0 && defects > 100 && defects < 260 && tenants > 200 && tenants < 400, `A 600 offers: prices and yields inside their ranges, whole hundreds; ${defects} with a hidden defect, ${tenants} with a tenant`);
}

/* ------------------------------------------------------------------ B. buying */
{
  const st = afterBills(employed(7, { cash: 30000000 })), o = P.genOffer(st, 'storage', 1), cash0 = st.household.cash, nw0 = L.netWorth(st), q = P.buyQuote(st, o, {});
  eq([q.tax, q.lawyer, q.cash, q.owed], [Math.ceil(o.price * 0.03), Math.ceil(o.price * 0.01), o.price + Math.ceil(o.price * 0.03) + Math.ceil(o.price * 0.01), 0], 'B in cash: the price, the purchase tax and the lawyer — and nothing else');
  const r = P.buy(st, o, {}), p = P.propOf(st, r.id);
  eq([cash0 - st.household.cash, bal(st, 'A:property:' + p.id), bal(st, 'X:property:buy'), p.book, sick(st)], [q.cash, o.price, q.tax + q.lawyer, o.price, []], 'B the purchase is one balanced entry: the property at its price, the costs as an expense');
  ok(L.netWorth(st) < nw0 && nw0 - L.netWorth(st) >= q.tax + q.lawyer, `B buying never makes anyone richer on the day: the conservative net worth fell by ${M.fmt(nw0 - L.netWorth(st))} (costs ${M.fmt(q.tax + q.lawyer)})`);
  eq(L.netWorthBook(st), nw0 - (q.tax + q.lawyer) + (L.netWorthBook(st) - L.netWorthBook(st)), 'B the accountant\'s net worth fell by exactly the costs');
  // the mortgage rules
  const m = afterBills(employed(8, { cash: 12000000 })), so = P.genOffer(m, 'studio', 2), K = R.kinds.studio, minDown = M.pctBp(so.price, K.minDownBp);
  eq(P.buyQuote(m, so, { down: minDown - 100, months: 240 }).reason, 'down', 'B less than the minimum own share: refused');
  eq(P.buyQuote(m, so, { down: minDown, months: 300 }).reason, 'months', 'B a longer mortgage than the bank gives: refused');
  eq(P.buyQuote(m, so, { down: minDown, months: 36 }).reason, 'dti', 'B a payment above what the bank accepts for this income: refused, with both numbers');
  const qm = P.buyQuote(m, so, { down: minDown, months: 240 }), room = M.pctBp(L.netPay(m.job.gross) + M.pctBp(so.rent, 7000), 3500) - L.loanPayments(m);
  ok(qm.ok ? qm.payment <= room : qm.reason === 'dti', `B the payment the bank accepts: at most 35 % of net pay + 70 % of the rent, less the other loans (${qm.ok ? M.fmt(qm.payment) + ' ≤ ' + M.fmt(room) : 'refused for this life'})`);
  const jobless = L.generateOpening(8, { bg: 'rich' }); give(jobless, 12000000); eq(P.buyQuote(jobless, P.genOffer(jobless, 'studio', 2), { down: minDown * 2, months: 240 }).reason, 'income', 'B no job: no mortgage');
  eq(P.buyQuote(jobless, P.genOffer(jobless, 'storage', 1), {}).ok, true, 'B …but a cash purchase needs no job');
  const late = clone(m); late.arrears.balance = 5; eq(P.buyQuote(late, so, { down: minDown, months: 240 }).reason, 'arrears', 'B an unpaid bill: no mortgage');
  const poor = L.generateOpening(9, { bg: 'poor' }); eq(P.buyQuote(poor, P.genOffer(poor, 'storage', 1), {}).reason, 'no-cash', 'B not enough in the account: refused, with what is needed');
  let found = null; for (let seed = 1; seed <= 80 && !found; seed++) { const s = afterBills(employed(seed, { cash: 14000000, months: 6 })); const of = P.genOffer(s, 'studio', 2), dn = M.pctBp(of.price, 4000), qq = P.buyQuote(s, of, { down: dn, months: 240 }); if (qq.ok) found = { s, of, dn, qq }; }
  ok(!!found, 'B a life whose income carries a studio with 40 % down exists among 80 seeds');
  const { s, of, dn, qq } = found, c0 = s.household.cash, n0 = L.netWorth(s), rr = P.buy(s, of, { down: dn, months: 240 }), loan = s.loans.find((l) => l.kind === 'mortgage'), pp = P.propOf(s, rr.id);
  eq([c0 - s.household.cash, loan.balance, -bal(s, 'L:loan:' + loan.id), pp.loanId, sick(s)], [dn + qq.tax + qq.lawyer, of.price - dn, of.price - dn, loan.id, []], 'B with a mortgage: only the own share and the costs leave the account; the rest is a loan in the books');
  ok(L.netWorth(s) < n0, 'B …and the net worth still falls on the day');
  const pay0 = loan.payment, bal0 = loan.balance; month(s, steady, 3);
  ok(loan.balance < bal0 && loan.paidInterest > 0 && sick(s).length === 0, `B the mortgage is paid on bills day like any loan (payment ${M.fmt(pay0)})`);
  s.macro.primeBp += 200; const before = loan.payment; s.month % 3 === 0 || true; month(s, steady); ok(loan.rateBp === s.macro.primeBp + R.mortgage.spreadBp && loan.payment !== before, 'B the mortgage follows the prime rate: a higher prime, a higher payment');
}

/* ------------------------------------------------------------------ C. a month */
{
  let dbl = 0, rentBad = 0, sickN = 0, taxBad = 0, rentMonths = 0, lives = 0, twice = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const { st, p } = owner(seed); lives++;
    for (let m = 0; m < 36; m++) {
      const r0 = p.total.rent, t0 = p.total.tax; month(st, steady);
      const ks = keysOf(st, p.id, st.month - 1).concat(keysOf(st, p.id, st.month)), rents = ks.filter((e) => e.key.endsWith(':rent') && e.m === (st.cycle ? st.month - 1 : st.month));
      if (rents.length > 1) dbl++;
      const got = p.total.rent - r0; if (got > 0) { rentMonths++; if (got !== p.rent && got !== rents.reduce((s, e) => s - e.lines.find((l) => l[0] === 'I:property:rent')[1], 0)) rentBad++; if (p.total.tax - t0 !== Math.ceil(got * 0.1)) taxBad++; }
      if (sick(st).length) sickN++;
    }
    if (bal(st, 'I:property:rent') !== -p.total.rent) rentBad++;
    if (seed <= 20) { afterBills(st); const snap = J(st), sum = P.stepProperty(st); if (J(st) !== snap || sum.net !== 0) twice++; }
  }
  eq([dbl, rentBad, taxBad, sickN], [0, 0, 0, 0], `C ${lives} owners × 36 months: at most one rent a month, every rent in the ledger equals the lease, 10 % tax on each, healthy books (${rentMonths} paid months)`);
  eq(twice, 0, 'C running the property month a second time on the same bills day changes nothing — no double income');
}

/* ------------------------------------------------------------------ D. empty months */
{
  let vacant = 0, months = 0, incomeWhileEmpty = 0, costWhileEmpty = 0, emptyMonths = 0, found = 0, afterAd = 0;
  for (let seed = 1; seed <= 150; seed++) {
    const { st, p } = owner(seed, { n: 2 });
    for (let m = 0; m < 48; m++) {
      const wasEmpty = !p.lease, r0 = p.total.rent, x0 = bal(st, 'X:property:vacant'), tn = p.tenants; month(st, steady); months++;
      if (wasEmpty) { emptyMonths++; if (p.total.rent !== r0) incomeWhileEmpty++; if (bal(st, 'X:property:vacant') > x0) costWhileEmpty++; if (p.tenants > tn) { found++; if (count(p, 'tenant-in') > 0) afterAd++; } }
    }
    vacant += p.total.vacant;
  }
  ok(vacant / months > 0.02 && vacant / months < 0.4, `D empty periods exist and are not the rule: ${(vacant * 100 / months).toFixed(1)} % of the months had no tenant`);
  eq([incomeWhileEmpty, costWhileEmpty], [0, emptyMonths], `D an empty month brings no rent and has its own cost — all ${emptyMonths} of them`);
  ok(found > 0 && afterAd === found, 'D a new tenant is recorded, with the rent and the empty months before');
  // the chance of finding a tenant follows the economy
  const rate = (reg) => { let f = 0, n = 0; for (let seed = 1; seed <= 400; seed++) { const { st, p } = owner(seed); p.lease = null; p.defect = null; st.macro.regime = reg; const st2 = nextBills(st); P.stepProperty(st2); n++; if (P.propOf(st2, p.id).lease) f++; } return f / n; };
  const slow = rate('slow'), boom = rate('boom'); ok(boom > slow + 0.1, `D finding a tenant is harder in a slowdown: ${(slow * 100).toFixed(0)} % a month against ${(boom * 100).toFixed(0)} % in a boom`);
}

/* ------------------------------------------------------------------ E. the tenant remembers */
{
  let neglectMin = 0, neglectPrompt = 0, rentMin = 0, rentPrompt = 0, repMin = 0, repPrompt = 0, forced = 0, forcedBad = 0, relUp = 0, renewHi = 0, renewHiN = 0, renewLo = 0, renewLoN = 0;
  for (let seed = 1; seed <= 150; seed++) {
    const a = owner(seed, { kind: 'studio', n: 2 }), b = { st: clone(a.st) }; b.p = P.propOf(b.st, a.p.id); P.setCare(b.st, b.p.id, 'minimal');
    for (let m = 0; m < 60; m++) { month(a.st, steady); month(b.st, steady); }
    neglectPrompt += count(a.p, 'tenant-out', 'neglect'); neglectMin += count(b.p, 'tenant-out', 'neglect');
    rentPrompt += a.p.total.rent; rentMin += b.p.total.rent; repPrompt += a.p.total.repairs; repMin += b.p.total.repairs;
    for (const e of b.st.world.history.filter((h) => h.a === b.p.id && h.t === 'repaired' && h.d.forced)) { forced++; const asked = b.st.world.history.filter((h) => h.a === b.p.id && h.t === 'repair-asked' && h.m <= e.m).pop(); if (!asked || e.d.cost !== asked.d.cost + M.pctBp(asked.d.cost, R.care.deferMarkBp)) forcedBad++; }
    if (a.p.rel > R.care.relStart) relUp++;
  }
  eq(neglectPrompt, 0, 'E with repairs done at once no tenant ever leaves over a repair');
  ok(neglectMin > 20, `E with repairs put off, tenants leave: ${neglectMin} times in 150 lives`);
  ok(rentMin < rentPrompt, `E …and the rent of five years is lower (${M.fmt(rentMin)} against ${M.fmt(rentPrompt)} over 150 lives)`);
  ok(forced > 50 && forcedBad === 0, `E a repair that waited until it could not wait costs exactly 30 % more (${forced} of them)`);
  ok(relUp > 60, 'E prompt care raises the relationship above where it started for most tenants');
  // the end of a lease depends on how the tenant was treated
  for (let seed = 1; seed <= 600; seed++) { const { st, p } = owner(seed, { n: 1 }); if (!p.lease) continue; for (const rel of [9, 1]) { const c = nextBills(st), q = P.propOf(c, p.id); q.rel = rel; q.defect = null; q.request = null; q.lease.until = c.month; const before = q.lease.n; P.stepProperty(c);
    const stayed = !!q.lease && q.lease.n === before && q.lease.until > c.month; if (rel === 9) { renewHiN++; if (stayed) renewHi++; } else { renewLoN++; if (stayed) renewLo++; } } }
  ok(renewHi / renewHiN > renewLo / renewLoN + 0.3, `E a tenant who was looked after renews far more often: ${(renewHi * 100 / renewHiN).toFixed(0)} % against ${(renewLo * 100 / renewLoN).toFixed(0)} %`);
}

/* ------------------------------------------------------------------ F. delegation: cost and risk */
{
  let fee = 0, feeBad = 0, missA = 0, missS = 0, repA = 0, repS = 0, n = 0, relet = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const a = owner(seed, { kind: 'studio', n: 2 }), b = { st: clone(a.st) }; b.p = P.propOf(b.st, a.p.id); P.setManage(b.st, b.p.id, 'agent'); n++;
    for (let m = 0; m < 48; m++) { const r0 = b.p.total.rent, x0 = bal(b.st, 'X:property:agent'), tn = b.p.tenants; month(a.st, steady); month(b.st, steady); const got = b.p.total.rent - r0, paid = bal(b.st, 'X:property:agent') - x0;
      if (b.p.tenants > tn) relet++; else if (got > 0) { fee += paid; if (paid !== Math.ceil(got * 0.08)) feeBad++; } }
    missS += count(a.p, 'rent-missed'); missA += count(b.p, 'rent-missed');
    const cost = (x) => x.st.world.history.filter((h) => h.a === x.p.id && h.t === 'repaired' && !h.d.forced).reduce((s, h) => s + h.d.cost, 0), askd = (x) => x.st.world.history.filter((h) => h.a === x.p.id && h.t === 'repaired' && !h.d.forced).length;
    repS += askd(a.st ? a : a) ? cost(a) / askd(a) : 0; repA += askd(b) ? cost(b) / askd(b) : 0;
  }
  eq(feeBad, 0, `F the agent takes exactly 8 % of every rent received (${M.fmt(fee)} over ${n} lives), and a month's rent for a new tenant (${relet} times)`);
  ok(missA > missS * 1.2, `F the risk of delegating: the agent's tenants miss a payment more often (${missA} against ${missS})`);
  ok(repA > repS * 1.05, 'F …and a repair through the agent costs more');
  // what delegation buys: a worn-out owner makes the tenant wait, an agent does not
  const t = owner(3, { kind: 'studio', n: 2 }); t.p.defect = null; t.p.request = { since: t.st.month + 1, cost: 50000, why: 'wear' }; t.p.lease = t.p.lease || { until: t.st.month + 12, n: 1, late: 0 };
  const self = nextBills(t.st), ag = nextBills(t.st); P.setManage(ag, t.p.id, 'agent');
  for (const s of [self, ag]) { s.time.energy = 2; P.propOf(s, t.p.id).request.since = s.month; P.stepProperty(s); }
  eq([P.propOf(self, t.p.id).request != null, P.propOf(ag, t.p.id).request, P.propOf(self, t.p.id).rel < P.propOf(ag, t.p.id).rel], [true, null, true], 'F worn out (energy 2): the repair of a self-managed property waits a month and the tenant minds; the agent fixes it the same month');
  eq(P.setManage(t.st, t.p.id, 'self').reason, 'same', 'F asking for the management it already has is refused');
}

/* ------------------------------------------------------------------ G. selling */
{
  let early = 0, lateSale = 0, netBad = 0, after = 0, loanLeft = 0, n = 0, rentWhile = 0, sickN = 0, marker = 0, rangeBad = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const { st, p } = owner(seed, { n: 1 }); month(st, steady, 6); afterBills(st);
    const q = P.list(st, p.id, false), range = R.sale.months[st.macro.regime]; n++;
    if (!q.ok || p.status !== 'listed' || q.months < range[0] || q.months > range[1]) rangeBad++;
    const due = p.listing.due, cash = () => st.household.cash; let soldAt = null, c0 = cash(), r0 = p.total.rent;
    for (let m = 0; m < 10 && p.status !== 'sold'; m++) { c0 = cash(); const x = clone(st); month(st, steady); if (p.status === 'sold') { soldAt = p.sold.m; void x; } else if (st.month > due) lateSale++; }
    if (soldAt == null) { lateSale++; continue; }
    if (soldAt < due) early++;
    if (p.total.rent > r0) rentWhile++;
    const sold = p.sold; if (sold.net !== sold.price - sold.costs - sold.tax - sold.loan) netBad++;
    if (bal(st, 'A:property:' + p.id) !== 0 || p.book !== 0 || p.lease !== null) netBad++;
    month(st, steady, 12);
    if (st.ledger.entries.some((e) => e.key.includes(':prop:' + p.id + ':') && e.m > soldAt)) after++;
    const wv = L.world.worldView(st); if (wv.markers.some((mk) => mk.id === p.id) || wv.countries[0].assets.some((a) => a.id === p.id) || !wv.countries[0].sold.some((a) => a.id === p.id) || P.propRealisable(st, p) !== 0) marker++;
    if (sick(st).length) sickN++;
  }
  eq([rangeBad, early, lateSale], [0, 0, 0], `G ${n} sales: each takes the number of months the economy gives it — never the same day, never before its date, always on it`);
  ok(rentWhile > n * 0.5, `G while the property waits for a buyer it goes on working (${rentWhile} of ${n} still got rent)`);
  eq(netBad, 0, 'G what reaches the account is the price less the agent, the lawyer, the tax on a gain and the mortgage — and the property leaves the books');
  eq([after, marker, sickN], [0, 0, 0], 'G after the sale: not one more entry for that property in 12 months (no rent, no cost), it is off the map, it counts for nothing in the net worth — and it stays in the history');
  // with a mortgage: the loan is closed from the proceeds
  let m = null; for (let seed = 1; seed <= 80 && !m; seed++) { const s = afterBills(employed(seed, { cash: 14000000 })), of = P.genOffer(s, 'studio', 2), dn = M.pctBp(of.price, 4000); if (P.buyQuote(s, of, { down: dn, months: 240 }).ok) { const r = P.buy(s, of, { down: dn, months: 240 }); m = { s, p: P.propOf(s, r.id) }; } }
  month(m.s, steady, 4); afterBills(m.s); const lid = m.p.loanId, lb = m.s.loans.find((l) => l.id === lid).balance; P.list(m.s, m.p.id, true); const cq = m.s.household.cash;
  eq([m.p.listing.due - m.s.month, m.p.listing.bp], [1, R.sale.quickBp], 'G a quick sale: one month, at 92 % of the value');
  month(m.s, steady); loanLeft = m.s.loans.some((l) => l.id === lid) ? 1 : 0;
  ok(m.p.status === 'sold' && loanLeft === 0 && bal(m.s, 'L:loan:' + lid) === 0 && m.p.sold.loan > 0 && m.p.sold.loan <= lb && sick(m.s).length === 0, 'G the mortgage is paid off from the proceeds and leaves the list of loans and the books');
  void cq;
  // tax only on a gain
  const g = owner(5, { n: 1 }); g.st.world.market.propPpm = Math.floor(g.st.world.market.propPpm * 1.5); const qg = P.saleQuote(g.st, g.p); ok(qg.gain > 0 && qg.tax === Math.ceil(qg.gain * 0.25), 'G a gain is taxed at 25 % (after the costs of buying and selling)');
  g.st.world.market.propPpm = Math.floor(g.st.world.market.propPpm * 0.5); eq(P.saleQuote(g.st, g.p).tax, 0, 'G a loss is not taxed');
  // taking it off the market
  const u = owner(6, { n: 1 }); P.list(u.st, u.p.id); const r1 = P.unlist(u.st, u.p.id); month(u.st, steady, 8); eq([r1.ok, u.p.status, u.p.listing, P.unlist(u.st, u.p.id).ok], [true, 'active', null, false], 'G a listing can be withdrawn before a buyer is found; the property stays owned');
  // a price that does not cover the mortgage, and no cash to add
  const w = clone(m.s); const wp = P.propOf(w, m.p.id); wp.status = 'active'; wp.sold = null; wp.book = wp.paid; wp.loanId = 77;
  w.loans.push({ id: 77, kind: 'mortgage', label: 't', principal: wp.paid, balance: wp.paid, spreadBp: 150, rateBp: 750, months: 240, monthsLeft: 240, payment: 100000, start: w.month, missed: 0, paidPrincipal: 0, paidInterest: 0 });
  LG.post(w, 'm' + w.month + ':test:underwater', 'test', 'test', [['A:property:' + wp.id, wp.paid], ['L:loan:77', -wp.paid]]); w.world.market.propPpm = Math.floor(w.world.market.propPpm * 0.6);
  LG.post(w, 'm' + w.month + ':test:drain', 'test', 'test', [['X:shock', w.household.cash], ['A:cash', -w.household.cash]]); w.household.cash = 0; w.job = null;
  afterBills(w); P.list(w, wp.id, true); const due0 = wp.listing.due; month(w, { lifestyle: 'frugal' }, 2);
  ok(wp.status === 'listed' && wp.listing.due > due0 && wp.events.some((e) => e.t === 'sale-stuck'), 'G a sale whose price does not cover the mortgage does not close without the missing cash: the property stays owned, and the reason is recorded');
}

/* ------------------------------------------------------------------ H. value */
{
  const { st, p } = owner(7, { n: 1 }), mv = P.marketValue(st, p), q = P.saleQuote(st, p, R.value.haircutBp);
  eq(P.propRealisable(st, p), q.net + q.loan, 'H the conservative value is what a sale today at 95 % would leave, before the mortgage');
  ok(P.propRealisable(st, p) < mv && mv === p.paid, 'H on the day of buying the market value is the price, and the conservative value is below it');
  st.world.market.propPpm = Math.floor(st.world.market.propPpm * 1.2); ok(P.marketValue(st, p) > mv && P.propRealisable(st, p) < P.marketValue(st, p) && p.book === p.paid, 'H when prices rise the value follows; the books keep the price that was paid');
  eq(L.netWorthBook(st) - L.netWorth(st), p.book - P.propRealisable(st, p), 'H the two net worths differ by exactly book − conservative');
  ok(P.carryCost(st, p) > 0, 'H a property has a fixed monthly cost even when it is empty (the reserve the chapter goals ask for)');
}

/* ------------------------------------------------------------------ I. abroad: priced and rented in euro */
{
  const st = afterBills(employed(9, { cash: 60000000 })); eq(L.worldDecisions.offerOf(st, 'flat_pt'), null, 'I before chapter 3 there is no offer abroad');
  forceChapter(st, 3); const o = L.worldDecisions.offerOf(st, 'flat_pt'), rate = st.world.market.eurPpm, q = P.buyQuote(st, o, {});
  ok(o && o.cur === 'EUR' && q.ok && q.priceLocal === I.payCost(o.price, rate).base && q.fx === I.payCost(o.price, rate).fee && q.fx > 0, 'I the price in euro is paid in shekels at the day\'s rate, rounded up, plus the conversion spread');
  eq(P.buyQuote(st, o, { down: Math.floor(q.priceLocal / 2), months: 120 }).reason, 'no-mortgage', 'I no mortgage for a buyer from another country');
  const cash0 = st.household.cash, r = P.buy(st, o, {}), p = P.propOf(st, r.id);
  eq([p.manage, P.setManage(st, p.id, 'self').reason, p.country, st.world.countries.includes('pt'), bal(st, 'X:fx'), sick(st)], ['agent', 'agent-only', 'pt', true, q.fx, []], 'I it is run by a local agent only, it stands in Portugal, and the spread is in the books');
  const quick = P.saleQuote(st, p, 10000); ok(quick.net < cash0 - st.household.cash - q.tax - q.lawyer && quick.fx > 0, 'I buying and selling at the same price and rate loses the two conversions — no profit from the currency');
  // the same euro rent is a different number of shekels each month; costs are converted too
  const got = []; let fxIn = 0, bad = 0;
  for (let m = 0; m < 30; m++) { const r0 = p.total.rent, x0 = bal(st, 'X:fx'), lease0 = p.rent; month(st, steady); const rent = p.total.rent - r0;
    if (rent > 0) { got.push(rent); const k = keysOf(st, p.id, st.cycle ? st.month - 1 : st.month).find((e) => e.key.endsWith(':rent')); const cashLine = k.lines.find((l) => l[0] === 'A:cash')[1], fxLine = (k.lines.find((l) => l[0] === 'X:fx') || [0, 0])[1];
      if (cashLine + fxLine !== rent || fxLine !== Math.ceil(rent * 0.01) || rent !== I.toLocal(lease0, st.world.market.eurPpm)) bad++; fxIn += fxLine; }
    if (bal(st, 'X:fx') < x0 || sick(st).length) bad++; }
  ok(got.length >= 15 && new Set(got).size > got.length * 0.8, `I the rent of ${p.rent / 100} € arrived as ${new Set(got).size} different amounts in ${got.length} months (from ${M.fmt(Math.min(...got))} to ${M.fmt(Math.max(...got))})`);
  eq(bad, 0, 'I every rent: converted at that day\'s rate rounded down, 1 % spread taken, the rest to the account; healthy');
  ok(fxIn > 0 && P.marketValue(st, p) === I.toLocal(P.marketCur(st, p), st.world.market.eurPpm), 'I its value in shekels moves with the euro');
  const wv = L.world.worldView(st), pt = wv.countries.find((c) => c.id === 'pt'); ok(pt.open && pt.assets.length === 1 && pt.assets[0].id === p.id && pt.income > 0 && wv.markers.some((mk) => mk.id === p.id && mk.country === 'pt'), 'I the globe shows it in Portugal, with its own income');
}

/* ------------------------------------------------------------------ J. save → load */
{
  const a = owner(11, { kind: 'studio', n: 2 }).st; month(a, steady, 5); const b = reload(a); eq(J(b), J(a), 'J a save with a property loads identical');
  const id = a.world.props[0].id; P.setCare(a, id, 'minimal'); P.setCare(b, id, 'minimal'); month(a, steady, 20); month(b, steady, 20); afterBills(a); afterBills(b); P.list(a, id); P.list(b, id); month(a, steady, 8); month(b, steady, 8);
  eq([J(b) === J(a), a.world.props[0].status], [true, 'sold'], 'J the loaded life has the same tenants, repairs and sale as the one that was never saved');
  const mid = owner(12, { n: 1 }).st; afterBills(month(mid, steady, 2)); P.list(mid, mid.world.props[0].id, true); const l2 = reload(mid); month(mid, steady, 2); month(l2, steady, 2);
  eq([l2.world.props[0].status, l2.household.cash, l2.world.props[0].events.filter((e) => e.t === 'sold').length], ['sold', mid.household.cash, 1], 'J a save made while a sale is waiting: the sale closes once after the load, for the same amount');
}

/* ------------------------------------------------------------------ K. the estate agent's desk and the board decisions */
{
  const st = afterBills(employed(13, { cash: 30000000 })), cash0 = st.household.cash, day0 = st.clock.day;
  land(st, POS.realty); let v = G.sceneView(st); const inst = st.flow.cur.scene.instance, o = st.scenes.list[inst].data.offer;
  eq([st.flow.state, L.sceneContract.checkView(v), v.missing.map((m) => m.id)], ['scene-active', [], ['condition']], 'K the desk is a scene that follows the contract, and says what was not checked');
  ok(!v.facts.some((f) => /ליקוי/.test(f.value)) && !J(v.numbers).includes(String(o.defect)) || o.defect === 0, 'K the hidden defect is not on the sheet before the inspection');
  eq(v.actions.find((a) => a.id === 'ask-cut').state, 'blocked', 'K no reduction can be asked for before something was found');
  const pi = send(st, 'propose', { kind: 'inspect', args: { what: 'eng' } }); ok(pi.ok && pi.proposal.cost.days === 2 && pi.proposal.cost.money > 0 && pi.proposal.time.days === 2, 'K the inspection states its price and its two days before it is confirmed');
  send(st, 'confirm', { id: pi.proposal.id }); send(st, 'apply'); v = G.sceneView(st);
  eq([st.clock.day - day0 - L.CAL.turnDays, cash0 - st.household.cash, v.missing.length, v.facts.find((f) => f.id === 'condition').source], [2, pi.proposal.cost.money, 0, 'checked'], 'K the inspection took two days and its fee, and the condition is now a checked fact');
  const g2 = P.genOffer(st, o.kind, o.n); eq([g2.defect, g2.price], [o.defect, o.price], 'K the inspection revealed the defect; it did not re-roll the offer');
  if (o.defect > 0) { const cut = v.actions.find((a) => a.id === 'ask-cut'); send(st, 'propose', { kind: 'offer', args: cut.args }); if (st.flow.state === 'confirm') send(st, 'confirm', { id: st.flow.cur.pending.id }); send(st, 'apply'); eq(G.sceneView(st).numbers.price, o.price - M.pctBp(o.defect, 8000), 'K a found defect takes 80 % of its repair off the price'); }
  else eq(v.actions.find((a) => a.id === 'ask-cut').state, 'blocked', 'K nothing found: no reduction');
  const buy = G.sceneView(st).actions.find((a) => a.id === 'buy-full'), c1 = st.household.cash, pb = send(st, 'propose', { kind: 'buy', args: buy.args });
  ok(pb.ok && pb.proposal.cost.money === buy.cost.money && pb.proposal.lines.some((l) => /אי אפשר לבטל/.test(l)), 'K buying shows everything that leaves the account and that it cannot be undone');
  send(st, 'confirm', { id: pb.proposal.id }); const mid = reload(st); send(st, 'apply'); send(st, 'returned');
  eq([c1 - st.household.cash, st.world.props.length, mid.world.props.length, mid.household.cash, st.scenes.open], [buy.cost.money, 1, 1, st.household.cash, null], 'K confirmed: bought once — also when the page was reloaded between the confirmation and the result');
  const pid = st.world.props[0].id, prop = () => P.propOf(st, pid);      // (dispatch commits a copy: the property object is a new one after every action)
  ok(prop().events[0].d.checked === true && L.world.assetCard(st, pid).events[0].text.includes('אחרי בדיקת מהנדס'), 'K the asset card remembers how it was bought');
  // leaving without deciding
  const t = afterBills(employed(14, { cash: 30000000 })), tc = t.household.cash; land(t, POS.realty); send(t, 'leave'); send(t, 'returned'); land(t, POS.realty);
  ok(t.household.cash === tc && t.scenes.open === null && st.scenes.list && G.sceneView(t).instance.endsWith('-2'), 'K leaving costs nothing; the next visit shows another property');
  send(t, 'leave'); send(t, 'returned');
  // the board decisions: care, management, listing
  const snap = J(st), pc = send(st, 'propose', { kind: 'prop-care', args: { id: pid, care: 'minimal' } }); ok(pc.ok && pc.proposal.lines.length >= 2, 'K changing the care asks for a confirmation that explains the price of waiting'); send(st, 'cancel'); eq(J(st), snap, 'K cancel: nothing changed');
  ok(decide(st, 'prop-care', { id: pid, care: 'minimal' }).applied && prop().care === 'minimal' && decide(st, 'prop-manage', { id: pid, manage: 'agent' }).applied && prop().manage === 'agent', 'K care and management change through confirmed decisions');
  eq(send(st, 'propose', { kind: 'prop-care', args: { id: 'p99', care: 'prompt' } }).ok, false, 'K a property that is not owned: refused');
  const ls = decide(st, 'prop-list', { id: pid, quick: false }); ok(ls.applied && prop().status === 'listed' && ls.proposal.lines.some((l) => /חודשים/.test(l)), 'K listing says how long a sale takes');
  eq([send(st, 'propose', { kind: 'prop-list', args: { id: pid } }).ok, decide(st, 'prop-unlist', { id: pid }).applied, prop().status], [false, true, 'active'], 'K it cannot be listed twice; it can be withdrawn');
  eq(sick(st), [], 'K healthy');
}

/* ------------------------------------------------------------------ L. a long run */
{
  let sickN = 0, lives = 0, months = 0, sold = 0, arr = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const st = afterBills(employed(seed, { cash: seed % 2 ? 9000000 : 14000000 })), kind = seed % 2 ? 'storage' : 'studio', o = P.genOffer(st, kind, seed % 2 ? 1 : 2);
    const opt = kind === 'studio' ? { down: M.pctBp(o.price, 4000), months: 240, manage: seed % 4 === 0 ? 'agent' : 'self' } : { manage: seed % 3 === 0 ? 'agent' : 'self' }; if (!P.buy(st, o, opt).ok) continue; lives++;
    const p = st.world.props[0]; if (seed % 5 === 0) P.setCare(st, p.id, 'minimal');
    for (let m = 0; m < 72; m++) { month(st, seed % 7 === 0 && m > 12 ? { lifestyle: 'comfortable', quit: true } : steady); months++; if (L.problems(st).length) { sickN++; break; } if (m === 40 && seed % 6 === 0 && p.status === 'active') { afterBills(st); P.list(st, p.id, seed % 12 === 0); } }
    if (p.status === 'sold') sold++; if (st.record.arrangements) arr++;
  }
  eq(sickN, 0, `L ${lives} owners (cash and mortgage, self and agent, both kinds of care, some who stop working, some who sell) × 72 months = ${months} months: every state healthy (${sold} sold, ${arr} went through a debt arrangement)`);
}
done();
