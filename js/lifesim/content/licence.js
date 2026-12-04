// מסלול חיים — the Hebrew words of chapter 12, "רישיון" (sim/licence.js). DATA + small pure text builders; no state.
// Nothing here is advice and nothing promises a result: every number is a number of the game, and a sheet says what it is. A sheet reaches the screen as written (impersonal wording, G11).
// The tone about rules: a rule is how it usually goes in a country, written as a game assumption; skipping a step is told as a risk with a number, never as a sin; doing it carefully is told as a cost with a number, never as the right way.
import { fmt } from '../money.js';

const pc = (bp) => (bp / 100).toFixed(bp % 100 ? 1 : 0).replace(/\.0$/, '') + '%';
const mon = (n) => (n === 1 ? 'חודש' : n === 2 ? 'חודשיים' : n + ' חודשים');

export const FIT_NAME = Object.freeze({ none: 'עוד לא הותאם', basic: 'התאמה בסיסית', full: 'התאמה מלאה' });
export const STAGE_TEXT = Object.freeze({
  none: 'עוד לא הוגשה בקשה לרישיון. עד אז מוכרים בגרמניה בלי רישיון, או לא מוכרים.',
  wait: 'הבקשה אצל הרשות. מחכים לביקורת בסוף ההמתנה.',
  failed: 'הביקורת לא עברה. אפשר לבקש ביקורת חוזרת, או לסגור את הבקשה.',
  granted: 'יש רישיון. ביקורת שנתית אחת בשנה.',
});

/** The sheet of the application. q = sim/licence.js applyQuote(). */
export function applyLines(q) {
  const L = [];
  L.push(`בקשה לרישיון למכור בגרמניה: אגרה ${fmt(q.fee)}. בתוכה המסמכים: תיעוד של העסק, מספר מע"מ גרמני ותיק של בטיחות המוצר.`);
  L.push(`הרשות עונה אחרי ${mon(q.wait)}, וכשההמתנה נגמרת בא מבקר. התאמה לתקנים צריכה להיות מוכנה עד אז (כרטיס נפרד, בתשלום חד־פעמי).`);
  L.push(q.cons ? `יועץ מקומי: ${fmt(q.consFee)}. ההמתנה קצרה בחודש, ובביקורת הסיכוי לעבור גבוה יותר, כי הוא יודע מה המבקר בודק. הסיכוי עדיין לא מלא.` : `בלי יועץ: ההמתנה ${mon(q.wait)}, והמסמכים באחריות שלך.`);
  L.push('מי שמושך את הבקשה בחזרה לא מקבל את האגרה בחזרה. הסכומים והזמנים הם הנחת סימולציה, לא החוק של גרמניה.');
  return L;
}
export const WITHDRAW_SHEET = (a) => [`משיכת הבקשה: האגרה${a.cons ? ' ושכר היועץ' : ''} לא חוזרות.`, 'אפשר להגיש מחדש בכל רגע, באגרה חדשה ובהמתנה חדשה.'];
/** The sheet of the fit-out (to the standards). q = fitQuote(). */
export function fitLines(q) {
  const L = [];
  if (q.level === 'basic') { L.push(`התאמה בסיסית לתקנים: ${fmt(q.cost)}, חד־פעמי. עומדת במינימום שהמבקר בודק.`); L.push(`בביקורת הסיכוי לעבור בינוני, ובביקורת השנתית אפשר שימצאו ליקוי. בזמן המכירה יש סיכוי קטן לבדיקה בלי הודעה.`); }
  else { L.push(q.from === 'basic' ? `השלמה להתאמה מלאה: ${fmt(q.cost)}, הפרש על מה שכבר שולם.` : `התאמה מלאה לתקנים: ${fmt(q.cost)}, חד־פעמי.`); L.push('בביקורת הסיכוי לעבור גבוה, ובשנים הבאות אין ליקויים לתקן. זה עולה יותר ביום הראשון.'); }
  L.push('ההתאמה היא הוצאה ולא נכס: אפשר למכור בגרמניה בלעדיה, והסיכון בכל חודש כתוב בכרטיס.');
  return L;
}
export const REINSPECT_SHEET = (q) => [`ביקורת חוזרת: ${fmt(q.fee)}, והמבקר חוזר בעוד ${mon(q.wait)}.`, 'אם ההתאמה השתפרה מאז, הסיכוי משתנה איתה. כל ביקורת נקבעת מראש ולא "מתגלגלת" מחדש בטעינה.'];
/** The product certificate for the EU. q = certQuote(). */
export function certLines(q) {
  return [`תעודת מוצר לאיחוד האירופי: ${fmt(q.fee)}, תקפה ${mon(q.months)}.`,
    `בלי תעודה, משלוח של הזמנה ללקוח באירופה עלול להיעצר בגבול: סיכוי של ${pc(q.holdBp)} לכל הזמנה, ועלות החזקה של ${pc(q.holdFeeBp)} משווי הסחורה והמשלוח. עם תעודה אין עצירה כזאת.`,
    'אם אין הזמנות לאירופה, התעודה לא חוסכת כלום. הסכום הוא הנחת סימולציה.'];
}
/** Selling in Germany. q = startQuote(). */
export function startLines(q) {
  const L = [];
  L.push(`מכירה בגרמניה: מכירות של כ־${fmt(q.sales)} בחודש, אחרי מע"מ. מע"מ בגרמניה הוא חלק מהמחיר שעובר ישר לרשות המסים, לא הכנסה של העסק.`);
  L.push(`בכל חודש: עלות הסחורה ${fmt(q.cogs)}, הנהלת חשבונות והגשת מע"מ ${fmt(q.book)}, ומס על הרווח כמו בחנות.${q.reg ? ` פעם אחת, רישום מע"מ: ${fmt(q.reg)}.` : ''}`);
  L.push(q.licensed ? 'יש רישיון, ולכן המכירה חוקית. ' + (q.fit === 'full' ? 'ההתאמה מלאה, ואין סיכון לבדיקה מתוך הכרטיס.' : `ההתאמה לא מלאה: כל חודש סיכוי של ${pc(q.riskBp)} לבדיקה שמוצאת חוסר, וקנס של ${fmt(q.fine)}.`)
    : `אין עדיין רישיון. כל חודש של מכירה יש סיכוי של ${pc(q.riskBp)} לבדיקה: קנס של ${fmt(q.fine)} והפסקה של ${mon(q.stop)} בלי מכירות.`);
  L.push('אפשר להפסיק את המכירה בכל חודש. מה שנכנס ויצא נרשם בחשבון, וקנס נכנס לחשבון שלא שולם אם אין ממה לשלם.');
  return L;
}
export const FIX_TEXT = (m) => `קנס מלווה בדרישה לתקן: עד ${mon(m)} להגיע להתאמה מלאה ורישיון בתוקף. אם לא, הרישיון מושעה.`;
export const PHASE_NAME = Object.freeze({ none: 'לפני בקשה', wait: 'בהמתנה לביקורת', failed: 'הביקורת לא עברה', granted: 'יש רישיון' });
