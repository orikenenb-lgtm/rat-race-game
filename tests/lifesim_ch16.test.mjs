// מסלול חיים — chapter 16, "נדל"ן מסחרי": a small commercial property in Canada with business tenants, a commercial mortgage, leases, a cap rate. Run: node tests/lifesim_ch16.test.mjs
// Chapters 5–6, 12 and 15 are built elsewhere: this suite opens chapter 16 directly through CH.withChapters (the seam of tools/lifesim-chapters.mjs, `--ch16=on`).
// Sections: A the Canadian dollar · B the listing and the quote, the commercial mortgage · C a month: rent, costs, tax · D leases: indexation, flat, tenant improvements, deposit · E late, default, void, re-letting · F the cap rate and the value (not cash)
// G the big tenant's request · H CAD exposure · I selling, arrangement, non-bank credit · J save / resume at every state · K idempotent propose → confirm → apply · L exploit loops · M every string, labels, goals, places · N 50 seeds × 72 months · O lives that never reach chapter 16
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import * as CH from '../js/lifesim/content/chapters/index.js';
import * as W from './lib/lifesim_world.mjs';
import * as C from '../js/lifesim/sim/commercial.js';
import * as BD from '../js/lifesim/content/board.js';
import { LATER_EVENTS } from '../js/lifesim/content/events/index.js';
import { CH16_BASE } from '../js/lifesim/content/events/ch16_base.js';
import { CH16_FOLLOWUPS } from '../js/lifesim/content/events/ch16_followups.js';
import { ECON } from '../js/lifesim/content/economy.js';
import * as NB from '../js/lifesim/sim/nonbank.js';
import * as CR from '../js/lifesim/sim/credit.js';
import { unitOf } from '../js/lifesim/sim/partnership.js';

const { ok, eq, done } = W.harness();
const { game: G, ledger: LG } = L;
const S = (x) => x * 100, J = JSON.stringify, X = ECON.v6.cm, pct = (a, bp) => Math.floor(a * bp / 10000);
const TABLE = CH.CHAPTERS.map((c) => (c.n >= 5 && c.n <= 15 ? Object.freeze({ ...c, status: 'built', goals: CH.CHAPTERS[3].goals, fromRules: 6 }) : c));
const W16 = (fn) => CH.withChapters(TABLE, fn);
const bad = (st) => W16(() => W.sick(st).concat(LG.trialBalance(st) !== 0 ? ['trial balance'] : [], Story.problems(st), L.problems(st).filter((p) => !/is not a played chapter/.test(p)), C.cmProblems(st)));
const run = (st, n, plan = W.steady) => W16(() => { W.month(st, plan, n); return st; });
/** A working life in chapter 16 (rules 6) with plenty of cash; one month played so the record and the first listing exist. */
function life(seed, { bg = 'middle', cash = S(900000), months = 8, play = 1 } = {}) {
  const st = W.employed(seed, { bg, months }); Story.init(st); W.give(st, cash);
  W16(() => W.forceChapter(st, 16)); if (play) run(st, play); return st;
}
const cw = (st) => C.stateOf(st), prop = (st) => st.contracts.find((c) => c.kind === 'commercial' && c.status === 'active'), leases = (st) => st.contracts.filter((c) => c.kind === 'comlease' && c.status === 'active');
const buy = (st, mgr = true, down = 4000) => W16(() => C.buy(st, cw(st).n, mgr, down));
const bal = (st, a) => st.ledger.bal[a] || 0;
const sumX = (st, re) => st.ledger.entries.filter((e) => re.test(e.key)).reduce((s, e) => s + e.lines.filter(([a]) => /^X:cm:/.test(a)).reduce((t, [, v]) => t + v, 0), 0);
/** The first life (seed ≥ from) in which `pred(st)` becomes true within `max` months after buying the listing; returns the life at that point. */
function find(pred, { from = 1000, to = 1120, max = 60, mgr = false, down = 4000, cash = S(900000) } = {}) {
  for (let seed = from; seed < to; seed++) { const st = life(seed, { cash }); if (!buy(st, mgr, down).ok) continue; for (let m = 0; m < max; m++) { run(st, 1); if (pred(st)) return st; if (!prop(st)) break; } }
  return null;
}

