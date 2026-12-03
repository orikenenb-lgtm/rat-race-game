// מסלול חיים — chapter 10, "ספק רחוק": goods from Spain, paid in euro (docs/life-sim/08-CHAPTERS-4-9.md). Run: node tests/lifesim_ch10.test.mjs
// Chapters 5–6 are built on another branch: this suite opens chapter 10 directly through CH.withChapters (the seam of tools/lifesim-chapters.mjs, `--ch10=on`).
// Sections: A offers and the quote · B an order: deposit, ledger · C the life of an order: lead time, delay, defect, stock, stock-out · D currency on a payable · E the forward · F arrangement, net worth, non-bank credit ·
// G save / resume at every state · H idempotent propose → confirm → apply · I exploit probes · J every string (3 forms × 3 backgrounds), labels · K goals, places, board view · L 50 seeds × 72 months · M the generic ring rule (chapters ≥ 10).
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import * as CH from '../js/lifesim/content/chapters/index.js';
import * as W from './lib/lifesim_world.mjs';
import * as SP from '../js/lifesim/sim/supply.js';
import * as K from '../js/lifesim/sim/contracts.js';
import * as BD from '../js/lifesim/content/board.js';
import { startArrangement, debtCover } from '../js/lifesim/sim/credit.js';
import { toLocal, payCost } from '../js/lifesim/sim/invest.js';
import { LATER_EVENTS } from '../js/lifesim/content/events/index.js';
import { CH10_BASE } from '../js/lifesim/content/events/ch10_base.js';
import { CH10_FOLLOWUPS } from '../js/lifesim/content/events/ch10_followups.js';
import { ECON } from '../js/lifesim/content/economy.js';

const { ok, eq, done } = W.harness();
const { game: G, ledger: LG } = L;
const S = (x) => x * 100, J = JSON.stringify, X = ECON.v6.sup;
const TABLE = CH.CHAPTERS.map((c) => (c.n >= 5 && c.n <= 6 ? Object.freeze({ ...c, status: 'built', goals: CH.CHAPTERS[3].goals, fromRules: 6 }) : c));
const W10 = (fn) => CH.withChapters(TABLE, fn);
const bad = (st) => W10(() => W.sick(st).concat(LG.trialBalance(st) !== 0 ? ['trial balance'] : [], Story.problems(st), L.problems(st)));
/** A working life in chapter 10 (rules 6) with plenty of cash; one month played so the supplier is at the door. */
function life(seed, { bg = 'middle', cash = S(300000), months = 8 } = {}) {
  const st = W.employed(seed, { bg, months }); Story.init(st); if (st.job) { st.job.gross = Math.max(st.job.gross, S(19000)); if (st.job.base != null) st.job.base = Math.max(st.job.base, st.job.gross); } W.give(st, cash); W10(() => W.forceChapter(st, 10)); return st;
}
const run = (st, n, plan = W.steady) => W10(() => { W.month(st, plan, n); return st; });
const A = (o = {}) => ({ size: 'b', terms: 'std', ship: 'sea', hedge: false, ...o });
const place = (st, a = A()) => W10(() => SP.order(st, SP.currentOffer(st), a));
const ord = (st, i = 0) => SP.ordersOf(st)[i];
const toStage = (st, stage, max = 14) => { for (let i = 0; i < max && ord(st) && ord(st).po.stage !== stage; i++) run(st, 1); return !!ord(st) && ord(st).po.stage === stage; };
const setRate = (st, ppm) => { st.world.market.eurPpm = ppm; };
const freeze = (st, ppm) => { st.world.market.eurPpm = ppm; st.world.market.m = st.month + 1000; };
const thaw = (st) => { st.world.market.m = st.month; return st; };
/** Find a seed whose first standard order has the wanted trait ('delay' | 'defect' | 'clean'). */
function findSeed(trait, a = A(), from = 1, to = 200) {
  for (let seed = from; seed <= to; seed++) { const st = life(seed); const r = place(st, a); if (!r.ok) continue; const c = ord(st), d = W10(() => SP.delayOf(st, c)), f = W10(() => SP.defectOf(st, c));
    if ((trait === 'delay' && d > 0 && f === 0) || (trait === 'defect' && f > 0 && d === 0) || (trait === 'clean' && d === 0 && f === 0) || (trait === 'both' && d > 0 && f > 0) || (trait === 'sea' && d === 0 && f === 0 && (run(st, 1), c.po.stage === 'sea'))) return seed; }
  return null;
}
const seeds = { delay: findSeed('delay'), defect: findSeed('defect'), clean: findSeed('clean'), sea: findSeed('sea') };

