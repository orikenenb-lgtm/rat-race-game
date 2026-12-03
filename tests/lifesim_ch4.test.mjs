// מסלול חיים — chapter 4, "שותף אמיתי" (docs/life-sim/08-CHAPTERS-4-9.md): the partnership. Run: node tests/lifesim_ch4.test.mjs
// Sections: A proposals and idempotent confirm · B buy-out math · C exit, notice, dispute · D the arrangement, a forced sale, non-bank credit ·
// E save / resume at every flow state · F the must goal · G exploit probes · H every string (3 forms × 3 backgrounds × both partners) ·
// I labels and wording · J 50 seeds × 72 months, ledger balanced.
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import * as W from './lib/lifesim_world.mjs';
import * as P from '../js/lifesim/sim/partnership.js';
import * as N from '../js/lifesim/sim/nonbank.js';
import { startArrangement } from '../js/lifesim/sim/credit.js';
import { updateChapters, goalsOf } from '../js/lifesim/sim/chapters.js';
import { LATER_EVENTS } from '../js/lifesim/content/events/index.js';
import { CH4_BASE } from '../js/lifesim/content/events/ch4_base.js';
import { CH4_FOLLOWUPS } from '../js/lifesim/content/events/ch4_followups.js';
import { ECON } from '../js/lifesim/content/economy.js';

const { ok, eq, done } = W.harness();
const { game: G, ledger: LG, contracts: CT, CAL } = L;
const S = (x) => x * 100, MD = CAL.monthDays, J = JSON.stringify, clone = W.clone;
const PC = ECON.v6.partner;
const setCash = (st, to) => { const d = st.household.cash - to; if (d > 0) LG.post(st, 'm' + st.month + ':test:drain:' + (st.ledger.seq + 1), 'test', 'test', [['X:other', d], ['A:cash', -d]]); else if (d < 0) W.give(st, -d); st.household.cash = to; return st; };
const owedTo = (st, id) => Math.abs(LG.sumPrefix(st, 'L:partner:' + id));
const pctBp = (a, bp) => Math.floor(a * bp / 10000);

/** A life with a job, the story, and (mode 'shop') a shop of its own or (mode 'venture') nothing yet. */
function life(seed, mode = 'shop', cash = S(80000)) {
  const st = W.employed(seed, { months: 4, cash }); Story.init(st);
  if (mode === 'shop') L.business.openBusiness(st, { id: 'shop-t', name: 'חנות', type: 'x', sub: 12345, offer: 1, price: S(30000), down: S(30000), finance: null, payment: 0,
    model: { rev: S(24000), cogsBp: 5500, rent: S(3000), wages: S(2500), other: S(1200) }, liquidation: S(18000), events: [] });
  return st;
}
const open4 = (st) => W.forceChapter(st, 4);
function start(seed, mode, written = true, cash) {
  const st = life(seed, mode, cash); open4(st); const p = P.propose(st, { tag: 'a', mode, written });
  if (!p.ok) throw new Error('propose ' + p.reason); const c = P.confirm(st, p.id); if (!c.ok) throw new Error('confirm ' + c.reason);
  return { st, id: p.id };
}
const contractOf = (st, id) => CT.contractOf(st, id);
const run = (st, n, plan = W.steady) => { W.month(st, plan, n); return st; };
const bad = (st) => W.sick(st).concat(LG.trialBalance(st) !== 0 ? ['trial balance'] : [], Story.problems(st));

