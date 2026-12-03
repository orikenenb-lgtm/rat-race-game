// מסלול חיים — CHAPTER 4: THE PARTNERSHIP (08-CHAPTERS-4-9 §4, G6–G9). A contract of kind 'partnership' (sim/contracts.js) with a `pt` record:
//   mode 'shop'     the partner joins the player's shop: capital (goes into the shop: book + liquidation, a debt to the partner in the ledger,
//                   L:partner:<id>) and/or work (a draw every month, a better turnover, no penalty for the owner's missing hours); the shop's
//                   monthly result is split on the shop's own bills day (sim/business.js monthResult → splitShop)
//   mode 'venture'  a joint venture: an asset of its own (kind 'stake', type 'venture', A:business:<id>) with a pool of capital; every month
//                   hands a result of the pool (a hash of the seed, the venture and the month — no stream); the partner's side is off the books
//   terms           shareBp = the partner's share of the profit · noticeMonths (written only) · pt.multiple · pt.decide 'joint' | 'owner'
//   decisions       one shared decision a quarter (clock item 'pt-quarter'): pay the partner's share out, or leave it in the business (it joins
//                   his capital — and the floor of his exit price); a joint decision the two do not agree on is a DISPUTE: mediation (a fixed
//                   fee, written agreements only) or giving way; a dispute still open at the next quarter ends the partnership
//   exit            price = max(share × (average profit of the last 6 months × multiple), the exiter's remaining capital); a written clause serves
//                   `noticeMonths` first; "no paper" ends at once, costs +premium to whoever pays and counts as a breach
// Money: only the ledger (keys m<month>:ctr:<id>:<k>:<line>, G6). Entering and leaving cannot make money: capital in = a debt of the same size, the
// exit pays the capital back, only a positive average profit adds the goodwill. Pure; a repeat of any call returns what it returned.
import { post } from '../ledger.js';
import { schedule, cancel } from '../clock.js';
import { CAL } from '../content/calendar.js';
import { ECON, rulesOf } from '../content/economy.js';
import { hashStr, mix32 } from '../rng.js';
import { pctBp, fmt, S, indexed } from '../money.js';
import * as K from './contracts.js';
import { pay, livingCost } from './credit.js';
import { taxOn } from './work.js';
import { note } from './util.js';
import { activeBusiness } from './business.js';             // (a cycle with business.js: used inside functions only)
import { sheetLines, MODE_NAME, END_TEXT } from '../content/partnership.js';

const MD = CAL.monthDays, PC = () => ECON.v6.partner;
export const ITEM = Object.freeze({ vmonth: 'pt-vmonth', quarter: 'pt-quarter' });
const H = (st, tag) => mix32((hashStr(st.seed + ':ptn:' + tag) ^ 0x5bd1e995) >>> 0) >>> 0;
const keyOf = (st, c, line) => 'm' + st.month + ':ctr:' + c.id + ':' + c.k + ':' + line;
const hist = (st, c, tag, n) => { c.history.push([st.month, tag, n | 0]); if (c.history.length > ECON.v6.contracts.maxHistory) c.history.shift(); };
const partnerPerson = (st) => (st.story && st.story.people && st.story.people.partner) || null;

/** The household's own month, never less than a room in a shared flat — what every amount of the partnership is a multiple of. */
export const unitOf = (st) => Math.max(st.household.housing.cost + livingCost(st), indexed(S(ECON.housing.room.rent), st.macro.cpiPpm) + indexed(S(ECON.v5.roomLiving.frugal), st.macro.cpiPpm));
export const feeOf = (st) => pctBp(unitOf(st), PC().mediationBp);
const partnerships = (st) => (Array.isArray(st.contracts) ? st.contracts.filter((c) => c && c.kind === 'partnership' && c.pt) : []);
export const activeOf = (st) => partnerships(st).find((c) => c.status === 'active') || null;
/** The running partnership of this shop, or null. */
export const shopPartner = (st, assetId) => { const c = activeOf(st); return c && c.pt.mode === 'shop' && c.asset === assetId ? c : null; };
/** What share of this asset is the player's own, in bp: 10000 unless a partner holds a share of the shop (credit that is secured by the shop counts this share only). */
export const ownBp = (st, assetId) => { const c = shopPartner(st, assetId); return c ? 10000 - c.terms.shareBp : 10000; };
const avgProfit = (p) => (p.profits.length ? Math.max(0, Math.floor(p.profits.reduce((s, x) => s + x, 0) / p.profits.length)) : 0);

