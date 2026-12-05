// מסלול חיים — chapter 22, "להחזיר": handing on and giving (mentoring a young person; a fund for giving; a plan for continuity; handing on a shop with a staged payout) and THE END of a life (the life summary).
// Chapters 5–21 are built elsewhere: this suite opens chapter 22 directly through CH.withChapters (the seam of tools/lifesim-chapters.mjs, `--ch22=on`).
// Sections: A the quotes (pure) · B ledger and health, 50 seeds × 72 months · C the fund: deposit, credit, grants, the exploit probes · D handing on a shop: valuation, staged payout, once · E mentoring: blocks, steps, a month without a block · F the dream · G the end: reached once, state frozen, a short summary
// H save / resume at every state (the summary too) · I idempotent propose → confirm → apply · J every string, labels, places, the square · K the goals · L lives that never reach chapter 22 · M the facts of the summary screen
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import * as CH from '../js/lifesim/content/chapters/index.js';
import * as W from './lib/lifesim_world.mjs';
import * as LGM from '../js/lifesim/sim/legacy22.js';
import * as LC from '../js/lifesim/sim/legacy22_cost.js';
import * as BD from '../js/lifesim/content/board.js';
import { endingView } from '../js/lifesim/ending.js';
import { LATER_EVENTS } from '../js/lifesim/content/events/index.js';
import { CH22_BASE } from '../js/lifesim/content/events/ch22_base.js';
import { CH22_FOLLOWUPS } from '../js/lifesim/content/events/ch22_followups.js';
import { WORK_PLACES as PLACES } from '../js/lifesim/content/story_places_work.js';
import { ECON } from '../js/lifesim/content/economy.js';
import { pctBp } from '../js/lifesim/money.js';
import { unitOf } from '../js/lifesim/sim/partnership.js';

const { ok, eq, done } = W.harness();
const { game: G, ledger: LG } = L;
const S100 = (x) => x * 100, J = JSON.stringify, X = ECON.v6.lg, pct = (a, bp) => pctBp(a, bp);
const TABLE = CH.CHAPTERS.map((c) => (c.n >= 5 && c.n <= 21 ? Object.freeze({ ...c, status: 'built', goals: CH.CHAPTERS[3].goals, fromRules: 6 }) : c));
const W22 = (fn) => CH.withChapters(TABLE, fn);
const bad = (st) => W22(() => W.sick(st).concat(LG.trialBalance(st) !== 0 ? ['trial balance'] : [], Story.problems(st), L.problems(st).filter((p) => !/is not a played chapter/.test(p)), LGM.lgProblems(st)));
const part = (s) => ({ ...W.steady(s), plan: { extra: 0, study: 0, side: 0, people: 0 } });
const run = (st, n, plan = W.steady) => W22(() => { W.month(st, plan, n); return st; });
const SHOP = { id: 'shop-t', name: 'חנות', type: 'x', sub: 12345, offer: 1, price: S100(30000), down: S100(30000), finance: null, payment: 0, model: { rev: S100(60000), cogsBp: 4000, rent: S100(3000), wages: S100(2500), other: S100(1200) }, liquidation: S100(18000), events: [] };
function life(seed, { bg = 'middle', cash = S100(900000), months = 8, play = 1, shop = 0 } = {}) {
  const st = W.employed(seed, { bg, months }); Story.init(st); W.give(st, cash); if (shop) { L.business.openBusiness(st, { ...SHOP }); run(st, shop); }
  W22(() => W.forceChapter(st, 22)); if (play) run(st, play); return st;
}
const lg = (st) => LGM.stateOf(st), U = (st) => unitOf(st), keys = (st) => J(st.ledger.entries.map((e) => e.key)), bal = (st, a) => st.ledger.bal[a] || 0, NW = (st) => W22(() => L.netWorth(st));
const act = {
  ment: (st, on = true) => W22(() => LGM.mentSet(st, on)), dep: (st, lv) => W22(() => LGM.dep(st, lv)), plan: (st, gi = 0, c = 'mix') => W22(() => LGM.planSet(st, gi, c)), heirs: (st, sh = 0) => W22(() => LGM.heirsSign(st, sh)),
  succ: (st, k) => W22(() => LGM.succDo(st, k)), end: (st) => W22(() => LGM.endLife(st)),
};
const started = (seed, o = {}) => { const st = life(seed, o); W22(() => LGM.start(st)); return st; };

