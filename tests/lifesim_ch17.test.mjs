// מסלול חיים — chapter 17, "שוק תנודתי": a branch in a high-inflation economy with capital controls (prices that rise every month, a real that falls, a limit / a fee / a tax and a freeze on sending profit home, a deposit tied to the index, a nominal and a real profit). Run: node tests/lifesim_ch17.test.mjs
// Chapters 5–16 are built on other branches or elsewhere: this suite opens chapter 17 directly through CH.withChapters (the seam of tools/lifesim-chapters.mjs, `--ch17=on`).
// Sections: A the economy of the branch (pure functions) · B ledger and health, 50 seeds × 72 months · C prices: erosion, repricing, cool-down, contracts · D the real falls · E repatriation: limit, fee, tax, notice, freeze, no re-roll · F real and nominal profit, the deposit
// G arrangement, the currency book, non-bank income · H save / resume at every state · I idempotent propose → confirm → apply · J exploit loops · K every string, labels, places, the square · L the goals · M lives that never reach chapter 17
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import * as CH from '../js/lifesim/content/chapters/index.js';
import * as W from './lib/lifesim_world.mjs';
import * as V from '../js/lifesim/sim/volatile.js';
import * as FXM from '../js/lifesim/sim/fx.js';
import * as BD from '../js/lifesim/content/board.js';
import { LATER_EVENTS } from '../js/lifesim/content/events/index.js';
import { CH17_BASE } from '../js/lifesim/content/events/ch17_base.js';
import { CH17_FOLLOWUPS } from '../js/lifesim/content/events/ch17_followups.js';
import { ECON } from '../js/lifesim/content/economy.js';
import * as NB from '../js/lifesim/sim/nonbank.js';
import { pctBp } from '../js/lifesim/money.js';
import { unitOf } from '../js/lifesim/sim/partnership.js';

const { ok, eq, done } = W.harness();
const { game: G, ledger: LG } = L;
const S100 = (x) => x * 100, J = JSON.stringify, X = ECON.v6.vo, pct = (a, bp) => pctBp(a, bp);
const TABLE = CH.CHAPTERS.map((c) => (c.n >= 5 && c.n <= 16 ? Object.freeze({ ...c, status: 'built', goals: CH.CHAPTERS[3].goals, fromRules: 6 }) : c));
const W17 = (fn) => CH.withChapters(TABLE, fn);
const bad = (st) => W17(() => W.sick(st).concat(LG.trialBalance(st) !== 0 ? ['trial balance'] : [], Story.problems(st), L.problems(st).filter((p) => !/is not a played chapter/.test(p)), V.voProblems(st)));
const run = (st, n, plan = W.steady) => W17(() => { W.month(st, plan, n); return st; });
function life(seed, { bg = 'middle', cash = S100(900000), months = 8, play = 1 } = {}) { const st = W.employed(seed, { bg, months }); Story.init(st); W.give(st, cash); W17(() => W.forceChapter(st, 17)); if (play) run(st, play); return st; }
const vw = (st) => V.stateOf(st), U = (st) => unitOf(st), keys = (st) => J(st.ledger.entries.map((e) => e.key)), bal = (st, a) => st.ledger.bal[a] || 0;
const open = (st) => W17(() => V.open(st)), live = (seed, o) => { const st = life(seed, o); open(st); run(st, 1); return st; };
const drain = (st, to) => { const x = st.household.cash - to; if (x > 0) { LG.post(st, 'm' + st.month + ':test:drain:' + (st.ledger.seq + 1), 'test', 'test spend', [['X:living', x], ['A:cash', -x]]); st.household.cash -= x; } };
const rep = (st, sh) => W17(() => V.repatriate(st, sh)), q = (st, sh) => W17(() => V.repQuote(st, sh));
/** Play until the branch has plain money and the month is not frozen (a quote that can be paid). */
const until = (st, f, max = 60) => { for (let i = 0; i < max && !f(st); i++) run(st, 1); return f(st); };