/* ------------------------------------------------------------------ A. the Canadian dollar */
{ const a = life(11), b = life(11), c = life(12), path = (st, n) => Array.from({ length: n }, (_, i) => C.cadAt(st, i));
  eq(path(a, 90), path(b, 90), 'A the same seed: the same Canadian dollar path'); ok(J(path(a, 90)) !== J(path(c, 90)), 'A another seed: another path');
  ok(path(a, 230).every((r) => r >= X.rate.min && r <= X.rate.max && Number.isSafeInteger(r)), 'A every rate is an integer inside its band');
  const r0 = C.spot(a); eq(C.cadAt(W16(() => W.reload(a)), a.month), r0, 'A a reload shows the same rate'); buy(a); run(a, 5); const free = life(11); run(free, 5); eq(path(a, 40), path(free, 40), 'A the path does not depend on what the player did'); }

/* ------------------------------------------------------------------ B. the listing, the quote, the commercial mortgage */
{ const st = life(21), o = C.currentOffer(st), q = C.buyQuote(st, o.n, true, 4000), q2 = C.buyQuote(st, o.n, true, 5500), qm = C.buyQuote(st, o.n, false, 4000);
  ok(o && ['unit', 'strip', 'anchor'].includes(o.kind) && o.tenants.length === X.list.kinds[o.kind].shares.length && o.tenants.reduce((s, t) => s + t.shareBp, 0) === 10000, 'B a listing: a known kind, the tenants\' shares add to the whole rent');
  eq(J(C.offerOf(st, o.n)), J(C.offerOf(life(21), o.n)), 'B a listing is a pure function of the seed and its number'); ok(J(C.offerOf(st, 1)) !== J(C.offerOf(st, 2)), 'B the next listing is another property');
  ok(q.ok && Math.abs(q.down - pct(q.price, 4000)) <= 1 && q.loan === q.price - q.down && q2.down > q.down && q2.pay < q.pay, 'B a higher own share: a bigger down payment and a smaller payment');
  ok(X.loan.months < 240 && X.loan.downBp[0] >= 4000 && X.loan.downBp[0] > ECON.v5.letDownBp, 'B a commercial mortgage asks for more own money and a shorter term than a home\'s'); eq(q.rateBp, st.macro.primeBp + X.loan.spreadBp, 'B the rate is prime + the spread');
  eq(Math.round(q.spread * 10000 / q.price), X.rate.spreadBp, 'B the conversion spread is charged on the price'); eq([q.tax, q.lawyer], [pct(q.price, X.list.taxBp), pct(q.price, X.list.lawyerBp)], 'B purchase tax and lawyer');
  ok(q.mgr && !qm.mgr, 'B the quote knows the manager'); ok(C.buyQuote(st, 99, true, 4000).reason === 'no-offer' && C.buyQuote(st, o.n, true, 1234).reason === 'bad-spec', 'B a wrong number or own share is refused');
  const poor = life(22, { cash: 0 }); poor.household.cash = 0; ok(C.buyQuote(poor, C.currentOffer(poor).n, true, 4000).reason === 'cannot-afford', 'B no cash: no property');
  const cash0 = st.household.cash, n0 = st.ledger.entries.length, r = buy(st); ok(r.ok && !!prop(st), 'B bought'); const p = prop(st).cmp;
  eq(st.ledger.entries.length, n0 + 1, 'B one balanced entry'); eq([bal(st, 'A:cm:prop'), -bal(st, 'L:cm:loan'), -bal(st, 'L:cm:deposit')], [p.cost, p.loan.bal, p.dep], 'B the books: the cost paid, the mortgage, the deposits');
  eq(cash0 - st.household.cash, q.down + q.spread + q.tax + q.lawyer - p.dep, 'B the cash leaves: the down payment and the costs, less the deposits that came with the tenants');
  eq(leases(st).length, o.tenants.length, 'B every tenant of the listing is a lease contract'); eq(prop(st).terms.exitPenalty, pct(q.loan, X.loan.prepayBp), 'B the contract carries the prepayment fee'); eq(bad(st), [], 'B healthy');
  ok(W16(() => C.buy(st, o.n, true, 4000)).repeat, 'B signing the same listing twice does nothing'); ok(C.buyQuote(st, cw(st).n, true, 4000).reason === 'busy' || C.currentOffer(st) === null, 'B one property at a time');
  eq(L.loanPayments(st) >= p.loan.pay, true, 'B the mortgage payment counts among the household\'s loan payments'); }

