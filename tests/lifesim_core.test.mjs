// מסלול חיים — simulation core tests (schema 3; the month-mode core — board, clock and scenes have their own suites). Run: node tests/lifesim_core.test.mjs
// Pure Node, no browser, no network. Sections: A money / rng · B opening · C determinism · D ledger · E loans · F saves ·
// G advisor quota · H chapters (80 % rule) · I many seeds (500 seeds × 3 backgrounds × 2 policies × 36 months).
import * as L from '../js/lifesim/index.js';
import { runBatch, table, templateTable } from '../tools/lifesim-sim.mjs';
import { TEMPLATES, BACKGROUNDS, DREAMS, PERSONA, EDUCATION } from '../js/lifesim/content/openings.js';
import { readFileSync, readdirSync } from 'node:fs';

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL ' + msg); } };
const eq = (a, b, msg) => { const x = JSON.stringify(a), y = JSON.stringify(b); ok(x === y, msg + (x === y ? '' : `\n     got      ${x.slice(0, 400)}\n     expected ${y.slice(0, 400)}`)); };
const throws = (f, msg) => { let t = false; try { f(); } catch (e) { t = true; } ok(t, msg); };
const { money: M, ledger: LG, rng: R, advisor: A, storage: ST } = L;
const S = M.S;
const clone = (x) => JSON.parse(JSON.stringify(x));
const play = (st, months, pol) => { for (let i = 0; i < months && st.status === 'active'; i++) L.tick(st, typeof pol === 'function' ? pol(st) : pol); return st; };
const worker = (st) => (!st.job ? { apply: 'service', lifestyle: 'frugal' } : { lifestyle: 'frugal' });

/* ------------------------------------------------------------------ A. money and rng */
{
  eq([M.mulDiv(100, 1, 3), M.mulDiv(200, 1, 3), M.mulDiv(-200, 1, 3), M.mulDiv(1, 1, 2)], [33, 67, -67, 1], 'A mulDiv rounds half up, symmetric for negatives');
  eq(M.mulDiv(90071992547409, 999999, 1000000), 90071902475416, 'A mulDiv is exact where a*n would overflow 2^53');
  eq([M.pctBp(S(7200), 700), M.monthInterest(S(10000), 600), M.indexed(S(100), 1025000)], [50400, 5000, 10250], 'A pctBp / monthInterest / indexed');
  throws(() => M.mulDiv(1.5, 1, 2), 'A mulDiv refuses a non-integer');
  for (const [tot, w] of [[100, [1, 1, 1]], [1, [3, 3, 3]], [999999, [5, 0, 2, 9]], [7, [1]]]) { const p = M.allocate(tot, w); ok(p.reduce((s, x) => s + x, 0) === tot && p.every(Number.isInteger), 'A allocate adds up exactly: ' + tot); }
  // an annuity plan clears the debt, the last payment is not larger than the level payment, and interest + principal = what was paid
  for (const [P, bp, n] of [[S(10000), 950, 24], [S(15000), 1100, 36], [S(1000), 150, 6], [S(60000), 600, 60], [S(5000), 0, 12]]) {
    const pay = M.annuity(P, bp, n); let bal = P, paid = 0, int = 0, k = 0, lastPay = 0;
    while (bal > 0 && k < n + 2) { const i = M.monthInterest(bal, bp); const due = Math.min(pay, bal + i); bal -= due - i; paid += due; int += i; lastPay = due; k++; }
    ok(bal === 0 && k <= n && lastPay <= pay && paid === P + int, `A annuity ${P}@${bp}bp/${n}: cleared in ${k} payments, paid = principal + interest`);
  }
  eq([M.fmt(123456), M.fmt(-123456), M.fmt(123456, { agorot: true })], ['₪1,235', '−₪1,235', '₪1,234.56'], 'A fmt');
  const a = { seed: 7, rng: R.makeStreams(7) }, b = { seed: 7, rng: R.makeStreams(7) }, c = { seed: 8, rng: R.makeStreams(8) };
  const seq = (s, n) => Array.from({ length: 5 }, () => R.next(s, n));
  eq(seq(a, 'macro'), seq(b, 'macro'), 'A a stream repeats for the same seed');
  ok(JSON.stringify(seq(a, 'job')) !== JSON.stringify(seq(c, 'job')), 'A another seed gives another stream');
  ok(new Set(Object.values(R.makeStreams(12345))).size === R.STREAMS.length, 'A the streams of one seed start from different states');
  eq(R.streamSeed(99, 'macro'), R.makeStreams(99, ['x', 'macro'])['macro'], 'A a stream seed depends on its name, not its position');
  throws(() => R.next(a, 'nope'), 'A an unknown stream throws (no silent Math.random fallback)');
  let lo = 9, hi = -9; for (let i = 0; i < 2000; i++) { const v = R.int(a, 'macro', -3, 3); lo = Math.min(lo, v); hi = Math.max(hi, v); } eq([lo, hi], [-3, 3], 'A int covers its range inclusive');
}

