// מסלול חיים — time blocks and energy (task T3-03). Run: node tests/lifesim_time.test.mjs
// Sections: A what fits in a month · B rejected plans in the tick · C part-time and extra shifts · D energy: gradual, the two
// effects, recovery · E the month summary always explains · F many lives: invariants every month.
import * as L from '../js/lifesim/index.js';

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL ' + msg); } };
const eq = (a, b, msg) => { const x = JSON.stringify(a), y = JSON.stringify(b); ok(x === y, msg + (x === y ? '' : `\n     got      ${x.slice(0, 500)}\n     expected ${y.slice(0, 500)}`)); };
const { time: T, ledger: LG, money: M } = L;
const clone = (x) => JSON.parse(JSON.stringify(x));
/** A life with a paying full-time 42-hour job (service) and plenty of cash, at energy 7. */
function employed(seed = 5, opts = { bg: 'middle', tpl: 'm1' }, job = 'service', hours) {
  const st = L.generateOpening(seed, opts);
  for (let i = 0; i < 40 && !(st.job && st.job.since < st.month); i++) L.tick(st, { apply: job, hours, lifestyle: 'frugal', plan: { people: 1 } });
  st.time.energy = 7; st.time.plan = { extra: 0, study: 0, side: 0, people: 0 };
  return st;
}
const codes = (p) => p.rejected.map((r) => r.code);

