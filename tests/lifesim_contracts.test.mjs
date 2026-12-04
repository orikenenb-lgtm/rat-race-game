// מסלול חיים — the shared infrastructure of chapters 4–9 (docs/life-sim/08-CHAPTERS-4-9.md §0, G1–G9). Run: node tests/lifesim_contracts.test.mjs
// Sections: A rules 6 · B chapters per rules (a fake chapter) · C schema 7: migration 6 → 7 and the contract checks of problems() ·
// D propose / confirm · E the months (ledger, clock, reload at every day) · F ends: notice, penalty, advance, breach, asset ·
// G exploits · H debt arrangement and forced sale · I story ctx.contract · J the status screen · K the board ring · L 50 seeds × 60 months.
import * as L from '../js/lifesim/index.js';
import { withChapters, CHAPTERS } from '../js/lifesim/content/chapters/index.js';
import { updateChapters, chapterList } from '../js/lifesim/sim/chapters.js';
import { ringFor, CHAPTER_SQUARES } from '../js/lifesim/content/board.js';
import * as W from './lib/lifesim_world.mjs';
import { startArrangement } from '../js/lifesim/sim/credit.js';
import { kindLabel } from '../js/lifesim/content/ledger_kinds.js';
import { readFixture } from '../tools/lifesim-golden7.mjs';

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL ' + msg); } };
const eq = (a, b, msg) => { const x = JSON.stringify(a), y = JSON.stringify(b); ok(x === y, msg + (x === y ? '' : `\n     got      ${String(x).slice(0, 400)}\n     expected ${String(y).slice(0, 400)}`)); };
const { contracts: CT, game: G, ledger: LG, clock: C, CAL, ECON, RULES, BOARD } = L;
const S = (x) => x * 100, MD = CAL.monthDays, J = JSON.stringify, clone = (x) => JSON.parse(J(x));
const life = (seed, cash = S(60000), months = 4) => W.employed(seed, { months, cash });
/** Set the cash to `to` the way money really moves: through the ledger. */
const setCash = (st, to) => { const d = st.household.cash - to; if (d > 0) { LG.post(st, 'm' + st.month + ':test:drain:' + (st.ledger.seq + 1), 'test', 'test', [['X:other', d], ['A:cash', -d]]); } else if (d < 0) W.give(st, -d); st.household.cash = to; return st; };
const run = (st, days) => G.advance(st, days, { hooks: {} });
const healthy = (st, msg) => { const p = L.problems(st); ok(p.length === 0, msg + ' healthy' + (p.length ? ' — ' + p.slice(0, 3).join('; ') : '')); ok(LG.trialBalance(st) === 0, msg + ' balanced'); };
const open = (st, tag, o = {}) => { const p = CT.propose(st, { tag, kind: 'partnership', party: 'bank', monthly: S(1000), ...o }); if (!p.ok) throw new Error('propose ' + p.reason); const c = CT.confirm(st, p.proposal.id); if (!c.ok) throw new Error('confirm ' + c.reason); return p.proposal.id; };
const keysOf = (st, id) => Object.keys(st.ledger.keys).filter((k) => k.includes(':ctr:' + id + ':'));

