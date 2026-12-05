// מסלול חיים — the reference scene "הזדמנות עסקית — חנות ראשונה" (brief v2 §13): LOGIC ONLY. Pure; follows scenes/contract.js.
//
// Where the numbers come from
//   The whole business — its true turnover and costs, what the owner says about them, why he sells, the lowest price he
//   would take, his patience, the lease, the state of the equipment, what is about to change in the street, a supplier's
//   bill, whether he takes instalments, how long the offer stands and what happens on the way — is generated ONCE, when the
//   player first lands, from the game seed and the serial number of the offer (a private generator; no stream of the world
//   moves), and is stored whole in state.scenes.list[<id>]. Nothing is drawn after that moment:
//     • a paid inspection REVEALS what was fixed at generation — it cannot re-roll the shop;
//     • an offer is accepted exactly when it is at or above the owner's lowest price — refresh, reload and re-entry cannot
//       change the answer; the odds shown before an offer are the true share of owners, among all the owners the player's
//       knowledge allows, who would accept it (tests/lifesim_shop.test.mjs and lifesim_review.test.mjs B check the calibration);
//     • a refusal never shows the lowest price: the counter-offer stops a hidden margin above it. An insulting offer has a
//       stated chance to end the talks or to raise the lowest price — which of the three this owner does to offer number n
//       is a fixed function of the shop's own seed, so a reload cannot change it either;
//     • coming back later finds the same shop; what changed meanwhile was scheduled at generation and is told with its reason.
// What the player decides (ask, look, pay for a check, consult, bargain, buy, walk away) and what he prepared decide the
// result; the dice only decided that this street was reached.
//
// Every money movement goes through the ledger (the inspection fee here; the purchase in sim/business.js). The scene emits
// neutral descriptors for the story engine through clock.signal() and schedules the follow-up through the clock.
import { streamSeed, next, int, intStep, weighted, hashStr, mix32 } from '../rng.js';
import { S, pctBp, indexed, annuity, fmt } from '../money.js';
import { post } from '../ledger.js';
import * as advisor from '../advisor.js';
import { render, formOf } from '../lang.js';
import { CAL } from '../content/calendar.js';
import { SHOP, TEXT } from '../content/scenes/shop.js';
import { schedule, cancel, signal, preview, dateText } from '../clock.js';
import { taxOn } from '../sim/work.js';
import { view as simView } from '../sim/month.js';
import { openBusiness, activeBusiness } from '../sim/business.js';
import { note } from '../sim/util.js';
import { defineScene } from './contract.js';

const P = SHOP.price, B = TEXT.blocked;
const up = (x, step) => Math.ceil(x / step) * step, down = (x, step) => Math.floor(x / step) * step;
const signedBp = (x, bp) => (bp < 0 ? -pctBp(x, -bp) : pctBp(x, bp));
const pc = (bp) => (bp / 100).toFixed(1).replace(/\.0$/, '') + '%';
const months = (days) => Math.max(1, Math.round(days / CAL.monthDays));
const says = (o) => (o.g === 'f' ? 'אומרת' : 'אומר');
/** How the seller is called in a sentence — by the form of THIS owner (two cast models, two wordings). */
const ownerT = (o) => (o.g === 'f' ? 'בעלת החנות' : 'בעל החנות');
/** A content text with its form tokens resolved: the player's form and this owner's. */
const tx = (st, inst, str) => render(str, { player: formOf(st), owner: inst.owner.g });
/** A lookup that never answers with something inherited ('__proto__', 'constructor'). */
const own = (obj, key) => (typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : null);
export const instanceOf = (st, id) => own(st.scenes.list, id);

/* ------------------------------------------------------------------ generation (once) */
function generator(seed, n) {
  const g = { rng: { g: streamSeed(seed, 'shop:' + n) } }, sub = g.rng.g;
  const R = (r) => (r ? intStep(g, 'g', r[0], r[1], r[2] || 1) : (next(g, 'g'), 0));       // one draw, also for "nothing"
  return { sub, R, I: (r) => (r ? int(g, 'g', r[0], r[1]) : (next(g, 'g'), 0)), W: (items) => weighted(g, 'g', items), U: () => Math.floor(next(g, 'g') * 10000) };
}
/**
 * The n-th shop offer of a game seed at the price level `cpiPpm`, created on `day`. The same (seed, n, cpiPpm, day) always
 * gives the same instance. The number of draws is fixed, so no fact shifts another.
 */
/** Every paid check is out of reach for lack of money (the second review, S12). */
const broke = (st, actions) => { const paid = actions.filter((x) => x.type === 'inspect' && x.cost.money > 0 && x.state !== 'done'); return paid.length > 0 && st.household.cash < Math.min(...paid.map((x) => x.cost.money)); };
export function generate(seed, n, cpiPpm, day) {
  const G = generator(seed, n), A = (shekels) => indexed(S(shekels), cpiPpm), H = S(100);
  const type = G.W(SHOP.types), owner = SHOP.owners[G.I([0, SHOP.owners.length - 1])];
  const rev = A(G.R(type.rev)), cogsBp = G.R(type.cogsBp), rent = A(G.R(type.rent)), wages = A(G.R(type.wages)), other = A(G.R(type.other)), equipVal = A(G.R(type.equip));
  const costsOf = (r) => pctBp(r, cogsBp) + rent + wages + other;
  const hon = G.W(SHOP.honesty), biasBp = G.R(hon.biasBp);
  const statedRev = up(rev + signedBp(rev, biasBp), H), statedProfit = statedRev - costsOf(statedRev);
  const stock = up(pctBp(pctBp(rev, cogsBp), G.R(P.stockBp)), H), gwMonths = G.I(P.goodwillMonths), goodwill = Math.max(0, statedProfit) * gwMonths;
  const ask = Math.max(A(P.minAsk), up(stock + equipVal + goodwill, S(P.roundTo)));
  const reason = G.W(SHOP.reasons), floorBp = G.R(reason.floorBp), patience = G.I(reason.patience);
  const leaseLeft = G.I(SHOP.lease.monthsLeft), riseBp = G.R(G.W(SHOP.lease.rise).bp);
  const eq = G.W(SHOP.equip), eqCost = eq.cost ? A(G.R(eq.cost)) : G.R(null), eqDays = G.I(eq.inDays);
  const ar = G.W(SHOP.area), arBp = G.R(ar.bp || null), arDays = G.I(ar.inDays || null);
  const debt = (() => { const d = G.W(SHOP.debt); return d.amount ? A(G.R(d.amount)) : G.R(null); })();
  const F = SHOP.finance, finOk = G.U() < F.okBp, minDownBp = G.R(F.minDownBp), finMonths = G.R(F.months), spreadBp = G.R(F.spreadBp);
  const deadlineDays = G.I(SHOP.deadlineDays), drift = G.W(SHOP.drift), driftDays = G.I(drift.afterDays || null), after = G.W(SHOP.after).id;
  const liquidation = pctBp(stock + equipVal, G.R(SHOP.liquidationBp));
  return {
    scene: 'shop', n, sub: G.sub, status: 'open', created: day, deadline: day + deadlineDays, cpiAt: cpiPpm,
    type: type.id, name: type.name, owner: { name: owner.name, g: owner.g },
    truth: { rev, cogsBp, rent, wages, other, profit: rev - costsOf(rev) },
    stated: { rev: statedRev, costs: costsOf(statedRev), profit: statedProfit },
    parts: { stock, equipment: equipVal, goodwill, goodwillMonths: gwMonths },
    ask, price: ask, floor: pctBp(ask, floorBp), patience, honesty: hon.id, reason: reason.id,
    hidden: { lease: { monthsLeft: leaseLeft, riseBp }, equip: { grade: eq.id, cost: eqCost, inDays: eq.inDays ? eqDays : null },
      area: { kind: ar.id, bp: ar.bp ? arBp : 0, inDays: ar.inDays ? arDays : null }, debt },
    finance: { ok: finOk, minDownBp, months: finMonths, spreadBp },
    drift: { kind: drift.id, day: drift.afterDays ? day + driftDays : null }, after, relisted: false, liquidation,
    shift: 0, ev: { lo: 0, hi: Number.MAX_SAFE_INTEGER },         // what bargaining has shown so far about the lowest price
    known: { said: {}, seen: {}, checked: {} }, asked: {}, inspections: {}, offers: [], talks: { agreed: false, final: false },
    changes: [], seenChanges: 0, done: {}, visits: 1, lastTurn: null, result: null,
  };
}

