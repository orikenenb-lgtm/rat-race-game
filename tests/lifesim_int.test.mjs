// מסלול חיים — the integration of rules 5 (branch work/life-int): what was added on top of the three merged branches.
// Run: node tests/lifesim_int.test.mjs      Pure Node, about a minute.
// Sections: B chapter 3's growth goal, number and sentence from one field · C a new worker's advance · D the first six
// turns are scheduled; an errand is never a debt; a want is a choice · O chapter 1 is not completed by rolling alone ·
// M2 the ledger screen: a Hebrew name for every kind, totals that are the sum of the rows · S4 a shop and a write-off; the
// ceiling of a life · E the leverage levers are gated by the rules number · F a story card in a 3D room: the view, parity
// with the accessible list, the right parent · G wording.
import { L, G, harness, month, steady, employed, afterBills, clone, sick } from './lib/lifesim_world.mjs';
import * as Story from '../js/lifesim/story.js';
import * as credit from '../js/lifesim/sim/credit.js';
import { BOARD } from '../js/lifesim/content/board.js';
import { kindLabel, LEDGER_KINDS, OTHER } from '../js/lifesim/content/ledger_kinds.js';
import { STORY_PLACES, PLACE_CAST } from '../js/lifesim/content/story_places.js';
import { storyPlace } from '../js/lifesim/story_place.js';
import { OWN_KINDS } from '../js/lifesim/content/chapters/ch1.js';
import { primeEpisodeBp } from '../js/lifesim/sim/macro.js';
import { makePilot, play, steadyPlan, inShop } from '../tools/lifesim-pilot.mjs';
import { first } from '../tools/lifesim-first10.mjs';
import { saves } from '../tools/lifesim-int-saves.mjs';

const { ok, eq, done } = harness();
const V5 = L.ECON.v5, M = L.money, S = (x) => x * 100, fmt = M.fmt;
const send = (st, type, more = {}) => G.dispatch(st, { type, ...more });
const openCh = (st, n) => { const w = st.world; for (let k = 2; k <= n; k++) { if (w.opened[k] != null) continue; w.chapter = k; w.opened[k] = st.month; w.goals[k] = { done: {}, lost: {}, c: { second: 0, abroad: 0, sources: 0, lead: 0, clean: 0, biz: 0, strong: 0 }, base: { nw: L.netWorth(st), m: st.month }, completed: null }; if (k === 3 && !w.countries.includes('pt')) w.countries.push('pt'); } return st; };

/* ------------------------------------------------------------------ B. chapter 3: fifteen months of growth on rules 5 */
{
  const row = (rules) => { const st = openCh(L.generateOpening(5, { bg: 'middle', rules }), 3); return { st, g: L.chapters.goalsOf(st, 3).rows.find((r) => r.id === 'grow') }; };
  const r4 = row(4), r5 = row(5), out = (st) => credit.monthlyOutgo(st);
  eq([r4.g.need - r4.st.world.goals[3].base.nw, r5.g.need - r5.st.world.goals[3].base.nw], [9 * out(r4.st), Math.max(16 * L.chapters.growUnit(r5.st, L.chapters.chapterOf(3).goals.find((x) => x.id === 'grow')), r5.st.world.goals[3].base.nw)], 'B the growth goal of chapter 3 is 9 months of outgo on rules 4; on rules 5 16 months of what the household itself costs, and at least the net worth the chapter opened with (03-ECONOMY §23, §26)');
  { const g = L.chapters.chapterOf(3).goals.find((x) => x.id === 'grow'), st = r5.st, room = M.indexed(S(L.ECON.housing.room.rent), st.macro.cpiPpm) + M.indexed(S(V5.roomLiving.frugal), st.macro.cpiPpm);
    ok(L.chapters.growUnit(st, g) === Math.max(room, st.household.housing.cost + credit.livingCost(st)), 'B [§23] a month of the growth goal is housing + living, never less than a frugal room in a shared flat (family help and debt payments are not counted)'); }
  eq([r4.g.text, r5.g.text], ['השווי הנקי גדל בתשעה חודשי הוצאות מאז שהפרק נפתח', 'השווי הנקי גדל מאז שהפרק נפתח ב־16 חודשי הוצאות, ולא פחות ממה שהיה כשהפרק נפתח'], 'B the sentence of the goal says the number the goal counts — both come from one field of content/chapters/ch3.js');
  ok(/ב־9 חודשי הוצאות/.test(r4.g.counts) && /ב־16 חודשי הוצאות/.test(r5.g.counts), 'B … and so does the line that says what exactly is counted');
  eq(L.chapters.goalsOf(openCh(L.generateOpening(5, { rules: 3 }), 3), 3).rows.find((r) => r.id === 'grow').text, r4.g.text, 'B a life on rules 3 reads nine as well');
}

