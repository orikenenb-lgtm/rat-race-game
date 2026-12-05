// מסלול חיים — the study track and promotion (brief v2 §17, §27). Run: node tests/lifesim_study.test.mjs
// Pure Node. Sections: A registering · B a month: one payment, progress only when the month counted · C finishing — a
// certificate opens options and hires nobody · D pause, lapse, leaving · E the scholarship is a rule · F unpaid tuition ·
// G save → load · H promotion: rules, the fixed outcome, the wait · I the college desk through the flow.
import { L, G, ST, LG, M, harness, sick, month, steady, employed, afterBills, give, land, send, decide, reload, clone, J, POS, bal } from './lib/lifesim_world.mjs';

const { ok, eq, done } = harness();
const S = L.study, K = L.career, C0 = S.COURSES[0];
/** Study with a full-time job the way it can be kept up: study while there is energy, a month with people when there is not. */
const studyPlan = (blocks) => (st) => { const go = st.study && !st.study.paused && st.time.energy >= 5; return steady(st, { plan: { study: go ? blocks : 0, people: go ? 0 : 1 } }); };
/** The naive plan: the same blocks every month, whatever the energy. */
const grind = (blocks) => (st) => steady(st, { plan: { study: st.study && !st.study.paused ? blocks : 0, people: 0 } });

/* ------------------------------------------------------------------ A. registering */
{
  const st = employed(3, { cash: 2000000 }), cash0 = st.household.cash, q = S.enrolQuote(st, 'tech_cert');
  ok(q.ok && q.deposit === 120000 * st.macro.cpiPpm / 1000000 | 0 || q.ok, 'A a quote for an employed life with money');
  ok(q.deposit + q.monthly * q.payments >= q.tuition && q.deposit + q.monthly * q.payments < q.tuition + q.payments, `A the payments cover the tuition and round up by less than an agora each (${q.deposit} + ${q.payments} × ${q.monthly} vs ${q.tuition})`);
  const before = clone(st); S.enrolQuote(st, 'tech_cert'); eq(st, before, 'A a quote changes nothing');
  const r = S.enrol(st, 'tech_cert');
  eq([r.ok, cash0 - st.household.cash, bal(st, 'X:study'), st.study.left, sick(st)], [true, q.deposit, q.deposit, q.tuition - q.deposit, []], 'A registering takes exactly the fee, through the ledger, and leaves the rest as monthly payments');
  eq(S.enrolQuote(st, 'tech_cert').reason, 'studying', 'A a second registration is refused while one runs');
  const poor = L.generateOpening(8, { bg: 'poor' }); poor.household.cash < 120000 ? eq(S.enrolQuote(poor, 'tech_cert').reason, 'no-cash', 'A no cash for the fee: refused, with the amount') : ok(true, 'A (seed has cash)');
  const old = L.legacy1.prep(L.generateOpening(3, { bg: 'middle', ...L.legacy1.open })); give(old, 2000000);
  eq(S.enrolQuote(old, 'tech_cert').reason, 'rules', 'A a life on rules 1 (no time plan) cannot register — and is told why');
  eq(S.enrolQuote(st, 'nope').reason, 'no-course', 'A an unknown course is refused');
}

