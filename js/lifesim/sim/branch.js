// מסלול חיים — chapter 6: THE SECOND BRANCH (08-CHAPTERS-4-9 G1–G9). Pure: state in, state mutated; no DOM, no wall clock, no stream.
// A second location of the player's business. It is an ASSET of its own (kind 'stake', type 'branch', ledger A:business:<id>) with a lease
// (a contract of kind 'lease', sim/contracts.js), a monthly result that is its own clock item (`branch-month`, which schedules its successor
// like the shop does) and, if the owner wants one, a manager — an employee of chapter 5 who is promoted into the branch (e.shop = the branch),
// or a new hire. What this file adds to what the player already knows:
//   • opening costs: a fit-out, a first stock and a deposit (rents) — all capitalised (book value), and what they fetch when the place is given up is less
//   • a slow start: the turnover climbs over `rampMonths`; a branch near the first shop takes some of its customers (cannibalisation, growing with the ramp)
//   • the stock is split between the two places (`split`): the branch's turnover and the first shop's loss; a change costs a little and is allowed once a quarter
//   • time: a month in which the owner visits costs `visit` blocks (+ travel for a far place) taken from the blocks of "work on the side" that the first shop also uses
//   • "who decides when the owner is not there": without a manager the turnover is the owner's presence; with one it has a floor, a boost — and a chance
//     (a hash of the seed, the branch and the month — never a stream) that the manager decides something costly alone, which is much rarer when the owner came by
//   • the partner of chapter 4 (if any) takes the same percentage of the branch's profit unless the owner paid to keep it alone; the payroll of chapter 5 is per place
//   • closing: stock and fit-out are sold for a fraction, the deposit returns, leaving the lease at once costs `leaseExitMonths` rents — so opening and closing can never make money
// MONEY: every posting is through the ledger, keyed `m<month>:br:<id>:<k>:<line>` (a repeated key throws); a bill that cannot be paid is an unpaid bill (sim/credit.js pay).
// state.world.branch = {v, round, c: counters of the chapter, pending}  (exists once a branch was proposed)   asset.br = the branch's own fields (see openBranch)
import { post } from '../ledger.js';
import { schedule, cancel } from '../clock.js';
import { CAL } from '../content/calendar.js';
import { ECON, rulesOf } from '../content/economy.js';
import { BRANCH as B } from '../content/branch.js';
import { fmt, S, mulDiv, pctBp } from '../money.js';
import { hashStr } from '../rng.js';
import { propose as proposeContract, confirm as confirmContract, end as endContract, contractOf } from './contracts.js';
import { pay } from './credit.js';
import { draw } from './invest.js';
import { taxOn } from './work.js';
import { note } from './util.js';
import { activeStaff, hire as hireStaff, canHire, raise as raiseStaff, mood as moodStaff, monthCost, nameOf, sync as syncStaff } from './staff.js';
import { seasonBp, activeBusiness } from './business.js';        // (a cycle: used inside functions only)
import { cutOf } from './partnership.js';

const MD = CAL.monthDays, ITEM = 'branch-month';
export const branchOf = (st) => (Array.isArray(st.assets) ? st.assets.find((a) => a && a.type === 'branch' && a.status === 'active') || null : null);
export const branchWorld = (st) => (st.world && st.world.branch) || null;
const ensure = (st) => { const w = st.world; if (!w.branch) w.branch = { v: 1, round: 0, pending: null, c: { run: 0, best: 0, both: 0, bothBest: 0, open: 0, blunders: 0, lastBlunder: -1, closed: 0, red: 0 } }; return w.branch; };
const opened = (st) => !!(rulesOf(st).v6 && st.world && st.world.opened && st.world.opened[6] != null);
const ix = (st, shekels) => mulDiv(S(shekels), st.macro.cpiPpm, 1000000);
const idx = (st, a, x) => mulDiv(x, st.macro.cpiPpm, a.cpiAt);
const roomLeft = (st) => st.household.cash;

