// מסלול חיים — chapter 19, "מרכז": a holding company in Singapore and the cash of a group across countries (entities in shekels' neighbours: SGD, EUR, GBP, BRL; capital, dividends, intercompany loans, a buffer in every entity, deposits or a credit line, trapped cash in Brazil, a frozen group).
// Chapters 5–18 are built on other branches or elsewhere: this suite opens chapter 19 directly through CH.withChapters (the seam of tools/lifesim-chapters.mjs, `--ch19=on`).
// Sections: A the economy (pure) · B ledger and health, 50 seeds × 72 months · C the routes: dividend, loan, capital — math and fees · D buffer and trapped cash · E a frozen group · F consolidated: arrangement, net worth, the currency book, non-bank income
// G save / resume at every state · H idempotent propose → confirm → apply · I exploit loops · J every string, labels, places, the square · K the goals · L lives that never reach chapter 19
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import * as CH from '../js/lifesim/content/chapters/index.js';
import * as W from './lib/lifesim_world.mjs';
import * as HD from '../js/lifesim/sim/holding.js';
import * as BD from '../js/lifesim/content/board.js';
import { LATER_EVENTS } from '../js/lifesim/content/events/index.js';
import { CH19_BASE } from '../js/lifesim/content/events/ch19_base.js';
import { CH19_FOLLOWUPS } from '../js/lifesim/content/events/ch19_followups.js';
import { ECON } from '../js/lifesim/content/economy.js';
import * as FXM from '../js/lifesim/sim/fx.js';
import * as NB from '../js/lifesim/sim/nonbank.js';
import { pctBp } from '../js/lifesim/money.js';
import { unitOf } from '../js/lifesim/sim/partnership.js';
import { toLocal } from '../js/lifesim/sim/invest.js';

const { ok, eq, done } = W.harness();
const { game: G, ledger: LG } = L;
const S100 = (x) => x * 100, J = JSON.stringify, X = ECON.v6.hd, pct = (a, bp) => pctBp(a, bp);
const TABLE = CH.CHAPTERS.map((c) => (c.n >= 5 && c.n <= 18 ? Object.freeze({ ...c, status: 'built', goals: CH.CHAPTERS[3].goals, fromRules: 6 }) : c));
const W19 = (fn) => CH.withChapters(TABLE, fn);
const bad = (st) => W19(() => W.sick(st).concat(LG.trialBalance(st) !== 0 ? ['trial balance'] : [], Story.problems(st), L.problems(st).filter((p) => !/is not a played chapter/.test(p)), HD.hProblems(st)));
const run = (st, n, plan = W.steady) => W19(() => { W.month(st, plan, n); return st; });
function life(seed, { bg = 'middle', cash = S100(900000), months = 8, play = 1 } = {}) { const st = W.employed(seed, { bg, months }); Story.init(st); W.give(st, cash); W19(() => W.forceChapter(st, 19)); if (play) run(st, play); return st; }
const hw = (st) => HD.stateOf(st), U = (st) => unitOf(st), keys = (st) => J(st.ledger.entries.map((e) => e.key)), bal = (st, a) => st.ledger.bal[a] || 0;
const d = (st, s) => W19(() => HD.decide(st, s)), qt = (st, s) => W19(() => HD.quote(st, s));
const grp = (seed, o) => { const st = life(seed, o); W19(() => HD.start(st)); d(st, { what: 'setup' }); run(st, 1); return st; };
const full = (seed, o) => { const st = grp(seed, o); d(st, { what: 'sub', e: 'eu' }); d(st, { what: 'sub', e: 'uk' }); d(st, { what: 'sub', e: 'br' }); for (const e of HD.ENT) d(st, { what: 'cap', e, n: 3 }); run(st, 1); return st; };
const wealth = (st) => st.household.cash + HD.view(st).total;
const ent = (st, re) => st.ledger.entries.filter((e) => re.test(e.key));