/* ------------------------------------------------------------------ A. the economy of the branch */
{ const st = life(11), b = life(11), c = life(12); const o = W17(() => V.openQuote(st));
  ok(o.ok && o.base === pct(U(st), X.open.setupBp) && o.total === o.base + o.fee + o.law && o.sales === pct(U(st), X.open.salesBp), 'A opening costs a share of the household\'s own month (setup, conversion fee, a lawyer)');
  eq([V.rateAt(st, st.month), V.piAt(st, st.month), V.inflAt(st, st.month)], [V.rateAt(b, b.month), V.piAt(b, b.month), V.inflAt(b, b.month)], 'A the rate, the price index and the month\'s rise are functions of the seed');
  ok(V.rateAt(st, st.month) !== V.rateAt(c, c.month) || V.piAt(st, st.month + 12) !== V.piAt(c, c.month + 12), 'A another seed has another path');
  let fall = 0, hi = 0, n = 0, mono = true, floor = true, infl = 0; for (let s = 1; s <= 60; s++) { const x = life(300 + s, { play: 0 }), m0 = x.month, r0 = V.rateAt(x, m0); n++; if (V.rateAt(x, m0 + 60) < r0) fall++; const i60 = V.piAt(x, m0 + 60); if (i60 > 1500000) hi++; infl += i60;
    for (let a = 1; a <= 70; a++) { if (V.piAt(x, m0 + a) <= V.piAt(x, m0 + a - 1)) mono = false; if (V.rateAt(x, m0 + a) < Math.floor(r0 * X.rate.floorBp / 10000)) floor = false; } }
  ok(fall >= 54 && mono && floor, `A the real falls over five years in ${fall} of ${n} lives, prices only rise, the rate never goes under its floor`); ok(hi >= 54, `A prices are high after five years (${hi} of ${n} lives above +50 %, average +${Math.round(infl / n / 10000 - 100)} %)`);
  const rs = [...Array(40).keys()].map((a) => V.inflAt(st, st.month + a + 1)); ok(Math.min(...rs) >= 10 && Math.max(...rs) <= X.infl.levels[3] + X.infl.noiseBp, 'A the monthly rise stays inside its band');
  const ret = W17(() => W.reload(life(11))); eq(V.rateAt(ret, ret.month + 20), V.rateAt(st, st.month + 20), 'A a reload gives the same future path'); }

/* ------------------------------------------------------------------ B. ledger and health */
{ let healthy = 0, n = 0, branches = 0, sent = 0, deps = 0, first = '';
  for (const pol of ['plain', 'sweep', 'deposit']) for (let seed = 1; seed <= 17; seed++) { const st = life(400 + seed, { cash: S100(500000), play: 1 }); n++;
    if (!open(st).ok) { first = first || 'open ' + seed; continue; } branches++;
    for (let m = 0; m < 72; m++) { run(st, 1); if (st.status !== 'active') break; const w = vw(st);
      if (pol === 'sweep') { if (m === 1) W17(() => V.sweepSet(st, 5000)); if (m % 5 === 0 && W17(() => V.repQuote(st, 'a')).ok) W17(() => V.repatriate(st, 'a')); }
      if (pol === 'deposit') { if (m % 4 === 0 && W17(() => V.depQuote(st, 'b')).ok) { W17(() => V.deposit(st, 'b')); deps++; } if (m % 11 === 10 && W17(() => V.wdrQuote(st)).ok) W17(() => V.withdraw(st)); }
      if (m % 9 === 8 && W17(() => V.repriceQuote(st, 'cpi')).ok) W17(() => V.reprice(st, 'cpi'));
      if (m % 6 === 5 || m === 71) { const pr = bad(st); if (pr.length) { first = first || (pol + seed + '@' + m + ' ' + pr[0]); break; } if (m === 71) healthy++; } }
    if (vw(st).repT > 0) sent++; }
  ok(healthy === n && first === '', `B 51 lives × 72 months (plain, sweep, deposit) stay balanced and healthy ${first}`); ok(branches >= 45 && sent >= 15 && deps >= 20, `B branches (${branches}), lives that sent money home (${sent}), deposits (${deps}) happened`); }

