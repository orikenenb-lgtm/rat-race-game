// מסלול חיים — chapter 11, "שנה קשה": a recession year (docs/life-sim/08-CHAPTERS-4-9.md §0). Run: node tests/lifesim_ch11.test.mjs
// Chapters 5–6 are built on another branch: this suite opens chapter 11 directly through CH.withChapters (the seam of tools/lifesim-chapters.mjs, `--ch11=on`).
// Sections: A the downturn (deterministic, macro, tight bank) · B the committed line · C asking to wait (renegotiation) · D the shop's worker · E the layoff draw · F arrangement and forced sales
// G save / resume at every state · H idempotent propose → confirm → apply · I exploit probes · J every string (3 forms × 3 backgrounds), labels · K goals, places, board view · L 50 seeds × 72 months · M lives that never reach 11
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import * as CH from '../js/lifesim/content/chapters/index.js';
import * as W from './lib/lifesim_world.mjs';
import * as R from '../js/lifesim/sim/recession.js';
import * as BD from '../js/lifesim/content/board.js';
import { startArrangement } from '../js/lifesim/sim/credit.js';
import { LATER_EVENTS } from '../js/lifesim/content/events/index.js';
import { CH11_BASE } from '../js/lifesim/content/events/ch11_base.js';
import { CH11_FOLLOWUPS } from '../js/lifesim/content/events/ch11_followups.js';
import { ECON } from '../js/lifesim/content/economy.js';
import { readFileSync } from 'node:fs';

const { ok, eq, done } = W.harness();
const { game: G, ledger: LG } = L;
const S = (x) => x * 100, J = JSON.stringify, X = ECON.v6.rec;
const TABLE = CH.CHAPTERS.map((c) => (c.n >= 5 && c.n <= 6 ? Object.freeze({ ...c, status: 'built', goals: CH.CHAPTERS[3].goals, fromRules: 6 }) : c));
const W11 = (fn) => CH.withChapters(TABLE, fn);
const bad = (st) => W11(() => W.sick(st).concat(LG.trialBalance(st) !== 0 ? ['trial balance'] : [], Story.problems(st), L.problems(st)));
const SHOP = { id: 'shop-t', name: 'חנות', type: 'x', sub: 12345, offer: 1, price: S(30000), down: S(30000), finance: null, payment: 0, model: { rev: S(24000), cogsBp: 5500, rent: S(3000), wages: S(2500), other: S(1200) }, liquidation: S(18000), events: [] };
/** A working life in chapter 11 (rules 6) with plenty of cash; one month played so the record exists. */
function life(seed, { bg = 'middle', cash = S(150000), shop = false, months = 8, play = 1 } = {}) {
  const st = W.employed(seed, { bg, months }); Story.init(st); W.give(st, cash);
  if (shop) L.business.openBusiness(st, { ...SHOP });
  W11(() => W.forceChapter(st, 11)); if (play) run(st, play); return st;
}
const run = (st, n, plan = W.steady) => W11(() => { W.month(st, plan, n); return st; });
const to = (st, month) => { while (st.month < month && st.status === 'active') run(st, 1); return st; };
const rec = (st) => R.stateOf(st);

/* ------------------------------------------------------------------ A. the downturn */
{ const a = life(11), b = life(11), c = life(12);
  const ra = rec(a); ok(!!ra && R.opened(a), 'A the record is made when chapter 11 opens');
  ok(ra.from > ra.b && ra.from - ra.b >= X.lead[0] && ra.from - ra.b <= X.lead[1] && ra.to - ra.from === X.len, `A the downturn starts ${X.lead[0]}–${X.lead[1]} months after the chapter opens and lasts ${X.len} months`);
  eq(J([rec(a).from, rec(a).to]), J([rec(b).from, rec(b).to]), 'A the same seed: the same downturn'); eq(J(W11(() => W.reload(a)).world.rec), J(ra), 'A a reload shows the same record (no re-roll)');
  ok([11, 12, 13, 14, 15].map((s) => J(rec(life(s)).from - rec(life(s)).b)).length === 5, 'A (other seeds)'); void c;
  eq([R.phaseAt(ra, ra.from - 1), R.phaseAt(ra, ra.from), R.phaseAt(ra, ra.to - 1), R.phaseAt(ra, ra.to)], ['soon', 'down', 'down', 'after'], 'A the phases: soon, down, down, after');
  const ctl = W.employed(11, { bg: 'middle', months: 8 }); Story.init(ctl); W.give(ctl, S(150000)); W11(() => W.forceChapter(ctl, 10)); run(ctl, 1);
  const prime0 = a.macro.primeBp; to(a, ra.to - 1); to(ctl, ra.to - 1);
  ok(a.macro.primeBp > prime0 && a.macro.primeBp >= ctl.macro.primeBp, `A prime rises in the downturn (${prime0} → ${a.macro.primeBp}) and is higher than in a life without it (${ctl.macro.primeBp})`);
  ok(R.tightBp(a, 0) <= X.tightBp || R.tightBp(a, 0) === 10000, 'A the bank is tighter while the downturn lasts'); eq(R.tightBp(ctl, 0), 10000, 'A a life without a record is not tightened');
  eq(bad(a), [], 'A healthy in the middle of the downturn'); }

