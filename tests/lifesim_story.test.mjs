// מסלול חיים — story engine tests (team 7: T7-01 engine, T7-02 people, T7-03 opportunity). Run: node tests/lifesim_story.test.mjs
// Pure Node, no browser, no network. Sections: A content lint · B determinism · C the story never moves the economy ·
// D 500 seeds × 36 months (cast, assets, follow-ups, repetition, quiet months, health) · E memory: a person who left, a stake
// that was sold, an event that happened, a job that ended · F follow-ups name the right earlier choice · G the central
// opportunity from start to end on every background · H save → load in the middle of the opportunity · I Hebrew forms.
//
// The simulation's hook (docs/life-sim/CONTRACT-story.md v1, built on branch work/life-a): this file runs on both trees.
// On a tree with the hook (schema 2) month() is L.tick(st, choice, { story: Story.hook }). On the schema-1 tree, where tick()
// has no hook yet, month() stands in for it: it runs the tick, draws exactly two numbers from the stream `story` (also when
// the story is off), builds the ctx of the contract and calls Story.hook. The first line of the output says which one ran.
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import { EVENTS, SIGNAL_EVENTS, LATER_EVENTS, OPPORTUNITIES, CH1_BASE, CH1_FOLLOWUPS, OPP_STAND, OPP_COURSE } from '../js/lifesim/content/events/index.js';
import { ROLES, TURNS, NAMES, MENTOR_TITLES } from '../js/lifesim/content/people.js';
import { TEMPLATES } from '../js/lifesim/content/openings.js';

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL ' + msg); } };
const eq = (a, b, msg) => { const x = JSON.stringify(a), y = JSON.stringify(b); ok(x === y, msg + (x === y ? '' : `\n     got      ${x.slice(0, 500)}\n     expected ${y.slice(0, 500)}`)); };
const { rng: R, ledger: LG, storage: ST } = L;
const clone = (x) => JSON.parse(JSON.stringify(x));
// every card a life can meet: a new life is on rules 5 and also draws the later chapters' cards (LATER_EVENTS); the checks
// that are about the chapter-1 catalogue itself keep reading EVENTS
const byId = Object.fromEntries([...EVENTS, ...SIGNAL_EVENTS, ...LATER_EVENTS].map((e) => [e.id, e]));
const SEEDS = Number(process.env.STORY_SEEDS) || 500, MONTHS = Number(process.env.STORY_MONTHS) || 36;   // section D; e.g. STORY_SEEDS=2000 STORY_MONTHS=60
const FREE_BLOCKS = 3;                       // the stand-in for time.js: three free blocks a month

/* ------------------------------------------------------------------ the simulation's hook: the real one, or a stand-in */
/** true on a tree that has tick(state, choice, hooks) (schema 2, CONTRACT-story v1); false on the schema-1 tree. */
const REAL = L.SCHEMA >= 2 && typeof L.time === 'object';
const freeOf = (st, choice) => (REAL ? L.time.planMonth(st, choice).free : FREE_BLOCKS);
/** The stand-in ctx (schema-1 tree only): the same shape and the same checks as storyCtx() of sim/month.js. */
function makeCtx(st, answer, card, followUp) {
  const pos = st.rng.story; let free = FREE_BLOCKS;
  const key = (tag) => { if (typeof tag !== 'string' || !/^[a-z0-9_-]+$/.test(tag)) throw new Error('ctx: bad tag ' + tag); return 'm' + st.month + ':story:' + tag; };
  const amountOk = (a) => { if (!Number.isSafeInteger(a) || a <= 0) throw new Error('ctx: amount ' + a); };
  return {
    month: st.month, answer: answer == null ? null : answer,
    rng: { card, followUp, extra: (tag) => R.mix32(R.mix32(pos ^ R.hashStr(String(tag))) + 0x6D2B79F5) / 4294967296 },
    energy: 7, low: false, plan: Object.freeze({ work: 5, extra: 0, study: 0, side: 0, people: 0, story: 0, free: FREE_BLOCKS, total: 8 }),
    freeBlocks: () => free,
    spendBlocks: (n) => { if (!Number.isInteger(n) || n < 0 || n > free) return false; free -= n; return true; },
    pay(tag, memo, amount, account = 'X:story') {
      amountOk(amount); if (!/^X:story(:[a-z0-9_-]+)*$/.test(account)) throw new Error('ctx.pay: account ' + account);
      const h = st.household, od = st.overdraft, fromCash = Math.min(h.cash, amount), fromOd = Math.min(amount - fromCash, Math.max(0, od.limit - od.balance)), unpaid = amount - fromCash - fromOd;
      LG.post(st, key(tag), 'story', String(memo), [[account, amount], ['A:cash', -fromCash], ['L:overdraft', -fromOd], ['L:arrears', -unpaid]]);
      h.cash -= fromCash; od.balance += fromOd; st.arrears.balance += unpaid;
      return { paid: fromCash + fromOd, unpaid };
    },
    receive(tag, memo, amount, account = 'I:story') {
      amountOk(amount); if (!/^I:story(:[a-z0-9_-]+)*$/.test(account)) throw new Error('ctx.receive: account ' + account);
      LG.post(st, key(tag), 'story', String(memo), [['A:cash', amount], [account, -amount]]); st.household.cash += amount;
      return amount;
    },
    addEnergy: (d) => d,
    note: (t, d = null) => { st.log.push({ m: st.month, t: String(t), d }); if (st.log.length > 60) st.log.splice(0, st.log.length - 60); },
  };
}
/**
 * One month of the game with (or without) the story hook. → the hook's result, or null when the hook did not run.
 * opts.log {paid, received, unpaid, blocks, energy, memos[]} collects what went through ctx; opts.inert(fn) runs the hook with
 * a ctx that does nothing and reports whether anything outside state.story changed.
 */