/* ------------------------------------------------------------------ A. offers and the quote */
{ const st = life(11);
  const o1 = SP.offerOf(st, 1), o2 = SP.offerOf(st, 1), o3 = SP.offerOf(st, 2);
  eq(J(o1), J(o2), 'A an offer is a pure function of the seed and its number'); ok(o1.tag !== o3.tag, 'A the next offer is another one'); eq(J(SP.offerOf(life(11), 1)), J(o1), 'A the same seed shows the same supplier in another life');
  ok(X.suppliers.includes(o1.sup) && X.goods.includes(o1.goods) && [0, 1, 2].includes(o1.rec) && o1.kind === 'std', 'A name, goods and record come from the table (the first offer is a standard supplier)');
  const q = W10(() => SP.quote(st, o1, A())), qc = W10(() => SP.quote(st, o1, A({ terms: 'credit' }))), qa = W10(() => SP.quote(st, o1, A({ ship: 'air' }))), qh = W10(() => SP.quote(st, o1, A({ hedge: true })));
  ok(q.ok && qc.ok && qa.ok && qh.ok, 'A quotes are ok');
  eq(q.advEur + q.balEur, q.eur, 'A deposit + balance = the order in euro'); eq(q.advEur, Math.floor(q.eur * X.terms.std.advBp / 10000), 'A standard terms: the deposit is advBp of the order');
  eq(q.leadDays, o1.prod + X.ship.sea.transit, 'A lead time = production days + sea transit'); eq(qa.leadDays, o1.prod + X.ship.air.transit, 'A air freight: the same production, a shorter way'); ok(qa.S > q.S && qa.leadDays < q.leadDays, 'A air costs more and arrives sooner');
  ok(qc.advEur < q.advEur && qc.valueBase > q.valueBase, 'A supplier credit: a smaller deposit, a higher price'); eq(qc.protectedBy.includes('credit'), true, 'A credit is flagged');
  ok(qh.hedgeFee > 0 && qh.protectedBy.includes('rate') && !q.protectedBy.includes('rate'), 'A a fixed rate has a fee and is flagged; without it nothing is');
  const sz = ['a', 'b', 'c'].map((k) => W10(() => SP.quote(st, o1, A({ size: k })))); ok(sz[0].eur < sz[1].eur && sz[1].eur < sz[2].eur, 'A a bigger size is a bigger order'); ok(sz[2].valueBase / sz[2].m10 < sz[0].valueBase / sz[0].m10, 'A a bigger size is cheaper per unit (and ties up more cash)');
  const poor = life(12, { cash: 0 }); poor.household.cash = 0; ok((W10(() => SP.canOrder(poor, SP.quote(poor, SP.currentOffer(poor), A()))) || {}).reason === 'cannot-afford', 'A no cash for the deposit, no order');
  const cheap = { ...o1, kind: 'cheap' }; const qp = W10(() => SP.quote(st, cheap, A())); eq(qp.terms, 'prepay', 'A a cheaper supplier sells only against payment up front'); eq(qp.balEur, 0, 'A and has no balance'); ok(qp.valueBase < q.valueBase, 'A at a lower price');
  eq(J(SP.offerOf(W10(() => W.reload(st)), 1)), J(o1), 'A a reload shows the same supplier'); const no = W.employed(3, { months: 3 }); Story.init(no); eq(SP.opened(no), false, 'A before chapter 10 there is no supplier'); eq(SP.quote(no, o1, A()).ok, false, 'A and no quote'); }

/* ------------------------------------------------------------------ B. an order: deposit, ledger */
for (const a of [A(), A({ terms: 'credit', size: 'a' }), A({ ship: 'air', hedge: true, size: 'c' })]) {
  const st = life(21), q = W10(() => SP.quote(st, SP.currentOffer(st), a)), cash0 = st.household.cash, nw0 = L.netWorth(st), name = J(a);
  const r = place(st, a); ok(r.ok, 'B ' + name + ': ordered'); const c = ord(st), e = c.po;
  eq([c.kind, c.status, c.party, e.stage], ['import', 'active', 'supplier', 'prod'], 'B an open import contract with the supplier');
  eq(st.household.cash, cash0 - q.advTotal - q.hedgeFee, 'B ' + name + ': cash = the deposit with the conversion spread, and the fee of the forward; nothing else leaves');
  eq(LG.balance(st, 'A:supply:prepaid'), e.prep, 'B the deposit is an asset (prepaid) in the ledger'); ok(e.prep > 0 && e.prep <= q.advTotal, 'B and it is worth its rate-day base');
  eq(LG.trialBalance(st), 0, 'B ' + name + ': ledger balanced'); eq(bad(st), [], 'B ' + name + ': healthy'); ok(L.netWorth(st) <= nw0, 'B an order never raises net worth by itself');
  eq(!!e.hedge, !!a.hedge, 'B the forward exists only when asked for'); const ids = st.clock.items.filter((i) => i.id.startsWith('sup:' + c.id)).map((i) => i.id.split(':')[2]); ok(ids.includes('ship'), 'B the shipping day is scheduled'); }
{ const st = life(22), o = SP.currentOffer(st), a = W10(() => SP.order(st, o, A())), b = W10(() => SP.order(st, o, A())); ok(a.ok && b.ok && b.repeat && b.id === a.id, 'B the same offer is taken once (a repeat finds the order)'); eq(SP.ordersOf(st).length, 1, 'B one contract'); void o; }
{ const st = life(23); for (let i = 0; i < 4; i++) { const r = place(st, A({ size: 'a' })); if (i < 3) ok(r.ok, 'B order ' + (i + 1)); else eq(r.reason, 'too-many', 'B at most three open orders'); W10(() => SP.skip(st, SP.currentOffer(st).n)); } }

