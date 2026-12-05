// מסלול חיים — collapse → debt arrangement, the schema 1 → 2 migration, and the story hook (tasks T2-04, T3-03).
// Run: node tests/lifesim_recovery.test.mjs
// Sections: A the arrangement · B ledger invariants with every system on · C migration of real schema-1 saves · D the hook contract.
import * as L from '../js/lifesim/index.js';
import { readFixture } from '../tools/lifesim-golden.mjs';

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL ' + msg); } };
const eq = (a, b, msg) => { const x = JSON.stringify(a), y = JSON.stringify(b); ok(x === y, msg + (x === y ? '' : `\n     got      ${x.slice(0, 500)}\n     expected ${y.slice(0, 500)}`)); };
const throws = (f, msg) => { let t = false; try { f(); } catch (e) { t = true; } ok(t, msg); };
const { ledger: LG, money: M, storage: ST, rng: R, time: T } = L;
const S = M.S, clone = (x) => JSON.parse(JSON.stringify(x));
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => m.delete(k), _m: m }; };
const P = L.POLICIES;
/** Play until the month a (new) arrangement starts. → {st, pre} (pre = the state one month earlier) | null */
function untilCollapse(st, pol, max = 60) {
  for (let i = 0; i < max; i++) { const pre = clone(st), n = st.record.arrangements; L.tick(st, pol(st)); if (st.record.arrangements > n) return { st, pre }; }
  return null;
}