function month(st, choice = {}, opts = {}) {
  if (st.status !== 'active') return null;
  let res = null;
  const hook = (s, ctx) => {
    const log = opts.log, memoOk = (memo) => { if (typeof memo !== 'string' || !memo || /[{}|]/.test(memo)) throw new Error('story memo is not rendered: ' + memo); };
    if (opts.inert) {
      const snap = clone(s); delete snap.story;
      res = Story.hook(s, { ...ctx, pay: () => ({ paid: 0, unpaid: 0 }), receive: () => 0, spendBlocks: () => true, addEnergy: () => 0, note: () => {},
        asset: { open: () => null, yield: () => ({ net: 0 }), close: () => ({ back: 0 }) } });          // contract v1.2: a share in a partnership goes through ctx.asset
      const after = clone(s); delete after.story; opts.inert(JSON.stringify(snap) === JSON.stringify(after)); return;
    }
    res = Story.hook(s, { ...ctx,
      pay: (tag, memo, amount, account) => { memoOk(memo); const r = ctx.pay(tag, memo, amount, account); if (log) { log.paid += amount; log.unpaid += r.unpaid; } return r; },
      receive: (tag, memo, amount, account) => { memoOk(memo); const r = ctx.receive(tag, memo, amount, account); if (log) log.received += amount; return r; },
      spendBlocks: (n, label) => { const r = ctx.spendBlocks(n, label); if (log) { if (r) log.blocks += n; else log.blocksRefused = (log.blocksRefused || 0) + 1; } return r; },
      addEnergy: (d, label) => { if (log) log.energy += d; return ctx.addEnergy(d, label); },
      // contract v1.2 — a share in the stand is a real asset of the simulation: what is paid for it and what it returns is logged like any other story money
      ...(ctx.asset ? { asset: { open: (id, name, amount, memo) => { memoOk(memo); const r = ctx.asset.open(id, name, amount, memo); if (log) log.paid += amount; return r; },
        yield: (id, value, memo) => { memoOk(memo); const r = ctx.asset.yield(id, value, memo); if (log) log.received += r.net; return r; },
        close: (id, back, memo) => { memoOk(memo); const r = ctx.asset.close(id, back, memo); if (log) log.received += r.back; return r; } } } : {}) });
    if (opts.atHook) opts.atHook(s, res);                                   // the state as the story saw it (step 3b of the month)
  };
  if (REAL) { const m0 = st.month; L.tick(st, choice, opts.story === false ? {} : { story: hook }); return st.month === m0 ? null : res; }
  L.tick(st, choice);
  if (st.status !== 'active') return null;
  R.ensureStream(st, 'story');
  const card = R.next(st, 'story'), followUp = R.next(st, 'story');          // exactly two a month, hook or no hook
  if (opts.story === false) return null;
  hook(st, makeCtx(st, choice.event, card, followUp));
  return res;
}
/** A test-side random source (never the game's streams). */
const lcg = (seed) => { let s = (seed >>> 0) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
/** A player: the careful economy bot + a random answer to the card on the table (15 % of the time: no answer yet). */
function player(seed, { answerBp = 8500, prefer = null } = {}) {
  const rnd = lcg(seed * 7919 + 13);
  return (st) => {
    const c = L.POLICIES.steady(st), card = Story.card(st, { freeBlocks: freeOf(st, c) });
    if (card && rnd() * 10000 < answerBp) {
      const en = card.choices.filter((x) => x.enabled);
      const want = prefer && prefer[card.id] && en.find((x) => [].concat(prefer[card.id]).includes(x.id));
      if (en.length) c.event = { id: card.id, choice: (want || en[Math.floor(rnd() * en.length)]).id };
    }
    return c;
  };
}
const newLife = (seed, opts = {}) => { const st = L.generateOpening(seed, opts); if (opts.opp) Story.init(st, { opp: opts.opp }); return st; };
const tokens = (s) => [...String(s).matchAll(/\{([a-z.]+):([^{}]*)\}/g)].map((m) => [m[1], m[2]]);
const textsOf = (ev) => [ev.title, ev.context, ...(ev.variants || []).map((v) => v.context), ...ev.choices.flatMap((c) => [c.label, c.later])].filter(Boolean);
/** Put a card on the table as if the engine had just drawn it (targeted tests). */
function forceCard(st, id, variant = null) {
  const S = Story.init(st); S.current = { id, shown: st.month, variant, from: null, choice: null }; S.seen[id] = st.month; S.count[id] = (S.count[id] || 0) + 1;
  for (const e of byId[id].onShow || []) if (e.meet) S.people[e.meet].met = true;
}

/* ------------------------------------------------------------------ A. content lint */
{
  const ids = EVENTS.map((e) => e.id);
  ok(new Set(ids).size === ids.length, 'A event ids are unique');
  const base = EVENTS.filter((e) => e.base && e.kind === 'story'), fol = EVENTS.filter((e) => e.kind === 'follow-up');
  ok(base.length >= 12 && fol.length >= 6, `A at least 12 base events and 6 follow-ups (have ${base.length} + ${fol.length}; opportunity stages: ${OPP_STAND.length + OPP_COURSE.length})`);
  eq([CH1_BASE.length, CH1_FOLLOWUPS.length, OPP_STAND.length, OPP_COURSE.length].reduce((a, b) => a + b, 0), EVENTS.length, 'A the catalogue is the four files');
  const roleIds = ROLES.map((r) => r.id);
  eq(roleIds.slice().sort(), ['employer', 'family', 'friend', 'mentor', 'partner', 'rival'], 'A six recurring characters: family, friend, employer, mentor, partner, rival');
  ok(ROLES.every((r) => r.wants && r.limit && r.helps && r.remembers && Number.isInteger(r.closeness) && Number.isInteger(r.trust)), 'A every character has wants, a limit, what they help with, what they remember');
  ok(roleIds.every((id) => TURNS.filter((t) => t.person === id).length === 3), 'A three developments (turns) per character');
  ok(new Set(TURNS.map((t) => t.id)).size === TURNS.length && TURNS.every((t) => !byId[t.id]), 'A turn ids are unique and are not event ids');
  const MONEY_OPS = ['out', 'in', 'lend', 'repay', 'invest', 'payout', 'dividend', 'writeoff', 'time', 'energy', 'follow'];
  ok(TURNS.every((t) => t.effects.every((e) => !MONEY_OPS.some((k) => k in e))), 'A a turn never moves money, time or energy');
  ok(new Set(NAMES).size === NAMES.length && NAMES.length >= 8, 'A name list has no repeats');

  let shape = [], links = [], cond = [], tone = [], moneyOnly = [], noFree = [];
  const scheduled = new Set(); const followMap = {};       // followMap[target] = Set of 'from:choice'
  const sample = L.generateOpening(11, { bg: 'middle', tpl: 'm2' }); Story.init(sample); sample.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false }; sample.story.people.partner.met = true; sample.story.people.employer.present = true;
  for (const ev of EVENTS) {
    if (!ev.title || !ev.context || !['story', 'follow-up', 'opportunity'].includes(ev.kind) || !['good', 'neutral', 'hard'].includes(ev.tone) || !ev.feel || !Array.isArray(ev.cast)) shape.push(ev.id + ' fields');
    if (ev.choices.length < 2) shape.push(ev.id + ' choices');
    if (new Set(ev.choices.map((c) => c.id)).size !== ev.choices.length) shape.push(ev.id + ' choice ids');
    if (ev.default && !ev.choices.some((c) => c.id === ev.default)) shape.push(ev.id + ' default');
    if (ev.kind === 'follow-up' && ev.base) shape.push(ev.id + ' follow-up in the pool');
    for (const pid of [...ev.cast, ...(ev.about || [])]) if (!roleIds.includes(pid)) shape.push(ev.id + ' cast ' + pid);
    const inCast = (pid) => ev.cast.includes(pid) || (ev.about || []).includes(pid);
    const checkTokens = (strs, extra) => { for (const [k, body] of strs.filter(Boolean).flatMap(tokens)) {
      if (k === 'name' || k === 'title') { if (!inCast(body) && !extra.includes(body)) shape.push(ev.id + ' names ' + body + ' who is not in its cast'); }
      else if (k.startsWith('g.')) { if (!inCast(k.slice(2)) && !extra.includes(k.slice(2))) shape.push(ev.id + ' uses the form of ' + k.slice(2) + ' who is not in its cast'); }
      else if (k !== 'g' && k !== 'amt') shape.push(ev.id + ' unknown token ' + k);
    } };
    checkTokens([ev.title, ev.context, ...(ev.variants || []).map((v) => v.context)], []);
    for (const ch of ev.choices) checkTokens([ch.label, ch.later, ...ch.effects.flatMap((e) => Object.values(e).filter(Array.isArray).map((x) => x[2]).filter((x) => typeof x === 'string'))], (ch.need || []).filter((n) => n.startsWith('present:')).map((n) => n.slice(8)));
    for (const c of [...((ev.when && ev.when.need) || []), ...ev.choices.flatMap((x) => x.need || []), ...(ev.variants || []).flatMap((v) => [...(v.need || []), ...(v.mod || []).map((x) => x[0])])]) {
      try { Story.test(c, sample, sample.story, { variant: 'x' }); } catch (e) { cond.push(ev.id + ': ' + c); }
      if (/^!?bg:/.test(c)) cond.push(ev.id + ' tests the background: ' + c);
    }
    for (const ch of ev.choices) for (const e of ch.effects) if (e.follow) {
      const f = e.follow; for (const t of [f, f.else].filter(Boolean)) {
        if (!byId[t.id]) links.push(ev.id + '.' + ch.id + ' → unknown ' + t.id); else if (byId[t.id].base) links.push(ev.id + ' schedules a pool event ' + t.id);
        if (!(t.after[0] >= 1 && t.after[1] >= t.after[0])) links.push(ev.id + ' after');
        scheduled.add(t.id); (followMap[t.id] ||= new Set()).add(ev.id + ':' + ch.id);
      }
    }
    if (ev.tone === 'hard') tone.push(ev.id);
    // where a person asks and a choice costs money, there is also a way to answer without money; every card can be left for free
    const pays = (c) => c.effects.some((e) => e.out || e.lend || e.invest);
    if (ev.cast.length && ev.choices.some(pays) && !ev.choices.some((c) => !pays(c))) moneyOnly.push(ev.id);
    for (const v of ev.variants || [null]) { const shown = ev.choices.filter((c) => !(c.need || []).some((n) => n.startsWith('variant:') && !n.slice(8).split(',').includes(v && v.id))); if (!shown.some((c) => !pays(c))) noFree.push(ev.id + (v ? '/' + v.id : '')); }
  }
  eq(shape, [], 'A every event has a title, context, tone, feel, cast, 2+ choices, a valid default, and names only people it casts');
  eq(cond, [], 'A every condition parses, and none looks at the economic background');
  eq(links, [], 'A every scheduled follow-up exists and is not a pool event');
  eq(EVENTS.filter((e) => !e.base && !scheduled.has(e.id)).map((e) => e.id), [], 'A every non-pool event is scheduled by some choice (reachable)');
  for (const t of TURNS) for (const c of t.need) { try { Story.test(c, sample, sample.story, {}); } catch (e) { cond.push('turn ' + t.id + ': ' + c); } }
  eq(cond, [], 'A every turn condition parses');
  ok(tone.length * 3 <= EVENTS.length, `A tone budget: hard events ${tone.length} of ${EVENTS.length} (at most a third)`);
  eq(moneyOnly, [], 'A where a person asks for something there is always a choice that is not money');
  eq(noFree, [], 'A every card, in every variant, has a choice that costs no money');
  const feels = new Set(EVENTS.map((e) => e.feel));
  eq(['joy', 'humour', 'pride', 'doubt', 'disappointment', 'trust', 'reconciliation', 'comeback'].filter((f) => !feels.has(f)), [], 'A the emotional range of the brief is present (joy, humour, pride, doubt, disappointment, trust, reconciliation, comeback)');
  const allText = [...EVENTS.flatMap(textsOf), ...TURNS.map((t) => t.text)].join('\n');
  ok(!/מחלה|חולה|בית חולים|מוות|נפטר|לוויה|תאונה|סרטן/.test(allText), 'A no illness, death or accident anywhere in chapter 1');
  eq(OPPORTUNITIES.map((o) => [o.id, !!byId[o.first], byId[o.first] && byId[o.first].must === true]), [['opp_stand', true, true], ['opp_course', true, true]], 'A two central opportunities, each with an opening stage');
  // section D plays new lives, which are on rules 5 and also meet the later chapters' cards: their follow-ups are declared
  // in LATER_EVENTS (the catalogue checks of those cards are tests/lifesim_story_ch23.test.mjs section A)
  for (const ev of LATER_EVENTS) for (const ch of ev.choices) for (const e of ch.effects) if (e.follow) for (const t of [e.follow, e.follow.else].filter(Boolean)) (followMap[t.id] ||= new Set()).add(ev.id + ':' + ch.id);
  globalThis.__followMap = followMap;
}