/* ------------------------------------------------------------------ A. rules 6 */
{
  eq([ECON.rules, !!RULES[6].v6, !!RULES[6].v5, !!RULES[5].v6], [6, true, true, false], 'A rules 6 exists, keeps rules 5 switched on, and rules 5 does not know v6');
  eq(Object.keys(RULES[6]).filter((k) => k !== 'v6').sort(), Object.keys(RULES[5]).sort(), 'A RULES[6] = RULES[5] + v6');
  ok(ECON.v6 && ECON.v6.contracts.breachMonths >= 1 && ECON.v6.contracts.kinds.includes('partnership'), 'A ECON.v6 holds the contract constants');
  const st = L.generateOpening(11, { bg: 'middle' }); eq([st.schema, st.rules, st.contracts], [7, 6, []], 'A a new life: schema 7, rules 6, no contracts');
  const old = L.generateOpening(11, { bg: 'middle', rules: 5 }); eq([old.rules, CT.propose(old, { tag: 'x', kind: 'partnership', party: 'bank' }).reason], [5, 'rules'], 'A a life on rules 5 cannot open a contract');
  const j = clone(old); eq(L.upgradeRules(j).ok, true, 'A upgradeRules moves rules 5 to 6'); eq(j.rules, 6, 'A …and the number is 6'); healthy(j, 'A upgraded life');
  W.month(j, W.steady, 8); healthy(j, 'A the upgraded life plays on'); eq(L.upgradeRules(j), { ok: false, reason: 'current' }, 'A a life on the current rules has nothing to upgrade');
  const p = clone(old); const a = clone(L.toSchema6(p)); ok(a.schema === 6 && !('contracts' in a), 'A toSchema6 is the state as schema 6 stored it');
  // rules ≤ 5 lives play exactly as before: a rules-6 life with no contract equals the same life on rules 5 apart from `rules`, `schema` and `contracts`
  const s5 = L.generateOpening(21, { bg: 'poor', rules: 5 }), s6 = L.generateOpening(21, { bg: 'poor', rules: 6 });
  W.month(s5, W.steady, 5); W.month(s6, W.steady, 5);      // 5 months: the pacing overrides (`r6` on a goal of chapter 2 on) cannot have bound yet
  const strip = (s) => { const c = clone(s); c.rules = 0; c.schema = 0; delete c.contracts; return J(c); };
  eq(strip(s5) === strip(s6), true, 'A rules 6 plays as rules 5 until a chapter adds content or a pacing override binds (5 months)');
}

const IDX = await import('../js/lifesim/content/chapters/index.js');
{
  const ch2 = CHAPTERS.find((c) => c.n === 2), fake2 = Object.freeze({ ...ch2, fromRules: 6 });
  const fake4 = Object.freeze({ ...ch2, n: 4, name: 'פרק מדומה', fromRules: 6 });
  const table = [CHAPTERS[0], fake2, CHAPTERS[2], fake4, ...CHAPTERS.slice(4)];
  withChapters(table, () => {
    eq([IDX.chapterOf(4, 5).status, IDX.chapterOf(4, 5).goals, IDX.chapterOf(4, 6).status, IDX.chapterOf(4).status], ['planned', null, 'built', 'built'], 'B a chapter with fromRules is planned for a life on older rules, built from that number on');
    eq([IDX.lastBuilt(5), IDX.lastBuilt(6), IDX.lastBuilt()], [3, 22, 22], 'B lastBuilt(rules)');
    eq([IDX.chapterOf(2, 5).status, IDX.chapterOf(2, 6).status], ['planned', 'built'], 'B the same for a chapter 2 that is only built from rules 6');
    // updateChapters: a life that completed chapter 1 opens chapter 2 only when the chapter is built for its rules
    const done = (rules) => { const st = L.generateOpening(31, { bg: 'middle', rules }); W.month(st, W.steady, 2); st.goals.completedMonth = st.month; st.world.lastM = 0; const out = updateChapters(st, 0, false); return { opened: out.opened, chapter: st.world.chapter, list: chapterList(st).find((c) => c.n === 2).status }; };
    eq(done(5), { opened: null, chapter: 1, list: 'planned' }, 'B a rules-5 life does not open a chapter that is built from rules 6');
    eq(done(6), { opened: 2, chapter: 2, list: 'current' }, 'B a rules-6 life opens it');
  });
  eq([IDX.chapterOf(2, 5).status, IDX.chapterOf(4, 5).status, IDX.chapterOf(4, 6).status, IDX.chapterOf(5, 5).status, IDX.chapterOf(5, 6).status, IDX.lastBuilt(5), IDX.lastBuilt(6)], ['built', 'planned', 'built', 'planned', 'built', 3, 22], 'B the real table is back after the seam: chapters 4 to 9 are built for rules 6 only');
  ok(CHAPTERS.filter((c) => c.n >= 4 && c.n <= 9).every((c) => c.fromRules === 6 && c.status === 'built'), 'B chapters 4–9 carry fromRules 6; chapters 4 to 9 are built');
}

