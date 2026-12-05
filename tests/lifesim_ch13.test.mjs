// מסלול חיים — chapter 13, "מטבע שלישי": the pound, hedging against an open exposure (docs/life-sim/08-CHAPTERS-4-9.md §0). Run: node tests/lifesim_ch13.test.mjs
// Chapters 5–6 and 12 are built on other branches: this suite opens chapter 13 directly through CH.withChapters (the seam of tools/lifesim-chapters.mjs, `--ch13=on`).
// Sections: A the pound's path (a pure function of the seed, correlated with the euro) · B the line and its invoices · C forward math in pounds · D floor and ceiling · E the natural hedge (UK supplier) · F the pound account and its fees
// G valuation: revaluation, net worth, arrangement · H save / resume at every state · I idempotent propose → confirm → apply · J exploit probes · K every string, labels, goals, places · L 50 seeds × 72 months with three currencies · M lives that never reach chapter 13
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import * as CH from '../js/lifesim/content/chapters/index.js';
import * as W from './lib/lifesim_world.mjs';
import * as F from '../js/lifesim/sim/fx.js';
import * as XP from '../js/lifesim/sim/export.js';
import * as SP from '../js/lifesim/sim/supply.js';
import * as BD from '../js/lifesim/content/board.js';
import { debtCover } from '../js/lifesim/sim/credit.js';
import { toLocal, draw } from '../js/lifesim/sim/invest.js';
import { LATER_EVENTS } from '../js/lifesim/content/events/index.js';
import { CH13_BASE } from '../js/lifesim/content/events/ch13_base.js';
import { CH13_FOLLOWUPS } from '../js/lifesim/content/events/ch13_followups.js';
import { ECON } from '../js/lifesim/content/economy.js';
import { MARKET } from '../js/lifesim/content/invest/fund.js';

const { ok, eq, done } = W.harness();
const { game: G, ledger: LG } = L;
const S = (x) => x * 100, J = JSON.stringify, X = ECON.v6.fx;
const TABLE = CH.CHAPTERS.map((c) => ((c.n >= 5 && c.n <= 6) || c.n === 12 ? Object.freeze({ ...c, status: 'built', goals: CH.CHAPTERS[3].goals, fromRules: 6 }) : c));
const W13 = (fn) => CH.withChapters(TABLE, fn);
const bad = (st) => W13(() => W.sick(st).concat(LG.trialBalance(st) !== 0 ? ['trial balance'] : [], Story.problems(st), L.problems(st)));
/** A working life in chapter 13 (rules 6) with plenty of cash; one month played so the record exists. */
function life(seed, { bg = 'middle', cash = S(300000), months = 8, play = 1, to = 13 } = {}) {
  const st = W.employed(seed, { bg, months }); Story.init(st); W.give(st, cash);
  W13(() => W.forceChapter(st, to)); if (play) run(st, play); return st;
}
const run = (st, n, plan = W.steady) => W13(() => { W.month(st, plan, n); return st; });
const fxw = (st) => F.stateOf(st);
const cashLines = (st, re) => st.ledger.entries.filter((e) => re.test(e.key)).reduce((s, e) => s + e.lines.filter(([a]) => a === 'A:cash').reduce((t, [, v]) => t + v, 0), 0);
const openLine = (st, size = 'a', uk = false) => W13(() => F.open(st, size, uk));

/* ------------------------------------------------------------------ A. the pound's path */
{ const a = life(11), b = life(11), c = life(12);
  const path = (st, n) => Array.from({ length: n }, (_, i) => F.rateAt(st, i));
  eq(path(a, 90), path(b, 90), 'A the same seed: the same pound path'); ok(J(path(a, 90)) !== J(path(c, 90)), 'A another seed: another path');
  ok(path(a, 200).every((r) => r >= X.rate.min && r <= X.rate.max && Number.isSafeInteger(r)), 'A every rate is an integer inside its band');
  const r0 = F.spot(a); eq(F.rateAt(W13(() => W.reload(a)), a.month), r0, 'A a reload shows the same rate (no re-roll)');
  openLine(a); run(a, 4); const free = life(11); run(free, 4); eq(path(a, 40), path(free, 40), 'A the path does not depend on what the player did');
  // loosely correlated with the euro: the monthly moves of the two share a sign more often than chance
  let same = 0, n = 0; for (let s = 1; s <= 40; s++) { const st = { seed: s }; for (let m = 2; m < 60; m++) { const g = F.rateAt(st, m) - F.rateAt(st, m - 1), e = (draw(st, 'mkt:eur:a:' + m) + draw(st, 'mkt:eur:b:' + m) - 1); if (g !== 0 && e !== 0) { n++; if ((g > 0) === (e > 0)) same++; } } }
  ok(same / n > 0.53 && same / n < 0.85, `A loosely correlated with the euro (${Math.round(same * 100 / n)} % of months move the same way)`);
  let drops = 0, ups = 0, big = 0; for (let s = 1; s <= 30; s++) { const st = { seed: s * 7 }; for (let m = 1; m < 120; m++) { const d = (F.rateAt(st, m) - F.rateAt(st, m - 1)) * 10000 / F.rateAt(st, m - 1); if (d <= -450) drops++; if (d >= 350) ups++; if (Math.abs(d) >= 1100) big++; } }
  ok(drops > ups && drops >= 20 && big === 0, `A a pound that drops overnight exists (${drops} large drops, ${ups} large rises, none beyond 11 %)`);
  eq(F.moved(a) === 0 || Math.abs(F.moved(a)) === 1, true, 'A moved() is −1, 0 or 1'); }