/* ------------------------------------------------------------------ B. determinism */
{
  const run = (seed, opts) => { const st = newLife(seed, opts); const p = player(seed); const ev = []; for (let i = 0; i < 36; i++) { const r = month(st, p(st)); if (r) ev.push(r.events.map((e) => e.type + ':' + e.id).join(',')); } return [JSON.stringify(st), ev.join('|')]; };
  for (const seed of [1, 2, 77, 4242, 900001]) { const a = run(seed), b = run(seed); ok(a[0] === b[0] && a[1] === b[1], 'B seed ' + seed + ': two runs give the same state, byte for byte, and the same cards'); }
  ok(run(5)[1] !== run(6)[1], 'B another seed tells another story');
  const a = newLife(31), b = newLife(31); Story.init(a); for (let i = 0; i < 9; i++) L.tick(b, {}); Story.init(b);
  eq(a.story.people, b.story.people, 'B the cast of a seed is the same whenever the story is created (month 0 or month 9)');
  eq([a.story.vars, a.story.opp.id], [b.story.vars, b.story.opp.id], 'B the stake, the fee and the opportunity too');
  let threw = false; try { Story.step(newLife(3), {}); } catch (e) { threw = true; } ok(threw, 'B the engine refuses to run without the caller\'s random numbers (it has no source of its own)');
  const src = (await import('node:fs')).readFileSync(new URL('../js/lifesim/story.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  ok(!/Math\.random|Date\b|\bnext\(|st\.rng|state\.rng|ensureStream/.test(src), 'B story.js reads no clock, no Math.random and no random stream');
  ok([...src.matchAll(/from\s+'([^']+)'/g)].every((m) => m[1].startsWith('./') && !m[1].includes('..')), 'B story.js imports only files inside js/lifesim');
}

/* ------------------------------------------------------------------ C. the story never moves the economy */
{
  let same = 0, n = 0, macroSame = 0, shockSame = 0, untouched = 0, months = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const a = newLife(seed), b = newLife(seed), p = player(seed);
    let okRng = true, okMacro = true, okShock = true;
    for (let i = 0; i < 36; i++) {
      const choice = p(a), plain = { ...choice }; delete plain.event;
      month(a, choice); month(b, plain, { story: false });
      if (a.status !== 'active' || b.status !== 'active') break;
      months++;
      if (JSON.stringify(a.rng) !== JSON.stringify(b.rng)) okRng = false;
      if (JSON.stringify(a.macro) !== JSON.stringify(b.macro)) okMacro = false;
      if (JSON.stringify(a.shock) !== JSON.stringify(b.shock)) okShock = false;
    }
    n++; if (okRng) same++; if (okMacro) macroSame++; if (okShock) shockSame++;
  }
  eq([same, macroSame, shockSame], [n, n, n], `C ${n} lives × 36 months with and without the story: every random stream (macro, job, shock, story, open.*), the macro path and the unplanned-expense months are identical`);
  // the hook itself never writes state.rng, and writes nothing outside state.story except through ctx
  for (let seed = 1; seed <= 20; seed++) {
    const st = newLife(seed), p = player(seed); let clean = true;
    for (let i = 0; i < 30 && st.status === 'active'; i++) month(st, p(st), { inert: (same1) => { if (!same1) clean = false; } });
    if (clean) untouched++;
  }
  eq(untouched, 20, 'C with a ctx that does nothing, the hook changes state.story and nothing else (20 lives × 30 months)');
  ok(months > 1500, 'C compared months: ' + months);
}

/* ------------------------------------------------------------------ D. 500 seeds × 36 months, random answers */
const STATS = { bytes: 0, withdrawn: 0, blocksRefused: 0, lives: 0, months: 0, quiet: 0, cards: 0, turns: 0, waiting: 0, byEvent: {}, hard: 0, dropped: 0, auto: 0, refused: 0, paid: 0, received: 0, unpaid: 0, bankrupt: 0, lapsed: 0, oppEnded: 0, perLifeQuiet: [] };
{
  const bad = { cast: [], asset: [], need: [], follow: [], repeat: [], cool: [], hardGap: [], choices: [], health: [], names: [], oneCard: [], tag: [] };
  const push = (k, msg) => { if (bad[k].length < 5) bad[k].push(msg); else bad[k].count = (bad[k].count || 5) + 1; };
  const followMap = globalThis.__followMap;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const st = newLife(seed), p = player(seed); STATS.lives++;
    const lastShown = {}, lastTag = {}; let lastHard = -99, q = 0, mths = 0;
    for (let i = 0; i < MONTHS; i++) {
      const log = { paid: 0, received: 0, unpaid: 0, blocks: 0, energy: 0 };
      // checked on the state the story saw when it drew the card: who is around, what is held, the card's own conditions
      const atHook = (s, r) => { const S0 = s.story, m0 = s.month; for (const e of r.events) if (e.type === 'card') { const ev = byId[e.id];
        for (const pid of ev.cast) { const q2 = S0.people[pid]; if (!q2.present || !q2.met || q2.left != null || (pid === 'employer' && (!s.job || s.job.ending))) push('cast', `${seed}@${m0} ${e.id} casts ${pid}`); }
        for (const id of ev.assets || []) if (id === '@shop' ? !s.assets.some((a) => a.kind === 'business' && a.status === 'active') : !S0.assets[id] || S0.assets[id].status !== 'active') push('asset', `${seed}@${m0} ${e.id} needs ${id}`);   // '@shop' = a shop the player runs (the simulation's asset), any other id = a share the story opened
        for (const c of (ev.when && ev.when.need) || []) if (!Story.test(c, s, S0, {})) push('need', `${seed}@${m0} ${e.id} shown although ${c} is false`);
        if (ev.opp && S0.opp.id !== ev.opp) push('need', `${seed}@${m0} ${e.id} belongs to another opportunity`);
      } if (r.events.some((e) => e.type === 'withdrawn')) STATS.withdrawn++; };
      const res = month(st, p(st), { log, atHook }); if (!res) break;
      const S = st.story, m = st.month; STATS.months++; mths++; STATS.blocksRefused += log.blocksRefused || 0;
      STATS.paid += log.paid; STATS.received += log.received; STATS.unpaid += log.unpaid;
      const cards = res.events.filter((e) => e.type === 'card');
      if (cards.length > 1) push('oneCard', seed + '@' + m);
      if (!res.events.some((e) => e.type === 'card' || e.type === 'waiting' || e.type === 'turn')) { STATS.quiet++; q++; }
      for (const e of res.events) {
        if (e.type === 'turn') { STATS.turns++; const t = TURNS.find((x) => x.id === e.id); const txt = Story.turnText(st, e.id); if (/[{}|]/.test(txt)) push('names', 'turn ' + e.id); if (e.id.endsWith('_drifts') || e.id.endsWith('_moves') || e.id.endsWith('_moves_on')) { if (S.people[t.person].present) push('cast', 'turn ' + e.id + ' did not remove ' + t.person); } }
        if (e.type === 'waiting') STATS.waiting++;
        if (e.type === 'dropped') STATS.dropped++;
        if (e.type === 'refused') STATS.refused++;
        if (e.type === 'answered' && e.auto) STATS.auto++;
      }
      for (const e of cards) {
        const ev = byId[e.id]; STATS.cards++; STATS.byEvent[e.id] = (STATS.byEvent[e.id] || 0) + 1;
        // cast at the end of the month: still present, met, not departed; an employer only with a job that goes on
        for (const pid of ev.cast) { const q2 = S.people[pid]; if (!q2.present || !q2.met || q2.left != null || (pid === 'employer' && (!st.job || st.job.ending))) push('cast', `${seed}@${m} ${e.id} casts ${pid} (end of month)`); }
        // follow-up: scheduled by exactly the event and the choice it names, and that choice is what the player did
        if (!ev.base) {
          if (!e.from || !followMap[e.id] || !followMap[e.id].has(e.from + ':' + e.choice)) push('follow', `${seed}@${m} ${e.id} from ${e.from}:${e.choice} is not a declared follow-up`);
          else if (S.chose[e.from] !== e.choice) push('follow', `${seed}@${m} ${e.id}: the player chose ${S.chose[e.from]} in ${e.from}, not ${e.choice}`);
        } else if (e.from) push('follow', `${seed}@${m} pool event ${e.id} has a source`);
        // repetition
        if ((S.count[e.id] || 0) > (ev.max || 1)) push('repeat', `${seed}@${m} ${e.id} shown ${S.count[e.id]} times`);
        const selfGap = (ev.when && ev.when.notWithin && ev.when.notWithin.self) || 999;
        if (lastShown[e.id] != null && m - lastShown[e.id] < selfGap) push('cool', `${seed}@${m} ${e.id} again after ${m - lastShown[e.id]} months`);
        lastShown[e.id] = m;
        if (ev.base) for (const [tag, gap] of (ev.when && ev.when.notWithin && ev.when.notWithin.tags) || []) if (lastTag[tag] != null && m - lastTag[tag] < gap) push('tag', `${seed}@${m} ${e.id}: another "${tag}" ${m - lastTag[tag]} months ago`);
        for (const t of ev.tags || []) lastTag[t] = m;
        if (ev.tone === 'hard') { STATS.hard++; if (ev.base && m - lastHard <= 2) push('hardGap', `${seed}@${m} ${e.id} ${m - lastHard} months after a hard card`); lastHard = m; }
        // what the player sees: 2–4 choices, one of them possible and one of them free; no unrendered token; only cast is named
        const c = Story.card(st, { freeBlocks: FREE_BLOCKS });
        if (!c || c.id !== e.id) { push('choices', `${seed}@${m} ${e.id} is not the card on the table`); continue; }
        if (c.choices.length < 2 || c.choices.length > 4) push('choices', `${seed}@${m} ${e.id} offers ${c.choices.length} choices`);
        // a BILL card (`bill: true`, later chapters) is a debt falling due: by design none of its choices is free, and it may be
        // on the table with nothing affordable (the simulation's rule for an unpaid bill then applies) — the rule is for every other card
        if (ev.bill) { if (c.choices.some((x) => x.now.cash >= 0)) push('choices', `${seed}@${m} ${e.id} is a bill with a free choice`); }
        else if (!c.choices.some((x) => x.enabled && x.now.cash >= 0)) push('choices', `${seed}@${m} ${e.id} has no free choice that is possible`);
        const txt = [c.title, c.context, ...c.choices.flatMap((x) => [x.label, x.later || ''])].join(' ');
        if (/[{}|]/.test(txt)) push('names', `${seed}@${m} ${e.id} has an unrendered token`);
      }
      const hp = [...L.problems(st), ...Story.problems(st)]; if (hp.length) push('health', `${seed}@${m} ${hp[0]}`);
      if (log.unpaid > 0) push('health', `${seed}@${m} a story payment became an unpaid bill`);
    }
    if (st.status !== 'active' || (st.record && st.record.arrangements > 0)) STATS.bankrupt++;
    if (st.story) { if (st.story.opp.outcome === 'lapsed') STATS.lapsed++; if (st.story.opp.ended != null) STATS.oppEnded++; }
    if (mths >= 30) STATS.perLifeQuiet.push(q / mths);
    if (st.story) STATS.bytes = Math.max(STATS.bytes, JSON.stringify(st.story).length);
  }
  eq(bad.cast, [], `D no card casts a person who is absent, not yet met or departed (${SEEDS} seeds × ${MONTHS} months)`);
  eq(bad.asset, [], 'D no card about an asset that is not held');
  eq(bad.need, [], 'D every card\'s own conditions hold when it is shown (housing, job, flags, opportunity)');
  eq(bad.follow, [], 'D every follow-up was scheduled by the event and choice it names, and the player made that choice');
  eq(bad.repeat, [], 'D no event is shown more often than its limit');
  eq(bad.cool, [], 'D no event returns inside its own cooldown');
  eq(bad.tag, [], 'D no two requests of the same kind inside the tag cooldown (money asks)');
  eq(bad.hardGap, [], 'D no new hard card within two months of a hard card');
  eq(bad.oneCard, [], 'D at most one new card a month');
  eq(bad.choices, [], 'D every card on the table offers 2–4 choices, at least one possible and free');
  eq(bad.names, [], 'D rendered text (cards and turns) has no leftover token');
  eq(bad.health, [], 'D state.problems() and story.problems() are empty after every month; no story payment turned into an unpaid bill');
  const share = STATS.quiet / STATS.months;
  ok(share >= 0.35 && share <= 0.60, `D quiet months: ${(share * 100).toFixed(1)} % of ${STATS.months} months (stated range 35–60 %)`);
  const sorted = STATS.perLifeQuiet.slice().sort((a, b) => a - b);
  ok(sorted[Math.floor(sorted.length * 0.05)] >= 0.2, `D 95 % of lives have at least 20 % quiet months (5th percentile ${(sorted[Math.floor(sorted.length * 0.05)] * 100).toFixed(0)} %)`);
  ok(STATS.hard * 3 <= STATS.cards, `D hard cards shown: ${STATS.hard} of ${STATS.cards} (at most a third)`);
  eq(STATS.lapsed, 0, 'D no opportunity lapsed because a stage could not be shown');
  const never = EVENTS.filter((e) => !STATS.byEvent[e.id]).map((e) => e.id);
  ok(never.length <= 3, `D almost every event appears in ${SEEDS} lives; never seen: ` + JSON.stringify(never));
  ok(STATS.bytes < 12000, 'D the story part of a save stays small: largest ' + STATS.bytes + ' bytes');
}

/* ------------------------------------------------------------------ E. memory: who left, what was sold, what happened */
{
  // E1 — a friend who drifted away is never cast again; a follow-up that needs them is dropped; they can come back
  let cast = 0, dropped = 0, lives = 0, reached = 0, back = 0, castAfterBack = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const st = newLife(seed, { opp: 'opp_course' }); const S = Story.init(st); const p = player(seed, { prefer: { friend_reaches_out: 'meet' } });
    for (let i = 0; i < 3; i++) S.people.friend.memory.push({ m: 0, tag: 'declined' }); S.people.friend.closeness = 2;
    S.pending.push({ id: 'friend_sorted', due: 6, from: 'friend_asks_loan', choice: 'time' }); S.chose.friend_asks_loan = 'time';
    let left = null, returned = null;
    for (let i = 0; i < 48; i++) {
      const res = month(st, p(st)); if (!res) break;
      if (left == null && S.people.friend.left != null) left = st.month;
      if (left != null && returned == null && S.people.friend.present) returned = st.month;
      for (const e of res.events) {
        if (e.type === 'card' && byId[e.id].cast.includes('friend')) { if (left != null && returned == null) cast++; else if (returned != null) castAfterBack++; }
        if (e.type === 'dropped' && e.id === 'friend_sorted') dropped++;
        if (e.type === 'card' && e.id === 'friend_reaches_out') reached++;
      }
    }
    if (left != null) lives++; if (returned != null) back++;
  }
  ok(lives >= 55, 'E a friend who heard "no" three times drifts away (' + lives + ' of 60 lives)');
  eq(cast, 0, 'E after leaving, the friend is in no card');
  eq(dropped, lives, 'E the follow-up that needed the friend was dropped in each of those lives, not shown');
  ok(reached > 0 && back > 0, `E reconciliation: the friend wrote again in ${reached} lives and came back in ${back}`);
  ok(castAfterBack > 0, 'E after coming back the friend is cast again (' + castAfterBack + ' cards)');

  // E2 — a stake that was sold: its continuation never appears; the sale is remembered
  const toResult = (seed, sellHow) => {
    const st = newLife(seed, { opp: 'opp_stand', bg: 'rich', tpl: 'r1' });
    const p = player(seed, { answerBp: 10000, prefer: { stand_idea: 'hear', stand_numbers: 'count', stand_choice: 'partner', stand_result: 'stay', stand_next_season: sellHow === 'card' ? 'sell' : 'formal' } });
    const seen = []; let soldAt = null, received = 0;
    for (let i = 0; i < 40; i++) {
      const log = { paid: 0, received: 0, unpaid: 0, blocks: 0, energy: 0 };
      if (sellHow === 'sim' && soldAt == null && st.story && st.story.flags.stand_continues != null) { const a = st.assets.find((x) => x.id === 'stand'); L.business.closeStake(st, 'stand', a.book, 'מכירת החלק'); soldAt = st.month; }   // the simulation sold it
      const res = month(st, p(st), { log }); if (!res) break;
      for (const e of res.events) if (e.type === 'card') seen.push(e.id);
      if (res.events.some((e) => e.type === 'answered' && e.id === 'stand_next_season')) received = log.received;
    }
    return { st, seen, received };
  };
  const kept = toResult(8, 'keep'), sim = toResult(8, 'sim'), sold = toResult(8, 'card');
  ok(kept.seen.includes('stand_next_season') && kept.st.story.assets.stand.status === 'active' && kept.st.story.flags.stand_formal != null, 'E a partner who stays gets the second-season stage, and the stake stays active');
  ok(sim.seen.includes('stand_result') && !sim.seen.includes('stand_next_season') && sim.st.story.assets.stand.status === 'sold', 'E when the business is sold through the simulation, the second-season stage is dropped and the sale is remembered');
  ok(sold.st.story.assets.stand.status === 'sold' && sold.st.story.assets.stand.stake === 0 && sold.received > 0 && sold.st.story.flags.stand_sold != null, 'E selling the share through the card pays the remaining stake and closes it (received ' + L.money.fmt(sold.received) + ')');
  ok(!Story.test('asset:stand', sold.st, sold.st.story, {}), 'E a sold stake no longer satisfies asset:stand');

  // E3 — a job that ended: the old employer's follow-up is dropped; the new employer is another person with no memory
  {
    const st = newLife(21, { bg: 'middle', tpl: 'm1' }); let p = player(21, { answerBp: 10000, prefer: { boss_extra_shift: 'take' } });
    for (let i = 0; i < 6; i++) month(st, p(st));
    const S = st.story; forceCard(st, 'boss_extra_shift'); const old = S.people.employer.name;
    month(st, { ...L.POLICIES.steady(st), event: { id: 'boss_extra_shift', choice: 'take' } });
    ok(S.pending.some((q) => q.id === 'boss_remembers' && q.jobKey === S.jobKey) && S.people.employer.memory.some((x) => x.tag === 'took_shift'), 'E the employer remembers the extra shift, and the follow-up is tied to this job');
    S.pending.find((q) => q.id === 'boss_remembers').chanceBp = 10000;
    st.job = null; let shown = false, dropped2 = false, fresh = null;         // the job ended
    for (let i = 0; i < 12; i++) { const res = month(st, { ...L.POLICIES.steady(st) }); if (!res) break; if (!fresh && st.job) fresh = [S.people.employer.name, S.people.employer.memory.length, S.people.employer.trust]; for (const e of res.events) { if (e.type === 'card' && e.id === 'boss_remembers') shown = true; if (e.type === 'dropped' && e.id === 'boss_remembers') dropped2 = true; } }
    { const st2 = newLife(22, { bg: 'middle', tpl: 'm1' }); const p2 = player(22, { answerBp: 0 }); for (let i = 0; i < 6; i++) month(st2, p2(st2));
      forceCard(st2, 'employer_feedback'); st2.story.current.jobKey = st2.story.jobKey; st2.job = null;
      const r2 = month(st2, { lifestyle: 'frugal', event: { id: 'employer_feedback', choice: 'goal' } });
      ok(r2.events.some((e) => e.type === 'withdrawn' && e.id === 'employer_feedback') && !r2.events.some((e) => e.type === 'answered') && r2.effects.length === 0 && !st2.story.people.employer.memory.length, 'E a card from an employer whose job ended is withdrawn, and an answer to it does nothing'); }
    ok(!shown && dropped2, 'E after the job ended, "boss remembers" is dropped, not shown by a new employer');
    ok(fresh && fresh[0] !== old && fresh[1] === 0 && fresh[2] === 2 && S.flags.job_ended != null, 'E the next workplace is a new person with an empty memory; the story remembers that a job ended');
  }
  // E4 — an event that happened is remembered through a save
  {
    const st = newLife(5); const p = player(5); for (let i = 0; i < 14; i++) month(st, p(st));
    const mem = new Map(), store = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, v); } };
    ok(ST.save(store, 's', st).ok, 'E a life with a story saves through the existing storage wrapper'); const ld = ST.load(store, 's');
    ok(ld.ok && JSON.stringify(ld.state.story) === JSON.stringify(st.story), 'E seen events, pending follow-ups, people and their memory survive a save and load unchanged');
    ok(Object.keys(st.story.seen).length >= 3, 'E (the saved life had seen ' + Object.keys(st.story.seen).length + ' events)');
  }
}

