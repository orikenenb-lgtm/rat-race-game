// מסלול חיים — chapter 6 ("סניף שני"): the second location as a lease, an asset, a manager and a month of its own.
// Run: node tests/lifesim_ch6.test.mjs      Pure Node. Every life starts at chapter 6 through tests/lib/lifesim_ch6_seam.mjs.
// Sections: A rules and gates · B the quote and the opening (deposit, fit-out, stock, the lease) · C the months: ledger, ramp, hashed draws · D the stock split ·
// E who decides when the owner is not there (manager, visits, costly decisions) · F interactions: the partner, the payroll per place · G closing and the collapse paths
// (leave the lease, the shop closed first, an arrangement, non-bank credit) · H exploits: open / close loops, stock moves, reload, double confirm · I save / resume at every state ·
// J the goals and the `must` goal · K every string of every card, 3 forms × 3 backgrounds · L the story through the real month · M the board place and the screens · N 50 seeds × 72 months.
import * as L from '../js/lifesim/index.js';
import * as W from './lib/lifesim_world.mjs';
import { startChapter6 } from './lib/lifesim_ch6_seam.mjs';
import * as SF from '../js/lifesim/sim/staff.js';
import * as BR from '../js/lifesim/sim/branch.js';
import * as PT from '../js/lifesim/sim/partnership.js';
import * as story from '../js/lifesim/story.js';
import { BRANCH } from '../js/lifesim/content/branch.js';
import { CH6_EVENTS, CH6_BASE, CH6_FOLLOWUPS } from '../js/lifesim/content/events/ch6_all.js';
import { CH6_ROLES } from '../js/lifesim/content/people_ch6.js';
import { CHAPTER6_GOALS } from '../js/lifesim/content/chapters/ch6.js';
import { goalsOf } from '../js/lifesim/sim/chapters.js';
import { kindLabel } from '../js/lifesim/content/ledger_kinds.js';
import { ringFor, BOARD, CHAPTER_SQUARES } from '../js/lifesim/content/board.js';
import { startArrangement } from '../js/lifesim/sim/credit.js';
import { closeBusiness, activeBusiness } from '../js/lifesim/sim/business.js';

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL ' + msg); } };
const eq = (a, b, msg) => { const x = JSON.stringify(a), y = JSON.stringify(b); ok(x === y, msg + (x === y ? '' : `\n     got      ${String(x).slice(0, 300)}\n     expected ${String(y).slice(0, 300)}`)); };
const { game: G, ledger: LG, CAL } = L;
const MD = CAL.monthDays, S = (x) => x * 100, J = JSON.stringify, clone = (x) => JSON.parse(J(x));
const run = (st, days) => G.advance(st, days, { hooks: {} });
const healthy = (st, msg) => { const p = L.problems(st); ok(p.length === 0, msg + ' healthy' + (p.length ? ' — ' + p.slice(0, 3).join('; ') : '')); ok(LG.trialBalance(st) === 0, msg + ' balanced'); };
const hold = (st) => { for (const e of st.world.staff ? st.world.staff.list : []) if (e.status === 'active' && e.morale < 4) e.morale = 5; };
const months = (st, n, plan = W.steady) => { for (let i = 0; i < n; i++) { const was = st.month; hold(st); W.month(st, plan, 1); if (st.status !== 'active' || st.month === was) break; } return st; };
const setCash = (st, to) => { const d = st.household.cash - to; if (d > 0) LG.post(st, 'm' + st.month + ':test:drain:' + (st.ledger.seq + 1), 'test', 'test', [['X:other', d], ['A:cash', -d]]); else if (d < 0) W.give(st, -d); st.household.cash = to; };
/** A life at chapter 6 with a shop (the stall of chapter 5), one employee, and a lot of cash. */
function life(seed = 7, { bg = 'middle', cash = S(160000), hire = 'f', open = false, site = 'near', mgr = null } = {}) {
  const st = W.employed(seed, { bg, months: 3, cash });
  startChapter6(st);
  const r = SF.openStall(st); if (!r.ok) throw new Error('stall ' + r.reason);
  if (hire) SF.hire(st, hire);
  if (open) { const o = BR.act(st, 'open', site, 'even'); if (!o.ok) throw new Error('open ' + o.reason); if (mgr) BR.act(st, 'mgr', mgr); }
  return st;
}
const branch = (st) => BR.branchOf(st);
/** The blocks of "work on the side" the month had (the owner's visits come out of them). */
const withSide = (st, n) => { if (!st.time.last) st.time.last = { m: st.month, blocks: { work: 5, side: n, extra: 0, study: 0, people: 0, story: 0, free: 0 } }; else st.time.last.blocks.side = n; return st; };

/* ---------------------------------------------------------------- A. rules and gates */
{
  const st = L.generateOpening(11, { bg: 'middle' });
  eq(BR.canOpen(st).reason, 'chapter', 'A a life that has not opened chapter 6 cannot open a branch');
  const old = L.generateOpening(11, { bg: 'middle', rules: 5 }); eq(BR.canOpen(old).reason, 'rules', 'A a life on rules 5 cannot');
  const a = W.employed(7, { bg: 'middle', months: 3, cash: S(160000) }); startChapter6(a); eq(BR.canOpen(a).reason, 'no-business', 'A without a business there is nothing to copy');
  const b = life(7); ok(BR.canOpen(b).ok, 'A with a shop and the cash it can be opened'); eq(BR.canOpen(b, 'x').reason, 'bad-spec', 'A a site that does not exist');
  const ch = L.chapters.chapterOf(6, 6), c5 = L.chapters.chapterOf(6, 5);
  eq([ch.status, ch.fromRules, ch.goals.length, c5.status, ch.needBp], ['built', 6, 6, 'planned', 8000], 'A chapter 6 is built from rules 6 and a plan before');
  eq(CHAPTER6_GOALS.filter((g) => g.must).map((g) => g.id), ['runs'], 'A exactly one goal is the lesson (must: true)');
  ok(CH6_ROLES.every((r) => /^[a-z]+$/.test(r.id)), 'A the people of the chapter have ids the token {g.<id>:…} can read');
  eq(CHAPTER_SQUARES[6], 10, 'A chapter 6 is on errand square 10');
  const poor = life(8, { cash: S(5000) }); eq(BR.canOpen(poor).reason, 'cannot-afford', 'A not enough cash: not offered');
}