/* ------------------------------------------------------------------ the model behind the answers */
const BAD = { lease: (h) => h.lease.riseBp >= 800, equip: (h) => h.equip.grade !== 'good', area: (h) => h.area.kind === 'chain', debt: (h) => h.debt > 0 };
const isBad = (inst, fact) => (fact === 'reason' ? inst.reason === 'debt' || inst.reason === 'failing' : BAD[fact] ? BAD[fact](inst.hidden) : false);
/** How the owner answers a question: 'true' | 'vague' | 'lie' — fixed by who he is and by whether the truth hurts the sale. */
export function answerMode(inst, q) {
  if (q === 'revenue' || q === 'finance' || !isBad(inst, q)) return 'true';
  return inst.honesty === 'rosy' ? 'vague' : inst.honesty === 'hiding' ? 'lie' : 'true';
}
/** What the checked findings are worth at the table (agorot off the owner's lowest price). A rule of the game, shown to the player. */
export function concessions(inst) {
  const k = inst.known.checked, h = inst.hidden; let c = 0;
  if (k.equip != null && h.equip.cost > 0) c += pctBp(h.equip.cost, SHOP.equipConcedeBp);
  if (k.lease != null && h.lease.riseBp >= 800) c += pctBp(inst.truth.rent, h.lease.riseBp) * SHOP.lease.concedeMonths;
  if (k.area != null && h.area.kind === 'chain') c += pctBp(inst.ask, SHOP.areaConcedeBp);
  if (k.revenue != null && inst.stated.profit > inst.truth.profit) c += pctBp((Math.max(0, inst.stated.profit) - Math.max(0, inst.truth.profit)) * inst.parts.goodwillMonths, SHOP.booksConcedeBp);
  return c;
}
export const minOffer = (inst) => up(pctBp(inst.ask, P.floorMinBp), S(100));
/** The lowest price the owner takes today. HIDDEN from the player — the tests and apply() read it, view() never does. */
export const effectiveFloor = (inst) => Math.max(minOffer(inst), inst.floor + inst.shift - concessions(inst));
const GRID = SHOP.reasons.map((r) => (r.floorBp[1] - r.floorBp[0]) / r.floorBp[2] + 1), GRID_ALL = GRID.reduce((a, b) => a * b, 1);
const PAD = P.counterPadBp, PADS = []; for (let b = PAD[0]; b <= PAD[1]; b += PAD[2]) PADS.push(b);
/** How far above his lowest price this owner's counter-offers stop (agorot). HIDDEN; fixed by the shop's own seed, never drawn again. */
export const counterPad = (inst) => pctBp(inst.ask, PADS[mix32((inst.sub ^ 0x51ed270b) >>> 0) % PADS.length]);
/** What an insulting offer number `n` does to this owner: 'end' | 'harden' | 'none'. HIDDEN; fixed by the shop's seed and the offer's number. */
export function insultFate(inst, n) {
  const roll = mix32((inst.sub ^ Math.imul(n, 0x9e3779b1) ^ 0x1b56c4e9) >>> 0) % 10000, I = P.insult;
  return roll < I.endBp ? 'end' : roll < I.endBp + I.hardenBp ? 'harden' : 'none';
}
export const isInsult = (inst, amount) => amount < pctBp(inst.ask, P.insultBp);
/**
 * The counter-offer an owner with lowest price `eff` and pad `pad` gives to an offer `X` when the price stood at `p0`:
 * half-way between the two, but never nearer than `pad` to his lowest price. An insulting offer is answered as if it had
 * been made AT the insult line — so an insult can never buy a lower counter-offer than the lowest polite offer would.
 */
const counterOf = (inst, p0, X, eff, pad) => Math.min(p0, up(Math.max(Math.floor((p0 + Math.max(X, pctBp(inst.ask, P.insultBp))) / 2), eff + pad), S(100)));
/** Would an owner whose lowest price started at `f` and whose pad is `pad` have answered every offer so far the way this one did? */
function fits(inst, f, pad) {
  const lo = minOffer(inst);
  for (const o of inst.offers) {
    if (o.p0 == null) continue;                                   // an offer made under schema 3: what it showed is in inst.ev
    if (o.accepted) { if (o.amount < Math.max(lo, f + o.s0 - o.c)) return false; continue; }
    if (o.amount >= Math.max(lo, f + o.s0 - o.c)) return false;
    if (!o.ended && counterOf(inst, o.p0, o.amount, Math.max(lo, f + o.s1 - o.c), pad) !== o.counter) return false;
  }
  return true;
}
const PAT_ALL = SHOP.reasons.reduce((a, r) => a * (r.patience[1] - r.patience[0] + 1), 1);
/**
 * How many of the patience levels an owner with reason `r` can have fit the mood the player has SEEN after every refusal
 * (calm, losing patience, no more bargaining). Patience depends on why the shop is sold, and so does the lowest price — so
 * an owner who is still bargaining after three refusals is more likely one who needs the sale. → a weight (0 = impossible)
 */
function patienceFit(inst, r) {
  const rows = inst.offers.slice(inst.relistAt || 0).filter((o) => o.p0 != null && !o.accepted);
  if (inst.relistAt != null || rows.length !== inst.offers.filter((o) => !o.accepted).length) return PAT_ALL;      // after a relisting (or with schema-3 offers) the mood no longer tells
  let n = 0;
  for (let p = r.patience[0]; p <= r.patience[1]; p++) {
    let left = p, good = true;
    for (const o of rows) { left -= isInsult(inst, o.amount) ? 2 : 1; if (o.ended) break; if (o.mood !== (left <= 0 ? 'final' : left <= 1 ? 'tense' : 'calm')) { good = false; break; } }
    if (good) n++;
  }
  return n * (PAT_ALL / (r.patience[1] - r.patience[0] + 1));
}
/**
 * The chance (bp) that an offer of `amount` is accepted, as far as the player can know: among every owner the generator
 * could have made for this asking price — every reason for selling, every lowest price, every counter-offer habit — who
 * would have given exactly the answers this owner gave so far, the share whose lowest price the offer meets. It is the true
 * frequency by construction: an owner is one of those candidates (tests/lifesim_review.test.mjs section B measures it on
 * first offers and on later ones).
 */
