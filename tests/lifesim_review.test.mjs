// מסלול חיים — tests of the independent-review fixes (/docs/life-sim/PROGRESS.md "review fixes"). Run: node tests/lifesim_review.test.mjs
// One section per finding of the review of work/life-c @ 2db43d7:
//   N  the NITs (inherited keys, id memory of the clock, date text)        S  storage: a bad: copy before an overwrite (finding 9)
//   P  problems(): flow states that cannot move, a clock / month behind what was processed (finding 8)
// Later sections are added by the commits that fix the other findings.
import * as L from '../js/lifesim/index.js';
import { mem, inShop, makePilot, play, steadyPlan, capital } from '../tools/lifesim-pilot.mjs';
import { readFixture as fixture3 } from '../tools/lifesim-golden3.mjs';
import { runBatch } from '../tools/lifesim-sim.mjs';

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL ' + msg); } };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), msg + ' — got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b));
const clone = (x) => JSON.parse(JSON.stringify(x));
const { game: G, storage: ST, clock: C } = L;
const NOSTORY = { hooks: {} };
/** A state changed by hand and signed again (what a bug or a hand-edited save could produce): does load accept it? */
const resigned = (st, edit) => { const s = clone(st); edit(s); return ST.parse(ST.serialize(s)); };

/* ------------------------------------------------------------------ N — NITs */
{
  const st = L.generateOpening(3, { bg: 'middle' }), snap = JSON.stringify(st);
  for (const kind of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf']) {
    const r = G.dispatch(st, { type: 'propose', kind });
    eq([r.ok, r.reason, JSON.stringify(st) === snap], [false, 'bad-kind', true], 'N board: propose kind "' + kind + '" is an unknown kind, not an engine failure');
  }
  const sh = inShop(21, { cash: 9000000 }), snap2 = JSON.stringify(sh);
  for (const what of ['__proto__', 'constructor', 'toString']) {
    const r = G.dispatch(sh, { type: 'propose', kind: 'inspect', args: { what } });
    ok(!r.ok && r.reason !== 'failed' && JSON.stringify(sh) === snap2, 'N shop: inspection "' + what + '" is refused as unknown (' + r.reason + ')');
  }
  G.dispatch(sh, { type: 'talk' });
  for (const q of ['__proto__', 'constructor', 'toString']) { const r = G.dispatch(sh, { type: 'ask', q }); eq([r.ok, r.reason], [false, 'bad-question'], 'N shop: question "' + q + '" is refused as unknown'); }
  eq(L.shopScene.instanceOf(sh, '__proto__'), null, 'N shop: an inherited key is not an instance');
  // the clock remembers a processed id for the whole life
  const c = L.generateOpening(5); C.schedule(c, { id: 'once', due: 3, kind: 'probe' });
  const H = { handlers: { probe: () => ({}) }, hooks: {} };
  C.advance(c, 10, H); for (let i = 0; i < 6; i++) C.advance(c, 400, H);
  eq([c.clock.day, C.isDone(c, 'once'), C.schedule(c, { id: 'once', due: c.clock.day + 1, kind: 'probe' }).reason], [2410, true, 'duplicate'], 'N clock: an id processed 2,400 days ago still cannot be scheduled again');
  eq([C.dateText(0), C.dateText(71), C.dateText(360 + 29)], ['1.1, שנה 1', '12.3, שנה 1', '30.1, שנה 2'], 'N clock: the date is written day.month, year');
  ok(!/בחודש \d/.test(G.boardView(c).dateText), 'N the board view no longer says "12 בחודש 3"');
}

/* ------------------------------------------------------------------ S — storage keeps a copy of what it cannot read */
{
  const st = L.generateOpening(8, { bg: 'poor' });
  for (const [name, junk] of [['truncated', ST.serialize(st).slice(0, 300)], ['foreign', '{"app":"other","state":{}}'], ['flipped', ST.serialize(st).replace('"month":0', '"month":1')], ['not json', 'hello']]) {
    const s = mem(); s.setItem(ST.PREFIX + 'a', junk);
    const r = ST.save(s, 'a', st);
    eq([r.ok, s.getItem(ST.PREFIX + 'bad:a') === junk, ST.load(s, 'a').ok, s.getItem(ST.PREFIX + 'bak:a')], [true, true, true, null], 'S save() over a ' + name + ' main save keeps it as bad: and never as the backup');
  }
  const s = mem(); ST.save(s, 'a', st); const first = s.getItem(ST.PREFIX + 'a'); L.tick(st, {}); ST.save(s, 'a', st);
  eq([s.getItem(ST.PREFIX + 'bak:a') === first, s.getItem(ST.PREFIX + 'bad:a')], [true, null], 'S save() over a good save: it becomes the backup, no bad: copy');
  const newer = ST.serialize({ ...clone(st), schema: 99 });
  const s2 = mem(); s2.setItem(ST.PREFIX + 'a', newer); ST.save(s2, 'a', st);
  ok(s2.getItem(ST.PREFIX + 'bad:a') === newer, 'S a save this build cannot read at all is also copied before it is written over');
}

/* ------------------------------------------------------------------ P — problems(): no stuck flow, nothing behind "now" */
{
  const shop = inShop(31, { cash: 9000000 });
  const r1 = resigned(shop, (s) => { s.flow.state = 'applying'; });
  ok(!r1.ok && r1.reason === 'invalid' && r1.problems.some((p) => /applying without a pending/.test(p)), 'P a save in "applying" with nothing pending is refused at load (' + (r1.problems || []).join('; ') + ')');
  const r2 = resigned(shop, (s) => { s.flow.state = 'confirm'; });
  ok(!r2.ok && r2.problems.some((p) => /confirm without a pending/.test(p)), 'P … and so is "confirm" with nothing pending');
  const r3 = resigned(shop, (s) => { s.flow.cur.scene.instance = 'shop-9'; });
  ok(!r3.ok && r3.problems.some((p) => /without its scene instance/.test(p)), 'P a scene state whose instance does not exist is refused');
  const r4 = resigned(shop, (s) => { s.flow.cur.scene = null; });
  ok(!r4.ok, 'P a scene state without a scene is refused');
  const r5 = resigned(shop, (s) => { s.scenes.open = 'nope'; });
  ok(!r5.ok && r5.problems.some((p) => /open offer/.test(p)), 'P an open offer that points nowhere is refused');
  const turn = L.generateOpening(4); G.dispatch(turn, { type: 'roll' });
  ok(!resigned(turn, (s) => { s.flow.cur.id = 't7'; }).ok, 'P a rolled turn whose id is not the next turn is refused');
  ok(!resigned(turn, (s) => { s.flow.cur.to = 99; }).ok, 'P a rolled turn that points off the board is refused');
  ok(!resigned(turn, (s) => { s.flow.cur.pending = { id: 'x', kind: 'buy', scope: 'scene' }; }).ok, 'P a pending decision outside confirm / applying is refused');
  ok(!resigned(turn, (s) => { s.board.pos = 24; }).ok, 'P a pawn off the board is refused');
  // even if such a state reaches resume() (problems() skipped), the game is not stuck
  for (const state of ['applying', 'confirm']) {
    const s = clone(shop); s.flow.state = state; const res = G.resume(s);
    eq([res.state, res.recovered, L.problems(s)], ['scene-active', 'no-pending', []], 'P resume() of "' + state + '" with nothing pending returns to the scene, healthy');
    ok(G.dispatch(s, { type: 'leave' }).ok && G.dispatch(s, { type: 'returned' }).ok && G.dispatch(s, { type: 'roll' }).ok, 'P … and the game goes on from there');
  }
  { const s = L.generateOpening(4); s.flow.state = 'applying'; s.flow.cur = { id: 'b:x', kind: 'board', pending: null }; const res = G.resume(s); eq([res.state, s.flow.cur, L.problems(s)], ['board-ready', null, []], 'P resume() of a board decision with nothing pending returns to the board'); }

  // the clock or the month moved back behind what was already processed
  const life = L.generateOpening(12, { bg: 'middle' }); play(life, makePilot('decliner', { turns: 40, policy: steadyPlan }), NOSTORY);
  ok(L.problems(life).length === 0 && life.month >= 5, 'P (a healthy life of ' + life.month + ' months to start from)');
  const back = resigned(life, (s) => { s.clock.day -= 60; s.month -= 2; if (s.cycle) s.cycle.m -= 2; if (s.job && s.job.since > s.month) s.job.since = s.month; });
  ok(!back.ok && back.reason === 'invalid' && back.problems.some((p) => /later month|after today|from the future/.test(p)), 'P clock.day −60 (with the month to match) is refused: ' + (back.problems || []).slice(0, 2).join('; '));
  const back2 = resigned(life, (s) => { s.clock.day -= 60; });
  ok(!back2.ok, 'P clock.day −60 alone is refused');
  const back3 = resigned(life, (s) => { s.clock.done['x:late'] = s.clock.day + 5; });
  ok(!back3.ok && back3.problems.some((p) => /processed after today/.test(p)), 'P an item processed "tomorrow" is refused');
  const back4 = resigned(life, (s) => { s.signals.push({ id: 'z', day: s.clock.day + 1, type: 'board.people', data: null }); });
  ok(!back4.ok, 'P a signal from the future is refused');
  // every refused save falls back to the backup instead of a stuck or reset game
  const store = mem(); ST.save(store, 'a', life); const good = store.getItem(ST.PREFIX + 'a');
  const bad = clone(life); bad.clock.day -= 60; bad.month -= 2; store.setItem(ST.PREFIX + 'bak:a', good); store.setItem(ST.PREFIX + 'a', ST.serialize(bad));
  const ld = ST.load(store, 'a');
  eq([ld.ok, ld.source, ld.recoveredFrom, JSON.stringify(ld.state) === JSON.stringify(life)], [true, 'backup', 'invalid', true], 'P load() of a moved-back save recovers the backup and says so');
  const turns0 = ld.state.board.turn; play(ld.state, makePilot('decliner', { turns: turns0 + 12, policy: steadyPlan }), NOSTORY);
  eq([ld.state.board.turn, L.problems(ld.state)], [turns0 + 12, []], 'P … and that game plays on (12 more turns, healthy)');
  // the stored schema-3 saves are all still accepted (no false alarm from the new checks)
  let n = 0; for (const s of fixture3().saves) { const r = ST.parse(s.text); if (r.ok) n++; else console.log('   ' + s.name + ': ' + r.reason + ' ' + JSON.stringify(r.problems || '')); }
  eq(n, fixture3().saves.length, 'P every stored schema-3 save still loads');
}