{
  // E5 — a time block given to people moves one relationship, at most once in six months per person
  const st = newLife(14); const S = Story.init(st); const u = { card: 0.99, followUp: 0.5, variant: 0.5, delay: 0.5 }; const c0 = S.people.friend.closeness, f0 = S.people.family.closeness; const who = [];
  for (let i = 0; i < 6; i++) { st.month += 1; const r = Story.step(st, { u, people: i < 2 ? 'friend' : true }); who.push(...r.events.filter((e) => e.type === 'time-with').map((e) => e.person + (e.closer ? '+' : ''))); }
  ok(who.length === 6 && who[0] === 'friend+' && who[1] === 'friend' && who.filter((x) => x === 'friend+').length === 1 && S.people.friend.closeness === c0 + 1 && S.people.family.closeness === Math.min(4, f0 + 1), 'E a block of time with people brings one person closer, not every month: ' + who.join(' '));
}

/* ------------------------------------------------------------------ F. follow-ups reference the right earlier choice */
{
  const outcomes = {};
  for (const choice of ['lend', 'time', 'check', 'decline']) {
    const seen = new Set(); let lentLeft = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const st = newLife(seed, { bg: 'rich', tpl: 'r1', opp: 'opp_course' }); const p = player(seed, { answerBp: 10000, prefer: { course_open_day: 'no', friend_avoids: 'plan', friend_pays_part: 'take' } });
      for (let i = 0; i < 4; i++) month(st, p(st));
      const S = st.story; if (S.current) { S.current = null; } S.count.friend_asks_loan = 0; forceCard(st, 'friend_asks_loan');
      month(st, { ...L.POLICIES.steady(st), event: { id: 'friend_asks_loan', choice } });
      if (S.chose.friend_asks_loan !== choice) continue;
      for (let i = 0; i < 28; i++) { const res = month(st, p(st)); if (!res) break; for (const e of res.events) if (e.type === 'card' && e.from === 'friend_asks_loan') { seen.add(e.id); if (e.choice !== choice) seen.add('WRONG:' + e.id); } for (const e of res.events) if (e.type === 'card' && ['friend_pays_part', 'friend_settles'].includes(e.id)) seen.add(e.id); }
      lentLeft += S.lent.friend || 0;
    }
    outcomes[choice] = [...seen].sort(); if (choice === 'lend') ok(lentLeft === 0, 'F every loan to the friend is settled or forgiven within 28 months (nothing dangling in 40 lives)');
  }
  eq(outcomes.lend.filter((x) => x.startsWith('friend_')), ['friend_avoids', 'friend_pays_part', 'friend_repays', 'friend_settles'], 'F lending leads to "repays" or "avoids" (and from "avoids" to the partial payment and the settlement)');
  eq([outcomes.time, outcomes.check], [['friend_sorted'], ['friend_sorted']], 'F helping with time or checking together leads only to "sorted"');
  eq(outcomes.decline, [], 'F declining leads to no follow-up at all (no punishment card)');
  // the variant of a follow-up matches the choice
  const st = newLife(3, { opp: 'opp_course' }); const p0 = player(3, { answerBp: 10000, prefer: { course_open_day: 'no' } }); for (let i = 0; i < 4; i++) month(st, p0(st));
  st.story.current = null; forceCard(st, 'friend_asks_loan'); month(st, { ...L.POLICIES.steady(st), event: { id: 'friend_asks_loan', choice: 'check' } });
  let variant = null; for (let i = 0; i < 6 && !variant; i++) { const res = month(st, L.POLICIES.steady(st)); const c = res.events.find((e) => e.type === 'card' && e.id === 'friend_sorted'); if (c) variant = c.variant; }
  eq(variant, 'budget', 'F "sorted" after checking the numbers together tells the budget story, not the garage one');
}