/* ------------------------------------------------------------------ A. what fits in a month */
{
  const two = T.fits([{ kind: 'job', hours: 'full' }, { kind: 'job', hours: 'full' }]);
  eq([two.ok, two.reason, two.blocks, two.over], [false, 'blocks', 10, 2], 'A two full-time jobs need 10 blocks of 8: rejected with the reason');
  ok(two.text.includes('10') && two.text.includes('8'), 'A the reason is a Hebrew sentence with both numbers');
  eq([T.fits([{ kind: 'job', hours: 'full' }, { kind: 'job', hours: 'part' }]).free, T.fits([{ kind: 'job', hours: 'full' }, { kind: 'study', blocks: 3 }]).free, T.fits([{ kind: 'job', hours: 'full' }, { kind: 'study', blocks: 3 }, { kind: 'people', blocks: 1 }]).ok], [0, 0, false], 'A full + part = 8 (no free block); full + study 3 = 8; one more block does not fit');
  eq(T.BLOCKS, 8, 'A a month has 8 blocks');
  const st = employed();
  eq([st.job.id, st.job.hours, T.jobLoad(st.job)], ['service', 'full', { blocks: 5, energy: -2, kind: 'full' }], 'A a full-time job: 5 blocks, −2');
  eq([T.jobLoad({ id: 'family_firm' }), T.jobLoad({ id: 'service', hours: 'part' }), T.jobLoad(null)], [{ blocks: 5, energy: -3, kind: 'long' }, { blocks: 3, energy: -1, kind: 'part' }, { blocks: 0, energy: 0, kind: null }], 'A a 48-hour job costs −3; part-time 3 blocks, −1; no job, nothing');
  let p = T.planMonth(st, { plan: { extra: 2 } });
  eq([p.ok, p.blocks.work, p.blocks.extra, p.free, p.energy.raw, p.energy.after], [true, 5, 2, 1, -4, 5], 'A full-time + 2 extra shifts: 7 blocks, one free; energy sum −4 (−2 −4 +2), applied −2');
  eq([codes(T.planMonth(st, { plan: { extra: 3 } })), codes(T.planMonth(st, { plan: { people: 2 } })), codes(T.planMonth(st, { plan: { side: 1 } })), codes(T.planMonth(st, { plan: { study: 2 } }))],
    [['extra-max'], ['people-max'], ['side-unavailable'], ['study-unavailable']], 'A too many extra shifts, two people blocks, a side project with no business, study with no track: each rejected by name');
  // study needs time — with a study track present (the track itself is task T2-05; the time system only asks whether one is active)
  const stu = clone(st); stu.study = { trackId: 'cert', paused: false };
  eq([T.planMonth(stu, { plan: { study: 2 } }).ok, T.planMonth(stu, { plan: { study: 2 } }).free, codes(T.planMonth(stu, { plan: { study: 1 } })), codes(T.planMonth(stu, { plan: { study: 3, extra: 1 } }))],
    [true, 1, ['study-blocks'], ['blocks']], 'A study takes 2 or 3 blocks; full-time + study 3 + an extra shift = 9 blocks: rejected');
  p = T.planMonth(stu, { plan: { study: 3, extra: 2 } });
  ok(!p.ok && p.rejected[0].text.includes('10') && p.rejected[0].from === 'choice', 'A the rejection says how many blocks the plan needs (10)');
  eq([T.planMonth(stu, { plan: { study: 3 } }).free, T.planMonth(stu, { plan: { study: 3 } }).energy.raw], [0, -3], 'A study 3 on a full-time job leaves no free block: no rest, −3');
  stu.study.paused = true; eq(codes(T.planMonth(stu, { plan: { study: 2 } })), ['study-unavailable'], 'A a paused track takes no blocks');
  for (const bad of [{ extra: -1 }, { extra: 1.5 }, { people: 'x' }, 5, 'full', []]) ok(codes(T.planMonth(st, { plan: bad })).includes('bad-value') || Array.isArray(bad), 'A a malformed plan is rejected: ' + JSON.stringify(bad));
  eq(T.planMonth(st, { plan: [] }).ok, true, 'A an empty plan object is the empty plan');
  const before = JSON.stringify(st); T.planMonth(st, { plan: { extra: 2, people: 1 }, hours: 'part' }); L.view(st);
  ok(JSON.stringify(st) === before, 'A planMonth() and view() change nothing');
  const idle0 = L.generateOpening(5, { bg: 'middle', tpl: 'm1' });
  eq([codes(T.planMonth(idle0, { plan: { extra: 1 } })), T.planMonth(idle0, {}).free, T.planMonth(idle0, { plan: { people: 1 } }).energy.raw], [['extra-no-job'], 8, 3], 'A without a job: no extra shifts; 8 free blocks; rest +2 and people +1');
  const part = clone(st); part.job.hours = 'part';
  eq([codes(T.planMonth(part, { plan: { extra: 1 } })), codes(T.planMonth(st, { plan: { extra: 1 }, hours: 'part' }))], [['extra-no-job'], ['extra-no-job']], 'A extra shifts belong to a full-time job only (also when the switch to part-time is asked in the same month)');
  const v = L.view(st);
  eq([v.energy, v.lowEnergy, v.freeBlocks, v.blocks.work, v.hours], [7, false, 3, 5, 'full'], 'A view(): energy, free blocks, hours');
}

/* ------------------------------------------------------------------ B. a rejected plan inside the month */
{
  const st = employed(); L.tick(st, { plan: { extra: 1, people: 1 } });
  eq([st.time.plan, st.time.last.blocks.extra, st.time.last.rejected], [{ extra: 1, study: 0, side: 0, people: 1 }, 1, []], 'B a valid plan is stored and runs');
  const a = clone(st), b = clone(st);
  L.tick(a, { plan: { extra: 2, study: 3 } }); L.tick(b, {});
  eq(a.time.plan, { extra: 1, study: 0, side: 0, people: 1 }, 'B an impossible plan is rejected: the previous plan stays');
  ok(a.time.last.rejected.length >= 1 && a.time.last.rejected.every((r) => r[1] === 'choice') && a.log.some((x) => x.t === 'plan-rejected' && x.m === a.month), 'B the rejection is recorded (state.time.last.rejected, log)');
  ok(T.timeSummary(a).some((s) => s.includes('לא התקבלה') && s.includes('הקודמת')), 'B …and the month summary says so, with the reason');
  const strip = (s) => { const c = clone(s); c.time.last.rejected = []; c.log = c.log.filter((x) => x.t !== 'plan-rejected'); return JSON.stringify(c); };
  ok(strip(a) === strip(b), 'B apart from the rejection note, the month is exactly the month of the kept plan');
  ok(!L.problems(a).length, 'B state healthy');
  // the plan is kept from month to month
  L.tick(b, {}); L.tick(b, {});
  eq([b.time.plan.extra, b.time.last.blocks.extra], [1, 1], 'B the plan is kept until it is changed');
  // a kept plan that no longer fits is trimmed, with a note
  const c = clone(st); c.job = null; L.tick(c, {});
  eq([c.time.plan.extra, c.time.last.rejected], [0, [['extra-no-job', 'kept']]], 'B after the job is gone the kept extra shifts are removed and the summary says why');
  ok(T.timeSummary(c).some((s) => s.includes('צומצמה')), 'B "the plan was trimmed" line');
  // rules 1: the time system is off
  const old = L.legacy1.prep(L.generateOpening(5, { bg: 'middle', tpl: 'm1' })); for (let i = 0; i < 6; i++) L.tick(old, { apply: 'service', plan: { extra: 2 }, hours: 'part' });
  eq([old.time.last, old.time.energy, old.job && old.job.hours, T.timeSummary(old), L.view(old).blocks], [null, 7, undefined, [], null], 'B a life on rules 1 has no time plan, no energy change, no part-time');
}

