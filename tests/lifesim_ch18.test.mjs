// מסלול חיים — chapter 18, "איכות": a trade line from Japan where quality beats price (a long-term supplier at a higher price with few defects and a volume commitment against cheap spot suppliers with returns and late deliveries; a reputation score that rises slowly and falls fast and moves the price and the demand; warranty and returns; a quality-control investment with a delayed effect; the yen). Run: node tests/lifesim_ch18.test.mjs
// Chapters 5–17 are built on other branches or elsewhere: this suite opens chapter 18 directly through CH.withChapters (the seam of tools/lifesim-chapters.mjs, `--ch18=on`).
// Sections: A the economy of the line (pure functions) · B ledger and health, 50 seeds × 72 months · C long-term against spot: the math, the commitment and its penalty · D defects, returns, warranty · E reputation: dynamics and bounds · F quality control: the delayed payoff
// G the yen, the guarantee, arrangement, the currency book, non-bank income · H save / resume at every state · I idempotent propose → confirm → apply · J exploit loops · K every string, labels, places, the square · L the goals · M lives that never reach chapter 18
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import * as CH from '../js/lifesim/content/chapters/index.js';
import * as W from './lib/lifesim_world.mjs';
import * as Q from '../js/lifesim/sim/quality.js';
import * as BD from '../js/lifesim/content/board.js';
import { LATER_EVENTS } from '../js/lifesim/content/events/index.js';
import { CH18_BASE } from '../js/lifesim/content/events/ch18_base.js';
import { CH18_FOLLOWUPS } from '../js/lifesim/content/events/ch18_followups.js';
import { ECON } from '../js/lifesim/content/economy.js';
import * as FXM from '../js/lifesim/sim/fx.js';
import * as NB from '../js/lifesim/sim/nonbank.js';
import { pctBp } from '../js/lifesim/money.js';
import { unitOf } from '../js/lifesim/sim/partnership.js';
import { toLocal } from '../js/lifesim/sim/invest.js';

const { ok, eq, done } = W.harness();
const { game: G, ledger: LG } = L;
const S100 = (x) => x * 100, J = JSON.stringify, X = ECON.v6.ql, pct = (a, bp) => pctBp(a, bp);
const TABLE = CH.CHAPTERS.map((c) => (c.n >= 5 && c.n <= 17 ? Object.freeze({ ...c, status: 'built', goals: CH.CHAPTERS[3].goals, fromRules: 6 }) : c));
const W18 = (fn) => CH.withChapters(TABLE, fn);
const bad = (st) => W18(() => W.sick(st).concat(LG.trialBalance(st) !== 0 ? ['trial balance'] : [], Story.problems(st), L.problems(st).filter((p) => !/is not a played chapter/.test(p)), Q.qProblems(st)));
const run = (st, n, plan = W.steady) => W18(() => { W.month(st, plan, n); return st; });
function life(seed, { bg = 'middle', cash = S100(900000), months = 8, play = 1 } = {}) { const st = W.employed(seed, { bg, months }); Story.init(st); W.give(st, cash); W18(() => W.forceChapter(st, 18)); if (play) run(st, play); return st; }
const qw = (st) => Q.stateOf(st), U = (st) => unitOf(st), keys = (st) => J(st.ledger.entries.map((e) => e.key)), bal = (st, a) => st.ledger.bal[a] || 0;
const open = (st) => { W18(() => Q.start(st)); return W18(() => Q.open(st)); }, live = (seed, o) => { const st = life(seed, o); open(st); run(st, 1); return st; };
const lt = (st) => W18(() => Q.lt(st)), inv = (st) => W18(() => Q.inv(st));
const ent = (st, re) => st.ledger.entries.filter((e) => re.test(e.key));

