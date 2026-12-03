// מסלול חיים — what the player owns besides cash: a business (the first shop, bought in the scene scenes/shop.js) and a
// share in a small partnership (the weekend stand of the story — the second half of this file). Pure.
// GAME ASSUMPTIONS (03-ECONOMY §15): the shop is carried in the books at what was paid for it (A:business:<id>); its month is
// turnover in (I:business), goods / rent / wages / other out (X:business:*), and the pay-slip tax rule on a positive profit.
// One result a month, on the day of the month the shop was bought, as a clock item that schedules its successor — so a jump
// of several months meets every result once, in order. What the owner did not know when buying (a lease renewal, a failing
// fridge, a new neighbour, a supplier's bill) was fixed when the offer was generated and arrives here on its own day.
import { pctBp, mulDiv, fmt } from '../money.js';
import { post } from '../ledger.js';
import { mix32 } from '../rng.js';
import { ECON, rulesOf } from '../content/economy.js';
import { CAL } from '../content/calendar.js';
import { SHOP } from '../content/scenes/shop.js';
import { schedule, cancel, signal } from '../clock.js';
import { pay } from './credit.js';
import { taxOn } from './work.js';
import { note } from './util.js';
import { endForAsset } from './contracts.js';             // (a cycle: used inside functions only)
import { cutOf, splitShop } from './partnership.js';     // (a cycle: used inside functions only) chapter 4: a partner's share of the shop's month
import { shopAdjust } from './staff.js';                  // [ch5] (a cycle: used inside functions only)
import { shopBp, branchBlocks, closeWithShop } from './branch.js';   // [ch6] (a cycle: used inside functions only)

const RUN = SHOP.run;
const must = (r) => { if (!r.ok) throw new Error('business: could not schedule (' + r.reason + ')'); return r; };
export const businessOf = (st, id) => st.assets.find((a) => a.id === id) || null;
export const activeBusiness = (st) => st.assets.find((a) => a.kind === 'business' && a.status === 'active') || null;

/** The month's swing of the turnover (bp, 10000 = none): a fixed function of the shop and the month number — no stream. */
export const seasonBp = (sub, k) => 10000 - RUN.seasonBp + (mix32((sub ^ Math.imul(k + 1, 0x9e3779b1)) >>> 0) % (2 * RUN.seasonBp + 1));
/** What the owner's own time is worth (bp of turnover): the `side` blocks of the last month that was lived. */
export function effortBp(st, a) {
  if (!rulesOf(st).time || a.months === 0 || !st.time.last) return 10000;      // the first month is a handover: no penalty yet
  const e = RUN.effortBp[Math.min(RUN.effortBp.length - 1, Math.max(0, (st.time.last.blocks.side | 0) - branchBlocks(st)))], cut = rulesOf(st).v6 ? cutOf(st, a) : null;
  return cut && cut.work ? Math.max(e, 10000) : e;                    // chapter 4: a partner who works in the shop covers the hours the owner did not give
}
/** The result of month `k` as it would be posted now. Changes nothing. */
export function monthResult(st, a, k = a.months + 1) {
  const idx = (x) => mulDiv(x, st.macro.cpiPpm, a.cpiAt), season = seasonBp(a.sub, k), effort = effortBp(st, a);
  const demand = rulesOf(st).v5 ? ECON.v5.bizDemandBp[st.macro.regime] || 10000 : 10000;      // rules ≥ 5: a shop sells with the economy
  const cut = rulesOf(st).v6 ? cutOf(st, a) : null;                   // chapter 4: a partner of the shop (sim/partnership.js)
  const sx = shopAdjust(st, a);                                       // [ch5] employees: longer hours, the owner's time free, the payroll (sim/staff.js) — null for every life without one
  let rev = pctBp(pctBp(pctBp(idx(a.model.rev), season), sx && sx.relief ? Math.max(effort, 10000) : effort), demand); if (cut && cut.revBp) rev = pctBp(rev, 10000 + cut.revBp); if (sx) rev = pctBp(rev, sx.bp);
  if (rulesOf(st).v6) { const bb = shopBp(st, a); if (bb !== 10000) rev = pctBp(rev, bb); }       // [ch6] a second branch: customers who went there, stock that moved
  const goods = pctBp(rev, a.model.cogsBp), rent = a.model.rent, wages = sx && sx.replaces ? 0 : idx(a.model.wages), other = idx(a.model.other);
  const profit0 = rev - goods - rent - wages - other - (sx ? sx.cost : 0), draw = cut ? idx(cut.drawM) : 0, profitPre = profit0 - draw, share = cut && profitPre > 0 ? pctBp(profitPre, cut.shareBp) : 0;
  const profit = profitPre - share, tax = profit > 0 ? taxOn(profit) : 0;       // [ch5] the payroll is posted by staff-month; it is already in the profit the tax is computed on
  return { k, rev, goods, rent, wages, other, profit, tax, net: profit - tax, seasonBp: season, effortBp: effort, ...(cut ? { partner: cut.id, draw, share, profitPre } : {}) };
}