export function oddsBp(inst, amount) {
  if (amount >= inst.price) return 10000;
  if (amount < minOffer(inst)) return 0;
  const c = concessions(inst), lo = minOffer(inst); let num = 0, den = 0;
  SHOP.reasons.forEach((r, i) => {
    const w = r.w * (GRID_ALL / GRID[i]) * patienceFit(inst, r); if (w === 0) return;
    for (let fb = r.floorBp[0]; fb <= r.floorBp[1]; fb += r.floorBp[2]) {
      const f = pctBp(inst.ask, fb); if (f <= inst.ev.lo || f > inst.ev.hi) continue;
      const yes = amount >= Math.max(lo, f + inst.shift - c);
      for (const pb of PADS) { if (!fits(inst, f, pctBp(inst.ask, pb))) continue; den += w; if (yes) num += w; }
    }
  });
  return den > 0 ? Math.floor(num * 10000 / den) : 0;
}
const INSULT_RULE = `הצעה מתחת ל־${pc(P.insultBp)} מהמחיר המבוקש היא עלבון, ואי אפשר להרוויח ממנה יותר מאשר מהצעה מנומסת: בערך אחד מכל ${Math.round(10000 / P.insult.endBp)} בעלים מפסיק את המשא ומתן במקום (המחיר נשאר כמו שהוא), בערך חצי מעלים את המחיר הנמוך ביותר שלהם ב־${pc(P.insult.shiftBp)} מהמחיר המבוקש, ובכל מקרה הסבלנות יורדת כפליים.`;
const oddsText = (bp) => (bp >= 9750 ? 'כמעט בטוח' : bp < 250 ? 'כמעט אין סיכוי' : 'כ־' + Math.round(bp / 500) * 5 + '%');

/**
 * THE TRUTH of a deal at `price`, for the tests and the balance table only (never shown): what the shop really brings in
 * the first SHOP.horizonMonths months, with every hidden fact arriving on its day, at the standard effort and with no seasons.
 * verdict: 'good' the price comes back within the horizon · 'fair' at least half of it · 'poor' less · 'loss' the shop loses money.
 */
export function truth(inst, price, { debtTransfers = true, buyDay = inst.created } = {}) {
  const t = inst.truth, h = inst.hidden; let total = 0, oneOff = 0;
  const end = buyDay + SHOP.horizonMonths * CAL.monthDays;
  const areaDay = h.area.inDays != null ? inst.created + h.area.inDays : null, leaseDay = inst.created + h.lease.monthsLeft * CAL.monthDays;
  for (let k = 1; k <= SHOP.horizonMonths; k++) {
    const d = buyDay + k * CAL.monthDays;
    let rev = t.rev; if (areaDay != null && areaDay <= d) rev += h.area.kind === 'chain' ? -pctBp(rev, h.area.bp) : pctBp(rev, h.area.bp);
    const rent = leaseDay <= d ? t.rent + pctBp(t.rent, h.lease.riseBp) : t.rent;
    const profit = rev - pctBp(rev, t.cogsBp) - rent - t.wages - t.other;
    total += profit > 0 ? profit - taxOn(profit) : profit;
  }
  if (h.equip.cost > 0 && inst.created + h.equip.inDays <= end) oneOff += h.equip.cost;
  if (debtTransfers) oneOff += h.debt;
  const net = total - oneOff;
  return { net, monthly: Math.round(total / SHOP.horizonMonths), oneOff, price, gain: net - price, verdict: net < 0 ? 'loss' : net >= price ? 'good' : net * 2 >= price ? 'fair' : 'poor' };
}

/* ------------------------------------------------------------------ what the player knows, as text */
function factRows(st, inst, out = null) {
  const L = TEXT.factLabels, k = inst.known, h = inst.hidden, o = inst.owner, rows = [], spoken = {};
  const add = (id, source, label, value) => rows.push({ id: id + ':' + source, label, value, source });
  add('price', 'owner', L.price, fmt(inst.price) + (inst.price < inst.ask ? ` (המחיר המבוקש היה ${fmt(inst.ask)})` : ''));
  // the second review, S7: the parts add up to the price on the table (the asking price is rounded up, and a negotiated price
  // moves it): the goodwill shown is what the price pays above the stock and the equipment
  { const base = inst.parts.stock + inst.parts.equipment, gw = Math.max(0, inst.price - base);
    add('parts', 'owner', L.parts, `מלאי ${fmt(inst.parts.stock)} · ציוד ${fmt(inst.parts.equipment)} · מוניטין ${fmt(gw)}` + (inst.price >= base ? ` = ${fmt(inst.price)}` : ` — המחיר (${fmt(inst.price)}) נמוך משווי המלאי והציוד`)); }
  add('revenue', 'owner', L.revenue, `${fmt(inst.stated.rev)} — לפי הדף ש${ownerT(o)} ${o.g === 'f' ? 'הראתה' : 'הראה'}`);
  add('profit', 'owner', L.profit, `${fmt(inst.stated.profit)} — לפי אותו דף (מחזור פחות סחורה, שכירות, עובד והוצאות)`);
  if (inst.status === 'open') add('deadline', 'owner', L.deadline, `עד ${dateText(inst.deadline)} (עוד ${Math.max(0, inst.deadline - st.clock.day)} ימים)`);
  if (k.checked.revenue != null) {
    add('revenue', 'checked', L.revenue, `${fmt(inst.truth.rev)} — לפי הספרים`);
    add('profit', 'checked', L.profit, (inst.truth.profit >= 0 ? fmt(inst.truth.profit) : 'הפסד של ' + fmt(-inst.truth.profit)) + ' — לפי הספרים');
  } else if (k.seen.revenue != null) {
    const band = k.seen.revenue === 'watch' ? SHOP.watchBandBp : SHOP.lookBandBp, r = inst.truth.rev;
    add('revenue', 'seen', L.revenue, `בין ${fmt(down(r - pctBp(r, band), S(500)))} ל־${fmt(up(r + pctBp(r, band), S(500)))} — ${k.seen.revenue === 'watch' ? 'לפי יום של ספירת לקוחות' : 'התרשמות ממבט בחנות'}`);
  }
  // what the owner SAID is kept apart from the words around it (rows[].said), so that the conversation reads it as data
  const said = (fact, truthText) => { const m = k.said[fact]; if (m == null) return; const words = tx(st, inst, m === 'true' ? truthText : m === 'vague' ? TEXT.vague[fact] : TEXT.lie[fact]); add(fact, 'owner', L[fact], `${ownerT(o)} ${says(o)}: ${words}`); spoken[fact] = words; };
  const leaseT = `נשארו ${h.lease.monthsLeft} חודשים; בחידוש השכירות ${h.lease.riseBp > 0 ? 'תעלה ב־' + pc(h.lease.riseBp) : 'לא תשתנה'}`;
  const equipT = h.equip.grade === 'good' ? 'תקין' : `יצטרך החלפה בעוד כ־${months(h.equip.inDays)} חודשים, בעלות של ${fmt(h.equip.cost)}`;
  const areaT = h.area.kind === 'none' ? 'אין שינוי ידוע באזור' : h.area.kind === 'chain' ? `רשת גדולה פותחת סניף קרוב בעוד כ־${months(h.area.inDays)} חודשים; צפויה ירידה של כ־${pc(h.area.bp)} במחזור`
    : `בניין משרדים נפתח ליד בעוד כ־${months(h.area.inDays)} חודשים; צפויה עלייה של כ־${pc(h.area.bp)} במחזור`;
  const debtT = h.debt > 0 ? `חוב של ${fmt(h.debt)} לספק` : 'אין חובות';
  said('lease', leaseT); said('equip', equipT); said('area', areaT); said('debt', debtT);
  said('reason', SHOP.reasons.find((r) => r.id === inst.reason).text);
  if (k.said.finance != null) add('finance', 'owner', L.finance, inst.finance.ok ? `אפשר: לפחות ${pc(inst.finance.minDownBp)} עכשיו, והשאר ב־${inst.finance.months} תשלומים חודשיים בריבית של פריים ועוד ${pc(inst.finance.spreadBp)}` : tx(st, inst, TEXT.blocked['no-finance']));
  if (k.checked.lease != null) add('lease', 'checked', L.lease, leaseT + ' — לפי החוזה');
  if (k.checked.equip != null) add('equip', 'checked', L.equip, equipT + ' — לפי הטכנאי');
  else if (k.seen.equip != null) add('equip', 'seen', L.equip, h.equip.grade === 'good' ? 'נראה שמור' : 'נראה בלוי — כדאי שמישהו מקצועי יבדוק');
  if (k.checked.area != null) add('area', 'checked', L.area, areaT + ' — לפי השכנים ברחוב');
  if (k.checked.debt != null) add('debt', 'checked', L.debt, debtT + (h.debt > 0 ? ` — לפי הספרים; ייסגר בידי ${ownerT(o)} לפני ההעברה` : ' — לפי הספרים'));
  const c = concessions(inst);
  if (c > 0) add('leverage', 'checked', 'כוח המיקוח שלך', `מה שבדקת מוריד כ־${fmt(c)} מהמחיר הנמוך ביותר ש${ownerT(o)} ${o.g === 'f' ? 'תסכים' : 'יסכים'} לו`);
  if (out) Object.assign(out, spoken);
  return rows;
}
const FACTS = ['revenue', 'lease', 'equip', 'area', 'debt'];
/** Facts nobody independent has confirmed yet, with the check that would. */
export function unverified(inst) {
  const how = { revenue: 'books', lease: 'lease', equip: 'tech', area: 'watch', debt: 'books' };
  return FACTS.filter((f) => inst.known.checked[f] == null).map((f) => ({ id: f, label: TEXT.factLabels[f], check: how[f], checkLabel: SHOP.inspections[how[f]].label }));
}