/* ------------------------------------------------------------------ A. the debt arrangement */
{
  // a renter with no income
  const c = untilCollapse(L.generateOpening(4, { bg: 'poor', tpl: 'p2' }), P.idle); const { st, pre } = c;
  const a = st.arrangement, e = LG.entriesOf(st, st.month).find((x) => x.kind === 'arrangement');
  eq([st.status, st.endedMonth, !!a, st.record.arrangements, a.count, a.start, a.monthsLeft, a.months], ['active', null, true, 1, 1, st.month, 24, 24], 'A a collapse starts a debt arrangement; the life is active');
  const moved = e.lines.filter((l) => l[0] !== 'L:arrangement' && l[0] !== 'X:fees').reduce((s, l) => s + l[1], 0), fee = e.lines.find((l) => l[0] === 'X:fees')[1];
  eq([e.lines.reduce((s, l) => s + l[1], 0), fee, a.balance, a.total, -LG.balance(st, 'L:arrangement')], [0, M.pctBp(moved, 500), moved + fee, moved + fee, moved + fee], 'A one balanced entry: every debt + a 5 % fee becomes the arrangement');
  eq([st.loans.length, st.overdraft.balance, st.overdraft.limit, st.arrears.balance, LG.balance(st, 'L:overdraft'), LG.balance(st, 'L:arrears')], [0, 0, 0, 0, 0, 0], 'A loans, overdraft and unpaid bills are gone into it; the overdraft is closed');
  eq([a.rateBp, a.payment], [st.macro.primeBp, M.annuity(a.balance, st.macro.primeBp, 24)], 'A the rate is frozen at that month\'s prime; the payment is the level payment over 24 months');
  ok(st.household.housing.cost < pre.household.housing.cost && st.household.housing.cost === M.indexed(S(1500), st.macro.cpiPpm) && st.log.some((x) => x.t === 'moved'), 'A a renter moves to a cheaper room');
  eq(st.household.lifestyle, 'frugal', 'A the lifestyle drops to frugal');
  ok(st.log.some((x) => x.t === 'arrangement-start' && x.m === st.month) && !st.log.some((x) => x.t === 'bankrupt'), 'A the log says arrangement-start, not bankrupt');
  ok(L.netWorth(st) === st.household.cash - a.balance && L.liabilities(st) === a.balance && !L.problems(st).length, 'A net worth counts the arrangement; state healthy');
  eq([L.view(st).arrangement.balance, L.view(st).arrangement.monthsLeft, L.view(st).outgo >= L.arrangementDue(st)], [a.balance, 24, true], 'A view() shows it and the monthly outgo includes its payment');
  // the warning came before
  const w = L.view(pre).collapse;
  ok(w.arrearsBp > 3000 && w.arrearsBp < 10000 && w.of === 3 && w.arrearsMonths >= 1, `A the month before, view().collapse showed how close it was (${w.arrearsBp / 100} % of the threshold)`);
  // no new credit, no "comfortable"
  const j = clone(st); for (let i = 0; i < 12 && !(j.job && j.month - j.job.since >= 4); i++) L.tick(j, { apply: 'service', lifestyle: 'frugal' });
  ok(j.job && j.arrangement, 'A setup: found work during the arrangement');
  eq([L.loanOffer(j, S(3000), 12).reason, j.overdraft.limit], ['arrangement', 0], 'A no loan and no overdraft while it runs');
  const r = L.step(j, { borrow: { amount: S(3000), months: 12 }, lifestyle: 'comfortable' });
  ok(!r.loans.length && r.household.lifestyle !== 'comfortable' && r.log.some((x) => x.t === 'loan-refused' && x.d === 'arrangement') && r.log.some((x) => x.t === 'lifestyle-refused'), 'A asking anyway creates no money and no comfortable lifestyle; both refusals are noted');
  eq(L.step(j, { lifestyle: 'normal' }).household.lifestyle, 'normal', 'A "normal" is allowed');
  // paying: a fixed payment, interest is the only expense
  let fixed = true, split = true, n = 0; const pay0 = j.arrangement.payment;
  for (let i = 0; i < 40 && j.arrangement; i++) {
    const bal = j.arrangement.balance, rate = j.arrangement.rateBp, left = j.arrangement.monthsLeft; L.tick(j, P.steady(j)); if (!j.job) continue;
    const pe = LG.entriesOf(j, j.month).find((x) => x.kind === 'arrangement-payment'); if (!pe) continue; n++;
    const int = pe.lines.find((l) => l[0] === 'X:interest')?.[1] || 0, pr = pe.lines.find((l) => l[0] === 'L:arrangement')[1], cash = -pe.lines.find((l) => l[0] === 'A:cash')[1];
    if (int !== M.monthInterest(bal, rate) || cash !== int + pr || pe.lines.some((l) => l[0] === 'L:overdraft')) split = false;
    if (j.arrangement && (j.arrangement.payment !== pay0 || j.arrangement.rateBp !== rate || (cash !== pay0 && j.arrangement.balance > 0 && left > 1))) fixed = false;
  }
  ok(n >= 3 && split, `A ${n} payments: interest = balance × the frozen rate / 12, the rest reduces the debt, from cash only`);
  ok(fixed, 'A the payment and the rate never change while it runs');
  ok(!L.problems(j).length, 'A state healthy through the payments');
}
{
  // a life that collapses, finds its feet, and finishes the arrangement
  let done = null;
  for (let seed = 1; seed <= 60 && !done; seed++) {
    const c = untilCollapse(L.generateOpening(seed, { bg: 'middle', tpl: 'm2' }), P.spender, 30); if (!c) continue;
    const st = c.st, startM = st.month; let chapterDuring = false, okAll = true;
    for (let i = 0; i < 40 && st.arrangement; i++) { L.tick(st, P.steady(st)); if (st.arrangement && st.goals.completedMonth === st.month) chapterDuring = true; if (L.problems(st).length) okAll = false; }
    if (!st.arrangement && okAll) done = { st, startM, chapterDuring, seed };
  }
  ok(!!done, 'A a collapsed life can pay the arrangement off (found one within 60 seeds)');
  if (done) {
    const { st, startM } = done;
    eq([st.arrangement, st.record.lastEnd, st.record.arrangements >= 1, LG.balance(st, 'L:arrangement'), st.log.some((x) => x.t === 'arrangement-end')], [null, st.month, true, 0, true], `A seed ${done.seed}: paid off ${st.month - startM} months after the collapse; the record keeps it`);
    ok(!done.chapterDuring, 'A a chapter does not open while an arrangement runs');
    ok(st.overdraft.limit > 0, 'A the overdraft is available again');
    const again = clone(st); let reason = null; if (again.job) reason = L.loanOffer(again, S(2000), 12).reason;
    if (again.job) eq(reason, 'record', 'A for six months after it the bank still refuses a loan (reason: record)'); else ok(true, 'A (no job at that moment; cooling-off check skipped)');
    for (let i = 0; i < 7; i++) L.tick(again, P.steady(again));
    ok(L.loanOffer(again, S(2000), 12).reason !== 'record' && L.loanOffer(again, S(2000), 12).reason !== 'arrangement', 'A after the cooling-off the bank judges the loan by its usual checks');
    const later = clone(st); for (let i = 0; i < 24; i++) L.tick(later, P.steady(later));
    const cm = later.goals.completedMonth;
    ok(cm == null || cm < startM || cm >= st.month, `A the chapter was not opened in the months of the arrangement (opened: ${cm == null ? 'not yet' : 'month ' + cm}; arrangement ${startM}–${st.month})`);
  }
  // early repayment of the arrangement
  const c = untilCollapse(L.generateOpening(11, { bg: 'poor', tpl: 'p3' }), P.idle); const st = c.st;
  st.household.cash += S(20000); st.ledger.bal['A:cash'] += S(20000); st.ledger.bal['Q:opening'] -= S(20000);       // a gift on the books, for the test
  const b0 = st.arrangement.balance, p0 = st.arrangement.payment; L.tick(st, { repay: { loanId: 'arrangement', amount: S(1000) }, lifestyle: 'frugal' });
  const ex = LG.entriesOf(st, st.month).find((x) => x.kind === 'arrangement-extra');
  ok(ex && ex.lines.every((l) => !l[0].startsWith('X:')) && -ex.lines.find((l) => l[0] === 'A:cash')[1] === S(1000) && st.arrangement.balance <= b0 - S(1000) && st.arrangement.payment === p0 && !L.problems(st).length, 'A an early payment is all principal and leaves the fixed payment as it is (the plan gets shorter)');
  // a missed arrangement payment: nothing leaves the account, the month's interest joins the debt
  const m0 = untilCollapse(L.generateOpening(4, { bg: 'poor', tpl: 'p2' }), P.idle).st; const bal = m0.arrangement.balance, left = m0.arrangement.monthsLeft;
  L.tick(m0, P.idle(m0)); const me = LG.entriesOf(m0, m0.month).find((x) => x.kind === 'arrangement-missed');
  ok(me && !me.lines.some((l) => l[0] === 'A:cash') && m0.arrangement.balance === bal + M.monthInterest(bal, m0.arrangement.rateBp) && m0.arrangement.monthsLeft === left && m0.arrangement.missed === 1, 'A a month that cannot pay: no cash moves, the interest is added, the plan is one month longer');
  // a second collapse folds into the same arrangement
  const again = untilCollapse(m0, P.idle);
  ok(again && again.st.arrangement.count === 2 && again.st.record.arrangements === 2 && again.st.arrangement.start < again.st.arrangement.restart && again.st.arrears.balance === 0 && again.st.status === 'active' && again.st.log.some((x) => x.t === 'arrangement-more') && !L.problems(again.st).length,
    'A a second collapse spreads the whole debt again (count 2) — still not the end');
}
{
  // "an arrangement keeps the life going": nobody stops, whatever they do
  let lives = 0, months = 0, bad = 0, collapsed = 0, ended = 0;
  for (const pol of ['idle', 'spender', 'grinder']) for (const bg of ['rich', 'middle', 'poor']) for (let seed = 1; seed <= 100; seed++) {
    const st = L.generateOpening(seed, { bg });
    for (let m = 0; m < 60; m++) { L.tick(st, P[pol](st)); months++; if (L.problems(st).length) bad++; }
    lives++; if (st.record.arrangements) collapsed++; if (st.status !== 'active' || st.month !== 60) ended++;
  }
  eq([ended, bad], [0, 0], `A ${lives} lives × 60 months (${collapsed} of them collapsed at least once): every life reaches month 60, every month healthy`);
  ok(collapsed > 300 && months === lives * 60, 'A the check covered many collapses');
}