/* ------------------------------------------------------------------ C. schema 7 */
{
  const f = readFixture(); let loaded = 0;
  for (const s of f.saves) {
    const r = L.storage.parse(s.text); ok(r.ok, 'C ' + s.name + ' loads'); if (!r.ok) continue;
    const st = r.state; loaded++;
    eq([st.schema, st.rules, st.contracts, L.problems(st)], [7, s.rules, [], []], 'C ' + s.name + ' migrates 6 → 7, keeps its rules, gets contracts = []');
    G.resume(st, { hooks: {} }); run(st, 6 * MD); healthy(st, 'C ' + s.name + ' plays on 6 months');
    if (s.rules === 5 && s.name === 'r5-steady-14') { ok(L.upgradeRules(st).ok && st.rules === 6, 'C a loaded rules-5 life upgrades'); run(st, 3 * MD); healthy(st, 'C …and plays on'); }
  }
  eq(loaded, f.saves.length, 'C every schema-6 fixture loaded');
  // problems(): contracts are validated
  const base = life(41); const id = open(base, 't1', { monthly: S(100) }); healthy(base, 'C a life with a contract');
  const bad = (name, f2) => { const x = clone(base); f2(x); ok(L.problems(x).some((p) => p.startsWith('contract') || p === 'contracts'), 'C problems() refuses: ' + name); };
  bad('a duplicate id', (x) => x.contracts.push(clone(x.contracts[0])));
  bad('a negative amount', (x) => { x.contracts[0].terms.monthly = -1; });
  bad('a fractional amount', (x) => { x.contracts[0].terms.upfront = 1.5; });
  bad('an unknown kind', (x) => { x.contracts[0].kind = 'loan-shark'; });
  bad('a party that does not exist', (x) => { x.contracts[0].party = 'nobody'; });
  bad('an unknown status', (x) => { x.contracts[0].status = 'pending'; });
  bad('not an array', (x) => { x.contracts = {}; });
  bad('a share above 100 %', (x) => { x.contracts[0].terms.shareBp = 10001; });
  void id;
}

/* ------------------------------------------------------------------ D. propose / confirm */
{
  const a = life(51), b = life(52), spec = { tag: 'deal', kind: 'lease', party: 'client', monthly: S(500), upfront: S(300), months: 12 };
  const p1 = CT.propose(a, spec), p2 = CT.propose(a, spec), p3 = CT.propose(b, spec);
  ok(p1.ok && p2.ok && p2.repeat && p1.proposal.id === p2.proposal.id && a.contracts.length === 1, 'D the same tag names the same proposal (no second one is made)');
  ok(p3.ok && p3.proposal.id !== p1.proposal.id, 'D another life (seed) gets another id');
  eq(CT.propose(life(51), spec).proposal.id, p1.proposal.id, 'D the id is deterministic (seed + tag)');
  ok(p1.proposal.lines.length >= 4 && p1.proposal.lines.every((t) => typeof t === 'string' && /[א-ת]/.test(t)), 'D the proposal reads in Hebrew');
  for (const [name, s2, reason] of [['no tag', { kind: 'lease', party: 'bank' }, 'bad-spec'], ['unknown kind', { tag: 'k', kind: 'x', party: 'bank' }, 'bad-kind'], ['unknown party', { tag: 'k', kind: 'lease', party: 'ghost' }, 'no-party'], ['fractional money', { tag: 'k', kind: 'lease', party: 'bank', monthly: 1.5 }, 'bad-spec'], ['negative money', { tag: 'k', kind: 'lease', party: 'bank', upfront: -5 }, 'bad-spec'], ['notice too long', { tag: 'k', kind: 'lease', party: 'bank', noticeMonths: 99 }, 'bad-spec']])
    eq(CT.propose(a, s2).reason, reason, 'D propose refuses ' + name);
  const cash0 = a.household.cash, r1 = CT.confirm(a, p1.proposal.id), keys1 = keysOf(a, p1.proposal.id).length, items1 = a.clock.items.length, led1 = a.ledger.seq;
  const r2 = CT.confirm(a, p1.proposal.id), r3 = CT.confirm(a, p1.proposal.id);
  ok(r1.ok && !r1.repeat && r2.ok && r2.repeat && r3.repeat && r2.start === r1.start, 'D confirm applies once; a repeat returns the stored result');
  eq([keysOf(a, p1.proposal.id).length, a.clock.items.length, a.ledger.seq, a.household.cash], [keys1, items1, led1, cash0 - S(300)], 'D a repeated confirm changes nothing (no second upfront, no second item)');
  eq(CT.confirm(a, 'cnope').reason, 'no-contract', 'D confirm of an unknown id');
  const d = CT.propose(a, { tag: 'no', kind: 'supply', party: 'bank', monthly: 1 }).proposal.id; eq([CT.decline(a, d).ok, CT.confirm(a, d).reason], [true, 'declined'], 'D a declined proposal can not be confirmed');
  const poor = life(53, S(10), 2); const pp = CT.propose(poor, { tag: 'big', kind: 'lease', party: 'bank', upfront: S(9000000) }); eq(CT.confirm(poor, pp.proposal.id).reason, 'cannot-afford', 'D an upfront the household cannot cover is refused, nothing is charged'); healthy(poor, 'D after the refusal');
  const many = life(54); for (let i = 0; i < 8; i++) CT.propose(many, { tag: 'p' + i, kind: 'custom', party: 'bank' }); eq(CT.propose(many, { tag: 'p9', kind: 'custom', party: 'bank' }).reason, 'too-many', 'D at most 8 open proposals');
  healthy(a, 'D');
}

