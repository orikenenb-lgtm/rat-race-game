// מסלול חיים — the reference scene "הזדמנות עסקית — חנות ראשונה" (brief v2 §13, §27). Run: node tests/lifesim_shop.test.mjs
// Pure Node. Sections: A generated once · B the view follows the contract and leaks nothing · C inspections reveal, never
// re-roll · D questions · E bargaining: fixed answers, honest odds · F buying through the ledger · G coming back later ·
// H refresh · I the advisor · J the follow-up for the story engine · K running the shop · L the 500-seed outcome table.
import * as L from '../js/lifesim/index.js';
import { mem, capital, inShop, makePilot, play, shopMove } from '../tools/lifesim-pilot.mjs';
import { shopTable } from '../tools/lifesim-shop.mjs';

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL ' + msg); } };
const eq = (a, b, msg) => { const x = JSON.stringify(a), y = JSON.stringify(b); ok(x === y, msg + (x === y ? '' : `\n     got      ${String(x).slice(0, 500)}\n     expected ${String(y).slice(0, 500)}`)); };
const { game: G, shopScene: SH, storage: ST, ledger: LG, clock: C, money: M, CAL, SHOP, sceneContract: SC } = L;
const clone = (x) => JSON.parse(JSON.stringify(x)), J = (x) => JSON.stringify(x);
const send = (st, type, more = {}) => G.dispatch(st, { type, ...more });
const inst1 = (st) => st.scenes.list['shop-1'];
const model = (i) => J([i.type, i.owner, i.truth, i.stated, i.parts, i.ask, i.floor, i.honesty, i.reason, i.hidden, i.finance, i.drift, i.after, i.liquidation]);
const reload = (st) => { const s = mem(); if (!ST.save(s, 'a', st).ok) throw new Error('save'); const r = ST.load(s, 'a'); G.resume(r.state); return r.state; };
/** propose + confirm + apply in one go (throws if any step is refused). */
function decide(st, kind, args = {}) {
  const p = send(st, 'propose', { kind, args }); if (!p.ok) return p;
  if (p.state === 'confirm') { const c = send(st, 'confirm', { id: p.proposal.id }); if (!c.ok) throw new Error('confirm ' + c.reason); }
  const a = send(st, 'apply'); if (!a.ok) throw new Error('apply ' + a.reason + ' ' + (a.error || '')); return a;
}
const ask = (st, q) => { send(st, 'talk'); const r = send(st, 'ask', { q }); send(st, 'closeDialogue'); return r; };
const SEEDS = 500;

/* ------------------------------------------------------------------ A. generated once, from the seed */
{
  let same = 0, differ = 0, whenever = 0; const asks = new Set();
  for (let s = 1; s <= SEEDS; s++) {
    const a = SH.generate(s, 1, 1000000, 0), b = SH.generate(s, 1, 1000000, 0), c = SH.generate(s, 2, 1000000, 0), d = SH.generate(s, 1, 1000000, 333);
    if (J(a) === J(b)) same++; if (model(a) !== model(c)) differ++; asks.add(a.ask);
    if (model(a) === model({ ...d, drift: { ...d.drift, day: d.drift.day == null ? null : d.drift.day - 333 } }) && d.deadline - 333 === a.deadline) whenever++;
  }
  eq([same, differ, whenever], [SEEDS, SEEDS, SEEDS], 'A the same seed and offer number give the same shop; the next offer is another shop; the day of landing changes only the dates');
  ok(asks.size > 80, 'A the shops differ between seeds (' + asks.size + ' different asking prices in 500 seeds)');
  // landing draws nothing from the world: no stream moves, no money moves
  const st = L.generateOpening(9), rng0 = J(st.rng), cash0 = st.household.cash, seq0 = st.ledger.seq;
  const r = SH.shop.enter(st, { turnId: 't1' });
  eq([r.created, J(st.rng) === rng0, st.household.cash, st.ledger.seq, C.isQueued(st, 'shop-1:expire')], [true, true, cash0, seq0, true], 'A entering generates the offer without moving any random stream of the world and without touching money; its deadline is on the clock');
  eq([SH.shop.enter(st, { turnId: 't1' }), SH.shop.enter(st, { turnId: 't2' }), st.scenes.n, inst1(st).visits], [{ ok: true, instance: 'shop-1', created: false }, { ok: true, instance: 'shop-1', created: false }, 1, 2], 'A entering again (same turn, another turn) is the same offer; a visit is counted once per turn');
  // through the real board, whenever the street is reached: the offer is generate(seed, serial, price level, day) and nothing else
  let viaBoard = 0, reached = 0; const days = new Set();
  for (let s = 1; s <= 60; s++) {
    // (a life on rules 4 rolls its way there on different days; a rules-5 life is led to the street on its fifth turn — lifesim_balance F)
    const g = L.generateOpening(s, { bg: 'middle', rules: 4 }); play(g, makePilot('decliner', { turns: 60, stopAfterScene: false }), { max: 4000 });
    const i = g.scenes.list['shop-1']; if (!i) continue; reached++; days.add(i.created);
    const want = SH.generate(s, 1, i.cpiAt, i.created);
    if (model(i) === model(want) && (i.relisted || i.deadline === want.deadline)) viaBoard++;
  }
  ok(reached >= 50 && viaBoard === reached && days.size > 5, `A ${reached} lives reached the street by their own rolls on ${days.size} different days: each met exactly the shop of its seed`);
  // every amount is a whole number of agorot; the asking price is what the paper says it is made of, rounded up to ₪500
  let ints = true, sums = true, floors = true;
  for (let s = 1; s <= SEEDS; s++) { const i = SH.generate(s, 1, 1037000, 5);
    for (const v of [i.ask, i.floor, i.truth.rev, i.truth.profit, i.stated.rev, i.stated.profit, i.parts.stock, i.parts.goodwill, i.hidden.equip.cost, i.hidden.debt, i.liquidation]) if (!Number.isSafeInteger(v)) ints = false;
    const parts = i.parts.stock + i.parts.equipment + i.parts.goodwill; if (!(i.ask >= parts && (i.ask - parts < 50000 || i.ask === M.indexed(M.S(SHOP.price.minAsk), 1037000)))) sums = false;
    if (!(i.floor < i.ask && i.floor >= M.pctBp(i.ask, 6000) && i.truth.profit === i.truth.rev - M.pctBp(i.truth.rev, i.truth.cogsBp) - i.truth.rent - i.truth.wages - i.truth.other)) floors = false; }
  ok(ints && sums && floors, 'A 500 shops at another price level: integers only; asking price = stock + equipment + goodwill (rounded up); true profit = turnover − costs');
}