/* ------------------------------------------------------------------ G. the central opportunity, start to end, every background */
const OPP = { table: {}, bands: {}, outcomes: {} };
{
  const FINAL = { opp_stand: 5, opp_course: 6 };
  const NEED = { opp_stand: ['stand_idea', 'stand_numbers', 'stand_choice', 'stand_result', 'stand_next_season', 'stand_without_you'], opp_course: ['course_open_day', 'course_terms', 'course_choice', 'course_midway', 'course_result', 'course_after', 'course_cohort_news', 'course_subsidised', 'course_retake'] };
  const ENGAGED = { stand_idea: ['hear', 'prep'], course_open_day: ['go', 'mail'], course_choice: ['enrol', 'wait'], course_subsidised: ['enrol_sub', 'enrol_full'], course_midway: ['push', 'together', 'boss'], course_result: ['retake', 'cv', 'party'] };
  for (const opp of ['opp_stand', 'opp_course']) for (const bg of ['rich', 'middle', 'poor']) {
    let lives = 0, started = 0, ended = 0, final = 0, lapsed = 0, alive = 0, sumLen = 0; const seenIds = new Set(); const bad = [];
    for (const tpl of TEMPLATES.filter((t) => t.bg === bg)) for (let seed = 1; seed <= 40; seed++) {
      const st = newLife(seed * 31 + 7, { bg, tpl: tpl.id, opp }); const p = player(seed * 31 + 7, { answerBp: 9000, prefer: seed % 2 ? null : ENGAGED }); lives++;   // half the players answer at random, half lean in
      for (let i = 0; i < 48; i++) { const res = month(st, p(st)); if (!res) break; for (const e of res.events) if (e.type === 'card' && byId[e.id].opp) { seenIds.add(e.id); if (byId[e.id].opp !== opp) bad.push(e.id); if (e.id === 'stand_result') OPP.bands[e.variant] = (OPP.bands[e.variant] || 0) + 1; } }
      const o = st.story.opp;
      if (st.status === 'active') { alive++; if (o.started != null) started++; if (o.ended != null) { ended++; sumLen += o.ended - o.started; OPP.outcomes[o.outcome] = (OPP.outcomes[o.outcome] || 0) + 1; } if (o.stage === FINAL[opp]) final++; if (o.outcome === 'lapsed') lapsed++; }
    }
    OPP.table[opp + '/' + bg] = { lives, alive, started, ended, final, avgMonths: ended ? +(sumLen / ended).toFixed(1) : null };
    ok(alive > 0 && started === alive && ended === alive && lapsed === 0, `G ${opp} on background ${bg}: started and ended in every life still active after 48 months (${ended}/${alive}; ${lives - alive} lives collapsed first)`);
    ok(final >= alive * 0.95, `G ${opp} / ${bg}: the continuation stage was reached in ${final}/${alive} lives`);
    eq([NEED[opp].filter((id) => !seenIds.has(id)), bad], [[], []], `G ${opp} / ${bg}: preparation, partial information, choice, outcome and continuation all appear, and no stage of the other opportunity`);
  }
  eq(['great', 'ok', 'thin', 'loss'].filter((b) => !OPP.bands[b]), [], 'G the stand ends in all four outcome bands: ' + JSON.stringify(OPP.bands));
  // every way in is possible and none is a sure win: a full partner can lose money, a lender can wait, declining costs nothing
  const net = { partner: [], lend: [], hands: [], no: [] };
  for (const how of Object.keys(net)) for (let seed = 1; seed <= 60; seed++) {
    const st = newLife(seed, { bg: 'rich', tpl: 'r1', opp: 'opp_stand' }); const p = player(seed, { answerBp: 10000, prefer: { stand_idea: 'hear', stand_choice: how, stand_result: ['cashout', 'collect', 'forgive', 'envelope', 'pack'] } });
    let sum = 0; for (let i = 0; i < 30; i++) { const log = { paid: 0, received: 0, unpaid: 0, blocks: 0, energy: 0 }; const c = p(st); const res = month(st, c, { log }); if (!res) break; if (c.event && byId[c.event.id].opp) sum += log.received - log.paid; }
    if (st.story.chose.stand_choice === how) net[how].push(sum);
  }
  ok(net.partner.some((x) => x > 0) && net.partner.some((x) => x < 0), `G a full partner sometimes gains and sometimes loses (${net.partner.filter((x) => x > 0).length} gains, ${net.partner.filter((x) => x < 0).length} losses of ${net.partner.length})`);
  ok(net.lend.some((x) => x === 0) && net.lend.some((x) => x < 0), `G a lender sometimes gets everything back and sometimes not (${net.lend.filter((x) => x === 0).length} whole, ${net.lend.filter((x) => x < 0).length} short of ${net.lend.length})`);
  ok(net.no.length > 0 && net.no.every((x) => x === 0), 'G declining costs no money, and the friend is still there: ' + net.no.length + ' lives');
  // the stake is beyond a poor opening's cash at 18: the choice is shown as not possible, and the other ways in are open
  const st = newLife(9, { bg: 'poor', tpl: 'p2', opp: 'opp_stand' }); Story.init(st); st.story.chose.stand_numbers = 'trust'; st.story.people.partner.met = true; forceCard(st, 'stand_choice', 'none');
  const c = Story.card(st, { freeBlocks: FREE_BLOCKS }), partner = c.choices.find((x) => x.id === 'partner');
  ok(st.household.cash < st.story.vars.stake && partner && !partner.enabled && partner.why === 'cash' && c.choices.filter((x) => x.enabled).length >= 2, 'G without the cash, "full partner" is shown as not possible (reason: cash) and helping with time or declining stay open');
  const r = Story.step(st, { answer: { id: 'stand_choice', choice: 'partner' }, u: { card: 0.99, followUp: 0.5, variant: 0.5, delay: 0.5 } });
  ok(r.events.some((e) => e.type === 'refused' && e.reason === 'cash') && r.effects.length === 0 && st.story.current && st.story.current.id === 'stand_choice', 'G an answer the player cannot pay for is refused: no effect, the card stays');
}

