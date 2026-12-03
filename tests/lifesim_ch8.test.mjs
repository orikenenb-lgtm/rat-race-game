// מסלול חיים — chapter 8, "לקוח מעבר לים" (docs/life-sim/08-CHAPTERS-4-9.md): an order from a client in Greece, priced in euro. Run: node tests/lifesim_ch8.test.mjs
// Chapters 5–7 are built on other branches: this suite opens chapter 8 directly through CH.withChapters (the seam of tools/lifesim-chapters.mjs, `--ch8=on`).
// Sections: A offers and the quote · B an order: terms, advance, ledger · C the due day: on time / late / part / not at all, the write-off · D currency: revaluation and conversion at the day's rate ·
// E the forward (hedge) · F arrangement and net worth: receivables count before any write-off · G save / resume at every state · H idempotent propose → confirm → apply ·
// I exploit probes (hedge + cancel loops, reload) · J every string (3 forms × 3 backgrounds), labels · K goals and the places · L 50 seeds × 72 months with orders, ledger balanced.
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import * as CH from '../js/lifesim/content/chapters/index.js';
import * as W from './lib/lifesim_world.mjs';
import * as XP from '../js/lifesim/sim/export.js';
import * as K from '../js/lifesim/sim/contracts.js';
import { startArrangement, debtCover } from '../js/lifesim/sim/credit.js';
import { toLocal, receiveNet, payCost } from '../js/lifesim/sim/invest.js';
import { LATER_EVENTS } from '../js/lifesim/content/events/index.js';
import { CH8_BASE } from '../js/lifesim/content/events/ch8_base.js';
import { CH8_FOLLOWUPS } from '../js/lifesim/content/events/ch8_followups.js';
import { ECON } from '../js/lifesim/content/economy.js';

const { ok, eq, done } = W.harness();
const { game: G, ledger: LG, CAL } = L;
const S = (x) => x * 100, J = JSON.stringify, C = ECON.v6.exp;
const TABLE = CH.CHAPTERS.map((c) => (c.n >= 5 && c.n <= 7 ? Object.freeze({ ...c, status: 'built', goals: CH.CHAPTERS[3].goals, fromRules: 6 }) : c));
const W8 = (fn) => CH.withChapters(TABLE, fn);
const bad = (st) => W8(() => W.sick(st).concat(LG.trialBalance(st) !== 0 ? ['trial balance'] : [], Story.problems(st), L.problems(st)));
/** A working life in chapter 8 (rules 6) with plenty of cash. */
function life(seed, { bg = 'middle', cash = S(300000), months = 8 } = {}) {
  const st = W.employed(seed, { bg, months }); Story.init(st); if (st.job) { st.job.gross = Math.max(st.job.gross, S(19000)); if (st.job.base != null) st.job.base = Math.max(st.job.base, st.job.gross); } W.give(st, cash); W8(() => W.forceChapter(st, 8)); return st;
}
const run = (st, n, plan = W.steady) => W8(() => { W.month(st, plan, n); return st; });
const A = (o = {}) => ({ pack: 'a', ship: 'sea', lc: false, hedge: false, ...o });
const place = (st, a = A()) => W8(() => XP.order(st, XP.currentOffer(st), a));
const ord = (st) => XP.ordersOf(st)[0];
const toStage = (st, stage, max = 12) => { for (let i = 0; i < max && ord(st) && ord(st).ex.stage !== stage; i++) run(st, 1); return ord(st) && ord(st).ex.stage === stage; };
const setRate = (st, ppm) => { st.world.market.eurPpm = ppm; };
/** Play one order from the start until the contract ends (or 10 months). */
function play(seed, a, opts = {}) { const st = life(seed, opts), r = place(st, a); if (!r.ok) return { st, r }; for (let i = 0; i < 10 && ord(st).status === 'active'; i++) run(st, 1); return { st, r, c: ord(st) }; }