/* ------------------------------------------------------------------ C. the advance of a new worker */
{
  let n = 0, same = 0, adv = 0, slip = 0, healthy = 0; const want = [];
  for (let seed = 1; seed <= 40; seed++) {
    const a = L.generateOpening(seed, { bg: 'poor' }), b = L.generateOpening(seed, { bg: 'poor', rules: 4 });
    for (const st of [a, b]) { st.plan.lifestyle = 'frugal'; const j = L.openJobs(st).sort((x, y) => L.hireChanceBp(st, y) - L.hireChanceBp(st, x))[0]; st.plan.apply = j.id; G.advance(st, 45, { hooks: {} }); }
    if (!a.job || a.job.since !== 1) continue; n++;
    const e = L.ledger.entriesOf(a, 1).find((x) => x.kind === 'advance'), cashIn = e ? e.lines.find((l) => l[0] === 'A:cash')[1] : 0;
    if (e && cashIn === M.pctBp(L.netPay(a.job.gross), V5.advanceBp) && a.job.adv === cashIn && /מקדמה/.test(e.memo)) adv++;
    if (!L.ledger.entriesOf(b, 1).some((x) => x.kind === 'advance') && b.job && b.job.adv == null) same++;
    G.advance(a, 30, { hooks: {} }); G.advance(b, 30, { hooks: {} });
    const sa = L.ledger.entriesOf(a, 2).find((x) => x.kind === 'salary'), sb = L.ledger.entriesOf(b, 2).find((x) => x.kind === 'salary');
    if (sa && sb && sa.lines.find((l) => l[0] === 'A:cash')[1] + cashIn === sb.lines.find((l) => l[0] === 'A:cash')[1] && a.job.adv == null && -L.ledger.balance(a, 'I:salary') === -L.ledger.balance(b, 'I:salary') && L.ledger.balance(a, 'X:tax') === L.ledger.balance(b, 'X:tax')) slip++;
    if (!sick(a).length) healthy++; want.push(cashIn);
  }
  ok(n >= 25 && adv === n, `C ${n} poor lives hired on the first pay day: each gets ${V5.advanceBp / 100} % of the first net pay on the bills day of that month (₪${Math.min(...want) / 100}–${Math.max(...want) / 100}), written in the ledger as an advance`);
  eq([same, slip, healthy], [n, n, n], 'C a life on rules 4 gets none; on rules 5 the first pay slip is smaller by exactly the advance — the gross and the tax of the two lives are the same to the agora; every state healthy');
  { const st = employed(3, { months: 5 }), cash = st.household.cash; month(st, steady, 2); ok(!L.ledger.entriesOf(st, st.month).some((x) => x.kind === 'advance') && st.job.adv == null && cash >= 0, 'C a worker who is already paid gets no advance'); }
  // the measured target (200 seeds in the report; 80 here): careful play of a struggling-family background on its first bills day
  { const lives = []; for (let s = 1; s <= 80; s++) lives.push(first(s, 'poor', 'careful', 9).turns); const pc = (f) => Math.round(lives.filter(f).length * 1000 / lives.length) / 10;
    const unpaid = pc((t) => t[7].arrears), red = pc((t) => t[7].red), mid = []; for (let s = 1; s <= 80; s++) mid.push(first(s, 'middle', 'careful', 9).turns[7].cash); const poorCash = lives.map((t) => t[7].cash).sort((a, b) => a - b)[40]; mid.sort((a, b) => a - b);
    ok(unpaid <= 10 && red <= 40, `C the first bills day of a struggling-family background, careful play: ${unpaid} % end it with a bill that was not paid (target ≤ 10), ${red} % in overdraft or unpaid (target ≤ 40; it was 92 %)`);
    ok(poorCash * 4 < mid[40], `C … and the background stays clearly the tightest: median cash after that day ₪${Math.round(poorCash / 100)} against ₪${Math.round(mid[40] / 100)} for a middle background`); }
}

