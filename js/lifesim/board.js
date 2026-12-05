// מסלול חיים — the life board (brief v2 §1, §11). Pure.
// A turn is: roll (the dice and the small detail of the landing are drawn at once, 3 draws of the `board` stream, and stored
// in the turn record before any animation) → the pawn moves → the landing square is handled. Level A squares are applied
// here through the ledger; level B / C squares open a scene (flow.js + scenes/*).
// The dice choose circumstances; nothing in a scene reads them.
import { next, int, ensureStream } from './rng.js';
import { S, indexed, fmt, annuity } from './money.js';
import { post } from './ledger.js';
import { pay } from './sim/credit.js';
import { note } from './sim/util.js';
import { signal } from './clock.js';
import { BOARD, ringFor } from './content/board.js';
import { promoQuote } from './sim/career.js';
import { activeOf as activePartnership, unitOf as unitOfBoard } from './sim/partnership.js';
import * as home from './sim/home.js';                          // [ch7]
import * as xp from './sim/export.js';                          // [ch8]
import * as sp from './sim/supply.js';                          // [ch10]
import * as rc from './sim/recession.js';                      // [ch11]
import * as li from './sim/licence.js';                        // [ch12]
import * as fxm from './sim/fx.js';                           // [ch13]
import * as scx from './sim/scale.js';                      // [ch15]
import * as vox from './sim/volatile.js';                   // [ch17]
import * as qlx from './sim/quality.js';                    // [ch18]
import * as hdx from './sim/holding.js';                    // [ch19]
import * as cyx from './sim/cycle.js';                      // [ch21]
import * as rmx from './sim/remote.js';                     // [ch20]
import * as lgx from './sim/legacy22.js';                    // [ch22]
import * as frm from './sim/franchise.js';                    // [ch14]
import * as cmm from './sim/commercial.js';                   // [ch16]
import * as fam from './sim/family.js';                         // [ch9]
import { ECON, rulesOf } from './content/economy.js';
import { CAL } from './content/calendar.js';
import { onBoardChoice } from './sim/staff.js';                           // [ch5]
import { onBoardChoice as onBranchChoice } from './sim/branch.js';        // [ch6]

/** What one board turn takes in this life, in days. Rules ≤ 5: CAL.turnDays, always. Rules ≥ 6: it grows with the chapter being played (CAL.turnDaysFor) —
 *  a turn is only a unit of play, the day clock meets every pay day, bills day and item inside it exactly once, so no money moves because of it. */
export const turnDaysOf = (st) => (rulesOf(st).v6 && st.world && Number.isInteger(st.world.chapter) ? CAL.turnDaysFor(st.world.chapter) : CAL.turnDays);
/** rules ≥ 6: the small flows of a plain square (an errand, money that comes back) are per turn, so they grow with the turn — a month of them is the same whatever the turn. */
const perTurn = (st, x) => { const d = turnDaysOf(st); return d === CAL.turnDays ? x : Math.round(x * d / CAL.turnDays); };
export const SIZE = BOARD.ring.length;
export const LEVELS = BOARD.levels;
/** {pos, type, level, name, scene|null} */
export function squareAt(pos, st = null, ring = null) {
  const p = ((pos % SIZE) + SIZE) % SIZE, type = (ring || ringFor(st))[p], t = BOARD.types[type];
  return { pos: p, type, level: t.level, name: t.name, scene: t.scene || null };
}
/** The square a turn was rolled for: the type is the one stored in the turn record, so a chapter that opens between the roll and the landing cannot change it. */
export const squareOfTurn = (turn) => { const t = BOARD.types[turn.type]; return { pos: turn.to, type: turn.type, level: t.level, name: t.name, scene: t.scene || null }; };
/** Every square, for the board view. */
export const squares = (st = null) => { const ring = ringFor(st); return ring.map((_, i) => squareAt(i, st, ring)); };

/** Roll for the next turn: exactly 3 draws. Nothing moves yet. → {dice:[a,b], steps, from, to, lap, type, level, detail} */
export function rollTurn(st) {
  ensureStream(st, 'board');
  const a = int(st, 'board', 1, BOARD.sides), b = int(st, 'board', 1, BOARD.sides), detail = Math.floor(next(st, 'board') * 1000000);
  const from = st.board.pos, plan = rulesOf(st).v5 && st.board.laps === 0 ? BOARD.first[st.board.turn] : null;
  if (plan) {                                                     // rules ≥ 5: a scheduled turn of the first month (content/board.js `first`)
    const steps = plan.to - from;
    if (steps >= 2 && steps <= 2 * BOARD.sides) {
      const d1 = Math.min(BOARD.sides, Math.ceil(steps / 2)), sq = squareAt(plan.to, st), n = BOARD.types.errand.memos.length;
      const det = plan.memo == null ? detail : Math.min(999999 - ((999999 - plan.memo) % n), detail - (detail % n) + plan.memo);
      return { dice: [d1, steps - d1], steps, from, to: sq.pos, lap: false, type: sq.type, level: sq.level, detail: det, planned: true };
    }
  }
  const raw = from + a + b, sq = squareAt(raw, st);
  return { dice: [a, b], steps: a + b, from, to: sq.pos, lap: raw >= SIZE, type: sq.type, level: sq.level, detail };
}
/** Put the pawn on the square of the turn (idempotent). */
export function movePawn(st, turn) { if (!turn.moved) { st.board.pos = turn.to; if (turn.lap) st.board.laps += 1; turn.moved = true; } }