/* ---------------------------------------------------------------- the quote and the opening */
/** What opening a branch on `site` would cost and mean today. Changes nothing. → {ok, reason?, site, rev, rent, fit, stock, dep, total, lines} */
export function quote(st, site, split = 'even') {
  const T = B.sites[site], shop = activeBusiness(st), SP = B.splits[split];
  if (!T || !SP) return { ok: false, reason: 'bad-spec' };
  if (!shop || shop.kind !== 'business') return { ok: false, reason: 'no-business' };
  const rev = pctBp(mulDiv(shop.model.rev, st.macro.cpiPpm, shop.cpiAt), T.revBp), rent = Math.max(pctBp(mulDiv(shop.model.rent, st.macro.cpiPpm, shop.cpiAt), T.rentBp), ix(st, B.rentMin));
  const wages = mulDiv(shop.model.wages, st.macro.cpiPpm, shop.cpiAt), other = mulDiv(shop.model.other, st.macro.cpiPpm, shop.cpiAt) + ix(st, T.shared);
  const fit = ix(st, T.fit), stock = pctBp(rev, shop.model.cogsBp) * B.stockMonths, dep = rent * B.depositMonths, total = fit + stock + dep;
  const lines = [`שכירות: ${fmt(rent)} בחודש, והודעה מראש של ${B.leaseNotice} חודשים. יציאה מיידית מההסכם עולה ${B.leaseExitMonths} חודשי שכירות (${fmt(rent * B.leaseExitMonths)}).`,
    `פתיחה: התאמת המקום ${fmt(fit)}, מלאי ראשון ${fmt(stock)} ופיקדון ${fmt(dep)} (הפיקדון חוזר כשההסכם נגמר). סך הכול ${fmt(total)}.`,
    `המחזור מתחיל נמוך ועולה במשך ${T.rampMonths} חודשים. ${T.travel ? 'כל חודש שבו מגיעים לשם עולה בלוק נסיעה.' : 'קרוב לחנות: חלק מהלקוחות שלה יעברו לכאן.'} (${B.splits[split].name}.)`,
    `אם נסגר: המלאי והציוד נמכרים בחלק מהמחיר, והפיקדון חוזר. (${'הנחת סימולציה'}.)`];
  return { ok: true, site, split, rev, rent, wages, other, cogsBp: shop.model.cogsBp, fit, stock, dep, total, lines };
}
/** May this life open a branch now? → {ok:true} | {ok:false, reason: 'rules'|'chapter'|'inactive'|'arrangement'|'no-business'|'open'|'rounds'|'cannot-afford'|'bad-spec'} */
export function canOpen(st, site = 'near', split = 'even') {
  if (!rulesOf(st).v6) return { ok: false, reason: 'rules' };
  if (!opened(st)) return { ok: false, reason: 'chapter' };
  if (st.status !== 'active') return { ok: false, reason: 'inactive' };
  if (st.arrangement) return { ok: false, reason: 'arrangement' };
  if (branchOf(st)) return { ok: false, reason: 'open' };
  const w = branchWorld(st); if (w && w.round >= B.maxRounds) return { ok: false, reason: 'rounds' };
  const q = quote(st, site, split); if (!q.ok) return q;
  if (q.total > roomLeft(st)) return { ok: false, reason: 'cannot-afford' };
  return { ok: true };
}
const idOf = (round) => 'branch6' + 'ab'[round - 1];
/**
 * PROPOSE (deterministic: the same site and split name the same proposal for ever; a second call returns it) → {ok, proposal:{id, lines, total, repeat?}} | {ok:false, reason}
 * `partner`: 'all' (the partner of the shop takes the same share of the branch) | 'own' (the owner pays `ownFee` to keep it alone) | null
 */