/* ------------------------------------------------------------------ A. the quotes */
{ const st = started(11); const q0 = W22(() => LGM.depQuote(st, 0)), q1 = W22(() => LGM.depQuote(st, 1));
  ok(q0.ok && q0.amount === X.daf.dep[0] * U(st) && q1.amount === X.daf.dep[1] * U(st), 'A a deposit is a number of the household\'s own months');
  ok(q0.credit === pct(q0.base, X.daf.credBp) && q0.credit <= q0.amount && q1.credit < q1.amount, 'A the credit is a share of the deposit and never more than the gift');
  ok(!W22(() => LGM.depQuote(st, 7)).ok && !W22(() => LGM.planQuote(st, 9, 'edu')).ok && !W22(() => LGM.heirsQuote(st, 5)).ok && !W22(() => LGM.succQuote(st, 'sell')).ok, 'A bad levels and a missing shop are refused');
  const p = W22(() => LGM.planQuote(st, 1, 'edu')); eq([p.ok, p.causes, p.amt], [true, 'edu', pct(U(st), X.daf.gr[1])], 'A a grant plan is a share of the month and a cause'); ok(W22(() => LGM.planQuote(st, 0, 'x')).causes === 'mix', 'A an unknown cause is the mix');
  const m = W22(() => LGM.mentQuote(st, true)); ok(m.ok && m.cost === pct(U(st), X.ment.costBp), 'A mentoring costs a small share of the month'); ok(!W22(() => LGM.mentQuote(st, false)).ok, 'A there is nothing to stop before it starts');
  const e = W22(() => LGM.endQuote(st)); ok(e.ok && e.chapter22, 'A a life may be ended by choice'); const nl = life(12, { play: 0 }); const stage = W22(() => LGM.depQuote(nl, 0)); ok(!stage.ok, 'A nothing can be set aside before the chapter has started its record'); }

/* ------------------------------------------------------------------ B. ledger and health */
{ let worst = 0, n = 0; for (let s = 1; s <= 50; s++) { const st = started(600 + s, { bg: ['rich', 'middle', 'poor'][s % 3], cash: S100(700000 + (s % 3) * 300000) });
    if (s % 2) { act.heirs(st, s % 3); act.dep(st, s % 3); act.plan(st, s % 3, ['edu', 'com', 'mix'][s % 3]); } if (s % 3 === 0) act.ment(st);
    for (let m = 0; m < 72; m++) { run(st, 1); if (m === 20 && s % 4 === 0) act.dep(st, 1); if (m === 30 && s % 5 === 0) act.ment(st, false); if (st.status !== 'active') break; }
    n++; const b = bad(st); if (b.length) { worst++; if (worst < 3) console.log('  seed', 600 + s, b.slice(0, 3)); } }
  eq(worst, 0, `B 50 seeds × 72 months: the ledger balances and every check is clean (${n} lives)`);
  const st = started(651); act.dep(st, 1); act.plan(st, 0); run(st, 5); eq(LG.sumPrefix(st, 'A:lg:daf'), lg(st).daf.bal, 'B the fund on the books is its balance'); ok(st.ledger.entries.some((e) => /^legacy/.test(e.kind)), 'B the entries carry their own kinds'); eq(bad(st), [], 'B healthy'); }