/* ------------------------------------------------------------------ D. the first six turns; errands */
{
  const TYPES = ['people', 'college', 'bank', 'errand', 'shop', 'errand'];
  let sched = 0, dice = 0, streams = 0, r4free = 0; const N = 40;
  for (let seed = 1; seed <= N; seed++) {
    const st = L.generateOpening(seed), old = L.generateOpening(seed, { rules: 4 }), seen = [], oldSeen = [];
    const pilot = makePilot('decliner', { turns: 6 }), rec = (s, list) => (r, a) => { if (a.type === 'roll') { const c = s.flow.cur; list.push([c.type, c.dice[0] + c.dice[1] === c.steps && c.dice.every((d) => d >= 1 && d <= 6), c.to]); } };
    play(st, pilot, { onStep: rec(st, seen) }); play(old, makePilot('decliner', { turns: 6 }), { onStep: rec(old, oldSeen) });
    if (JSON.stringify(seen.map((x) => x[0])) === JSON.stringify(TYPES) && JSON.stringify(seen.map((x) => x[2])) === JSON.stringify(BOARD.first.map((f) => f.to))) sched++;
    if (seen.every((x) => x[1])) dice++;
    if (st.rng.board === old.rng.board) streams++;
    if (JSON.stringify(oldSeen.map((x) => x[0])) !== JSON.stringify(TYPES)) r4free++;
  }
  eq([sched, dice, streams], [N, N, N], `D rules 5: the first six turns of ${N} lives land on a street meeting, the college, the bank, a small choice, the shop street and a small choice; the dice shown add up to the steps taken; the board stream is drawn exactly as on rules 4`);
  ok(r4free >= N - 1, 'D a life on rules 4 rolls its first turns as before');
  { const st = L.generateOpening(3); play(st, makePilot('decliner', { turns: 7 })); const d = L.generateOpening(3), counts = Array(13).fill(0); d.board.turn = 6; for (let i = 0; i < 600; i++) counts[L.board.rollTurn(d).steps]++;
    ok(counts[7] > counts[2] && counts[2] > 0 && counts[12] > 0, 'D from the seventh turn on the dice are dice'); }
  // an errand: a want is a choice, a need is paid from the account only, nothing becomes a debt
  const T = BOARD.types.errand, at = (st, memo, cash) => { const c = clone(st); c.household.cash = cash; return L.board.shortEffect(c, 'errand', memo); };
  const base = L.generateOpening(9, { bg: 'poor' }), want = at(base, 5, S(1000)), wantPoor = at(base, 5, 0), need = at(base, 4, S(1000)), needPart = at(base, 4, S(30)), needNone = at(base, 4, 0), old = L.board.shortEffect(L.generateOpening(9, { bg: 'poor', rules: 4 }), 'errand', 4);
  eq([want.choice, want.amount < 0, wantPoor.choice || false, wantPoor.amount, need.choice || false, need.amount < 0, needPart.amount, needNone.amount, old.choice || false], [true, true, false, 0, false, true, -S(30), 0, false], 'D a want with money in the account is a choice; without the money it is passed over; a need is paid, or paid with what there is, or waits — never more than the account holds');
  ok([wantPoor, needPart, needNone].every((e) => /שום חוב לא נרשם/.test(e.text)), 'D … and the square says that no debt was written');
  eq(T.wants.map((i) => T.memos[i]), ['מתנה ליום הולדת של חבר', 'ארוחה בחוץ עם חברים'], 'D the wants are the gift and the meal out');
  // through the flow: the fourth turn of a new life is such a choice — pay it, or give it up
  for (const how of ['confirm', 'cancel']) {
    const st = L.generateOpening(4, { bg: 'middle' }); play(st, makePilot('decliner', { turns: 3 }));
    send(st, 'roll'); send(st, 'skip'); const cash0 = st.household.cash, e0 = st.time.energy, r = send(st, 'land'), p = st.flow.cur.pending;
    const ok1 = r.ok && st.flow.state === 'confirm' && p.scope === 'short' && p.cost.money > 0 && st.household.cash === cash0 && !!r.choice;
    const saved = L.storage.parse(L.storage.serialize(st)); G.resume(saved.state); const stays = saved.ok && saved.state.flow.state === 'confirm' && L.problems(saved.state).length === 0;
    const r2 = how === 'confirm' ? (send(st, 'confirm', { id: p.id }), send(st, 'apply')) : send(st, 'cancel');
    const paid = cash0 - st.household.cash; send(st, 'returned');
    if (how === 'confirm') ok(ok1 && stays && r2.ok && paid === p.cost.money && st.time.energy === Math.min(L.ECON.time.energyMax, e0 + T.energy) && st.flow.state === 'board-ready' && st.board.turn === 4 && st.arrears.balance === 0, `D the small choice, paid: ${fmt(paid)} leave the account, energy +${T.energy}; a reload on the open question keeps it open`);
    else ok(ok1 && r2.ok && paid === 0 && st.time.energy === e0 && r2.landed.skipped && /לא שולם כלום/.test(r2.landed.text) && st.board.turn === 4 && sick(st).length === 0, 'D the small choice, given up: nothing is paid and nothing changes');
  }
  // 60 poor lives × 30 turns with an empty account on every errand: the board never writes a debt
  { let debt = 0, errands = 0; for (let seed = 1; seed <= 60; seed++) { const st = L.generateOpening(seed, { bg: 'poor' }); const pilot = makePilot('decliner', { turns: 30 });
      play(st, pilot, { hooks: {}, onStep: (r, a) => { if (a.type === 'land' && st.flow.cur && st.flow.cur.type === 'errand') errands++; } });
      debt += L.ledger.entriesOf(st, st.month).concat(...Array.from({ length: st.month }, (_, m) => L.ledger.entriesOf(st, m))).filter((e) => e.kind === 'board' && e.lines.some((l) => (l[0] === 'L:arrears' || l[0] === 'L:overdraft') && l[1] !== 0)).length; }
    ok(errands > 200 && debt === 0, `D ${errands} errands of 60 struggling-family lives: none was charged to the overdraft or left as a bill that was not paid`); }
}