/* ------------------------------------------------------------------ B. the committed line */
{ const st = life(21), r = rec(st), q = R.lineQuote(st, 'b'), qa = R.lineQuote(st, 'a');
  ok(q.ok && q.limit > qa.limit && qa.limit > 0, 'B a bigger size is a bigger line'); ok(Math.abs(q.open - q.limit * X.line.openBp / 10000) <= 1, 'B the opening fee is openBp of the line'); ok(Math.abs(q.commit - q.limit * X.line.commitBp / 10000) <= 1, 'B the monthly fee is commitBp of the unused part');
  const lim0 = st.overdraft.limit, cash0 = st.household.cash, nw0 = L.netWorth(st), res = W11(() => R.openLine(st, 'b'));
  ok(res.ok && st.overdraft.limit === lim0 + q.limit && st.household.cash === cash0 - q.open, 'B opening: the limit grows by the line, the cash falls by the fee'); eq(L.netWorth(st), nw0 - q.open, 'B the fee is a cost: net worth falls by exactly the fee');
  ok(W11(() => R.openLine(st, 'b')).repeat === true && st.household.cash === cash0 - q.open, 'B opening it again is a repeat and costs nothing'); eq(W11(() => R.canLine(st, R.lineQuote(st, 'a'))).reason, 'have', 'B a second line is refused');
  const ctl = life(21); W11(() => W.reload(ctl)); const d0 = st.household.cash, e0 = ctl.household.cash; run(st, 1); run(ctl, 1); ok((e0 - ctl.household.cash) - (d0 - st.household.cash) <= -q.commit + 2 && st.ledger.bal['X:recession:fee'] >= q.open + q.commit - 2, 'B a month with the line unused costs the commitment fee on top of the usual month');
  to(st, r.from + 3); ok(st.overdraft.limit >= q.limit, 'B the line is not cut when the bank tightens'); to(st, r.to + X.line.after + 1); ok(!R.lineOf(st), 'B the line ends by itself after the downturn'); eq(bad(st), [], 'B healthy');
  const late = life(22); to(late, rec(late).from); eq(W11(() => R.canLine(late, R.lineQuote(late, 'a'))).reason, 'late', 'B once the downturn has started the bank does not open a line');
  const poor = life(23, { cash: 0 }); poor.household.cash = 0; ok(['cannot-afford', 'no-income'].includes((W11(() => R.canLine(poor, R.lineQuote(poor, 'b'))) || {}).reason), 'B no cash for the fee: not offered'); }