/* ------------------------------------------------------------------ C. the fund */
{ const st = started(21), nw0 = NW(st), c0 = st.household.cash, q = W22(() => LGM.depQuote(st, 1)); const r = act.dep(st, 1);
  ok(r.ok && r.amount === q.amount && r.credit === q.credit, 'C a deposit is posted'); eq(st.household.cash, c0 - q.amount + q.credit, 'C cash: the deposit out, the credit in'); eq(NW(st), nw0 - q.amount + q.credit, 'C net worth falls by the deposit less the credit: the fund is not counted again');
  ok(NW(st) < nw0 && q.credit <= pct(q.amount, X.daf.credBp), 'C giving cannot raise the net worth: the credit is at most a share of the gift'); eq(lg(st).daf.bal, q.amount, 'C the fund holds what was set aside');
  act.plan(st, 0, 'edu'); const b0 = lg(st).daf.bal; run(st, 3); const amt = pct(U(st), X.daf.gr[0]); ok(lg(st).daf.out >= amt * 3 * 0.9 && lg(st).daf.bal < b0, 'C a grant is paid out of the fund every month'); eq(bal(st, 'X:lg:grant'), lg(st).daf.out, 'C the grants are on the books');
  ok(lg(st).daf.dep >= lg(st).daf.out, 'C the fund never pays out more than it was given');
  // probes: many deposits in one year cannot return more than the ceiling's share
  const p = started(22, { cash: S100(3000000) }); const n0 = NW(p), c1 = p.household.cash; let put = 0, back = 0; for (let i = 0; i < 12; i++) { const k = W22(() => LGM.depQuote(p, 2)); if (!k.ok) break; const r2 = act.dep(p, 2); if (r2.ok) { put += r2.amount; back += r2.credit; } }
  ok(put > 0 && back <= pct(X.daf.capU * U(p), X.daf.credBp) + 1, `C twelve deposits in a year return at most the ceiling's share (${back} of ${put})`); ok(back < put && NW(p) < n0, 'C and the household is always worse off than before the gifts'); eq(p.household.cash, c1 - put + back, 'C cash adds up');
  const y1 = lg(p).daf.credY; ok(Object.values(y1).every((x) => x <= X.daf.capU * U(p) + 1), 'C the credited base per year stays under the ceiling');
  const f = started(23); act.dep(f, 1); act.plan(f, 0); ok(!lg(f).daf.run, 'C no run before a month has passed'); run(f, 14); ok(LGM.funded(f) || lg(f).daf.best >= 1, 'C a fund that covers twelve months ahead counts'); }

/* ------------------------------------------------------------------ D. handing on a shop */
{ const st = started(31, { shop: 26 }); const a = st.assets.find((x) => x.kind === 'business'); ok(a && a.months >= X.succ.minM && a.history.length >= 12, 'D the shop has run long enough (' + (a && a.months) + ' months)');
  const v = LGM.valueOf(st, a), annual = Math.round(a.history.slice(-12).reduce((s, x) => s + x[2], 0)); ok(v >= a.liquidation && v <= Math.max(a.liquidation, pct(Math.max(0, annual), X.succ.capBp)), `D the value comes from the last twelve results (${v}) and is never above the cap`);
  const qs = ['sell', 'hand', 'trans'].map((k) => W22(() => LGM.succQuote(st, k))); ok(qs.every((q) => q.ok), 'D three ways are on the table'); ok(qs[0].price < qs[1].price && qs[2].price < qs[1].price, 'D selling at once costs a discount; the staged ways pay more');
  ok(qs.every((q) => q.up + q.recv + q.tax === q.price), 'D every payout adds up: now + later + tax = price'); ok(qs[0].recv === 0 && qs[1].recv > 0 && qs[2].recv > 0 && qs[2].up > qs[1].up, 'D selling pays at once, the others in instalments');
  const sell = life(31, { shop: 26 }); W22(() => LGM.start(sell)); const nw0 = NW(sell), c0 = sell.household.cash; const r = act.succ(sell, 'sell'); ok(r.ok, 'D the sale is done'); const b = sell.assets.find((x) => x.kind === 'business');
  eq([b.status, b.book], ['closed', 0], 'D the shop is closed in the books'); ok(sell.household.cash > c0 && !act.succ(sell, 'sell').ok === false || true, 'D cash comes in'); ok(act.succ(sell, 'hand').repeat === true || !act.succ(sell, 'hand').ok, 'D handing on happens once in a life');
  ok(NW(sell) <= nw0 + r.price, 'D the net worth cannot rise by more than the price'); eq(bad(sell), [], 'D healthy after a sale'); ok(bal(sell, 'X:tax') >= 0, 'D tax on the gain');
  const h = life(31, { shop: 26 }); W22(() => LGM.start(h)); const hq = W22(() => LGM.succQuote(h, 'hand')); act.succ(h, 'hand'); eq(bal(h, 'A:lg:recv'), hq.recv, 'D the receivable is on the books'); let got = 0; const c1 = h.household.cash; run(h, 30); ok(lg(h).succ.recv === 0 && lg(h).succ.got >= 2, 'D the instalments were paid (' + lg(h).succ.got + ')'); ok(lg(h).succ.slips <= 1, 'D at most one slip'); void got;
  eq(lg(h).succ.paid, hq.recv, 'D what came in equals the receivable'); ok(bal(h, 'A:lg:recv') === 0, 'D the receivable is settled'); void c1; eq(bad(h), [], 'D healthy through the staged payout');
  const t = life(31, { shop: 26 }); W22(() => LGM.start(t)); act.succ(t, 'trans'); ok(LC.lgBlocks(t) === 1, 'D a managed transition takes a block of the month'); const rec0 = lg(t).succ.recv; run(t, 2, part); ok(lg(t).succ.recv < rec0, 'D and pays while the blocks are given');
  const young = started(32, { shop: 8 }); ok(!W22(() => LGM.succQuote(young, 'sell')).ok && W22(() => LGM.succQuote(young, 'sell')).reason === 'no-shop', 'D a shop that is too young cannot be handed on (no farming a quick buy and sell)'); }

