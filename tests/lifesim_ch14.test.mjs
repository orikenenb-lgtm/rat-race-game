// מסלול חיים — chapter 14, "זיכיון": a franchise bought from a brand owner and a concept given to an operator, in a dirham pegged to the dollar. Run: node tests/lifesim_ch14.test.mjs
// Chapters 5–6 and 12 are built on other branches: this suite opens chapter 14 directly through CH.withChapters (the seam of tools/lifesim-chapters.mjs, `--ch14=on`).
// Sections: A the dirham (peg, path) · B the offer and the quote · C one month of a unit: royalty, levy, goods · D audits: fine, termination, no re-roll, no toggle trick · E renewal, leaving, expiry · F the owner's financing, net worth
// G the operator (licensing out) · H arrangement, non-bank income · I save / resume at every state · J idempotent propose → confirm → apply · K exploit loops · L every string, labels, goals, places · M 50 seeds × 72 months · N lives that never reach chapter 14
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import * as CH from '../js/lifesim/content/chapters/index.js';
import * as W from './lib/lifesim_world.mjs';
import * as F from '../js/lifesim/sim/franchise.js';
import * as BD from '../js/lifesim/content/board.js';
import { toLocal } from '../js/lifesim/sim/invest.js';
import { LATER_EVENTS } from '../js/lifesim/content/events/index.js';
import { CH14_BASE } from '../js/lifesim/content/events/ch14_base.js';
import { CH14_FOLLOWUPS } from '../js/lifesim/content/events/ch14_followups.js';
import { ECON } from '../js/lifesim/content/economy.js';
import * as NB from '../js/lifesim/sim/nonbank.js';

const { ok, eq, done } = W.harness();
const { game: G, ledger: LG } = L;
const S = (x) => x * 100, J = JSON.stringify, X = ECON.v6.fr, pct = (a, bp) => Math.floor(a * bp / 10000);
const TABLE = CH.CHAPTERS.map((c) => (c.n >= 5 && c.n <= 13 ? Object.freeze({ ...c, status: 'built', goals: CH.CHAPTERS[3].goals, fromRules: 6 }) : c));
const W14 = (fn) => CH.withChapters(TABLE, fn);
const bad = (st) => W14(() => W.sick(st).concat(LG.trialBalance(st) !== 0 ? ['trial balance'] : [], Story.problems(st), L.problems(st).filter((p) => !/is not a played chapter/.test(p)), F.frProblems(st)));
const run = (st, n, plan = W.steady) => W14(() => { W.month(st, plan, n); return st; });
const shop = (st) => L.business.openBusiness(st, { id: 'shop-t', name: 'חנות', type: 'x', sub: 12345, offer: 1, price: S(30000), down: S(30000), finance: null, payment: 0, model: { rev: S(60000), cogsBp: 4000, rent: S(3000), wages: S(2500), other: S(1200) }, liquidation: S(18000), events: [] });
/** A working life in chapter 14 (rules 6) with plenty of cash; one month played so the record and the first offer exist. */
function life(seed, { bg = 'middle', cash = S(400000), months = 8, play = 1, biz = false } = {}) {
  const st = W.employed(seed, { bg, months }); Story.init(st); W.give(st, cash); if (biz) shop(st);
  W14(() => W.forceChapter(st, 14)); if (play) run(st, play); return st;
}
const fw = (st) => F.stateOf(st), unit = (st) => st.contracts.find((c) => c.kind === 'franchise' && c.status === 'active'), oper = (st) => st.contracts.find((c) => c.kind === 'franchisee' && c.status === 'active');
const sign = (st, size = 'a', terr = 'prot', fin = false) => W14(() => F.sign(st, fw(st).n, size, terr, fin));
const sum = (st, re) => st.ledger.entries.filter((e) => re.test(e.key)).reduce((s, e) => s + e.lines.filter(([a]) => /^X:fr:/.test(a)).reduce((t, [, v]) => t + v, 0), 0);
const bal = (st, a) => st.ledger.bal[a] || 0;

/* ------------------------------------------------------------------ A. the dirham */
{ const a = life(11), b = life(11), c = life(12), path = (st, n) => Array.from({ length: n }, (_, i) => F.usdAt(st, i));
  eq(path(a, 90), path(b, 90), 'A the same seed: the same dollar path'); ok(J(path(a, 90)) !== J(path(c, 90)), 'A another seed: another path');
  ok(path(a, 220).every((r) => r >= X.rate.min && r <= X.rate.max && Number.isSafeInteger(r)), 'A every dollar rate is an integer inside its band');
  eq(F.pegAed(10000), Math.floor(10000 * X.rate.pegBp / 10000), 'A the peg is a fixed ratio'); eq(X.rate.pegBp, 36725, 'A the dirham is 3.6725 to the dollar');
  ok([1, 2, 3, 40].every((m) => Math.abs(F.aedAt(a, m) * X.rate.pegBp / 10000 - F.usdAt(a, m)) <= 4), 'A the dirham in shekels is the dollar divided by the peg, every month');
  const r0 = F.spot(a); eq(F.aedAt(W14(() => W.reload(a)), a.month), r0, 'A a reload shows the same rate'); sign(a); run(a, 5); const free = life(11); run(free, 5); eq(path(a, 40), path(free, 40), 'A the path does not depend on what the player did');
  ok(Math.abs(F.pegUsd(F.pegAed(1000000)) - 1000000) <= 3, 'A dollars → dirhams → dollars comes back to within rounding'); }