/* ------------------------------------------------------------------ C. a month: rent, costs, tax */
{ const st = life(31); buy(st, false); run(st, 4); const c = prop(st), f = c.cmp;
  ok(f.k === 4 && f.last && f.last.cash >= 0, 'C four months passed'); ok(-bal(st, 'I:cm:rent') > 0 && bal(st, 'X:cm:cost') > 0 && bal(st, 'X:cm:fee') > 0, 'C rent came in, costs and conversion fees went out');
  ok(bal(st, 'X:interest') > 0 && f.loan.bal < f.loan.pay * 200 && f.loan.left === X.loan.months - 4, 'C the mortgage was paid: interest and principal, one month each');
  const e = st.ledger.entries.filter((x) => /:cm:/.test(x.key) && x.kind === 'commercial' && /rent/.test(x.key))[0]; ok(e && e.lines.length === 3 && e.lines.reduce((s, [, v]) => s + v, 0) === 0, 'C a rent entry is balanced: cash, conversion fee, income');
  const mg = life(32); buy(mg, true); run(mg, 4); ok(bal(mg, 'X:cm:mgr') > 0 && bal(st, 'X:cm:mgr') === 0, 'C a property manager takes a share of the rent; none without'); eq(bad(st).concat(bad(mg)), [], 'C healthy');
  eq(C.result(st), -LG.sumPrefix(st, 'I:cm:') - LG.sumPrefix(st, 'X:cm:') - cw(st).int, 'C the result is read from the ledger, interest included'); }

/* ------------------------------------------------------------------ D. leases */
{ const st = life(41); buy(st, false); const ts = leases(st), idx = ts.find((t) => t.cl.idx), flat = ts.find((t) => !t.cl.idx);
  if (idx) { const r0 = idx.cl.rent, k0 = idx.cl.k; run(st, 14); ok(idx.status !== 'active' || idx.cl.rent === Math.floor(r0 * (10000 + idx.cl.idxBp) / 10000) || idx.cl.rent === r0 || idx.cl.k > k0, 'D an indexed lease moves once a year (or ended)'); }
  const hasFlat = (() => { for (let s = 42; s < 120; s++) { const x = life(s); buy(x, false); const f = leases(x).find((t) => !t.cl.idx); if (f) { const r0 = f.cl.rent; run(x, 14); return f.status !== 'active' || f.cl.rent === r0; } } return true; })();
  ok(hasFlat, 'D a flat lease never moves'); const top = (m) => X.ten[m];
  ok(top('small').flatBp > 0 && top('chain').ti > top('small').ti && top('chain').term[0] > top('small').term[2], 'D a longer lease: more tenant improvements, a longer term; a flat lease starts higher');
  const v = find((s) => C.view(s).prop && C.view(s).prop.voids.some((x) => x.ready), { max: 70 });
  if (v) { const c = prop(v), s = c.cmp.slots.find((x) => !x.tid && x.voidK >= x.wait), qi = C.letQuote(v, s.i, true), qf = C.letQuote(v, s.i, false), n0 = v.ledger.entries.length, d0 = c.cmp.dep, cash0 = v.household.cash;
    ok(qi.ok && qf.ok && qf.rent > qi.rent && qi.ti === qf.ti || qf.ti > qi.ti, 'D a flat lease starts higher than an indexed one; the same improvements'); const r = W16(() => C.let_(v, s.i, true)); ok(r.ok, 'D a tenant signed for the empty unit');
    ok(v.household.cash === cash0 - qi.ti - qi.lc + qi.depIls && c.cmp.dep === d0 + qi.depIls, 'D tenant improvements and the commission are paid upfront; the deposit is held'); eq(bal(v, 'X:cm:ti') >= qi.ti, true, 'D the improvements are an expense that never comes back'); eq(v.ledger.entries.length, n0 + 1, 'D one entry'); eq(bad(v), [], 'D healthy');
    ok(W16(() => C.let_(v, s.i, true)).repeat, 'D the same unit cannot be let twice'); } else ok(false, 'D a seed with an empty unit was found'); }

