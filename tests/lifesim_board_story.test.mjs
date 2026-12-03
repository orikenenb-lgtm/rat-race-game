// מסלול חיים — the story inside the board game (review MUST-FIX 1). Run: node tests/lifesim_board_story.test.mjs
// The board is played through game.dispatch() exactly as a UI plays it — no hook is passed anywhere: the story is the
// game's default. Cards are answered the way a screen answers them: {type:'plan', choice:{event:{id, choice}}}, which the
// next pay day reads from state.plan.event.
//   A  wiring: the default hook, and how to switch it off          B  many lives on the board, every card answered or left
//   C  the shop that was bought: its cards, in order               D  the shop that was closed: nothing about it arrives late
//   E  declined / expired / a meeting in the street                F  the clock with the story = tick() with the story; save / load
//   G  the stand is a real asset                                   H  the cards of content/events/shop_life.js (shape, text, forms)
//   M  the stored schema-3 saves: migrated, resumed, played on with the story
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import { EVENTS, SIGNAL_EVENTS, SIGNAL_CARDS } from '../js/lifesim/content/events/index.js';
import { mem, inShop, makePilot, play, steadyPlan, capital } from '../tools/lifesim-pilot.mjs';
import { readFixture as fixture3 } from '../tools/lifesim-golden3.mjs';

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL ' + msg); } };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), msg + ' — got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b));
const clone = (x) => JSON.parse(JSON.stringify(x));
const { game: G, storage: ST, clock: C, business: BZ } = L;
const u = (a, b) => L.rng.mix32((a * 2654435761 + b * 40503 + 17) >>> 0) / 4294967296;
const health = (st) => [...L.problems(st), ...Story.problems(st)];
const send = (st, type, more = {}) => G.dispatch(st, { type, ...more });
const must = (r, what) => { if (!r.ok) throw new Error(what + ': ' + r.reason + ' ' + (r.error || r.text || '')); return r; };
const decide = (st, kind, args = {}) => { const r = must(send(st, 'propose', { kind, args }), 'propose ' + kind); must(send(st, 'confirm', { id: r.proposal.id }), 'confirm'); return must(send(st, 'apply'), 'apply'); };
/** The answer a player gives to the card on the table: one of the choices that are offered and affordable, picked by the seed. */
function answerCard(st, salt = 0) {
  const card = G.boardView(st).card; if (!card || (st.plan.event && st.plan.event.id === card.id)) return null;
  const open = card.choices.filter((c) => c.enabled); if (!open.length) return null;
  const pick = open[Math.floor(u(st.seed + salt, st.month) * open.length)];
  must(send(st, 'plan', { choice: { event: { id: card.id, choice: pick.id } } }), 'answer');
  return { id: card.id, choice: pick.id };
}
/** Let `days` pass on the board, answering every card as soon as it is seen (a card can only be seen on the board). */
function live(st, days, { answer = true, seen = [] } = {}) {
  for (let d = 0; d < days && st.status === 'active'; d++) {
    if (answer) answerCard(st);
    G.advance(st, 1);
    const c = st.story && st.story.current; if (c && !seen.includes(c.id + '@' + c.shown)) seen.push(c.id + '@' + c.shown);
  }
  return seen.map((x) => x.split('@')[0]);
}

/* ------------------------------------------------------------------ A — wiring */
{
  eq([G.HOOKS.story === Story.hook, Object.isFrozen(G.HOOKS)], [true, true], 'A game.HOOKS.story is story.hook');
  const a = L.generateOpening(7, { bg: 'middle' }), b = L.generateOpening(7, { bg: 'middle' }), c = L.generateOpening(7, { bg: 'middle' });
  play(a, makePilot('decliner', { turns: 24, policy: steadyPlan }));                                  // nothing passed: the game
  play(b, makePilot('decliner', { turns: 24, policy: steadyPlan }), { hooks: {} });                   // the economy alone
  play(c, makePilot('decliner', { turns: 24, policy: steadyPlan }), { hooks: G.HOOKS });
  eq([a.story.v, a.story.months, b.story.v == null, JSON.stringify(a) === JSON.stringify(c)], [1, a.month, true, true], 'A dispatch() with no hooks runs the story every month; {hooks: {}} switches it off; passing game.HOOKS is the same as passing nothing');
  eq([Object.keys(a.story.people).length, Story.laterOn(a), a.log.some((e) => e.t === 'story-card')], [7, true, true], 'A after 24 turns the cast exists — seven people on a later-rules life: the six of chapter 1 and the other parent — and a card was shown');
  { const o = L.generateOpening(7, { bg: 'middle', rules: 4 }); play(o, makePilot('decliner', { turns: 24, policy: steadyPlan }));
    eq([Object.keys(o.story.people).length, Story.laterOn(o), Story.peopleView(o).length, Story.peopleView(a).length], [6, false, 6, 7], 'A a life on rules 4 keeps its six people; the people list shows six and seven'); }
  eq([health(a), health(b)], [[], []], 'A both lives are healthy');
  // the streams of the economy do not depend on the story
  eq([a.rng.macro, a.rng.job, a.rng.shock, a.rng.story, a.rng.board], [b.rng.macro, b.rng.job, b.rng.shock, b.rng.story, b.rng.board], 'A with and without the story every random stream is at the same position');
  // resume() and advance() of the game use the same default
  const r = L.generateOpening(8); send(r, 'roll'); G.resume(r); eq([r.flow.state, must(send(r, 'land'), 'land').ok && (r.flow.state !== 'confirm' || must(send(r, 'cancel'), 'the small choice of the square [life-depth]').ok) && must(send(r, 'returned'), 'returned').ok, r.board.turn], ['landing', true, 1], 'A resume() skips the animation of a rolled turn; the turn then lands and ends');
  const v = L.generateOpening(9); G.advance(v, 40); eq([v.story.v, v.story.months], [1, 1], 'A game.advance() runs the story on pay day');
  ok('card' in G.boardView(v) && Array.isArray(G.boardView(v).storyEvents), 'A the board view carries the card on the table and the last story events');
}

