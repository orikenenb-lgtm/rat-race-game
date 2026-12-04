// מסלול חיים — CHAPTER 22: HANDING ON AND GIVING (08-CHAPTERS-4-9 §0 G1–G12, rules ≥ 6). Pure: state in, state mutated; no DOM, no wall clock, no random stream (G7: every uncertain thing is a hash of the seed and a tag).
// This file is the engine of the last chapter and of the end of a life. (sim/legacy.js is the older file of the rules migrations: not this.)
//   · MENTORING — a young person (תמר) asks for a few hours a month. It takes a block of the month (`legacy22_cost.js`) and a small cost; a month without a free block is a month without a meeting. Her step (0–5) follows the months that really were given.
//   · A FUND FOR GIVING — a plain product: a deposit leaves the household's net worth for good (it is not counted again), a tax credit of a share of the deposit (never more than the gift, on a yearly ceiling) comes back once, and a monthly grant is paid out of the fund for a chosen cause.
//   · A PLAN FOR CONTINUITY — a one-time document (a fee): who continues, and a share of the estate for the causes. It moves no money today.
//   · HANDING ON A SHOP — once in a life, for a shop that ran long enough: value from the last twelve results, three ways (sell now at a discount; hand to a manager or partner in instalments, one may slip; a managed transition with a block a month). Tax as on a gain; the rest is a receivable that is paid in instalments.
//   · THE END — when chapter 22 is complete, at the age cap, or when the player chooses: `status` becomes 'complete', `world.end = {m, kind}`; the clock stops and the summary screen (ui/views/ending.js) is all that is left.
// Everything is a ledger entry keyed m<month>:lg:<k>:<line> (A:lg:daf / A:lg:recv; I:lg:credit / I:lg:sale; X:lg:ment / grant / fee). Nothing can make money by itself: a deposit is paid before its credit, the credit is a share of it, a payout is the price less tax, and it happens once.
import { post, balance } from '../ledger.js';
import { schedule, cancel, signal } from '../clock.js';
import { ECON, rulesOf } from '../content/economy.js';
import { CAL } from '../content/calendar.js';
import { pctBp, mulDiv } from '../money.js';
import { hashStr } from '../rng.js';
import { pay } from './credit.js';
import { unitOf } from './partnership.js';
import { activeBusiness } from './business.js';
import { taxOn } from './work.js';
import { endForAsset } from './contracts.js';
import { note } from './util.js';
import { remember } from './history.js';
import { lgOf, lgBlocks } from './legacy22_cost.js';
import { mentLines, depLines, planLines, heirsLines, succLines, endLines, MENTEE } from '../content/legacy22.js';

const Q = () => ECON.v6.lg, isInt = Number.isSafeInteger, MD = CAL.monthDays;
export { lgBlocks };
export const ITEM = Object.freeze({ month: 'lg-month' });
export const stateOf = lgOf;
export const opened = (st) => !!(rulesOf(st).v6 && st.world && st.world.opened && st.world.opened[22] != null);
export const ended = (st) => !!(st.world && st.world.end && st.world.end.m != null);
const key = (st, k, line) => 'm' + st.month + ':lg:' + k + ':' + line, dkey = (st, w, line) => 'm' + st.month + ':lg:d' + w.n + ':' + line;
const hashN = (st, tag) => (hashStr(st.seed + ':lg:' + tag) >>> 0);
const unit = (st) => unitOf(st), year = (st) => Math.floor(st.month / 12);
const no = (reason, text) => ({ ok: false, reason, text });

/* ------------------------------------------------------------------ the record */
const blank = (st) => ({ b: st.world.opened[22], k: 0, am: 0, chain: false, given: null, n: 0,
  ment: { on: 0, since: null, m: 0, run: 0, best: 0, stage: 0, miss: 0, starts: 0, last: null },
  daf: { bal: 0, dep: 0, n: 0, out: 0, cred: 0, credY: {}, plan: null, run: 0, best: 0, paidM: -9, gm: 0, lapsed: 0 },
  heirs: null, succ: null, dream: null, r1: 0, r2: 0, done: 0, hist: [] });