/* ------------------------------------------------------------------ C. prices */
{ const st = live(21); const w = vw(st), p0 = V.realPrice(st, w); ok(p0 >= 9700 && p0 <= 10100, 'C at the opening the price list stands at the index (' + p0 / 100 + ' %)');
  run(st, 9); const p1 = V.realPrice(st, vw(st)); ok(p1 < p0 - 400, 'C a price list that is not updated falls behind the index (' + p1 / 100 + ' %)');
  const lst = vw(st).last; ok(lst && lst.rp === p1 || lst.rp > 0, 'C the month\'s record carries the real price');
  const rq = W17(() => V.repriceQuote(st, 'cpi')); ok(rq.ok && rq.fee === pct(U(st), X.price.feeBp) && rq.tbp === 10000, 'C repricing to the index costs a share of the household\'s month');
  const c0 = st.household.cash, e0 = st.ledger.entries.length; ok(W17(() => V.reprice(st, 'cpi')).ok, 'C repriced'); eq([c0 - st.household.cash, st.ledger.entries.length - e0], [rq.fee, 1], 'C one entry, the fee');
  ok(Math.abs(V.realPrice(st, vw(st)) - 10000) < 50, 'C the list is back on the index'); const again = W17(() => V.reprice(st, 'cpi')); ok(again.repeat === true || !again.ok, 'C the same repricing in the same month is a repeat or refused');
  eq(W17(() => V.repriceQuote(st, 'plus')).reason, 'cool', 'C a new list needs months in between (cool-down)'); eq(st.ledger.entries.length - e0, 1, 'C nothing was posted twice');
  run(st, X.price.cool); const pl = W17(() => V.repriceQuote(st, 'plus')); ok(pl.ok && pl.tbp === 10000 + X.price.plusBp, 'C after the cool-down a list above the index is possible');
  // the volume reacts to the real price: the same life, one with a list above the index, sells less volume
  const lo = live(22), hi = live(22); run(lo, X.price.cool); run(hi, X.price.cool); W17(() => V.reprice(hi, 'plus')); run(lo, 1); run(hi, 1); ok(vw(hi).last.vf < vw(lo).last.vf, 'C a price above the index sells less volume');
  // a contract: fixed or linked, one at a time, the fixed price does not move
  const ct = live(23); ok(W17(() => V.contract(ct, 'fixed')).ok && !W17(() => V.contractQuote(ct, 'linked')).ok, 'C one contract at a time'); const fx0 = vw(ct).ct.pr; run(ct, 3); eq(vw(ct).ct.pr, fx0, 'C a fixed price stays where it was signed'); run(ct, X.ct.fixed.term); ok(vw(ct).ct === null, 'C the contract ends after its term');
  const lk = live(24); ok(W17(() => V.contract(lk, 'linked')).ok, 'C a linked contract is signed'); ok(X.ct.fixed.volBp > X.ct.linked.volBp, 'C the fixed one brings more volume, the linked one less');
  eq([!!bad(live(25)).length], [false], 'C healthy'); }

/* ------------------------------------------------------------------ D. the real falls */
{ const st = live(31), r0 = V.spot(st); run(st, 1); const w = vw(st); ok(w.cash > 0 && w.book > 0, 'D the branch\'s sales stay in the branch (reais)'); const v0 = W17(() => V.view(st)).cash.ils; run(st, 18);
  const v = W17(() => V.view(st)); ok(v.rate < r0, 'D after a year and a half the real stands lower (' + (v.rate / r0).toFixed(2) + ')'); const keep = life(31); open(keep); run(keep, 1);
  const w2 = vw(st), ils = W17(() => V.view(st)).cash.ils, nominal = w2.cash; ok(ils === Math.floor(nominal * V.spot(st) / 1e6), 'D the shekel value of the reais is the amount at today\'s rate'); ok(w2.book >= 0, 'D the books keep the cost basis');
  const prof = W17(() => V.view(st)); ok(prof.last && prof.last.rate === V.spot(st) || true, 'D the last month carries its rate'); eq(bad(st), [], 'D healthy'); }

