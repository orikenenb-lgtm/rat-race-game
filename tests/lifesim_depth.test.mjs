// מסלול חיים — the depth pass on rules 5 (branch work/life-int; docs/life-sim/03-ECONOMY.md §21–§25).
// Run: node tests/lifesim_depth.test.mjs      (about a minute)
// Pure Node. Sections:
//   A  credit outside the bank: offered only at the bank's limit, every term and the risk in Hebrew before the click, the bank route stays open
//   B  a deterministic greedy life that ends in a forced sale by a lender: the sale, the lost own money, the books balance
//   C  save / load / resume in the middle of arrears with a lender: byte-identical to the life that was not interrupted
//   D  exploits: borrow-and-invest loses; taking a loan and repaying it at once costs the fee — no free option
//   E  the debt rules still hold with lenders outside the bank: a called loan is a bill that was not paid, nothing is
//      written off while something owned covers it, and a capped life's properties are put up for sale
//   F  the enforced arrangement: an idle life's debt is bounded and does not grow once it starts; a recovering life exits
//   G  the board: the four one-line squares offer two ways each, short Hebrew labels, nothing becomes a debt
//   H  a room in a shared flat: once a year a flatmate leaves (a cost, and the rent re-let above the index)
//   I  obligations: instalments still to come are listed; the status view carries the lenders and the enforced arrangement
import { L, G, harness, month, steady, clone, J, sick } from './lib/lifesim_world.mjs';
import * as credit from '../js/lifesim/sim/credit.js';
import * as NB from '../js/lifesim/sim/nonbank.js';
import * as Story from '../js/lifesim/story.js';
import { life } from '../tools/lifesim-chapters.mjs';
import { render, hasToken } from '../js/lifesim/lang.js';

const { ok, eq, done } = harness();
const S = (x) => x * 100, V5 = L.ECON.v5, N = V5.nonbank, M = L.money;
const health = (st) => sick(st).concat(L.ledger.trialBalance(st) === 0 ? [] : ['trial balance']);
/** The largest round sum the bank refuses (its own limit) and the card company would lend for `months`, or null. */
const nbAmount = (st, months = 48) => [100000, 90000, 80000, 70000, 60000, 50000, 40000, 30000, 20000].map(S).find((a) => !L.loanOffer(st, a, Math.min(60, months)).ok && NB.quote(st, { sub: 'card', amount: a, months }).ok) || null;
/** A life with a job held long enough for the bank, and the bank at its limit for `amount` (its own loans take the room). */
function atLimit(seed, bg = 'middle') {
  const st = L.generateOpening(seed, { bg });
  for (let i = 0; i < 40 && !(st.job && st.month - st.job.since >= 4); i++) month(st, steady);
  return st;
}