export function start(st) {
  if (!opened(st) || !st.world || st.world.lg) return false; st.world.lg = blank(st); remember(st, 'za', null, 'lg-open', { b: st.world.lg.b });
  const w = st.world.lg; w.chain = schedule(st, { id: 'lg:1', due: st.clock.day + MD, kind: ITEM.month, data: { k: 1 } }, { late: true }).ok !== false; return true;
}
const hist = (st, w, tag, x) => { w.hist.push([st.month, tag, x | 0]); if (w.hist.length > 24) w.hist.shift(); };
const open = (st) => { const w = stateOf(st); return w && opened(st) && !ended(st) ? w : null; };
const gate = (st) => { const w = stateOf(st); if (!w || !opened(st)) return no('closed', 'הפרק האחרון עוד לא נפתח.'); if (ended(st)) return no('ended', 'החיים האלה כבר הסתיימו.'); if (st.arrangement) return no('arrangement', 'בזמן הסדר חוב לא מחליטים על נתינה או על העברה.'); return null; };

/* ------------------------------------------------------------------ mentoring */
export function mentQuote(st, on) {
  const w = stateOf(st), g = gate(st); if (g) return g; const m = w.ment;
  if (on && m.on) return no('on', 'החניכה כבר מתקיימת.'); if (!on && !m.on) return no('off', 'אין חניכה פעילה.');
  const cost = pctBp(unit(st), Q().ment.costBp);
  return { ok: true, on: !!on, cost };
}
export const mentSheet = (st, on) => { const q = mentQuote(st, on); return q.ok ? mentLines({ on: !q.on ? true : false, cost: q.cost }) : null; };
export function mentSet(st, on) {
  const w = stateOf(st), q = mentQuote(st, on); if (!q.ok) return (on ? w && w.ment.on : w && !w.ment.on) ? { ok: true, repeat: true } : q;
  w.n += 1; const m = w.ment; m.on = on ? 1 : 0; if (on) { m.since = st.month; m.starts += 1; m.run = 0; } hist(st, w, on ? 'ment-on' : 'ment-off', 0);
  note(st, on ? 'lg-ment-on' : 'lg-ment-off', m.m); remember(st, 'za', null, on ? 'lg-ment-on' : 'lg-ment-off', { m: m.m }); return { ok: true, on: !!on };
}
const stageOf = (m) => Q().ment.stages.filter((x) => m >= x).length;

/* ------------------------------------------------------------------ the fund for giving */
const planAmt = (st, w) => { const p = w.daf.plan; return p ? mulDiv(p.amt, st.macro.cpiPpm, p.cpi0) : 0; };
export const funded = (st, w = stateOf(st)) => { const a = w ? planAmt(st, w) : 0; return a > 0 && w.daf.bal >= Q().daf.ahead * a; };
export function depQuote(st, lv) {
  const w = stateOf(st), g = gate(st); if (g) return g; const D = Q().daf, i = lv | 0; if (!(i >= 0 && i < D.dep.length)) return no('bad', 'אין הפרשה כזאת.');
  const U = unit(st), amount = D.dep[i] * U, room = Math.max(0, D.capU * U - (w.daf.credY[year(st)] | 0)), base = Math.min(amount, room), credit = pctBp(base, D.credBp);
  if (amount > st.household.cash) return no('cannot-afford', 'אין בחשבון מספיק כסף להפרשה הזאת.');
  return { ok: true, lv: i, units: D.dep[i], amount, base, credit, credBp: D.credBp, bal: w.daf.bal };
}
export const depSheet = (st, lv) => { const q = depQuote(st, lv); return q.ok ? depLines(q) : null; };
export function dep(st, lv) {
  const w = stateOf(st), q = depQuote(st, lv); if (!q.ok) return q;
  w.n += 1; const d = w.daf;
  post(st, dkey(st, w, 'dep'), 'legacy', 'קרן נתינה — הפרשה', [['A:lg:daf', q.amount], ['A:cash', -q.amount]]); st.household.cash -= q.amount;
  if (q.credit > 0) { post(st, dkey(st, w, 'cred'), 'legacy-credit', 'קרן נתינה — זיכוי מס', [['A:cash', q.credit], ['I:lg:credit', -q.credit]]); st.household.cash += q.credit; d.cred += q.credit; d.credY[year(st)] = (d.credY[year(st)] | 0) + q.base; }
  d.bal += q.amount; d.dep += q.amount; d.n += 1; hist(st, w, 'dep', q.amount); note(st, 'lg-dep', q.amount); remember(st, 'za', null, 'lg-dep', { lv: q.lv }); return { ok: true, amount: q.amount, credit: q.credit };
}
export function planQuote(st, gi, causes) {
  const w = stateOf(st), g = gate(st); if (g) return g; const D = Q().daf, i = gi | 0, c = ['edu', 'com', 'mix'].includes(causes) ? causes : 'mix';
  if (!(i >= 0 && i < D.gr.length)) return no('bad', 'אין תוכנית כזאת.');
  const amt = pctBp(unit(st), D.gr[i]); return { ok: true, gi: i, causes: c, amt, bal: w.daf.bal, ahead: D.ahead };
}
export const planSheet = (st, gi, causes) => { const q = planQuote(st, gi, causes); return q.ok ? planLines(q) : null; };
export function planSet(st, gi, causes) {
  const w = stateOf(st), q = planQuote(st, gi, causes); if (!q.ok) return q; const d = w.daf, p = d.plan;
  if (p && p.gi === q.gi && p.causes === q.causes) return { ok: true, repeat: true };
  w.n += 1; d.plan = { gi: q.gi, causes: q.causes, amt: q.amt, cpi0: st.macro.cpiPpm, m: st.month }; d.run = 0; hist(st, w, 'plan', q.gi); note(st, 'lg-plan', q.gi); return { ok: true, amt: q.amt };
}