/* ------------------------------------------------------------------ B. ledger invariants with every system on */
{
  const SOURCES = /^(I:|L:|Q:)/; let months = 0, entries = 0, storyEntries = 0, arrEntries = 0; const bad = [];
  // a story hook that uses every helper, driven by its own draws only
  const hook = (st, ctx) => {
    if (ctx.rng.card < 0.25) ctx.pay('ev-' + ctx.month, 'עזרה לחבר', 20000 + Math.floor(ctx.rng.extra('amt') * 30) * 1000);
    if (ctx.rng.followUp < 0.2) ctx.receive('back-' + ctx.month, 'החבר החזיר', 15000);
    if (ctx.rng.card > 0.8) { if (ctx.spendBlocks(1, 'עזרה בזמן')) ctx.addEnergy(-1, 'עזרה בזמן'); }
    if (ctx.rng.followUp > 0.9) ctx.addEnergy(1, 'ערב טוב');
  };
  for (const [seed, bg, pol] of [[1, 'poor', 'spender'], [2, 'poor', 'grinder'], [3, 'middle', 'spender'], [4, 'middle', 'parttime'], [5, 'rich', 'grinder'], [6, 'rich', 'idle'], [21, 'poor', 'idle'], [22, 'middle', 'steady'], [23, 'poor', 'spender'], [24, 'middle', 'idle'], [25, 'poor', 'parttime'], [26, 'middle', 'grinder']]) {
    const st = L.generateOpening(seed, { bg }); let prev = clone(st); const keys = new Set(['m0:opening']);
    for (let i = 0; i < 60; i++) {
      L.tick(st, P[pol](st), { story: hook }); months++;
      const es = LG.entriesOf(st, st.month); entries += es.length; let cash = 0, salary = 0, support = 0, inc = 0, exp = 0;
      for (const e of es) {
        if (e.lines.reduce((s, l) => s + l[1], 0) !== 0) bad.push('unbalanced ' + e.key);
        if (keys.has(e.key)) bad.push('repeated key ' + e.key); keys.add(e.key);
        if (!e.key.startsWith('m' + st.month + ':')) bad.push('key month ' + e.key);
        const c = e.lines.filter((l) => l[0] === 'A:cash').reduce((s, l) => s + l[1], 0); cash += c;
        if (c > 0) { const cr = e.lines.filter((l) => l[1] < 0); if (!cr.length || !cr.every((l) => SOURCES.test(l[0]))) bad.push('cash from nowhere ' + e.key); if (-cr.reduce((s, l) => s + l[1], 0) < c) bad.push('cash exceeds its source ' + e.key); }
        if (e.kind === 'salary') salary++; if (e.kind === 'support') support++; if (e.kind === 'story') storyEntries++; if (e.kind.startsWith('arrangement')) arrEntries++;
        for (const [a, v] of e.lines) { if (a.startsWith('I:')) inc -= v; if (a.startsWith('X:')) exp += v; if (!Number.isSafeInteger(v)) bad.push('non-integer ' + e.key); }
      }
      if (st.household.cash - prev.household.cash !== cash) bad.push(`cash change ≠ ledger, seed ${seed} m${st.month}`);
      if (salary > 1 || support > 1) bad.push(`double income, seed ${seed} m${st.month}`);
      if (L.netWorth(st) - L.netWorth(prev) !== inc - exp) bad.push(`net worth change ≠ income − expenses, seed ${seed} m${st.month}`);
      if (LG.trialBalance(st) !== 0) bad.push('trial balance');
      const p = L.problems(st); if (p.length) bad.push('problems ' + p.join(',') + ` seed ${seed} m${st.month}`);
      prev = clone(st);
    }
    if (L.netWorth(st) !== -LG.balance(st, 'Q:opening') + -LG.sumPrefix(st, 'I:') - LG.sumPrefix(st, 'X:')) bad.push('net worth ≠ opening equity + income − expenses, seed ' + seed);
    if (L.netWorth(st) !== st.household.cash - L.loansBalance(st) - st.overdraft.balance - st.arrears.balance - (st.arrangement ? st.arrangement.balance : 0)) bad.push('net worth parts, seed ' + seed);
  }
  eq(bad.slice(0, 5), [], `B ${months} months / ${entries} entries with time, part-time, extra shifts, arrangements and a story hook: every entry balances, cash only from income / debt / opening equity, one salary a month at most, net worth change = income − expenses`);
  ok(storyEntries > 100 && arrEntries > 50, `B the check saw ${storyEntries} story entries and ${arrEntries} arrangement entries`);
}