/* ------------------------------------------------------------------ what can be done, and why not */
const feeOf = (inst, what) => indexed(S(SHOP.inspections[what].fee), inst.cpiAt);
const adviceId = (inst) => inst.id + ':adv:' + hashStr(JSON.stringify([inst.known, inst.price, inst.offers.length, inst.talks])).toString(36);
/** → null when allowed, or {reason, text}. The one place where "may this be done now" is decided (view, propose and apply all ask it). */
function blockOf(st, inst, kind, args = {}) {
  const no = (reason, text = B[reason]) => ({ reason, text: typeof text === 'string' ? tx(st, inst, text) : text });
  if (st.status !== 'active') return no('ended');
  if (inst.status !== 'open') return no('closed');
  if (kind === 'inspect') {
    const I = own(SHOP.inspections, args.what); if (!I) return no('bad-amount', 'אין בדיקה כזאת.');
    if (inst.inspections[args.what] != null) return no('done');
    const fee = feeOf(inst, args.what);
    if (fee > st.household.cash) return no('no-cash', B['no-cash'](fmt(fee - st.household.cash)));
    if (I.days > 0 && st.clock.day + I.days >= inst.deadline) return no('past-deadline');
    return null;
  }
  if (kind === 'offer') {
    if (inst.talks.agreed) return no('agreed');
    if (inst.talks.final) return no('final');
    if (args.amount != null && (!Number.isSafeInteger(args.amount) || args.amount % S(100) !== 0 || args.amount < minOffer(inst) || args.amount >= inst.price)) return no('bad-amount');
    return null;
  }
  if (kind === 'buy') {
    if (activeBusiness(st)) return no('has-business');
    if (args.pay === 'seller') {
      if (inst.known.said.finance == null) return no('ask-first');
      if (!inst.finance.ok) return no('no-finance');
      if (st.arrangement) return no('arrangement');
      const min = pctBp(inst.price, inst.finance.minDownBp), dn = args.down == null ? min : args.down;
      if (!Number.isSafeInteger(dn) || dn < min || dn >= inst.price) return no('bad-amount', `המקדמה צריכה להיות לפחות ${fmt(min)} ופחות מהמחיר המלא.`);
      if (dn > st.household.cash) return no('no-cash', B['no-cash'](fmt(dn - st.household.cash)));
      return null;
    }
    if (inst.price > st.household.cash) return no('no-cash', B['no-cash'](fmt(inst.price - st.household.cash)));
    return null;
  }
  if (kind === 'consult') {
    if (st.advisor.answered[adviceId(inst)]) return no('same-question');
    if (advisor.left(st) <= 0) return no('no-quota');
    if (st.advisor.pending) return no('no-quota', 'שאלה אחרת ליועץ עדיין פתוחה.');
    return null;
  }
  return null;
}

/** The advisor's answer about this shop: built only from what the player may know (never from the hidden model, never the future). */
export function advice(st, inst) {
  const v = simView(st), cash = st.household.cash, k = inst.known, miss = unverified(inst);
  const o = inst.owner, gross = k.checked.revenue != null ? inst.truth.profit : inst.stated.profit, src = k.checked.revenue != null ? 'לפי הספרים' : `לפי מה ש${ownerT(o)} ${says(o)}, ועוד לא נבדק`;
  const profit = gross > 0 ? gross - taxOn(gross) : gross;      // what is left after the tax on the shop's profit — the money that actually pays the price back
  const back = profit > 0 ? Math.ceil(inst.price / profit) : null;
  const left = cash - inst.price, cushion = v.outgo > 0 ? Math.floor(Math.max(0, left) * 10 / v.outgo) / 10 : null;
  const options = [];
  if (miss.length) options.push(`לבדוק קודם: ${miss.slice(0, 2).map((m) => m.checkLabel).join('; ')}.`);
  if (!inst.talks.agreed && !inst.talks.final) options.push('להציע מחיר נמוך יותר — מה שנבדק מחזק את ההצעה.');
  options.push('לוותר. לא כל הזדמנות חייבת להיות שלך.');
  return { topic: 'shop',
    snapshot: `בחשבון ${fmt(cash)}. המחיר ${fmt(inst.price)}. רווח חודשי ${gross >= 0 ? fmt(gross) : 'שלילי: ' + fmt(gross)}${gross > 0 ? `, אחרי מס ${fmt(profit)}` : ''} (${src}).`,
    upside: back != null ? `אם המספרים נכונים, המחיר חוזר מהרווח שאחרי מס בתוך כ־${back} חודשים, ומאז הרווח שלך.` : 'לפי המספרים שבידך העסק לא מרוויח כרגע.',
    risk: left < 0 ? `אין לך את כל הסכום: חסרים ${fmt(-left)}. תשלומים ל${ownerT(o)} הם התחייבות חודשית גם בחודש חלש.`
      : `אחרי הקנייה יישארו ${fmt(left)} — ${cushion != null ? 'כרית ביטחון של בערך ' + cushion + ' חודשי הוצאות' : 'בלי הוצאות קבועות כרגע'}. חנות דורשת גם זמן: בלי בלוק זמן בחודש המחזור יורד.`,
    missing: miss.length ? 'עוד לא נבדק: ' + miss.map((m) => m.label).join(', ') + '.' : 'בדקת את כל מה שאפשר לבדוק. מה שיקרה בשוק בשנים הבאות אף אחד לא יודע.',
    options, assumptions: ['החישוב לפי מה שידוע לך היום בלבד.', `אין לי דרך לדעת מה ${ownerT(o)} לא ${o.g === 'f' ? 'סיפרה' : 'סיפר'}, ולא מה יקרה בחודשים הבאים.`] };
}

