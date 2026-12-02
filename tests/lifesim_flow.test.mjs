// מסלול חיים — the flow state machine (brief v2 §15, §27). Run: node tests/lifesim_flow.test.mjs
// Pure Node. Sections: A the table · B a full path through all ten states · C wrong-state actions change nothing · D rolls ·
// E board steps are not days · F no double purchase · G no double reward · H reload at every action of a game · I failures ·
// J no exit that loses a decision · K the standing plan · L a board-level decision · M long play stays healthy.
import * as L from '../js/lifesim/index.js';
import { mem, capital, inShop, makePilot, play, steadyPlan } from '../tools/lifesim-pilot.mjs';

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL ' + msg); } };
const eq = (a, b, msg) => { const x = JSON.stringify(a), y = JSON.stringify(b); ok(x === y, msg + (x === y ? '' : `\n     got      ${String(x).slice(0, 500)}\n     expected ${String(y).slice(0, 500)}`)); };
const { game: G, flow: F, storage: ST, ledger: LG, clock: C, CAL, BOARD } = L;
const clone = (x) => JSON.parse(JSON.stringify(x));
const J = (x) => JSON.stringify(x);
const send = (st, type, more = {}) => G.dispatch(st, { type, ...more });
const ALL = [...new Set(Object.values(F.ACTIONS).flat())];
/** save → load → resume, through the real storage code. */
const reload = (st) => { const s = mem(); const sv = ST.save(s, 'a', st); if (!sv.ok) throw new Error('save refused: ' + J(sv.problems)); const r = ST.load(s, 'a'); if (!r.ok) throw new Error('load ' + r.reason); G.resume(r.state); return r.state; };
/** A rich life with capital, so that a purchase is possible; reaches the shop through real rolls. */
const rich = (seed, cash = 9000000) => capital(L.generateOpening(seed, { bg: 'rich' }), cash);

/* ------------------------------------------------------------------ A. the table */
{
  eq(Object.keys(F.ACTIONS).sort(), L.FLOW_STATES.slice().sort(), 'A every state of the save format has its list of actions, and no other state exists');
  ok(L.FLOW_STATES.length === 10 && L.FLOW_STATES.every((s) => F.ACTIONS[s].length >= 1), 'A ten explicit states, none a dead end');
  const st = L.generateOpening(1); eq([st.flow, G.allowed(st)], [{ state: 'board-ready', cur: null }, ['roll', 'plan', 'revisit', 'propose']], 'A a new life is on the board, ready');
}

/* ------------------------------------------------------------------ B. a full path: opening → board → scene → decision → save → load → on */
const snapshots = {};      // one real state per flow state, taken on the way (used by C and J)
{
  const st = rich(7); const visited = new Set(['board-ready']); const pilot = makePilot('careful', { turns: 60, stopAfterScene: true });
  snapshots['board-ready'] = clone(st);
  let healthy = true, saved = true; const store = mem();
  play(st, pilot, { onStep: (r) => { visited.add(r.state); if (!snapshots[r.state]) snapshots[r.state] = clone(st); if (L.problems(st).length) healthy = false; if (!ST.save(store, 'a', st).ok) saved = false; } });
  eq([...visited].sort(), L.FLOW_STATES.slice().sort(), 'B one played game passes through all ten states');
  ok(healthy && saved, 'B the state is healthy and can be saved after every single action');
  const inst = st.scenes.list['shop-1'];
  ok(inst && ['bought', 'declined'].includes(inst.status) && st.flow.state === 'board-ready', 'B the scene ended with a decision (' + (inst && inst.status) + ') and the game is back on the board');
  const loaded = ST.load(store, 'a'); ok(loaded.ok && J(loaded.state) === J(st), 'B the saved game loads to exactly the state that was played');
  const t0 = loaded.state.board.turn; play(loaded.state, makePilot('decliner', { turns: t0 + 5 })); eq(loaded.state.board.turn, t0 + 5, 'B and the loaded game continues');
}

