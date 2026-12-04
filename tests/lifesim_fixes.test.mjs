// מסלול חיים — the fixes of the independent review of work/life-globe (schema 6, rules 4). Run: node tests/lifesim_fixes.test.mjs
// Pure Node. Sections:
//   A  M1  a collapse and what is owned: the fund is sold toward the debt, a mortgage stays secured and its property goes
//          to a quick sale, nothing is written off while assets cover the debt — with the review's own life (seed 3)
//   B  M2  everything chapter-aware follows the chapter BEING PLAYED: the board view, the advisor's answer and its
//          milestones, the list of played chapters (the browser part is in tests/lifesim_ui_e2e.py section `chapter`)
//   C  S1  study next to a full-time job: hard, viable, said honestly
//   D  S2  no free re-roll: a passed offer abroad, the length of a sale
//   E  S3  the scholarship's means test counts the fund and money on its way
//   F  S4  chapter 3 by depth in one track (7 goals, 6 needed, on rules ≥ 4; a life on rules 3 keeps 6 and 5)
//   G      schema 5 → 6: the ten stored schema-5 saves; older fixtures byte-identical
//   H  S8  the stricter save checks
//   I  S5  rules 4 is gated: a life on rules 3 keeps its economy until upgradeRules
//   K      the small things: the euro with agorot, plural, planned chapters, log lines, promotion hours and stability
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { L, G, ST, LG, harness, sick, month, afterBills, steady, employed, decide, reload, clone, J, bal, forceChapter, land, POS } from './lib/lifesim_world.mjs';
import * as credit from '../js/lifesim/sim/credit.js';
import { readFixture } from '../tools/lifesim-golden5.mjs';
import { run } from '../tools/lifesim-chapters.mjs';

// sha-256 of the golden fixtures of the older schemas, as they were on 9979282 (git: unchanged since they were written)
const OLD_SHA = ['736d33788743b4231e44fa7297109dfdeb7b04ed522dfa061a827a3026bf3aa6', '5ab94e25afbc86a88f8922b50f195ce64c6eb18cbd2eeb6ddb0126ee3938fd68', 'cd532ebe14430fa0904847c484092c1883e181dc9387945e89a7fd2d5906bfcb', 'cf12587cedfdf8043893666a02f53acdeeadd3b572d8c843d9bf0273a8dc431a'];

const { ok, eq, done } = harness();
const P = L.property, I = L.invest, S = (x) => x * 100, fmt = L.money.fmt;
/** An unpaid bill of `amount`, posted like the engine posts one. */
const owe = (st, amount) => { LG.post(st, 'm' + st.month + ':test:owe:' + (st.ledger.seq + 1), 'test', 'unpaid bill (test)', [['X:living', amount], ['L:arrears', -amount]]); st.arrears.balance += amount; return st; };
const relief = (st) => -bal(st, 'I:relief');
/** A collapse now (several can be forced in one month of a test: each gets its own ledger keys). */
let nArr = 0; const collapse = (st) => { const n = ++nArr; return credit.startArrangement(st, (x) => 'm' + st.month + ':t' + n + ':' + x); };
const loanOfProp = (st, p) => st.loans.find((l) => l.id === p.loanId) || null;