export function proposeOpen(st, site, split = 'even', partner = null) {
  const w0 = branchWorld(st), p0 = w0 && w0.pending;
  if (p0 && p0.site === site && p0.split === split && p0.round === (w0.round + 1)) return { ok: true, repeat: true, proposal: { id: p0.id, total: p0.total, lines: quote(st, site, split).lines } };
  const can = canOpen(st, site, split); if (!can.ok) return can;
  const w = ensure(st), q = quote(st, site, split), round = w.round + 1, cut = cutOf(st, activeBusiness(st));
  const id = 'bp' + (hashStr(st.seed + ':br6:' + round + ':' + site + ':' + split) >>> 0).toString(36).slice(0, 8);
  w.pending = { id, site, split, round, total: q.total, partner: cut ? (partner === 'own' ? 'own' : 'all') : null, done: null };
  return { ok: true, proposal: { id, total: q.total, lines: q.lines } };
}
/** CONFIRM: applies ONCE. A repeat returns the stored result. → {ok:true, id, repeat?} | {ok:false, reason} */
export function confirmOpen(st, pid) {
  const w = branchWorld(st), p = w && w.pending; if (!p || p.id !== pid) return { ok: false, reason: 'no-proposal' };
  if (p.done) return { ...p.done, repeat: true };
  const can = canOpen(st, p.site, p.split); if (!can.ok) return can;
  const shop = activeBusiness(st), q = quote(st, p.site, p.split), T = B.sites[p.site], id = idOf(p.round), cut = cutOf(st, shop);
  const pr = proposeContract(st, { tag: 'br6:' + p.round, kind: 'lease', party: 'landlord', dir: 'pay', monthly: q.rent, noticeMonths: B.leaseNotice, exitPenalty: q.rent * B.leaseExitMonths, asset: id, label: 'הסניף השני' });
  if (!pr.ok) return { ok: false, reason: 'contract-' + pr.reason };
  const cf = confirmContract(st, pr.proposal.id); if (!cf.ok) return { ok: false, reason: 'contract-' + cf.reason };
  const book = q.total, K = (line) => 'm' + st.month + ':br:' + id + ':0:' + line;
  post(st, K('open'), 'branch-open', 'פתיחת הסניף השני — התאמה, מלאי ופיקדון', [['A:business:' + id, book], ['A:cash', -book]]); st.household.cash -= book;
  const partner = cut ? p.partner : null;
  if (partner === 'own') pay(st, K('own'), 'branch', 'השותף — הסניף נשאר רק שלך', 'X:partnership:share', ix(st, B.ownFee));
  const a = { id, kind: 'stake', type: 'branch', status: 'active', name: 'הסניף השני', sub: (hashStr(st.seed + ':br6sub:' + p.round) >>> 0) & 0xfffff, since: st.clock.day, price: book, book, liquidation: 0, cpiAt: st.macro.cpiPpm,
    model: { rev: q.rev, cogsBp: q.cogsBp, rent: q.rent, wages: q.wages, other: q.other }, breakLease: B.leaseExitMonths, months: 0, round: p.round, total: { in: 0, net: 0, rev: 0 }, last: null, history: [],
    br: { site: p.site, split: p.split, splitAt: st.month, visit: 0, cid: pr.proposal.id, parts: { fit: q.fit, stock: q.stock, dep: q.dep }, mgr: null, mgrLeft: null, partner,
      rivalK: B.rival.from + ((hashStr(st.seed + ':br6rival:' + p.round) >>> 0) % B.rival.span), rival: null, sat: -1, mood: 0 } };
  a.liquidation = liquidOf(a);
  st.assets.push(a); w.round = p.round;
  const r = schedule(st, { id: 'br:' + id + ':m1', due: st.clock.day + MD, kind: ITEM, data: { asset: id, k: 1, label: 'תוצאות הסניף השני' } });
  if (!r.ok) throw new Error('branch: could not schedule (' + r.reason + ')');
  p.done = { ok: true, id };
  note(st, 'branch-opened', T.id);
  return { ok: true, id };
}
const liquidOf = (a) => pctBp(a.br.parts.fit, B.fitLiqBp) + pctBp(a.br.parts.stock, B.stockLiqBp) + a.br.parts.dep;