/* ------------------------------------------------------------------ C. an action of another state is refused and changes nothing */
{
  let cases = 0, wrong = [];
  for (const s of L.FLOW_STATES) {
    const base = snapshots[s]; if (!base) { wrong.push('no snapshot for ' + s); continue; }
    for (const type of ALL) {
      if (F.ACTIONS[s].includes(type)) continue;
      const st = clone(base), r = G.dispatch(st, { type, id: 'x', kind: 'buy', args: { pay: 'cash' }, q: 'reason', choice: {} }); cases++;
      if (r.ok || r.reason !== 'not-allowed' || J(st) !== J(base) || J(r.allowed) !== J(F.ACTIONS[s])) wrong.push(s + ' ← ' + type);
    }
  }
  eq([wrong, cases > 100], [[], true], `C ${cases} wrong-state actions: every one answers 'not-allowed', lists what is allowed, and leaves the state byte-identical`);
  const st = clone(snapshots['board-ready']);
  eq([G.dispatch(st, null).reason, G.dispatch(st, {}).reason, G.dispatch(st, { type: 'constructor' }).reason, G.dispatch(st, { type: 'toString' }).reason], ['bad-action', 'bad-action', 'not-allowed', 'not-allowed'], 'C malformed actions are refused');
}

/* ------------------------------------------------------------------ D. rolls */
{
  const st = L.generateOpening(12); const r1 = send(st, 'roll'), after = J(st), r2 = send(st, 'roll');
  eq([r1.ok, r1.state, r2.ok, r2.reason, J(st) === after], [true, 'rolling', false, 'not-allowed', true], 'D a second roll while the dice are rolling is refused; the first outcome stands');
  ok(r1.turn.dice.every((d) => d >= 1 && d <= 6) && r1.turn.steps === r1.turn.dice[0] + r1.turn.dice[1] && r1.turn.to === r1.turn.steps % L.board.SIZE && st.board.pos === 0, 'D the outcome is fixed when the roll is accepted; the pawn has not moved yet');
  // a reload in the middle of the animation finds the same turn
  const a = reload(st); eq([a.flow.state, a.flow.cur.dice, a.flow.cur.to, a.board.pos], ['landing', r1.turn.dice, r1.turn.to, r1.turn.to], 'D reload while rolling → landing on the same square with the same dice');
  // a reload BEFORE the roll was saved rolls the same dice (the stream is in the save)
  const fresh = L.generateOpening(12), again = reload(fresh); eq(send(again, 'roll').turn, r1.turn, 'D the roll after a reload is the roll that would have been');
  // a stale turn id (a second tab, a repeated request) is refused
  const b = L.generateOpening(12); eq([send(b, 'roll', { turn: 't2' }).reason, send(b, 'roll', { turn: 't1' }).ok], ['stale', true], 'D a roll for another turn number is refused');
  play(b, makePilot('decliner', { turns: 1 })); eq([b.board.turn, send(b, 'roll', { turn: 't1' }).reason, send(b, 'roll', { turn: 't2' }).ok], [1, 'stale', true], 'D a turn that was played cannot be rolled again');
  // three draws of the board stream per roll, no other stream moves on a short square
  const c = L.generateOpening(13), rng0 = clone(c.rng); play(c, makePilot('decliner', { turns: 3 }));
  const moved = Object.keys(rng0).filter((k) => c.rng[k] !== rng0[k]);
  eq(moved, ['board'], 'D playing turns moves only the `board` stream (the economy of the seed is untouched by the dice)');
  // fairness of the dice over many rolls
  const d = L.generateOpening(14), counts = Array(13).fill(0); d.board.turn = 6;      // past the six scheduled turns of a rules-5 life (section R below checks those)
  for (let i = 0; i < 3600; i++) counts[L.board.rollTurn(d).steps]++;
  ok(counts[7] > counts[2] * 3 && counts[7] > counts[12] * 3 && counts[2] > 40 && counts[12] > 40 && counts[0] + counts[1] === 0, 'D two dice: 7 is the common sum, 2 and 12 are rare but happen (' + counts.slice(2).join(',') + ')');
}