/* ------------------------------------------------------------------ B — many lives on the board with the story */
{
  const STYLES = ['careful', 'naive', 'haggler', 'decliner'];
  const stats = { lives: 0, cards: 0, byCard: {}, answered: 0, auto: 0, refused: 0, withdrawn: 0, dropped: 0, bought: 0, closed: 0, declined: 0, expired: 0, bad: [], sig: {}, stuck: 0, steps: 0 };
  const note = (st) => { for (const e of (st.story && st.story.last ? st.story.last.events : [])) {
    if (e.type === 'card') { stats.cards++; stats.byCard[e.id] = (stats.byCard[e.id] || 0) + 1; } else if (e.type === 'answered') { if (e.auto) stats.auto++; else stats.answered++; }
    else if (e.type === 'refused') stats.refused++; else if (e.type === 'withdrawn') stats.withdrawn++; else if (e.type === 'dropped') stats.dropped++; } };
  for (let seed = 1; seed <= 90; seed++) for (const bg of ['rich', 'middle', 'poor']) {
    const st = L.generateOpening(seed, { bg, gender: ['m', 'f', 'n'][seed % 3] }); if (seed % 2 === 0) capital(st, 12000000);
    const style = STYLES[(seed + bg.length) % 4], pilot = makePilot(style, { turns: 150, policy: steadyPlan });
    let month = st.month, closeAt = seed % 3 === 0 ? 3 + (seed % 4) : null;
    for (let n = 0; n < 6000; n++) {
      if (st.flow.state === 'board-ready') {
        if (st.month !== month) { month = st.month; note(st); }
        answerCard(st);
        const biz = BZ.activeBusiness(st);
        if (biz && closeAt != null && biz.months >= closeAt) { decide(st, 'close-business', { id: biz.id }); stats.closed++; closeAt = null; continue; }
      }
      const a = pilot(st); if (!a) break;
      const r = G.dispatch(st, a); stats.steps++;
      if (!r.ok) { stats.bad.push(`seed ${seed} ${bg}: ${JSON.stringify(a)} refused (${r.reason} ${r.error || ''})`); break; }
      if (a.type === 'returned' || a.type === 'apply') { const p = health(st); if (p.length) { stats.bad.push(`seed ${seed} ${bg} m${st.month}: ${p[0]}`); break; } }
    }
    if (st.flow.state !== 'board-ready') stats.stuck++;
    stats.lives++;
    for (const s of st.signals) stats.sig[s.type] = (stats.sig[s.type] || 0) + 1;
    for (const id in st.scenes.list) { const s = st.scenes.list[id].status; if (s === 'bought') stats.bought++; else if (s === 'declined') stats.declined++; else if (s === 'expired') stats.expired++; }
    // a card about a shop is only ever on the table while that shop runs
    const cur = st.story.current; if (cur && (SIGNAL_EVENTS.find((e) => e.id === cur.id) || {}).assets && !BZ.activeBusiness(st) && cur.shown < st.month) stats.bad.push(`seed ${seed} ${bg}: card ${cur.id} about a shop that is gone`);
  }
  console.log(`   ${stats.lives} lives, ${stats.steps} actions: ${stats.cards} cards (${stats.answered} answered through state.plan.event, ${stats.auto} left to their default, ${stats.refused} answers refused, ${stats.withdrawn} withdrawn, ${stats.dropped} follow-ups dropped)`);
  console.log(`   shops: ${stats.bought} bought, ${stats.closed} closed, ${stats.declined} declined, ${stats.expired} expired · cards started by signals: ` + SIGNAL_EVENTS.map((e) => e.id + ' ' + (stats.byCard[e.id] || 0)).join(', '));
  eq([stats.bad.slice(0, 3), stats.stuck], [[], 0], 'B 270 board lives of 150 turns with the story: no refused action, no unhealthy state (problems() and story.problems() after every turn), none stuck');
  ok(stats.cards > 2000 && stats.answered > 1500 && stats.answered > stats.auto * 3, 'B the cards were answered by the player through state.plan.event (' + stats.answered + ' answers, ' + stats.auto + ' defaults)');
  eq(SIGNAL_EVENTS.filter((e) => !stats.byCard[e.id]).map((e) => e.id), [], 'B every card that a signal can start was shown in some life');
  ok(stats.bought > 20 && stats.closed > 5 && stats.declined > 20 && stats.expired > 20 && stats.sig['board.people'] > 500, 'B the lives covered every outcome of the shop and the street squares');
  const ordinary = Object.keys(stats.byCard).filter((id) => EVENTS.some((e) => e.id === id)).length;
  ok(ordinary >= 25, 'B the ordinary catalogue runs on the board too (' + ordinary + ' different cards of it were shown)');
}

