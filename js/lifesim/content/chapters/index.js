// מסלול חיים — the chapters of a life (brief v2 §20: "תכנן תשתית ל־20–25 פרקים. אל תשכפל אותו פרק עם מחירים גבוהים בלבד").
// DATA ONLY. A chapter is a STAGE OF PROGRESS: a set of counted goals on the four tracks, and what it adds to the game.
// It is not a country (several chapters play in the same country; `country` only says where its new opportunities open)
// and it is not an asset (nothing has to be owned to open a chapter, and what is owned stays whatever chapter is played).
//   status 'built'    the goals, the rules behind them and the balance tables exist (chapters 1–3)
//   status 'planned'  a plan only: a name, a place and the ONE new dependency the chapter is about. It has no goals, it can
//                     not be opened, and no screen may show it as available or as done (sim/chapters.js keeps it locked).
// Opening chapter n+1 needs ceil(80 %) of the counted goals of chapter n to hold on the same bills day (sim/goals.js
// goalsNeeded), with no unpaid bill and no running debt arrangement. `needBp` can differ per chapter; all use 8000.
import { CHAPTER1_GOALS, TRACKS } from './ch1.js';
import { CHAPTER2_GOALS } from './ch2.js';
import { CHAPTER3_GOALS } from './ch3.js';
import { CHAPTER4_GOALS } from './ch4.js';
import { CHAPTER5_GOALS } from './ch5.js';       // [ch5]
import { CHAPTER6_GOALS } from './ch6.js';       // [ch6]
import { CHAPTER7_GOALS } from './ch7.js';                       // [ch7]
import { CHAPTER8_GOALS } from './ch8.js';                       // [ch8]
import { CHAPTER9_GOALS } from './ch9.js';                       // [ch9]
import { CHAPTER10_GOALS } from './ch10.js';                     // [ch10]
import { CHAPTER11_GOALS } from './ch11.js';                     // [ch11]
import { CHAPTER12_GOALS } from './ch12.js';                     // [ch12]
import { CHAPTER13_GOALS } from './ch13.js';                     // [ch13]
import { CHAPTER14_GOALS } from './ch14.js';                     // [ch14]
import { CHAPTER15_GOALS } from './ch15.js';                     // [ch15]
import { CHAPTER16_GOALS } from './ch16.js';                     // [ch16]
import { CHAPTER17_GOALS } from './ch17.js';                     // [ch17]
import { CHAPTER18_GOALS } from './ch18.js';                     // [ch18]
import { CHAPTER19_GOALS } from './ch19.js';                     // [ch19]
import { CHAPTER21_GOALS } from './ch21.js';                     // [ch21]
import { CHAPTER20_GOALS } from './ch20.js';                     // [ch20]
import { CHAPTER22_GOALS } from './ch22.js';                     // [ch22]

export { TRACKS };
const planned = (n, name, country, adds, fromRules = null) => Object.freeze({ n, name, country, status: 'planned', needBp: 8000, goals: null, adds: Object.freeze([adds]), opens: Object.freeze([]), ...(fromRules ? { fromRules } : {}) });
// [ch5] chapter 5 is built (rules ≥ 6): its entry replaces the plan of the same number; nothing else of the table moves.
const CH5 = Object.freeze({ n: 5, name: 'עובדים', country: 'il', status: 'built', needBp: 8000, goals: CHAPTER5_GOALS, fromRules: 6, place: 'staffday',
  adds: Object.freeze(['גיוס ושכר: עובדים שאפשר לאבד, ומנהל שהעסק תלוי בו.', 'משכורת היא הבטחה עם תאריך.']), opens: Object.freeze([]) });
const withCh5 = (list) => list.map((c) => (c.n === 5 ? CH5 : c));
// [ch6] chapter 6 is built (rules ≥ 6): its entry replaces the plan of the same number.
const CH6 = Object.freeze({ n: 6, name: 'סניף שני', country: 'il', status: 'built', needBp: 8000, goals: CHAPTER6_GOALS, fromRules: 6, place: 'branchday',
  adds: Object.freeze(['מקום שני: מלאי שמתחלק, זמן נסיעה, ומי מחליט כשלא נמצאים.', 'מנהל שאפשר לסמוך עליו עולה כסף. מנהל שאי אפשר — עולה יותר.']), opens: Object.freeze([]) });