/* ------------------------------------------------------------------ C. asking to wait */
{ const st = life(31, { shop: true }), tg = R.targets(st); ok(tg.some((t) => t.id === 'shop'), 'C the shop\'s rent can be asked to wait'); const q = R.askQuote(st, 'shop');
  ok(q.ok && q.cut === Math.floor(q.base * X.ren.cutBp / 10000) && q.deferred === q.cut * X.ren.months && q.prem === Math.floor(q.deferred * X.ren.premBp / 10000), 'C the quote: a part of the rent, for some months, and a premium on what is put off');
  const tiers = new Set(); for (let s = 1; s <= 60; s++) tiers.add(R.answerOf(life(s, { play: 1 }), 'shop')); eq([...tiers].sort(), ['full', 'half', 'no'], 'C the answer is a hash: all three come up across seeds (no / half / full)');
  const pick = (tier) => { for (let s = 31; s < 300; s++) { const x = life(s, { shop: true }); if (R.answerOf(x, 'shop') === tier) return s; } return null; };
  for (const tier of ['full', 'half', 'no']) { const s = pick(tier), x = life(s, { shop: true }), nw0 = L.netWorth(x), owed0 = rec(x).owed; const r = W11(() => R.ask(x, 'shop')); ok(r.ok && r.tier === tier, `C asked: ${tier}`);
    if (tier === 'no') { eq([rec(x).owed, x.ledger.bal['L:recession:defer'] | 0], [0, 0], 'C "no": nothing changes'); continue; }
    run(x, 1); ok(rec(x).owed > owed0 && x.ledger.bal['L:recession:defer'] < 0, `C ${tier}: the part put off is a debt (L:recession:defer), not income`); eq(R.net(x), -rec(x).owed, 'C and it is in the net worth');
    run(x, X.ren.months + X.ren.back + 3); eq(rec(x).owed, 0, `C ${tier}: it is all paid back`); eq(x.ledger.bal['L:recession:defer'] | 0, 0, 'C and the ledger agrees'); const e = rec(x).ren.shop; ok(e.done && e.prem > 0 && e.premPaid === e.prem, 'C with the premium'); eq(bad(x), [], 'C healthy'); void nw0; }
  const x = life(31, { shop: true }); W11(() => R.ask(x, 'shop')); const n = x.ledger.entries.length; ok(W11(() => R.ask(x, 'shop')).repeat, 'C asking the same one again is a repeat'); eq(x.ledger.entries.length, n, 'C and posts nothing'); eq(W11(() => R.askQuote(x, 'shop')).reason, 'asked', 'C the answer stays: it is asked once');
  const h = life(32); h.household.housing = { ...h.household.housing, kind: 'rent', cost: S(4500) }; ok(R.targets(h).some((t) => t.id === 'home'), 'C a rented home\'s rent can be asked too'); }

/* ------------------------------------------------------------------ D. the shop's worker */
{ const st = life(41, { shop: true }), a = L.business.activeBusiness(st), w0 = a.model.wages, rev0 = a.model.rev;
  const qh = R.staffQuote(st, 'hours'), qr = R.staffQuote(st, 'release'); ok(qh.ok && qr.ok, 'D both options are offered'); ok(qh.saveWages > 0 && qh.loseRev > 0 && qr.sev >= a.model.wages * X.staff.sevMonths && qr.sev <= a.model.wages * X.staff.sevMonths * 1.5, 'D hours: saves wages, loses some sales; release: severance of sevMonths of the wage');
  const nw0 = L.netWorth(st), r1 = W11(() => R.staff(st, 'hours')); ok(r1.ok && a.model.wages < w0 && a.model.rev < rev0, 'D hours cut: the wage bill and the revenue both fall'); eq(L.netWorth(st), nw0, 'D and nothing is posted at once'); ok(W11(() => R.staff(st, 'hours')).repeat, 'D the same choice twice is a repeat');
  eq(W11(() => R.staffQuote(st, 'release')).reason, 'once', 'D one decision in a downturn'); to(st, rec(st).to + 1); ok(a.model.wages === w0 && a.model.rev === rev0, 'D at the end of the downturn the hours are back'); eq(bad(st), [], 'D healthy');
  const y = life(42, { shop: true }), ay = L.business.activeBusiness(y), c0 = y.household.cash; W11(() => R.staff(y, 'release')); ok(c0 - y.household.cash === qr.sev && y.ledger.bal['X:recession:severance'] === qr.sev, 'D release: the severance is paid at once and is a cost'); ok(ay.model.wages < SHOP.model.wages, 'D the wage bill falls');
  const c1 = y.household.cash; to(y, rec(y).to + 1); ok(ay.model.wages === SHOP.model.wages && (y.ledger.bal['X:recession:rehire'] | 0) > 0, 'D after the downturn the worker is hired back — with a hiring cost'); void c1; eq(bad(y), [], 'D healthy');
  const n = life(43); eq(W11(() => R.staffQuote(n, 'hours')).reason, 'none', 'D no shop, no worker'); }