/**
 * The player becomes the owner. spec = {id, name, type, sub, offer, price, down, finance:{months, spreadBp}|null, model, liquidation,
 * events:[{key, due, type, ...}]}. One balanced entry: the shop in, cash out, and — with instalments — a debt to the seller,
 * which is an ordinary prime-linked loan of the simulation (kind 'seller') and is paid on bills day like any other.
 */
export function openBusiness(st, spec) {
  if (businessOf(st, spec.id)) throw new Error('business: ' + spec.id + ' exists');
  const { price, down } = spec, owed = price - down, h = st.household;
  if (!Number.isSafeInteger(price) || !Number.isSafeInteger(down) || down < 0 || owed < 0 || down > h.cash) throw new Error('business: bad purchase amounts');
  const lines = [['A:business:' + spec.id, price], ['A:cash', -down]]; let loanId = null;
  if (owed > 0) {
    loanId = st.nextLoanId++; const rateBp = st.macro.primeBp + spec.finance.spreadBp;
    st.loans.push({ id: loanId, kind: 'seller', label: 'תשלומים על קניית ' + spec.name, principal: owed, balance: owed, spreadBp: spec.finance.spreadBp, rateBp,
      months: spec.finance.months, monthsLeft: spec.finance.months, payment: spec.payment, start: st.month, missed: 0, paidPrincipal: 0, paidInterest: 0 });
    lines.push(['L:loan:' + loanId, -owed]);
  }
  post(st, 'm' + st.month + ':biz:' + spec.id + ':buy', 'business-buy', 'רכישת ' + spec.name, lines);
  h.cash -= down;
  const a = { id: spec.id, kind: 'business', status: 'active', name: spec.name, type: spec.type, sub: spec.sub, offer: spec.offer, since: st.clock.day, price, book: price,
    loanId, cpiAt: st.macro.cpiPpm, model: { ...spec.model }, liquidation: spec.liquidation, months: 0, total: { rev: 0, net: 0, oneOff: 0 }, last: null, history: [] };
  st.assets.push(a);
  must(schedule(st, { id: 'biz:' + a.id + ':m1', due: st.clock.day + CAL.monthDays, kind: 'biz-month', data: { asset: a.id, k: 1, label: 'תוצאות החודש בחנות' } }));
  for (const e of spec.events) must(schedule(st, { id: 'biz:' + a.id + ':' + e.key, due: Math.max(st.clock.day + 1, e.due), kind: 'biz-event', data: { asset: a.id, ...e } }));
  note(st, 'business-bought', price);
  return a;
}

const EVENT_LABEL = { lease: 'חידוש חוזה השכירות של החנות', equip: 'תקלה בציוד החנות', chain: 'מתחרה חדש ליד החנות', anchor: 'שכן חדש ליד החנות', debt: 'חוב ישן לספק' };
export const eventLabel = (type) => EVENT_LABEL[type] || type;