const pickBy = (arr, detail) => arr[detail % arr.length];
const amountBy = (r, detail) => r[0] + r[2] * Math.floor(detail / 1000000 * (Math.floor((r[1] - r[0]) / r[2]) + 1));
/** What a level-A square does, without doing it. → {type, text, amount (agorot, signed; 0 = no money), memo} */
export function shortEffect(st, type, detail) {
  const t = BOARD.types[type];
  if (!t || t.level !== 'A') throw new Error('board: not a short square — ' + type);
  if (type === 'errand') {
    const amt = perTurn(st, indexed(S(amountBy(t.amount, detail)), st.macro.cpiPpm)), memo = pickBy(t.memos, detail);
    if (!rulesOf(st).v5) return { type, amount: -amt, memo, text: `${memo}: ${fmt(amt)}` };
    // rules ≥ 5: a small spend never becomes a debt. A want is a choice (flow.js asks; `choice`), a need is paid from the account only.
    const cash = st.household.cash, want = t.wants.includes(detail % t.memos.length);
    if (want) return cash >= amt ? { type, amount: -amt, memo, choice: true, energy: t.energy, text: `${memo}: ${fmt(amt)}` }
      : { type, amount: 0, memo, text: `${memo} (${fmt(amt)}): בחשבון אין מספיק לזה כרגע, אז הפעם זה ירד מהפרק. שום חוב לא נרשם.` };
    if (cash >= amt) return { type, amount: -amt, memo, text: `${memo}: ${fmt(amt)}` };
    return cash > 0 ? { type, amount: -cash, memo, text: `${memo}: המחיר ${fmt(amt)}, ובחשבון היו רק ${fmt(cash)}. נמצא פתרון זול יותר ב־${fmt(cash)}. שום חוב לא נרשם.` }
      : { type, amount: 0, memo, text: `${memo} (${fmt(amt)}): אין כסף בחשבון, אז זה נדחה. שום חוב לא נרשם.` };
  }
  if (type === 'fam') { const f = fam.stateOf(st); return { type, amount: 0, memo: null, text: f ? `משק הבית: הילד עולה ${fmt(fam.famCost(st))} בחודש, ולוקח ${fam.famBlocks(st)} ${fam.famBlocks(st) === 1 ? 'בלוק' : 'בלוקים'} מהחודש. את התוכנית, הפוליסה והחיסכון רואים בכרטיס "משק הבית" בלוח.` : 'משק הבית: עוד אין מה להחליט.' }; }      // [ch9]
  if (type === 'rec') { const r = rc.stateOf(st), v = r ? rc.view(st) : null; return { type, amount: 0, memo: null, text: v ? `שנה קשה: ${v.phase === 'soon' ? 'ההאטה עוד לא התחילה, ויש חלון להתכונן' : v.phase === 'down' ? `חודש ${v.monthIn} מתוך ${v.len} של האטה` : 'ההאטה נגמרה'}. את המסגרת, הבקשות מבעלי הבית והעובד רואים בכרטיס "שנה קשה" בלוח.` : 'שנה קשה: עוד אין מה להחליט.' }; }      // [ch11]
  if (type === 'lic') { const r = li.stateOf(st); return { type, amount: 0, memo: null, text: r ? `רישיון בגרמניה: ${r.licence ? 'יש רישיון' : r.app ? (r.app.stage === 'failed' ? 'הביקורת לא עברה' : 'הבקשה אצל הרשות') : 'עוד לא הוגשה בקשה'}. את ההגשה, ההתאמה והמכירה רואים בכרטיס "רישיון בגרמניה" בלוח.` : 'רישיון בגרמניה: עוד אין מה להחליט.' }; }      // [ch12]
  if (type === 'lg') { const v = lgx.stateOf(st) ? lgx.view(st) : null; return { type, amount: 0, memo: null, text: v ? `להחזיר: ${v.ment.on ? 'חניכה פעילה (' + v.ment.m + ' חודשים)' : 'אין חניכה כרגע'}, ${v.daf.plan ? 'תוכנית חלוקה בקרן' : 'עוד אין תוכנית חלוקה'}, ${v.heirs ? 'תכנון ההמשכיות חתום' : 'תכנון ההמשכיות עוד לא נחתם'}. את הכול רואים ומחליטים בכרטיס "להחזיר" בלוח.` : 'להחזיר: הכרטיס יופיע בלוח כשהפרק האחרון ייפתח.' }; }      // [ch22]
  if (type === 'rm') { const v = rmx.stateOf(st) ? rmx.view(st) : null; return { type, amount: 0, memo: null, text: v ? `צוות רחוק: ${v.live ? 'הצוות פועל (' + v.n + ' אנשים)' : v.closed ? 'הצוות נסגר' : 'עוד אין צוות רחוק'}. הצוות לוקח ${v.blocks} ${v.blocks === 1 ? 'בלוק' : 'בלוקים'} בחודש, והשער ${(v.rate / 10000).toFixed(2)} ₪ ל־100 רופי. את הסוכנות, המסמך והחפיפה רואים בכרטיס "צוות רחוק" בלוח.` : 'צוות רחוק: עוד אין מה להחליט.' }; }      // [ch20]
  if (type === 'ql') { const v = qlx.stateOf(st) ? qlx.view(st) : null; return { type, amount: 0, memo: null, text: v ? `איכות: ${v.live ? 'הקו היפני פועל' : v.closed ? 'הקו היפני נסגר' : 'עוד אין קו יפני'}. המוניטין עומד על ${Math.round(v.rep / 100)} מתוך 100, והשער ${(v.rate / 10000).toFixed(3)} ₪ ל־100 ין. את החוזה, ההחזרות ובדיקת האיכות רואים בכרטיס "איכות" בלוח.` : 'איכות: עוד אין מה להחליט.' }; }      // [ch18]
  if (type === 'hd') { const v = hdx.stateOf(st) ? hdx.view(st) : null; return { type, amount: 0, memo: null, text: v ? `מרכז: ${v.live ? 'חברת האחזקות פועלת' : v.closed ? 'חברת האחזקות נסגרה' : 'עוד אין חברת אחזקות'}. מזומן הקבוצה בחו"ל: ${v.total > 0 ? Math.round(v.total / 100).toLocaleString('he-IL') + ' ₪' : 'אין'}. את הישויות, ההעברות וכרית הביטחון רואים בכרטיס "מרכז" בלוח.` : 'מרכז: עוד אין מה להחליט.' }; }      // [ch19]
  if (type === 'cy') { const v = cyx.stateOf(st) ? cyx.view(st) : null; return { type, amount: 0, memo: null, text: v ? `מחזור: ${v.live ? 'הקו באוסטרליה פועל' : v.closed ? 'הקו באוסטרליה נסגר' : 'עוד אין קו באוסטרליה'}${v.live ? '. מוכרים ' + Math.round((v.last ? v.last.sold : 0) / 100) + '% מהקיבולת בחודש האחרון' : ''}. את הקיבולת, המבנה, הקרן והמכירות העתידיות רואים בכרטיס "מחזור" בלוח.` : 'מחזור: עוד אין מה להחליט.' }; }      // [ch21]
  if (type === 'vo') { const v = vox.stateOf(st) ? vox.view(st) : null; return { type, amount: 0, memo: null, text: v ? `שוק תנודתי: ${v.live ? 'סניף בברזיל פתוח' : v.sold ? 'הסניף נמכר' : 'עוד אין סניף בברזיל'}. המחירים שם עלו החודש ב־${(v.infl / 100).toFixed(1)}%, והשער ${(v.rate / 1000000).toFixed(3)} ₪ לריאל. את המחירון, ההעברות הביתה וההפקדה רואים בכרטיס "שוק תנודתי" בלוח.` : 'שוק תנודתי: עוד אין מה להחליט.' }; }      // [ch17]
  if (type === 'sc') { const v = scx.stateOf(st) ? scx.view(st) : null; return { type, amount: 0, memo: null, text: v ? `שוק גדול: ${v.live ? 'פעילות בארה"ב בשלב ' + v.lv + ' מתוך 3' : v.sold ? 'הפעילות נמכרה' : 'עוד אין פעילות בארה"ב'}. השער ${(v.rate / 1000000).toFixed(2)} ₪ לדולר. את השלבים, ההלוואה, המשקיע, המפיץ והדרישות רואים בכרטיס "שוק גדול" בלוח.` : 'שוק גדול: עוד אין מה להחליט.' }; }      // [ch15]
  if (type === 'cm') { const v = cmm.stateOf(st) ? cmm.view(st) : null; return { type, amount: 0, memo: null, text: v ? `נכס מסחרי: ${v.phaseText}. השכירות והשווי בדולרים קנדיים, והמשכנתה בשקלים: ${v.rateText}. את ההצעות, השוכרים והחוזים רואים בכרטיס "נכס מסחרי" בלוח.` : 'נכס מסחרי: עוד אין מה להחליט.' }; }      // [ch16]
  if (type === 'fr') { const v = frm.stateOf(st) ? frm.view(st) : null; return { type, amount: 0, memo: null, text: v ? `זיכיון: ${v.phaseText}. הדירהם צמוד לדולר וזז מול השקל: ${v.rateText}. את ההצעות, הסטנדרטים והמפעיל רואים בכרטיס "זיכיון" בלוח.` : 'זיכיון: עוד אין מה להחליט.' }; }      // [ch14]
  if (type === 'fx') { const v = fxm.stateOf(st) ? fxm.view(st) : null; return { type, amount: 0, memo: null, text: v ? `מטבע שלישי: הליש"ט עומדת על ${v.rateText} ₪, ${v.line && v.line.on ? 'הקו ללונדון פתוח' : 'הקו ללונדון עוד לא פתוח'}. את החשבוניות, ההגנות וספר המטבעות רואים בכרטיס "מטבע שלישי" בלוח.` : 'מטבע שלישי: עוד אין מה להחליט.' }; }      // [ch13]
  if (type === 'sup') { const o = sp.opened(st) ? sp.currentOffer(st) : null; return { type, amount: 0, memo: null, text: o ? `הספק מספרד: ${o.sup} מציע ${o.goods}. את הגדלים, התנאים והמספרים רואים בכרטיס "הספק" בלוח.` : 'הספק מספרד: אין הצעה על השולחן.' }; }      // [ch10]
  if (type === 'exp') { const o = xp.opened(st) ? xp.currentOffer(st) : null; return { type, amount: 0, memo: null, text: o ? `הלקוח מיוון: ${o.client} מבקש הצעה על ${o.goods}. את התנאים והמספרים רואים בכרטיס "הלקוח" בלוח.` : 'הלקוח מיוון: אין הצעה על השולחן.' }; }      // [ch8]
  if (type === 'hom') { const own = home.homeOf(st); return { type, amount: 0, memo: null, text: own ? 'הבית: הכול בבית. את ההחזר, המסלול והעלויות רואים בכרטיס "הבית" בלוח.' : 'הבית: יש דירות להסתכל עליהן. לראות אחת בכל חודש, ולהחליט עם המספרים: לקנות או להמשיך לשכור.' }; }      // [ch7]
  if (type === 'ptn') { const c = activePartnership(st); return { type, amount: 0, memo: null, text: c ? 'שולחן השותפים: השותף מחכה עם הדפים של הרבעון.' : 'שולחן השותפים: אין היום שותפות פעילה, והשולחן ריק.' }; }
  if (type === 'refund') { const amt = perTurn(st, indexed(S(amountBy(t.amount, detail)), st.macro.cpiPpm)), memo = pickBy(t.memos, detail); return { type, amount: amt, memo, text: `${memo}: ${fmt(amt)}` }; }
  if (type === 'news') {
    const m = st.macro, pc = (bp) => (bp / 100).toFixed(2).replace(/\.?0+$/, '') + '%';
    const mood = m.regime === 'boom' ? 'המשק בצמיחה' : m.regime === 'slow' ? 'המשק בהאטה' : 'המשק יציב';
    return { type, amount: 0, memo: null, text: `${mood}. ריבית הפריים ${pc(m.primeBp)}, עליית המחירים השנתית ${pc(m.inflBp)}, האבטלה ${pc(m.unempBp)}.` };
  }
  if (type === 'career') {                                         // schema 5: where the job stands — the request itself is a decision (game.js 'promo-ask')
    const q = st.world ? promoQuote(st) : { ok: false, reason: 'no-job', missing: [] };
    const text = q.ok ? `שיחה במקום העבודה: אפשר לבקש קידום ל${q.title}. מבקשים במסך "גלובוס", בכרטיס של ישראל.`
      : q.reason === 'no-job' ? 'עברת ליד מקום עבודה. אין לך כרגע עבודה שאפשר להתקדם בה.' : q.reason === 'top' ? 'שיחה במקום העבודה: הגעת לדרגה הגבוהה ביותר במסלול הזה.'
        : `שיחה במקום העבודה. לקידום ל${q.title} עוד חסר: ${q.missing.join('; ')}.`;
    return { type, amount: 0, memo: null, text };
  }
  return { type, amount: 0, memo: null, text: pickBy(t.texts, detail) };
}
/**
 * Apply a level-A square, once: `turn.applied` is set and the ledger key carries the turn id, so a second call changes
 * nothing and returns the stored result. → {type, text, amount, paid?, unpaid?}
 */
