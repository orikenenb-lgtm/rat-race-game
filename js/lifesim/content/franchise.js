// מסלול חיים — the Hebrew words of chapter 14, "זיכיון" (sim/franchise.js). DATA + small pure text builders; no state.
// Nothing here is advice and nothing promises a result: a sheet says what an agreement costs, what it asks and what it does not protect, and the player decides. The brand owner, the operator and the supplier are ordinary companies:
// no real brand and no word about a country's people. A sheet reaches the screen as written (impersonal wording, G11). Every number is a game assumption (הנחת סימולציה).
import { fmt } from '../money.js';

/** Dirhams as text: AED 1,234 (the amount is in fils). */
export const aed = (c) => 'AED ' + String(Math.round(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const rateText = (ppm) => (ppm / 1000000).toFixed(2) + ' ₪ לדירהם';
export const pc = (bp) => (bp / 100).toFixed(bp % 100 ? (bp % 10 ? 2 : 1) : 0).replace(/\.0+$/, '') + '%';
const mon = (n) => (n === 1 ? 'חודש' : n === 2 ? 'חודשיים' : `${n} חודשים`);

/** The concepts a brand owner can offer (generic: no brand, no place that exists). `up` = what is bought from the brand's own suppliers. */
export const CONCEPTS = Object.freeze([
  { name: 'בית קפה קטן', up: 'פולי קפה, מאפים ואריזות' }, { name: 'חנות מאפים', up: 'בצק קפוא, תערובות וקישוטים' }, { name: 'חנות לציוד ריצה', up: 'נעליים, בגדים ואביזרים' },
  { name: 'מכבסה מהירה', up: 'חומרי ניקוי ושקיות' }, { name: 'חנות לצעצועי עץ', up: 'צעצועים, משחקים ואריזות מתנה' },
]);
export const SIZE_NAME = Object.freeze({ a: 'יחידה קטנה', b: 'סניף מלא' });
export const TERR_NAME = Object.freeze({ prot: 'שטח מוגן', open: 'שטח פתוח' });
export const STD_NAME = Object.freeze({ full: 'לפי הסטנדרט המלא', lean: 'המינימום שנדרש' });
export const PHASE = Object.freeze({ none: 'עוד אין זיכיון', unit: 'יחידה תחת מותג של אחר', lic: 'הרעיון שלך אצל מפעיל', both: 'יחידה תחת מותג, והרעיון שלך אצל מפעיל' });
export const OP_HINT = Object.freeze(['הפניות טובות: משלם בזמן ועובד לפי הספר', 'הפניות סבירות: לפעמים מאחר, והערות קטנות בביקורות', 'הפניות מעורבות: חותך פינות במותג אחר ומאחר בתשלומים']);
export const AUD_WHY = Object.freeze({ clean: 'עבר ביקורת', fail: 'נכשל בביקורת' });

const sizeWord = (s) => (s === 'b' ? 'סניף מלא' : 'יחידה קטנה');
/** The sheet of buying a franchise. q = sim/franchise.js quote(). */
export function signLines(q) {
  const L = [];
  L.push(`${q.concept.name} תחת מותג של אחר, ${sizeWord(q.size)}: ${q.term} חודשים. דמי כניסה ${fmt(q.entry)}, התאמת החנות לסטנדרט ${fmt(q.fitout)}, ועמלת המרה לדירהם ${fmt(q.fee)}. הכול לא חוזר.`);
  L.push(`כל חודש: תמלוגים ${pc(q.royBp)} מהמחזור ומס שיווק ${pc(q.levyBp)} מהמחזור לבעל המותג. הסחורה (${q.concept.up}) נקנית רק מהספקים שלו, בדולרים: בדירהם המחיר קבוע, כי הדירהם צמוד לדולר.`);
  L.push(`המחזור המשוער כשהיחידה בשלה: ${fmt(q.T)} בחודש, אחרי שלושה חודשי הרצה של ${pc(q.ramp[0])}, ${pc(q.ramp[1])} ו־${pc(q.ramp[2])} ממנו. לא מובטח: ביקוש משתנה עם המשק.`);
  L.push(q.terr === 'prot' ? 'שטח מוגן: בעל המותג מתחייב לא לפתוח יחידה אחרת בקרבת היחידה לאורך כל התקופה. זה מתומחר בדמי הכניסה.' : 'שטח פתוח: ההסכם לא אוסר על בעל המותג לפתוח יחידה אחרת קרוב, ובחלק מהמקרים זה קורה וגוזל חלק מהמחזור. דמי הכניסה נמוכים יותר.');
  L.push(`ביקורת סטנדרטים כל ${q.every} חודשים. נכשלים: קנס של ${fmt(q.fine)}. נכשלים פעמיים ברצף: ההסכם מסתיים. בסטנדרט המלא העלות החודשית גבוהה יותר והסיכון נמוך יותר.`);
  L.push(`לקראת סוף התקופה בעל המותג מציע חידוש, בדרך כלל בתמלוגים גבוהים יותר ובדמי חידוש. בלי תשובה ההסכם נגמר. יציאה באמצע עולה ${fmt(q.penalty)}.`);
  if (q.fin) L.push(`מימון מבעל המותג: ${fmt(q.down)} עכשיו ו־${q.inst.n} תשלומים של ${fmt(q.inst.pay)}, בסך הכול ${fmt(q.inst.total)} על מה שנשאר. זה לא הלוואה מהבנק, והתשלומים מגיעים גם אם היחידה נסגרת.`);
  else L.push(`משלמים עכשיו ${fmt(q.down)}.`);
  L.push(`המשק של היחידה בדירהם. הדירהם צמוד לדולר (3.67 דירהם לדולר) ולכן זז מול השקל כמו הדולר: היום ${rateText(q.rate)}. המרה עולה ${pc(q.spreadBp)}. כל המספרים הם הנחת סימולציה.`);
  return L;
}
export const stdLines = (q) => [q.mode === 'full' ? `לעבוד לפי הסטנדרט המלא: עלות של ${fmt(q.cost)} בחודש, והסיכוי להיכשל בביקורת הקרובה יורד.` : `לעבוד לפי המינימום שנדרש: חוסכים ${fmt(q.save)} בחודש, והסיכוי להיכשל בביקורת עולה.`, `הביקורת בודקת את ${q.window} החודשים האחרונים: מי שעובד שבועיים לפי הספר לפני הביקורת לא עובר אותה.`, 'אפשר לשנות בכל חודש. ההחלטה נרשמת, והביקורת לא מתחשבת במה שהיה לפני החצי שנה האחרונה.'];
export const renewLines = (q) => [`חידוש לעוד ${q.term} חודשים: דמי חידוש ${fmt(q.fee)}, ותמלוגים ${pc(q.royBp)} מהמחזור במקום ${pc(q.oldBp)}.`, 'אם לא מחדשים, ההסכם מסתיים בתאריך שנקבע, בלי קנס. מה שהושקע בהתאמת החנות נשאר אצל בעל המותג.', 'אפשר לחדש עד חודש לפני הסוף.'];
export const leaveLines = (q) => [`יציאה באמצע ההסכם: קנס ${fmt(q.penalty)}. דמי הכניסה וההתאמה לא חוזרים, ותשלומי מימון שנשארו עדיין לתשלום${q.owed > 0 ? ` (${fmt(q.owed)})` : ''}.`, 'היחידה נסגרת, ואין עוד תמלוגים. אי אפשר לפתוח אותה שוב בלי הסכם חדש.'];

/** The sheet of giving the concept to an operator abroad. q = sim/franchise.js licQuote(). */
export function licLines(q) {
  const L = [];
  L.push(`הרעיון של ${q.biz} אצל מפעיל בחו"ל, ${sizeWord(q.size)}: ${q.term} חודשים. דמי כניסה שמתקבלים ${fmt(q.entry)} (אחרי עמלת המרה ${fmt(q.fee)}), ותמלוגים של ${pc(q.royBp)} מהמחזור שלו, כל חודש.`);
  L.push(`עלויות של בעל המותג: הכנת הסכם והדרכה ${fmt(q.setup)} פעם אחת, ותמיכה של ${fmt(q.support)} בחודש. התמלוגים מוכרים אחרי ההוצאות האלה, ויש עליהם מס כמו על הרווח מהעסק.`);
  L.push(q.known ? `הפניות על המפעיל: ${OP_HINT[q.q]}.` : `על המפעיל לא ידוע כמעט כלום. בדיקת הפניות עולה ${fmt(q.chk)} ומראה איך הוא עבד עם אחרים.`);
  L.push(`הסיכון של בעל המותג: מפעיל שחותך פינות פוגע בשם, ותיקון תקרית עולה ${fmt(q.inc)}. ביקורת על המפעיל עולה ${fmt(q.aud)}, ומתקנת: חצי שנה עם פחות איחורים ותקריות.`);
  L.push(`אם מחליטים לסיים בלי סיבה, חלק מדמי הכניסה חוזר לפי מה שנשאר מהתקופה. סיום בגלל איחורים חוזרים או ממצא בביקורת לא מחזיר כלום.`);
  L.push('זכיינים לא תמיד משלמים בזמן. תמלוג שלא שולם נצבר, ואחרי שלושה חודשים ברצף ההסכם נגמר והחוב לא נגבה. כל המספרים הם הנחת סימולציה.');
  return L;
}
export const licCheckLines = (q) => [`בדיקת הפניות על המפעיל: ${fmt(q.chk)}. מקבלים תמונה של איך הוא עבד עם מותגים אחרים: לא ביטחון, אבל מידע.`];
export const licAuditLines = (q) => [`ביקורת על המפעיל: ${fmt(q.cost)}. אם נמצאים ליקויים, הוא משלם קנס של ${fmt(q.fine)}, ומתקן במשך ${q.fix} חודשים: פחות איחורים ותקריות.`, 'ביקורת אחת בחצי שנה. היא לא משנה את המפעיל, רק את מה שקורה בחודשים שאחריה.'];
export const licEndLines = (q) => [q.cause ? 'סיום בגלל איחורים חוזרים או ממצא בביקורת: דמי הכניסה לא חוזרים.' : `סיום בלי סיבה: ${fmt(q.refund)} מדמי הכניסה חוזרים למפעיל, לפי מה שנשאר מהתקופה.`, 'המפעיל מפסיק להשתמש בשם. תמלוגים שנצברו ולא שולמו לא נגבים.'];