const withCh6 = (list) => list.map((c) => (c.n === 6 ? CH6 : c));
// RULES ≥ 6 — THE CAPITAL TEST AND THE CHAPTER'S WINDOW (balance pass 2; 03-ECONOMY "The capital test and the chapter's window"). From chapter 4 on, every chapter carries
// `cap6: {w, bp, idle}`, read by sim/chapters.js only for a life on rules ≥ 6 (chapters 4–22 exist only there, G1/G2):
//   w     the chapter's window, in months from its opening (about the 90th percentile of the time careful and greedy lives need
//         for the chapter's own goals): a chapter not completed by then closes as missed and the next one opens. Once its own goals
//         are reached, the capital test has CAP_GRACE (6) months more, then the chapter closes either way — a missed test costs
//         little time (0: no window and no grace — chapter 22, whose deadline is the age cap of the life)
//   bp    growth route: net worth grew by bp/10000 of the net worth the chapter opened with (never less than three months of
//         the household's own cost; family money received during the chapter does not count)
//   idle  allocation route: money in the account above twelve months of ordinary outgo is at most idle/10000 of net worth
// The test is a must of its own (it is not one of the six counted goals, so `needBp` keeps its meaning). It is what keeps a
// wealthy careful life honest: wealth makes the growth route harder (a share of a big number) and an idle pile fails the
// allocation route, while a small household passes the allocation route without trying (it has no idle money).
// The numbers are balance data, measured on tools/lifesim-chapters.mjs (cautious and greedy, 5 tracks × 30 seeds, 720 months).
const CAP6 = Object.freeze({
  4: [48, 10000, 500], 5: [96, 4000, 3500], 6: [60, 3000, 1500], 7: [72, 10000, 1000], 8: [36, 6000, 2000], 9: [30, 6000, 2000],
  10: [48, 10000, 4000], 11: [24, 3000, 3500], 12: [30, 4000, 5000], 13: [24, 4000, 5500], 14: [24, 4000, 5000], 15: [36, 2000, 4500],
  16: [60, 10000, 5000], 17: [72, 10000, 6500], 18: [60, 6000, 7000], 19: [54, 6000, 7500], 20: [48, 3000, 7000], 21: [60, 6000, 7500], 22: [0, 4000, 5000],
});
const withCap6 = (list) => list.map((c) => (CAP6[c.n] && c.status === 'built' ? Object.freeze({ ...c, cap6: Object.freeze({ w: CAP6[c.n][0], bp: CAP6[c.n][1], idle: CAP6[c.n][2] }) }) : c));
export const CHAPTERS = Object.freeze(withCap6(withCh6(withCh5([
  Object.freeze({ n: 1, name: 'השנה הראשונה', country: 'il', status: 'built', needBp: 8000, goals: CHAPTER1_GOALS,
    adds: Object.freeze(['פרנסה ראשונה, חשבון בנק, הוצאות חודשיות והחלטות על זמן.']), opens: Object.freeze([]) }),
  Object.freeze({ n: 2, name: 'אחריות', country: 'il', status: 'built', needBp: 8000, goals: CHAPTER2_GOALS,
    adds: Object.freeze(['מישהו תלוי בך: שוכר שמבקש תיקון, חברת ניהול שעולה כסף ועושה טעויות משלה, תפקיד עם אנשים תחתיו.', 'כרית ביטחון שגדלה עם כל נכס שנוסף.']), opens: Object.freeze([]) }),
  Object.freeze({ n: 3, name: 'מעבר לים', country: 'pt', status: 'built', needBp: 8000, goals: CHAPTER3_GOALS,
    adds: Object.freeze(['מדינה שנייה ומטבע שני: דירה באירו, שמנוהלת רק דרך סוכן מקומי, וכל תשלום מומר בשער של אותו יום.', 'מקור הכנסה אחד כבר לא מספיק.']),
    opens: Object.freeze(['flat_pt']) }),
  Object.freeze({ n: 4, name: 'שותף אמיתי', country: 'il', status: 'built', needBp: 8000, goals: CHAPTER4_GOALS, fromRules: 6, place: 'ptn',
    adds: Object.freeze(['הסכם שותפות: החלטות משותפות, חלוקת רווח, וסעיף יציאה שצריך לכבד.']), opens: Object.freeze([]) }),
  planned(5, 'עובדים', 'il', 'גיוס ושכר: עובדים שאפשר לאבד, ומנהל שהעסק תלוי בו.', 6),
  planned(6, 'סניף שני', 'il', 'מקום שני: מלאי שמתחלק, זמן נסיעה, ומי מחליט כשלא נמצאים.', 6),
  Object.freeze({ n: 7, name: 'בית', country: 'il', status: 'built', needBp: 10000, goals: CHAPTER7_GOALS, fromRules: 6, place: 'hom',      // [ch7]
    adds: Object.freeze(['בית למגורים: חוב ארוך וסיכון ריבית מול שכירות.']), opens: Object.freeze([]) }),
  Object.freeze({ n: 8, name: 'לקוח מעבר לים', country: 'gr', status: 'built', needBp: 8000, goals: CHAPTER8_GOALS, fromRules: 6, place: 'exp',      // [ch8]
    adds: Object.freeze(['מכירה לחו"ל: תנאי תשלום, אשראי ללקוח וחשיפה למטבע.']), opens: Object.freeze([]) }),
  Object.freeze({ n: 9, name: 'משפחה', country: 'il', status: 'built', needBp: 8000, goals: CHAPTER9_GOALS, fromRules: 6, place: 'fam',      // [ch9]
    adds: Object.freeze(['אנשים שתלויים בך: ביטוחים, זמן, והחלטות שכבר אינן רק שלך.']), opens: Object.freeze([]) }),
  Object.freeze({ n: 10, name: 'ספק רחוק', country: 'es', status: 'built', needBp: 8000, goals: CHAPTER10_GOALS, fromRules: 6, place: 'sup',      // [ch10]
    adds: Object.freeze(['שרשרת אספקה: מקדמות, עיכובי משלוח ומלאי ביטחון.']), opens: Object.freeze([]) }),
  Object.freeze({ n: 11, name: 'שנה קשה', country: 'il', status: 'built', needBp: 8000, goals: CHAPTER11_GOALS, fromRules: 6, place: 'rec',      // [ch11]
    adds: Object.freeze(['מיתון: קווי אשראי, פיטורים, ומשא ומתן מחדש על חוזים.']), opens: Object.freeze([]) }),
  Object.freeze({ n: 12, name: 'רישיון', country: 'de', status: 'built', needBp: 8000, goals: CHAPTER12_GOALS, fromRules: 6, place: 'lic',      // [ch12]
    adds: Object.freeze(['רגולציה: רישיונות, ביקורת ועלות העמידה בכללים.']), opens: Object.freeze([]) }),
  Object.freeze({ n: 13, name: 'מטבע שלישי', country: 'uk', status: 'built', needBp: 8000, goals: CHAPTER13_GOALS, fromRules: 6, place: 'fx',      // [ch13]
    adds: Object.freeze(['גידור מול חשיפה פתוחה: כמה עולה לקבע שער.']), opens: Object.freeze([]) }),
  Object.freeze({ n: 14, name: 'זיכיון', country: 'ae', status: 'built', needBp: 8000, goals: CHAPTER14_GOALS, fromRules: 6, place: 'fr',      // [ch14]
    adds: Object.freeze(['שם של מישהו אחר: דמי זיכיון, סטנדרטים ותלות בבעל המותג.']), opens: Object.freeze([]) }),
  Object.freeze({ n: 15, name: 'שוק גדול', country: 'us', status: 'built', needBp: 8000, goals: CHAPTER15_GOALS, fromRules: 6, place: 'sc',      // [ch15]
    adds: Object.freeze(['גודל: מימון צמיחה בחוב או בהון, מפיץ מקומי, סיכון משפטי ודולר.']), opens: Object.freeze([]) }),
  Object.freeze({ n: 16, name: 'נדל"ן מסחרי', country: 'ca', status: 'built', needBp: 8000, goals: CHAPTER16_GOALS, fromRules: 6, place: 'cm',      // [ch16]
    adds: Object.freeze(['שוכרים עסקיים: חוזים ארוכים ותלות בשוכר אחד גדול.']), opens: Object.freeze([]) }),
  Object.freeze({ n: 17, name: 'שוק תנודתי', country: 'br', status: 'built', needBp: 8000, goals: CHAPTER17_GOALS, fromRules: 6, place: 'vo',      // [ch17]
    adds: Object.freeze(['אינפלציה גבוהה ומגבלות על הוצאת כסף מהמדינה: מחירון שנשחק, הפקדה צמודה, ורווח נקוב מול רווח ריאלי.']), opens: Object.freeze([]) }),
  Object.freeze({ n: 18, name: 'איכות', country: 'jp', status: 'built', needBp: 8000, goals: CHAPTER18_GOALS, fromRules: 6, place: 'ql',      // [ch18]
    adds: Object.freeze(['יחסים ארוכים עם ספקים: איכות מול מחיר, החזרות ואחריות, ומוניטין שנבנה לאט.']), opens: Object.freeze([]) }),
  Object.freeze({ n: 19, name: 'מרכז', country: 'sg', status: 'built', needBp: 6600, goals: CHAPTER19_GOALS, fromRules: 6, place: 'hd',      // [ch19]
    adds: Object.freeze(['חברת אחזקות: מזומן בכמה מטבעות, העברות בין חברות מסיבה עסקית, כרית ביטחון בכל ישות, וכסף שתקוע בדרך.']), opens: Object.freeze([]) }),
  Object.freeze({ n: 20, name: 'צוות רחוק', country: 'in', status: 'built', needBp: 8000, goals: CHAPTER20_GOALS, fromRules: 6, place: 'rm',      // [ch20]
    adds: Object.freeze(['צוות באזור זמן אחר: האצלה בלי לראות, שכר ברופי, סוכנות או העסקה ישירה, והזמן שלך כמשאב.']), opens: Object.freeze([]) }),
  Object.freeze({ n: 21, name: 'מחזור', country: 'au', status: 'built', needBp: 6600, goals: CHAPTER21_GOALS, fromRules: 6, place: 'cy',      // [ch21]
    adds: Object.freeze(['ענף מחזורי: שנים טובות ושנים רעות שאי אפשר לתזמן, קיבולת, מבנה עלויות, קרן רזרבה ומכירה עתידית.']), opens: Object.freeze([]) }),
  Object.freeze({ n: 22, name: 'להחזיר', country: 'za', status: 'built', needBp: 8000, goals: CHAPTER22_GOALS, fromRules: 6, place: 'lg',      // [ch22]
    adds: Object.freeze(['ירושה ונתינה: חניכה, קרן לנתינה, תכנון להמשכיות והחלטה מי ממשיך את העסק. סוף הדרך של החיים האלה.']), opens: Object.freeze([]) }),
]))));
/** The counted goals of a chapter for a life on rules number `rules`: a goal that carries `rules: n` exists from rules n on
 *  (a life keeps the goals it started with until the player accepts the new rules). */