/* ------------------------------------------------------------------ O. chapter 1 is not completed by rolling alone */
{
  const c5 = L.chapterStatus(L.generateOpening(1)), c4 = L.chapterStatus(L.generateOpening(1, { rules: 4 }));
  eq([c5.total, c5.need, c5.rows.map((r) => r.id), c5.rows.find((r) => r.id === 'own').must, c4.total, c4.need, c4.rows.some((r) => r.id === 'own')], [6, 5, ['work', 'cushion', 'self', 'clean', 'grow', 'own'], true, 5, 4, false], 'O rules 5: six goals, five needed, and the goal of own decisions cannot be the one that is skipped; rules 4: the five goals, four needed');
  ok(/5 מתוך 6/.test(c5.rule) && /החלטות משלך/.test(c5.rule) && /חייב/.test(c5.rule) && /4 מתוך 5/.test(c4.rule) && !/החלטות משלך/.test(c4.rule), 'O the rule of the chapter says so in words');
  ok(Object.keys(OWN_KINDS).every((k) => c5.rows.find((r) => r.id === 'own').counts.includes(OWN_KINDS[k])) && /0 מתוך 2/.test(c5.rows.find((r) => r.id === 'own').progress), 'O the goal lists the four kinds of decision it counts and how many are needed');
  // a player who only rolls (and keeps one application standing): never completes chapter 1, although every other goal holds
  let done = 0, five = 0, activeDone = 0, kinds = [];
  const STEP = { rolling: 'rollDone', moving: 'moveDone', landing: 'land', returning: 'returned', applying: 'apply', 'scene-loading': 'useLite', 'scene-active': 'leave', dialogue: 'leave' };
  for (let seed = 1; seed <= 12; seed++) {
    const st = L.generateOpening(seed, { bg: ['rich', 'middle', 'poor'][seed % 3] });
    for (let n = 0; n < 20000 && st.month < 30 && st.status === 'active'; n++) { const s = st.flow.state; if (STEP[s]) send(st, STEP[s]); else if (s === 'confirm') send(st, 'cancel'); else { if (!st.job && !st.plan.apply) { const j = L.openJobs(st)[0]; if (j) send(st, 'plan', { choice: { apply: j.id } }); } send(st, 'roll'); } }
    const c = L.chapterStatus(st); if (c.completedMonth != null) done++; if (c.done.filter((x) => x !== 'own').length === 5) five++; kinds.push(L.goals ? 0 : Object.keys(st.chapter.own || {}).join('+'));
    const a = L.generateOpening(seed, { bg: ['rich', 'middle', 'poor'][seed % 3] }); play(a, makePilot('decliner', { turns: 180, policy: steadyPlan })); if (L.chapterStatus(a).completedMonth != null) activeDone++;
  }
  ok(done === 0 && five >= 6 && kinds.every((k) => k === 'job' || k === ''), `O 12 lives played for 30 months by rolling alone: none completed chapter 1 (${five} of them hold all five other goals; the only kind of decision taken: a job application)`);
  ok(activeDone >= 9, `O the same 12 lives with a player who plans the month and answers: ${activeDone} completed it`);
  // the four kinds, each marked where it happens
  { const st = L.generateOpening(2); month(st, { apply: L.openJobs(st)[0].id }); eq(Object.keys(st.chapter.own), ['job'], 'O an application is the kind "job"');
    month(st, { lifestyle: 'frugal' }); ok(st.chapter.own.plan === st.month, 'O a change of the lifestyle is the kind "plan"');
    const sh = inShop(5); send(sh, 'propose', { kind: 'decline' }); send(sh, 'confirm', { id: sh.flow.cur.pending.id }); send(sh, 'apply'); ok(sh.chapter.own.place != null, 'O a decision in a scene is the kind "place"');
    const r4 = L.generateOpening(2, { rules: 4 }); month(r4, { apply: L.openJobs(r4)[0].id, lifestyle: 'frugal' }); eq(r4.chapter.own, undefined, 'O a life on rules 4 records nothing of this'); }
  { const st = L.generateOpening(7, { bg: 'middle' }); let marked = false; for (let m = 0; m < 30 && !marked; m++) { Object.assign(st.plan, steady(st)); const c = G.storyCard(st); if (c) { const ch = c.choices.find((x) => x.enabled); if (ch) st.plan.event = { id: c.id, choice: ch.id }; } G.advance(st, 30); marked = !!(st.chapter.own && st.chapter.own.card != null); }
    ok(marked, 'O a card answered by the player is the kind "card" (a card that answered itself is not)'); }
}