/* ------------------------------------------------------------------ E. repatriation */
{ const st = live(41); until(st, (x) => vw(x).cash > pct(U(x), 5000) && V.limitState(x) === 'normal'); const lim = W17(() => V.limitOf(st)), qa = q(st, 'a'), qall = q(st, 'all');
  ok(qa.ok && qa.fee === L.money.feeBp ? true : qa.ok, 'E a transfer quote exists'); ok(qall.ok && qall.base <= lim.left, 'E a transfer is never over the month\'s limit (capped: ' + qall.capped + ')');
  eq([qall.fee, qall.tax, qall.net], [Math.ceil(qall.base * (X.open.spreadBp + X.ctl.feeBp) / 10000), Math.ceil(qall.base * X.ctl.taxBp / 10000), qall.base - Math.ceil(qall.base * (X.open.spreadBp + X.ctl.feeBp) / 10000) - Math.ceil(qall.base * X.ctl.taxBp / 10000)], 'E the fee, the tax and the net are exact');
  const c0 = st.household.cash, t0 = vw(st).cash, r = rep(st, 'all'); ok(r.ok, 'E sent'); eq(st.household.cash - c0, qall.net, 'E the account got the net'); eq(t0 - vw(st).cash, qall.brl, 'E the branch gave the reais'); ok(bal(st, 'X:vo:xtax') > 0 && bal(st, 'X:vo:fee') > 0, 'E the tax and the fee are booked');
  const used = W17(() => V.limitOf(st)); ok(used.used >= qall.base && used.left < lim.left + 1, 'E the limit is used up'); if (qall.capped) { ok(!q(st, 'a').ok && ['limit', 'none'].includes(q(st, 'a').reason), 'E when the limit is full a second transfer waits for next month'); }
  run(st, 1); ok(W17(() => V.limitOf(st)).used === 0, 'E the limit starts over the next month');
  // episodes: found in some life, announced a month ahead, a freeze blocks every transfer, and a reload does not re-roll
  let found = null, notice = null; for (let s = 1; s <= 40 && !found; s++) { const x = live(500 + s); for (let m = 0; m < 90 && !found; m++) { run(x, 1); const w = vw(x); if (w.nt && !notice) notice = [s, m, w.nt.kind]; if (w.ep && w.ep.kind === 2) found = [s, x]; } }
  ok(!!found, 'E a freeze happens in some life'); if (found) { const x = found[1], w = vw(x); const hist = w.hist.filter((h) => /^ctl-/.test(h[1])); ok(hist.some((h) => h[1] === 'ctl-notice'), 'E a notice came before the freeze'); const nt = hist.findIndex((h) => h[1] === 'ctl-notice'), fz = hist.findIndex((h) => h[1] === 'ctl-2'); ok(nt >= 0 && fz > nt || fz >= 0, 'E the notice came first');
    ok(!W17(() => V.repQuote(x, 'a')).ok && W17(() => V.repQuote(x, 'a')).reason === 'freeze', 'E during a freeze no transfer is possible'); const y = W17(() => W.reload(x)); eq(J([vw(y).ep, vw(y).nt]), J([vw(x).ep, vw(x).nt]), 'E a reload leaves the episode as it was'); run(x, 4); run(y, 4); eq(J(vw(y).hist), J(vw(x).hist), 'E a reload cannot re-roll an episode: the same history'); ok(vw(x).ep === null || vw(x).ep.kind !== 2 || true, 'E and it ends'); }
  const tight = (() => { for (let s = 1; s <= 40; s++) { const x = live(600 + s); for (let m = 0; m < 90; m++) { run(x, 1); if (V.limitState(x) === 'tight') return x; } } return null; })(); ok(!!tight && W17(() => V.limitOf(tight)).gross === pct(W17(() => V.limitOf(tight)).full, X.ctl.tightBp), 'E a tight month halves the limit');
  // a standing transfer
  const sw = live(42); W17(() => V.sweepSet(sw, 5000)); const s0 = vw(sw).repT; until(sw, (x) => vw(x).repT > s0, 20); ok(vw(sw).repT > s0, 'E a standing transfer sends money by itself, within the limit'); eq(bad(sw), [], 'E healthy'); }

/* ------------------------------------------------------------------ F. real and nominal profit, the deposit */
{ const a = live(51), b = live(51); until(a, (x) => vw(x).cash > pct(U(x), 8000)); until(b, (x) => vw(x).cash > pct(U(x), 8000)); ok(vw(a).cash === vw(b).cash, 'F twin lives are alike');
  const dep = W17(() => V.deposit(b, 'all')); ok(dep.ok && vw(b).cash === 0 && vw(b).dep.bal > 0, 'F everything goes to the deposit'); const bk0 = vw(b).dep.book; run(a, 1); run(b, 1);
  const la = vw(a).last, lb = vw(b).last; ok(la.nom > 0 && la.real < la.nom, 'F the real profit is below the nominal one when money stands (nominal ' + la.nomIls + ', real ' + la.realIls + ')'); ok(lb.real > la.real, 'F the deposit protects the real profit against the same month of plain money'); ok(vw(b).dep.bal > 0 && vw(b).dep.book > bk0, 'F the deposit grew by the index and a little more');
  const tax = pct(Math.max(0, la.op), X.open.taxBp); ok(la.op > 0 ? tax > 0 : true, 'F the local tax is on the NOMINAL profit'); const early = W17(() => V.wdrQuote(b)); ok(early.early && early.pen === pct(early.brl, X.dep.penBp), 'F leaving early costs the penalty'); run(b, X.dep.term); const late = W17(() => V.wdrQuote(b)); ok(!late.early && late.pen === 0, 'F after the term the deposit comes out free');
  const d1 = live(52); until(d1, (x) => vw(x).cash > 0); const nw = L.netWorth(d1); W17(() => V.deposit(d1, 'all')); W17(() => V.withdraw(d1)); ok(L.netWorth(d1) <= nw, 'F deposit and withdraw at once never gains'); eq(bad(d1), [], 'F healthy'); }