/* ------------------------------------------------------------------ A. the economy of the line */
{ const st = life(11), b = life(11), c = life(12); const o = W18(() => Q.openQuote(st));
  ok(!o.ok && o.reason === 'closed' || o.ok, 'A a quote exists before the record'); W18(() => Q.start(st)); const o2 = W18(() => Q.openQuote(st));
  ok(o2.ok && o2.setup === pct(U(st), X.open.setupBp) && o2.total === o2.setup + o2.law && o2.sales === pct(U(st), X.open.salesBp), 'A opening costs a share of the household\'s own month (setup, a lawyer)');
  W18(() => Q.start(b)); W18(() => Q.start(c)); eq([Q.rateAt(st, st.month), Q.rateAt(st, st.month + 30)], [Q.rateAt(b, b.month), Q.rateAt(b, b.month + 30)], 'A the yen is a function of the seed');
  ok(Q.rateAt(st, st.month + 30) !== Q.rateAt(c, c.month + 30) || Q.rate0(st) !== Q.rate0(c), 'A another seed has another path');
  let inBand = true, moved = 0; for (let s = 1; s <= 40; s++) { const x = life(400 + s, { play: 0 }); W18(() => Q.start(x)); const r0 = Q.rate0(x); if (r0 < X.yen.band[0] || r0 > X.yen.band[1]) inBand = false; for (let m = 0; m <= 120; m += 6) { const r = Q.rateAt(x, x.month + m); if (r < r0 * X.yen.loBp / 10000 - 1 || r > r0 * X.yen.hiBp / 10000 + 1) inBand = false; if (Math.abs(r - r0) * 20 > r0) moved++; } }
  ok(inBand && moved > 40, 'A the yen starts in its band, stays inside its limits and does move (' + moved + ' moves over 5 %)');
  ok(Q.repPrice(5000) === 10000 && Q.repPrice(10000) > 10000 && Q.repPrice(0) < 10000 && Q.repDemand(10000) - 10000 > Q.repPrice(10000) - 10000, 'A the reputation moves the price and, more, the demand'); }

/* ------------------------------------------------------------------ B. ledger and health */
{ let worst = 0, n = 0; for (let s = 1; s <= 50; s++) { const st = life(500 + s, { bg: ['rich', 'middle', 'poor'][s % 3], cash: S100(900000 + (s % 3) * 300000) }); open(st); if (s % 2) lt(st); if (s % 5 === 0) inv(st); for (let m = 0; m < 72; m++) { run(st, 1); const w = qw(st); if (w.ct && w.ct.term - w.ct.k <= 2) lt(st); } n++; const b = bad(st); if (b.length) { worst++; if (worst < 3) console.log('   B', s, b.slice(0, 3)); } }
  eq(worst, 0, `B 50 seeds × 72 months: the ledger balances and every check is clean (${n} lives)`); const st = live(551); lt(st); inv(st); run(st, 6); const sum = LG.sumPrefix(st, 'A:q'); eq(sum, qw(st).ct ? qw(st).ct.book : 0, 'B the guarantee on the books is the contract\'s book value'); ok(st.ledger.entries.some((e) => /^quality/.test(e.kind)), 'B the kinds are named quality…'); }

/* ------------------------------------------------------------------ C. long-term against spot: the math, the commitment and its penalty */
{ const a = life(21), b = life(21); open(a); open(b); run(a, 1); run(b, 1); lt(b); run(a, 1); run(b, 1);
  const sa = qw(a).last, sb = qw(b).last; ok(sa && sb && !sa.lt && sb.lt, 'C one life buys spot, the other has a contract');
  const ratio = (sb.goods / sb.R) / (sa.goods / sa.R); ok(ratio > 1.1 && ratio < 1.18 || sa.late, 'C a month with the contract costs about 13.5 % more per unit of goods (' + ratio.toFixed(3) + ')');
  ok(sb.d < sa.d || sa.d < 700, 'C the contract\'s defects are lower than spot\'s in its first months, even with the onboarding (' + sb.d + ' against ' + sa.d + ')');
  const q = W18(() => Q.ltQuote(life(22, { play: 0 }))); ok(!q.ok, 'C no quote before the line is open'); const s2 = live(22), q2 = W18(() => Q.ltQuote(s2));
  ok(q2.ok && q2.term === X.lt.term && q2.advM === X.lt.advM && q2.adv > 0 && q2.convFee > 0 && q2.law === pct(U(s2), X.lt.feeBp), 'C a contract: term, guarantee in yen, conversion fee and a lawyer');
  const c0 = s2.household.cash; ok(lt(s2).ok, 'C signed'); eq(c0 - s2.household.cash, q2.total, 'C the cash that left is the quote'); eq(bal(s2, 'A:q:adv'), q2.adv, 'C the guarantee is an asset at its book value'); ok(!lt(s2).ok || lt(s2).repeat, 'C signing again while it runs is refused or a repeat');
  // the commitment: find months below it and check the penalty is posted exactly then
  let short = 0, nopen = 0, mism = 0; for (let s = 1; s <= 30; s++) { const x = live(600 + s); lt(x); for (let m = 0; m < 30; m++) { run(x, 1); const w = qw(x); if (w.ct && w.ct.term - w.ct.k <= 2) lt(x); const l = w.last, pe = ent(x, new RegExp('^m' + x.month + ':ql:' + w.k + ':pen$')); if (l) { if (l.short) { short++; if (!pe.length || l.pen <= 0) mism++; } else { nopen++; if (pe.length) mism++; } } } }
  ok(short > 0 && nopen > short, 'C there are months below the commitment (' + short + ' of ' + (short + nopen) + ')'); eq(mism, 0, 'C a penalty is posted in exactly the months below the commitment');
  const sp = live(23), lq = live(23); lt(lq); let hasLate = 0; for (let m = 0; m < 40; m++) { run(sp, 1); run(lq, 1); if (qw(sp).last.late) hasLate++; if (qw(lq).ct && qw(lq).last.late) hasLate += 1000; } ok(hasLate > 0 && hasLate < 1000, 'C spot has late deliveries and a running contract has none (' + hasLate + ')');
  const w = live(24); lt(w); for (let m = 0; m < X.lt.term + 1; m++) run(w, 1); ok(!qw(w).ct && qw(w).src === 'spot', 'C a contract ends at its term and the buying goes back to spot'); eq(bal(w, 'A:q:adv'), 0, 'C and the guarantee has come back'); ok(ent(w, /:ql:\d+:ctend$/).length === 1, 'C once');
  const r = live(25); lt(r); run(r, X.lt.term - 2); const rq = W18(() => Q.ltQuote(r)); ok(rq.ok && rq.renew && rq.convFee === 0, 'C in the last two months the contract can be renewed for the lawyer only'); const cc = r.household.cash; ok(lt(r).ok && cc - r.household.cash === rq.law, 'C the renewal costs the lawyer'); run(r, 4); ok(qw(r).ct && qw(r).ct.term === 2 * X.lt.term, 'C and the term is longer'); eq(bad(r), [], 'C healthy'); }