/* ------------------------------------------------------------------ M2. the ledger screen */
{
  const kinds = new Set(); let months = 0, bad = 0, rowsN = 0; const latin = [];
  for (let seed = 1; seed <= 50; seed++) {
    const st = L.generateOpening(seed, { bg: ['rich', 'middle', 'poor'][seed % 3] }); let before = st.household.cash;
    const pilot = makePilot(['careful', 'naive', 'haggler', 'decliner'][seed % 4], { turns: 150, policy: (s) => { const c = steadyPlan(s); if (seed % 5 === 0 && s.job && !s.loans.length && s.month > 4) c.borrow = { amount: S(8000), months: 12, label: 'הלוואה' }; if (seed % 7 === 0) c.lifestyle = 'comfortable'; return c; } });
    let m0 = st.month;
    play(st, pilot, { onStep: () => { if (st.month !== m0) m0 = st.month; } });
    for (let m = 0; m <= Math.min(st.month, 24); m++) {
      const cm = L.ledger.cashMonth(st, m); if (!cm.detailed) continue; months++;
      const sum = cm.rows.reduce((s, r) => s + r.cash, 0), led = L.ledger.monthSummary(st, m).cash;
      if (cm.in - cm.out !== cm.change || sum !== cm.change || led !== cm.change || cm.in < 0 || cm.out < 0) bad++;
      for (const r of cm.rows) { rowsN++; kinds.add(r.e.kind); const label = kindLabel(r.e.kind); if (!/[א-ת]/.test(label) || /^[\x00-\x7f]+$/.test(label)) latin.push(r.e.kind); }
    }
    void before;
  }
  ok(months >= 1000 && bad === 0, `M2 ${months} months of 50 lives (${rowsN} rows): what entered the account minus what left it is the change of the account, to the agora, and it is the sum of the rows shown`);
  eq([[...new Set(latin)], [...kinds].filter((k) => !Object.prototype.hasOwnProperty.call(LEDGER_KINDS, k))], [[], []], `M2 every kind of entry that was posted (${[...kinds].sort().join(', ')}) has its own Hebrew name`);
  ok(/[א-ת]/.test(OTHER) && kindLabel('no-such-kind') === OTHER && kindLabel('toString') === OTHER && Object.values(LEDGER_KINDS).every((v) => /[א-ת]/.test(v) && !/[a-zA-Z]/.test(v)), 'M2 a kind nobody listed is shown as "תנועה אחרת" — a raw key can never reach the screen');
  { const st = employed(4, { months: 6 }); Object.assign(st.plan, { borrow: { amount: S(10000), months: 12, label: 'הלוואה' } }); month(st, null, 1); afterBills(st);
    month(st, null, 1); let cm = null, loan = null; for (let m = st.month; m >= 0 && !loan; m--) { cm = L.ledger.cashMonth(st, m); loan = cm.rows.find((r) => r.e.kind === 'loan-new' && r.cash > 0); }
    ok(loan && loan.cash > 0 && cm.in >= loan.cash && cm.change === cm.in - cm.out, `M2 loan money is part of what entered the account (${fmt(loan ? loan.cash : 0)} of ${fmt(cm.in)}); the pay is counted as it arrived, net`); }
}