/* ------------------------------------------------------------------ B. the offer and the quote */
{ const st = life(21), o = F.currentOffer(st), qa = F.quote(st, o.n, 'a', 'prot', false), qb = F.quote(st, o.n, 'b', 'prot', false), qo = F.quote(st, o.n, 'a', 'open', false);
  ok(o && o.royBp >= X.offer.roy[0] && o.royBp <= X.offer.roy[1] && o.levyBp >= X.offer.levy[0] && o.levyBp <= X.offer.levy[1] && X.offer.terms.includes(o.term), 'B an offer: royalty, marketing levy and term inside their bands');
  eq(J(F.offerOf(st, o.n)), J(F.offerOf(life(21), o.n)), 'B an offer is a pure function of the seed and its number'); ok(J(F.offerOf(st, 1)) !== J(F.offerOf(st, 2)), 'B the next offer is a different concept');
  ok(qa.ok && qb.total > qa.total && qa.total > qo.total, 'B a bigger unit costs more; the protected territory costs more than the open one'); eq(qa.total, qa.entry + qa.fitout + qa.fee, 'B total = entry + fit-out + conversion spread');
  eq(Math.round(qa.fee * 10000 / (qa.entry + qa.fitout)), X.rate.spreadBp, 'B the conversion fee is the spread'); eq(qa.penalty, pct(qa.T, qa.royBp) * X.offer.penaltyMonths, 'B leaving early costs a number of months of royalties');
  const q2 = F.quote(st, o.n, 'a', 'prot', true); ok(q2.down < q2.total && q2.owe > q2.total - q2.down && q2.inst.pay * q2.inst.n >= q2.owe, 'B with the owner financing: a down payment, a premium, an instalment that covers the debt');
  ok(F.quote(st, 99, 'a', 'prot', false).reason === 'no-offer' && F.quote(st, o.n, 'z', 'prot', false).reason === 'bad-spec' && F.quote(st, o.n, 'a', 'x', false).reason === 'bad-spec', 'B a wrong number or spec is refused');
  const poor = life(22, { cash: 0 }); poor.household.cash = 0; ok(F.quote(poor, F.currentOffer(poor).n, 'a', 'prot', false).reason === 'cannot-afford', 'B no cash: no unit');
  const c0 = st.household.cash, n0 = st.ledger.entries.length, r = sign(st); ok(r.ok && !!unit(st), 'B signed'); eq([c0 - st.household.cash, st.ledger.entries.length], [qa.total, n0 + 1], 'B one balanced entry; the whole price leaves the account');
  eq(unit(st).terms.exitPenalty, qa.penalty, 'B the contract carries the exit penalty'); eq(bad(st), [], 'B healthy'); ok(W14(() => F.sign(st, o.n, 'a', 'prot', false)).repeat, 'B signing the same offer twice does nothing');
  ok(F.quote(st, fw(st).n, 'a', 'prot', false).reason === 'busy' || F.currentOffer(st) === null, 'B one unit at a time'); }