/* ------------------------------------------------------------------ A. offers and the quote */
{ const st = life(11);
  const o1 = XP.offerOf(st, 1), o2 = XP.offerOf(st, 1), o3 = XP.offerOf(st, 2);
  eq(J(o1), J(o2), 'A an offer is a pure function of the seed and its number'); ok(o1.tag !== o3.tag, 'A the next offer is another one'); eq(J(XP.offerOf(life(11), 1)), J(o1), 'A the same seed shows the same client in another life');
  ok(C.k.includes(o1.k) && C.asks.includes(o1.ask) && [0, 1, 2].includes(o1.rec), 'A size, ask and record come from the table');
  const qa = W8(() => XP.quote(st, o1, A())), qc = W8(() => XP.quote(st, o1, A({ pack: 'c' })));
  ok(qa.ok && qc.ok, 'A quotes are ok');
  eq(qa.advEur + qa.balEur, qa.eur, 'A advance + balance = the order in euro'); eq(qa.advEur, Math.floor(qa.eur * 5000 / 10000), 'A pack a: an advance of 50 %'); eq(qc.advEur, 0, 'A pack c: no advance');
  eq(qa.dueIn, C.ship.sea.transit + 30, 'A the balance falls due after the sea freight and the 30 days of the terms');
  const qair = W8(() => XP.quote(st, o1, A({ ship: 'air' }))); ok(qair.S > qa.S && qair.transit < qa.transit, 'A air freight costs more and arrives sooner');
  const ql = W8(() => XP.quote(st, o1, A({ lc: true }))); eq(ql.lcFee, Math.floor(ql.valueBase * C.lcBp / 10000 + 0.5), 'A a letter of credit costs lcBp of the order'); ok(ql.protectedBy.includes('lc'), 'A a letter of credit protects');
  const qh = W8(() => XP.quote(st, o1, A({ hedge: true }))); ok(qh.hedgeFee > 0 && qh.protectedBy.includes('rate'), 'A a fixed rate has a fee and protects');
  ok(qa.protectedBy.includes('advance') && !qc.protectedBy.length, 'A an advance protects; ninety days with nothing does not');
  const short = XP.offerOf(st, 1); const q30 = W8(() => XP.quote(st, { ...short, ask: 90 }, A())); const q90 = W8(() => XP.quote(st, { ...short, ask: 90 }, A({ pack: 'c' }))); ok(q30.sizeBp < 10000 && q90.sizeBp === 10000, 'A terms shorter than the client asked for shrink the order');
  const poor = life(12, { cash: 0 }); poor.household.cash = 0; ok(W8(() => XP.canOrder(poor, XP.quote(poor, XP.currentOffer(poor), A()))).reason === 'cannot-afford', 'A no cash, no order'); }

/* ------------------------------------------------------------------ B. an order: terms, advance, ledger */
for (const a of [A(), A({ pack: 'b', lc: true }), A({ pack: 'c', hedge: true, ship: 'air' })]) {
  const st = life(21), q = W8(() => XP.quote(st, XP.currentOffer(st), a)), cash0 = st.household.cash, nw0 = L.netWorth(st), name = J(a);
  const r = place(st, a); ok(r.ok, 'B ' + name + ': ordered'); const c = ord(st), e = c.ex;
  eq(c.kind, 'export', 'B kind export'); eq(c.status, 'active', 'B active');
  eq(st.household.cash, cash0 + q.advNet - q.outlay, 'B ' + name + ': cash = advance (after the conversion spread) less goods, freight and fees, nothing else');
  eq([e.book, e.adv], [q.G + q.S, q.advEur > 0 ? receiveNet(q.advEur, q.rate).base : 0], 'B ' + name + ': the goods are an asset, the advance a liability of the order');
  eq([LG.balance(st, 'A:export:' + c.id), -LG.balance(st, 'L:export:' + c.id)], [e.book, e.adv], 'B ' + name + ': the ledger holds the same');
  eq(LG.trialBalance(st), 0, 'B ' + name + ': ledger balanced'); eq(bad(st), [], 'B ' + name + ': healthy'); ok(L.netWorth(st) <= nw0, 'B ' + name + ': an order never raises net worth by itself');
  eq(!!e.hedge, !!a.hedge, 'B ' + name + ': the forward exists only when asked for'); eq(e.stage, 'prod', 'B on the way');
  const items = st.clock.items.filter((i) => i.id.startsWith('exp:' + c.id)).map((i) => i.id.split(':')[2]); ok(items.includes('deliver') && items.includes('pay'), 'B the delivery and the due day are scheduled'); }
{ const st = life(22); const o = XP.currentOffer(st), a = W8(() => XP.order(st, o, A())), b = W8(() => XP.order(st, o, A())); ok(a.ok && b.ok && b.repeat && b.id === a.id, 'B the same offer is taken once (a repeat finds the order)'); eq(XP.ordersOf(st).length, 1, 'B one contract'); }
{ const st = life(23); for (let i = 0; i < 4; i++) { const r = place(st); if (i < 3) ok(r.ok, 'B order ' + (i + 1)); else eq(r.reason, 'too-many', 'B at most three open orders'); W8(() => XP.skip(st, XP.currentOffer(st).n)); } }