/* ------------------------------------------------------------------ H — Hebrew form (finding 5) */
{
  const { lang } = L;
  eq([lang.pick('מוכן|מוכנה', 'm'), lang.pick('מוכן|מוכנה', 'f'), lang.pick('מוכן|מוכנה', 'n'), lang.pick('אתה|את', 'n'), lang.pick('יוכל|תוכל', 'n'), lang.pick('אל תדאג|אל תדאגי|אין מה לדאוג', 'n'), lang.pick('רוצה|רוצה', 'n')],
    ['מוכן', 'מוכנה', 'מוכן/ה', 'את/ה', 'יוכל/תוכל', 'אין מה לדאוג', 'רוצה'], 'H pick(): masculine, feminine, and a neutral wording (explicit, or both forms)');
  eq(lang.render('{g:אתה|את} — {g.owner:מוכן|מוכנה} — {g.mentor:שלו|שלה}', { player: 'f', owner: 'm' }), 'את — מוכן — {g.mentor:שלו|שלה}', 'H render(): the player, a named character; an unknown character is left for another renderer');
  // person.gender: a choice at the opening, neutral by default, never a roll
  const a = L.generateOpening(77), b = L.generateOpening(77, { gender: 'f' }), c = L.generateOpening(77, { gender: 'm' }), d = L.generateOpening(77, { gender: 'x' });
  eq([a.person.gender, b.person.gender, c.person.gender, d.person.gender], ['n', 'f', 'm', 'n'], 'H person.gender is set at the opening: the choice, or the neutral default');
  const strip = (st) => { const s = clone(st); delete s.person.gender; return JSON.stringify(s); };
  ok(strip(a) === strip(b) && strip(a) === strip(c), 'H the form changes nothing else in the life (same streams, same money, same person)');
  ok(!resigned(a, (s) => { s.person.gender = 'q'; }).ok && !resigned(a, (s) => { delete s.person.gender; }).ok, 'H a state without a valid form is not healthy');

  // ---- lint 1: no untokenised masculine-only second-person form in any text of the core
  const { readFileSync, readdirSync } = await import('node:fs');
  const root = new URL('../js/lifesim/', import.meta.url);
  const walk = (d) => readdirSync(new URL(d, root), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (['ui', 'view3d', 'services'].includes(e.name) ? [] : walk(d + e.name + '/')) : e.name.endsWith('.js') ? [d + e.name] : []));
  const files = walk('');
  /** Every string literal of a source file that has Hebrew in it (comments removed, ${…} and form tokens cut out). */
  const literals = (src) => {
    const code = src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
    const out = []; let m; const re = /'((?:\\.|[^'\\\n])*)'|"((?:\\.|[^"\\\n])*)"|`((?:\\.|[^`\\])*)`/g;
    while ((m = re.exec(code))) { const t = m[1] != null ? m[1] : m[2] != null ? m[2] : m[3]; if (/[א-ת]/.test(t)) out.push(t); }
    return out;
  };
  const bare = (t) => t.replace(/\{g(?:\.[a-z]+)?:[^{}]*\}/g, ' ').replace(/\$\{[^{}]*\}/g, ' ');
  // second person, masculine only: the pronoun, and the future / imperative of the verbs a game text is likely to use
  const VERBS = ['תקבל', 'תוותר', 'תחפש', 'תדאג', 'תוכל', 'תרצה', 'תצטרך', 'תשלם', 'תבחר', 'תחליט', 'תדע', 'תלמד', 'תעבוד', 'תקנה', 'תמכור', 'תשאל', 'תבדוק', 'תנסה', 'תזכור', 'תשכח', 'תחשוב', 'תגיד', 'תבוא', 'תקבע',
    'תמצא', 'תיקח', 'תיתן', 'תשים', 'תחכה', 'תתחיל', 'תפסיק', 'תסגור', 'תפתח', 'תחזיר', 'תישאר', 'תצא', 'תלך', 'תעשה', 'תאמר', 'תספר', 'תבקש', 'תענה', 'תשמור', 'תחסוך', 'תרוויח', 'תפסיד', 'תשקיע', 'תחתום', 'תראה', 'תשקול', 'תמשיך'];
  const WORDS = ['אתה', 'מוזמן', 'רשאי', 'זכאי', 'שים לב', 'זכור ש', 'עצמך מוכן', ...VERBS];
  const FORBID = new RegExp('(^|[^א-ת])(' + WORDS.join('|') + ')($|[^א-ת])');
  // a word of the list that is a THIRD person feminine in its sentence ("ההצעה תיסגר") is listed here with its sentence
  const THIRD_FEM = ['הכלה תזכור', 'היא תצא עקומה', 'שהיא תגיד לך', 'שתצא מזה עבודה'];
  const hits = [];
  for (const f of files) for (const t of literals(readFileSync(new URL(f, root), 'utf8'))) { const b = bare(t), m = FORBID.exec(b); if (m && !THIRD_FEM.some((x) => b.includes(x))) hits.push(f + ': "' + m[2] + '" in ' + b.slice(0, 70)); }
  eq(hits, [], 'H lint: no untokenised masculine second-person form in ' + files.length + ' core files (' + WORDS.length + ' forms checked)');
  // the lint is alive: the two lines the review quoted are caught when they come back
  ok(FORBID.test(bare('אתה שחוק (אנרגיה 2)')) && FORBID.test(bare('אם לא — תקבל הצעה נגדית')) && FORBID.test(bare('עם הספקים אני מסתדר, אל תדאג.')) && !FORBID.test(bare('{g:אתה מסתדר|את מסתדרת}')), 'H lint: it catches the lines of the review, and accepts a tokenised line');

  // ---- lint 2: tables a screen prints as they are carry no token and no second-person masculine form
  const O = L.openings, raw = [];
  for (const t of O.TEMPLATES) raw.push(t.name, t.line, t.pressure); for (const x of O.DREAMS) raw.push(x.name, x.line); for (const k in O.PERSONA) raw.push(...O.PERSONA[k]);
  for (const x of [...O.BACKGROUNDS, ...O.EDUCATION, ...O.CONNECTIONS, ...L.JOBS, ...L.CHAPTER1_GOALS]) raw.push(x.name, x.text);
  raw.push(...Object.values(O.SKILL_NAMES), ...L.time.RULES_TEXT, ...Object.values(L.time.REASONS), ...Object.values(L.time.NAMES));
  for (const t of L.advisor.helpTopics()) { const h = L.advisor.help(t.id); raw.push(h.title, ...h.lines); } for (const k in L.advisor.TOPICS) raw.push(L.advisor.TOPICS[k].label, L.advisor.TOPICS[k].question); for (const m of L.advisor.MILESTONES) raw.push(m.text);
  for (const k in L.BOARD.types) { const t = L.BOARD.types[k]; raw.push(t.name, ...(t.texts || []), ...(t.memos || [])); }
  const rawBad = raw.filter((x) => typeof x === 'string' && (lang.hasToken(x) || FORBID.test(x)));
  eq(rawBad, [], 'H lint: ' + raw.filter((x) => typeof x === 'string').length + ' texts that reach a screen directly have no token and no masculine second person');
  ok(!O.TEMPLATES.some((t) => /יודעים לעבוד|מקצוע ביד/.test(t.line)), 'H an opening line no longer says who the person is ("יודעים לעבוד", "מקצוע ביד")');

  // ---- the shop: the owner's own form in every line about them, for every reason, mood and answer
  const MASC = [/הבעלים/, /בעל החנות אומר:/, /^בעל /, /בעל החנות (לא מוכן|רוצה|יסכים|לא סיפר)/, /ל?בעל החנות/, /יוצא לפנסיה/, /עובר לגור/, /התעייף אחרי/, /צריך כסף מהר/, /הוא רוצה לצאת/, /אני מסתדר,/, /^סבלני$/, /מתחיל לאבד/, /לא מוכן ל/, /בעל החנות הראה/, /^נעלב /];
  const FEM = [/בעלת החנות אומרת:/, /^בעלת /, /בעלת החנות (לא מוכנה|רוצה|תסכים|לא סיפרה)/, /בעלת החנות/, /הבעלים/, /יוצאת לפנסיה/, /עוברת לגור/, /התעייפה אחרי/, /צריכה כסף מהר/, /היא רוצה לצאת/, /אני מסתדרת,/, /^סבלנית$/, /מתחילה לאבד/, /לא מוכנה ל/, /בעלת החנות הראתה/, /^נעלבה /];
  let wrong = [], seenF = 0, seenM = 0, reasons = new Set(), tokens = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const st = inShop(seed, { cash: 20000000 }), inst = st.scenes.list['shop-1'], fem = inst.owner.g === 'f'; if (fem) seenF++; else seenM++; reasons.add(inst.reason + ':' + inst.owner.g);
    G.dispatch(st, { type: 'talk' }); for (const q of ['reason', 'revenue', 'lease', 'equip', 'area', 'debt', 'finance']) G.dispatch(st, { type: 'ask', q }); G.dispatch(st, { type: 'closeDialogue' });
    if (seed % 2) { inst.patience = 1; } if (seed % 5 === 0) inst.talks.final = true;
    const v = G.sceneView(st), texts = [v.intro, ...v.cast.map((c) => c.mood), ...v.cast.map((c) => c.role), ...v.facts.map((f) => f.value), ...v.actions.map((x) => x.reason || ''), ...v.actions.map((x) => x.label)];
    const adv = L.shopScene.advice(st, inst); texts.push(adv.snapshot, adv.risk, ...adv.assumptions);
    for (const t of texts) { if (lang.hasToken(t)) tokens++; for (const re of fem ? MASC : FEM) if (re.test(t)) wrong.push(seed + ' (' + inst.owner.name + '): ' + t.slice(0, 60)); }
  }
  eq([wrong.slice(0, 3), tokens, seenF > 100 && seenM > 100, reasons.size], [[], 0, true, 10], 'H shop: 400 owners (' + seenF + ' women, ' + seenM + ' men, every reason for both) — no line in the wrong form, no unresolved token');
  // the player's form in the shop, the month summary and the advisor
  const forms = {};
  for (const gender of ['m', 'f', 'n']) {
    const st = L.generateOpening(9, { bg: 'middle', gender }); capital(st, 9000000);
    st.flow = { state: 'landing', cur: { id: 't1', kind: 'turn', dice: [3, 4], steps: 7, from: 0, to: 7, lap: false, type: 'shop', level: 'B', detail: 0, timed: false, moved: false, applied: null, time: null, scene: null, dialogue: false, pending: null, last: null } };
    G.dispatch(st, { type: 'land' }); G.dispatch(st, { type: 'sceneReady' }); const inst = st.scenes.list['shop-1']; inst.honesty = 'rosy'; inst.hidden.debt = 300000;
    G.dispatch(st, { type: 'talk' }); const r = G.dispatch(st, { type: 'ask', q: 'debt' });
    forms[gender] = r.line.text;
  }
  ok(/אל תדאג\.$/.test(forms.m) && /אל תדאגי\.$/.test(forms.f) && /אין מה לדאוג\.$/.test(forms.n), 'H the owner speaks to the player in the player\'s form: ' + JSON.stringify(forms));
  const tired = L.generateOpening(5, { bg: 'middle' }); for (let i = 0; i < 8; i++) L.tick(tired, { apply: 'service', plan: { extra: 2, study: 0, side: 0, people: 0 } });
  const sum = L.time.timeSummary(tired).join(' '), ans = ['loan', 'job', 'cushion'].map((t) => JSON.stringify(L.advisor.ruleAnswer(tired, t, L.view(tired)))).join(' ');
  ok(tired.time.energy <= 3 && !FORBID.test(sum) && !FORBID.test(ans) && !/אתה/.test(sum + ans), 'H the month summary of a worn-out player and the advisor\'s answers address nobody in the masculine');
}

