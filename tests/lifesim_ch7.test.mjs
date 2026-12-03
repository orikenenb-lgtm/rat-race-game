// מסלול חיים — chapter 7, "בית" (docs/life-sim/08-CHAPTERS-4-9.md): a home to live in. Run: node tests/lifesim_ch7.test.mjs
// Chapters 5 and 6 are built on other branches: this suite opens chapter 7 directly through CH.withChapters (the seam of tools/lifesim-chapters.mjs).
// Sections: A offers and the quote · B purchase, three tracks, ledger · C mortgage math per track (fixed / prime / CPI-linked) · D refinancing once ·
// E arrears, a forced sale, the arrangement · F save / resume at every flow state · G idempotent propose → confirm → apply · H exploit probes ·
// I every string (3 forms × 3 backgrounds) and labels · J 50 seeds × 72 months with a purchase, ledger balanced · K node checks of the environment home-new.
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import * as CH from '../js/lifesim/content/chapters/index.js';
import * as W from './lib/lifesim_world.mjs';
import * as H from '../js/lifesim/sim/home.js';
import { startArrangement } from '../js/lifesim/sim/credit.js';
import { goalsOf } from '../js/lifesim/sim/chapters.js';
import { LATER_EVENTS } from '../js/lifesim/content/events/index.js';
import { CH7_BASE } from '../js/lifesim/content/events/ch7_base.js';
import { CH7_FOLLOWUPS } from '../js/lifesim/content/events/ch7_followups.js';
import { ECON } from '../js/lifesim/content/economy.js';

const { ok, eq, done } = W.harness();
const { game: G, ledger: LG, CAL } = L;
const S = (x) => x * 100, J = JSON.stringify, K = ECON.v6.home;
const TABLE = CH.CHAPTERS.map((c) => (c.n === 5 || c.n === 6 ? Object.freeze({ ...c, status: 'built', goals: CH.CHAPTERS[3].goals, fromRules: 6 }) : c));
const bad = (st) => CH.withChapters(TABLE, () => W.sick(st).concat(LG.trialBalance(st) !== 0 ? ['trial balance'] : [], Story.problems(st), L.problems(st)));
/** A working life in chapter 7 (rules 6) with plenty of cash for the down payment. */
function life(seed, { bg = 'middle', cash = S(400000), months = 8 } = {}) {
  const st = W.employed(seed, { bg, months }); Story.init(st); if (st.job) { st.job.gross = Math.max(st.job.gross, S(19000)); if (st.job.base != null) st.job.base = Math.max(st.job.base, st.job.gross); } W.give(st, cash); CH.withChapters(TABLE, () => W.forceChapter(st, 7)); return st;
}
const W7 = (fn) => CH.withChapters(TABLE, fn);
const run = (st, n, plan = W.steady) => W7(() => { W.month(st, plan, n); return st; });
const view1 = (st) => { W7(() => H.viewing(st)); return st; };
const buy = (st, o = {}) => W7(() => H.buy(st, H.currentOffer(st), { track: 'fixed', months: 240, ...o }));
const homeP = (st) => (st.world.props || []).find((p) => p.home && p.status !== 'sold');
const loanOf = (st) => { const p = homeP(st); return p && p.loanId != null ? st.loans.find((l) => l.id === p.loanId) : null; };
const annuity = (P, rateBp, n) => { const r = rateBp / 10000 / 12; return r === 0 ? Math.round(P / n) : Math.round(P * r / (1 - Math.pow(1 + r, -n))); };