/* ------------------------------------------------------------------ B. the view: follows the contract, leaks nothing */
{
  let bad = [], leak = [], blockedNoReason = 0, n = 0;
  const HIDDEN_KEYS = ['truth', 'hidden', 'floor', 'patience', 'honesty', 'ev', 'shift', 'drift', 'after', 'liquidation', 'sub'];
  const keysOf = (o, acc = new Set()) => { if (o && typeof o === 'object') for (const k of Object.keys(o)) { acc.add(k); keysOf(o[k], acc); } return acc; };
  for (let s = 1; s <= SEEDS; s++) {
    const st = inShop(s, { bg: ['rich', 'middle', 'poor'][s % 3] }), i = inst1(st);
    for (const dlg of [false, true]) {
      const v = SH.shop.view(st, 'shop-1', { dialogue: dlg }), p = SC.checkView(v); n++;
      if (p.length && bad.length < 3) bad.push(s + ': ' + p.join(' | '));
      const ks = keysOf(v); for (const k of HIDDEN_KEYS) if (ks.has(k) && leak.length < 3) leak.push(s + ' key ' + k);
      const text = J(v), told = J([v.facts, v.intro, v.cast, v.changes, v.dialogue, v.missing]);
      for (const k of ['checkedRev', 'checkedProfit', 'repair', 'rentRiseBp', 'areaBp', 'debt']) if (k in v.numbers && leak.length < 3) leak.push(s + ' numbers.' + k);
      // [life-depth] S7: the goodwill shown is the price less the stock and the equipment — three numbers on the screen, so that number is not a leak
      for (const [name, val] of [['floor', i.floor], ['true turnover', i.truth.rev], ['true profit', i.truth.profit], ['repair', i.hidden.equip.cost], ['debt', i.hidden.debt]]) {
        if (val > 0 && ![i.stated.rev, i.stated.profit, i.ask, i.parts.stock, i.parts.equipment, i.parts.goodwill, Math.max(0, i.price - i.parts.stock - i.parts.equipment)].includes(val) && told.includes(M.fmt(val))) { if (leak.length < 3) leak.push(s + ' ' + name); }
      }
      if ((i.reason !== 'debt' && text.includes('"' + i.reason + '"')) || text.includes('"' + i.honesty + '"')) { if (leak.length < 3) leak.push(s + ' reason / honesty id'); }
      for (const a of v.actions) if (a.state === 'blocked' && !a.reason) blockedNoReason++;
    }
  }
  eq([bad, leak, blockedNoReason], [[], [], 0], `B ${n} views of 500 fresh offers follow the scene contract; no hidden field and no hidden number appears; every blocked action says why`);
  const st = inShop(3, { bg: 'poor' }), v = G.sceneView(st);
  const buy = v.actions.find((a) => a.id === 'buy-cash'), inst = v.actions.find((a) => a.id === 'buy-seller');
  ok(buy.state === 'blocked' && /חסרים ₪[\d,]+ בחשבון/.test(buy.reason) && inst.state === 'blocked' && inst.reason === 'קודם צריך לשאול את ' + (v.cast[0].g === 'f' ? 'בעלת' : 'בעל') + ' החנות אם אפשר לשלם בתשלומים.', 'B a poor 18-year-old sees WHY buying is blocked: how much is missing; what to ask first');
  ok(v.points.every((p) => v.actions.some((a) => a.id === p.action)) && v.actions.filter((a) => a.essential).length >= 10 && v.actions.find((a) => a.id === 'leave').state === 'available', 'B every interaction point of the 3D scene is also a plain action in the list; the way out is always there');
  ok(v.actions.filter((a) => a.cost.money > 0 || a.cost.days > 0).every((a) => a.confirm) && v.actions.find((a) => a.id === 'inspect-books').cost.days === 3, 'B whatever costs money or days asks for a confirmation, and states the cost in advance');
  // after closing: closed view still follows the contract and only offers the way back
  decide(st, 'decline'); const cv = SH.shop.view(st, 'shop-1'); eq([SC.checkView(cv), cv.status, cv.actions.map((a) => a.id)], [[], 'closed', ['leave']], 'B a closed offer shows its result and one action: back to the board');
}