/* ------------------------------------------------------------------ B. the age-18 opening */
{
  for (const b of BACKGROUNDS) ok(L.templatesOf(b.id).length >= 3, 'B ≥ 3 templates for ' + b.id);
  ok(TEMPLATES.length >= 9 && new Set(TEMPLATES.map((t) => t.id)).size === TEMPLATES.length, 'B 9+ templates, unique ids');
  const N = 3000, seen = {}, bgCount = {}, cashByTpl = {}, traitBy = {}, dreamBy = {}, eduBy = {};
  let healthy = 0, age18 = 0;
  for (let s = 1; s <= N; s++) {
    const st = L.generateOpening(s); const p = st.person;
    seen[p.tpl] = (seen[p.tpl] || 0) + 1; bgCount[p.bg] = (bgCount[p.bg] || 0) + 1;
    (cashByTpl[p.tpl] ||= new Set()).add(st.household.cash);
    for (const k in PERSONA) { const t = ((traitBy[p.bg] ||= {})[k] ||= [0, 0, 0]); t[p.traits[k]]++; }
    ((dreamBy[p.bg] ||= {})[p.dream] ||= 0); dreamBy[p.bg][p.dream]++;
    ((eduBy[p.bg] ||= {})[p.edu] ||= 0); eduBy[p.bg][p.edu]++;
    if (!L.problems(st).length) healthy++;
    if (L.ageYears(st) === 18 && st.month === 0) age18++;
  }
  eq([healthy, age18], [N, N], 'B every opening is a healthy state at age 18, month 0');
  eq(Object.keys(seen).sort(), TEMPLATES.map((t) => t.id).sort(), 'B every template is reached by the roll');
  ok(TEMPLATES.every((t) => cashByTpl[t.id].size >= 5), 'B cash varies inside every template (≥ 5 distinct amounts)');
  // independence: personality, dream and education do not follow the background (share of every value within 6 points between backgrounds)
  const spread = (by, keys) => { let worst = 0; for (const k of keys) { const sh = Object.keys(by).map((bg) => (by[bg][k] || 0) / bgCount[bg]); worst = Math.max(worst, Math.max(...sh) - Math.min(...sh)); } return worst; };
  for (const k in PERSONA) { const by = {}; for (const bg in traitBy) by[bg] = traitBy[bg][k]; ok(spread(by, [0, 1, 2]) < 0.06, 'B trait "' + k + '" has the same distribution in every background'); }
  ok(spread(dreamBy, DREAMS.map((d) => d.id)) < 0.06, 'B the dream has the same distribution in every background');
  ok(spread(eduBy, EDUCATION.map((d) => d.id)) < 0.06, 'B education has the same distribution in every background');
  // choosing a background by hand changes the circumstances only
  let same = 0, differs = 0;
  for (let s = 1; s <= 300; s++) {
    const v = ['rich', 'middle', 'poor'].map((bg) => L.generateOpening(s, { bg }));
    const core = (st) => [st.person.edu, st.person.traits, st.person.dream, st.person.bgRolled, st.person.connections.filter((c) => ['teacher', 'friend_biz', 'cousin_trade'].includes(c))];
    if (JSON.stringify(core(v[0])) === JSON.stringify(core(v[1])) && JSON.stringify(core(v[1])) === JSON.stringify(core(v[2]))) same++;
    if (v[0].household.cash !== v[2].household.cash) differs++;
    if (s <= 20) ok(v.every((st, i) => st.person.bg === ['rich', 'middle', 'poor'][i] && st.person.chosen.bg === (st.person.bgRolled !== st.person.bg)), 'B a chosen background is used and recorded as chosen, seed ' + s);
  }
  eq(same, 300, 'B forcing the background never changes education, traits, dream or the rolled connection of a seed');
  ok(differs >= 295, 'B …and does change the money (' + differs + '/300)');
  eq(L.generateOpening(5, { tpl: 'p3' }).person.tpl === 'p3', L.generateOpening(5).person.bg === 'poor', 'B a template outside the background is ignored');
  const p3 = L.generateOpening(11, { bg: 'poor', tpl: 'p3' });
  ok(p3.loans.length === 1 && p3.loans[0].balance === -LG.balance(p3, 'L:loan:1') && L.netWorth(p3) === p3.household.cash - p3.loans[0].balance && p3.person.skills.practical >= 2, 'B p3 opens with its loan on the books and its trade skill');
  eq(LG.balance(p3, 'Q:opening'), -(p3.household.cash - p3.loans[0].balance), 'B opening equity = cash − debt');
}