function onMonth(st, it) {
  const a = businessOf(st, it.data.asset); if (!a || a.status !== 'active') return { text: null };
  const k = it.data.k, r = monthResult(st, a, k), K = (s) => 'm' + st.month + ':biz:' + a.id + ':' + k + ':' + s, h = st.household;
  post(st, K('rev'), 'business', a.name + ' — מחזור החודש', [['A:cash', r.rev], ['I:business', -r.rev]]); h.cash += r.rev;
  let unpaid = 0;
  for (const [key, acct, memo, amt] of [['goods', 'X:business:goods', 'סחורה', r.goods], ['rent', 'X:business:rent', 'שכירות החנות', r.rent],
    ['wages', 'X:business:wages', 'שכר עובד', r.wages], ['other', 'X:business:other', 'חשמל, ביטוח ושונות', r.other], ['tax', 'X:tax', 'מס על רווחי החנות', r.tax]]) {
    unpaid += pay(st, K(key), 'business', a.name + ' — ' + memo, acct, amt).unpaid;
  }
  if (r.partner) unpaid += splitShop(st, a, r).unpaid;
  a.months = k; a.total.rev += r.rev; a.total.net += r.net; a.last = { ...r, day: st.clock.day, unpaid };
  if (st.chapter) { st.chapter.bizNet += r.net; st.chapter.bizRan += 1; }      // read by the goals of the next bills day (sim/goals.js)
  a.history.push([k, r.rev, r.net]); if (a.history.length > 24) a.history.shift();
  must(schedule(st, { id: 'biz:' + a.id + ':m' + (k + 1), due: it.due + CAL.monthDays, kind: 'biz-month', data: { asset: a.id, k: k + 1, label: 'תוצאות החודש בחנות' } }, { late: true }));
  note(st, 'business-month', r.net);
  const eff = r.effortBp < 10000 ? ' · לא הקדשת זמן לחנות, והמחזור נפגע' : r.effortBp > 10000 ? ' · הזמן שהקדשת לחנות הוסיף למחזור' : '';
  return { text: `${a.name} — חודש ${k}: מחזור ${fmt(r.rev)}, ${r.net >= 0 ? 'רווח אחרי מס ' + fmt(r.net) : 'הפסד ' + fmt(-r.net)}${eff}` };
}
function onEvent(st, it) {
  const a = businessOf(st, it.data.asset), d = it.data; if (!a || a.status !== 'active') return { text: null };
  const K = 'm' + st.month + ':biz:' + a.id + ':' + d.key;
  const pc = (bp) => (bp / 100).toFixed(1).replace(/\.0$/, '') + '%';
  if (d.type === 'lease') {
    const up = pctBp(a.model.rent, d.riseBp); a.model.rent += up; note(st, 'business-lease', up);
    return { text: up > 0 ? `חוזה השכירות של ${a.name} חודש: השכירות עלתה ב־${pc(d.riseBp)} ל־${fmt(a.model.rent)} בחודש` : `חוזה השכירות של ${a.name} חודש בלי שינוי במחיר` };
  }
  if (d.type === 'chain' || d.type === 'anchor') {
    const ch = pctBp(a.model.rev, d.bp); a.model.rev += d.type === 'chain' ? -ch : ch; note(st, 'business-area', d.type);
    return { text: d.type === 'chain' ? `רשת גדולה פתחה סניף ליד ${a.name}: המחזור הרגיל ירד ב־${pc(d.bp)}` : `בניין משרדים נפתח ליד ${a.name}: המחזור הרגיל עלה ב־${pc(d.bp)}` };
  }
  const acct = d.type === 'equip' ? 'X:business:repair' : 'X:business:supplier';
  const r = pay(st, K, 'business', a.name + ' — ' + eventLabel(d.type), acct, d.amount); a.total.oneOff += d.amount; note(st, 'business-' + d.type, d.amount);
  return { text: (d.type === 'equip' ? `הציוד ב${a.name} התקלקל והוחלף: ${fmt(d.amount)}` : `ספק דרש חוב ישן של ${a.name}: ${fmt(d.amount)}`) + (r.unpaid > 0 ? ` (מתוכם ${fmt(r.unpaid)} לא שולמו)` : '') };
}
export const handlers = Object.freeze({ 'biz-month': onMonth, 'biz-event': onEvent });