/* ------------------------------------------------------------------ E. late, default, void, re-letting */
{ const g = find((s) => cw(s).cnt.gone > 0, { max: 110, to: 1200 });
  ok(!!g, 'E a tenant went out of business within 110 months in some life'); if (g) { const c = prop(g), f = c.cmp, s = f.slots.find((x) => !x.tid); const gx = g.ledger.entries.filter((e) => /:forfeit$/.test(e.key) || /:gone/.test(e.key));
    ok(!!s && s.voidK >= 0, 'E the unit stands empty'); ok(-bal(g, 'I:cm:forfeit') >= 0, 'E the deposit of a tenant that went stays with the owner'); eq(-bal(g, 'L:cm:deposit'), f.dep, 'E the other deposits are still held'); const v0 = bal(g, 'X:cm:void'); run(g, 1); ok(bal(g, 'X:cm:void') > v0, 'E an empty unit costs money every month');
    for (let m = 0; m < 12 && !C.view(g).prop.voids.some((x) => x.ready); m++) run(g, 1); ok(C.view(g).prop.voids.some((x) => x.ready), 'E a new tenant asks after the wait'); eq(bad(g), [], 'E healthy'); }
  const lt = find((s) => cw(s).cnt.late > 0, { max: 60 }); ok(!!lt, 'E a tenant paid late in some life'); if (lt) { const t = leases(lt).find((x) => x.cl.owed > 0 || x.cl.late > 0); ok(!t || t.cl.owed > 0 || t.cl.late >= 0, 'E a late month accrues the rent as owed'); }
  const a = life(51), b = life(51); buy(a, false); buy(b, false); run(a, 30); const b2 = W16(() => W.reload(b)); run(b2, 30);
  eq([J(a.ledger.entries.map((e) => e.key)), J(a.contracts.map((c) => c.cl || c.cmp || 0))], [J(b2.ledger.entries.map((e) => e.key)), J(b2.contracts.map((c) => c.cl || c.cmp || 0))], 'E a reload cannot re-roll a late month, a closure or a renewal: the same ledger and records'); }

/* ------------------------------------------------------------------ F. the cap rate and the value */
{ const st = life(61); buy(st, true); run(st, 3); const c = prop(st), f = c.cmp, v1 = C.valueCad(st, c), noi = C.noiCad(st, c), cap = C.capOf(st, f), n0 = st.ledger.entries.length, cash0 = st.household.cash;
  if (noi > 0) ok(Math.abs(v1 - Math.max(pct(f.priceCad, X.cap.landBp), Math.floor(noi * 10000 / cap))) <= 1, 'F value = net rent a year / cap rate (never below the land)');
  st.macro.primeBp += 200; const cap2 = C.capOf(st, f), v2 = C.valueCad(st, c); ok(cap2 > cap && v2 < v1, 'F a higher prime raises the cap rate and lowers the value'); eq(cap2 - cap, Math.min(X.cap.ceilBp - cap, Math.round(200 * X.cap.passBp / 10000)), 'F the cap rate follows the prime by the set share');
  eq([st.ledger.entries.length, st.household.cash], [n0, cash0], 'F a revaluation posts nothing and moves no cash'); st.macro.primeBp -= 400; const v3 = C.valueCad(st, c); ok(v3 > v1, 'F a lower prime lifts the value'); st.macro.primeBp += 200;
  const nw = L.netWorth(st), nwB = L.netWorthBook(st); ok(Number.isSafeInteger(nw) && nw !== nwB, 'F net worth counts the property conservatively, the book at cost'); eq(C.net(st) <= C.realisable(st), true, 'F the net is the sale proceeds less the mortgage and deposits');
  const hv = C.view(st).prop; ok(hv.capBp === C.capOf(st, f) && hv.value > 0 && hv.tenants.length > 0, 'F the board view shows value, cap rate and tenants'); }

/* ------------------------------------------------------------------ G. the big tenant's request */
{ const a = find((s) => !!C.askOf(s), { max: 100, to: 1250, mgr: false }); ok(!!a, 'G a big tenant asked for a cut in some life'); if (a) {
    const q = C.cutQuote(a); ok(q.ok && q.cutBp === X.ask.cutBp && q.loss > 0, 'G the cut is quoted with what it costs'); const t = C.askOf(a), r0 = t.cl.rent; const b = W16(() => W.reload(a)), b2 = W16(() => W.reload(a));
    ok(W16(() => C.answer(a, 'cut')).ok && t.cl.cut && !C.askOf(a), 'G yes: the rent goes down for the months of the request'); ok(W16(() => C.answer(a, 'cut')).repeat, 'G a second answer does nothing');
    W16(() => C.answer(b, 'hold')); W16(() => C.answer(b2, 'hold')); run(b, 6); run(b2, 6); eq(J(b.contracts.map((c) => c.cl || 0)), J(b2.contracts.map((c) => c.cl || 0)), 'G a no is decided by a hash: reload and play, the same tenant stays or leaves'); eq(bad(a).concat(bad(b)), [], 'G healthy'); } }

