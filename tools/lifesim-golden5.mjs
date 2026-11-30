// מסלול חיים — complete schema-5 save texts, recorded before schema 6 (the migration fixtures for 5 → 6).
//   node tools/lifesim-golden5.mjs --write    only possible while the core is schema 5 (run once on commit 9979282, work/life-globe)
//   node tools/lifesim-golden5.mjs            load every stored save with the current code, migrate, check
// Lives that use what schema 5 added, stopped in different places: a course in progress, a promotion, a storage unit, a
// studio with a mortgage, fund units and a sale on its way, a listed property, chapters 2 and 3, a flat abroad, a passed
// offer, lives on rules 1 and 2 — and the life of the review (seed 3) whose collapse under schema 5 folded a mortgage into
// a debt arrangement while a fund was held and left the studio with a loan id that no longer exists: the migration has to repair what that left behind.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const FIXTURE = new URL('../tests/fixtures/lifesim/golden-schema5.json', import.meta.url);
export const readFixture = () => JSON.parse(readFileSync(FIXTURE, 'utf8'));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const L = await import('../js/lifesim/index.js');
  if (process.argv.includes('--write')) {
    if (L.SCHEMA !== 5) { console.error('refused: the fixture is the record of schema 5 and can only be written by schema-5 code'); process.exit(2); }
    const W = await import('../tests/lib/lifesim_world.mjs'), P = L.property, saves = [];
    const keep = (name, st, note) => { const p = L.problems(st); if (p.length) throw new Error(name + ': ' + p.join('; ')); saves.push({ name, note, seed: st.seed, flow: st.flow.state, month: st.month, day: st.clock.day, rules: st.rules, chapter: st.world.chapter, text: L.storage.serialize(st) }); };
    const S = (x) => x * 100;
    { const st = W.employed(101, { months: 4, cash: S(30000) }); const r = L.study.enrol(st, 'tech_cert'); if (!r.ok) throw new Error('enrol ' + r.reason); W.month(st, (s) => W.steady(s, { plan: { study: 2, people: 0 } }), 5); keep('study-running', st, 'a course in progress, 5 months in'); }
    { let st = null; for (let seed = 102; seed < 160 && !st; seed++) { const s = W.employed(seed, { months: 13, cash: S(20000) }); for (let i = 0; i < 40 && s.world.career.top < 2; i++) { if (s.job && L.career.promoQuote(s).ok) L.career.askPromotion(s); W.month(s, W.steady); } if (s.world.career.top >= 2 && s.job && s.job.level >= 2) st = s; } if (!st) throw new Error('no promotion'); keep('promoted', st, 'level 2 in a job'); }
    { const st = W.employed(103, { months: 4, cash: S(120000) }); const o = P.genOffer(st, 'storage', 1), r = P.buy(st, o, { manage: 'agent' }); if (!r.ok) throw new Error('storage ' + r.reason); W.month(st, W.steady, 8); L.invest.buyFund(st, S(10000)); W.month(st, W.steady, 2); L.invest.sellFund(st, Math.floor(st.world.fund.units / 2)); keep('storage-fund-pending', st, 'a storage unit with an agent, fund units, a sale on its way'); }
    { const st = W.employed(104, { months: 8, cash: S(200000) }); const o = P.genOffer(st, 'studio', 1), r = P.buy(st, o, { down: Math.ceil(o.price * 0.3), months: 240 }); if (!r.ok) throw new Error('studio ' + r.reason + ' ' + r.text); W.month(st, W.steady, 6); const q = P.list(st, r.id, false); if (!q.ok) throw new Error('list'); keep('studio-mortgage-listed', st, 'a studio with a mortgage, listed for sale'); }
    { const st = W.employed(105, { months: 6, cash: S(600000) }); W.forceChapter(st, 3); W.month(st, W.steady, 1); const o = L.worldDecisions.offerOf(st, 'flat_pt'); st.world.offerN.flat_pt = o.n; const o2 = L.worldDecisions.offerOf(st, 'flat_pt'), r = P.buy(st, o2, {}); if (!r.ok) throw new Error('flat ' + r.reason + ' ' + r.text); st.world.offerN.flat_pt = o2.n; W.month(st, W.steady, 9); keep('chapter3-flat-abroad', st, 'chapter 3, one offer passed, a flat in Portugal, 9 months on'); }
    { let st = null; for (let seed = 60; seed < 120 && !st; seed++) { const s = L.generateOpening(seed, { bg: 'middle' }); W.month(s, W.steady, 60); if (s.world.chapter >= 2 && s.status === 'active') st = s; } if (!st) throw new Error('no chapter 2'); keep('chapter2-played', st, 'chapter 2 reached by play (60 months, steady)'); }
    { // the review's life: seed 3, middle, 8 months employed, test capital, a studio at 25 % down, every spare shekel into the fund
      const st = W.employed(3, { months: 8, cash: S(200000) }), o = P.genOffer(st, 'studio', 1), r = P.buy(st, o, { down: Math.ceil(o.price * 0.25), months: 240 }); if (!r.ok) throw new Error('review studio ' + r.reason + ' ' + r.text);
      const dangling = () => st.arrangement && st.world.props.some((p) => p.loanId != null && !st.loans.some((l) => l.id === p.loanId));
      for (let m = 0; m < 60 && !dangling(); m++) { const spare = Math.floor(st.household.cash / S(500)) * S(500); if (spare >= S(500) && !st.arrangement) L.invest.buyFund(st, spare); W.month(st, W.steady); }
      if (!dangling()) throw new Error('the review life did not reach the collapse');
      W.month(st, W.steady, 2);
      keep('review-m1-mortgage-folded', st, 'schema-5 collapse: the mortgage was folded into a debt arrangement (' + st.arrangement.balance + ' agorot), the studio kept a loan id that no longer exists, and the fund (' + L.invest.fundValue(st) + ' agorot) was never touched'); }
    { const st = L.legacy1.prep(L.generateOpening(9, { bg: 'middle', tpl: 'm1' })); W.month(st, (s) => { const c = L.POLICIES.steady(s); return { apply: c.apply }; }, 14); keep('rules1', st, 'a life on rules 1'); }
    { const st = L.generateOpening(10, { bg: 'rich', rules: 2 }); W.month(st, W.steady, 20); keep('rules2', st, 'a life on rules 2'); }
    { const st = L.generateOpening(12, { bg: 'poor' }); W.month(st, W.steady, 3); L.game.dispatch(st, { type: 'roll' }); keep('mid-rolling', st, 'dice drawn, animation not finished'); }
    writeFileSync(FIXTURE, JSON.stringify({ note: 'schema-5 save texts — written once by tools/lifesim-golden5.mjs on commit 9979282 (work/life-globe). Do not regenerate.', saves }) + '\n');
    console.log(`written: ${saves.length} saves — ` + saves.map((s) => s.name + ' [' + s.flow + ', m' + s.month + ', rules ' + s.rules + ', ch ' + s.chapter + ']').join(', '));
  } else {
    const f = readFixture(); let ok = 0;
    for (const s of f.saves) { const r = L.storage.parse(s.text); if (r.ok && !L.problems(r.state).length) ok++; else console.log('FAIL ' + s.name + ' ' + (r.reason || '') + ' ' + JSON.stringify(r.problems || '')); }
    console.log(`${ok}/${f.saves.length} schema-5 saves load healthy on schema ${L.SCHEMA}`);
    process.exit(ok === f.saves.length ? 0 : 1);
  }
}