/* ---------------------------------------------------------------- rules ≥ 5: the small choice of a one-line square (BOARD.choices) */
const pcT = (bp) => (bp / 100).toFixed(2).replace(/\.?0+$/, '') + '%';
/** What a 1 % rise of prime would add to this life's monthly payments, and the rest of what the analysis tells (the `learn` of the news). */
export function newsLesson(st) {
  const linked = st.loans.filter((l) => l.balance > 0 && l.called == null && l.monthsLeft > 0);
  const now = linked.reduce((a, l) => a + l.payment, 0), up = linked.reduce((a, l) => a + annuity(l.balance, l.rateBp + 100, Math.max(1, l.monthsLeft)), 0);
  const out = [linked.length ? `אצלך: עלייה של אחוז אחד בפריים מעלה את ההחזרים מ־${fmt(now)} ל־${fmt(up)} בחודש (${fmt(up - now)} יותר).` : 'אין לך הלוואה שצמודה לפריים, ולכן עלייה בריבית לא משנה לך היום את ההחזרים.'];
  out.push(st.macro.regime === 'slow' ? 'בהאטה קשה יותר למצוא עבודה ושוכרים, ונכסים נמכרים לאט יותר.' : st.macro.regime === 'boom' ? 'בצמיחה קל יותר למצוא עבודה, אבל המחירים עולים מהר יותר.' : 'במשק יציב אין הפתעות גדולות — וזה הזמן לבנות כרית ביטחון.');
  return out;
}
/** The two ways of a one-line square for this life, or null (older rules, or not one of these squares). → {a, b, title, lines} */
export function smallChoice(st, type, detail) {
  const CT = (BOARD.choices && BOARD.choices[type]) || (rulesOf(st).v6 && BOARD.chapterChoices && BOARD.chapterChoices[type]);
  if (!rulesOf(st).v5 || !CT) return null;
  if (type === 'ptn' && !activePartnership(st)) return null;
  if (type === 'exp' && !xp.opened(st)) return null;      // [ch8]
  if (type === 'sup' && !sp.opened(st)) return null;      // [ch10]
  if (type === 'rec' && !rc.stateOf(st)) return null;      // [ch11]
  if (type === 'lic' && !li.stateOf(st)) return null;      // [ch12]
  if (type === 'fx' && !fxm.stateOf(st)) return null;      // [ch13]
  if (type === 'fr' && !frm.stateOf(st)) return null;      // [ch14]
  if (type === 'sc' && !scx.stateOf(st)) return null;      // [ch15]
  if (type === 'cm' && !cmm.stateOf(st)) return null;      // [ch16]
  if (type === 'vo' && !vox.stateOf(st)) return null;      // [ch17]
  if (type === 'ql' && !qlx.stateOf(st)) return null;      // [ch18]
  if (type === 'hd' && !hdx.stateOf(st)) return null;      // [ch19]
  if (type === 'cy' && !cyx.stateOf(st)) return null;      // [ch21]
  if (type === 'rm' && !rmx.stateOf(st)) return null;      // [ch20]
  if (type === 'lg' && !lgx.stateOf(st)) return null;      // [ch22]
  if (type === 'fam' && !fam.stateOf(st)) return null;    // [ch9]
  if (type === 'hom' && (home.homeOf(st) || st.arrangement)) return null;      // [ch7] a square with two ways only while there is a viewing to go to
  const C = CT, base = shortEffect(st, type, detail), cash = st.household.cash, ix = (x) => indexed(S(x), st.macro.cpiPpm);
  const costA = C.a.cost ? ix(C.a.cost) : 0;
  if (costA > cash) return null;                                     // the first way cannot be paid from the account: not offered
  const earn = C.b.earn ? ix(amountBy(C.b.earn, detail)) : 0, e = (d) => (d > 0 ? `אנרגיה +${d}` : `אנרגיה −${-d}`);
  const say = { calm: [`${C.a.label}: ${e(C.a.energy)}, בלי כסף.`, `${C.b.label}: ${fmt(earn)} לחשבון, ${e(C.b.energy)}.`],
    refund: [`${C.a.label}: ${fmt(base.amount)} נכנסים לחשבון ונשארים בו.`, `${C.b.label}: הסכום נכנס ויוצא על משהו נחמד — ${e(C.b.energy)}, ובחשבון לא נשאר ממנו כלום.`],
    news: [`${C.a.label}: ${fmt(costA)} על הגיליון, ומבינים מה זה אומר לכסף שלך.`, `${C.b.label}: בחינם, רק המספרים.`],
    people: [`${C.a.label}: ${fmt(costA)}, ${e(C.a.energy)} — ושיחה של ממש.`, `${C.b.label}: בלי עלות. הפגישה קצרה.`],
    ptn: [`${C.a.label}: ${e(C.a.energy)}. שעה של שיחה על מה שהשותף רוצה לעשות עם הרווח — ובהחלטה המשותפת של הרבעון הוא ישמע מה שיש לך להגיד.`, `${C.b.label}: בלי עלות. ההחלטה של הרבעון תיפתח בלי שיחה מוקדמת, ואם תהיה מחלוקת היא תהיה מחלוקת.`],
    branchday: [`${C.a.label}: ${fmt(costA)}, ${e(C.a.energy)}. מי שמנהל שם יודע שהיית, וההחלטות של החודש הבא יהיו זהירות יותר.`, `${C.b.label}: בלי עלות. הסניף מנוהל כמו שהוא.`],      // [ch6]
    staffday: [`${C.a.label}: ${fmt(costA)}, ${e(C.a.energy)}. מי שעובד אצלך שם לב שישבת איתו.`, `${C.b.label}: בלי עלות, בלי שיחה.`],      // [ch5]
    hom: [`${C.a.label}: ${e(C.a.energy)}. ${st.world && st.world.home && st.world.home.viewM === st.month ? 'ראית דירה החודש, והיא כבר בלוח.' : 'דירה אחת, והמספרים שלה ייפתחו בכרטיס "הבית" בלוח.'}`, `${C.b.label}: בלי עלות. הדירה שבלוח נשארת כמו שהיא.`],      // [ch7]
    lic: [`${C.a.label}: ${e(C.a.energy)}. שעה עם הרשימה: אילו מסמכים כבר בפנים, מה ההתאמה לתקנים, וכמה עולה כל שלב.`, `${C.b.label}: בלי עלות. כל המספרים נשארים בכרטיס "רישיון בגרמניה".`],      // [ch12]
    rec: [`${C.a.label}: ${e(C.a.energy)}. שעה עם המספרים: כמה חודשי הוצאות יש בחשבון, מה הבנק מאפשר, ומה כבר סגור מול בעלי הבית.`, `${C.b.label}: בלי עלות. כל המספרים נשארים בכרטיס "שנה קשה".`],      // [ch11]
    lg: [`${C.a.label}: ${e(C.a.energy)}. חצי שעה עם המספרים: כמה הופרש לקרן, כמה מחולק בחודש, כמה חודשי חניכה נספרו ומה מחכה בהעברת העסק.`, `${C.b.label}: בלי עלות. כל המספרים נשארים בכרטיס "להחזיר".`],      // [ch22]
    rm: [`${C.a.label}: ${e(C.a.energy)}. חצי שעה עם המספרים: כמה יחידות נמכרו, כמה חזר לתיקון, כמה השכר עולה בשקלים ומה התהליך שכתוב כבר עושה.`, `${C.b.label}: בלי עלות. כל המספרים נשארים בכרטיס "צוות רחוק".`],      // [ch20]
    ql: [`${C.a.label}: ${e(C.a.energy)}. חצי שעה עם המספרים: כמה סחורה חזרה, איפה המוניטין עומד, ואם החוזה עם הספק עדיין עומד בהתחייבות.`, `${C.b.label}: בלי עלות. כל המספרים נשארים בכרטיס "איכות".`],      // [ch18]
    hd: [`${C.a.label}: ${e(C.a.energy)}. חצי שעה עם הדוחות של כל ישות: כמה מזומן יש בכל מטבע, מי מתחת לכרית, ומה תקוע.`, `${C.b.label}: בלי עלות. כל המספרים נשארים בכרטיס "מרכז".`],      // [ch19]
    cy: [`${C.a.label}: ${e(C.a.energy)}. חצי שעה עם הנתונים של השנים האחרונות: כמה ביקשו, כמה הקו הרוויח, ומה נשאר בקרן.`, `${C.b.label}: בלי עלות. כל המספרים נשארים בכרטיס "מחזור".`],      // [ch21]
    vo: [`${C.a.label}: ${e(C.a.energy)}. חצי שעה עם המספרים: כמה המחירים עלו, איפה המחירון עומד מול המדד, כמה כסף עומד בסניף וכמה מותר להעביר הביתה החודש.`, `${C.b.label}: בלי עלות. כל המספרים נשארים בכרטיס "שוק תנודתי".`],      // [ch17]
    sc: [`${C.a.label}: ${e(C.a.energy)}. חצי שעה עם המספרים: מה השלב הבא עולה, איך אפשר לשלם עליו, מה הבנק בודק ומה אומר המשקיע.`, `${C.b.label}: בלי עלות. כל המספרים נשארים בכרטיס "שוק גדול".`],      // [ch15]
    fr: [`${C.a.label}: ${e(C.a.energy)}. חצי שעה עם ההסכם והמספרים: מה משלמים לבעל המותג, מתי הביקורת הבאה, ומה השער של הדירהם.`, `${C.b.label}: בלי עלות. כל המספרים נשארים בכרטיס "זיכיון".`],      // [ch14]
    fx: [`${C.a.label}: ${e(C.a.energy)}. חצי שעה עם המספרים: איפה השער, כמה לירות עוד מגיעות וכמה יוצאות, ומה מהן נשאר בלי הגנה.`, `${C.b.label}: בלי עלות. כל המספרים נשארים בכרטיס "מטבע שלישי".`],      // [ch13]
    sup: [`${C.a.label}: ${e(C.a.energy)}. שיחה עם הספק ועם לקוח אחר שלו: ההיסטוריה שלו ברורה יותר — אם הוא עומד בזמנים, ואיך נראית הסחורה כשהיא מגיעה.`, `${C.b.label}: בלי עלות. ההצעה מחכה בכרטיס.`],      // [ch10]
    exp: [`${C.a.label}: ${e(C.a.energy)}. שיחה של חצי שעה, ובסופה ההיסטוריה של הלקוח ברורה יותר: מי הוא, ואיך הוא נוהג לשלם.`, `${C.b.label}: בלי עלות. ההצעה מחכה בכרטיס.`],      // [ch8]
    fam: [`${C.a.label}: ${e(C.a.energy)}. שעה עם המספרים: מה הילד עולה, מה נכנס, כמה חודשי הוצאות יש בחשבון, ומה כבר סגור בתוכנית.`, `${C.b.label}: בלי עלות. כל המספרים נשארים בכרטיס "משק הבית".`] }[type];      // [ch9]
  return { a: { ...C.a, cost: costA }, b: { ...C.b, earn }, title: BOARD.types[type].name + (base.memo ? ' — ' + base.memo : ''), lines: [base.text, ...say] };
}
/** rules ≥ 5: is the short square of this turn a CHOICE (a want that can be paid for, or a square with two ways)? → the effect, or null */
/** The scheduled turns of a life's first month (BOARD.first) keep their one-line squares: the street meeting of turn 1 is a
 *  moment while the first application is decided, not a choice — the first turns stay short. The turn is marked `plain`. */