/* ------------------------------------------------------------------ C. part-time and extra shifts */
{
  const st = employed(); const base = st.job.base, cash0 = st.household.cash;
  eq(st.job.gross, base, 'C full-time pays the full gross');
  L.tick(st, { plan: { extra: 2 }, lifestyle: 'frugal' });
  const sal = LG.entriesOf(st, st.month).filter((e) => e.kind === 'salary');
  const gross = base + 2 * Math.floor(base / 5);
  eq([sal.length, -sal[0].lines.find((l) => l[0] === 'I:salary')[1], sal[0].lines.find((l) => l[0] === 'X:tax')[1], st.time.last.extraPay], [1, gross, L.taxOn(gross), 2 * Math.floor(base / 5)], 'C two extra shifts: one pay slip, gross + 2 × a fifth, taxed as one salary');
  ok(sal[0].memo.includes('משמרות נוספות') && cash0 < st.household.cash, 'C the pay slip names the extra shifts');
  // switch to part-time in the same job
  L.tick(st, { hours: 'part', plan: {} });
  eq([st.job.hours, st.job.gross, st.job.base, st.time.last.blocks.work, L.grossFor(base, 'part')], ['part', M.pctBp(base, 6000), base, 3, M.pctBp(base, 6000)], 'C part-time: 60 % of the gross from this month, 3 blocks');
  eq(-LG.entriesOf(st, st.month).find((e) => e.kind === 'salary').lines.find((l) => l[0] === 'I:salary')[1], M.pctBp(base, 6000), 'C the pay slip of the month is the part-time pay');
  const exp0 = st.work.expMonths, emp0 = st.work.employedMonths; for (let i = 0; i < 4; i++) L.tick(st, {});
  if (st.job && st.job.hours === 'part') eq([st.work.expMonths - exp0, st.work.employedMonths - emp0], [2, 4], 'C part-time: four months of work, two months of experience'); else ok(true, 'C (job changed in this seed; experience check skipped)');
  L.tick(st, { hours: 'full' }); ok(!st.job || st.job.hours === 'full' && st.job.gross === st.job.base, 'C back to full-time');
  // applying for a part-time position
  const p = employed(8, { bg: 'middle', tpl: 'm1' }, 'service', 'part');
  eq([p.job.hours, p.job.gross === M.pctBp(p.job.base, 6000), T.planMonth(p).blocks.work], ['part', true, 3], 'C hired part-time when asked');
  // a raise keeps the ratio
  const r = employed(9); r.job.hours = 'part'; r.job.gross = L.grossFor(r.job.base, 'part'); const rb = r.job.base, raises = r.job.raises;
  for (let i = 0; i < 13 && r.job && r.job.raises === raises; i++) L.tick(r, {});
  if (r.job && r.job.raises > raises) ok(r.job.base > rb && r.job.gross === M.pctBp(r.job.base, 6000), 'C a raise moves the full gross; part-time stays 60 % of it'); else ok(true, 'C (no raise in this seed; skipped)');
  // loan offers follow the pay that is really paid
  const full = employed(10), pt = clone(full); pt.job.hours = 'part'; pt.job.gross = L.grossFor(pt.job.base, 'part');
  ok(L.view(pt).netPay < L.view(full).netPay && L.loanOffer(pt, M.S(30000), 12).reason === 'too-large' && L.loanOffer(full, M.S(30000), 12).reason !== 'too-large', 'C the bank looks at the part-time pay');
}

