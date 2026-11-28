// A3 lobby-lane unit tests (audit PLAN 2026-11-28: T08, T14, T15, T33, T35, T39). Node, no browser. Run: node tests/a3_lobby.test.mjs [-v]
//   T14  summary.js endSentence: the closing sentence follows the outcome — the engine's learning.sentence only for a won game, never a
//        congratulating line for a game that ended before half the way (the R2-03 case: DQ 88, 10 % of the way, the engine's warm sentence)
//   T35  summary.js cushionMonthsText / readableCushion: "1173.4 חודשים" → "יותר מ־100 חודשים", other numbers untouched
//   T15  achv-text.js: every override id exists in ACHIEVEMENTS; ids / icons / flags unchanged; no "4 worlds" / "never sell at a loss" text
//   T08  the totals the profile shows, from progress fixtures (an old 4-world save, a practice-only player, today's shape): max = 3 × every
//        playable map, done = P.worldFinished — and reading them never changes P.stars
//   T33  no "יאללה" left in js/ or index.html;  T39  no "four worlds" outside the pinned engine copy and history docs
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const VERBOSE = process.argv.includes('-v');
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } else if (VERBOSE) console.log('ok  ', m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`);

const S = await import('../js/summary.js');
const { ACHIEVEMENTS } = await import('../js/achievements.js');
const { ACHV_TEXT, achText } = await import('../js/achv-text.js');
const P = await import('../js/progress.js');

/* ---------------- T14 */
const WARM = 'החלטות טובות. ככה בונים הצלחה שחוזרת על עצמה.';
const POSITIVE = /ככה בונים הצלחה|החלטות טובות|ההחלטות שלך היו טובות/;
eq(S.endSentence({ won: true, progress: 1, q: 88, luck: -2000, engine: WARM }), WARM, 'T14 won: the engine sentence is kept');
eq(S.endSentence({ won: true, progress: 1, q: 88, luck: 500 }), S.END_SENT.good, 'T14 won, no engine sentence, DQ ≥ 70: the warm line');
// review 2: a WIN whose engine sentence talks about luck follows the bar's band (win, DQ 82, luck −₪100 on ₪7,300 expenses → "המזל לא הכריע")
const BADLUCK = 'ההחלטות שלך היו טובות — המזל פחות. במשחק הבא עם אותן החלטות, סביר שתצא מהר יותר.';
eq(S.luckBand(-100, 7300), 0, 'T14 luckBand: −₪100 on ₪7,300 expenses is neutral (the bar says "המזל לא הכריע")');
eq(S.luckBand(-26000, 7300), -1, 'T14 luckBand: −₪26,000 is against you'); eq(S.luckBand(30000, 7300), 1, 'T14 luckBand: +₪30,000 helped');
eq(S.endSentence({ won: true, progress: 1, q: 82, luck: S.luckBand(-100, 7300), engine: BADLUCK }), S.END_SENT.good, 'T14 won, neutral band: not the engine\'s "המזל פחות"');
eq(S.endSentence({ won: true, progress: 1, q: 82, luck: S.luckBand(-26000, 7300), engine: BADLUCK }), S.END_SENT.goodBadLuck, 'T14 won, luck against you: the bad-luck line');
ok(!/מזל/.test(S.endSentence({ won: true, q: 60, luck: 0, engine: 'המזל עזר לך מאוד' })), 'T14 won, neutral band: no luck claim at all');
for (const [q, luck] of [[88, -2000], [88, 0], [88, 900], [40, -100], [40, 900], [100, 0]]) {
  for (const pr of [0, 0.1, 0.3, 0.49]) {
    const t = S.endSentence({ won: false, progress: pr, q, luck, engine: WARM });
    ok(!POSITIVE.test(t) && t !== WARM, `T14 lost at ${pr * 100}% (DQ ${q}, luck ${luck}): no positive sentence — "${t}"`);
  }
}
eq(S.endSentence({ won: false, progress: 0.1, q: 88, luck: -2000, engine: WARM }), S.END_SENT.shortBadLuck, 'T14 the R2-03 case (DQ 88, 10 %, bad luck)');
eq(S.endSentence({ won: false, progress: 0.1, q: 88, luck: 0, engine: WARM }), S.END_SENT.short, 'T14 lost early, neutral luck');
ok(S.endSentence({ won: false, progress: 0.8, q: 90, luck: -1 }) === S.END_SENT.halfGoodBadLuck, 'T14 lost past half the way with good decisions + bad luck');
ok(!S.endSentence({ won: false, progress: 0.8, q: 90, luck: 0 }).includes('ככה בונים'), 'T14 lost past half the way: never the "won" sentence');
eq(S.endSentence({ won: false, progress: NaN, q: 'x', luck: undefined }), S.END_SENT.short, 'T14 junk input → the plain lost sentence');

/* ---------------- T35 */
eq(S.cushionMonthsText(1173.4), 'יותר מ־100 חודשים', 'T35 1173.4 months');
eq(S.cushionMonthsText(100), '100 חודשים', 'T35 exactly 100');
eq(S.cushionMonthsText(2.04), 'חודשיים', 'T35 2.04 → חודשיים (one decimal, Hebrew dual)');
eq(S.cushionMonthsText(0.35), '0.4 חודשים', 'T35 0.35');
eq(S.cushionMonthsText(-3), '0 חודשים', 'T35 negative → 0');
eq(S.readableCushion('לא היו משברים. הכרית הכי נמוכה: 1173.4 חודשים (חודש 3).'), 'לא היו משברים. הכרית הכי נמוכה: יותר מ־100 חודשים (חודש 3).', 'T35 an engine headline');
eq(S.readableCushion('השווי הנקי ירד ב־₪5,000. הכרית הכי נמוכה: 4.5 חודשים (חודש 12).'), 'השווי הנקי ירד ב־₪5,000. הכרית הכי נמוכה: 4.5 חודשים (חודש 12).', 'T35 a normal cushion untouched');
eq(S.readableCushion('העסק הרוויח ב־150 מתוך 160 חודשים'), 'העסק הרוויח ב־150 מתוך 160 חודשים', 'T35 other month counts untouched');
const fb = S.dimsFallback({ end: { status: 'lost', months: 3, stats: {} }, tl: S.tlFromRows([[1, 0, 117340, 0, 0, 100, 0, 60, 80], [2, 0, 117340, 0, 0, 100, 0, 60, 80]], 1) });
ok(/יותר מ־100 חודשים/.test(fb.resilience.headline) && !/1173/.test(fb.resilience.headline), `T35 the fallback dims say "יותר מ־100 חודשים" (${fb.resilience.headline})`);
ok(!/1173/.test(S.dimRowsHtml({ resilience: { headline: 'לא היו משברים. הכרית הכי נמוכה: 1173.4 חודשים (חודש 3).' } })), 'T35 dimRowsHtml rewrites an engine headline');

/* ---------------- T15 */
const byId = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));
for (const id of Object.keys(ACHV_TEXT)) ok(byId[id], `T15 override ${id} is a real achievement id`);
for (const a of ACHIEVEMENTS) {
  const t = achText(a);
  ok(t.id === a.id && t.icon === a.icon && t.hidden === a.hidden && t.world === a.world && t.meta === a.meta, `T15 ${a.id}: id / icon / flags unchanged`);
  ok(!/ארבעת העולמות|בכל העולמות|ארבעה עולמות|4 עולמות/.test(t.desc + t.name), `T15 ${a.id}: no "all / four worlds" (${t.desc})`);
  ok(!/בהפסד/.test(t.desc + t.name), `T15 ${a.id}: does not teach "never sell at a loss" (${t.desc})`);
}
ok(/ארבע המפות של העולם הראשון/.test(achText(byId.explorer).desc) && /ארבע המפות של העולם הראשון/.test(achText(byId.legend).desc), 'T15 explorer / legend name the 4 maps of the first world');
ok(/בפאניקה בירידה/.test(achText(byId.no_panic).desc) && /בפאניקה בירידה/.test(achText(byId.steady_hand).desc), 'T15 no_panic / steady_hand: "לא מכרת בפאניקה בירידה"');
eq(achText(null), null, 'T15 achText(null)');
ok(achText(byId.golden) === byId.golden, 'T15 an achievement without an override is returned as is');

/* ---------------- T08: the totals from fixtures */
const playable = P.worldMap().filter((m) => m.playable).map((m) => m.id);
const summary = (p) => ({ stars: P.totalStars(p), max: Math.max(P.totalStars(p), playable.length * 3), maps: playable.length, done: playable.filter((id) => P.worldFinished(id, p)).length });
const FIX = {
  old4: { v: 1, stars: { w1: 3, w2: 3, w3: 3, w4: 3 }, best: { w1: 12, w2: 20, w3: 25, w4: 30 }, gamesPlayed: 9, wins: 4, tutorialDone: true },   // the 4-world era: no cleared, no open
  practice: { v: 1, stars: {}, best: {}, cleared: { w1: true, w2: true, w3: true, w4: true, w5: true }, learnGames: 5, tutorialDone: true },
  mixed: { v: 1, stars: { w1: 3, w2: 2, w7: 1 }, best: { w1: 14, w2: 30 }, cleared: { w3: true }, gamesPlayed: 5, tutorialDone: true },
};
const WANT = { old4: { stars: 12, done: 4 }, practice: { stars: 0, done: 5 }, mixed: { stars: 6, done: 4 } };
eq(playable.length, 25, 'T08 25 playable maps (the denominator is 3 × 25, never "/ 12")');
for (const [k, fx] of Object.entries(FIX)) {
  P._reset(JSON.parse(JSON.stringify(fx)));
  const before = JSON.stringify(P.getProgress().stars);
  const s = summary(P.getProgress());
  eq({ stars: s.stars, max: s.max, maps: s.maps, done: s.done }, { stars: WANT[k].stars, max: 75, maps: 25, done: WANT[k].done }, `T08 fixture ${k}`);
  eq(JSON.stringify(P.getProgress().stars), before, `T08 fixture ${k}: reading the totals leaves P.stars unchanged`);
  for (const [w, v] of Object.entries(fx.stars)) ok((P.getProgress().stars[w] || 0) === v, `T08 fixture ${k}: ${w} keeps ${v}★`);
}
// the lobby computes the same thing (guard against the two drifting apart)
const LB = readFileSync(join(ROOT, 'js/lobby.js'), 'utf8');
ok(/function starSummary[\s\S]{0,400}playableMap\(\)[\s\S]{0,400}ids\.length \* 3[\s\S]{0,300}P\.worldFinished/.test(LB), 'T08 lobby.js starSummary = 3 × playable maps, done = P.worldFinished');
ok(!/['"`] \/ 12['"`]|\/ 12'/.test(LB), 'T08 no hard-coded "/ 12" in lobby.js');
ok(LB.includes("const PRACTICE_BADGE = '🎓 הושלם בתרגול'"), 'T08 the practice badge text');