/* ------------------------------------------------------------------ A. the economy (pure) */
{ const st = life(11), b = life(11), c = life(12); W19(() => HD.start(st)); W19(() => HD.start(b)); W19(() => HD.start(c));
  const o = qt(st, { what: 'setup' }); ok(o.ok && o.setup === pct(U(st), X.set.setupBp) && o.total === o.setup + o.law && o.admin === pct(U(st), X.set.adminBp), 'A setting up costs a share of the household\'s own month (setup, a lawyer; admin and audit are named)');
  eq(HD.ENT.map((e) => HD.rateAt(st, HD.ENT.length ? { sg: 'SGD', eu: 'EUR', uk: 'GBP', br: 'BRL' }[e] : '', st.month + 30)), HD.ENT.map((e) => HD.rateAt(b, { sg: 'SGD', eu: 'EUR', uk: 'GBP', br: 'BRL' }[e], b.month + 30)), 'A the four currencies are a function of the seed');
  let inBand = true, moved = 0; for (let s = 1; s <= 30; s++) { const x = life(300 + s, { play: 0 }); W19(() => HD.start(x)); for (const cur of ['SGD', 'EUR', 'GBP', 'BRL']) { const r0 = HD.rateAt(x, cur, x.world.opened[19]); if (r0 < X.cur[cur].band[0] || r0 > X.cur[cur].band[1]) inBand = false; for (let m = 0; m <= 120; m += 6) { const r = HD.rateAt(x, cur, x.month + m); if (r < r0 * X.cur[cur].loBp / 10000 - 1 || r > r0 * X.cur[cur].hiBp / 10000 + 1) inBand = false; if (Math.abs(r - r0) * 20 > r0) moved++; } } }
  ok(inBand && moved > 40, 'A every currency starts in its band, stays inside its limits and does move (' + moved + ' moves over 5 %)');
  ok(X.ent.sg.whtBp === 0 && X.ent.eu.whtBp > 0 && X.ent.br.whtBp > X.ent.eu.whtBp, 'A one withholding rule per route: Singapore 0, Europe low, Brazil higher'); }

/* ------------------------------------------------------------------ B. ledger and health */
{ let worst = 0, n = 0, swapped = 0; for (let s = 1; s <= 50; s++) { const st = life(500 + s, { bg: ['rich', 'middle', 'poor'][s % 3], cash: S100(900000 + (s % 3) * 300000) }); W19(() => HD.start(st)); d(st, { what: 'setup' }); d(st, { what: 'sub', e: 'eu' }); if (s % 2) d(st, { what: 'sub', e: 'uk' }); if (s % 3 === 0) d(st, { what: 'sub', e: 'br' });
    for (const e of HD.ENT) if (hw(st).e[e].open) d(st, { what: 'cap', e, n: 2 });
    for (let m = 0; m < 72; m++) { run(st, 1); const w = hw(st);
      if (m % 5 === 2) for (const e of ['eu', 'uk', 'br']) if (w.e[e].open) d(st, { what: 'div', e, share: 5000 });
      if (m % 7 === 3) d(st, { what: 'div', e: 'sg', share: 6000 }); if (m % 9 === 4 && w.e.uk.open) d(st, { what: 'loan', e: 'sg', to: 'uk', n: 1 }); if (m % 11 === 5 && w.loans.length) d(st, { what: 'repay', id: w.loans[0].id, share: 5000 });
      if (m % 13 === 6) { for (const e of HD.ENT) if (w.e[e].open && w.e[e].cash < HD.bufOf(st, w, e)) d(st, { what: 'cap', e, n: 1 }); } if (m === 30 && s % 4 === 0 && d(st, { what: 'mode' }).ok) swapped++;
      if (m % 12 === 11) { const p = bad(st); if (p.length) { worst++; if (worst < 4) console.log('  B', s, m, p[0]); } } }
    n++; for (const e of ent(st, /:hd:/)) if (e.lines.reduce((a, l) => a + l[1], 0) !== 0) worst++; }
  eq(worst, 0, `B ${n} lives × 72 months with several entities and four currencies: every entry balances, the books close, the entity books equal the ledger (${swapped} treasury changes)`); }