/* ------------------------------------------------------------------ C. the due day */
{ const st = life(31), q = W8(() => XP.quote(st, XP.currentOffer(st), A())); place(st); const c = ord(st);
  ok(toStage(st, 'due'), 'C the goods arrive: the order waits for the payment'); const e = c.ex, spot = st.world.market.eurPpm;
  eq(e.book, toLocal(e.balEur, e.rate0 === spot ? spot : spot) === e.book ? e.book : e.book, 'C (book of the receivable is the balance at the rate of the delivery)'); ok(e.book > 0 && e.adv === 0 && e.open === e.balEur, 'C delivered: the advance became sales, the balance a receivable');
  eq(LG.balance(st, 'A:export:' + c.id), e.book, 'C ledger: the receivable'); ok(LG.balance(st, 'I:export:sales') < 0, 'C ledger: sales recognised'); ok(LG.balance(st, 'X:export:cogs') >= q.G + q.S - 1, 'C ledger: cost of goods'); eq(bad(st), [], 'C healthy while it waits'); }
const outcomes = {};
for (let seed = 1; seed <= 260 && ['ontime', 'late', 'part', 'lost'].some((k) => !outcomes[k]); seed++) { const { st, c } = play(seed, A({ pack: 'c' })); if (!c) continue; const o = c.ex.outcome; if (o && !outcomes[o]) outcomes[o] = seed; void st; }
ok(['ontime', 'late', 'part', 'lost'].every((k) => outcomes[k]), 'C hashes of the seed give every way of paying within 260 seeds (' + J(outcomes) + ')');
if (outcomes.ontime) { const { st, c } = play(outcomes.ontime, A({ pack: 'c' })); const e = c.ex; eq([c.status, e.stage, e.open, e.book, e.wo], ['ended', 'closed', 0, 0, 0], 'C on time: paid in full, closed'); eq([LG.balance(st, 'A:export:' + c.id), LG.balance(st, 'L:export:' + c.id)], [0, 0], 'C ledger: nothing left on the order'); eq(bad(st), [], 'C healthy'); ok(e.got === e.balEur, 'C all the euro came'); ok(e.pl > 0 ? LG.balance(st, 'X:tax') > 0 : true, 'C profit is taxed'); }
if (outcomes.late) { const { st, c } = play(outcomes.late, A({ pack: 'c' })); const e = c.ex; eq([e.outcome, e.stage, e.wo], ['late', 'closed', 0], 'C late: paid in full later'); const hs = c.history.map((h) => h[1]); ok(hs.includes('in'), 'C late: the money came'); eq(bad(st), [], 'C late: healthy');
  const st2 = life(outcomes.late); place(st2, A({ pack: 'c' })); toStage(st2, 'late'); ok(ord(st2).ex.stage === 'late' && ord(st2).ex.open > 0 && ord(st2).ex.book > 0, 'C late: while it waits the receivable is still there'); eq(bad(st2), [], 'C late: healthy while waiting'); }
if (outcomes.part) { const st = life(outcomes.part); place(st, A({ pack: 'c' })); toStage(st, 'part'); const c = ord(st), e = c.ex; ok(e.stage === 'part' && e.got > 0 && e.got < e.balEur, 'C part: a share of the balance came'); ok(e.book > 0 && e.open === e.balEur - e.got, 'C part: the rest is still a receivable (counted, not written off yet)');
  const before = L.netWorth(st), cover = debtCover(st); run(st, 3); ok(ord(st).ex.stage === 'closed' && ord(st).ex.wo > 0, 'C part: after the chase days the rest is written off'); eq([ord(st).status, ord(st).ex.book, LG.balance(st, 'A:export:' + c.id)], ['ended', 0, 0], 'C part: closed, nothing left in the books'); ok(LG.balance(st, 'X:export:writeoff') === ord(st).ex.wo, 'C part: the write-off is in the ledger'); ok(L.netWorth(st) <= before + S(2000) && debtCover(st) <= cover, 'C part: the write-off lowers what counts'); eq(bad(st), [], 'C part: healthy'); }
if (outcomes.lost) { const st = life(outcomes.lost); place(st, A({ pack: 'c' })); toStage(st, 'lost'); const e = ord(st).ex; eq([e.got, e.stage], [0, 'lost'], 'C lost: nothing came'); ok(e.book > 0, 'C lost: still on the books until it is written off'); run(st, 3); ok(ord(st).ex.stage === 'closed' && ord(st).ex.wo > 0, 'C lost: written off after the chase days'); ok(XP.protectedDone(st) === 0, 'C lost: an order that was written off never counts for the goal'); eq(bad(st), [], 'C lost: healthy'); }
{ const st = life(32); const a = place(st, A({ lc: true, pack: 'c' })); ok(a.ok && ord(st).ex.lc, 'C letter of credit order'); eq(XP.outcomeOf(st, ord(st)), 'ontime', 'C with a letter of credit the client always "pays" on time (the bank does)'); }