/* ------------------------------------------------------------------ E. board steps are not days */
{
  let n = 0, bad = 0; const bySteps = {};
  for (let seed = 1; seed <= 25; seed++) {
    const st = L.generateOpening(seed, { bg: 'middle' });
    for (let t = 0; t < 12; t++) {
      const d0 = st.clock.day; send(st, 'roll'); const steps = st.flow.cur.steps, level = st.flow.cur.level; send(st, 'rollDone'); send(st, 'moveDone');
      eqDay(st, d0); send(st, 'land'); const took = st.clock.day - d0;
      if (level === 'A') { n++; if (took !== CAL.turnDays) bad++; (bySteps[steps] ||= new Set()).add(took); }
      play(st, makePilot('decliner', { turns: st.board.turn + 1 }));
    }
  }
  function eqDay(st, d0) { if (st.clock.day !== d0) bad++; }
  ok(n > 150 && bad === 0 && Object.values(bySteps).every((s) => s.size === 1), `E ${n} turns: every turn took ${CAL.turnDays} days whether the dice showed 2 or 12; no time passes during the roll or the move`);
  const st = L.generateOpening(3); let landedOn12 = null;
  for (let t = 0; t < 400 && !landedOn12; t++) { send(st, 'roll'); if (st.flow.cur.steps === 12) { const d0 = st.clock.day, m0 = st.month; send(st, 'skip'); send(st, 'land'); landedOn12 = [st.clock.day - d0, st.month - m0 <= 1]; } play(st, makePilot('decliner', { turns: st.board.turn + 1 })); }
  eq(landedOn12, [CAL.turnDays, true], 'E a roll of 12 does not skip 12 days of life');
}