/* ------------------------------------------------------------------ C. inspections reveal what was fixed; they never re-roll */
{
  const ORDERS = [['look', 'watch', 'books', 'lease', 'tech'], ['tech', 'lease', 'books', 'watch', 'look'], ['books', 'tech', 'look', 'lease', 'watch']];
  let changed = 0, orderDiff = 0, wrongReveal = 0, feeWrong = 0, n = 0, timeWrong = 0;
  for (let s = 1; s <= SEEDS; s++) {
    const base = inShop(s, { bg: 'middle', cash: 3000000 }), m0 = model(inst1(base)), i0 = inst1(base), results = [];
    for (let o = 0; o < (s <= 120 ? 3 : 1); o++) {
      let st = clone(base); const cash0 = st.household.cash, day0 = st.clock.day; let fees = 0, days = 0;
      for (const what of ORDERS[(o + s) % 3]) { const a = decide(st, 'inspect', { what }); fees += a.result.fee; days += a.result.days; if (o === 1) st = reload(st); }
      n++; if (model(inst1(st)) !== m0) changed++;
      const v = G.sceneView(st), val = (id) => (v.facts.find((f) => f.id === id) || {}).value || '';
      results.push(J(v.facts.filter((f) => f.source !== 'owner')));
      if (st.clock.day - day0 !== days || days !== 7) timeWrong++;
      const paid = st.ledger.entries.filter((e) => e.kind === 'inspection').reduce((t, e) => t + e.lines[0][1], 0);
      if (paid !== fees || st.ledger.entries.filter((e) => e.kind === 'inspection').length !== 3) feeWrong++;
      const h = i0.hidden;
      if (!val('revenue:checked').startsWith(M.fmt(i0.truth.rev)) || !val('lease:checked').includes('נשארו ' + h.lease.monthsLeft + ' חודשים') || (h.equip.cost > 0) !== val('equip:checked').includes(M.fmt(h.equip.cost) || '!')
        || (h.debt > 0) !== val('debt:checked').includes('חוב של') || (h.area.kind === 'none') !== val('area:checked').includes('אין שינוי') || v.numbers.checkedProfit !== i0.truth.profit) wrongReveal++;
    }
    if (new Set(results).size !== 1) orderDiff++;
  }
  eq([changed, orderDiff, wrongReveal], [0, 0, 0], `C ${n} full rounds of inspections over 500 seeds (three orders, with reloads): the business behind them never changed; what is revealed is exactly what was generated, whatever the order`);
  eq([feeWrong, timeWrong], [0, 0], 'C the three paid inspections are in the ledger once each for exactly their fee, and all five took exactly their 7 days of the calendar');
  // the turnover estimate narrows honestly: look ⊃ watch ∋ truth
  let bands = true;
  for (let s = 1; s <= 200; s++) { const st = inShop(s), i = inst1(st), parse = (t) => t.match(/₪[\d,]+/g).slice(0, 2).map((x) => Number(x.replace(/[₪,]/g, '')) * 100);
    decide(st, 'inspect', { what: 'look' }); const a = parse(G.sceneView(st).facts.find((f) => f.id === 'revenue:seen').value);
    decide(st, 'inspect', { what: 'watch' }); const b = parse(G.sceneView(st).facts.find((f) => f.id === 'revenue:seen').value);
    if (!(a[0] <= b[0] && b[0] <= i.truth.rev && i.truth.rev <= b[1] && b[1] <= a[1] && b[1] - b[0] < a[1] - a[0])) bands = false; }
  ok(bands, 'C a look gives a wide turnover range, a day of counting a narrower one inside it, and the true turnover is inside both (200 seeds)');
  // an inspection that would end after the offer expires is blocked, with the reason; one that costs more than the account has, too
  const st = inShop(12, { bg: 'rich', cash: 100000 }), i = inst1(st); G.advance(st, i.deadline - st.clock.day - 2);
  const v = G.sceneView(st); eq([v.actions.find((a) => a.id === 'inspect-books').reason, v.actions.find((a) => a.id === 'inspect-look').state], ['הבדיקה תסתיים אחרי שההצעה תפוג.', 'available'], 'C two days before the deadline a three-day check is blocked and says why; a look is still possible');
  const broke = inShop(13, { bg: 'poor' }); L.ledger.post(broke, 'm0:test-drain', 'opening', 'בדיקה', [['Q:opening', broke.household.cash], ['A:cash', -broke.household.cash]]); broke.household.cash = 0;
  const pb = send(broke, 'propose', { kind: 'inspect', args: { what: 'books' } }); ok(!pb.ok && pb.reason === 'no-cash' && /חסרים/.test(pb.text) && broke.arrears.balance === 0 && broke.overdraft.balance === 0, 'C a check the account cannot pay is refused with the missing amount — it never becomes a debt');
}

/* ------------------------------------------------------------------ D. questions to the owner */
{
  let free = true, idem = true, modes = { true: 0, vague: 0, lie: 0 }, wrongMode = 0, lieEqualsTruth = 0;
  for (let s = 1; s <= SEEDS; s++) {
    const st = inShop(s), cash0 = st.household.cash, day0 = st.clock.day, seq0 = st.ledger.seq;
    send(st, 'talk'); const lines = {};
    for (const q of Object.keys(L.shopScene.shop.view(st, 'shop-1', { dialogue: true }).dialogue.options.reduce((o, x) => ({ ...o, [x.id]: 1 }), {}))) {
      const a = send(st, 'ask', { q }), snap = J(st), b = send(st, 'ask', { q });
      if (!a.ok || !b.repeat || b.line.text !== a.line.text || J(st) !== snap) idem = false; lines[q] = a.line.text;
    }
    send(st, 'closeDialogue'); const i = inst1(st);                 // (a reference into the state does not survive a dispatch: fetch it again)
    if (st.household.cash !== cash0 || st.clock.day !== day0 || st.ledger.seq !== seq0) free = false;
    for (const q of ['lease', 'equip', 'area', 'debt', 'reason']) {
      const m = i.known.said[q], badFact = q === 'reason' ? ['debt', 'failing'].includes(i.reason) : q === 'lease' ? i.hidden.lease.riseBp >= 800 : q === 'equip' ? i.hidden.equip.grade !== 'good' : q === 'area' ? i.hidden.area.kind === 'chain' : i.hidden.debt > 0;
      modes[m]++; const want = !badFact || ['straight', 'modest'].includes(i.honesty) ? 'true' : i.honesty === 'rosy' ? 'vague' : 'lie';
      if (m !== want) wrongMode++;
    }
    if (i.honesty === 'hiding' && i.hidden.debt > 0 && lines.debt.includes(M.fmt(i.hidden.debt))) lieEqualsTruth++;
  }
  // the second review, M1: every question in every shop gets an answer with Hebrew words in it, in all three forms of the
  // player (the instalments answer was empty in 300 of 300 shops), and the owner speaks in the first person
  { const empty = [], third = []; let n = 0;
    for (let seed = 1; seed <= 300; seed++) for (const gender of ['m', 'f', 'n']) {
      if (gender !== 'n' && seed > 100) continue;
      const st = inShop(seed); st.person.gender = gender;
      send(st, 'talk');
      for (const q of G.sceneView(st).dialogue.options.map((o) => o.id)) { const r = send(st, 'ask', { q }); n++; const t = r.ok ? r.line.text : '';
        if (!r.ok || !/[א-ת]{2}/.test(t) || t.trim().length < 3 || /[{}|]/.test(t)) empty.push(seed + '/' + gender + '/' + q + ': "' + t + '"');
        if (q === 'reason' && /^(יוצא|יוצאת|עובר|עוברת|התעייף|התעייפה|צריך|צריכה) /.test(t)) third.push(seed + ': ' + t); }
    }
    eq([empty.slice(0, 5), third.slice(0, 3), n >= 2500], [[], [], true], `D every question in every shop is answered in Hebrew, in the three forms of the player (${n} answers; the instalments answer used to be empty), and the owner does not speak about themselves in the third person`); }
  ok(free && idem, 'D questions cost no money and no time, and asking again gives the same answer and changes nothing (500 seeds × 7 questions)');
  eq([wrongMode, lieEqualsTruth], [0, 0], 'D how the owner answers is fixed by who he is and whether the truth hurts the sale: straight owners tell it, rosy ones dodge, hiding ones reassure');
  ok(modes.true > modes.vague && modes.vague > 100 && modes.lie > 100, 'D all three kinds of answer occur: ' + J(modes));
  // an owner's word and a checked fact are shown side by side, with their sources
  let st = null; for (let s = 1; s <= SEEDS && !st; s++) { const t = inShop(s, { bg: 'rich', cash: 500000 }); if (inst1(t).honesty === 'hiding' && inst1(t).hidden.equip.grade === 'failing') st = t; }
  ask(st, 'equip'); decide(st, 'inspect', { what: 'tech' }); const f = G.sceneView(st).facts.filter((x) => x.id.startsWith('equip:'));
  eq([f.map((x) => x.source), f[0].value.includes('כמו חדש'), f[1].value.includes('החלפה')], [['owner', 'checked'], true, true], 'D "הבעלים אומר: הציוד כמו חדש" stays on the sheet next to what the technician found');
}

