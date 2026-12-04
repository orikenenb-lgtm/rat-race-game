// מסלול חיים — the Hebrew words of chapter 20, "צוות רחוק" (sim/remote.js). DATA + small pure text builders; no state.
// Nothing here is advice and nothing promises a result: a sheet says what a step costs, what it protects and what it does not, and the player decides. No word about a country's people: the team are professionals, and what differs is the clock, the contract and the distance. A sheet reaches the screen as written (impersonal wording, G11).
// Every number is a game assumption (הנחת סימולציה).
import { fmt } from '../money.js';

export const pc = (bp) => (bp / 100).toFixed(bp % 100 ? (bp % 10 ? 2 : 1) : 0).replace(/\.0+$/, '') + '%';
export const inrText = (ppm) => (ppm / 10000).toFixed(2) + ' ₪ ל־100 רופי';
export const inr = (paise) => '₹' + String(Math.round(paise / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const mon = (n) => (n === 1 ? 'חודש' : n === 2 ? 'חודשיים' : `${n} חודשים`);
export const MODEL_NAME = Object.freeze({ ag: 'דרך סוכנות', di: 'העסקה ישירה' });
export const OV_NAME = Object.freeze({ narrow: 'חפיפה קצרה', wide: 'חפיפה רחבה' });
export const PHASE = Object.freeze({ none: 'עוד אין צוות רחוק', live: 'צוות רחוק', closed: 'הצוות הרחוק נסגר' });

/** The sheet of opening the desk. q = sim/remote.js openQuote(). */
export function openLines(q) {
  const ag = q.model === 'ag';
  return [
    ag ? `פתיחה דרך סוכנות: ראש צוות אחד מתחיל. הסוכנות מחייבת את השכר ועוד מרווח, דמי השמה ${fmt(q.fee)} על כל איש צוות, הודעה של חודש, וחוזה של שלושה חודשים לפחות. אין לך חובות של מעסיק, והסוכנות מחליפה ראש צוות שעוזב.` : `העסקה ישירה: ראש צוות אחד מתחיל. משלמים את השכר עצמו, ועוד עלויות מעסיק במקום ושירות שכר בכל חודש. גיוס עולה ${fmt(q.fee)} על כל איש צוות, ופיטורים דורשים הודעה של חודשיים. אם ראש הצוות עוזב, ההחלפה על הכתפיים שלך.`,
    `ההקמה עולה ${fmt(q.setup)} ושכר טרחה של עורך דין ${fmt(q.law)}. הכסף הזה לא חוזר. בנוסף ${mon(q.months)} של שכר מוחזקים ברופי כקרן בצד (${fmt(q.float)}, ועמלת המרה ${fmt(q.convFee)}); הם חוזרים בסוף לפי השער של אותו יום.`,
    'השכר משולם ברופי, ולכן העלות בשקלים זזה עם השער. העבודה נמכרת ללקוחות כאן ליחידות עבודה. כל חודש שבו מישהו מהצוות מתחיל צריך זמן הכשרה, וכל שיחה שצריך להיערך אליה לוקחת מהחודש שלך בלוקים.',
    'זו הנחת סימולציה, לא ייעוץ. החודשים הראשונים מרוויחים פחות ממה שהם עולים.',
  ];
}
/** Adding a member. q = hireQuote(). */
export function hireLines(q) {
  return [`איש צוות נוסף (${q.n} במקום ${q.n - 1}): ${q.model === 'ag' ? 'דמי השמה' : 'עלות גיוס'} ${fmt(q.fee)}, ועוד שכר של בערך ${fmt(q.wage)} בחודש. בחודש הראשון הוא עובד בערך ב־${pc(q.ramp[0])} מהקצב, בחודש השני ב־${pc(q.ramp[1])}, ומשם בקצב מלא.`,
    'יותר אנשים עושים יותר יחידות, ולוקחים יותר מהזמן שלך. אי אפשר לבטל אחרי החתימה בלי הודעה מראש.'];
}
/** Releasing a member. q = cutQuote(). */
export function cutLines(q) {
  return [`לשחרר איש צוות: ההודעה היא ${mon(q.months)}, והשכר שלו (בערך ${fmt(q.per)} בחודש) משולם עד סופה: ${fmt(q.owed)}. בזמן ההודעה הוא עושה רק חלק מהעבודה. ראש הצוות נשאר.`,
    'אחרי שחרור, גיוס מחדש עולה שוב דמי גיוס, והחודשים הראשונים של מי שמצטרף איטיים.'];
}
/** A handover document (1) or a full process (2). q = docQuote(). */
export function docLines(q) {
  const L = [q.lv === 1 ? `מסמך מסירה: הכול נכתב פעם אחת, מה כל לקוח מבקש, איך נראה מוצר גמור ומי מאשר. עולה ${fmt(q.cost)} פעם אחת.` : `תהליך מלא: בדיקות, רשימת תיוג ושלבי אישור. עולה ${fmt(q.cost)} פעם אחת, ודורש שהמסמך כבר כתוב.`,
    `ההשפעה מתחילה אחרי ${mon(q.lag)}: עבודה חוזרת יורדת בערך ב־${pc(q.cutBp)} מהרגיל (מצטבר), ${q.lv === 1 ? 'בלוק אחד פחות בחודש מהזמן שלך, ו' : ''}עזיבה של ראש הצוות מזיקה פחות.`];
  L.push('זה לא מבטל טעויות, לא מחליף ראש צוות טוב, והכסף לא חוזר. הנחת סימולציה.'); return L;
}
/** The overlap hours. q = ovQuote(). */
export function ovLines(q) {
  return [q.mode === 'wide' ? 'חפיפה רחבה: כמה שעות ביום שבהן שני הצדדים מחוברים. פחות אי־הבנות של מפרט, ובלוק אחד יותר בחודש מהזמן שלך.' : 'חפיפה קצרה: שעה או שעתיים ביום, ושאר ההודעות בכתב. בלוק אחד פחות מהזמן שלך, ולפעמים מפרט שמובן אחרת ועבודה שחוזרת.',
    `ההסדר החדש מתחיל מהחודש הבא. כל שינוי עולה ${fmt(q.fee)} על יום הסנכרון.`];
}
/** Closing the desk. q = closeQuote(). */
export function closeLines(q) {
  const L = ['לסגור את הצוות הרחוק: אין יותר עבודה ממנו, ומה שהוקם לא חוזר.', `הודעה מראש לכולם (${mon(q.months)}): ${fmt(q.sev)}.`];
  if (q.minM > 0) L.push(`חוזה הסוכנות עוד לא הגיע ל־3 חודשים: משלמים עוד ${mon(q.minM)}, ${fmt(q.minPay)}.`);
  L.push(`הכסף שהוחזק ברופי חוזר לפי השער של היום: ${fmt(q.back)} אחרי עמלה.`, 'אי אפשר לפתוח את הצוות מחדש.'); return L;
}