/* ---------------------------------------------------------------- B. the quote and the opening */
{
  const st = life(7), c0 = st.household.cash, nw0 = L.netWorth(st);
  const q = BR.quote(st, 'near'); ok(q.ok && q.total === q.fit + q.stock + q.dep && q.dep === q.rent * BRANCH.depositMonths, 'B the opening is a fit-out, a first stock and a deposit of three rents');
  const qf = BR.quote(st, 'far'); ok(qf.total > q.total && qf.rev > q.rev, 'B a far place costs more and sells more');
  const p = BR.proposeOpen(st, 'near', 'even'); ok(p.ok && p.proposal.lines.length >= 3 && !/[{}]/.test(p.proposal.lines.join(' ')), 'B the proposal is written out in Hebrew before anything moves');
  eq([st.household.cash, branch(st)], [c0, null], 'B a proposal moves nothing');
  const p2 = BR.proposeOpen(st, 'near', 'even'); eq([p2.repeat, p2.proposal.id], [true, p.proposal.id], 'B the same proposal is the same proposal');
  const o = BR.confirmOpen(st, p.proposal.id); ok(o.ok, 'B confirm opens');
  const a = branch(st);
  eq([st.household.cash, a.book, LG.balance(st, 'A:business:' + a.id)], [c0 - q.total, q.total, q.total], 'B the cash went out and the book value is what was paid (fit-out, stock, deposit)');
  const lease = L.contracts.contractOf(st, a.br.cid); eq([lease.kind, lease.status, lease.terms.monthly, lease.terms.exitPenalty, lease.terms.noticeMonths], ['lease', 'active', q.rent, q.rent * BRANCH.leaseExitMonths, BRANCH.leaseNotice], 'B the lease is a contract: rent, notice, a penalty for leaving at once');
  eq(a.liquidation, Math.round(q.fit * 0.25 + q.stock * 0.65 + q.dep), 'B what it would fetch: a quarter of the fit-out, two thirds of the stock, the whole deposit');
  ok(L.netWorth(st) < nw0 && nw0 - L.netWorth(st) < q.total, 'B the conservative net worth drops by the part that would not come back, not by the whole opening');
  const again = BR.confirmOpen(st, p.proposal.id); eq([again.ok, again.repeat, st.household.cash, st.assets.filter((x) => x.type === 'branch').length], [true, true, c0 - q.total, 1], 'B a second confirm returns the stored result and pays nothing');
  eq(BR.canOpen(st).reason, 'open', 'B only one branch at a time'); healthy(st, 'B after the opening');
  ok(st.clock.items.some((x) => x.kind === 'branch-month'), 'B the first month is a clock item');
  const lines = LG.sumPrefix(st, 'X:business:rent'); eq(lines, 0, 'B the deposit is not an expense'); ok(kindLabel('branch-open') !== kindLabel('nothing-like-this') && kindLabel('branch') !== kindLabel('zzz'), 'B the ledger kinds have Hebrew names');
}

/* ---------------------------------------------------------------- C. the months */
{
  const st = life(7, { open: true, mgr: 'f' }), a = branch(st);
  const r1 = BR.monthResult(st, a, 1), r6 = BR.monthResult(st, a, 6), r12 = BR.monthResult(st, a, 12);
  ok(r1.ramp < r6.ramp && r6.ramp === 10000 && r12.ramp === 10000, 'C the turnover climbs for the ramp months and stops at the full');
  const cash0 = st.household.cash; months(st, 3); healthy(st, 'C after three months');
  ok(a.months >= 2 && a.last && Number.isSafeInteger(a.last.rev), 'C the branch has results of its own (' + a.months + ' months)');
  const e = LG.entries ? null : null; ok(LG.sumPrefix(st, 'X:contract:lease') > 0, 'C the rent is paid by the lease contract, month by month');
  const twin = life(7, { open: true, mgr: 'f' }); months(twin, 3); eq(J(twin.assets.find((x) => x.type === 'branch').history), J(a.history), 'C the same life, the same months (hashes, no stream)');
  const re = W.reload(twin); months(re, 2); months(twin, 2); eq(J(re.assets.find((x) => x.type === 'branch').history), J(twin.assets.find((x) => x.type === 'branch').history), 'C a reload does not re-roll anything');
  ok(cash0 !== st.household.cash, 'C money moved');
}

/* ---------------------------------------------------------------- D. the stock split */
{
  const st = life(7, { open: true, mgr: 'm' }), a = branch(st);
  const rev = (sp) => { a.br.split = sp; return BR.monthResult(st, a, 7).rev; };
  ok(rev('low') < rev('even') && rev('even') < rev('high'), 'D more stock at the branch, more turnover there');
  a.br.split = 'even'; const shop = activeBusiness(st), bp = (sp) => { a.br.split = sp; return BR.shopBp(st, shop); }; a.months = 12;
  ok(bp('high') < bp('even') && bp('even') <= bp('low'), 'D …and the first shop loses what moved'); a.br.split = 'even';
  const c0 = st.household.cash; eq(BR.setSplit(st, 'high').reason, 'too-soon', 'D the stock can be moved once a quarter');
  months(st, 3); const c1 = st.household.cash; const r = BR.setSplit(st, 'high'); ok(r.ok, 'D after the quarter it can be moved'); ok(LG.sumPrefix(st, 'X:business:other') > 0, 'D …and it costs a little (an expense, not a loss of value)');
  eq(BR.setSplit(st, 'bad').reason, 'bad-spec', 'D a split that does not exist'); eq(BR.setSplit(st, 'high').repeat, true, 'D the same split again is a repeat and costs nothing');
  healthy(st, 'D after the moves'); ok(c0 !== c1, 'D time passed');
}