/** RULES ≥ 6 (pacing, 03-ECONOMY §Pacing): a goal may carry `r6: {...}` — what changes for a life on rules 6 (a shorter wait: `months`, `months5`, and the text that says it). Rules ≤ 5 never see it. */
const r6Cache = new WeakMap();
const forRules = (g, rules) => { if (rules < 6 || !g.r6) return g; let x = r6Cache.get(g); if (!x) { x = Object.freeze({ ...g, ...g.r6 }); r6Cache.set(g, x); } return x; };
export const goalsFor = (ch, rules) => (ch && ch.goals ? ch.goals.filter((g) => g.rules == null || rules >= g.rules).map((g) => forRules(g, rules)) : []);
/** A chapter that exists only from a rules number on (`fromRules`, 08-CHAPTERS-4-9 G2) is a plan for a life on older rules:
 *  the same entry with status 'planned' and no goals — so a rules-5 life that completes chapter 3 never opens chapter 4.
 *  Called without `rules` it returns the entry as written. */
const asPlanned = (c) => Object.freeze({ ...c, status: 'planned', goals: null, opens: Object.freeze([]) });
let table = CHAPTERS;
/** TEST SEAM: run `fn` with another chapter table (a fake chapter with `fromRules`) behind chapterOf / lastBuilt. The table is put back, whatever fn does. */
export const chapterTable = () => table;
export function withChapters(list, fn) { const was = table; table = list; try { return fn(); } finally { table = was; } }
export const chapterOf = (n, rules) => { const c = table.find((x) => x.n === n) || null; return c && c.fromRules != null && rules != null && rules < c.fromRules && c.status === 'built' ? asPlanned(c) : c; };
export const lastBuilt = (rules) => table.filter((c) => c.status === 'built' && !(c.fromRules != null && rules != null && rules < c.fromRules)).reduce((m, c) => Math.max(m, c.n), 1);