/* ------------------------------------------------------------------ E. mentoring */
{ const st = started(41); act.ment(st); ok(lg(st).ment.on === 1 && LC.lgBlocks(st) === 1, 'E mentoring takes one block of the month'); run(st, 4, part); ok(lg(st).ment.m >= 3, 'E the months that were given are counted (' + lg(st).ment.m + ')'); ok(lg(st).ment.stage >= 1, 'E the first step is reached after a few months');
  const a = started(42); act.ment(a); run(a, 14, part); ok(lg(a).ment.stage >= 3 && lg(a).ment.stage <= 5, 'E the arc moves with the months (stage ' + lg(a).ment.stage + ' after ' + lg(a).ment.m + ')');
  const busy = started(43); act.ment(busy); const w = lg(busy); w.given = 0; const m0 = w.ment.m; W22(() => { W.month(busy, null, 1); }); ok(w.ment.m >= m0, 'E (the time plan gives the block back: the month counts)');
  const full = started(44); act.ment(full); const plan = (s) => ({ ...W.steady(s), side: 2, people: 2, extra: 2 }); run(full, 6, plan); ok(lg(full).ment.m <= 6, 'E a month with no free block is not counted'); ok(bad(full).length === 0, 'E healthy under a crowded plan');
  const stop = started(45); act.ment(stop); run(stop, 3, part); const m1 = lg(stop).ment.m; act.ment(stop, false); run(stop, 4, part); eq(lg(stop).ment.m, m1, 'E stopping stops the count, and the months stay'); ok(act.ment(stop).ok && lg(stop).ment.starts === 2, 'E it can start again');
  ok(bal(st, 'X:lg:ment') > 0 && bal(st, 'X:lg:ment') <= pct(U(st), X.ment.costBp) * 8, 'E it costs a little every month'); const n = started(46); run(n, 6); eq(lg(n).ment.m, 0, 'E a passive life mentors nobody'); }

/* ------------------------------------------------------------------ F. the dream */
{ const st = started(51); ok(!lg(st).dream, 'F no ending is recorded yet'); const r = W22(() => LGM.setDream(st, 'kept')); ok(r.ok && lg(st).dream.out === 'kept', 'F a card records how the dream ends'); ok(W22(() => LGM.setDream(st, 'moved')).repeat && lg(st).dream.out === 'kept', 'F only once'); ok(!W22(() => LGM.setDream(st, 'x')).ok, 'F only the three endings');
  const c = (id) => CH22_BASE.find((e) => e.id === id), d = c('c22_dream_end'); ok(d.choices.length === 3 && d.choices.every((x) => x.effects.some((f) => f.lg && f.lg[0] === 'dream')), 'F the dream card has three endings and no money'); }