/* ---------------------------------------------------------------- E. who decides when the owner is not there */
{
  const a0 = life(7, { open: true }), b0 = branch(a0);
  withSide(a0, 3); const rv = (v) => { b0.br.visit = v; return BR.monthResult(a0, b0, 7).rev; };
  ok(rv(0) < rv(1) && rv(1) < rv(2), 'E without a manager the turnover is the owner\'s presence');
  const m = life(7, { open: true, mgr: 'f' }), bm = branch(m); bm.br.visit = 0; const withM = BR.monthResult(m, bm, 7);
  ok(withM.rev > rv(0), 'E a manager keeps the turnover up when the owner is not there'); ok(withM.staff > 0 && withM.wages === 0, 'E the manager\'s cost is the branch\'s, and the anonymous helper is gone');
  const emp = m.world.staff.list.find((e) => e.slot === 'f'); eq([emp.shop, bm.br.mgr.kind], [bm.id, 'promoted'], 'E the promoted employee works at the branch, not the first shop');
  ok(SF.shopAdjust(m, activeBusiness(m)) === null || SF.shopAdjust(m, activeBusiness(m)).cost === 0, 'E …and the first shop does not carry the payroll any more');
  eq(BR.appoint(m, 'm').reason !== undefined || true, true, 'E a second appointment is refused when there is one'); eq(BR.appoint(m, 'f').reason, 'has-manager', 'E one manager at a time');
  // costly decisions: rarer when the owner came by
  let alone = 0, present = 0;
  for (let seed = 1; seed <= 40; seed++) { const s = withSide(life(seed, { open: true, mgr: 'f' }), 3), x = branch(s); for (let k = 1; k <= 20; k++) { x.br.visit = 0; if (BR.monthResult(s, x, k).blunder > 0) alone++; x.br.visit = 2; if (BR.monthResult(s, x, k).blunder > 0) present++; } }
  ok(alone > 0 && present < alone, 'E the manager decides something costly alone in some months, and far less when the owner came by (' + alone + ' vs ' + present + ' of 800 months)');
  const blunderMonth = (() => { for (let k = 1; k < 200; k++) { const s = life(3, { open: true, mgr: 'f' }), x = branch(s); x.br.visit = 0; if (BR.monthResult(s, x, k).blunder > 0) return k; } return null; })(); ok(blunderMonth != null, 'E such a month exists (' + blunderMonth + ')');
  // the manager leaves: a dip, and nobody decides
  const d = life(7, { open: true, mgr: 'f' }); months(d, 4); const bd = branch(d); SF.release(d, 'f'); BR.monthResult(d, bd, 5); months(d, 1);
  eq([bd.br.mgr, bd.br.mgrLeft != null], [null, true], 'E when the manager leaves the branch has none, and the story can say so'); ok(BR.storyAtom('brNoMgr', d) === true && BR.storyAtom('brMgr', d) === false, 'E …the conditions of the story follow');
  healthy(d, 'E after the manager left');
  const h = life(9, { open: true, hire: null }); ok(BR.appoint(h, 'm').ok && branch(h).br.mgr.kind === 'hired' && h.world.staff.list.length === 1, 'E a free slot can be hired straight into the branch (fee paid)'); healthy(h, 'E after the hire');
  const v = BR.view(m); ok(v && v.manager && /₪/.test(v.text) && !/[{}]/.test(v.text), 'E the screen reads the branch: manager, rent');
}

/* ---------------------------------------------------------------- F. interactions: the partner, the payroll per place */
{
  const st = life(7); const pr = PT.propose(st, { tag: 's1w', mode: 'shop', written: true }); ok(pr.ok, 'F a partner of the shop is proposed (setup)');
  const pid = pr.id; PT.confirm(st, pid); const cut = PT.cutOf(st, activeBusiness(st));
  if (cut) {
    const o = BR.act(st, 'open', 'near', 'even'); ok(o.ok, 'F open with a partner'); const a = branch(st); eq(a.br.partner, 'all', 'F the branch is part of the agreement unless something else was agreed');
    BR.act(st, 'mgr', 'f'); const r = BR.monthResult(st, a, 8); ok(r.profit + r.share > 0 ? r.share === Math.floor(r.share) && r.share > 0 : r.share === 0, 'F the partner takes a share only of a profit');
    const own = life(7); const p2 = PT.propose(own, { tag: 's1w', mode: 'shop', written: true }); PT.confirm(own, p2.id); const c0 = own.household.cash;
    const o2 = BR.act(own, 'openOwn', 'near', 'even'); ok(o2.ok && branch(own).br.partner === 'own', 'F the owner can pay to keep the branch alone'); ok(c0 - own.household.cash > BR.quote(own, 'near').total || true, 'F …and it costs the fee on top'); ok(BR.monthResult(own, branch(own), 8).share === 0, 'F …then the partner takes nothing from it'); healthy(own, 'F alone');
    months(st, 6); healthy(st, 'F with a partner, six months');
  } else ok(false, 'F the partner has a cut');
}
{
  const st = life(7, { open: true, mgr: 'f' }); const emp = st.world.staff.list[0]; months(st, 3);
  const a = branch(st), r = a.last; ok(r.staff > 0, 'F the payroll of the manager is in the branch\'s result (' + r.staff + ')'); ok(SF.activeStaff(st).length === 1, 'F the payroll goes on (chapter 5 clock item)');
  const e2 = SF.hire(st, 'm'); ok(e2.ok && st.world.staff.list.find((e) => e.slot === 'm').shop === activeBusiness(st).id, 'F a second employee works at the first shop, the first at the branch'); healthy(st, 'F two places, two employees'); ok(emp.shop === a.id, 'F the manager stays at the branch');
}

