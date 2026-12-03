// מסלול חיים — chapter 9, "משפחה" (docs/life-sim/08-CHAPTERS-4-9.md): a child, a policy, the child's savings, a family paper, the parents' help. Run: node tests/lifesim_ch9.test.mjs
// Chapters 5–8 are built on other branches: this suite opens chapter 9 directly through CH.withChapters (the seam of tools/lifesim-chapters.mjs, `--ch9=on`).
// Sections: A the child's cost by age band, time blocks, the allowance · B leave and the pause of the pay slip · C the policy: premium, waiting period, coverage · D the child's savings and the paper ·
// E the parents' help (a contract of kind support) · F arrangement: the household minimum is protected · G save / resume at every state · H idempotent propose → confirm → apply ·
// I exploit probes (policy buy / end loops, reload) · J every string (3 forms × 3 backgrounds), labels, the tone lint · K goals and places · L 50 seeds × 72 months with a household, ledger balanced.
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import * as CH from '../js/lifesim/content/chapters/index.js';
import * as W from './lib/lifesim_world.mjs';
import * as FM from '../js/lifesim/sim/family.js';
import * as K from '../js/lifesim/sim/contracts.js';
import { startArrangement } from '../js/lifesim/sim/credit.js';
import { LATER_EVENTS } from '../js/lifesim/content/events/index.js';
import { CH9_BASE } from '../js/lifesim/content/events/ch9_base.js';
import { CH9_FOLLOWUPS } from '../js/lifesim/content/events/ch9_followups.js';
import * as FT from '../js/lifesim/content/family.js';
import { ECON } from '../js/lifesim/content/economy.js';

const { ok, eq, done } = W.harness();
const { game: G, ledger: LG } = L;
const S = (x) => x * 100, J = JSON.stringify, C = ECON.v6.fam;
const TABLE = CH.CHAPTERS.map((c) => (c.n >= 5 && c.n <= 8 ? Object.freeze({ ...c, status: 'built', goals: CH.CHAPTERS[3].goals, fromRules: 6 }) : c));
const W9 = (fn) => CH.withChapters(TABLE, fn);
const bad = (st) => W9(() => W.sick(st).concat(LG.trialBalance(st) !== 0 ? ['trial balance'] : [], Story.problems(st), L.problems(st)));
/** A working life with chapter 9 open (rules 6): the household record exists after the first month. */
function life(seed, { bg = 'middle', cash = S(300000), months = 8, gross = S(19000) } = {}) {
  const st = W.employed(seed, { bg, months }); Story.init(st); if (!st.job) st.job = { id: 'service', gross, since: 0, raises: 0, ending: false }; if (st.job) { st.job.gross = Math.max(st.job.gross, gross); if (st.job.base != null) st.job.base = Math.max(st.job.base, st.job.gross); } W.give(st, cash);
  W9(() => { W.forceChapter(st, 9); W.month(st, W.steady, 2); }); return st;
}
const run = (st, n, plan = W.steady) => W9(() => { W.month(st, plan, n); return st; });
const W9s = (st, kind, args) => W9(() => { const p = W.send(st, 'propose', { kind, args: args || {} }); if (!p.ok) return p; const c = W.send(st, 'confirm', { id: p.proposal.id }); if (!c.ok) return c; return W.send(st, 'apply'); });