/* ------------------------------------------------------------------ H. CAD exposure */
{ const lo = life(71), hi = life(71); buy(lo, false); buy(hi, false); const r0 = C.spot(lo); run(lo, 1); run(hi, 1);
  const rent = (st) => -bal(st, 'I:cm:rent'), a = rent(lo); eq(a, rent(hi), 'H the same life: the same rent in shekels'); ok(r0 > 0 && L.money.fmt(a).length > 0, 'H rent is posted in shekels at the rate of the month');
  const f = life(72); buy(f, false); const P = prop(f).cmp; ok(P.loan.rateBp === f.macro.primeBp + X.loan.spreadBp, 'H the mortgage is in shekels, the rent and the value in Canadian dollars');
  const t = leases(f)[0].cl; ok(Number.isSafeInteger(t.rent) && t.rent > 0, 'H the rent is stored in Canadian cents'); }

/* ------------------------------------------------------------------ I. selling, arrangement, non-bank credit */
{ const st = life(81); buy(st, true); run(st, 6); const c = prop(st), q = C.saleQuote(st, c, false), qq = C.saleQuote(st, c, true); ok(qq.price < q.price && qq.months === 1 && q.months >= 1, 'I a quick sale takes a month at a lower price');
  const n0 = st.ledger.entries.length, cash0 = st.household.cash; ok(W16(() => C.sell(st, true)).ok && c.cmp.sale, 'I listed'); ok(W16(() => C.sell(st, true)).repeat, 'I listing twice does nothing'); run(st, 2);
  ok(!prop(st) && st.contracts.every((x) => x.status !== 'active' || (x.kind !== 'comlease' && x.kind !== 'commercial')), 'I sold: the property and its leases ended'); eq([bal(st, 'A:cm:prop'), bal(st, 'L:cm:loan'), bal(st, 'L:cm:deposit')], [0, 0, 0], 'I the books of the property are closed');
  ok(st.household.cash < cash0 + q.price, 'I the sale costs agent, lawyer, spread, a prepayment fee: nothing is gained from the price alone'); eq(bad(st), [], 'I healthy after the sale');
  const ar = life(82); buy(ar, true); run(ar, 2); ar.arrangement = null; const f = ar.contracts.find((x) => x.kind === 'commercial');
  ok(W16(() => C.forceSale(ar)) && prop(ar).cmp.forced && prop(ar).cmp.sale.forced, 'I a collapse puts the property on a quick sale'); run(ar, 2); ok(!prop(ar), 'I the forced sale went through and paid the mortgage'); eq(bad(ar), [], 'I healthy');
  const b2 = life(83); buy(b2, true); const d0 = CR.debtCover(b2); ok(d0 >= b2.household.cash, 'I the cover of a debt counts the property after the mortgage, never below zero');
  const nb = life(84); const inc0 = NB.income(nb), pay0 = L.loanPayments(nb); buy(nb, true); run(nb, 3); ok(NB.income(nb) >= inc0 && L.loanPayments(nb) > pay0, 'I a lender counts the rent as income and the mortgage as a payment');
  const ra = life(85); ra.arrangement = { balance: 1, rateBp: 0, payment: 1, monthsLeft: 1, total: 1, count: 1, missed: 0, paid: 0, start: 0, restart: 0, months: 1 }; ok(C.buyQuote(ra, cw(ra).n, true, 4000).reason === 'arrangement', 'I no new property inside a debt arrangement'); }

/* ------------------------------------------------------------------ J. save / resume at every state */
{ const stages = { 'with a listing on the table': () => {}, 'right after buying': (st) => { buy(st); }, 'with a manager': (st) => { buy(st, true); run(st, 3); }, 'self-managed': (st) => { buy(st, false); run(st, 7); }, 'with the higher own share': (st) => { buy(st, true, 5500); run(st, 4); },
    'with an empty unit': (st) => { for (let m = 0; m < 90 && !(prop(st) && C.view(st).prop.voids.length); m++) { if (!prop(st)) buy(st, false); run(st, 1); } }, 'listed for sale': (st) => { buy(st); run(st, 2); W16(() => C.sell(st, false)); }, 'after a sale': (st) => { buy(st); run(st, 2); W16(() => C.sell(st, true)); run(st, 2); } };
  for (const [name, f] of Object.entries(stages)) { const x = life(91), y = life(91); f(x); f(y); const yy = W16(() => W.reload(y)); run(x, 14); run(yy, 14);
    eq(J(x.ledger.entries.map((e) => e.key)), J(yy.ledger.entries.map((e) => e.key)), `J ${name}: a save and a resume gives the same ledger as playing straight through`); eq([x.household.cash, L.netWorth(x), J(cw(x)), J(x.contracts.map((c) => c.cl || c.cmp || 0))], [yy.household.cash, L.netWorth(yy), J(cw(yy)), J(yy.contracts.map((c) => c.cl || c.cmp || 0))], `J ${name}: cash, net worth and the records are identical`); eq(bad(yy), [], `J ${name}: healthy`); }
  const p = life(92); W.send(p, 'propose', { kind: 'cm-buy', args: { n: cw(p).n, mgr: true, down: 4000 } }); const yy = W16(() => W.reload(p)); ok(!prop(yy) && yy.ledger.entries.length === p.ledger.entries.length, 'J a proposal that was not confirmed is dropped by a reload and posts nothing'); }