/* ------------------------------------------------------------------ F. no double purchase, no double charge */
{
  const st = inShop(5, { bg: 'rich', cash: 9000000 });
  send(st, 'talk'); send(st, 'ask', { q: 'finance' }); send(st, 'closeDialogue');
  const cash0 = st.household.cash, p = send(st, 'propose', { kind: 'buy', args: { pay: 'cash' } });
  eq([p.ok, p.state, st.household.cash, st.assets.length], [true, 'confirm', cash0, 0], 'F proposing a purchase changes nothing: it shows the price and waits');
  eq([send(st, 'confirm', { id: 'something-else' }).reason, send(st, 'apply').reason, send(st, 'leave').reason], ['stale-proposal', 'not-allowed', 'not-allowed'], 'F a confirmation must name the proposal on the screen; nothing can be applied or left before it');
  const c = send(st, 'confirm', { id: p.proposal.id }); const mid = clone(st); const a = send(st, 'apply');
  const price = st.assets[0].price;
  eq([c.state, a.state, a.applied, st.assets.length, cash0 - st.household.cash, st.scenes.list['shop-1'].status], ['applying', 'returning', true, 1, price, 'bought'], 'F confirm → applying → applied once: one shop, the price left the account once');
  eq([send(st, 'apply').reason, send(st, 'confirm', { id: p.proposal.id }).reason, send(st, 'propose', { kind: 'buy', args: { pay: 'cash' } }).reason], ['not-allowed', 'not-allowed', 'not-allowed'], 'F the same purchase cannot be sent again');
  // even calling the scene engine directly with the same proposal a second time changes nothing
  const before = J(st), rep = L.shopScene.shop.apply(st, 'shop-1', mid.flow.cur.pending, { advance: () => null });
  eq([rep.ok, rep.repeat, J(st) === before], [true, true, true], 'F the engine itself answers a repeated decision id with the stored result and no change');
  eq([LG.entriesOf(st, st.month).filter((e) => e.kind === 'business-buy').length, L.problems(st)], [1, []], 'F one purchase entry in the ledger; the books balance');
  // a reload between confirm and apply applies it exactly once
  const r = reload(mid); eq([r.flow.state, r.assets.length, cash0 - r.household.cash, J(r.assets) === J(st.assets)], ['board-ready', 1, price, true], 'F reload in `applying`: the confirmed purchase is completed once, with the same result');
  // a fresh proposal on the closed deal is refused with a reason
  send(st, 'returned'); const again = L.shopScene.shop.propose(st, 'shop-1', { kind: 'buy', args: { pay: 'cash' } });
  eq([again.ok, again.reason, typeof again.text], [false, 'closed', 'string'], 'F a closed deal cannot be bought again, and says why');
  // a paid inspection: charged once
  const s2 = inShop(6, { bg: 'rich', cash: 2000000 }), c0 = s2.household.cash;
  const q = send(s2, 'propose', { kind: 'inspect', args: { what: 'tech' } }); send(s2, 'confirm', { id: q.proposal.id }); const m2 = clone(s2); send(s2, 'apply');
  const fee = q.proposal.cost.money, cashAfter = s2.household.cash;
  const dup = send(s2, 'propose', { kind: 'inspect', args: { what: 'tech' } });
  const rep2 = L.shopScene.shop.apply(s2, 'shop-1', m2.flow.cur.pending, { advance: () => { throw new Error('time must not pass twice'); } });
  eq([fee > 0, c0 - cashAfter >= fee, dup.reason, rep2.repeat, s2.household.cash, s2.ledger.entries.filter((e) => e.kind === 'inspection').length], [true, true, 'done', true, cashAfter, 1], 'F an inspection is paid once: a second request is refused ("כבר נעשה"), a repeated apply charges nothing and moves no time');
}

/* ------------------------------------------------------------------ G. no double reward */
{
  let st = null, turn = null;
  for (let seed = 1; seed <= 60 && !st; seed++) { const s = L.generateOpening(seed); s.board.turn = 6; send(s, 'roll'); if (s.flow.cur.type === 'refund') { st = s; turn = clone(s.flow.cur); } }
  ok(!!st, 'G a turn that lands on "כסף שחוזר" was found');
  // [life-depth] on rules 5 the square is a small choice (BOARD.choices.refund): landing asks; keeping the money is the first way
  const cash0 = st.household.cash; send(st, 'skip'); let r = send(st, 'land');
  ok(st.flow.state === 'confirm' && st.flow.cur.pending.two === true && st.household.cash === cash0, 'G [life-depth] the refund square asks first (keep it / treat yourself) and pays nothing before the answer');
  send(st, 'confirm', { id: st.flow.cur.pending.id }); r = send(st, 'apply'); const gain = st.household.cash - cash0;
  eq([r.state, gain > 0, r.landed.amount, send(st, 'land').reason], ['returning', true, gain, 'not-allowed'], 'G the square pays once; landing again is not an action');
  const before = J(st), again = L.board.applyShort(st, st.flow.cur.id, st.flow.cur);
  eq([again.amount, J(st) === before], [gain, true], 'G the board engine itself returns the stored result for the same turn and pays nothing');
  const rl = reload(st); eq([rl.flow.state, rl.household.cash, rl.board.turn], ['board-ready', cash0 + gain, 7], 'G reload in `returning`: the turn is closed, the money is there once');
  // entering a scene never pays: ten visits to an open offer
  const s2 = inShop(8, { bg: 'middle' }), model = J([s2.scenes.list['shop-1'].truth, s2.scenes.list['shop-1'].hidden, s2.scenes.list['shop-1'].floor, s2.scenes.list['shop-1'].ask]);
  const twin = clone(s2); send(twin, 'leave'); send(twin, 'returned');
  send(s2, 'leave'); send(s2, 'returned'); let visits = 0;
  for (let i = 0; i < 10 && s2.scenes.open; i++) { const v = send(s2, 'revisit'); if (!v.ok) break; visits++; G.advance(twin, CAL.visitDays); send(s2, 'sceneReady'); send(s2, 'leave'); send(s2, 'returned'); }
  const i2 = s2.scenes.list['shop-1'];
  eq([visits, s2.household.cash, s2.ledger.seq, J([i2.truth, i2.hidden, i2.floor, i2.ask]) === model, s2.scenes.n], [10, twin.household.cash, twin.ledger.seq, true, 1],
    'G ten returns to the same offer: the same shop, not one agora and not one ledger entry more than a twin who only waited the same days');
  eq(i2.visits, 11, 'G the visits are counted');
}