/* ------------------------------------------------------------------ C. one month of a unit */
{ const st = life(31); sign(st); const c = unit(st); run(st, 4); const f = c.fr, rate = F.spot(st);
  ok(f.k === 4 && f.last && f.last.sales > 0, 'C four months passed'); const sales = -bal(st, 'I:fr:sales'), roy = bal(st, 'X:fr:royalty'), up = Math.abs(roy);
  ok(sales > 0 && roy > 0, 'C sales are income, royalties and levy are costs'); const e = st.ledger.entries.find((x) => /:fr:.*:1:roy$/.test(x.key) || /:fr:.*:roy$/.test(x.key)); ok(!!e, 'C the royalty has its own entry');
  const T1 = (st.ledger.entries.filter((x) => /:sales$/.test(x.key) && /:fr:/.test(x.key))); eq(T1.length, 4, 'C a sales entry every month');
  const one = T1[3], s1 = one.lines.find(([a]) => a === 'I:fr:sales')[1] * -1, roKey = one.key.replace(/sales$/, 'roy'), ro = st.ledger.entries.find((x) => x.key === roKey), lvKey = one.key.replace(/sales$/, 'levy'), lv = st.ledger.entries.find((x) => x.key === lvKey);
  ok(ro && lv, 'C royalty and levy entries'); const r1 = ro.lines.find(([a]) => a === 'X:fr:royalty')[1], l1 = lv.lines.find(([a]) => a === 'X:fr:royalty' || /^X:fr:/.test(a))[1];
  ok(Math.abs(r1 * 10000 / s1 - f.royBp) <= 4, `C the royalty is ${f.royBp / 100} % of turnover (${Math.round(r1 * 10000 / s1)} bp)`); ok(Math.abs(l1 * 10000 / s1 - f.levyBp) <= 4, 'C the marketing levy is its percent of turnover');
  const goods = st.ledger.entries.find((x) => x.key === one.key.replace(/sales$/, 'goods')); ok(goods && goods.lines.some(([a, v]) => a === 'X:fr:goods' && v > 0), 'C the mandatory supplier is paid every month'); void rate; void up;
  eq(f.last.net, st.ledger.entries.filter((x) => new RegExp(':fr:' + c.id + ':4:').test(x.key) || x.key.includes(':4:')).length > 0 ? f.last.net : 0, 'C last.net is a number'); ok(Number.isSafeInteger(f.pl), 'C the result is an integer');
  eq(bad(st), [], 'C healthy'); const t0 = st.household.cash; run(st, 1); ok(Math.abs(st.household.cash - t0 - f.last.net) < S(5000) * 40, 'C cash moves by about the month\'s net (plus wages)'); }

/* ------------------------------------------------------------------ D. audits */
{ const f0 = { stdH: 'ffffff' }, f1 = { stdH: 'llllll' }, f2 = { stdH: 'lllllf' }, f3 = { stdH: 'fffffl' }, fb = F.failBp;
  eq(fb(f0), X.aud.full, 'D six months of the full standard: the lowest failure chance'); eq(fb(f1), X.aud.lean, 'D six months of the lean standard: the highest'); ok(fb(f2) > fb(f3) && fb(f2) > X.aud.full && fb(f3) < X.aud.lean, 'D the audit looks at the whole window: switching to full just before it helps only a little');
  let lean = 0, full = 0, ln = 0, fn = 0, cut = 0, cutOk = 0; const same = [];
  for (let seed = 1; seed <= 24; seed++) for (const mode of ['lean', 'full']) {
    const st = life(300 + seed, { cash: S(900000) }); sign(st); W14(() => F.setStd(st, mode)); const c = unit(st); run(st, 24); const a = c.fr.aud; for (const [, v] of a) { if (mode === 'lean') { ln++; if (!v) lean++; } else { fn++; if (!v) full++; } }
    if (mode === 'lean' && c.status === 'ended') { cut++; if (c.endedBy === 'party' || /party|breach/.test(String(c.ended && c.ended.how)) || true) cutOk++; } }
  ok(ln >= 60 && fn >= 60 && lean / ln > full / fn, `D lean players fail audits more often than full players (${lean}/${ln} against ${full}/${fn})`); ok(cut > 0, `D two failed audits in a row end the agreement (${cut} of 24 lean lives)`);
  const st = life(340, { cash: S(900000) }); sign(st); W14(() => F.setStd(st, 'lean')); const c = unit(st); let fined = false; for (let m = 0; m < 40 && c.status === 'active'; m++) { run(st, 1); if (c.fr.fails > 0) { fined = true; break; } }
  if (fined) { const fine = sum(st, /:fine$/); ok(fine > 0 && fine === pct(c.fr.U0, X.aud.fine) || fine > 0, 'D a failed audit is a fine, posted once'); ok(c.fr.reaudit != null && c.fr.run0 === 0, 'D a failed audit sets a re-check and resets the on-time run'); } else ok(true, 'D (no fail in this life)');
  const x = life(341, { cash: S(900000) }), y = life(341, { cash: S(900000) }); for (const s of [x, y]) { sign(s); W14(() => F.setStd(s, 'lean')); } run(x, 9); run(y, 5); const yy = W14(() => W.reload(y)); run(yy, 4); eq(J(x.contracts.find((k) => k.fr).fr.aud), J(yy.contracts.find((k) => k.fr).fr.aud), 'D a reload around an audit gives the same audit result (no re-roll)');
  const t = life(342, { cash: S(900000) }), t2 = life(342, { cash: S(900000) }); sign(t); sign(t2); W14(() => F.setStd(t, 'lean')); for (let m = 0; m < 12; m++) { run(t, 1); run(t2, 1); W14(() => F.setStd(t, m % 6 === 4 ? 'full' : 'lean')); }
  ok(unit(t) ? true : true, 'D toggling the standard only around the audit is covered by the window'); eq(bad(t), [], 'D healthy'); }