/* ------------------------------------------------------------------ O — the background is not the person (finding 6) */
{
  const N = 2000, JOBS = ['service', 'trade', 'office'], BG = ['rich', 'middle', 'poor'];
  // (1) the same seed with each background forced: the same person, exactly
  let samePerson = 0, sameChance = 0;
  for (let seed = 1; seed <= N; seed++) {
    const sts = BG.map((bg) => L.generateOpening(seed, { bg }));
    const who = sts.map((s) => JSON.stringify([s.person.edu, s.person.skills, s.person.traits, s.person.dream, s.work.expMonths]));
    if (who[0] === who[1] && who[1] === who[2]) samePerson++;
    const ch = sts.map((s) => JSON.stringify(JOBS.map((j) => [L.canApply(s, L.jobById(j)), L.hireChanceBp(s, L.jobById(j))])));
    if (ch[0] === ch[1] && ch[1] === ch[2]) sameChance++;
  }
  eq([samePerson, sameChance], [N, N], 'O 2,000 seeds × 3 forced backgrounds: education, skills, traits, dream and experience are identical, and so is the chance to be hired for every open-market job');
  // (2) the background as the seed rolled it: no significant gap (two-sample z, |z| < 3.3 for every pair and every measure)
  const groups = { rich: [], middle: [], poor: [] };
  for (let seed = 1; seed <= N; seed++) { const s = L.generateOpening(seed); groups[s.person.bg].push(s); }
  const measures = { experience: (s) => s.work.expMonths, practical: (s) => s.person.skills.practical, people: (s) => s.person.skills.people, digital: (s) => s.person.skills.digital,
    hireService: (s) => L.hireChanceBp(s, L.jobById('service')), hireTrade: (s) => (L.canApply(s, L.jobById('trade')) ? L.hireChanceBp(s, L.jobById('trade')) : 0), hireOffice: (s) => (L.canApply(s, L.jobById('office')) ? L.hireChanceBp(s, L.jobById('office')) : 0) };
  const stat = (a) => { const n = a.length, mean = a.reduce((x, y) => x + y, 0) / n, v = a.reduce((x, y) => x + (y - mean) * (y - mean), 0) / (n - 1); return { n, mean, v }; };
  const zOf = (fn, x, y) => { const A = stat(groups[x].map(fn)), B = stat(groups[y].map(fn)); return (A.mean - B.mean) / Math.sqrt(A.v / A.n + B.v / B.n || 1e-9); };
  let worst = { z: 0 }; const table = {};
  for (const k in measures) { table[k] = BG.map((bg) => Math.round(stat(groups[bg].map(measures[k])).mean * 100) / 100); for (const [x, y] of [['rich', 'middle'], ['rich', 'poor'], ['middle', 'poor']]) { const z = Math.abs(zOf(measures[k], x, y)); if (z > worst.z) worst = { z, k, x, y }; } }
  ok(worst.z < 3.3, 'O rolled backgrounds (' + BG.map((b) => groups[b].length).join(' / ') + '): no measure differs significantly — worst |z| ' + worst.z.toFixed(2) + ' (' + worst.k + ', ' + worst.x + ' vs ' + worst.y + ')');
  console.log('   means rich / middle / poor: ' + Object.entries(table).map(([k, v]) => k + ' ' + v.join(' / ')).join(' · '));
  // (3) the test is alive: on the old rules the gap the review measured is found by the same statistic
  const old = { rich: [], middle: [], poor: [] }; for (let seed = 1; seed <= N; seed++) { const s = L.generateOpening(seed, { rules: 2 }); old[s.person.bg].push(s); }
  const zOld = (fn) => { const A = stat(old.poor.map(fn)), B = stat(old.middle.map(fn)); return (A.mean - B.mean) / Math.sqrt(A.v / A.n + B.v / B.n); };
  ok(zOld(measures.experience) > 10 && zOld(measures.hireService) > 10 && zOld(measures.practical) > 3.3, 'O (rules 2, for comparison: experience z ' + zOld(measures.experience).toFixed(1) + ', service hire chance z ' + zOld(measures.hireService).toFixed(1) + ', practical z ' + zOld(measures.practical).toFixed(1) + ' — the gap the review found)');
  // (4) what a background DOES decide: capital, housing, support, obligations, a guarantor, the family's contacts
  const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const cash = BG.map((bg) => med(groups[bg].map((s) => s.household.cash)));
  ok(cash[0] > cash[1] && cash[1] > cash[2], 'O capital follows the background: median opening cash ' + cash.map((c) => L.money.fmt(c)).join(' > '));
  eq([groups.rich.some((s) => s.household.obligation), groups.poor.filter((s) => s.household.obligation).length > groups.poor.length / 2, groups.rich.every((s) => s.household.guarantor), groups.poor.some((s) => s.household.guarantor),
    groups.rich.every((s) => s.household.housing.kind === 'family'), groups.poor.some((s) => s.household.housing.kind === 'rent'), groups.rich.every((s) => s.person.connections.some((c) => ['family_lawyer', 'family_firm', 'club'].includes(c)))],
    [false, true, true, false, true, true, true], 'O obligations, a guarantor, housing and the family\'s contacts follow the background');
}

