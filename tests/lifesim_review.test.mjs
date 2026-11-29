// מסלול חיים — tests of the independent-review fixes (/docs/life-sim/PROGRESS.md "review fixes"). Run: node tests/lifesim_review.test.mjs
// One section per finding of the review of work/life-c @ 2db43d7:
//   N  the NITs (inherited keys, id memory of the clock, date text)        S  storage: a bad: copy before an overwrite (finding 9)
//   P  problems(): flow states that cannot move, a clock / month behind what was processed (finding 8)
// Later sections are added by the commits that fix the other findings.
import * as L from '../js/lifesim/index.js';
import { mem, inShop, makePilot, play, steadyPlan, capital } from '../tools/lifesim-pilot.mjs';
import { readFixture as fixture3 } from '../tools/lifesim-golden3.mjs';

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
  for (const k in L.BOARD.types) { const t = L.BOARD.types[k]; raw.push(t.name, ...(t.texts || []), ...(t.memos || [])); }
  const rawBad = raw.filter((x) => typeof x === 'string' && (lang.hasToken(x) || FORBID.test(x)));
  eq(rawBad, [], 'H lint: ' + raw.filter((x) => typeof x === 'string').length + ' texts that reach a screen directly have no token and no masculine second person');
  ok(!O.TEMPLATES.some((t) => /יודעים לעבוד|מקצוע ביד/.test(t.line)), 'H an opening line no longer says who the person is ("יודעים לעבוד", "מקצוע ביד")');

  // ---- the shop: the owner's own form in every line about them, for every reason, mood and answer
  const MASC = [/הבעלים אומר:/, /יוצא לפנסיה/, /עובר לגור/, /התעייף אחרי/, /צריך כסף מהר/, /הוא רוצה לצאת/, /אני מסתדר,/, /^סבלני$/, /מתחיל לאבד/, /לא מוכן ל/, /הבעלים הראה/, /^נעלב /];
  const FEM = [/הבעלים אומרת:/, /יוצאת לפנסיה/, /עוברת לגור/, /התעייפה אחרי/, /צריכה כסף מהר/, /היא רוצה לצאת/, /אני מסתדרת,/, /^סבלנית$/, /מתחילה לאבד/, /לא מוכנה ל/, /הבעלים הראתה/, /^נעלבה /];
  let wrong = [], seenF = 0, seenM = 0, reasons = new Set(), tokens = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const st = inShop(seed, { cash: 20000000 }), inst = st.scenes.list['shop-1'], fem = inst.owner.g === 'f'; if (fem) seenF++; else seenM++; reasons.add(inst.reason + ':' + inst.owner.g);
    G.dispatch(st, { type: 'talk' }); for (const q of ['reason', 'revenue', 'lease', 'equip', 'area', 'debt', 'finance']) G.dispatch(st, { type: 'ask', q }); G.dispatch(st, { type: 'closeDialogue' });
    if (seed % 2) { inst.patience = 1; } if (seed % 5 === 0) inst.talks.final = true;
    const v = G.sceneView(st), texts = [v.intro, ...v.cast.map((c) => c.mood), ...v.facts.map((f) => f.value), ...v.actions.map((x) => x.reason || ''), ...v.actions.map((x) => x.label)];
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

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