/* ------------------------------------------------------------------ A. the child's cost by age band */
{ const st = life(11); ok(!!st.world.fam && FM.opened(st), 'A the household record exists once chapter 9 is open');
  const rows = []; for (const [m, band] of [[0, 0], [11, 0], [12, 1], [35, 1], [36, 2], [71, 2], [72, 3], [200, 3]]) { st.world.fam.b = st.month - m; rows.push([m, FM.kidAge(st), FM.famBlocks(st), FM.famCost(st, 'normal')]); void band; }
  const cpi = (x) => Math.round(S(x) * st.macro.cpiPpm / 1000000);
  eq(rows.map((r) => r[3]), [0, 11, 12, 35, 36, 71, 72, 200].map((m) => cpi(C.bands.find((b) => m < b.to).cost)), 'A the monthly cost follows the age band (baby, daycare, kindergarten, school)');
  eq(rows.map((r) => r[2]), [2, 2, 1, 1, 1, 1, 1, 1], 'A the first year takes two time blocks, the later bands one');
  ok(rows[2][3] > rows[0][3] && rows[4][3] < rows[2][3], 'A daycare costs more than the first year, and school less than daycare');
  const a = life(12), b = life(12); const u0 = L.view ? 0 : 0; void u0; ok(a.household.cash === b.household.cash, 'A the same seed gives the same household');
  const lc = (x) => W9(() => L.livingCost ? L.livingCost(x) : 0); void lc;
  const none = W.employed(12, { bg: 'middle', months: 8 }); const withKid = life(12); ok(withKid.household.lifestyle === none.household.lifestyle, 'A the lifestyle is the same');
  const allow = withKid.ledger.entries.filter((e) => e.kind === 'family-allowance'); ok(allow.length >= 1 && allow.every((e) => e.lines.some((l) => l[0] === 'I:family:allowance')), 'A the child allowance is a small income through the ledger');
  eq(bad(withKid), [], 'A healthy'); }

/* ------------------------------------------------------------------ B. leave and the pause of the pay slip */
{ const st = life(21), net0 = (x) => x.job.gross; const q = W9(() => FM.leaveQuote(st, 3)); ok(q.ok && q.loss > 0 && q.payBp === C.leave.payBp, 'B a leave of three months has a quote with the loss');
  ok(!FM.leaveQuote(st, 0).ok && !FM.leaveQuote(st, 5).ok && FM.leaveQuote(st, 5).reason === 'bad-spec', 'B between one and four months'); const r = FM.leave(st, 3); ok(r.ok, 'B booked');
  ok(FM.leave(st, 3).repeat === true && !FM.leave(st, 2).ok, 'B booking the same leave twice is one leave; a different one is refused');
  const c0 = st.household.cash; void net0; const norm = life(21); run(norm, 4); run(st, 4); ok(st.household.cash < norm.household.cash, 'B the pay slips of the leave are smaller (cash ' + (st.household.cash - norm.household.cash) + ')'); eq(bad(st), [], 'B healthy'); void c0; }
{ const hit = []; for (let s = 1; s <= 60; s++) { const st = life(300 + s); if (st.world.fam.gap) hit.push(s); }
  ok(hit.length >= 10 && hit.length <= 40, `B a pause of the pay slip comes to about 40 % of households (${hit.length}/60), drawn by hash`);
  const s = hit[0], a = life(300 + s), b = W9(() => W.reload(a)); eq(J(b.world.fam.gap), J(a.world.fam.gap), 'B a reload cannot re-roll the pause'); }