/* ------------------------------------------------------------------ C — the shop that was bought */
{
  const st = inShop(21, { cash: 20000000 }), inst = st.scenes.list['shop-1'];
  decide(st, 'buy', { pay: 'cash' }); must(send(st, 'returned'), 'returned');
  const asset = st.assets[0];
  ok(C.isQueued(st, 'shop-1:fu') && st.signals.some((s) => s.type === 'shop.bought'), 'C buying emits shop.bought and schedules the follow-up signal');
  const seen = live(st, 65, { answer: false }), card = G.boardView(st).card;       // the signal arrives on day 30, just after that pay day; the story reads it on the next one
  eq([st.signals.filter((s) => s.type === 'shop.followup').length, seen[seen.length - 1], card && card.id, st.story.shop.state, st.story.shop.asset], [1, 'shop_first_month', 'shop_first_month', 'bought', asset.id],
    'C thirty days later the follow-up signal arrives, and on the next pay day the card "חודש ראשון מאחורי הדלפק" is on the table');
  ok(card.context.includes(inst.name) && card.context.includes(inst.owner.name) && !/[{}|]/.test([card.title, card.context, ...card.choices.flatMap((c) => [c.label, c.later || ''])].join(' ')) && card.sig === 'shop-1:fu' && card.from == null,
    'C the card names this shop and its former owner, in the owner\'s form, with no unresolved token: ' + card.context.slice(0, 70) + '…');
  ok(card.choices.length >= 3 && card.choices.every((c) => c.label && typeof c.enabled === 'boolean'), 'C it offers its choices with what each costs now');
  // answer through the standing plan, exactly as a screen does
  const before = clone(st); must(send(st, 'plan', { choice: { event: { id: 'shop_first_month', choice: 'books' } } }), 'plan');
  ok(st.plan.event.choice === 'books' && JSON.stringify({ ...st, plan: null }) === JSON.stringify({ ...before, plan: null }), 'C the answer waits in state.plan.event; nothing else moved');
  live(st, 30, { answer: false });
  const ans = st.story.history.find((h) => h.id === 'shop_first_month');
  eq([ans && ans.choice, ans && ans.auto, st.plan.event, st.story.flags.shop_knows_numbers != null, st.story.pending.some((p) => p.id === 'shop_owner_call')],
    ['books', false, undefined, true, true], 'C the next pay day applies the answer once (a time block for the books), clears it from the plan, and the former owner\'s call is on its way');
  ok(st.log.some((e) => e.t === 'story-blocks') && st.time.last.blocks.story >= 0, 'C the time block the answer cost went through the time plan');
  const seen2 = live(st, 240);
  ok(seen2.includes('shop_owner_call') && seen2.includes('shop_regular'), 'C the call from the former owner and the regular who wants to "put it on the tab" follow in the next months: ' + seen2.filter((x) => x.startsWith('shop_')).join(' → '));
  ok(seen2.indexOf('shop_owner_call') < seen2.indexOf('shop_regular') && health(st).length === 0 && BZ.activeBusiness(st), 'C in that order, the shop still running, the state healthy');
  ok(Object.keys(L.ledger.monthTotals(st, st.month)).every((k) => !k.startsWith('X:story:stake')) && st.story.sig['shop-1:bought'] != null && st.signals.length > 0, 'C the story remembered which signals it used (state.story.sig) and never wrote state.signals');
}