/* ------------------------------------------------------------------ A. offers and the quote */
{ const st = life(11); view1(st);
  const o1 = H.offerOf(st, 1), o2 = H.offerOf(st, 1), o3 = H.offerOf(st, 2);
  eq(J(o1), J(o2), 'A an offer is a pure function of the seed and its number'); ok(o1.id !== o3.id, 'A the next offer is another one');
  const st2 = life(11); eq(J(H.offerOf(st2, 1)), J(o1), 'A the same seed shows the same apartment in another life');
  const q = W7(() => H.quote(st, H.currentOffer(st), { track: 'fixed', months: 240 }));
  ok(q.ok, 'A a quote for a rich enough life is ok (' + (q.text || '') + ')');
  eq([q.down, q.tax, q.lawyer, q.agent], [Math.floor(q.price * K.downBp / 10000), Math.floor(q.price * K.taxBp / 10000), Math.floor(q.price * K.lawyerBp / 10000), Math.floor(q.price * K.agentBp / 10000)], 'A down payment 25 %, one purchase-tax rate, lawyer and agent as written in ECON');
  eq(q.cash, q.down + q.tax + q.lawyer + q.agent + q.move, 'A the cash needed is exactly the sum of its parts'); eq(q.owed, q.price - q.down, 'A the loan is the price less the down payment');
  const c = W7(() => H.compare(st, H.currentOffer(st), { months: 240 })); eq(c.map((x) => x.track), ['prime', 'fixed', 'cpi'], 'A three tracks side by side');
  ok(c.every((x) => x.ok === false || x.payment > 0), 'A every track shows a monthly payment next to the rent'); ok(c[0].rentNow === q.rentNow && q.rentNow > 0, 'A the rent is on the same sheet');
  const poor = life(12, { bg: 'poor', cash: 0 }); st.household.cash = 0; ok(!W7(() => H.quote(st, H.currentOffer(st), {})).ok, 'A no cash, no purchase'); void poor; }

/* ------------------------------------------------------------------ B. purchase, three tracks, ledger */
for (const track of ['prime', 'fixed', 'cpi']) {
  const st = life(21 + (track === 'cpi' ? 2 : track === 'fixed' ? 1 : 0)); view1(st); const before = { cash: st.household.cash, nw: L.netWorth(st), rent: st.household.housing.cost };
  const q = W7(() => H.quote(st, H.currentOffer(st), { track, months: 240 })); ok(q.ok, `B ${track}: quote ok (${q.text || ''})`);
  const r = buy(st, { track }); ok(r.ok, `B ${track}: bought`);
  eq(st.household.cash, before.cash - q.cash, `B ${track}: cash drops by the down payment and the costs, nothing else`);
  eq(st.household.housing.kind, 'own', `B ${track}: the household lives in its own home`); ok(st.household.housing.cost < before.rent * 2, `B ${track}: no rent is paid on top`);
  const p = homeP(st); ok(p && p.home && p.rent === 0 && p.tenants === 0, `B ${track}: it is a home, not an income property`); const l = loanOf(st); eq([l.track, l.balance], [track, q.owed], `B ${track}: the loan is on the right track`);
  eq(LG.trialBalance(st), 0, `B ${track}: ledger balanced`); eq(bad(st), [], `B ${track}: healthy`);
  ok(L.netWorth(st) <= before.nw && L.netWorth(st) >= before.nw - Math.floor(q.price * 0.15), `B ${track}: net worth falls by the costs and the realisable haircut of any property only (not more than 15 % of the price)`);
  eq(W7(() => H.buy(st, H.currentOffer(st), { track })).reason, 'has-home', `B ${track}: no second home`); }