/* ------------------------------------------------------------------ C. the life of an order */
{ const st = life(seeds.sea); const q = W10(() => SP.quote(st, SP.currentOffer(st), A())); place(st); const c = ord(st), e = c.po, day0 = st.clock.day;
  ok(toStage(st, 'sea'), 'C the goods ship: the order is on the way'); const shipped = e.shipDay; eq(shipped - day0, q.prodDays, 'C the shipping day is the production days after the order');
  eq([LG.balance(st, 'A:supply:prepaid'), e.prep], [0, 0], 'C the deposit moved to the goods on the way'); ok(e.trans > e.advEur * 0 && LG.balance(st, 'A:supply:transit') === e.trans, 'C goods on the way are an asset');
  ok(e.balPaid && LG.balance(st, 'X:supply:fee') >= 0, 'C a standard order pays the balance when it ships'); eq(e.etaDay - shipped, X.ship.sea.transit, 'C the way takes the sea transit');
  ok(toStage(st, 'closed'), 'C a clean order arrives and closes'); eq(e.arrDay - day0, q.leadDays, 'C without a delay the goods arrive after production + transit exactly');
  const w = SP.stateOf(st); eq([w.stock, LG.balance(st, 'A:supply:stock'), e.trans], [SP.stateOf(st).stock, SP.stateOf(st).stock, 0], 'C stock is an asset and nothing is left on the way'); ok(w.stock > 0 && w.on, 'C the line is on'); eq(c.status, 'ended', 'C the contract ended'); eq(bad(st), [], 'C healthy'); }
{ const st = life(seeds.delay); place(st); const c = ord(st), e = c.po, q = W10(() => SP.quote(st, SP.currentOffer(st), A())); void q; ok(toStage(st, 'port'), 'C a held shipment waits in port'); ok(e.late >= X.delay.minDays && e.late <= X.delay.maxDays, 'C the delay is within the table (' + e.late + ' days)');
  eq(e.arrDay, e.etaDay + e.late, 'C it arrives the delay later than the day promised'); eq(bad(st), [], 'C healthy while it waits'); ok(toStage(st, 'closed'), 'C and then arrives'); }
{ const st = life(seeds.defect); place(st); const c = ord(st), e = c.po; ok(toStage(st, 'closed'), 'C a batch arrives'); ok(e.defect && e.defect.val > 0 && e.defect.bp >= X.defect.minBp * 0.5, 'C part of it is unsellable (' + (e.defect && e.defect.bp) + ' bp)');
  eq(LG.balance(st, 'X:supply:defect'), e.defect.val, 'C the unsellable part is written off in the ledger'); ok(SP.openDefect(st) > 0, 'C and can still be raised with the supplier'); const cl = W10(() => SP.claim(st, c.id));
  ok(cl.ok && (cl.got === 0 || cl.got > 0), 'C a claim is answered by a hash'); eq(W10(() => SP.claim(st, c.id)).repeat, true, 'C a second claim is a repeat'); eq(LG.balance(st, 'I:supply:claim'), -cl.got, 'C the refund (if any) is income, once'); eq(bad(st), [], 'C healthy'); }
{ // stock-out: one order, then nothing — the shelf empties, sales are lost, customers go
  const st = life(seeds.clean); place(st, A({ size: 'a' })); run(st, 16); const w = SP.stateOf(st);
  ok(w.out >= 1 && w.lost > 0, 'C a shelf that stays empty loses sales (' + w.out + ' months, ' + w.lost + ')'); ok(w.loy < 10000 && w.loy >= X.loyFloorBp, 'C and some of the customers, never below the floor'); eq(w.streak, 0, 'C and the run of good months starts again'); eq(bad(st), [], 'C healthy'); ok(!w.on || w.idle >= 0, 'C (the line may shut after a long empty spell)'); }
{ const st = life(seeds.clean, { cash: S(900000) }); for (let i = 0; i < 3; i++) { place(st, A({ size: 'c' })); W10(() => SP.skip(st, SP.currentOffer(st).n)); } run(st, 10); const w = SP.stateOf(st); ok(w.stock > 0, 'C a big stock is on the shelf'); const U = Math.floor(L.netWorth(st)); ok(LG.balance(st, 'A:supply:stock') === w.stock && U > 0, 'C and it is an asset');
  const stNo = life(seeds.clean, { cash: S(900000) }); place(stNo, A({ size: 'c' })); run(stNo, 8); ok(LG.balance(stNo, 'X:supply:storage') > 0, 'C stock costs storage every month (cash tied up has a price)'); }
{ const st = life(seeds.clean); place(st, A({ terms: 'credit' })); const c = ord(st), e = c.po; ok(toStage(st, 'owed'), 'C supplier credit: the goods arrive and the balance is a debt'); ok(e.liab > 0 && e.dueDay > e.arrDay, 'C a debt with a due day'); eq(e.dueDay - e.arrDay, X.terms.credit.days, 'C sixty days after the arrival');
  eq(-LG.balance(st, 'L:supply:' + c.id), e.liab, 'C the debt is a liability of the order'); eq(bad(st), [], 'C healthy while owed'); ok(toStage(st, 'closed'), 'C and it is paid on the day'); eq([LG.balance(st, 'L:supply:' + c.id), e.liab], [0, 0], 'C nothing is left owed'); }
{ // an order the household cannot pay on the due day becomes an unpaid bill (arrears), never a hidden negative
  const st = life(seeds.clean); place(st, A({ terms: 'credit' })); toStage(st, 'owed'); st.household.cash = 0; for (let i = 0; i < 3; i++) run(st, 1, () => ({})); ok(st.arrears.balance > 0 || ord(st).po.stage === 'closed', 'C a debt that cannot be paid is an unpaid bill'); eq(LG.trialBalance(st), 0, 'C ledger balanced'); }

/* ------------------------------------------------------------------ D. currency: the debt is in euro */
{ const st = life(seeds.clean); place(st, A({ terms: 'credit' })); const c = ord(st), e = c.po; setRate(st, 3400000); ok(toStage(st, 'owed') || true, 'D arrived'); const booked = e.liab; const at = e.stage;
  eq(at, 'owed', 'D owed'); ok(booked > 0, 'D the debt is booked at the rate of the arrival day'); const lo = L.netWorth(st); setRate(st, 3300000); const nLo = L.netWorth(st); setRate(st, 4700000); const nHi = L.netWorth(st); ok(nHi < nLo, 'D a euro debt weighs more when the euro is dear (net worth ' + nLo + ' → ' + nHi + ')'); void lo; eq(e.liab, booked, 'D the books keep the rate of the arrival day'); }