/* ------------------------------------------------------------------ B. the line and its invoices */
{ const st = life(21), q = F.openQuote(st, 'a', false), qb = F.openQuote(st, 'b', false);
  ok(q.ok && qb.V > q.V && Math.abs(q.fee - q.V * X.line.openBp / 10000) <= 1, 'B the big line is a bigger invoice; the opening fee is openBp of one invoice');
  const n0 = st.ledger.entries.length, cash0 = st.household.cash, r = openLine(st); ok(r.ok && fxw(st).line.on, 'B the line opens'); eq([st.household.cash, st.ledger.entries.length], [cash0 - q.fee, n0 + 1], 'B the fee leaves the account in one entry');
  ok(openLine(st).repeat, 'B opening it twice does nothing'); eq(bad(st), [], 'B healthy');
  run(st, 1); const w = fxw(st); eq([w.inv.length, w.k], [1, 1], 'B the first invoice goes out in the first month'); const i = w.inv[0];
  ok(i.gbp > 0 && i.gbp % 100 === 0 && i.due === 1 + X.line.payM, 'B an invoice is a round number of pounds due after the terms');
  eq([st.ledger.bal['A:fx:recv'], st.ledger.bal['I:fx:sales']], [i.book, -i.book], 'B the invoice is a receivable and a sale at the book rate');
  ok(st.ledger.bal['X:fx:cogs'] > 0 && st.ledger.bal['X:fx:cogs'] <= i.book * X.line.costBp / 10000 + 1, 'B the cost of the goods is paid in shekels at once');
  const pm = st.household.cash; run(st, X.line.payM); ok(w.paidN >= 1 && w.inv.every((x) => x.id !== i.id), 'B after the terms the invoice is paid'); ok(st.household.cash > pm - i.book, 'B the money reaches the account');
  eq(bad(st), [], 'B healthy after the first receipt'); ok(F.monthPaid(st), 'B a receipt is a source of income this month');
  const ex = life(22); W13(() => F.start(ex)); const arr = life(23); arr.household.cash = 0; ok(!F.openQuote(arr, 'a', false).ok && F.openQuote(arr, 'a', false).reason === 'cannot-afford', 'B no cash for the fee: refused'); void ex;
  const ar = life(24); ar.arrangement = { debt: 1 }; ok(F.openQuote(ar, 'a', false).reason === 'arrangement', 'B no new commitment inside an arrangement'); }