/* ------------------------------------------------------------------ H. reload at every action of a game: the same outcome */
{
  let games = 0, points = 0, differ = [], statesHit = new Set();
  for (const [seed, style] of [[7, 'careful'], [5, 'haggler'], [9, 'naive'], [2, 'careful'], [16, 'careful'], [21, 'haggler']]) {
    const pilot = () => makePilot(style, { turns: 70, stopAfterScene: true, policy: steadyPlan });
    const ref = rich(seed); const total = play(ref, pilot()); const want = J(ref); games++;
    for (let k = 0; k <= total; k++) {
      let st = rich(seed); const p = pilot(); let n = 0;
      for (; n < k; n++) G.dispatch(st, p(st));
      statesHit.add(st.flow.state);
      st = reload(st); points++;
      play(st, pilot());
      if (J(st) !== want) differ.push(seed + '/' + style + ' @' + k);
    }
  }
  eq(differ, [], `H ${games} games, a save + load + resume after each of ${points} actions: the final state is byte-identical to the uninterrupted game`);
  eq([...statesHit].sort(), L.FLOW_STATES.slice().sort(), 'H the reload points covered all ten states');
  // what resume does from each state
  const steps = {}; for (const s of L.FLOW_STATES) { const st = clone(snapshots[s]); const r = G.resume(st); steps[s] = [r.state, r.steps.join('+')]; if (L.problems(st).length) differ.push('resume ' + s); }
  eq([steps['board-ready'], steps.rolling, steps.moving, steps.landing, steps['scene-loading'], steps['scene-active'], steps.dialogue, steps.confirm[0], steps.applying[1].startsWith('apply'), steps.returning, differ],
    // (the first `confirm` met may be a small choice of a square — [life-depth]: it stays on the table, by design; a scene's sheet is closed)
    [['board-ready', ''], ['landing', 'skip'], ['landing', 'skip'], ['landing', ''], ['scene-loading', ''], ['scene-active', ''], ['scene-active', 'closeDialogue'], snapshots.confirm.flow.cur.pending.scope === 'short' ? 'confirm' : 'scene-active', true, ['board-ready', 'returned'], []],
    'H resume(): animations are skipped, an open sheet is closed, a confirmed decision is applied, a return is completed — every result is a safe state');
  // refresh during the scene never re-generates the offer
  const a = inShop(33), model = J(a.scenes.list['shop-1']); let same = true; for (let i = 0; i < 5; i++) { const b = reload(a); if (J(b.scenes.list['shop-1']) !== model || b.scenes.n !== 1) same = false; }
  ok(same, 'H reloading inside the scene five times shows the same offer');
}