const SEEN_KEY = { look: 'look', watch: 'watch' };
/* ------------------------------------------------------------------ the contract: enter / view / talk / propose / apply */
function enter(st, { turnId }) {
  const sc = st.scenes; let inst = sc.open ? sc.list[sc.open] : null;
  if (inst && inst.status === 'open') { if (inst.lastTurn !== turnId) { inst.visits += 1; inst.lastTurn = turnId; } return { ok: true, instance: inst.id, created: false }; }
  if (activeBusiness(st)) return { ok: false, none: true, text: 'עברת ברחוב המסחר. יש לך כבר חנות משלך — היום רק מסתכלים.' };
  if (sc.lastClosed != null && st.clock.day - sc.lastClosed < SHOP.cooldownDays) return { ok: false, none: true, text: 'עברת ברחוב המסחר. אין כרגע עסק חדש שמוצע למכירה.' };
  const n = sc.n + 1; inst = generate(st.seed, n, st.macro.cpiPpm, st.clock.day);
  inst.id = 'shop-' + n; inst.lastTurn = turnId; sc.n = n; sc.list[inst.id] = inst; sc.open = inst.id;
  const must = (r) => { if (!r.ok) throw new Error('shop: schedule ' + r.reason); };
  if (inst.drift.kind !== 'none') must(schedule(st, { id: inst.id + ':drift', due: inst.drift.day, kind: 'shop-drift', data: { inst: inst.id, label: 'שינוי בהצעה על החנות' } }));
  must(schedule(st, { id: inst.id + ':expire', due: inst.deadline, kind: 'shop-expire', data: { inst: inst.id, label: 'סוף תוקף ההצעה על החנות' } }));
  note(st, 'shop-offer', inst.ask);
  return { ok: true, instance: inst.id, created: true };
}

function view(st, id, { dialogue = false } = {}) {
  const inst = instanceOf(st, id); if (!inst) throw new Error('shop: no instance ' + id);
  const open = inst.status === 'open', actions = [], points = [];
  const act = (a, pt) => {
    const blk = a.done ? { reason: 'done' } : a.block;
    const row = { id: a.id, type: a.type, label: a.label, state: a.done ? 'done' : blk ? 'blocked' : 'available', reason: a.done || !blk ? null : blk.text,
      cost: { money: a.money || 0, days: a.days || 0 }, confirm: !!a.confirm, essential: !!a.essential, exit: !!a.exit, args: a.args || {} };
    if (a.oddsBp != null) { row.oddsBp = a.oddsBp; row.odds = oddsText(a.oddsBp); }
    if (a.insult) { row.insult = true; row.risk = INSULT_RULE; }
    actions.push(row); if (pt) points.push({ id: 'pt-' + a.id, kind: pt.kind, label: a.label, anchor: pt.anchor, action: a.id });
  };
  if (open) {
    act({ id: 'talk', type: 'talk', label: `לדבר עם ${inst.owner.name}`, essential: true, args: { with: 'owner' } }, { kind: 'talk', anchor: 'counter' });
    for (const what of Object.keys(SHOP.inspections)) {
      const I = SHOP.inspections[what], fee = feeOf(inst, what), done = inst.inspections[what] != null;
      act({ id: 'inspect-' + what, type: 'inspect', label: I.label, money: fee, days: I.days, confirm: fee > 0 || I.days > 0, essential: true, args: { what }, done, block: done ? null : blockOf(st, inst, 'inspect', { what }) }, { kind: I.kind, anchor: I.anchor });
    }
    act({ id: 'consult', type: 'consult', label: `להתייעץ עם היועץ (נשארו ${advisor.left(st)} שאלות)`, confirm: true, essential: true, block: blockOf(st, inst, 'consult') }, { kind: 'consult', anchor: 'phone' });
    const ob = blockOf(st, inst, 'offer');
    for (const bp of SHOP.offerSteps) {
      const amount = down(inst.price - pctBp(inst.price, bp), S(100)), b = ob || blockOf(st, inst, 'offer', { amount }), odds = b ? null : oddsBp(inst, amount);
      act({ id: 'offer-' + bp, type: 'offer', label: `להציע ${fmt(amount)} (${pc(bp)} פחות)`, confirm: true, essential: bp === SHOP.offerSteps[0], args: { amount }, block: b, oddsBp: odds, insult: !b && isInsult(inst, amount) });
    }
    points.push({ id: 'pt-offer', kind: 'offer', label: 'להציע מחיר', anchor: 'counter-deal', action: 'offer-' + SHOP.offerSteps[0] });
    act({ id: 'buy-cash', type: 'buy', label: `לקנות ב־${fmt(inst.price)} במזומן`, money: inst.price, confirm: true, essential: true, exit: true, args: { pay: 'cash' }, block: blockOf(st, inst, 'buy', { pay: 'cash' }) }, { kind: 'offer', anchor: 'contract' });
    const dn = pctBp(inst.price, inst.finance.minDownBp);
    act({ id: 'buy-seller', type: 'buy', label: inst.known.said.finance != null && inst.finance.ok ? `לקנות בתשלומים: ${fmt(dn)} עכשיו, השאר ב־${inst.finance.months} חודשים` : 'לקנות בתשלומים ל' + ownerT(inst.owner),
      money: inst.known.said.finance != null && inst.finance.ok ? dn : 0, confirm: true, essential: true, exit: true, args: { pay: 'seller' }, block: blockOf(st, inst, 'buy', { pay: 'seller' }) });
    act({ id: 'decline', type: 'decline', label: 'לוותר על העסקה', confirm: true, essential: true, exit: true });
  }
  act({ id: 'leave', type: 'leave', label: open ? 'לצאת לרחוב (ההצעה נשארת פתוחה)' : 'לחזור ללוח', essential: true, exit: true }, { kind: 'exit', anchor: 'door' });
  const t = inst.talks, mood = t.agreed ? 'agreed' : t.ended ? 'ended' : t.final ? 'final' : inst.patience <= 1 ? 'tense' : 'calm';
  const out = {
    scene: 'shop', instance: id, level: 'B', title: TEXT.title, status: open ? 'open' : 'closed',
    place: { env: 'street-shop', entry: 'street', exit: 'door', variant: inst.status === 'bought' ? 'after-purchase' : 'for-sale', shop: inst.type, name: inst.name },
    cast: [{ id: 'owner', name: inst.owner.name, g: inst.owner.g, role: (inst.owner.g === 'f' ? 'בעלת ' : 'בעל ') + inst.name, mood: tx(st, inst, TEXT.mood[mood]) }],
    intro: TEXT.intro(inst.owner, inst.name) + (open && broke(st, actions) ? ' בחשבון אין היום מספיק לבדיקה בתשלום. לדבר, לשאול ולהציע מחיר לא עולה כלום — וההצעה נשארת פתוחה עד סוף התוקף שלה.' : ''), visits: inst.visits,   // the second review, S12: a player with no money is told what is still free
    facts: factRows(st, inst), missing: open ? unverified(inst) : [], numbers: numbersOf(st, inst),
    changes: inst.changes.slice(inst.seenChanges).map((c) => c.text),
    offers: inst.offers.map((o) => ({ n: o.n, amount: o.amount, accepted: o.accepted, counter: o.counter, ended: !!o.ended, hardened: !!o.hardened })),
    advice: (() => { const ids = Object.keys(st.advisor.answered).filter((x) => x.startsWith(id + ':adv:')); return ids.length ? st.advisor.answered[ids[ids.length - 1]].answer : null; })(),
    result: inst.result, actions, points,
    dialogue: null, save: { safe: true, note: 'כל מה שנשאל, נבדק או הוצע כבר שמור. אפשר לצאת ולחזור עד סוף תוקף ההצעה.' },
  };
  if (dialogue && open) {
    out.dialogue = { with: 'owner', lines: Object.keys(inst.asked).map((q) => ({ who: inst.owner.name, text: answerText(st, inst, q) })),
      options: Object.keys(TEXT.questions).map((q) => ({ id: q, label: TEXT.questions[q], state: inst.asked[q] != null ? 'done' : 'available' })) };
  }
  return out;
}
/** The same knowledge as `facts`, as numbers (agorot / days) for charts, for the advisor sheet and for scripted players. Player-known only. */
function numbersOf(st, inst) {
  const k = inst.known, n = { ask: inst.ask, price: inst.price, statedRev: inst.stated.rev, statedProfit: inst.stated.profit, deadline: inst.deadline, daysLeft: Math.max(0, inst.deadline - st.clock.day),
    asked: Object.keys(inst.asked), inspected: Object.keys(inst.inspections), offers: inst.offers.length, agreed: inst.talks.agreed, final: inst.talks.final, leverage: concessions(inst), minOffer: minOffer(inst), cash: st.household.cash,
    ended: !!inst.talks.ended, insultBelow: pctBp(inst.ask, P.insultBp), insult: { ...P.insult } };
  if (k.checked.revenue != null) { n.checkedRev = inst.truth.rev; n.checkedProfit = inst.truth.profit; }
  if (k.checked.equip != null) n.repair = inst.hidden.equip.cost;
  if (k.checked.equip != null || k.seen.equip != null) n.equipWorn = inst.hidden.equip.grade !== 'good';   // what was seen or checked, as data (the 3D dressing reads this, not the Hebrew)
  if (k.checked.lease != null) n.rentRiseBp = inst.hidden.lease.riseBp;
  if (k.checked.area != null) n.areaBp = inst.hidden.area.kind === 'chain' ? -inst.hidden.area.bp : inst.hidden.area.bp;
  if (k.checked.debt != null) n.debt = inst.hidden.debt;
  if (k.said.finance != null) n.finance = inst.finance.ok ? { minDown: pctBp(inst.price, inst.finance.minDownBp), months: inst.finance.months, spreadBp: inst.finance.spreadBp } : false;
  return n;
}
function answerText(st, inst, q) {
  if (q === 'revenue') return `בערך ${fmt(inst.stated.rev)} בחודש. הכול כתוב בדף.`;
  // what the owner SAYS, in the first person (the fact rows are written about the owner, in the third)
  if (q === 'finance') return inst.finance.ok ? `אפשר. לפחות ${pc(inst.finance.minDownBp)} עכשיו, והשאר ב־${inst.finance.months} תשלומים חודשיים, בריבית של פריים ועוד ${pc(inst.finance.spreadBp)}.` : 'לא. אני רוצה את כל הסכום במזומן.';
  if (q === 'reason' && inst.known.said.reason === 'true') return tx(st, inst, SHOP.reasons.find((r) => r.id === inst.reason).say);
  const spoken = {}; factRows(st, inst, spoken);
  return spoken[q] || '';
}