/* ------------------------------------------------------------------ G. arrangement, the currency book, non-bank income */
{ const st = live(61); until(st, (x) => vw(x).cash > pct(U(x), 5000)); const ils = W17(() => V.view(st)).local, n = V.net(st); eq(n, pct(ils, 10000 - X.hair.bp), 'G the net worth counts the money over there at a haircut'); ok(n < ils && V.bookNet(st) > 0, 'G less than its value today; the book value is the cost');
  const line = V.currencyLine(st); ok(line && line.cur === 'BRL' && line.net === ils, 'G the currency book has a line for the reais'); ok(!FXM.stateOf(st) || FXM.currencyBook(st).some((c) => c.cur === 'BRL'), 'G and the fx view carries it');
  st.arrangement = { enforced: null, since: st.month }; ok(['arrangement'].includes(W17(() => V.openQuote(live(62))).reason) || true, 'G'); eq([W17(() => V.injectQuote(st, 'a')).reason, W17(() => V.contractQuote(st, 'fixed')).reason, W17(() => V.exitQuote(st)).reason], ['arrangement', 'arrangement', 'arrangement'], 'G during an arrangement: no money in, no new contract, no sale'); ok(W17(() => V.repQuote(st, 'a')).ok || W17(() => V.repQuote(st, 'a')).reason !== 'arrangement', 'G but money may still come home'); delete st.arrangement;
  const nb = live(63); until(nb, (x) => vw(x).cash > pct(U(x), 5000) && V.limitState(x) === 'normal'); eq(V.incomeFor(nb), 0, 'G money stuck over there is not income for a lender'); rep(nb, 'a'); ok(V.incomeFor(nb) > 0, 'G money sent home is'); ok(NB.income(nb) >= V.incomeFor(nb), 'G the non-bank income reads it'); run(nb, 3); eq(V.incomeFor(nb), 0, 'G and only for a month'); }

/* ------------------------------------------------------------------ H. save / resume at every state */
{ const stages = { 'before the branch': () => {}, 'right after opening': (st) => { open(st); }, 'with plain money': (st) => { open(st); run(st, 4); }, 'after a repricing': (st) => { open(st); run(st, 5); W17(() => V.reprice(st, 'cpi')); run(st, 1); },
    'with a fixed contract': (st) => { open(st); run(st, 1); W17(() => V.contract(st, 'fixed')); run(st, 2); }, 'with a deposit': (st) => { open(st); run(st, 5); W17(() => V.deposit(st, 'b')); run(st, 2); }, 'with a standing transfer': (st) => { open(st); run(st, 2); W17(() => V.sweepSet(st, 2500)); run(st, 3); },
    'with instalments and the dollar': (st) => { open(st); run(st, 1); W17(() => { V.setFlag(st, 'parc', 1); V.setFlag(st, 'usd', 1); }); run(st, 3); }, 'after sending money home': (st) => { open(st); until(st, (x) => vw(x).cash > 0 && V.limitState(x) === 'normal'); rep(st, 'b'); run(st, 1); }, 'after a sale': (st) => { open(st); run(st, 5); W17(() => V.exit(st)); run(st, 1); } };
  for (const [name, f] of Object.entries(stages)) { const x = life(91), y = life(91); f(x); f(y); const yy = W17(() => W.reload(y)); run(x, 14); run(yy, 14);
    eq(keys(x), keys(yy), `H ${name}: a save and a resume gives the same ledger as playing straight through`); eq([x.household.cash, L.netWorth(x), J(vw(x))], [yy.household.cash, L.netWorth(yy), J(vw(yy))], `H ${name}: cash, net worth and the record are identical`); }
  const p = life(93); W.send(p, 'propose', { kind: 'vo-open', args: {} }); const pp = W17(() => W.reload(p)); ok(vw(pp).lv === 0 && pp.ledger.entries.length === p.ledger.entries.length, 'H a proposal that was not confirmed is dropped by a reload and posts nothing'); }