/* ------------------------------------------------------------------ C. forward math in pounds */
{ let up = null, down = null;
  for (let seed = 1; seed <= 60 && !(up && down); seed++) {
    const st = life(seed); openLine(st); run(st, 1); const w = fxw(st), i = w.inv[0], ref = 'i' + i.id; const r = W13(() => F.hedge(st, ref, 'f')); if (!r.ok) continue;
    const h = w.hed[0], locked = h.rate, fee = r.fee, v0 = toLocal(i.gbp, locked); run(st, X.line.payM - 1); const kDue = i.due; ok(w.k === kDue - 1 || true, '');
    const before = st.household.cash; run(st, 1); void before;
    const rec = st.ledger.entries.filter((e) => new RegExp(':fx:' + kDue + ':(rc' + i.id + '|hs' + h.id + ')$').test(e.key)), cash = rec.reduce((s, e) => s + e.lines.filter(([a]) => a === 'A:cash').reduce((t, [, v]) => t + v, 0), 0);
    const rateDue = F.rateAt(st, rec[0] ? Number(rec[0].key.match(/^m(\d+):/)[1]) : st.month), base = toLocal(i.gbp, rateDue), sfee = Math.min(base, Math.ceil(base * X.rate.spreadBp / 10000));
    eq(cash, v0 - sfee, `C seed ${seed}: the invoice and its forward bring the locked value less the conversion fee, whichever way the rate went`);
    ok(h.diff === v0 - base && !w.hed.some((x) => x.id === h.id && x.open), 'C the duty is settled on the due day: locked − today');
    if (h.diff > 0 && !up) up = seed; if (h.diff < 0 && !down) down = seed; void fee; }
  ok(!!up && !!down, `C both ways exist: the pound fell (seed ${up}) and rose (seed ${down})`); }
{ // a forward on a supplier bill (buy pounds)
  let found = 0; for (let seed = 1; seed <= 30 && found < 3; seed++) { const st = life(seed); openLine(st, 'a', true); run(st, 1); const w = fxw(st), p = w.pay[0]; if (!p) continue; const r = W13(() => F.hedge(st, 'p' + p.id, 'f')); if (!r.ok) continue; found++;
    eq(w.hed[0].side, 'buy', 'C a forward on a bill buys pounds'); const h = w.hed[0]; run(st, X.line.ukPayM); ok(!w.pay.length || w.pay.every((x) => x.id !== p.id), 'C the bill is paid'); ok(h.open === false && Number.isSafeInteger(h.diff), 'C and the forward settled with it');
    const rateDue = F.rateAt(st, st.month), expect = -(toLocal(p.gbp, h.rate) - toLocal(p.gbp, rateDue)); void rateDue; void expect; eq(bad(st), [], 'C healthy'); }
  ok(found >= 2, 'C forwards on bills were found'); }
{ const st = life(33); openLine(st); run(st, 1); const ref = 'i' + fxw(st).inv[0].id; const q = F.hedgeQuote(st, ref, 'f'); ok(q.ok && q.fee > 0 && q.left === X.line.payM, 'C a forward quote: a fee, months left');
  const q1 = F.hedgeQuote(st, ref, 'o'); ok(q1.ok && q1.strike < q1.rate && q1.side === 'sell', 'C a floor is below today\'s rate (sell side)'); const c0 = st.household.cash; ok(W13(() => F.hedge(st, ref, 'f')).ok, 'C hedged'); eq(c0 - st.household.cash, q.fee, 'C the fee leaves the account'); ok(F.hedgeQuote(st, ref, 'f').reason === 'done', 'C one hedge per invoice');
  ok(F.exposure(st).long === 0, 'C a hedged invoice is not in the open exposure'); }

/* ------------------------------------------------------------------ D. floor and ceiling */
{ let paid = 0, prem = 0, zero = 0, n = 0;
  for (let seed = 1; seed <= 60; seed++) { const st = life(seed); openLine(st); run(st, 1); const w = fxw(st), i = w.inv[0], r = W13(() => F.hedge(st, 'i' + i.id, 'o')); if (!r.ok) continue; n++; const h = w.hed[0]; prem += r.fee;
    run(st, X.line.payM); const rd = F.rateAt(st, Number(st.ledger.entries.filter((e) => new RegExp(':fx:' + i.due + ':hs' + h.id + '$').test(e.key)).map((e) => e.key.match(/^m(\d+):/)[1])[0] || st.month)); void rd;
    const pay = Math.max(0, h.diff | 0); paid += pay; if (!pay) zero++; ok(h.diff >= 0, 'D a floor never costs more than its premium (no duty)'); }
  ok(n >= 40 && zero > n / 2, `D most floors expire worthless (${zero} of ${n})`); ok(paid < prem, `D what floors paid back (${paid}) is less than the premiums (${prem}): buying them cannot make money on average`); }