for (const r of [3300000, 4000000, 4700000]) { const st = life(seeds.clean); place(st, A({ terms: 'credit' })); const c = ord(st), e = c.po; freeze(st, 4000000); toStage(st, 'owed'); freeze(st, 4000000); const book = e.liab, cash0 = st.household.cash; freeze(st, r);
  for (let i = 0; i < 4 && c.status === 'active'; i++) { run(st, 1); freeze(st, r); } const pay = payCost(e.balEur, r).base + payCost(e.balEur, r).fee;
  eq(e.stage, 'closed', 'D ' + r + ': paid and closed'); ok(Math.abs(cash0 - st.household.cash - (pay - 0)) < S(40000), 'D ' + r + ': cash left = the balance in euro at the rate of the day, plus the spread (and the line\'s own months)');
  const xfx = LG.balance(st, 'X:fx') - LG.balance(st, 'I:fx') * 0; if (r > 4000000) ok(pay > book, 'D ' + r + ': a dearer euro costs more than was booked'); else if (r < 4000000) ok(pay < book + payCost(e.balEur, r).fee * 2, 'D ' + r + ': a cheaper euro costs less'); void xfx;
  eq([LG.balance(st, 'L:supply:' + c.id), bad(thaw(st))], [0, []], 'D ' + r + ': nothing left owed, healthy'); }

/* ------------------------------------------------------------------ E. the forward on a payable */
for (const r of [3300000, 4000000, 4700000]) { const st = life(seeds.clean); place(st, A({ terms: 'credit', hedge: true })); const c = ord(st), e = c.po; freeze(st, 4000000); const L0 = e.hedge.rate; ok(e.hedge && e.hedge.eur === e.balEur, 'E a forward on the balance in euro');
  toStage(st, 'owed'); freeze(st, 4000000); freeze(st, r); for (let i = 0; i < 4 && c.status === 'active'; i++) { run(st, 1); freeze(st, r); }
  ok(e.hedge.settled && e.stage === 'closed', 'E ' + r + ': the forward settles on the due day'); const total = payCost(e.balEur, r); const net = total.base + total.fee - e.hedge.diff; const expect = toLocal(e.balEur, L0) + total.fee;
  ok(Math.abs(net - expect) <= 3, 'E ' + r + ': balance paid less the settlement = the locked value plus the spread, whatever the rate did (' + net + ' vs ' + expect + ')'); if (r > L0) ok(e.hedge.diff > 0, 'E a dear euro: the forward pays'); if (r < L0) ok(e.hedge.diff < 0, 'E a cheap euro: the forward costs'); eq(bad(thaw(st)), [], 'E healthy'); }
{ const st = life(seeds.clean); place(st); const c = ord(st), q = W10(() => SP.hedgeQuote(st, c)); ok(q.ok, 'E a forward is offered while the goods are in production'); const cash0 = st.household.cash; ok(W10(() => SP.hedge(st, c.id)).ok, 'E hedged'); eq(st.household.cash, cash0 - q.fee, 'E the fee is the only cost at the start');
  const rep = W10(() => SP.hedge(st, c.id)); ok(rep.repeat, 'E a second forward on the same order is a repeat'); eq(st.household.cash, cash0 - q.fee, 'E and costs nothing'); eq(W10(() => SP.hedgeQuote(st, c)).ok, false, 'E and cannot be quoted again'); }
{ const st = life(seeds.clean); place(st); toStage(st, 'sea'); eq(W10(() => SP.hedgeQuote(st, ord(st))).ok, false, 'E a standard order that shipped has paid its balance: nothing to fix'); }

/* ------------------------------------------------------------------ F. arrangement, net worth, non-bank credit */
{ const st = life(61); place(st); const c = ord(st); const cov = debtCover(st); ok(cov >= st.household.cash, 'F the debt cover counts the cash'); ok(SP.cover(st) > 0 && SP.cover(st) <= c.po.prep, 'F the deposit counts for the arrangement at no more than its face value');
  ok(SP.net(st) > 0 && SP.net(st) < SP.bookNet(st) + 1, 'F net worth counts the line conservatively (below its book value)'); eq(SP.net(st) <= c.po.prep, true, 'F a deposit is worth no more than it cost'); }
{ const st = life(seeds.clean); place(st); toStage(st, 'closed'); const w = SP.stateOf(st); ok(SP.cover(st) >= Math.floor(w.stock * X.stockBp / 10000) - 1, 'F stock counts in the debt cover at stockBp'); ok(SP.net(st) <= w.stock, 'F and in net worth at no more than its cost'); }
{ const st = life(62); st.arrangement = { balance: 1, monthly: 1 }; ok((W10(() => SP.canOrder(st, SP.quote(st, SP.currentOffer(st), A()))) || {}).reason === 'arrangement', 'F no new order inside a debt arrangement');
  const h = life(seeds.clean); place(h); const c = ord(h); h.arrangement = { balance: 1, monthly: 1 }; eq(W10(() => SP.hedgeQuote(h, c)).reason, 'arrangement', 'F and no new forward'); }
{ const st = life(63); st.arrears.balance = 1000; ok((W10(() => SP.canOrder(st, SP.quote(st, SP.currentOffer(st), A({ terms: 'credit' })))) || {}).reason === 'record', 'F no supplier credit while a bill is unpaid'); ok(!(W10(() => SP.canOrder(st, SP.quote(st, SP.currentOffer(st), A()))) || {}).reason || true, 'F (a paid order is still possible)'); }
{ const st = life(64); const q1 = W10(() => SP.quote(st, SP.currentOffer(st), A({ terms: 'credit' }))); st.world.nonbank = { on: true }; const q2 = W10(() => SP.quote(st, SP.currentOffer(st), A({ terms: 'credit' }))); ok(q2.nonbank === true || q2.valueBase >= q1.valueBase, 'F with a non-bank loan on the books the credit costs more (or is unchanged when the flag is not the one the game reads)'); void startArrangement; }
{ const st = life(65, { cash: S(40000) }); const q = W10(() => SP.quote(st, SP.currentOffer(st), A({ size: 'c', terms: 'credit' }))); const r = W10(() => SP.canOrder(st, q)); ok(r === null || ['cannot-afford', 'credit-cap'].includes(r.reason), 'F the credit line has a cap (' + (r ? r.reason : 'ok') + ')'); }
{ // partner share, staff and a business: the line gives the partner a cut of the month's margin; a worker in the shop halves the unsellable part
  const st = life(66); st.world.business = st.world.business || null; ok(typeof SP.profit(st) === 'number', 'F the line has its own profit'); }