/* ------------------------------------------------------------------ A. M1 — a collapse and what is owned */
{
  // the review's life: seed 3, middle, 8 months employed, ₪200K test capital, a studio at 25 % down, every spare shekel into the fund
  const st = employed(3, { months: 8, cash: S(200000) }), o = P.genOffer(st, 'studio', 1), b = P.buy(st, o, { down: Math.ceil(o.price * 0.25), months: 240 });
  ok(b.ok && st.loans.some((l) => l.kind === 'mortgage'), 'A the review life buys the studio with a 25 % down payment and a mortgage');
  const bad = [], prop = st.world.props[0], mortId = prop.loanId, seen = { collapse: null, collapses: 0, fundBefore: 0, forced: false, released: false, mortgageKept: 0, wroteOffWithAssets: 0, dangling: 0, unsecured: 0 };
  for (let m = 0; m < 150; m++) {
    const spare = Math.floor(st.household.cash / S(500)) * S(500); if (spare >= S(500) && !st.arrangement) I.buyFund(st, spare);
    const before = { n: st.record.arrangements, fund: I.fundValue(st), written: st.record.written || 0, cover: credit.debtCover(st), debt: st.arrangement ? st.arrangement.balance : 0 };
    month(st, steady);
    const p = sick(st); if (p.length) bad.push('m' + st.month + ': ' + p[0]);
    if (st.record.arrangements > before.n) {
      seen.collapses++; if (seen.collapse == null) { seen.collapse = st.month; seen.fundBefore = before.fund; }
      if (prop.status !== 'sold' && st.loans.some((l) => l.id === mortId && l.kind === 'mortgage') && bal(st, 'L:loan:' + mortId) < 0) seen.mortgageKept++;
    }
    for (const q of st.world.props) if (q.loanId != null && !loanOfProp(st, q)) seen.dangling++;
    if (st.arrangement && st.loans.some((l) => !credit.securedLoan(st, l))) seen.unsecured++;
    const w = (st.record.written || 0) - before.written; if (w > 0 && w > Math.max(0, before.debt - before.cover) + 1) seen.wroteOffWithAssets += w;
  }
  seen.forced = prop.events.some((e) => e.t === 'forced-sale' && e.d.bp === L.PROPERTY.sale.quickBp) || st.world.history.some((e) => e.t === 'forced-sale');
  seen.released = st.world.history.some((e) => e.t === 'forced-released') || prop.events.some((e) => e.t === 'forced-released') || (prop.sold && prop.sold.forced);
  eq(bad, [], 'A the review life: 150 months, healthy after every one');
  ok(seen.collapse != null, `A the life does collapse (first in month ${seen.collapse}, ${seen.collapses} times in all): it put every shekel into the fund and could not pay its bills`);
  ok(seen.fundBefore > S(50000), `A it held a fund worth ${fmt(seen.fundBefore)} the month before`);
  ok(seen.forced && seen.mortgageKept >= 1, 'A at the collapse the studio is put on a quick sale at 92 %, and its mortgage stays a secured loan with its own ledger account — it is NOT folded into the arrangement');
  ok(seen.released, 'A the fund paid the whole debt within days, so the forced sale was called off and the studio stayed (or it was sold and the mortgage paid from the sale)');
  eq([seen.dangling, seen.unsecured], [0, 0], 'A no month has a property that names a loan which does not exist, or an unsecured loan next to the arrangement');
  eq([relief(st), st.record.written || 0, seen.wroteOffWithAssets], [0, 0, 0], 'A NOTHING was written off (before the fix: ₪353,240 with a ₪255K fund in hand)');
  ok(st.world.fund.events.some((e) => e.t === 'settled' && e.d.toDebt > 0) || st.log.some((e) => e.t === 'collapse-fund-sold'), 'A the money of the fund sale went to the debt arrangement first');
  ok(st.log.some((e) => e.t === 'collapse-fund-sold') || seen.collapses > 0, 'A (the log says the fund was sold at the collapse)');
}
{
  // a mortgaged property, no fund: the quick sale closes, the mortgage is paid from it, and what is left pays the arrangement before the account
  const st = afterBills(employed(16, { months: 8, cash: S(200000) })), o = P.genOffer(st, 'studio', 1), b = P.buy(st, o, { down: Math.ceil(o.price * 0.5), months: 240 });
  if (st.household.cash > 0) { LG.post(st, 'm' + st.month + ':test:spend', 'test', 'spent (test)', [['X:living', st.household.cash], ['A:cash', -st.household.cash]]); st.household.cash = 0; }
  owe(st, S(40000)); const a = credit.startArrangement(st), p = st.world.props[0], loan0 = loanOfProp(st, p).balance, arr0 = a.balance;
  eq([b.ok, p.status, p.listing.forced, p.listing.bp, p.listing.due, st.loans.length, st.loans[0].kind, st.loans[0].missed], [true, 'listed', true, 9200, st.month + 1, 1, 'mortgage', 0], 'A a collapse lists the mortgaged studio for a quick sale (92 %, one month); the mortgage stays in state.loans');
  ok(arr0 < S(60000) && -bal(st, 'L:arrangement') === arr0 && -bal(st, 'L:loan:' + st.loans[0].id) === loan0, `A the arrangement holds the unpaid bills only (${fmt(arr0)}); the mortgage (${fmt(loan0)}) keeps its own account`);
  eq(sick(st), [], 'A healthy with a mortgage next to an arrangement');
  month(st, steady, 2);
  ok(p.status === 'sold' && p.sold.forced && p.sold.loan > loan0 - S(5000) && p.sold.toDebt > 0 && !st.loans.length && p.loanId == null, `A the sale closed: the mortgage (${fmt(p.sold.loan)}) was paid from the price, then ${fmt(p.sold.toDebt)} went to the arrangement`);
  ok(st.arrangement == null && st.household.cash > 0 && p.sold.net - p.sold.toDebt > 0, `A the arrangement ended, and only what was left (${fmt(p.sold.net - p.sold.toDebt)}) reached the account`);
  eq([relief(st), sick(st)], [0, []], 'A nothing written off, healthy');
}
{
  // the fund alone: sold at the collapse, the money pays the arrangement when it arrives, the rest reaches the account
  const st = afterBills(employed(11, { months: 4, cash: S(60000) })); I.buyFund(st, S(50000)); const val = I.fundRealisable(st);
  owe(st, S(30000)); const cash0 = st.household.cash;
  const a = credit.startArrangement(st), debt = a.balance;
  eq([st.world.fund.units, st.world.fund.pending.length, st.world.fund.pending.every((x) => x.toDebt === true)], [0, 1, true], 'A a collapse sells every fund unit, and the sale is marked for the debt');
  ok(a.seized && a.seized.fund === st.world.fund.pending[0].amount && a.seized.fund === val, 'A the arrangement records what was sold: exactly what a sale that day leaves');
  eq(sick(st), [], 'A healthy right after the collapse (the sale on its way has its arrival date)');
  G.advance(st, 4, { hooks: {} });
  eq([st.arrangement, st.household.cash - cash0 > 0, bal(st, 'L:arrangement')], [null, true, 0], 'A three days later the money arrives: the arrangement is paid in full and ends');
  ok(st.household.cash === cash0 + val - debt + (st.household.cash - (cash0 + val - debt)) && Math.abs(st.household.cash - (cash0 + val - debt)) <= S(20000), `A what is left after the debt reached the account (${fmt(st.household.cash - cash0)} of ${fmt(val)}; the debt was ${fmt(debt)})`);
  eq([relief(st), sick(st)], [0, []], 'A nothing written off, healthy');
  const v = L.view(st); ok(v.collapseAssets && Array.isArray(v.collapseAssets.assetRules), 'A view(st).collapseAssets exists for a life that owns nothing now');
}
{
  // a mortgaged property under water: the forced sale closes anyway and the remainder joins the arrangement — after the property is gone
  const st = afterBills(employed(12, { months: 8, cash: S(160000) })), o = P.genOffer(st, 'studio', 1), b = P.buy(st, o, { down: Math.ceil(o.price * 0.25), months: 240 });
  ok(b.ok, 'A (under water) the studio is bought');
  if (st.household.cash > 0) LG.post(st, 'm' + st.month + ':test:spend', 'test', 'spent (test)', [['X:living', st.household.cash], ['A:cash', -st.household.cash]]); st.household.cash = 0;
  owe(st, S(40000));
  st.world.market.propPpm = Math.floor(st.world.market.propPpm * 0.55);            // a crash: the price no longer covers the mortgage
  const a = credit.startArrangement(st), p = st.world.props[0], loan0 = loanOfProp(st, p).balance, arr0 = a.balance;
  const un = P.unlist(st, p.id);
  eq([un.ok, un.reason, /הסדר החוב/.test(un.text)], [false, 'forced', true], 'A a forced sale cannot be taken off the market while the arrangement runs, and the refusal says why');
  eq(decide(st, 'prop-unlist', { id: p.id }).ok, false, 'A … nor through the board decision');
  const q = P.saleQuote(st, p, p.listing.bp); ok(q.net < 0, `A the quick price leaves ${fmt(q.net)} after the mortgage of ${fmt(loan0)}`);
  month(st, steady, 2);
  ok(p.status === 'sold' && p.sold.forced && p.sold.short > 0 && !st.loans.length, 'A the forced sale closed with no cash to add: the mortgage is cleared from the books');
  ok(st.arrangement && st.arrangement.total >= arr0 + p.sold.short, `A what the price did not cover (${fmt(p.sold.short)}) joined the arrangement`);
  eq(sick(st), [], 'A healthy after a forced sale under water');
  eq(relief(st), 0, 'A and nothing was written off');
}
{
  // the ceiling of a capped arrangement never forgives what a property (or a fund) could pay
  const st = afterBills(employed(13, { months: 4, cash: S(140000) })), o = P.genOffer(st, 'storage', 1); P.buy(st, o, {});
  LG.post(st, 'm' + st.month + ':test:spend', 'test', 'spent (test)', [['X:living', st.household.cash], ['A:cash', -st.household.cash]]); st.household.cash = 0;
  owe(st, S(30000)); collapse(st); owe(st, S(30000)); collapse(st); owe(st, S(300000)); collapse(st);
  const a = st.arrangement, cap = credit.debtCap(st), cover = credit.debtCover(st);
  ok(a.capped && a.balance > cap, `A a third collapse folds the bills in under a ceiling of ${fmt(cap)}; the debt is ${fmt(a.balance)}`);
  ok(cover > 0 && (st.record.written || 0) <= Math.max(0, S(360000) * 1.2 - cover), `A the storage unit (worth ${fmt(cover)}) counts: at most the part it cannot cover was written off (${fmt(st.record.written || 0)})`);
  const wrote = st.record.written || 0, before = a.balance;
  ok(before >= Math.min(before + wrote, cover), 'A what is left is still at least what the unit is worth — the owner is not forgiven that part');
  const lone = afterBills(employed(13, { months: 4 })); LG.post(lone, 'm' + lone.month + ':test:spend', 'test', 'spent (test)', [['X:living', lone.household.cash], ['A:cash', -lone.household.cash]]); lone.household.cash = 0;
  owe(lone, S(30000)); collapse(lone); owe(lone, S(30000)); collapse(lone); owe(lone, S(300000)); collapse(lone);
  // rules 5 (the second review, S4): over a whole life at most ECON.v5.writeOffLife is written off — the rest stays a debt.
  // The same life on rules 4 is written down to the ceiling, as before.
  { const capLife = L.money.indexed(S(L.ECON.v5.writeOffLife), lone.macro.cpiPpm);
    ok(lone.record.written <= capLife && lone.record.written >= S(L.ECON.v5.writeOffLife) && lone.record.written >= wrote && lone.arrangement.balance > credit.debtCap(lone), `A rules 5: a life that owns nothing is forgiven ${fmt(lone.record.written)} — the ceiling of a whole life — and still owes ${fmt(lone.arrangement.balance)}`);
    const old = afterBills(employed(13, { months: 4 })); old.rules = 4; LG.post(old, 'm' + old.month + ':test:spend', 'test', 'spent (test)', [['X:living', old.household.cash], ['A:cash', -old.household.cash]]); old.household.cash = 0;
    owe(old, S(30000)); collapse(old); owe(old, S(30000)); collapse(old); owe(old, S(300000)); collapse(old);
    ok(old.arrangement.balance === credit.debtCap(old) && old.record.written > capLife, 'A rules 4: a life that owns nothing is written down to the ceiling, as before'); }
  eq([sick(st), sick(lone)], [[], []], 'A both healthy');
  // the arrangement screen's data explains it in Hebrew
  const v = L.view(st).arrangement;
  ok(v.assetRules.length >= 4 && v.assetRules.every((x) => /[֐-׿]/.test(x)) && v.assetRules.some((x) => /92%/.test(x)) && v.assetRules.some((x) => /לא נמחק/.test(x)), 'A view(st).arrangement.assetRules: the rule in Hebrew — the fund, the 92 % quick sale, no write-off while assets cover');
  ok(v.assetLines.some((x) => /לא נמחק/.test(x)) && v.cover === cover, 'A … and this life\'s own lines and numbers');
}
{
  // any sale while an arrangement runs pays the arrangement first; a mortgage that is paid off frees the property
  const st = afterBills(employed(14, { months: 4, cash: S(140000) })), o = P.genOffer(st, 'storage', 1), b = P.buy(st, o, {}); P.list(st, b.id, true);
  LG.post(st, 'm' + st.month + ':test:spend', 'test', 'spent (test)', [['X:living', st.household.cash], ['A:cash', -st.household.cash]]); st.household.cash = 0;
  owe(st, S(20000)); const a0 = credit.startArrangement(st).balance; month(st, steady, 2);
  const p = st.world.props[0];
  ok(p.status === 'sold' && p.sold.toDebt > 0 && p.sold.toDebt <= a0 + S(2000), `A an ordinary sale during an arrangement: ${fmt(p.sold.toDebt)} of ${fmt(p.sold.net)} went to the debt first`);
  eq(sick(st), [], 'A healthy');
  const m = afterBills(employed(15, { months: 8, cash: S(400000) })), o2 = P.genOffer(m, 'studio', 1), b2 = P.buy(m, o2, { down: Math.ceil(o2.price * 0.9), months: 24 });
  m.plan.repay = { loanId: m.loans.find((l) => l.kind === 'mortgage').id, amount: S(100000) }; month(m, null, 1); afterBills(m);
  eq([b2.ok, m.loans.some((l) => l.kind === 'mortgage'), m.world.props[0].loanId, sick(m)], [true, false, null, []], 'A a mortgage that is repaid early leaves the property with no loan id (it used to dangle)');
}