/* ------------------------------------------------------------------ C. determinism */
{
  for (const seed of [1, 77, 4242, 987654321]) for (const pol of ['steady', 'spender']) {
    const a = play(L.generateOpening(seed), 60, L.POLICIES[pol]), b = play(L.generateOpening(seed), 60, L.POLICIES[pol]);
    ok(JSON.stringify(a) === JSON.stringify(b), `C same seed + same choices → byte-identical state after 60 months (${seed}, ${pol})`);
  }
  ok(JSON.stringify(play(L.generateOpening(1), 24, L.POLICIES.steady)) !== JSON.stringify(play(L.generateOpening(2), 24, L.POLICIES.steady)), 'C another seed → another life');
  // the economy of a seed does not depend on what the player does
  for (const seed of [3, 50, 600]) {
    const path = (pol) => { const st = L.generateOpening(seed, { bg: 'rich', tpl: 'r1' }); const out = []; for (let i = 0; i < 48 && st.status === 'active'; i++) { L.tick(st, L.POLICIES[pol](st)); out.push([st.macro.regime, st.macro.inflBp, st.macro.primeBp, st.macro.unempBp, st.macro.cpiPpm, st.shock.count, st.rng.macro, st.rng.shock, st.rng.job]); } return out; };
    const a = path('steady'), b = path('spender'), c = path('idle');
    const n = Math.min(a.length, b.length, c.length), cut = (x) => JSON.stringify(x.slice(0, n));   // a game that collapsed stops; compare the months all three lived
    ok(n >= 24 && cut(a) === cut(b) && cut(b) === cut(c), `C macro path, shock months and stream positions are identical for three different players, seed ${seed} (${n} months)`);
  }
  // no hidden inputs: no Math.random, no clock, no time zone
  const ref = JSON.stringify(play(L.generateOpening(31337), 36, L.POLICIES.steady));
  const mr = Math.random, D = globalThis.Date, tz = process.env.TZ;
  let used = 0; Math.random = () => { used++; return 0.5; };
  globalThis.Date = class { constructor() { used++; } static now() { used++; return 0; } };
  process.env.TZ = 'Pacific/Kiritimati';
  let again; try { again = JSON.stringify(play(L.generateOpening(31337), 36, L.POLICIES.steady)); } finally { Math.random = mr; globalThis.Date = D; if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz; }
  ok(again === ref && used === 0, 'C the core never calls Math.random or Date, and a changed time zone changes nothing');
  // step() works on a copy
  const st0 = L.generateOpening(9); const before = JSON.stringify(st0); const st1 = L.step(st0, worker(st0));
  ok(JSON.stringify(st0) === before && st1.month === 1, 'C step() leaves the given state untouched');
  const dead = play(L.legacy1.prep(L.generateOpening(4, { bg: 'poor', tpl: 'p2' })), 40, L.POLICIES.idle); const snap = JSON.stringify(dead);
  ok(dead.status === 'bankrupt' && JSON.stringify(L.tick(dead, {})) === snap, 'C an ended game (a life on rules 1) does not move');
  const alive = play(L.generateOpening(4, { bg: 'poor', tpl: 'p2' }), 40, L.POLICIES.idle);
  ok(alive.status === 'active' && alive.month === 40 && alive.record.arrangements >= 1 && !L.problems(alive).length, 'C on the current rules a collapse does not end the life: 40 months lived, a debt arrangement instead');
  // the simulation imports nothing outside js/lifesim (no DOM, no renderer, no pinned engine file)
  const walk = (d) => readdirSync(new URL('../js/lifesim/' + d, import.meta.url), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (['ui', 'view3d', 'services'].includes(d + e.name) ? [] : walk(d + e.name + '/')) : e.name.endsWith('.js') ? [d + e.name] : []));
  const files = walk('').filter((f) => f !== 'globe/globe3d.js');   // every folder of the core (sim/, content/, globe/model + decisions and below); ui/, view3d/, services/ and the one three.js file of the globe (globe/globe3d.js) are other layers
  let outside = [], dom = [];
  for (const f of files) {
    const src = readFileSync(new URL('../js/lifesim/' + f, import.meta.url), 'utf8');
    const root = new URL('../js/lifesim/', import.meta.url).href;
    for (const m of src.matchAll(/from\s+'([^']+)'/g)) if (!/^\.\.?\//.test(m[1]) || !new URL(m[1], new URL('../js/lifesim/' + f, import.meta.url)).href.startsWith(root)) outside.push(f + ' → ' + m[1]);   // relative, and still inside js/lifesim once resolved
    if (/\b(document|window|localStorage|requestAnimationFrame|performance|THREE)\b/.test(src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''))) dom.push(f);
  }
  eq([outside, dom], [[], []], 'C js/lifesim imports only its own files and touches no browser global (' + files.length + ' files)');
}

