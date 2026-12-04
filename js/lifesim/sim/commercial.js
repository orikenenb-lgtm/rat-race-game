// מסלול חיים — CHAPTER 16: A COMMERCIAL PROPERTY WITH BUSINESS TENANTS (08-CHAPTERS-4-9 §0 G1–G12, rules ≥ 6). Pure: state in, state mutated; no DOM, no wall clock, no random stream (G7: every uncertain thing is a hash of the seed and a tag).
//   One small commercial property in Canada at a time, a contract of kind 'commercial' (c.cmp: the property, its mortgage and its units) with one contract of kind 'comlease' for every tenant that is in (c.cl: rent, indexation, term, deposit, quality).
//   · THE LISTING — a broker's offer, a pure function of the seed and its number: a unit (one tenant), a strip (four small ones) or a centre with an anchor (one big tenant, two small): priced at a cap rate; the tenants come with the property.
//   · THE MORTGAGE — a commercial one, in shekels: a higher own share than a home's (40 % or 55 %), prime + a spread, a shorter term (15 years), a lender that counts 90 % of the net rent and 25 % of net pay; it moves with the prime, a missed payment adds
//     to the debt and the third one in a row puts the property on a quick sale. It is a bank obligation of the household (loanPayments counts it) and is never part of a debt arrangement: a collapse puts the property on a quick sale and the sale pays it first.
//   · THE TENANTS — rent in Canadian dollars (indexed yearly, or flat and higher at the start), a term, a deposit held in shekels, tenant improvements paid upfront (more for a long lease), a quality (good / average / fragile) that nobody sees without a reference check
//     (hash of the seed and the lease); a tenant is late, or goes out of business — the chance scales with the economy (a slow year more than doubles it) — and a business that goes leaves the unit empty: void months (a vacant unit still costs), a new offer later, a new
//     fit-out and a commission. A big tenant asks for a rent cut in a slow economy; a no may make it leave. A property manager lowers lateness and voids for a share of the rent.
//   · THE VALUE — net rent a year / cap rate; the cap rate follows the prime. A revaluation is NOT cash: nothing is posted for it; it shows in the conservative net worth only.
//   Nothing here can make money by itself: buying costs tax, a lawyer and the conversion spread, selling costs agent, lawyer, spread, a prepayment fee and tax on a gain, a lease signed and ended costs its fit-out and commission, a deposit goes back to the
//   cent, and a reload cannot re-roll a default, a late month, a cut request or the rate (all hashes of the seed, the lease and the month).
//   Ledger (keys m<month>:cm:<id>:<k>:<line>): A:cm:prop (what was paid) · L:cm:loan · L:cm:deposit · I:cm:rent / forfeit / guar / gain · X:cm:fee / cost / void / mgr / tax / ti / lc / sale / loss / late.
import { post, balance, sumPrefix } from '../ledger.js';
import { schedule } from '../clock.js';
import { ECON, rulesOf } from '../content/economy.js';
import { CAL } from '../content/calendar.js';
import { MARKET } from '../content/invest/fund.js';
import { pctBp, annuity, monthInterest } from '../money.js';
import { hashStr } from '../rng.js';
import { draw, toLocal, toForeign, floorMulDiv, ceilMulDiv, feeBp } from './invest.js';
import * as K from './contracts.js';
import { pay, loanPayments, toArrangement, settleArrangement, addToArrangement } from './credit.js';
import { unitOf } from './partnership.js';
import { netPay } from './work.js';
import { note } from './util.js';
import { remember } from './history.js';
import { rateText, buyLines, mgrLines, checkLines, letLines, cutLines, sellLines, SMALL, MID, CHAIN, PLACES, Q_HINT, PHASE, KIND_NAME } from '../content/commercial.js';

const X = () => ECON.v6.cm, isInt = Number.isSafeInteger, MD = CAL.monthDays;
export const ITEM = Object.freeze({ month: 'cm-month' });
export const stateOf = (st) => (st.world && st.world.cm ? st.world.cm : null);
export const opened = (st) => !!(rulesOf(st).v6 && st.world && st.world.opened && st.world.opened[16] != null);
const key = (st, c, k, line) => 'm' + st.month + ':cm:' + c.id + ':' + k + ':' + line, wkey = (st, w, line) => 'm' + st.month + ':cm:w:' + w.hn + ':' + line;
const list = (st, kind) => (Array.isArray(st.contracts) ? st.contracts.filter((c) => c && c.kind === kind && (kind === 'commercial' ? c.cmp : c.cl)) : []);
const live = (st) => list(st, 'commercial').filter((c) => c.status === 'active');
export const propOf = (st) => live(st)[0] || null;
const leasesOf = (st, c, all = false) => list(st, 'comlease').filter((t) => t.asset === c.cmp.id && (all || t.status === 'active'));
const regOf = (st) => ECON.v5.bizDemandBp[st.macro.regime] || 10000;

/* ------------------------------------------------------------------ the Canadian dollar: a pure function of the seed and the month */
const CACHE = new Map();
const signed = (v, bp) => Math.max(1, v + (bp >= 0 ? floorMulDiv(v, bp, 10000) : -floorMulDiv(v, -bp, 10000)));
const swing = (st, ta, tb, amp) => Math.round((draw(st, ta) + draw(st, tb) - 1) * amp);
/** The Canadian dollar in agorot for one cent (ppm) in month m ≥ 0: pulled back to the middle, following part of the euro's noise of the month, plus its own. Never reads the state of the life. */
export function cadAt(st, m) {
  const R = X().rate, E = MARKET.eur, id = String(st.seed >>> 0); let arr = CACHE.get(id);
  if (!arr) { arr = [R.start]; CACHE.set(id, arr); if (CACHE.size > 64) CACHE.delete(CACHE.keys().next().value); }
  for (let i = arr.length; i <= m; i++) {
    const r = arr[i - 1], eurSw = swing(st, 'mkt:eur:a:' + i, 'mkt:eur:b:' + i, E.noiseBp), own = swing(st, 'cm:cad:a:' + i, 'cm:cad:b:' + i, R.noiseBp), pull = Math.round((R.mid - r) * R.pullBp / R.mid);
    arr.push(Math.min(R.max, Math.max(R.min, signed(r, pull + Math.round(eurSw * R.eurBp / 10000) + own))));
  }
  return arr[Math.max(0, m)];
}
export const spot = (st) => cadAt(st, st.month);
const ils = (cents, st) => toLocal(cents, spot(st)), cost = (cents, st) => ceilMulDiv(cents, spot(st), 1000000);
const costFx = (cents, st) => { const b = cost(cents, st); return b + feeBp(b, X().rate.spreadBp); };