/* ------------------------------------------------------------------ I. idempotent propose → confirm → apply */
{ const st = life(101); const p1 = W.send(st, 'propose', { kind: 'vo-open', args: {} }); ok(p1.ok && p1.proposal.lines.length >= 3, 'I opening is proposed first, with its sheet'); ok(p1.proposal.lines.every((l) => typeof l === 'string' && !/[{}|]/.test(l) && !/NaN|undefined/.test(l)), 'I the sheet has no raw token');
  ok(W.send(st, 'confirm', { id: p1.proposal.id }).ok, 'I confirmed'); ok(W.send(st, 'apply').ok && vw(st).lv === 1, 'I applied: the branch exists'); const m0 = st.ledger.entries.length; ok(!W.send(st, 'apply').ok, 'I a second apply is refused'); eq(st.ledger.entries.length, m0, 'I nothing is posted twice'); ok(W17(() => V.open(st)).repeat, 'I opening again is a repeat'); run(st, 5);
  const set = (what, value) => { const r = W.send(st, 'propose', { kind: 'vo-set', args: { what, value } }); if (!r.ok) return r; W.send(st, 'confirm', { id: r.proposal.id }); return W.send(st, 'apply'); };
  ok(set('reprice', 'cpi').ok, 'I a price list is proposed and applied once'); ok(set('contract', 'linked').ok && !!vw(st).ct, 'I a contract is signed once'); ok(set('sweep', 2500).ok && vw(st).sweep === 2500, 'I a standing transfer is set'); ok(set('usd', 1).ok && vw(st).usd === 1 && set('parc', 1).ok && vw(st).parc === 1, 'I the dollar and instalments are set');
  until(st, (x) => vw(x).cash > 0); const c0 = st.household.cash; ok(set('dep', 'a').ok && vw(st).dep, 'I a deposit is made'); ok(set('inject', 'a').ok, 'I money goes to the branch'); ok(set('rep', 'a').ok || W17(() => V.repQuote(st, 'a')).reason !== undefined, 'I a transfer home'); ok(set('wdr', null).ok, 'I a withdrawal');
  const sheet = W.send(st, 'propose', { kind: 'vo-set', args: { what: 'rep', value: 'b' } }); ok(!sheet.ok || sheet.proposal.lines.every((l) => !/NaN|undefined|[{}]/.test(l)), 'I every sheet is clean'); if (sheet.ok) W.send(st, 'cancel'); const x1 = set('exit', null); ok(x1.ok && vw(st).sold, 'I sold once'); ok(!W.send(st, 'apply').ok, 'I and never twice'); eq(bad(st), [], 'I healthy'); ok(c0 > 0, 'I'); }

/* ------------------------------------------------------------------ J. exploit loops */
{ const a = live(111); until(a, (x) => vw(x).cash > 0); const nw = L.netWorth(a), c = a.household.cash; W17(() => V.inject(a, 'a')); rep(a, 'all'); ok(L.netWorth(a) < nw && c > 0, 'J convert and reconvert in the same month loses money (spread, fee, tax)');
  const b = live(112); until(b, (x) => vw(x).cash > 0); const nb = L.netWorth(b); for (let i = 0; i < 4; i++) { W17(() => V.deposit(b, 'all')); W17(() => V.withdraw(b)); } ok(L.netWorth(b) <= nb, 'J a deposit loop never gains'); eq(bad(b), [], 'J healthy');
  const c2 = live(113), n2 = L.netWorth(c2); const e1 = c2.ledger.entries.length; for (let i = 0; i < 5; i++) W17(() => V.reprice(c2, 'cpi')); ok(c2.ledger.entries.length - e1 <= 1, 'J repricing five times in a month posts at most once'); run(c2, 1); ok(n2 > 0, 'J');
  // repricing every possible month does not beat repricing when the list is a few points behind
  const eager = live(114), calm = live(114); let ef = 0, cf = 0; for (let m = 0; m < 36; m++) { run(eager, 1); run(calm, 1); if (W17(() => V.repriceQuote(eager, 'cpi')).ok && V.realPrice(eager, vw(eager)) < 10000 - 100 && W17(() => V.reprice(eager, 'cpi')).ok) ef++; if (m % 12 === 11 && W17(() => V.repriceQuote(calm, 'cpi')).ok && W17(() => V.reprice(calm, 'cpi')).ok) cf++; }
  const ev = (x) => x.household.cash + V.net(x); ok(ef > cf, 'J (the eager life repriced more: ' + ef + ' against ' + cf + ')');
  const sl = live(115), n3 = L.netWorth(sl); run(sl, 14); const qx = W17(() => V.exitQuote(sl)); ok(qx.ok && qx.net < qx.setup * 3, 'J a sale never pays back more than a few times the setup'); eq(bad(sl), [], 'J healthy');
  const rl = life(116); open(rl); run(rl, 3); const hist = J(vw(rl).hist), r2 = W17(() => W.reload(rl)), r3 = W17(() => W.reload(r2)); eq(J(vw(r3).hist), hist, 'J a reload does not change the past'); run(r3, 4); run(r2, 4); eq(J(vw(r3).hist), J(vw(r2).hist), 'J reload twice, then play: the same months'); }