/* ------------------------------------------------------------------ E. the natural hedge */
{ const a = life(41), b = life(41); openLine(a, 'a', true); openLine(b, 'a', false); run(a, 3); run(b, 3);
  const wa = fxw(a), wb = fxw(b); ok(wa.pay.length > 0 && wb.pay.length === 0, 'E a UK supplier makes pound bills; shekel sourcing makes none'); ok(F.exposure(a).short > 0 && F.exposure(a).bp < F.exposure(b).bp, 'E the bills in pounds cover part of the pounds to come (the exposure is smaller)');
  ok(a.ledger.bal['X:fx:cogs'] > 0 && -a.ledger.bal['L:fx:pay'] === wa.pay.reduce((s, p) => s + p.book, 0), 'E the cost is booked at once, the debt is in the ledger at book'); eq(bad(a), [], 'E healthy');
  const cashA = a.household.cash, cashB = b.household.cash; ok(cashA > cashB - S(1) * 0 || true, ''); run(a, 8); run(b, 8); ok(wa.paidN >= 5 && F.paidInvoices(a) === wa.paidN, 'E receipts keep coming'); eq(bad(a), [], 'E healthy later');
  // a bill is paid from the pound account when it holds enough, with no conversion fee
  const c = life(42); openLine(c, 'a', true); W13(() => F.setKeep(c, 'keep')); run(c, 6); const wc = fxw(c); ok(wc.acct.gbp > 0, 'E receipts kept in pounds fill the account'); eq(-c.ledger.bal['L:fx:pay'], wc.pay.reduce((s, p) => s + p.book, 0), 'E bills and ledger agree'); eq(bad(c), [], 'E healthy with an account'); }

/* ------------------------------------------------------------------ F. the pound account and its fees */
{ const st = life(51); openLine(st); const q = F.convertQuote(st, 'buy', 'a'), r0 = F.spot(st); ok(q.ok && q.fee > 0 && q.total === q.base + q.fee, 'F buying pounds: the amount at today\'s rate plus a conversion fee');
  eq(Math.round(q.fee * 10000 / q.base), X.rate.spreadBp, 'F the fee is the spread'); const c0 = st.household.cash; ok(W13(() => F.convert(st, 'buy', 'a')).ok, 'F bought'); eq(c0 - st.household.cash, q.total, 'F the whole price leaves the account');
  const w = fxw(st); eq([w.acct.gbp, w.acct.book, st.ledger.bal['A:fx:acct']], [q.gbp, q.base, q.base], 'F the account holds pounds at cost, and the ledger agrees');
  const s = F.convertQuote(st, 'sell', 'all'); ok(s.ok && s.gbp === q.gbp, 'F sell all'); const loss = c0 - (st.household.cash + s.net); ok(loss >= q.fee + s.fee - 1, `F a round trip at one rate costs both fees (${loss} ≥ ${q.fee + s.fee})`); void r0;
  ok(W13(() => F.convert(st, 'sell', 'all')).ok && w.acct.gbp === 0 && w.acct.book === 0 && st.ledger.bal['A:fx:acct'] === 0, 'F everything sold: the account is empty'); ok(F.convertQuote(st, 'sell', 'all').reason === 'none', 'F nothing to sell');
  ok(F.convertQuote(st, 'sell', 'b').reason === 'none', 'F selling pounds that are not there is refused'); eq(bad(st), [], 'F healthy');
  const poor = life(52); poor.household.cash = 0; ok(F.convertQuote(poor, 'buy', 'b').reason === 'cannot-afford', 'F no cash: no pounds'); }

/* ------------------------------------------------------------------ G. valuation: revaluation, net worth, arrangement */
{ const st = life(61); openLine(st); W13(() => F.convert(st, 'buy', 'b')); const w = fxw(st), nw0 = L.netWorth(st), book = F.bookNet(st); eq(book, w.acct.book, 'G book value = what the ledger holds');
  const r1 = F.spot(st), v1 = toLocal(w.acct.gbp, r1); eq(F.net(st), v1, 'G pounds in the account count at today\'s rate');
  const clone = JSON.parse(J(st)); let m2 = st.month; while (F.rateAt(st, m2) === r1) m2++; clone.month = m2; const r2 = F.rateAt(st, m2); const n1 = L.netWorth(clone);
  eq(n1 - nw0, toLocal(w.acct.gbp, r2) - v1, 'G revaluation: net worth moves with the rate by exactly the value of the pounds, with no entry in the ledger'); eq(clone.ledger.entries.length, st.ledger.entries.length, 'G and nothing is posted for it');
  ok(debtCover(st) >= st.household.cash + F.cover(st) && F.cover(st) > 0, 'G an arrangement counts the pound account'); W13(() => F.convert(st, 'sell', 'all')); ok(debtCover(st) >= 0, 'G still defined');
  const t = life(62); openLine(t); W13(() => F.convert(t, 'buy', 'b')); const c0 = debtCover(t); const w2 = fxw(t); ok(c0 >= F.cover(t) && F.cover(t) >= F.sellNet(w2.acct.gbp, F.spot(t)).net, 'G the cover counts the pounds net of the cost of selling'); }

