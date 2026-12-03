// מסלול חיים — golden lives by RULES NUMBER (the record for "a life keeps the economy it started with").
//   node tools/lifesim-golden6.mjs --write=34   record lives on rules 3 and 4 — run ONCE, on commit 46ff9f5 (work/life-merge,
//                                               ECON.rules = 4), before anything of rules 5 was written. Refused when
//                                               ECON.rules is not 4.
//   node tools/lifesim-golden6.mjs --write=5    record lives on rules 5 — run once, when the numbers of rules 5 were final.
//                                               Refused when ECON.rules is not 5, and when the record already exists
//                                               (add --again to replace it on purpose: only while rules 5 are unreleased).
//   node tools/lifesim-golden6.mjs --write=6    record lives on rules 6 (chapters 4–9 infrastructure; equal to rules 5 until a chapter adds content)
//   node tools/lifesim-golden6.mjs              play every recorded life with the current code and compare
// Every life goes through the game's own clock (game.advance, story ON) for 96 months with a FROZEN scripted player kept
// in this file (it must never follow the balance harness: tools/lifesim-chapters.mjs changes, this does not). The players
// use every system a rules number can change: the job market, the course, promotions, a storage unit, a studio on a
// mortgage, the fund, a shop, a quick sale, the flat abroad, story cards, consumer loans and collapses (the spender).
// Compared: SHA-256 of the whole state as JSON at months 12, 48 and 96.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const FIXTURE = (n) => new URL(`../tests/fixtures/lifesim/golden-rules${n}.json`, import.meta.url);
export const readFixture = (n) => JSON.parse(readFileSync(FIXTURE(n), 'utf8'));
export const hasFixture = (n) => existsSync(FIXTURE(n));
export const SEEDS = 40, MONTHS = 96, MARKS = [12, 48, 96], BGS = ['rich', 'middle', 'poor'], PLAYERS = ['builder', 'spender'];
const sha = (st) => createHash('sha256').update(JSON.stringify(st.rules >= 6 ? st : sha6(st))).digest('hex');      // a life on rules ≤ 5 is hashed as schema 6 stored it (toSchema6)
let sha6 = (st) => st;
const S = (x) => x * 100;