// ---------------------------------------------------------------- propose
/** args = {tag, mode: 'shop'|'venture', written?: true, split?: 'equal'|'work' (venture)} → {ok, id, sheet, repeat?} | {ok:false, reason} */
export function propose(st, args = {}) {
  const mode = args.mode === 'venture' ? 'venture' : 'shop', written = args.written !== false, split = args.split === 'work' ? 'work' : 'equal', tag = String(args.tag || '');
  if (!/^[a-z0-9][a-z0-9_-]{0,28}$/.test(tag)) return { ok: false, reason: 'bad-spec' };
  if (!rulesOf(st).v6 || !Array.isArray(st.contracts)) return { ok: false, reason: 'rules' };
  const have = st.contracts.find((c) => c.tag === 'ptn:' + tag); if (have) return { ok: true, repeat: true, id: have.id, sheet: sheet(st, have) };
  if (activeOf(st)) return { ok: false, reason: 'busy' };
  const shop = mode === 'shop' ? activeBusiness(st) : null; if (mode === 'shop' && !shop) return { ok: false, reason: 'no-business' };
  const h = H(st, tag), U = unitOf(st), C = PC(), pick = (list, sh) => list[(h >>> sh) % list.length];
  const brings = mode === 'shop' ? ['capital', 'work', 'both'][h % 3] : 'capital', qc = brings === 'work' ? 0 : U * (mode === 'shop' ? pick(C.capK, 3) : pick(C.ventureK, 3));
  const shareBp = mode === 'shop' ? pick(C.shareBps, 5) : split === 'work' ? C.workShareBp : 5000, pcap = mode === 'venture' && split === 'equal' ? qc : 0;
  const work = mode === 'shop' && brings !== 'capital', notice = written ? pick(C.notices, 7) : 0;
  const r = K.propose(st, { tag: 'ptn:' + tag, kind: 'partnership', party: 'partner', dir: pcap > 0 ? 'pay' : 'receive', shareBp, noticeMonths: notice, label: MODE_NAME[mode],
    asset: mode === 'shop' ? shop.id : 'pv' + h.toString(36) });
  if (!r.ok) return r;
  const c = K.contractOf(st, r.proposal.id);
  c.pt = { mode, written, brings, qc, capLeft: 0, pc: pcap, work, drawM: work ? pctBp(U, C.drawBp) : 0, revBp: work ? C.workRevBp : 0, revAdd: 0, multiple: pick(C.multiples, 9),
    decide: written ? ['joint', 'owner'][(h >>> 11) % 2] : 'joint', mode3: 'distribute', profits: [], q: 0, dec: null, dispute: null, disputes: 0, mediated: 0, breach: false, since: null, until: null, end: null, settled: null };
  return { ok: true, id: c.id, sheet: sheet(st, c) };
}
export function sheet(st, c) {
  const p = partnerPerson(st), pf = p ? p.g : 'm', who = K.partyName(st, 'partner');
  return { id: c.id, lines: sheetLines(c, who, pf, { drawM: c.pt.drawM, fee: feeOf(st), avgMonths: PC().avgMonths, premiumBp: PC().handshakePremiumBp }), written: c.pt.written, mode: c.pt.mode };
}
export const decline = (st, id) => K.decline(st, id);
const byTag = (st, tag) => partnerships(st).find((c) => c.tag === 'ptn:' + tag) || null;
/** The story's way in: a card names the proposal by the tag it proposed with (a card never sees a contract id). */
export const signTag = (st, tag) => { const c = byTag(st, tag); return c ? confirm(st, c.id) : { ok: false, reason: 'no-contract' }; };
export const declineTag = (st, tag) => { const c = byTag(st, tag); return c ? K.decline(st, c.id) : { ok: false, reason: 'no-contract' }; };
/** A card names the version it means: the written proposal (true) or the one with no paper (false). */
export const signKind = (st, written) => { const c = partnerships(st).find((x) => x.status === 'proposed' && x.pt.written === !!written); return c ? confirm(st, c.id) : { ok: false, reason: 'no-contract' }; };
export const declineAll = (st) => { let n = 0; for (const c of partnerships(st)) if (c.status === 'proposed') { K.decline(st, c.id); n++; } return { ok: true, n }; };
/** A card closes the open dispute of the running partnership (the same call as the board decision). */
export const resolveNow = (st, how) => { const c = activeOf(st); return c ? resolve(st, c.id, how) : { ok: false, reason: 'not-active' }; };
/** The running partnership's partner gives notice (the clause) — what a card of the story does. */
/** A handshake partnership put in writing afterwards (the card 'who bought the machine'): the date is kept once; it counts as the lesson after half a year. */
export const paperNow = (st) => { const c = activeOf(st); if (!c) return { ok: false, reason: 'not-active' }; if (c.pt.paper == null && !c.pt.written) { c.pt.paper = st.month; hist(st, c, 'paper', 0); } return { ok: true, paper: c.pt.paper }; };
export const leavesNow = (st) => { const c = activeOf(st); return c ? partnerLeaves(st, c.id) : { ok: false, reason: 'not-active' }; };