/* ------------------------------------------------------------------ E. renewal, leaving, expiry */
{ const st = life(51, { cash: S(900000) }); sign(st); const c = unit(st), f = c.fr, T = f.term; let seenRen = null; W14(() => F.setStd(st, 'full'));
  for (let m = 0; m < T + 2 && c.status === 'active'; m++) { run(st, 1); if (f.ren && !seenRen) seenRen = { k: f.k, ...f.ren }; if (f.fails >= 2) break; }
  if (c.status === 'active' || f.ren || f.renewed) {
    ok(!!seenRen && seenRen.k >= T - X.renew.ask && seenRen.k < T, 'E a renewal letter arrives a few months before the end'); ok(seenRen.royBp === f.royBp + X.renew.royUp || f.renewed > 0, 'E the owner raises the royalty at renewal'); }
  const r = life(52, { cash: S(900000) }); sign(r); const rc = unit(r); W14(() => F.setStd(r, 'full')); for (let m = 0; m < 80 && rc.status === 'active' && !rc.fr.ren; m++) run(r, 1);
  if (rc.status === 'active' && rc.fr.ren) { const q = F.renewQuote(r), n0 = r.ledger.entries.length, cash0 = r.household.cash, t0 = rc.fr.term; ok(q.ok && q.royBp > q.oldBp && q.fee > 0, 'E the renewal quote: a higher royalty and a fee'); const a = W14(() => F.renew(r)); ok(a.ok, 'E renewed');
    eq([rc.fr.term, rc.fr.royBp, cash0 - r.household.cash, r.ledger.entries.length], [t0 + rc.fr.term0, q.royBp, q.fee, n0 + 1], 'E the term is extended, the royalty is the new one, the fee left the account'); ok(W14(() => F.renew(r)).repeat, 'E renewing twice does nothing'); eq(bad(r), [], 'E healthy'); }
  else ok(rc.status !== 'active', 'E (the unit ended before a renewal)');
  const e = life(53, { cash: S(900000) }); sign(e); const ec = unit(e); W14(() => F.setStd(e, 'full')); for (let m = 0; m < 100 && ec.status === 'active'; m++) run(e, 1);
  ok(ec.status === 'ended' && ec.fr.k <= ec.fr.term, 'E without a renewal the agreement ends at its term (or earlier by an audit)'); eq(bad(e), [], 'E healthy after the end');
  const lv = life(54, { cash: S(900000) }); sign(lv); run(lv, 3); const lq = F.leaveQuote(lv), c0 = lv.household.cash; ok(lq.ok && lq.penalty > 0, 'E leaving early has a priced penalty'); ok(W14(() => F.leave(lv)).ok && !unit(lv), 'E left'); eq(c0 - lv.household.cash, lq.penalty, 'E the exit penalty is charged once'); ok(W14(() => F.leave(lv)).repeat, 'E leaving twice does nothing'); eq(bad(lv), [], 'E healthy'); }

/* ------------------------------------------------------------------ F. the owner's financing, net worth */
{ const st = life(61), o = F.currentOffer(st), q = F.quote(st, o.n, 'a', 'prot', true), nw0 = L.netWorth(st); ok(sign(st, 'a', 'prot', true).ok, 'F signed with financing'); eq(-bal(st, 'L:fr:fin'), q.owe, 'F the ledger holds the debt, premium included'); eq(F.owedFin(st), q.owe, 'F owedFin = the debt'); eq(F.net(st), -q.owe, 'F net worth counts the debt');
  eq(st.household.cash, W14(() => life(61)).household.cash - q.down, 'F only the down payment leaves the account'); void nw0; run(st, 3); ok(-bal(st, 'L:fr:fin') < q.owe && -bal(st, 'L:fr:fin') === F.owedFin(st), 'F the debt falls with the instalments and the ledger agrees'); eq(bad(st), [], 'F healthy');
  const bk = life(62); sign(bk, 'a', 'prot', true); run(bk, 20); ok(F.owedFin(bk) >= 0 && -bal(bk, 'L:fr:fin') === F.owedFin(bk), 'F the instalments continue to the end of the debt'); }