/** A question to the owner: free, takes no time, and asking twice changes nothing. */
function talk(st, id, action) {
  const inst = instanceOf(st, id);
  if (!inst || inst.status !== 'open') return { ok: false, reason: 'closed', text: B.closed };
  const q = action.q; if (!own(TEXT.questions, q)) return { ok: false, reason: 'bad-question', text: 'אין שאלה כזאת.' };
  const repeat = inst.asked[q] != null;
  if (!repeat) { inst.asked[q] = st.clock.day; if (q !== 'revenue') inst.known.said[q] = answerMode(inst, q); }
  return { ok: true, repeat, line: { who: inst.owner.name, q: TEXT.questions[q], text: answerText(st, inst, q) } };
}

function propose(st, id, action) {
  const inst = instanceOf(st, id); if (!inst) return { ok: false, reason: 'closed', text: B.closed };
  const kind = action.kind, args = action.args || {}, blk = blockOf(st, inst, kind, args);
  if (blk) return { ok: false, reason: blk.reason, text: blk.text };
  const base = (pid, label, lines, money = 0, days = 0, extra = {}) => ({ ok: true, proposal: { id: id + ':' + pid, scene: 'shop', instance: id, kind, args, label, lines,
    cost: { money, days }, confirm: true, exit: false, ...(days > 0 ? { time: preview(st, days) } : {}), ...extra } });
  if (kind === 'inspect') {
    const I = SHOP.inspections[args.what], fee = feeOf(inst, args.what), lines = [];
    lines.push(fee > 0 ? `עלות: ${fmt(fee)}, מהחשבון.` : 'בלי תשלום.');
    lines.push(I.days > 0 ? `זמן: ${I.days === 1 ? 'יום אחד' : I.days + ' ימים'} — עד ${dateText(st.clock.day + I.days)}.` : 'לא לוקח זמן.');
    if (I.days > 0) for (const d of preview(st, I.days).due) lines.push(`בזמן הזה: ${d.text} (${dateText(d.day)}).`);
    lines.push('הבדיקה מגלה את מה שיש — היא לא משנה את העסק.');
    return base('inspect:' + args.what, I.label, lines, fee, I.days, { confirm: fee > 0 || I.days > 0 });
  }
  if (kind === 'offer') {
    if (args.amount == null) return { ok: false, reason: 'bad-amount', text: B['bad-amount'] };
    const odds = oddsBp(inst, args.amount), insult = isInsult(inst, args.amount);
    const lines = [`ההצעה שלך: ${fmt(args.amount)} (המחיר עכשיו ${fmt(inst.price)}).`, `הסיכוי ש${ownerT(inst.owner)} ${inst.owner.g === 'f' ? 'תסכים' : 'יסכים'}: ${oddsText(odds)}.`,
      'אם לא — בדרך כלל תגיע הצעה נגדית, גבוהה מהמחיר הנמוך ביותר של ' + ownerT(inst.owner) + ', והסבלנות תרד.'];
    if (insult) lines.push(INSULT_RULE);
    return base('offer:' + (inst.offers.length + 1), `להציע ${fmt(args.amount)}`, lines, 0, 0, { oddsBp: odds, ...(insult ? { insult: { ...P.insult } } : {}) });
  }
  if (kind === 'buy') {
    const seller = args.pay === 'seller', dn = seller ? (args.down == null ? pctBp(inst.price, inst.finance.minDownBp) : args.down) : inst.price;
    const lines = [`מחיר: ${fmt(inst.price)}.`];
    let payment = 0;
    if (seller) {
      const rate = st.macro.primeBp + inst.finance.spreadBp; payment = annuity(inst.price - dn, rate, inst.finance.months);
      lines.push(`עכשיו: ${fmt(dn)}. היתרה ${fmt(inst.price - dn)} ב־${inst.finance.months} תשלומים של כ־${fmt(payment)} בחודש (ריבית ${pc(rate)}: פריים ועוד ${pc(inst.finance.spreadBp)}).`);
    } else lines.push('כל הסכום יורד מהחשבון עכשיו.');
    lines.push(`בחשבון יישארו ${fmt(st.household.cash - dn)}.`);
    const miss = unverified(inst); if (miss.length) lines.push('לא נבדק: ' + miss.map((m) => m.label).join(', ') + '.');
    lines.push('חנות דורשת זמן: בלוק אחד בחודש לפחות, אחרת המחזור יורד.');
    return base('buy', seller ? 'לקנות בתשלומים' : 'לקנות במזומן', lines, dn, 0, { exit: true, down: dn, payment });
  }
  if (kind === 'decline') return base('decline', 'לוותר על העסקה', ['ההצעה תיסגר ולא תחזור.', 'לא משלמים דבר.'], 0, 0, { exit: true });
  if (kind === 'consult') {
    return { ok: true, proposal: { id: adviceId(inst), scene: 'shop', instance: id, kind, args, label: 'לשאול את היועץ: "כדאי לי לקנות את החנות הזאת?"',
      lines: ['השאלה: כדאי לי לקנות את החנות הזאת, לפי מה שידוע לי עכשיו?', `זה ישתמש בשאלה אחת מתוך ${advisor.left(st)} שנשארו.`, `התשובה מסבירה את המצב שלך. היא לא יודעת מה ${ownerT(inst.owner)} ${inst.owner.g === 'f' ? 'מסתירה' : 'מסתיר'} ולא מה יקרה.`],
      cost: { money: 0, days: 0 }, confirm: true, exit: false, question: 1 } };
  }
  return { ok: false, reason: 'bad-kind', text: 'פעולה לא מוכרת.' };
}