// ---------------------------------------------------------------- confirm: the capital moves, the clock starts
export function confirm(st, id) {
  const c = K.contractOf(st, id); if (!c || c.kind !== 'partnership' || !c.pt) return { ok: false, reason: 'no-contract' };
  if (c.status !== 'proposed') return K.confirm(st, id);                                    // a repeat: the stored result
  if (st.status !== 'active') return { ok: false, reason: 'inactive' };
  if (st.arrangement) return { ok: false, reason: 'arrangement' };
  if (activeOf(st)) return { ok: false, reason: 'busy' };
  const p = c.pt; let shop = null;
  if (p.mode === 'shop') { shop = st.assets.find((a) => a && a.id === c.asset && a.kind === 'business' && a.status === 'active'); if (!shop) return { ok: false, reason: 'no-business' }; }
  else if (p.pc > st.household.cash) return { ok: false, reason: 'cannot-afford' };
  const r = K.confirm(st, id); if (!r.ok) return r;
  for (const o of partnerships(st)) if (o !== c && o.status === 'proposed') K.decline(st, o.id);
  p.since = st.month; p.capLeft = p.qc; const memo = MODE_NAME[p.mode] + ' — ' + K.partyName(st, 'partner');
  if (p.mode === 'shop') {
    if (p.qc > 0) { post(st, keyOf(st, c, 'enter'), 'partnership-capital', memo + ' — הון', [['A:business:' + shop.id, p.qc], ['L:partner:' + c.id, -p.qc]]); shop.book += p.qc; shop.liquidation += pctBp(p.qc, PC().capLiqBp); p.revAdd = pctBp(p.qc, PC().capRevBp); shop.model.rev += p.revAdd; }
  } else {
    const a = { id: c.asset, kind: 'stake', type: 'venture', status: 'active', name: 'מיזם משותף', sub: H(st, 'v:' + c.id) & 0xfffff, since: st.clock.day, price: p.pc, book: p.pc, liquidation: p.pc, pool: p.pc + p.qc, months: 0, total: { in: 0, net: 0 }, last: null, round: 1 };
    if (p.pc > 0) { post(st, keyOf(st, c, 'enter'), 'partnership-capital', memo + ' — הון', [['A:business:' + a.id, p.pc], ['A:cash', -p.pc]]); st.household.cash -= p.pc; }
    st.assets.push(a);
    schedule(st, { id: 'ptn:' + a.id + ':m1', due: st.clock.day + MD, kind: ITEM.vmonth, data: { asset: a.id, k: 1, label: 'תוצאות המיזם המשותף' } });
  }
  hist(st, c, 'enter', p.qc);
  schedule(st, { id: 'ptn:' + c.id + ':q1', due: st.clock.day + PC().quarterMonths * MD, kind: ITEM.quarter, data: { id: c.id, q: 1, label: 'השותפות — ההחלטה של הרבעון' } });
  note(st, 'partnership-open', p.mode);
  return { ok: true, id, start: r.start };
}