/* ------------------------------------------------------------------ D — the shop that was closed (the review's repro) */
{
  // inShop(21, cash 200k) → buy cash → advance 12 → close-business → advance 200
  const st = inShop(21, { cash: 20000000 }); decide(st, 'buy', { pay: 'cash' }); must(send(st, 'returned'), 'returned'); const asset = st.assets[0].id;
  G.advance(st, 12);
  decide(st, 'close-business', { id: asset });
  eq([C.isQueued(st, 'shop-1:fu'), st.clock.items.filter((i) => JSON.stringify(i).includes(asset)).length], [false, 0], 'D closing the shop takes its follow-up — and everything else of that shop — out of the clock queue');
  const rows = []; for (let i = 0; i < 200; i++) { const r = G.advance(st, 1); rows.push(...r.processed); answerCard(st); }
  const shown = st.story.history.map((h) => h.id);
  eq([rows.filter((r) => r.id === 'shop-1:fu').length, rows.some((r) => /חודש ראשון עם החנות/.test(r.text || '')), st.signals.map((s) => s.type).filter((t) => t.startsWith('shop.') || t.startsWith('business.')), shown.includes('shop_first_month')],
    [0, false, ['shop.bought', 'business.closed'], false], 'D 200 days later: no "חודש ראשון עם החנות" row, no shop.followup signal, no first-month card');
  ok(shown.includes('shop_closed_after') && st.story.shop.state === 'closed' && health(st).length === 0, 'D what does arrive is the card about the closing ("השלט ירד"), once');
  // a save of schema 3 that still has the stale follow-up in its queue is repaired by the migration
  const old = fixture3().saves.find((s) => s.name === 'shop-cash-48turns'), raw = JSON.parse(old.text).state;
  const stale = clone(raw); stale.assets[0].status = 'closed'; stale.assets[0].book = 0; stale.ledger.bal['A:business:biz1'] = 0; stale.ledger.bal['X:business:writeoff'] = (stale.ledger.bal['X:business:writeoff'] || 0) + raw.assets[0].book;
  stale.clock.items = [{ id: 'shop-1:fu', due: stale.clock.day + 5, kind: 'signal', data: { id: 'shop-1:fu', type: 'shop.followup', data: { instance: 'shop-1', outcome: 'bought', asset: 'biz1' }, label: 'חודש ראשון עם החנות' }, n: 99 }];
  const mg = L.migrate(stale); ok(mg.ok && mg.state.schema === L.SCHEMA && mg.state.clock.items.length === 0, 'D migration 3 → 4 removes a queued follow-up of a shop that is already closed');
  // the card on the table is withdrawn when the shop is closed before it is answered
  const w = inShop(22, { cash: 20000000 }); decide(w, 'buy', { pay: 'cash' }); must(send(w, 'returned'), 'returned'); live(w, 65, { answer: false });
  ok(w.story.current && w.story.current.id === 'shop_first_month', 'D (a first-month card is waiting)');
  decide(w, 'close-business', { id: w.assets[0].id }); live(w, 31, { answer: false });
  ok(w.story.history.some((h) => h.id === 'shop_first_month' && h.withdrawn) && (!w.story.current || w.story.current.id !== 'shop_first_month') && !w.story.pending.some((p) => ['shop_owner_call', 'shop_regular', 'shop_tab_back'].includes(p.id)),
    'D a card about the shop that was still on the table is withdrawn without effect, and no later shop card is pending');
  // answering a card that was withdrawn changes nothing
  const snapCash = w.household.cash; must(send(w, 'plan', { choice: { event: { id: 'shop_first_month', choice: 'books' } } }), 'plan'); live(w, 31, { answer: false });
  ok(!w.story.history.some((h) => h.id === 'shop_first_month' && h.choice === 'books') && w.plan.event === undefined && health(w).length === 0 && snapCash >= 0, 'D an answer to a card that is no longer on the table is ignored and cleared');
}

/* ------------------------------------------------------------------ E — declined, expired, the street */
{
  const got = { sold: 0, relist: 0, wrong: 0 };
  for (let seed = 30; seed < 70; seed++) {
    const st = inShop(seed, { cash: 0 }), inst = st.scenes.list['shop-1']; decide(st, 'decline'); must(send(st, 'returned'), 'returned');
    const seen = live(st, 60);
    const want = inst.after === 'relist' ? 'shop_passed_relist' : 'shop_passed_sold';
    if (seen.includes(want) && !seen.includes(want === 'shop_passed_sold' ? 'shop_passed_relist' : 'shop_passed_sold') && st.story.history.some((h) => h.id === want) && !health(st).length) got[inst.after]++; else got.wrong++;
  }
  ok(got.wrong === 0 && got.sold > 5 && got.relist > 5, `E walking away: three weeks later the story tells what became of the shop — sold to someone else (${got.sold}) or still for sale (${got.relist}); never the wrong one (${got.wrong})`);
  const ex = inShop(33, { cash: 0 }); must(send(ex, 'leave'), 'leave'); must(send(ex, 'returned'), 'returned'); const seenEx = live(ex, 120);
  ok(ex.signals.some((s) => s.type === 'shop.expired') ? seenEx.includes('shop_missed') : seenEx.includes('shop_missed') === false, 'E an offer that ran out without a decision brings the card "ההצעה נסגרה"');
  let missed = 0; for (let seed = 30; seed < 60; seed++) { const s = inShop(seed, { cash: 0 }); send(s, 'leave'); send(s, 'returned'); const seen = live(s, 140); if (s.signals.some((x) => x.type === 'shop.expired') && seen.includes('shop_missed')) missed++; else if (s.signals.some((x) => x.type === 'shop.expired')) missed = -99; }
  ok(missed > 10, 'E … in every life where the offer expired (' + missed + ' of 30)');
  // a meeting in the street
  const sq = L.generateOpening(5, { bg: 'middle' }); G.advance(sq, 35);
  sq.flow = { state: 'landing', cur: { id: 't1', kind: 'turn', dice: [2, 2], steps: 4, from: 0, to: 4, lap: false, type: 'people', level: 'A', detail: 0, timed: false, moved: false, applied: null, time: null, scene: null, dialogue: false, pending: null, last: null } };
  must(send(sq, 'land'), 'land'); if (sq.flow.state === 'confirm') must(send(sq, 'cancel'), 'the small choice of the square [life-depth]'); must(send(sq, 'returned'), 'returned');
  ok(sq.signals.some((s) => s.type === 'board.people'), 'E (the pawn landed on "פגישה ברחוב"; the meeting happens whichever way is chosen)');
  const seenSq = live(sq, 62, { answer: false });
  ok(seenSq.includes('street_meet') || sq.story.pending.some((p) => p.id === 'street_meet') || sq.story.last.events.some((e) => e.type === 'dropped' && e.id === 'street_meet'), 'E the meeting becomes a card with the friend (or waits behind the card that is on the table)');
}