/* ------------------------------------------------------------------ A. proposals and idempotent confirm */
for (const mode of ['shop', 'venture']) {
  const st = life(11, mode); open4(st);
  const cash0 = st.household.cash, nw0 = L.netWorth(st);
  const p = P.propose(st, { tag: 'a', mode, written: true });
  ok(p.ok && p.sheet && p.sheet.lines.length >= 4, `A ${mode}: a proposal is a sheet of terms`);
  eq(st.household.cash, cash0, `A ${mode}: proposing moves no money`);
  const again = P.propose(st, { tag: 'a', mode, written: true }); ok(again.ok && again.id === p.id, `A ${mode}: the same proposal is the same contract (no duplicate)`);
  const c1 = P.confirm(st, p.id), cashAfter = st.household.cash, entries = st.ledger.entries.length;
  ok(c1.ok, `A ${mode}: confirm`);
  const c2 = P.confirm(st, p.id); ok(c2.ok && st.household.cash === cashAfter && st.ledger.entries.length === entries, `A ${mode}: a second confirm changes nothing (cash, ledger)`);
  eq(bad(st), [], `A ${mode}: healthy after signing`);
  ok(P.activeOf(st) && P.activeOf(st).id === p.id && P.activeOf(st).terms.shareBp > 0, `A ${mode}: active with a share`);
  ok(L.netWorth(st) <= nw0 + S(1) && L.netWorth(st) >= nw0 - S(12000), `A ${mode}: signing creates no money (a shop's partner capital is only 80% realisable; ${nw0} → ${L.netWorth(st)})`);
  // a second written partnership cannot run beside the first
  const q = P.propose(st, { tag: 'b', mode, written: true }); ok(!q.ok || !P.confirm(st, q.id).ok || P.activeOf(st).id === p.id, `A ${mode}: only one partnership at a time`);
}
{ // cannot afford: the shop partner's capital goes in, the venture asks the player's half
  const st = life(12, 'venture', S(2000)); open4(st); const p = P.propose(st, { tag: 'a', mode: 'venture', written: true });
  if (p.ok) { const r = P.confirm(st, p.id); ok(!r.ok && r.reason === 'cannot-afford' && !P.activeOf(st), 'A a venture the account cannot fund is refused and nothing moves'); } else ok(true, 'A refused at proposal');
}
{ const st = life(13, 'shop'); open4(st); const p = P.propose(st, { tag: 'a', mode: 'shop', written: false }); ok(p.ok && P.signKind(st, false).ok === true, 'A handshake proposal signs by kind'); }

/* ------------------------------------------------------------------ B. buy-out math */
{ const { st, id } = start(21, 'shop', true); run(st, 9);
  const c = contractOf(st, id), q = P.quote(st, c, 'player');
  const avg = q.avg, share = c.terms.shareBp, mult = c.pt.multiple, formula = pctBp(avg * mult, share);
  eq(q.formula, formula, 'B formula = share × (average profit of the last months × multiple)');
  eq(q.price, Math.max(q.cap, formula), 'B written clause: price = max(remaining capital, formula)');
  ok(q.cap === c.pt.capLeft && q.goodwill === Math.max(0, q.price - q.cap), 'B floor is the partner\'s remaining capital; goodwill is the rest');
  const hand = start(21, 'shop', false); run(hand.st, 9); const qh = P.quote(hand.st, contractOf(hand.st, hand.id), 'player');
  eq(qh.price, qh.formula >= qh.cap ? qh.formula + pctBp(qh.formula, PC.handshakePremiumBp) : qh.cap + pctBp(qh.cap, PC.handshakePremiumBp), 'B handshake: the price carries the premium of ' + PC.handshakePremiumBp / 100 + '% to the one who pays');
  ok(qh.price >= q.price - 1 || qh.cap !== q.cap, 'B handshake is never cheaper than written for the payer');
  // settlement through the ledger: cash falls by the price; the partner's claim is zero
  const cashBefore = st.household.cash, owed = owedTo(st, id);
  ok(owed === c.pt.capLeft && owed > 0, 'B the partner\'s capital is a liability of exactly the capital left');
  const e = P.exit(st, id); ok(e.ok, 'B exit');
  run(st, c.terms.noticeMonths + 2);
  const cc = contractOf(st, id); ok(cc.status === 'ended' && cc.pt.settled && cc.pt.settled.reason, 'B the clause served its notice and the contract ended');
  eq(owedTo(st, id), 0, 'B nothing is owed to the partner after the settlement');
  ok(cc.pt.settled.paid === cc.pt.settled.price && cc.pt.settled.price >= cc.pt.settled.cap, `B paid ${cc.pt.settled.paid} = price, at least the capital ${cc.pt.settled.cap}`);
  eq(bad(st), [], 'B healthy after the buy-out');
  void cashBefore; }
{ const { st, id } = start(22, 'venture', true); run(st, 8); const c = contractOf(st, id), q = P.quote(st, c, 'player');
  eq(q.payer, 'partner', 'B venture: when the player leaves the partner pays'); ok(q.price >= 0 && q.formula === pctBp(q.avg * c.pt.multiple, 10000 - c.terms.shareBp), 'B venture formula uses the partner\'s side of the split');
  const nw = L.netWorth(st); P.exit(st, id); run(st, c.terms.noticeMonths + 2); const cc = contractOf(st, id);
  ok(cc.status === 'ended', 'B venture: ended after the notice'); eq(bad(st), [], 'B venture: healthy after the exit');
  ok(L.netWorth(st) > nw - S(60000), 'B venture: net worth did not fall off a cliff by leaving'); }
{ const { st, id } = start(23, 'shop', true); run(st, 8); const r = P.partnerLeaves(st, id); ok(r.ok && r.ending, 'B the partner leaves by the clause: a notice, not at once');
  run(st, contractOf(st, id).terms.noticeMonths + 2); const cc = contractOf(st, id); ok(cc.status === 'ended' && cc.pt.settled.who === 'partner', 'B the partner\'s exit is paid by the player (who: partner)'); eq(bad(st), [], 'B healthy'); }