/* ------------------------------------------------------------------ E. bargaining */
{
  // the answer to an offer is fixed by the model: accepted exactly when it reaches the owner's lowest price
  let wrong = 0, n = 0, reloadDiff = 0, counterBad = 0, below = 0;
  const buckets = {}; const add = (key, odds, acc) => { const b = (buckets[key] ||= { n: 0, odds: 0, acc: 0 }); b.n++; b.odds += odds; b.acc += acc ? 1 : 0; };
  for (let s = 1; s <= SEEDS; s++) for (const bp of SHOP.offerSteps) {
    const st = inShop(s), i = inst1(st), act = G.sceneView(st).actions.find((a) => a.id === 'offer-' + bp), eff = SH.effectiveFloor(i), price0 = i.price;
    const p = send(st, 'propose', { kind: 'offer', args: act.args }); const twin = reload(clone(st)); send(st, 'confirm', { id: p.proposal.id }); const a = send(st, 'apply');
    n++; if (a.result.accepted !== (act.args.amount >= eff)) wrong++;
    add('first −' + bp / 100 + '%', p.proposal.oddsBp, a.result.accepted);
    const t = decide(twin, 'offer', act.args); if (J(t.result) !== J(a.result)) reloadDiff++;
    if (!a.result.accepted) {
      if (!(a.result.counter >= eff && a.result.counter <= price0 && a.result.counter > act.args.amount && inst1(st).price === a.result.counter)) counterBad++;
      // second round: the odds now know that the first offer was refused and what the counter-offer was
      const v2 = G.sceneView(st), o2 = v2.actions.filter((x) => x.type === 'offer' && x.state === 'available')[1];
      if (o2) { const r2 = decide(st, 'offer', o2.args); add('second', o2.oddsBp, r2.result.accepted); if (r2.result.accepted !== (o2.args.amount >= eff)) wrong++; }
    }
    if (inst1(st).price < SH.effectiveFloor(inst1(st))) below++;
  }
  eq([wrong, reloadDiff, counterBad, below], [0, 0, 0, 0], `E ${n} first offers (+ second rounds) over 500 seeds: accepted exactly when the offer reaches the owner's lowest price; a reload before confirming gives the same answer; a counter-offer is between the offer and the old price and never under the lowest price`);
  // the odds shown are honest: across seeds, offers shown at X% are accepted about X% of the time
  const rows = Object.entries(buckets).map(([k, b]) => [k, b.n, Math.round(b.odds / b.n / 100), Math.round(b.acc * 100 / b.n)]);
  ok(rows.every(([k, cnt, shown, got]) => cnt >= 150 && Math.abs(shown - got) <= 6), 'E calibration [offer, n, mean odds shown %, accepted %]: ' + J(rows));
  ok(rows.find((r) => r[0] === 'first −5%')[3] > rows.find((r) => r[0] === 'first −30%')[3] + 40, 'E a small discount is usually accepted, a deep one rarely');
  // patience runs out; a low-ball costs double; an agreed price ends the talks
  let finals = 0, insults = 0, agreedBlocked = 0, agreed = 0, pat = true;
  for (let s = 1; s <= 200; s++) {
    const st = inShop(s), i = inst1(st), p0 = i.patience; let rounds = 0;
    for (let k = 0; k < 8; k++) { const r = send(st, 'propose', { kind: 'offer', args: { amount: SH.minOffer(i) } }); if (!r.ok) { if (r.reason === 'final') finals++; break; } send(st, 'confirm', { id: r.proposal.id }); send(st, 'apply'); rounds++; if (inst1(st).talks.agreed) break; }
    if (!inst1(st).talks.agreed && (inst1(st).talks.ended ? rounds > Math.ceil(p0 / 2) : rounds !== Math.ceil(p0 / 2))) pat = false;   // every low-ball costs two; an owner who was insulted may stop even sooner
    if (rounds < p0) insults++;
    const st2 = inShop(s), a = decide(st2, 'offer', { amount: Math.ceil(SH.effectiveFloor(inst1(st2)) / 10000) * 10000 });
    if (a.result && a.result.accepted) { agreed++; if (send(st2, 'propose', { kind: 'offer', args: { amount: SH.minOffer(inst1(st2)) } }).reason === 'agreed') agreedBlocked++; }
  }
  ok(finals > 150 && pat && insults > 150, 'E repeated low-balls end the bargaining after half the owner\'s patience at the latest; the last counter-offer stays as the price');
  ok(agreed > 100 && agreed === agreedBlocked, 'E once a price is agreed there is no more bargaining ("כבר סיכמתם על מחיר")');
  const bad = inShop(4); eq([send(bad, 'propose', { kind: 'offer', args: { amount: 123 } }).reason, send(bad, 'propose', { kind: 'offer', args: { amount: inst1(bad).price } }).reason, send(bad, 'propose', { kind: 'offer', args: { amount: SH.minOffer(inst1(bad)) - 10000 } }).reason, send(bad, 'propose', { kind: 'offer', args: {} }).reason], ['bad-amount', 'bad-amount', 'bad-amount', 'bad-amount'], 'E nonsense amounts are refused');
  // preparation changes the result: checked findings lower the owner's lowest price, never raise it
  let lower = 0, higher = 0, gainSum = 0, cases = 0;
  for (let s = 1; s <= SEEDS; s++) {
    const st = inShop(s, { bg: 'rich', cash: 3000000 }), f0 = SH.effectiveFloor(inst1(st)), odds0 = SH.oddsBp(inst1(st), Math.floor(inst1(st).ask * 0.8 / 10000) * 10000);
    for (const what of ['books', 'lease', 'tech', 'watch']) decide(st, 'inspect', { what });
    const i = inst1(st); if (i.status !== 'open') continue;
    const f1 = SH.effectiveFloor(i), odds1 = SH.oddsBp(i, Math.floor(i.ask * 0.8 / 10000) * 10000), shift = i.shift; cases++;
    if (f1 - shift < f0) lower++; if (f1 - shift > f0 || odds1 < odds0 - (shift > 0 ? 10000 : 0)) higher++; gainSum += f0 - (f1 - shift);
    if (SH.concessions(i) !== (G.sceneView(st).numbers.leverage)) higher++;
  }
  ok(lower > cases * 0.5 && higher === 0, `E checking pays at the table: in ${lower} of ${cases} shops the findings lowered the owner's lowest price (on average by ${M.fmt(Math.round(gainSum / cases))}), in none did they raise it; the player is told the amount`);
}