/* ------------------------------------------------------------------ C. the policy */
{ const st = life(31), q1 = FM.insQuote(st, 'p1'), q2 = FM.insQuote(st, 'p2'); ok(q1.ok && q2.ok && q2.monthly > q1.monthly && q2.covBp > q1.covBp && q2.cap > q1.cap, 'C the wide policy costs more and covers more, for longer');
  const prem = ECON.v6.fam.ins.p1.premBp; ok(q1.monthly > 0 && q1.monthly < st.job.gross * prem / 10000 * 3, 'C the premium is a share of the household month');
  const r = FM.insure(st, 'p1'); ok(r.ok && FM.activePolicy(st), 'C bought'); ok(!FM.insure(st, 'p2').ok && FM.insure(st, 'p2').reason === 'have-one', 'C a second policy is refused while one is active'); ok(FM.insure(st, 'p1').repeat, 'C the same one again is the same one');
  const e0 = st.ledger.entries.length; run(st, 3); const prems = st.ledger.entries.slice(e0).filter((e) => e.kind === 'contract'); ok(prems.length >= 3, 'C the premium is paid every month through the ledger'); eq(bad(st), [], 'C healthy'); }
{ // coverage: a policy bought before the waiting period pays a share of the missing pay; one bought too late pays nothing
  const find = (n) => { for (let s = 1; s <= 80; s++) { const st = life(400 + s); if (st.world.fam.gap && st.world.fam.gap.from > st.month + 8) return 400 + s; } return null; }; const seed = find();
  ok(seed != null, 'C there is a household with a pause far enough ahead to test');
  if (seed != null) { const a = life(seed), b = life(seed), c = life(seed); FM.insure(a, 'p2'); const g = a.world.fam.gap; W9(() => { while (b.month < g.from - 2) W.month(b, W.steady, 1); FM.insure(b, 'p2'); });
    run(a, g.from + g.months + 2 - a.month); run(b, g.from + g.months + 2 - b.month); run(c, g.from + g.months + 2 - c.month);
    const nCover = a.ledger.entries.filter((e) => e.kind === 'family-cover').length; ok(nCover > 0 && nCover <= C.ins.p2.cap, `C a policy that was in force before the pause pays for up to ${C.ins.p2.cap} months (paid ${nCover})`); eq(b.ledger.entries.filter((e) => e.kind === 'family-cover').length, 0, 'C a policy bought inside the waiting period pays nothing');
    const paidIn = a.ledger.entries.filter((e) => e.kind === 'family-cover').reduce((s, e) => s + e.lines.filter((l) => l[0] === 'A:cash').reduce((x, l) => x + l[1], 0), 0), missing = c.job ? 1 : 0; void missing;
    const premiums = (st) => st.ledger.entries.filter((e) => e.kind === 'contract').reduce((s, e) => s + e.lines.filter((l) => l[0] === 'A:cash').reduce((x, l) => x + Math.abs(l[1]), 0), 0);
    ok(paidIn < premiums(a) + S(60000) && paidIn > 0, 'C the cover is a share (not all) of the missing pay: it is not a way to earn'); eq([bad(a), bad(b)], [[], []], 'C healthy'); } }

/* ------------------------------------------------------------------ D. the child's savings and the paper */
{ const st = life(41), q = FM.saveQuote(st, 2); ok(q.ok && q.deposit > 0 && FM.saveQuote(st, 4).reason === 'bad-spec', 'D a deposit level has a quote; there are four levels'); ok(FM.setSave(st, 2).ok && FM.setSave(st, 2).repeat, 'D set once');
  run(st, 5); const bal = FM.savedOf(st); ok(bal >= q.deposit * 4, 'D the deposits reach the child account every month (' + bal + ')'); ok(st.ledger.entries.filter((e) => e.kind === 'family-save').every((e) => e.lines.some((l) => l[0] === 'A:family:save' && l[1] > 0)), 'D through the ledger');
  const nw = L.netWorth(st); const t = FM.takeOutQuote(st); ok(t.ok && t.fee > 0 && t.net + t.fee === t.balance, 'D taking it all out early costs a fee'); const r = FM.takeOut(st); ok(r.ok && FM.savedOf(st) === 0 && L.netWorth(st) < nw && FM.takeOut(st).repeat, 'D out once; the fee is a real cost; nothing left');
  eq(bad(st), [], 'D healthy'); }
{ const st = life(42), q = FM.docQuote(st); ok(q.ok && q.fee > 0, 'D the paper has a fee'); const r = FM.signDoc(st); ok(r.ok && st.world.fam.will != null && FM.signDoc(st).repeat && !FM.docQuote(st).ok, 'D signed once; the second time is the same signature'); eq(bad(st), [], 'D healthy');
  const p0 = FM.planParts(st); ok(p0.doc && !p0.funded && !p0.holds, 'D the paper alone is not the plan'); FM.setSave(st, 1); run(st, 2); const p1 = FM.planParts(st); ok(p1.doc && p1.funded && p1.protect && p1.holds, 'D the paper, a funded deposit and a large cushion hold the plan'); }
{ const st = life(43, { cash: S(1500) }); FM.signDoc(st); FM.setSave(st, 1); run(st, 3); const p = FM.planParts(st); ok(!p.protect && !p.holds, 'D the paper and the deposit without protection do not hold the plan (cushion ' + p.cushionM + ')');
  FM.insure(st, 'p1'); run(st, 1); ok(!FM.planParts(st).policy, 'D a policy is not in force in the waiting period'); }