/* ------------------------------------------------------------------ E. the months */
{
  const st = life(61), cash0 = st.household.cash, id = open(st, 'rent', { kind: 'lease', monthly: S(800), months: 6, upfront: S(200) });
  run(st, 8 * MD); const c = CT.contractOf(st, id);
  eq([c.status, c.k, c.missed], ['ended', 6, 0], 'E a term of 6 months: six instalments, then it ends by itself');
  const ks = keysOf(st, id); ok(ks.length === 7 && ks.every((k) => /^m\d+:ctr:c[a-z0-9]+:\d+:(pay|upfront)$/.test(k)), 'E keys are m<month>:ctr:<id>:<k>:<line> — ' + ks.length);
  eq(-LG.balance(st, 'X:contract:lease') + 0 === 0, false, 'E the expense account exists'); eq(LG.balance(st, 'X:contract:lease'), S(800) * 6 + S(200), 'E 6 × 800 + 200 on X:contract:lease');
  ok(st.ledger.entries.filter((e) => e.key.includes(':ctr:' + id + ':')).every((e) => kindLabel(e.kind) !== 'תנועה אחרת'), 'E every contract entry has a Hebrew kind');
  healthy(st, 'E'); void cash0;
  // receive
  const r = life(62), rid = open(r, 'in', { dir: 'receive', kind: 'support', party: 'client', monthly: S(300) }); const before = r.household.cash; run(r, 4 * MD);
  ok(CT.contractOf(r, rid).k === 4 && LG.balance(r, 'I:contract:support') === -S(300) * 4, 'E a contract that pays in: four receipts on I:contract:support'); ok(r.household.cash > before, 'E …cash grows'); healthy(r, 'E receive');
  // any split of a period gives the same state
  const mk = () => { const s = life(63); open(s, 'a', { monthly: S(250), months: 9 }); open(s, 'b', { dir: 'receive', kind: 'support', monthly: S(120), upfront: S(50), months: 5 }); return s; };
  const one = mk(); run(one, 11 * MD); const many = mk(); for (let d = 0; d < 11 * MD; d++) run(many, 1);
  const noLast = (x) => { const c = clone(x); delete c.clock.last; return J(c); };
  eq(noLast(one) === noLast(many), true, 'E 1 jump of 330 days = 330 days of one (contracts included)');
  // reload at every day: the state read back is the state saved, and the run goes on identically — no double payment
  const plain = mk(); run(plain, 7 * MD); const rl = mk(); let x = rl;
  for (let d = 0; d < 7 * MD; d++) { run(x, 1); const s = W.mem(); const sv = L.storage.save(s, 'a', x); if (!sv.ok) throw new Error('save ' + J(sv.problems)); const lo = L.storage.load(s, 'a'); if (!lo.ok) throw new Error('load ' + lo.reason); G.resume(lo.state, { hooks: {} }); x = lo.state; }
  eq(J(x.ledger.bal) === J(plain.ledger.bal) && J(x.contracts) === J(plain.contracts) && x.household.cash === plain.household.cash, true, 'E save → load → resume after EVERY day of 7 months: the same balances, no double payment');
  healthy(x, 'E reloaded');
  // monthly(st, day) is idempotent and agrees with the clock
  const m1 = mk(); const mm = CT.monthly(m1, m1.clock.day + 3 * MD); const again = CT.monthly(m1, m1.clock.day + 3 * MD); eq([mm, again], [6, 0], 'E monthly(st, day) charges what is due once (3 months × 2 contracts), a second call charges nothing');
  m1.clock.day += 3 * MD; run(m1, 0); run(m1, 0); healthy(m1, 'E monthly()');
}