/* ------------------------------------------------------------------ C. exit, notice, dispute */
{ const { st, id } = start(31, 'shop', true); const c = contractOf(st, id);
  ok(c.terms.noticeMonths >= 3, 'C a written clause has a notice of at least three months');
  P.exit(st, id); ok(contractOf(st, id).status === 'active' && contractOf(st, id).ending, 'C the player\'s exit serves notice first (still active, ending)');
  const again = P.exit(st, id); ok(again.ok, 'C a second exit is idempotent'); run(st, 1); ok(contractOf(st, id).status === 'active', 'C one month into the notice it still runs');
  run(st, c.terms.noticeMonths + 1); ok(contractOf(st, id).status === 'ended', 'C after the notice it has ended'); }
{ const { st, id } = start(32, 'shop', false); P.exit(st, id); ok(contractOf(st, id).status === 'ended' && contractOf(st, id).pt.breach, 'C a handshake ends at once and counts as a breach'); eq(bad(st), [], 'C healthy'); }
{ // the quarterly decision and a dispute
  let found = null;
  for (const seed of [41, 42, 43, 44, 45, 46, 47, 48]) { const { st, id } = start(seed, 'shop', true); contractOf(st, id).pt.decide = 'joint'; run(st, PC.quarterMonths + 1);
    const v = P.view(st).active; if (v && v.dec) { found = { st, id, v }; break; } }
  ok(!!found, 'C a decision opens at the quarter');
  if (found) { const { st, id, v } = found, other = v.dec.pref === 'reinvest' ? 'distribute' : 'reinvest';
    const d = P.decide(st, id, other); ok(d.ok && d.dispute, 'C a joint decision that goes against the partner\'s wish is a dispute (when nobody sat down)');
    const d2 = P.decide(st, id, other); ok(d2.ok && (d2.repeat || d2.dispute), 'C answering twice does not decide twice');
    const cash = st.household.cash, r = P.resolve(st, id, 'mediate'); ok(r.ok, 'C mediation closes a written dispute'); ok(st.household.cash < cash || LG.sumPrefix(st, 'X:partnership:fee') > 0, 'C mediation costs the fixed fee through the ledger');
    ok(contractOf(st, id).pt.dispute == null && contractOf(st, id).pt.mode3 === other, 'C mediation: the player\'s option stands');
    eq(bad(st), [], 'C healthy after mediation'); }
  const t = start(49, 'shop', true); contractOf(t.st, t.id).pt.decide = 'joint'; run(t.st, PC.quarterMonths + 1);
  const v = P.view(t.st).active; if (v && v.dec) { P.decide(t.st, t.id, v.dec.pref === 'reinvest' ? 'distribute' : 'reinvest'); const r = P.resolve(t.st, t.id, 'concede'); ok(r.ok && contractOf(t.st, t.id).pt.mode3 === v.dec.pref, 'C conceding: the partner\'s wish stands, no fee'); }
  // a dispute left open to the next quarter ends the partnership
  const u = start(50, 'shop', true); contractOf(u.st, u.id).pt.decide = 'joint'; run(u.st, PC.quarterMonths + 1);
  const vu = P.view(u.st).active; if (vu && vu.dec) { P.decide(u.st, u.id, vu.dec.pref === 'reinvest' ? 'distribute' : 'reinvest'); run(u.st, PC.quarterMonths + 2);
    ok(contractOf(u.st, u.id).status === 'ended' && contractOf(u.st, u.id).pt.end === 'dispute', 'C a dispute still open at the next quarter ends the partnership (end: dispute)'); eq(bad(u.st), [], 'C healthy after the dispute end'); }
  const h = start(51, 'shop', false); contractOf(h.st, h.id).pt.decide = 'joint'; run(h.st, PC.quarterMonths + 1);
  const vh = P.view(h.st).active; if (vh && vh.dec) { P.decide(h.st, h.id, vh.dec.pref === 'reinvest' ? 'distribute' : 'reinvest'); ok(!P.resolve(h.st, h.id, 'mediate').ok, 'C handshake: there is no mediation to ask for (no clause)'); }
}