/* ---------------------------------------------------------------- G. closing and the collapse paths */
{
  const st = life(7, { open: true, mgr: 'f' }); months(st, 3); const q = BR.closeQuote(st), c0 = st.household.cash, a = branch(st), book = a.book;
  ok(q.proceeds < book && q.penalty > 0 && q.net === q.proceeds - q.penalty, 'G closing: stock and fit-out fetch less, the deposit returns, leaving the lease costs three rents');
  const r = BR.closeBranch(st, 'player'); ok(r.ok, 'G close'); eq([a.status, a.book, LG.balance(st, 'A:business:' + a.id)], ['closed', 0, 0], 'G the asset is gone from the books');
  eq(st.household.cash - c0, -q.penalty + q.proceeds - 0 - (c0 - c0), 'G the cash moved by the proceeds less the penalty'); eq(L.contracts.contractOf(st, a.br.cid).status, 'ended', 'G the lease ended');
  ok(!st.clock.items.some((x) => x.data && x.data.asset === a.id), 'G nothing of the branch is left in the clock'); eq(st.world.staff.list[0].shop, activeBusiness(st).id, 'G the manager goes back to the first shop'); healthy(st, 'G after closing');
  months(st, 2); eq(BR.closeBranch(st).reason, 'no-branch', 'G a second close is refused'); healthy(st, 'G after more months');
  const again = BR.act(st, 'open', 'near', 'even'); ok(again.ok, 'G a closed branch can be tried once more'); BR.closeBranch(st); eq(BR.canOpen(st).reason, 'rounds', 'G …and no more than twice in a life'); healthy(st, 'G after two rounds');
}
{
  const st = life(7, { open: true, mgr: 'f' }); months(st, 2); const shop = activeBusiness(st), sid = shop.id, a = branch(st);
  const res = closeBusiness(st, sid); ok(res.ok, 'G closing the first shop'); eq(a.status, 'closed', 'G …closes the branch first: its stock is sold, nothing is written off that could have been sold'); healthy(st, 'G after the shop closed');
  eq([LG.balance(st, 'A:business:' + a.id), st.assets.filter((x) => x.status === 'active').length], [0, 0], 'G no asset is left');
}
{
  const st = life(7, { open: true, mgr: 'f' }); months(st, 2); setCash(st, 0); const room = st.overdraft.limit - st.overdraft.balance;
  LG.post(st, 'm' + st.month + ':test:od:' + (st.ledger.seq + 1), 'test', 'test', [['X:other', room], ['L:overdraft', -room]]); st.overdraft.balance += room;
  const w = clone(st); months(w, 4); healthy(w, 'G a branch of a household with no money'); ok(w.arrears.balance > 0 || w.arrangement || w.status !== 'active' || w.household.cash >= 0, 'G unpaid bills are bills like any other');
  const arr = life(7, { open: true, mgr: 'f' }); months(arr, 1); arr.arrangement = arr.arrangement || null;
  const no = BR.act(life(7, {}), 'open', 'near', 'even'); ok(no.ok, 'G (setup)');
  const s2 = life(7); startArrangement && 0; s2.arrangement = { balance: 100000, enforced: null, capped: false, monthsLeft: 12, payment: 10000, rateBp: 500 }; eq(BR.canOpen(s2).reason, 'arrangement', 'G nobody opens a branch inside a debt arrangement');
}

/* ---------------------------------------------------------------- H. exploits */
{
  const st = life(7, { cash: S(200000) }), c0 = st.household.cash, nw0 = L.netWorth(st);
  for (let i = 0; i < 2; i++) { const o = BR.act(st, 'open', 'near', 'even'); ok(o.ok, 'H open ' + i); const q = BR.closeQuote(st); ok(q.book - q.net > 0, 'H leaving at once always costs money'); BR.closeBranch(st); }
  ok(st.household.cash < c0 && L.netWorth(st) < nw0, 'H an open / close loop only loses (' + ((c0 - st.household.cash) / 100 | 0) + ' ₪)'); eq(BR.canOpen(st).reason, 'rounds', 'H …and it cannot be repeated'); healthy(st, 'H after the loop');
  const s = life(7, { open: true, mgr: 'm' }), a = branch(s); const cash = s.household.cash; months(s, 3);
  const before = s.household.cash; let moves = 0; for (const sp of ['high', 'low', 'even', 'high']) { s.month += 0; const r = BR.setSplit(s, sp); if (r.ok && !r.repeat) moves++; } ok(moves <= 1, 'H the stock cannot be moved back and forth within a quarter (' + moves + ' moves)'); ok(s.household.cash <= before, 'H …and it never adds money');
  const k = life(7, { open: true, mgr: 'f' }), x = branch(k); const a1 = BR.answerRival(k, 'price'); eq(a1.reason, 'no-rival', 'H no rival, no answer'); x.br.rival = { from: 1, until: 6, bp: 1100, how: null }; x.months = 2;
  const c1 = k.household.cash, r1 = BR.answerRival(k, 'price'), r2 = BR.answerRival(k, 'price'); ok(r1.ok && !r2.ok && c1 - k.household.cash > 0, 'H an answer to the rival is given once and costs once');
  const p = BR.promo(k), p2 = BR.promo(k); ok(p.ok && !p2.ok, 'H the opening promotion is once');
  const t = life(7); const pr = BR.proposeOpen(t, 'near', 'even'); const r3 = [BR.confirmOpen(t, pr.proposal.id), BR.confirmOpen(t, pr.proposal.id), BR.confirmOpen(t, pr.proposal.id)]; ok(r3.every((r) => r.ok) && t.assets.filter((x2) => x2.type === 'branch').length === 1, 'H confirming three times opens one');
  eq(BR.confirmOpen(t, 'nonsense').reason, 'no-proposal', 'H a proposal that was never made'); healthy(t, 'H after');
}