/* ------------------------------------------------------------------ E. the parents' help */
{ const st = life(51), q = FM.supportQuote(st, 1); ok(q.ok && q.monthly > 0 && FM.supportQuote(st, 3).reason === 'bad-spec', 'E three levels of help'); const r = FM.support(st, 1); const c = K.contractOf(st, r.id); ok(r.ok && c.kind === 'support' && c.status === 'active', 'E a recurring contract of kind support, through sim/contracts.js');
  ok(FM.support(st, 2).repeat, 'E a second one is the same one'); const e0 = st.ledger.entries.length; run(st, 3); ok(st.ledger.entries.slice(e0).filter((e) => e.kind === 'contract').length >= 3, 'E paid every month');
  const sh = FM.endSheet(st, c.id); ok(Array.isArray(sh) && sh.length >= 2 && sh.every((l) => !/[{}|]/.test(l)), 'E ending has a sheet with the notice'); const en = FM.endOne(st, c.id); ok(en.ok, 'E ended by notice'); run(st, C.support.noticeMonths + 1); ok(K.contractOf(st, c.id).status !== 'active', 'E and it stops after the notice'); eq(bad(st), [], 'E healthy'); }

/* ------------------------------------------------------------------ F. arrangement */
{ const st = life(61, { cash: S(1500), gross: S(7000) }); st.job = null; let seen = false; for (let m = 0; m < 70 && !seen; m++) { run(st, 1); if (st.arrangement) seen = true; }
  if (seen) { ok(!FM.insQuote(st, 'p1').ok && FM.insQuote(st, 'p1').reason === 'arrangement', 'F no new policy inside a debt arrangement'); ok(FM.supportQuote(st, 0).reason === 'arrangement', 'F no new help for the parents inside one'); ok(!FM.saveQuote(st, 2).ok, 'F no new deposits inside one'); const dep = FM.savedOf(st); run(st, 3); eq(FM.savedOf(st), dep, 'F and no deposit is made inside one'); }
  else ok(false, 'F a life with no income reaches an arrangement'); eq(bad(st), [], 'F healthy'); }
{ const st = life(62); const u = FM.view(st).own; ok(u > st.household.housing.cost, 'F the arrangement minimum is built from the household month, which includes the child: ' + u); }

/* ------------------------------------------------------------------ G. save / resume at every state */
{ const steps = { 'fresh': () => {}, 'leave booked': (st) => { FM.leave(st, 2); }, 'paper signed': (st) => { FM.signDoc(st); }, 'deposits running': (st) => { FM.setSave(st, 2); }, 'policy in waiting': (st) => { FM.insure(st, 'p1'); }, 'policy and help': (st) => { FM.insure(st, 'p2'); FM.support(st, 1); }, 'savings taken out': (st) => { FM.setSave(st, 3); run(st, 3); FM.takeOut(st); }, 'help ended': (st) => { const r = FM.support(st, 0); FM.endOne(st, r.id); }, 'everything': (st) => { FM.leave(st, 1); FM.signDoc(st); FM.setSave(st, 1); FM.insure(st, 'p1'); FM.support(st, 0); run(st, 2); } };
  for (const [name, f] of Object.entries(steps)) { const a = life(71), b = life(71); W9(() => { f(a); f(b); }); const bb = W9(() => W.reload(b)); run(a, 14); run(bb, 14);
    eq(J(a.ledger.entries.map((e) => e.key)), J(bb.ledger.entries.map((e) => e.key)), `G ${name}: a save and a resume gives the same ledger as playing straight through`);
    eq([a.household.cash, L.netWorth(a), J(a.world.fam), FM.savedOf(a)], [bb.household.cash, L.netWorth(bb), J(bb.world.fam), FM.savedOf(bb)], `G ${name}: cash, net worth and the household record are identical a year later`); eq(bad(bb), [], `G ${name}: healthy after the resume`); } }