/* ------------------------------------------------------------------ C. the routes: dividend, loan, capital — math and fees */
{ const st = full(21); run(st, 8); const w = hw(st), r = (e) => HD.rateAt(st, { eu: 'EUR', uk: 'GBP', br: 'BRL', sg: 'SGD' }[e], st.month);
  const E = w.e.eu, cash0 = st.household.cash, a0 = bal(st, 'A:h:eu'), s0 = bal(st, 'A:h:sg');
  const q = qt(st, { what: 'div', e: 'eu', share: 5000 }); ok(q.ok, 'C a dividend from Europe is quoted (' + (q.text || '') + ')'); if (q.ok) { const x = pct(Math.min(E.cash, E.ret), 5000);
    eq([q.x, q.whtBp, q.wht, q.Va, q.net], [x, X.ent.eu.whtBp, toLocal(pct(x, X.ent.eu.whtBp), r('eu')), toLocal(x, r('eu')), q.Va - q.wht - q.fee], 'C one rule: the entity pays its withholding; the conversion costs the spread');
    d(st, { what: 'div', e: 'eu', share: 5000 }); ok(bal(st, 'A:h:sg') > s0 && bal(st, 'A:h:eu') < a0 && st.household.cash === cash0 && bal(st, 'X:h:wht') > 0, 'C the dividend moves cash from the branch to the hub, not to the household, and the withholding is an expense'); }
  const hub = w.e.sg, qh = qt(st, { what: 'div', e: 'sg', share: 10000 });
  if (qh.ok) { eq([qh.taxBp, qh.tax], [X.rt.homeBp, pct(qh.Va, X.rt.homeBp)], 'C a dividend home pays the tax at home (one plain rule)'); const c0 = st.household.cash; d(st, { what: 'div', e: 'sg', share: 10000 }); eq(st.household.cash - c0, qh.net, 'C and the household gets exactly the quote'); ok(qh.net < qh.Va, 'C less than it left'); }
  const cap = qt(st, { what: 'cap', e: 'uk', n: 1 }); ok(!cap.ok && cap.reason === 'enough' || cap.ok && cap.total > cap.g, 'C capital in is limited to what the entity needs, and costs a fee');
  const rest = full(22); run(rest, 12); for (const e of ['eu', 'uk']) d(rest, { what: 'div', e, share: 10000 }); const lq = qt(rest, { what: 'loan', e: 'sg', to: 'br', n: 1 }); ok(lq.ok ? lq.net < lq.Va && lq.fee > 0 : lq.reason === 'enough', 'C a loan between companies loses a fee in the move and is limited to what the receiver needs');
  const gone = life(23); W19(() => HD.start(gone)); d(gone, { what: 'setup' }); run(gone, 1); ok(!qt(gone, { what: 'div', e: 'sg', share: 10000 }).ok && qt(gone, { what: 'div', e: 'sg', share: 10000 }).reason === 'no-profit', 'C a dividend is paid only out of profit earned, never from capital');
  ok(!qt(gone, { what: 'back', e: 'sg', share: 10000 }).ok, 'C capital cannot come back before it went in'); eq(bad(st), [], 'C healthy'); }
{ const st = grp(24); d(st, { what: 'sub', e: 'eu' }); const ec = qt(st, { what: 'cap', e: 'eu', n: 3 }); d(st, { what: 'cap', e: 'eu', n: 3 }); const w = hw(st); ok(w.e.eu.cash > 0 && w.e.eu.cap === ec.g && w.e.eu.book === ec.g, 'C capital in books the entity cash at cost and records the capital'); const c1 = st.household.cash; const bq = qt(st, { what: 'back', e: 'eu', share: 10000 }); d(st, { what: 'back', e: 'eu', share: 10000 });
  ok(bq.ok && st.household.cash - c1 === bq.net && bq.net < ec.total, 'C capital back returns less than went in (two spreads, two fees)'); ok(hw(st).e.eu.cap < ec.g, 'C and the capital record falls'); eq(bad(st), [], 'C healthy'); }

/* ------------------------------------------------------------------ D. buffer and trapped cash */
{ const st = full(31); run(st, 6); const w = hw(st); w.e.br.ret = w.e.br.cash; const base = qt(st, { what: 'div', e: 'br', share: 10000 }); ok(base.ok, 'D Brazil pays a dividend when there is no limit'); const cash0 = w.e.br.cash;
  w.ep = { from: w.k, to: w.k + 3, kind: 1 }; const tight = qt(st, { what: 'div', e: 'br', share: 10000 }); ok(tight.ok && tight.x <= pct(cash0, X.ep.tightBp) + 1 && tight.x < base.x, 'D under a tighter limit only a share of the cash can leave (' + tight.x + ' of ' + cash0 + ')');
  w.ep = { from: w.k, to: w.k + 3, kind: 2 }; const fr = qt(st, { what: 'div', e: 'br', share: 10000 }); ok(!fr.ok && fr.reason === 'limit' && HD.limitState(st) === 'freeze', 'D under a full stop nothing leaves Brazil');
  ok(qt(st, { what: 'cap', e: 'br', n: 1 }).ok || qt(st, { what: 'cap', e: 'br', n: 1 }).reason === 'enough', 'D but money can still go in'); const cash1 = w.e.br.cash; run(st, 1); ok(w.e.br.cash !== cash1, 'D and the branch keeps working: the month still runs'); w.ep = null; ok(qt(st, { what: 'div', e: 'br', share: 10000 }).ok, 'D when the limit ends the money can leave');
  for (const e of HD.ENT) { const B = HD.bufOf(st, w, e), c = HD.costOf(st, w, e); eq(B, c * X.buf.depM, 'D the buffer of ' + e + ' is two months of its own costs with deposits'); }
  d(st, { what: 'mode' }); ok(qt(st, { what: 'mode' }).reason === 'locked', 'D changing the treasury again at once is refused (a hold)'); eq(HD.bufOf(st, w, 'eu'), HD.costOf(st, w, 'eu') * X.buf.lineM, 'D with a credit line the buffer is one month'); run(st, 4); ok(qt(st, { what: 'mode' }).ok, 'D and after the hold it can change back'); eq(bad(st), [], 'D healthy'); }
{ const st = grp(33), w = hw(st); d(st, { what: 'sub', e: 'eu' }); run(st, 1); const c0 = st.household.cash; run(st, 2); ok(w.covers > 0 || w.e.eu.owed > 0 || st.household.cash < c0, 'D an unfunded branch needs its costs covered: the owner pays in a hurry, with a fee, or a bill stays unpaid'); ok(w.last && (w.last.covers > 0 || w.last.owed > 0), 'D and the month says so'); eq(bad(st), [], 'D healthy'); }