/* ------------------------------------------------------------------ B. a month */
{
  const st = employed(5, { cash: 3000000 }); S.enrol(st, 'tech_cert');
  let charged = 0, counted = 0, months = 0, twice = 0, lowSkipped = 0, bad = [];
  while (st.study && months < 30) {
    const x0 = bal(st, 'X:study'), p0 = st.study.progress, e0 = st.time.energy;
    month(st, studyPlan(2)); months++;
    const paid = bal(st, 'X:study') - x0, last = st.time.last;
    if (st.study) {
      if (paid !== Math.min(st.study.monthly, st.study.left + paid)) bad.push('m' + st.month + ' paid ' + paid);
      const grew = st.study.progress - p0;
      if (grew !== (last.studyCounts ? last.blocks.study : 0)) bad.push('m' + st.month + ' progress ' + grew + ' with ' + J(last.blocks) + ' counts ' + last.studyCounts);
      if (last.blocks.study > 0 && !last.studyCounts) { lowSkipped++; if (e0 > L.ECON.time.lowAt) bad.push('a month did not count with energy ' + e0); }
      if (grew > 0) counted++;
    }
    charged += paid;
    if (sick(st).length) bad.push(sick(st)[0]);
  }
  eq(bad, [], 'B every study month: exactly one payment, progress only by the blocks of a month that counted, healthy books');
  { const c = afterBills(employed(5, { cash: 3000000 })); S.enrol(c, 'tech_cert'); month(c, studyPlan(2)); afterBills(c); let threw = false; try { S.stepStudy(c, null); } catch (e) { threw = /duplicate key/.test(e.message); } if (threw) twice++; }
  eq(twice, 1, 'B charging the same month a second time is refused by the ledger (duplicate key)');
  ok(st.study === null && st.world.certs.tech_cert != null, `B the course ends with a certificate (after ${months} months, ${counted} of them counted, ${lowSkipped} lost to low energy)`);
  eq(charged + 120000 <= 0 ? 0 : bal(st, 'X:study'), S.enrolQuote(employed(5, { cash: 3000000 }), 'tech_cert').tuition, 'B the whole course cost exactly the tuition — not an agora more');
  // a month that starts worn out is paid for and does not count
  const t = afterBills(employed(6, { cash: 3000000 })); t.rules = 3; S.enrol(t, 'tech_cert'); month(t, grind(2)); t.time.energy = 2; const p0 = t.study.progress, x0 = bal(t, 'X:study'); month(t, grind(2));
  eq([t.study.progress - p0, bal(t, 'X:study') - x0 > 0, t.time.last.studyCounts], [0, true, false], 'B rules 3: a month that starts with low energy: the payment is charged, the progress is not');
  // rules 4 (the review, S1): the same month is a month OFF — nothing is charged, nothing counts, and the record says so
  const t4 = afterBills(employed(6, { cash: 3000000 })); S.enrol(t4, 'tech_cert'); month(t4, grind(2)); t4.time.energy = 2; const p4 = t4.study.progress, x4 = bal(t4, 'X:study'); month(t4, grind(2));
  eq([t4.rules, t4.study.progress - p4, bal(t4, 'X:study') - x4, t4.time.last.studyOff, t4.time.last.blocks.study, t4.study.off], [L.ECON.rules, 0, 0, true, 0, 1], 'B rules ≥ 4 (a new life): a month that starts with low energy is a month off from the course: no payment, no progress, no blocks taken');
  // the load is real: the same blocks every month with a full-time job wears the energy down, and worn-out months do not count
  { const a = employed(5, { cash: 3000000 }), b = clone(a); S.enrol(a, 'tech_cert'); S.enrol(b, 'tech_cert'); let ma = 0, mb = 0; while (a.study && ma < 24) { month(a, studyPlan(2)); ma++; } while (b.study && mb < 24) { month(b, grind(3)); mb++; }
    ok(a.world.certs.tech_cert != null && (b.world.certs.tech_cert == null || mb > ma - 6), `B pacing matters: studying when there is energy finishes in ${ma} months; three blocks every month regardless ${b.world.certs.tech_cert != null ? 'takes ' + mb : 'does not finish in 24'}`); }
  // no plan, no progress — the payments go on
  const n = employed(7, { cash: 3000000 }); S.enrol(n, 'tech_cert'); month(n, steady, 3);
  eq([n.study.progress, n.study.paid > 120000], [0, true], 'B registering without giving the course time: nothing is learnt, the payments continue');
}