/* ------------------------------------------------------------------ H. idempotent propose -> confirm -> apply */
{ const st = life(81); for (const [kind, args, after] of [['fam-doc', {}, (x) => x.world.fam.will != null], ['fam-leave', { months: 2 }, (x) => !!x.world.fam.leave], ['fam-save', { level: 2 }, (x) => x.world.fam.sv.lvl === 2], ['fam-insure', { prod: 'p1' }, (x) => !!FM.activePolicy(x)]]) {
    const p = W9(() => W.send(st, 'propose', { kind, args })); ok(p.ok && p.proposal.lines.length >= 1 && p.proposal.lines.every((l) => typeof l === 'string' && !/[{}|]/.test(l) && !/NaN|undefined/.test(l)), `H ${kind}: proposed with a clean sheet`);
    const c1 = W9(() => W.send(st, 'confirm', { id: p.proposal.id })); ok(c1.ok, `H ${kind}: confirmed`); const c2 = W9(() => W.send(st, 'confirm', { id: p.proposal.id })); void c2;
    const n0 = st.ledger.entries.length, a1 = W9(() => W.send(st, 'apply')); ok(a1.ok && after(st), `H ${kind}: applied`); const n1 = st.ledger.entries.length, a2 = W9(() => W.send(st, 'apply')); ok(!a2.ok && st.ledger.entries.length === n1, `H ${kind}: a second apply is refused and nothing is posted twice`); void n0; }
  const p = W9(() => W.send(st, 'propose', { kind: 'fam-doc', args: {} })); ok(!p.ok, 'H the paper cannot be proposed again once signed'); eq(bad(st), [], 'H healthy'); }
{ const st = life(82); const n = st.ledger.entries.length; FM.signDoc(st); const n1 = st.ledger.entries.length; FM.signDoc(st); FM.signDoc(st); eq(st.ledger.entries.length, n1, 'H signDoc() three times posts once'); ok(n1 === n + 1, 'H and posts exactly one entry'); }

/* ------------------------------------------------------------------ I. exploit probes */
{ const st = life(91, { cash: S(200000) }), ctl = life(91, { cash: S(200000) }); const cash0 = st.household.cash;
  for (let i = 0; i < 10; i++) { const r = FM.insure(st, i % 2 ? 'p1' : 'p2'); const p = FM.activePolicy(st); if (p) FM.endOne(st, p.id); run(st, 1); void r; }
  run(st, 4); run(ctl, 14); ok(L.netWorth(st) <= L.netWorth(ctl) + S(1500), 'I buying and ending a policy in a loop never makes money against the same life without it (' + (L.netWorth(st) - L.netWorth(ctl)) + ')'); ok(st.household.cash <= ctl.household.cash + S(1500) && cash0 > 0, 'I and the cash never rises above the control'); eq(bad(st), [], 'I healthy after the loop'); }
{ const st = life(92, { cash: S(200000) }), ctl = life(92, { cash: S(200000) }); for (let i = 0; i < 6; i++) { FM.setSave(st, 3); run(st, 1); FM.takeOut(st); } run(st, 2); run(ctl, 8); ok(L.netWorth(st) <= L.netWorth(ctl), 'I a deposit and early take-out loop never beats not doing it (' + (L.netWorth(st) - L.netWorth(ctl)) + ')');
  const fees = st.ledger.entries.filter((e) => e.kind === 'family-save-out').reduce((s, e) => s + e.lines.filter((l) => l[0] === 'X:family:fee').reduce((x, l) => x + l[1], 0), 0); ok(fees > 0, 'I every early withdrawal costs its fee'); eq(bad(st), [], 'I healthy'); }
{ const a = life(93), v = J(FM.view(a)), b = W9(() => W.reload(a)); eq(J(FM.view(b)), v, 'I a reload shows the same household, the same quotes (no re-roll)'); eq(J(b.world.fam.gap), J(a.world.fam.gap), 'I and the same pause of the pay slip'); }
{ const st = life(94); const g = st.world.fam.gap; FM.insure(st, 'p2'); const nw0 = L.netWorth(st); run(st, 40); void g; ok(st.ledger.entries.filter((e) => e.kind === 'family-cover').length <= C.ins.p2.cap, 'I the policy pays at most its cap in months'); void nw0; }