/* ------------------------------------------------------------------ D. energy: gradual, two effects, recovery */
{
  // overwork: full-time + two extra shifts, no time for people
  const st = employed(); const path = [st.time.energy];
  let firstLow = null, firstZero = null, dropMonth = null;
  for (let i = 1; i <= 8; i++) {
    L.tick(st, { plan: { extra: 2 }, lifestyle: 'frugal' }); path.push(st.time.energy);
    if (firstLow == null && st.time.energy <= 3) firstLow = i; if (firstZero == null && st.time.energy === 0) firstZero = i;
    if (dropMonth == null && st.time.last.dropped) dropMonth = i;
  }
  eq(path.slice(0, 5), [7, 5, 3, 1, 0], 'D overwork from 7: 5, 3, 1, 0 — never more than 2 a month');
  eq([firstLow, firstZero, dropMonth], [2, 4, 5], 'D the warning comes at month 2, energy reaches 0 at month 4, the first given-up activity is month 5');
  // the month that starts at 0 gives up the extra shifts (default), and the summary explains
  const z = employed(); z.time.energy = 0; z.time.plan = { extra: 2, study: 0, side: 0, people: 0 };
  const zz = clone(z); L.tick(z, {});
  eq([z.time.last.dropped, z.time.last.blocks.extra, z.time.last.blocks.work, z.time.last.extraPay, z.time.energy, z.time.plan.extra], ['extra', 0, 5, 0, 0, 2], 'D energy 0: the extra shifts are given up for the month (no extra pay); the plan itself is kept');
  ok(T.timeSummary(z).some((s) => s.includes('ויתרת') && s.includes('משמרות נוספות')) && z.log.some((x) => x.t === 'burnout-drop' && x.d === 'extra'), 'D the summary and the log name what was given up');
  // the player may choose to give up work instead: a month without pay
  L.tick(zz, { drop: 'work' });
  eq([zz.time.last.dropped, zz.time.last.blocks.work, LG.entriesOf(zz, zz.month).some((e) => e.kind === 'salary'), zz.time.energy, !!zz.job], ['work', 0, false, 2, true], 'D choosing to give up work: no salary that month, the job is kept, a free month gives +2');
  ok(T.timeSummary(zz).some((s) => s.includes('חודש בלי שכר')), 'D "a month without pay" is said');
  // easing the plan yourself is the choice: nothing more is taken, the salary is paid
  const ez = employed(); for (let i = 0; i < 4; i++) L.tick(ez, { plan: { extra: 2 } });
  const ez2 = clone(ez), ez3 = clone(ez); L.tick(ez, { plan: { people: 1 } });
  eq([ez.time.last.energy.before, ez.time.last.dropped, ez.time.last.eased, ez.time.last.blocks.work, LG.entriesOf(ez, ez.month).some((e) => e.kind === 'salary'), ez.time.energy], [0, null, 'extra', 5, true, 1], 'D at 0, a player who drops the extra shifts from the plan gives up nothing more: work is paid, energy starts to climb');
  ok(T.timeSummary(ez).some((s) => s.includes('הקלת בעצמך')), 'D …and the summary says that this was the give-up');
  L.tick(ez2, { hours: 'part', plan: { extra: 0 } }); eq([ez2.time.last.eased, ez2.time.last.dropped, ez2.time.energy], ['extra', null, 1], 'D the same when going part-time');
  L.tick(ez3, { plan: { extra: 1 } }); eq([ez3.time.last.eased, ez3.time.last.dropped], [null, 'extra'], 'D fewer extra shifts is not giving them up');
  const inv = clone(z); L.tick(inv, { drop: 'study' }); eq(inv.time.last.dropped, 'extra', 'D a choice that is not in the plan falls back to the default order');
  const none = L.generateOpening(3, { bg: 'middle', tpl: 'm1' }); none.time.energy = 0; L.tick(none, {});
  eq([none.time.last.dropped, none.time.energy], [null, 2], 'D energy 0 with nothing to give up: nothing is dropped, rest brings +2');
  // recovery: stop the extra shifts, give a block to people
  const r = employed(); r.time.energy = 1; const rec = [];
  for (let i = 0; i < 6; i++) { L.tick(r, { plan: { people: 1 } }); rec.push(r.time.energy); }
  eq(rec, [2, 3, 4, 5, 6, 7], 'D recovery in a full-time job: +1 a month with a block for people (−2 work, +1 people, +2 rest)');
  const rp = employed(); rp.time.energy = 1; const recP = [];
  for (let i = 0; i < 4; i++) { L.tick(rp, { hours: 'part', plan: { people: 1 } }); recP.push(rp.time.energy); }
  eq(recP, [3, 5, 7, 9], 'D recovery is faster part-time: +2 a month');
  // a worn-out player who keeps the extra shifts in the plan stays at 0 (they are given up every month) until the plan changes
  const stuck = employed(); stuck.time.energy = 0; stuck.time.plan.extra = 2; const sp = [];
  for (let i = 0; i < 3; i++) { L.tick(stuck, {}); sp.push([stuck.time.energy, stuck.time.last.dropped]); }
  for (let i = 0; i < 2; i++) { L.tick(stuck, { plan: { people: 1 } }); sp.push([stuck.time.energy, stuck.time.last.dropped]); }
  eq(sp, [[0, 'extra'], [0, 'extra'], [0, 'extra'], [3, 'work'], [4, null]], 'D at 0 with extra shifts still planned: stuck at 0, no extra pay; with only the job left, the month at 0 is a month without work; then it climbs');
  const full = employed(); for (let i = 0; i < 6; i++) L.tick(full, {}); eq(full.time.energy, 7, 'D a full-time job alone holds the energy level (−2 +2)');
  const fam = employed(6, { bg: 'rich', tpl: 'r2' }, 'family_firm'); const famPath = [];
  for (let i = 0; i < 3; i++) { L.tick(fam, {}); famPath.push(fam.time.energy); } for (let i = 0; i < 3; i++) { L.tick(fam, { plan: { people: 1 } }); famPath.push(fam.time.energy); }
  eq(famPath, [6, 5, 4, 4, 4, 4], 'D the 48-hour family job drains 1 a month by itself, and holds with a block for people');
  // effect 1: a low-energy application
  const a = L.generateOpening(21, { bg: 'middle', tpl: 'm1' }), job = L.jobById('office'), svc = L.jobById('service');
  const at = (e, j) => { a.time.energy = e; return L.hireChanceBp(a, j); };
  eq([at(3, svc), at(0, svc), at(4, svc) === at(10, svc)], [M.pctBp(at(4, svc), 7500), M.pctBp(at(4, svc), 7500), true], 'D energy ≤ 3: three quarters of the usual chance to be hired; above 3: no effect at all');
  ok(at(3, job) < at(4, job) && at(3, job) >= L.ECON.job.hireMinBp, 'D the same for another job, never below the floor');
  const lg = L.legacy1.prep(clone(a)); lg.time.energy = 0; eq(L.hireChanceBp(lg, svc), at(9, svc), 'D on rules 1 energy is not read');
  // effect 1b: a study month does not count at low energy
  const stu = employed(); stu.study = { trackId: 'cert', paused: false };
  stu.time.energy = 3; L.tick(stu, { plan: { study: 2 } }); const low = stu.time.last.studyCounts;
  stu.time.energy = 4; L.tick(stu, {}); eq([low, stu.time.last.studyCounts], [false, true], 'D a study month counts only when the month starts above 3');
  ok(T.timeSummary(Object.assign(clone(stu), { time: { ...stu.time, last: { ...stu.time.last, studyCounts: false } } })).some((s) => s.includes('לא נספר')), 'D "the study month did not count" is said');
  // nothing else reads energy: an employed life with no application and no study is the same life at energy 1 and at energy 9
  const e1 = employed(12), e9 = clone(e1); e1.time.energy = 4; e9.time.energy = 9;
  let differed = 0;
  for (let i = 0; i < 12; i++) { L.tick(e1, { lifestyle: 'normal' }); L.tick(e9, { lifestyle: 'normal' }); if (e1.time.energy !== e9.time.energy) differed++; }
  const money = (s) => JSON.stringify([s.household, s.job, s.loans, s.overdraft, s.arrears, s.macro, s.goals, s.ledger.bal, s.rng]);
  ok(money(e1) === money(e9) && differed >= 3, `D energy has no hidden effect: money, job, goals and every random stream are identical at different energy levels (${differed} months apart)`);
}