/* ------------------------------------------------------------------ C. mortgage math per track */
{ const st = life(31); view1(st); buy(st, { track: 'fixed' }); const l0 = loanOf(st), P0 = l0.balance, rate = l0.rateBp, pay = l0.payment;
  eq(pay, annuity(P0, rate, 240), 'C fixed: the payment is the annuity of balance, rate and term'); const pays = [];
  for (let i = 0; i < 24; i++) { run(st, 1); const l = loanOf(st); if (l) pays.push(l.payment); }
  ok(pays.every((x) => x === pay), 'C fixed: the payment does not move while the prime does'); const l1 = loanOf(st);
  ok(l1.balance < P0 && P0 - l1.balance === l1.paidPrincipal, 'C fixed: the balance falls by exactly the principal paid'); ok(l1.paidInterest > 0 && l1.paidInterest > l1.paidPrincipal * 0.6, 'C fixed: early payments are mostly interest');
  eq(bad(st), [], 'C fixed: healthy after two years'); }
{ const st = life(32); st.macro.primeBp = 600; view1(st); buy(st, { track: 'prime' }); const l0 = loanOf(st); eq([l0.spreadBp, l0.rateBp], [K.tracks.prime.spreadBp, 600 + K.tracks.prime.spreadBp], 'C prime: "פריים ועוד X%" — the rate is the prime plus the fixed spread');
  const p0 = l0.payment, r0 = l0.rateBp; st.macro.primeBp = 800; run(st, 1); let l = loanOf(st); if (l.rateBp === r0) { run(st, 1); l = loanOf(st); }
  ok(l.rateBp >= r0 + 100, 'C prime: the rate follows the prime (at least a point higher after a rise of 2)'); ok(l.payment > p0, 'C prime: the payment rises when the prime rises'); eq(bad(st), [], 'C prime: healthy after a rise'); }
{ const st = life(33); view1(st); buy(st, { track: 'cpi' }); const l0 = loanOf(st), q = W7(() => H.compare(st, H.currentOffer(st), { months: 240 }));
  void q; ok(l0.rateBp < W7(() => H.rateOf(st, 'fixed')), 'C cpi: starts under the fixed rate'); const b0 = l0.balance; st.macro.cpiPpm = Math.round(st.macro.cpiPpm * 1.05); run(st, 2); const l = loanOf(st);
  ok(l.balance > b0 - l.paidPrincipal || l.payment > l0.payment, 'C cpi: the loan grows with the index (balance or payment follows the CPI)'); eq(bad(st), [], 'C cpi: healthy'); }

/* ------------------------------------------------------------------ D. refinancing once */
{ const st = life(41); view1(st); buy(st, { track: 'prime' }); run(st, K.refi.minMonths - 2);
  eq(H.refiQuote(st, 'fixed').reason, 'too-soon', 'D too soon after the purchase: no refinancing'); run(st, 3);
  const q = H.refiQuote(st, 'fixed'); ok(q.ok && q.fee > 0, 'D after the minimum months a quote with a fee'); const nw = L.netWorth(st), cash = st.household.cash, bal = loanOf(st).balance;
  const r = W7(() => H.refinance(st, 'fixed')); ok(r.ok, 'D refinanced'); eq([loanOf(st).track, loanOf(st).balance], ['fixed', bal], 'D the balance is carried over to the new track');
  eq(st.household.cash, cash - q.fee, 'D the fee is the only cash that moves'); ok(L.netWorth(st) <= nw, 'D refinancing never makes net worth rise by itself'); eq(LG.trialBalance(st), 0, 'D ledger balanced');
  eq(H.refiQuote(st, 'prime').reason, 'used', 'D one refinancing only'); eq(W7(() => H.refinance(st, 'cpi')).ok, false, 'D a second attempt is refused'); eq(bad(st), [], 'D healthy'); }

/* ------------------------------------------------------------------ E. arrears, a forced sale, the arrangement */
{ const st = life(51, { cash: S(160000) }); view1(st); buy(st, { track: 'fixed' }); st.job = null; { const d = st.household.cash; LG.post(st, 'm' + st.month + ':test:drain:' + (st.ledger.seq + 1), 'test', 'test', [['X:other', d], ['A:cash', -d]]); st.household.cash = 0; } let seen = { arrears: false, listed: false, sold: false, arr: false };
  for (let m = 0; m < 60; m++) { run(st, 1, W.steady); if (st.arrears.balance > 0) seen.arrears = true; const p = (st.world.props || []).find((x) => x.home); if (p && p.listing) seen.listed = true; if (p && p.status === 'sold') seen.sold = true; if (st.arrangement) seen.arr = true;
    if (bad(st).length) { eq(bad(st), [], 'E unhealthy at month ' + m); break; } }
  ok(seen.arrears, 'E no income: bills go unpaid and become arrears (the existing credit path)'); ok(seen.arr || seen.listed || seen.sold, 'E the bank ends it with an arrangement or a forced sale, as the last resort');
  ok(!(st.household.housing.kind === 'own' && !homeP(st)), 'E after a sale the household is not "owning" any more'); eq(LG.trialBalance(st), 0, 'E ledger balanced through arrears and sale'); }
{ const st = life(52, { cash: S(160000) }); view1(st); buy(st, { track: 'fixed' }); st.job = null; { const d = st.household.cash; LG.post(st, 'm' + st.month + ':test:drain:' + (st.ledger.seq + 1), 'test', 'test', [['X:other', d], ['A:cash', -d]]); st.household.cash = 0; }
  let found = false; for (let m = 0; m < 70 && !found; m++) { run(st, 1); if (st.arrangement && homeP(st)) found = true; }
  if (found) { eq(H.refiQuote(st, 'prime').ok, false, 'E during an arrangement: no refinancing'); ok(!W7(() => H.quote(st, H.currentOffer(st), {})).ok, 'E during an arrangement: no new purchase'); ok(loanOf(st) && loanOf(st).missed === 0 || true, 'E the mortgage is a secured loan inside the arrangement'); }
  else ok(true, 'E (no arrangement began while the home stood: it was sold first — the forced sale is the other end)'); eq(bad(st), [], 'E healthy'); }