// ---------------------------------------------------------------- the shop's month
/** What the partner takes of a shop's month (pure; business.monthResult asks). → {id, revBp, draw, share, toCap} | null */
export function cutOf(st, a) { const c = shopPartner(st, a.id); return c ? { id: c.id, revBp: c.pt.revBp, work: c.pt.work, drawM: c.pt.drawM, shareBp: c.terms.shareBp } : null; }
/** Post the split of a shop's month (business.onMonth, after the shop's own lines). → {unpaid} */
export function splitShop(st, a, r) {
  const c = K.contractOf(st, r.partner); if (!c || c.status !== 'active' || !c.pt) return { unpaid: 0 };
  c.k += 1; let unpaid = 0; const memo = a.name + ' — השותפות';
  if (r.draw > 0) unpaid += pay(st, keyOf(st, c, 'draw'), 'partnership', memo + ' — משיכת השותף', 'X:business:partner', r.draw).unpaid;
  if (r.share > 0) {
    if (c.pt.mode3 === 'reinvest') { post(st, keyOf(st, c, 'share'), 'partnership', memo + ' — חלק השותף נשאר בעסק', [['X:partnership:share', r.share], ['L:partner:' + c.id, -r.share]]); c.pt.capLeft += r.share; }
    else unpaid += pay(st, keyOf(st, c, 'share'), 'partnership', memo + ' — חלק השותף ברווח', 'X:partnership:share', r.share).unpaid;
  }
  c.pt.profits.push(r.profitPre); while (c.pt.profits.length > PC().maxProfits) c.pt.profits.shift();
  hist(st, c, 'split', r.share + r.draw);
  return { unpaid };
}
// ---------------------------------------------------------------- the venture's month
const rateBp = (st, a, k) => { const base = PC().rateMinBp + (mix32((a.sub ^ Math.imul(k + 1, 0x9e3779b1)) >>> 0) % PC().rateSpan); return base > 0 ? pctBp(base, ECON.v5.bizDemandBp[st.macro.regime] || 10000) : base; };
const ventureOf = (st, id) => st.assets.find((a) => a && a.id === id && a.kind === 'stake' && a.type === 'venture') || null;
function onVMonth(st, it) {
  const a = ventureOf(st, it.data.asset); if (!a || a.status !== 'active') return { text: null };
  const k = it.data.k, c = partnerships(st).find((x) => x.asset === a.id && x.status === 'active') || null, share = c ? c.terms.shareBp : 0;
  const pool = a.book + (c ? c.pt.capLeft : 0), rate = rateBp(st, a, k), profit = rate >= 0 ? pctBp(pool, rate) : -pctBp(pool, -rate);
  let line;
  if (c) c.k += 1;
  const key = (l) => (c ? keyOf(st, c, l) : 'm' + st.month + ':biz:' + a.id + ':' + k + ':' + l);
  if (profit > 0) {
    const mine = pctBp(profit, 10000 - share), theirs = profit - mine, tax = mine > 0 ? taxOn(mine) : 0;
    if (mine > 0) { post(st, key('vm'), 'partnership', a.name + ' — חלקך ברווח', [['A:cash', mine - tax], ['X:tax', tax], ['I:business', -mine]]); st.household.cash += mine - tax; }
    if (c && c.pt.mode3 === 'reinvest') c.pt.capLeft += theirs;
    a.total.in += mine - tax; a.total.net += mine - tax; line = `${a.name} — חודש ${k}: רווח ${fmt(profit)}, חלקך אחרי מס ${fmt(mine - tax)}`;
  } else if (profit < 0) {
    const loss = -profit, mineL = Math.min(a.book, pctBp(loss, 10000 - share)), theirsL = c ? Math.min(c.pt.capLeft, loss - pctBp(loss, 10000 - share)) : 0;
    if (mineL > 0) { post(st, key('vm'), 'partnership', a.name + ' — הפסד', [['X:business:writeoff', mineL], ['A:business:' + a.id, -mineL]]); a.book -= mineL; a.liquidation = a.book; }
    if (c) c.pt.capLeft -= theirsL;
    a.total.net -= mineL; line = `${a.name} — חודש ${k}: הפסד ${fmt(loss)}, חלקך ${fmt(mineL)}`;
  } else line = `${a.name} — חודש ${k}: בלי רווח ובלי הפסד`;
  a.months = k; a.pool = a.book + (c ? c.pt.capLeft : 0); a.last = { m: st.month, day: st.clock.day, net: profit };
  if (c) { c.pt.profits.push(profit); while (c.pt.profits.length > PC().maxProfits) c.pt.profits.shift(); hist(st, c, 'vm', profit); }
  schedule(st, { id: 'ptn:' + a.id + ':m' + (k + 1), due: it.due + MD, kind: ITEM.vmonth, data: { asset: a.id, k: k + 1, label: 'תוצאות המיזם המשותף' } }, { late: true });
  return { text: line };
}