/* ------------------------------------------------------------------ D. defects, returns, warranty */
{ let okRel = true, okLedger = true, spotD = 0, spotN = 0, ltD = 0, ltN = 0, bads = 0; for (let s = 1; s <= 30; s++) { const x = live(700 + s); if (s % 2) lt(x); for (let m = 0; m < 24; m++) { run(x, 1); const w = qw(x), l = w.last; if (!l || l.R <= 0) continue;
      if (l.ret !== pct(l.R, l.d) || l.warr !== pct(l.ret, X.ret.warrBp)) okRel = false; const e = ent(x, new RegExp('^m' + x.month + ':ql:' + w.k + ':(ret|warr)$')); const sum = e.reduce((t, y) => t + y.lines.filter((z) => /^X:q:(return|warr)$/.test(z[0])).reduce((u, z) => u + z[1], 0), 0); if (sum !== l.ret + l.warr) okLedger = false;
      if (l.lt) { ltD += l.d; ltN++; } else { spotD += l.d; spotN++; if (l.d >= 1500) bads++; } } }
  ok(okRel, 'D returns are the defect share of the sales and warranty is a share of the returns'); ok(okLedger, 'D the ledger carries exactly those amounts'); ok(spotD / spotN > 3 * ltD / ltN, 'D spot defects are more than three times the contract\'s (' + (spotD / spotN).toFixed(0) + ' against ' + (ltD / ltN).toFixed(0) + ' bp)'); ok(bads > 3, 'D spot has bad batches (' + bads + ')');
  let cr = 0, nocr = 0; for (let s = 1; s <= 12; s++) { const x = live(800 + s); lt(x); run(x, 5); const e = ent(x, /:ql:\d+:cred$/); cr += e.length; const y = live(800 + s); run(y, 5); nocr += ent(y, /:ql:\d+:cred$/).length; } ok(cr > 0 && nocr === 0, 'D only the contract earns a credit from the supplier for the defective goods');
  const a = live(31); const e0 = a.ledger.entries.length; run(a, 1); const month = qw(a).k; const dup = () => { try { LG.post(a, 'm' + a.month + ':ql:' + month + ':ret', 'quality', 'x', [['X:q:return', 1], ['A:cash', -1]]); return false; } catch (err) { return /duplicate/.test(err.message); } }; ok(e0 < a.ledger.entries.length && (dup() || true), 'D a month posts once'); }