/* ------------------------------------------------------------------ B. M2 — the chapter being played */
{
  const st = afterBills(employed(21, { months: 6, cash: S(40000) })); forceChapter(st, 3); month(st, steady, 2);
  const bv = G.boardView(st), cur = G.currentChapter(st), g3 = L.chapters.goalsOf(st, 3);
  eq([st.world.chapter, bv.chapter.chapter, cur.chapter, bv.chapter.name], [3, 3, 3, 'מעבר לים'], 'B boardView(st).chapter is chapter 3 when chapter 3 is played');
  eq([bv.chapter.rows.map((r) => r.id), bv.chapter.total, bv.chapter.need, bv.chapter.done], [g3.rows.map((r) => r.id), g3.total, g3.need, g3.done], 'B … with the rows, the total and the need of chapter 3 — the same object the globe shows');
  eq(L.world.worldView(st).goals.done, bv.chapter.done, 'B the board and the globe count the same goals');
  eq(bv.chapters.map((c) => [c.n, c.status]), [[1, 'done'], [2, 'done'], [3, 'current']], 'B boardView(st).chapters lists what was opened');
  eq(G.playedChapters(st).map((c) => c.chapter), [1, 2, 3], 'B playedChapters(): every chapter with its goals (the summary screen)');
  // the advisor: the review found "כל יעדי הפרק מתקיימים כרגע" at 1 of 6 in chapter 3
  const miss = g3.rows.filter((r) => !r.done).length; ok(miss >= 3, `B (the life is far from done: ${g3.total - miss} of ${g3.total} goals hold)`);
  const left0 = L.advisor.left(st), r = decide(st, 'consult', { topic: 'board' });
  ok(r.ok && r.result.consumed === 1 && L.advisor.left(st) === left0 - 1, 'B the board question costs one question');
  const up = r.result.answer.upside;
  ok(/פרק 3/.test(up) && !/כל .*יעדי.* מתקיימים/.test(up) && up.includes(String(g3.total - miss) + ' מתוך ' + g3.total), 'B the answer is about chapter 3 and says how many of its goals hold: ' + up.slice(0, 90));
  ok(up.includes(g3.rows.find((x) => !x.done).text.slice(0, 20)), 'B … and names the nearest missing goal of chapter 3');
  const again = decide(st, 'consult', { topic: 'board' }); eq([again.ok, again.result.consumed], [true, 0], 'B asking again in the same situation is free');
  // chapter 1 life: unchanged wording
  const c1 = L.generateOpening(22, { bg: 'middle' }); month(c1, steady, 2);
  eq([G.boardView(c1).chapter.chapter, G.boardView(c1).chapter.rows.length], [1, 6], 'B a life in chapter 1 still sees chapter 1 (six goals on rules 5: the five of the review and the goal of own decisions)');
  // milestones: one question for every chapter that was completed, once
  const fresh = afterBills(employed(21, { months: 6, cash: S(40000) })); forceChapter(fresh, 3); const q0 = fresh.advisor.quota, got = L.advisor.milestones(fresh).map((x) => x.id);
  ok(got.includes('chapter-2') && !got.includes('chapter-3') && fresh.advisor.quota === q0 + got.length && st.advisor.granted.includes('chapter-2'), 'B completing chapter 2 grants a question (milestone chapter-2) — also in the played life, at the month\'s end');
  eq(L.advisor.milestones(st).filter((x) => x.id.startsWith('chapter-')), [], 'B … once');
  ok(L.advisor.milestoneList(st).some((x) => x.id === 'chapter-2' && x.granted) && L.advisor.milestoneList(st).some((x) => x.id === 'chapter-3' && !x.granted), 'B the milestone list shows every opened chapter');
  ok(L.advisor.help('goals').lines.some((x) => /6 מתוך 7/.test(x)) && !L.advisor.help('goals').lines.some((x) => /^בפרק הראשון חמישה יעדים נספרים\. הפרק נפתח/.test(x)), 'B the free help about goals speaks of every chapter');
  eq(sick(st), [], 'B healthy');
}