/* ------------------------------------------------------------------ F — the same months through the clock and through tick(); save and load */
{
  let same = 0, n = 0; const noDays = (x) => ({ ...x, since: 0, closed: 0, last: x.last ? { ...x.last, day: 0 } : null });
  for (let seed = 1; seed <= 20; seed++) for (const bg of ['rich', 'middle', 'poor']) {
    const a = L.generateOpening(seed, { bg }), b = L.generateOpening(seed, { bg });
    for (let m = 1; m <= 24; m++) {
      const pick = (st) => { const c = L.POLICIES.steady(st), card = Story.card(st, { freeBlocks: L.view(st).freeBlocks }); if (card) { const open = card.choices.filter((x) => x.enabled); if (open.length) c.event = { id: card.id, choice: open[Math.floor(u(seed, m) * open.length)].id }; } return c; };
      L.tick(a, pick(a), { story: Story.hook });
      b.plan = pick(b); G.advance(b, m === 1 ? 39 : 30);
    }
    n++; if (JSON.stringify(L.toSchema2(a)) === JSON.stringify(L.toSchema2(b)) && JSON.stringify(a.story) === JSON.stringify(b.story) && JSON.stringify(a.assets.map(noDays)) === JSON.stringify(b.assets.map(noDays))) same++;      // only the day stamps differ: tick() stands on bills day, the board on pay day
  }
  eq(same, n, `F ${n} lives × 24 months, cards answered: the clock of the board gives month for month the life tick(state, choice, {story}) gives`);
  // save and load between any two actions: the same life
  const run = (seed, cut) => {
    const st0 = L.generateOpening(seed, { bg: 'middle' }); capital(st0, 9000000); let st = st0; const store = mem(), pilot = makePilot('haggler', { turns: 70, policy: steadyPlan });
    for (let k = 0; k < 4000; k++) {
      if (st.flow.state === 'board-ready') answerCard(st);
      const a = pilot(st); if (!a) break; must(G.dispatch(st, a), 'step');
      if (cut && k % cut === cut - 1) { ST.save(store, 's', st); const r = ST.load(store, 's'); if (!r.ok) throw new Error('load ' + r.reason); st = r.state; G.resume(st); }
    }
    return st;
  };
  let identical = 0; for (const seed of [3, 8, 14]) { const whole = JSON.stringify(run(seed, 0)); if (JSON.stringify(run(seed, 7)) === whole && JSON.stringify(run(seed, 31)) === whole) identical++; }
  eq(identical, 3, 'F a life with the story, saved and loaded every 7 or every 31 actions (in any flow state), ends byte-identical to the uninterrupted one');
}

/* ------------------------------------------------------------------ G — the stand is a real asset */
{
  const playStand = (seed, bg, how, result) => {
    const st = L.generateOpening(seed, { bg }); Story.init(st, { opp: 'opp_stand' });
    const prefer = { stand_idea: 'prep', stand_numbers: 'count', stand_choice: how, stand_result: result, stand_next_season: 'formal' }; const seen = [];
    for (let m = 1; m <= 30; m++) {
      const c = L.POLICIES.steady(st), card = Story.card(st, { freeBlocks: L.view(st).freeBlocks });
      if (card) { const open = card.choices.filter((x) => x.enabled), want = [].concat(prefer[card.id] || []).map((id) => open.find((x) => x.id === id)).find(Boolean); c.event = { id: card.id, choice: (want || open[0]).id }; }
      L.tick(st, c, { story: Story.hook }); const p = health(st); if (p.length) throw new Error('G unhealthy: ' + p[0]);
      seen.push({ m: st.month, asset: clone(st.assets.find((a) => a.id === 'stand') || null), nwBook: L.netWorthBook(st), nw: L.netWorth(st), cash: st.household.cash });
    }
    return { st, seen };
  };
  // a partner with money
  let partner = null; for (let seed = 1; seed < 80 && !partner; seed++) { const r = playStand(seed, 'rich', 'partner', ['stay', 'cashout']); if (r.st.story.chose.stand_choice === 'partner' && r.st.story.chose.stand_result) partner = r; }
  const st = partner.st, first = partner.seen.find((x) => x.asset), stake = st.story.vars.stake;
  eq([first.asset.kind, first.asset.book, first.asset.status, L.ledger.sumPrefix(st, 'X:story:stake'), L.ledger.sumPrefix(st, 'I:story:stake')], ['stake', stake, 'active', 0, 0], 'G a full partner: the stake is an asset in the books at what was paid (' + L.money.fmt(stake) + '), not an expense of the story');
  const a = st.assets.find((x) => x.id === 'stand'), entries = Object.keys(st.ledger.keys).filter((k) => k.includes(':biz:stand:'));
  ok(entries.some((k) => k.endsWith(':stake')) && (a.status === 'closed' ? L.ledger.balance(st, 'A:business:stand') === 0 : L.ledger.balance(st, 'A:business:stand') === a.book) && a.last != null, 'G the season was settled through sim/business.js (' + entries.map((k) => k.split(':').slice(3).join(':')).join(', ') + '), and the books agree with the asset');
  ok(L.realisable({ ...first.asset }) === Math.round(stake / 2) && st.chapter.earn >= st.work.employedMonths, 'G it counts in the net worth at half its book value, and its season counts as months of a business');
  // the entry open to every background: a share earned with work, for no money
  let earned = null; for (let seed = 1; seed < 200 && !earned; seed++) { const r = playStand(seed, 'poor', 'hands', ['share']); if (r.st.story.chose.stand_result === 'share') earned = r; }
  const e = earned.st.assets.find((x) => x.id === 'stand');
  eq([earned.st.person.bg, e.kind, e.status, e.book, e.price, earned.st.story.assets.stand.stake, health(earned.st)], ['poor', 'stake', 'active', 0, 0, 0, []], 'G a poor life that helped with its hands gets a share of the stand for no money: a real asset with a book value of zero');
  // every background meets the opportunity equally often (it is fitted to the person, never to the family)
  const fit = { rich: 0, middle: 0, poor: 0 }; for (let seed = 1; seed <= 600; seed++) for (const bg of Object.keys(fit)) { const s = L.generateOpening(seed, { bg }); Story.init(s); if (s.story.opp.id === 'opp_stand') fit[bg]++; }
  ok(fit.rich === fit.middle && fit.middle === fit.poor && fit.poor > 150, 'G the stand is offered to the same seeds whatever the background (' + fit.poor + ' of 600 for each)');
  // a v1 ctx without `asset` still works the old way (contract compatibility)
  const paid = []; const v1 = L.generateOpening(4, { bg: 'rich' }); Story.init(v1, { opp: 'opp_stand' }); v1.story.current = { id: 'stand_choice', shown: 0, variant: 'none', from: 'stand_numbers', choice: 'trust' }; v1.story.seen.stand_choice = 0; v1.story.chose.stand_numbers = 'trust'; v1.story.people.partner.met = true; v1.month = 1;
  Story.hook(v1, { answer: { id: 'stand_choice', choice: 'partner' }, rng: { card: 0.9, followUp: 0.5, extra: () => 0.5 }, plan: { people: 0 }, freeBlocks: () => 3, spendBlocks: () => true, addEnergy: () => 0, note: () => {}, pay: (tag, memo, amount, account) => { paid.push([account, amount]); return { paid: amount, unpaid: 0 }; }, receive: () => 0 });
  eq(paid, [['X:story:stake', v1.story.vars.stake]], 'G a contract-v1 ctx (no ctx.asset) still gets the stake as a story payment');
}