/* ------------------------------------------------------------------ E. the story hook and time */
{
  const st = employed(); let seen = null;
  L.tick(st, { plan: { extra: 2 } }, { story: (s, ctx) => { seen = { free0: ctx.freeBlocks(), plan: ctx.plan, a: ctx.spendBlocks(2, 'x'), b: ctx.spendBlocks(1, 'עזרה לחבר'), c: ctx.spendBlocks(1, 'y'), free1: ctx.freeBlocks(), e: ctx.addEnergy(-1, 'ריב עם חבר'), e2: ctx.addEnergy(-5, 'עוד'), frozen: Object.isFrozen(ctx.plan) }; } });
  eq([seen.free0, seen.a, seen.b, seen.c, seen.free1, seen.e, seen.e2, seen.frozen, seen.plan.extra], [1, false, true, false, 0, -1, -1, true, 2], 'E the story can take only blocks that are free; its energy is limited to ±2 a month');
  eq([st.time.last.blocks.story, st.time.last.blocks.free, st.time.last.energy.lines], [1, 0, [['work', -2], ['extra', -4], ['story', -2]]], 'E a month with no free block left has no rest; the story line is listed');
  const sum = T.timeSummary(st);
  ok(sum[0].includes('אירוע החודש 1') && sum[1].includes('ריב עם חבר') && sum[1].includes('לא נשאר בלוק פנוי'), 'E the summary shows the story block, the story\'s own label and the lost rest');
  const b = st.time.last.blocks; eq(b.work + b.extra + b.study + b.side + b.people + b.story + b.free, 8, 'E blocks add up to 8');
}