/* ------------------------------------------------------------------ H. save → load in the middle of the opportunity */
{
  const mkStore = () => { const mem = new Map(); return { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, v); } }; };
  let same = 0, n = 0, mid = 0, onTable = 0, endedAfter = 0;
  for (const opp of ['opp_stand', 'opp_course']) for (let seed = 1; seed <= 15; seed++) {
    const a = newLife(seed, { opp, bg: 'middle', tpl: 'm1' }); const pa = player(seed, { prefer: { stand_idea: 'hear', course_open_day: 'go', stand_choice: ['partner', 'lend', 'hands'], course_choice: ['enrol', 'wait'] } });
    let i = 0; for (; i < 36; i++) { month(a, pa(a)); const o = a.story.opp; if (o.started != null && o.ended == null && o.stage >= 2 && a.story.pending.length) break; }
    const o = a.story.opp; if (!(o.started != null && o.ended == null)) continue;
    mid++; if (a.story.current) onTable++;
    const store = mkStore(); if (!ST.save(store, 'h', a).ok) { n++; continue; }
    const ld = ST.load(store, 'h'); if (!ld.ok) { n++; continue; }
    const b = ld.state;
    // the same player continues both: the test player is a pure function of its seed and its call count, so rebuild it
    const p1 = player(seed + 1000), p2 = player(seed + 1000); const evA = [], evB = [];
    for (let k = 0; k < 24; k++) { const ra = month(a, p1(a)), rb = month(b, p2(b)); evA.push(JSON.stringify(ra && ra.events)); evB.push(JSON.stringify(rb && rb.events)); }
    n++; if (JSON.stringify(a) === JSON.stringify(b) && evA.join() === evB.join()) same++; if (b.story.opp.ended != null) endedAfter++;
  }
  ok(mid >= 20, 'H lives saved in the middle of the opportunity: ' + mid + ' (' + onTable + ' with a card on the table)');
  eq(same, n, `H save → load in the middle of the opportunity, then 24 more months: the loaded life and the uninterrupted one are identical, byte for byte, with the same cards (${n} lives)`);
  ok(endedAfter >= n * 0.9, `H in the loaded lives the opportunity goes on to its end (${endedAfter}/${n} ended within 24 months of the load)`);
  // save every month of one life: each load equals the live state
  const st = newLife(12, { opp: 'opp_stand' }), p = player(12), store = mkStore(); let all = true;
  for (let i = 0; i < 30; i++) { month(st, p(st)); const s = ST.save(store, 'm', st); const ld = s.ok && ST.load(store, 'm'); if (!s.ok || !ld.ok || ST.serialize(ld.state) !== ST.serialize(st)) all = false; }
  ok(all, 'H saving after every month: each save loads back to exactly the live state (30 months)');
  ok(Story.init(st) === st.story, 'H init() on a loaded life keeps the story it has');
}