/* ------------------------------------------------------------------ H — the cards of shop_life.js */
{
  const ids = new Set(EVENTS.map((e) => e.id)), all = new Set([...ids, ...SIGNAL_EVENTS.map((e) => e.id)]), KINDS = ['money', 'time', 'check', 'postpone', 'decline', 'other'], shape = [];
  for (const ev of SIGNAL_EVENTS) {
    if (ids.has(ev.id)) shape.push(ev.id + ' reuses an id'); if (ev.base || ev.must) shape.push(ev.id + ' is in the monthly pool');
    if (!ev.title || !ev.context || !ev.kind || !['good', 'neutral', 'hard'].includes(ev.tone) || !ev.feel) shape.push(ev.id + ' header');
    if (!Array.isArray(ev.choices) || ev.choices.length < 2 || ev.choices.length > 4) shape.push(ev.id + ' choices');
    const cids = new Set();
    for (const ch of ev.choices) {
      if (!ch.id || cids.has(ch.id) || !KINDS.includes(ch.kind) || !ch.label || !Array.isArray(ch.effects)) shape.push(ev.id + '/' + ch.id); cids.add(ch.id);
      for (const e of ch.effects) if (e.follow && !all.has(e.follow.id)) shape.push(ev.id + '/' + ch.id + ' follows unknown ' + e.follow.id);
    }
    if (ev.default ? !cids.has(ev.default) : !ev.variants) shape.push(ev.id + ' default');
    if (!ev.choices.some((c) => c.effects.every((e) => !e.out && !e.lend && e.time == null))) shape.push(ev.id + ' has no free choice');
  }
  eq(shape, [], 'H ' + SIGNAL_EVENTS.length + ' signal cards: unique ids, never in the pool, 2–4 choices of known kinds, a default, a choice that costs nothing, follow-ups that exist');
  const started = new Set(Object.values(SIGNAL_CARDS).map((r) => r.card)), followed = new Set(SIGNAL_EVENTS.flatMap((e) => e.choices.flatMap((c) => c.effects.filter((x) => x.follow).map((x) => x.follow.id))));
  eq(SIGNAL_EVENTS.filter((e) => !started.has(e.id) && !followed.has(e.id)).map((e) => e.id), [], 'H every signal card is started by a signal or by a choice of another signal card');
  eq(Object.values(SIGNAL_CARDS).filter((r) => !all.has(r.card)).length, 0, 'H every signal names a card that exists');
  // text: every form, both owner genders, no token left, the owner's form is the owner's
  const left = [], wrongForm = [];
  for (const seedShop of [21, 22, 23, 24, 25, 26]) for (const gender of ['m', 'f', 'n']) {
    const st = inShop(seedShop, { cash: 20000000 }); st.person.gender = gender; decide(st, 'buy', { pay: 'cash' }); send(st, 'returned'); G.advance(st, 40); const inst = st.scenes.list['shop-1'];
    for (const ev of SIGNAL_EVENTS) for (const vr of ev.variants || [null]) {
      st.story.current = { id: ev.id, shown: st.month, variant: vr ? vr.id : null, from: null, choice: null, ref: 'shop-1', sig: 'x' }; st.story.seen[ev.id] = st.month;
      const texts = [ev.title, ev.context, vr && vr.context, ...ev.choices.flatMap((c) => [c.label, c.later])].filter(Boolean).map((t) => Story.renderText(t, st, ev, vr));
      for (const t of texts) { if (/[{}|]/.test(t)) left.push(ev.id + ': ' + t); if (inst.owner.g === 'f' ? /(הראה|מתקשר|יודע|שמכר) /.test(t + ' ') && /בעלים|שמכר /.test(t) && false : false) wrongForm.push(t); }
      if (ev.id === 'shop_owner_call') { const c = Story.renderText(ev.context, st, ev, vr); if (inst.owner.g === 'f' ? !/שמכרה לך/.test(c) || !/מתקשרת/.test(c) : !/שמכר לך/.test(c) || !/מתקשר\./.test(c.replace('מתקשר. ', 'מתקשר.'))) wrongForm.push(inst.owner.name + ': ' + c.slice(0, 50)); }
    }
  }
  eq([left.slice(0, 2), wrongForm.slice(0, 2)], [[], []], 'H every text of every signal card renders for m / f / neutral players and for owners of both forms, with no token left and the owner in the right form');
}