/* ------------------------------------------------------------------ S4. a shop and a write-off */
{
  const run = (rules) => { const st = inShop(7, { bg: 'rich' }); if (rules) st.rules = rules;
    send(st, 'talk'); send(st, 'ask', { q: 'finance' }); send(st, 'closeDialogue'); const p = send(st, 'propose', { kind: 'buy', args: { pay: 'seller' } }); send(st, 'confirm', { id: p.proposal.id }); send(st, 'apply'); send(st, 'returned');
    st.plan.lifestyle = 'frugal'; st.plan.plan = { extra: 0, study: 0, side: 1, people: 0 }; let ownedAtWrite = false, w = 0;
    for (let m = 0; m < 48; m++) { G.advance(st, 30, {}); const now = st.record.written || 0, biz = st.assets.find((a) => a.kind === 'business'); if (now > w && biz.status === 'active') ownedAtWrite = true; w = now; }
    return { st, written: st.record.written || 0, ownedAtWrite, biz: st.assets.find((a) => a.kind === 'business') }; };
  const a = run(0), b = run(4), cap = M.indexed(S(V5.writeOffLife), a.st.macro.cpiPpm);
  ok(b.written > S(90000) && b.ownedAtWrite && b.biz.status === 'active', `S4 the review's life (seed 7, a kiosk on the seller's credit, never works) on rules 4: ${fmt(b.written)} written off in 48 months with the shop still owned`);
  ok(a.written <= cap && a.written < b.written / 2 && !a.ownedAtWrite && a.biz.status === 'closed' && a.st.arrangement && a.st.arrangement.seized && a.st.arrangement.seized.biz >= 0, `S4 the same life on rules 5: the shop is closed before anything is written off, and ${fmt(a.written)} is written off in all (the ceiling of a life: ${fmt(cap)}); the rest stays a debt (${fmt(a.st.arrangement.balance)})`);
  eq([sick(a.st), L.ledger.trialBalance(a.st), -L.ledger.balance(a.st, 'I:relief')], [[], 0, a.written], 'S4 the life is healthy, the books balance, and what was written off is what the ledger says');
  { const st = inShop(21, { cash: 20000000 }); const p = send(st, 'propose', { kind: 'buy', args: { pay: 'cash' } }); send(st, 'confirm', { id: p.proposal.id }); send(st, 'apply'); const r = L.assetsRealisable(st), on4 = clone(st); on4.rules = 4;
    ok(r > 0 && credit.debtCover(st) - credit.debtCover(on4) === r, `S4 a shop counts against a write-off at what closing it would bring (${fmt(r)}) on rules 5, and not at all on rules 4`); }
}