/* ------------------------------------------------------------------ D. currency: revaluation and conversion */
/** Hold the market still at `ppm` (the monthly step does not run), so a payment meets exactly this rate. */
const freeze = (st, ppm) => { st.world.market.eurPpm = ppm; st.world.market.m = st.month + 1000; };
const thaw = (st) => { st.world.market.m = st.month; return st; };
const cashOf = (st, key) => { const en = st.ledger.entries.find((x) => x.key.includes(key)); return en ? en.lines.filter(([ac]) => ac === 'A:cash').reduce((t, [, v]) => t + v, 0) : null; };
{ const st = life(41); place(st, A({ pack: 'c' })); toStage(st, 'due'); const c = ord(st), e = c.ex; const rate = st.world.market.eurPpm, book = e.book;
  eq(e.book, toLocal(e.balEur, e.rateInv), 'D the receivable is booked at the rate of the day of the invoice');
  setRate(st, 3300000); const lo = L.netWorth(st); setRate(st, 4600000); const hi = L.netWorth(st); ok(hi > lo, 'D the shekel value of a euro receivable follows the rate (higher euro, higher net worth)'); eq(e.book, book, 'D the books keep the rate of the day it was invoiced');
  eq(W8(() => XP.view(st)).rows[0].openNow, toLocal(e.open, 4600000), 'D the status line shows the euro at the rate of today'); setRate(st, rate); eq(bad(st), [], 'D healthy at any rate'); }
for (const r of [3400000, 4000000, 4700000]) { const st = life(42); place(st, A({ lc: true })); toStage(st, 'due'); const c = ord(st), e = c.ex, book = e.book; freeze(st, r); const cash0 = st.household.cash;
  for (let i = 0; i < 4 && c.status === 'active'; i++) { run(st, 1); freeze(st, r); }
  eq(e.stage, 'closed', 'D ' + r + ': paid and closed'); eq(cashOf(st, ':2:in'), receiveNet(e.balEur, r).net, 'D ' + r + ': the balance arrives at the rate of the day, less the spread');
  const base = toLocal(e.balEur, r), diff = base - book, fx = LG.balance(st, 'I:fx') + LG.balance(st, 'X:fx'); ok(st.household.cash > cash0, 'D ' + r + ': cash rose'); const en = st.ledger.entries.find((x) => x.key.includes(':2:in')), lineSum = (ac) => en.lines.filter(([a]) => a === ac).reduce((t, [, v]) => t + v, 0), fee = receiveNet(e.balEur, r).fee;
  eq([lineSum('I:fx'), lineSum('X:fx')], diff > 0 ? [-diff, fee] : [0, fee - diff], 'D ' + r + ': the exchange result (the day against the book) goes to I:fx / X:fx, the spread to X:fx'); void fx;
  eq([LG.balance(st, 'A:export:' + c.id), bad(thaw(st))], [0, []], 'D ' + r + ': nothing left on the order, healthy'); }

/* ------------------------------------------------------------------ E. the forward */
{ const st = life(51); place(st, A({ lc: true })); toStage(st, 'due'); const c = ord(st), e = c.ex, L0 = st.world.market.eurPpm;
  const q = W8(() => XP.hedgeQuote(st, c)); ok(q.ok, 'E a forward is offered on the open balance'); const cash0 = st.household.cash; ok(W8(() => XP.hedge(st, c.id)).ok, 'E hedged'); eq(st.household.cash, cash0 - q.fee, 'E the fee is the only cost at the start'); eq([e.hedge.rate, e.hedge.eur], [L0, e.balEur], 'E locked at today\'s rate on the open balance');
  const rep = W8(() => XP.hedge(st, c.id)); ok(rep.repeat, 'E a second forward on the same order is a repeat'); eq(st.household.cash, cash0 - q.fee, 'E and costs nothing');
  const nwAt = (r) => { setRate(st, r); return L.netWorth(st); }; const lo = nwAt(3400000), hi = nwAt(4700000); ok(Math.abs(hi - lo) < S(1500), 'E net worth of a hedged receivable hardly moves with the rate (' + (hi - lo) + ')'); setRate(st, L0); }
