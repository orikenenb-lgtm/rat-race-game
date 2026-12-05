// מסלול חיים — scripted players for the balance simulations (tools/lifesim-sim.mjs, tests). They read only what a player sees
// (view(st), the open jobs, the loan offer) — never the random streams. Deterministic: no randomness of their own.
import { S } from './money.js';
import { view, openJobs, loanOffer, hireChanceBp } from './sim.js';

const bestJob = (st, min = 0) => openJobs(st).filter((j) => S(j.gross) > min).sort((a, b) => b.gross * hireChanceBp(st, b) - a.gross * hireChanceBp(st, a) || (a.id < b.id ? -1 : 1))[0] || null;
const topPay = (st) => openJobs(st).sort((a, b) => b.gross - a.gross || (a.id < b.id ? -1 : 1))[0] || null;

/** Careful: looks for work at once, spends by the cushion, borrows only a small bridge, repays early when comfortable. */
export function steady(st) {
  const v = view(st), c = {};
  const cushion = v.outgo > 0 ? st.household.cash / v.outgo : 99;
  c.lifestyle = cushion < 1 || st.overdraft.balance > 0 || st.arrears.balance > 0 ? 'frugal' : 'normal';
  if (!st.job || st.job.ending) { const j = bestJob(st); if (j) c.apply = j.id; }
  else { const t = topPay(st); if (t && t.id !== st.job.id && S(t.gross) > st.job.gross && cushion >= 1) c.apply = t.id; }
  if (st.job && !st.loans.length && st.overdraft.balance > 0 && st.overdraft.balance >= v.odRoom) {
    const amt = S(6000); if (loanOffer(st, amt, 24).ok) c.borrow = { amount: amt, months: 24, label: 'הלוואת גישור' };
  }
  if (st.loans.length && cushion > 4) c.repay = { loanId: st.loans[0].id, amount: Math.floor(st.household.cash - v.outgo * 3) };
  if (st.arrangement) { c.lifestyle = 'frugal'; if (cushion > 3) c.repay = { loanId: 'arrangement', amount: Math.floor(st.household.cash - v.outgo * 2) }; }
  c.plan = { extra: 0, study: 0, side: 0, people: 1 };          // one block a month with people: keeps the energy up
  return c;
}
/** Easy-going: takes the first job that is easy to get, lives comfortably, borrows as soon as the bank agrees. */
export function spender(st) {
  const c = { lifestyle: st.arrears.balance > 0 ? 'normal' : 'comfortable' };
  if (!st.job || st.job.ending) { const j = openJobs(st).sort((a, b) => hireChanceBp(st, b) - hireChanceBp(st, a) || (a.id < b.id ? -1 : 1))[0]; if (j) c.apply = j.id; }
  if (st.job && st.loans.length < 2 && st.month % 6 === 0) {
    const amt = S(15000); if (loanOffer(st, amt, 36).ok) c.borrow = { amount: amt, months: 36, label: 'הלוואה לצריכה' };
  }
  return c;
}
/** Never works (a floor: shows what an opening gives with no effort). */
export const idle = () => ({ lifestyle: 'frugal' });
/** Works as much as the month allows: two blocks of extra shifts every month, no time for people, never eases off by itself. */
export function grinder(st) {
  const c = steady(st);
  c.plan = { extra: st.job ? 2 : 0, study: 0, side: 0, people: 0 };
  return c;
}
/** Part-time by choice: asks for a part-time position, keeps a block for people, spends carefully. */
export function parttime(st) {
  const c = steady(st);
  delete c.apply;
  if (!st.job || st.job.ending) { const j = bestJob(st); if (j) c.apply = j.id; }
  c.hours = 'part';
  if (st.household.housing.kind === 'rent' && !c.move) c.move = 'room';      // part-time pay holds a room in a shared flat, not a flat
  return c;
}
export const POLICIES = Object.freeze({ steady, spender, idle, grinder, parttime });