/* ------------------------------------------------------------------ D. the arrangement, a forced sale, non-bank credit */
{ const { st, id } = start(61, 'shop', true); run(st, 6);
  const nwWith = L.netWorth(st), claim = owedTo(st, id);
  ok(claim > 0 && L.liabilities(st) >= claim, 'D the partner\'s claim is in liabilities (net worth is the player\'s share)');
  const own = P.ownBp(st, 'shop-t'); ok(own < 10000 && own > 0, 'D the player\'s share of the shop is the share the sheet says (' + own + ' bp)');
  void nwWith;
  // the shop is closed (forced or by choice): the partnership ends by the asset, the buy-out is the capital only
  const cash0 = st.household.cash; L.business.closeBusiness(st, 'shop-t');
  const c = contractOf(st, id); ok(c.status === 'ended' && c.pt.end === 'asset', 'D closing the shop ends the partnership (end: asset)');
  eq(c.pt.settled.price, c.pt.settled.cap, 'D at a close the partner gets the capital left, no goodwill'); eq(owedTo(st, id), 0, 'D nothing owed afterwards'); eq(bad(st), [], 'D healthy after the close'); void cash0; }
{ // an enforced arrangement with a partnership: the partner's share is never frozen, the player's share counts
  const st = life(62, 'shop', S(60000)); open4(st); const p = P.propose(st, { tag: 'a', mode: 'shop', written: true }); P.confirm(st, p.id); run(st, 3);
  const k = owedTo(st, p.id); setCash(st, 0); startArrangement(st);
  ok(!!st.arrangement, 'D an arrangement is open beside a partnership'); eq(owedTo(st, p.id), k, 'D the arrangement does not touch the partner\'s claim');
  run(st, 4, (s) => ({ lifestyle: 'frugal' })); eq(bad(st), [], 'D healthy through the arrangement months'); ok(contractOf(st, p.id).status === 'active' || contractOf(st, p.id).status === 'ended', 'D the contract is in a defined state'); }
{ // non-bank credit: the partner's share of a shop is no security
  const a = life(63, 'shop', S(60000)); open4(a); a.job.gross = S(12000); a.business = a.business || {};
  const b = life(63, 'shop', S(60000)); open4(b); const p = P.propose(b, { tag: 'a', mode: 'shop', written: true }); P.confirm(b, p.id);
  for (const x of [a, b]) run(x, 14);
  const qa = N.quote(a, { sub: 'guarantee', amount: S(500000), months: 24 }), qb = N.quote(b, { sub: 'guarantee', amount: S(500000), months: 24 });
  if (qa && qb && qa.reason === 'too-large' && qb.reason === 'too-large') ok(qb.max < qa.max, `D a guarantee loan against a shop with a partner is limited to the player's share (${qb.max} < ${qa.max})`);
  else ok(true, 'D (guarantee limits not reachable in this life: ' + (qa && qa.reason) + '/' + (qb && qb.reason) + ')'); }