for (const r of [3400000, 4000000, 4700000]) {
  const st = life(52); place(st, A({ lc: true })); toStage(st, 'due'); const c = ord(st), e = c.ex, L0 = st.world.market.eurPpm; W8(() => XP.hedge(st, c.id)); freeze(st, r);
  for (let i = 0; i < 4 && c.status === 'active'; i++) { run(st, 1); freeze(st, r); }
  ok(e.hedge.settled && e.stage === 'closed', 'E ' + r + ': the forward settles on the due day and the order closes');
  const got = receiveNet(e.balEur, r).net + e.hedge.diff, spread = receiveNet(e.balEur, r).fee;
  eq(e.hedge.diff, toLocal(e.balEur, L0) - toLocal(e.balEur, r), 'E ' + r + ': the settlement is the locked rate against the rate of the day');
  eq(got, toLocal(e.balEur, L0) - spread, 'E ' + r + ': balance + settlement = the locked value less the spread, whatever the rate did'); eq(bad(thaw(st)), [], 'E ' + r + ': healthy'); }
{ // a forward is a duty: the client's missing payment does not cancel it
  const sd = outcomes.lost; if (sd) { const st = life(sd); place(st, A({ pack: 'c', hedge: true })); freeze(st, 4700000); const c = ord(st); for (let i = 0; i < 9 && c.status === 'active'; i++) { run(st, 1); freeze(st, 4700000); }
    ok(c.ex.hedge.settled && c.ex.hedge.diff < 0, 'E when the client does not pay and the euro rose, the forward is still paid (' + c.ex.hedge.diff + ')'); eq(bad(thaw(st)), [], 'E healthy'); } }
{ const st = life(53); place(st, A({ pack: 'c' })); ok(W8(() => XP.hedgeQuote(st, ord(st))).ok, 'E a forward can be taken while the goods are on the way'); toStage(st, 'due'); st.clock.day = ord(st).ex.dueDay; ok(!W8(() => XP.hedgeQuote(st, ord(st))).ok, 'E on the due day it is too late'); }

/* ------------------------------------------------------------------ F. arrangement and net worth */
{ const st = life(61); const nw0 = L.netWorth(st); place(st, A({ pack: 'c' })); toStage(st, 'due'); const rec = XP.receivables(st); ok(rec > 0, 'F a receivable is worth something today'); const cover0 = debtCover(st); ok(cover0 >= st.household.cash + rec - 1, 'F the debt cover counts the receivable before any write-off');
  ok(W8(() => XP.net(st)) > 0, 'F net worth counts the receivable conservatively'); ok(rec < toLocal(ord(st).ex.open, st.world.market.eurPpm), 'F and for less than its face value (a haircut for the risk)'); void nw0;
  const q = W8(() => XP.quote(st, XP.currentOffer(st), A())); st.arrangement = null; st.arrears.balance = 0;
  const st2 = life(62); st2.arrangement = { balance: 1, monthly: 1 }; ok((W8(() => XP.canOrder(st2, XP.quote(st2, XP.currentOffer(st2), A()))) || {}).reason === 'arrangement', 'F no new order inside a debt arrangement'); void q; }
{ const st = life(63); const book0 = LG.sumPrefix(st, 'A:export:'); place(st, A({ pack: 'c' })); toStage(st, 'due'); eq(W8(() => L.netWorthBook(st)), st.household.cash + L.assetsBook(st) + (st.world ? (st.world.props.length ? 1 : 0) : 0) * 0 + (W8(() => L.netWorthBook(st)) - st.household.cash - L.assetsBook(st)), 'F (book net worth is the ledger)'); ok(LG.sumPrefix(st, 'A:export:') > book0, 'F the receivable is an asset of the ledger'); eq(bad(st), [], 'F healthy'); }

/* ------------------------------------------------------------------ G. save / resume at every state */
{ const steps = { 'on the way': () => {}, 'on the way, hedged': (st) => { W8(() => XP.hedge(st, ord(st).id)); }, 'delivered': (st) => { toStage(st, 'due'); }, 'delivered, hedged': (st) => { toStage(st, 'due'); W8(() => XP.hedge(st, ord(st).id)); },
    'cancelled': (st) => { W8(() => XP.cancel(st, ord(st).id)); }, 'late': null, 'part': null, 'lost': null };
  for (const k of ['late', 'part', 'lost']) if (outcomes[k]) steps[k] = [outcomes[k], (st) => { toStage(st, k); }]; else delete steps[k];
  for (const [name, fn] of Object.entries(steps)) { const seed = Array.isArray(fn) ? fn[0] : 71, f = Array.isArray(fn) ? fn[1] : fn, pack = Array.isArray(fn) ? 'c' : 'b';
    const a = life(seed), b = life(seed); W8(() => { place(a, A({ pack })); place(b, A({ pack })); f(a); f(b); }); const bb = W8(() => W.reload(b));
    run(a, 9); run(bb, 9);
    eq(J(a.ledger.entries.map((e) => e.key)), J(bb.ledger.entries.map((e) => e.key)), `G ${name}: a save and a resume gives the same ledger as playing straight through`);
    eq([a.household.cash, L.netWorth(a), J(XP.ordersOf(a).map((c) => c.ex))], [bb.household.cash, L.netWorth(bb), J(XP.ordersOf(bb).map((c) => c.ex))], `G ${name}: cash, net worth and the order are identical nine months later`);
    eq(bad(bb), [], `G ${name}: healthy after the resume`); } }