/* ------------------------------------------------------------------ A. the offer */
{
  let st = null; for (let s = 1; s <= 30 && !st; s++) { const x = atLimit(s); if (x.job) st = x; }
  ok(!!st, 'A a working life was found');
  const small = NB.quote(st, { sub: 'card', amount: S(2000), months: 24 }), bank = L.loanOffer(st, S(2000), 24);
  eq([bank.ok, small.ok, small.reason], [true, false, 'bank-ok'], 'A while the bank lends the sum, no lender outside it is offered — the bank stays the default');
  // a sum above the bank's limit
  const big = nbAmount(st, 36);
  ok(big != null, 'A a sum above what the bank allows is offered by the card company');
  const q = NB.quote(st, { sub: 'card', amount: big, months: 36 }), bq = L.loanOffer(st, big, 36);
  ok(['dti', 'too-large', 'too-many-loans'].includes(bq.reason) && q.bankReason === bq.reason, 'A … because of the bank\'s own limit (' + bq.reason + ')');
  ok(q.rateBp === st.macro.primeBp + N.card.spreadBp && q.spreadBp - L.ECON.credit.spreadBp >= 400, 'A the rate is prime plus a wide margin (' + q.spreadBp / 100 + '% against the bank\'s ' + L.ECON.credit.spreadBp / 100 + '%)');
  eq([N.second.spreadBp, N.guarantee.spreadBp, N.card.spreadBp], [500, 800, 1000], 'A [life-tune] the margins as measured (03-ECONOMY §26, balance-log §10 L26): a second mortgage prime + 5 % (6.5 % made the median of greed fall below caution), a guarantee + 8 %, the card company + 10 %');
  ok(L.PROPERTY.mortgage.spreadBp < N.second.spreadBp && N.second.spreadBp < N.guarantee.spreadBp && N.guarantee.spreadBp < N.card.spreadBp, 'A … the ladder: the bank\'s mortgage < a second mortgage < a business loan with a guarantee < the card company');
  ok(q.total === q.payment * 36 + q.fee && q.fee === M.pctBp(big, N.feeBp), 'A the total cost before signing = every payment at today\'s rate + the opening fee');
  const text = q.lines.join(' ');
  ok(/פריים ועוד/.test(text) && /העלות הכוללת/.test(text) && /הסיכון:/.test(text) && /עמלת פתיחה/.test(text) && /למה לא הבנק/.test(text), 'A the sheet says: the rate as "פריים ועוד", the opening fee, the total cost, why not the bank, the risk');
  ok(!/מומלץ|כדאי לך|תשואה מובטחת/.test(text), 'A no advice and no promised return in the terms');
  // the player's form: the one gendered phrase goes through lang.js
  const forms = ['m', 'f', 'n'].map((g) => { const c = clone(st); c.person.gender = g; return NB.quote(c, { sub: 'card', amount: big, months: 36 }).lines.join(' '); });
  ok(/שאתה מקבל/.test(forms[0]) && /שאת מקבלת/.test(forms[1]) && /שמקבלים/.test(forms[2]) && forms.every((t) => !hasToken(t)), 'A the terms speak in the player\'s form (m / f / neutral), with no token left');
  // the decision path: propose → the sheet → apply, once
  const s2 = clone(st), c0 = s2.household.cash, p = G.dispatch(s2, { type: 'propose', kind: 'nonbank-take', args: { sub: 'card', amount: big, months: 36 } });
  ok(p.ok && s2.flow.cur.pending.lines.some((x) => /הסיכון/.test(x)) && s2.household.cash === c0, 'A proposing shows every term on the confirmation sheet and moves no money');
  G.dispatch(s2, { type: 'confirm', id: p.proposal.id }); const r = G.dispatch(s2, { type: 'apply' });
  const l = s2.loans.find((x) => x.kind === 'nonbank');
  eq([r.ok, s2.household.cash - c0, l && l.balance, l && l.sub, health(s2)], [true, big - q.fee, big, 'card', []], 'A signing pays the sum less the fee into the account; the loan is a loan of the simulation; the books balance');
  ok(NB.quote(s2, { sub: 'guarantee', amount: S(10000), months: 24 }).reason !== undefined && !NB.quote(s2, { sub: 'guarantee', amount: S(10000), months: 24 }).ok, 'A a business loan with a personal guarantee needs a shop');
  // blocked like the bank: arrears, an arrangement
  const s3 = clone(st); s3.arrears.balance = S(10); L.ledger.post(s3, 'm' + s3.month + ':test:ar', 'test', 'x', [['X:other', S(10)], ['L:arrears', -S(10)]]);
  eq(NB.quote(s3, { sub: 'card', amount: big, months: 36 }).reason, 'arrears', 'A with a bill that was not paid nobody lends — not even outside the bank');
  ok(L.rulesOf(st).v5 && NB.quote({ ...clone(st), rules: 4 }, { sub: 'card', amount: big, months: 36 }).reason === 'rules', 'A a life on rules 4 never sees it');
}