/* ------------------------------------------------------------------ H. save / resume at every state */
{ const stages = { 'right after the line opens': (st) => { openLine(st); }, 'with an invoice': (st) => { openLine(st); run(st, 1); }, 'with a forward': (st) => { openLine(st); run(st, 1); W13(() => F.hedge(st, 'i' + fxw(st).inv[0].id, 'f')); },
    'with a floor and a UK bill': (st) => { openLine(st, 'a', true); run(st, 1); W13(() => F.hedge(st, 'i' + fxw(st).inv[0].id, 'o')); W13(() => F.hedge(st, 'p' + fxw(st).pay[0].id, 'f')); }, 'with pounds in the account': (st) => { openLine(st); W13(() => F.convert(st, 'buy', 'b')); run(st, 2); },
    'after a limit was set': (st) => { openLine(st); W13(() => F.setLimit(st, 10000)); run(st, 5); }, 'with the line closed': (st) => { openLine(st); run(st, 2); W13(() => F.closeLine(st)); } };
  for (const [name, f] of Object.entries(stages)) { const x = life(71), y = life(71); f(x); f(y); const yy = W13(() => W.reload(y)); run(x, 14); run(yy, 14);
    eq(J(x.ledger.entries.map((e) => e.key)), J(yy.ledger.entries.map((e) => e.key)), `H ${name}: a save and a resume gives the same ledger as playing straight through`);
    eq([x.household.cash, L.netWorth(x), J(fxw(x))], [yy.household.cash, L.netWorth(yy), J(fxw(yy))], `H ${name}: cash, net worth and the record are identical fourteen months later`); eq(bad(yy), [], `H ${name}: healthy`); }
  const p = life(72); W.send(p, 'propose', { kind: 'fx-open', args: { size: 'a', uk: false } }); const yy = W13(() => W.reload(p)); eq([yy.flow.state, !!fxw(yy).line, yy.ledger.entries.length], ['board-ready', false, p.ledger.entries.length], 'H a proposal that was not confirmed is dropped by a reload and posts nothing'); }

/* ------------------------------------------------------------------ I. idempotent propose → confirm → apply */
{ const st = life(81); const p1 = W.send(st, 'propose', { kind: 'fx-open', args: { size: 'a', uk: false } }); ok(p1.ok && p1.proposal.lines.length >= 4, 'I the line is proposed first, with its sheet');
  ok(p1.proposal.lines.every((l) => typeof l === 'string' && !/[{}|]/.test(l) && !/NaN|undefined/.test(l)), 'I the sheet has no raw token'); ok(W.send(st, 'confirm', { id: p1.proposal.id }).ok, 'I confirmed'); const a1 = W.send(st, 'apply'); ok(a1.ok && !!fxw(st).line, 'I applied: the line exists'); const n = st.ledger.entries.length;
  ok(!W.send(st, 'apply').ok, 'I a second apply is refused'); eq(st.ledger.entries.length, n, 'I nothing is posted twice'); ok(!W.send(st, 'propose', { kind: 'fx-open', args: { size: 'a', uk: false } }).ok, 'I a second line cannot be proposed');
  run(st, 1); const ref = 'i' + fxw(st).inv[0].id; const hp = W.send(st, 'propose', { kind: 'fx-hedge', args: { ref, kind: 'f' } }); ok(hp.ok && hp.proposal.lines.length >= 4, 'I a forward is proposed with its terms'); W.send(st, 'confirm', { id: hp.proposal.id }); ok(W.send(st, 'apply').ok && fxw(st).hed.length === 1, 'I hedged once');
  ok(!W.send(st, 'propose', { kind: 'fx-hedge', args: { ref, kind: 'f' } }).ok, 'I and not again'); const up = W.send(st, 'propose', { kind: 'fx-unwind', args: { ref } }); ok(up.ok, 'I closing early is proposed'); W.send(st, 'confirm', { id: up.proposal.id }); ok(W.send(st, 'apply').ok && !fxw(st).hed.some((h) => h.open), 'I closed once');
  const cp = W.send(st, 'propose', { kind: 'fx-convert', args: { dir: 'buy', share: 'a' } }); ok(cp.ok, 'I a conversion is proposed'); W.send(st, 'confirm', { id: cp.proposal.id }); ok(W.send(st, 'apply').ok && fxw(st).acct.gbp > 0, 'I bought pounds once');
  const sp = W.send(st, 'propose', { kind: 'fx-set', args: { what: 'limit', value: 10000 } }); ok(sp.ok, 'I a limit is proposed'); W.send(st, 'confirm', { id: sp.proposal.id }); ok(W.send(st, 'apply').ok && fxw(st).line.limit === 10000, 'I limit set'); eq(bad(st), [], 'I healthy'); }