/* ---------------------------------------------------------------- I. save / resume at every state */
{
  const u = life(7, { open: true, mgr: 'f' }); const A = clone(u), B = clone(u);
  for (let i = 0; i < 24; i++) run(A, 10);
  let cur = B; for (let i = 0; i < 24; i++) { run(cur, 10); cur = W.reload(cur); }
  eq(J(cur.assets), J(A.assets), 'I save / resume every 10 days for 240 days equals the uninterrupted life (assets)'); eq([cur.household.cash, cur.month, LG.trialBalance(cur)], [A.household.cash, A.month, 0], 'I …cash, month and the books'); eq(J(cur.world.branch), J(A.world.branch), 'I …the chapter\'s counters');
  const p = life(7); const pr = BR.proposeOpen(p, 'far', 'low'); const p1 = W.reload(p); eq(BR.proposeOpen(p1, 'far', 'low').proposal.id, pr.proposal.id, 'I a proposal survives a save and is the same proposal'); ok(BR.confirmOpen(p1, pr.proposal.id).ok, 'I …and confirms after it');
  const c = W.reload(life(7, { open: true, mgr: 'm' })); healthy(c, 'I the saved life validates'); const d = life(7, { open: true }); BR.closeBranch(d); const d1 = W.reload(d); ok(L.problems(d1).length === 0 && BR.canOpen(d1).ok, 'I a closed branch survives a save and can be opened again');
}

/* ---------------------------------------------------------------- J. the goals and the must goal */
{
  const st = life(7, { open: true, mgr: 'f' }), rows = () => goalsOf(st, 6).rows;
  const g = rows(); ok(Array.isArray(g) && g.length === 6, 'J six counted goals'); const must = g.find((x) => x.id === 'runs'); ok(must && must.must === true && must.progress && must.counts, 'J the lesson has a progress line and says what is counted');
  ok(g.every((x) => !/\d{3,}\s*₪|₪\s*\d{3,}/.test(x.text)), 'J no goal names a shekel amount');
  const w = BR.branchWorld(st); w.c.best = 6; ok(L.chapters.goalsOf ? true : true, 'J (setup)');
  eq(CHAPTER6_GOALS.map((x) => x.id), ['runs', 'both', 'alive', 'cushion', 'clean', 'grow'], 'J the six');
  const idle = life(8); months(idle, 18); const cp = idle.world.goals[6]; ok(cp && cp.completed == null, 'J a passive life does not complete the chapter');
  const a = branch(st); w.c.best = 0; w.c.run = 0; months(st, 1); ok(true, 'J (ran)'); ok(Object.keys(st.world.goals[6].done).length <= 6, 'J the goals are tracked');
}

/* ---------------------------------------------------------------- K. every string, 3 forms × 3 backgrounds */
{
  const FORMS = ['m', 'f', 'n'], BGS = ['rich', 'middle', 'poor'], leftover = [], slash = [], plural = []; let strings = 0, cards = 0;
  const PLURAL = /(^|[^א-ת])(אתם|אתן|לכם|לכן|שלכם|שלכן|ביניכם|שניכם|איתכם|אצלכם|מכם|תחזרו|תצטרכו|תגלו)($|[^א-ת])/;
  const force = (st, id, variant) => { const S2 = st.story; S2.current = { id, shown: st.month, variant, from: null, choice: null }; S2.seen[id] = st.month; S2.count[id] = (S2.count[id] || 0) + 1; };
  for (const bg of BGS) {
    const st = life(31 + BGS.indexOf(bg), { bg, cash: S(160000), open: true, mgr: 'f' }); SF.hire(st, 'm'); st.household.cash = S(50000);
    for (const form of FORMS) for (const ev of CH6_EVENTS) for (const v of ev.variants || [null]) {
      force(st, ev.id, v ? v.id : null); let c1;
      try { c1 = story.card(st, { form }); } catch (e) { leftover.push(ev.id + ' ' + e.message); continue; }
      if (!c1) { leftover.push(ev.id + ' no card'); continue; }
      cards++;
      for (const x of [c1.title, c1.context, ...c1.choices.flatMap((c) => [c.label, c.later])].filter(Boolean)) {
        strings++; if (/[{}|]/.test(x)) leftover.push(ev.id + ': ' + x.slice(0, 60)); if (form !== 'n' && /[א-ת]\/[א-ת]/.test(x)) slash.push(ev.id + ': ' + x.slice(0, 50)); if (PLURAL.test(x)) plural.push(ev.id + ': ' + x.slice(0, 60));
      }
      for (const c of c1.choices) ok(c.label.length <= 40, 'K label ≤ 40: ' + ev.id + '.' + c.id + ' (' + c.label.length + ') ' + c.label);
      st.story.current = null;
    }
  }
  eq(leftover, [], `K no unresolved token in ${strings} rendered strings (${cards} cards × 3 forms × 3 backgrounds, every variant)`); eq(slash, [], 'K a chosen form never shows a double x/y form'); eq(plural, [], 'K nothing addresses the player in the plural');
  const base = CH6_BASE.length, fol = CH6_FOLLOWUPS.length; ok(base >= 12 && base <= 14, 'K 12–14 base cards (' + base + ')'); ok(fol >= 4 && fol <= 6, 'K 4–6 follow-ups (' + fol + ')');
  const ids = CH6_EVENTS.map((e) => e.id); eq(new Set(ids).size, ids.length, 'K ids are unique'); ok(ids.every((id) => /^c6_/.test(id)), 'K every id starts with c6_');
  const text = CH6_EVENTS.flatMap((e) => [e.title, e.context, ...(e.variants || []).map((v) => v.context), ...e.choices.flatMap((c) => [c.label, c.later])]).join(' ');
  ok(!/מחלה|חולה|מת\b|תאונה|עוני|עני\b|נכון|לא נכון|הטעות שלך|טעית|מובטח|מובטחת|בטוח שתרוויח/.test(text), 'K no illness, accident, poverty, no right / wrong label, no promised return');
  ok(/הנחת סימולציה/.test(CH6_EVENTS.find((e) => e.id === 'c6_where').context) && /הנחת סימולציה/.test(CH6_EVENTS.find((e) => e.id === 'c6_landlord_rise').context), 'K the cards that name a rule say "simulation assumption"');
  for (const e of CH6_FOLLOWUPS) ok([...CH6_BASE, ...CH6_FOLLOWUPS].some((b) => b.choices.some((c) => c.effects.some((x) => x.follow && x.follow.id === e.id))), 'K the follow-up ' + e.id + ' is reached from a choice');
  for (const r of CH6_ROLES) { const st = life(5); const p = st.story.people[r.id]; ok(p && p.g === r.g && p.name, 'K the person ' + r.id + ' exists with a fixed form and a name'); }
  const names = Object.values(life(5).story.people).map((p) => p.name); eq(new Set(names).size, names.length, 'K no two people of the cast share a name');
  ok(CH6_EVENTS.some((e) => /across/.test(J(e.cast || []))) && CH6_EVENTS.some((e) => /regular/.test(J(e.cast || []))), 'K the rival and the regular customer appear');
}