/* ------------------------------------------------------------------ F. many lives: every month */
{
  const bad = []; let months = 0, lowMonths = 0, drops = 0, explained = 0, livesWithDrop = 0, recovered = 0, wentLow = 0;
  const sign = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + (-n) : '0');
  for (const pol of ['steady', 'spender', 'grinder', 'parttime', 'idle']) for (const bg of ['rich', 'middle', 'poor']) for (let seed = 1; seed <= 60; seed++) {
    const st = L.generateOpening(seed, { bg }); let prev = st.time.energy, hadDrop = false, low = false, back = false;
    const streams = [];
    for (let m = 1; m <= 36; m++) {
      const pre = clone(st); const choice = L.POLICIES[pol](st); const fore = T.planMonth(st, choice);
      L.tick(st, choice); months++;
      const Lr = st.time.last, e = Lr.energy, b = Lr.blocks, tag = `${pol}/${bg}/${seed} m${m}`;
      if (Lr.m !== st.month) bad.push('no record ' + tag);
      if (b.work + b.extra + b.study + b.side + b.people + b.story + b.free !== 8 || Object.values(b).some((x) => x < 0)) bad.push('blocks ' + tag);
      if (e.before !== prev) bad.push('energy before ' + tag);
      const raw = e.lines.reduce((s, l) => s + l[1], 0);
      if (raw !== e.raw || e.after !== Math.max(0, Math.min(10, e.before + Math.max(raw, -2))) || e.after !== st.time.energy) bad.push('energy arithmetic ' + tag);
      if (e.after < e.before - 2) bad.push('fell more than 2 ' + tag);
      if ((b.free > 0) !== e.lines.some((l) => l[0] === 'rest')) bad.push('rest ' + tag);
      if (fore.energy.after !== e.after || JSON.stringify(fore.blocks) !== JSON.stringify(b) || fore.dropped !== Lr.dropped || fore.eased !== Lr.eased) bad.push('planMonth() did not predict the month ' + tag);
      if (pre.job ? (e.before === 0) !== (Lr.dropped != null || Lr.eased != null) : Lr.dropped != null) bad.push('drop rule ' + tag);
      if (Lr.dropped && Lr.eased) bad.push('dropped and eased ' + tag);
      // the summary: always the energy line with its causes; low and drop have their own lines
      const s = T.timeSummary(st);
      if (!(s[1] && s[1].startsWith(`אנרגיה: ${e.before} ← ${e.after} (${sign(e.after - e.before)})`))) bad.push('summary energy line ' + tag);
      else explained++;
      for (const [k, d] of e.lines) if (!s[1].includes(`${T.NAMES[k]} ${sign(d)}`)) bad.push('cause missing ' + k + ' ' + tag);
      if (e.after !== e.before + raw && !/לכל היותר|המקסימום|המינימום/.test(s[1])) bad.push('unexplained limit ' + tag);
      if (e.after <= 3 && !s.some((x) => x.includes('להתאושש'))) bad.push('low energy without the recovery line ' + tag);
      if (Lr.dropped && !s.some((x) => x.includes('ויתרת'))) bad.push('drop not explained ' + tag);
      if (e.after <= 3) { lowMonths++; low = true; } else if (low) back = true;
      if (Lr.dropped) { drops++; hadDrop = true; }
      if (L.problems(st).length) bad.push('problems ' + tag);
      streams.push(st.rng.story); prev = st.time.energy;
    }
    if (hadDrop) livesWithDrop++; if (low) wentLow++; if (back) recovered++;
    if (seed <= 3) { const ref = L.generateOpening(seed, { bg }); for (let m = 1; m <= 36; m++) L.tick(ref, L.POLICIES.idle(ref)); if (ref.rng.macro !== st.rng.macro || ref.rng.shock !== st.rng.shock || ref.rng.job !== st.rng.job || ref.rng.story !== st.rng.story) bad.push(`streams moved by the plan ${pol}/${bg}/${seed}`); }
  }
  eq(bad.slice(0, 5), [], `F ${months} months of 900 lives (5 players): blocks add up to 8, energy = before + causes (fall ≤ 2), planMonth() predicts the month exactly, the summary lists every cause, low energy and a given-up activity are always explained, state healthy`);
  ok(months === 900 * 36 && explained === months, `F every one of the ${months} months has its energy line`);
  ok(lowMonths > 500 && drops > 100 && livesWithDrop > 50, `F the system is exercised: ${lowMonths} low-energy months, ${drops} given-up activities in ${livesWithDrop} lives`);
  ok(wentLow > 0 && recovered > 0, `F burnout is recoverable in play: ${recovered} of ${wentLow} lives that went low came back above 3 within the 36 months`);
  // a grinder who eases off recovers for good
  let okRec = 0, n = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const st = L.generateOpening(seed, { bg: 'middle' }); for (let m = 0; m < 14; m++) L.tick(st, L.POLICIES.grinder(st));
    if (st.time.energy > 3) continue; n++;
    for (let m = 0; m < 8; m++) L.tick(st, L.POLICIES.steady(st));
    if (st.time.energy >= 4) okRec++;
  }
  ok(n >= 20 && okRec === n, `F ${okRec}/${n} worn-out grinders are back above 3 after eight months of a normal plan`);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