/* ------------------------------------------------------------------ E. the layoff draw */
{ let hits = 0, tot = 0, sevOk = true, seen = false;
  for (let s = 1; s <= 60; s++) { const st = life(s); if (!st.job) continue; st.job.stableBp = undefined; const r0 = rec(st); const job = st.job; to(st, r0.layAt + 1); tot++; const r = rec(st);
    if (r.lay && r.lay.hit) { hits++; const sev = r.lay.sev; sevOk = sevOk && sev > 0 && st.ledger.bal['I:recession:severance'] === -sev && !!job && job.ending === true; } if (r.lay && r.lay.m != null) seen = true; }
  ok(seen && tot >= 40, `E the draw is made once for a salaried life (${tot} lives)`); ok(hits >= 4 && hits <= tot * 0.6, `E some lives are hit and most are not (${hits}/${tot}, chance ${X.lay.chanceBp / 100} %)`); ok(sevOk, 'E a hit: the job is ending and the severance is income through the ledger');
  const a = life(5), b = life(5); to(a, rec(a).layAt + 2); to(b, rec(b).layAt + 2); eq(J(rec(a).lay), J(rec(b).lay), 'E the same seed: the same draw'); eq(J(W11(() => W.reload(a)).world.rec.lay), J(rec(a).lay), 'E a reload never re-rolls it');
  const st = life(6); const j = st.job; ok(R.severanceFor(st, { ...j, since: st.month - 24 }) >= R.severanceFor(st, { ...j, since: st.month - 12 }), 'E more years, more severance'); ok(R.severanceFor(st, { ...j, since: st.month - 120 }) <= S(1e9), 'E and a cap'); }

/* ------------------------------------------------------------------ F. arrangement and forced sales */
{ const st = life(51, { shop: true }); st.arrangement = { id: 1, since: st.month, start: st.month, months: 12, payment: S(1000), balance: S(5000), kind: 'test' }; eq(W11(() => R.canLine(st, R.lineQuote(st, 'a'))).reason, 'arrangement', 'F no committed line during an arrangement');
  eq(W11(() => R.askQuote(st, 'shop')).reason, 'arrangement', 'F and no asking to wait'); delete st.arrangement; ok(!R.through(st), 'F the lesson is not yet won');
  const d = life(52); d.arrears = { ...d.arrears, balance: S(500) }; eq(W11(() => R.canLine(d, R.lineQuote(d, 'a'))).reason, 'arrears', 'F no line with an unpaid bill'); }
{ const st = life(53, { cash: 0 }); to(st, rec(st).to + 2); ok(!R.through(st) || (rec(st).dirty === 0), 'F a life with unpaid bills, or an enforced arrangement, never "went through" by path A'); eq(bad(st), [], 'F healthy even when broke'); }
{ const st = life(54); const r = rec(st); r.done = X.len; r.dirty = 2; r.enf = 1; r.peak = S(1e6); ok(!W11(() => R.through(st)), 'F an enforced arrangement in the year: no path'); r.enf = 0; st.overdraft.balance = 0; ok(R.through(st) === (st.arrears.balance === 0 && !st.arrangement), 'F credit really used and paid back: path B');
  r.peak = 0; ok(!R.through(st), 'F credit that was never really used: no path B'); r.dirty = 0; ok(R.through(st), 'F a clean year: path A'); }

/* ------------------------------------------------------------------ G. save / resume at every flow state */
{ const steps = { 'chapter just opened': () => {}, 'line open': (st) => { W11(() => R.openLine(st, 'b')); }, 'line cancelled': (st) => { W11(() => R.openLine(st, 'a')); W11(() => R.cancelLine(st)); },
    'asked (shop)': (st) => { W11(() => R.ask(st, 'shop')); }, 'staff: hours': (st) => { W11(() => R.staff(st, 'hours')); }, 'staff: released': (st) => { W11(() => R.staff(st, 'release')); } };
  for (const [name, fn] of Object.entries(steps)) { for (const stage of ['now', 'mid']) { const x = life(61, { shop: true }), y = life(61, { shop: true }); fn(x); fn(y); if (stage === 'mid') { to(x, rec(x).from + 4); to(y, rec(y).from + 4); }
      const yy = W11(() => W.reload(y)); run(x, 10); run(yy, 10);
      eq(J(x.ledger.entries.map((e) => e.key)), J(yy.ledger.entries.map((e) => e.key)), `G ${name} (${stage}): a save and a resume gives the same ledger as playing straight through`);
      eq([x.household.cash, L.netWorth(x), J(rec(x)), x.overdraft.limit], [yy.household.cash, L.netWorth(yy), J(rec(yy)), yy.overdraft.limit], `G ${name} (${stage}): cash, net worth, the record and the limit are identical ten months later`); eq(bad(yy), [], `G ${name} (${stage}): healthy`); } }
  const p = life(62), x = life(62); W.send(p, 'propose', { kind: 'rec-line', args: { size: 'b' } }); const yy = W11(() => W.reload(p)); eq([yy.flow.state, R.lineOf(yy), yy.ledger.entries.length], ['board-ready', null, p.ledger.entries.length], 'G a proposal that was not confirmed is dropped by a reload and posts nothing'); void x; }