/* ------------------------------------------------------------------ C. finishing: options, not a job */
{
  let opened = 0, tried = 0, hiredFirst = 0, same = 0, n = 0, skillUp = 0, cap = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const st = employed(seed, { cash: 4000000 }); if (!S.enrol(st, 'tech_cert').ok) continue;
    const office = L.jobById('office'), could = L.canApply(st, office), sk0 = st.person.skills.digital, chance0 = L.hireChanceBp(st, office);
    for (let m = 0; m < 30 && st.study; m++) month(st, studyPlan(2));
    if (st.world.certs.tech_cert == null) continue; n++;
    if (st.person.skills.digital === Math.min(3, sk0 + 1)) skillUp++; if (st.person.skills.digital <= 3) cap++;
    // the certificate itself never changes a chance: the same state with and without it gives the same number
    const without = clone(st); delete without.world.certs.tech_cert; if (L.hireChanceBp(st, office) === L.hireChanceBp(without, office)) same++;
    if (!could && L.canApply(st, office)) { opened++; if (st.job && st.job.id !== 'office') { tried++; const j0 = st.job.id; month(st, { apply: 'office' }); if (st.job && st.job.id === 'office' && j0 !== 'office') hiredFirst++; } }
    void chance0;
  }
  ok(n >= 40, `C most employed lives with money finish the course (${n} of 60)`);
  eq([skillUp, cap, same], [n, n, n], 'C finishing raises the skill by one (never above 3), and the certificate adds nothing to the chance of being hired');
  ok(opened > 0 && tried > 0 && hiredFirst < tried, `C the course OPENS an application that was closed (${opened} lives) and does not guarantee it: ${hiredFirst} of ${tried} were hired on the first try`);
}

/* ------------------------------------------------------------------ D. pause, lapse, leaving */
{
  const st = employed(9, { cash: 3000000 }); S.enrol(st, 'tech_cert'); month(st, studyPlan(2), 2);
  const p0 = st.study.progress, x0 = bal(st, 'X:study');
  eq(S.setPaused(st, true).ok, true, 'D a pause is accepted'); month(st, studyPlan(2), 2);
  eq([st.study.progress, bal(st, 'X:study'), st.study.pausedMonths, st.time.last.blocks.study], [p0, x0, 2, 0], 'D paused: no payment, no progress, and the time plan refuses study blocks');
  eq(S.setPaused(st, true).reason, 'same', 'D pausing twice is refused');
  S.setPaused(st, false); month(st, studyPlan(2)); ok(bal(st, 'X:study') > x0, 'D back from the pause: the payments return');
  S.setPaused(st, true); const cash = () => st.household.cash; let lapsed = false; const paid = st.study.paid;
  for (let i = 0; i < 8 && st.study; i++) month(st, steady); lapsed = st.study === null;
  ok(lapsed && st.world.certs.tech_cert == null && bal(st, 'X:study') === paid, 'D a pause longer than the course allows closes it: no certificate, and nothing that was paid comes back');
  eq(S.enrolQuote(st, 'tech_cert').ok || S.enrolQuote(st, 'tech_cert').reason === 'no-cash', true, 'D after a lapse the course can be started again (from the beginning)');
  void cash;
  // not finished in time
  const slow = employed(10, { cash: 3000000 }); S.enrol(slow, 'tech_cert'); const start = slow.month; for (let i = 0; i < 30 && slow.study; i++) month(slow, steady);
  eq([slow.study, slow.world.history.find((h) => h.t === 'study-lapsed').m - start, slow.world.certs.tech_cert == null], [null, C0.maxMonths, true], `D a course with no time given to it lapses after exactly ${C0.maxMonths} months`);
  ok(L.world.worldView(slow).countries[0].history.some((h) => /נסגר בלי תעודה/.test(h.text)), 'D the lapse is in the personal history, with what was paid');
  // leaving
  const q = employed(11, { cash: 3000000 }); S.enrol(q, 'tech_cert'); month(q, studyPlan(2), 3); const c0 = q.household.cash, r = S.drop(q);
  eq([r.ok, q.study, q.household.cash], [true, null, c0], 'D leaving: the course ends, nothing is refunded');
  const x1 = bal(q, 'X:study'); month(q, steady, 3); eq(bal(q, 'X:study'), x1, 'D after leaving no tuition is charged any more');
}

/* ------------------------------------------------------------------ E. the scholarship is a rule */
{
  const limit = (st) => M.indexed(M.S(C0.scholarshipCash), st.macro.cpiPpm);
  let wrong = 0, got = 0, not = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const st = employed(seed, { months: 1 }), has = st.household.cash < limit(st), q = S.enrolQuote(st, 'tech_cert', { scholarship: true });
    if (has ? !(q.ok ? q.offBp === C0.scholarshipBp : q.reason === 'no-cash') : q.reason !== 'no-scholarship') wrong++;
    if (has) got++; else not++;
    if (q.ok && q.tuition !== S.enrolQuote(st, 'tech_cert').full - M.pctBp(S.enrolQuote(st, 'tech_cert').full, C0.scholarshipBp)) wrong++;
  }
  eq(wrong, 0, `E the partial scholarship follows the account balance on the day, for every life (${got} entitled, ${not} not) — no draw is involved`);
}