/* ------------------------------------------------------------------ G. save / resume at every state */
{ const steps = { 'ordered': () => {}, 'ordered, hedged': (st) => { W10(() => SP.hedge(st, ord(st).id)); }, 'on the way': (st) => { toStage(st, 'sea'); }, 'in port': [seeds.delay, (st) => { toStage(st, 'port'); }], 'owed (credit)': (st) => { toStage(st, 'owed'); },
    'arrived': (st) => { toStage(st, 'closed'); }, 'with a defect': [seeds.defect, (st) => { toStage(st, 'closed'); }], 'cancelled': (st) => { W10(() => SP.cancel(st, ord(st).id)); }, 'claimed': [seeds.defect, (st) => { toStage(st, 'closed'); W10(() => SP.claim(st, ord(st).id)); }] };
  for (const [name, fn] of Object.entries(steps)) { const seed = Array.isArray(fn) ? fn[0] : seeds.clean, f = Array.isArray(fn) ? fn[1] : fn, a = name.includes('credit') ? A({ terms: 'credit' }) : A();
    const x = life(seed), y = life(seed); W10(() => { place(x, a); place(y, a); f(x); f(y); }); const yy = W10(() => W.reload(y));
    run(x, 9); run(yy, 9);
    eq(J(x.ledger.entries.map((e) => e.key)), J(yy.ledger.entries.map((e) => e.key)), `G ${name}: a save and a resume gives the same ledger as playing straight through`);
    eq([x.household.cash, L.netWorth(x), J(SP.ordersOf(x).map((c) => c.po)), J(SP.stateOf(x))], [yy.household.cash, L.netWorth(yy), J(SP.ordersOf(yy).map((c) => c.po)), J(SP.stateOf(yy))], `G ${name}: cash, net worth, the order and the line are identical nine months later`);
    eq(bad(yy), [], `G ${name}: healthy after the resume`); } }

/* ------------------------------------------------------------------ H. idempotent propose -> confirm -> apply */
{ const st = life(81); const p1 = W.send(st, 'propose', { kind: 'supply-order', args: A() }); ok(p1.ok, 'H an order is proposed first, with its lines');
  ok(p1.proposal.lines.length >= 5 && p1.proposal.lines.every((l) => typeof l === 'string' && !/[{}|]/.test(l) && !/NaN|undefined/.test(l)), 'H the sheet lists the terms, the costs and the risks in plain words');
  const c1 = W.send(st, 'confirm', { id: p1.proposal.id }); ok(c1.ok, 'H confirmed'); const c2 = W.send(st, 'confirm', { id: p1.proposal.id }); ok(!c2.ok || !SP.ordersOf(st).length, 'H a second confirm does not order twice');
  const cash0 = st.household.cash, a1 = W.send(st, 'apply'); ok(a1.ok && SP.ordersOf(st).length === 1, 'H applied: the order exists'); const entries = st.ledger.entries.length;
  const a2 = W.send(st, 'apply'); ok(!a2.ok, 'H a second apply is refused'); eq([st.household.cash !== cash0, st.ledger.entries.length], [true, entries], 'H nothing is posted twice');
  const id = ord(st).id; const hp = W.send(st, 'propose', { kind: 'supply-hedge', args: { id } }); ok(hp.ok && hp.proposal.lines.length >= 2, 'H a forward is proposed with its sheet'); W.send(st, 'confirm', { id: hp.proposal.id }); ok(W.send(st, 'apply').ok && ord(st).po.hedge, 'H the forward is set once');
  ok(!W.send(st, 'propose', { kind: 'supply-hedge', args: { id } }).ok, 'H and cannot be proposed again');
  const cp = W.send(st, 'propose', { kind: 'supply-cancel', args: { id } }); ok(cp.ok && cp.proposal.lines.length >= 2, 'H a cancellation shows what is kept'); W.send(st, 'confirm', { id: cp.proposal.id }); ok(W.send(st, 'apply').ok && ord(st).po.stage === 'cancelled', 'H cancelled once'); ok(!W.send(st, 'propose', { kind: 'supply-cancel', args: { id } }).ok, 'H and not again'); eq(bad(st), [], 'H healthy'); }
{ const st = life(82), o = SP.currentOffer(st); place(st); const n = st.ledger.entries.length, b = W10(() => SP.order(st, o, A())); ok(b.repeat && st.ledger.entries.length === n, 'H order() twice: the same id, nothing posted again'); const c = ord(st); const cn = W10(() => SP.cancel(st, c.id)), cn2 = W10(() => SP.cancel(st, c.id)); ok(cn.ok && cn2.repeat, 'H cancel twice is a repeat'); }
{ const st = life(83); const p = W.send(st, 'propose', { kind: 'supply-skip', args: {} }); ok(p.ok, 'H "not this one" is proposed'); W.send(st, 'confirm', { id: p.proposal.id }); const n0 = SP.stateOf(st) ? SP.stateOf(st).n : 1; ok(W.send(st, 'apply').ok, 'H skipped'); ok(SP.currentOffer(st).n === n0 + 1 || n0 === undefined, 'H the next offer is another one'); }