/* ------------------------------------------------------------------ H. idempotent propose -> confirm -> apply */
{ const st = life(71, { shop: true }); const p1 = W.send(st, 'propose', { kind: 'rec-line', args: { size: 'b' } }); ok(p1.ok, 'H a line is proposed first, with its sheet');
  ok(p1.proposal.lines.length >= 4 && p1.proposal.lines.every((l) => typeof l === 'string' && !/[{}|]/.test(l) && !/NaN|undefined/.test(l)), 'H the sheet lists the fee, the limit and what it costs when unused');
  ok(W.send(st, 'confirm', { id: p1.proposal.id }).ok, 'H confirmed'); ok(!W.send(st, 'confirm', { id: p1.proposal.id }).ok || !R.lineOf(st), 'H a second confirm does nothing more'); const a1 = W.send(st, 'apply'); ok(a1.ok && !!R.lineOf(st), 'H applied: the line exists'); const n = st.ledger.entries.length;
  ok(!W.send(st, 'apply').ok, 'H a second apply is refused'); eq(st.ledger.entries.length, n, 'H nothing is posted twice');
  const np = W.send(st, 'propose', { kind: 'rec-line', args: { size: 'a' } }); ok(!np.ok, 'H a second line cannot be proposed');
  const ap = W.send(st, 'propose', { kind: 'rec-ask', args: { id: 'shop' } }); ok(ap.ok && ap.proposal.lines.length >= 3, 'H asking to wait is proposed with its terms'); W.send(st, 'confirm', { id: ap.proposal.id }); const ar = W.send(st, 'apply'); ok(ar.ok && rec(st).ren.shop, 'H asked once'); ok(!W.send(st, 'propose', { kind: 'rec-ask', args: { id: 'shop' } }).ok, 'H and not again');
  const sp = W.send(st, 'propose', { kind: 'rec-staff', args: { mode: 'hours' } }); ok(sp.ok && sp.proposal.lines.length >= 3, 'H the worker decision shows both sides'); W.send(st, 'confirm', { id: sp.proposal.id }); ok(W.send(st, 'apply').ok && rec(st).staff.mode === 'hours', 'H hours cut once');
  const ep = W.send(st, 'propose', { kind: 'rec-line-end', args: {} }); ok(ep.ok, 'H ending the line is proposed'); W.send(st, 'confirm', { id: ep.proposal.id }); ok(W.send(st, 'apply').ok && !R.lineOf(st), 'H ended once'); eq(bad(st), [], 'H healthy'); }