/* ------------------------------------------------------------------ a plan for continuity */
export function heirsQuote(st, sh) {
  const w = stateOf(st), g = gate(st); if (g) return g; if (w.heirs) return no('done', 'תכנון ההמשכיות כבר נחתם.');
  const H = Q().heirs, i = sh | 0; if (!(i >= 0 && i < H.shares.length)) return no('bad', 'אין חלוקה כזאת.');
  const fee = pctBp(unit(st), H.feeBp); if (fee > st.household.cash) return no('cannot-afford', 'אין בחשבון מספיק כסף לשכר הטרחה.');
  return { ok: true, sh: i, share: H.shares[i], fee };
}
export const heirsSheet = (st, sh) => { const q = heirsQuote(st, sh); return q.ok ? heirsLines(q) : null; };
export function heirsSign(st, sh) {
  const w = stateOf(st), q = heirsQuote(st, sh); if (!q.ok) return w && w.heirs && q.reason === 'done' ? { ok: true, repeat: true } : q;
  w.n += 1; pay(st, dkey(st, w, 'heirs'), 'legacy-fee', 'תכנון להמשכיות — שכר טרחה', 'X:lg:fee', q.fee); w.heirs = { m: st.month, share: q.share, fee: q.fee };
  hist(st, w, 'heirs', q.share); note(st, 'lg-heirs', q.share); remember(st, 'za', null, 'lg-heirs', { share: q.share }); return { ok: true, fee: q.fee };
}