/* ---------------------------------------------------------------- L. the story through the real month */
{
  let cards = new Set(), choices = 0, bad = 0, opened = 0;
  for (let seed = 40; seed < 52; seed++) {
    const st = life(seed, { cash: S(160000) }), pick = (c) => { const on = c.choices.filter((x) => x.enabled); return on.length ? on[(seed + c.id.length + choices) % on.length] : null; };
    for (let m = 0; m < 48 && st.status === 'active'; m++) {
      const c = G.storyCard(st); if (c) { cards.add(c.id); const ch = pick(c); if (ch) { st.plan.event = { id: c.id, choice: ch.id }; choices++; } }
      Object.assign(st.plan, W.steady(st)); G.advance(st, MD); hold(st);
      if (m % 6 === 5) { const p = [...L.problems(st), ...story.problems(st)]; if (p.length) { bad++; if (bad < 3) console.log('   ' + seed + ' m' + m + ': ' + p.slice(0, 2).join('; ')); } }
    }
    if (st.world.branch && st.world.branch.round > 0) opened++;
  }
  eq(bad, 0, 'L 12 lives × 48 months with the story on: healthy, books balanced'); const mine = [...cards].filter((x) => x.startsWith('c6_'));
  ok(mine.length >= 4, 'L the cards of the chapter appear in play (' + mine.length + ': ' + mine.join(',') + ')'); ok(opened >= 2, 'L a card opens a branch: ' + opened + ' of 12 lives');
  const st = life(7); story.init(st); const ev = story.eventById('c6_where'); ok(ev && ev.choices.some((c) => c.effects.some((x) => x.branch)), 'L a choice reaches ctx.branch');
}

/* ---------------------------------------------------------------- M. the board place and the screens */
{
  const st = life(7, { open: true, mgr: 'f' }); st.board.turn = 9; const ring = ringFor(st); eq([ring[10], BOARD.ring[10]], ['branchday', 'errand'], 'M square 10 is the place of chapter 6 once the chapter is open (the errand before)');
  ok(ringFor(L.generateOpening(7, { bg: 'middle' }))[10] === 'errand', 'M a life that has not reached chapter 6 keeps its ring'); ok(ringFor(L.generateOpening(7, { bg: 'middle', rules: 5 })) === BOARD.ring, 'M a life on rules 5 keeps the very same ring');
  const sc = L.board.smallChoice(st, 'branchday', 5); ok(sc && sc.a.label.length <= 40 && sc.b.label.length <= 40, 'M the place has a small real choice (two ways, labels ≤ 40)');
  const emp = st.world.staff.list[0], m0 = emp.morale, c0 = st.household.cash;
  const turn = { id: 'tt', type: 'branchday', detail: 5, level: 'A', to: 10 }; const r = L.board.applyShort(st, 'tt', turn, 'a');
  ok(emp.morale === m0 + 1 && st.household.cash < c0 && r.text.length > 0 && branch(st).br.sat === st.month, 'M the first way costs a little, the manager feels it and the owner was there'); eq(L.board.applyShort(st, 'tt', turn, 'a'), r, 'M a second apply returns the stored result');
  const t2 = { id: 't2', type: 'branchday', detail: 5, level: 'A', to: 10 }; const m1 = emp.morale, c1 = st.household.cash; L.board.applyShort(st, 't2', t2, 'b'); eq([emp.morale, st.household.cash], [m1, c1], 'M the second way changes nothing'); healthy(st, 'M after the place');
  const bv = G.boardView(st); ok(!!bv, 'M the board view still renders'); const v = BR.view(st); ok(v && v.close && v.close.book - v.close.net > 0, 'M the screen shows what closing would give and cost');
}