/* ------------------------------------------------------------------ D. the ledger */
{
  const SOURCES = /^(I:|L:|Q:)/;
  let months = 0, entries = 0, bad = [];
  for (const [seed, bg, pol] of [[1, 'poor', 'spender'], [2, 'poor', 'steady'], [3, 'middle', 'spender'], [4, 'middle', 'steady'], [5, 'rich', 'spender'], [6, 'rich', 'idle'], [21, 'poor', 'idle'], [22, 'middle', 'steady'], [23, 'poor', 'spender'], [24, 'middle', 'spender']]) {
    const st = L.generateOpening(seed, { bg }); let prev = clone(st); const keys = new Set(['m0:opening']);
    for (let i = 0; i < 48 && st.status === 'active'; i++) {
      L.tick(st, L.POLICIES[pol](st)); months++;
      const es = LG.entriesOf(st, st.month); entries += es.length;
      let cash = 0, salary = 0, support = 0, inc = 0, exp = 0;
      for (const e of es) {
        const sum = e.lines.reduce((s, l) => s + l[1], 0); if (sum !== 0) bad.push('unbalanced ' + e.key);
        if (keys.has(e.key)) bad.push('repeated key ' + e.key); keys.add(e.key);
        if (!e.key.startsWith('m' + st.month + ':')) bad.push('key month ' + e.key);
        const c = e.lines.filter((l) => l[0] === 'A:cash').reduce((s, l) => s + l[1], 0); cash += c;
        if (c > 0) { const credits = e.lines.filter((l) => l[1] < 0); if (!credits.length || !credits.every((l) => SOURCES.test(l[0]))) bad.push('cash from nowhere ' + e.key); if (-credits.reduce((s, l) => s + l[1], 0) < c) bad.push('cash exceeds its source ' + e.key); }
        if (e.kind === 'salary') salary++; if (e.kind === 'support') support++;
        for (const [a, v] of e.lines) { if (a.startsWith('I:')) inc -= v; if (a.startsWith('X:')) exp += v; if (!Number.isSafeInteger(v)) bad.push('non-integer ' + e.key); }
      }
      if (st.household.cash - prev.household.cash !== cash) bad.push(`cash change ≠ ledger, seed ${seed} m${st.month}`);
      if (salary > 1 || support > 1) bad.push(`double income, seed ${seed} m${st.month}`);
      if (L.netWorth(st) - L.netWorth(prev) !== inc - exp) bad.push(`net worth change ≠ income − expenses, seed ${seed} m${st.month}`);
      if (LG.trialBalance(st) !== 0) bad.push('trial balance');
      const sm = LG.monthSummary(st, st.month); if (sm.income !== inc || sm.expense !== exp || sm.cash !== cash) bad.push('monthSummary');
      const p = L.problems(st); if (p.length) bad.push('problems ' + p.join(','));
      prev = clone(st);
    }
    // whole life: salary entries = paid months; equity identity
    const allInc = -LG.sumPrefix(st, 'I:'), allExp = LG.sumPrefix(st, 'X:');
    if (L.netWorth(st) !== -LG.balance(st, 'Q:opening') + allInc - allExp) bad.push('net worth ≠ opening equity + income − expenses, seed ' + seed);
    if (-LG.balance(st, 'I:salary') === 0 && st.work.employedMonths > 0) bad.push('worked without salary');
  }
  eq(bad.slice(0, 5), [], `D ${months} months / ${entries} entries: every entry balances, cash only from income / debt / opening equity, one salary and one support per month at most, net worth change = income − expenses`);
  ok(months > 300 && entries > 1500, 'D the check covered real volume');
  // a second posting of the same key is refused and changes nothing
  const st = play(L.generateOpening(8, { bg: 'middle', tpl: 'm1' }), 6, worker); const snap = JSON.stringify(st);
  throws(() => LG.post(st, 'm' + st.month + ':salary', 'salary', 'x', [['A:cash', 100], ['I:salary', -100]]), 'D posting this month\'s salary a second time throws');
  throws(() => LG.post(st, 'm' + (st.month - 1) + ':bonus', 'x', 'x', [['A:cash', 100], ['I:salary', -100]]), 'D posting into a past month throws');
  throws(() => LG.post(st, 'm' + st.month + ':gift', 'x', 'x', [['A:cash', 100]]), 'D an unbalanced entry throws');
  throws(() => LG.post(st, 'm' + st.month + ':half', 'x', 'x', [['A:cash', 0.5], ['I:salary', -0.5]]), 'D a fraction of an agora throws');
  throws(() => LG.post(st, 'm' + st.month + ':acct', 'x', 'x', [['cash', 1], ['I:salary', -1]]), 'D an unknown account family throws');
  ok(JSON.stringify(st) === snap, 'D refused postings leave the state untouched');
  // compaction keeps balances and month totals
  const long = play(L.generateOpening(15, { bg: 'middle' }), 80, L.POLICIES.steady);
  ok(long.ledger.entries.every((e) => e.m > long.month - LG.KEEP_MONTHS) && long.ledger.archive[3] && LG.trialBalance(long) === 0 && !L.problems(long).length, 'D old months are folded into totals; the books still balance');
  let arch = 0; for (const mth in long.ledger.archive) { let s = 0; for (const k in long.ledger.archive[mth]) s += long.ledger.archive[mth][k]; arch += Math.abs(s); } eq(arch, 0, 'D every archived month balances on its own');
  ok(JSON.stringify(long).length < 40000, 'D an 80-month save stays small (' + JSON.stringify(long).length + ' chars)');
}