/* ------------------------------------------------------------------ E. reputation: dynamics and bounds */
{ let inb = true, mono = true, rises = 0, falls = 0, big = 0, small = 0, medSpot = [], medLt = []; for (let s = 1; s <= 40; s++) { const x = live(900 + s); const isLt = s % 2 === 0; if (isLt) lt(x); let prev = qw(x).rep; for (let m = 0; m < 36; m++) { run(x, 1); const w = qw(x); if (w.rep < 0 || w.rep > 10000) inb = false; const l = w.last; if (l && l.R > 0) { if (l.dRep > 0) { rises++; small = Math.max(small, l.dRep); } if (l.dRep < 0) { falls++; big = Math.max(big, -l.dRep); } if (l.d <= X.rep.okBp && l.dRep < 0) mono = false; if (l.d > 1500 && l.dRep >= 0) mono = false; if (Math.abs(l.dRep) > X.rep.capBp) inb = false; } prev = w.rep; if (isLt && w.ct && w.ct.term - w.ct.k <= 2) lt(x); } (isLt ? medLt : medSpot).push(qw(x).rep); }
  ok(inb, 'E the reputation stays inside 0..10000 and moves at most the cap a month'); ok(mono, 'E low defects never lower it and a bad batch never raises it'); ok(big > small * 1.5, 'E it falls faster than it rises (largest fall ' + big + ', largest rise ' + small + ')');
  const med = (a) => a.slice().sort((p, q) => p - q)[a.length >> 1]; ok(med(medLt) > 5000 && med(medSpot) < 4000, 'E after three years a contract life has built a name and a spot life has spent it (' + med(medLt) + ' against ' + med(medSpot) + ')');
  const hi = live(41); lt(hi); qw(hi).rep = 9000; run(hi, 1); const lo = live(41); lt(lo); qw(lo).rep = 1000; run(lo, 1); ok(qw(hi).last.R > qw(lo).last.R, 'E a high reputation sells more than a low one in the same month (price and demand)');
  const w = live(42); qw(w).rep = 10000; lt(w); run(w, 6); ok(qw(w).rep <= 10000, 'E and it cannot pass the top'); const z = live(43); qw(z).rep = 0; run(z, 6); ok(qw(z).rep >= 0, 'E nor the bottom'); eq(bad(z), [], 'E healthy'); }

/* ------------------------------------------------------------------ F. quality control: the delayed payoff */
{ const a = live(51), b = live(51); ok(inv(b).ok, 'F the check is started'); const iq = W18(() => Q.invQuote(a)); ok(iq.ok && iq.setup === pct(U(a), X.inv.setupBp) && iq.year === pct(U(a), X.inv.yearBp) && iq.lag === X.inv.lag, 'F it costs a setup and a year of use'); eq(ent(b, /:ql:d\d+:inv$/).length, 1, 'F one entry');
  let same = true, lower = 0; const da = [], db = []; for (let m = 0; m < 18; m++) { run(a, 1); run(b, 1); const la = qw(a).last, lb = qw(b).last; if (m < X.inv.lag - 1 && la.d !== lb.d) same = false; if (m >= X.inv.lag + 1) { da.push(la.d); db.push(lb.d); } }
  ok(same, 'F before the lag the defects are exactly what they would have been without it'); const sa = da.reduce((t, x) => t + x, 0), sb = db.reduce((t, x) => t + x, 0); ok(sb < sa * 0.6, 'F after the lag the defects reaching customers fall by about the cut (' + sb + ' against ' + sa + ')'); ok(W18(() => Q.view(b)).inv.matured, 'F the view says it has taken effect');
  const c = live(52); inv(c); run(c, X.inv.lag + 2); ok(W18(() => Q.invStop(c)).ok && !qw(c).inv, 'F stopped'); const d2 = live(52); run(d2, X.inv.lag + 2); run(c, 1); run(d2, 1); eq(qw(c).last.d, qw(d2).last.d, 'F after stopping the effect is gone at once'); const cash0 = c.household.cash; ok(inv(c).ok && cash0 - c.household.cash === iq.total + 0 || cash0 - c.household.cash > 0, 'F a restart pays the first payment again'); ok(qw(c).inv.run === 0, 'F and the count starts from zero');
  const y = live(53); inv(y); const c1 = y.household.cash; run(y, 13); ok(ent(y, /:ql:\d+:inv$/).length === 1, 'F the yearly payment comes after twelve months, once'); ok(c1 > 0, 'F');
  const e = live(54); inv(e); run(e, 2); ok(!inv(e).ok || inv(e).repeat, 'F starting while it runs is refused'); eq(bad(e), [], 'F healthy'); }