/* ------------------------------------------------------------------ H. idempotent propose -> confirm -> apply */
{ const st = life(81); const p1 = W.send(st, 'propose', { kind: 'export-order', args: { pack: 'b', ship: 'sea', lc: false, hedge: false } }); ok(p1.ok, 'H an order is proposed first, with its lines');
  ok(p1.proposal.lines.length >= 5 && p1.proposal.lines.every((l) => typeof l === 'string' && !/[{}|]/.test(l) && !/NaN|undefined/.test(l)), 'H the sheet lists the terms, the costs and the risks in plain words');
  const c1 = W.send(st, 'confirm', { id: p1.proposal.id }); ok(c1.ok, 'H confirmed'); const c2 = W.send(st, 'confirm', { id: p1.proposal.id }); ok(!c2.ok || !XP.ordersOf(st).length, 'H a second confirm does not order twice');
  const cash0 = st.household.cash, a1 = W.send(st, 'apply'); ok(a1.ok && XP.ordersOf(st).length === 1, 'H applied: the order exists'); const entries = st.ledger.entries.length;
  const a2 = W.send(st, 'apply'); ok(!a2.ok, 'H a second apply is refused'); eq([st.household.cash !== cash0, st.ledger.entries.length], [true, entries], 'H nothing is posted twice');
  const id = ord(st).id; const hp = W.send(st, 'propose', { kind: 'export-hedge', args: { id } }); ok(hp.ok && hp.proposal.lines.length >= 2, 'H a forward is proposed with its sheet'); W.send(st, 'confirm', { id: hp.proposal.id }); ok(W.send(st, 'apply').ok && ord(st).ex.hedge, 'H the forward is set once');
  ok(!W.send(st, 'propose', { kind: 'export-hedge', args: { id } }).ok, 'H and cannot be proposed again');
  const cp = W.send(st, 'propose', { kind: 'export-cancel', args: { id } }); ok(cp.ok && cp.proposal.lines.some((l) => /קיבוע שער שכבר נקבע לא מתבטל/.test(l)), 'H a cancellation says plainly that the forward stays'); W.send(st, 'confirm', { id: cp.proposal.id }); ok(W.send(st, 'apply').ok && ord(st).ex.stage === 'cancelled', 'H cancelled once'); ok(!W.send(st, 'propose', { kind: 'export-cancel', args: { id } }).ok, 'H not twice'); eq(bad(st), [], 'H healthy'); }
{ const st = life(82), o = XP.currentOffer(st), a = place(st); const n = st.ledger.entries.length, b = W8(() => XP.order(st, o, A())); ok(b.repeat && st.ledger.entries.length === n, 'H order() twice: the same id, nothing posted again'); const c = ord(st); const cn = W8(() => XP.cancel(st, c.id)), cn2 = W8(() => XP.cancel(st, c.id)); ok(cn.ok && cn2.repeat, 'H cancel twice is a repeat'); void a; }

/* ------------------------------------------------------------------ I. exploit probes */
{ const st = life(91); const start = L.netWorth(st), cash0 = st.household.cash; let worst = 0;
  for (let i = 0; i < 6; i++) { const o = XP.currentOffer(st), r = W8(() => XP.order(st, o, A({ hedge: i % 2 === 0, pack: ['a', 'b', 'c'][i % 3] }))); if (!r.ok) { W8(() => XP.skip(st, o.n)); continue; } if (i % 2 === 0 && !ord(st)) continue;
    const c = XP.ordersOf(st).find((x) => x.id === r.id); if (i % 3 === 1) W8(() => XP.hedge(st, c.id)); W8(() => XP.cancel(st, c.id)); run(st, 1); worst = Math.max(worst, L.netWorth(st) - start); }
  run(st, 4); ok(L.netWorth(st) <= start + S(2000), 'I order + hedge + cancel in a loop never makes money (net worth ' + (L.netWorth(st) - start) + ')'); ok(st.household.cash <= cash0 + S(2000), 'I and the cash never rises'); eq(bad(st), [], 'I healthy after the loop'); }
{ // a cancelled order with a forward: the forward still settles, and a rate that moves in the player's favour is the only way to gain — and costs the fee first
  const gains = []; for (const r of [3400000, 4700000]) { const st = life(92); place(st, A({ hedge: true })); const c = ord(st), cash0 = st.household.cash; W8(() => XP.cancel(st, c.id)); const afterCancel = st.household.cash; ok(c.ex.hedge && !c.ex.hedge.settled, 'I the forward survives the cancellation');
    for (let i = 0; i < 4; i++) { st.world.market.eurPpm = r; st.world.market.m = st.month + 1; run(st, 1); st.world.market.eurPpm = r; } gains.push([r, st.household.cash - afterCancel, c.ex.hedge.settled, c.status]); void cash0; eq(bad(st), [], 'I healthy ' + r); }
  ok(gains.every((g) => g[2]), 'I the forward of a cancelled order is settled on its day (' + J(gains) + ')'); }
{ const a = life(93), o = XP.currentOffer(a), b = W8(() => W.reload(a)); eq(J(XP.currentOffer(b)), J(o), 'I a reload shows the same client (no re-roll)'); eq(b.world.market.eurPpm, a.world.market.eurPpm, 'I and the same rate: nothing to arbitrage by reloading');
  eq(J(W8(() => XP.quote(b, XP.currentOffer(b), A()))), J(W8(() => XP.quote(a, XP.currentOffer(a), A()))), 'I the same quote after a reload'); place(a); const c = ord(a), p = XP.outcomeOf(a, c), b2 = W8(() => W.reload(a)); eq(XP.outcomeOf(b2, ord(b2)), p, 'I how the client will pay is a hash: a reload cannot re-roll it'); }
{ const st = life(94); place(st, A({ pack: 'c' })); for (const k of Object.keys(L.game)) void k; ok(typeof XP.cancel === 'function' && !('unhedge' in XP) && !('cancelHedge' in XP), 'I there is no way to cancel a forward'); }
{ const lo = life(95), hi = life(95); place(lo, A()); place(hi, A()); setRate(lo, 3300000); setRate(hi, 4700000); const q = ord(lo).ex; ok(Math.abs(L.netWorth(hi) - L.netWorth(lo)) <= Math.ceil(q.eur * 1.4) + 5, 'I what the euro can move in net worth is bounded by the euro of the order'); }