/* ------------------------------------------------------------------ I. Hebrew forms; people are not their background */
{
  // every text of every event renders in both forms of the player and both forms of every character, with nothing left over
  let left = [], differs = 0, total = 0;
  for (const gAll of ['m', 'f']) for (const form of ['m', 'f']) {
    const st = newLife(17, { bg: 'middle', tpl: 'm2' }); const S = Story.init(st); for (const id in S.people) { S.people[id].g = gAll; S.people[id].met = true; }
    S.people.family.name = gAll === 'm' ? 'אבא' : 'אמא';
    for (const ev of EVENTS) for (const v of ev.variants || [null]) {
      const amountsOk = (s) => { try { return Story.renderText(s, st, ev, v, form); } catch (e) { return '{ERR ' + e.message + '}'; } };
      for (const s of [ev.title, ev.context, v && v.context, ...ev.choices.filter((c) => !(c.need || []).some((x) => x.startsWith('variant:') && !x.slice(8).split(',').includes(v && v.id))).flatMap((c) => [c.label, c.later, ...c.effects.flatMap((e) => Object.values(e).filter(Array.isArray).map((a) => a[2]).filter((x) => typeof x === 'string'))])].filter(Boolean)) {
        const out = amountsOk(s); total++; if (/[{}|]/.test(out)) left.push(ev.id + ': ' + out.slice(0, 60));
      }
    }
    for (const t of TURNS) { const out = Story.renderText(t.text, st, { id: t.id }, null, form); total++; if (/[{}|]/.test(out)) left.push(t.id); }
    for (const pv of Story.peopleView(st, { form })) for (const s of [pv.role, pv.wants, pv.limit, pv.helps, pv.remembers, pv.title || '']) { total++; if (/[{}|]/.test(s)) left.push('people ' + pv.id); }
  }
  const masc = [];
  { const st = newLife(17, { bg: 'middle', tpl: 'm2' }); const S = Story.init(st); for (const id in S.people) S.people[id].met = true;
    const say = (x, ev, v) => { try { const out = Story.renderText(x, st, ev, v, 'f'); if (/(^|[\s"(])(אתה|עצמך לבד|בעצמך)([\s,.?!":]|$)/.test(out) && /(^|[\s"(])אתה([\s,.?!":]|$)/.test(out)) masc.push(out.slice(0, 50)); } catch (e) { /* amounts of another variant */ } };
    for (const ev of EVENTS) for (const v of ev.variants || [null]) for (const x of textsOf(ev)) say(x, ev, v);
    for (const t of TURNS) say(t.text, { id: t.id }, null); }
  eq(masc, [], 'I in the feminine form no sentence still says "אתה"');
  eq(left.slice(0, 5), [], 'I every string renders with no leftover token in both forms of the player × both forms of the characters (' + total + ' renderings)');
  const gendered = [...EVENTS.flatMap(textsOf), ...TURNS.map((t) => t.text)].filter((s) => /\{g:[^{}|]*\|[^{}]*\}/.test(s));
  for (const s of gendered) { const st = newLife(17); Story.init(st); const ev = EVENTS.find((e) => textsOf(e).includes(s)) || { id: 'x' }; try { if (Story.renderText(s, st, ev, (ev.variants || [])[0] || null, 'm') !== Story.renderText(s, st, ev, (ev.variants || [])[0] || null, 'f')) differs++; else console.log('  same in both forms: ' + s.slice(0, 80)); } catch (e) { differs++; } }
  ok(gendered.length >= 15 && differs === gendered.length, `I the feminine form exists wherever a sentence addresses the player with a gendered word (${gendered.length} strings carry a {g:…|…} token)`);
  // people start the same in every background: no closeness, trust or presence is inferred from wealth
  const stats = (st) => ROLES.map((r) => { const q = st.story.people[r.id]; return [r.id, q.name, q.g, q.closeness, q.trust, q.present, q.met]; });
  let sameCast = 0, sameStake = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const lives = ['rich', 'middle', 'poor'].map((bg) => { const st = newLife(seed, { bg }); Story.init(st); return st; });
    if (JSON.stringify(stats(lives[0])) === JSON.stringify(stats(lives[1])) && JSON.stringify(stats(lives[1])) === JSON.stringify(stats(lives[2]))) sameCast++;
    if (lives[0].story.vars.stake === lives[2].story.vars.stake && lives[0].story.vars.fee === lives[2].story.vars.fee) sameStake++;
  }
  eq([sameCast, sameStake], [100, 100], 'I one seed on three backgrounds: the same people with the same closeness and trust, the same stake and fee (100 seeds)');
  const titles = new Set(); for (let seed = 1; seed <= 300; seed++) { const st = newLife(seed); Story.init(st); titles.add(st.story.people.mentor.title); }
  ok(titles.size >= 4 && MENTOR_TITLES.every((t) => t.text.includes('|')), 'I the mentor is a different person by the contact the life started with (' + [...titles].join(', ') + ')');
  const opps = {}; for (let seed = 1; seed <= 500; seed++) { const st = newLife(seed); Story.init(st); opps[st.story.opp.id] = (opps[st.story.opp.id] || 0) + 1; }
  ok(opps.opp_stand > 50 && opps.opp_course > 50, 'I both opportunities are rolled across seeds: ' + JSON.stringify(opps));
}