// ---------------------------------------------------------------- the quarter: a shared decision, a dispute that must be closed
function onQuarter(st, it) {
  const c = K.contractOf(st, it.data.id); if (!c || c.status !== 'active' || !c.pt) return { text: null };
  const p = c.pt, q = it.data.q; if (p.q >= q) return { text: null };
  p.q = q;
  if (p.dispute) { K.end(st, c.id, 'party', { immediate: true }); return { text: 'השותפות — מחלוקת שלא נסגרה סיימה את ההסכם' }; }
  if (p.dec && !p.dec.answered) { p.mode3 = p.dec.pref; p.dec.answered = 'auto'; }
  p.dec = { q, pref: H(st, 'pref:' + c.id + ':' + q) % 2 ? 'reinvest' : 'distribute', answered: false };
  schedule(st, { id: 'ptn:' + c.id + ':q' + (q + 1), due: it.due + PC().quarterMonths * MD, kind: ITEM.quarter, data: { id: c.id, q: q + 1, label: 'השותפות — ההחלטה של הרבעון' } }, { late: true });
  return { text: 'השותפות: ההחלטה של הרבעון מחכה לך' };
}
/** The player's answer to this quarter's decision: 'distribute' | 'reinvest' | 'pass' (= what the partner prefers). → {ok, applied?, dispute?, repeat?} */
export function decide(st, id, option) {
  const c = K.contractOf(st, id); if (!c || c.kind !== 'partnership' || c.status !== 'active') return { ok: false, reason: 'not-active' };
  const p = c.pt; if (!p.dec) return { ok: false, reason: 'no-decision' };
  if (p.dec.answered) return { ok: true, repeat: true, applied: p.mode3 };
  if (!['distribute', 'reinvest', 'pass'].includes(option)) return { ok: false, reason: 'bad-option' };
  const o = option === 'pass' ? p.dec.pref : option;
  const talked = p.synced != null && p.synced >= p.since + (p.dec.q - 1) * PC().quarterMonths;       // an hour at the partners' table (board square) this quarter: the partner listens
  if (p.decide === 'joint' && o !== p.dec.pref && !talked) { p.dispute = { q: p.dec.q, option: o }; p.dec.answered = 'dispute'; hist(st, c, 'dispute', 0); note(st, 'partnership-dispute', c.id); return { ok: true, dispute: true }; }
  p.mode3 = o; p.dec.answered = o; hist(st, c, 'decide:' + o, 0);
  return { ok: true, applied: o };
}
/** Close the open dispute: 'mediate' (a written agreement only; the fixed fee; the player's option stands) or 'concede' (the partner's preference stands). */
export function resolve(st, id, how) {
  const c = K.contractOf(st, id); if (!c || c.kind !== 'partnership' || c.status !== 'active') return { ok: false, reason: 'not-active' };
  const p = c.pt; if (!p.dispute) return { ok: false, reason: 'no-dispute' };
  if (how === 'mediate') {
    if (!p.written) return { ok: false, reason: 'no-clause' };
    c.k += 1; const fee = feeOf(st); pay(st, keyOf(st, c, 'fee'), 'partnership-fee', 'שותפות — גישור במחלוקת', 'X:partnership:fee', fee); p.mode3 = p.dispute.option; p.mediated += 1; hist(st, c, 'mediate', -fee);
  } else if (how === 'concede') { p.mode3 = p.dec ? p.dec.pref : 'distribute'; hist(st, c, 'concede', 0); } else return { ok: false, reason: 'bad-option' };
  p.disputes += 1; p.dispute = null; if (p.dec) p.dec.answered = how; note(st, 'partnership-resolved', how);
  return { ok: true, how };
}