/* ------------------------------------------------------------------ E. the leverage levers read ECON.v5 only on rules 5 */
{
  const st = employed(11, { months: 8 }), on4 = clone(st); on4.rules = 4; const P = L.property;
  eq([P.minDownOf(on4, 'studio'), P.rentCountsOf(on4), P.minDownOf(st, 'storage'), P.minDownOf(st, 'studio'), P.rentCountsOf(st)], [L.PROPERTY.kinds.studio.minDownBp, L.PROPERTY.mortgage.rentCountsBp, L.PROPERTY.kinds.storage.minDownBp, V5.letDownBp, V5.rentCountsBp], 'E the own share of a one-room flat and the rent the bank counts come from ECON.v5 on rules 5 and from the property table on rules 4');
  ok(primeEpisodeBp(on4) === 0 && (V5.primeEpisode.chanceBp > 0 || primeEpisodeBp(st) === 0), 'E a rate-rise episode never touches a life on rules 4');
  console.log(`   levers as shipped: own share ${V5.letDownBp / 100} % · rent counted ${V5.rentCountsBp / 100} % · slowdown × ${V5.slowDefaultX / 100} / ${V5.slowRepairX / 100} · episodes ${V5.primeEpisode.chanceBp / 100} % (+${V5.primeEpisode.addBp / 100} %)`);
}