/* ---------------------------------------------------------------- the manager */
const mgrOf = (st, a) => activeStaff(st).find((e) => e.shop === a.id) || null;
/** Appoint the manager: an employee of the first shop (slot 'f' or 'm') is promoted into the branch, or a free slot is hired. → {ok, kind: 'promoted'|'hired', slot} | {ok:false, reason} */
export function appoint(st, slot) {
  const a = branchOf(st); if (!a) return { ok: false, reason: 'no-branch' };
  if (mgrOf(st, a)) return { ok: false, reason: 'has-manager' };
  const shop = activeBusiness(st), e = activeStaff(st).find((x) => x.slot === slot && shop && x.shop === shop.id);
  let kind = 'promoted';
  if (!e) { const h = hireStaff(st, slot); if (!h.ok) return { ok: false, reason: h.reason }; kind = 'hired'; }
  const m = activeStaff(st).find((x) => x.slot === slot); if (!m) return { ok: false, reason: 'no-employee' };
  m.shop = a.id; if (kind === 'promoted') raiseStaff(st, slot, B.promoteRaiseBp); else moodStaff(st, slot, 1);
  a.br.mgr = { slot, kind, since: st.month }; a.br.mgrLeft = null; a.br.mood = 0;
  note(st, 'branch-manager', kind);
  return { ok: true, kind, slot };
}
const sync = (st, a) => {
  syncStaff(st);
  if (a.br.mgr && !activeStaff(st).some((e) => e.shop === a.id && e.slot === a.br.mgr.slot)) { a.br.mgr = null; a.br.mgrLeft = st.month; note(st, 'branch-manager-left', a.id); }
};
/** The owner's visits a month (0–2 blocks): the plan. The branch takes them from the blocks of the shop. */
export function setVisit(st, n) {
  const a = branchOf(st); if (!a) return { ok: false, reason: 'no-branch' };
  if (!Number.isSafeInteger(n) || n < 0 || n > 2) return { ok: false, reason: 'bad-spec' };
  a.br.visit = n; return { ok: true, visit: n };
}
/** Blocks of the month the branch takes from the owner's side blocks (the visits and the travel of a far place; nothing if there is no visit). */
export const branchBlocks = (st) => { const a = branchOf(st); if (!a || a.br.visit <= 0) return 0; const side = st.time && st.time.last ? st.time.last.blocks.side | 0 : 99; return Math.min(a.br.visit + B.sites[a.br.site].travel, side); };
const visitNow = (st, a) => { if (a.br.visit <= 0) return 0; const side = st.time && st.time.last ? st.time.last.blocks.side | 0 : 99; return Math.max(0, Math.min(a.br.visit, side - B.sites[a.br.site].travel)); };
/** How the stock is split between the two places (once a quarter; costs a little, so that moving it back and forth never pays). */
export function setSplit(st, split) {
  const a = branchOf(st); if (!a) return { ok: false, reason: 'no-branch' };
  if (!B.splits[split]) return { ok: false, reason: 'bad-spec' };
  if (a.br.split === split) return { ok: true, repeat: true };
  if (st.month - a.br.splitAt < B.moveEvery) return { ok: false, reason: 'too-soon' };
  pay(st, 'm' + st.month + ':br:' + a.id + ':split:' + a.br.splitAt + ':' + split, 'branch', 'העברת מלאי בין הסניף לחנות', 'X:business:other', ix(st, B.moveCost));
  a.br.split = split; a.br.splitAt = st.month; return { ok: true, split };
}
/** The rival (a hashed month of the branch's life): the owner answers once. how: 'price' (a price cut) | 'service' (a block of service) | 'ignore'. */
export function answerRival(st, how) {
  const a = branchOf(st), r = a && a.br.rival; if (!r || r.how) return { ok: false, reason: 'no-rival' };
  if (!['price', 'service', 'ignore'].includes(how)) return { ok: false, reason: 'bad-spec' };
  if (how === 'price') { pay(st, 'm' + st.month + ':br:' + a.id + ':rival', 'branch', 'מבצע מול המתחרה', 'X:business:other', ix(st, B.rival.priceCost)); r.bp = B.rival.priceBp; }
  if (how === 'service') { r.bp = B.rival.serviceBp; a.br.serviceDebt = (a.br.serviceDebt | 0) + B.rival.serviceBlocks; }
  r.how = how; return { ok: true, how, bp: r.bp };
}
/** An opening promotion (once per branch): a small cost now, a little more turnover for `promoMonths`. */
export function promo(st) {
  const a = branchOf(st); if (!a) return { ok: false, reason: 'no-branch' };
  if (a.br.promo != null) return { ok: false, reason: 'used' };
  pay(st, 'm' + st.month + ':br:' + a.id + ':promo', 'branch', 'מבצע פתיחה בסניף', 'X:business:other', ix(st, B.promo.cost)); a.br.promo = a.months + 1; return { ok: true };
}
/** A lease rise the landlord asks for: the rent goes up by `bp` (the contract's monthly amount; the notice and the penalty follow it). */
export function riseRent(st, bp = B.rentRiseBp) {
  const a = branchOf(st), c = a && contractOf(st, a.br.cid); if (!c || c.status !== 'active') return { ok: false, reason: 'no-branch' };
  if (!Number.isSafeInteger(bp) || bp < 0 || bp > 3000) return { ok: false, reason: 'bad-spec' };
  c.terms.monthly += pctBp(c.terms.monthly, bp); c.terms.exitPenalty = c.terms.monthly * B.leaseExitMonths; a.br.rise = (a.br.rise | 0) + 1; return { ok: true, rent: c.terms.monthly };
}
/** The board square (content/board.js): the owner sits with the manager (way 'a'), or trusts the manager (way 'b'). */
export function onBoardChoice(st, way) { const a = branchOf(st); if (!a) return; if (way === 'a') { a.br.sat = st.month; const m = mgrOf(st, a); if (m) moodStaff(st, m.slot, 1); } }

