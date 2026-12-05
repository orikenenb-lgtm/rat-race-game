// מסלול חיים — chapter 5 ("עובדים"): employment as a contract, the payroll, the goals, the story, the board place.
// Run: node tests/lifesim_ch5.test.mjs      Pure Node. Chapter 4 is only a plan on this branch: every life starts at chapter 5 through the seam
// tests/lib/lifesim_ch5_seam.mjs (a fake built chapter 4 behind the table; the identity once the real chapter 4 is merged).
// Sections: A rules and gates · B the quote, the hire, the money (wage, employer percentage, fee) · C the months: ledger, hashed draws, absence ·
// D trial, notice, severance, the experienced employee leaves · E late wages: breach, penalty, resignation · F interactions: enforced
// arrangement, a bad shop month, non-bank credit, forced closing · G exploits: hire / fire loops, reload, double confirm · H save / resume at every state ·
// I the goals and the `must` goal · J every string of every card, 3 forms × 3 backgrounds · K the story through the real month · L the board place ·
// M the contract screen · N 50 seeds × 72 months with staff.
import * as L from '../js/lifesim/index.js';
import * as W from './lib/lifesim_world.mjs';
import { withSeam, startChapter5 } from './lib/lifesim_ch5_seam.mjs';
import * as SF from '../js/lifesim/sim/staff.js';
import * as story from '../js/lifesim/story.js';
import { STAFF } from '../js/lifesim/content/staff.js';
import { CH5_EVENTS, CH5_BASE, CH5_FOLLOWUPS } from '../js/lifesim/content/events/ch5_all.js';
import { CH5_ROLES } from '../js/lifesim/content/people_ch5.js';
import { CHAPTER5_GOALS } from '../js/lifesim/content/chapters/ch5.js';
import { goalsOf } from '../js/lifesim/sim/chapters.js';
import { kindLabel } from '../js/lifesim/content/ledger_kinds.js';
import { ringFor, BOARD, CHAPTER_SQUARES } from '../js/lifesim/content/board.js';
import { startArrangement } from '../js/lifesim/sim/credit.js';
import { closeBusiness } from '../js/lifesim/sim/business.js';
import { render } from '../js/lifesim/lang.js';
import { readFileSync } from 'node:fs';

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL ' + msg); } };
const eq = (a, b, msg) => { const x = JSON.stringify(a), y = JSON.stringify(b); ok(x === y, msg + (x === y ? '' : `\n     got      ${String(x).slice(0, 300)}\n     expected ${String(y).slice(0, 300)}`)); };
const { game: G, ledger: LG, CAL, ECON } = L;
const MD = CAL.monthDays, S = (x) => x * 100, J = JSON.stringify, clone = (x) => JSON.parse(J(x));
const run = (st, days) => G.advance(st, days, { hooks: {} });
const healthy = (st, msg) => { const p = L.problems(st); ok(p.length === 0, msg + ' healthy' + (p.length ? ' — ' + p.slice(0, 3).join('; ') : '')); ok(LG.trialBalance(st) === 0, msg + ' balanced'); };

/** A life at chapter 5 with a shop (the stall of the first card) and the story's people. */
function life(seed = 7, { bg = 'middle', cash = S(90000), stall = true } = {}) {
  const st = W.employed(seed, { bg, months: 3, cash });
  startChapter5(st);
  if (stall) { const r = SF.openStall(st); if (!r.ok) throw new Error('stall ' + r.reason); }
  return st;
}
const months = (st, n, plan = W.steady, drift = false) => { for (let i = 0; i < n; i++) { const was = st.month; if (!drift && st.world.staff) for (const e of st.world.staff.list) if (e.status === 'active' && e.morale > 1) e.morale = 5;   // the slow drift of morale has its own test (P)
    W.month(st, plan, 1); if (st.status !== 'active' || st.month === was) break; } return st; };
/** Set the cash to `to` the way money really moves: through the ledger. */
/** No money at all, honestly: the cash goes out and the overdraft is used up, both through the ledger. */
const broke = (st) => { setCash(st, 0); const room = st.overdraft.limit - st.overdraft.balance; if (room > 0) { LG.post(st, 'm' + st.month + ':test:od:' + (st.ledger.seq + 1), 'test', 'test', [['X:other', room], ['L:overdraft', -room]]); st.overdraft.balance += room; } };
const setCash = (st, to) => { const d = st.household.cash - to; if (d > 0) LG.post(st, 'm' + st.month + ':test:drain:' + (st.ledger.seq + 1), 'test', 'test', [['X:other', d], ['A:cash', -d]]); else if (d < 0) W.give(st, -d); st.household.cash = to; return st; };

/** Play to the day of the next payroll; with `empty` the account is emptied the day before, the job is gone and the shop sells nothing that month (the money of the household is not the point of the test). */
const toPayroll = (st, empty = false) => { const it = st.clock.items.find((x) => x.kind === 'staff-month'); if (!it) return false; const gap = it.due - st.clock.day; if (gap > 1) G.advance(st, gap - 1, { hooks: {} }); if (empty) { st.job = null; for (const a of st.assets) if (a.kind === 'business' && a.status === 'active') a.model.rev = 0; broke(st); } G.advance(st, it.due - st.clock.day, { hooks: {} }); return true; };