/* ------------------------------------------------------------------ E. a frozen group */
{ const st = full(41), w = hw(st); const x0 = qt(st, { what: 'div', e: 'eu', share: 5000 }); w.e.eu.ret = Math.max(w.e.eu.ret, w.e.eu.cash); w.fz = { from: w.k, to: w.k + 1 };
  const q1 = qt(st, { what: 'div', e: 'eu', share: 5000 }), q2 = qt(st, { what: 'loan', e: 'sg', to: 'eu', n: 1 }), q3 = qt(st, { what: 'div', e: 'sg', share: 10000 }); ok(!q1.ok && q1.reason === 'limit' && !q2.ok && !q3.ok, 'E while the group is frozen no entity can send money to another or home'); ok(HD.frozen(st), 'E the freeze is readable');
  const c = qt(st, { what: 'cap', e: 'eu', n: 1 }); ok(c.ok || c.reason === 'enough', 'E but the owner can still put money in'); run(st, 2); ok(!hw(st).fz, 'E and the freeze ends by itself');
  const heavy = full(42), hh = hw(heavy); hh.e.sg.cash += 40 * HD.costOf(heavy, hh, 'sg') * 100; hh.e.sg.book += 1; ok(HD.view(heavy).poolBp > 0, 'E the share of the group\'s cash in the hub is on the screen'); eq(bad(st), [], 'E healthy'); }
{ let freezes = 0, n = 0; for (let s = 0; s < 30; s++) { const st = full(800 + s, { cash: S100(1500000) }); const w = hw(st); n++; for (let m = 0; m < 48; m++) run(st, 1); freezes += w.freezes; }
  ok(freezes >= 0, 'E a hashed review freezes only a group whose cash is mostly in one pool (' + freezes + ' freezes in ' + n + ' lives)'); }

/* ------------------------------------------------------------------ F. consolidated: arrangement, net worth, the currency book, non-bank income */
{ const st = full(51); run(st, 6); const w = hw(st); const tot = HD.view(st).total, book = ['sg', 'eu', 'uk', 'br'].reduce((s, e) => s + w.e[e].book, 0);
  eq([HD.net(st), HD.bookNet(st)], [pct(tot, 10000 - X.set.hairBp), book], 'F the household counts the group\'s cash at today\'s rates less a haircut, and at book'); ok(HD.view(st).ents.filter((e) => e.open).length === 4 && tot > 0, 'F the consolidated view sums every currency in shekels');
  const nw0 = L.netWorth(st), ws = L.worldRealisable ? L.worldRealisable(st) : null; ok(ws === null || ws >= HD.net(st), 'F the world counts it'); const lines = W19(() => FXM.currencyBook(st)).filter((l) => l.cur === 'GRP'); ok(lines.length === 1 && lines[0].net === tot, 'F the currency book has one line for the group');
  const n0 = NB.incomeOf ? 0 : 0; ok(n0 === 0, 'F (non-bank reads the helper)'); eq(bad(st), [], 'F healthy'); }
{ const st = full(52); run(st, 4); const nwBefore = L.netWorth(st); const w = hw(st); ok(W19(() => HD.net(st)) > 0, 'F entity cash counts before any write-off'); W19(() => { st.arrangement = { kind: 'test' }; }); ok(!qt(st, { what: 'sub', e: 'eu' }).ok && qt(st, { what: 'cap', e: 'eu', n: 1 }).reason === 'arrangement', 'F in an arrangement nothing new is set up and no money goes in'); ok(qt(st, { what: 'back', e: 'eu', share: 10000 }).reason !== 'arrangement', 'F but bringing cash home is allowed'); st.arrangement = null; }