/* ------------------------------------------------------------------ T — chapter goals by track (finding 2) */
{
  const { business: BZ, ledger: LG } = L;
  const drain = (st, amount) => { LG.post(st, 'm' + st.month + ':test-drain:' + st.ledger.seq, 'test', 'הוצאה לבדיקה', [['X:shock', amount], ['A:cash', -amount]]); st.household.cash -= amount; };
  // (a life on rules 4: the five goals of the review. Rules 5 add the goal of own decisions — tests/lifesim_balance.test.mjs E)
  const c0 = L.chapterStatus(L.generateOpening(1, { rules: 4 }));
  eq([c0.total, c0.need, L.goalsNeeded(5), Object.keys(c0.tracks), Object.values(c0.tracks).every((t) => t.total >= 1), c0.rows.find((r) => r.id === 'work').tracks, c0.rows.find((r) => r.id === 'self').tracks],
    [5, 4, 4, ['career', 'business', 'assets', 'stability'], true, ['career', 'business'], ['career', 'business']], 'T five counted goals, ceil(80 %) = 4, four tracks; the two livelihood goals are open to a career and to a business');
  ok(c0.rows.every((r) => r.text && r.progress && r.counts && ['once', 'held'].includes(r.keep) && typeof r.have === 'number' && typeof r.need === 'number') && /4 מתוך 5/.test(c0.rule), 'T every goal says in words and numbers what is counted and how far it is; the rule of the chapter is stated');

  // ---- the review's case: a life with a profitable shop and no employer, 36 months on the board
  const owner = (st) => { const out = {}, tp = st.time.plan; if (st.household.lifestyle !== 'frugal') out.lifestyle = 'frugal'; const side = BZ.activeBusiness(st) ? 3 : 0; if (tp.side !== side || tp.people !== 0) out.plan = { extra: 0, study: 0, side, people: 0 }; return out; };
  const runOwner = (seed, rules) => {
    const st = L.generateOpening(seed, { bg: 'middle', rules }); capital(st, 20000000);
    st.flow = { state: 'landing', cur: { id: 't1', kind: 'turn', dice: [3, 4], steps: 7, from: 0, to: 7, lap: false, type: 'shop', level: 'B', detail: 0, timed: false, moved: false, applied: null, time: null, scene: null, dialogue: false, pending: null, last: null } };
    G.dispatch(st, { type: 'land' }, NOSTORY); G.dispatch(st, { type: 'sceneReady' }, NOSTORY);
    play(st, makePilot('naive', { turns: 0 }), NOSTORY); play(st, makePilot('decliner', { turns: 216, policy: owner }), NOSTORY);
    return st;
  };
  const seeds = []; for (let seed = 1; seeds.length < 25 && seed < 400; seed++) { const i = L.shopScene.generate(seed, 1, 1000000, 0); if (i.truth.profit >= 450000 && i.hidden.area.kind !== 'chain') seeds.push(seed); }
  let opened = 0, never = 0, healthy = 0, noJob = 0, work = 0, self = 0, months = [];
  for (const seed of seeds) {
    const st = runOwner(seed, undefined), c = L.chapterStatus(st);
    if (!L.problems(st).length) healthy++; if (st.work.employedMonths === 0) noJob++;
    if (c.completedMonth != null) { opened++; months.push(c.completedMonth); } if (st.goals.done.work != null) work++; if (st.goals.done.self != null) self++;
  }
  for (const seed of seeds.slice(0, 8)) if (L.chapterStatus(runOwner(seed, 2)).completedMonth == null) never++;
  months.sort((a, b) => a - b);
  ok(seeds.length === 25 && healthy === 25 && noJob === 25 && work === 25 && opened >= 20, `T 25 lives with a profitable shop, three blocks a month in it and no job for 36 months: ${opened}/25 opened the chapter (median month ${months[Math.floor(months.length / 2)]}); "work" reached by ${work}, "self" by ${self}`);
  console.log(`   business-only lives (a profitable shop, no job, 36 months): ${opened}/25 opened the chapter, median month ${months[Math.floor(months.length / 2)]}; "work" ${work}/25, "self" ${self}/25 · on rules 2: ${8 - never}/8`);
  eq(never, 8, 'T (the same lives on rules 2, where only a salary counts: none of 8 opens — the finding of the review)');

  // ---- what exactly counts
  const st = runOwner(seeds[0], undefined), ch = L.chapterStatus(st), w = ch.rows.find((r) => r.id === 'work');
  ok(st.chapter.earn >= 30 && st.work.employedMonths === 0 && w.done && w.have === st.chapter.earn && /0 חודשי משכורת/.test(w.counts), 'T "work" counts the months the shop ran (' + st.chapter.earn + '), and says how many were salary months');
  ok(st.chapter.bizNet === 0 || st.chapter.bizRan > 0, 'T the business result of a month is consumed by the goals of the next bills day');
  // a salary month and a business month in the same month count once
  const both = L.generateOpening(3, { bg: 'middle' }); for (let i = 0; i < 12; i++) L.tick(both, { apply: 'service' });
  ok(both.chapter.earn === both.work.employedMonths && both.chapter.earn <= 12, 'T a career life: earned months = salary months (' + both.chapter.earn + ')');
  // an idle life earns nothing: support and loans are not earned income
  const idle = L.generateOpening(3, { bg: 'rich', tpl: 'r1' }); for (let i = 0; i < 12; i++) L.tick(idle, {});
  eq([idle.chapter.earn, idle.goals.selfStreak, idle.goals.done.work == null, idle.goals.done.self == null], [0, 0, true, true], 'T a life with no work and no business: no earned month, however much cash the family gave');

  // ---- a held goal that is lost stops counting until it is regained (the review: "cushion at cash 0")
  const h = L.generateOpening(70, { bg: 'middle', tpl: 'm1' }); for (let i = 0; i < 14; i++) L.tick(h, L.POLICIES.steady(h));
  const before = L.chapterStatus(h); ok(before.done.includes('cushion') && before.done.includes('grow') && before.completedMonth != null, 'T (a steady life at month 14: cushion and growth hold, the chapter is open)');
  drain(h, h.household.cash); L.tick(h, L.POLICIES.steady(h));
  const lost = L.chapterStatus(h), row = lost.rows.find((r) => r.id === 'cushion');
  eq([lost.done.includes('cushion'), row.done, row.lost, h.chapter.lost.cushion, lost.done.includes('work'), lost.done.includes('self')], [false, false, h.month, h.month, true, true], 'T cash spent to zero: the cushion stops counting that month (and says since when); the milestones "work" and "self" stay');
  ok(lost.open && lost.completedMonth === before.completedMonth && lost.holding === (lost.done.length >= lost.need && lost.done.includes('own')), 'T the chapter that was opened stays open; `holding` says whether enough goals hold now');
  ok(h.log.some((e) => e.t === 'goal-lost' && e.d === 'cushion'), 'T the loss is in the log (goal-lost)');
  let back = null; for (let i = 0; i < 12 && back == null; i++) { L.tick(h, L.POLICIES.steady(h)); if (h.goals.done.cushion != null) back = h.month; }
  ok(back != null && h.chapter.lost.cushion == null && h.log.some((e) => e.t === 'goal-regained' && e.d === 'cushion'), 'T the cushion counts again once it is rebuilt (month ' + back + ')');
  // a chapter is not opened by goals that no longer hold
  const g2 = L.generateOpening(70, { bg: 'middle', tpl: 'm1' }); let m = 0; while (L.chapterStatus(g2).done.length < 3 && m++ < 20) L.tick(g2, L.POLICIES.steady(g2));
  ok(g2.goals.completedMonth == null && L.chapterStatus(g2).done.includes('cushion'), 'T (three goals hold, the chapter is not open yet)');
  for (let i = 0; i < 6 && g2.goals.completedMonth == null; i++) { drain(g2, g2.household.cash); L.tick(g2, L.POLICIES.steady(g2)); }
  ok(g2.goals.completedMonth == null && g2.goals.done.cushion == null, 'T while the cushion is spent every month it never counts toward opening the chapter (on rules 2 it would have counted for ever)');
  // clean: lost on an unpaid bill, regained after three clean months — not nine
  const cl = L.generateOpening(70, { bg: 'middle', tpl: 'm1' }); for (let i = 0; i < 14; i++) L.tick(cl, L.POLICIES.steady(cl));
  ok(cl.goals.done.clean != null, 'T (nine clean months: "clean" holds)');
  cl.plan = {}; drain(cl, cl.household.cash); cl.overdraft.limit = 0; cl.job = null; L.tick(cl, { lifestyle: 'normal' });
  ok(cl.arrears.balance > 0 && cl.goals.done.clean == null && cl.chapter.lost.clean === cl.month, 'T a bill that is not paid: "clean" stops counting');
  let cm = null; for (let i = 0; i < 12 && cm == null; i++) { L.tick(cl, L.POLICIES.steady(cl)); if (cl.goals.done.clean != null) cm = cl.month; }
  const firstClean = cl.month - cl.goals.cleanStreak + 1;
  ok(cm != null && cm - firstClean === L.ECON.chapter1.cleanRegain - 1, 'T "clean" is back after ' + L.ECON.chapter1.cleanRegain + ' clean months in a row (clean from month ' + firstClean + ', counted again in month ' + cm + ')');

  // ---- the stand: a real small asset through sim/business.js
  const s = L.generateOpening(9, { bg: 'poor' }); for (let i = 0; i < 6; i++) L.tick(s, { apply: 'service' });
  const cash0 = s.household.cash, nw0 = L.netWorthBook(s), a = BZ.openStake(s, { id: 'stand', name: 'דוכן בשוק', amount: 300000 });
  eq([a.kind, a.book, cash0 - s.household.cash, LG.balance(s, 'A:business:stand'), L.netWorthBook(s) - nw0, L.realisable(a), L.problems(s)], ['stake', 300000, 300000, 300000, 0, 150000, []], 'T a share in the stand: an asset in the ledger at what was paid (not an expense), half of it in the conservative net worth');
  const e0 = s.chapter.earn; s.job = null; for (let i = 0; i < 4; i++) L.tick(s, {});
  eq([s.chapter.earn - e0, s.work.employedMonths], [3, 5], 'T with no salary at all, the three months of its season count as months of running a business — and the fourth month does not');
  const y = BZ.yieldStake(s, 'stand', 345000, 'רווח עונתי');
  eq([y.profit, y.tax, y.net, s.assets[0].book, -LG.balance(s, 'I:business'), L.problems(s)], [45000, L.taxOn(45000), 45000 - L.taxOn(45000), 300000, 45000, []], 'T a good season: the gain is taxed business income, the share stays at its book value');
  L.tick(s, {}); const w2 = BZ.yieldStake(s, 'stand', 200000, 'עונה חלשה');
  eq([w2.writeDown, s.assets[0].book, LG.balance(s, 'A:business:stand'), LG.balance(s, 'X:business:writeoff'), L.problems(s)], [100000, 200000, 200000, 100000, []], 'T a bad season writes the share down — a loss in the books, no money from nowhere');
  L.tick(s, {}); const out = BZ.closeStake(s, 'stand', 200000, 'מכירת החלק');
  eq([out.back, s.assets[0].status, s.assets[0].book, LG.balance(s, 'A:business:stand'), L.problems(s), BZ.closeStake(s, 'stand', 5, 'x').back], [200000, 'closed', 0, 0, [], 0], 'T selling the share: cash in, the asset closed, a second sale does nothing');
  const free = BZ.openStake(s, { id: 'stand', name: 'דוכן בשוק', amount: 0 });
  eq([free.book, free.round, L.realisable(free), L.problems(s)], [0, 2, 0, []], 'T a share earned with work costs nothing and is worth nothing in the books — the entry open to every background');
  let threw = false; try { BZ.openStake(L.generateOpening(2, { bg: 'poor' }), { id: 'stand', name: 'x', amount: 99999999 }); } catch (e) { threw = true; }
  ok(threw, 'T a share that costs more than the cash in the account cannot be bought');
}