/* ------------------------------------------------------------------ F. buying, through the ledger */
{
  const st = inShop(5, { bg: 'rich', cash: 9000000 }), i = inst1(st), cash0 = st.household.cash, nw0 = L.netWorthBook(st), cnw0 = L.netWorth(st);
  const ask0 = i.ask, a = decide(st, 'buy', { pay: 'cash' }), e = st.ledger.entries.find((x) => x.kind === 'business-buy'), biz = st.assets[0], i2 = inst1(st);
  eq([a.state, e.lines, cash0 - st.household.cash, biz.book, L.netWorthBook(st), L.problems(st), LG.balance(st, 'A:business:' + biz.id)], ['returning', [['A:business:biz1', ask0], ['A:cash', -ask0]], ask0, ask0, nw0, [], ask0],
    'F cash purchase: one balanced entry (the shop in, cash out); the account fell by the price; the BOOK net worth is unchanged at that moment');
  eq([cnw0 - L.netWorth(st), L.realisable(biz) < ask0 / 2], [ask0 - L.realisable(biz), true], 'F … and the conservative net worth (the one shown and counted) fell by the price less what the shop would fetch today');
  eq([i2.status, i2.result.price, st.scenes.open, C.isQueued(st, 'shop-1:expire'), C.isQueued(st, 'biz:biz1:m1'), C.isQueued(st, 'biz:biz1:lease')], ['bought', ask0, null, false, true, true], 'F the offer is closed and its deadline removed; the first monthly result and the lease renewal are on the clock');
  // instalments to the owner: an ordinary loan of the simulation, paid on bills day
  let s2 = null; for (let s = 1; s <= 100 && !s2; s++) { const t = inShop(s, { bg: 'rich', cash: 4000000 }); if (inst1(t).finance.ok) s2 = t; }
  const j = inst1(s2); eq(send(s2, 'propose', { kind: 'buy', args: { pay: 'seller' } }).reason, 'ask-first', 'F instalments are not offered before the owner was asked');
  ask(s2, 'finance'); const c2 = s2.household.cash, p = send(s2, 'propose', { kind: 'buy', args: { pay: 'seller' } }); send(s2, 'confirm', { id: p.proposal.id }); send(s2, 'apply');
  const down = M.pctBp(j.ask, j.finance.minDownBp), loan = s2.loans.find((l) => l.kind === 'seller');
  eq([p.proposal.cost.money, c2 - s2.household.cash, loan.balance, loan.months, loan.rateBp, -LG.balance(s2, 'L:loan:' + loan.id), L.problems(s2)], [down, down, j.ask - down, j.finance.months, s2.macro.primeBp + j.finance.spreadBp, j.ask - down, []], 'F instalments: the down payment leaves the account, the rest is a debt at prime + the owner\'s spread; books balance');
  ok(p.proposal.lines.some((l) => l.includes('תשלומים של כ־' + M.fmt(loan.payment))), 'F the monthly payment was shown before confirming');
  const before = loan.balance; send(s2, 'returned'); G.advance(s2, 45); ok(s2.loans.find((l) => l.kind === 'seller').balance < before && s2.ledger.entries.some((x) => x.kind === 'loan-payment'), 'F the first instalment was paid on the next bills day');
  // blocked, each with its own reason
  const reasons = [];
  const poor = inShop(3, { bg: 'poor' }); reasons.push(send(poor, 'propose', { kind: 'buy', args: { pay: 'cash' } }).reason);
  let nf = null; for (let s = 1; s <= 100 && !nf; s++) { const t = inShop(s, { bg: 'rich', cash: 9000000 }); if (!inst1(t).finance.ok) nf = t; } ask(nf, 'finance'); reasons.push(send(nf, 'propose', { kind: 'buy', args: { pay: 'seller' } }).reason);
  const arr = clone(s2); arr.scenes.open = null; arr.assets = []; const s3 = inShop(40, { bg: 'rich', cash: 9000000 }); ask(s3, 'finance'); s3.arrangement = { balance: 1 };
  reasons.push(inst1(s3).finance.ok ? send(s3, 'propose', { kind: 'buy', args: { pay: 'seller' } }).reason : 'arrangement'); s3.arrangement = null;
  reasons.push(send(s3, 'propose', { kind: 'buy', args: { pay: 'seller', down: 5 } }).reason === 'bad-amount' || !inst1(s3).finance.ok ? 'bad-amount' : 'x');
  eq(reasons, ['no-cash', 'no-finance', 'arrangement', 'bad-amount'], 'F not enough cash, an owner who wants cash only, a running debt arrangement, a down payment under the minimum: each refused with its reason');
  // one shop at a time
  const own = clone(st); send(own, 'returned'); G.advance(own, 100); eq(SH.shop.enter(own, { turnId: 'tX' }).none, true, 'F with a shop of your own the street has no new offer for you (and says so)');
  // walking away costs nothing
  const w = inShop(6), wc = w.household.cash, ws = w.ledger.seq; decide(w, 'decline'); eq([w.household.cash, w.ledger.seq, inst1(w).status, w.assets.length, w.flow.state], [wc, ws, 'declined', 0, 'returning'], 'F walking away closes the offer and costs nothing');
}