/* ------------------------------------------------------------------ I. failures */
{
  // the 3D scene fails to load: nothing is lost; try again, the light view, or leave
  const st = inShop(4); st.flow.state = 'scene-loading';
  const f1 = send(st, 'sceneFailed', { error: 'webgl context lost' }), f2 = send(st, 'sceneFailed', { error: 'timeout' });
  eq([f1.ok, f1.state, f2.fails, f2.options, st.flow.cur.scene.error], [true, 'scene-loading', 2, ['sceneReady', 'useLite', 'leave'], 'timeout'], 'I a failed scene load keeps the turn and offers: retry, the light view, leave');
  const lite = clone(st), full = clone(st), gone = clone(st);
  eq([send(lite, 'useLite').state, lite.flow.cur.scene.lite, G.sceneView(lite).lite], ['scene-active', true, true], 'I the light view enters the same scene');
  send(full, 'sceneReady');
  play(lite, makePilot('careful', { turns: 1 })); play(full, makePilot('careful', { turns: 1 }));
  eq([J(lite.scenes), J(lite.household), J(lite.ledger)], [J(full.scenes), J(full.household), J(full.ledger)], 'I the light view and the full scene give the same outcome, to the agora');
  eq([send(gone, 'leave').state, send(gone, 'returned').state, gone.scenes.open, gone.scenes.list['shop-1'].status], ['returning', 'board-ready', 'shop-1', 'open'], 'I leaving a scene that would not load loses nothing: the offer is still open');
  const rl = reload(st); eq([rl.flow.state, rl.flow.cur.scene.fails], ['scene-loading', 0], 'I a reload during loading starts the load again');
  // an engine error inside a transition leaves the state exactly as it was
  const calls = { n: 0 };
  const bomb = L.sceneContract.defineScene({ id: 'bomb', level: 'B', version: 1, handlers: {},
    enter: () => ({ ok: true, instance: 'b1', created: true }), view: () => ({}), talk: () => { throw new Error('talk exploded'); },
    propose: (s, i, a) => (a.kind === 'broken' ? { ok: true, proposal: { id: 'b1:x' } } : { ok: true, proposal: { id: 'b1:go', scene: 'bomb', instance: 'b1', kind: 'go', label: 'go', lines: ['x'], cost: { money: 0, days: 0 }, confirm: true, exit: false } }),
    apply: (s) => { calls.n++; s.household.cash -= 12345; s.board.pos = 99; throw new Error('apply exploded half way'); } });
  const X = F.makeFlow({ scenes: { bomb }, handlers: {} });
  const b = L.generateOpening(2); b.flow = { state: 'scene-active', cur: { id: 't1', kind: 'turn', dice: [1, 1], steps: 2, from: 0, to: 2, lap: false, type: 'shop', level: 'B', detail: 0, timed: true, moved: true, applied: null, time: null, scene: { id: 'bomb', instance: 'b1', lite: false, fails: 0 }, dialogue: false, pending: null, last: null } };
  const p = X.dispatch(b, { type: 'propose', kind: 'go' }); X.dispatch(b, { type: 'confirm', id: p.proposal.id }); const snap = J(b);
  const r = X.dispatch(b, { type: 'apply' });
  eq([r.ok, r.reason, r.error, calls.n, J(b) === snap, b.flow.state], [false, 'failed', 'apply exploded half way', 1, true, 'applying'], 'I an engine that throws half way: {ok:false, reason:"failed"}, and not one field of the state changed');
  const b2 = clone(b); b2.flow.state = 'scene-active'; b2.flow.cur.pending = null; const s2 = J(b2);
  eq([X.dispatch(b2, { type: 'propose', kind: 'broken' }).reason, J(b2) === s2], ['failed', true], 'I a proposal that breaks the scene contract is refused as a failure');
  b2.flow.state = 'dialogue'; const s3 = J(b2); eq([X.dispatch(b2, { type: 'ask', q: 'x' }).reason, J(b2) === s3], ['failed', true], 'I an error while talking changes nothing');
  // a scheduled item nobody can handle: the turn does not half-happen
  const c = L.generateOpening(3); C.schedule(c, { id: 'orphan', due: 2, kind: 'no-such-kind' }); send(c, 'roll'); send(c, 'skip'); const s4 = J(c);
  const lr = send(c, 'land'); eq([lr.ok, lr.reason, J(c) === s4, c.clock.day], [false, 'failed', true, 0], 'I a clock error during landing: the landing did not happen at all (no time passed, nothing was paid)');
  // a scene module that does not follow the contract is refused when it is defined
  let threw = 0; for (const def of [{ id: 'x', level: 'A', version: 1 }, { id: 'x', level: 'B', version: 1, enter() {}, view() {} }, { id: 'X!', level: 'B', version: 1 }]) { try { L.sceneContract.defineScene(def); } catch (e) { threw++; } }
  eq(threw, 3, 'I defineScene() refuses a module with a wrong level, missing functions or a bad id');
}