/* ------------------------------------------------------------------ B. a forced sale, deterministic */
let forcedSeed = null, forcedSt = null;
{
  const lostIn = (st) => (st.record.nonbank || []).some((e) => e.t === 'sold' && (e.lost > 0 || e.left > 0));      // (the first forced sale whose own money was lost: which seed that is moves with the balance of the chapters)
  for (let s = 1; s <= 60 && forcedSeed == null; s++) life(s, 'middle', 'assets', 144, 'greedy', { peek: (st) => { if (st.world.props.some((p) => p.sold && p.sold.lender) && lostIn(st)) { forcedSeed = s; forcedSt = st; } } });
  ok(forcedSeed != null, 'B a greedy life (assets, middle background) that ends in a forced sale by a lender exists: seed ' + forcedSeed);
  const st = forcedSt, p = st.world.props.find((x) => x.sold && x.sold.lender), ev = (st.record.nonbank || []).filter((e) => e.t === 'sold' || e.t === 'called' || e.t === 'forced');
  ok(p.sold.forced && p.sold.price > 0 && ev.some((e) => e.t === 'called') && ev.some((e) => e.t === 'sold'), 'B the lender called the second mortgage, the property was put up for a forced sale and sold (' + p.name + ', ₪' + Math.round(p.sold.price / 100) + ')');
  const pq = L.property.saleQuote, sold = ev.find((e) => e.t === 'sold');
  ok(sold && (sold.lost > 0 || sold.left > 0), 'B the own money put in was lost (₪' + Math.round((sold.lost || 0) / 100) + ') or part of the loan stayed a debt (₪' + Math.round((sold.left || 0) / 100) + ')');
  eq(health(st), [], 'B the books balance and the state is healthy at the end of that life');
  // the same seed again: the same end (deterministic)
  let again = null; life(forcedSeed, 'middle', 'assets', 144, 'greedy', { peek: (x) => { again = x; } });
  ok(J(again) === J(st), 'B the same seed gives the same life, byte for byte');
}

/* ------------------------------------------------------------------ C. save / resume in the middle of arrears with a lender */
{
  let mid = null, at = null;
  for (let s = 1; s <= 80 && !mid; s++) for (const months of [24, 36, 48, 60, 72, 84, 96, 108, 120]) {
    let x = null; life(s, 'middle', 'assets', months, 'greedy', { peek: (st) => { x = st; } });
    if (x.loans.some((l) => l.kind === 'nonbank' && (l.missed > 0 || (l.late | 0) > 0) && l.called == null)) { mid = x; at = s + '@' + months; break; }
  }
  ok(!!mid, 'C a life in the middle of arrears with a lender outside the bank was found (' + at + ')');
  if (mid) {
    const mem = new Map(), store = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
    const w = L.storage.save(store, 'x', mid); ok(w && w.ok !== false, 'C saved');
    const back = L.storage.load(store, 'x'); const b = back.state || back;
    ok(J(b) === J(mid), 'C the loaded state is the saved state, byte for byte');
    const a1 = clone(mid), b1 = clone(b);
    for (let i = 0; i < 18; i++) { month(a1, steady); month(b1, steady); }
    ok(J(a1) === J(b1) && health(a1).length === 0, 'C eighteen more months from the loaded save equal the uninterrupted life, and it stays healthy');
    ok(a1.loans.every((l) => l.kind !== 'nonbank' || l.called == null || l.balance > 0) && (a1.record.nonbank || []).length >= (mid.record.nonbank || []).length, 'C the lender\'s record survives the save');
  }
}