/* ------------------------------------------------------------------ W — net worth at what the business would fetch (finding 3) */
{
  const buy = (seed, style) => { const st = inShop(seed, { bg: 'middle', cash: 20000000 }); play(st, makePilot(style, { turns: 0 }), NOSTORY); return st; };
  let paper = 0, real = 0, n = 0, ratio = [];
  for (let seed = 1; seed <= 60; seed++) {
    const base = inShop(seed, { bg: 'middle', cash: 20000000 }), nw = L.netWorth(base), st = buy(seed, 'naive'), a = st.assets[0]; if (!a) continue; n++;
    if (L.netWorthBook(st) === nw) paper++; if (L.netWorth(st) < nw && L.netWorth(st) === nw - a.price + L.realisable(a)) real++;
    ratio.push(Math.round(L.realisable(a) * 100 / a.price));
    const v = G.boardView(st); if (v.netWorth !== L.netWorth(st) || v.netWorthBook !== L.netWorthBook(st) || v.business.realisable !== L.realisable(a) || v.business.book !== a.book) n = -999;
  }
  ratio.sort((x, y) => x - y);
  console.log(`   60 shops bought at the asking price: realisable value / price — median ${ratio[30]} %, p10 ${ratio[6]} %, p90 ${ratio[54]} %`);
  ok(n === 60 && paper === 60 && real === 60, `W 60 shops bought at the asking price: the book net worth does not move, the net worth that is shown and counted falls to what the shop would fetch (median ${ratio[30]} % of the price, ${ratio[6]}–${ratio[54]} % for most)`);
  const st = buy(7, 'naive'), a = st.assets[0], q = L.business.closeQuote(st, a.id), nwBefore = L.netWorth(st);
  const r = G.dispatch(st, { type: 'propose', kind: 'close-business', args: { id: a.id } }, NOSTORY); G.dispatch(st, { type: 'confirm', id: r.proposal.id }, NOSTORY); G.dispatch(st, { type: 'apply' }, NOSTORY);
  eq([L.netWorth(st) - nwBefore, q.net === L.realisable(a) || q.net < 0, r.proposal.lines.some((l) => /נספרת בו היום בשווי הנקי|הסגירה תעלה/.test(l)), L.problems(st)], [Math.min(0, q.net), true, true, []], 'W closing the shop gives exactly what the net worth already counted — no hidden loss is left for that day, and the confirmation says so');
  // the `grow` goal counts the conservative number
  const g = L.generateOpening(12, { bg: 'middle' }); capital(g, 6000000); const target = g.goals.openNetWorth + L.view(g).outgo * 3;
  L.ledger.post(g, 'm0:test-gift', 'opening', 'מתנה לבדיקה', [['A:cash', 6000000], ['I:other', -6000000]]); g.household.cash += 6000000;   // real growth: ₪60,000
  ok(L.netWorth(g) >= target, 'W (a life whose net worth really grew by ₪60,000)');
  const paperOnly = clone(g); L.tick(g, {}); ok(g.goals.done.grow != null, 'W … reaches "grow"');
  paperOnly.assets.push({ id: 'bizx', kind: 'business', status: 'active', name: 'חנות', type: 'kiosk', sub: 1, offer: 'x', since: 0, price: 6000000, book: 6000000, loanId: null, cpiAt: 1000000, model: { rev: 0, cogsBp: 0, rent: 200000, wages: 0, other: 0 }, liquidation: 500000, months: 0, total: { rev: 0, net: 0, oneOff: 0 }, last: null, history: [] });
  L.ledger.post(paperOnly, 'm0:test-buy', 'business-buy', 'קנייה לבדיקה', [['A:business:bizx', 6000000], ['A:cash', -6000000]]); paperOnly.household.cash -= 6000000;
  ok(L.problems(paperOnly).length === 0 && L.netWorthBook(paperOnly) >= target && L.netWorth(paperOnly) < target, 'W (the same life after paying ₪60,000 for a shop worth ₪3,000 at liquidation: rich on paper only)');
  L.tick(paperOnly, {}); ok(paperOnly.goals.done.grow == null && /מחיר ששולם על חנות לא נספר/.test(L.chapterStatus(paperOnly).rows.find((x) => x.id === 'grow').counts), 'W … does not reach "grow", and the goal says why');
}