/* ---------------- T33 / T39: greps */
const files = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(join(dir, d.name)) : [join(dir, d.name)]));
const site = [...files('js').filter((f) => /\.m?js$/.test(f)), 'index.html'];
const hits = site.filter((f) => readFileSync(join(ROOT, f), 'utf8').includes('יאללה'));
eq(hits, [], 'T33 no "יאללה" left in js/ or index.html');
const FOUR = /ארבעה עולמות|4 עולמות|ארבעת העולמות/;
const PINNED_COPY = new Set(['js/achievements.js']);   // the engine's own copy (pinned; overridden on screen by js/achv-text.js, fixed in B1)
const four = [...site, 'README.md'].filter((f) => !PINNED_COPY.has(f) && FOUR.test(readFileSync(join(ROOT, f), 'utf8').replace(/^\s*\/\/.*$/gm, '')));
eq(four, [], 'T39 no "four worlds" in the site / README (outside the pinned engine copy)');
const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
ok(/<meta property="og:url" content="https:\/\/[^"]+">/.test(html) && /<meta property="og:image" content="https:\/\/[^"]+\.png">/.test(html), 'T39 og:url + an absolute og:image');
const img = /<meta property="og:image" content="https:\/\/[^/]+\/rat-race-game\/([^"]+)">/.exec(html);
ok(img && readdirSync(join(ROOT, dirname(img[1]))).includes(img[1].split('/').pop()), `T39 og:image is an existing file (${img && img[1]})`);
ok(/שישה עולמות/.test(html) && /25 מפות/.test(html), 'T39 the description says 6 worlds / 25 maps');

console.log(`${n - fails} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