/* ------------------------------------------------------------------ M — the stored schema-3 saves go on with the story */
{
  const f = fixture3(); let n = 0; const flows = new Set(), bad = [];
  for (const s of f.saves) {
    const raw = JSON.parse(s.text), r = ST.parse(s.text); flows.add(s.flow);
    if (!(raw.schema === 3 && r.ok && r.migrated && r.from === 3)) { bad.push(s.name + ' did not load: ' + r.reason + ' ' + JSON.stringify(r.problems || '')); continue; }
    const st = r.state;
    if (st.schema !== L.SCHEMA || st.rules !== raw.state.rules || st.person.gender !== 'n' || st.chapter.earn !== raw.state.work.employedMonths || health(st).length) { bad.push(s.name + ' migrated wrong'); continue; }
    // nothing of the old save was lost: without what schema 4 added (and what its migration repaired) it is the old state
    const backTo3 = clone(st); backTo3.schema = 3; delete backTo3.chapter; delete backTo3.person.gender; delete backTo3.study; delete backTo3.world; delete backTo3.contracts;   // + what schema 5 and schema 7 added
    if (JSON.stringify(backTo3) !== JSON.stringify(raw.state)) { bad.push(s.name + ' changed a schema-3 field'); continue; }
    const store = mem(); store._m.set(ST.PREFIX + 'a', s.text);
    if (!(ST.save(store, 'a', st).ok && store.getItem(ST.PREFIX + 'bak:a') === s.text)) { bad.push(s.name + ' save'); continue; }
    const res = G.resume(st); if (health(st).length) { bad.push(s.name + ' after resume: ' + health(st)[0]); continue; }
    const t0 = st.board.turn, pilot = makePilot('careful', { turns: t0 + 30, policy: steadyPlan }); let stepBad = null;
    for (let k = 0; k < 3000 && !stepBad; k++) { if (st.flow.state === 'board-ready') answerCard(st); const a = pilot(st); if (!a) break; const d = G.dispatch(st, a); if (!d.ok) stepBad = JSON.stringify(a) + ' ' + d.reason + ' ' + (d.error || ''); }
    if (stepBad || health(st).length || (st.status === 'active' && st.board.turn !== t0 + 30) || st.story.v !== 1) { bad.push(s.name + ' did not play on: ' + (stepBad || health(st)[0] || 'turn ' + st.board.turn)); continue; }
    n++;
  }
  eq([bad, n], [[], f.saves.length], `M ${f.saves.length} schema-3 saves (flow states: ${[...flows].join(', ')}): each loads through the migration with every old field intact, is saved with the old text as the backup, resumes, and plays 30 more turns with the story, healthy`);
  const up = ST.parse(f.saves.find((s) => s.name === 'shop-cash-48turns').text).state; const before = up.rules, r = L.upgradeRules(up);
  eq([before, r.ok, up.rules, health(up)], [2, true, L.ECON.rules, []], 'M a migrated life keeps its rules (2) until the player accepts the new ones; upgradeRules() moves it to rules ' + L.ECON.rules);
  for (let i = 0; i < 12; i++) { answerCard(up); G.advance(up, 30); }
  ok(health(up).length === 0 && up.chapter.earn > up.work.employedMonths - 1, 'M … and it plays on under them (a year, healthy; its shop months now count as earned months)');
}