/* ------------------------------------------------------------------ F. a story card in a 3D room */
{
  const SV = saves(), state = (k) => L.storage.parse(SV[k].text).state, viewOf = (st) => { const c = G.storyCard(st); return c ? storyPlace(st, c) : null; };
  eq(Object.keys(SV).sort(), ['bill_empty', 'ch2_card', 'ch3_status', 'flat', 'flat_f', 'followup', 'home_a', 'home_b'], 'F the saved games of the browser suite are made, each a healthy state');
  const a = state('home_a'), b = state('home_b'), fl = state('flat'), va = viewOf(a), vb = viewOf(b), vf = viewOf(fl);
  eq([va.place.env, va.cast[0].g, PLACE_CAST['home-room'][va.cast[0].g], vb.cast[0].g, PLACE_CAST['home-room'][vb.cast[0].g], va.cast[0].person, va.place.background], ['home-room', 'm', 'parent-m', 'f', 'parent-f', 'parentb', a.person.bg], 'F a parent\'s card at home opens in home-room; the model is the father or the mother by the person\'s own form (ids family / parentb), the dressing by the background');
  eq([vf.place.env, vf.cast[0].id, vf.cast[0].g, ['moving-in', 'settled'].includes(vf.place.variant)], ['flat-first', 'friend', 'm', true], 'F the friend at the door of a rented place opens in flat-first');
  for (const [name, v, st] of [['home-room', va, a], ['flat-first', vf, fl]]) {
    const card = G.storyCard(st), ids = v.actions.map((x) => x.id);
    eq(L.sceneContract.checkView(v), [], `F ${name}: the view obeys the scene contract`);
    ok(v.points.every((p) => ids.includes(p.action)) && v.points.length === 2 && card.choices.every((c) => ids.includes('choice-' + c.id)) && v.actions.filter((x) => x.type === 'decide').length === card.choices.length, `F ${name}: each of the two points of the picture is an entry of the action list, and every choice of the card is in that list (the picture adds nothing)`);
    ok(v.actions.every((x) => x.cost.money === 0 && x.cost.days === 0) && v.actions.some((x) => x.exit), `F ${name}: nothing in the picture costs money or time, and it can always be closed`);
  }
  // the plain card: no room for this card, the life is not at the place, or no model for the person's form
  ok(viewOf(state('ch2_card')) === null && viewOf(state('bill_empty')) === null, 'F a card without a room is the plain card');
  { const c = clone(a); c.household.housing.kind = 'rent'; const d = clone(fl); d.household.housing.kind = 'family'; const e = clone(fl); e.story.people.friend.g = 'f';
    eq([viewOf(c), viewOf(d)], [null, null], 'F … so is a parent\'s card when the life no longer lives at home, and the friend\'s when it does');
    // [life-int] a friend whose form is f has a model of her own (friend-f) — the room, not the plain card
    const ve = viewOf(e); ok(ve && ve.place.env === 'flat-first' && ve.cast[0].g === 'f' && PLACE_CAST['flat-first'].f === 'friend-f', 'F a friend whose form is f opens the flat too, with the model friend-f'); }
  ok(Object.keys(STORY_PLACES).length === 8 && Object.keys(STORY_PLACES).every((id) => { const ev = Story.eventById(id), P = STORY_PLACES[id]; return ev && ev.cast.includes(P.who) && ['home-room', 'flat-first'].includes(P.env); }), 'F eight cards have a room (four each), and each casts the person the room shows');
  { const st = state('bill_empty'), c = G.storyCard(st); ok(c.bill && c.unpaid && c.choices.every((x) => !x.enabled), 'F (the bill card of the browser suite has nothing that can be chosen)'); }
  { const st = state('ch3_status'), rows = G.boardView(st).chapter.rows; ok(st.world.chapter === 3 && rows.length === 7 && /ב־16 חודשי/.test(rows.find((r) => r.id === 'grow').text) && Story.peopleView(state('ch2_card')).length === 7, 'F (the chapter-3 save shows seven goals with sixteen months of growth (rules 6 keeps the rules-5 chapter-3 growth); the chapter-2 life has seven people)'); }
}

/* ------------------------------------------------------------------ G. wording of what was added */
{
  const texts = [...Object.values(LEDGER_KINDS), ...Object.values(OWN_KINDS), L.chapterStatus(L.generateOpening(1)).rule, ...L.chapterStatus(L.generateOpening(1)).rows.flatMap((r) => [r.text, r.counts, r.progress]),
    ...[0, 1, 4, 5].flatMap((m) => [S(1000), S(30), 0].map((cash) => { const st = L.generateOpening(9); st.household.cash = cash; return L.board.shortEffect(st, 'errand', m).text; })), ...credit.arrangementAssets(inShop(21, { cash: 20000000 })).assetLines];
  const all = texts.join('\n');
  ok(!/זרע/.test(all) && !/[{}|]/.test(all) && !/תשואה מובטחת|רווח בטוח|כדאי לך|מומלץ לך/.test(all), 'G no "זרע", no unrendered token, no promised return and nothing phrased as personal advice in the new texts');
  ok(!/חוב שלא שולם/.test(all) && /שום חוב לא נרשם/.test(all), 'G an unpaid bill is called "חשבון שלא שולם" wherever the new texts mention one');
  ok(!/\b(אתה|את|שלך תקבל|תקבלי|שילמת את)\b/.test(Object.values(OWN_KINDS).join(' ')), 'G the new goal is worded without a gendered second person');
}
done();