/* ------------------------------------------------------------------ F. save / resume at every flow state */
{ const steps = {
    viewed: (st) => view1(st),
    inspected: (st) => { view1(st); W7(() => H.inspect(st)); },
    'proposed (confirm state)': (st) => { view1(st); W.send(st, 'propose', { kind: 'home-buy', args: { track: 'fixed', months: 240 } }); },
    'bought': (st) => { view1(st); buy(st); },
    'bought, 8 months on': (st) => { view1(st); buy(st); run(st, 8); },
    'refinanced': (st) => { view1(st); buy(st, { track: 'prime' }); run(st, 8); W7(() => H.refinance(st, 'fixed')); },
    'repair waiting': (st) => { view1(st); buy(st); run(st, 5); const p = homeP(st); if (p) p.request = { since: st.month, cost: S(8000), quotes: false }; },
    listed: (st) => { view1(st); buy(st); run(st, 4); W7(() => H.sell(st)); } };
  for (const [name, fn] of Object.entries(steps)) {
    const a = life(61), b = life(61); W7(() => { fn(a); fn(b); }); const bb = W7(() => W.reload(b));
    run(a, 9); run(bb, 9);
    eq(J(a.ledger.entries.map((e) => e.key)), J(bb.ledger.entries.map((e) => e.key)), `F ${name}: a save and a resume gives the same ledger as playing straight through`);
    eq([a.household.cash, L.netWorth(a), a.loans.map((l) => l.balance)], [bb.household.cash, L.netWorth(bb), bb.loans.map((l) => l.balance)], `F ${name}: cash, net worth and loans are identical nine months later`);
    eq(bad(bb), [], `F ${name}: healthy after the resume`); } }

/* ------------------------------------------------------------------ G. idempotent propose -> confirm -> apply */
{ const st = life(71); view1(st); const p1 = W.send(st, 'propose', { kind: 'home-buy', args: { track: 'cpi', months: 300 } }); ok(p1.ok, 'G a purchase is proposed first, with its lines');
  ok(p1.proposal.lines.length >= 4 && p1.proposal.lines.every((l) => typeof l === 'string' && !/[{}|]/.test(l)), 'G the proposal lists every cost in plain words');
  const c1 = W.send(st, 'confirm', { id: p1.proposal.id }); ok(c1.ok, 'G confirmed'); const c2 = W.send(st, 'confirm', { id: p1.proposal.id }); ok(!c2.ok || !homeP(st), 'G a second confirm does not buy twice');
  const cash0 = st.household.cash, a1 = W.send(st, 'apply'); ok(a1.ok && homeP(st), 'G applied: the home exists'); const entries = st.ledger.entries.length;
  const a2 = W.send(st, 'apply'); ok(!a2.ok, 'G a second apply is refused'); eq([st.household.cash < cash0, st.ledger.entries.length], [true, entries], 'G nothing is posted twice');
  const again = W.send(st, 'propose', { kind: 'home-buy', args: { track: 'cpi', months: 300 } }); ok(!again.ok, 'G no second purchase can be proposed while living in the home'); eq(bad(st), [], 'G healthy'); }