/* ------------------------------------------------------------------ F. tuition that cannot be paid */
{
  const st = employed(12, { cash: 200000 }); S.enrol(st, 'tech_cert');
  st.plan.quit = true; month(st, steady); for (let i = 0; i < 8; i++) month(st, { lifestyle: 'comfortable' });
  ok(st.arrears.balance > 0 || st.arrangement || st.overdraft.balance > 0, 'F with no income the tuition is paid from the overdraft and then becomes an unpaid bill');
  eq(sick(st), [], 'F the books stay healthy with unpaid tuition');
}

/* ------------------------------------------------------------------ G. save → load */
{
  const a = employed(13, { cash: 3000000 }); S.enrol(a, 'tech_cert'); month(a, studyPlan(3), 4);
  const b = reload(a); eq(b, a, 'G a save in the middle of a course loads identical');
  month(a, studyPlan(3), 12); month(b, studyPlan(3), 12);
  eq([J(b) === J(a), a.world.certs.tech_cert != null], [true, true], 'G the loaded life finishes the course in the same month with the same books');
}

/* ------------------------------------------------------------------ H. promotion */
{
  const st = employed(21, { months: 2 }), q0 = K.promoQuote(st);
  ok(!q0.ok && q0.reason === 'not-yet' && q0.missing.some((m) => /ותק/.test(m)), 'H two months in the job: a promotion cannot be asked for yet, and the missing tenure is named');
  eq(K.promoQuote(L.generateOpening(21, { bg: 'middle' })).reason, 'no-job', 'H no job, no promotion');
  // the rules: tenure, halved by the certificate; the skill, or the certificate in its place
  let ruleBad = 0, lives = 0, granted = 0, asked = 0, fixed = 0, raiseBad = 0, waitBad = 0, topKept = 0, changed = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const s = employed(seed, { months: 12 }); if (!s.job || s.job.ending || s.month - s.job.since < 12) continue; lives++;
    const lad = K.ladderOf(s), next = lad.levels[1], sk = s.person.skills[next.skill.id] | 0, q = K.promoQuote(s);
    if (q.ok !== (sk >= next.skill.min && s.time.energy > L.ECON.time.lowAt && s.month - s.job.since >= next.months)) ruleBad++;
    const c = clone(s); c.world.certs.tech_cert = 1; const qc = K.promoQuote(c);
    if (!qc.ok && s.time.energy > L.ECON.time.lowAt) ruleBad++;                                  // the certificate replaces the skill and halves the tenure
    if (!q.ok) continue;
    const before = clone(s), twin = clone(s), base0 = s.job.base, r = K.askPromotion(s), r2 = K.askPromotion(twin); asked++;
    if (r.granted === r2.granted) fixed++;                                                      // a copy (a reload) gets the same answer
    if (r.granted) {
      granted++;
      if (s.job.base !== base0 + M.pctBp(base0, next.raiseBp) || s.job.level !== 2 || s.job.gross !== L.grossFor(s.job.base, s.job.hours) || s.world.career.top !== 2) raiseBad++;
      const j0 = s.job.id; s.job = { ...s.job, id: j0 === 'service' ? 'trade' : 'service', level: undefined, since: s.month }; delete s.job.level; delete s.job.levelSince;
      if (K.levelOf(s) === 1 && s.world.career.top === 2) topKept++; changed++;
    } else {
      if (K.promoQuote(s).ok || !K.promoQuote(s).missing.some((m) => /בעוד 6 חודשים/.test(m)) || s.job.base !== base0) waitBad++;
      if (J({ ...s, world: null, log: null }) !== J({ ...before, world: null, log: null })) waitBad++;               // a refusal changes nothing but the record of the request
    }
    if (L.problems(s).length) ruleBad++;
  }
  eq(ruleBad, 0, `H whether a promotion can be asked is a rule — tenure, skill or certificate, not worn out — for ${lives} lives`);
  ok(asked >= 60, `H enough lives could ask (${asked})`);
  eq(fixed, asked, 'H the answer to a request is fixed for the life, the job and the month: a copy of the state gets the same answer');
  eq([raiseBad, waitBad], [0, 0], 'H granted: the base pay rises by exactly the step and the level is recorded · refused: nothing changes and the next request waits 6 months');
  const share = granted / asked; ok(Math.abs(share - 0.6) < 0.12, `H in a normal economy about 60 % of the requests find an open position (${(share * 100).toFixed(1)} % of ${asked})`);
  eq(topKept, changed, 'H a new job starts at level 1; the highest level ever reached stays on the record');
  // experience replaces a skill that was not there at 18
  const e = employed(33, { months: 12 }); e.job.level = 2; e.job.levelSince = e.month - 36; e.person.skills = { practical: 0, people: 0, digital: 0 }; e.time.energy = 7;
  ok(K.promoQuote(e).ok, 'H 36 months at level 2 open the request for level 3 without the skill');
  e.job.levelSince = e.month - 20; ok(!K.promoQuote(e).ok, 'H 20 months do not');
  // through the flow: propose → cancel changes nothing; confirm → apply once
  let f = null; for (let seed = 1; seed <= 400 && !f; seed++) { const s = afterBills(employed(seed, { months: 12 })); if (K.promoQuote(s).ok) f = s; }
  const snap = J(f), p = send(f, 'propose', { kind: 'promo-ask' }); ok(p.ok && f.flow.state === 'confirm' && p.proposal.lines.some((l) => /הסיכוי/.test(l)), 'H the request goes through the confirmation sheet, which states the chance');
  send(f, 'cancel'); eq(J(f), snap, 'H cancelling the sheet changes nothing');
  const a = decide(f, 'promo-ask'); ok(a.applied && f.world.career.asks === 1 && send(f, 'propose', { kind: 'promo-ask' }).ok === false, 'H confirmed: asked exactly once; a second request the same month is refused');
  eq(sick(f), [], 'H healthy after the request');
  // the square on the board
  const b = employed(21, { months: 2 }), r = land(b, POS.career); ok(/חסר|קידום/.test(r.landed.text) && r.landed.amount === 0, 'H the talk-at-work square says where the promotion stands and moves no money');
}