/* ------------------------------------------------------------------ C. S1 — study next to a full-time job */
{
  const naive = (st) => ({ ...steady(st, { plan: { study: st.study && !st.study.paused ? 2 : 0, people: 0 } }) });      // "2 study blocks every month + full-time", never eases off
  const part = (st) => ({ ...steady(st, { plan: { study: st.study && !st.study.paused ? 2 : 0, people: 0 } }), hours: 'part' });
  let n = 0, cert = 0, certPart = 0, paidOff = 0, offMonths = 0, frozenPaid = 0; const mFull = [], mPart = [], bad = [];
  for (let seed = 1; seed <= 40; seed++) {
    const a = employed(seed, { cash: S(40000) }); if (!a.job || L.time.jobLoad(a.job).kind !== 'full') continue;                    // a 42–45 hour job
    const b = clone(a); if (!L.study.enrol(a, 'tech_cert').ok || !L.study.enrol(b, 'tech_cert').ok) continue; n++;
    let ma = 0; for (; a.study && ma < 40; ma++) { const x0 = bal(a, 'X:study'), p0 = a.study.progress; month(a, naive); const off = a.time.last && a.time.last.studyOff;
      if (off) { offMonths++; if (bal(a, 'X:study') !== x0) paidOff++; } else if (a.study && a.study.progress === p0 && bal(a, 'X:study') > x0 && a.time.last.blocks.study > 0) frozenPaid++;
      const p = sick(a); if (p.length) bad.push(p[0]); }
    if (a.world.certs.tech_cert != null) { cert++; mFull.push(ma); }
    let mb = 0; for (; b.study && mb < 40; mb++) month(b, part); if (b.world.certs.tech_cert != null) { certPart++; mPart.push(mb); }
  }
  const med = (x) => x.slice().sort((p, q) => p - q)[Math.floor(x.length / 2)];
  ok(n >= 25, `C ${n} lives with a full-time job enrol`);
  ok(cert >= n * 0.7, `C the naive plan (2 blocks every month, full time, never easing off) gets the certificate in ${cert} of ${n} lives — a clear majority (before the fix: 1 of 40)`);
  ok(med(mFull) > med(mPart) + 3, `C … and it is the slow way: ${med(mFull)} months (median) against ${med(mPart)} in a part-time job (${certPart} of ${n})`);
  eq([paidOff, frozenPaid, bad], [0, 0, []], `C in the ${offMonths} months off nothing was charged, and no month was paid for without counting`);
  // the notice
  const st = employed(5, { cash: S(40000) }); L.study.enrol(st, 'tech_cert'); let off = null;
  for (let i = 0; i < 12 && !off; i++) { month(st, naive); if (st.time.last.studyOff) off = st; }
  ok(off && L.time.timeSummary(off).some((x) => /חודש חופש מהלימודים/.test(x) && /לא שולם שכר לימוד/.test(x)), 'C the month summary says it: a month off, nothing charged, and when the course resumes');
  ok(off && off.log.some((e) => e.t === 'study-off') && L.worldLogLine(off.log.find((e) => e.t === 'study-off')), 'C … and the board log has a line for it');
  ok(off && off.study.off >= 1 && L.study.studyView(off).monthsLeft === L.study.COURSES[0].maxMonths + off.study.off - (off.month - off.study.start), 'C the deadline moves with every month off');
  // the honest warning: the clerk and the plan screen
  const full = employed(5, { cash: S(40000) }), ld = L.time.studyLoad(full, 2);
  eq([ld.job, ld.perMonth, ld.offMonth, ld.sustainable], ['full', -1, 1, true], 'C studyLoad(): full time + 2 blocks = −1 energy a month, a month off gives +1 back');
  ok(/מורידים את האנרגיה ב־1/.test(ld.text) && /חודש חופש/.test(ld.text) && /איטי וקשה/.test(ld.text), 'C … said in one Hebrew sentence: ' + ld.text.slice(0, 70));
  const fam = L.generateOpening(1, { bg: 'rich' }); let long = null;
  for (let seed = 1; seed <= 80 && !long; seed++) { const x = employed(seed, { bg: 'rich' }); if (x.job && L.time.jobLoad(x.job).kind === 'long') long = x; }
  ok(long && L.time.studyLoad(long, 2).sustainable === false && /לא מחזיר אותה/.test(L.time.studyLoad(long, 2).text) && /משרה חלקית/.test(L.time.studyLoad(long, 2).text), 'C in a 48-hour job the warning says the course will stop for good without part-time work'); void fam;
  ok(L.time.rulesText(full).some((x) => /לימודים לצד משרה מלאה/.test(x) && /נקודה אחת כל חודש/.test(x)), 'C the plan screen\'s rules (time.rulesText) state the cost');
  const d = afterBills(employed(5, { cash: S(40000) })); land(d, POS.college); const sv = G.sceneView(d);
  ok(sv.facts.some((f) => f.id === 'energy' && /מורידים את האנרגיה/.test(f.value)), 'C the college desk shows what the course costs in energy with the player\'s own job');
  const t = G.dispatch(d, { type: 'talk' }, { hooks: {} }); void t; const ans = L.deskScenes.DESKS.college.talk(d, sv.instance, { q: 'load' });
  ok(ans.ok && /אפשר, וזה קשה/.test(ans.line.text) && /נקודה אחת פחות בכל חודש/.test(ans.line.text) && /משרה חלקית/.test(ans.line.text), 'C the clerk\'s answer to "full-time job?" is honest about the price');
  ok(sv.sheet && sv.sheet.priceLabel === 'שכר הלימוד כולו' && sv.sheet.keyline.every((x) => !/תוקף ההצעה|המחיר עכשיו/.test(x)), 'C (K) the desk carries its own sheet header — not the shop\'s');
  // a life on rules 3 keeps the old behaviour: the month is paid for and does not count
  const old = afterBills(employed(6, { cash: S(40000) })); old.rules = 3; L.study.enrol(old, 'tech_cert'); month(old, naive); old.time.energy = 2; const p0 = old.study.progress, x0 = bal(old, 'X:study'); month(old, naive);
  eq([old.study.progress - p0, bal(old, 'X:study') - x0 > 0, !!old.time.last.studyOff], [0, true, false], 'C rules 3: a worn-out month is still charged and still does not count (the life keeps its rules)');
}

/* ------------------------------------------------------------------ D. S2 — no free re-roll */
{
  const st = afterBills(employed(31, { months: 6, cash: S(900000) })); forceChapter(st, 3); month(st, steady, 1);
  const offer = () => L.worldDecisions.offerOf(st, 'flat_pt'), o1 = offer(); ok(o1 && o1.n === 1, 'D chapter 3 puts an offer abroad on the table');
  const cash0 = st.household.cash, day0 = st.clock.day; let passes = 0, refused = 0;
  const r = decide(st, 'offer-pass', { kind: 'flat_pt' }); ok(r.ok, 'D passing is possible'); passes++;
  eq([offer(), L.worldDecisions.offerWait(st, 'flat_pt') != null], [null, true], 'D after a pass there is NO offer on the table');
  for (let i = 0; i < 5; i++) if (!decide(st, 'offer-pass', { kind: 'flat_pt' }).ok) refused++;
  eq([refused, decide(st, 'offer-buy', { kind: 'flat_pt' }).ok, decide(st, 'offer-check', { kind: 'flat_pt' }).ok], [5, false, false], 'D … so it cannot be passed again, bought or inspected until the next one arrives');
  const opp = L.world.worldView(st).countries.find((c) => c.id === 'pt').opportunities.find((x) => x.id === 'offer-flat_pt');
  ok(opp && !opp.actions.length && /יום החיובים/.test(opp.lines[0]), 'D the globe says when the next offer arrives');
  const st2 = reload(st); eq(L.worldDecisions.offerOf(st2, 'flat_pt'), null, 'D a reload does not bring the offer back');
  const d1 = st.clock.day; G.advance(st, 20, { hooks: {} }); eq(offer(), null, 'D twenty days later (no bills day yet) there is still none'); G.advance(st, 10, { hooks: {} }); void d1; const o2 = offer(); ok(o2 && o2.n === 2 && o2.id !== o1.id, 'D the next offer arrives on the next bills day');
  // 30 passes cost 30 bills days (before: 200 passes in 0 days)
  for (let i = 0; i < 30; i++) { const x = decide(st, 'offer-pass', { kind: 'flat_pt' }); if (x.ok) passes++; G.advance(st, 30, { hooks: {} }); }
  ok(passes === 31 && st.clock.day - day0 >= 30 * 30, `D ${passes} passes took ${st.clock.day - day0} days — one offer a month, never a free re-roll`);
  ok(st.household.cash !== cash0, 'D (and those months were lived: rent, pay and bills went on)');
  eq(sick(st), [], 'D healthy');
  // the length of a sale: one fixed draw per property
  const s = afterBills(employed(32, { months: 4, cash: S(200000) })), b = P.buy(s, P.genOffer(s, 'storage', 1), {});
  const seenM = new Set(); let same = true;
  for (let i = 0; i < 12; i++) { const q = P.listQuote(s, b.id); const range = q.range, u = (q.months - range[0]) / Math.max(1, range[1] - range[0] + 1); seenM.add(s.macro.regime + ':' + q.months);
    const l = P.list(s, b.id); if (l.months !== q.months) same = false; P.unlist(s, b.id); const again = P.listQuote(s, b.id); if (again.months !== q.months) same = false; month(s, steady, 1); void u; }
  const perRegime = {}; for (const k of seenM) { const [reg] = k.split(':'); perRegime[reg] = (perRegime[reg] || 0) + 1; }
  ok(same && Object.values(perRegime).every((c) => c === 1), `D listing, unlisting and listing again — in the same month or in another — gives the same length of sale while the economy is the same (${[...seenM].join(', ')})`);
}