/* ---------------------------------------------------------------- a share in a small partnership (the weekend stand of the story) */
// The low-capital way into a business, open to every background: a share bought with a few thousand shekels — or earned with
// work, for nothing. It is a real asset: it sits in the ledger (A:business:<id>) at what was paid, it counts in the net worth
// at what it could be sold for (STAKE.realBp of the book value), its season counts as months of running a business
// (sim/goals.js), and what it earns is business income, taxed like a shop's profit. The story decides WHEN (the cards of
// content/events/opp_stand.js); every shekel moves here.
export const STAKE = Object.freeze({ realBp: 5000, seasonMonths: 3 });
const stakeOf = (st, id) => { const a = businessOf(st, id); return a && a.kind === 'stake' ? a : null; };
/** Become a partner. amount ≥ 0 (0 = a share earned with work). → the asset | throws on an impossible amount. */
export function openStake(st, { id, name, amount, memo, months = STAKE.seasonMonths }) {
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > st.household.cash) throw new Error('business: bad stake amount');
  const old = businessOf(st, id);
  if (old && old.status === 'active') throw new Error('business: ' + id + ' exists');
  const tag = old ? ':' + ((old.round || 1) + 1) : '';
  post(st, 'm' + st.month + ':biz:' + id + ':stake' + tag, 'business-buy', memo || name, [['A:business:' + id, amount], ['A:cash', -amount]]);
  st.household.cash -= amount;
  const a = { id, kind: 'stake', status: 'active', name, type: id, since: st.clock.day, price: amount, book: amount, liquidation: pctBp(amount, STAKE.realBp),
    season: { from: st.month, until: st.month + months }, round: old ? (old.round || 1) + 1 : 1, total: { in: 0, net: 0 }, last: null };
  if (old) st.assets[st.assets.indexOf(old)] = a; else st.assets.push(a);
  note(st, 'stake-bought', amount);
  return a;
}
/**
 * The end of a season for a partner who stays: `value` is what the share is worth now.
 * More than the book value → the difference is paid out as business income (taxed like a shop's profit);
 * less → the share is written down to it. → {profit, tax, net, writeDown}
 */