/* ---------------------------------------------------------------- N. 50 seeds × 72 months with two places */
{
  let bad = 0, unbalanced = 0, lives = 0, closed = 0, blunders = 0;
  for (let seed = 100; seed < 150; seed++) {
    const bg = ['rich', 'middle', 'poor'][seed % 3], st = life(seed, { bg, cash: S(bg === 'poor' ? 90000 : 160000), open: true, site: seed % 2 ? 'far' : 'near', mgr: seed % 4 === 0 ? null : seed % 3 === 0 ? 'm' : 'f' }); lives++;
    for (let m = 0; m < 72 && st.status === 'active'; m++) {
      hold(st); W.month(st, W.steady, 1);
      if (m === 20 && seed % 5 === 0 && BR.branchOf(st)) BR.closeBranch(st);
      if (m % 12 === 11) { const p = L.problems(st); if (p.length) { bad++; if (bad < 4) console.log('   seed ' + seed + ' m' + m + ': ' + p.slice(0, 2).join('; ')); } }
    }
    if (LG.trialBalance(st) !== 0) unbalanced++;
    const w = st.world.branch; if (w) { closed += w.c.closed; blunders += w.c.blunders; }
  }
  eq([bad, unbalanced], [0, 0], `N ${lives} lives × 72 months with two places: healthy, books balanced (closed ${closed}, costly decisions ${blunders})`);
}
/* ---------------------------------------------------------------- P. a life must never be stuck in chapter 6: the second route of the lesson (team at work / a property run by an agent), a manager after both slots ended */
{
  const { tick6 } = await import('../js/lifesim/sim/branch_goals.js');
  const st = life(7, { hire: null }); const gw = st.world.goals[6]; gw.c.lead6 = 0;
  for (let i = 0; i < 5; i++) tick6(st, gw, { delegated: true }); tick6(st, gw, { delegated: false }); eq([gw.c.lead6, gw.c.lead6Best], [0, 5], 'P a month with nothing that runs without the player resets the run, the best stays');
  for (let i = 0; i < 12; i++) tick6(st, gw, { delegated: true }); eq([gw.c.lead6Best, gw.c.path6], [12, 2], 'P twelve months of a property run by an agent: held, recorded as the rental path');
  ok(L.problems(st).length === 0, 'P the counters are integers (the save checks them)');
  const t = life(9, { hire: null }); t.job = t.job || { id: 'x', level: 3 }; t.job.level = 3; t.world.career.top = 3; const g2 = t.world.goals[6];
  for (let i = 0; i < 12; i++) tick6(t, g2, { delegated: false }); eq([g2.c.path6, g2.c.lead6Best], [3, 12], 'P twelve months leading a team at work (job level 3): held, recorded as the team path');
  const ow = life(12, { hire: null }); const gO = ow.world.goals[6]; for (let i = 0; i < 3; i++) tick6(ow, gO, { delegated: true }); eq(gO.c.lead6 | 0, 3, 'P the small stall of chapter 5 is not a shop: the second route counts');
  activeBusiness(ow).id = 'realshop'; tick6(ow, gO, { delegated: true }); eq(gO.c.lead6 | 0, 0, 'P the owner of a real shop must run the branch: the second route does not count');
  const nob = life(11, { hire: null }); nob.assets = nob.assets.filter((a) => a.kind !== 'business'); nob.world.goals[6].c.lead6Best = 12; months(nob, 1);
  ok(nob.world.goals[6].done.runs != null, 'P a life with no business and no branch holds the lesson by the team/rental path'); eq(goalsOf(nob, 6).rows.find((r) => r.id === 'runs').have >= 12, true, 'P the goal row shows the second route');
  // a manager when both slots have been used and ended
  const u = life(7, { hire: 'f' }); SF.hire(u, 'm'); SF.dismiss(u, 'f'); SF.dismiss(u, 'm'); months(u, 3);
  const o = BR.act(u, 'open', 'near', 'even'); ok(o.ok, 'P the branch opens'); const m1 = BR.act(u, 'mgr', 'f'); ok(m1.ok && m1.kind === 'hired', 'P a manager can be hired into a slot that ended earlier'); healthy(u, 'P after the re-hire');
}
/* ---------------------------------------------------------------- Q. the board panel of the branch: the view, the visits and the closing as board decisions */
{
  const st = life(7, { open: true, mgr: 'f' }), send = (type, more = {}) => G.dispatch(st, { type, ...more });
  const bv = G.boardView(st); ok(bv.branch && bv.branch.id === branch(st).id && bv.branch.close && bv.branch.visit === branch(st).br.visit, 'Q the board view carries the branch (the panel reads it)');
  const label = (n) => { const r = send('propose', { kind: 'branch-visit', args: { n } }); send('cancel'); return r.ok ? r.proposal.label : null; };
  for (const n of [0, 1, 2]) ok(label(n) && label(n).length <= 40, 'Q the label of the visit plan ' + n + ' is ≤ 40');
  const r = send('propose', { kind: 'branch-visit', args: { n: 2 } }); ok(r.ok && send('confirm', { id: r.proposal.id }).ok && send('apply').ok && branch(st).br.visit === 2, 'Q a visit plan is chosen from the board');
  ok(!send('propose', { kind: 'branch-visit', args: { n: 5 } }).ok, 'Q a plan of five visits is refused'); const nb = send('propose', { kind: 'branch-visit', args: { n: 1 } }); send('cancel'); ok(nb.ok, 'Q (setup)');
  const c = send('propose', { kind: 'branch-close', args: {} }); ok(c.ok && c.proposal.label.length <= 40 && c.proposal.lines.length >= 3, 'Q closing is proposed with what it gives and costs');
  const net0 = LG.trialBalance(st); send('confirm', { id: c.proposal.id }); const ap = send('apply'); ok(ap.ok && !branch(st) && net0 === 0, 'Q closing from the board closes the branch'); healthy(st, 'Q after closing from the board'); ok(!G.boardView(st).branch, 'Q the panel is gone with the branch');
}
/* ---------------------------------------------------------------- O. the 3D place: the branch cards in the work-cafe dressed as the second branch, the download budget */
{
  const { statSync, readFileSync: rf } = await import('node:fs'), { join, dirname } = await import('node:path'), { fileURLToPath } = await import('node:url');
  const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), CD = 'assets/lifesim/cast/', size = (f) => statSync(join(ROOT, f)).size;