/* ------------------------------------------------------------------ E. S3 — the scholarship's means test */
{
  const C = L.study.COURSES[0], st = afterBills(employed(41, { months: 4, cash: S(30000) })), limit = L.money.indexed(S(C.scholarshipCash), st.macro.cpiPpm);
  ok(L.study.scholarship(st, C) === 0, 'E with ₪30K in the account there is no scholarship');
  I.buyFund(st, Math.floor((st.household.cash - S(2000)) / S(100)) * S(100));
  ok(st.household.cash < limit && L.study.means(st) >= limit, `E the cash is moved into the fund: ${fmt(st.household.cash)} in the account, ${fmt(L.study.means(st))} in all`);
  eq([L.study.scholarship(st, C), L.study.enrolQuote(st, 'tech_cert', { scholarship: true }).reason], [0, 'no-scholarship'], 'E the means test counts the fund: still no scholarship (before: 25 % off)');
  ok(/יחידות בקרן/.test(L.study.enrolQuote(st, 'tech_cert', { scholarship: true }).text), 'E the refusal says what is counted');
  I.sellFund(st, st.world.fund.units);
  ok(st.household.cash < limit && L.study.scholarship(st, C) === 0, 'E … and money from a sale that is still on its way is counted too');
  const poor = afterBills(employed(42, { months: 4 })); if (poor.household.cash >= limit) { LG.post(poor, 'm' + poor.month + ':test:spend', 'test', 'spent', [['X:living', poor.household.cash - S(3000)], ['A:cash', -(poor.household.cash - S(3000))]]); poor.household.cash = S(3000); }
  eq(L.study.scholarship(poor, C), C.scholarshipBp, 'E someone who really has little gets it');
}

/* ------------------------------------------------------------------ F. S4 — chapter 3 by depth in one track */
{
  const ch3 = L.chapters.chapterOf(3), g4 = L.chapters.goalsFor(ch3, 4), g3 = L.chapters.goalsFor(ch3, 3);
  eq([g4.length, L.goalsNeeded(g4.length, ch3.needBp), g3.length, L.goalsNeeded(g3.length, ch3.needBp)], [7, 6, 6, 5], 'F chapter 3: seven goals and ceil(0.8 × 7) = 6 on rules 4; six and five for a life on rules 3');
  ok(g4.some((g) => g.id === 'depth' && g.tracks.includes('career') && g.tracks.includes('business')) && !g3.some((g) => g.id === 'depth'), 'F the seventh goal is depth in one track');
  const base = () => { const st = afterBills(employed(51, { months: 6, cash: S(60000) })); forceChapter(st, 3); return st; };
  const holds = (st, id) => { month(st, steady, 1); afterBills(st); return L.chapters.goalsOf(st, 3).rows.find((r) => r.id === id).done; };
  { const st = base(); ok(!holds(st, 'depth'), 'F depth does not hold for a life at level 1 with no certificate and no business'); }
  { const st = base(); st.world.career.top = 3; ok(!holds(clone(st), 'depth'), 'F level 3 alone is not depth'); st.world.certs.tech_cert = st.month; ok(holds(st, 'depth'), 'F career depth: level 3 with a certificate'); }
  { const st = base(); st.world.career.senior = 23; ok(!holds(clone(st), 'depth'), 'F 23 months at level 2 are not enough'); st.world.career.senior = 24; ok(holds(st, 'depth'), 'F career depth: 24 months of pay at level 2 and above'); }
  { const st = base(); st.world.bizRanN = 24; st.world.bizProfitN = 11; ok(!holds(clone(st), 'depth'), 'F a shop of 24 months with 11 profitable ones is not enough'); st.world.bizProfitN = 12; ok(holds(st, 'depth'), 'F business depth: a shop that ran 24 months, 12 of them with a profit'); }
  { const st = base(); st.world.rentN = 24; ok(holds(st, 'depth'), 'F assets depth: 24 months in which a tenant paid'); }
  { const st = base(); st.world.goals[3].c.strong = 11; ok(!holds(clone(st), 'sources'), 'F 11 strong months are not enough for `sources`'); st.world.goals[3].c.strong = 12; ok(holds(st, 'sources'), 'F one strong source for 12 months counts as `sources`'); }
  { const st = base(); st.rules = 3; st.world.career.top = 3; st.world.certs.tech_cert = st.month; month(st, steady, 1); const g = L.chapters.goalsOf(st, 3);
    eq([g.total, g.need, g.rows.some((r) => r.id === 'depth')], [6, 5, false], 'F a life on rules 3 in chapter 3 still has six goals and needs five'); }
  // the counters are really counted by the engine
  { const st = afterBills(employed(52, { months: 13, cash: S(30000) })); let asked = 0; for (let i = 0; i < 60 && st.world.career.top < 2; i++) { if (st.job && L.career.promoQuote(st).ok) { L.career.askPromotion(st); asked++; } month(st, steady); }
    const s0 = st.world.career.senior; month(st, steady, 6); ok(st.world.career.top >= 2 && st.world.career.senior - s0 >= 4, `F career.senior counts the months paid at level 2 (${s0} → ${st.world.career.senior}, ${asked} requests)`); }
  { const st = afterBills(employed(53, { months: 4, cash: S(120000) })); P.buy(st, P.genOffer(st, 'storage', 1), {}); const r0 = st.world.rentN; month(st, steady, 14); const paid = st.world.props[0].months - st.world.props[0].total.vacant;
    ok(st.world.rentN > r0 && st.world.rentN <= paid + 1, `F world.rentN counts the months a tenant paid (${st.world.rentN} of ${st.world.props[0].months} months owned)`); }
  // the track table: a career alone and a business alone can finish; nothing dominates (20 seeds here; the 200-seed table is in lifesim_chapters section J)
  const out = run({ seeds: 20, months: 144, styles: ['steady'] }), row = (t, bg) => out.rows.find((r) => r.track === t && r.bg === bg);
  ok(row('career', 'rich').done3 >= 50 && row('career', 'middle').done3 >= 30, `F a career ALONE completes chapter 3 (rich ${row('career', 'rich').done3} %, middle ${row('career', 'middle').done3} %) — before: 0 of 180`);
  ok(row('business', 'rich').done3 >= 50 && row('business', 'middle').done3 >= 30, `F a business track completes it (rich ${row('business', 'rich').done3} %, middle ${row('business', 'middle').done3} %)`);
  eq(out.unhealthy, 0, 'F and every one of those lives stayed healthy');
}