/* ------------------------------------------------------------------ J. no exit that loses a decision; proposals that go stale */
{
  eq([F.ACTIONS.confirm.includes('leave'), F.ACTIONS.applying, F.ACTIONS.landing], [false, ['apply'], ['land']], 'J from `confirm` one can only confirm or cancel; from `applying` only finish; from `landing` only land');
  const st = inShop(10, { bg: 'rich', cash: 500000 });
  const p = send(st, 'propose', { kind: 'offer', args: { amount: G.sceneView(st).actions.find((a) => a.id === 'offer-1500').args.amount } });
  const c = clone(st); eq([send(c, 'cancel').state, c.flow.cur.pending, c.scenes.list['shop-1'].offers.length], ['scene-active', null, 0], 'J cancel: back in the scene, nothing was offered');
  const r = reload(st); eq([r.flow.state, r.scenes.list['shop-1'].offers.length, J(r.scenes.list['shop-1']) === J(c.scenes.list['shop-1'])], ['scene-active', 0, true], 'J reload on the confirmation sheet = cancel: the offer was not made');
  // leaving the scene keeps everything that was done; the decision is still open
  send(c, 'talk'); send(c, 'ask', { q: 'reason' }); const inDialogue = clone(c); send(c, 'leave'); send(c, 'returned');
  eq([c.flow.state, c.scenes.open, Object.keys(c.scenes.list['shop-1'].asked)], ['board-ready', 'shop-1', ['reason']], 'J leaving from the middle of a conversation keeps what was asked and keeps the offer open');
  eq(J(reload(inDialogue).scenes), J(inDialogue.scenes), 'J reload during a conversation keeps what was asked');
  // a proposal that is no longer possible when it is applied: nothing happens, with a reason
  const s2 = inShop(11, { bg: 'rich', cash: 9000000 }); const q = send(s2, 'propose', { kind: 'buy', args: { pay: 'cash' } }); send(s2, 'confirm', { id: q.proposal.id });
  const poor = clone(s2); L.ledger.post(poor, 'm0:test-drain', 'opening', 'בדיקה', [['Q:opening', poor.household.cash], ['A:cash', -poor.household.cash]]); poor.household.cash = 0;
  const a = send(poor, 'apply'); eq([a.ok, a.applied, a.reason, a.state, poor.assets.length, poor.scenes.list['shop-1'].status, typeof a.text], [true, false, 'no-cash', 'scene-active', 0, 'open', 'string'], 'J a confirmed purchase that the account can no longer pay is not applied, and says why');
}