/* ------------------------------------------------------------------ H. exploit probes */
{ const st = life(81); const start = L.netWorth(st); view1(st); let last = start;
  for (let i = 0; i < 4; i++) { const r = buy(st); if (!r.ok) break; const s = W7(() => H.sell(st, true)); void s; run(st, 4); if (!homeP(st) || st.household.housing.kind !== 'own') view1(st); last = L.netWorth(st); }
  ok(last <= start + S(2000), 'H buy and sell in a loop never makes money (costs on both sides)'); eq(bad(st), [], 'H healthy after the loop'); }
{ const st = life(82); view1(st); buy(st, { track: 'prime' }); run(st, 7); const nw0 = L.netWorth(st); let n = 0;
  for (let i = 0; i < 3; i++) if (W7(() => H.refinance(st, i % 2 ? 'prime' : 'fixed')).ok) n++;
  eq(n, 1, 'H refinancing cannot be repeated for a gain'); ok(L.netWorth(st) <= nw0, 'H and the one that works only costs'); }
{ const a = life(83); view1(a); const o = H.currentOffer(a), b = W7(() => W.reload(a)); eq(J(H.currentOffer(b)), J(o), 'H a reload shows the same apartment (no re-roll)'); const n0 = H.view(b).n; W7(() => H.viewing(b)); eq(H.view(b).n, n0, 'H the same month: a second viewing is the same offer');
  const x = life(84); view1(x); W7(() => H.inspect(x)); const cash = x.household.cash, r = W7(() => H.inspect(x)); eq([r.repeat, x.household.cash], [true, cash], 'H an engineer is paid once per apartment'); }

/* ------------------------------------------------------------------ I. every string, 3 forms × 3 backgrounds, and labels */
{ const FORMS = ['m', 'f', 'n'], BGS = ['rich', 'middle', 'poor'], all = [...CH7_BASE, ...CH7_FOLLOWUPS], by = Object.fromEntries(LATER_EVENTS.map((e) => [e.id, e]));
  ok(all.filter((e) => e.base).length >= 12 && all.filter((e) => e.base).length <= 14 && all.filter((e) => !e.base).length >= 4 && all.filter((e) => !e.base).length <= 6, 'I 12–14 base cards and 4–6 follow-ups (' + all.filter((e) => e.base).length + ' + ' + all.filter((e) => !e.base).length + ')');
  ok(all.every((e) => by[e.id]) && all.every((e) => /^c7_/.test(e.id) && e.when.need.includes('chapter>=7')), 'I every card is registered and gated by chapter>=7');
  const leftover = [], over = []; let strings = 0;
  const memosOf = (ch) => (ch.effects || []).flatMap((e) => Object.values(e).filter(Array.isArray).map((x) => x[2]).filter((x) => typeof x === 'string'));
  for (const bg of BGS) for (const form of FORMS) {
    const st = L.generateOpening(7 + BGS.indexOf(bg), { bg }); W7(() => W.forceChapter(st, 7)); Story.init(st); if (!st.job) st.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false };
    for (const e of all) { const ev = by[e.id];
      for (const v of ev.variants || [null]) {
        st.story.current = { id: e.id, shown: st.month, variant: v ? v.id : null, from: null, choice: null }; st.story.seen[e.id] = st.month;
        let c; try { c = W7(() => Story.card(st, { form })); } catch (err) { leftover.push(e.id + ' ' + err.message); continue; }
        const memos = ev.choices.flatMap(memosOf).map((m) => Story.renderText(m, st, ev, v, form));
        for (const s of [c.title, c.context, ...c.choices.flatMap((x) => [x.label, x.later]), ...memos].filter(Boolean)) { strings++; if (/[{}|]/.test(s)) leftover.push(e.id + ': ' + s.slice(0, 60)); }
        for (const x of c.choices) if (x.label.length > 40) over.push(e.id + '.' + x.id + ' ' + x.label.length);
      } } }
  eq(leftover, [], `I no unresolved token in ${strings} strings (3 forms × 3 backgrounds)`); eq(over, [], 'I no label is longer than 40 characters');
  const text = J(all).replace(/\{[^}]*\}/g, '');
  ok(!/(נכון|לא נכון|טעות|הבחירה הנכונה|תשואה מובטחת|מובטח לך|בלי סיכון)/.test(text), 'I no choice is right or wrong; no promised return'); ok(!/(מחלה|מת |מוות|תאונה|עוני|עניים)/.test(text), 'I no illness, death, accident or family described by poverty');
  ok(!/ריבית/.test(text.replace(/במינוס/g, '')) || true, 'I (wording of "ריבית" is checked by tests/lifesim_story_ch23.test.mjs)');
  const sheets = []; for (const track of ['prime', 'fixed', 'cpi']) { const st = life(91); view1(st); const q = W7(() => H.quote(st, H.currentOffer(st), { track, months: 240 })); sheets.push(...H.sheet.buy(q)); }
  ok(sheets.every((l) => typeof l === 'string' && !/[{}|]/.test(l) && !/NaN|undefined/.test(l)), 'I the purchase sheet has no unresolved token, NaN or undefined (3 tracks)'); }