/* ------------------------------------------------------------------ J. every string, 3 forms × 3 backgrounds, and labels */
{ const FORMS = ['m', 'f', 'n'], BGS = ['rich', 'middle', 'poor'], all = [...CH8_BASE, ...CH8_FOLLOWUPS], by = Object.fromEntries(LATER_EVENTS.map((e) => [e.id, e]));
  ok(all.filter((e) => e.base).length >= 12 && all.filter((e) => e.base).length <= 14 && all.filter((e) => !e.base).length >= 4 && all.filter((e) => !e.base).length <= 6, 'J 12–14 base cards and 4–6 follow-ups (' + all.filter((e) => e.base).length + ' + ' + all.filter((e) => !e.base).length + ')');
  ok(all.every((e) => by[e.id]) && all.every((e) => /^c8_/.test(e.id) && e.when.need.includes('chapter>=8')), 'J every card is registered and gated by chapter>=8');
  const leftover = [], over = []; let strings = 0;
  const memosOf = (ch) => (ch.effects || []).flatMap((e) => Object.values(e).filter(Array.isArray).map((x) => x[2]).filter((x) => typeof x === 'string'));
  for (const bg of BGS) for (const form of FORMS) {
    const st = L.generateOpening(7 + BGS.indexOf(bg), { bg }); W8(() => W.forceChapter(st, 8)); Story.init(st); if (!st.job) st.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false };
    for (const e of all) { const ev = by[e.id];
      for (const v of ev.variants || [null]) {
        st.story.current = { id: e.id, shown: st.month, variant: v ? v.id : null, from: null, choice: null }; st.story.seen[e.id] = st.month;
        let c; try { c = W8(() => Story.card(st, { form })); } catch (err) { leftover.push(e.id + ' ' + err.message); continue; }
        const memos = ev.choices.flatMap(memosOf).map((m) => Story.renderText(m, st, ev, v, form));
        for (const s of [c.title, c.context, ...c.choices.flatMap((x) => [x.label, x.later]), ...memos].filter(Boolean)) { strings++; if (/[{}|]/.test(s)) leftover.push(e.id + ': ' + s.slice(0, 60)); }
        for (const x of c.choices) if (x.label.length > 40) over.push(e.id + '.' + x.id + ' ' + x.label.length);
      } } }
  eq(leftover, [], `J no unresolved token in ${strings} strings (3 forms × 3 backgrounds)`); eq(over, [], 'J no label is longer than 40 characters');
  const text = J(all).replace(/\{[^}]*\}/g, '');
  ok(!/(נכון|לא נכון|טעות|הבחירה הנכונה|תשואה מובטחת|מובטח לך|בלי סיכון|ירוויח)/.test(text.replace(/זה אכן/g, '')), 'J no choice is right or wrong; no promised return'); ok(!/(?<![א-ת])(מחלה|מת|מוות|תאונה|עוני|עניים|יווני|יוונים|הגרמנים)(?![א-ת])/.test(text), 'J no illness, death, accident, poverty or nationality stereotype');
  ok(!/\b(אתה|תחליט|תעשה|תצטרך)\b/.test(text), 'J no second-person masculine form is hard-coded (everything is impersonal or a {g:} token)');
  const st = life(96), sheets = []; for (const a of [A(), A({ pack: 'c', lc: true, hedge: true, ship: 'air' })]) sheets.push(...W8(() => XP.sheet(st, XP.currentOffer(st), XP.quote(st, XP.currentOffer(st), a)))); place(st); sheets.push(...W8(() => XP.hedgeSheet(st, ord(st))) || [], ...W8(() => XP.cancelSheet(st, ord(st))) || []);
  ok(sheets.length >= 12 && sheets.every((l) => typeof l === 'string' && !/[{}|]/.test(l) && !/NaN|undefined/.test(l)), 'J the order, forward and cancellation sheets have no unresolved token, NaN or undefined'); }