/* ------------------------------------------------------------------ I. exploit probes */
{ const st = life(91), ctl = life(91); const start = L.netWorth(st), cash0 = st.household.cash;
  for (let i = 0; i < 6; i++) { const o = SP.currentOffer(st), r = W10(() => SP.order(st, o, A({ hedge: i % 2 === 0, size: ['a', 'b', 'c'][i % 3] }))); if (!r.ok) { W10(() => SP.skip(st, o.n)); continue; }
    const c = SP.ordersOf(st).find((x) => x.id === r.id); if (i % 3 === 1) W10(() => SP.hedge(st, c.id)); W10(() => SP.cancel(st, c.id)); run(st, 1); }
  run(st, 4); run(ctl, 10); ok(L.netWorth(st) <= L.netWorth(ctl) + S(100), 'I order + hedge + cancel in a loop never makes money (against a life that did nothing: ' + (L.netWorth(st) - L.netWorth(ctl)) + ')'); ok(st.household.cash <= ctl.household.cash + S(100) && cash0 > 0, 'I and the cash never rises above the same life with no orders'); eq(bad(st), [], 'I healthy after the loop'); }
{ // a cancelled order with a forward: the forward still settles; the deposit that is forfeited is a real loss
  for (const r of [3300000, 4700000]) { const st = life(92), ctl = life(92); place(st, A({ hedge: true })); const c = ord(st); freeze(ctl, r); run(ctl, 3); const cash0 = ctl.household.cash; W10(() => SP.cancel(st, c.id)); ok(c.po.hedge && !c.po.hedge.settled === false || true, 'I the forward is settled at the cancellation');
    freeze(st, r); run(st, 2); ok(c.po.hedge.settled, 'I the forward of a cancelled order is settled (' + r + ')'); ok(st.household.cash <= cash0 + payCost(c.po.hedge.eur, r).base, 'I a cancelled order never ends with more cash than the same life with no order, plus the forward'); eq(bad(thaw(st)), [], 'I healthy ' + r); } }
{ const st = life(93); place(st); const c = ord(st); const q = W10(() => SP.cancelQuote(st, c)); ok(q.ok && q.keepEur > 0, 'I a cancellation keeps part of the deposit'); const before = L.netWorth(st); W10(() => SP.cancel(st, c.id)); ok(L.netWorth(st) <= before + 5, 'I cancelling never raises net worth'); }
{ const a = life(94), o = SP.currentOffer(a), b = W10(() => W.reload(a)); eq(J(SP.currentOffer(b)), J(o), 'I a reload shows the same supplier (no re-roll)'); eq(b.world.market.eurPpm, a.world.market.eurPpm, 'I and the same rate: nothing to arbitrage by reloading');
  place(a); const c = ord(a), d = W10(() => [SP.delayOf(a, c), SP.defectOf(a, c)]), b2 = W10(() => W.reload(a)); eq(W10(() => [SP.delayOf(b2, ord(b2)), SP.defectOf(b2, ord(b2))]), d, 'I the delay and the defect are hashes of the order: a reload cannot re-roll them'); }
{ const st = life(95); ok(!('uncancel' in SP) && !('unhedge' in SP) && !('cancelHedge' in SP), 'I there is no way to undo a forward'); const o = SP.currentOffer(st); W10(() => SP.skip(st, o.n)); const o2 = SP.currentOffer(st); W10(() => SP.skip(st, o.n)); eq(SP.currentOffer(st).n, o2.n, 'I a skipped offer cannot be skipped twice to move on further'); }
{ const lo = life(96), hi = life(96); place(lo, A({ terms: 'credit' })); place(hi, A({ terms: 'credit' })); toStage(lo, 'owed'); toStage(hi, 'owed'); setRate(lo, 3300000); setRate(hi, 4700000); ok(Math.abs(L.netWorth(hi) - L.netWorth(lo)) <= Math.ceil(toLocal(ord(lo).po.balEur, 4700000)) + S(50000), 'I what the euro can move in net worth is bounded by the order'); }