/* ------------------------------------------------------------------ the record */
const blank = (st) => ({ b: st.world.opened[16], n: 1, nextM: st.month, hn: 0, k: 0, chain: false, best: 0, altBest: 0, run: 0, altRun: 0, chk: 0, paidM: -9, lateM: -9, goneM: -9, askM: -9, int: 0, cnt: { late: 0, gone: 0, let: 0, bought: 0, sold: 0, cut: 0 }, hist: [] });
export function start(st) { if (!opened(st) || !st.world || st.world.cm) return false; st.world.cm = blank(st); remember(st, 'ca', null, 'cm-open', { b: st.world.cm.b }); return true; }
const W = (st) => { if (!st.world.cm) st.world.cm = blank(st); return st.world.cm; };
const hist = (st, w, tag, n) => { w.hist.push([st.month, tag, n | 0]); if (w.hist.length > 24) w.hist.shift(); };
const hashN = (st, tag) => (hashStr(st.seed + ':cm:' + tag) >>> 0);
const step = (h, [lo, hi, s]) => lo + s * ((h >>> 0) % ((hi - lo) / s + 1));
const chainOn = (st, w) => { if (!w.chain && live(st).length) { w.chain = schedule(st, { id: 'cm:' + (w.k + 1), due: st.clock.day + MD, kind: ITEM.month, data: { k: w.k + 1 } }, { late: true }).ok !== false; } };
const slotRent = (f, sh) => floorMulDiv(floorMulDiv(f.priceCad, f.capBase + X().list.costBp, 120000), sh, 10000);
const qOf = (h, T) => { const v = (h >>> 0) % 10000; return v < T.mix[0] ? 0 : v < T.mix[0] + T.mix[1] ? 1 : 2; };

/* ------------------------------------------------------------------ the broker's listing (a pure function of the seed, the listing's number and the household's month) */
function tenantSpec(st, tag, i, shareBp, rentOf) {
  const h = hashN(st, tag + ':t' + i), big = shareBp >= 4000, type = big ? ((h >>> 3) % 10000 < 3000 ? 'chain' : 'mid') : 'small', T = X().ten[type], names = type === 'chain' ? CHAIN : type === 'mid' ? MID : SMALL;
  const term = T.term[(h >>> 7) % T.term.length], left = Math.max(6, term - Math.floor(term * (((h >>> 11) % 60) / 100))), idx = type !== 'small' ? ((h >>> 15) % 10000) < 8500 : ((h >>> 15) % 10000) < 7000;
  const q = qOf(h >>> 19, T), rent = Math.floor(rentOf * (idx ? 10000 : 10000 + T.flatBp) / 10000);
  return { i, type, name: names[(h >>> 23) % names.length], shareBp, term, left, idx, q, rent, dep: T.dep, guar: type === 'small' && q > 0 && ((h >>> 5) % 10000) < 4000 };
}
export function offerOf(st, n) {
  const C = X().list, h = hashN(st, 'offer:' + n), order = ['strip', 'anchor', 'unit'], kind = order[(n - 1 + (hashN(st, 'kind0') % 3)) % 3], KD = C.kinds[kind], mulBp = step(h >>> 5, KD.mul);
  const U = unitOf(st), priceCad = toForeign(pctBp(U, mulBp), X().rate.mid), f = { priceCad, capBase: KD.cap }, shares = KD.shares;
  return { n, kind, place: PLACES[(h >>> 11) % PLACES.length], priceCad, capBase: KD.cap, mulBp, tenants: shares.map((sh, i) => tenantSpec(st, 'o' + n, i, sh, slotRent(f, sh))) };
}
export function currentOffer(st) { const w = stateOf(st); if (!w || !opened(st) || w.n > X().offerMax || st.month < w.nextM || propOf(st)) return null; return offerOf(st, w.n); }

/* ------------------------------------------------------------------ the cap rate and the value */
export const capOf = (st, f) => Math.min(X().cap.ceilBp, Math.max(X().cap.floorBp, f.capBase + Math.round((st.macro.primeBp - X().cap.refPrimeBp) * X().cap.passBp / 10000)));
const effRent = (L, k) => (L.cut && k <= L.cut.until ? pctBp(L.rent, 10000 - L.cut.bp) : L.rent);
const costsYr = (f) => floorMulDiv(f.priceCad, X().list.costBp, 10000);
/** Net rent a year (CAD cents): the rent of the units that are let, less taxes, insurance and upkeep. */
export function noiCad(st, c) { const f = c.cmp; let r = 0; for (const t of leasesOf(st, c)) r += effRent(t.cl, f.k) * 12; return r - costsYr(f); }
export function valueCad(st, c) { const f = c.cmp, floor = pctBp(f.priceCad, X().cap.landBp); return Math.max(floor, floorMulDiv(Math.max(0, noiCad(st, c)), 10000, capOf(st, f))); }
export const valueIls = (st, c) => ils(valueCad(st, c), st);