/* ------------------------------------------------------------------ C. migration: real schema-1 saves */
{
  const f = readFixture();
  eq([L.SCHEMA, f.saves.length, typeof L.MIGRATIONS[1], typeof L.MIGRATIONS[2]], [L.SCHEMA, 8, 'function', 'function'], 'C the current schema, migrations from 1 and from 2, eight schema-1 save texts in the fixture');
  for (const s of f.saves) {
    const raw = JSON.parse(s.text); const r = ST.parse(s.text);
    ok(raw.schema === 1 && raw.state.schema === 1 && r.ok && r.migrated && r.from === 1, `C "${s.name}" (schema 1, month ${raw.state.month}) loads through the migration`);
    if (!r.ok) continue; const st = r.state;
    eq([st.schema, st.rules, L.problems(st), st.rng.story, st.time, st.arrangement, st.record, st.story, st.people, st.work.partMonths],
      [L.SCHEMA, 1, [], R.streamSeed(st.seed, 'story'), { energy: 7, plan: { extra: 0, study: 0, side: 0, people: 0 }, last: null }, null, { arrangements: 0, lastEnd: null }, { seen: {}, pending: [], cooldown: {}, current: null, flags: {} }, {}, 0],
      `C "${s.name}": schema ${L.SCHEMA}, rules kept at 1, healthy, defaults filled, the story stream created from the seed`);
    ok(JSON.stringify(L.toSchema1(st)) === JSON.stringify(raw.state), `C "${s.name}": nothing of the old save was lost or changed (the schema-1 view of the migrated state is the original, byte for byte)`);
  }
  // through storage: load, play, save — the old text becomes the backup (rollback stays possible)
  const s = f.saves.find((x) => x.name === 'steady-middle-m7'), store = mem(); store.setItem('rr2-life:a', s.text);
  const ld = ST.load(store, 'a');
  ok(ld.ok && ld.source === 'main' && ld.migrated && store.getItem('rr2-life:a') === s.text, 'C storage.load() migrates in memory and leaves the stored text untouched');
  const st = ld.state; L.tick(st, P.steady(st));
  ok(ST.save(store, 'a', st).ok && JSON.parse(store.getItem('rr2-life:a')).schema === L.SCHEMA && store.getItem('rr2-life:bak:a') === s.text, 'C the first save writes the current schema and keeps the schema-1 text as the backup');
  const back = ST.load(store, 'a'); ok(back.ok && !back.migrated && JSON.stringify(back.state) === JSON.stringify(st), 'C and loads back exactly');
  store.setItem('rr2-life:a', '{broken'); const rb = ST.load(store, 'a');
  ok(rb.ok && rb.source === 'backup' && rb.state.month === 7 && rb.state.schema === L.SCHEMA, 'C if the new save breaks, the schema-1 backup is still loadable');
  // a collapsed schema-1 life: stays as it was, until the player accepts the new rules
  const dead = ST.parse(f.saves.find((x) => x.name === 'chaos-poor-m18').text).state; const snap = JSON.stringify(dead);
  ok(dead.status === 'bankrupt' && JSON.stringify(L.tick(dead, {})) === snap, 'C a schema-1 life that had ended is not changed by loading it');
  const up = L.upgradeRules(dead);
  eq([up, dead.status, dead.endedMonth, dead.rules, !!dead.arrangement, dead.loans.length, dead.arrears.balance, L.problems(dead)], [{ ok: true, from: 1, revived: true }, 'active', null, L.ECON.rules, true, 0, 0, []], 'C upgradeRules(): the collapse becomes a debt arrangement and the life is active again');
  const m0 = dead.month; for (let i = 0; i < 24; i++) L.tick(dead, P.steady(dead));
  ok(dead.month === m0 + 24 && dead.status === 'active' && !L.problems(dead).length && dead.time.last && dead.time.last.m === dead.month, 'C …and goes on for 24 more months, healthy, with the time system running');
  eq(L.upgradeRules(dead).reason, 'current', 'C upgrading twice does nothing');
  // an active schema-1 life accepting the new rules
  const act = ST.parse(f.saves.find((x) => x.name === 'spender-middle-m13').text).state; const g0 = act.job.gross;
  eq([L.upgradeRules(act).revived, act.job.hours, act.job.base, act.rules, L.problems(act)], [false, 'full', g0, L.ECON.rules, []], 'C an active life: the job becomes a full-time position at the same pay');
  for (let i = 0; i < 30; i++) L.tick(act, P.grinder(act));
  ok(!L.problems(act).length && act.time.last.m === act.month && act.status === 'active', 'C and plays on under the new rules');
  // newer than this code
  const nw = clone(act); nw.schema = L.SCHEMA + 1; eq(ST.parse(ST.serialize(nw)).reason, 'newer', 'C a save of a newer schema is refused as newer');
  // a schema-1 state straight from the old generator shape: migrate() directly
  const mg = L.migrate(JSON.parse(f.saves[0].text).state);
  eq([mg.ok, mg.from, mg.steps, mg.state.schema], [true, 1, L.SCHEMA - 1, L.SCHEMA], 'C migrate(): 1 → 2 → current, one step per schema');
}