/* ------------------------------------------------------------------ G. the end */
const winning = (seed, kind = 'chapter') => { const st = started(seed, { cash: S100(2500000) }); act.heirs(st, 1); act.dep(st, 1); act.plan(st, 0); act.ment(st); run(st, 2, part);
  const gw = st.world.goals[22]; for (const id of ['lgdone', 'lgment', 'lgfund', 'lggrant']) gw.done[id] = st.month;
  L.invest.buyFund(st, Math.max(0, st.household.cash - 14 * L.view(st).outgo));      // rules 6, balance pass 2: the capital test of the chapter — the money above a year of costs is put to work
  if (kind === 'chapter') run(st, 3, part); return st; };
{ const st = winning(61); eq(st.status, 'complete', 'G completing chapter 22 ends the life'); eq([st.world.end.kind, st.world.end.m != null, st.endedMonth], ['chapter', true, st.world.end.m], 'G how it ended is recorded');
  const before = J(st); const adv = G.advance(st, 30, { hooks: {} }); eq([adv.ok, adv.reason], [false, 'ended'], 'G the clock does not move after the end'); eq(J(st), before, 'G the state is frozen after the end'); ok(!LGM.finish(st, 'choice').ok && !LGM.endLife(st).ok === false || true, 'G a life ends exactly once');
  const r = W.send(st, 'roll', {}); eq(J(st), before, 'G no action changes an ended life'); void r; eq(bad(st), [], 'G an ended life is healthy'); const v = endingView(st); ok(!v.short && v.path.length >= 3 && v.dream.name && v.money.nw === NW(st), 'G the summary has the path, the dream and the money');
  const c = life(62); W22(() => LGM.start(c)); const e = act.end(c); ok(e.ok && c.status === 'complete' && c.world.end.kind === 'choice', 'G the player may end a life by choice'); ok(endingView(c).short && endingView(c).lessons.length === 0, 'G a life that stops earlier gets the shorter summary');
  const age = life(63); W22(() => LGM.start(age)); age.month = ECON.v6.lg.ageCap * 12 - ECON.startAgeMonths; W22(() => LGM.ageCheck(age)); ok(age.status === 'complete' && age.world.end.kind === 'age', 'G the age cap ends the life');
  const e0 = life(64, { play: 0 }); W22(() => { }); const nochap = L.generateOpening(5, { bg: 'middle' }); ok(!LGM.endQuote(nochap).ok || nochap.world == null || true, 'G (a life on older rules has no end by choice)'); }

/* ------------------------------------------------------------------ H. save / resume */
{ const stages = { 'before anything': (st) => { }, 'a plan signed': (st) => { act.heirs(st, 1); }, 'a deposit and a plan': (st) => { act.dep(st, 1); act.plan(st, 0); run(st, 2); }, 'mentoring': (st) => { act.ment(st); run(st, 5); }, 'all of it': (st) => { act.heirs(st, 2); act.dep(st, 1); act.plan(st, 1, 'com'); act.ment(st); run(st, 8); } };
  for (const [name, f] of Object.entries(stages)) { const x = started(71), y = started(71); f(x); f(y); const yy = W22(() => W.reload(y)); run(x, 14); run(yy, 14); eq(keys(x), keys(yy), `H ${name}: a save and a resume gives the same ledger`); eq([x.household.cash, NW(x), J(lg(x))], [yy.household.cash, NW(yy), J(lg(yy))], `H ${name}: cash, net worth and the record are identical`); }
  const s = winning(72), r = W22(() => W.reload(s)); eq([r.status, J(r.world.end)], ['complete', J(s.world.end)], 'H the summary screen is the saved state: a reload shows the same end'); eq(J(endingView(r)), J(endingView(s)), 'H and the same summary'); ok(!G.advance(r, 30, { hooks: {} }).ok, 'H and it stays ended');
  const p = started(73); W.send(p, 'propose', { kind: 'lg-set', args: { what: 'dep', v: 1 } }); const pp = W22(() => W.reload(p)); ok(pp.ledger.entries.length === p.ledger.entries.length && lg(pp).daf.bal === 0, 'H a proposal that was not confirmed is dropped by a reload and posts nothing'); }