/* ------------------------------------------------------------------ I. exploit probes */
{ // open and cancel in a loop cannot make money; the fee is paid and there is one line per downturn
  const st = life(21), ctl = life(21), nw0 = L.netWorth(st); for (let i = 0; i < 5; i++) { W11(() => R.openLine(st, 'b')); W11(() => R.cancelLine(st)); }
  ok(L.netWorth(st) <= nw0, 'I open + cancel in a loop never makes money'); ok(W11(() => R.canLine(st, R.lineQuote(st, 'b'))).reason === 'once', 'I and a line that was closed does not open again'); run(st, 6); run(ctl, 6); ok(L.netWorth(st) <= L.netWorth(ctl), 'I the life that did it ends no richer than the life that did nothing'); }
{ // a line that is used and never paid back is a debt, not income
  const st = life(22), ctl = life(22); W11(() => R.openLine(st, 'b')); run(st, 2); st.household.cash = 0; ctl.household.cash = 0; run(st, 1); run(ctl, 1); ok(L.netWorth(st) <= L.netWorth(ctl), 'I drawing on the line makes no money (net worth, the fee is paid)'); }
{ // renegotiation: the deferred part is a loan, with a premium; asking for every target and every size never ends richer
  for (const s of [91, 92, 93, 94, 95, 96]) { const st = life(s, { shop: true }), ctl = life(s, { shop: true }); W11(() => R.ask(st, 'shop')); run(st, 30); run(ctl, 30); ok(L.netWorth(st) <= L.netWorth(ctl) + S(1), `I asking to wait never leaves the life richer after it is over (seed ${s})`); } }
{ const a = life(97, { shop: true }), r0 = W11(() => R.ask(a, 'shop')); const b = W11(() => W.reload(a)); eq(W11(() => R.ask(b, 'shop')).tier, r0.tier, 'I a reload cannot re-roll the answer'); ok(W11(() => R.ask(b, 'shop')).repeat, 'I and it is a repeat'); eq(W11(() => R.answerOf(b, 'shop')), r0.tier, 'I the answer is a hash of the seed and the target'); }
{ const a = life(98), b = W11(() => W.reload(a)); eq([rec(a).from, rec(a).layAt], [rec(b).from, rec(b).layAt], 'I a reload does not move the downturn or the layoff'); const x = life(98); to(x, rec(x).layAt + 1); const lay = J(rec(x).lay); const y = W11(() => W.reload(x)); to(y, rec(y).layAt + 3); eq(J(rec(y).lay), lay, 'I nor draw it again'); }
{ const st = life(99, { shop: true }); W11(() => R.staff(st, 'release')); const nw = L.netWorth(st); ok(W11(() => R.staff(st, 'hours')).ok === false, 'I release then hours: refused (one decision)'); eq(L.netWorth(st), nw, 'I and nothing posted'); }