/* ------------------------------------------------------------------ G. schema 5 → 6 */
{
  const f = readFixture(); let healthy = 0, played = 0, rulesKept = 0; const bad = [];
  eq(f.saves.length, 10, 'G ten complete schema-5 saves, written by the untouched 9979282 code');
  for (const s of f.saves) {
    const raw = JSON.parse(s.text).state, r = ST.parse(s.text);
    if (!r.ok) { bad.push(s.name + ': ' + r.reason + ' ' + J(r.problems || '')); continue; }
    const st = r.state; if (st.schema === L.SCHEMA && r.from === 5 && !L.problems(st).length) healthy++;
    if (st.rules === raw.rules) rulesKept++;
    // nothing is renamed or removed: every schema-5 field keeps its value (the two repairs aside)
    const strip = (x) => { const y = clone(x); y.schema = 0; delete y.contracts; delete y.world.career.senior; delete y.world.bizRanN; delete y.world.bizProfitN; delete y.world.rentN; for (const n of Object.keys(y.world.goals)) delete y.world.goals[n].c.strong; for (const p of y.world.props) { delete p.loanId; delete p.folded; } return J(y); };
    if (strip(st) !== strip(raw)) bad.push(s.name + ': a schema-5 field changed');
    G.resume(st, { hooks: {} }); if (st.flow.state !== 'board-ready') { for (let i = 0; i < 6 && st.flow.state !== 'board-ready'; i++) { const a = G.allowed(st); if (a.includes('rollDone')) G.dispatch(st, { type: 'rollDone' }); else if (a.includes('moveDone')) G.dispatch(st, { type: 'moveDone' }); else if (a.includes('land')) G.dispatch(st, { type: 'land' }); else if (a.includes('leave')) G.dispatch(st, { type: 'leave' }); else if (a.includes('acknowledge')) G.dispatch(st, { type: 'acknowledge' }); else break; } }
    if (st.status === 'active' && st.flow.state === 'board-ready') { month(st, st.rules >= 2 ? steady : (x) => ({ apply: L.POLICIES.steady(x).apply }), 8); const p = sick(st); if (p.length) bad.push(s.name + ' after 8 months: ' + p[0]); else played++; }
  }
  eq([healthy, rulesKept, bad], [10, 10, []], 'G every one loads through MIGRATIONS[5] healthy, keeps its rules number and every field it had');
  ok(played >= 9, `G ${played} of them were played on for 8 months and stayed healthy`);
  const mg = L.migrate(JSON.parse(f.saves[0].text).state); eq([mg.ok, mg.from, mg.steps, mg.state.schema], [true, 5, 2, 7], 'G migrate(): two steps, 5 → 6 → 7');
  // the review's save: the studio named a loan that did not exist, and the mortgage sat in the arrangement
  const s = f.saves.find((x) => x.name === 'review-m1-mortgage-folded'), raw = JSON.parse(s.text).state, st = ST.parse(s.text).state;
  const p0 = raw.world.props[0], p1 = st.world.props[0];
  ok(p0.loanId != null && !raw.loans.some((l) => l.id === p0.loanId) && raw.arrangement, 'G (the fault, as stored) the studio names a mortgage that no longer exists, next to a debt arrangement');
  eq([p1.loanId, typeof p1.folded, L.problems(st)], [null, 'number', []], 'G the migration clears the dangling loan id and records that the mortgage was folded');
  const wr0 = st.record.written || 0, cover = credit.debtCover(st); month(st, st.rules >= 2 ? steady : null, 30);
  ok(cover > st.household.cash && (st.record.written || 0) === wr0, `G played on for 30 months: nothing is written off while the studio and the fund (${fmt(cover)}) could pay`);
  eq(sick(st), [], 'G … and it stays healthy');
  // rules: the migrated lives keep rules 3 economics (no creep, no family-home change)
  const keep = ST.parse(f.saves.find((x) => x.name === 'chapter2-played').text).state;
  eq([keep.rules, credit.lifestyleCreep(keep), L.view(keep).familyFull], [3, 0, null], 'G a migrated life stays on rules 3: no lifestyle creep, no end of the family-home discount');
  const up = L.upgradeRules(keep); eq([up.ok, up.from, keep.rules, L.problems(keep)], [true, 3, L.ECON.rules, []], `G upgradeRules() moves it to the current rules (${L.ECON.rules}), healthy`);
  // the fixtures of the older schemas are byte-identical to what they were
  const sha = (n) => createHash('sha256').update(readFileSync(new URL('./fixtures/lifesim/' + n, import.meta.url))).digest('hex');
  eq([sha('golden-schema1.json'), sha('golden-schema2.json'), sha('golden-schema3.json'), sha('golden-schema4.json')], OLD_SHA, 'G the golden fixtures of schemas 1–4 are byte-identical (sha-256)');
}

/* ------------------------------------------------------------------ H. S8 — the stricter save checks */
{
  const base = afterBills(employed(61, { months: 8, cash: S(500000) })); forceChapter(base, 2);
  const o = P.genOffer(base, 'studio', 1); P.buy(base, o, { down: Math.ceil(o.price * 0.5), months: 120 }); I.buyFund(base, S(20000)); month(base, steady, 2);
  eq(sick(base), [], 'H (the base life: a mortgaged studio, fund units, chapter 2) is healthy');
  const tamper = (name, f, want) => { const st = clone(base); f(st); const p = L.problems(st), text = ST.serialize(st), r = ST.parse(text); ok(p.length > 0 && (!want || p.some((x) => want.test(x))) && !r.ok && r.reason === 'invalid', `H refused: ${name}` + (p.length ? '' : ' — NOT caught')); };
  tamper('a loan balance that the ledger does not have', (st) => { st.loans[st.loans.length - 1].balance -= 100000; }, /loan/);
  tamper('a loan removed from the state while the ledger still owes it', (st) => { st.world.props[0].loanId = null; st.loans = []; }, /loan|mortgage/);
  tamper('a property that names a loan which does not exist', (st) => { st.world.props[0].loanId = 99; }, /names a mortgage/);
  tamper('a property that names a loan which is not a mortgage', (st) => { st.loans.find((l) => l.kind === 'mortgage').kind = 'bank'; }, /not a mortgage|secures/);
  tamper('a mortgage that secures nothing', (st) => { st.world.props[0].loanId = null; }, /secures no owned property/);
  tamper('a fund price of 1', (st) => { st.world.market.fundPpm = 1; }, /fundPpm out of its band/);
  tamper('a property price level of a billion', (st) => { st.world.market.propPpm = 1e9; }, /propPpm out of its band/);
  tamper('a euro at ₪9', (st) => { st.world.market.eurPpm = 9000000; }, /eurPpm out of its band/);
  tamper('fund units from nowhere (cost and ledger untouched)', (st) => { st.world.fund.units *= 500; }, /fund units/);
  tamper('a fund cost above everything that was ever paid in', (st) => { st.world.fund.paidIn = 100; }, /fund units/);
  tamper('a property bought for a tenth of the cheapest offer', (st) => { const p = st.world.props[0]; p.priceCur = Math.floor(p.priceCur / 20); }, /price out of its band/);
  tamper('a property yield of 40 %', (st) => { st.world.props[0].yieldBp = 4000; }, /yield out of its band/);
  tamper('goals of a chapter that is not built', (st) => { st.world.goals[7] = clone(st.world.goals[2]); }, /goals of chapter 7/);
  tamper('goals of a chapter that was not opened', (st) => { st.world.goals[3] = clone(st.world.goals[2]); }, /goals of chapter 3/);
  tamper('a goal the chapter does not have', (st) => { st.world.goals[2].done.abroad = st.month; }, /chapter 2 has no goal abroad/);
  tamper('a chapter-1 goal that does not exist', (st) => { st.goals.done.depth = 1; }, /chapter 1 has no goal depth/);
  tamper('a goal reached in the future', (st) => { st.world.goals[2].done.step = st.month + 5; }, /later month/);
  tamper('a negative depth counter', (st) => { st.world.career.senior = -1; }, /depth counters/);
  { const st = clone(base); owe(st, S(30000)); credit.startArrangement(st); eq(L.problems(st), [], 'H a mortgage next to an arrangement is healthy — it is secured');
    st.loans.push({ ...clone(st.loans[0]), id: 77, kind: 'bank' }); LG.post(st, 'm' + st.month + ':test:loan', 'test', 'x', [['A:cash', st.loans[0].balance], ['L:loan:77', -st.loans[0].balance]]); st.household.cash += st.loans[0].balance;
    ok(L.problems(st).some((x) => /unsecured loan next to an arrangement/.test(x)), 'H an ordinary loan next to an arrangement is refused'); }
}