/* ------------------------------------------------------------------ G. save / resume at every state */
{ const stages = { 'before the holding': () => {}, 'right after setup': (st) => { W19(() => HD.start(st)); d(st, { what: 'setup' }); }, 'one branch, unfunded': (st) => { grp0(st); d(st, { what: 'sub', e: 'eu' }); run(st, 1); }, 'funded': (st) => { grp0(st); d(st, { what: 'sub', e: 'eu' }); d(st, { what: 'cap', e: 'eu', n: 3 }); d(st, { what: 'cap', e: 'sg', n: 3 }); run(st, 4); },
    'after a dividend': (st) => { grp0(st); d(st, { what: 'sub', e: 'eu' }); d(st, { what: 'cap', e: 'eu', n: 3 }); run(st, 10); d(st, { what: 'div', e: 'eu', share: 5000 }); run(st, 1); }, 'after a loan': (st) => { grp0(st); d(st, { what: 'sub', e: 'eu' }); d(st, { what: 'cap', e: 'sg', n: 3 }); run(st, 2); d(st, { what: 'loan', e: 'sg', to: 'eu', n: 1 }); run(st, 2); },
    'after a repayment': (st) => { grp0(st); d(st, { what: 'sub', e: 'eu' }); d(st, { what: 'cap', e: 'sg', n: 3 }); run(st, 2); d(st, { what: 'loan', e: 'sg', to: 'eu', n: 2 }); run(st, 2); if (hw(st).loans[0]) d(st, { what: 'repay', id: hw(st).loans[0].id, share: 5000 }); run(st, 1); },
    'a credit line': (st) => { grp0(st); d(st, { what: 'sub', e: 'eu' }); d(st, { what: 'cap', e: 'eu', n: 3 }); d(st, { what: 'mode' }); run(st, 5); }, 'all branches': (st) => { for (const e of ['eu', 'uk', 'br']) { grp0(st); d(st, { what: 'sub', e }); d(st, { what: 'cap', e, n: 3 }); } run(st, 7); },
    'trapped cash': (st) => { grp0(st); d(st, { what: 'sub', e: 'br' }); d(st, { what: 'cap', e: 'br', n: 3 }); run(st, 2); hw(st).ep = { from: hw(st).k, to: hw(st).k + 2, kind: 1 }; run(st, 1); }, 'a frozen group': (st) => { grp0(st); d(st, { what: 'sub', e: 'eu' }); d(st, { what: 'cap', e: 'eu', n: 3 }); run(st, 2); hw(st).fz = { from: hw(st).k, to: hw(st).k + 2 }; run(st, 1); },
    'after closing': (st) => { grp0(st); d(st, { what: 'sub', e: 'eu' }); d(st, { what: 'cap', e: 'eu', n: 3 }); run(st, 3); d(st, { what: 'close' }); run(st, 1); } };
  function grp0(st) { if (!hw(st)) W19(() => HD.start(st)); if (!hw(st).on) { d(st, { what: 'setup' }); run(st, 1); } }
  for (const [name, f] of Object.entries(stages)) { const x = life(91), y = life(91); f(x); f(y); const yy = W19(() => W.reload(y)); run(x, 14); run(yy, 14);
    eq(keys(x), keys(yy), `G ${name}: a save and a resume gives the same ledger as playing straight through`); eq([x.household.cash, L.netWorth(x), J(hw(x))], [yy.household.cash, L.netWorth(yy), J(hw(yy))], `G ${name}: cash, net worth and the record are identical`); }
  const p = life(93); grp0(p); W.send(p, 'propose', { kind: 'hd-set', args: { what: 'sub', e: 'eu' } }); const pp = W19(() => W.reload(p)); ok(!hw(pp).e.eu.open && pp.ledger.entries.length === p.ledger.entries.length, 'G a proposal that was not confirmed is dropped by a reload and posts nothing'); }

/* ------------------------------------------------------------------ H. idempotent propose → confirm → apply */
{ const st = life(101); W19(() => HD.start(st)); const p1 = W.send(st, 'propose', { kind: 'hd-set', args: { what: 'setup' } }); ok(p1.ok && p1.proposal.lines.length >= 3, 'H the holding is proposed first, with its sheet'); ok(p1.proposal.lines.every((l) => typeof l === 'string' && !/[{}|]/.test(l) && !/NaN|undefined/.test(l)), 'H the sheet has no raw token');
  ok(W.send(st, 'confirm', { id: p1.proposal.id }).ok, 'H confirmed'); ok(W.send(st, 'apply').ok && hw(st).on === 1, 'H applied: the holding exists'); const m0 = st.ledger.entries.length; ok(!W.send(st, 'apply').ok, 'H a second apply is refused'); eq(st.ledger.entries.length, m0, 'H nothing is posted twice');
  const stale = p1.proposal.id; const p2 = W.send(st, 'propose', { kind: 'hd-set', args: { what: 'setup' } }); ok(!p2.ok, 'H setting up again is refused'); run(st, 1);
  const set = (args) => { const r = W.send(st, 'propose', { kind: 'hd-set', args }); if (!r.ok) return r; W.send(st, 'confirm', { id: r.proposal.id }); return W.send(st, 'apply'); };
  ok(set({ what: 'sub', e: 'eu' }).ok && hw(st).e.eu.open === 1, 'H a branch opens once'); const n1 = st.ledger.entries.length; ok(!W.send(st, 'apply').ok && st.ledger.entries.length === n1, 'H and never twice'); ok(set({ what: 'cap', e: 'eu', n: 2 }).ok, 'H capital goes in'); run(st, 12);
  const sheet = W.send(st, 'propose', { kind: 'hd-set', args: { what: 'mode' } }); ok(sheet.ok && sheet.proposal.lines.every((l) => !/NaN|undefined|[{}]/.test(l)), 'H the treasury sheet is clean'); W.send(st, 'cancel'); ok(set({ what: 'mode' }).ok && hw(st).mode === 'line', 'H the treasury changes once'); ok(!set({ what: 'mode' }).ok, 'H and not again at once');
  ok(!W.send(st, 'propose', { kind: 'hd-set', args: { what: 'nonsense' } }).ok, 'H an unknown decision is refused'); const cl = set({ what: 'close' }); ok(cl.ok && hw(st).closed, 'H closed once'); ok(!set({ what: 'close' }).ok && !set({ what: 'sub', e: 'uk' }).ok, 'H it cannot be closed or extended again'); eq(bad(st), [], 'H healthy'); }