function closeOffer(st, inst, status, result) {
  inst.status = status; inst.result = { status, day: st.clock.day, ...result };
  cancel(st, inst.id + ':drift'); cancel(st, inst.id + ':expire'); cancel(st, inst.id + ':expire2');
  if (st.scenes.open === inst.id) st.scenes.open = null;
  st.scenes.lastClosed = st.clock.day;
}

/** Apply a confirmed proposal, exactly once. env = {advance(days) → the clock summary}. */
function apply(st, id, q, env) {
  const inst = instanceOf(st, id); if (!inst) return { ok: false, reason: 'closed', text: B.closed };
  if (inst.done[q.id]) return { ok: true, repeat: true, exit: !!inst.done[q.id].exit, result: inst.done[q.id] };
  const kind = q.kind, args = q.args || {}, blk = blockOf(st, inst, kind, args);
  if (blk) return { ok: false, reason: blk.reason, text: blk.text };
  const finish = (res) => { inst.done[q.id] = { ...res, day: st.clock.day }; return { ok: true, repeat: false, exit: !!res.exit, result: inst.done[q.id] }; };
  const day0 = st.clock.day;
  if (kind === 'inspect') {
    const I = SHOP.inspections[args.what], fee = feeOf(inst, args.what), k = inst.known;
    if (fee > 0) { post(st, 'm' + st.month + ':shop:' + id + ':' + args.what, 'inspection', I.label + ' — ' + inst.name, [['X:business:inspection', fee], ['A:cash', -fee]]); st.household.cash -= fee; }
    inst.inspections[args.what] = day0;
    const time = I.days > 0 ? env.advance(I.days) : null;
    if (args.what === 'look') { k.seen.equip = day0; if (k.seen.revenue == null) k.seen.revenue = SEEN_KEY.look; }
    if (args.what === 'watch') { k.seen.revenue = SEEN_KEY.watch; k.checked.area = st.clock.day; }
    if (args.what === 'books') { k.checked.revenue = st.clock.day; k.checked.debt = st.clock.day; }
    if (args.what === 'lease') k.checked.lease = st.clock.day;
    if (args.what === 'tech') k.checked.equip = st.clock.day;
    const rows = factRows(st, inst), want = I.reveals.flatMap((f) => (f === 'revenue' ? ['revenue', 'profit'] : [f]));
    const lines = rows.filter((r) => want.some((f) => r.id === f + ':checked' || r.id === f + ':seen')).map((r) => `${r.label}: ${r.value}`);
    return finish({ kind, what: args.what, fee, days: I.days, lines, time, exit: false });
  }
  if (kind === 'offer') {
    const X = args.amount, eff = effectiveFloor(inst), n = inst.offers.length + 1, c = concessions(inst), p0 = inst.price, s0 = inst.shift, o = inst.owner, f = o.g === 'f';
    if (X >= eff) {
      inst.price = X; inst.talks.agreed = true; inst.offers.push({ n, day: day0, amount: X, accepted: true, counter: null, c, s0, s1: s0, p0 });
      return finish({ kind, accepted: true, amount: X, lines: [`${o.name} ${f ? 'חושבת' : 'חושב'} רגע — ו${f ? 'מסכימה' : 'מסכים'}. המחיר: ${fmt(X)}.`], exit: false });
    }
    // refused. An insulting offer has its stated risk (the rule is on the confirmation sheet); which owner this is was fixed with the shop.
    const insult = isInsult(inst, X), fate = insult ? insultFate(inst, n) : 'none', lines = [`${o.name} ${f ? 'מסרבת' : 'מסרב'} ל־${fmt(X)}.`];
    inst.patience -= insult ? 2 : 1; inst.ev.lo = Math.max(inst.ev.lo, X + c - s0);
    if (fate === 'end') {
      inst.talks.final = true; inst.talks.ended = true;
      inst.offers.push({ n, day: day0, amount: X, accepted: false, counter: null, ended: true, c, s0, s1: s0, p0 });
      lines.push(`ההצעה פגעה. ${o.name} ${f ? 'מפסיקה' : 'מפסיק'} את המשא ומתן: המחיר נשאר ${fmt(p0)}, ואין יותר מיקוח.`);
      return finish({ kind, accepted: false, amount: X, counter: null, ended: true, final: true, lines, exit: false });
    }
    if (fate === 'harden') inst.shift += pctBp(inst.ask, P.insult.shiftBp);
    // the counter-offer: the middle between the two prices, but never closer than the owner's own margin to the lowest
    // price he would take — so it shows that his lowest price is somewhere below it, and never where
    const counter = counterOf(inst, p0, X, effectiveFloor(inst), counterPad(inst));
    inst.price = counter; if (counter < p0) inst.ev.hi = Math.min(inst.ev.hi, counter + c - inst.shift);
    if (inst.patience <= 0) inst.talks.final = true;
    inst.offers.push({ n, day: day0, amount: X, accepted: false, counter, hardened: fate === 'harden', c, s0, s1: inst.shift, p0, mood: inst.patience <= 0 ? 'final' : inst.patience <= 1 ? 'tense' : 'calm' });
    lines.push(counter < p0 ? `ההצעה הנגדית: ${fmt(counter)}.` : `${o.name} לא ${f ? 'יורדת' : 'יורד'} מהמחיר: ${fmt(counter)}.`);
    if (fate === 'harden') lines.push(`ההצעה פגעה: ${o.name} ${f ? 'מקשיחה' : 'מקשיח'} את העמדה, והמחיר הנמוך ביותר ${f ? 'שלה' : 'שלו'} עלה ב־${fmt(pctBp(inst.ask, P.insult.shiftBp))}.`);
    else if (insult) lines.push('ההצעה הנמוכה פגעה, והסבלנות קצרה יותר.');
    if (inst.talks.final) lines.push('זה המחיר האחרון. אין יותר מיקוח.');
    return finish({ kind, accepted: false, amount: X, counter, ended: false, hardened: fate === 'harden', final: inst.talks.final, lines, exit: false });
  }
  if (kind === 'buy') {
    const seller = args.pay === 'seller', price = inst.price, dn = seller ? (args.down == null ? pctBp(price, inst.finance.minDownBp) : args.down) : price;
    const h = inst.hidden, debtTransfers = h.debt > 0 && inst.known.checked.debt == null, asset = 'biz' + inst.n, events = [];
    events.push({ key: 'lease', type: 'lease', due: inst.created + h.lease.monthsLeft * CAL.monthDays, riseBp: h.lease.riseBp, label: 'חידוש חוזה השכירות של החנות' });
    if (h.equip.cost > 0) events.push({ key: 'equip', type: 'equip', due: inst.created + h.equip.inDays, amount: h.equip.cost, label: 'הציוד בחנות' });
    if (h.area.kind !== 'none') events.push({ key: 'area', type: h.area.kind, due: inst.created + h.area.inDays, bp: h.area.bp, label: 'שינוי ברחוב של החנות' });
    if (debtTransfers) events.push({ key: 'debt', type: 'debt', due: day0 + SHOP.debtAfterDays, amount: h.debt, label: 'חוב ישן לספק' });
    const rate = st.macro.primeBp + inst.finance.spreadBp;
    openBusiness(st, { id: asset, name: inst.name, type: inst.type, sub: inst.sub, offer: id, price, down: dn, finance: seller ? { months: inst.finance.months, spreadBp: inst.finance.spreadBp } : null,
      payment: seller ? annuity(price - dn, rate, inst.finance.months) : 0, model: { rev: inst.truth.rev, cogsBp: inst.truth.cogsBp, rent: inst.truth.rent, wages: inst.truth.wages, other: inst.truth.other },
      liquidation: inst.liquidation, events });
    closeOffer(st, inst, 'bought', { price, pay: seller ? 'seller' : 'cash', down: dn, asset });
    signal(st, id + ':bought', 'shop.bought', { instance: id, asset, price, pay: seller ? 'seller' : 'cash', checked: Object.keys(inst.known.checked), offers: inst.offers.length });
    schedule(st, { id: id + ':fu', due: day0 + SHOP.followUpDays.bought, kind: 'signal', data: { id: id + ':fu', type: 'shop.followup', data: { instance: id, outcome: 'bought', asset }, label: 'חודש ראשון עם החנות' } });
    return finish({ kind, price, pay: seller ? 'seller' : 'cash', down: dn, asset, lines: [`החנות שלך. שילמת ${fmt(dn)}${seller ? `, והיתרה ${fmt(price - dn)} בתשלומים` : ''}.`, `התוצאות הראשונות יגיעו ב־${dateText(day0 + CAL.monthDays)}.`], exit: true });
  }
  if (kind === 'decline') {
    closeOffer(st, inst, 'declined', {});
    signal(st, id + ':declined', 'shop.declined', { instance: id, checked: Object.keys(inst.known.checked), offers: inst.offers.length });
    schedule(st, { id: id + ':fu', due: day0 + SHOP.followUpDays.declined, kind: 'signal', data: { id: id + ':fu', type: 'shop.followup', data: { instance: id, outcome: 'declined', after: inst.after }, label: 'מה קרה לחנות שוויתרת עליה' } });
    return finish({ kind, lines: ['ויתרת על העסקה. לא שילמת דבר.'], exit: true });
  }
  if (kind === 'consult') {
    const a = advice(st, inst), r1 = advisor.request(st, q.id, 'shop');
    if (!r1.ok) return { ok: false, reason: r1.reason, text: B['no-quota'] };
    const r2 = advisor.resolve(st, q.id, a); if (!r2.ok) return { ok: false, reason: r2.reason, text: B['no-quota'] };
    return finish({ kind, consumed: r2.consumed, answer: r2.answer, lines: [a.snapshot, a.upside, a.risk, a.missing, ...a.options.map((o) => '• ' + o)], exit: false });
  }
  return { ok: false, reason: 'bad-kind', text: 'פעולה לא מוכרת.' };
}