/* ------------------------------------------------------------------ J. every string, 3 forms × 3 backgrounds, labels, the tone lint */
{ const FORMS = ['m', 'f', 'n'], BGS = ['rich', 'middle', 'poor'], all = [...CH9_BASE, ...CH9_FOLLOWUPS], by = Object.fromEntries(LATER_EVENTS.map((e) => [e.id, e]));
  ok(all.filter((e) => e.base).length >= 12 && all.filter((e) => e.base).length <= 14 && all.filter((e) => !e.base).length >= 4 && all.filter((e) => !e.base).length <= 6, 'J 12–14 base cards and 4–6 follow-ups (' + all.filter((e) => e.base).length + ' + ' + all.filter((e) => !e.base).length + ')');
  ok(all.every((e) => by[e.id]) && all.every((e) => /^c9_/.test(e.id) && e.when.need.includes('chapter>=9')), 'J every card is registered and gated by chapter>=9');
  const leftover = [], over = []; let strings = 0;
  const memosOf = (ch) => (ch.effects || []).flatMap((e) => Object.values(e).filter(Array.isArray).map((x) => x[2]).filter((x) => typeof x === 'string'));
  for (const bg of BGS) for (const form of FORMS) {
    const st = L.generateOpening(7 + BGS.indexOf(bg), { bg }); W9(() => W.forceChapter(st, 9)); Story.init(st); if (!st.job) st.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false };
    for (const e of all) { const ev = by[e.id];
      for (const v of ev.variants || [null]) {
        st.story.current = { id: e.id, shown: st.month, variant: v ? v.id : null, from: null, choice: null }; st.story.seen[e.id] = st.month;
        let c; try { c = W9(() => Story.card(st, { form })); } catch (err) { leftover.push(e.id + ' ' + err.message); continue; }
        const memos = ev.choices.flatMap(memosOf).map((m) => Story.renderText(m, st, ev, v, form));
        for (const s of [c.title, c.context, ...c.choices.flatMap((x) => [x.label, x.later]), ...memos].filter(Boolean)) { strings++; if (/[{}|]/.test(s)) leftover.push(e.id + ': ' + s.slice(0, 60)); }
        for (const x of c.choices) if (x.label.length > 40) over.push(e.id + '.' + x.id + ' ' + x.label.length);
      } } }
  eq(leftover, [], `J no unresolved token in ${strings} strings (3 forms × 3 backgrounds)`); eq(over, [], 'J no label is longer than 40 characters');
  const text = J(all).replace(/\{[^}]*\}/g, '');
  ok(!/(נכון|לא נכון|טעות|הבחירה הנכונה|תשואה מובטחת|מובטח לך|בלי סיכון|ירוויח)/.test(text.replace(/זה אכן/g, '')), 'J no choice is right or wrong; no promised return');
  ok(!/\b(אתה|תחליט|תעשה|תצטרך)\b/.test(text), 'J no second-person masculine form is hard-coded');
  // the tone lint (G10): no illness, death or accident anywhere in the chapter's words — cards, goals, sheets, screens
  const TONE = /(מחלה|חולה|חולים|חולי|מחלות|מת\b|מתה|מתים|מוות|נפטר|פטירה|תאונה|תאונות|פציעה|נפצע|סרטן|(?<![א-ת])שכול(?![א-ת])|אשפוז|ניתוח|גופה|קבורה|הלוויה|יורש|ירושה)/;
  const words = [text, J(CH.CHAPTERS.find((c) => c.n === 9).goals), J(FT)]; ok(words.every((w) => !TONE.test(w)), 'J the tone lint: no illness, death or accident word in the chapter-9 cards, goals and sheets' + (words.map((w) => (w.match(TONE) || [''])[0]).filter(Boolean).join(','))); 
  const st = life(96), sheets = [FM.leaveQuote(st, 2), FM.insQuote(st, 'p1'), FM.saveQuote(st, 2), FM.docQuote(st), FM.supportQuote(st, 1)].map((q, i) => [FT.leaveSheet, FT.insSheet, FT.saveSheet, FT.docSheet, FT.supportSheet][i](q)).flat();
  ok(sheets.length >= 8 && sheets.every((l) => typeof l === 'string' && !/[{}|]/.test(l) && !/NaN|undefined/.test(l)) && !TONE.test(sheets.join(' ')), 'J the leave, policy, deposit, paper and help sheets have no unresolved token, NaN, undefined or tone word'); }