/* ---------------------------------------------------------------- the month */
const rampBp = (T, k) => Math.min(10000, T.rampStartBp + Math.floor((10000 - T.rampStartBp) * Math.min(k - 1, T.rampMonths) / T.rampMonths));
const rentOf = (st, a) => { const c = contractOf(st, a.br.cid); return c && c.status === 'active' ? c.terms.monthly : 0; };
/** The result of month `k` as it would be posted now. Changes nothing. */
export function monthResult(st, a, k = a.months + 1) {
  const br = a.br, T = B.sites[br.site], e = mgrOf(st, a), v = visitNow(st, a), demand = ECON.v5.bizDemandBp[st.macro.regime] || 10000;
  let own = B.visitBp[v], boost = 0, blunder = 0;
  const present = v > 0 || br.sat === st.month;
  if (e) {
    const trial = e.months < 3, floor = trial ? B.mgrTrialFloorBp : B.mgrFloorBp[e.slot];
    own = Math.max(own, floor); if (!e.abs) boost = trial ? B.mgrBoostBp[e.slot] >> 1 : B.mgrBoostBp[e.slot]; else own -= 600;
    const chance = Math.floor(B.blunderBp[e.slot] * (trial ? B.trialBlunderMul / 10 : 1) / (present ? B.presentDiv : 1));
    if (draw(st, 'br:blunder:' + a.id + ':' + k) * 10000 < chance) blunder = pctBp(rentOf(st, a) || a.model.rent, B.blunderRentMul);
  }
  const dip = !e && br.mgrLeft != null && st.month - br.mgrLeft < B.mgrLeftDipBp.length ? B.mgrLeftDipBp[st.month - br.mgrLeft] : 0;
  const rv = br.rival && k >= br.rival.from && k <= br.rival.until ? br.rival.bp : 0;
  const pr = br.promo != null && k >= br.promo && k < br.promo + B.promo.months ? B.promo.bp : 0;
  let rev = pctBp(pctBp(pctBp(idx(st, a, a.model.rev), seasonBp(a.sub, k)), rampBp(T, k + 0)), B.splits[br.split].fillBp); rev = pr ? pctBp(rev, 10000 + pr) : rev;
  rev = pctBp(pctBp(pctBp(pctBp(rev, own + boost), demand), 10000 - dip), 10000 - rv);
  const goods = pctBp(rev, a.model.cogsBp), rent = rentOf(st, a), wages = e ? 0 : idx(st, a, a.model.wages), other = idx(st, a, a.model.other), staff = e ? monthCost(e) : 0;
  const profit0 = rev - goods - rent - wages - other - staff - blunder, shop = activeBusiness(st), cut = br.partner === 'all' && shop ? cutOf(st, shop) : null;
  const share = cut && profit0 > 0 ? pctBp(profit0, cut.shareBp) : 0, profit = profit0 - share, tax = profit > 0 ? taxOn(profit) : 0;
  return { k, rev, goods, rent, wages, other, blunder, staff, profit, tax, net: profit - tax, share, visit: v, managed: !!e, ramp: rampBp(T, k), ...(cut ? { partner: cut.id } : {}) };
}
function onMonth(st, it) {
  const a = st.assets.find((x) => x && x.id === it.data.asset && x.type === 'branch'); if (!a || a.status !== 'active') return { text: null };
  sync(st, a);
  const c0 = contractOf(st, a.br.cid); if (!c0 || c0.status !== 'active') { closeBranch(st, 'lease'); return { text: 'הסניף נסגר: הסכם השכירות הסתיים' }; }
  const k = it.data.k, br = a.br;
  if (k === br.rivalK && !br.rival) { br.rival = { from: k, until: k + B.rival.months - 1, bp: B.rival.bp, how: null }; note(st, 'branch-rival', a.id); }
  const r = monthResult(st, a, k), K = (s) => 'm' + st.month + ':br:' + a.id + ':' + k + ':' + s, h = st.household;
  post(st, K('rev'), 'branch', a.name + ' — מחזור החודש', [['A:cash', r.rev], ['I:business', -r.rev]]); h.cash += r.rev;
  let unpaid = 0;
  for (const [key, acct, memo, amt] of [['goods', 'X:business:goods', 'סחורה', r.goods], ['wages', 'X:business:wages', 'שכר עובד', r.wages], ['other', 'X:business:other', 'חשמל, משלוחים ושונות', r.other],
    ['mistake', 'X:business:mistake', 'החלטה יקרה של המנהל', r.blunder], ['tax', 'X:tax', 'מס על רווחי הסניף', r.tax]]) unpaid += pay(st, K(key), 'branch', a.name + ' — ' + memo, acct, amt).unpaid;
  if (r.share > 0) unpaid += pay(st, K('share'), 'branch', a.name + ' — חלק השותף ברווח', 'X:partnership:share', r.share).unpaid;
  if (br.serviceDebt > 0) br.serviceDebt = 0;
  a.months = k; a.total.rev += r.rev; a.total.net += r.net; a.total.in += r.net; a.last = { ...r, day: st.clock.day, m: st.month, unpaid };
  a.history.push([k, r.rev, r.net]); if (a.history.length > 24) a.history.shift();
  const w = ensure(st), c = w.c, ok = r.net >= 0 && unpaid === 0, shop = activeBusiness(st);
  c.run = ok && r.managed && r.visit <= B.maxVisit ? c.run + 1 : 0; if (c.run > c.best) c.best = c.run;
  c.both = ok && shop && shop.last && shop.last.net >= 0 ? c.both + 1 : 0; if (c.both > c.bothBest) c.bothBest = c.both;
  if (k > c.open) c.open = k;
  c.red = r.net < 0 ? c.red + 1 : 0;
  if (r.blunder > 0) { c.blunders += 1; c.lastBlunder = st.month; }
  if (st.chapter) { st.chapter.bizNet += r.net; st.chapter.bizRan += 1; }
  schedule(st, { id: 'br:' + a.id + ':m' + (k + 1), due: it.due + MD, kind: ITEM, data: { asset: a.id, k: k + 1, label: 'תוצאות הסניף השני' } }, { late: true });
  note(st, 'branch-month', r.net);
  return { text: `${a.name} — חודש ${k}: מחזור ${fmt(r.rev)}, ${r.net >= 0 ? 'רווח אחרי מס ' + fmt(r.net) : 'הפסד ' + fmt(-r.net)}${r.blunder > 0 ? ' · המנהל החליט לבד החלטה שעלתה ' + fmt(r.blunder) : ''}` };
}
export const handlers = Object.freeze({ [ITEM]: onMonth });