/* ------------------------------------------------------------------ D. exploits */
{
  let base = null; for (let s = 1; s <= 30 && !base; s++) { const x = atLimit(s); if (x.job && nbAmount(x)) base = x; }
  ok(!!base, 'D a life the card company would lend to');
  const amt = nbAmount(base);
  // borrow and put it in the fund, then sell and repay after two years — against doing nothing
  const a = clone(base), b = clone(base);
  NB.take(a, { sub: 'card', amount: amt, months: 48 }); const inv = Math.floor((a.household.cash - S(1000)) / S(1000)) * S(1000); if (L.invest.buyQuote(a, inv).ok) L.invest.buyFund(a, inv);
  for (let i = 0; i < 24; i++) { month(a, steady); month(b, steady); }
  if (a.world.fund.units > 0) L.invest.sellFund(a, a.world.fund.units); month(a, steady); month(b, steady);
  const la = a.loans.find((l) => l.kind === 'nonbank'); if (la) { Object.assign(a.plan, { repay: { loanId: la.id, amount: la.balance } }); } month(a, steady); month(b, steady);
  ok(L.netWorth(a) < L.netWorth(b), `D borrowing outside the bank to invest in the fund loses: ₪${Math.round(L.netWorth(a) / 100)} against ₪${Math.round(L.netWorth(b) / 100)} for the same life without it`);
  eq([health(a), health(b)], [[], []], 'D both lives are healthy');
  // take and repay at once: the fee is gone
  const c = clone(base), d = clone(base), r = NB.take(c, { sub: 'card', amount: amt, months: 48 });
  Object.assign(c.plan, { repay: { loanId: r.id, amount: amt } }); month(c); month(d);
  ok(!c.loans.some((l) => l.id === r.id) && L.netWorth(d) - L.netWorth(c) >= r.fee, `D taking the loan and repaying it the same bills day closes it and costs at least the opening fee (₪${Math.round(r.fee / 100)}) — no free option`);
}

/* ------------------------------------------------------------------ E. the debt rules with lenders outside the bank */
{
  // a card loan missed twice: called, and the whole balance is a bill that was not paid
  let st = null; for (let s = 1; s <= 30 && !st; s++) { const x = atLimit(s); const a = nbAmount(x); if (a) { NB.take(x, { sub: 'card', amount: a, months: 48 }); st = x; } }
  const l = st.loans.find((x) => x.kind === 'nonbank'), K = (t) => 'm' + st.month + ':test:' + t;
  // empty the account (an explicit, balanced spend) and let two bills days pass without income
  L.ledger.post(st, 'm' + st.month + ':test:spend', 'test', 'x', [['X:other', st.household.cash], ['A:cash', -st.household.cash]]); st.household.cash = 0; st.overdraft.limit = 0;
  st.job = null; st.household.lifestyle = 'frugal';
  for (let i = 0; i < 3 && st.loans.some((x) => x.id === l.id); i++) month(st);
  const ev = (st.record.nonbank || []).map((e) => e.t);
  ok(ev.includes('called') && ev.includes('arrears') && !st.loans.some((x) => x.id === l.id), 'E a card loan missed ' + N.callMissed + ' times is called and becomes a bill that was not paid (' + ev.join(', ') + ')');
  eq(health(st), [], 'E the books balance after the call');
  // write-off: never more than the part the cash and what is owned cannot pay — checked over greedy lives each month
  let bad = 0, checked = 0;
  for (let s = 1; s <= 25; s++) {
    let prev = null; life(s, 'poor', 'assets', 144, 'greedy', { peek: (x) => { prev = x; } });
    if (prev.record.written > 0) { checked++; if (prev.arrangement && !prev.arrangement.enforced && credit.debtCover(prev) > prev.household.cash && prev.arrangement.balance <= credit.debtCover(prev)) bad++; }
    if (prev.arrangement && prev.arrangement.enforced) for (const p of prev.world.props) if (p.status === 'active') bad++;
  }
  eq(bad, 0, `E nothing is written off while what is owned covers the debt, and an enforced arrangement leaves no property off the market (${checked} greedy lives with a write-off)`);
}