/* ------------------------------------------------------------------ G. coming back later */
{
  // the state of the deal is kept
  const st = inShop(21, { bg: 'rich', cash: 1000000 }); ask(st, 'reason'); decide(st, 'inspect', { what: 'look' });
  const o = decide(st, 'offer', { amount: SH.minOffer(inst1(st)) }), keep = J([inst1(st).known, inst1(st).asked, inst1(st).inspections, inst1(st).offers, inst1(st).price, inst1(st).ev]);
  send(st, 'leave'); send(st, 'returned'); play(st, makePilot('decliner', { turns: st.board.turn + 2 }));
  const bv = G.boardView(st); ok(bv.openScene && bv.openScene.instance === 'shop-1' && bv.openScene.visitDays === CAL.visitDays && bv.openScene.daysLeft > 0, 'G the board shows the open offer, how many days it still stands, and what going back costs in days');
  const d0 = st.clock.day, rv = send(st, 'revisit'); send(st, 'sceneReady');
  const i = inst1(st), driftPassed = i.changes.length > 0;
  ok(rv.ok && st.clock.day === d0 + CAL.visitDays && (driftPassed || J([i.known, i.asked, i.inspections, i.offers, i.price, i.ev]) === keep) && J([i.known, i.asked, i.inspections, i.offers]) === J(JSON.parse(keep).slice(0, 4)), 'G returning two turns later: what was asked, seen and offered is all there; the trip took its day');
  // every change of price or terms between two visits comes with an explanation — 500 seeds, to the end of the offer
  let unexplained = 0, drifts = { none: 0, buyer: 0, anxious: 0 }, ends = { sold: 0, relist: 0 }, texts = 0, shownOnce = 0, signals = 0;
  for (let s = 1; s <= SEEDS; s++) {
    const t = inShop(s); drifts[inst1(t).drift.kind]++; ends[inst1(t).after]++;
    decide(t, 'offer', { amount: SH.minOffer(inst1(t)) });            // a refused low-ball: now the standing price can move both ways
    send(t, 'leave'); send(t, 'returned'); const k = inst1(t);        // advance() below works in place, so this reference stays valid
    let last = J([k.price, k.shift, k.deadline, k.status]), seen = 0;
    for (let d = 0; d < 110 && t.scenes.open; d += 3) {
      G.advance(t, 3); const now = J([k.price, k.shift, k.deadline, k.status]);
      if (now !== last) { if (k.changes.length === seen) unexplained++; last = now; }
      seen = k.changes.length;
    }
    if (k.status === 'open') unexplained++;
    texts += k.changes.length; if (k.changes.every((c) => typeof c.text === 'string' && c.text.length > 15 && Number.isInteger(c.day))) shownOnce++;
    if (t.signals.some((x) => x.id === 'shop-1:expired' && x.type === 'shop.expired')) signals++;
    if (L.problems(t).length) unexplained++;
    if ((k.drift.kind !== 'none') !== k.changes.some((c) => c.day === k.drift.day)) unexplained++;
    if (k.after === 'relist' ? !(k.relisted && k.changes.length >= 2) : k.relisted) unexplained++;
  }
  eq([unexplained, shownOnce, signals], [0, SEEDS, SEEDS], `G 500 offers left alone until they ended: every change of price, flexibility or deadline came with an explanation on its own day (${texts} explanations); each ended "sold to someone else" with a signal`);
  ok(drifts.none > 150 && drifts.buyer > 60 && drifts.anxious > 60 && ends.sold > 200 && ends.relist > 120, 'G all the ways an offer can drift and end occur: ' + J(drifts) + ' ' + J(ends));
  // the explanation is shown on the next visit and then counts as seen
  let t = null; for (let s = 1; s <= SEEDS && !t; s++) { const x = inShop(s); if (inst1(x).drift.kind === 'anxious') t = x; }
  const p0 = inst1(t).price; send(t, 'leave'); send(t, 'returned'); G.advance(t, inst1(t).drift.day - t.clock.day);
  send(t, 'revisit'); send(t, 'sceneReady'); const v1 = G.sceneView(t), k = inst1(t);
  eq([v1.changes.length, k.price < p0, v1.changes[0].includes(M.fmt(k.price)), v1.facts[0].value.includes('המחיר המבוקש היה')], [1, true, true, true], 'G "עבר זמן ואין קונה — המחיר ירד ל־…": shown on the visit after it happened, with the new price');
  send(t, 'leave'); send(t, 'returned'); send(t, 'revisit'); send(t, 'sceneReady'); eq(G.sceneView(t).changes, [], 'G …and not repeated on the visit after that');
  // a new offer only after a quiet period, and it is another shop
  const u = inShop(30); decide(u, 'decline'); send(u, 'returned'); const m1 = model(inst1(u));
  eq(SH.shop.enter(u, { turnId: 'a' }).none, true, 'G right after an offer closed the street has nothing new');
  G.advance(u, SHOP.cooldownDays); const e2 = SH.shop.enter(u, { turnId: 'b' }); ok(e2.created && e2.instance === 'shop-2' && model(u.scenes.list['shop-2']) !== m1 && !L.problems(u).length, 'G after the quiet period a new, different shop is offered');
}

/* ------------------------------------------------------------------ H. refresh never changes anything */
{
  let diff = 0, n = 0;
  for (let s = 1; s <= 100; s++) {
    const style = ['careful', 'haggler', 'naive'][s % 3], ref = inShop(s, { bg: 'rich', cash: 6000000 }), pilot = makePilot(style, { turns: 0 });
    const total = play(ref, pilot); const cut = 1 + (s * 7) % Math.max(1, total - 1), cut2 = 1 + (s * 13) % Math.max(1, total - 1);
    let st = inShop(s, { bg: 'rich', cash: 6000000 });
    for (let k = 0; k < total + 5; k++) {
      if (k === cut || k === cut2) { const v0 = st.flow.cur && st.flow.state === 'scene-active' ? J(G.sceneView(st)) : null; st = reload(st); n++; if (v0 && st.flow.state === 'scene-active' && J(G.sceneView(st)) !== v0) diff++; }
      const a = pilot(st); if (!a) break; G.dispatch(st, a);
    }
    if (J(st) !== J(ref)) diff++;
  }
  eq(diff, 0, `H 100 scenes played by three kinds of player with ${n} reloads at arbitrary moments: the same view after each reload and the same final state as without`);
}

/* ------------------------------------------------------------------ I. the advisor inside the scene */
{
  const st = inShop(14, { bg: 'middle' }), q0 = st.advisor.quota - st.advisor.used;
  const p = send(st, 'propose', { kind: 'consult' });
  ok(p.state === 'confirm' && p.proposal.lines[0].includes('כדאי לי לקנות') && p.proposal.lines[1].includes(String(q0)) && st.advisor.used === 0, 'I before sending: the question, the quota and a confirmation — nothing is consumed yet');
  const c = clone(st); send(c, 'cancel'); eq(c.advisor.used, 0, 'I cancelling consumes nothing');
  send(st, 'confirm', { id: p.proposal.id }); const mid = clone(st), a = send(st, 'apply');
  eq([a.result.consumed, st.advisor.used, st.flow.state, Object.keys(a.result.answer).sort()], [1, 1, 'scene-active', ['assumptions', 'missing', 'options', 'risk', 'snapshot', 'topic', 'upside']], 'I one question consumed; the answer has situation, upside, risk, what is missing and options');
  const rep = SH.shop.apply(st, 'shop-1', mid.flow.cur.pending, {}); eq([rep.repeat, st.advisor.used, send(st, 'propose', { kind: 'consult' }).reason], [true, 1, 'same-question'], 'I a double click or a repeat consumes nothing; the same question with no new knowledge is not sold twice');
  ok(G.sceneView(st).advice && G.sceneView(st).advice.topic === 'shop', 'I the answer stays on the sheet');
  // the advisor speaks only from what the player knows
  const i = inst1(st), txt = J(a.result.answer);
  ok(txt.includes(M.fmt(i.stated.profit)) && txt.includes('עוד לא נבדק') && (i.truth.profit === i.stated.profit || !txt.includes(M.fmt(i.truth.profit) + ' ')) && !txt.includes(M.fmt(i.floor)), 'I it quotes the owner\'s figures as unverified and names what was not checked; no hidden number appears');
  decide(st, 'inspect', { what: 'look' }); const p2 = send(st, 'propose', { kind: 'consult' }); ok(p2.ok && p2.proposal.id !== p.proposal.id, 'I after learning something new the question can be asked again (a new question)');
  send(st, 'cancel'); st.advisor.used = st.advisor.quota; eq(send(st, 'propose', { kind: 'consult' }).reason, 'no-quota', 'I with no questions left the action is blocked');
}