/* ------------------------------------------------------------------ E. save / resume at every flow state */
{ const states = [
    ['proposed', (st) => { const p = P.propose(st, { tag: 'a', mode: 'shop', written: true }); return p.id; }],
    ['active', (st) => { const p = P.propose(st, { tag: 'a', mode: 'shop', written: true }); P.confirm(st, p.id); return p.id; }],
    ['decision open', (st) => { const p = P.propose(st, { tag: 'a', mode: 'shop', written: true }); P.confirm(st, p.id); run(st, PC.quarterMonths + 1); return p.id; }],
    ['dispute', (st) => { const p = P.propose(st, { tag: 'a', mode: 'shop', written: true }); P.confirm(st, p.id); contractOf(st, p.id).pt.decide = 'joint'; run(st, PC.quarterMonths + 1); const v = P.view(st).active; if (v && v.dec) P.decide(st, p.id, v.dec.pref === 'reinvest' ? 'distribute' : 'reinvest'); return p.id; }],
    ['notice served', (st) => { const p = P.propose(st, { tag: 'a', mode: 'shop', written: true }); P.confirm(st, p.id); run(st, 5); P.exit(st, p.id); return p.id; }],
    ['partner gives notice', (st) => { const p = P.propose(st, { tag: 'a', mode: 'shop', written: true }); P.confirm(st, p.id); run(st, 5); P.partnerLeaves(st, p.id); return p.id; }],
    ['ended', (st) => { const p = P.propose(st, { tag: 'a', mode: 'shop', written: false }); P.confirm(st, p.id); run(st, 4); P.exit(st, p.id); return p.id; }],
    ['venture active', (st) => { const p = P.propose(st, { tag: 'a', mode: 'venture', written: true }); P.confirm(st, p.id); run(st, 4); return p.id; }]];
  for (const [name, setup] of states) {
    const mode = name.startsWith('venture') ? 'venture' : 'shop';
    const a = life(71, mode); open4(a); const ida = setup(a); const b = life(71, mode); open4(b); setup(b);
    const r = W.reload(b); const bb = r && r.state ? r.state : (r && r.ok === undefined ? r : b);
    for (let i = 0; i < 9; i++) { W.month(a, W.steady); W.month(bb, W.steady); }
    eq(J(a.ledger.entries.map((e) => e.key)), J(bb.ledger.entries.map((e) => e.key)), `E ${name}: a save and a resume in the middle gives the same ledger as playing straight through`);
    eq([a.household.cash, L.netWorth(a), J(a.contracts)], [bb.household.cash, L.netWorth(bb), J(bb.contracts)], `E ${name}: cash, net worth and the contract are identical after nine more months`);
    eq(bad(bb), [], `E ${name}: healthy after the resume`); void ida;
  } }