/* ------------------------------------------------------------------ F. ends */
{
  // notice: no penalty, instalments go on
  const st = life(71), id = open(st, 'n', { kind: 'employment', monthly: S(700), noticeMonths: 2, exitPenalty: S(5000) }); run(st, 2 * MD);
  const e = CT.end(st, id, 'exit'); ok(e.ok && e.ending && !e.ended, 'F a notice period is served'); eq(CT.end(st, id, 'exit').repeat, true, 'F a second exit while serving is a repeat');
  const k2 = CT.contractOf(st, id).k; run(st, 3 * MD); const c = CT.contractOf(st, id);
  eq([c.status, c.k], ['ended', 4], 'F after the notice it ends (2 + 2 instalments)'); ok(!c.history.some((r) => r[1] === 'penalty'), 'F no penalty after notice'); ok(c.k > k2, 'F instalments were paid during the notice'); healthy(st, 'F notice');
  // immediate: the penalty
  const p = life(72), pid = open(p, 'i', { monthly: S(300), noticeMonths: 3, exitPenalty: S(2500) }); run(p, MD); const c0 = p.household.cash; const x = CT.end(p, pid, 'exit', { immediate: true });
  ok(x.ok && x.ended, 'F an immediate exit ends it now'); eq(c0 - p.household.cash, S(2500), 'F …for the exit penalty'); eq(CT.end(p, pid, 'exit').reason, 'not-active', 'F ending twice is refused, nothing is charged again'); healthy(p, 'F penalty');
  eq(p.clock.items.filter((i) => i.id.startsWith('ctr:' + pid)).length, 0, 'F an ended contract leaves nothing in the clock queue');
  // the other side ends it: no penalty
  const q = life(73), qid = open(q, 'o', { monthly: S(300), exitPenalty: S(9000) }); run(q, MD); const c1 = q.household.cash; CT.end(q, qid, 'party'); eq(q.household.cash, c1, 'F when the other side ends it the player pays nothing');
  // an advance is paid back when the term is not served
  const a = life(74), aid = open(a, 'adv', { dir: 'receive', kind: 'support', party: 'client', monthly: S(100), upfront: S(1200), months: 12, exitPenalty: S(100) }); const got = a.household.cash; run(a, 4 * MD);
  const net4 = LG.balance(a, 'I:contract:support'); CT.end(a, aid, 'exit', { immediate: true });
  eq(-LG.balance(a, 'I:contract:support') - LG.balance(a, 'X:contract:support'), S(1200) + S(100) * 4 - Math.floor(S(1200) * 8 / 12) - S(100), 'F an advance for 12 months, left after 4: 8/12 of it and the penalty are paid back'); void got; void net4; healthy(a, 'F advance');
  // breach
  const b = life(75, S(2000), 2); setCash(b, S(900)); const bid = open(b, 'br', { monthly: S(30000), exitPenalty: S(700), kind: 'supply' });
  run(b, 6 * MD); const bc = CT.contractOf(b, bid);
  eq([bc.status, bc.k], ['breached', ECON.v6.contracts.breachMonths], 'F ' + ECON.v6.contracts.breachMonths + ' instalments in a row not paid: breached, charging stops'); ok(bc.history.some((r) => r[1] === 'penalty') && bc.history.some((r) => r[1] === 'end:breach'), 'F the breach is on record, with its penalty'); ok(b.arrears.balance > 0 || !!b.arrangement || b.status !== 'active', 'F what was not paid is an unpaid bill like any other');
  ok(b.clock.items.every((i) => !i.id.startsWith('ctr:' + bid)), 'F no item is left for a breached contract'); healthy(b, 'F breach');
  // a month that was paid resets the count
  const r = life(76, S(900), 2); setCash(r, S(450)); const rid = open(r, 'rs', { monthly: S(200), kind: 'supply' }); setCash(r, 0); run(r, MD + 2); ok(CT.contractOf(r, rid).missed >= 0, 'F (a missed month is counted)'); W.give(r, S(5000)); run(r, 2 * MD); ok(CT.contractOf(r, rid).missed === 0 && CT.contractOf(r, rid).status === 'active', 'F a paid instalment resets the count'); healthy(r, 'F reset');
  // the asset is gone
  const s = life(77, S(400000)), o = L.property.genOffer(s, 'storage', 1), bought = L.property.buy(s, o, { manage: 'self' }); ok(bought.ok, 'F (a storage unit)');
  const pr = L.property.ownedProps(s)[0], tid = open(s, 'as', { kind: 'lease', party: 'client', monthly: S(100), asset: pr.id, dir: 'receive' });
  const f = L.property.forceList(s, pr.id); ok(f.ok, 'F (a forced sale)'); run(s, 12 * MD);
  eq([CT.contractOf(s, tid).status, L.property.propOf(s, pr.id).status], ['ended', 'sold'], 'F a forced sale of the asset ends the contract about it'); ok(CT.contractOf(s, tid).history.some((r2) => r2[1] === 'end:asset'), 'F …with the reason on record'); healthy(s, 'F forced sale');
}