/* ------------------------------------------------------------------ what time does to an open offer (both fixed at generation) */
function onDrift(st, it) {
  const inst = instanceOf(st, it.data.inst); if (!inst || inst.status !== 'open') return { text: null };
  const D = SHOP.drift.find((d) => d.id === inst.drift.kind); let text;
  if (inst.drift.kind === 'buyer') {
    // the owner's lowest price and — when the price was already bargained down — the standing price rise by the same
    // amount. The new price is a function of what the player already saw, so it says nothing more about the lowest price.
    const rise = pctBp(inst.ask, D.shiftBp); inst.shift += rise;
    if (!inst.talks.agreed && inst.price < inst.ask) { inst.price = Math.min(inst.ask, inst.price + rise); text = `קונה נוסף התעניין ב${inst.name}. ${inst.owner.name} פחות ${inst.owner.g === 'f' ? 'גמישה' : 'גמיש'}, והמחיר עלה ל־${fmt(inst.price)}.`; }
    else text = `קונה נוסף התעניין ב${inst.name}. ${inst.owner.name} פחות ${inst.owner.g === 'f' ? 'גמישה' : 'גמיש'} במחיר${inst.talks.agreed ? ', אבל הסיכום איתך עומד' : ''}.`;
  } else {
    inst.shift += signedBp(inst.ask, D.shiftBp);
    if (!inst.talks.agreed) { inst.price = Math.max(minOffer(inst), down(inst.price - pctBp(inst.price, D.priceBp), S(100))); text = `עבר זמן ואין קונה. ${inst.owner.name} ${inst.owner.g === 'f' ? 'הורידה' : 'הוריד'} את המחיר ל־${fmt(inst.price)}.`; }
    else text = `עבר זמן. ${inst.owner.name} מחכה לתשובה שלך על המחיר שסיכמתם.`;
  }
  inst.changes.push({ day: st.clock.day, text });
  return { text };
}
function onExpire(st, it) {
  const inst = instanceOf(st, it.data.inst); if (!inst || inst.status !== 'open') return { text: null };
  const A = SHOP.after.find((a) => a.id === 'relist'); let text;
  if (inst.after === 'relist' && !inst.relisted) {
    inst.relisted = true; inst.deadline = st.clock.day + A.days; inst.shift += signedBp(inst.ask, A.shiftBp);
    if (!inst.talks.agreed) inst.price = Math.max(minOffer(inst), down(inst.price - pctBp(inst.price, A.priceBp), S(100)));
    inst.talks.final = false; inst.talks.ended = false; inst.patience = Math.max(inst.patience, 1); inst.relistAt = inst.offers.length;
    schedule(st, { id: inst.id + ':expire2', due: inst.deadline, kind: 'shop-expire', data: { inst: inst.id, label: 'סוף תוקף ההצעה על החנות' } });
    text = `התוקף של ההצעה על ${inst.name} עבר ואף אחד לא קנה. ההצעה חודשה עד ${dateText(inst.deadline)}, במחיר ${fmt(inst.price)}.`;
    inst.changes.push({ day: st.clock.day, text });
    return { text };
  }
  text = `ההצעה על ${inst.name} פגה: העסק נמכר לקונה אחר.`;
  inst.changes.push({ day: st.clock.day, text });
  closeOffer(st, inst, 'expired', {});
  signal(st, inst.id + ':expired', 'shop.expired', { instance: inst.id, visits: inst.visits });
  return { text };
}

/** Leaving the scene: the changes that were shown are now seen. Nothing else moves. */
function leave(st, id) { const inst = instanceOf(st, id); if (inst) inst.seenChanges = inst.changes.length; }

export const shop = defineScene({ id: 'shop', level: 'B', version: 1, enter, view, talk, propose, apply, leave, handlers: { 'shop-drift': onDrift, 'shop-expire': onExpire } });
export default shop;