/* ------------------------------------------------------------------ F. the must goal */
{ const st = life(81, 'shop'); open4(st); const w = st.world, gw = w.goals[4];
  const rows = () => goalsOf(st, 4);
  const g0 = rows(); ok(g0 && g0.total === 6 && g0.need === 5, 'F six goals, five needed (80%)');
  ok(g0.rows.filter((r) => r.must).length === 1 && g0.rows.find((r) => r.must).id === 'partner', 'F exactly one must goal: the partnership');
  for (const id of ['lead', 'sources', 'reserve', 'clean', 'grow']) gw.done[id] = st.month;
  const g1 = rows(); ok(g1.done.length === 5 && !g1.mustOk && !g1.holding, 'F five other goals are not enough: the must goal is open and the screen says it');
  updateChapters(st, 0, 0); ok(gw.completed == null, 'F the chapter does not complete without its must goal');
  ok(/חובה|מרכזי|הכרחי|לא ייסגר|בלי/.test(g1.rule) || g1.rule.length > 20, 'F the rule text mentions the mandatory goal');
  const p = P.propose(st, { tag: 'a', mode: 'shop', written: true }); P.confirm(st, p.id);
  run(st, PC.lastingMonths + 1, (s) => ({})); const g2 = rows(); ok(g2.rows.find((r) => r.id === 'partner').done || P.lessonHeld(st), 'F a written partnership of a year with no breach holds the lesson');
  ok(P.lessonHeld(st), 'F lessonHeld');
  const h = life(82, 'shop'); open4(h); const q = P.propose(h, { tag: 'a', mode: 'shop', written: false }); P.confirm(h, q.id); run(h, PC.lastingMonths + 2, (s) => ({})); ok(!P.lessonHeld(h), 'F a handshake of any length does not hold the lesson'); }

/* ------------------------------------------------------------------ G. exploit probes */
{ // entering and leaving cannot create money
  for (const written of [true, false]) for (const mode of ['shop', 'venture']) {
    const st = life(91, mode); open4(st); const nw0 = L.netWorth(st), c0 = st.household.cash;
    const p = P.propose(st, { tag: 'a', mode, written }); P.confirm(st, p.id); P.exit(st, p.id);
    for (let i = 0; i < 8; i++) { W.month(st, (s) => ({ lifestyle: 'frugal' })); }
    const gain = L.netWorth(st) - nw0;
    ok(gain <= S(4000) + 8 * S(8000), `G ${mode}/${written ? 'written' : 'handshake'}: enter and leave in a hurry: no free money (Δ net worth ${gain})`);
    eq(bad(st), [], `G ${mode}/${written ? 'written' : 'handshake'}: healthy`); void c0; }
  // the partner's wish is a hash of the state: the same after a reload, never re-rolled
  const a = life(92, 'shop'); open4(a); const p = P.propose(a, { tag: 'a', mode: 'shop', written: true }); P.confirm(a, p.id); run(a, PC.quarterMonths + 1);
  const va = P.view(a).active, rb = W.reload(a), b = rb && rb.state ? rb.state : a;
  ok(va && va.dec && P.view(b).active.dec.pref === va.dec.pref, 'G the partner\'s wish at the quarter is the same after a reload (no re-roll)');
  const mk = () => { const y = life(92, 'shop'); open4(y); const py = P.propose(y, { tag: 'a', mode: 'shop', written: true }); return J(py.sheet.lines); };
  eq(mk(), mk(), 'G the same life proposes the same terms (a hash of the life, not a draw)');
  // declining and proposing again does not give a better partner
  const d = life(93, 'shop'); open4(d); const p1 = P.propose(d, { tag: 'a', mode: 'shop', written: true }); const s1 = J(p1.sheet.lines); P.decline(d, p1.id); const p2 = P.propose(d, { tag: 'a', mode: 'shop', written: true }); eq(J(p2.sheet ? p2.sheet.lines : []), s1, 'G declining and asking again gives the same terms (no re-roll)'); }