/* ---------------------------------------------------------------- closing */
/** What closing today would give and cost. Changes nothing. */
export function closeQuote(st) {
  const a = branchOf(st); if (!a) return null;
  const proceeds = liquidOf(a), c = contractOf(st, a.br.cid), penalty = c && c.status === 'active' ? c.terms.exitPenalty : 0;
  return { id: a.id, proceeds, writeOff: a.book - proceeds, penalty, net: proceeds - penalty, book: a.book };
}
/** Close the branch: stock and fit-out are sold, the deposit returns, the lease is left (the penalty), the manager goes back to the shop. why: 'player' | 'shop' | 'lease'. → {ok, ...quote} */
export function closeBranch(st, why = 'player') {
  const a = branchOf(st); if (!a) return { ok: false, reason: 'no-branch' };
  const q = closeQuote(st), K = 'm' + st.month + ':br:' + a.id + ':close', shop = activeBusiness(st);
  post(st, K, 'branch-close', 'סגירת ' + a.name, [['A:cash', q.proceeds], ['A:business:' + a.id, -a.book], ['X:business:writeoff', q.writeOff]]); st.household.cash += q.proceeds;
  const c = contractOf(st, a.br.cid); if (c && c.status === 'active') endContract(st, c.id, 'exit', { immediate: true });
  const m = mgrOf(st, a); if (m) m.shop = shop && shop.id !== a.id ? shop.id : m.shop;
  for (const it of st.clock.items.filter((x) => x.data && x.data.asset === a.id)) cancel(st, it.id);
  a.status = 'closed'; a.book = 0; a.liquidation = 0; a.closed = st.clock.day; a.br.mgr = null; a.br.why = why;
  ensure(st).c.closed += 1; note(st, 'branch-closed', q.proceeds);
  return { ok: true, ...q, why };
}
/** The first shop is being closed (sim/business.js closeBusiness, a collapse, a guarantee called): the branch goes first, its stock sold, before anything is written off. */
export const closeWithShop = (st) => (branchOf(st) ? closeBranch(st, 'shop') : null);