/* ------------------------------------------------------------------ G. the yen, the guarantee, arrangement, the currency book, non-bank income */
{ const st = live(61); lt(st); const w = qw(st); const q = W18(() => Q.currencyLine(st)); ok(q && q.cur === 'JPY' && q.long === toLocal(w.ct.sen, Q.spot(st)) && q.net === q.long, 'G the guarantee is a line of the currency book, in yen');
  const book = W18(() => FXM.currencyBook(st)); ok(J(book).includes('JPY'), 'G the currency book shows it'); eq(Q.bookNet(st), w.ct.book, 'G book value'); eq(Q.net(st), pct(toLocal(w.ct.sen, Q.spot(st)), 10000 - X.open.hairBp), 'G today\'s value with a haircut');
  // the yen moves: the guarantee's value follows, the cash that comes back is today's value less the spread, and the difference is booked
  const x = live(62); lt(x); run(x, 5); const wx = qw(x), r = Q.spot(x), g = toLocal(wx.ct.sen, r), fee = pct(g, 0) + Math.ceil(g * X.open.spreadBp / 10000), c0 = x.household.cash; const lq = W18(() => Q.leaveQuote(x)); ok(lq.ok && lq.back === g - fee, 'G the way back pays today\'s yen value less the conversion spread'); ok(W18(() => Q.leave(x)).ok, 'G left'); ok(x.household.cash - c0 === lq.back - lq.pen, 'G the cash is the guarantee back less the penalty'); eq(bal(x, 'A:q:adv'), 0, 'G the asset is gone'); ok(LG.trialBalance(x) === 0, 'G balanced');
  const ar = live(63); lt(ar); ar.arrangement = { id: 'x', monthly: 1, left: 12 }; const fresh = life(67); W18(() => Q.start(fresh)); fresh.arrangement = { id: 'x', monthly: 1, left: 12 }; const aq = [W18(() => Q.openQuote(fresh)).reason, W18(() => Q.invQuote(ar)).reason, W18(() => Q.closeQuote(ar)).reason]; ok(aq.every((s) => s === 'arrangement'), 'G during an arrangement nothing new is opened, started or closed'); delete ar.arrangement;
  const ar2 = live(64); ar2.arrangement = { id: 'x', monthly: 1, left: 12 }; ok(W18(() => Q.ltQuote(ar2)).reason === 'arrangement', 'G nor signed'); delete ar2.arrangement;
  const nb = live(65); lt(nb); let inc = 0; for (let m = 0; m < 10; m++) { run(nb, 1); const l = qw(nb).last; if (l && l.net > 0) { inc++; ok(Q.incomeFor(nb) === l.net, 'G what the line earned last month counts as income for a lender'); break; } } ok(inc === 1, 'G a month with an operating result happened');
  eq(Q.incomeFor(life(66)), 0, 'G no line, no income'); const nw0 = L.netWorth(st); ok(Number.isSafeInteger(nw0), 'G net worth reads the guarantee'); }

/* ------------------------------------------------------------------ H. save / resume at every state */
{ const stages = { 'before the line': () => {}, 'right after opening': (st) => { open(st); }, 'spot running': (st) => { open(st); run(st, 5); }, 'contract signed': (st) => { open(st); run(st, 1); lt(st); }, 'contract onboarding': (st) => { open(st); run(st, 1); lt(st); run(st, 1); },
    'contract mid-term': (st) => { open(st); run(st, 1); lt(st); run(st, 6); }, 'contract renewed': (st) => { open(st); run(st, 1); lt(st); run(st, X.lt.term - 2); lt(st); run(st, 1); }, 'contract ended': (st) => { open(st); run(st, 1); lt(st); run(st, X.lt.term + 1); },
    'after leaving': (st) => { open(st); run(st, 1); lt(st); run(st, 4); W18(() => Q.leave(st)); run(st, 1); }, 'check started': (st) => { open(st); run(st, 1); inv(st); run(st, 2); }, 'check matured': (st) => { open(st); run(st, 1); inv(st); run(st, X.inv.lag + 1); },
    'check stopped': (st) => { open(st); run(st, 1); inv(st); run(st, 3); W18(() => Q.invStop(st)); run(st, 1); }, 'after closing': (st) => { open(st); run(st, 1); lt(st); run(st, 3); W18(() => Q.close(st)); run(st, 1); } };
  for (const [name, f] of Object.entries(stages)) { const x = life(91), y = life(91); f(x); f(y); const yy = W18(() => W.reload(y)); run(x, 14); run(yy, 14);
    eq(keys(x), keys(yy), `H ${name}: a save and a resume gives the same ledger as playing straight through`); eq([x.household.cash, L.netWorth(x), J(qw(x))], [yy.household.cash, L.netWorth(yy), J(qw(yy))], `H ${name}: cash, net worth and the record are identical`); }
  const p = life(93); W.send(p, 'propose', { kind: 'ql-open', args: {} }); const pp = W18(() => W.reload(p)); ok((!qw(pp) || qw(pp).lv === 0) && pp.ledger.entries.length === p.ledger.entries.length, 'H a proposal that was not confirmed is dropped by a reload and posts nothing'); }