/* ------------------------------------------------------------------ handing on a shop */
const shopOf = (st) => { const a = activeBusiness(st); return a && a.months >= Q().succ.minM && Array.isArray(a.history) && a.history.length >= 12 ? a : null; };
/** The value of a shop from its own last twelve results: a multiple of the year's profit (never below what the stock and equipment would fetch). */
export function valueOf(st, a) {
  const S = Q().succ, h = a.history.slice(-12), annual = Math.round(h.reduce((s, x) => s + (x[2] | 0), 0) * 12 / h.length), pos = Math.max(0, annual);
  return Math.max(a.liquidation | 0, Math.min(pctBp(pos, S.multBp), pctBp(pos, S.capBp)));
}
export function succQuote(st, kind) {
  const w = stateOf(st), g = gate(st); if (g) return g; const S = Q().succ;
  if (w.succ) return no('done', 'ההעברה כבר נעשתה: זה קורה פעם אחת בחיים האלה.'); if (!S[kind]) return no('bad', 'אין דרך כזאת.');
  const a = shopOf(st); if (!a) return no('no-shop', 'אין עכשיו עסק שרץ מספיק זמן כדי להעביר.');
  const K = S[kind], value = valueOf(st, a), price = pctBp(value, K.discBp), gain = Math.max(0, price - a.book), tax = gain > 0 ? taxOn(gain) : 0, net = price - tax;
  const up = Math.min(net, kind === 'sell' ? net : pctBp(price, K.upBp)), fee = pctBp(unit(st), S.feeBp), recv = net - up;
  if (fee > st.household.cash + up) return no('cannot-afford', 'אין מספיק כסף לשכר הטרחה.');
  return { ok: true, kind, asset: a.id, name: a.name, value, price, gain, tax, up, recv, fee, stage: K.stage, capBp: S.capBp };
}
export const succSheet = (st, kind) => { const q = succQuote(st, kind); return q.ok ? succLines(q) : null; };
export function succDo(st, kind) {
  const w = stateOf(st), q = succQuote(st, kind); if (!q.ok) return w && w.succ && q.reason === 'done' ? { ok: true, repeat: true } : q;
  const a = st.assets.find((x) => x.id === q.asset); w.n += 1;
  const lines = [['A:cash', q.up], ['A:lg:recv', q.recv], ['A:business:' + a.id, -a.book]]; if (q.tax > 0) lines.push(['X:tax', q.tax]);
  lines.push(q.price >= a.book ? ['I:lg:sale', -(q.price - a.book)] : ['X:business:writeoff', a.book - q.price]);
  post(st, dkey(st, w, 'sale'), 'legacy-sale', 'העברת ' + a.name, lines.filter((l) => l[1] !== 0)); st.household.cash += q.up;
  a.status = 'closed'; endForAsset(st, a.id); a.book = 0; a.closed = st.clock.day;
  for (const it of st.clock.items.filter((x) => x.data && (x.data.asset === a.id || (x.data.data && x.data.data.asset === a.id)))) cancel(st, it.id);
  signal(st, 'biz:' + a.id + ':closed', 'business.closed', { asset: a.id, months: a.months });
  pay(st, dkey(st, w, 'fee'), 'legacy-fee', 'העברת העסק — שכר טרחה', 'X:lg:fee', q.fee);
  const inst = q.recv > 0 ? Math.ceil(q.recv / q.stage) : 0;
  w.succ = { kind, m: st.month, name: a.name, value: q.value, price: q.price, tax: q.tax, up: q.up, recv: q.recv, recv0: q.recv, inst, got: 0, slipAt: kind === 'hand' ? 3 + (hashN(st, 'slip') % 10) : -1, slipUsed: 0, slips: 0, paid: 0 };
  hist(st, w, 'succ:' + kind, q.price); note(st, 'lg-succ', q.price); remember(st, 'za', a.id, 'lg-succ', { kind }); return { ok: true, ...q };
}

/* ------------------------------------------------------------------ the dream thread and the end */
export function setDream(st, out) {
  const w = stateOf(st); if (!w || !['kept', 'moved', 'open'].includes(out)) return { ok: false }; if (w.dream) return { ok: true, repeat: true };
  w.dream = { out, m: st.month }; hist(st, w, 'dream', 0); note(st, 'lg-dream', 0); return { ok: true };
}
export function endQuote(st) {
  if (!st.world || !rulesOf(st).v6) return no('rules', 'הסיכום זמין רק בכללים החדשים.'); if (ended(st)) return no('ended', 'החיים האלה כבר הסתיימו.'); if (st.status !== 'active') return no('inactive', 'החיים האלה נעצרו.');
  return { ok: true, chapter22: !!(st.world.opened && st.world.opened[22] != null) };
}
export const endSheet = (st) => { const q = endQuote(st); return q.ok ? endLines(q) : null; };
/** The life ends: the clock stops, the summary is what is left. kind: 'chapter' | 'age' | 'choice'. Once. */
export function finish(st, kind) {
  if (!st.world || ended(st) || st.status !== 'active') return { ok: false };
  st.world.end = { m: st.month, kind }; st.status = 'complete'; st.endedMonth = st.month; note(st, 'life-end', kind === 'chapter' ? 1 : kind === 'age' ? 2 : 3);
  remember(st, 'za', null, 'life-end', { kind }); return { ok: true, kind };
}
export const endLife = (st) => { const q = endQuote(st); return q.ok ? finish(st, 'choice') : (ended(st) ? { ok: true, repeat: true } : q); };
/** sim/chapters.js, once a month on bills day: a life that reached the age cap is summarised. */
export function ageCheck(st) {
  if (!rulesOf(st).v6 || !st.world || ended(st) || st.status !== 'active') return false;
  return Math.floor((ECON.startAgeMonths + st.month) / 12) >= Q().ageCap ? finish(st, 'age').ok : false;
}