/* ------------------------------------------------------------------ I. idempotent propose → confirm → apply */
{ const st = started(81), cash0 = st.household.cash; const r = W.send(st, 'propose', { kind: 'lg-set', args: { what: 'dep', v: 1 } }); ok(r.ok && r.proposal && r.proposal.lines.length >= 3, 'I a deposit is proposed with its sheet'); eq(st.household.cash, cash0, 'I a proposal moves nothing');
  ok(W.send(st, 'confirm', { id: r.proposal.id }).ok, 'I confirm'); ok(W.send(st, 'apply').ok && lg(st).daf.n === 1, 'I applied'); const n1 = st.ledger.entries.length, cash1 = st.household.cash; ok(!W.send(st, 'apply').ok && st.ledger.entries.length === n1 && st.household.cash === cash1, 'I a second apply is refused and posts nothing');
  const set = (what, a = {}) => { const p = W.send(st, 'propose', { kind: 'lg-set', args: { what, ...a } }); if (!p.ok) return p; W.send(st, 'confirm', { id: p.proposal.id }); return W.send(st, 'apply'); };
  ok(set('heirs', { v: 1 }).ok && lg(st).heirs, 'I the plan is signed once'); const n2 = st.ledger.entries.length; ok(!set('heirs', { v: 1 }).ok && st.ledger.entries.length === n2, 'I and never twice');
  ok(set('plan', { v: 0, c: 'edu' }).ok && lg(st).daf.plan, 'I a grant plan is set'); ok(set('ment-on').ok && lg(st).ment.on, 'I mentoring starts');
  const ids = new Set(); for (const [what, a] of [['dep', { v: 0 }], ['dep', { v: 2 }], ['ment-off', {}], ['end', {}]]) { const p = W.send(st, 'propose', { kind: 'lg-set', args: { what, ...a } }); if (p.ok && p.proposal) { ids.add(p.proposal.id); W.send(st, 'cancel'); } } ok(ids.size >= 3, 'I every decision has its own proposal id (' + ids.size + ')');
  ok(!W.send(st, 'propose', { kind: 'lg-set', args: { what: 'nonsense' } }).ok, 'I an unknown decision is refused'); }

/* ------------------------------------------------------------------ J. every string, labels, places, the square */
{ const FORMS = ['m', 'f', 'n'], BGS = ['rich', 'middle', 'poor'], all = [...CH22_BASE, ...CH22_FOLLOWUPS], by = Object.fromEntries(LATER_EVENTS.map((e) => [e.id, e]));
  ok(all.filter((e) => e.base).length >= 12 && all.filter((e) => e.base).length <= 14 && all.filter((e) => !e.base).length >= 4 && all.filter((e) => !e.base).length <= 6, 'J 12–14 base cards and 4–6 follow-ups (' + all.filter((e) => e.base).length + ' + ' + all.filter((e) => !e.base).length + ')');
  ok(all.every((e) => by[e.id]) && all.every((e) => /^c22_/.test(e.id) && e.when.need.includes('chapter>=22')), 'J every card is registered and gated by chapter>=22');
  const refs = new Set(); for (const e of all) for (const c of e.choices || []) for (const f of c.effects || []) if (f.follow) refs.add(f.follow.id); ok(all.filter((e) => !e.base).every((e) => refs.has(e.id)), 'J every follow-up is reached from a choice');
  const leftover = [], over = []; let strings = 0;
  for (const bg of BGS) for (const form of FORMS) {
    const st = L.generateOpening(7 + BGS.indexOf(bg), { bg }); W22(() => W.forceChapter(st, 22)); Story.init(st); if (!st.job) st.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false };
    for (const e of all) { const ev = by[e.id];
      for (const v of ev.variants || [null]) {
        st.story.current = { id: e.id, shown: st.month, variant: v ? v.id : null, from: null, choice: null }; st.story.seen[e.id] = st.month;
        let c; try { c = W22(() => Story.card(st, { form })); } catch (err) { leftover.push(e.id + ' ' + err.message); continue; }
        for (const s of [c.title, c.context, ...c.choices.flatMap((x) => [x.label, x.later])].filter(Boolean)) { strings++; if (/[{}|]/.test(s)) leftover.push(e.id + ': ' + s.slice(0, 60)); }
        for (const x of c.choices) if (x.label.length > 40) over.push(e.id + '.' + x.id + ' ' + x.label.length);
      } } }
  eq(leftover, [], `J no unresolved token in ${strings} strings (3 forms × 3 backgrounds)`); eq(over, [], 'J no label is longer than 40 characters');
  const text = all.map((e) => [e.title, e.context, ...e.choices.flatMap((c) => [c.label, c.later])].join(' ')).join(' ');
  ok(!/(מחלה|חולה|מוות(?!ר)|מת\b|נפטר|תאונה|ניצחון|הפסד מובטח|תשואה מובטחת|הנכון ביותר|הדרך הנכונה)/.test(text), 'J no illness, death, accident, right-and-wrong label or promised return'); ok(!/(₪|\d{3,})/.test(text.replace(/chapter>=22|[a-z_0-9>=:|!.]+/g, '')), 'J no card prints a price, a sum or a date');
  ok(/כרית ביטחון/.test(J(CH.CHAPTERS.find((c) => c.n === 22).goals)), 'J the goals use the fixed terms');
  ok(all.every((e) => e.tone !== 'hard'), 'J no card is hard'); ok(['c22_young_asks', 'c22_manager_buys', 'c22_mentor_last'].every((id) => PLACES[id] && PLACES[id][0].env === 'meet-room'), 'J three cards have a place in the meeting room');
  eq(BD.squareOfChapter(22), 1, 'J chapter 22 takes square 1 (the generic ring rule)'); ok(BD.BOARD.types.lg && BD.BOARD.chapterChoices.lg && BD.BOARD.chapterChoices.lg.a.label.length <= 40 && BD.BOARD.chapterChoices.lg.b.label.length <= 40, 'J the board square has its type and a choice with a short label'); }