/* ------------------------------------------------------------------ D. the story hook (docs/life-sim/CONTRACT-story.md) */
{
  const base = () => { const st = L.generateOpening(77, { bg: 'middle', tpl: 'm1' }); for (let i = 0; i < 6; i++) L.tick(st, P.steady(st)); return st; };
  // called once, at step 3b
  const st = base(); let calls = 0, seen = null;
  L.tick(st, { ...P.steady(st), event: { id: 'friend_asks_loan', choice: 'lend' } }, { story: (s, ctx) => {
    calls++; const kinds = LG.entriesOf(s, s.month).map((e) => e.kind);
    seen = { same: s === st, month: ctx.month, kinds, answer: ctx.answer, keys: Object.keys(ctx).sort(), card: ctx.rng.card, fu: ctx.rng.followUp, energy: ctx.energy, low: ctx.low, plan: ctx.plan, free: ctx.freeBlocks(), pos: s.rng.story };
  } });
  eq([calls, seen.same, seen.month], [1, true, st.month], 'D called exactly once per tick, with the state itself and this month\'s number');
  ok(seen.kinds.includes('salary') && !seen.kinds.includes('housing') && !seen.kinds.includes('living') && LG.entriesOf(st, st.month).some((e) => e.kind === 'housing'), 'D position 3b: this month\'s salary is already posted, the bills are not yet');
  eq(seen.keys, ['addEnergy', 'answer', 'asset', 'branch', 'cm', 'contract', 'day', 'energy', 'fam', 'fr', 'freeBlocks', 'fx', 'home', 'lg', 'licence', 'low', 'month', 'note', 'partner', 'pay', 'plan', 'ql', 'receive', 'recession', 'rm', 'rng', 'sc', 'spendBlocks', 'staff', 'supply', 'vo', 'xport'], 'D ctx has exactly the documented members (v1.2 added asset and day, v1.3 contract, v1.4 partner and staff, v1.5 branch, v1.6 home, v1.7 xport, v1.8 fam, v1.9 supply, v1.10 recession, v1.11 licence, v1.12 fx, v1.13 fr, v1.14 sc, v1.15 cm, v1.16 vo, v1.17 ql, v1.19 rm, v1.21 lg)');
  eq([seen.answer, seen.energy, seen.low, seen.plan.work, seen.plan.people, seen.plan.total, seen.free], [{ id: 'friend_asks_loan', choice: 'lend' }, st.time.last.energy.before, false, 5, 1, 8, 2], 'D ctx.answer is choice.event untouched; ctx.energy / plan / freeBlocks() describe this month');
  ok(seen.card >= 0 && seen.card < 1 && seen.fu >= 0 && seen.fu < 1 && seen.card !== seen.fu, 'D ctx.rng.card and ctx.rng.followUp are numbers in [0,1)');
  eq(L.tick(base(), {}, { story: (s, ctx) => { seen = ctx.answer; } }) && seen, null, 'D no choice.event → ctx.answer is null');
  // the two draws are made by the tick, hook or no hook, card or no card
  const a = base(), b = base(), c = base(); const draws = []; let viaHook = [];
  for (let i = 0; i < 24; i++) {
    const probe = { seed: a.seed, rng: { story: a.rng.story } }; draws.push([R.next(probe, 'story'), R.next(probe, 'story')]);
    L.tick(a, P.steady(a));
    L.tick(b, P.steady(b), { story: (s, ctx) => { viaHook.push([ctx.rng.card, ctx.rng.followUp]); ctx.rng.extra('x'); ctx.rng.extra('y'); if (ctx.rng.card < 0.5) ctx.pay('p' + ctx.month, 'הוצאה', 30000); } });
    L.tick(c, P.steady(c), { story: () => {} });
  }
  eq(viaHook, draws, 'D the hook receives exactly the two numbers of the story stream for that month');
  eq([a.rng, c.rng], [b.rng, b.rng], 'D every random stream — macro, job, shock, story — is at the same position with no hook, an empty hook, and a hook that spends money');
  ok(JSON.stringify(a) === JSON.stringify(c) && JSON.stringify(a) !== JSON.stringify(b), 'D an empty hook changes nothing; a hook that pays does change the life (and only through the ledger)');
  const start = base(); const expectPos = (() => { const p = { seed: start.seed, rng: { story: R.streamSeed(start.seed, 'story') } }; for (let i = 0; i < 2 * a.month; i++) R.next(p, 'story'); return p.rng.story; })();
  eq(a.rng.story, expectPos, 'D the story stream has moved exactly 2 draws per month lived');
  // extra(tag): deterministic, per month, moves nothing
  const x = base(); let e1 = null, e2 = null;
  L.tick(x, {}, { story: (s, ctx) => { const before = JSON.stringify(s.rng); e1 = [ctx.rng.extra('delay'), ctx.rng.extra('delay'), ctx.rng.extra('other'), JSON.stringify(s.rng) === before]; } });
  L.tick(x, {}, { story: (s, ctx) => { e2 = ctx.rng.extra('delay'); } });
  ok(e1[0] === e1[1] && e1[0] !== e1[2] && e1[3] && e1[0] !== e2 && e1[0] >= 0 && e1[0] < 1, 'D ctx.rng.extra(tag): same tag → same number in the month, another tag or month → another number, no stream moves');
  // money helpers
  const m = base(); const cash0 = m.household.cash; let res = null, errs = [];
  L.tick(m, {}, { story: (s, ctx) => {
    const c1 = s.household.cash; const p = ctx.pay('lend', 'הלוואה לחבר', 200000); const r = ctx.receive('gift', 'מתנה מסבתא', 50000, 'I:story:gift');
    res = { p, r, d: s.household.cash - c1 };
    const t = (f) => { try { f(); errs.push(false); } catch (e) { errs.push(true); } };
    t(() => ctx.pay('lend', 'שוב', 100)); t(() => ctx.pay('a', 'x', 0)); t(() => ctx.pay('b', 'x', 10.5)); t(() => ctx.pay('c', 'x', -5)); t(() => ctx.receive('d', 'x', 100, 'I:salary'));
    t(() => ctx.pay('e', 'x', 100, 'L:loan:1')); t(() => ctx.pay('Bad Tag', 'x', 100)); t(() => ctx.receive('f', 'x', NaN));
    ctx.note('story-test', 'hello');
  } });
  eq([res.p, res.r, res.d], [{ paid: 200000, unpaid: 0 }, 50000, -150000], 'D pay() and receive() move the cash');
  const se = LG.entriesOf(m, m.month).filter((e) => e.kind === 'story');
  eq(se.map((e) => [e.key, e.memo, e.lines]), [[`m${m.month}:story:lend`, 'הלוואה לחבר', [['X:story', 200000], ['A:cash', -200000]]], [`m${m.month}:story:gift`, 'מתנה מסבתא', [['A:cash', 50000], ['I:story:gift', -50000]]]], 'D the ledger entries: key m<month>:story:<tag>, kind story, the Hebrew memo, the accounts');
  eq(errs, [true, true, true, true, true, true, true, true], 'D a repeated tag, a zero / fractional / negative / NaN amount, an account outside X:story / I:story, a bad tag: each throws');
  ok(m.log.some((l) => l.t === 'story-test' && l.d === 'hello' && l.m === m.month) && !L.problems(m).length, 'D note() writes to the log; state healthy after the refusals');
  // paying more than there is behaves like any bill
  const poor = L.generateOpening(4, { bg: 'poor', tpl: 'p2' }); let pr = null;
  L.tick(poor, {}, { story: (s, ctx) => { pr = ctx.pay('big', 'חתונה', s.household.cash + 500000); } });
  ok(pr.unpaid > 0 && pr.paid + pr.unpaid === pr.paid + pr.unpaid && poor.arrears.balance >= pr.unpaid && !L.problems(poor).length, 'D a story expense beyond cash and overdraft becomes an unpaid bill, like any other bill');
  // step() passes the hook; an ended rules-1 life never calls it; a rules-1 life gets a loose time plan
  let n = 0; const s0 = base(); const s1 = L.step(s0, {}, { story: () => { n++; } }); eq([n, s1.month, s0.month], [1, s0.month + 1, s0.month], 'D step() calls the hook on the copy');
  const dead = L.legacy1.prep(L.generateOpening(4, { bg: 'poor', tpl: 'p2' })); for (let i = 0; i < 40; i++) L.tick(dead, {}); n = 0; L.tick(dead, {}, { story: () => { n++; } });
  eq([dead.status, n], ['bankrupt', 0], 'D a life that has ended (rules 1) does not call the hook');
  const old = L.legacy1.prep(L.generateOpening(9, { bg: 'middle', tpl: 'm1' })); let lo = null;
  L.tick(old, {}, { story: (s, ctx) => { lo = [ctx.freeBlocks(), ctx.spendBlocks(3), ctx.freeBlocks(), ctx.spendBlocks(6), ctx.addEnergy(-1, 'x'), ctx.plan.free] ; } });
  eq(lo, [8, true, 5, false, 0, 8], 'D on rules 1 the hook still works: 8 loose blocks, no energy');
  // 36 months of a hook-driven life stay healthy; not installing a hook is the same as an empty one
  const h = L.generateOpening(123); let okH = true;
  for (let i = 0; i < 36; i++) { L.tick(h, P.steady(h), { story: (s, ctx) => { if (ctx.rng.card < 0.3 && ctx.spendBlocks(1, 'ev')) ctx.addEnergy(1, 'ev'); if (ctx.rng.followUp < 0.3) ctx.pay('x' + ctx.month, 'אירוע', 10000 + Math.floor(ctx.rng.extra('a') * 400) * 100); } }); if (L.problems(h).length) okH = false; }
  ok(okH && h.month === 36, 'D a life with an active hook is healthy every month for 36 months');
  throws(() => L.tick(base(), {}, { story: () => { throw new Error('boom'); } }), 'D an exception in the hook is not swallowed');
  const safe = base(), snap = JSON.stringify(safe); try { L.step(safe, {}, { story: () => { throw new Error('boom'); } }); } catch (e) { /* expected */ }
  ok(JSON.stringify(safe) === snap, 'D …and with step() the committed state is untouched');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