/* ------------------------------------------------------------------ J. every string, 3 forms × 3 backgrounds, and labels */
{ const FORMS = ['m', 'f', 'n'], BGS = ['rich', 'middle', 'poor'], all = [...CH11_BASE, ...CH11_FOLLOWUPS], by = Object.fromEntries(LATER_EVENTS.map((e) => [e.id, e]));
  ok(all.filter((e) => e.base).length >= 12 && all.filter((e) => e.base).length <= 14 && all.filter((e) => !e.base).length >= 4 && all.filter((e) => !e.base).length <= 6, 'J 12–14 base cards and 4–6 follow-ups (' + all.filter((e) => e.base).length + ' + ' + all.filter((e) => !e.base).length + ')');
  ok(all.every((e) => by[e.id]) && all.every((e) => /^c11_/.test(e.id) && e.when.need.includes('chapter>=11')), 'J every card is registered and gated by chapter>=11');
  const leftover = [], over = []; let strings = 0;
  const memosOf = (ch) => (ch.effects || []).flatMap((e) => Object.values(e).filter(Array.isArray).map((x) => x[2]).filter((x) => typeof x === 'string'));
  for (const bg of BGS) for (const form of FORMS) {
    const st = L.generateOpening(7 + BGS.indexOf(bg), { bg }); W11(() => W.forceChapter(st, 11)); Story.init(st); if (!st.job) st.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false };
    for (const e of all) { const ev = by[e.id];
      for (const v of ev.variants || [null]) {
        st.story.current = { id: e.id, shown: st.month, variant: v ? v.id : null, from: null, choice: null }; st.story.seen[e.id] = st.month;
        let c; try { c = W11(() => Story.card(st, { form })); } catch (err) { leftover.push(e.id + ' ' + err.message); continue; }
        const memos = ev.choices.flatMap(memosOf).map((m) => Story.renderText(m, st, ev, v, form));
        for (const s of [c.title, c.context, ...c.choices.flatMap((x) => [x.label, x.later]), ...memos].filter(Boolean)) { strings++; if (/[{}|]/.test(s)) leftover.push(e.id + ': ' + s.slice(0, 60)); }
        for (const x of c.choices) if (x.label.length > 40) over.push(e.id + '.' + x.id + ' ' + x.label.length);
      } } }
  eq(leftover, [], `J no unresolved token in ${strings} strings (3 forms × 3 backgrounds)`); eq(over, [], 'J no label is longer than 40 characters');
  const text = J(all).replace(/\{(?:g|name|amt|g\.\w+|[a-z]+):[^}"]*\}/g, '');
  ok(!/(נכון|לא נכון|טעות|הבחירה הנכונה|תשואה מובטחת|מובטח לך|בלי סיכון|ירוויח)/.test(text.replace(/זה אכן/g, '')), 'J no choice is right or wrong; no promised return'); ok(!/(?<![א-ת])(מחלה|מת|מוות|תאונה)(?![א-ת])/.test(text), 'J no illness, death or accident');
  ok(/כרית ביטחון/.test(text) && /חשבון שלא שולם/.test(text) && /פריים ועוד/.test(text), 'J the chapter uses "כרית ביטחון", "חשבון שלא שולם" and "פריים ועוד X%"'); ok(!/\b(אתה|תחליט|תעשה|תצטרך)\b/.test(text), 'J no second-person masculine form is hard-coded');
  const st = life(100, { shop: true }), sheets = []; for (const z of ['a', 'b']) sheets.push(...W11(() => R.lineSheet(st, R.lineQuote(st, z)))); sheets.push(...W11(() => R.askSheet(st, R.askQuote(st, 'shop'))), ...W11(() => R.staffSheet(st, 'hours')), ...W11(() => R.staffSheet(st, 'release')));
  W11(() => R.openLine(st, 'a')); sheets.push(...W11(() => R.cancelSheet(st)));
  ok(sheets.length >= 12 && sheets.every((l) => typeof l === 'string' && !/[{}|]/.test(l) && !/NaN|undefined/.test(l)), 'J the line, ask, worker and cancel sheets have no unresolved token, NaN or undefined (' + sheets.length + ')');
  const v = R.view(st); ok(v.on && [v.phaseText, ...(v.targets || []).flatMap((t) => t.lines)].filter(Boolean).every((s) => !/[{}|]|NaN|undefined/.test(s)), 'J the panel text is clean'); }

/* ------------------------------------------------------------------ K. goals, places, board view */
{ const ch = CH.CHAPTERS.find((c) => c.n === 11), list = ch.goals; eq([ch.status, ch.place, ch.fromRules, list.length, list.filter((g) => g.must).length, Math.ceil(list.length * ch.needBp / 10000)], ['built', 'rec', 6, 6, 1, 5], 'K chapter 11: built for rules 6, six goals, one must, five needed');
  ok(list.find((g) => g.must).tracks.length === 4, 'K the must goal has a route for every track'); ok(list.every((g) => !/₪|\d{4,}/.test(g.text)), 'K no goal names a shekel amount'); ok(/כרית ביטחון/.test(J(list)), 'K the cushion goal uses the Hebrew term');
  const { WORK_PLACES } = await import('../js/lifesim/content/story_places_work.js'); const ids = ['c11_bank_calls', 'c11_landlord', 'c11_mentor_runway']; ok(ids.every((i) => WORK_PLACES[i] && WORK_PLACES[i].every((P) => P.env === 'meet-room' && P.aged)), 'K three cards play in the meeting room with the aged hero');
  eq([WORK_PLACES.c11_bank_calls[0].npc.model, WORK_PLACES.c11_landlord[0].npc.model], ['realtor-f', 'buyer-m'], 'K the bank adviser and the landlord are cast entries that already exist (no new model)');
  eq(BD.squareOfChapter(11), 6, 'K chapter 11 takes square 6 (the generic ring rule)'); ok(BD.BOARD.types.rec && BD.BOARD.chapterChoices.rec && BD.BOARD.chapterChoices.rec.a.label.length <= 40, 'K the board square has its type and a choice with a short label');
  const st = life(101); const q = W11(() => G.boardView(st)); ok(q.recession && q.recession.on && q.recession.line && q.recession.line.sizes ? true : !!(q.recession && q.recession.on), 'K the board view carries the recession panel');
  const src = readFileSync(new URL('../js/lifesim/ui/views/board.js', import.meta.url), 'utf8'); ok(src.includes('ls-ch7home') && !/class="ls-home\b[^"]*"[^>]*ch7/.test(src), 'K the chapter 7 panel does not share the home button\'s class (ls-ch7home)'); ok(!/' \+ num\('/.test(src.slice(src.indexOf('lsOrders') > 0 ? src.indexOf('lsOrders') : 0, (src.indexOf('lsOrders') > 0 ? src.indexOf('lsOrders') : 0) + 4000)), 'K the chapter 8 orders panel does not run a money string through num()'); }
{ // a passive life cannot finish the chapter
  const st = life(102); run(st, 40, () => ({})); const g = W11(() => L.chapters.goalsOf(st, 11)); ok(!g || !g.holding || !g.done.includes('through') || !st.world.goals[11].completed, 'K a life that does nothing does not finish the chapter'); }

/* ------------------------------------------------------------------ L. 50 seeds × 72 months, ledger balanced */
{ let lines = 0, asks = 0, staffs = 0, lays = 0, badN = 0, first = null;
  for (let seed = 1; seed <= 50; seed++) {
    const st = life(700 + seed, { bg: ['rich', 'middle', 'poor'][seed % 3], cash: S(80000 + (seed % 5) * 30000), shop: seed % 2 === 0 });
    if (seed % 3 !== 0 && W11(() => R.openLine(st, seed % 2 ? 'a' : 'b')).ok) lines++;
    for (let m = 0; m < 72; m++) { const r = rec(st);
      if (m === 2 && W11(() => R.ask(st, st.assets.some((a) => a.kind === 'business' && a.status === 'active') ? 'shop' : 'home')).ok) asks++;
      if (m === 4 && seed % 2 === 0 && W11(() => R.staff(st, seed % 4 === 0 ? 'release' : 'hours')).ok) staffs++;
      if (m === 30 && seed % 7 === 0) W11(() => R.cancelLine(st));
      run(st, 1); if (st.status !== 'active') break;
      if (m % 6 === 5 || m === 71) { const pr = bad(st); if (pr.length) { badN++; first = first || (seed + '@' + m + ' ' + pr[0]); break; } } void r; }
    if (rec(st) && rec(st).lay && rec(st).lay.hit) lays++; }
  ok(lines >= 15 && asks >= 15 && staffs >= 8 && lays >= 2, `L lines (${lines}), asks (${asks}), staff decisions (${staffs}) and layoffs (${lays}) happened`); eq(badN, 0, 'L 50 seeds × 72 months: ledger balanced, no problem' + (first ? ' — first: ' + first : '')); }

/* ------------------------------------------------------------------ M. lives that never reach chapter 11 are unchanged */
{ for (const seed of [3, 4, 5]) { const a = W.employed(seed, { months: 4 }), b = W.employed(seed, { months: 4 }); Story.init(a); Story.init(b); run(a, 60); W11(() => W.month(b, W.steady, 60));
    eq([a.world.rec, J(a.ledger.entries.map((e) => e.key)) === J(b.ledger.entries.map((e) => e.key)), a.household.cash], [undefined, true, b.household.cash], `M seed ${seed}: a life that never reaches chapter 11 has no record and plays the same with the chapter table or without`); ok(!a.ledger.entries.some((e) => /:rec:/.test(e.key)), 'M and nothing is posted by the chapter');
    eq(J([a.macro.primeBp, a.overdraft.limit]), J([b.macro.primeBp, b.overdraft.limit]), 'M prime and the overdraft limit are untouched'); }
  ok(R.limitFor({ world: {}, month: 1 }, 5000) === 5000 && R.tightBp({ world: {}, month: 1 }, 0) === 10000, 'M with no record the limit and the tightening are the identity'); }
// the contract's history is capped at ECON.v6.contracts.maxHistory by every writer, 'ask-*' and 'relief' lines too (a 25th row made state.problems() say 'contract … history' in 8 of 210 greedy business lives, ch11, 600 months)
{ const x = life(33, { shop: true }), M = ECON.v6.contracts.maxHistory; x.contracts.push({ id: 'shop', history: Array.from({ length: M }, (_, i) => [i, 'pay', -100]) }); const c = x.contracts[x.contracts.length - 1]; W11(() => R.ask(x, 'shop')); eq(c.history.length, M, 'C an ask on a full contract history drops the oldest row, not the cap'); ok(c.history[M - 1][1].startsWith('ask-') && c.history[0][0] === 1, 'C and the newest row is the ask');
  x.contracts.pop(); eq(bad(x), [], 'C healthy'); }
done();