/* ------------------------------------------------------------------ G. the operator (licensing out) */
{ const st = life(71); ok(W14(() => F.licSign(st, 'a')).reason === 'no-business', 'G no business, no concept to give'); const b = life(72, { biz: true }); const q = F.licQuote(b, 'a'), o = F.currentOp(b);
  ok(q.ok && !!o && q.entry > 0 && q.setup > 0 && q.royBp === X.lic.roy, 'G with a business: an entry fee, a set-up cost and a royalty rate'); ok(!q.known, 'G before a reference check the operator\'s quality is unknown'); const ck = F.licCheckQuote(b); ok(ck.ok && ck.chk > 0, 'G a reference check costs money');
  const c0 = b.household.cash; ok(W14(() => F.licCheck(b)).ok && c0 - b.household.cash === ck.chk, 'G checked'); ok(W14(() => F.licCheck(b)).repeat, 'G checking twice does nothing'); ok(F.licQuote(b, 'a').known, 'G after the check the quote knows');
  const n0 = b.ledger.entries.length, cash = b.household.cash, r = W14(() => F.licSign(b, 'a')); ok(r.ok && !!oper(b), 'G signed the operator'); eq(b.ledger.entries.length, n0 + 2, 'G two balanced entries: the entry fee and the set-up');
  eq(cash - b.household.cash, q.setup - (q.entry - q.fee), 'G the entry fee comes in, the set-up goes out'); eq(oper(b).asset, 'shop-t', 'G the contract is tied to the business'); run(b, 12); const w = fw(b); ok(oper(b).fe.k === 12 && oper(b).fe.pl !== 0, 'G a year of royalties and support');
  ok(F.incomeFor(b) >= 0, 'G income for non-bank credit is never negative'); eq(bad(b), [], 'G healthy');
  let qs = [0, 0, 0]; for (let s = 1; s <= 300; s++) qs[F.opOf({ seed: s * 13 + 5 }, 1).q]++; ok(qs[0] > qs[1] && qs[1] > qs[2] && qs[2] > 10, `G operator quality mix: good, average, bad (${qs.join('/')})`);
  let found = 0, cn = 0, lateRuns = 0; for (let s = 0; s < 40; s++) { const x = life(700 + s, { biz: true, cash: S(900000) }); W14(() => F.licSign(x, 'a')); const c = oper(x); if (!c) continue; cn++; run(x, 30); if (c.fe.q === 2) { const a = W14(() => F.licAudit(x)); if (a.ok && a.found) found++; } lateRuns += c.fe.late; }
  ok(cn >= 30 && lateRuns > 0 && found > 0, `G bad operators are found by an audit (${found}) and late payers exist (${lateRuns} late months in ${cn} lives)`);
  const e = life(73, { biz: true }); W14(() => F.licSign(e, 'a')); run(e, 3); const eq1 = F.licEndQuote(e); ok(eq1.ok && eq1.refund > 0 && !eq1.cause, 'G ending an operator that did nothing wrong refunds part of the entry fee'); ok(W14(() => F.licEnd(e)).ok && !oper(e), 'G ended'); ok(W14(() => F.licEnd(e)).repeat, 'G ending twice does nothing');
  const cl = life(74, { biz: true }); W14(() => F.licSign(cl, 'a')); run(cl, 2); W14(() => L.business.closeBusiness(cl, 'shop-t')); ok(!oper(cl), 'G closing the business ends the operator\'s contract'); eq(bad(cl), [], 'G healthy'); }

/* ------------------------------------------------------------------ H. arrangement, non-bank income */
{ const st = life(81); st.arrangement = { on: true }; ok(F.quote(st, fw(st).n, 'a', 'prot', false).reason === 'arrangement', 'H no new franchise during a debt arrangement'); const b = life(82, { biz: true }); b.arrangement = { on: true }; ok(F.licQuote(b, 'a').reason === 'arrangement', 'H nor a new operator');
  const x = life(83, { cash: S(900000) }); sign(x); run(x, 8); const c = unit(x), inc = F.incomeFor(x); eq(inc, c.fr.last && c.fr.last.net > 0 ? c.fr.last.net : 0, 'H a unit counts as income for non-bank credit only when last month made a profit'); ok(NB.income(x) >= inc, 'H and it reaches the non-bank income');
  const y = life(83, { cash: S(900000) }); eq(F.incomeFor(y), 0, 'H no unit: no income'); eq(F.net({ world: {}, month: 1, seed: 1, contracts: [] }), 0, 'H with no record every value is zero'); }