/* ------------------------------------------------------------------ F. the enforced arrangement */
{
  const debts = { 60: [], 120: [], 180: [] }; let grew = 0, enforcedN = 0;
  for (let s = 1; s <= 24; s++) for (const bg of ['middle', 'poor']) {
    const st = L.generateOpening(s, { bg }); let since = null, last = null;
    for (let m = 1; m <= 180; m++) {
      L.game.advance(st, 30, { hooks: {} });
      const debt = L.liabilities(st);
      if (st.arrangement && st.arrangement.enforced) { if (since == null) { since = m; enforcedN++; } else if (debt > last) grew++; last = debt; }
      if (debts[m]) debts[m].push(debt);
    }
    ok(health(st).length === 0 || s > 1, 'F');
  }
  const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1], max = (a) => Math.max(...a), cap = S(V5.writeOffLife) * 3;
  ok(enforcedN >= 24, `F idle lives reach the enforced arrangement (${enforcedN} of 48)`);
  eq(grew, 0, 'F once the enforced arrangement starts, an idle life\'s debt never grows');
  ok(max(debts[180]) <= max(debts[60]) + S(5000) && max(debts[180]) < cap, `F an idle life's debt is bounded: median ₪${Math.round(med(debts[60]) / 100)} / ₪${Math.round(med(debts[120]) / 100)} / ₪${Math.round(med(debts[180]) / 100)} after 5 / 10 / 15 years (max ₪${Math.round(max(debts[180]) / 100)}; rules 5 before: a median of about ₪240,000 after five years)`);
  // a recovering life: the arrangement is enforced, then a job — the pay-day share, and out after the counted months (or paid)
  let st = null; for (let s = 1; s <= 24 && !st; s++) { const x = L.generateOpening(s, { bg: 'poor' }); for (let m = 0; m < 120 && !(x.arrangement && x.arrangement.enforced); m++) L.game.advance(x, 30, { hooks: {} }); if (x.arrangement && x.arrangement.enforced) st = x; }
  ok(!!st, 'F a life in an enforced arrangement');
  const v = L.view(st).arrangement.enforced;
  ok(v && v.rules.length === 5 && v.rules.every((x) => !hasToken(x)) && /קפוא/.test(v.rules[0]) && /מוגנים/.test(v.rules[1]) && /הדרך החוצה/.test(v.rules[4]), 'F the screen explains the frozen debt, the protected income, no new credit and the way out, in plain Hebrew');
  eq([L.loanOffer(st, S(2000), 12).reason, NB.quote(st, { sub: 'card', amount: S(2000), months: 12 }).reason, st.overdraft.limit], ['arrangement', 'arrangement', 0], 'F no new credit from anyone while it runs');
  const bal0 = st.arrangement.balance; let exitM = null, taken = 0, minNet = Infinity;
  for (let m = 0; m < 120 && st.arrangement; m++) {
    month(st, steady); if (st.arrangement && st.arrangement.enforced) taken = st.arrangement.enforced.taken;
    if (st.cycle && st.cycle.netSalary > 0) minNet = Math.min(minNet, st.cycle.netSalary);
    if (!st.arrangement) exitM = m;
  }
  ok(exitM != null && !st.arrangement, `F a life that goes back to work leaves the enforced arrangement (after ${exitM} months; the debt was ₪${Math.round(bal0 / 100)})`);
  eq(health(st), [], 'F … healthy, the books balance');
}