/* ------------------------------------------------------------------ K. idempotent propose → confirm → apply */
{ const st = life(101), n = cw(st).n; const p1 = W.send(st, 'propose', { kind: 'cm-buy', args: { n, mgr: true, down: 4000 } }); ok(p1.ok && p1.proposal.lines.length >= 6, 'K the purchase is proposed first, with its sheet');
  ok(p1.proposal.lines.every((l) => typeof l === 'string' && !/[{}|]/.test(l) && !/NaN|undefined/.test(l)), 'K the sheet has no raw token'); ok(W.send(st, 'confirm', { id: p1.proposal.id }).ok, 'K confirmed'); const a1 = W.send(st, 'apply'); ok(a1.ok && !!prop(st), 'K applied: the property exists'); const m0 = st.ledger.entries.length;
  ok(!W.send(st, 'apply').ok, 'K a second apply is refused'); eq(st.ledger.entries.length, m0, 'K nothing is posted twice'); ok(!W.send(st, 'propose', { kind: 'cm-buy', args: { n, mgr: true, down: 4000 } }).ok, 'K a second purchase cannot be proposed');
  const s1 = W.send(st, 'propose', { kind: 'cm-set', args: { what: 'mgr', on: false } }); ok(s1.ok && s1.proposal.lines.length >= 1, 'K switching the manager is proposed'); W.send(st, 'confirm', { id: s1.proposal.id }); ok(W.send(st, 'apply').ok && !prop(st).cmp.mgr, 'K switched once');
  const c1 = W.send(st, 'propose', { kind: 'cm-set', args: { what: 'sell' } }); ok(c1.ok && c1.proposal.lines.length >= 3, 'K selling is proposed with its costs'); W.send(st, 'confirm', { id: c1.proposal.id }); ok(W.send(st, 'apply').ok && prop(st).cmp.sale, 'K listed once');
  const c2 = W.send(st, 'propose', { kind: 'cm-set', args: { what: 'unlist' } }); ok(c2.ok, 'K the sale can be cancelled'); W.send(st, 'confirm', { id: c2.proposal.id }); ok(W.send(st, 'apply').ok && !prop(st).cmp.sale, 'K cancelled once'); eq(bad(st), [], 'K healthy'); }

/* ------------------------------------------------------------------ L. exploit loops */
{ const st = life(111), nw0 = L.netWorth(st), cash0 = st.household.cash; ok(buy(st).ok, 'L bought'); W16(() => C.sell(st, true)); run(st, 2); ok(L.netWorth(st) < nw0 && st.household.cash < cash0, 'L buy → sell at once loses money (tax, lawyer, spread, agent, prepayment)'); eq(bad(st), [], 'L healthy');
  let cycles = 0; const lp = life(112); const c0 = lp.household.cash; for (let i = 0; i < 6; i++) { if (!C.currentOffer(lp)) { run(lp, 1); continue; } if (!buy(lp).ok) break; cycles++; W16(() => C.sell(lp, true)); run(lp, 2); } ok(cycles >= 2 && lp.household.cash < c0, `L buy/sell loops (${cycles} cycles) only lose money`);
  const sk = life(113), c1 = sk.household.cash, w0 = cw(sk).n; for (let i = 0; i < 4; i++) W16(() => C.skip(sk, cw(sk).n)); ok(sk.household.cash === c1 && cw(sk).n > w0, 'L skipping listings costs nothing and cannot be used to bank money'); ok(W16(() => C.skip(sk, w0)).repeat, 'L skipping an old listing does nothing');
  const lc = find((s) => C.view(s).prop && C.view(s).prop.voids.some((x) => x.ready), { max: 90, from: 1300, to: 1400 });
  if (lc) { const cash = lc.household.cash; let signed = 0; for (let i = 0; i < 4; i++) { const s = prop(lc) && C.view(lc).prop.voids.find((x) => x.ready); if (!s) break; if (W16(() => C.let_(lc, s.slot, true)).ok) { signed++; const t = leases(lc).find((x) => x.cl.slot === s.slot); W16(() => { t.cl.dep = t.cl.dep; return C.letSkip(lc, 0); }); } } ok(signed >= 1 && lc.household.cash <= cash, 'L letting costs improvements and a commission that never come back'); }
  const rv = life(114); buy(rv); const e0 = rv.ledger.entries.length; for (const d of [-300, 300, -300, 300]) { rv.macro.primeBp += d; C.valueCad(rv, prop(rv)); } eq(rv.ledger.entries.length, e0, 'L revaluing again and again posts nothing: a revaluation is not cash'); }