export function yieldStake(st, id, value, memo) {
  const a = stakeOf(st, id); if (!a || a.status !== 'active') return { profit: 0, tax: 0, net: 0, writeDown: 0 };
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('business: bad stake value');
  const K = 'm' + st.month + ':biz:' + id + ':yield:' + a.round;
  let profit = 0, tax = 0, writeDown = 0;
  if (value > a.book) {
    profit = value - a.book; tax = taxOn(profit);
    post(st, K, 'business', memo || a.name, [['A:cash', profit - tax], ['X:tax', tax], ['I:business', -profit]]); st.household.cash += profit - tax;
  } else if (value < a.book) {
    writeDown = a.book - value;
    post(st, K, 'business', memo || a.name, [['X:business:writeoff', writeDown], ['A:business:' + id, -writeDown]]);
    a.book = value; a.liquidation = pctBp(value, STAKE.realBp);
  }
  const net = profit - tax;
  a.total.in += net; a.total.net += net - writeDown; a.last = { m: st.month, day: st.clock.day, net, writeDown };
  if (st.chapter) { st.chapter.bizNet += net; st.chapter.bizRan += 1; }
  note(st, 'stake-season', net - writeDown);
  return { profit, tax, net, writeDown };
}
/** Leave the partnership for `back` (0 = the share is gone). A gain over the book value is taxed business income; a shortfall is written off. */
export function closeStake(st, id, back, memo) {
  const a = stakeOf(st, id); if (!a || a.status !== 'active') return { back: 0, gain: 0, tax: 0, writeOff: 0 };
  if (!Number.isSafeInteger(back) || back < 0) throw new Error('business: bad stake payout');
  const gain = Math.max(0, back - a.book), tax = gain > 0 ? taxOn(gain) : 0, writeOff = Math.max(0, a.book - back);
  const lines = [['A:cash', back - tax], ['A:business:' + id, -a.book]];
  if (gain > 0) lines.push(['X:tax', tax], ['I:business:sale', -gain]); if (writeOff > 0) lines.push(['X:business:writeoff', writeOff]);
  post(st, 'm' + st.month + ':biz:' + id + ':out:' + a.round, 'business-close', memo || a.name, lines); st.household.cash += back - tax;
  a.status = 'closed'; endForAsset(st, a.id); a.book = 0; a.liquidation = 0; a.closed = st.clock.day; a.total.in += back - tax; a.last = { m: st.month, day: st.clock.day, net: gain - tax, writeDown: writeOff };
  if (st.chapter && gain > 0) { st.chapter.bizNet += gain - tax; st.chapter.bizRan += 1; }
  note(st, 'stake-closed', back - tax);
  return { back: back - tax, gain, tax, writeOff };
}

/** What closing the shop today would give and cost. Changes nothing. */
export function closeQuote(st, id) {
  const a = businessOf(st, id); if (!a || a.status !== 'active' || a.kind !== 'business') return null;
  const lease = a.model.rent * RUN.breakLeaseMonths;
  return { proceeds: a.liquidation, writeOff: a.book - a.liquidation, lease, net: a.liquidation - lease, loanLeft: a.loanId != null ? (st.loans.find((l) => l.id === a.loanId) || { balance: 0 }).balance : 0 };
}
/**
 * Close the shop: stock and equipment are sold for their liquidation value, the rest of the book value is written off, the
 * lease is ended for one month's rent. A debt to the seller stays a debt. → {ok:true, ...quote} | {ok:false, reason}
 */
export function closeBusiness(st, id) {
  const a = businessOf(st, id); if (!a) return { ok: false, reason: 'no-business' };
  if (a.status !== 'active') return { ok: false, reason: 'closed' };
  if (a.kind !== 'business') return { ok: false, reason: 'no-business' };
  if (rulesOf(st).v6) closeWithShop(st);                       // [ch6] the second branch goes first: its stock is sold and its lease left
  const q = closeQuote(st, id), K = 'm' + st.month + ':biz:' + a.id + ':close';
  const lines = [['A:cash', q.proceeds], ['A:business:' + a.id, -a.book]];
  lines.push(q.writeOff >= 0 ? ['X:business:writeoff', q.writeOff] : ['I:business:sale', q.writeOff]);
  post(st, K, 'business-close', 'סגירת ' + a.name, lines); st.household.cash += q.proceeds;
  pay(st, K + '-lease', 'business', a.name + ' — סיום חוזה השכירות', 'X:business:rent', q.lease);
  a.status = 'closed'; endForAsset(st, a.id); a.book = 0; a.closed = st.clock.day;
  // everything that was waiting for this shop leaves the queue: its monthly results, its hidden events, and the follow-up
  // signal the scene scheduled at the purchase (a 'signal' item carries the asset one level deeper)
  for (const it of st.clock.items.filter((x) => x.data && (x.data.asset === a.id || (x.data.data && x.data.data.asset === a.id)))) cancel(st, it.id);
  signal(st, 'biz:' + a.id + ':closed', 'business.closed', { asset: a.id, months: a.months });
  note(st, 'business-closed', q.proceeds);
  return { ok: true, ...q };
}