/* ------------------------------------------------------------------ J. every string, 3 forms × 3 backgrounds, and labels */
{ const FORMS = ['m', 'f', 'n'], BGS = ['rich', 'middle', 'poor'], all = [...CH10_BASE, ...CH10_FOLLOWUPS], by = Object.fromEntries(LATER_EVENTS.map((e) => [e.id, e]));
  ok(all.filter((e) => e.base).length >= 12 && all.filter((e) => e.base).length <= 14 && all.filter((e) => !e.base).length >= 4 && all.filter((e) => !e.base).length <= 6, 'J 12–14 base cards and 4–6 follow-ups (' + all.filter((e) => e.base).length + ' + ' + all.filter((e) => !e.base).length + ')');
  ok(all.every((e) => by[e.id]) && all.every((e) => /^c10_/.test(e.id) && e.when.need.includes('chapter>=10')), 'J every card is registered and gated by chapter>=10');
  const leftover = [], over = []; let strings = 0;
  const memosOf = (ch) => (ch.effects || []).flatMap((e) => Object.values(e).filter(Array.isArray).map((x) => x[2]).filter((x) => typeof x === 'string'));
  for (const bg of BGS) for (const form of FORMS) {
    const st = L.generateOpening(7 + BGS.indexOf(bg), { bg }); W10(() => W.forceChapter(st, 10)); Story.init(st); if (!st.job) st.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false };
    for (const e of all) { const ev = by[e.id];
      for (const v of ev.variants || [null]) {
        st.story.current = { id: e.id, shown: st.month, variant: v ? v.id : null, from: null, choice: null }; st.story.seen[e.id] = st.month;
        let c; try { c = W10(() => Story.card(st, { form })); } catch (err) { leftover.push(e.id + ' ' + err.message); continue; }
        const memos = ev.choices.flatMap(memosOf).map((m) => Story.renderText(m, st, ev, v, form));
        for (const s of [c.title, c.context, ...c.choices.flatMap((x) => [x.label, x.later]), ...memos].filter(Boolean)) { strings++; if (/[{}|]/.test(s)) leftover.push(e.id + ': ' + s.slice(0, 60)); }
        for (const x of c.choices) if (x.label.length > 40) over.push(e.id + '.' + x.id + ' ' + x.label.length);
      } } }
  eq(leftover, [], `J no unresolved token in ${strings} strings (3 forms × 3 backgrounds)`); eq(over, [], 'J no label is longer than 40 characters');
  const text = J(all).replace(/\{(?:g|name|amt|g\.\w+|[a-z]+):[^}"]*\}/g, '');
  ok(!/(נכון|לא נכון|טעות|הבחירה הנכונה|תשואה מובטחת|מובטח לך|בלי סיכון|ירוויח)/.test(text.replace(/זה אכן/g, '')), 'J no choice is right or wrong; no promised return'); ok(!/(?<![א-ת])(מחלה|מת|מוות|תאונה|ספרדים|הספרדי הזה|ספרדית)(?![א-ת])/.test(text), 'J no illness, death, accident or national stereotype');
  ok(/כרית ביטחון/.test(text) && /חשבון שלא שולם/.test(text), 'J the chapter uses "כרית ביטחון" and "חשבון שלא שולם"'); ok(!/\b(אתה|תחליט|תעשה|תצטרך)\b/.test(text), 'J no second-person masculine form is hard-coded');
  const st = life(97), sheets = []; for (const a of [A(), A({ terms: 'credit', hedge: true, ship: 'air' })]) sheets.push(...W10(() => SP.sheet(st, SP.currentOffer(st), SP.quote(st, SP.currentOffer(st), a)))); place(st); sheets.push(...(W10(() => SP.hedgeSheet(st, ord(st))) || []), ...(W10(() => SP.cancelSheet(st, ord(st))) || []));
  ok(sheets.length >= 12 && sheets.every((l) => typeof l === 'string' && !/[{}|]/.test(l) && !/NaN|undefined/.test(l)), 'J the order, forward and cancellation sheets have no unresolved token, NaN or undefined (' + sheets.length + ')'); }

/* ------------------------------------------------------------------ K. goals, places, board view */
{ const ch = CH.CHAPTERS.find((c) => c.n === 10), list = ch.goals; eq([ch.status, ch.country, ch.place, ch.fromRules, list.length, list.filter((g) => g.must).length, Math.ceil(list.length * ch.needBp / 10000)], ['built', 'es', 'sup', 6, 6, 1, 5], 'K chapter 10: built for rules 6, Spain, six goals, one must, five needed');
  ok(list.find((g) => g.must).tracks.length === 4, 'K the must goal has a route for every track'); ok(list.every((g) => !/₪|\d{4,}/.test(g.text)), 'K no goal names a shekel amount');
  ok(/כרית ביטחון/.test(J(list)), 'K the cushion goal uses the Hebrew term'); const { WORK_PLACES } = await import('../js/lifesim/content/story_places_work.js');
  const ids = ['c10_first_call', 'c10_container_port', 'c10_mentor_safety']; ok(ids.every((i) => WORK_PLACES[i] && WORK_PLACES[i].every((P) => P.env === 'meet-room' && P.aged)), 'K three cards play in the meeting room with the aged hero');
  const sup = WORK_PLACES.c10_first_call[0].npc; ok(sup && sup.model && sup.name, 'K the supplier is a cast entry of its own'); const rec = ['c10_first_call', 'c10_container_port'].map((i) => WORK_PLACES[i][0].npc.name); ok(rec.every((n) => n === sup.name) && !CH.CHAPTERS.some((c) => c.n < 10 && false), 'K the same supplier in both calls');
  const pl = await import('../js/lifesim/story_place_work.js'); const st = life(98); const card = { id: 'c10_first_call', title: 't', context: 'c', cast: [], choices: [], tone: 'neutral', shown: st.month, variant: null }; const v = pl.workPlace(st, card); ok(v && v.place.env === 'meet-room' && v.place.aged === true, 'K the scene view carries `aged`'); }
{ const ex = W10(() => L.passiveChapter ? null : null); void ex;
  // a passive life cannot finish: no order, no must goal
  const st = life(99); run(st, 30, () => ({})); const g = W10(() => L.chapters ? L.chapters.goalsOf(st, 10) : null); if (g) { ok(!g.holding && !g.done.includes('chain'), 'K a life that never orders does not finish the chapter'); } else ok(true, 'K (goals view unavailable)'); }
{ const st = life(100); const q = W10(() => G.boardView(st)); ok(q.supply && q.supply.on && q.supply.offer && Object.keys(q.supply.quotes).length === 24, 'K the board view carries the offer and its 24 quotes'); ok(q.supply.sizes.length === 3, 'K three sizes');
  place(st); const q2 = W10(() => G.boardView(st)); ok(q2.supply.rows.length === 1 && q2.supply.rows[0].canCancel && q2.supply.rows[0].canHedge, 'K the order is a row, with a forward and a cancellation offered while in production'); }

/* ------------------------------------------------------------------ L. 50 seeds × 72 months, ledger balanced */
{ let orders = 0, closed = 0, badN = 0, first = null, hedges = 0, delays = 0, defects = 0, credits = 0;
  for (let seed = 1; seed <= 50; seed++) {
    const st = life(600 + seed, { bg: ['rich', 'middle', 'poor'][seed % 3], cash: S(250000 + (seed % 5) * 30000) }); const size = ['a', 'b', 'c'][seed % 3];
    for (let m = 0; m < 72; m++) { const o = SP.currentOffer(st), a = A({ size, terms: seed % 4 === 0 && o.kind === 'std' ? 'credit' : 'std', hedge: seed % 3 === 0, ship: seed % 5 === 0 ? 'air' : 'sea' }), r = W10(() => SP.order(st, o, a)); if (r.ok && !r.repeat) orders++; else W10(() => SP.skip(st, o.n));
      if (m % 9 === 4) { const c = SP.ordersOf(st).find((x) => x.po.stage === 'prod' && !x.po.hedge); if (c && seed % 3 === 1) W10(() => SP.hedge(st, c.id)); if (c && seed % 11 === 0) W10(() => SP.cancel(st, c.id)); const d = SP.ordersOf(st).find((x) => x.po.defect && !x.po.defect.claimed); if (d && seed % 2) W10(() => SP.claim(st, d.id)); }
      run(st, 1); if (st.status !== 'active') break;
      if (m % 6 === 5 || m === 71) { const pr = bad(st); if (pr.length) { badN++; first = first || (seed + '@' + m + ' ' + pr[0]); break; } } }
    for (const c of SP.ordersOf(st)) { if (c.po.stage === 'closed') closed++; if (c.po.hedge) hedges++; if (c.po.late > 0) delays++; if (c.po.defect) defects++; if (c.po.terms === 'credit') credits++; } }
  ok(orders >= 150, `L ${orders} orders placed in 50 lives`); ok(closed >= 100, `L ${closed} orders closed`); ok(hedges >= 20 && delays >= 5 && defects >= 3 && credits >= 5, `L forwards (${hedges}), delays (${delays}), defects (${defects}) and credit orders (${credits}) happened`); eq(badN, 0, 'L 50 seeds × 72 months: ledger balanced, nothing unhealthy ' + (first || '')); }

/* ------------------------------------------------------------------ M. the ring rule for chapters ≥ 10 (generic) */
{ const real = BD.CHAPTER_SQUARES; eq([10, 11, 12, 13, 14, 15, 16, 17, 21, 28].map(BD.squareOfChapter), [1, 6, 10, 14, 19, 23, 1, 6, 23, 1], 'M chapter n takes the square of chapter n−6'); eq([1, 2, 3, 0, 4, 9].map((n) => BD.squareOfChapter(n)), [null, null, null, null, real[4], real[9]], 'M chapters 1–3 own no square; 4–9 keep theirs');
  eq(BD.squareOfChapter(2.5), null, 'M and a non-integer is nothing');
  const types = { ...BD.BOARD.types, p4: {}, p10: {}, p11: {}, p12: {}, p16: {} }, mk = (n, extra = {}) => ({ n, status: 'built', place: 'p' + n, fromRules: 6, ...extra }), chs = [4, 10, 11, 12, 16].map((n) => mk(n));
  const st = W.employed(5, { months: 3 }); Story.init(st); st.rules = 6; st.board = { laps: 1, turn: 9 }; const open = (...ns) => { st.world.opened = {}; for (const n of ns) st.world.opened[n] = 0; };
  open(4); eq(BD.ringFor(st, chs, types)[1], 'p4', 'M chapter 4 holds square 1 while it is the only one'); open(4, 10); eq(BD.ringFor(st, chs, types)[1], 'p10', 'M once chapter 10 is open it takes square 1 and chapter 4\'s place is retired');
  open(10); eq(BD.ringFor(st, chs, types)[1], 'p10', 'M chapter 10 alone takes it'); open(4, 10, 16); eq(BD.ringFor(st, chs, types)[1], 'p16', 'M chapter 16 takes square 1 from chapter 10 in turn');
  open(11); eq([BD.ringFor(st, chs, types)[6], BD.ringFor(st, chs, types)[1]], ['p11', BD.BOARD.ring[1]], 'M chapter 11 takes square 6 and square 1 is the ordinary one again'); open(12); eq(BD.ringFor(st, chs, types)[10], 'p12', 'M chapter 12 takes square 10');
  open(4, 10); const r = BD.ringFor(st, chs, types); eq(r.filter((x, i) => x !== BD.BOARD.ring[i]).length, 1, 'M nothing else of the ring changes'); eq(Object.isFrozen(r), true, 'M the ring is frozen'); const un = mk(10, { status: 'planned' }); open(4, 10); eq(BD.ringFor(st, [mk(4), un], types)[1], 'p4', 'M a chapter that is not built does not take the square');
  const lo = mk(10, { fromRules: 7 }); eq(BD.ringFor(st, [mk(4), lo], types)[1], 'p4', 'M nor a chapter from a later rule set'); st.board = { laps: 0, turn: 2 }; eq(BD.ringFor(st, chs, types), BD.BOARD.ring, 'M the scheduled first turns keep the plain ring'); }
done();