/* ------------------------------------------------------------------ report */
const top = Object.entries(STATS.byEvent).sort((a, b) => b[1] - a[1]);
console.log(`\nhook: ${REAL ? 'the simulation\'s own tick(state, choice, { story }) — schema ' + L.SCHEMA : 'stand-in ctx on the schema-1 tick (no hook on this tree)'}`);
console.log(`story simulation: ${STATS.lives} lives, ${STATS.months} months · quiet ${(100 * STATS.quiet / STATS.months).toFixed(1)} % · cards ${STATS.cards} (hard ${STATS.hard}) · turns ${STATS.turns} · waiting months ${STATS.waiting} · defaults applied ${STATS.auto} · follow-ups dropped ${STATS.dropped} · answers refused ${STATS.refused} · cards withdrawn (person or job gone) ${STATS.withdrawn}`);
console.log(`  money through the story: paid ${L.money.fmt(STATS.paid)}, received ${L.money.fmt(STATS.received)}, turned into unpaid bills ${L.money.fmt(STATS.unpaid)} · lives that collapsed ${STATS.bankrupt} · time blocks refused by the sim ${STATS.blocksRefused} · opportunities ended ${STATS.oppEnded}/${STATS.lives}`);
console.log('  most shown: ' + top.slice(0, 6).map((x) => x.join(' ')).join(', ') + ' · least: ' + top.slice(-6).map((x) => x.join(' ')).join(', '));
console.log('  opportunity (48 months, 120 lives per row): ' + Object.entries(OPP.table).map(([k, v]) => `${k} ended ${v.ended}/${v.alive} avg ${v.avgMonths} mo`).join(' · '));
console.log('  outcomes: ' + JSON.stringify(OPP.outcomes) + ' · stand bands: ' + JSON.stringify(OPP.bands));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