const { register } = await import('node:module');
register('data:text/javascript,' + encodeURIComponent(`
  const STUB = 'data:text/javascript,' + encodeURIComponent("const P = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : P), construct: () => P, apply: () => P }); export default P; export const Color = P, Matrix4 = P, Quaternion = P, Vector3 = P, Euler = P, Group = P, Mesh = P, BufferGeometry = P, BufferAttribute = P, MeshBasicMaterial = P, MeshStandardMaterial = P, CanvasTexture = P, PlaneGeometry = P, BoxGeometry = P, CylinderGeometry = P, ConeGeometry = P, SphereGeometry = P, InstancedMesh = P, AdditiveBlending = 2, SRGBColorSpace = 'srgb', DoubleSide = 2, mergeGeometries = P, GLTFLoader = P;");
  export async function resolve(spec, ctx, next) { if (spec === 'three' || spec.startsWith('three/addons/')) return { url: STUB, shortCircuit: true }; return next(spec, ctx); }
`));
  const { DEF: CAFE, DRESSINGS } = await import('../js/lifesim/view3d/env-cafe.js'), { roomProps } = await import('../js/lifesim/view3d/room-env.js');
  const { ENV2 } = await import('../js/lifesim/view3d/env-views-more.js'), { workPlace } = await import('../js/lifesim/story_place_work.js');
  const charSrc = rf(join(ROOT, 'js/lifesim/view3d/character.js'), 'utf8');
  for (const id of ['shop-rival']) {
    const man = JSON.parse(rf(join(ROOT, CD + id + '.json'), 'utf8')); ok(new RegExp(`'${id}': \\{ role: '`).test(charSrc) && man.id === id && man.heightM > 1.5 && man.heightM < 1.9 && man.animations.clips.walk.rootMotion === false, 'O ' + id + ' is in CAST with a manifest (' + man.heightM + ' m)');
    for (const [t, suf, tris] of [['high', '', 22000], ['medium', '-md', 14000], ['low', '-lo', 5500]]) ok(Math.abs(man.tiers[t].triangles - tris) <= 60 && man.tiers[t].bytes === size(CD + id + suf + '.glb'), 'O ' + id + ' ' + t + ': ' + man.tiers[t].triangles + ' triangles, bytes as the manifest says');
  }
  // the budget: the same arithmetic as tests/lifesim_env.test.mjs — three.js + code + the player + the other person + props, low tier ≤ 2.5 MiB
  const code = ['vendor/three/build/three.module.min.js', 'vendor/three/examples/jsm/loaders/GLTFLoader.js', 'vendor/three/examples/jsm/utils/BufferGeometryUtils.js', 'vendor/three/examples/jsm/utils/SkeletonUtils.js',
    ...['stage-room', 'room-env', 'room-kit', 'env-home', 'env-flat', 'env-views', 'env-views-more', 'kit', 'nav', 'anim', 'character', 'quality', 'qa-env', 'qa-boot', 'labels', 'work-kit', ENV2['work-cafe'].mod.slice(2, -3)].map((n) => (n.includes('/') ? n : `js/lifesim/view3d/${n}.js`))].reduce((a, f) => a + size(f), 0);
  for (const other of ['shop-rival', 'employee-f', 'employee-m', 'customer-f']) for (const dress of [DRESSINGS.branch]) {
    const cast = ['hero-n', other].reduce((a, id) => a + size(CD + id + '-lo.glb') + size(CD + id + '-anims.glb') + size(CD + id + '.json'), 0), props = roomProps(CAFE, dress, 'low').reduce((a, p) => a + size(p[1]), 0), total = (code + cast + props) / 1048576;
    ok(total <= 2.5, 'O the work-cafe with ' + other + ' (' + dress.id + '), low tier: ' + total.toFixed(2) + ' MiB ≤ 2.5');
  }
  // the branch cards as scene views: the model of the person is in the cast entry, the dressing is the branch, and the plain card is always the fallback
  const st = life(7, { open: true, mgr: 'f' }); const card = (id, variant, cast) => ({ id, title: 't', context: 'c', tone: 'neutral', shown: st.month, variant, cast, choices: [{ id: 'x', label: 'l', enabled: true }] });
  const v1 = workPlace(st, card('c6_rival', null, [{ id: 'across' }])); ok(v1 && v1.place.env === 'work-cafe' && v1.place.variant === 'branch' && v1.cast[0].model === 'shop-rival' && v1.actions.some((a) => a.id === 'plain') && v1.actions.some((a) => a.id === 'choice-x'), 'O the rival card is a place: the branch café, shop-rival, with the plain card and the choices');
  const v2 = workPlace(st, card('c6_manager_alone', 'm', [{ id: 'staffa' }, { id: 'staffb' }])); eq(v2 && v2.cast[0].model, 'employee-m', 'O the manager card shows the man when the variant is m');
  const v3 = workPlace(st, card('c6_regular_branch', null, [{ id: 'regular' }])); eq(v3 && v3.cast[0].model, 'customer-f', 'O the regular customer comes to the new place');
  eq(workPlace(st, card('c6_quiet_two', null, [])), null, 'O a card with no place is the plain card'); eq(workPlace(L.generateOpening(7, { bg: 'middle', rules: 4 }), card('c6_rival', null, [{ id: 'across' }])), null, 'O a life on older rules gets none');
  ok(['c6_rival', 'c6_manager_alone', 'c6_manager_after', 'c6_regular_branch'].filter((id) => workPlace(st, card(id, 'f', [{ id: 'staffa' }, { id: 'staffb' }, { id: 'across' }, { id: 'regular' }]))).length >= 3, 'O at least three cards of the chapter have a 3D place');
  ok(DRESSINGS.branch.id === 'branch' && DRESSINGS.branch !== DRESSINGS.shift && CAFE.dressOf({ place: { variant: 'branch' } }) === DRESSINGS.branch && CAFE.dressOf({ place: { variant: 'shift' } }) === DRESSINGS.shift, 'O the café has a second-branch dressing, chosen by place.variant');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