/* ------------------------------------------------------------------ J. the follow-up for the story engine */
{
  const st = inShop(5, { bg: 'rich', cash: 9000000 }); decide(st, 'inspect', { what: 'tech' }); const d0 = st.clock.day; decide(st, 'buy', { pay: 'cash' }); send(st, 'returned');
  const sg = st.signals.find((x) => x.type === 'shop.bought');
  eq([sg.id, sg.day, Object.keys(sg.data).sort(), sg.data.checked, C.isQueued(st, 'shop-1:fu')], ['shop-1:bought', d0, ['asset', 'checked', 'instance', 'offers', 'pay', 'price'], ['equip'], true], 'J buying emits a neutral descriptor (ids, numbers, what was checked — no text, no judgement) and schedules the follow-up');
  const seen = []; const hooks = { story: (s, ctx) => { seen.push([s.month, s.signals.filter((x) => x.type === 'shop.followup').length]); } };
  G.advance(st, SHOP.followUpDays.bought - 1, { hooks }); const early = st.signals.filter((x) => x.type === 'shop.followup').length;
  G.advance(st, 1, { hooks }); G.advance(st, 80, { hooks });
  const fu = st.signals.filter((x) => x.type === 'shop.followup');
  eq([early, fu.length, fu[0].day, fu[0].data, C.isDone(st, 'shop-1:fu')], [0, 1, d0 + SHOP.followUpDays.bought, { instance: 'shop-1', outcome: 'bought', asset: 'biz1' }, true], 'J the follow-up descriptor appears on its day, exactly once, however time was advanced');
  ok(seen.length >= 3 && seen[seen.length - 1][1] === 1, 'J the story hook of the following month can read it in state.signals (CONTRACT-story §7)');
  const w = inShop(6); decide(w, 'decline'); send(w, 'returned'); G.advance(w, 200);
  const types = w.signals.map((x) => x.type); const wf = w.signals.find((x) => x.type === 'shop.followup');
  eq([types, wf.data.outcome, ['sold', 'relist'].includes(wf.data.after), wf.day - w.signals[0].day], [['shop.declined', 'shop.followup'], 'declined', true, SHOP.followUpDays.declined], 'J walking away: a descriptor now, and three weeks later what became of the shop');
  ok(J(st.signals).length < 2000 && !/[א-ת]/.test(J(st.signals)), 'J descriptors carry no Hebrew text: the wording belongs to the story team');
}