/** One frozen life. → {12: hash, 48: hash, 96: hash} */
export function goldenLife(L, seed, bg, rules, player, peek = null) {
  sha6 = L.toSchema6;
  const G = L.game, P = L.property, st = L.generateOpening(seed, { bg, rules }), out = {};
  const policy = L.POLICIES[player === 'spender' ? 'spender' : 'steady'];
  for (let m = 0; m < MONTHS && st.status === 'active'; m++) {
    // the monthly plan (lifestyle, job, credit, time)
    const c = policy(st), plan = {};
    if (c.apply) plan.apply = c.apply;
    if (c.lifestyle && c.lifestyle !== st.household.lifestyle) plan.lifestyle = c.lifestyle;
    if (c.borrow) plan.borrow = c.borrow; if (c.repay) plan.repay = c.repay;
    const studying = st.study && !st.study.paused, want = { extra: player === 'builder' && m % 7 === 3 && st.job && st.job.since < st.month && !studying ? 1 : 0, study: studying ? 2 : 0, side: L.business.activeBusiness(st) ? 1 : 0, people: studying ? 0 : 1 };
    if (JSON.stringify(want) !== JSON.stringify(st.time.plan)) plan.plan = want;
    Object.assign(st.plan, plan);
    // the story card: its default (builder) or the first choice on offer (spender)
    const card = G.storyCard(st);
    if (card) { const on = card.choices.filter((x) => x.enabled), pick = player === 'builder' ? on.find((x) => x.id === card.default) || on[0] : on[0]; if (pick) st.plan.event = { id: card.id, choice: pick.id }; }
    // decisions of chapters 1–3
    const w = st.world, cash = () => st.household.cash, calm = !st.arrangement && st.arrears.balance === 0;
    if (w && calm) {
      if (player === 'builder' && m === 6 && !st.study && st.job) { const q = L.study.enrolQuote(st, 'tech_cert', {}); if (q.ok && cash() >= q.deposit) L.study.enrol(st, 'tech_cert', {}); }
      if (st.job && L.career.promoQuote(st).ok) L.career.askPromotion(st);
      if (m === 10 || m === 30) { const o = P.genOffer(st, 'storage', m), q = P.buyQuote(st, o, {}); if (q.ok && !P.ownedProps(st).length) P.buy(st, o, { manage: m === 10 ? 'self' : 'agent' }); }
      if (m === 14 || m === 50) { const o = P.genOffer(st, 'studio', m), q = P.buyQuote(st, o, { down: Math.ceil(o.price * 0.25), months: 240 }); if (q.ok && !P.ownedProps(st).some((p) => p.kind === 'studio')) P.buy(st, o, { down: q.down, months: 240, manage: 'agent' }); }
      if (m === 22 && P.ownedProps(st).length) { const p = P.ownedProps(st)[0]; P.setCare(st, p.id, 'minimal'); }
      if (m === 70) { const p = P.ownedProps(st).find((x) => x.status === 'active' && x.country === 'il'); if (p) P.list(st, p.id, player === 'spender'); }
      if (m % 6 === 3 && cash() >= S(9000) && L.invest.buyQuote(st, S(3000)).ok) L.invest.buyFund(st, S(3000));
      if (m % 24 === 20 && w.fund.units > 1) L.invest.sellFund(st, Math.floor(w.fund.units / 2));
      if (m === 18 && !L.business.activeBusiness(st)) {
        const inst = L.shopScene.generate(st.seed, 1, st.macro.cpiPpm, st.clock.day), price = inst.price, h = inst.hidden;
        if (cash() >= price + S(2000)) {
          const events = [{ key: 'lease', type: 'lease', due: inst.created + h.lease.monthsLeft * L.CAL.monthDays, riseBp: h.lease.riseBp, label: 'lease' }];
          if (h.equip.cost > 0) events.push({ key: 'equip', type: 'equip', due: inst.created + h.equip.inDays, amount: h.equip.cost, label: 'equip' });
          if (h.area.kind !== 'none') events.push({ key: 'area', type: h.area.kind, due: inst.created + h.area.inDays, bp: h.area.bp, label: 'area' });
          if (h.debt > 0) events.push({ key: 'debt', type: 'debt', due: st.clock.day + L.SHOP.debtAfterDays, amount: h.debt, label: 'debt' });
          L.business.openBusiness(st, { id: 'biz1', name: inst.name, type: inst.type, sub: inst.sub, offer: 'golden', price, down: price, finance: null, payment: 0,
            model: { rev: inst.truth.rev, cogsBp: inst.truth.cogsBp, rent: inst.truth.rent, wages: inst.truth.wages, other: inst.truth.other }, liquidation: inst.liquidation, events });
        }
      }
      if (w.chapter >= 3 && m % 12 === 0 && !P.ownedProps(st).some((p) => p.country !== 'il')) { const o = L.worldDecisions.offerOf(st, 'flat_pt'); if (o) { const q = P.buyQuote(st, o, {}); if (q.ok) { P.buy(st, o, {}); w.offerN.flat_pt = o.n; } } }
    }
    G.advance(st, L.CAL.monthDays);
    if (MARKS.includes(m + 1)) out[m + 1] = sha(st);
  }
  if (peek) peek(st);
  return out;
}
/** Every life of one rules number. → {runs: {key: hash}, lives, problems} */
export function goldenRun(L, rules) {
  const runs = {}, reached = new Set(); let lives = 0;
  for (const player of PLAYERS) for (const bg of BGS) for (let seed = 1; seed <= SEEDS; seed++) { const h = goldenLife(L, seed, bg, rules, player, (st) => { if (st.world && st.world.opened && st.world.opened[4] != null) reached.add(`${player}/${bg}/${seed}`); }); lives++; for (const k of Object.keys(h)) runs[`${player}/${bg}/${seed}/${k}`] = h[k]; }
  return { runs, lives, reached };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const L = await import('../js/lifesim/index.js'), wa = process.argv.find((x) => x.startsWith('--write='));
  if (wa) {
    const which = wa.split('=')[1], list = which === '34' ? [3, 4] : which === '5' ? [5] : which === '6' ? [6] : null;
    if (!list) { console.error('--write=34, --write=5 or --write=6'); process.exit(2); }
    if (which === '6' && L.ECON.rules !== 6) { console.error('refused: rules 6 are recorded by the code whose current rules are 6'); process.exit(2); }
    if (which === '34' && L.ECON.rules !== 4) { console.error('refused: rules 3 and 4 are recorded by the code whose current rules are 4'); process.exit(2); }
    if (which === '5' && L.ECON.rules !== 5) { console.error('refused: rules 5 are recorded by the code whose current rules are 5'); process.exit(2); }
    for (const n of list) {
      if (hasFixture(n) && !process.argv.includes('--again')) { console.error(`refused: golden-rules${n}.json exists`); process.exit(2); }
      const g = goldenRun(L, n);
      writeFileSync(FIXTURE(n), JSON.stringify({ note: `lives on rules ${n}: ${SEEDS} seeds × ${BGS.length} backgrounds × ${PLAYERS.length} frozen players × ${MONTHS} months through game.advance (story on); SHA-256 of the state at months ${MARKS.join(', ')}. Written by tools/lifesim-golden6.mjs. Do not regenerate.`, rules: n, lives: g.lives, runs: g.runs }) + '\n');
      console.log(`written: rules ${n}, ${g.lives} lives, ${Object.keys(g.runs).length} hashes`);
    }
  } else {
    let bad = 0;
    for (const n of [3, 4, 5, 6]) { if (!hasFixture(n)) continue; const f = readFixture(n), g = goldenRun(L, n), exempt = (k) => n === 6 && g.reached.has(k.split('/').slice(0, 3).join('/')), diff = Object.keys(f.runs).filter((k) => g.runs[k] !== f.runs[k] && !exempt(k));      // rules 6: a life that opened chapter 4 is no longer a rules-5 life bad += diff.length; console.log(`rules ${n}: ${Object.keys(f.runs).length - diff.length}/${Object.keys(f.runs).length} hashes identical` + (diff.length ? ' — first ' + diff[0] : '')); }
    process.exit(bad ? 1 : 0);
  }
}