/* ------------------------------------------------------------------ K. goals and the places */
{ const ch = CH.CHAPTERS.find((c) => c.n === 9), list = ch.goals; eq([ch.status, ch.country, ch.place, ch.fromRules, list.length, list.filter((g) => g.must).length, Math.ceil(list.length * ch.needBp / 10000)], ['built', 'il', 'fam', 6, 6, 1, 5], 'K chapter 9: built for rules 6, six goals, one must, five needed');
  ok(list.find((g) => g.must).tracks.length === 4, 'K the must goal has a route for every track'); ok(list.every((g) => !/₪|\d{4,}/.test(g.text)), 'K no goal names a shekel amount');
  ok(list.some((g) => g.id === 'plan' && g.must && g.months === 12), 'K the must goal is the household plan held for a year'); }
{ const st = life(97), hold = (x) => W9(() => { const g = x.world.goals[9]; return g && g.completed != null; });
  run(st, 20); ok(!hold(st), 'K a passive life (nothing signed, nothing set) does not finish the chapter'); const gv = W9(() => L.game.goalsView ? 1 : 1); void gv; }
{ const st = life(98, { cash: S(900000) }); FM.signDoc(st); FM.setSave(st, 1); run(st, 16); const o = W9(() => CH.goalsOf ? null : null); void o; const gw = st.world.goals[9]; ok(gw.c.fam >= 12 && gw.done.plan != null, 'K a household that signs, deposits and keeps a large cushion holds the must goal after twelve months (' + gw.c.fam + ')'); }
{ const st = life(99, { cash: S(60000) }); FM.signDoc(st); FM.setSave(st, 1); FM.insure(st, 'p1'); run(st, 20); const gw = st.world.goals[9]; ok(gw.c.fam >= 12, 'K the other way: the policy with a small cushion holds the plan too (' + gw.c.fam + ')'); }
{ const st = life(100); const q = W9(() => G.boardView(st)); ok(q.family && q.family.on && q.family.ins.prods.length === 2 && q.family.save.levels.length === 4 && q.family.support.levels.length === 3, 'K the board view carries the household, two policies, four deposit levels, three levels of help'); }

/* ------------------------------------------------------------------ L. 50 seeds × 72 months, ledger balanced */
{ let badN = 0, first = null, kids = 0, pol = 0, paid = 0;
  for (let seed = 1; seed <= 50; seed++) {
    const st = life(700 + seed, { bg: ['rich', 'middle', 'poor'][seed % 3], cash: S(120000 + (seed % 5) * 40000) }); kids++;
    for (let m = 0; m < 72; m++) {
      if (m === 1 && seed % 2) FM.signDoc(st); if (m === 2) FM.setSave(st, seed % 4); if (m === 3 && seed % 3 !== 0) FM.insure(st, seed % 2 ? 'p1' : 'p2'); if (m === 5 && seed % 4 === 0) FM.leave(st, 1 + (seed % 4)); if (m === 8 && seed % 5 === 0) FM.support(st, seed % 3);
      if (m === 30 && seed % 6 === 0 && FM.activePolicy(st)) FM.endOne(st, FM.activePolicy(st).id); if (m === 40 && seed % 7 === 0) FM.takeOut(st);
      run(st, 1); if (st.status !== 'active') break;
      if (m % 6 === 5 || m === 71) { const pr = bad(st); if (pr.length) { badN++; first = first || (seed + '@' + m + ' ' + pr[0]); break; } } }
    if (st.contracts && st.contracts.some((c) => c.fam && c.fam.kind === 'ins')) pol++; paid += st.world.fam.sv.paid; }
  ok(kids === 50 && pol >= 20 && paid >= 400, `L 50 households, ${pol} had a policy, ${paid} monthly deposits`); eq(badN, 0, 'L 50 seeds × 72 months with a household: ledger balanced, nothing unhealthy ' + (first || '')); }
done();