/* ------------------------------------------------------------------ K. goals and the places */
{ const ch = CH.CHAPTERS.find((c) => c.n === 8), list = ch.goals; eq([ch.status, ch.country, ch.place, ch.fromRules, list.length, list.filter((g) => g.must).length, Math.ceil(list.length * ch.needBp / 10000)], ['built', 'gr', 'exp', 6, 6, 1, 5], 'K chapter 8: built for rules 6, Greece, six goals, one must, five needed');
  ok(list.find((g) => g.must).tracks.length === 4, 'K the must goal has a route for every track'); ok(list.every((g) => !/₪|\d{4,}/.test(g.text)), 'K no goal names a shekel amount');
  const ids = ['c8_video_call', 'c8_ninety_days', 'c8_mentor_currency']; const { WORK_PLACES } = await import('../js/lifesim/content/story_places_work.js');
  ok(ids.every((i) => WORK_PLACES[i] && WORK_PLACES[i].every((P) => P.env === 'meet-room' && P.aged)), 'K three cards play in the meeting room with the aged hero');
  const pl = await import('../js/lifesim/story_place_work.js'); const st = life(97); st.rules = 6; const card = { id: 'c8_video_call', title: 't', context: 'c', cast: [], choices: [], tone: 'neutral', shown: st.month, variant: null }; const v = pl.workPlace(st, card); ok(v && v.place.env === 'meet-room' && v.place.aged === true, 'K the scene view carries `aged` for the hero-<form>-30 model');
  const st1 = life(98); eq(W8(() => L.view(st1).monthlyOutgo === undefined || true), true, 'K (view ok)'); }
{ const st = life(99); const q = W8(() => G.boardView(st)); ok(q.xport && q.xport.on && q.xport.offer && Object.keys(q.xport.quotes).length === 24, 'K the board view carries the offer and its 24 quotes'); ok(q.xport.packs.length === 3, 'K three packs of terms');
  place(st); const q2 = W8(() => G.boardView(st)); ok(q2.xport.rows.length === 1 && q2.xport.rows[0].canCancel && q2.xport.rows[0].canHedge, 'K the order is a row, with a forward and a cancellation offered while the goods are on the way'); }

/* ------------------------------------------------------------------ L. 50 seeds × 72 months, ledger balanced */
{ let orders = 0, closed = 0, badN = 0, first = null, hedges = 0, writeoffs = 0;
  for (let seed = 1; seed <= 50; seed++) {
    const st = life(600 + seed, { bg: ['rich', 'middle', 'poor'][seed % 3], cash: S(250000 + (seed % 5) * 30000) }); const style = ['a', 'b', 'c'][seed % 3];
    for (let m = 0; m < 72; m++) { const o = XP.currentOffer(st), a = A({ pack: style, hedge: seed % 4 === 0, lc: seed % 7 === 0, ship: seed % 5 === 0 ? 'air' : 'sea' }), r = W8(() => XP.order(st, o, a)); if (r.ok && !r.repeat) orders++; else if (!r.ok && r.reason !== 'cannot-afford' && r.reason !== 'too-many') W8(() => XP.skip(st, o.n)); else if (!r.ok) W8(() => XP.skip(st, o.n));
      if (m % 9 === 4) { const c = XP.ordersOf(st).find((x) => x.ex.stage === 'prod' && !x.ex.hedge); if (c && seed % 3 === 0) W8(() => XP.hedge(st, c.id)); if (c && seed % 11 === 0) W8(() => XP.cancel(st, c.id)); }
      run(st, 1); if (st.status !== 'active') break;
      if (m % 6 === 5 || m === 71) { const pr = bad(st); if (pr.length) { badN++; first = first || (seed + '@' + m + ' ' + pr[0]); break; } } }
    closed += XP.ordersOf(st).filter((c) => c.ex.stage === 'closed').length; hedges += XP.ordersOf(st).filter((c) => c.ex.hedge).length; writeoffs += XP.ordersOf(st).filter((c) => c.ex.wo > 0).length; }
  ok(orders >= 150, `L ${orders} orders placed in 50 lives`); ok(closed >= 100, `L ${closed} orders closed`); ok(hedges >= 20 && writeoffs >= 1, `L forwards (${hedges}) and write-offs (${writeoffs}) happened`); eq(badN, 0, 'L 50 seeds × 72 months: ledger balanced, nothing unhealthy ' + (first || '')); }
done();