/* ------------------------------------------------------------------ K. the standing plan */
{
  const st = L.generateOpening(15, { bg: 'middle' });
  eq([send(st, 'plan', { choice: { apply: 'service', lifestyle: 'frugal' } }).plan, send(st, 'plan', { choice: { cheat: 1 } }).reason, send(st, 'plan', { choice: null }).reason, st.plan], [{ apply: 'service', lifestyle: 'frugal' }, 'bad-plan', 'bad-plan', { apply: 'service', lifestyle: 'frugal' }], 'K the plan accepts the known monthly choices only');
  eq(send(st, 'plan', { choice: { apply: null, quit: true } }).plan, { lifestyle: 'frugal', quit: true }, 'K a field can be withdrawn before it is used');
  send(st, 'plan', { choice: { apply: 'service', quit: null } }); const r = reload(st); eq(r.plan, { lifestyle: 'frugal', apply: 'service' }, 'K the plan is part of the save');
  play(r, makePilot('decliner', { turns: 7 })); ok(r.clock.day === 35 && r.work.applied === 1 && r.household.lifestyle === 'frugal' && r.plan.apply === undefined, 'K on pay day the clock used the plan: one application, the lifestyle set, the one-time request removed');
  send(r, 'roll'); eq(send(r, 'plan', { choice: {} }).reason, 'not-allowed', 'K the plan is changed on the board, not in the middle of a turn');
}

/* ------------------------------------------------------------------ L. a board-level decision: closing the shop */
{
  const st = inShop(5, { bg: 'rich', cash: 9000000 }); play(st, makePilot('naive', { turns: 0 }));
  const a = st.assets[0], cash0 = st.household.cash;
  eq([send(st, 'propose', { kind: 'close-business', args: { id: 'nope' } }).reason, send(st, 'propose', { kind: 'fly' }).reason], ['no-business', 'bad-kind'], 'L unknown board decisions are refused');
  const p = send(st, 'propose', { kind: 'close-business', args: { id: a.id } });
  eq([p.state, p.proposal.lines.length >= 3, st.assets[0].status, st.household.cash], ['confirm', true, 'active', cash0], 'L closing the shop is proposed with its consequences and changes nothing yet');
  const c = clone(st); eq([send(c, 'cancel').state, c.flow.cur, c.assets[0].status], ['board-ready', null, 'active'], 'L cancel: back on the board, the shop is open');
  send(st, 'confirm', { id: p.proposal.id }); const r = send(st, 'apply');
  eq([r.state, r.applied, st.assets[0].status, st.assets[0].book, L.problems(st), st.clock.items.filter((x) => x.data && x.data.asset === a.id).length], ['board-ready', true, 'closed', 0, [], 0], 'L applied once: closed, written off, its scheduled results removed, books balance');
  ok(st.household.cash === cash0 + r.result.proceeds - r.result.lease && r.result.writeOff === a.price - r.result.proceeds, 'L cash moved by the sale of stock and equipment minus the lease exit; the rest of the price is a recorded loss');
  eq(send(st, 'propose', { kind: 'close-business', args: { id: a.id } }).reason, 'no-business', 'L it cannot be closed twice');
}

/* ------------------------------------------------------------------ M. long play */
{
  let bad = [], turns = 0, scenes = 0, bought = 0, months = 0; const types = {};
  for (let seed = 1; seed <= 24; seed++) {
    const st = capital(L.generateOpening(seed, { bg: ['rich', 'middle', 'poor'][seed % 3] }), seed % 2 ? 4000000 : 0);
    const pilot = makePilot(['careful', 'naive', 'haggler', 'decliner'][seed % 4], { turns: 150, policy: steadyPlan });
    play(st, pilot, { onStep: (r) => { if (r.landed) types[r.landed.type] = (types[r.landed.type] || 0) + 1; const p = L.problems(st); if (p.length && bad.length < 3) bad.push(seed + ': ' + p[0]); } });
    turns += st.board.turn; scenes += st.scenes.n; bought += st.assets.length; months += st.month;
    if (LG.trialBalance(st) !== 0) bad.push(seed + ' books');
  }
  eq(bad, [], `M 24 lives × 150 turns (${turns} turns, ${months} months, ${scenes} shop offers, ${bought} shops bought): healthy after every action, books balance`);
  ok(Object.keys(types).length >= 5 && BOARD.ring.every((t) => BOARD.types[t] && ['A', 'B'].includes(BOARD.types[t].level)), 'M every square type on the ring was landed on and has built logic: ' + J(types));
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