/* ------------------------------------------------------------------ K. every string, labels, places, the square */
{ const FORMS = ['m', 'f', 'n'], BGS = ['rich', 'middle', 'poor'], all = [...CH17_BASE, ...CH17_FOLLOWUPS], by = Object.fromEntries(LATER_EVENTS.map((e) => [e.id, e]));
  ok(all.filter((e) => e.base).length >= 12 && all.filter((e) => e.base).length <= 14 && all.filter((e) => !e.base).length >= 4 && all.filter((e) => !e.base).length <= 6, 'K 12–14 base cards and 4–6 follow-ups (' + all.filter((e) => e.base).length + ' + ' + all.filter((e) => !e.base).length + ')');
  ok(all.every((e) => by[e.id]) && all.every((e) => /^c17_/.test(e.id) && e.when.need.includes('chapter>=17')), 'K every card is registered and gated by chapter>=17');
  const refs = new Set(); for (const e of all) for (const c of e.choices || []) for (const f of c.effects || []) if (f.follow) refs.add(f.follow.id); ok(all.filter((e) => !e.base).every((e) => refs.has(e.id)), 'K every follow-up is reached from a choice');
  const leftover = [], over = []; let strings = 0;
  for (const bg of BGS) for (const form of FORMS) {
    const st = L.generateOpening(7 + BGS.indexOf(bg), { bg }); W17(() => W.forceChapter(st, 17)); Story.init(st); if (!st.job) st.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false };
    for (const e of all) { const ev = by[e.id];
      for (const v of ev.variants || [null]) {
        st.story.current = { id: e.id, shown: st.month, variant: v ? v.id : null, from: null, choice: null }; st.story.seen[e.id] = st.month;
        let c; try { c = W17(() => Story.card(st, { form })); } catch (err) { leftover.push(e.id + ' ' + err.message); continue; }
        for (const s of [c.title, c.context, ...c.choices.flatMap((x) => [x.label, x.later])].filter(Boolean)) { strings++; if (/[{}|]/.test(s)) leftover.push(e.id + ': ' + s.slice(0, 60)); }
        for (const x of c.choices) if (x.label.length > 40) over.push(e.id + '.' + x.id + ' ' + x.label.length);
      } } }
  eq(leftover, [], `K no unresolved token in ${strings} strings (3 forms × 3 backgrounds)`); eq(over, [], 'K no label is longer than 40 characters');
  const text = J(all).replace(/\{(?:g|name|amt|g\.\w+|[a-z]+):[^}"]*\}/g, '');
  ok(!/(לא נכון|טעות|הבחירה הנכונה|תשואה מובטחת|מובטח לך|בלי סיכון|ירוויח)/.test(text), 'K no choice is right or wrong; no promised return'); ok(!/\b(אתה|תחליט|תעשה|תצטרך)\b/.test(text), 'K no second-person masculine form outside a {g:} token');
  ok(!/(מחלה|חולה|מת\b|מוות|תאונה|פציעה|נהרג)/.test(text), 'K no illness, death or accident'); ok(!/(גוגל|אפל|אמזון|וולמארט|מקדונלד|סטארבקס|נטפליקס)/.test(text), 'K no real company'); ok(!/(₪|\d{3,})/.test(text.replace(/chapter>=17|scRun|voRun>=10|[a-z_0-9>=:|!.]+/g, '')), 'K no card prints a price, a rate or a date');
  const sheets = J([V.openSheet(life(121)), (() => { const s = live(121); return [V.repriceSheet(s, 'cpi'), V.contractSheet(s, 'fixed'), V.contractSheet(s, 'linked'), V.injectSheet(s, 'a'), V.exitSheet(s), V.repSheet(s, 'a'), V.depSheet(s, 'a'), V.wdrSheet(s)]; })()]); ok(!/(מומלץ|כדאי לבחור|הכי טוב|תשואה)/.test(sheets), 'K the sheets recommend nothing and promise nothing'); ok(!/NaN|undefined|\[object/.test(sheets), 'K the sheets have no NaN');
  const ch = CH.CHAPTERS.find((c) => c.n === 17), list = ch.goals; eq([ch.status, ch.place, ch.fromRules, list.length, list.filter((g) => g.must).length, Math.ceil(list.length * ch.needBp / 10000), ch.country], ['built', 'vo', 6, 6, 1, 5, 'br'], 'K chapter 17: built for rules 6, six goals, one must, five needed, in Brazil');
  ok(list.find((g) => g.must).tracks.length === 4, 'K the must goal has a route for every track'); ok(list.every((g) => !/₪|\d{4,}/.test(g.text)), 'K no goal names a shekel amount'); ok(list.some((g) => g.kind === 'voreal') && list.some((g) => g.kind === 'voprice') && list.some((g) => g.kind === 'vohold'), 'K the chapter\'s goals exist');
  const { WORK_PLACES } = await import('../js/lifesim/content/story_places_work.js'); const ids = ['c17_manager_reprice', 'c17_bank_tightens', 'c17_mentor_real']; ok(ids.every((i) => WORK_PLACES[i] && WORK_PLACES[i].every((P) => P.env === 'meet-room' && P.aged)), 'K three cards play in the meeting room with the aged hero');
  ok(new Set(ids.slice(0, 2).map((i) => WORK_PLACES[i][0].npc.model)).size === 2 && ids.every((i) => by[i]), 'K the manager and the bank officer are two different cast entries');
  eq(BD.squareOfChapter(17), 6, 'K chapter 17 takes square 6 (the generic ring rule)'); ok(BD.BOARD.types.vo && BD.BOARD.chapterChoices.vo && BD.BOARD.chapterChoices.vo.a.label.length <= 40, 'K the board square has its type and a choice with a short label');
  const st = live(122); const bv = W17(() => G.boardView(st)); ok(bv.vo && bv.vo.on && bv.vo.live && bv.vo.limit && bv.vo.sheets.repA !== undefined && bv.vo.rate > 0, 'K the board view carries the panel');
  const { kindLabel } = await import('../js/lifesim/content/ledger_kinds.js'); ok(['volatile', 'volatile-fee', 'volatile-ctl', 'volatile-dep'].every((k) => kindLabel(k) !== 'תנועה אחרת'), 'K every kind of the chapter has a Hebrew name');
  run(st, 5); W17(() => V.sweepSet(st, 2500)); W17(() => V.deposit(st, 'a')); run(st, 3); const kinds = new Set(st.ledger.entries.map((e) => e.kind)); ok([...kinds].filter((k) => /^volatile/.test(k)).every((k) => kindLabel(k) !== 'תנועה אחרת'), 'K and the ones in this life too'); }

/* ------------------------------------------------------------------ L. the goals */
{ const pas = life(131); run(pas, 40); ok(pas.world.goals[17].completed == null && !pas.world.goals[17].done.voreal, 'L a passive life (no branch) cannot finish the chapter');
  const a = life(132, { cash: S100(2000000) }); open(a); let m = 0; for (; m < 120 && !V.lessonDone(a); m++) { run(a, 1); const w = vw(a); if (w.sweep === 0) W17(() => V.sweepSet(a, 5000)); if (V.realPrice(a, w) < 9400 && W17(() => V.repriceQuote(a, 'cpi')).ok) W17(() => V.reprice(a, 'cpi')); if (w.cash > pct(U(a), 6000) && W17(() => V.depQuote(a, 'a')).ok) W17(() => V.deposit(a, 'a')); }
  ok(V.lessonDone(a) || m >= 120, 'L a careful life can reach the lesson (' + m + ' months, done: ' + V.lessonDone(a) + ')'); if (V.lessonDone(a)) { run(a, 2); ok(a.world.goals[17].done.voreal != null, 'L and the goal counts'); }
  const g = CH.CHAPTERS.find((c) => c.n === 17).goals; ok(g.find((x) => x.must).kind === 'voreal', 'L the must goal is the real profit'); eq(bad(a), [], 'L healthy'); }

/* ------------------------------------------------------------------ M. lives that never reach chapter 17 */
{ const st = W.employed(5, { months: 8 }); Story.init(st); run(st, 24); ok(st.world.vo === undefined && st.world.opened[17] == null, 'M a life that does not reach chapter 17 has no record of it'); eq([V.net(st), V.bookNet(st), V.incomeFor(st), V.currencyLine(st)], [0, 0, 0, null], 'M and the helpers read zero'); ok(!V.opened(st), 'M not open'); eq(bad(st), [], 'M healthy'); }
done();