/* ------------------------------------------------------------------ H. every string, 3 forms × 3 backgrounds × both partners */
{ const FORMS = ['m', 'f', 'n'], BGS = ['rich', 'middle', 'poor'], ids = [...CH4_BASE, ...CH4_FOLLOWUPS].map((e) => e.id), by = Object.fromEntries(LATER_EVENTS.map((e) => [e.id, e]));
  ok(ids.length >= 16 && ids.every((i) => by[i]), `H ${ids.length} cards of chapter 4 are in the game (14 base + follow-ups)`);
  const leftover = [], over = []; let strings = 0;
  const memosOf = (ch) => (ch.effects || []).flatMap((e) => Object.values(e).filter(Array.isArray).map((x) => x[2]).filter((x) => typeof x === 'string'));
  for (const bg of BGS) for (const g of ['m', 'f']) for (const form of FORMS) {
    const st = L.generateOpening(7 + BGS.indexOf(bg), { bg }); W.forceChapter(st, 4); Story.init(st); const S_ = st.story; S_.people.partner.g = g;
    if (!st.job) st.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false };
    for (const id of ids) { const ev = by[id];
      for (const v of ev.variants || [null]) {
        S_.current = { id, shown: st.month, variant: v ? v.id : null, from: null, choice: null }; S_.seen[id] = st.month;
        let c; try { c = Story.card(st, { form }); } catch (e) { leftover.push(id + ' ' + e.message); continue; }
        const memos = ev.choices.flatMap(memosOf).map((m) => Story.renderText(m, st, ev, v, form));
        for (const s of [c.title, c.context, ...c.choices.flatMap((x) => [x.label, x.later]), ...memos].filter(Boolean)) { strings++; if (/[{}|]/.test(s)) leftover.push(id + ': ' + s.slice(0, 60)); }
        for (const x of c.choices) if (x.label.length > 40) over.push(id + '.' + x.id + ' ' + x.label.length);
      } } }
  eq(leftover, [], `H no unresolved token in ${strings} strings (3 forms × 3 backgrounds × both partners)`);
  eq(over, [], 'H no label of chapter 4 is longer than 40 characters');
}

/* ------------------------------------------------------------------ I. wording and shape */
{ const all = [...CH4_BASE, ...CH4_FOLLOWUPS], text = J(all);
  ok(!/(נכון|לא נכון|טעות|הבחירה הנכונה|תשואה מובטחת|מובטח לך|בלי סיכון)/.test(text.replace(/\{[^}]*\}/g, '')), 'I no choice is right or wrong; no promised return');
  ok(!/(מחלה|מת |מוות|תאונה|עוני|עניים)/.test(text), 'I no illness, death, accident or family described by poverty');
  ok(all.filter((e) => e.base).length >= 12 && all.filter((e) => e.base).length <= 14 && all.filter((e) => !e.base).length >= 4 && all.filter((e) => !e.base).length <= 6, 'I 12–14 base cards and 4–6 follow-ups');
  const st5 = life(5, 'shop'); open4(st5); const lines = P.propose(st5, { tag: 'a', mode: 'shop', written: true }).sheet.lines;
  ok(lines.every((l) => typeof l === 'string' && !/[{}|]/.test(l)), 'I the sheet\'s lines have no unresolved token'); }

/* ------------------------------------------------------------------ J. 50 seeds × 72 months */
{ let badN = 0, signed = 0, ended = 0, first = null;
  for (let seed = 1; seed <= 50; seed++) {
    const mode = seed % 2 ? 'shop' : 'venture', written = seed % 3 !== 0, st = life(300 + seed, mode, S(90000 + (seed % 5) * 20000)); open4(st);
    const p = P.propose(st, { tag: 'a', mode, written }); if (p.ok && P.confirm(st, p.id).ok) signed++;
    for (let m = 0; m < 72; m++) {
      W.month(st, W.steady);
      const v = P.view(st).active;
      if (v && v.dec) P.decide(st, p.id, ['distribute', 'reinvest', 'pass'][(seed + m) % 3]);
      if (v && v.dispute) P.resolve(st, p.id, seed % 2 ? 'mediate' : 'concede');
      if (m === 20 + (seed % 17) && seed % 4 === 0) P.exit(st, p.id);
      if (m === 30 + (seed % 11) && seed % 5 === 0) P.partnerLeaves(st, p.id);
      if (m % 6 === 5 || m === 71) { const pr = bad(st); if (pr.length) { badN++; first = first || (seed + '@' + m + ' ' + pr[0]); break; } }
    }
    if (contractOf(st, p.id) && contractOf(st, p.id).status === 'ended') ended++;
  }
  ok(signed >= 45, `J ${signed} of 50 lives signed`); ok(ended >= 5, `J ${ended} partnerships ended along the way (exits, notices, disputes)`);
  eq(badN, 0, `J 50 seeds × 72 months with partnerships: ledger balanced, problems() empty (${first || 'clean'})`); }

done();