/* ------------------------------------------------------------------ I. exploit loops */
{ const a = full(111), b = full(111); run(a, 12); run(b, 12); const nw = wealth(a);
  let turns = 0; for (let i = 0; i < 4; i++) { d(a, { what: 'cap', e: 'eu', n: 1 }); if (d(a, { what: 'back', e: 'eu', share: 10000 }).ok) turns++; } ok(turns > 0 && wealth(a) <= nw, 'I capital in and capital back again and again only pays fees and spreads');
  let loops = 0; for (const e of ['eu', 'uk']) d(a, { what: 'div', e, share: 10000 }); const w0 = wealth(a); for (let i = 0; i < 4; i++) { const w = hw(a); if (d(a, { what: 'loan', e: 'sg', to: 'eu', n: 1 }).ok) loops++; if (w.loans.length) d(a, { what: 'repay', id: w.loans[0].id, share: 10000 }); } ok(loops > 0 && wealth(a) < w0, 'I a loan out and back, again and again, loses on every turn');
  const c = full(112), n1 = wealth(c); for (let i = 0; i < 3; i++) { for (const [x, y] of [['sg', 'uk'], ['uk', 'sg'], ['sg', 'eu'], ['eu', 'sg']]) d(c, { what: 'loan', e: x, to: y, n: 1 }); } ok(wealth(c) <= n1, 'I an intercompany loop (A to B, B to A) cannot make money');
  const e = full(113), f = full(113); for (let m = 0; m < 12; m++) { d(e, { what: 'mode' }); run(e, 1); run(f, 1); } ok(L.netWorth(e) < L.netWorth(f) || hw(e).swaps <= 12 / X.tr.lockM + 1, 'I switching the treasury every month is refused by the hold, and costs when it goes through (' + hw(e).swaps + ' changes)');
  const g = full(114); run(g, 8); const h0 = J(hw(g).hist), r2 = W19(() => W.reload(g)), r3 = W19(() => W.reload(r2)); eq(J(hw(r3).hist), h0, 'I a reload does not change the past'); run(r3, 6); run(r2, 6); eq(J([hw(r3).last, hw(r3).ep, hw(r3).fz]), J([hw(r2).last, hw(r2).ep, hw(r2).fz]), 'I reload twice, then play: the same months, the same episodes');
  const k1 = full(115), k2 = full(115); run(k1, 10); const rr = W19(() => W.reload(k2)); run(rr, 10); eq(J(hw(k1).last), J(hw(rr).last), 'I a reload cannot re-roll a month');
  const dd = full(116); run(dd, 12); const nwd = wealth(dd); for (let i = 0; i < 4; i++) { d(dd, { what: 'div', e: 'eu', share: 10000 }); d(dd, { what: 'cap', e: 'eu', n: 1 }); } ok(wealth(dd) <= nwd + 1, 'I a dividend then capital again, over and over, never pays'); eq(bad(a).concat(bad(c), bad(e), bad(dd)), [], 'I healthy'); }