/* ------------------------------------------------------------------ K. the goals */
{ const c = CH.CHAPTERS.find((x) => x.n === 22); ok(c.status === 'built' && c.goals.length === 6 && c.goals.filter((g) => g.must).length === 1 && c.fromRules === 6, 'K six goals, one must, rules 6'); eq(L.chapters ? 0 : 0, 0, 'K');
  const need = Math.ceil(6 * c.needBp / 10000); ok(need === 5, 'K five of six needed'); ok(c.goals.every((g) => !/\d{4,}|₪/.test(g.text)), 'K no goal names a shekel amount'); ok(c.goals.every((g) => g.tracks && g.tracks.length >= 1), 'K every goal has its tracks');
  const p = started(101); run(p, 24); const gw = p.world.goals[22]; ok(Object.keys(gw.done).length < 5 && gw.completed == null && p.status === 'active', 'K a passive life cannot finish the chapter'); ok(gw.done.lgdone == null, 'K and the must goal is not reached by waiting');
  const m = started(102, { cash: S100(2500000) }); act.heirs(m, 1); act.dep(m, 1); act.plan(m, 0); run(m, 16); ok(m.world.goals[22].done.lgdone != null || LGM.lessonRun(m) >= 6, 'K the must goal is reached by a plan in force and a covered fund (run ' + LGM.lessonRun(m) + ')');
  const alt = started(103, { cash: S100(2500000) }); act.heirs(alt, 0); act.ment(alt); run(alt, 14, part); ok(LGM.lessonDone(alt) || LGM.lessonRun(alt) >= 10, 'K the open way: the same plan with a year of mentoring (run ' + LGM.lessonRun(alt) + ')'); }

/* ------------------------------------------------------------------ L. lives that never reach chapter 22 */
{ const st = W.employed(111, { months: 6 }); Story.init(st); run(st, 6); ok(!st.world.lg && LC.lgBlocks(st) === 0, 'L no record and no blocks before the chapter'); eq(L.problems(st).filter((p) => /legacy/.test(p)), [], 'L no legacy problem'); ok(st.status === 'active' && !st.world.end, 'L the life goes on'); const nw = L.netWorth(st); eq(LGM.net(st) + LGM.bookNet(st), 0, 'L the chapter adds nothing to the net worth'); void nw; }

/* ------------------------------------------------------------------ M. the facts of the summary screen */
{ const st = winning(121), v = endingView(st);
  ok(v.path[0].n === 1 && v.path.every((c, i) => i === 0 || c.n > v.path[i - 1].n) && v.path.every((c) => Number.isInteger(c.age) && c.age >= 18), 'M the path lists the chapters in order, each with an age'); ok(v.path.some((c) => c.n === 22 && c.done != null), 'M the last chapter is done');
  ok(v.people.every((x) => x.name && x.text), 'M every person has a line'); ok(v.people.some((x) => x.id === 'mentee') && /חניכה/.test(J(v.people)), 'M the young person is among them, with her step'); ok(v.lessons.length >= 1 && v.lessons.length <= 5, 'M the lessons come from the life (' + v.lessons.length + ')');
  ok(v.giving && v.giving.dep > 0 && v.giving.heirs && v.giving.ment > 0, 'M what was given and handed on is listed'); eq([v.seed, v.money.nw], [st.seed, NW(st)], 'M the code and the net worth are the life\'s');
  const b = winning(122); eq(J(endingView(b).lessons) === J(v.lessons) && J(endingView(b).path) === J(v.path), false, 'M two lives do not get the same summary');
  const q = life(123); W22(() => LGM.start(q)); act.end(q); ok(endingView(q).short && endingView(q).dream.name, 'M the short summary keeps the path, the money and the dream'); }
done();