withSeam(() => {
  /* ---------------------------------------------------------------- A. rules and gates */
  {
    const st = L.generateOpening(11, { bg: 'middle' });
    eq([SF.canHire(st, 'f').reason], ['chapter'], 'A a life that has not opened chapter 5 cannot hire');
    const old = L.generateOpening(11, { bg: 'middle', rules: 5 }); eq(SF.canHire(old, 'f').reason, 'rules', 'A a life on rules 5 cannot hire');
    const a = life(7, { stall: false }); eq(SF.canHire(a, 'f').reason, 'no-business', 'A without a business there is nobody to employ (the stall is the way in)');
    ok(SF.storyAtom('canStall', a) === true, 'A the story knows that a stall can be opened');
    eq([SF.openStall(a).ok, SF.openStall(a).reason], [true, 'has-business'], 'A the stall opens once');
    ok(SF.canHire(a, 'f').ok, 'A with the stall, hiring is possible'); eq(SF.canHire(a, 'x').reason, 'bad-slot', 'A a slot that does not exist');
    const ch = L.chapters.chapterOf(5, 6), c4 = L.chapters.chapterOf(5, 5);
    eq([ch.status, ch.fromRules, ch.goals.length, c4.status], ['built', 6, 6, 'planned'], 'A chapter 5 is built from rules 6 and a plan before');
    eq(CHAPTER5_GOALS.filter((g) => g.must).map((g) => g.id), ['payroll'], 'A exactly one goal is the lesson (must: true)');
    ok(CH5_ROLES.every((r) => /^[a-z]+$/.test(r.id)), 'A the people of the chapter have ids the token {g.<id>:…} can read');
    eq(CHAPTER_SQUARES[5], 6, 'A chapter 5 is on errand square 6');
  }

  /* ---------------------------------------------------------------- B. the quote, the hire, the money */
  {
    const st = life(7), q = SF.quote(st, 'f'), qm = SF.quote(st, 'm');
    ok(q.ok && q.wage > 0 && q.employerCost === Math.floor(q.wage * STAFF.employerBp / 10000), 'B the employer cost is one plain percentage of the gross wage');
    ok(qm.wage > q.wage * 1.5, 'B the experienced employee costs clearly more'); ok(q.lines.join(' ').includes('הנחת סימולציה'), 'B the quote says it is a simulation assumption');
    const cash0 = st.household.cash, x0 = LG.sumPrefix(st, 'X:business:hiring');
    const h = SF.hire(st, 'f'); ok(h.ok && h.wage === q.wage, 'B hire returns the quoted wage');
    eq(cash0 - st.household.cash, q.fee, 'B the fee is the only money that moves at the hire'); eq(LG.sumPrefix(st, 'X:business:hiring') - x0, q.fee, 'B …and it is on the hiring account');
    const again = SF.hire(st, 'f'); ok(again.ok && again.repeat, 'B hiring the same slot twice returns the stored result'); eq(st.contracts.filter((c) => c.kind === 'employment').length, 1, 'B …and makes one contract');
    const c = st.contracts.find((x) => x.kind === 'employment'); eq([c.status, c.terms.noticeMonths, c.terms.monthly, c.asset], ['active', 1, 0, st.assets.find((a) => a.kind === 'business').id], 'B the contract: active, a month of notice, tied to the shop');
    healthy(st, 'B after the hire');
    const poor = life(8); broke(poor); eq(SF.hire(poor, 'f').reason, 'cannot-afford', 'B the fee must be affordable'); eq(poor.world.staff, undefined, 'B a refused hire leaves no trace');
    const ar = life(9); startArrangement; ar.arrangement = { stub: true }; eq(SF.canHire(ar, 'f').reason, 'arrangement', 'B nobody is hired inside a debt arrangement');
  }

  /* ---------------------------------------------------------------- C. the months */
  {
    const st = life(7); SF.hire(st, 'f'); const e = st.world.staff.list[0], q = SF.quote(st, 'f');
    const m0 = LG.sumPrefix(st, 'X:business:payroll'); months(st, 4);
    ok(e.months >= 3, 'C the payroll runs once a month (' + e.months + ')');
    const keys = Object.keys(st.ledger.keys).filter((k) => k.includes(':stf:' + e.id + ':')); ok(keys.length >= 2 * e.months, 'C every month has its own keys (' + keys.length + ')');
    eq(st.ledger.bal['X:business:payroll'], e.months * e.wage + 0 * m0, 'C the gross wage is posted once a month');
    eq(st.ledger.bal['X:business:payroll-cost'], e.months * Math.floor(e.wage * STAFF.employerBp / 10000), 'C the employer percentage is posted once a month');
    ok(kindLabel('payroll') !== 'תנועה אחרת' && kindLabel('payroll-severance') !== 'תנועה אחרת' && kindLabel('payroll-hire') !== 'תנועה אחרת' && kindLabel('payroll-penalty') !== 'תנועה אחרת', 'C every payroll kind has a Hebrew name');
    healthy(st, 'C after four months');
    // the draw is a hash: the same life gives the same absences
    const a = life(21), b = life(21); SF.hire(a, 'f'); SF.hire(b, 'f'); months(a, 30); months(b, 30);
    eq(a.world.staff.list.map((x) => [x.abs, x.why, x.months]), b.world.staff.list.map((x) => [x.abs, x.why, x.months]), 'C the same life: the same absences');
    let absent = 0, total = 0; for (let s = 30; s < 70; s++) { const x = life(s); SF.hire(x, 'f'); months(x, 14); const em = x.world.staff.list[0]; total += em.months; if (em.abs) absent++; }
    ok(total > 400, 'C a sample of employee-months'); const rate = absent / 40; ok(rate < 0.35, 'C absences are the exception (' + absent + ' of 40 at the end of the run)');
    // a month with an employee absent: the wage is paid, the turnover boost is gone
    const z = life(3); SF.hire(z, 'f'); const ze = z.world.staff.list[0]; const a0 = z.assets.find((x) => x.kind === 'business');
    ze.months = 5; ze.abs = false; const r1 = L.business.monthResult(z, a0, 1); ze.abs = true; ze.why = 'חופש'; const r2 = L.business.monthResult(z, a0, 1);
    ok(r2.rev < r1.rev, 'C an absent month sells less (' + r2.rev + ' < ' + r1.rev + ')'); ok(SF.shopAdjust(z, a0).cost === SF.monthCost(ze), 'C …and costs the same');
  }

  /* ---------------------------------------------------------------- D. trial, notice, severance, the key employee */
  {
    // in the trial: nothing is owed and it ends at once
    const t = life(7); SF.hire(t, 'f'); months(t, 1); const e = t.world.staff.list[0]; const x0 = LG.sumPrefix(t, 'X:business:severance');
    const d = SF.dismiss(t, 'f'); ok(d.ok && d.ended, 'D in the trial the employment ends at once'); eq(LG.sumPrefix(t, 'X:business:severance') - x0, 0, 'D …with no severance'); eq(e.status, 'ended', 'D …and the employee is ended');
    eq(SF.hire(t, 'f').reason, 'too-soon', 'D the same slot is not hired again at once'); healthy(t, 'D after a dismissal in the trial');
    // re-hire (so a life whose two slots are used up can still get a manager): after the wait, a fee again, at most STAFF.maxHires in a life, never a gain from the loop
    months(t, 2); const c0 = t.household.cash, f0 = LG.sumPrefix(t, 'X:business:hiring'); const h2 = SF.hire(t, 'f'); ok(h2.ok && h2.id !== e.id, 'D after the wait the slot can be filled again'); ok(t.household.cash < c0, 'D …and a fee is paid again');
    eq(SF.activeStaff(t).length, 1, 'D …one active employee in that slot'); eq(SF.dismiss(t, 'f').ended, true, 'D …who can be dismissed in the trial'); ok(LG.sumPrefix(t, 'X:business:hiring') > f0, 'D a hire-and-dismiss loop only costs (a fee every time)'); months(t, 2);
    eq(SF.hire(t, 'f').reason, 'used', 'D a slot is hired at most twice in a life'); healthy(t, 'D after a re-hire');
    // after the trial: a month of notice, wages go on, then the severance of full years only
    const n = life(7); SF.hire(n, 'm'); months(n, 14); const en = n.world.staff.list[0]; ok(en.status === 'active', 'D the experienced employee is still here at month 14'); const wage = en.wage, mths = en.months;
    ok(mths >= 12, 'D tenure ' + mths); const d2 = SF.dismiss(n, 'm'); ok(d2.ok && d2.notice, 'D after the trial it is a notice, not the end'); eq(SF.dismiss(n, 'm').repeat, true, 'D a second dismissal is a repeat');
    const pre = n.ledger.bal['X:business:payroll']; months(n, 2); ok(n.ledger.bal['X:business:payroll'] > pre, 'D the wage is paid during the notice');
    SF.sync(n); eq(en.status, 'ended', 'D after the notice the employee is gone'); eq(en.sev, wage * Math.floor(en.months / 12), 'D severance: one gross month for every full year (' + en.sev + ')'); ok(en.sev >= wage, 'D …at least one month after twelve');
    eq(LG.sumPrefix(n, 'X:business:severance'), en.sev, 'D …on the ledger'); healthy(n, 'D after severance');
    // the employee leaves on their own: no severance
    const q = life(7); SF.hire(q, 'f'); months(q, 6); const eq1 = q.world.staff.list[0]; const r = SF.release(q, 'f'); ok(r.ok, 'D release'); eq([eq1.status, eq1.sev, LG.sumPrefix(q, 'X:business:severance')], ['ended', 0, 0], 'D a resignation owes nothing beyond the wage earned');
    // the key manager: while he works the shop earns more and the owner is free; when he goes there is a dip
    const k = life(5); const a0 = k.assets.find((x) => x.kind === 'business'); const base = L.business.monthResult(k, a0, 1);
    SF.hire(k, 'm'); const ke = k.world.staff.list[0]; ke.months = 6; ke.abs = false; const withKey = L.business.monthResult(k, a0, 1); ok(withKey.rev > base.rev * 1.3, 'D the experienced employee lifts the turnover (' + base.rev + ' → ' + withKey.rev + ')');
    SF.release(k, 'm'); k.world.staff.keyLeft = k.month; const dip = L.business.monthResult(k, a0, 1); ok(SF.keyDip(k) === STAFF.keyDipBp[0], 'D the dip after he leaves starts at ' + STAFF.keyDipBp[0] + ' bp');
    ok(dip.rev < base.rev, 'D …and the turnover is below what the shop did alone (' + dip.rev + ' < ' + base.rev + ')'); k.month += 5; ok(SF.keyDip(k) === 0, 'D the dip is over after three months'); k.month -= 5;
  }

  /* ---------------------------------------------------------------- E. late wages */
  {
    const st = life(7); SF.hire(st, 'f'); months(st, 1); const e = st.world.staff.list[0]; const c0 = st.world.staff.c.paid; ok(c0 >= 1, 'E on-time months are counted (' + c0 + ')');
    const ar0 = st.arrears.balance; const late0 = LG.sumPrefix(st, 'X:business:latepay');
    // run exactly until the next payroll
    toPayroll(st, true);
    ok(e.late >= 1, 'E an unpaid wage is a late month'); ok(st.arrears.balance > ar0, 'E …it is an unpaid bill (חשבון שלא שולם)'); eq(st.world.staff.c.paid, 0, 'E …and the run of on-time months starts again from zero');
    ok(e.morale < STAFF.moraleMax, 'E …the employee loses trust (morale ' + e.morale + ')'); ok(e.owe > 0, 'E …a late-payment addition is waiting');
    ok(!!st.clock.items.find((i) => i.kind === 'staff-month'), 'E the payroll goes on');
    W.give(st, S(40000)); toPayroll(st); ok(LG.sumPrefix(st, 'X:business:latepay') > late0, 'E the addition is charged with the next wage');
    healthy(st, 'E after a late month');
    // two in a row: the employee leaves and a severance is owed (after twelve months of service)
    const r = life(9); SF.hire(r, 'm'); months(r, 13); const re = r.world.staff.list[0]; ok(re.status === 'active', 'E the employee served 13 months');     for (let i = 0; i < 4 && re.status === 'active'; i++) toPayroll(r, true);
    SF.sync(r); eq(re.status, 'ended', 'E after two unpaid months the employee leaves'); eq(re.ended.why, 'unpaid', 'E …because of the unpaid wage'); ok(re.sev > 0, 'E …and a severance is owed to the employee'); healthy(r, 'E after the resignation');
    ok(r.world.staff.c.late >= 2, 'E the late months are counted');
  }

  /* ---------------------------------------------------------------- F. interactions */
  {
    // an enforced arrangement: the minimum of the arrangement never pays a wage
    const st = life(7); SF.hire(st, 'f'); months(st, 1); const e = st.world.staff.list[0]; broke(st);
    st.arrangement = { enforced: { covered: 0 }, stub: true };
    const staffLines = () => st.ledger.entries.filter((x) => String(x.key).includes(':stf:')).flatMap((x) => x.lines.map((l) => l[0]));
    try { toPayroll(st, true); } catch (err) { ok(false, 'F advance inside an arrangement threw ' + err.message); }
    ok(!staffLines().some((a) => a.startsWith('I:support')), 'F the minimum of an enforced arrangement never pays a wage'); ok(e.late >= 1, 'F …so the wage is late'); ok(!!st.arrangement.enforced, 'F …and the arrangement is as it was');
    // a bad shop month: turnover falls, the payroll does not
    const b = life(7); SF.hire(b, 'f'); months(b, 4); const a0 = b.assets.find((x) => x.kind === 'business'); const m1 = L.business.monthResult(b, a0, 2); b.macro.regime = 'slow'; const m2 = L.business.monthResult(b, a0, 2);
    ok(m2.rev <= m1.rev, 'F a slow economy sells less'); ok(m2.net < m1.net || m2.rev === m1.rev, 'F …and the payroll stays (' + m2.net + ' vs ' + m1.net + ')');
    // forced closing: contracts end with the business, severance is owed
    const f = life(7); SF.hire(f, 'm'); months(f, 14); const fe = f.world.staff.list[0]; const w0 = LG.sumPrefix(f, 'X:business:severance');
    const a1 = f.assets.find((x) => x.kind === 'business'); closeBusiness(f, a1.id); SF.sync(f);
    eq([fe.status, fe.ended.why], ['ended', 'asset'], 'F closing the business ends the employment'); ok(fe.sev >= fe.wage, 'F …and the severance is owed (' + fe.sev + ')'); eq(LG.sumPrefix(f, 'X:business:severance') - w0, fe.sev, 'F …on the ledger');
    ok(!f.clock.items.some((x) => x.kind === 'staff-month'), 'F …and no payroll is left in the queue'); healthy(f, 'F after the closing');
    // a trial employee when the business closes: nothing owed
    const g = life(7); SF.hire(g, 'f'); months(g, 1); closeBusiness(g, g.assets.find((x) => x.kind === 'business').id); SF.sync(g); eq(g.world.staff.list[0].sev, 0, 'F closing in the trial owes no severance');
  }

  /* ---------------------------------------------------------------- G. exploits */
  {
    const base = life(7); months(base, 8); const base0 = L.netWorth(base);
    const x = life(7); const nw0 = L.netWorth(x);
    let fees = 0; for (const slot of ['f', 'm']) { const h = SF.hire(x, slot); if (h.ok) { months(x, 1); SF.dismiss(x, slot); } }
    for (const slot of ['f', 'm']) ok(SF.hire(x, slot).ok === false, 'G a fired slot cannot be hired again: no loop');
    months(x, 6); ok(L.netWorth(x) < base0 + 1, 'G hire and fire in the trial never beats not hiring (' + L.netWorth(x) + ' < ' + base0 + ')');
    const r = life(7); SF.hire(r, 'f'); const snap = clone(r); const r2 = W.reload(r); eq(J(r2.world.staff), J(snap.world.staff), 'G a reload keeps the staff exactly'); months(r2, 12); months(r, 12);
    eq(J(r2.world.staff), J(r.world.staff), 'G a reloaded life plays like the uninterrupted one (no re-roll)');
    const c = life(7); const id = c.contracts.length; SF.hire(c, 'f'); const cid = c.contracts.find((y) => y.kind === 'employment').id; const cf = L.contracts.confirm(c, cid); ok(cf.repeat === true, 'G a second confirm of the employment is a repeat'); eq(c.contracts.length, id + 1, 'G …and nothing is opened twice');
    // a raise cannot be repeated for ever
    const rr = life(7); SF.hire(rr, 'f'); let n = 0; while (SF.raise(rr, 'f').ok && n < 10) n++; eq(n, 3, 'G a raise is limited to three');
    const bad = life(7); eq(SF.raise(bad, 'f').reason, 'no-employee', 'G a raise needs an employee');
    // the late-payment addition cannot be avoided by ending the employment: it is settled with the rest
    const lp = life(7); SF.hire(lp, 'f'); months(lp, 2); const le = lp.world.staff.list[0]; le.owe = 1000; SF.dismiss(lp, 'f'); SF.sync(lp); eq(le.owe, 0, 'G a waiting addition is settled when the employment ends');
  }

  /* ---------------------------------------------------------------- H. save / resume at every flow state */
  {
    const u = life(7); SF.hire(u, 'f'); SF.hire(u, 'm');
    const A = clone(u), B = clone(u);
    let ok2 = true, step = 0;
    // uninterrupted
    for (let i = 0; i < 30; i++) { run(A, 10); }
    // interrupted every 10 days: save → load → resume
    let cur = B; for (let i = 0; i < 30; i++) { run(cur, 10); cur = W.reload(cur); }
    eq(J(cur.world.staff), J(A.world.staff), 'H save / resume every 10 days for 300 days equals the uninterrupted life (staff)');
    eq([cur.household.cash, cur.month, LG.trialBalance(cur)], [A.household.cash, A.month, 0], 'H …cash, month and the books');
    // at the dismissal state (a notice running) and at an ended state
    const d = life(7); SF.hire(d, 'm'); months(d, 14); SF.dismiss(d, 'm'); const d1 = W.reload(d); eq(J(d1.contracts), J(d.contracts), 'H a running notice survives a save'); months(d1, 3); months(d, 3);
    eq(J(d1.world.staff), J(d.world.staff), 'H …and ends the same way'); healthy(d1, 'H after the notice');
    const e1 = life(7); SF.hire(e1, 'f'); months(e1, 2); SF.dismiss(e1, 'f'); const e2 = W.reload(e1); eq(J(e2.world.staff), J(e1.world.staff), 'H an ended employee survives a save');
    ok(L.problems(e2).length === 0, 'H the saved life validates');
  }

  /* ---------------------------------------------------------------- I. the goals and the must goal */
  {
    const st = life(7, { cash: S(150000) }); SF.hire(st, 'f'); months(st, 15); const gw = st.world.goals[5];
    ok(gw.done.payroll != null, 'I twelve on-time months with an employee count the must goal (month ' + gw.done.payroll + ')'); ok(gw.done.tenure != null, 'I an employee who stayed twelve months counts');
    const rows = goalsOf(st, 5).rows; eq(rows.length, 6, 'I six counted goals'); eq(goalsOf(st, 5).need, 5, 'I five are needed');
    ok(rows.every((r) => r.text && !/[{}]/.test(r.text) && r.counts && r.progress), 'I every goal has a sentence, a rule of what counts and a progress line, with no raw token');
    ok(rows.find((r) => r.id === 'grow').text.includes('6'), 'I the growth sentence takes its number from the data (rules 6: six months, r6)');
    const grow = CHAPTER5_GOALS.find((g) => g.id === 'grow'); ok(grow.floor5 && grow.ownOnly5 && grow.baseBp5 > 0 && CHAPTER5_GOALS.every((g) => !/₪|\d{3,}/.test(g.text)), 'I the thresholds are relative: no goal names a shekel amount');
    // a late month starts the run again
    const l = life(7, { cash: S(150000) }); SF.hire(l, 'f'); months(l, 5); ok(l.world.staff.c.paid >= 4, 'I a run of ' + l.world.staff.c.paid); toPayroll(l, true); eq(l.world.staff.c.paid, 0, 'I a late wage starts the run again');
    // the `must` mechanism (G4, chapter 4's branch) is merged: five goals without the must goal do not complete the chapter
    { const m = life(8, { cash: S(150000) }); const g5 = m.world.goals[5];
      for (const g of CHAPTER5_GOALS) if (g.id !== 'payroll') g5.done[g.id] = m.month;
      months(m, 2); eq(g5.completed, null, 'I five goals without the must goal do not complete the chapter'); }
    // the stall is the route for a life whose work is elsewhere
    const c = life(11, { cash: S(40000), stall: false }); ok(SF.openStall(c).ok, 'I a life that works for a salary opens the stall'); ok(SF.hire(c, 'f').ok, 'I …and employs someone');
  }

  /* ---------------------------------------------------------------- J. every string: 3 forms × 3 backgrounds */
  {
    const FORMS = ['m', 'f', 'n'], BGS = ['rich', 'middle', 'poor'], leftover = [], slash = [], plural = [], longest = {}; let strings = 0, cards = 0;
    const PLURAL = /(^|[^א-ת])(אתם|אתן|לכם|לכן|שלכם|שלכן|ביניכם|שניכם|איתכם|אצלכם|מכם|תחזרו|תצטרכו|תגלו)($|[^א-ת])/;
    const force = (st, id, variant) => { const S2 = st.story; S2.current = { id, shown: st.month, variant, from: null, choice: null }; S2.seen[id] = st.month; S2.count[id] = (S2.count[id] || 0) + 1; };
    for (const bg of BGS) {
      const st = life(31 + BGS.indexOf(bg), { bg, cash: S(90000) }); SF.hire(st, 'f'); SF.hire(st, 'm'); st.household.cash = S(50000);
      for (const form of FORMS) for (const ev of CH5_EVENTS) for (const v of ev.variants || [null]) {
        force(st, ev.id, v ? v.id : null); let c1;
        try { c1 = story.card(st, { form }); } catch (e) { leftover.push(ev.id + ' ' + e.message); continue; }
        if (!c1) { leftover.push(ev.id + ' no card'); continue; }
        cards++;
        for (const x of [c1.title, c1.context, ...c1.choices.flatMap((c) => [c.label, c.later])].filter(Boolean)) {
          strings++; if (/[{}|]/.test(x)) leftover.push(ev.id + ': ' + x.slice(0, 60)); if (form !== 'n' && /[א-ת]\/[א-ת]/.test(x)) slash.push(ev.id + ': ' + x.slice(0, 50)); if (PLURAL.test(x)) plural.push(ev.id + ': ' + x.slice(0, 60));
        }
        for (const c of c1.choices) { const k = ev.id + '.' + c.id; longest[k] = Math.max(longest[k] || 0, c.label.length); ok(c.label.length <= 40, 'J label ≤ 40: ' + k + ' (' + c.label.length + ') ' + c.label); }
        st.story.current = null;
      }
    }
    eq(leftover, [], `J no unresolved token in ${strings} rendered strings (${cards} cards × 3 forms × 3 backgrounds, every variant)`); eq(slash, [], 'J a chosen form never shows a double x/y form'); eq(plural, [], 'J nothing addresses the player in the plural');
    const base = CH5_BASE.length, fol = CH5_FOLLOWUPS.length; ok(base >= 12 && base <= 14, 'J 12–14 base cards (' + base + ')'); ok(fol >= 4 && fol <= 6, 'J 4–6 follow-ups (' + fol + ')');
    const ids = CH5_EVENTS.map((e) => e.id); eq(new Set(ids).size, ids.length, 'J ids are unique'); ok(ids.every((id) => /^c5_/.test(id)), 'J every id starts with c5_');
    const text = CH5_EVENTS.flatMap((e) => [e.title, e.context, ...(e.variants || []).map((v) => v.context), ...e.choices.flatMap((c) => [c.label, c.later])]).join(' ');
    ok(!/מחלה|חולה|מת\b|תאונה|עוני|עני\b|נכון|לא נכון|הטעות שלך|טעית/.test(text), 'J no illness, accident, poverty, and no right / wrong label');
    ok(/הנחת סימולציה/.test(CH5_EVENTS.find((e) => e.id === 'c5_mentor_contract').context) && /חופש, מילואים או סיבה אישית/.test(CH5_EVENTS.find((e) => e.id === 'c5_absent').context), 'J the contract card says "simulation assumption"; an absence is leave, reserve duty or a personal reason');
    for (const e of CH5_FOLLOWUPS) ok(CH5_BASE.some((b) => b.choices.some((c) => c.effects.some((x) => x.follow && x.follow.id === e.id))) || CH5_FOLLOWUPS.some((b) => b.choices.some((c) => c.effects.some((x) => x.follow && x.follow.id === e.id))), 'J the follow-up ' + e.id + ' is started by a choice');
    ok(CH5_EVENTS.some((e) => /regular/.test(e.id)) && CH5_FOLLOWUPS.some((e) => e.id === 'c5_regular_back'), 'J the regular customer is a recurring person (intro and return)');
    for (const r of CH5_ROLES) { const st = life(5); const p = st.story.people[r.id]; ok(p && p.g === r.g && p.name, 'J the person ' + r.id + ' exists with a fixed form and a name'); }
    const names = Object.values(life(5).story.people).map((p) => p.name); eq(new Set(names).size, names.length, 'J no two people of the cast share a name');
  }

  /* ---------------------------------------------------------------- K. the story through the real month */
  {
    let cards = new Set(), choices = 0, bad = 0, hired = 0;
    for (let seed = 40; seed < 52; seed++) {
      const st = life(seed, { cash: S(120000) }), pick = (c) => { const on = c.choices.filter((x) => x.enabled); return on.length ? on[(seed + c.id.length + choices) % on.length] : null; };
      for (let m = 0; m < 48 && st.status === 'active'; m++) {
        const c = G.storyCard(st); if (c) { cards.add(c.id); const ch = pick(c); if (ch) { st.plan.event = { id: c.id, choice: ch.id }; choices++; } }
        Object.assign(st.plan, W.steady(st)); G.advance(st, MD);
        if (m % 6 === 5) { const p = [...L.problems(st), ...story.problems(st)]; if (p.length) { bad++; if (bad < 3) console.log('   ' + seed + ' m' + m + ': ' + p.slice(0, 2).join('; ')); } }
      }
      if (st.world.staff && st.world.staff.list.length) hired++;
    }
    eq(bad, 0, 'K 12 lives × 48 months with the story on: healthy, books balanced'); ok(cards.size >= 6, 'K the cards of the chapter appear in play (' + [...cards].filter((x) => x.startsWith('c5_')).length + ' of them: ' + [...cards].filter((x) => x.startsWith('c5_')).join(',') + ')'); ok(hired >= 3, 'K a card hires: ' + hired + ' of 12 lives');
  }

  /* ---------------------------------------------------------------- L. the board place */
  {
    const st = life(7); st.board.turn = 9; const ring = ringFor(st); eq([ring[6], BOARD.ring[6]], ['staffday', 'errand'], 'L square 6 is the place of chapter 5 once the chapter is open (the errand before)');
    ok(ringFor(L.generateOpening(7, { bg: 'middle' }))[6] === 'errand', 'L a life that has not reached chapter 5 keeps its ring'); ok(ringFor(L.generateOpening(7, { bg: 'middle', rules: 5 })) === BOARD.ring, 'L a life on rules 5 keeps the very same ring');
    const sc = L.board.smallChoice(st, 'staffday', 5); ok(sc && sc.a.label.length <= 40 && sc.b.label.length <= 40, 'L the place has a small real choice (two ways, labels ≤ 40)');
    SF.hire(st, 'f'); const e = st.world.staff.list[0], m0 = e.morale, c0 = st.household.cash;
    const turn = { id: 'tt', type: 'staffday', detail: 5, level: 'A', to: 6 }; const r = L.board.applyShort(st, 'tt', turn, 'a');
    ok(e.morale === m0 + 1 && st.household.cash < c0 && r.text.length > 0, 'L the first way costs a little and the team feels it'); const again = L.board.applyShort(st, 'tt', turn, 'a'); eq(again, r, 'L a second apply returns the stored result');
    const t2 = { id: 't2', type: 'staffday', detail: 5, level: 'A', to: 6 }; const m1 = e.morale, c1 = st.household.cash; L.board.applyShort(st, 't2', t2, 'b'); eq([e.morale, st.household.cash], [m1, c1], 'L the second way changes nothing'); healthy(st, 'L after the place');
  }

  /* ---------------------------------------------------------------- M. the screens read the staff */
  {
    const st = life(7); SF.hire(st, 'f'); months(st, 2); const v = SF.view(st); eq(v.rows.length, 1, 'M one row for one employee'); ok(/₪/.test(v.rows[0].text) && v.monthly > 0, 'M the row shows the monthly cost with the employer percentage');
    const cv = L.contracts.view(st); ok(cv.rows.some((r) => r.kind === 'employment'), 'M the obligations list shows the employment'); ok(!/[{}]/.test(render(cv.rows[0].text, { player: 'f' })), 'M …in Hebrew, with no raw token');
  }

  /* ---------------------------------------------------------------- N. 50 seeds × 72 months with staff */
  {
    let bad = 0, unbalanced = 0, late = 0, ended = 0, lives = 0;
    for (let seed = 100; seed < 150; seed++) {
      const bg = ['rich', 'middle', 'poor'][seed % 3], st = life(seed, { bg, cash: S(bg === 'poor' ? 30000 : 70000) }); lives++;
      SF.hire(st, 'f'); if (seed % 2) SF.hire(st, 'm');
      for (let m = 0; m < 72 && st.status === 'active'; m++) {
        W.month(st, W.steady, 1);
        if (m % 12 === 11) { const p = L.problems(st); if (p.length) { bad++; if (bad < 4) console.log('   seed ' + seed + ' m' + m + ': ' + p.slice(0, 2).join('; ')); } }
        if (m === 35) { if (LG.trialBalance(st) !== 0) unbalanced++; }
      }
      if (LG.trialBalance(st) !== 0) unbalanced++;
      const s = st.world.staff; if (s) { late += s.c.late; ended += s.list.filter((e) => e.status === 'ended').length; }
    }
    eq([bad, unbalanced], [0, 0], `N ${lives} lives × 72 months with staff: healthy, books balanced (late months ${late}, employments ended ${ended})`);
  }
});