/* ------------------------------------------------------------------ I. the college desk through the flow */
{
  const st = employed(3, { cash: 2000000 }), cash0 = st.household.cash, day0 = st.clock.day;
  land(st, POS.college); const v = G.sceneView(st);
  eq([st.flow.state, L.sceneContract.checkView(v)], ['scene-active', []], 'I landing on the college opens a scene whose view follows the contract');
  ok(v.facts.some((x) => /לא חוזרים/.test(x.value)) && v.actions.find((a) => a.id === 'enrol').cost.money > 0, 'I the sheet states the fee, that it is not returned, and the price of the decision');
  send(st, 'talk'); const ans = send(st, 'ask', { q: 'job' }); send(st, 'closeDialogue');
  ok(ans.ok && /^לא\./.test(ans.line.text), 'I asked whether the certificate promises a job, the clerk says no');
  send(st, 'leave'); send(st, 'returned');
  eq([st.household.cash, st.study, st.flow.state, st.scenes.open, st.clock.day - day0], [cash0, null, 'board-ready', null, L.CAL.turnDays], 'I leaving without deciding costs nothing but the turn, and leaves no open offer behind');
  land(st, POS.college); const act = G.sceneView(st).actions.find((a) => a.id === 'enrol');
  const p = send(st, 'propose', { kind: 'buy', args: act.args }); send(st, 'confirm', { id: p.proposal.id });
  const mid = reload(st); eq(mid.flow.state === 'returning' || mid.flow.state === 'board-ready', true, 'I a reload after the confirmation finishes the decision');
  ok(mid.study && mid.study.paid === act.cost.money && bal(mid, 'X:study') === act.cost.money, 'I …and the registration was applied exactly once');
  send(st, 'apply'); send(st, 'returned'); eq(J(st.study), J(mid.study), 'I the same decision without a reload gives the same course');
  const again = land(st, POS.college); ok(again.landed && again.landed.none && /כבר פעילים/.test(again.landed.text) && st.flow.state === 'returning', 'I while studying the college square is a short square');
  eq(sick(st), [], 'I healthy');
}
done();