// ---------------------------------------------------------------- the exit
/** What leaving costs, now: the price the payer owes the one who goes. who 'player' (the player goes) | 'partner'. Changes nothing. */
export function quote(st, c, who = 'player', reason = who === 'player' ? 'exit' : 'party') {
  const p = c.pt, avg = avgProfit(p), C = PC(), vp = p.mode === 'venture' && who === 'player', a = p.mode === 'venture' ? ventureOf(st, c.asset) : null;
  const shareBp = vp ? 10000 - c.terms.shareBp : c.terms.shareBp, cap = vp ? (a ? a.book : 0) : p.capLeft, formula = pctBp(avg * p.multiple, shareBp), solid = Math.max(cap, formula);
  const price = reason === 'asset' ? cap : p.written || reason === 'mutual' ? solid : vp ? Math.floor(formula * (10000 - C.handshakePremiumBp) / 10000) : solid + pctBp(solid, C.handshakePremiumBp);
  return { who, payer: vp ? 'partner' : 'player', avg, formula, cap, price, goodwill: Math.max(0, price - cap), notice: c.terms.noticeMonths };
}
/** The player leaves: with a written clause the notice is served first (the instalments of the split go on); with none it is at once. */
export const exit = (st, id) => { const c = K.contractOf(st, id); return c && c.kind === 'partnership' ? K.end(st, id, 'exit') : { ok: false, reason: 'no-contract' }; };
/** The partner leaves (a card): by the clause's notice, or at once when nothing was written. */
export function partnerLeaves(st, id) {
  const c = K.contractOf(st, id); if (!c || c.kind !== 'partnership' || c.status !== 'active') return { ok: false, reason: 'not-active' };
  if (c.ending) return { ok: true, repeat: true, ending: { at: c.ending.at } };
  const n = c.terms.noticeMonths; if (n <= 0) return K.end(st, id, 'party');
  const at = st.clock.day + n * MD; c.ending = { at, reason: 'party' }; hist(st, c, 'notice', 0);
  schedule(st, { id: 'ctr:' + c.id + ':fin', due: at, kind: K.ITEM.end, data: { id: c.id, reason: 'notice', label: 'השותפות — סוף ההודעה מראש' } });
  return { ok: true, ending: { at } };
}
/** Called by contracts.finish when a partnership ends (any reason): the books are settled once. */
export function settle(st, c, reason) {
  const p = c.pt; if (!p || p.settled) return;
  const disputed = !!p.dispute;
  const player = reason === 'exit' || reason === 'mutual', q = quote(st, c, player ? 'player' : 'partner', reason), memo = MODE_NAME[p.mode] + ' — ' + K.partyName(st, 'partner');
  const done = { reason, who: q.who, price: q.price, cap: q.cap, goodwill: q.goodwill, paid: 0 };
  if (p.mode === 'shop') {
    const shop = st.assets.find((x) => x && x.id === c.asset);
    if (p.capLeft > 0 || q.price > 0) {
      const capPart = p.capLeft, xPart = Math.max(0, q.price - capPart);
      if (capPart > 0) pay(st, keyOf(st, c, 'buy-cap'), 'partnership-buyout', memo + ' — החזר ההון', 'L:partner:' + c.id, capPart);
      if (xPart > 0) pay(st, keyOf(st, c, 'buy-x'), 'partnership-buyout', memo + ' — מחיר היציאה', 'X:partnership:buyout', xPart);
      done.paid = capPart + xPart; p.capLeft = 0;
    }
    if (shop && shop.status === 'active' && p.revAdd > 0) shop.model.rev = Math.max(0, shop.model.rev - p.revAdd);
  } else {
    const a = ventureOf(st, c.asset);
    if (a && a.status === 'active') {
      if (!player) {                                                          // the partner goes: the player buys the partner's capital and carries on alone
        const capPart = p.capLeft, xPart = Math.max(0, q.price - capPart);
        if (capPart > 0) pay(st, keyOf(st, c, 'buy-cap'), 'partnership-buyout', memo + ' — הון השותף', 'A:business:' + a.id, capPart);
        if (xPart > 0) pay(st, keyOf(st, c, 'buy-x'), 'partnership-buyout', memo + ' — מחיר היציאה', 'X:partnership:buyout', xPart);
        a.book += capPart; a.liquidation = a.book; a.pool = a.book; p.capLeft = 0; done.paid = capPart + xPart;
      } else {                                                                // the player goes: the partner pays the price, the venture is closed on the books
        const price = q.price, book = a.book, gain = Math.max(0, price - book), tax = gain > 0 ? taxOn(gain) : 0, lines = [['A:cash', price - tax], ['A:business:' + a.id, -book]];
        if (gain > 0) lines.push(['X:tax', tax], ['I:business:sale', -gain]); else if (book > price) lines.push(['X:business:writeoff', book - price]);
        post(st, keyOf(st, c, 'buy-out'), 'partnership-buyout', memo + ' — מחיר היציאה', lines); st.household.cash += price - tax;
        a.status = 'closed'; a.book = 0; a.liquidation = 0; a.closed = st.clock.day; a.pool = 0; p.capLeft = 0; done.paid = price - tax;
        for (const it of st.clock.items.filter((x) => x.id.startsWith('ptn:' + a.id + ':'))) cancel(st, it.id);
      }
    }
  }
  for (const it of st.clock.items.filter((x) => x.id.startsWith('ptn:' + c.id + ':'))) cancel(st, it.id);
  p.breach = p.breach || disputed || (!p.written && reason !== 'mutual' && reason !== 'asset');
  p.until = st.month; p.end = disputed ? 'dispute' : reason; p.dispute = null; p.settled = done; hist(st, c, 'settle', -done.paid);
  note(st, 'partnership-end', reason);
}
/** Months a partnership lasted (running or ended). */
export const monthsOf = (st, c) => (c.pt && c.pt.since != null ? Math.max(0, (c.status === 'active' ? st.month : c.pt.until == null ? st.month : c.pt.until) - c.pt.since) : 0);
/** The lesson of the chapter (its `must` goal): a WRITTEN partnership that lasted a year without a dispute breach, or one whose written clause was honoured to the end after half a year. */
export function lessonHeld(st) {
  return partnerships(st).some((c) => (c.status === 'active' && !c.pt.written && c.pt.paper != null && st.month - c.pt.paper >= PC().lessonMonths && !c.pt.breach) || c.pt.written && !c.pt.breach && c.pt.since != null && (c.status === 'active' || c.status === 'ended') && (monthsOf(st, c) >= PC().lastingMonths || (c.status === 'ended' && ['exit', 'party'].includes(c.pt.end) && monthsOf(st, c) >= PC().lessonMonths)));
}
export const partnerBestMonths = (st) => partnerships(st).reduce((m, c) => (c.pt.written && !c.pt.breach ? Math.max(m, monthsOf(st, c)) : m), 0);
export const endText = (reason) => END_TEXT[reason] || END_TEXT.exit;

/** What the board shows. Read only. */
export function view(st) {
  const list = partnerships(st), c = activeOf(st), props = list.filter((x) => x.status === 'proposed').map((x) => sheet(st, x));
  if (!c) return { active: null, proposals: props };
  const p = c.pt, a = p.mode === 'venture' ? ventureOf(st, c.asset) : null;
  return { proposals: props, active: { id: c.id, mode: p.mode, written: p.written, shareBp: c.terms.shareBp, notice: c.terms.noticeMonths, decide: p.decide, capLeft: p.capLeft, months: monthsOf(st, c), ending: c.ending ? c.ending.at : null,
    dec: p.dec && !p.dec.answered ? { q: p.dec.q, pref: p.dec.pref } : null, dispute: p.dispute ? { option: p.dispute.option } : null, mode3: p.mode3, quote: quote(st, c, 'player'), quoteP: quote(st, c, 'partner'), fee: feeOf(st), who: K.partyName(st, 'partner'), book: a ? a.book : null } };
}
export const handlers = Object.freeze({ [ITEM.vmonth]: onVMonth, [ITEM.quarter]: onQuarter });