export const inFirstTurns = (st) => st.board.laps === 0 && st.board.turn < BOARD.first.length;      // the scheduled turns of the first month (the tutorial of the board): never skipped
const firstPlain = (st) => !!rulesOf(st).v5 && st.board.laps === 0 && st.board.turn < BOARD.first.length;
const twoWay = (st, turn) => !turn.plain && smallChoice(st, turn.type, turn.detail);
export const shortChoice = (st, turn) => { const t = BOARD.types[turn.type]; if (!t || t.level !== 'A') return null; if (firstPlain(st)) turn.plain = true; const sc = twoWay(st, turn); if (sc) return { ...shortEffect(st, turn.type, turn.detail), choice: true, two: sc }; const e = shortEffect(st, turn.type, turn.detail); return e.choice ? e : null; };
/** What giving up a want leaves in the turn record (nothing is paid, nothing changes); for a square with two ways, its second way. */
export const skipShort = (st, turn, turnId = turn.id) => { if (twoWay(st, turn)) return applyShort(st, turnId, turn, 'b'); const e = shortEffect(st, turn.type, turn.detail); return { type: e.type, text: `${e.memo}: הפעם לא. לא שולם כלום.`, amount: 0, skipped: true }; };
const energyBy = (st, d) => { if (!d || !st.time || !Number.isInteger(st.time.energy)) return 0; const was = st.time.energy; st.time.energy = Math.max(0, Math.min(ECON.time.energyMax, was + d)); return st.time.energy - was; };
/** Apply one way of a square with two ways (once — the caller keeps turn.applied). */
function applyTwo(st, key, turn, way, turnId) {
  const sc = smallChoice(st, turn.type, turn.detail), o = sc[way], base = shortEffect(st, turn.type, turn.detail), parts = [o.label], res = { type: turn.type, amount: 0, way };
  if (turn.type === 'refund') { post(st, key, 'board', base.memo, [['A:cash', base.amount], ['I:other', -base.amount]]); st.household.cash += base.amount; res.amount = base.amount;
    if (o.spendAll) { pay(st, key + ':treat', 'board', 'פינוק מהכסף שחזר', 'X:errand', base.amount); res.amount = 0; parts.push(`${fmt(base.amount)} נכנסו ויצאו`); } else parts.push(`${fmt(base.amount)} לחשבון`); }
  if (o.cost) { pay(st, key, 'board', o.label, 'X:errand', o.cost); res.amount = -o.cost; parts.push(fmt(o.cost)); }
  if (o.earn) { post(st, key, 'board', o.label, [['A:cash', o.earn], ['I:other', -o.earn]]); st.household.cash += o.earn; res.amount = o.earn; parts.push(`+${fmt(o.earn)}`); }
  const d = energyBy(st, o.energy); if (d) { res.energy = d; parts.push(`אנרגיה ${d > 0 ? '+' : '−'}${Math.abs(d)}`); }
  if (o.learn) { res.lesson = newsLesson(st); parts.push(...res.lesson); }
  if (o.view) { const r = home.viewing(st); parts.push(r.ok && !r.repeat ? 'דירה חדשה בלוח' : 'הדירה שבלוח'); }      // [ch7]
  if (o.plan) { const f = fam.stateOf(st), v = fam.view(st); if (f) { f.plan = st.month; parts.push(`הילד עולה ${fmt(v.cost)} בחודש, קצבת הילדים ${fmt(v.allowance)}, בחשבון ${v.cushionM} חודשי הוצאות · ${v.parts.doc ? 'מסמך ההסדרים חתום' : 'מסמך ההסדרים עוד לא נחתם'} · ${v.parts.funded ? 'החיסכון לילד מתמלא' : 'החיסכון לילד לא הופקד החודש'}`); } }      // [ch9]
  if (o.lgbook) { const v = lgx.view(st); parts.push(`בקרן ${fmt(v.daf.bal)} · ${v.daf.plan ? 'חלוקה ' + fmt(v.daf.plan.amt) + ' בחודש' : 'בלי תוכנית חלוקה'} · חניכה ${v.ment.m} חודשים · ${v.heirs ? 'תכנון ההמשכיות חתום' : 'בלי תכנון המשכיות'}`); }      // [ch22]
  if (o.rmbook) { const v = rmx.view(st); parts.push(`${v.live ? 'צוות פועל' : v.closed ? 'הצוות נסגר' : 'עוד אין צוות'} · ${v.n} אנשים · ${v.last ? 'נמכרו ' + Math.floor(v.last.sold / 100) + ' יחידות, עבודה חוזרת ' + (v.last.err / 100).toFixed(1) + '%' : 'עוד אין חודש מלא'} · ${v.blocks} בלוקים בחודש`); }      // [ch20]
  if (o.qlbook) { const v = qlx.view(st); parts.push(`${v.live ? 'קו יפני פועל' : v.closed ? 'הקו נסגר' : 'עוד אין קו'} · מוניטין ${Math.round(v.rep / 100)} מתוך 100 · ${v.src === 'lt' ? 'ספק בחוזה ארוך' : 'ספקים זולים'}${v.last ? ' · החזרות בחודש האחרון ' + (v.last.d / 100).toFixed(1) + '%' : ''}`); }      // [ch18]
  if (o.hdbook) { const v = hdx.view(st); parts.push(`${v.live ? 'חברת אחזקות פועלת' : v.closed ? 'החברה נסגרה' : 'עוד אין חברה'}${v.live ? ' · ' + v.ents.filter((x) => x.open).map((x) => x.name + (x.below ? ' (מתחת לכרית)' : '')).join(', ') : ''}${v.limit !== 'normal' ? ' · כסף תקוע בברזיל' : ''}${v.frozen ? ' · העברות מוקפאות' : ''}`); }      // [ch19]
  if (o.cybook) { const v = cyx.view(st); parts.push(`${v.live ? 'הקו פועל' : v.closed ? 'הקו נסגר' : 'עוד אין קו'}${v.live ? ' · ' + v.past.slice(-6).map((x) => Math.round(x.d / 100) + '%').join(' ') : ''}${v.live && v.fund.ok ? ' · בקרן יש כרית' : ''}`); }      // [ch21]
  if (o.vobook) { const v = vox.view(st); parts.push(`${v.live ? 'סניף פתוח' : 'עוד אין סניף'} · מחירים: +${(v.infl / 100).toFixed(1)}% החודש · השער ${(v.rate / 1000000).toFixed(3)} ₪ לריאל · ${v.limit.state === 'freeze' ? 'העברות מוקפאות' : v.limit.state === 'tight' ? 'תקרה מצומצמת' : 'התקרה רגילה'}`); }      // [ch17]
  if (o.scbook) { const v = scx.view(st); parts.push(`${v.live ? 'שלב ' + v.lv + ' מתוך 3' : 'עוד אין פעילות'} · השער ${(v.rate / 1000000).toFixed(2)} ₪ לדולר${v.loan ? ' · הלוואה: ' + (v.loan.br > 0 ? 'אזהרה מהבנק' : 'התנאים נשמרים') : ''}${v.inv ? ' · יש משקיע' : ''}`); }      // [ch15]
  if (o.cmbook) { const v = cmm.view(st); parts.push(`הדולר הקנדי ${v.rateText} · ${v.phaseText}${v.prop ? ` · ${v.prop.tenants.length} שוכרים · שיעור היוון ${(v.prop.capBp / 100).toFixed(2)}%` : ''}`); }      // [ch16]
  if (o.frbook) { const v = frm.view(st); parts.push(`הדירהם ${v.rateText} · ${v.phaseText}${v.unit ? ` · חודש ${v.unit.k} מתוך ${v.unit.term}` : ''}${v.oper ? ` · מפעיל: חודש ${v.oper.k}` : ''}`); }      // [ch14]
  if (o.book) { const v = fxm.view(st); parts.push(`הליש"ט ${v.rateText} ₪ · חשיפה פתוחה ${Math.round(v.exposure.bp / 100)}% מחשבונית${v.exposure.limit != null ? ' · מגבלה ' + Math.round(v.exposure.limit / 100) + '%' : ' · בלי מגבלה'}`); }      // [ch13]
  if (o.runway) { const v = rc.view(st), U = Math.max(1, unitOfBoard(st)); parts.push(`בחשבון ${Math.floor((st.household.cash - st.overdraft.balance) * 10 / U) / 10} חודשי הוצאות · ${v.line ? 'יש מסגרת מחויבת' : 'אין מסגרת מחויבת'} · ${v.deferred.length ? 'יש דחייה שמחזירים' : 'אין דחיות'}`); }      // [ch11]
  if (o.checklist) { const v = li.view(st); parts.push(`${v.licence ? 'יש רישיון' : v.app ? 'הבקשה אצל הרשות' : 'אין בקשה'} · ${({ none: 'ההתאמה עוד לא נעשתה', basic: 'התאמה בסיסית', full: 'התאמה מלאה' })[v.fit]} · ${v.cert.valid ? 'יש תעודת מוצר' : 'אין תעודת מוצר'} · ${v.sell.on ? 'מוכרים בגרמניה' : 'לא מוכרים בגרמניה'}`); }      // [ch12]
  if (o.ask) { const r = sp.check(st); parts.push(r.repeat ? 'ההפניות על הספק כבר אצלך' : 'שיחה עם הספק ובקשת הפניות: ההיסטוריה שלו מופיעה בכרטיס'); }      // [ch10]
  if (o.check) { const r = xp.check(st); parts.push(r.repeat ? 'ההפניות על הלקוח כבר אצלך' : 'שיחה עם הלקוח ובקשת הפניות: ההיסטוריה שלו מופיעה בכרטיס'); }      // [ch8]
  if (o.sync) { const c = activePartnership(st); if (c) { c.pt.synced = st.month; parts.push('שיחה על המספרים עם השותף: בהחלטה של הרבעון הוא יקשיב'); } }
  res.text = (turn.type === 'news' ? base.text + ' · ' : '') + parts.join(' · ');
  if (turn.type === 'people') signal(st, 'board:' + turnId, 'board.people', { turn: turnId });      // the meeting happened either way (the story reads it)
  if (turn.type === 'branchday') onBranchChoice(st, way);                                                    // [ch6] the manager of the branch (sim/branch.js)
  if (turn.type === 'staffday') onBoardChoice(st, way);                                                      // [ch5] the team feels it (sim/staff.js)
  if (res.amount) note(st, 'board-' + turn.type, res.amount);
  return res;
}
export function applyShort(st, turnId, turn, way = 'a') {
  if (turn.applied) return turn.applied;
  if (twoWay(st, turn)) { const key = 'm' + st.month + ':board:' + turnId; turn.applied = applyTwo(st, key, turn, way === 'b' ? 'b' : 'a', turnId); return turn.applied; }
  const e = shortEffect(st, turn.type, turn.detail), key = 'm' + st.month + ':board:' + turnId, res = { type: e.type, text: e.text, amount: e.amount };
  if (e.amount < 0) { const r = pay(st, key, 'board', e.memo, BOARD.types[turn.type].account, -e.amount); res.unpaid = r.unpaid; }
  if (e.choice && e.energy && st.time && Number.isInteger(st.time.energy)) {      // rules ≥ 5: a want that was paid for is also a rest
    const was = st.time.energy; st.time.energy = Math.min(ECON.time.energyMax, was + e.energy);
    if (st.time.energy > was) { res.energy = st.time.energy - was; res.text += ` · אנרגיה +${res.energy}`; }
  }
  else if (e.amount > 0) { post(st, key, 'board', e.memo, [['A:cash', e.amount], [BOARD.types[turn.type].account, -e.amount]]); st.household.cash += e.amount; }
  if (turn.type === 'people') signal(st, 'board:' + turnId, 'board.people', { turn: turnId });
  if (e.amount) note(st, 'board-' + turn.type, e.amount);
  turn.applied = res;
  return res;
}