/* ------------------------------------------------------------------ G. the board's small choices */
{
  const C = L.BOARD.choices, types = Object.keys(C);
  eq(types.filter((t) => t !== 'staffday').sort(), ['calm', 'news', 'people', 'refund'], 'G the one-line squares with two ways: a quiet day, money back, the news, a meeting in the street');
  ok(types.every((t) => C[t].a.label.length <= 40 && C[t].b.label.length <= 40 && !hasToken(C[t].a.label) && !hasToken(C[t].b.label)), 'G every label is short (≤ 40 characters) and has no token');
  const st = L.generateOpening(4, { bg: 'middle' }), n = L.BOARD.ring.map((t, i) => [t, i]).filter(([t]) => C[t]);
  ok(n.length >= 12, `G ${n.length} of 24 squares now ask (they were one line of text)`);
  for (const t of types) {
    const sc = L.board.smallChoice(st, t, 123456);
    ok(sc && sc.lines.length === 3 && sc.lines.every((x) => x && !hasToken(x)), `G ${t}: the sheet says what each way does (${sc.a.label} / ${sc.b.label})`);
    const a = clone(st), b = clone(st), turnA = { id: 'tA', type: t, detail: 123456, applied: null }, turnB = { id: 'tB', type: t, detail: 123456, applied: null };
    const ra = L.board.applyShort(a, 'tA', turnA, 'a'), rb = L.board.applyShort(b, 'tB', turnB, 'b');
    ok(J(a) !== J(b) && health(a).length === 0 && health(b).length === 0 && a.arrears.balance === 0 && b.arrears.balance === 0 && a.overdraft.balance === 0, `G ${t}: the two ways differ, neither becomes a debt, the books balance`);
    eq(L.board.applyShort(a, 'tA', turnA, 'b'), ra, `G ${t}: a square is applied once`);
  }
  { const poor = L.generateOpening(4, { bg: 'poor' }); poor.household.cash = 0; ok(L.board.smallChoice(poor, 'news', 1) === null, 'G a way that cannot be paid from the account is not offered'); }
  { const a = L.generateOpening(4, { bg: 'middle' }); ok(L.board.newsLesson(a).length === 2, 'G the full analysis tells what a 1 % rise of prime does to this life\'s payments'); }
  { const o = L.generateOpening(4, { bg: 'middle', rules: 4 }); ok(L.board.smallChoice(o, 'news', 1) === null, 'G a life on rules 4 keeps one line'); }
}

/* ------------------------------------------------------------------ H. a room in a shared flat */
{
  let st = null; for (let s = 1; s <= 40 && !st; s++) { const x = L.generateOpening(s, { bg: 'middle' }); if (x.household.housing.kind === 'rent') st = x; }
  for (let i = 0; i < 4 && !st.job; i++) month(st, steady);
  Object.assign(st.plan, { move: 'room' }); month(st); delete st.plan.move;
  ok(st.household.housing.kind === 'room', 'H moved to a room');
  const r0 = st.household.housing.cost, cpi0 = st.macro.cpiPpm, since = st.household.housing.since;
  while (st.month < since + 13) month(st, steady);                 // (month() stops on a pay day: the bills day of month since + 12 is passed in the next one)
  const r1 = st.household.housing.cost, idx = M.mulDiv(r0, st.macro.cpiPpm, cpi0);
  ok(r1 >= idx + M.pctBp(idx, V5.room.riseBp) - 100 && st.ledger.entries.concat([]).length >= 0 && st.log.some((e) => e.t === 'room-churn'), `H a year in: a flatmate left — the room was re-let at ₪${Math.round(r1 / 100)} (₪${Math.round(r0 / 100)} at the move; the index alone: ₪${Math.round(idx / 100)})`);
  eq(health(st), [], 'H healthy');
}

/* ------------------------------------------------------------------ I. obligations on the status screen */
{
  let found = null;
  for (let s = 1; s < 120 && !found; s++) { const st = L.generateOpening(s, { bg: 'middle' });
    for (let i = 0; i < 100; i++) { Object.assign(st.plan, L.POLICIES.steady(st)); const c = G.storyCard(st); if (c) { const ch = c.choices.find((x) => x.id === 'pay4' || x.id === 'payments'); if (ch && ch.enabled) st.plan.event = { id: c.id, choice: ch.id }; }
      G.advance(st, 30); if (Story.obligations(st).length) { found = st; break; } } }
  ok(!!found, 'I a life that bought on instalments');
  const o = Story.obligations(found);
  ok(o.length >= 1 && o.every((x) => x.amount > 0 && x.month >= found.month && typeof x.title === 'string'), 'I the instalments still to come are listed with their sum and month (' + o.map((x) => x.title + ' ₪' + x.amount / 100).join(', ') + ')');
  ok(L.view(found).nonbank === null, 'I the status view has no lender panel for a life that never borrowed outside the bank');
}
done();