/* ------------------------------------------------------------------ G. exploits */
{
  const st = life(81, S(100000)); const w0 = L.netWorth(st), cash0 = st.household.cash;
  for (let i = 0; i < 60; i++) {
    const dir = i % 2 ? 'receive' : 'pay', up = S(500 + (i * 137) % 4000);
    const id = open(st, 'loop' + i, { dir, kind: dir === 'pay' ? 'lease' : 'support', party: 'client', monthly: S(50), upfront: up, months: 1 + (i % 12), exitPenalty: S(i % 3 * 10) });
    CT.end(st, id, 'exit', { immediate: true });
  }
  ok(st.household.cash <= cash0 && L.netWorth(st) <= w0, 'G open → close 60 times (both directions, advances, penalties) never makes money: cash ' + (st.household.cash - cash0)); healthy(st, 'G loop');
  const inc = -Object.keys(st.ledger.bal).filter((k) => k.startsWith('I:contract')).reduce((s, k) => s + st.ledger.bal[k], 0), exp = Object.keys(st.ledger.bal).filter((k) => k.startsWith('X:contract')).reduce((s, k) => s + st.ledger.bal[k], 0);
  ok(exp >= inc, 'G contract income ' + inc + ' ≤ contract expense ' + exp);
  // the same tag again after an end does not open a second contract (no reopening loop)
  const id = open(st, 'once', { monthly: S(10) }); CT.end(st, id, 'exit', { immediate: true }); const again = CT.propose(st, { tag: 'once', kind: 'partnership', party: 'bank', monthly: S(10) }); ok(again.repeat && again.proposal.status === 'ended', 'G the tag of a contract that ended names the ended one');
  eq(CT.confirm(st, id).repeat, true, 'G …and confirming it again is a stored result, not a new start');
  // receiving a month, then ending at once, the same day: the breach / end paths post no key twice
  const t = life(82); const i2 = open(t, 'x', { dir: 'receive', kind: 'support', monthly: S(70) }); run(t, MD); CT.end(t, i2, 'exit', { immediate: true }); CT.monthly(t, t.clock.day + 5 * MD); run(t, 5 * MD); eq(CT.contractOf(t, i2).k, 1, 'G an ended contract is never charged again'); healthy(t, 'G');
}