/* ---------------------------------------------------------------- O. the 3D place: the staff cards in the work-cafe, the download budget */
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
  for (const id of ['employee-f', 'employee-m', 'customer-f']) {
    const man = JSON.parse(rf(join(ROOT, CD + id + '.json'), 'utf8')); ok(new RegExp(`'${id}': \\{ role: '`).test(charSrc) && man.id === id && man.heightM > 1.5 && man.heightM < 1.9 && man.animations.clips.walk.rootMotion === false, 'O ' + id + ' is in CAST with a manifest (' + man.heightM + ' m)');
    for (const [t, suf, tris] of [['high', '', 22000], ['medium', '-md', 14000], ['low', '-lo', id === 'employee-f' ? 5500 : 8000]]) ok(Math.abs(man.tiers[t].triangles - tris) <= 60 && man.tiers[t].bytes === size(CD + id + suf + '.glb'), 'O ' + id + ' ' + t + ': ' + man.tiers[t].triangles + ' triangles, bytes as the manifest says');
  }
  // the budget: the same arithmetic as tests/lifesim_env.test.mjs — three.js + code + the player + the other person + props, low tier ≤ 2.5 MiB
  const code = ['vendor/three/build/three.module.min.js', 'vendor/three/examples/jsm/loaders/GLTFLoader.js', 'vendor/three/examples/jsm/utils/BufferGeometryUtils.js', 'vendor/three/examples/jsm/utils/SkeletonUtils.js',
    ...['stage-room', 'room-env', 'room-kit', 'env-home', 'env-flat', 'env-views', 'env-views-more', 'kit', 'nav', 'anim', 'character', 'quality', 'qa-env', 'qa-boot', 'labels', 'work-kit', ENV2['work-cafe'].mod.slice(2, -3)].map((n) => (n.includes('/') ? n : `js/lifesim/view3d/${n}.js`))].reduce((a, f) => a + size(f), 0);
  for (const other of ['manager-f', 'employee-f', 'employee-m']) for (const dress of Object.values(DRESSINGS)) {
    const cast = ['hero-n', other].reduce((a, id) => a + size(CD + id + '-lo.glb') + size(CD + id + '-anims.glb') + size(CD + id + '.json'), 0), props = roomProps(CAFE, dress, 'low').reduce((a, p) => a + size(p[1]), 0), total = (code + cast + props) / 1048576;
    ok(total <= 2.5, 'O the work-cafe with ' + other + ' (' + dress.id + '), low tier: ' + total.toFixed(2) + ' MiB ≤ 2.5');
  }
  // the staff cards as scene views: the model of the employee is in the cast entry, and the plain card is always the fallback
  const st = life(7); SF.hire(st, 'f'); const card = (id, variant) => ({ id, title: 't', context: 'c', tone: 'neutral', shown: st.month, variant, cast: [{ id: 'staffa' }, { id: 'staffb' }], choices: [{ id: 'x', label: 'l', enabled: true }] });
  const v1 = workPlace(st, { ...card('c5_interview_f'), cast: [{ id: 'staffa' }] }); ok(v1 && v1.place.env === 'work-cafe' && v1.cast[0].model === 'employee-f' && v1.actions.some((a) => a.id === 'plain') && v1.actions.some((a) => a.id === 'choice-x'), 'O the interview card is a place: employee-f, with the plain card one action away');
  const v2 = workPlace(st, card('c5_raise_request', 'm')); eq(v2 && v2.cast[0].model, 'employee-m', 'O the raise card shows the man when the variant is m');
  eq(workPlace(st, card('c5_quiet_month')), null, 'O a card with no place is the plain card'); eq(workPlace(L.generateOpening(7, { bg: 'middle', rules: 4 }), card('c5_interview_f')), null, 'O a life on older rules gets none');
  ok(['c5_interview_f', 'c5_interview_m', 'c5_raise_request', 'c5_wants_leave'].filter((id) => workPlace(st, { ...card(id, 'f'), cast: [{ id: 'staffa' }, { id: 'staffb' }] })).length >= 3, 'O at least three staff cards have a 3D place');
}

// P morale drifts down by one every six months with no raise; a raise holds it; the drift is deterministic
{
  const run = (raiseAt) => { const t = life(7); SF.hire(t, 'f'); const e = t.world.staff.list[0]; for (let i = 0; i < 12; i++) { if (i === raiseAt) SF.raise(t, 'f'); months(t, 1, W.steady, true); if (e.status !== 'active') break; } return { e, m: e.morale }; };
  const a = run(-1), b = run(-1), c = run(5);
  eq([a.e.status, a.m], [b.e.status, b.m], 'P the drift is the same on a second run');
  ok(a.e.status !== 'active' || a.m <= 1, 'P twelve months with no raise: morale is low (' + a.m + ')');
  ok(c.e.status === 'active' ? c.m > a.m || a.e.status !== 'active' : true, 'P a raise in the middle keeps morale higher');
}

// Q the engine joins the base context and the variant's: a card with variants must not say the same thing twice
{ for (const e of CH5_EVENTS) if (e.variants) for (const v of e.variants) { const base = (e.context || '').trim(); ok(base === '' || !v.context.includes(base.slice(0, 24)), 'Q ' + e.id + '/' + v.id + ': the variant does not repeat the base text'); } }

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