/* ------------------------------------------------------------------ E. loans: principal vs interest */
{
  // a new bank loan, followed payment by payment to the end
  const st = play(L.generateOpening(40, { bg: 'middle', tpl: 'm1' }), 8, worker);
  ok(st.job && !st.loans.length, 'E setup: employed, no loans');
  const cash0 = st.household.cash, offer = L.loanOffer(st, S(12000), 12);
  ok(offer.ok && offer.rateBp === st.macro.primeBp + 300 && offer.fee === S(120), 'E offer: prime + spread (family guarantor), 1 % fee');
  const before4 = clone(st); before4.rules = 4;
  L.tick(st, { borrow: { amount: S(12000), months: 12 }, lifestyle: 'frugal' });
  const loan = st.loans[0]; const eNew = LG.entriesOf(st, st.month).find((e) => e.kind === 'loan-new');
  eq(eNew.lines, [['A:cash', S(12000) - S(120)], ['X:fees', S(120)], ['L:loan:' + loan.id, -S(12000)]], 'E taking a loan: cash in, fee is the only expense, the whole principal is a liability');
  // rules 5 (the second review, S13): the first instalment is due a month after the loan is paid out — not on the same day
  ok(loan.balance === S(12000) && loan.paidPrincipal === 0 && loan.paidInterest === 0 && !LG.entriesOf(st, st.month).some((e) => e.kind === 'loan-payment'), 'E nothing is paid in the month the loan arrives: the first instalment is next month');
  { const o4 = clone(before4); L.tick(o4, { borrow: { amount: S(12000), months: 12 }, lifestyle: 'frugal' }); ok(o4.loans[0].balance < S(12000) && o4.loans[0].paidPrincipal + o4.loans[0].balance === S(12000), 'E (rules 4: the first payment in the same month, as it was)'); }
  let okSplit = true, sumP = loan.paidPrincipal, sumI = loan.paidInterest, n = 0, lastBal = loan.balance;
  while (st.loans.length && n < 20) {
    const l = st.loans[0]; const balBefore = l.balance; const rate = st.macro.primeBp;
    L.tick(st, { lifestyle: 'frugal' }); n++;
    const e = LG.entriesOf(st, st.month).find((x) => x.kind === 'loan-payment'); if (!e) { okSplit = false; break; }
    const interest = e.lines.find((x) => x[0] === 'X:interest')?.[1] || 0, principal = e.lines.find((x) => x[0].startsWith('L:loan:'))[1];
    const out = -e.lines.filter((x) => x[0] === 'A:cash' || x[0] === 'L:overdraft').reduce((s, x) => s + x[1], 0);
    const lNow = st.loans[0]; const balAfter = lNow ? lNow.balance : 0;
    if (interest !== M.monthInterest(balBefore, st.macro.primeBp + 300) || out !== interest + principal || balBefore - balAfter !== principal || principal <= 0) okSplit = false;
    sumP += principal; sumI += interest; lastBal = balAfter; void rate;
  }
  ok(okSplit, 'E every payment: interest = balance × rate / 12 (an expense), the rest reduces the principal (not an expense), cash out = both');
  eq([st.loans.length, sumP, n], [0, S(12000), 12], 'E the loan closes after 12 payments and the principal repaid equals the principal borrowed');
  eq([LG.balance(st, 'L:loan:' + loan.id), sumI > 0], [0, true], 'E the liability account is back to zero; interest was paid on top');
  // interest is the only loan amount in the expense accounts
  const life = play(L.generateOpening(41, { bg: 'middle', tpl: 'm3' }), 30, worker);
  const closed = life.loans.length === 0;
  ok(closed && LG.sumPrefix(life, 'L:loan:') === 0, 'E m3\'s opening scooter loan (24 months) is fully repaid by month 30');
  // refusals
  const fresh = L.generateOpening(42, { bg: 'poor', tpl: 'p2' });
  eq(L.loanOffer(fresh, S(5000), 12).reason, 'no-income', 'E no job → no loan');
  const hired = play(clone(fresh), 1, { apply: 'service' }); let t = hired; while (!t.job) t = L.tick(t, { apply: 'service' });
  eq(L.loanOffer(t, S(5000), 12).reason, 'tenure', 'E a new job without a guarantor → wait for tenure');
  const tenured = play(t, 4, {});
  eq([L.loanOffer(tenured, S(5000), 24).ok, L.loanOffer(tenured, S(30000), 12).reason, L.loanOffer(tenured, S(200000), 60).reason, L.loanOffer(tenured, S(5000), 3).reason, L.loanOffer(tenured, 500050.5, 12).reason], [true, 'dti', 'too-large', 'months', 'amount'], 'E the bank checks payment-to-income, size, term and whole agorot');
  const snapR = JSON.stringify(tenured.ledger.bal); const r = L.step(tenured, { borrow: { amount: S(200000), months: 60 } });
  ok(r.loans.length === tenured.loans.length && r.log.some((x) => x.t === 'loan-refused'), 'E a refused loan creates no money'); void snapR;
  // a missed payment: nothing leaves the account, interest + late fee join the debt; three in a row end the game
  const poor = L.generateOpening(11, { bg: 'poor', tpl: 'p3' }); const b0 = poor.loans[0].balance; let missed = 0, grewRight = true;
  for (let i = 0; i < 12 && poor.status === 'active'; i++) {
    if (!poor.loans.length) break;
    const before = poor.loans[0].balance, rate = null; L.tick(poor, L.POLICIES.idle(poor)); void rate;
    const e = LG.entriesOf(poor, poor.month).find((x) => x.kind === 'loan-missed');
    if (e) { missed++; const i2 = e.lines.find((x) => x[0] === 'X:interest')[1]; const lineDebt = -e.lines.find((x) => x[0].startsWith('L:loan:'))[1]; if (lineDebt !== i2 + S(60) || (poor.loans[0] && poor.loans[0].balance !== before + i2 + S(60)) || e.lines.some((x) => x[0] === 'A:cash')) grewRight = false; }
  }
  ok(missed === 3 && grewRight && poor.status === 'active' && poor.arrangement && poor.arrangement.total > b0 && !poor.loans.length && !L.problems(poor).length, 'E missed payments: the debt grows by interest + fee, and the third in a row is a collapse — a debt arrangement takes the loan over (state still healthy)');
  // early repayment
  const er = play(L.generateOpening(43, { bg: 'rich', tpl: 'r1' }), 3, worker); L.tick(er, { borrow: { amount: S(20000), months: 36 } });
  const lb = er.loans[0].balance, pb = er.loans[0].payment, cb = er.household.cash; L.tick(er, { repay: { loanId: er.loans[0].id, amount: S(5000) } });
  const ex = LG.entriesOf(er, er.month).find((x) => x.kind === 'loan-extra');
  ok(ex && ex.lines.every((x) => !x[0].startsWith('X:')) && er.loans[0].payment < pb && er.loans[0].balance < lb - S(5000) && cb > 0, 'E early repayment is all principal (no expense) and lowers the monthly payment');
}