/* ------------------------------------------------------------------ H. debt arrangement */
{
  const st = life(91, S(3000), 3); const pay = open(st, 'owe', { monthly: S(400), kind: 'supply' }), rec = open(st, 'get', { dir: 'receive', kind: 'support', party: 'client', monthly: S(250) });
  const out0 = L.monthlyOutgo(st); const bare = life(91, S(3000), 3); eq(out0 - L.monthlyOutgo(bare), S(400), 'H what the player owes under contracts counts in the household\'s outgo (and so in the arrangement\'s caps)');
  setCash(st, 0); startArrangement(st); ok(!!st.arrangement, 'H (an arrangement)');
  const np = CT.propose(st, { tag: 'new', kind: 'supply', party: 'bank', monthly: S(5) }); eq(CT.confirm(st, np.proposal.id).reason, 'arrangement', 'H no new obligation to pay is taken on inside an arrangement');
  const rp = CT.propose(st, { tag: 'newin', kind: 'support', party: 'client', dir: 'receive', monthly: S(5) }); ok(CT.confirm(st, rp.proposal.id).ok, 'H …but one that pays in is');
  const cash = st.household.cash; run(st, 2 * MD); ok(CT.contractOf(st, rec).k >= 2 && LG.balance(st, 'I:contract:support') < 0, 'H a contract that pays out is not frozen by the arrangement'); ok(CT.contractOf(st, pay).k >= 2, 'H the instalments the player owes keep coming');
  healthy(st, 'H arrangement');
  // enforced: an instalment that cannot be paid is covered by the minimum, never a new debt
  const e = life(92, S(3000), 3); open(e, 'owe', { monthly: S(400), kind: 'supply' }); setCash(e, 0); startArrangement(e); e.arrangement.enforced = { since: e.month, months: 0, taken: 0, covered: 0 }; e.overdraft.limit = 0;
  const ar0 = e.arrears.balance; run(e, 2 * MD); ok(e.arrears.balance <= ar0, 'H enforced: an instalment that cannot be paid is covered by the minimum, it does not become new arrears (' + e.arrears.balance + ')'); ok(CT.contractOf(e, CT.view(e).rows[0].id).k >= 1, 'H enforced: the contract is still charged'); void cash;
}

/* ------------------------------------------------------------------ I. story ctx.contract (v1.3) */
{
  const st = life(95); let seen = null;
  G.advance(st, 2 * MD, { hooks: { story: (s, ctx) => { if (!seen) { const p = ctx.contract.propose({ tag: 'card:1', kind: 'support', party: 'client', dir: 'receive', monthly: S(100) }); seen = { p: p.ok, c: p.ok && ctx.contract.confirm(p.proposal.id).ok }; } } } });
  eq(seen, { p: true, c: true }, 'I a card opens an obligation through ctx.contract.propose / confirm'); ok(st.contracts.length === 1 && st.contracts[0].status === 'active', 'I …and nothing else wrote it'); healthy(st, 'I');
  const o = L.generateOpening(96, { bg: 'middle', rules: 5 }); let r = null; W.month(o, () => ({}), 0);
  G.advance(o, 2 * MD, { hooks: { story: (s, ctx) => { if (!r) r = ctx.contract.propose({ tag: 'card:1', kind: 'support', party: 'client' }); } } }); eq([r && r.reason, o.contracts], ['rules', []], 'I on rules 5 the helper answers "rules" and writes nothing');
}

/* ------------------------------------------------------------------ J. the status screen */
{
  const st = life(97); const id = open(st, 'v', { kind: 'lease', monthly: S(800), months: 12, party: 'client' }); const v = CT.view(st);
  eq([v.rows.length, v.owed, v.received, v.rows[0].id], [1, S(800), 0, id], 'J view(): one obligation, what is owed a month');
  const text = L.lang.render(v.rows[0].text, { player: 'f' }), textM = L.lang.render(v.rows[0].text, { player: 'm' });
  ok(/[א-ת]/.test(text) && !L.lang.hasToken(text) && text.includes('שכירות') && text !== textM, 'J the row is Hebrew, in the player\'s form (lang.render), with no token left');
  ok(v.rows[0].nextDay === st.clock.day + MD, 'J the next payment day is shown');
}