/* ------------------------------------------------------------------ one month */
const planInForce = (st, w) => !!w.heirs && (!!w.succ || !shopOf(st));
function stepMonth(st, w) {
  const C = Q(), K = w.k, U = unit(st), m = w.ment, d = w.daf;
  let got = 1; if (w.given != null) got = w.given;
  const wantM = m.on ? C.ment.blocks : 0, mGot = wantM > 0 && got >= wantM, tGot = got >= wantM + 1;
  m.last = null;
  if (m.on) {
    pay(st, key(st, K, 'ment'), 'legacy-ment', 'חניכה — קפה, ספרים ונסיעות', 'X:lg:ment', pctBp(U, C.ment.costBp));
    if (mGot) { m.m += 1; m.run += 1; if (m.run > m.best) m.best = m.run; } else { m.run = 0; m.miss += 1; }
    m.last = { m: st.month, got: mGot }; const sg = stageOf(m.m); if (sg > m.stage) { m.stage = sg; hist(st, w, 'stage', sg); }
  } else m.run = 0;
  const amt = planAmt(st, w);
  if (amt > 0 && d.bal > 0) { const x = Math.min(d.bal, amt); post(st, key(st, K, 'grant'), 'legacy-grant', 'קרן נתינה — חלוקה', [['X:lg:grant', x], ['A:lg:daf', -x]]); d.bal -= x; d.out += x; d.gm = (d.gm | 0) + 1; d.paidM = st.month; if (x < amt) d.lapsed += 1; }
  else if (amt > 0) d.lapsed += 1;
  if (amt > 0 && funded(st, w)) { d.run += 1; if (d.run > d.best) d.best = d.run; } else d.run = 0;
  const s = w.succ;
  if (s && s.recv > 0) {
    const slip = s.kind === 'hand' && !s.slipUsed && st.month - s.m >= s.slipAt, blockOk = s.kind !== 'trans' || tGot;
    if (slip) { s.slipUsed = 1; s.slips += 1; hist(st, w, 'slip', 0); }
    else if (!blockOk) { hist(st, w, 'noblock', 0); }
    else { const x = Math.min(s.recv, s.inst); post(st, key(st, K, 'recv'), 'legacy-sale', 'העברת ' + s.name + ' — תשלום', [['A:cash', x], ['A:lg:recv', -x]]); st.household.cash += x; s.recv -= x; s.got += 1; s.paid += x; }
  }
  const pif = planInForce(st, w);
  if (pif && funded(st, w) && d.run >= 1) w.r1 = d.run; else w.r1 = 0;
  if (pif && m.on && mGot) w.r2 += 1; else w.r2 = 0;
  if (w.r1 >= C.goal.months || w.r2 >= C.goal.altMent) w.done = 1;
}
function onMonth(st, it) {
  const w = stateOf(st), k = it.data.k; if (!w || k !== w.k + 1) return { text: null };
  w.k = k; w.chain = false;
  if (!ended(st)) { w.am += 1; stepMonth(st, w); }
  if (!ended(st) && st.status === 'active') { w.chain = true; schedule(st, { id: 'lg:' + (k + 1), due: it.due + MD, kind: ITEM.month, data: { k: k + 1 } }, { late: true }); }
  return { text: null };
}
export const handlers = Object.freeze({ [ITEM.month]: onMonth });