/* ------------------------------------------------------------------ F. save → load → continue */
{
  const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => m.delete(k), _m: m }; };
  for (const [seed, pol, cut] of [[101, 'steady', 7], [102, 'spender', 13], [103, 'steady', 30], [104, 'spender', 1]]) {
    const straight = play(L.generateOpening(seed), 48, L.POLICIES[pol]);
    const s = mem(); const half = play(L.generateOpening(seed), cut, L.POLICIES[pol]);
    A.request(half, 'q-' + seed, 'cushion'); A.resolve(half, 'q-' + seed, { x: 1 });
    ok(ST.save(s, 'slot1', half).ok, 'F saved, seed ' + seed);
    const back = ST.load(s, 'slot1');
    ok(back.ok && back.source === 'main' && JSON.stringify(back.state) === JSON.stringify(half), 'F load returns the saved state exactly (rng, ledger, advisor), seed ' + seed);
    const cont = play(back.state, 48 - cut, L.POLICIES[pol]);
    const a = clone(cont); a.advisor = straight.advisor;
    ok(JSON.stringify(a) === JSON.stringify(straight), `F save at month ${cut} → load → continue = the uninterrupted game at month 48, seed ${seed}`);
    eq([cont.advisor.used, cont.advisor.quota === 3 + cont.advisor.granted.length, cont.advisor.granted.length > 0], [1, true, true], 'F the advisor quota (three, plus one for every milestone reached) survives the save');
  }
  // saving every single month changes nothing either
  const s2 = mem(); let live = L.generateOpening(555); for (let i = 0; i < 24; i++) { L.tick(live, L.POLICIES.steady(live)); ST.save(s2, 'a', live); live = ST.load(s2, 'a').state; }
  ok(JSON.stringify(live) === JSON.stringify(play(L.generateOpening(555), 24, L.POLICIES.steady)), 'F save + load after every month for 24 months = the uninterrupted game');
  // recovery: corrupt text → the previous good save, the bad one kept aside; nothing is reset silently
  const s3 = mem(); const g1 = play(L.generateOpening(7), 5, worker); ST.save(s3, 'a', g1); const g2 = play(clone(g1), 1, worker); ST.save(s3, 'a', g2);
  ok(s3._m.has('rr2-life:bak:a') && ST.parse(s3._m.get('rr2-life:bak:a')).state.month === 5, 'F the previous save becomes the backup');
  const good = s3._m.get('rr2-life:a');
  s3._m.set('rr2-life:a', good.slice(0, good.length - 40)); let r = ST.load(s3, 'a');
  ok(r.ok && r.source === 'backup' && r.recoveredFrom === 'corrupt' && r.state.month === 5 && s3._m.has('rr2-life:bad:a'), 'F a truncated save → the backup is offered and the broken text is kept');
  s3._m.set('rr2-life:a', good.replace(/"cash":\d+/, '"cash":99999999')); r = ST.load(s3, 'a');
  ok(r.ok && r.source === 'backup' && r.recoveredFrom === 'checksum', 'F an edited save (cash changed by hand) fails the checksum');
  const forged = clone(g2); forged.household.cash += 100000; const ft = ST.serialize(forged); eq(ST.parse(ft).reason, 'invalid', 'F a forged save with a valid checksum is still refused: the books do not match the cash');
  eq(ST.save(s3, 'a', forged).reason, 'invalid', 'F save() refuses to store an unhealthy state over a good one');
  s3._m.set('rr2-life:a', '{"x":1}'); s3._m.delete('rr2-life:bak:a'); r = ST.load(s3, 'a');
  ok(!r.ok && r.reason === 'not-ours', 'F no readable save and no backup → {ok:false} for the recovery screen (no silent new game)');
  eq(ST.load(mem(), 'a').reason, 'empty', 'F an empty slot says empty');
  // a checksum-valid but malformed save (hand-edited / foreign): never a throw, always 'invalid' → backup used, bad: copy kept
  for (const [name, mut] of [['loans:[null]', (x) => { x.loans = [null]; }], ['contracts:[null]', (x) => { x.contracts = [null]; }], ['goals:{n:null}', (x) => { x.world.goals = { 2: null }; }],
    ['loans:"x"', (x) => { x.loans = 'x'; }], ['household:5', (x) => { x.household = 5; }], ['signals:[null]', (x) => { x.signals = [null]; }], ['loans:[1,"a"]', (x) => { x.loans = [1, 'a']; }]]) {
    const m = clone(g2); mut(m); const mt = ST.serialize(m);
    let pr; try { pr = ST.parse(mt); } catch (e) { pr = { threw: e.message }; }
    eq([pr.ok, pr.reason], [false, 'invalid'], 'F malformed save ' + name + ' → parse says invalid (no throw)');
    const sx = mem(); sx._m.set('rr2-life:bak:a', ST.serialize(g1)); sx._m.set('rr2-life:a', mt); let lr; try { lr = ST.load(sx, 'a'); } catch (e) { lr = { threw: e.message }; }
    ok(lr.ok && lr.source === 'backup' && lr.recoveredFrom === 'invalid' && lr.state.month === 5 && sx._m.get('rr2-life:bad:a') === mt, 'F malformed save ' + name + ' → the good backup is used and the bad copy is kept');
    let pl; try { pl = L.problems(m); } catch (e) { pl = null; } ok(Array.isArray(pl) && pl.length > 0, 'F problems() reports ' + name + ' and does not throw');
  }
  // a newer schema is left exactly as it is
  const s4 = mem(); const nw = clone(g1); nw.schema = L.SCHEMA + 1; const nt = ST.serialize(nw); s4._m.set('rr2-life:a', nt); r = ST.load(s4, 'a');
  ok(!r.ok && r.reason === 'newer' && s4._m.get('rr2-life:a') === nt && !s4._m.has('rr2-life:bad:a'), 'F a save from a newer version is refused and not touched');
  // migration machinery (schema 1 is the first; a test table proves the path)
  const old = clone(g1); old.schema = 0; delete old.shock; delete old.rng.shock;
  const mg = L.migrate(old, { ...L.MIGRATIONS, 0: (x) => ({ ...x, schema: 1, shock: { quiet: 0, count: 0 } }) }, L.SCHEMA);
  ok(mg.ok && mg.from === 0 && mg.steps === L.SCHEMA && mg.state.rng.shock === R.streamSeed(g1.seed, 'shock') && !L.problems(mg.state).length && old.schema === 0, 'F a migration chain 0 → 1 → current fills defaults, re-creates a missing stream from the seed, and leaves the original untouched');
  eq([L.migrate(old, {}, 1).ok, L.migrate({ schema: L.SCHEMA + 1 }, {}, 1).reason, L.migrate(null).reason], [false, 'newer', 'no-schema'], 'F migration failures are reported, never guessed');
  // storage full
  const full = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } };
  eq(ST.save(full, 'a', g1).reason, 'storage', 'F a full / blocked storage is reported (the caller shows "לא נשמר")');
  ok([...s3._m.keys()].every((k) => k.startsWith('rr2-life:')) && ![...s3._m.keys()].some((k) => k.startsWith('rr2-save-')), 'F only rr2-life:* keys are written — never the board game\'s rr2-save-* slots');
}