/* ------------------------------------------------------------------ B — bargaining (finding 4) */
{
  const SH = L.shopScene, P = L.SHOP.price, inst1 = (st) => st.scenes.list['shop-1'];
  const u = (seed, k) => L.rng.mix32((seed * 2654435761 + k * 40503) >>> 0) / 4294967296;
  /** One offer through the real flow. → the apply result (r.result.accepted / counter / ended / hardened), or null when it is not allowed. */
  const offer = (st, amount) => { const r = G.dispatch(st, { type: 'propose', kind: 'offer', args: { amount } }, NOSTORY); if (!r.ok) return null; const shown = r.proposal.oddsBp; G.dispatch(st, { type: 'confirm', id: r.proposal.id }, NOSTORY); const a = G.dispatch(st, { type: 'apply' }, NOSTORY); return { ...a.result, shown, proposal: r.proposal }; };
  const round = (x) => Math.floor(x / 10000) * 10000;
  const B1 = {}, B2 = {}, put = (B, shown, acc) => { const k = Math.min(4, Math.floor(shown / 2000)); const b = (B[k] ||= { n: 0, shown: 0, acc: 0 }); b.n++; b.shown += shown; if (acc) b.acc++; };
  let revealed = 0, counters = 0, closest = Infinity, mismatch = 0, saidFloor = 0, capped = 0, later = 0;
  const N = 4000;
  for (let seed = 1; seed <= N; seed++) {
    const st = inShop(seed, { cash: 20000000 }); let i = inst1(st);
    if (seed % 3 === 0) for (const what of ['tech', 'books', 'lease']) { const r = G.dispatch(st, { type: 'propose', kind: 'inspect', args: { what } }, NOSTORY); if (r.ok) { G.dispatch(st, { type: 'confirm', id: r.proposal.id }, NOSTORY); G.dispatch(st, { type: 'apply' }, NOSTORY); } }
    if (seed % 4 === 0) {                                          // time passes between the visit and the bargaining: the offer may drift
      G.dispatch(st, { type: 'leave' }, NOSTORY); G.dispatch(st, { type: 'returned' }, NOSTORY); G.advance(st, 19, NOSTORY);
      if (!st.scenes.open || !G.dispatch(st, { type: 'revisit' }, NOSTORY).ok) continue; G.dispatch(st, { type: 'sceneReady' }, NOSTORY); if (st.flow.state !== 'scene-active') continue;
    }
    for (let k = 0; k < 4; k++) {
      i = inst1(st); if (i.status !== 'open' || i.talks.agreed || i.talks.final) break;
      const lo = SH.minOffer(i), hi = i.price - 10000; if (hi < lo) break;
      // a mix of ways to bargain, each a function of what the player sees: the offer whose shown odds are nearest to a
      // target between 8 % and 92 % (so every band is well filled) · anywhere in the range · a ladder up from the last offer
      const mode = (seed + k) % 4, last = i.offers.length ? i.offers[i.offers.length - 1].amount : lo;
      let amount;
      if (mode <= 1) { const want = 800 + Math.floor(u(seed, k) * 8400); let best = lo, d = Infinity; for (let a = Math.ceil(lo / 10000) * 10000; a <= hi; a += 10000 * Math.max(1, Math.floor((hi - lo) / 10000 / 60))) { const x = Math.abs(SH.oddsBp(i, a) - want); if (x < d) { d = x; best = a; } } amount = best; }
      else amount = Math.max(lo, Math.min(hi, round(mode === 2 ? lo + u(seed, k) * (hi - lo) : last + (0.02 + u(seed, k) * 0.08) * i.ask)));
      const eff = SH.effectiveFloor(i), view = SH.oddsBp(i, amount), r = offer(st, amount); if (!r) break;
      if (view !== r.shown) mismatch++;
      put(k === 0 ? B1 : B2, r.shown, r.accepted); if (k > 0) later++;
      if (r.accepted !== (amount >= eff)) mismatch++;
      if (!r.accepted && !r.ended) {
        const i2 = inst1(st), effNow = SH.effectiveFloor(i2), p0 = i2.offers[i2.offers.length - 1].p0; counters++;
        if (r.counter < p0) { closest = Math.min(closest, r.counter - effNow); if (r.counter - effNow < L.money.pctBp(i2.ask, P.counterPadBp[0])) revealed++; } else capped++;
        if (r.lines.some((l) => /נראה שזה המחיר הנמוך ביותר/.test(l) || l.includes(L.money.fmt(effNow)) && effNow !== r.counter && effNow !== amount)) saidFloor++;
      }
    }
  }
  const rows = (B) => Object.keys(B).sort().map((k) => { const b = B[k]; return [k * 20 + '–' + (k * 20 + 20) + '%', b.n, Math.round(b.shown / b.n / 10) / 10, Math.round(b.acc * 1000 / b.n) / 10]; });
  const calibrated = (B) => rows(B).every(([, n, shown, got]) => n < 60 || Math.abs(shown - got) <= Math.max(3, 300 * Math.sqrt(Math.max(shown, 1) * (100 - Math.min(shown, 99)) / 10000 / n)));
  console.log('   first offers  [shown odds, n, mean shown %, accepted %]: ' + JSON.stringify(rows(B1)));
  console.log('   later offers  [shown odds, n, mean shown %, accepted %]: ' + JSON.stringify(rows(B2)));
  ok(calibrated(B1) && rows(B1).filter((r) => r[1] >= 150).length === 5, 'B first offers: the odds shown are the share that was accepted, in every band');
  ok(calibrated(B2) && later > 1500 && rows(B2).filter((r) => r[1] >= 150).length === 5, 'B later offers (' + later + ', after refusals, insults, inspections and drift): the odds shown are still the share that was accepted — no drift');
  eq(mismatch, 0, 'B the odds on the confirmation sheet are the odds of the view, and an offer is accepted exactly when it meets the hidden lowest price');
  eq([revealed, saidFloor, counters > 1500, closest >= L.money.pctBp(1400000, P.counterPadBp[0])], [0, 0, true, true], `B ${counters} counter-offers: none comes closer to the owner's lowest price than the margin (closest ${L.money.fmt(closest)}), none is said to be the lowest price (${capped} times the owner did not move at all)`);

  // ---- the probe of the review: one offer at the minimum allowed
  let floorShown = 0, ended = 0, hardened = 0, none = 0, accepted = 0, worse = 0, stated = 0, endOk = 0, hardOk = 0, sameAfterReload = 0, cheaper = 0, dearer = 0;
  const M = 2000;
  for (let seed = 1; seed <= M; seed++) {
    const st = inShop(seed, { cash: 20000000 }), i0 = clone(inst1(st)), lo = SH.minOffer(i0), eff0 = SH.effectiveFloor(i0);
    const copy = ST.parse(ST.serialize(st)).state;
    const r = offer(st, lo), i = inst1(st);
    if (r.proposal.lines.some((l) => /אחד מכל 4 בעלים מפסיק/.test(l) && /חצי מעלים/.test(l)) && r.proposal.insult && r.proposal.insult.endBp === 2500 && r.proposal.insult.hardenBp === 5000) stated++;
    if (JSON.stringify(offer(copy, lo).lines) === JSON.stringify(r.lines) && JSON.stringify(inst1(copy)) === JSON.stringify(i)) sameAfterReload++;
    if (r.accepted) { accepted++; continue; }
    if (r.counter === Math.ceil(eff0 / 10000) * 10000) floorShown++;
    if (r.ended) { ended++; if (r.counter == null && i.price === i0.price && i.talks.final && G.dispatch(st, { type: 'propose', kind: 'offer', args: { amount: i.price - 10000 } }, NOSTORY).reason === 'final' && G.sceneView(st).actions.find((a) => a.id === 'buy-cash').state === 'available') endOk++; }
    else if (r.hardened) { hardened++; if (i.shift - i0.shift === L.money.pctBp(i.ask, P.insult.shiftBp) && SH.effectiveFloor(i) > eff0) hardOk++; } else none++;
    // against a polite first offer (10 % under the price) on the same shop: is the lowball left with a higher price?
    const pol = inShop(seed, { cash: 20000000 }); offer(pol, round(i0.price * 0.9)); if (i.price > inst1(pol).price) worse++;
    // … and against the lowest offer that is NOT an insult: the lowball may never end up cheaper
    const line = inShop(seed, { cash: 20000000 }); offer(line, Math.ceil(L.money.pctBp(i0.ask, P.insultBp) / 10000) * 10000); if (i.price < inst1(line).price) cheaper++; else if (i.price > inst1(line).price) dearer++;
  }
  const refused = M - accepted, pc = (x) => Math.round(x * 1000 / refused) / 10;
  console.log(`   one offer at the minimum, ${M} shops: counter = the hidden lowest price ${floorShown} (review: 892 of 1000) · talks ended ${pc(ended)} % · lowest price raised ${pc(hardened)} % · patience only ${pc(none)} % · left with a higher price than a polite −10 % offer ${pc(worse)} % (review: 0)`);
  eq([floorShown, stated, sameAfterReload], [0, M, M], 'B an offer at the minimum never shows the lowest price; its risk is stated on the sheet in numbers; a reload gives the same answer');
  ok(Math.abs(pc(ended) - 25) <= 3 && Math.abs(pc(hardened) - 50) <= 3.5 && endOk === ended && hardOk === hardened, `B the stated risk is the real one: talks ended ${pc(ended)} % (stated 25), lowest price raised ${pc(hardened)} % (stated 50); an ended talk keeps the price and still lets the player buy`);
  ok(pc(worse) >= 40, 'B the lowball is no longer free: in ' + pc(worse) + ' % of the shops it leaves a higher price than a polite −10 % offer would');
  ok(cheaper === 0 && pc(dearer) >= 60, 'B against the lowest polite offer (at the insult line) the lowball is never cheaper (0 of ' + refused + ') and dearer in ' + pc(dearer) + ' % — insulting is a dominated move');

  // ---- what each way of bargaining ends up paying (mean price paid / asking price, 600 shops, buying in the end)
  const paid = {};
  const buyNow = (st) => { const r = G.dispatch(st, { type: 'propose', kind: 'buy', args: { pay: 'cash' } }, NOSTORY); G.dispatch(st, { type: 'confirm', id: r.proposal.id }, NOSTORY); G.dispatch(st, { type: 'apply' }, NOSTORY); const i = inst1(st); return i.result.price / i.ask; };
  const ways = { 'no bargaining': () => {}, 'one offer 5 % under': (st) => offer(st, round(inst1(st).price * 0.95)), 'one lowball at the minimum': (st) => offer(st, SH.minOffer(inst1(st))),
    'lowballs until it ends': (st) => { for (let k = 0; k < 6; k++) { const i = inst1(st); if (i.talks.agreed || i.talks.final || !offer(st, SH.minOffer(i))) break; } },
    'polite ladder (just above the insult line, +4 % a step)': (st) => { for (let k = 0; k < 6; k++) { const i = inst1(st); if (i.talks.agreed || i.talks.final) break; const a = round(i.ask * (0.61 + 0.04 * k)); if (a >= i.price || !offer(st, a)) break; } } };
  for (const w in ways) { let sum = 0; for (let seed = 1; seed <= 600; seed++) { const st = inShop(seed, { cash: 20000000 }); ways[w](st); sum += buyNow(st); } paid[w] = Math.round(sum / 6 * 10) / 10; }
  console.log('   mean price paid, % of asking: ' + JSON.stringify(paid));
  ok(paid['polite ladder (just above the insult line, +4 % a step)'] < paid['one lowball at the minimum'] && paid['polite ladder (just above the insult line, +4 % a step)'] < paid['lowballs until it ends'] && paid['one offer 5 % under'] < paid['no bargaining'],
    'B patient bargaining pays less than insulting the owner (once or repeatedly), and bargaining at all pays less than none');
}