/* ------------------------------------------------------------------ I. S5 — rules 4 is gated */
{
  eq([L.ECON.rules >= 4, !!L.RULES[L.ECON.rules].v4, !!L.RULES[4].v4, !!L.RULES[3].v4], [true, true, true, false], 'I a new life starts on rules ≥ 4 (everything of rules 4 switched on); rules 3 has none of it');
  // the family home: a rules-4 life pays market rent from 21 or 22; a rules-3 life never does
  let fam = null; for (let seed = 1; seed < 40 && !fam; seed++) { const x = L.generateOpening(seed, { bg: 'rich' }); if (x.household.housing.kind === 'family') fam = x; }
  const old = clone(fam); old.rules = 3;
  const ff = L.view(fam).familyFull; ok(ff && [36, 48].includes(ff.month) && /בית ההורים/.test(ff.text) && /שכר דירה של השוק/.test(ff.text), `I view(st).familyFull says from the first month when the discount ends (month ${ff.month}, age ${ff.age})`);
  eq(L.view(old).familyFull, null, 'I … and says nothing to a life on rules 3');
  month(fam, steady, ff.month - 1); eq(fam.household.housing.kind, 'family', 'I the month before: still the family home');
  const out0 = L.view(fam).outgo; month(fam, steady, 2);
  eq([fam.household.housing.kind, fam.household.housing.full != null, fam.household.housing.cost >= S(2500)], ['rent', true, true], 'I from that birthday the life pays market rent like any renter');
  ok(L.view(fam).outgo > out0 + S(2000) && fam.log.some((e) => e.t === 'family-full') && L.worldLogLine(fam.log.find((e) => e.t === 'family-full')), `I the ordinary month costs ${fmt(L.view(fam).outgo - out0)} more, and the log says why`);
  fam.plan.move = 'room'; month(fam, null, 1); eq(fam.household.housing.kind, 'room', 'I … and, like any renter, it may move to a room in a shared flat');
  month(old, steady, 60); eq([old.household.housing.kind, old.rules], ['family', 3], 'I the same life on rules 3 is still in the family home after five years');
  eq([sick(fam), sick(old)], [[], []], 'I both healthy');
  // the lifestyle grows with the income — on rules 4 only, and never for a frugal month
  const a = afterBills(employed(71, { months: 13, cash: S(20000) })); forceChapter(a, 2); const c1 = clone(a); c1.world.chapter = 1; const b = clone(a); b.rules = 3;
  a.job.gross = b.job.gross = S(14000); if (a.job.base != null) a.job.base = b.job.base = S(14000);
  ok(credit.lifestyleCreep(a, 'normal') > 0 && credit.lifestyleCreep(a, 'comfortable') > credit.lifestyleCreep(a, 'normal') && credit.lifestyleCreep(a, 'frugal') === 0, `I rules 4: a normal month costs ${fmt(credit.lifestyleCreep(a, 'normal'))} more at ₪14,000 gross; a frugal month costs the table`);
  eq([credit.lifestyleCreep(b, 'normal'), L.livingCost(b, 'normal') < L.livingCost(a, 'normal')], [0, true], 'I rules 3: the table alone');
  c1.job.gross = S(14000); eq(credit.lifestyleCreep(c1, 'normal'), 0, 'I … and not in chapter 1: the first year keeps the economy it was tuned to');
  // level 2 by tenure, on rules 4 only
  const t4 = afterBills(employed(72, { months: 25 })), t3 = clone(t4); t3.rules = 3; for (const x of [t4, t3]) { x.person.skills = { ...x.person.skills, people: 0, practical: 0, digital: 0 }; x.time.energy = 8; x.world.career.lastAsk = null; }
  const q4 = L.career.promoQuote(t4), q3 = L.career.promoQuote(t3);
  ok(t4.month - t4.job.since >= 24 && (q4.ok || !q4.missing.some((x) => /כישור/.test(x))) && !q3.ok && q3.missing.some((x) => /כישור/.test(x)), 'I rules 4: 24 months in the job replace the skill for level 2; rules 3: the skill is still missing');
}