/* ------------------------------------------------------------------ G. advisor quota */
{
  // the two-step mechanics of the quota, on a life without milestone grants (rules 2); the milestones of rules 3 are in tests/lifesim_review.test.mjs section A
  const st = play(L.generateOpening(60, { rules: 2 }), 4, worker); const v = () => L.view(st);
  eq([st.advisor.quota, A.left(st), L.generateOpening(60).advisor.quota], [3, 3, 3], 'G three questions at the start of a game');
  let r = A.request(st, 'r1', 'loan'); eq([r.ok, r.state, A.left(st)], [true, 'pending', 3], 'G asking reserves nothing yet');
  eq([A.request(st, 'r1', 'loan').state, A.left(st)], ['pending', 3], 'G a double click on the same request is the same request');
  eq(A.request(st, 'r2', 'job').reason, 'busy', 'G a second question while one is open is refused');
  A.fail(st, 'r1'); eq([A.left(st), st.advisor.pending], [3, null], 'G a failure / timeout consumes nothing');
  A.request(st, 'r1', 'loan'); const ans = A.ruleAnswer(st, 'loan', v());
  eq([A.resolve(st, 'r1', ans).consumed, A.left(st)], [1, 2], 'G the answer consumes exactly one');
  eq([A.resolve(st, 'r1', ans).consumed, A.request(st, 'r1', 'loan').state, A.request(st, 'r1', 'loan').consumed, A.left(st)], [0, 'answered', 0, 2], 'G the same request again returns the stored answer and consumes nothing');
  eq(A.resolve(st, 'never-asked', ans).ok, false, 'G resolving something that was not asked is refused');
  for (const id of ['r3', 'r4']) { A.request(st, id, 'cushion'); A.resolve(st, id, A.ruleAnswer(st, 'cushion', v())); }
  eq([A.left(st), A.request(st, 'r5', 'job').reason, st.advisor.used], [0, 'no-quota', 3], 'G no fourth question; the quota never goes below zero');
  eq([A.grant(st, 'chapter1', 1), A.grant(st, 'chapter1', 1), A.left(st)], [true, false, 1], 'G a milestone adds a question once');
  ok(!L.problems(st).length, 'G state healthy');
  const need = ['snapshot', 'upside', 'risk', 'missing', 'options', 'assumptions'];
  for (const topic of ['loan', 'job', 'cushion']) { const a = A.ruleAnswer(st, topic, v()); ok(need.every((k) => a[k]) && a.options.length >= 2 && a.options.length <= 3, 'G answer structure: ' + topic); }
  ok(A.ruleAnswer(st, 'cushion', v()).snapshot.includes(M.fmt(st.household.cash)), 'G the answer quotes the real balance');
  const rngBefore = JSON.stringify(st.rng); A.ruleAnswer(st, 'loan', v()); ok(JSON.stringify(st.rng) === rngBefore, 'G the advisor does not touch the random streams');
}