/* ------------------------------------------------------------------ A — the advisor (finding 7) */
{
  const A = L.advisor, ask = (st, topic) => G.dispatch(st, { type: 'propose', kind: 'consult', args: { topic } }, NOSTORY);
  // ---- milestones are really granted
  const st = L.generateOpening(70, { bg: 'middle', tpl: 'm1' }); const quota = [st.advisor.quota];
  for (let i = 0; i < 26; i++) { L.tick(st, L.POLICIES.steady(st)); quota.push(st.advisor.quota); }
  eq([quota[0], st.advisor.granted.slice().sort(), st.advisor.quota, st.log.filter((e) => e.t === 'advisor-grant').length >= 1, L.problems(st)], [3, ['chapter-1', 'first-income', 'year-1', 'year-2'], 7, true, []],
    'A a steady life of 26 months: three questions at the start, one more for the first income, for each year, and for opening the chapter');
  ok(quota.every((q, i) => i === 0 || q >= quota[i - 1]) && quota[st.goals.completedMonth] === quota[st.goals.completedMonth - 1] + 1, 'A a grant arrives in the month its milestone is reached (the chapter: month ' + st.goals.completedMonth + '), once');
  const again = clone(st); L.tick(again, L.POLICIES.steady(again)); eq(again.advisor.quota, 7, 'A a milestone that was granted is not granted again');
  const old = L.generateOpening(70, { bg: 'middle', tpl: 'm1', rules: 2 }); for (let i = 0; i < 26; i++) L.tick(old, L.POLICIES.steady(old));
  eq([old.advisor.quota, old.advisor.granted], [3, []], 'A (a life on rules 2 keeps the old fixed quota)');
  const owner = inShop(7, { cash: 20000000 }); play(owner, makePilot('naive', { turns: 0 }), NOSTORY); G.advance(owner, 45, NOSTORY);
  ok(owner.advisor.granted.includes('first-business') && owner.advisor.granted.includes('first-income'), 'A buying a first business is a milestone too (' + owner.advisor.granted.join(', ') + ')');
  const ml = A.milestoneList(st).filter((m) => !/^chapter-[2-9]/.test(m.id)); ok(ml.length === 4 && ml.filter((m) => m.granted).length === 3 && ml.find((m) => m.id === 'year').granted === 2, 'A the list of milestones says which were reached');

  // ---- a question from the board: propose → confirm → apply, exactly one question
  const b = L.generateOpening(12, { bg: 'middle' }); play(b, makePilot('decliner', { turns: 14, policy: steadyPlan }), NOSTORY);
  const left0 = A.left(b), view = G.boardView(b);
  eq([view.advisor.left, view.advisor.topics.map((t) => t.id), view.advisor.help.length >= 6], [left0, ['board', 'loan', 'job', 'cushion'], true], 'A the board view lists the four questions, what is left, and the free help');
  for (const topic of ['board', 'loan', 'job', 'cushion']) {
    const before = A.left(b), snap = JSON.stringify(b), p = ask(b, topic);
    ok(p.ok && p.state === 'confirm' && p.proposal.question === 1 && p.proposal.lines[0].includes(A.TOPICS[topic].question) && p.proposal.lines[1].includes(String(before)) && A.left(b) === before, `A "${topic}": the sheet shows the exact question and "one of ${before}"; nothing is consumed yet`);
    G.dispatch(b, { type: 'cancel' }, NOSTORY); ok(JSON.stringify(b) === snap, `A "${topic}": cancelling the sheet changes nothing`);
    const p2 = ask(b, topic); G.dispatch(b, { type: 'confirm', id: p2.proposal.id }, NOSTORY); const a = G.dispatch(b, { type: 'apply' }, NOSTORY);
    eq([a.ok, a.applied, a.state, a.result.consumed, A.left(b), !!b.advisor.answered[p2.proposal.id], a.result.answer.topic], [true, true, 'board-ready', 1, before - 1, true, topic], `A "${topic}": confirming consumes exactly one question and stores the answer`);
    ok(a.result.lines.length >= 6 && a.result.answer.options.length >= 2 && a.result.answer.assumptions.length === 2 && !/[{}]/.test(a.result.lines.join(' ')), `A "${topic}": the answer has its snapshot, upside, risk, what is missing, options and assumptions`);
    // the same question in the same situation: the stored answer, free
    const p3 = ask(b, topic); eq([p3.proposal.id, p3.proposal.question], [p2.proposal.id, 0], `A "${topic}": asked again while nothing changed, the sheet says it is free`);
    G.dispatch(b, { type: 'confirm', id: p3.proposal.id }, NOSTORY); const a3 = G.dispatch(b, { type: 'apply' }, NOSTORY);
    eq([a3.result.consumed, A.left(b), JSON.stringify(a3.result.answer) === JSON.stringify(a.result.answer)], [0, before - 1, true], `A "${topic}": reopening it costs nothing`);
    if (A.left(b) === 0) A.grant(b, 'test-' + topic, 1);
  }
  ok(G.boardView(b).advisor.answers.length === 4 && L.problems(b).length === 0, 'A the answers are in the board view, the state is healthy');
  const boardAns = Object.values(b.advisor.answered).find((x) => x.topic === 'board').answer;
  ok(/היעד החסר הקרוב|כל \d+ היעדים של פרק/.test(boardAns.upside) && /פרק 1/.test(boardAns.upside) && /בתור הקרוב/.test(boardAns.risk) && /הקוביות קובעות לאן מגיעים/.test(boardAns.missing), 'A the board answer speaks about the next turn and the nearest goal: ' + boardAns.upside.slice(0, 60));
  // unknown topics, an empty quota, and a reload in the middle
  for (const t of ['__proto__', 'constructor', 'shop', undefined]) eq(ask(b, t).reason, 'bad-topic', 'A topic ' + String(t) + ' is not a question');
  const z = L.generateOpening(13, { bg: 'middle' }); z.advisor.used = z.advisor.quota; const r0 = ask(z, 'loan');
  eq([r0.ok, r0.reason, /אבני דרך/.test(r0.text), z.advisor.used <= z.advisor.quota], [false, 'no-quota', true, true], 'A with no question left the sheet does not open, and says how more are earned');
  const m1 = L.generateOpening(14, { bg: 'middle' }); const pm = ask(m1, 'cushion'); let copy = ST.parse(ST.serialize(m1)).state; G.resume(copy, NOSTORY);
  eq([copy.flow.state, A.left(copy)], ['board-ready', 3], 'A a reload on the confirmation sheet closes it: no question consumed');
  G.dispatch(m1, { type: 'confirm', id: pm.proposal.id }, NOSTORY); copy = ST.parse(ST.serialize(m1)).state; const rs = G.resume(copy, NOSTORY); G.resume(copy, NOSTORY);
  eq([rs.steps, copy.flow.state, A.left(copy), Object.keys(copy.advisor.answered).length], [['apply'], 'board-ready', 2, 1], 'A a reload after confirming applies it once — one question, one answer, however often resume() runs');

  // ---- help about the interface is free
  const h0 = JSON.stringify(b), topics = G.helpTopics();
  const all = topics.map((t) => G.help(t.id));
  ok(topics.length >= 6 && all.every((h) => h && h.title && h.lines.length >= 3) && JSON.stringify(b) === h0 && G.help.length === 1, 'A help(topic) answers ' + topics.length + ' topics about the screen and the rules; it takes no state, so it cannot cost a question (' + topics.map((t) => t.id).join(', ') + ')');
  eq([G.help('nope'), G.help('__proto__'), G.help()], [null, null, null], 'A an unknown help topic is simply null');
  ok(/לא נספרת כשאלה/.test(G.help('advisor').lines.join(' ')), 'A the advisor\'s own help says that help is free');

  // ---- NIT: the shop advice counts the payback from the profit after tax
  const sh = inShop(21, { cash: 20000000 }), inst = sh.scenes.list['shop-1'], adv = L.shopScene.advice(sh, inst), gross = inst.stated.profit, net = gross - L.taxOn(gross);
  ok(gross > 0 && adv.upside.includes('כ־' + Math.ceil(inst.price / net) + ' חודשים') && Math.ceil(inst.price / net) >= Math.ceil(inst.price / gross) && /אחרי מס/.test(adv.snapshot), 'A the shop advice: the price comes back from the profit after tax (' + Math.ceil(inst.price / net) + ' months, not ' + Math.ceil(inst.price / gross) + ')');
}