/* ------------------------------------------------------------------ buying */
const sumDep = (tenants, f, st) => tenants.reduce((s, t) => s + ils(t.rent * t.dep, st), 0);
/** The numbers of buying listing `n` with a property manager or not (`mgr`) and the own share `downBp`. */
export function buyQuote(st, n, mgr, downBp) {
  const C = X(), w = stateOf(st), o = w && n === w.n ? currentOffer(st) : null;
  if (!w || !opened(st)) return { ok: false, reason: 'closed', text: 'עוד אין נכס מסחרי בהצעה.' };
  if (!o) return { ok: false, reason: 'no-offer', text: 'אין הצעה כזאת עכשיו.' };
  if (!C.loan.downBp.includes(downBp)) return { ok: false, reason: 'bad-spec', text: 'אי אפשר לחשב הצעה בלי הון עצמי.' };
  if (st.arrangement) return { ok: false, reason: 'arrangement', text: 'בזמן הסדר חוב לא חותמים על התחייבות חדשה.' };
  if (propOf(st)) return { ok: false, reason: 'busy', text: 'יש כבר נכס מסחרי. אחד בכל פעם.' };
  const r = spot(st), price = cost(o.priceCad, st), spread = feeBp(price, C.rate.spreadBp), tax = pctBp(price, C.list.taxBp), lawyer = pctBp(price, C.list.lawyerBp);
  const down = pctBp(price, downBp), loan = price - down, rateBp = st.macro.primeBp + C.loan.spreadBp, pay0 = annuity(loan, rateBp, C.loan.months), dep = sumDep(o.tenants, o, st);
  const gross = o.tenants.reduce((s, t) => s + t.rent, 0), noi = ils(gross - floorMulDiv(o.priceCad, C.list.costBp, 12 * 10000), st);
  const need = down + spread + tax + lawyer - dep, keep = pctBp(unitOf(st), C.loan.keepUnits), capBp = Math.min(C.cap.ceilBp, Math.max(C.cap.floorBp, o.capBase + Math.round((st.macro.primeBp - C.cap.refPrimeBp) * C.cap.passBp / 10000)));
  const room = pctBp(noi, C.loan.dscrBp) + (st.job && !st.job.ending ? pctBp(netPay(st.job.gross), C.loan.dtiBp) : 0) - loanPayments(st);
  const base = { n, kind: o.kind, place: o.place, priceCad: o.priceCad, price, spread, tax, lawyer, down, downBp, loan, rateBp, spreadBp: C.loan.spreadBp, months: C.loan.months, pay: pay0, noi, capBp, mgr: !!mgr, mgrBp: C.mgr.feeBp, rate: r, fxBp: C.rate.spreadBp, chk: pctBp(unitOf(st), C.chk), known: w.chk === w.n, dep, need, offer: o,
    tenants: o.tenants.map((t) => ({ name: t.name, type: t.type, shareBp: t.shareBp, rent: t.rent, idx: t.idx, left: t.left, q: t.q })) };
  if (pay0 > room) return { ...base, ok: false, reason: 'lender', text: 'הבנק לא מאשר: התשלום החודשי גבוה ממה שהשכירות והמשכורת מאפשרות לו לספור.' };
  if (need + keep > st.household.cash) return { ...base, ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף להון העצמי ולמיסים, ועוד חודש הוצאות שהבנק רוצה שיישאר.' };
  return { ...base, ok: true };
}
export const buySheet = (st, n, mgr, downBp) => { const q = buyQuote(st, n, mgr, downBp); return q.ok ? buyLines(q) : null; };
function newLease(st, c, f, slot, spec, extra = {}) {
  const tag = ('cm:l:' + f.id + ':' + slot.i + ':' + (slot.n + 1) + ':' + (extra.nth || 0)).slice(0, 41), r = K.propose(st, { tag, kind: 'comlease', party: 'tenant', dir: 'receive', label: spec.name, asset: f.id });
  if (!r.ok) return null; const t = st.contracts.find((x) => x.id === r.proposal.id), cf = K.confirm(st, t.id); if (!cf.ok) { K.decline(st, t.id); return null; }
  t.cl = { slot: slot.i, name: spec.name, type: spec.type, q: spec.q, rent: spec.rent, idx: spec.idx, idxBp: X().ten[spec.type].idxBp, term: spec.term, k: spec.term - spec.left, dep: extra.dep | 0, late: 0, owed: 0, guar: !!spec.guar, cut: null, ask: null, askK: -99, known: !!extra.known, paidM: -9, share: spec.shareBp || 0 };
  slot.tid = t.id; return t;
}
/** Sign the listing: the property, the mortgage, the tenants that come with it. */
export function buy(st, n, mgr, downBp) {
  const q = buyQuote(st, n, mgr, downBp), w = stateOf(st);
  if (!q.ok) return w && n < w.n ? { ok: true, repeat: true } : q;
  const C = X(), o = q.offer, id = 'cm' + n, tag = 'cm:p:' + n, r = K.propose(st, { tag, kind: 'commercial', party: 'bank', dir: 'pay', label: KIND_NAME[o.kind], asset: id, exitPenalty: pctBp(q.loan, C.loan.prepayBp) });
  if (!r.ok) return { ok: false, reason: r.reason, text: 'אי אפשר לפתוח את ההסכם עכשיו.' };
  const c = st.contracts.find((x) => x.id === r.proposal.id), cf = K.confirm(st, c.id);
  if (!cf.ok) { K.decline(st, c.id); return { ok: false, reason: cf.reason, text: 'אי אפשר לפתוח את ההסכם עכשיו.' }; }
  const book = q.price + q.spread + q.tax + q.lawyer, f = c.cmp = { id, n, kind: o.kind, place: o.place, priceCad: o.priceCad, capBase: o.capBase, price: q.price, cost: book, cad0: q.rate, cpi0: st.macro.cpiPpm, mgr: !!mgr, since: st.month, k: 0, slots: [], loan: { bal: q.loan, rateBp: q.rateBp, left: C.loan.months, pay: q.pay, missed: 0, down: q.down }, sale: null, forced: false, dep: 0, last: null };
  const K0 = (line) => key(st, c, 0, line);
  const tenants = o.tenants.map((t, i) => { f.slots.push({ i, share: t.shareBp, big: t.shareBp >= 4000, tid: null, voidK: 0, wait: 0, n: 0, chk: -1, skipM: -1, rent0: slotRent(f, t.shareBp) }); return t; });
  let dep = 0; for (const t of tenants) { const L = newLease(st, c, f, f.slots[t.i], t, { dep: ils(t.rent * t.dep, st), known: q.known }); if (L) dep += L.cl.dep; }
  f.dep = dep;
  post(st, K0('open'), 'commercial-buy', 'נכס מסחרי — קנייה', [['A:cm:prop', book], ['A:cash', -(q.down + q.spread + q.tax + q.lawyer) + dep], ['L:cm:loan', -q.loan], ['L:cm:deposit', -dep]]);
  st.household.cash += -(q.down + q.spread + q.tax + q.lawyer) + dep;
  w.n += 1; w.nextM = st.month + C.list.gap; w.hn += 1; w.cnt.bought += 1; hist(st, w, 'buy', q.price); note(st, 'cm-buy', c.id); remember(st, 'ca', c.id, 'cm-buy', { n }); chainOn(st, w);
  return { ok: true, id: c.id, price: q.price };
}
/** Leave this listing for the next (nothing is charged). */
export function skip(st, n) { const w = W(st); if (w.n !== n) return { ok: true, repeat: true }; w.n += 1; w.nextM = st.month + X().list.gap; w.hn += 1; return { ok: true }; }

/* ------------------------------------------------------------------ references, the manager */
export function checkQuote(st, slotI) {
  const w = stateOf(st), c = propOf(st), chk = pctBp(unitOf(st), X().chk);
  if (slotI == null) { if (!w || !currentOffer(st)) return { ok: false, reason: 'no-offer', text: 'אין הצעה שאפשר לבדוק.' }; if (w.chk === w.n) return { ok: false, reason: 'known', text: 'ההפניות על השוכרים כבר נבדקו.' }; }
  else { const s = c && c.cmp.slots[slotI]; if (!s || s.tid) return { ok: false, reason: 'no-offer', text: 'אין שוכר שמבקש את היחידה.' }; if (s.chk === s.n) return { ok: false, reason: 'known', text: 'ההפניות כבר נבדקו.' }; }
  if (chk > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף לבדיקה.' };
  return { ok: true, chk };
}
export const checkSheet = (st, slotI) => { const q = checkQuote(st, slotI); return q.ok ? checkLines(q) : null; };
export function check(st, slotI) {
  const w = W(st), q = checkQuote(st, slotI); if (!q.ok) return q.reason === 'known' ? { ok: true, repeat: true } : q;
  pay(st, wkey(st, w, 'chk'), 'commercial', 'נכס מסחרי — בדיקת הפניות', 'X:cm:chk', q.chk); w.hn += 1;
  if (slotI == null) w.chk = w.n; else { const s = propOf(st).cmp.slots[slotI]; s.chk = s.n; }
  hist(st, w, 'check', q.chk); return { ok: true, cost: q.chk };
}
export function mgrQuote(st, on) { const c = propOf(st); if (!c) return { ok: false, reason: 'no-prop', text: 'אין נכס מסחרי.' }; return { ok: true, on: !!on, feeBp: X().mgr.feeBp }; }
export const mgrSheet = (st, on) => { const q = mgrQuote(st, on); return q.ok ? mgrLines(q) : null; };
export function setMgr(st, on) { const c = propOf(st); if (!c) return { ok: false, reason: 'no-prop', text: 'אין נכס מסחרי.' }; if (c.cmp.mgr === !!on) return { ok: true, repeat: true }; c.cmp.mgr = !!on; W(st).hn += 1; return { ok: true }; }

/* ------------------------------------------------------------------ a tenant for a vacant unit */
function waitFor(st, f, slot) { const [lo, hi] = X().void.wait, h = hashN(st, 'wait:' + f.id + ':' + slot.i + ':' + slot.n), base = lo + (h % (hi - lo + 1)); return f.mgr ? Math.max(1, Math.floor(base * X().mgr.reletBp / 10000)) : base; }
/** The tenant that asks for unit `i` now: a pure function of the seed, the property, the unit and the offer's number. */
export function slotOffer(st, c, s) {
  const f = c.cmp, h = hashN(st, 'let:' + f.id + ':' + s.i + ':' + s.n), type = s.big ? ((h >>> 3) % 10000 < 3500 ? 'chain' : 'mid') : 'small', T = X().ten[type], names = type === 'chain' ? CHAIN : type === 'mid' ? MID : SMALL;
  const infl = Math.max(9000, Math.floor(10000 * st.macro.cpiPpm / f.cpi0)), mkt = floorMulDiv(floorMulDiv(s.rent0, infl, 10000), regOf(st), 10000), q = qOf(h >>> 19, T);
  return { i: s.i, n: s.n, type, name: names[(h >>> 23) % names.length], term: T.term[(h >>> 9) % T.term.length], q, rent: mkt, idxBp: T.idxBp, flatBp: T.flatBp, dep: T.dep, ti: T.ti, shareBp: s.share, guar: type === 'small' && q > 0 && ((h >>> 5) % 10000) < 4000 };
}
export function letQuote(st, i, idx) {
  const c = propOf(st), C = X(); if (!c) return { ok: false, reason: 'no-prop', text: 'אין נכס מסחרי.' };
  const f = c.cmp, s = f.slots[i]; if (!s) return { ok: false, reason: 'bad-spec', text: 'אין יחידה כזאת.' };
  if (s.tid) return { ok: false, reason: 'let', text: 'היחידה כבר מושכרת.' };
  if (s.voidK < s.wait || st.month < s.skipM) return { ok: false, reason: 'no-offer', text: 'עוד אין שוכר שמבקש את היחידה.' };
  const o = slotOffer(st, c, s), rent = Math.floor(o.rent * (idx ? 10000 : 10000 + o.flatBp) / 10000), ti = costFx(pctBp(rent, o.ti), st), lcCad = f.mgr ? pctBp(rent, C.mgr.lcMonths) : 0, lc = f.mgr ? costFx(lcCad, st) : pctBp(unitOf(st), C.mgr.ad), depIls = ils(rent * o.dep, st);
  if (ti + lc - depIls > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'אין בחשבון מספיק כסף להשקעה בשטח ולעמלה.' };
  return { ok: true, i, idx: !!idx, name: o.name, type: o.type, term: o.term, q: o.q, rent, idxBp: o.idxBp, dep: o.dep, depIls, ti, lc, mgr: f.mgr, known: s.chk === s.n, chk: pctBp(unitOf(st), C.chk), offer: o };
}
export const letSheet = (st, i, idx) => { const q = letQuote(st, i, idx); return q.ok ? letLines(q) : null; };
export function let_(st, i, idx) {
  const q = letQuote(st, i, idx), w = W(st), c = propOf(st); if (!q.ok) return q.reason === 'let' ? { ok: true, repeat: true } : q;
  const f = c.cmp, s = f.slots[i], o = q.offer, spec = { i, type: o.type, name: o.name, shareBp: s.share, term: o.term, left: o.term, idx: !!idx, q: o.q, rent: q.rent, dep: o.dep, guar: o.guar };
  const t = newLease(st, c, f, s, spec, { dep: q.depIls, known: q.known, nth: 1 }); if (!t) return { ok: false, reason: 'too-many', text: 'אי אפשר לפתוח עוד הסכם עכשיו.' };
  post(st, wkey(st, w, 'let'), 'commercial-let', 'נכס מסחרי — שוכר חדש: ' + o.name, [['X:cm:ti', q.ti], ['X:cm:lc', q.lc], ['A:cash', -(q.ti + q.lc) + q.depIls], ['L:cm:deposit', -q.depIls]]);
  st.household.cash += -(q.ti + q.lc) + q.depIls; f.dep += q.depIls; s.voidK = 0; s.wait = 0; w.hn += 1; w.cnt.let += 1; hist(st, w, 'let', q.rent); return { ok: true, id: t.id };
}
/** The first empty unit that has a tenant waiting for an answer (null: none). */
export function firstReady(st) { const c = propOf(st); if (!c) return null; const s = c.cmp.slots.find((x) => !x.tid && x.voidK >= x.wait && st.month >= x.skipM); return s ? s.i : null; }
export function letSkip(st, i) {
  const c = propOf(st); if (!c) return { ok: false, reason: 'no-prop', text: 'אין נכס מסחרי.' }; const s = c.cmp.slots[i]; if (!s || s.tid) return { ok: true, repeat: true };
  s.n += 1; s.skipM = st.month + X().void.gap; s.voidK = 0; s.wait = waitFor(st, c.cmp, s); W(st).hn += 1; return { ok: true };
}

/* ------------------------------------------------------------------ the big tenant asks for a cut */
export function askOf(st) { const c = propOf(st); if (!c) return null; for (const t of leasesOf(st, c)) if (t.cl.ask && t.cl.ask.ok === null) return t; return null; }
export function cutQuote(st) { const t = askOf(st); if (!t) return { ok: false, reason: 'no-ask', text: 'אף שוכר לא ביקש הנחה.' }; const A = X().ask, loss = pctBp(effRent(t.cl, propOf(st).cmp.k), A.cutBp); return { ok: true, name: t.cl.name, cutBp: A.cutBp, months: A.months, loss: ils(loss, st) }; }
export const cutSheet = (st) => { const q = cutQuote(st); return q.ok ? cutLines(q) : null; };
/** Answer the request: 'cut' (the rent goes down for the months of the request) or 'hold' (no; the tenant may leave). */
export function answer(st, how) {
  const t = askOf(st); if (!t) return { ok: true, repeat: true }; const c = propOf(st), f = c.cmp, L = t.cl, A = X().ask, w = W(st);
  if (how === 'cut') { L.cut = { bp: A.cutBp, until: f.k + A.months }; L.ask.ok = true; w.cnt.cut += 1; }
  else { L.ask.ok = false; const T = X().ten[L.type]; if (draw(st, 'cm:askgone:' + t.id + ':' + L.ask.k) * 10000 < pctBp(T.leave[L.q], regOf(st) <= 8500 ? 15000 : 10000)) endLease(st, w, c, f, t, 'cutleft', f.k); }
  L.askK = f.k; w.hn += 1; hist(st, w, how === 'cut' ? 'cut' : 'hold', 0); return { ok: true };
}

/* ------------------------------------------------------------------ selling */
function saleMonths(st, f) { const [lo, hi] = X().sale.months[st.macro.regime] || X().sale.months.normal, h = hashN(st, 'sale:' + f.id); return lo + (h % (hi - lo + 1)); }
export function saleQuote(st, c, quick) {
  const S = X().sale, f = c.cmp, bp = quick ? S.quickBp : 10000, price = pctBp(valueIls(st, c), bp), agent = pctBp(price, S.agentBp), lawyer = pctBp(price, S.lawyerBp), spread = feeBp(price, X().rate.spreadBp), prepay = pctBp(f.loan.bal, X().loan.prepayBp);
  const gain = Math.max(0, price - f.cost), tax = pctBp(gain, S.gainTaxBp), dep = f.dep, net = price - agent - lawyer - spread - prepay - tax - f.loan.bal - dep;
  return { ok: true, quick: !!quick, bp, price, costs: agent + lawyer, agent, lawyer, spread, prepay, gainTax: tax, gain, dep, loan: f.loan.bal, net, months: quick ? 1 : saleMonths(st, f) };
}
export const sellSheet = (st, quick) => { const c = propOf(st); return c ? sellLines(saleQuote(st, c, quick)) : null; };
export function sell(st, quick) {
  const c = propOf(st); if (!c) return { ok: true, repeat: true }; const f = c.cmp, w = W(st);
  if (f.sale) return { ok: true, repeat: true };
  const q = saleQuote(st, c, quick); if (q.net < 0 && -q.net > st.household.cash) return { ok: false, reason: 'cannot-afford', text: 'המחיר לא מכסה את החוב, ואין בחשבון מספיק כסף לכסות את ההפרש.' };
  f.sale = { due: st.month + q.months, quick: !!quick, bp: q.bp, forced: false }; w.hn += 1; hist(st, w, 'list', q.price); return { ok: true, due: f.sale.due };
}
export function cancelSale(st) { const c = propOf(st); if (!c || !c.cmp.sale || c.cmp.sale.forced) return { ok: !c || !c.cmp.sale, repeat: true }; c.cmp.sale = null; W(st).hn += 1; return { ok: true }; }
function execSale(st, w, c, f) {
  const sale = f.sale, q = saleQuote(st, c, sale.quick), K0 = (line) => key(st, c, f.k, line), forced = sale.forced;
  if (q.net < 0 && -q.net > st.household.cash && !forced) { sale.due += 1; return false; }
  const short = q.net < 0 && forced ? -q.net : 0, toDebt = q.net > 0 ? toArrangement(st, q.net) : 0, cashIn = short ? 0 : q.net - toDebt, diff = q.price - f.cost;
  const lines = [['A:cash', cashIn], ['L:cm:loan', f.loan.bal], ['L:cm:deposit', f.dep], ['X:cm:sale', q.costs + q.prepay + q.spread + q.gainTax], ['A:cm:prop', -f.cost], diff >= 0 ? ['I:cm:gain', -diff] : ['X:cm:loss', -diff]];
  if (short) lines.push(st.arrangement ? ['L:arrangement', -short] : ['L:arrears', -short]); else if (toDebt) lines.push(['L:arrangement', toDebt]);
  post(st, K0('sale'), 'commercial-sale', 'נכס מסחרי — מכירה', lines); st.household.cash += cashIn;
  if (short) { if (st.arrangement) addToArrangement(st, short); else st.arrears.balance += short; } if (toDebt) settleArrangement(st);
  f.loan.bal = 0; f.dep = 0; f.sale = null; for (const t of leasesOf(st, c)) t.cl.dep = 0;
  K.endForAsset(st, f.id); w.cnt.sold += 1; w.hn += 1; hist(st, w, 'sold', q.net); note(st, 'cm-sold', q.net); f.soldM = st.month; return true;
}
/** A collapse (a debt arrangement) puts the property on a quick sale, like a home's mortgage property: the sale pays the mortgage first. */
export function forceSale(st) { const c = propOf(st); if (!c || c.cmp.forced) return false; const f = c.cmp; f.forced = true; f.sale = { due: st.month + 1, quick: true, bp: X().sale.quickBp, forced: true }; return true; }

/* ------------------------------------------------------------------ one month */
function endLease(st, w, c, f, t, reason, k) {
  const L = t.cl, s = f.slots[L.slot], R = X().void, memo = 'נכס מסחרי — ' + L.name, bad = reason === 'gone' || reason === 'late', Kk = (line) => key(st, t, k, line);
  if (L.dep > 0) { if (bad) post(st, Kk('forfeit'), 'commercial', memo + ' — הפיקדון נשאר אצלך', [['L:cm:deposit', L.dep], ['I:cm:forfeit', -L.dep]]); else pay(st, Kk('back'), 'commercial', memo + ' — החזר פיקדון', 'L:cm:deposit', L.dep); f.dep -= L.dep; L.dep = 0; }
  if (bad && L.guar) { const g = ils(pctBp(L.rent * R.guarMonths, R.guarBp), st), fee = Math.min(g, feeBp(g, X().rate.spreadBp)); post(st, Kk('guar'), 'commercial', memo + ' — ערבות אישית', [['A:cash', g - fee], ['X:cm:fee', fee], ['I:cm:guar', -g]]); st.household.cash += g - fee; }
  K.end(st, t.id, reason === 'expiry' ? 'expiry' : 'party');
  s.tid = null; s.voidK = 0; s.n += 1; s.wait = waitFor(st, f, s); s.skipM = -1;
  if (bad) { w.cnt.gone += 1; w.goneM = st.month; } hist(st, w, 'end:' + reason, 0); note(st, 'cm-end', reason);
}
function stepLease(st, w, c, f, t, k, r, acc) {
  const L = t.cl, T = X().ten[L.type], reg = regOf(st), A = X().ask, Kk = (line) => key(st, t, k, line), memo = 'נכס מסחרי — ' + L.name;
  L.k += 1;
  if (L.idx && L.k > 1 && (L.k - 1) % 12 === 0) L.rent = pctBp(L.rent, 10000 + L.idxBp);
  if (L.cut && k > L.cut.until) L.cut = null;
  if (L.ask && L.ask.ok === null && k >= L.ask.k + A.due) { L.ask.ok = false; L.askK = k; if (draw(st, 'cm:askgone:' + t.id + ':' + L.ask.k) * 10000 < pctBp(T.leave[L.q], reg <= 8500 ? 15000 : 10000)) { endLease(st, w, c, f, t, 'cutleft', k); return; } }
  const eff = effRent(L, k), mult = reg <= 8500 ? 22000 : reg >= 10500 ? 6000 : 10000;
  if (draw(st, 'cm:gone:' + t.id + ':' + L.k) * 10000 < pctBp(T.gone[L.q], mult)) { endLease(st, w, c, f, t, 'gone', k); return; }
  if (draw(st, 'cm:late:' + t.id + ':' + L.k) * 10000 < pctBp(T.late[L.q], f.mgr ? X().mgr.lateBp : 10000)) {
    L.owed += eff; L.late += 1; w.cnt.late += 1; w.lateM = st.month; acc.late += 1; note(st, 'cm-late', t.id);
    if (L.late >= 3) endLease(st, w, c, f, t, 'late', k); return;
  }
  const got = eff + L.owed, gross = ils(got, st), fee = Math.min(gross, feeBp(gross, X().rate.spreadBp)), cash = gross - fee;
  post(st, Kk('rent'), 'commercial', memo + ' — שכירות', [['A:cash', cash], ['X:cm:fee', fee], ['I:cm:rent', -gross]]); st.household.cash += cash;
  L.owed = 0; L.late = 0; L.paidM = st.month; acc.cash += cash; acc.gross += gross; acc.paid += 1;
  if (!L.ask && f.k >= A.fromK && k - L.askK >= A.again && L.share >= A.minShareBp && draw(st, 'cm:ask:' + t.id + ':' + k) * 10000 < (A.askBp[st.macro.regime] || 0)) { L.ask = { k, ok: null }; w.askM = st.month; note(st, 'cm-ask', t.id); }
  else if (L.ask && L.ask.ok !== null && k - L.askK >= A.again) L.ask = null;
  if (L.k >= L.term) {
    if (draw(st, 'cm:renew:' + t.id + ':' + L.k) * 10000 < pctBp(T.renew[L.q], reg <= 8500 ? 8500 : 10000)) { L.term = L.k + T.term[(hashN(st, 'rt:' + t.id + ':' + L.k)) % T.term.length]; L.idx = true; hist(st, w, 'renew', 0); }
    else endLease(st, w, c, f, t, 'expiry', k);
  }
}
function loanStep(st, w, c, f, k) {
  const C = X().loan, Ln = f.loan, Kk = (line) => key(st, c, k, line); if (Ln.bal <= 0) return;
  const rateBp = st.macro.primeBp + C.spreadBp; if (rateBp !== Ln.rateBp && Ln.left > 0) { Ln.rateBp = rateBp; Ln.pay = annuity(Ln.bal, rateBp, Ln.left); }
  const interest = monthInterest(Ln.bal, Ln.rateBp), last = Ln.left <= 1, due = last ? Ln.bal + interest : Math.min(Math.max(Ln.pay, interest + 1), Ln.bal + interest), h = st.household, od = st.overdraft, room = h.cash + Math.max(0, od.limit - od.balance);
  if (room >= due) {
    const principal = due - interest; pay(st, Kk('int'), 'commercial-loan', 'משכנתה מסחרית — ריבית', 'X:interest', interest); pay(st, Kk('prin'), 'commercial-loan', 'משכנתה מסחרית — קרן', 'L:cm:loan', principal);
    Ln.bal -= principal; Ln.left = Math.max(0, Ln.left - 1); if (Ln.bal > 0 && Ln.left === 0) Ln.left = 1; Ln.missed = 0; w.int += interest; return;
  }
  const fee = pctBp(due, C.lateFeeBp); post(st, Kk('miss'), 'commercial-loan', 'משכנתה מסחרית — תשלום שלא שולם', [['X:interest', interest], ['X:cm:late', fee], ['L:cm:loan', -(interest + fee)]]); w.int += interest;
  Ln.bal += interest + fee; Ln.missed += 1; Ln.left = Math.max(1, Ln.left); Ln.pay = annuity(Ln.bal, Ln.rateBp, Ln.left); note(st, 'cm-loan-missed', c.id);
  if (Ln.missed >= C.force) forceSale(st);
}
function stepProp(st, w, c) {
  const f = c.cmp, k = ++f.k, M = X(), acc = { cash: 0, gross: 0, paid: 0, late: 0 }, memo = 'נכס מסחרי';
  if (f.sale && st.month >= f.sale.due && execSale(st, w, c, f)) return;
  for (const t of leasesOf(st, c)) stepLease(st, w, c, f, t, k, null, acc);
  const costs = costFx(floorMulDiv(f.priceCad, M.list.costBp, 12 * 10000), st); pay(st, key(st, c, k, 'cost'), 'commercial', memo + ' — מיסים, ביטוח ואחזקה', 'X:cm:cost', costs);
  let void_ = 0; for (const s of f.slots) if (!s.tid) { s.voidK += 1; void_ += pctBp(s.rent0, M.void.voidBp); }
  if (void_ > 0) pay(st, key(st, c, k, 'void'), 'commercial', memo + ' — יחידה ריקה', 'X:cm:void', costFx(void_, st));
  if (f.mgr && acc.gross > 0) pay(st, key(st, c, k, 'mgr'), 'commercial', memo + ' — חברת ניהול', 'X:cm:mgr', pctBp(acc.gross, M.mgr.feeBp));
  const tax = acc.cash > 0 ? pctBp(Math.max(0, acc.cash - costs), M.void.taxBp) : 0; if (tax > 0) pay(st, key(st, c, k, 'tax'), 'commercial', memo + ' — מס על שכירות', 'X:cm:tax', tax);
  if (acc.paid > 0) w.paidM = st.month; f.last = { m: st.month, cash: acc.cash, late: acc.late };
  loanStep(st, w, c, f, k);
  // the lesson: a month with at least two paying tenants, none above the share, every lease indexed — and the other way, an anchor tenant that paid on time
  const act = leasesOf(st, c), paying = act.filter((t) => t.cl.paidM === st.month), tot = paying.reduce((s, t) => s + effRent(t.cl, k), 0), top = paying.reduce((m, t) => Math.max(m, effRent(t.cl, k)), 0), onTime = paying.length === act.length && f.loan.missed === 0;
  const div = paying.length >= 2 && tot > 0 && top * 10000 <= tot * M.goal.maxBp && act.every((t) => t.cl.idx) && onTime;
  w.run = div ? w.run + 1 : 0; if (w.run > w.best) w.best = w.run;
  const anchor = paying.length >= 1 && tot > 0 && top * 10000 >= tot * M.goal.anchorBp && onTime && !f.forced;
  w.altRun = anchor ? w.altRun + 1 : 0; if (w.altRun > w.altBest) w.altBest = w.altRun;
  if (f.forced && !f.sale) f.sale = { due: st.month + 1, quick: true, bp: M.sale.quickBp, forced: true };
}
function pruneOld(st) {
  if (!Array.isArray(st.contracts)) return;
  st.contracts = st.contracts.filter((c) => !(c && (c.kind === 'comlease' || c.kind === 'commercial') && c.status === 'ended' && c.end != null && st.clock.day - c.end > 18 * MD * 1));
}
function onMonth(st, it) {
  const w = stateOf(st), k = it.data.k; if (!w || k !== w.k + 1) return { text: null };
  w.k = k; w.chain = false;
  for (const c of live(st)) stepProp(st, w, c);
  pruneOld(st); w.hist = w.hist.slice(-24);
  if (live(st).length) { w.chain = true; schedule(st, { id: 'cm:' + (k + 1), due: it.due + MD, kind: ITEM.month, data: { k: k + 1 } }, { late: true }); }
  return { text: null };
}
export const handlers = Object.freeze({ [ITEM.month]: onMonth });

/* ------------------------------------------------------------------ what the goals, the lender and the screens read */
/** The lesson: twelve months in a row with at least two paying tenants, none above the share, every lease indexed — or an anchor tenant that paid on time twelve months in a row. */
export const lessonRun = (st) => { const w = stateOf(st); return w ? Math.max(w.best, w.altBest) : 0; };
export const lessonDone = (st) => lessonRun(st) >= X().goal.months;
/** Months of the chapter's own clock with a property (the clock chain runs only while one is owned). */
export const months = (st) => { const w = stateOf(st); return w ? w.k : 0; };
export const monthPaid = (st) => { const w = stateOf(st); return !!w && w.paidM >= st.month - 1; };
/** The result of everything of the chapter so far, in cash terms (net rent after costs, interest, fees and tax, plus what a sale brought over its book value) — never a revaluation. */
export const result = (st) => { const w = stateOf(st); return w ? -sumPrefix(st, 'I:cm:') - sumPrefix(st, 'X:cm:') - w.int : 0; };
/** The mortgage payment of this month (the household's obligation: the lender counts it like every other loan). */
export function payFor(st) { let x = 0; for (const c of live(st)) { const L = c.cmp.loan; if (L.bal > 0) x += Math.min(L.pay, L.bal + monthInterest(L.bal, L.rateBp)); } return x; }
/** What the lender counts as income: the last month's rent that reached the account. */
export function incomeFor(st) { let x = 0; for (const c of live(st)) if (c.cmp.last && c.cmp.last.cash > 0) x += c.cmp.last.cash; return x; }
export const missedLoan = (st) => live(st).some((c) => c.cmp.loan.missed > 0);
const deps = (st) => live(st).reduce((s, c) => s + c.cmp.dep, 0), loans = (st) => live(st).reduce((s, c) => s + c.cmp.loan.bal, 0);
/** What a quick sale of the property would leave after the mortgage, the deposits and every cost (the conservative value of state.js, never below minus the mortgage). */
export function realisable(st) { let x = 0; for (const c of live(st)) { const f = c.cmp, q = saleQuote(st, c, false), price = pctBp(valueIls(st, c), X().sale.haircutBp), costs = pctBp(price, X().sale.agentBp + X().sale.lawyerBp) + feeBp(price, X().rate.spreadBp), prepay = q.prepay, tax = pctBp(Math.max(0, price - f.cost), X().sale.gainTaxBp); x += price - costs - prepay - tax; } return x; }
/** What the property adds to net worth (conservative): the sale proceeds less the mortgage; the deposits are cash that belongs to the tenants. */
export const net = (st) => realisable(st) - loans(st) - deps(st) + 0;
export const bookNet = (st) => live(st).reduce((s, c) => s + c.cmp.cost, 0) - loans(st) - deps(st);
/** What a debt cover counts: the sale proceeds less the mortgage and the deposits, never below zero, with a tenth off. */
export const cover = (st) => Math.max(0, Math.floor(net(st) * 9 / 10));
export function view(st) {
  const C = X(), w = stateOf(st); if (!w) return { on: false };
  const c = propOf(st), r = spot(st), offer = currentOffer(st);
  const var1 = (mgr, downBp) => { const q = buyQuote(st, offer ? offer.n : 0, mgr, downBp); return { mgr, downBp, can: q.ok, why: q.ok ? null : q.text, lines: q.ok ? buyLines(q) : [], down: q.ok ? q.down : 0, pay: q.ok ? q.pay : 0 }; };
  let prop = null;
  if (c) {
    const f = c.cmp, ts = leasesOf(st, c), tot = ts.reduce((s, t) => s + effRent(t.cl, f.k), 0), val = valueCad(st, c), noi = noiCad(st, c), ask = askOf(st);
    prop = { id: c.id, kind: f.kind, name: KIND_NAME[f.kind], place: f.place, k: f.k, mgr: f.mgr, valueCad: val, value: ils(val, st), costCad: f.priceCad, cost: f.cost, capBp: capOf(st, f), capBase: f.capBase, noiCad: noi, noi: ils(Math.max(0, noi), st) / 12 | 0, prime: st.macro.primeBp,
      loan: { bal: f.loan.bal, rateBp: f.loan.rateBp, left: f.loan.left, pay: f.loan.pay, missed: f.loan.missed }, dep: f.dep, sale: f.sale ? { due: f.sale.due, quick: f.sale.quick, forced: f.sale.forced } : null, forced: f.forced, last: f.last,
      tenants: ts.map((t) => ({ id: t.id, slot: t.cl.slot, name: t.cl.name, type: t.cl.type, rentCad: effRent(t.cl, f.k), shareBp: tot > 0 ? Math.round(effRent(t.cl, f.k) * 10000 / tot) : 0, idx: t.cl.idx, left: Math.max(0, t.cl.term - t.cl.k), late: t.cl.late, owed: t.cl.owed, cut: !!t.cl.cut, ask: !!(t.cl.ask && t.cl.ask.ok === null), known: t.cl.known, hint: t.cl.known ? Q_HINT[t.cl.q] : null })),
      voids: f.slots.filter((s) => !s.tid).map((s) => { const ready = s.voidK >= s.wait && st.month >= s.skipM, o = ready ? slotOffer(st, c, s) : null, vv = (idx) => { const q = letQuote(st, s.i, idx); return { idx, can: q.ok, why: q.ok ? null : q.text, lines: q.ok ? letLines(q) : [] }; };
        return { slot: s.i, waited: s.voidK, ready, offer: o ? { name: o.name, type: o.type, term: o.term, known: s.chk === s.n, hint: s.chk === s.n ? Q_HINT[o.q] : null, variants: [vv(true), vv(false)], checkWhy: checkQuote(st, s.i).ok ? null : checkQuote(st, s.i).text, checkLines: checkSheet(st, s.i) || [] } : null }; }),
      ask: ask ? { name: ask.cl.name, lines: cutSheet(st) || [] } : null, mgrQ: { on: mgrSheet(st, true) || [], off: mgrSheet(st, false) || [] }, sellQ: { ask: sellSheet(st, false) || [], quick: sellSheet(st, true) || [] } };
  }
  const phase = c ? (c.cmp.sale ? 'listed' : 'prop') : 'none';
  return { on: true, phase, phaseText: PHASE[phase], rate: r, rateText: rateText(r), moved: Math.round((r - cadAt(st, Math.max(0, st.month - 2))) * 10000 / cadAt(st, Math.max(0, st.month - 2))), hist: [1, 2, 3, 4, 5, 6].map((i) => cadAt(st, Math.max(0, st.month - 6 + i))),
    offer: offer ? { n: offer.n, kind: offer.kind, name: KIND_NAME[offer.kind], place: offer.place, tenants: offer.tenants.map((t) => ({ name: t.name, type: t.type, shareBp: t.shareBp, idx: t.idx })), known: w.chk === w.n, checkWhy: checkQuote(st, null).ok ? null : checkQuote(st, null).text, checkLines: checkSheet(st, null) || [], variants: c ? [] : [false, true].flatMap((m) => C.loan.downBp.map((d) => var1(m, d))) } : null,
    prop, count: { run: w.run, best: w.best, alt: w.altBest, need: C.goal.months, late: w.cnt.late, gone: w.cnt.gone }, result: result(st) };
}
export function cmProblems(st) {
  const p = [], bad = (m) => p.push('commercial ' + m), w = st.world && st.world.cm; if (w === undefined || w === null) return p;
  for (const k of ['n', 'hn', 'k', 'best', 'altBest', 'run', 'altRun', 'chk', 'int']) if (!isInt(w[k]) || w[k] < 0) bad(k);
  let loan = 0, dep = 0, book = 0;
  for (const c of Array.isArray(st.contracts) ? st.contracts : []) {
    if (!c || typeof c !== 'object') continue;
    if (c.kind === 'commercial' && c.cmp !== undefined) {
      const f = c.cmp, b = (m) => bad(c.id + ' ' + m); if (!f || typeof f !== 'object') { b('record'); continue; }
      for (const k of ['priceCad', 'price', 'cost', 'k', 'dep']) if (!isInt(f[k]) || f[k] < 0) b(k);
      if (!f.loan || !isInt(f.loan.bal) || f.loan.bal < 0 || !isInt(f.loan.left) || !isInt(f.loan.pay) || !isInt(f.loan.missed)) b('loan'); else if (c.status === 'active') loan += f.loan.bal;
      if (!Array.isArray(f.slots) || !f.slots.length || f.slots.length > 4) b('slots');
      if (c.status === 'active') { book += f.cost; dep += f.dep; }
    } else if (c.kind === 'comlease' && c.cl !== undefined) {
      const L = c.cl, b = (m) => bad(c.id + ' ' + m); if (!L || typeof L !== 'object') { b('record'); continue; }
      for (const k of ['rent', 'term', 'k', 'dep', 'late', 'owed']) if (!isInt(L[k]) || L[k] < 0) b(k);
      if (![0, 1, 2].includes(L.q) || !['small', 'mid', 'chain'].includes(L.type) || typeof L.idx !== 'boolean') b('settings');
      if (c.status !== 'active' && L.dep !== 0) b('deposit of an ended lease');
    }
  }
  if (st.ledger && st.ledger.bal) {
    if (-balance(st, 'L:cm:loan') !== loan) bad('ledger mortgage'); if (-balance(st, 'L:cm:deposit') !== dep) bad('ledger deposits'); if (balance(st, 'A:cm:prop') !== book) bad('ledger property');
    const sum = list(st, 'comlease').filter((t) => t.status === 'active').reduce((s, t) => s + t.cl.dep, 0); if (sum !== dep) bad('deposits of the leases');
  }
  return p;
}