/* ------------------------------------------------------------------ K. the board ring */
{
  const st6 = L.generateOpening(101, { bg: 'middle' }), st5 = L.generateOpening(101, { bg: 'middle', rules: 5 });
  ok(ringFor(st6) === BOARD.ring && ringFor(st5) === BOARD.ring, 'K with no chapter ≥ 4 built the ring is today\'s ring (the same array)');
  eq(CHAPTER_SQUARES, { 4: 1, 5: 6, 6: 10, 7: 14, 8: 19, 9: 23 }, 'K ch4 → 1 … ch9 → 23'); ok(Object.values(CHAPTER_SQUARES).every((p) => BOARD.ring[p] === 'errand'), 'K they are the six errand squares');
  const types = { ...BOARD.types, f4: { level: 'A', name: 'פרק 4' }, f9: { level: 'A', name: 'פרק 9' } };
  const fake = [{ n: 4, status: 'built', place: 'f4', fromRules: 6 }, { n: 9, status: 'built', place: 'f9', fromRules: 6 }, { n: 5, status: 'built', place: 'f4', fromRules: 6 }];
  const played = (st) => { st.world.opened[4] = 20; st.world.opened[9] = 90; st.board.laps = 1; return st; };
  const r6 = ringFor(played(clone(st6)), fake, types);
  eq([r6[1], r6[23], r6[6], r6.length, r6.filter((t, i) => t !== BOARD.ring[i]).length], ['f4', 'f9', 'errand', BOARD.ring.length, 2], 'K an opened chapter turns its errand square into its place; a chapter that was not opened does not');
  ok(ringFor(played(clone(st5)), fake, types) === BOARD.ring, 'K a life on rules 5 never sees them');
  const first = played(clone(st6)); first.board.laps = 0; first.board.turn = 3; ok(ringFor(first, fake, types) === BOARD.ring, 'K the scheduled first six turns never meet a changed square');
  const noPlace = [{ n: 4, status: 'built', place: 'missing', fromRules: 6 }]; ok(ringFor(played(clone(st6)), noPlace, types) === BOARD.ring, 'K a place that is not a registered square type changes nothing');
  // the three draws of a roll are the same on both rings
  const a = clone(st6), b = clone(st6); a.board.laps = b.board.laps = 1; const ra = L.board.rollTurn(a), rb = L.board.rollTurn(b); eq([ra.dice, ra.detail], [rb.dice, rb.detail], 'K the dice and the detail of a roll do not depend on the ring');
}

/* ------------------------------------------------------------------ L. 50 seeds × 60 months with random contracts */
{
  const H = L.rng.hashStr; let months = 0, opened = 0, bad = 0;
  for (let seed = 1; seed <= 50; seed++) {
    const st = L.generateOpening(seed, { bg: ['rich', 'middle', 'poor'][seed % 3] }); const rnd = (tag, n) => H(seed + ':' + tag) % n; const ids = [];
    for (let m = 0; m < 60 && st.status === 'active'; m++) {
      Object.assign(st.plan, W.steady(st));
      if (rnd('open' + m, 4) === 0 && ids.length < 6) {
        const dir = rnd('dir' + m, 3) === 0 ? 'receive' : 'pay', kind = ECON.v6.contracts.kinds[rnd('kind' + m, 8)];
        const p = CT.propose(st, { tag: 'r' + m, kind, party: ['bank', 'lender', 'client'][rnd('p' + m, 3)], dir, monthly: S(20 + rnd('mo' + m, 600)), upfront: rnd('up' + m, 3) === 0 ? S(100 + rnd('u2' + m, 900)) : 0, exitPenalty: S(rnd('pe' + m, 300)), noticeMonths: rnd('no' + m, 4), months: rnd('mm' + m, 3) === 0 ? null : 2 + rnd('mm2' + m, 20) });
        if (p.ok && CT.confirm(st, p.proposal.id).ok) { ids.push(p.proposal.id); opened++; }
      }
      if (ids.length && rnd('end' + m, 9) === 0) CT.end(st, ids[rnd('who' + m, ids.length)], 'exit', { immediate: rnd('im' + m, 2) === 0 });
      G.advance(st, MD, { hooks: {} }); months++;
      if (LG.trialBalance(st) !== 0 || L.problems(st).length) { bad++; if (bad < 4) console.log('  seed ' + seed + ' month ' + m + ' ' + L.problems(st).slice(0, 2).join('; ')); }
    }
    for (const c of st.contracts) { const own = Object.keys(st.ledger.keys).filter((k) => k.includes(':ctr:' + c.id + ':') && /:(pay|receive)$/.test(k)).length; if (own > c.k) bad++; }
  }
  ok(bad === 0, `L ${months} months of 50 lives with ${opened} random contracts: ledger balanced and problems() empty every month (${bad} bad)`);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