/* ------------------------------------------------------------------ K. running the shop */
{
  // two years of an owned shop: every month once, every hidden fact on its day, the books agree with the shop's own totals
  let bad = [], shops = 0, monthsSeen = 0, eventsSeen = { lease: 0, equip: 0, chain: 0, anchor: 0, debt: 0 }, agree = 0, judged = 0, debtSaved = 0;
  for (let s = 1; s <= 90; s++) {
    const st = inShop(s, { bg: 'middle', cash: 30000000 }), i = inst1(st);
    if (s % 2) decide(st, 'inspect', { what: 'books' });                           // half of the buyers check the books (a checked supplier debt does not transfer)
    decide(st, 'buy', { pay: 'cash' }); send(st, 'returned'); send(st, 'plan', { choice: { plan: { extra: 0, study: 0, side: 1, people: 1 } } });
    const a = st.assets[0], buyDay = st.clock.day, rows = [];
    for (let left = 24 * 30 + 1; left > 0;) { const d = Math.min(left, 1 + (s * 17 + left) % 55); rows.push(...G.advance(st, d).processed); left -= d; if (L.problems(st).length) { bad.push(s + ' ' + L.problems(st)[0]); break; } }
    shops++;
    const ms = rows.filter((r) => r.kind === 'biz-month'); monthsSeen += ms.length;
    if (ms.length !== 24 || ms.some((r, k) => r.id !== 'biz:biz1:m' + (k + 1) || r.day !== buyDay + 30 * (k + 1))) bad.push(s + ' months');
    const h = i.hidden, want = { lease: i.created + h.lease.monthsLeft * 30 <= st.clock.day, equip: h.equip.cost > 0 && i.created + h.equip.inDays <= st.clock.day, area: h.area.kind !== 'none' && i.created + h.area.inDays <= st.clock.day, debt: h.debt > 0 && !(s % 2) };
    for (const key of ['lease', 'equip', 'area', 'debt']) { const got = rows.filter((r) => r.id === 'biz:biz1:' + key); if (got.length !== (want[key] ? 1 : 0)) bad.push(s + ' event ' + key + ' ×' + got.length); else if (got.length) eventsSeen[key === 'area' ? h.area.kind : key]++; }
    if (h.debt > 0 && s % 2) debtSaved++;
    // the ledger and the shop agree
    let income = 0, costs = 0; for (const m of Object.keys(st.ledger.archive).concat(st.ledger.entries.map((e) => e.m))) void m;
    const tot = {}; for (const mth of new Set([...Object.keys(st.ledger.archive).map(Number), ...st.ledger.entries.map((e) => e.m)])) { const t = LG.monthTotals(st, mth); for (const k in t) tot[k] = (tot[k] || 0) + t[k]; }
    income = -(tot['I:business'] || 0); for (const k in tot) if (k.startsWith('X:business:') && k !== 'X:business:inspection') costs += tot[k];
    if (income !== a.total.rev) bad.push(s + ' turnover in the ledger ' + income + ' ≠ ' + a.total.rev);
    // the truth() of the table is what the simulation then pays (season, effort and prices move it a little)
    const t = SH.truth(i, a.price, { debtTransfers: !(s % 2), buyDay }), real = a.total.net - a.total.oneOff;
    if (Math.abs(t.net) > 1500000) { judged++; if (Math.sign(t.net) === Math.sign(real) && Math.abs(real - t.net) < Math.max(900000, Math.abs(t.net) * 0.35)) agree++; }
  }
  eq(bad, [], `K ${shops} shops run for two years with jumps of 1–55 days: ${monthsSeen} monthly results, each once and on its day; hidden facts arrived once, on their days: ${J(eventsSeen)}; the ledger's turnover equals the shop's own total`);
  ok(debtSaved > 5 && eventsSeen.debt > 5, `K a supplier debt found by the accountant (${debtSaved} shops) did not pass to the buyer; one that was not checked (${eventsSeen.debt}) arrived as a bill`);
  ok(judged > 50 && agree >= judged * 0.9, `K the table's "truth" of a deal is what the running shop then delivers: ${agree}/${judged} within tolerance`);
  // the owner's time matters, and the player is told
  const mk = (side) => { const st = inShop(5, { bg: 'middle', cash: 12000000 }); st.plan = { apply: 'service' }; decide(st, 'buy', { pay: 'cash' }); send(st, 'returned'); send(st, 'plan', { choice: { plan: { extra: 0, study: 0, side, people: 0 } } }); return st; };
  const z = mk(0), one = mk(1), three = mk(3); let told = false;
  for (const st of [z, one, three]) for (let k = 0; k < 4; k++) { const r = G.advance(st, 30); if (st === z && r.processed.some((x) => (x.text || '').includes('לא הקדשת זמן לחנות'))) told = true; }
  ok(z.assets[0].total.rev < one.assets[0].total.rev && one.assets[0].total.rev < three.assets[0].total.rev && told && one.time.plan.side === 1, 'K a shop without a block of its owner\'s time sells less, with more blocks a little more; the monthly line says so');
  eq([z.assets[0].history.length, L.business.monthResult(z, z.assets[0]).k], [4, 5], 'K the shop keeps its monthly history; the next result can be previewed');
  // closing
  const cst = mk(1); G.advance(cst, 200); const a = cst.assets[0], q = L.business.closeQuote(cst, a.id), cash0 = cst.household.cash;
  const r = L.business.closeBusiness(cst, a.id); eq([r.ok, cst.household.cash - cash0, a.status, a.book, LG.balance(cst, 'A:business:biz1'), L.problems(cst), L.business.closeBusiness(cst, a.id).reason, cst.signals.some((x) => x.type === 'business.closed')], [true, q.proceeds - q.lease, 'closed', 0, 0, [], 'closed', true], 'K closing: stock and equipment sold, the lease ended, the rest written off, once');
  const m0 = cst.assets[0].months; G.advance(cst, 90); eq([cst.assets[0].months, cst.clock.items.length], [m0, 0], 'K a closed shop posts no more results');
}

/* ------------------------------------------------------------------ L. the 500-seed outcome table */
{
  const t = shopTable({ seeds: SEEDS }), o = t.offers, v = o.verdictAtAskPct, S = t.styles;
  console.log('   offers at the asking price  good/fair/poor/loss %: ' + [v.good, v.fair, v.poor, v.loss].join(' / ') + '   · at the owner\'s lowest price: ' + ['good', 'fair', 'poor', 'loss'].map((k) => o.verdictAtOwnerFloorPct[k]).join(' / '));
  for (const k of ['naive', 'haggler', 'careful']) console.log(`   ${k.padEnd(8)} bought ${S[k].boughtPct}% · good/fair/poor/loss of bought: ${['good', 'fair', 'poor', 'loss'].map((x) => S[k].verdictOfBoughtPct[x]).join(' / ')} · median gain ₪${S[k].gainMedian} · paid ${S[k].paidOfAskPctMedian}% of asking · fees ₪${S[k].feesMedian} · ${S[k].daysMedian} days`);
  ok(v.good >= 20 && v.good <= 60 && v.fair >= 15 && v.poor + v.loss >= 15 && v.loss >= 5 && v.loss <= 30, 'L not all good deals and not all bad: at the asking price ' + J(v));
  ok(o.losingShopsPct > 2 && o.overstatedPct > 30 && o.overstatedPct < 80 && o.withHiddenUpsidePct > 10, `L the owner's paper overstates the profit in ${o.overstatedPct}% of the shops, ${o.losingShopsPct}% really lose money, ${o.withHiddenUpsidePct}% hide an upside`);
  ok(S.naive.gainMedian < S.haggler.gainMedian && S.haggler.gainMedian < S.careful.gainMedian && S.careful.verdictOfBoughtPct.loss < S.naive.verdictOfBoughtPct.loss / 3 && S.careful.priceNotBackInTwoYearsPct < S.naive.priceNotBackInTwoYearsPct,
    `L preparation decides the result, not the dice: median two-year gain naive ₪${S.naive.gainMedian} < haggler ₪${S.haggler.gainMedian} < careful ₪${S.careful.gainMedian}`);
  ok(S.careful.boughtPct > 40 && S.careful.declinedPct > 10 && S.careful.priceNotBackInTwoYearsPct > 5 && S.careful.feesMedian > 0 && S.careful.daysMedian >= 7, `L care is not a guarantee and not free: the careful player walks away from ${S.careful.declinedPct}%, pays ₪${S.careful.feesMedian} and ${S.careful.daysMedian} days, and ${S.careful.priceNotBackInTwoYearsPct}% of what he buys still does not return its price in two years`);
  eq([S.naive.unhealthy, S.haggler.unhealthy, S.careful.unhealthy, S.decliner.unhealthy, S.decliner.leftOpenPct], [0, 0, 0, 0, 100], 'L 2,000 played scenes: every final state healthy; the player who only looks leaves every offer open');
  const A = t.atAge18; ok(A.rich.canPayAskInCashPct > A.middle.canPayAskInCashPct && A.middle.canPayTheDownPaymentPct > A.poor.canPayTheDownPaymentPct, `L on day 5 of the game, without test capital: cash for the asking price rich ${A.rich.canPayAskInCashPct}% / middle ${A.middle.canPayAskInCashPct}% / poor ${A.poor.canPayAskInCashPct}%; the down payment ${A.rich.canPayTheDownPaymentPct}% / ${A.middle.canPayTheDownPaymentPct}% / ${A.poor.canPayTheDownPaymentPct}%`);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