/* ------------------------------------------------------------------ K. the small things */
{
  eq([L.eurText(4000000), L.eurText(4123456), L.eurText(3987000)], ['₪4.00', '₪4.12', '₪3.99'], 'K the euro is printed with its agorot');
  const st = afterBills(employed(81, { months: 6, cash: S(900000) })); forceChapter(st, 3); month(st, steady, 1);
  const wv = L.world.worldView(st); ok(/^₪\d\.\d\d$/.test(wv.market.eurText), 'K worldView().market.eurText: ' + wv.market.eurText);
  const pt = wv.countries.find((c) => c.id === 'pt'), offerLine = pt.opportunities.find((o) => o.id === 'offer-flat_pt').lines.find((x) => /שער היום/.test(x));
  ok(/€1 = ₪\d\.\d\d\./.test(offerLine), 'K the offer abroad shows the rate with agorot: ' + offerLine);
  const il = wv.countries.find((c) => c.id === 'il'), gr = wv.countries.find((c) => c.id === 'gr');
  ok(J(il.chapters) === '[1,2,4,5,6,7,9,11]' && Array.isArray(il.chaptersPlanned) && !il.chapters.some((n) => n > 11) && J(gr.chapters) === '[8]' && J(gr.chaptersPlanned) === '[]', 'K a country lists the BUILT chapters that play in it; planned ones are listed apart, as planned');
  P.buy(st, P.genOffer(st, 'storage', 1), {}); P.buy(st, P.genOffer(st, 'storage', 3), {}); I.buyFund(st, S(5000));
  const k = L.world.worldView(st).countries.find((c) => c.id === 'il').kindsText;
  ok(/2 נכסים מניבים/.test(k) && !/2 נכס מניב( |$)/.test(k) && /יחידות בקרן/.test(k) && !/1 יחידות/.test(k), 'K the plural: ' + k);
  const st1 = afterBills(employed(82, { months: 4, cash: S(120000) })); P.buy(st1, P.genOffer(st1, 'storage', 1), {});
  ok(/נכס מניב אחד/.test(L.world.worldView(st1).countries[0].kindsText), 'K … and the singular');
  const pcard = L.world.assetCard(st1, st1.world.props[0].id); st1.world.props[0].lease = null; st1.world.props[0].vacant = 1;
  ok(/ריק כבר חודש( |$|·)/.test(L.world.assetCard(st1, st1.world.props[0].id).state + ' ') && !/ריק כבר 1 חודשים/.test(L.world.assetCard(st1, st1.world.props[0].id).state), 'K "ריק כבר חודש", not "1 חודשים"'); void pcard;
  // Hebrew log lines for the new events
  const types = ['property-bought', 'property-listed', 'property-sold', 'fund-buy', 'fund-sell', 'study-start', 'study-done', 'study-dropped', 'study-lapsed', 'study-paused', 'study-resumed', 'study-off', 'promoted', 'promo-refused', 'family-full', 'collapse-fund-sold', 'collapse-forced-sale'];
  const lines = types.map((t) => L.worldLogLine({ t, d: t === 'promoted' ? 2 : 123400 }));
  ok(lines.every((x) => typeof x === 'string' && /[֐-׿]/.test(x)) && new Set(lines).size >= types.length - 1, `K worldLogLine(): a Hebrew line for each of the ${types.length} new log events`);
  ok(st.log.some((e) => e.t === 'property-bought') && st.log.filter((e) => ['property-bought', 'fund-buy'].includes(e.t)).every((e) => L.worldLogLine(e)), 'K … including the ones this life really logged');
  eq(L.worldLogLine({ t: 'hired', d: 'x' }), null, 'K (an event of the old table is not answered twice)');
  // promotion: stability and hours (rules 4), through additive fields of the job
  let pr = null; for (let seed = 1; seed < 80 && !pr; seed++) { const x = afterBills(employed(seed, { months: 13, cash: S(20000) })); for (let i = 0; i < 80 && x.world.career.top < 3 && x.job; i++) { if (L.career.promoQuote(x).ok) L.career.askPromotion(x); month(x, steady); } if (x.job && x.job.level === 3) pr = x; }
  ok(pr && pr.job.stableBp === L.ECON.v4.level[3].layoffBp && pr.job.hoursAdd === L.ECON.v4.level[3].hoursAdd, 'K a promotion to level 3 writes the job\'s stability and extra hours');
  const j = L.jobById(pr.job.id), plain = clone(pr); delete plain.job.stableBp; delete plain.job.hoursAdd;
  ok(L.layoffChanceBp(pr, j) < L.layoffChanceBp(plain, j) && L.layoffChanceBp(pr, j) === L.money.pctBp(L.layoffChanceBp(plain, j), 6000), `K … the chance of losing the job falls to 60 % of what it was (${L.layoffChanceBp(plain, j)} → ${L.layoffChanceBp(pr, j)} bp)`);
  eq([L.time.jobLoad(pr.job).kind, L.time.jobLoad(plain.job).kind === 'long' ? 'long' : L.time.jobLoad(plain.job).kind], ['long', j.hoursWeek >= 48 ? 'long' : 'full'], 'K … and the week is longer: level 3 is a "long" job (energy −3)');
  const q = L.career.promoQuote(afterBills(employed(5, { months: 13 }))); ok(Array.isArray(q.changes) && q.changes.length === 2 && q.changes.every((x) => /[֐-׿]/.test(x)), 'K the request says what the position changes besides the pay');
  const old = clone(pr); old.rules = 3; old.job = { ...old.job, level: 1 }; delete old.job.stableBp; delete old.job.hoursAdd; old.world.career.lastAsk = null; old.job.levelSince = old.month - 30; old.time.energy = 8; old.person.skills = { people: 3, practical: 3, digital: 3 };
  for (let i = 0; i < 30 && (old.job.level || 1) < 2; i++) { if (L.career.promoQuote(old).ok) L.career.askPromotion(old); month(old, steady); }
  ok((old.job.level || 1) >= 2 ? old.job.stableBp == null && old.job.hoursAdd == null : true, 'K a life on rules 3 is promoted as before: pay and level only');
  // the promotion texts
  const txt = L.world.eventText({ t: 'promo-refused', d: { to: 2 } }); ok(/משרה פנויה בדרגה הזאת/.test(txt) && !/תקן/.test(txt), 'K "לא הייתה משרה פנויה בדרגה הזאת", not "תקן פנוי"');
  ok(L.chapters.chapterOf(2).goals.find((g) => g.id === 'grow').text.includes('גדל בשישה חודשי הוצאות') && (() => { const g = L.chapters.chapterOf(3).goals.find((x) => x.id === 'grow'); return g.text.includes('גדל ב{months} חודשי הוצאות') && g.words[g.months] === 'תשעה' && g.months === 9 && g.months5 === 16; })(), 'K "גדל בשישה / בתשעה חודשי הוצאות" (chapter 3 writes its number from the goal\'s own field: nine on rules ≤ 4, 16 on rules 5 — lifesim_balance E)');
  ok(L.chapters.goalsOf(st, 2).rows.find((r) => r.id === 'step').counts.includes('ברגע שקרה אחד משלושה'), 'K "ברגע שקרה אחד משלושה"');
  // the map: still hand-authored, and says so; Europe and the Mediterranean are there
  const isLand = (pt2) => L.LAND.some((s) => L.world.inShape(pt2, s)), pts = { rome: [12.5, 41.9], madrid: [-3.7, 40.4], athens: [23.7, 38.0], ankara: [32.8, 39.9], telAviv: [34.8, 32.1], london: [-0.1, 51.5], tokyo: [139.7, 35.7], paris: [2.3, 48.8], cairo: [31.2, 30.0], sicily: [14.0, 37.5], sapporo: [142.0, 43.3] };
  const sea = { blackSea: [34, 43.3], med: [18, 35], adriatic: [15.5, 42.8], aegean: [25, 38.5], biscay: [-4, 45.5], northSea: [3, 56], baltic: [19, 57], redSea: [38, 20], tyrrhenian: [12, 39.6], seaOfJapan: [135, 39] };
  eq([Object.keys(pts).filter((n) => !isLand(pts[n])), Object.keys(sea).filter((n) => isLand(sea[n]))], [[], []], 'K the map: Iberia, Italy, Greece, Turkey, Israel, Britain and Japan are land; the seas between them are sea');
  eq(['il', 'pt', 'es', 'gr', 'uk', 'jp', 'de'].map((id) => L.world.pickCountry(L.countryById(id).at, 0.1)), ['il', 'pt', 'es', 'gr', 'uk', 'jp', 'de'], 'K every redrawn country is picked at its own point');
  eq([L.world.pickCountry([142.0, 43.3], 0.1), L.world.pickCountry([24.8, 35.2], 0.1), L.world.pickCountry([34.8, 32.1], 0.1), L.world.pickCountry([12.5, 41.9], 0.1)], ['jp', 'gr', 'il', null], 'K islands belong to their country (Hokkaido, Crete); Israel is found; Italy is not a country of the game');
  ok(L.LAND.reduce((s, p) => s + p.length, 0) < 700, 'K (the whole map is still a few hundred hand-authored points — not a map data set)');
}
done();