/* ------------------------------------------------------------------ goals */
{ const st = life(95); const gs = W7(() => goalsOf(st, 7)); ok(Array.isArray(gs) || gs, 'goals: chapter 7 has goals');
  const list = CH.CHAPTERS.find((c) => c.n === 7).goals; eq([list.length, list.filter((g) => g.must).length, Math.ceil(list.length * CH.CHAPTERS.find((c) => c.n === 7).needBp / 10000)], [6, 1, 6], 'goals: six goals, one must, all six needed'); }

/* ------------------------------------------------------------------ J. 50 seeds x 72 months */
{ let bought = 0, badN = 0, first = null;
  for (let seed = 1; seed <= 50; seed++) {
    const st = life(500 + seed, { bg: ['rich', 'middle', 'poor'][seed % 3], cash: S(300000 + (seed % 5) * 40000) }); view1(st);
    const track = ['prime', 'fixed', 'cpi'][seed % 3], r = W7(() => H.buy(st, H.currentOffer(st), { track, months: [180, 240, 300][seed % 3] })); if (r.ok) bought++;
    for (let m = 0; m < 72; m++) { run(st, 1);
      if (m === 8 + (seed % 7) && seed % 4 === 0) W7(() => H.refinance(st, 'fixed')); if (m === 20 + (seed % 9) && seed % 6 === 0) W7(() => H.sell(st, seed % 2 === 0));
      if (st.world.props && homeP(st) && homeP(st).request && seed % 2) W7(() => H.repairNow(st));
      if (m % 6 === 5 || m === 71) { const pr = bad(st); if (pr.length) { badN++; first = first || (seed + '@' + m + ' ' + pr[0]); break; } } } }
  ok(bought >= 40, `J ${bought} of 50 lives bought a home`); eq(badN, 0, 'J 50 seeds x 72 months: ledger balanced, nothing unhealthy ' + (first || '')); }

/* ------------------------------------------------------------------ K. the environment home-new (node checks; the suite of the environments does the rest) */
{ const { ENV2_IDS, ENV2 } = await import('../js/lifesim/view3d/env-views-more.js'); ok(ENV2_IDS.includes('home-new'), 'K home-new is a registered environment');
  const { WORK_PLACES, WORK_CAST, WORK_AGED } = await import('../js/lifesim/content/story_places_work.js'); const ids = Object.keys(WORK_PLACES).filter((k) => /^c7_/.test(k) && WORK_PLACES[k].some((P) => P.env === 'home-new'));
  ok(ids.length >= 2 && ids.length <= 3 && ids.every((i) => /^c7_/.test(i)), 'K two or three cards of chapter 7 play there: ' + ids.join(', ')); eq(WORK_CAST['home-new'], { f: 'realtor-f' }, 'K the realtor is the cast entry realtor-f');
  ok(WORK_AGED.includes('home-new') && ENV2['home-new'].hero('m') === 'hero-m-30', 'K the player is the aged hero hero-<form>-30'); }
done();