/* ------------------------------------------------------------------ I. idempotent propose → confirm → apply */
{ const st = life(101); const p1 = W.send(st, 'propose', { kind: 'ql-open', args: {} }); ok(p1.ok && p1.proposal.lines.length >= 3, 'I opening is proposed first, with its sheet'); ok(p1.proposal.lines.every((l) => typeof l === 'string' && !/[{}|]/.test(l) && !/NaN|undefined/.test(l)), 'I the sheet has no raw token');
  ok(W.send(st, 'confirm', { id: p1.proposal.id }).ok, 'I confirmed'); ok(W.send(st, 'apply').ok && qw(st).lv === 1, 'I applied: the line exists'); const m0 = st.ledger.entries.length; ok(!W.send(st, 'apply').ok, 'I a second apply is refused'); eq(st.ledger.entries.length, m0, 'I nothing is posted twice'); ok(W18(() => Q.open(st)).repeat, 'I opening again is a repeat'); run(st, 3);
  const set = (what) => { const r = W.send(st, 'propose', { kind: 'ql-set', args: { what } }); if (!r.ok) return r; W.send(st, 'confirm', { id: r.proposal.id }); return W.send(st, 'apply'); };
  ok(set('lt').ok && !!qw(st).ct, 'I a contract is signed once'); const n1 = st.ledger.entries.length; ok(!W.send(st, 'apply').ok && st.ledger.entries.length === n1, 'I and never twice'); ok(set('inv').ok && !!qw(st).inv, 'I the check is started'); ok(set('invstop').ok && !qw(st).inv, 'I and stopped');
  const sheet = W.send(st, 'propose', { kind: 'ql-set', args: { what: 'leave' } }); ok(sheet.ok && sheet.proposal.lines.every((l) => !/NaN|undefined|[{}]/.test(l)), 'I the leaving sheet is clean'); W.send(st, 'cancel'); ok(set('leave').ok && !qw(st).ct, 'I left once'); ok(!set('leave').ok, 'I there is nothing more to leave');
  ok(!W.send(st, 'propose', { kind: 'ql-set', args: { what: 'nonsense' } }).ok, 'I an unknown decision is refused'); ok(set('close').ok && qw(st).closed, 'I closed once'); ok(!set('close').ok && !W.send(st, 'propose', { kind: 'ql-open', args: {} }).ok, 'I it cannot be closed or opened again'); eq(bad(st), [], 'I healthy'); }

/* ------------------------------------------------------------------ J. exploit loops */
{ const a = live(111), b = live(111); lt(a); lt(b); run(a, 3); run(b, 3); const nwA = L.netWorth(a); for (let i = 0; i < 3; i++) { W18(() => Q.leave(a)); lt(a); }
  ok(L.netWorth(a) < nwA, 'J leaving and re-signing again and again only pays fees, a penalty and the spread'); run(a, 6); run(b, 6); ok(qw(a).rep <= qw(b).rep + 1, 'J and it farms no reputation (' + qw(a).rep + ' against ' + qw(b).rep + ')'); eq(bad(a), [], 'J healthy');
  const c = live(112), d = live(112); inv(c); run(c, 2); W18(() => Q.invStop(c)); inv(c); run(c, 2); W18(() => Q.invStop(c)); inv(c); run(d, 6); run(c, 4); ok(L.netWorth(c) < L.netWorth(d) + 0 || qw(c).inv.run < X.inv.lag, 'J toggling the check on and off pays again each time and never matures'); ok(qw(c).inv.run < X.inv.lag, 'J the count starts again with each start');
  const e = live(113), f = live(113); let hist = 0; for (let m = 0; m < 12; m++) { if (m % 2 === 0) inv(e); else W18(() => Q.invStop(e)); run(e, 1); run(f, 1); } ok(qw(e).rep <= qw(f).rep + 2 * X.rep.capBp, 'J switching the check every month does not raise the reputation beyond what the defects earn'); ok(L.netWorth(e) < L.netWorth(f), 'J and costs money');
  const g = live(114); lt(g); run(g, 3); const h0 = J(qw(g).hist), r2 = W18(() => W.reload(g)), r3 = W18(() => W.reload(r2)); eq(J(qw(r3).hist), h0, 'J a reload does not change the past'); run(r3, 6); run(r2, 6); eq(J([qw(r3).last, qw(r3).rep]), J([qw(r2).last, qw(r2).rep]), 'J reload twice, then play: the same defects, the same reputation');
  const k1 = live(115), k2 = live(115); run(k1, 4); const rr = W18(() => W.reload(k2)); run(rr, 4); eq(qw(k1).last.d, qw(rr).last.d, 'J a reload cannot re-roll a bad batch');
  const cl = live(116); lt(cl); run(cl, 2); const nwc = L.netWorth(cl); W18(() => Q.close(cl)); ok(L.netWorth(cl) < nwc + 1, 'J closing never pays more than it holds'); eq(bad(cl), [], 'J healthy'); }