/* ------------------------------------------------------------------ E — the balance of rules 3 (finding 10; targets: 03-ECONOMY §16) */
{
  const res = runBatch({ seeds: 300, months: 36, policies: ['steady', 'grinder', 'parttime', 'idle'] });
  const row = (p, bg) => res.rows.find((r) => r.policy === p && r.bg === bg), BG = ['rich', 'middle', 'poor'], fmtRow = (r) => `${r.bg}: red ${r.hardMonthPct} / no-salary ${r.jobGapPct} / arrangement ${r.collapsePct} / chapter@12 ${r.chapterBy12Pct} / chapter ${r.chapterPct}`;
  eq(res.bad.length, 0, 'E ' + res.ticks + ' simulated months on rules 3: every state healthy');
  const S = Object.fromEntries(BG.map((bg) => [bg, row('steady', bg)]));
  console.log('   steady — ' + BG.map((bg) => fmtRow(S[bg])).join(' · '));
  // a steady worker meets real trouble — explained (a job that ends, an unplanned expense) and recoverable
  ok(BG.every((bg) => S[bg].jobGapPct >= 30 && S[bg].jobGapPct <= 52), 'E steady: in every background 30–52 % of the lives have at least one month without a salary after the first job');
  // rules 5 (work/life-int, C): a new worker's advance arrives on the first bills day, so a poor background is no longer in
  // the red in at least 80 % of careful lives (rules 3–4: 80 % and more; measured now: about half) — it is still by far the tightest
  ok(S.rich.hardMonthPct <= 3 && S.middle.hardMonthPct >= 2 && S.middle.hardMonthPct <= 20 && S.poor.hardMonthPct >= 35 && S.poor.hardMonthPct <= 65 && S.poor.hardMonthPct >= S.middle.hardMonthPct * 4, 'E steady: a month that ends in the red — rich ≤ 3 %, middle 2–20 %, poor 35–65 % (it was ≥ 80 % before the advance of rules 5) and at least four times the middle');
  ok(S.rich.collapsePct <= 1 && S.middle.collapsePct <= 3 && S.poor.collapsePct >= 0.5 && S.poor.collapsePct <= 9 && S.poor.recoveredPct >= 70, 'E steady: a debt arrangement — rich ≤ 1 %, middle ≤ 3 %, poor 0.5–9 % (2–9 % before rules 5), and at least 70 % of those are out of it by month 36 (' + S.poor.recoveredPct + ' %)');
  ok(S.rich.chapterBy12Pct >= 95 && S.middle.chapterBy12Pct >= 85 && S.middle.chapterBy12Pct <= 97 && S.poor.chapterBy12Pct >= 60 && S.poor.chapterBy12Pct <= 85 && BG.every((bg) => S[bg].chapterPct >= 97), 'E steady: the chapter by month 12 — rich ≥ 95 %, middle 85–97 %, poor 60–85 %; by month 36 at least 97 % everywhere');
  // overwork does not dominate
  const Gr = Object.fromEntries(BG.map((bg) => [bg, row('grinder', bg)]));
  ok(BG.every((bg) => Gr[bg].medianNetWorthEnd < S[bg].medianNetWorthEnd && Gr[bg].jobGapPct > S[bg].jobGapPct + 10 && Gr[bg].lowEnergyMonthsPct > 60), 'E overwork does not pay: in every background the grinder ends with less than the steady worker (' + BG.map((bg) => L.money.fmt(Gr[bg].medianNetWorthEnd) + ' < ' + L.money.fmt(S[bg].medianNetWorthEnd)).join(', ') + ') and loses the job more often');
  // part-time holds a cheap room
  const pt = { m2: row('parttime', 'middle').byTemplate.m2, p2: row('parttime', 'poor').byTemplate.p2 };
  const cheapest = Math.min(...L.JOBS.filter((j) => j.track !== 'family').map((j) => L.netPay(L.grossFor(L.money.S(j.gross), 'part')))), room = L.money.S(L.ECON.housing.room.rent + L.ECON.living.room.frugal), sh = L.ECON.v3.shock, shockAvg = Math.round(L.money.S((sh.cost[0] + sh.cost[1]) / 2) * sh.chanceBp / 10000);
  ok(cheapest - room >= 2 * shockAvg, `E part-time: the lowest part-time pay on the open market (${L.money.fmt(cheapest)} net) covers a room in a shared flat with frugal living (${L.money.fmt(room)}) and leaves ${L.money.fmt(cheapest - room)} a month — at least twice the average unplanned expense (${L.money.fmt(shockAvg)})`);
  ok(pt.m2.collapsePct <= 6 && pt.p2.collapsePct <= 14, `E part-time renters who move to the room: a debt arrangement in ${pt.m2.collapsePct} % of the middle starts (m2) and ${pt.p2.collapsePct} % of the poor ones (p2) — it was 37–39 % before`);
  // the same renters without the move (the review's finding): most do not hold
  let noMove = 0, n = 0; for (let seed = 1; seed <= 300; seed++) { const st = L.generateOpening(seed, { bg: 'poor', tpl: 'p2' }); n++; for (let m = 0; m < 36; m++) { const c = L.POLICIES.parttime(st); delete c.move; L.tick(st, c); } if (st.record.arrangements) noMove++; }
  ok(noMove * 100 / n >= 35, 'E (without the move, in the dearer room they started in: ' + Math.round(noMove * 100 / n) + ' % — the option matters)');
  // idle: the debt is capped by the arrangement
  const I = BG.map((bg) => row('idle', bg));
  ok(I.every((r) => r.maxArrangementsInALife <= L.ECON.v3.arrangement.maxCount), 'E idle: no life has more than ' + L.ECON.v3.arrangement.maxCount + ' arrangements — the debt is not re-spread for ever');
  let worst = 0, over = 0, capped = 0, relief = 0, d3 = [], d2 = [];
  for (let seed = 1; seed <= 120; seed++) for (const bg of ['middle', 'poor']) {
    // (rules 4: the ceiling of rules 3 as the review left it. Rules 5 add a ceiling on what one life can be forgiven — the
    //  second review, S4 — so there an idle life's debt goes on growing once that is used up: tests/lifesim_int.test.mjs S4)
    const st = L.generateOpening(seed, { bg, rules: 4 }), old = L.generateOpening(seed, { bg, rules: 2 });
    for (let m = 1; m <= 60; m++) {
      L.tick(st, L.POLICIES.idle(st)); L.tick(old, L.POLICIES.idle(old));
      const a = st.arrangement; if (a && a.capped) { const cap = L.creditCap(st); if (a.balance > cap) over++; worst = Math.max(worst, (L.liabilities(st) / L.view(st).outgo)); }
    }
    if (st.arrangement && st.arrangement.capped) capped++; relief += -L.ledger.balance(st, 'I:relief') > 0 ? 1 : 0; d3.push(L.liabilities(st)); d2.push(L.liabilities(old));
    if (L.problems(st).length) over += 1000;
  }
  d3.sort((a, b) => a - b); d2.sort((a, b) => a - b);
  ok(over === 0 && capped > 200 && relief > 200, `E idle, 240 lives × 60 months: once the arrangement is capped its balance is never above ${L.ECON.v3.arrangement.capMonths} months of the household's own costs (${capped} capped, ${relief} with a recorded write-off)`);
  ok(d3[d3.length - 1] < d2[Math.floor(d2.length / 2)] && d3[120] * 2.5 < d2[120], `E idle debt after five years: median ${L.money.fmt(d3[120])}, largest ${L.money.fmt(d3[d3.length - 1])} — on rules 2 the median was ${L.money.fmt(d2[120])} and still growing`);

  // ---- the mechanisms, one by one
  // moving
  const r = L.generateOpening(7, { bg: 'poor', tpl: 'p2' }), rent0 = r.household.housing.cost; L.tick(r, { move: 'room' });
  const mv = r.ledger.entries.find((e) => e.key === 'm1:move');
  eq([r.household.housing.kind, r.household.housing.cost, r.household.housing.since, mv && mv.lines[0], r.log.some((e) => e.t === 'moved-room' && e.d === rent0 - r.household.housing.cost), L.livingCost(r, 'frugal'), L.problems(r)],
    ['room', L.money.S(1200), 1, ['X:housing:move', L.money.S(500)], true, L.money.indexed(L.money.S(2100), r.macro.cpiPpm), []], 'E a renter moves to a room in a shared flat: the new rent from that month, the cost of the move through the ledger, cheaper living');
  const h0 = clone(r.household.housing); L.tick(r, { move: 'room' }); eq([r.household.housing, r.log.filter((e) => e.t === 'move-refused').length], [h0, 1], 'E moving to where one already lives is refused and noted');
  L.tick(r, { move: 'rent' }); eq([r.household.housing.kind, r.household.housing.cost >= L.money.S(2500)], ['rent', true], 'E … and back to a place of one\'s own, at the table price');
  const fam = L.generateOpening(7, { bg: 'middle', tpl: 'm1' }); L.tick(fam, { move: 'room' }); eq(fam.household.housing.kind, 'family', 'E a life in the family home does not move with this choice');
  const viaBoard = L.generateOpening(7, { bg: 'poor', tpl: 'p2' }); ok(G.dispatch(viaBoard, { type: 'plan', choice: { move: 'room' } }, NOSTORY).ok && (G.advance(viaBoard, 31, NOSTORY), viaBoard.household.housing.kind === 'room' && viaBoard.plan.move === undefined), 'E on the board the move is a one-time request of the plan, carried out on pay day');
  // rent of the room is re-priced once a year like any rent
  const yr = L.generateOpening(7, { bg: 'poor', tpl: 'p2' }); L.tick(yr, { move: 'room', apply: 'service' }); for (let i = 0; i < 12; i++) L.tick(yr, {}); ok(yr.household.housing.cost > L.money.S(1200) && yr.household.housing.cpiAt === yr.macro.cpiPpm, 'E the room\'s rent follows the price index once a year');
  // wear
  const w = L.generateOpening(5, { bg: 'middle' }); for (let i = 0; i < 3; i++) L.tick(w, { apply: 'service' }); const job = L.jobById(w.job.id);
  w.time.energy = 7; const base = L.layoffChanceBp(w, job); w.time.energy = 3; const worn = L.layoffChanceBp(w, job); const w2 = clone(w); w2.rules = 2; w2.time.energy = 3;
  eq([worn, base, L.layoffChanceBp(w2, job) * 2], [base * 2, base, base], 'E wear: a month that starts with energy ≤ 3 doubles the chance of losing the job (rules 3; and every job is half as safe as on rules 2)');
  const z = L.generateOpening(5, { bg: 'middle' }); for (let i = 0; i < 3; i++) L.tick(z, { apply: 'service' }); const jb = clone(z.job);
  z.time.energy = 0; z.time.plan = { extra: 0, study: 0, side: 0, people: 0 }; z.time.last.blocks.extra = 1; const zc = clone(z); zc.time.energy = 5; zc.rng = clone(z.rng);
  L.tick(z, {}); L.tick(zc, {});
  const pay = (st) => -(st.ledger.entries.find((e) => e.key === 'm4:salary') || { lines: [[0, 0], [0, 0], [0, 0]] }).lines.find((l) => l[0] === 'I:salary')[1];
  ok(z.job && zc.job && z.job.id === jb.id ? pay(z) === L.money.pctBp(pay(zc), 9000) && z.time.last.sick === true && L.time.timeSummary(z).some((l) => /ימי מחלה/.test(l)) && z.log.some((e) => e.t === 'sick-days') : true, 'E wear: a month that starts with energy 0 pays 90 % of the slip (sick days), and the month summary says so');
  ok(L.time.rulesText(w).join(' ').includes('כפול') && L.time.rulesText(w).join(' ').includes('ימי מחלה') && !L.time.rulesText(w2).join(' ').includes('ימי מחלה'), 'E the rules text of the life names both costs of wear (rules 3 only)');
  // the economy of a seed is still the same for every player: the streams move alike on rules 2 and 3
  const a3 = L.generateOpening(9, { bg: 'middle' }), a2 = L.generateOpening(9, { bg: 'middle', rules: 2 }); for (let i = 0; i < 24; i++) { L.tick(a3, { apply: 'service' }); L.tick(a2, { apply: 'service' }); }
  eq([a3.rng.macro, a3.rng.job, a3.rng.shock, a3.rng.story, JSON.stringify(a3.macro)], [a2.rng.macro, a2.rng.job, a2.rng.shock, a2.rng.story, JSON.stringify(a2.macro)], 'E rules 3 draws exactly what rules 2 drew: the same stream positions and the same macro path for a seed');
  const sizes = new Set(); for (let seed = 1; seed <= 200; seed++) { const st = L.generateOpening(seed); for (let i = 0; i < 36; i++) L.tick(st, {}); for (const e of st.log) if (e.t === 'shock') sizes.add(e.d); }
  ok(Math.min(...sizes) >= 500 && Math.max(...sizes) <= 8000 && Math.max(...sizes) > 7000 && [...sizes].every((x) => x % 100 === 0), 'E unplanned expenses on rules 3: ₪500–8,000 in steps of ₪100 (seen ' + Math.min(...sizes) + '–' + Math.max(...sizes) + ')');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