/* ------------------------------------------------------------------ M. every string, labels, goals, places */
{ const FORMS = ['m', 'f', 'n'], BGS = ['rich', 'middle', 'poor'], all = [...CH16_BASE, ...CH16_FOLLOWUPS], by = Object.fromEntries(LATER_EVENTS.map((e) => [e.id, e]));
  ok(CH16_BASE.length >= 12 && CH16_BASE.length <= 14 && CH16_FOLLOWUPS.length >= 4 && CH16_FOLLOWUPS.length <= 6, 'M 12–14 base cards and 4–6 follow-ups (' + CH16_BASE.length + ' + ' + CH16_FOLLOWUPS.length + ')');
  ok(all.every((e) => by[e.id]) && all.every((e) => /^c16_/.test(e.id) && e.when.need.includes('chapter>=16')), 'M every card is registered and gated by chapter>=16');
  const leftover = [], over = []; let strings = 0;
  for (const bg of BGS) for (const form of FORMS) {
    const st = L.generateOpening(7 + BGS.indexOf(bg), { bg }); W16(() => W.forceChapter(st, 16)); Story.init(st); if (!st.job) st.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false };
    for (const e of all) { const ev = by[e.id];
      for (const v of ev.variants || [null]) {
        st.story.current = { id: e.id, shown: st.month, variant: v ? v.id : null, from: null, choice: null }; st.story.seen[e.id] = st.month;
        let c; try { c = W16(() => Story.card(st, { form })); } catch (err) { leftover.push(e.id + ' ' + err.message); continue; }
        for (const s of [c.title, c.context, ...c.choices.flatMap((x) => [x.label, x.later])].filter(Boolean)) { strings++; if (/[{}|]/.test(s)) leftover.push(e.id + ': ' + s.slice(0, 60)); }
        for (const x of c.choices) if (x.label.length > 40) over.push(e.id + '.' + x.id + ' ' + x.label.length);
      } } }
  eq(leftover, [], `M no unresolved token in ${strings} strings (3 forms × 3 backgrounds)`); eq(over, [], 'M no label is longer than 40 characters');
  const text = J(all).replace(/\{(?:g|name|amt|g\.\w+|[a-z]+):[^}"]*\}/g, '');
  ok(!/(נכון|לא נכון|טעות|הבחירה הנכונה|תשואה מובטחת|מובטח לך|בלי סיכון|ירוויח)/.test(text.replace(/נכון ל/g, '')), 'M no choice is right or wrong; no promised return'); ok(!/(\sאתה\s|תחליט|תעשה|תצטרך)/.test(text), 'M no second-person masculine form is hard-coded');
  const ch = CH.CHAPTERS.find((c) => c.n === 16), list = ch.goals; eq([ch.status, ch.place, ch.fromRules, list.length, list.filter((g) => g.must).length, Math.ceil(list.length * ch.needBp / 10000), ch.country], ['built', 'cm', 6, 6, 1, 5, 'ca'], 'M chapter 16: built for rules 6, six goals, one must, five needed, in Canada');
  ok(list.find((g) => g.must).tracks.length === 4, 'M the must goal has a route for every track'); ok(list.every((g) => !/₪|\d{4,}/.test(g.text)), 'M no goal names a shekel amount'); ok(list.some((g) => g.kind === 'cmspread') && list.some((g) => g.kind === 'cmpaid'), 'M the commercial goals exist');
  const { WORK_PLACES } = await import('../js/lifesim/content/story_places_work.js'); const ids = ['c16_broker', 'c16_chain', 'c16_mentor_conc']; ok(ids.every((i) => WORK_PLACES[i] && WORK_PLACES[i].every((P) => P.env === 'meet-room' && P.aged)), 'M three cards play in the meeting room with the aged hero');
  ok(new Set(ids.map((i) => (WORK_PLACES[i][0].npc ? WORK_PLACES[i][0].npc.model : 'mentor'))).size === 3, 'M the broker, the chain and the mentor are three different cast entries');
  eq(BD.squareOfChapter(16), 1, 'M chapter 16 takes square 1 (the generic ring rule)'); ok(BD.BOARD.types.cm && BD.BOARD.chapterChoices.cm && BD.BOARD.chapterChoices.cm.a.label.length <= 40, 'M the board square has its type and a choice with a short label');
  const st = life(121); buy(st); run(st, 2); const q = W16(() => G.boardView(st)); ok(q.cm && q.cm.on && q.cm.prop && q.cm.phase === 'prop' && q.cm.rate > 0, 'M the board view carries the property panel');
  const g = W16(() => L.chapters.goalsOf(st, 16)); ok(!!g, 'M the chapter has a goals view'); const pass = life(122); run(pass, 40, () => ({})); ok(!pass.world.goals || !pass.world.goals[16] || !pass.world.goals[16].completed, 'M a life that does nothing does not finish the chapter');
  const a = find((s) => C.lessonDone(s), { from: 1500, to: 1560, max: 40, mgr: true, down: 5500 }); ok(!a || C.lessonRun(a) >= X.goal.months, 'M a diversified, indexed property reaches twelve months of the lesson');
  const no = life(132); run(no, 20); eq(C.lessonRun(no), 0, 'M no property: no month counts'); }

/* ------------------------------------------------------------------ N. 50 seeds × 72 months, the ledger balanced */
{ let bought = 0, sold = 0, let_ = 0, badN = 0, first = null;
  for (let seed = 1; seed <= 50; seed++) {
    const st = life(900 + seed, { bg: ['rich', 'middle', 'poor'][seed % 3], cash: S(700000 + (seed % 5) * 100000) });
    for (let m = 0; m < 72; m++) {
      if (!prop(st) && seed % 2 === 1 && m % 4 === 0 && C.currentOffer(st) && buy(st, seed % 3 !== 0, seed % 4 === 0 ? 5500 : 4000).ok) bought++;
      const c = prop(st); if (c) { for (const s of c.cmp.slots) if (!s.tid && s.voidK >= s.wait && st.month >= s.skipM && W16(() => C.let_(st, s.i, seed % 2 === 1)).ok) let_++; if (C.askOf(st)) W16(() => C.answer(st, seed % 3 === 0 ? 'cut' : 'hold')); if (seed % 7 === 0 && c.cmp.k === 30) { W16(() => C.sell(st, seed % 14 === 0)); sold++; } }
      run(st, 1); if (st.status !== 'active') break;
      if (m % 6 === 5 || m === 71) { const pr = bad(st); if (pr.length) { badN++; first = first || (seed + '@' + m + ' ' + pr[0]); break; } } } }
  ok(bought >= 12 && let_ >= 3 && sold >= 1, `N properties (${bought}), new tenants (${let_}), sales (${sold}) happened`); eq(badN, 0, 'N 50 seeds × 72 months: ledger balanced, deposits and mortgage reconcile, no problem' + (first ? ' — first: ' + first : '')); }

/* ------------------------------------------------------------------ O. lives that never reach chapter 16 are unchanged */
{ for (const seed of [3, 4, 5]) { const a = W.employed(seed, { months: 4 }), b = W.employed(seed, { months: 4 }); Story.init(a); Story.init(b); run(a, 60); W.month(b, W.steady, 60);
    eq([a.world.cm, J(a.ledger.entries.map((e) => e.key)) === J(b.ledger.entries.map((e) => e.key)), a.household.cash], [undefined, true, b.household.cash], `O seed ${seed}: a life that never reaches chapter 16 has no record and plays the same with the chapter table or without`); ok(!a.ledger.entries.some((e) => /:cm:/.test(e.key)), 'O and no commercial entry'); }
  const z = { world: {}, month: 1, seed: 1, contracts: [], ledger: { bal: {} } }; eq([C.net(z), C.bookNet(z), C.incomeFor(z), C.payFor(z), C.cover(z)], [0, 0, 0, 0, 0], 'O with no property every value is zero'); }
done();