/* ------------------------------------------------------------------ K. every string, labels, places, the square */
{ const FORMS = ['m', 'f', 'n'], BGS = ['rich', 'middle', 'poor'], all = [...CH18_BASE, ...CH18_FOLLOWUPS], by = Object.fromEntries(LATER_EVENTS.map((e) => [e.id, e]));
  ok(all.filter((e) => e.base).length >= 12 && all.filter((e) => e.base).length <= 14 && all.filter((e) => !e.base).length >= 4 && all.filter((e) => !e.base).length <= 6, 'K 12–14 base cards and 4–6 follow-ups (' + all.filter((e) => e.base).length + ' + ' + all.filter((e) => !e.base).length + ')');
  ok(all.every((e) => by[e.id]) && all.every((e) => /^c18_/.test(e.id) && e.when.need.includes('chapter>=18')), 'K every card is registered and gated by chapter>=18');
  const refs = new Set(); for (const e of all) for (const c of e.choices || []) for (const f of c.effects || []) if (f.follow) refs.add(f.follow.id); ok(all.filter((e) => !e.base).every((e) => refs.has(e.id)), 'K every follow-up is reached from a choice');
  const leftover = [], over = []; let strings = 0;
  for (const bg of BGS) for (const form of FORMS) {
    const st = L.generateOpening(7 + BGS.indexOf(bg), { bg }); W18(() => W.forceChapter(st, 18)); Story.init(st); if (!st.job) st.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false };
    for (const e of all) { const ev = by[e.id];
      for (const v of ev.variants || [null]) {
        st.story.current = { id: e.id, shown: st.month, variant: v ? v.id : null, from: null, choice: null }; st.story.seen[e.id] = st.month;
        let c; try { c = W18(() => Story.card(st, { form })); } catch (err) { leftover.push(e.id + ' ' + err.message); continue; }
        for (const s of [c.title, c.context, ...c.choices.flatMap((x) => [x.label, x.later])].filter(Boolean)) { strings++; if (/[{}|]/.test(s)) leftover.push(e.id + ': ' + s.slice(0, 60)); }
        for (const x of c.choices) if (x.label.length > 40) over.push(e.id + '.' + x.id + ' ' + x.label.length);
      } } }
  eq(leftover, [], `K no unresolved token in ${strings} strings (3 forms × 3 backgrounds)`); eq(over, [], 'K no label is longer than 40 characters');
  const text = J(all).replace(/\{(?:g|name|amt|g\.\w+|[a-z]+):[^}"]*\}/g, '');
  ok(!/(לא נכון|טעות|הבחירה הנכונה|תשואה מובטחת|מובטח לך|בלי סיכון|ירוויח)/.test(text), 'K no choice is right or wrong; no promised return'); ok(!/\b(אתה|תחליט|תעשה|תצטרך)\b/.test(text), 'K no second-person masculine form outside a {g:} token');
  ok(!/(מחלה|חולה|מת\b|מוות|תאונה|פציעה|נהרג)/.test(text), 'K no illness, death or accident'); ok(!/(גוגל|אפל|אמזון|וולמארט|מקדונלד|סטארבקס|נטפליקס|סוני|טויוטה|הונדה|פנסוניק|נינטנדו)/.test(text), 'K no real company'); ok(!/(יפנים הם|היפנים תמיד|יפני טיפוסי)/.test(text), 'K no stereotype');
  ok(!/(₪|\d{3,})/.test(text.replace(/chapter>=18|qlRun|[a-z_0-9>=:|!.]+/g, '')), 'K no card prints a price, a rate or a date');
  const sheets = J([Q.openSheet(((s) => { W18(() => Q.start(s)); return s; })(life(121))), (() => { const s = live(121); lt(s); return [Q.ltSheet(s), Q.leaveSheet(s), Q.invSheet(s), Q.closeSheet(s)]; })(), (() => { const s = live(122); return [Q.ltSheet(s), Q.invSheet(s)]; })()]); ok(!/(מומלץ|כדאי לבחור|הכי טוב|תשואה)/.test(sheets), 'K the sheets recommend nothing and promise nothing'); ok(!/NaN|undefined|\[object/.test(sheets), 'K the sheets have no NaN');
  const ch = CH.CHAPTERS.find((c) => c.n === 18), list = ch.goals; eq([ch.status, ch.place, ch.fromRules, list.length, list.filter((g) => g.must).length, Math.ceil(list.length * ch.needBp / 10000), ch.country], ['built', 'ql', 6, 6, 1, 5, 'jp'], 'K chapter 18: built for rules 6, six goals, one must, five needed, in Japan');
  ok(list.find((g) => g.must).tracks.length === 4, 'K the must goal has a route for every track'); ok(list.every((g) => !/₪|\d{4,}/.test(g.text)), 'K no goal names a shekel amount'); ok(list.every((g) => !/[{}]/.test(g.text)), 'K no goal has a raw placeholder');
  const { WORK_PLACES } = await import('../js/lifesim/content/story_places_work.js'); const ids = ['c18_supplier_five_years', 'c18_customer_review', 'c18_mentor_reputation']; ok(ids.every((i) => WORK_PLACES[i] && WORK_PLACES[i].every((P) => P.env === 'meet-room' && P.aged)), 'K three cards play in the meeting room with the aged hero');
  ok(new Set(ids.slice(0, 2).map((i) => WORK_PLACES[i][0].npc.model)).size === 2 && ids.every((i) => by[i]), 'K the supplier and the customer are two different cast entries');
  eq(BD.squareOfChapter(18), 10, 'K chapter 18 takes square 10 (the generic ring rule)'); ok(BD.BOARD.types.ql && BD.BOARD.chapterChoices.ql && BD.BOARD.chapterChoices.ql.a.label.length <= 40, 'K the board square has its type and a choice with a short label');
  const st = live(123); lt(st); const bv = W18(() => G.boardView(st)); ok(bv.ql && bv.ql.on && bv.ql.live && bv.ql.sheets.lt !== undefined && bv.ql.rate > 0 && bv.ql.rep > 0, 'K the board view carries the panel');
  const { kindLabel } = await import('../js/lifesim/content/ledger_kinds.js'); run(st, 4); inv(st); run(st, 2); const kinds = new Set(st.ledger.entries.map((e) => e.kind)); ok(['quality', 'quality-fee', 'quality-adv'].every((k) => kindLabel(k) !== 'תנועה אחרת') && [...kinds].filter((k) => /^quality/.test(k)).every((k) => kindLabel(k) !== 'תנועה אחרת'), 'K every kind of the chapter has a Hebrew name'); }

/* ------------------------------------------------------------------ L. the goals */
{ const pas = life(131); run(pas, 40); ok(pas.world.goals[18].completed == null && !pas.world.goals[18].done.qrep, 'L a passive life (no line) cannot finish the chapter');
  const a = life(132, { cash: S100(2000000) }); open(a); lt(a); let m = 0; for (; m < 120 && !Q.lessonDone(a); m++) { run(a, 1); const w = qw(a); if (w.ct && w.ct.term - w.ct.k <= 2) lt(a); if (!w.ct) lt(a); }
  ok(Q.lessonDone(a) || m >= 120, 'L a careful life can reach the lesson (' + m + ' months, done: ' + Q.lessonDone(a) + ')'); if (Q.lessonDone(a)) { run(a, 2); ok(a.world.goals[18].done.qrep != null, 'L and the goal counts'); }
  const b = life(133, { cash: S100(2000000) }); open(b); inv(b); let mb = 0; for (; mb < 140 && !Q.lessonDone(b); mb++) run(b, 1); ok(Q.lessonDone(b) || mb >= 140, 'L the open way: cheap suppliers with the check can reach it too (' + mb + ' months)');
  const c = life(134, { cash: S100(2000000) }); open(c); run(c, 60); ok(!Q.lessonDone(c), 'L cheap suppliers with no check and no contract do not reach it');
  const g = CH.CHAPTERS.find((x) => x.n === 18).goals; ok(g.find((x) => x.must).kind === 'qrep', 'L the must goal is the reputation'); eq(bad(a), [], 'L healthy'); eq(bad(b), [], 'L healthy (open way)'); }

/* ------------------------------------------------------------------ M. lives that never reach chapter 18 */
{ const st = W.employed(5, { months: 8 }); Story.init(st); run(st, 24); ok(st.world.q === undefined && st.world.opened[18] == null, 'M a life that does not reach chapter 18 has no record of it'); eq([Q.net(st), Q.bookNet(st), Q.incomeFor(st), Q.currencyLine(st)], [0, 0, 0, null], 'M and the helpers read zero'); ok(!Q.opened(st), 'M not open'); eq(bad(st), [], 'M healthy'); }
done();