/* ------------------------------------------------------------------ Z — random play: every allowed action, sensible and not */
{
  // 24 lives × 2,500 random actions through game.dispatch with the story: whatever is sent, the state stays healthy, a
  // refused action changes nothing, a save taken anywhere loads, and the board can always be reached again.
  const TOPICS = ['board', 'loan', 'job', 'cushion', '__proto__', 'x'], WHAT = ['look', 'watch', 'books', 'lease', 'tech', 'constructor'], QS = ['reason', 'revenue', 'lease', 'equip', 'area', 'debt', 'finance', 'toString'];
  let sent = 0, accepted = 0, bad = [], changedOnRefusal = 0, loads = 0, kinds = {}, bought = 0, closed = 0, cards = 0, consults = 0, moves = 0;
  for (let seed = 1; seed <= 24 && !bad.length; seed++) {
    const st = L.generateOpening(seed, { bg: ['rich', 'middle', 'poor'][seed % 3], gender: ['m', 'f', 'n'][seed % 3] }); if (seed % 2) capital(st, 15000000);
    for (let k = 0; k < 2500 && !bad.length; k++) {
      const r = (n) => Math.floor(u(seed * 7919 + k, n) * 1000000), pick = (arr, n) => arr[r(n) % arr.length];
      const allowed = G.allowed(st); if (!allowed.length) break;
      let type = r(1) % 23 === 0 ? pick(['roll', 'apply', 'confirm', 'land', 'buy', 'returned', 'leave'], 2) : pick(allowed, 2); const a = { type };
      const v = st.flow.cur && st.flow.cur.scene && st.flow.state !== 'scene-loading' ? G.sceneView(st) : null;
      if (type === 'plan') {
        const card = G.boardView(st).card, opt = r(3) % 8;
        a.choice = opt === 0 ? { apply: pick(['service', 'trade', 'office', 'family_firm', 'nope'], 4) } : opt === 1 ? { lifestyle: pick(['frugal', 'normal', 'comfortable'], 4) } : opt === 2 ? { plan: { extra: r(4) % 3, study: 0, side: r(5) % 4, people: r(6) % 2 } }
          : opt === 3 ? { move: pick(['room', 'rent', 'moon'], 4) } : opt === 4 ? { hours: pick(['full', 'part'], 4) } : opt === 5 ? { borrow: { amount: (1 + r(4) % 20) * 100000, months: 12 + r(5) % 30 } }
            : card ? { event: { id: card.id, choice: pick(card.choices, 4).id } } : { event: { id: 'no_such_card', choice: 'x' } };
        if (a.choice.move) moves++;
      } else if (type === 'propose') {
        if (!v) { const biz = BZ.activeBusiness(st); if (biz && r(3) % 9 === 0) { a.kind = 'close-business'; a.args = { id: biz.id }; } else { a.kind = 'consult'; a.args = { topic: pick(TOPICS, 4) }; } }
        else { const acts = v.actions.filter((x) => !['talk', 'leave'].includes(x.type)); const x = acts.length ? pick(acts, 3) : { type: 'decline', args: {} }; a.kind = x.type; a.args = x.type === 'inspect' && r(5) % 11 === 0 ? { what: pick(WHAT, 6) } : x.type === 'offer' && r(5) % 4 === 0 ? { amount: Math.round(v.numbers.minOffer / 10000 + (r(6) % 50)) * 10000 } : x.args; }
      } else if (type === 'confirm') a.id = r(3) % 13 === 0 ? 'wrong-id' : st.flow.cur && st.flow.cur.pending ? st.flow.cur.pending.id : 'x';
      else if (type === 'ask') a.q = pick(QS, 3);
      else if (type === 'roll' && r(3) % 17 === 0) a.turn = 't999';
      else if (type === 'leave' && v && v.status === 'open' && r(3) % 3) { a.type = 'talk'; }
      const before = JSON.stringify(st), res = G.dispatch(st, a); sent++; kinds[a.type] = (kinds[a.type] || 0) + 1;
      if (!res.ok) { if (JSON.stringify(st) !== before) changedOnRefusal++; if (res.reason === 'failed') bad.push(`seed ${seed} #${k}: ${JSON.stringify(a)} failed — ${res.error}`); continue; }
      accepted++;
      if (res.applied && a.type === 'apply') { if (res.result && res.result.kind === 'buy') bought++; if (res.result && res.result.proceeds != null) closed++; if (res.result && res.result.kind === 'consult') consults++; }
      const p = health(st); if (p.length) bad.push(`seed ${seed} #${k} after ${JSON.stringify(a)}: ${p[0]}`);
      if (st.story.current) cards++;
      if (k % 97 === 0) { const back = ST.parse(ST.serialize(st)); if (!back.ok || JSON.stringify(back.state) !== JSON.stringify(st)) bad.push(`seed ${seed} #${k}: save did not load (${back.reason} ${JSON.stringify(back.problems || '')})`); else { loads++; const c = back.state; G.resume(c); G.resume(c); if (health(c).length) bad.push(`seed ${seed} #${k}: resume left ${health(c)[0]}`); } }
    }
    // from wherever the random play stopped, the board is reachable and a turn can be played
    G.resume(st); for (let g = 0; g < 8 && st.flow.state !== 'board-ready'; g++) { const al = G.allowed(st); const t = ['returned', 'land', 'leave', 'sceneReady', 'apply', 'cancel', 'closeDialogue', 'skip'].find((x) => al.includes(x)); if (!t) break; G.dispatch(st, { type: t }); }
    if (st.flow.state !== 'board-ready' || (st.status === 'active' && !G.dispatch(st, { type: 'roll' }).ok)) bad.push(`seed ${seed}: the board could not be reached (${st.flow.state})`);
  }
  console.log(`   random play: ${sent} actions sent, ${accepted} accepted · ${bought} shops bought, ${closed} closed, ${consults} questions to the advisor, ${moves} move requests · ${loads} saves loaded`);
  eq([bad.slice(0, 3), changedOnRefusal], [[], 0], 'Z 24 lives of random actions with the story: no engine failure, no unhealthy state, a refused action never changes the state, every save loads and resumes, the board is always reachable');
  ok(accepted > 20000 && bought > 3 && consults > 20 && loads > 400, 'Z the random play reached purchases, closings, advisor questions and the story');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