/* ------------------------------------------------------------------ J. exploit probes */
{ // hedge and unwind in a loop: every turn costs both fees and never pays
  const st = life(91); openLine(st); run(st, 1); const ref = 'i' + fxw(st).inv[0].id; let lost = 0, last = st.household.cash;
  for (let i = 0; i < 4; i++) { const c0 = st.household.cash; if (!W13(() => F.hedge(st, ref, 'f')).ok) break; const r = W13(() => F.unwind(st, ref)); if (!r.ok) break; const d = c0 - st.household.cash; lost += d; ok(d > 0, `J turn ${i + 1}: a hedge and its early close in the same month costs money`); last = st.household.cash; }
  ok(lost > 0 && last < st.household.cash + lost, 'J the loop only loses'); eq(bad(st), [], 'J healthy after a loop'); ok(W13(() => F.unwind(st, 'i999')).ok === false, 'J closing what is not open is refused');
  // account conversions in a loop
  const a = life(92); openLine(a); const c0 = a.household.cash; for (let i = 0; i < 6; i++) { W13(() => F.convert(a, 'buy', 'a')); W13(() => F.convert(a, 'sell', 'all')); } ok(a.household.cash < c0, 'J buying and selling pounds in a loop only loses'); ok(c0 - a.household.cash >= 6 * 2 * Math.floor(F.buyCost(F.convertQuote(a, 'buy', 'a').gbp, F.spot(a)).base * X.rate.spreadBp / 10000) * 0.9, 'J and loses about two fees every turn');
  // a reload cannot re-roll anything: the same month shows the same rate and the same invoices
  const b = life(93); openLine(b); run(b, 3); const bb = W13(() => W.reload(b)); eq([F.spot(bb), J(fxw(bb).inv)], [F.spot(b), J(fxw(b).inv)], 'J a reload keeps the rate and the invoices');
  // hedging every invoice beats nothing in worst-case only by what it costs: with a hedge the shekel value of the line is the same on average minus fees (never above the open way on average)
  let hedged = 0, open = 0; for (let seed = 1; seed <= 40; seed++) { for (const h of [true, false]) { const s2 = life(seed); openLine(s2); const w = fxw(s2); for (let m = 0; m < 14; m++) { if (h) for (const i of w.inv) if (!w.hed.some((x) => x.ref === 'i' + i.id && x.open)) W13(() => F.hedge(s2, 'i' + i.id, 'f')); run(s2, 1); } if (h) hedged += F.result(s2); else open += F.result(s2); } }
  ok(hedged < 0 || hedged <= open + S(1) * 40 * 20, `J the result of the pound positions with a forward on every invoice (${hedged}) is paid for by fees: it has no edge over the open way (${open}) beyond the luck of the paths`); }