/* ---------------------------------------------------------------- what the shop reads (sim/business.js) */
/** What the branch does to the first shop's turnover (bp, 10000 = nothing): customers who go to the near place and the stock that moved. */
export function shopBp(st, shop) {
  const a = branchOf(st); if (!a || !shop || shop.kind !== 'business') return 10000;
  const T = B.sites[a.br.site], prog = Math.min(10000, Math.floor(10000 * a.months / T.rampMonths));
  return 10000 - pctBp(T.cannibalBp, prog) - B.splits[a.br.split].shopBp;
}

/* ---------------------------------------------------------------- the story and the screens */
/** The story's one door (ctx.branch.act). op: 'open' (site, split) · 'mgr' (slot) · 'visit' (0–2) · 'split' · 'rival' (how) · 'rent' (bp) · 'close' · 'mood' (delta) · 'own' (the partner is paid to keep the branch alone, before opening). */
export function act(st, op, arg, arg2) {
  if (op === 'open') { const p = proposeOpen(st, arg, arg2 || 'even', 'all'); return p.ok ? confirmOpen(st, p.proposal.id) : p; }
  if (op === 'openOwn') { const p = proposeOpen(st, arg, arg2 || 'even', 'own'); return p.ok ? confirmOpen(st, p.proposal.id) : p; }
  if (op === 'mgr') return appoint(st, arg);
  if (op === 'visit') return setVisit(st, arg | 0);
  if (op === 'split') return setSplit(st, arg);
  if (op === 'rival') return answerRival(st, arg);
  if (op === 'rent') return riseRent(st, arg || B.rentRiseBp);
  if (op === 'promo') return promo(st);
  if (op === 'close') return closeBranch(st, 'player');
  if (op === 'mood') { const a = branchOf(st), m = a && mgrOf(st, a); return { ok: !!m && moodStaff(st, m.slot, arg | 0) }; }
  return { ok: false, reason: 'bad-op' };
}
/** Numbers for the story's condition language: brMonths · brRun · brBlunderAgo (months since a manager's costly decision; 99 = never) · brVisit. null = not mine. */
export function storyValue(key, st) {
  const a = branchOf(st), w = branchWorld(st);
  switch (key) {
    case 'brMonths': return a ? a.months : 0;
    case 'brRun': return w ? w.c.run : 0;
    case 'brBlunderAgo': return w && w.c.lastBlunder >= 0 ? st.month - w.c.lastBlunder : 99;
    case 'brVisit': return a ? a.br.visit : 0;
    case 'brRed': return w ? w.c.red : 0;
    default: return null;
  }
}
/** Atoms: branch (one runs) · brFree (one can be opened) · brMgr / brNoMgr · brRival (a rival is open and unanswered) · brFar / brNear · brPartner (the branch pays a partner's share) · brCanMgr:f / brCanMgr:m · brClosed. null = not mine. */
export function storyAtom(c, st) {
  const [k, x] = c.split(':'), a = branchOf(st), w = branchWorld(st);
  switch (k) {
    case 'branch': return !!a;
    case 'brFree': return canOpen(st, 'near').ok;
    case 'brFreeFar': return canOpen(st, 'far').ok;
    case 'brOpenable': return canOpen(st, 'near').reason === 'cannot-afford' || canOpen(st, 'near').ok;
    case 'brMgr': { const m = a && mgrOf(st, a); return !!m && (x == null || m.slot === x); }
    case 'brNoMgr': return !!a && !mgrOf(st, a);
    case 'brRival': return !!a && !!a.br.rival && !a.br.rival.how && a.months >= a.br.rival.from;
    case 'brFar': return !!a && a.br.site === 'far';
    case 'brNear': return !!a && a.br.site === 'near';
    case 'brPartner': return !!a && a.br.partner === 'all';
    case 'brCanMgr': return !!a && !mgrOf(st, a) && (activeStaff(st).some((e) => e.slot === x && !(e.shop === a.id)) || canHire(st, x, true).ok);
    case 'brClosed': return !!w && w.c.closed > 0 && !a;
    default: return null;
  }
}
/** The branch of the board and the status screen. Read only. → null | {id, name, months, site, siteName, split, visit, ramp, manager, last, book, realisable, close, rent, text} */
export function view(st) {
  const a = branchOf(st); if (!a) return null;
  const m = mgrOf(st, a), T = B.sites[a.br.site], q = closeQuote(st), rent = rentOf(st, a);
  return { id: a.id, name: a.name, months: a.months, site: a.br.site, siteName: T.name, split: a.br.split, visit: a.br.visit, ramp: a.months < T.rampMonths, manager: m ? { name: nameOf(st, m), slot: m.slot, kind: a.br.mgr ? a.br.mgr.kind : 'promoted' } : null,
    last: a.last, book: a.book, realisable: Math.max(0, a.liquidation - a.model.rent * B.leaseExitMonths), close: q, rent, rival: a.br.rival && !a.br.rival.how && a.months >= a.br.rival.from,
    text: `${a.name} ${T.name} · ${m ? 'מנהל: ' + nameOf(st, m) : B_WORDS.noManager} · שכירות ${fmt(rent)} בחודש` };
}
const B_WORDS = { noManager: 'בלי מנהל' };
export { problems } from './branch_check.js';