/* ------------------------------------------------------------------ what the goals, the screens and the other chapters read */
export const lessonDone = (st) => { const w = stateOf(st); return !!w && w.done === 1; };
export const lessonRun = (st) => { const w = stateOf(st); return w ? (w.done ? Q().goal.months : Math.max(w.r1, w.r2)) : 0; };
/** The months in which the fund paid a grant (not in a row). */
export const grantMonths = (st) => { const w = stateOf(st); return w ? w.daf.gm | 0 : 0; };
export const mentMonths = (st) => { const w = stateOf(st); return w ? w.ment.m : 0; };
export const depTotal = (st) => { const w = stateOf(st); return w ? w.daf.dep : 0; };
export const mentStage = (st) => { const w = stateOf(st); return w ? w.ment.stage : 0; };
export const months = (st) => { const w = stateOf(st); return w ? w.am : 0; };
/** The receivable of a staged payout, counted at a haircut (realisable) and in full (book). The fund is not counted: it left the household. */
export const net = (st) => { const w = stateOf(st); return w && w.succ ? pctBp(w.succ.recv, 10000 - Q().succ.hairBp) : 0; };
export const bookNet = (st) => { const w = stateOf(st); return w && w.succ ? w.succ.recv : 0; };
export function view(st) {
  const C = Q(), w = stateOf(st); if (!w) return { on: false };
  const d = w.daf, m = w.ment, s = w.succ, mq = mentQuote(st, !m.on), eq = endQuote(st), pq = planQuote(st, d.plan ? d.plan.gi : 0, d.plan ? d.plan.causes : 'mix');
  const dq = [0, 1, 2].map((i) => depQuote(st, i)), hq = [0, 1, 2].map((i) => heirsQuote(st, i)), sq = ['sell', 'hand', 'trans'].map((k) => succQuote(st, k)), shop = shopOf(st), ok = (q) => q.ok;
  return { on: true, am: w.am, end: st.world.end || null, ended: ended(st), unit: unit(st), mentee: MENTEE,
    ment: { on: !!m.on, m: m.m, run: m.run, best: m.best, stage: m.stage, miss: m.miss, starts: m.starts, blocks: lgBlocks(st), can: ok(mq), why: mq.ok ? null : mq.text },
    daf: { bal: d.bal, dep: d.dep, out: d.out, cred: d.cred, n: d.n, plan: d.plan ? { gi: d.plan.gi, causes: d.plan.causes, amt: planAmt(st, w) } : null, funded: funded(st, w), run: d.run, best: d.best, lapsed: d.lapsed, ahead: C.daf.ahead },
    heirs: w.heirs, succ: s ? { kind: s.kind, name: s.name, price: s.price, recv: s.recv, paid: s.paid, got: s.got, slips: s.slips, m: s.m } : null, shop: shop ? { name: shop.name, value: valueOf(st, shop) } : null, dream: w.dream,
    can: { dep: dq.map(ok), whyDep: dq.map((q) => (q.ok ? null : q.text)), plan: ok(pq), heirs: hq.map(ok), whyHeirs: hq[0].ok ? null : hq[0].text, succ: sq.map(ok), whySucc: sq[0].ok ? null : sq[0].text, end: ok(eq) },
    sheets: { ment: mentSheet(st, !m.on) || [], dep: [0, 1, 2].map((i) => depSheet(st, i) || []), heirs: [0, 1, 2].map((i) => heirsSheet(st, i) || []), succ: ['sell', 'hand', 'trans'].map((k) => succSheet(st, k) || []), end: endSheet(st) || [] },
    count: { run: Math.max(w.r1, w.r2), need: C.goal.months, done: !!w.done, inForce: planInForce(st, w) } };
}
export function lgProblems(st) {
  const p = [], bad = (x) => p.push('legacy ' + x), w = st.world && st.world.lg;
  if (st.status === 'complete' && !(st.world && st.world.end && isInt(st.world.end.m))) bad('complete without an end');
  if (st.world && st.world.end && st.status === 'active') bad('an end on a life that goes on');
  if (w === undefined || w === null) return p;
  for (const k of ['k', 'am', 'n', 'r1', 'r2']) if (!isInt(w[k]) || w[k] < 0) bad(k);
  for (const k of ['bal', 'dep', 'out', 'cred', 'n']) if (!isInt(w.daf[k]) || w.daf[k] < 0) bad('daf ' + k);
  for (const k of ['m', 'run', 'stage', 'miss']) if (!isInt(w.ment[k]) || w.ment[k] < 0) bad('ment ' + k); if (w.ment.stage > 5) bad('stage');
  if (w.succ && (!isInt(w.succ.recv) || w.succ.recv < 0 || w.succ.recv > w.succ.recv0)) bad('receivable');
  if (st.ledger && st.ledger.bal) { if (balance(st, 'A:lg:daf') !== w.daf.bal) bad('ledger fund'); if (balance(st, 'A:lg:recv') !== (w.succ ? w.succ.recv : 0)) bad('ledger receivable'); }
  if (w.daf.dep < w.daf.out) bad('fund paid out more than was set aside');
  return p;
}