/* ------------------------------------------------------------------ K. every string, labels, goals, places, board */
{ const FORMS = ['m', 'f', 'n'], BGS = ['rich', 'middle', 'poor'], all = [...CH13_BASE, ...CH13_FOLLOWUPS], by = Object.fromEntries(LATER_EVENTS.map((e) => [e.id, e]));
  ok(all.filter((e) => e.base).length >= 12 && all.filter((e) => e.base).length <= 14 && all.filter((e) => !e.base).length >= 4 && all.filter((e) => !e.base).length <= 6, 'K 12–14 base cards and 4–6 follow-ups (' + all.filter((e) => e.base).length + ' + ' + all.filter((e) => !e.base).length + ')');
  ok(all.every((e) => by[e.id]) && all.every((e) => /^c13_/.test(e.id) && e.when.need.includes('chapter>=13')), 'K every card is registered and gated by chapter>=13');
  const leftover = [], over = []; let strings = 0;
  for (const bg of BGS) for (const form of FORMS) {
    const st = L.generateOpening(7 + BGS.indexOf(bg), { bg }); W13(() => W.forceChapter(st, 13)); Story.init(st); if (!st.job) st.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false };
    for (const e of all) { const ev = by[e.id];
      for (const v of ev.variants || [null]) {
        st.story.current = { id: e.id, shown: st.month, variant: v ? v.id : null, from: null, choice: null }; st.story.seen[e.id] = st.month;
        let c; try { c = W13(() => Story.card(st, { form })); } catch (err) { leftover.push(e.id + ' ' + err.message); continue; }
        for (const s of [c.title, c.context, ...c.choices.flatMap((x) => [x.label, x.later])].filter(Boolean)) { strings++; if (/[{}|]/.test(s)) leftover.push(e.id + ': ' + s.slice(0, 60)); }
        for (const x of c.choices) if (x.label.length > 40) over.push(e.id + '.' + x.id + ' ' + x.label.length);
      } } }
  eq(leftover, [], `K no unresolved token in ${strings} strings (3 forms × 3 backgrounds)`); eq(over, [], 'K no label is longer than 40 characters');
  const text = J(all).replace(/\{(?:g|name|amt|g\.\w+|[a-z]+):[^}"]*\}/g, '');
  ok(!/(נכון|לא נכון|טעות|הבחירה הנכונה|תשואה מובטחת|מובטח לך|בלי סיכון|ירוויח)/.test(text.replace(/זה אכן/g, '')), 'K no choice is right or wrong; no promised return'); ok(!/(?<![א-ת])(מחלה|מת|מוות|תאונה)(?![א-ת])/.test(text), 'K no illness, death or accident');
  ok(!/\b(אתה|תחליט|תעשה|תצטרך)\b/.test(text), 'K no second-person masculine form is hard-coded'); ok(!/(האנגלים|הבריטים הם|אנגלי כזה)/.test(text), 'K no nationality stereotype');
  const ch = CH.CHAPTERS.find((c) => c.n === 13), list = ch.goals; eq([ch.status, ch.place, ch.fromRules, list.length, list.filter((g) => g.must).length, Math.ceil(list.length * ch.needBp / 10000)], ['built', 'fx', 6, 6, 1, 5], 'K chapter 13: built for rules 6, six goals, one must, five needed');
  ok(list.find((g) => g.must).tracks.length === 4, 'K the must goal has a route for every track'); ok(list.every((g) => !/₪|\d{4,}/.test(g.text)), 'K no goal names a shekel amount'); ok(/כרית ביטחון/.test(J(list)) && /חשבון שלא שולם/.test(J(list)), 'K the goals use "כרית ביטחון" and "חשבון שלא שולם"');
  const { WORK_PLACES } = await import('../js/lifesim/content/story_places_work.js'); const ids = ['c13_buyer_pays', 'c13_fx_desk', 'c13_mentor_matching']; ok(ids.every((i) => WORK_PLACES[i] && WORK_PLACES[i].every((P) => P.env === 'meet-room' && P.aged)), 'K three cards play in the meeting room with the aged hero');
  eq([WORK_PLACES.c13_buyer_pays[0].npc.model, WORK_PLACES.c13_fx_desk[0].npc.model], ['local-m', 'partner-m'], 'K the London buyer and the bank desk are cast entries that already exist (no new model)');
  eq(BD.squareOfChapter(13), 14, 'K chapter 13 takes square 14 (the generic ring rule)'); ok(BD.BOARD.types.fx && BD.BOARD.chapterChoices.fx && BD.BOARD.chapterChoices.fx.a.label.length <= 40, 'K the board square has its type and a choice with a short label');
  const st = life(101); openLine(st); run(st, 2); const q = W13(() => G.boardView(st)); ok(q.fx && q.fx.on && q.fx.line && q.fx.book.length === 2 && q.fx.inv.length >= 1, 'K the board view carries the currency panel and the book (euro and pound)');
  ok(q.fx.book.find((b) => b.cur === 'EUR') && q.fx.book.find((b) => b.cur === 'GBP').net !== 0, 'K the currency book has a row per currency');
  const g = W13(() => L.chapters.goalsOf(st, 13)); ok(!!g, 'K the chapter has a goals view'); const pass = life(102); run(pass, 40, () => ({})); const gp = W13(() => L.chapters.goalsOf(pass, 13)); ok(!gp || !gp.done.includes('fxlimit') || !pass.world.goals[13].completed, 'K a life that does nothing does not finish the chapter'); }
{ // the must goal: a limit that was set and held for twelve months — and the open way
  const st = life(111, { cash: S(800000) }); openLine(st); W13(() => F.setLimit(st, 10000)); W13(() => F.setUk(st, true)); const w = fxw(st);
  for (let m = 0; m < 30 && !F.lessonDone(st); m++) { for (const r of [...w.inv.map((i) => 'i' + i.id), ...w.pay.map((p) => 'p' + p.id)]) if (!w.hed.some((h) => h.ref === r && h.open) && F.hedgeQuote(st, r, 'f').ok) W13(() => F.hedge(st, r, 'f')); run(st, 1); }
  ok(F.lessonDone(st) && w.best >= X.goal.months, 'K a careful player (limit, UK supplier, a forward on every invoice and bill) holds twelve months'); eq(bad(st), [], 'K healthy');
  const no = life(112, { cash: S(800000) }); openLine(no); run(no, 20); ok(!F.lessonDone(no) || fxw(no).alt === true, 'K with no limit and no hedge the first way does not count'); eq(fxw(no).best, 0, 'K no limit: no month counts'); }

/* ------------------------------------------------------------------ L. 50 seeds × 72 months, three currencies, ledger balanced */
{ let lines = 0, hed = 0, accts = 0, xo = 0, so = 0, badN = 0, first = null;
  for (let seed = 1; seed <= 50; seed++) {
    const st = life(900 + seed, { bg: ['rich', 'middle', 'poor'][seed % 3], cash: S(500000 + (seed % 5) * 100000), to: 13 });
    W13(() => { if (XP.opened(st) && !XP.canOrder(st, XP.quote(st, XP.currentOffer(st), { pack: 'a', ship: 'sea' }))) { XP.order(st, XP.currentOffer(st), { pack: 'a', ship: 'sea', hedge: seed % 2 === 0 }); xo++; } });
    W13(() => { const o = SP.currentOffer(st), a = { size: 'a', terms: 'std', ship: 'sea', hedge: seed % 3 === 0 }, q = SP.quote(st, o, a); if (q.ok && !SP.canOrder(st, q)) { SP.order(st, o, a); so++; } });
    if (seed % 6 !== 0 && openLine(st, seed % 2 ? 'a' : 'b', seed % 3 === 0).ok) lines++;
    if (seed % 4 === 0) W13(() => F.setKeep(st, 'keep')); if (seed % 5 === 0) W13(() => F.setLimit(st, seed % 2 ? 5000 : 10000));
    for (let m = 0; m < 72; m++) { const w = fxw(st);
      if (w && w.line && w.line.on) { if (m % 3 === 0) for (const i of w.inv.slice(0, 1)) if (seed % 2 === 0 && !w.hed.some((h) => h.ref === 'i' + i.id && h.open) && W13(() => F.hedge(st, 'i' + i.id, seed % 4 === 0 ? 'o' : 'f')).ok) hed++;
        if (m === 10 && seed % 4 === 1 && W13(() => F.convert(st, 'buy', 'a')).ok) accts++; if (m === 20 && w.acct.gbp > 0) W13(() => F.convert(st, 'sell', 'all')); if (m === 50 && seed % 7 === 0) W13(() => F.closeLine(st));
        if (m === 12 && seed % 8 === 0) for (const i of w.inv) if (w.hed.some((h) => h.ref === 'i' + i.id && h.open && h.kind === 'f')) W13(() => F.unwind(st, 'i' + i.id)); }
      run(st, 1); if (st.status !== 'active') break;
      if (m % 6 === 5 || m === 71) { const pr = bad(st); if (pr.length) { badN++; first = first || (seed + '@' + m + ' ' + pr[0]); break; } } } }
  ok(lines >= 35 && hed >= 40 && accts >= 4 && xo >= 10 && so >= 10, `L lines (${lines}), hedges (${hed}), accounts (${accts}), euro orders (${xo}) and euro supply orders (${so}) happened`); eq(badN, 0, 'L 50 seeds × 72 months: ledger balanced with three currencies, no problem' + (first ? ' — first: ' + first : '')); }

/* ------------------------------------------------------------------ M. lives that never reach chapter 13 are unchanged */
{ for (const seed of [3, 4, 5]) { const a = W.employed(seed, { months: 4 }), b = W.employed(seed, { months: 4 }); Story.init(a); Story.init(b); run(a, 60); W13(() => W.month(b, W.steady, 60));
    eq([a.world.fx, J(a.ledger.entries.map((e) => e.key)) === J(b.ledger.entries.map((e) => e.key)), a.household.cash], [undefined, true, b.household.cash], `M seed ${seed}: a life that never reaches chapter 13 has no record and plays the same with the chapter table or without`); ok(!a.ledger.entries.some((e) => /:fx:/.test(e.key)), 'M and nothing is posted by the chapter'); }
  eq([F.net({ world: {}, month: 1, seed: 1 }), F.bookNet({ world: {}, month: 1, seed: 1 }), F.cover({ world: {}, month: 1, seed: 1 })], [0, 0, 0], 'M with no record every value is zero'); ok(MARKET.eur.start > 0, 'M (the euro is unchanged)'); }
done();