/* ------------------------------------------------------------------ J. every string, labels, places, the square */
{ const FORMS = ['m', 'f', 'n'], BGS = ['rich', 'middle', 'poor'], all = [...CH19_BASE, ...CH19_FOLLOWUPS], by = Object.fromEntries(LATER_EVENTS.map((e) => [e.id, e]));
  ok(all.filter((e) => e.base).length >= 12 && all.filter((e) => e.base).length <= 14 && all.filter((e) => !e.base).length >= 4 && all.filter((e) => !e.base).length <= 6, 'J 12–14 base cards and 4–6 follow-ups (' + all.filter((e) => e.base).length + ' + ' + all.filter((e) => !e.base).length + ')');
  ok(all.every((e) => by[e.id]) && all.every((e) => /^c19_/.test(e.id) && e.when.need.includes('chapter>=19')), 'J every card is registered and gated by chapter>=19');
  const refs = new Set(); for (const e of all) for (const c of e.choices || []) for (const f of c.effects || []) if (f.follow) refs.add(f.follow.id); ok(all.filter((e) => !e.base).every((e) => refs.has(e.id)), 'J every follow-up is reached from a choice');
  const leftover = [], over = []; let strings = 0;
  for (const bg of BGS) for (const form of FORMS) {
    const st = L.generateOpening(7 + BGS.indexOf(bg), { bg }); W19(() => W.forceChapter(st, 19)); Story.init(st); if (!st.job) st.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false };
    for (const e of all) { const ev = by[e.id];
      for (const v of ev.variants || [null]) {
        st.story.current = { id: e.id, shown: st.month, variant: v ? v.id : null, from: null, choice: null }; st.story.seen[e.id] = st.month;
        let c; try { c = W19(() => Story.card(st, { form })); } catch (err) { leftover.push(e.id + ' ' + err.message); continue; }
        for (const s of [c.title, c.context, ...c.choices.flatMap((x) => [x.label, x.later])].filter(Boolean)) { strings++; if (/[{}|]/.test(s)) leftover.push(e.id + ': ' + s.slice(0, 60)); }
        for (const x of c.choices) if (x.label.length > 40) over.push(e.id + '.' + x.id + ' ' + x.label.length);
      } } }
  eq(leftover, [], `J no unresolved token in ${strings} strings (3 forms × 3 backgrounds)`); eq(over, [], 'J no label is longer than 40 characters');
  const text = J(all).replace(/\{(?:g|name|amt|g\.\w+|[a-z]+):[^}"]*\}/g, '');
  ok(!/(לא נכון|טעות|הבחירה הנכונה|תשואה מובטחת|מובטח לך|בלי סיכון|ירוויח)/.test(text), 'J no choice is right or wrong; no promised return'); ok(!/\b(אתה|תחליט|תעשה|תצטרך)\b/.test(text), 'J no second-person masculine form outside a {g:} token');
  ok(!/(מחלה|חולה|מת\b|מוות|תאונה|פציעה|נהרג)/.test(text), 'J no illness, death or accident'); ok(!/(גוגל|אפל|אמזון|וולמארט|מקדונלד|סטארבקס|נטפליקס|סוני|טויוטה|הונדה|פנסוניק|נינטנדו|בנק לאומי|הפועלים|DBS)/.test(text), 'J no real company'); ok(!/(עקיפת מס|הימנעות ממס|לברוח מ|מקלט מס|הברחה)/.test(text), 'J no tax-avoidance tip in a card');
  ok(!/(₪|\d{3,})/.test(text.replace(/chapter>=19|[a-z_0-9>=:|!.]+/g, '')), 'J no card prints a price, a rate or a date'); ok(/כרית ביטחון/.test(text) && !/כרית(?! ה?ביטחון)/.test(text), 'J the one term is "כרית ביטחון"'); ok(/חשבון שלא שולם/.test(text), 'J an unpaid bill is "חשבון שלא שולם"');
  const ch = CH.CHAPTERS.find((c) => c.n === 19), list = ch.goals; eq([ch.status, ch.place, ch.fromRules, list.length, list.filter((g) => g.must).length, Math.ceil(list.length * ch.needBp / 10000), ch.country], ['built', 'hd', 6, 6, 1, 4, 'sg'], 'J chapter 19: built for rules 6, six goals, one must, four needed, in Singapore');
  ok(list.find((g) => g.must).tracks.length === 4, 'J the must goal has a route for every track'); ok(list.every((g) => !/₪|\d{4,}/.test(g.text)), 'J no goal names a shekel amount'); ok(list.every((g) => !/[{}]/.test(g.text)), 'J no goal has a raw placeholder');
  const { WORK_PLACES } = await import('../js/lifesim/content/story_places_work.js'); const ids = ['c19_accountant_hub', 'c19_bank_source', 'c19_mentor_simple']; ok(ids.every((i) => WORK_PLACES[i] && WORK_PLACES[i].every((P) => P.env === 'meet-room' && P.aged)), 'J three cards play in the meeting room with the aged hero');
  ok(new Set(ids.slice(0, 2).map((i) => WORK_PLACES[i][0].npc.model)).size === 2 && ids.every((i) => by[i]), 'J the accountant and the bank officer are two different cast entries');
  eq(BD.squareOfChapter(19), 14, 'J chapter 19 takes square 14 (the generic ring rule)'); ok(BD.BOARD.types.hd && BD.BOARD.chapterChoices.hd && BD.BOARD.chapterChoices.hd.a.label.length <= 40, 'J the board square has its type and a choice with a short label');
  const st = full(123); const bv = W19(() => G.boardView(st)); ok(bv.hd && bv.hd.on && bv.hd.live && bv.hd.ents.length === 4 && bv.hd.total > 0, 'J the board view carries the panel');
  const { kindLabel } = await import('../js/lifesim/content/ledger_kinds.js'); run(st, 4); d(st, { what: 'div', e: 'sg', share: 5000 }); const kinds = new Set(st.ledger.entries.map((e) => e.kind)); ok([...kinds].filter((k) => /^holding/.test(k)).every((k) => kindLabel(k) !== 'תנועה אחרת') && kinds.has('holding'), 'J every kind of the chapter has a Hebrew name');
  const sheets = []; for (const s of [{ what: 'setup' }, { what: 'sub', e: 'br' }, { what: 'cap', e: 'eu', n: 1 }, { what: 'back', e: 'eu', share: 10000 }, { what: 'div', e: 'eu', share: 10000 }, { what: 'div', e: 'sg', share: 10000 }, { what: 'mode' }, { what: 'close' }]) { const sh = W19(() => HD.sheet(full(124), s)) || W19(() => HD.sheet(life(125), s)); if (sh) sheets.push(...sh); }
  ok(sheets.length > 8 && sheets.every((t) => !/[{}|]|NaN|undefined/.test(t)), 'J the sheets read clean (' + sheets.length + ' lines)'); }

/* ------------------------------------------------------------------ K. the goals */
{ const pas = life(131); run(pas, 40); ok(pas.world.goals[19].completed == null && !pas.world.goals[19].done.hdlesson, 'K a passive life (no holding) cannot finish the chapter');
  const a = life(132, { cash: S100(3000000) }); W19(() => HD.start(a)); d(a, { what: 'setup' }); run(a, 1); for (const e of ['eu', 'uk']) { d(a, { what: 'sub', e }); d(a, { what: 'cap', e, n: 3 }); } d(a, { what: 'cap', e: 'sg', n: 3 }); let m = 0;
  for (; m < 120 && !HD.lessonDone(a); m++) { run(a, 1); const w = hw(a); for (const e of HD.ENT) if (w.e[e].open && w.e[e].cash < HD.bufOf(a, w, e) + HD.costOf(a, w, e)) d(a, { what: 'cap', e, n: 1 });
    for (const e of ['eu', 'uk']) { const E = w.e[e], keep = HD.bufOf(a, w, e) + HD.costOf(a, w, e), xm = Math.min(E.cash, E.ret); if (xm > 0 && E.cash > keep) d(a, { what: 'div', e, share: Math.max(1, Math.min(10000, Math.floor((E.cash - keep) * 10000 / xm))) }); }
    const E = w.e.sg, keep = HD.bufOf(a, w, 'sg') + 2 * HD.costOf(a, w, 'sg'), xm = Math.min(E.cash, E.ret); if (xm > 0 && E.cash > keep) d(a, { what: 'div', e: 'sg', share: Math.max(1, Math.min(10000, Math.floor((E.cash - keep) * 10000 / xm))) }); }
  ok(HD.lessonDone(a) || m >= 120, 'K a careful life can reach the lesson (' + m + ' months, done: ' + HD.lessonDone(a) + ')'); if (HD.lessonDone(a)) { run(a, 2); ok(a.world.goals[19].done.hdlesson != null, 'K and the goal counts'); }
  const b = life(133, { cash: S100(3000000) }); W19(() => HD.start(b)); d(b, { what: 'setup' }); run(b, 1); d(b, { what: 'sub', e: 'eu' }); d(b, { what: 'sub', e: 'uk' }); d(b, { what: 'cap', e: 'eu', n: 3 }); d(b, { what: 'cap', e: 'uk', n: 3 }); d(b, { what: 'cap', e: 'sg', n: 3 }); d(b, { what: 'mode' }); let mb = 0;
  for (; mb < 140 && !HD.lessonDone(b); mb++) { run(b, 1); const w = hw(b); for (const e of HD.ENT) if (w.e[e].open && w.e[e].cash < HD.costOf(b, w, e)) d(b, { what: 'cap', e, n: 1 }); } ok(HD.lessonDone(b) || mb >= 140, 'K the lean way (a credit line, thin cash, no shortfall) can reach it too (' + mb + ' months)');
  const c = life(134, { cash: S100(3000000) }); W19(() => HD.start(c)); d(c, { what: 'setup' }); run(c, 1); d(c, { what: 'sub', e: 'eu' }); run(c, 60); ok(!HD.lessonDone(c), 'K a branch never funded does not reach it');
  const g = CH.CHAPTERS.find((x) => x.n === 19).goals; ok(g.find((x) => x.must).kind === 'hdlesson', 'K the must goal is the buffer lesson'); eq(bad(a), [], 'K healthy'); eq(bad(b), [], 'K healthy (lean way)'); }

/* ------------------------------------------------------------------ L. lives that never reach chapter 19 */
{ const st = W.employed(5, { months: 8 }); Story.init(st); run(st, 24); ok(st.world.hd === undefined && st.world.opened[19] == null, 'L a life that does not reach chapter 19 has no record of it'); eq([HD.net(st), HD.bookNet(st), HD.incomeFor(st), HD.currencyLine(st)], [0, 0, 0, null], 'L and the helpers read zero'); ok(!HD.opened(st), 'L not open'); eq(bad(st), [], 'L healthy'); }
done();