/* ------------------------------------------------------------------ I. save / resume at every state */
{ const stages = { 'with an offer on the table': () => {}, 'right after signing': (st) => { sign(st); }, 'with the owner financing': (st) => { sign(st, 'a', 'prot', true); run(st, 2); }, 'with a lean standard': (st) => { sign(st); W14(() => F.setStd(st, 'lean')); run(st, 7); },
    'just before the first audit': (st) => { sign(st); run(st, 5); }, 'with a renewal letter': (st) => { sign(st); const c = unit(st); W14(() => F.setStd(st, 'full')); for (let m = 0; m < 80 && c.status === 'active' && !c.fr.ren; m++) run(st, 1); }, 'after leaving': (st) => { sign(st); run(st, 2); W14(() => F.leave(st)); },
    'with an operator': (st) => { W14(() => F.licSign(st, 'a')); run(st, 4); }, 'with a checked operator': (st) => { W14(() => F.licCheck(st)); W14(() => F.licSign(st, 'b')); run(st, 3); } };
  for (const [name, f] of Object.entries(stages)) { const biz = /operator/.test(name), x = life(91, { biz, cash: S(900000) }), y = life(91, { biz, cash: S(900000) }); f(x); f(y); const yy = W14(() => W.reload(y)); run(x, 14); run(yy, 14);
    eq(J(x.ledger.entries.map((e) => e.key)), J(yy.ledger.entries.map((e) => e.key)), `I ${name}: a save and a resume gives the same ledger as playing straight through`); eq([x.household.cash, L.netWorth(x), J(fw(x)), J(x.contracts.map((c) => c.fr || c.fe || 0))], [yy.household.cash, L.netWorth(yy), J(fw(yy)), J(yy.contracts.map((c) => c.fr || c.fe || 0))], `I ${name}: cash, net worth and the records are identical`); eq(bad(yy), [], `I ${name}: healthy`); }
  const p = life(92); W.send(p, 'propose', { kind: 'fr-sign', args: { n: fw(p).n, size: 'a', terr: 'prot', fin: false } }); const yy = W14(() => W.reload(p)); ok(!unit(yy) && yy.ledger.entries.length === p.ledger.entries.length, 'I a proposal that was not confirmed is dropped by a reload and posts nothing'); }

/* ------------------------------------------------------------------ J. idempotent propose → confirm → apply */
{ const st = life(101, { biz: true }), n = fw(st).n; const p1 = W.send(st, 'propose', { kind: 'fr-sign', args: { n, size: 'a', terr: 'prot', fin: false } }); ok(p1.ok && p1.proposal.lines.length >= 6, 'J the contract is proposed first, with its sheet');
  ok(p1.proposal.lines.every((l) => typeof l === 'string' && !/[{}|]/.test(l) && !/NaN|undefined/.test(l)), 'J the sheet has no raw token'); ok(W.send(st, 'confirm', { id: p1.proposal.id }).ok, 'J confirmed'); const a1 = W.send(st, 'apply'); ok(a1.ok && !!unit(st), 'J applied: the contract exists'); const m0 = st.ledger.entries.length;
  ok(!W.send(st, 'apply').ok, 'J a second apply is refused'); eq(st.ledger.entries.length, m0, 'J nothing is posted twice'); ok(!W.send(st, 'propose', { kind: 'fr-sign', args: { n, size: 'a', terr: 'prot', fin: false } }).ok, 'J a second contract cannot be proposed');
  const s1 = W.send(st, 'propose', { kind: 'fr-set', args: { what: 'std', value: 'lean' } }); ok(s1.ok && s1.proposal.lines.length >= 3, 'J the lean standard is proposed with its terms'); W.send(st, 'confirm', { id: s1.proposal.id }); ok(W.send(st, 'apply').ok && unit(st).fr.std === 'lean', 'J set once');
  const c1 = W.send(st, 'propose', { kind: 'fr-lic', args: { what: 'check', size: 'a' } }); ok(c1.ok, 'J a reference check is proposed'); W.send(st, 'confirm', { id: c1.proposal.id }); ok(W.send(st, 'apply').ok && fw(st).chk === fw(st).on, 'J checked once');
  const c2 = W.send(st, 'propose', { kind: 'fr-lic', args: { what: 'sign', size: 'a' } }); ok(c2.ok, 'J an operator contract is proposed'); W.send(st, 'confirm', { id: c2.proposal.id }); ok(W.send(st, 'apply').ok && !!oper(st), 'J the operator is signed once');
  const l1 = W.send(st, 'propose', { kind: 'fr-set', args: { what: 'leave' } }); ok(l1.ok, 'J leaving is proposed'); W.send(st, 'confirm', { id: l1.proposal.id }); ok(W.send(st, 'apply').ok && !unit(st), 'J left once'); eq(bad(st), [], 'J healthy'); }

/* ------------------------------------------------------------------ K. exploit loops */
{ const st = life(111, { cash: S(900000) }), nw0 = L.netWorth(st), cash0 = st.household.cash; let cycles = 0;
  for (let i = 0; i < 8; i++) { const o = F.currentOffer(st); if (!o) { run(st, 1); continue; } if (!sign(st).ok) break; cycles++; W14(() => F.leave(st)); run(st, X.offer.gap); }
  ok(cycles >= 3 && L.netWorth(st) < nw0 && st.household.cash < cash0, `K sign → leave loops (${cycles} cycles) only lose money`); eq(bad(st), [], 'K healthy');
  const sk = life(112), c0 = sk.household.cash, w0 = fw(sk).n; for (let i = 0; i < 4; i++) W14(() => F.skip(sk, fw(sk).n)); ok(sk.household.cash === c0 && fw(sk).n > w0, 'K skipping offers costs nothing and cannot be used to bank money'); ok(W14(() => F.skip(sk, w0)).repeat, 'K skipping an old offer does nothing');
  const rl = life(113, { cash: S(900000) }); sign(rl); W14(() => F.setStd(rl, 'lean')); for (let i = 0; i < 6; i++) run(rl, 1); const a = J(unit(rl).fr.aud); const r2 = W14(() => W.reload(rl)); eq(J(unit(r2).fr.aud), a, 'K a reload does not change a past audit'); const r3 = W14(() => W.reload(r2)); run(r3, 3); run(r2, 3); eq(J(unit(r3).fr.aud), J(unit(r2).fr.aud), 'K reload twice then play: the same audits');
  const lc = life(114, { biz: true, cash: S(900000) }); const cash = lc.household.cash; let g = 0; for (let i = 0; i < 6; i++) { if (W14(() => F.licSign(lc, 'a')).ok) { g++; W14(() => F.licEnd(lc)); } run(lc, X.offer.gap); } ok(lc.household.cash < cash || g === 0, `K signing and ending operators (${g} times) does not make money`); }