/* ------------------------------------------------------------------ H. chapters and the 80 % rule */
{
  let allCeil = true; for (let n = 1; n <= 40; n++) if (L.goalsNeeded(n) !== Math.ceil(n * 0.8 - 1e-9)) allCeil = false;
  ok(allCeil, 'H goalsNeeded(n) = ceil(0.8 n) for n = 1…40');
  eq([1, 4, 5, 6, 9, 10, 11, 25].map((n) => L.goalsNeeded(n)), [1, 4, 4, 5, 8, 8, 9, 20], 'H examples: 5 → 4, 6 → 5, 11 → 9, 25 → 20');
  const st = L.generateOpening(70, { bg: 'middle', tpl: 'm1' }); let opened = [], prevDone = 0, monotone = true;
  for (let i = 0; i < 40; i++) { L.tick(st, L.POLICIES.steady(st)); const c = L.chapterStatus(st); if (c.done.length < prevDone) monotone = false; prevDone = c.done.length; if (c.completedMonth != null) opened.push(c.completedMonth); eq(c.done.length + c.missing.length, c.total, 'H counted = done + missing, month ' + st.month); if (i > 3) break; }
  play(st, 36, L.POLICIES.steady); const c = L.chapterStatus(st);
  ok(c.open && c.completedMonth != null && c.need === 5 && c.total === 6 && c.done.includes('own'), 'H the chapter opens when 5 of 6 counted goals are done, the goal of own decisions among them (rules 5; rules ≤ 4: 4 of 5 — lifesim_review T, lifesim_balance E)');
  // since rules 3 a held goal can stop counting (this life loses its cushion in month 2 and has it back in month 3) — tests/lifesim_review.test.mjs section T;
  // on rules ≤ 2 every goal is a milestone and the count never falls
  const old = L.generateOpening(70, { bg: 'middle', tpl: 'm1', rules: 2 }); let pd = 0, mono = true; for (let i = 0; i < 40; i++) { L.tick(old, L.POLICIES.steady(old)); const n = L.chapterStatus(old).done.length; if (n < pd) mono = false; pd = n; }
  // the example of a lost goal is a life on rules 3 (the seed loses its cushion on the first bills day; since rules 5 a new
  // worker's advance arrives on that day and this seed keeps it — so the current-rules life above is no longer the example)
  { const r3 = L.generateOpening(70, { bg: 'middle', tpl: 'm1', rules: 3 }); let p3 = 0; monotone = true; for (let i = 0; i < 5; i++) { L.tick(r3, L.POLICIES.steady(r3)); const n = L.chapterStatus(r3).done.length; if (n < p3) monotone = false; p3 = n; } }
  ok(mono && !monotone, 'H rules ≤ 2: the number of reached goals never falls; rules 3: it can (a held goal that was lost)');
  const cm = c.completedMonth; play(st, 12, L.POLICIES.steady); const back = ST.parse(ST.serialize(st)).state;
  eq([L.chapterStatus(st).completedMonth, L.chapterStatus(back).completedMonth], [cm, cm], 'H the opening is recorded once and survives a save');
  const at = clone(L.generateOpening(70, { bg: 'middle', tpl: 'm1' })); let first = null; for (let i = 0; i < 40; i++) { L.tick(at, L.POLICIES.steady(at)); if (first == null && L.chapterStatus(at).holding) first = at.month; } eq(first, cm, 'H it is recorded in the first month the threshold is met');
}

/* ------------------------------------------------------------------ I. many seeds */
{
  const t0 = process.hrtime.bigint();
  const res = runBatch({ seeds: 500, months: 36, policies: ['steady', 'spender'] });
  const ms = Number((process.hrtime.bigint() - t0) / 1000000n);
  eq(res.bad.slice(0, 3), [], `I ${res.ticks} simulated months (500 seeds × 3 backgrounds × 2 policies): no NaN, no fraction, no negative cash, no impossible state, books balanced every month`);
  console.log('\n' + table(res) + '\n\n' + templateTable(res) + `\n(${res.ticks} months in ${ms} ms)\n`);
  const row = (p, b) => res.rows.find((r) => r.policy === p && r.bg === b);
  for (const bg of ['rich', 'middle', 'poor']) {
    const r = row('steady', bg);
    ok(r.n === 500 && r.chapterPct >= 60, `I a careful player has a way forward from a ${bg} opening (chapter 1 opened in ${r.chapterPct} %)`);
    for (const [tpl, v] of Object.entries(r.byTemplate)) ok(v.n >= 100 && v.chapterPct >= 50 && v.collapsePct <= 25, `I template ${tpl} is not a blocked opening (opened ${v.chapterPct} %, collapse ${v.collapsePct} %)`);
  }
  ok(row('spender', 'middle').collapsePct > row('steady', 'middle').collapsePct && row('spender', 'poor').collapsePct > row('steady', 'poor').collapsePct, 'I choices matter: careless spending collapses more often than careful play');
  ok(row('steady', 'rich').medianNetWorthEnd > row('steady', 'poor').medianNetWorthEnd, 'I the opening matters (not forced equal): a rich start ends richer for the same play');
  // a third policy on other seeds: still healthy
  const idle = runBatch({ seeds: 120, months: 36, policies: ['idle'], firstSeed: 9001 });
  eq(idle.bad.length, 0, 'I idle players on other seeds: every state healthy through the collapse and after it');
  ok(idle.rows.find((r) => r.bg === 'poor').collapsePct === 100 && idle.ticks === 120 * 3 * 36, 'I not working at all collapses a poor opening (by design: no income, real bills) — and the life still goes on to month 36');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