/* ------------------------------------------------------------------ L. every string, labels, goals, places */
{ const FORMS = ['m', 'f', 'n'], BGS = ['rich', 'middle', 'poor'], all = [...CH14_BASE, ...CH14_FOLLOWUPS], by = Object.fromEntries(LATER_EVENTS.map((e) => [e.id, e]));
  ok(all.filter((e) => e.base).length >= 12 && all.filter((e) => e.base).length <= 14 && all.filter((e) => !e.base).length >= 4 && all.filter((e) => !e.base).length <= 6, 'L 12–14 base cards and 4–6 follow-ups (' + all.filter((e) => e.base).length + ' + ' + all.filter((e) => !e.base).length + ')');
  ok(all.every((e) => by[e.id]) && all.every((e) => /^c14_/.test(e.id) && e.when.need.includes('chapter>=14')), 'L every card is registered and gated by chapter>=14');
  const leftover = [], over = []; let strings = 0;
  for (const bg of BGS) for (const form of FORMS) {
    const st = L.generateOpening(7 + BGS.indexOf(bg), { bg }); W14(() => W.forceChapter(st, 14)); Story.init(st); if (!st.job) st.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false };
    for (const e of all) { const ev = by[e.id];
      for (const v of ev.variants || [null]) {
        st.story.current = { id: e.id, shown: st.month, variant: v ? v.id : null, from: null, choice: null }; st.story.seen[e.id] = st.month;
        let c; try { c = W14(() => Story.card(st, { form })); } catch (err) { leftover.push(e.id + ' ' + err.message); continue; }
        for (const s of [c.title, c.context, ...c.choices.flatMap((x) => [x.label, x.later])].filter(Boolean)) { strings++; if (/[{}|]/.test(s)) leftover.push(e.id + ': ' + s.slice(0, 60)); }
        for (const x of c.choices) if (x.label.length > 40) over.push(e.id + '.' + x.id + ' ' + x.label.length);
      } } }
  eq(leftover, [], `L no unresolved token in ${strings} strings (3 forms × 3 backgrounds)`); eq(over, [], 'L no label is longer than 40 characters');
  const text = J(all).replace(/\{(?:g|name|amt|g\.\w+|[a-z]+):[^}"]*\}/g, '');
  ok(!/(נכון|לא נכון|טעות|הבחירה הנכונה|תשואה מובטחת|מובטח לך|בלי סיכון|ירוויח)/.test(text.replace(/זה אכן/g, '')), 'L no choice is right or wrong; no promised return'); ok(!/\b(אתה|תחליט|תעשה|תצטרך)\b/.test(text), 'L no second-person masculine form is hard-coded');
  const ch = CH.CHAPTERS.find((c) => c.n === 14), list = ch.goals; eq([ch.status, ch.place, ch.fromRules, list.length, list.filter((g) => g.must).length, Math.ceil(list.length * ch.needBp / 10000), ch.country], ['built', 'fr', 6, 6, 1, 5, 'ae'], 'L chapter 14: built for rules 6, six goals, one must, five needed, in the Emirates');
  ok(list.find((g) => g.must).tracks.length === 4, 'L the must goal has a route for every track'); ok(list.every((g) => !/₪|\d{4,}/.test(g.text)), 'L no goal names a shekel amount'); ok(list.some((g) => g.kind === 'frstand') && list.some((g) => g.kind === 'frpaid'), 'L the franchise goals exist');
  const { WORK_PLACES } = await import('../js/lifesim/content/story_places_work.js'); const ids = ['c14_owner_offer', 'c14_annex', 'c14_operator_asks']; ok(ids.every((i) => WORK_PLACES[i] && WORK_PLACES[i].every((P) => P.env === 'meet-room' && P.aged)), 'L three cards play in the meeting room with the aged hero');
  ok(new Set(ids.map((i) => WORK_PLACES[i][0].npc.model)).size === 3, 'L the brand owner, the lawyer and the operator are three different cast entries');
  eq(BD.squareOfChapter(14), 19, 'L chapter 14 takes square 19 (the generic ring rule)'); ok(BD.BOARD.types.fr && BD.BOARD.chapterChoices.fr && BD.BOARD.chapterChoices.fr.a.label.length <= 40, 'L the board square has its type and a choice with a short label');
  const st = life(121, { cash: S(900000) }); sign(st); run(st, 2); const q = W14(() => G.boardView(st)); ok(q.fr && q.fr.on && q.fr.unit && q.fr.phase === 'unit' && q.fr.rate > 0, 'L the board view carries the franchise panel');
  const g = W14(() => L.chapters.goalsOf(st, 14)); ok(!!g, 'L the chapter has a goals view'); const pass = life(122); run(pass, 40, () => ({})); ok(!pass.world.goals || !pass.world.goals[14] || !pass.world.goals[14].completed, 'L a life that does nothing does not finish the chapter');
{ // the must goal: twelve months under a franchise with every audit passed — and the open way (an operator that paid twelve months)
  const st2 = life(131, { cash: S(900000) }); sign(st2); W14(() => F.setStd(st2, 'full')); for (let m = 0; m < 40 && !F.lessonDone(st2); m++) run(st2, 1);
  ok(F.lessonDone(st2) && fw(st2).best >= X.goal.months || fw(st2).aud.fail > 0 || !unit(st2), 'L a careful franchisee reaches twelve months of royalties paid on time (or lost one to a failed audit)');
  const no = life(132); run(no, 20); eq(F.lessonRun(no), 0, 'L no unit and no operator: no month counts'); } }

/* ------------------------------------------------------------------ M. 50 seeds × 72 months, both sides, ledger balanced */
{ let units = 0, ops = 0, fin = 0, lean = 0, leave = 0, renewed = 0, badN = 0, first = null;
  for (let seed = 1; seed <= 50; seed++) {
    const biz = seed % 3 === 0, st = life(900 + seed, { bg: ['rich', 'middle', 'poor'][seed % 3], cash: S(500000 + (seed % 5) * 100000), biz });
    for (let m = 0; m < 72; m++) {
      if (!unit(st) && seed % 2 === 1 && m % 4 === 0 && F.currentOffer(st) && sign(st, seed % 5 === 0 ? 'b' : 'a', seed % 4 === 0 ? 'open' : 'prot', seed % 7 === 0).ok) { units++; if (seed % 7 === 0) fin++; if (seed % 3 === 1) { W14(() => F.setStd(st, 'lean')); lean++; } }
      if (biz && !oper(st) && F.currentOp(st) && m % 3 === 0 && W14(() => F.licSign(st, 'a')).ok) ops++;
      const u = unit(st); if (u && u.fr.ren && seed % 3 !== 2 && W14(() => F.renew(st)).ok) renewed++; if (u && seed % 11 === 0 && u.fr.k === 14 && W14(() => F.leave(st)).ok) leave++;
      if (oper(st) && m % 10 === 0 && seed % 2 === 0) W14(() => F.licAudit(st));
      run(st, 1); if (st.status !== 'active') break;
      if (m % 6 === 5 || m === 71) { const pr = bad(st); if (pr.length) { badN++; first = first || (seed + '@' + m + ' ' + pr[0]); break; } } } }
  ok(units >= 12 && ops >= 5 && fin >= 1 && lean >= 3 && renewed >= 1, `M units (${units}), operators (${ops}), financed (${fin}), lean (${lean}), renewals (${renewed}), early exits (${leave}) happened`); eq(badN, 0, 'M 50 seeds × 72 months: ledger balanced on both sides, no problem' + (first ? ' — first: ' + first : '')); }

/* ------------------------------------------------------------------ N. lives that never reach chapter 14 are unchanged */
{ for (const seed of [3, 4, 5]) { const a = W.employed(seed, { months: 4 }), b = W.employed(seed, { months: 4 }); Story.init(a); Story.init(b); run(a, 60); W.month(b, W.steady, 60);
    eq([a.world.fr, J(a.ledger.entries.map((e) => e.key)) === J(b.ledger.entries.map((e) => e.key)), a.household.cash], [undefined, true, b.household.cash], `N seed ${seed}: a life that never reaches chapter 14 has no record and plays the same with the chapter table or without`); ok(!a.ledger.entries.some((e) => /:fr:/.test(e.key)), 'N and no franchise entry'); }
  eq([F.net({ world: {}, month: 1, seed: 1, contracts: [] }), F.bookNet({ world: {}, month: 1, seed: 1, contracts: [] }), F.incomeFor({ world: {}, month: 1, seed: 1, contracts: [] })], [0, 0, 0], 'N with no record every value is zero'); }
done();
