// מסלול חיים — the Hebrew words of the third currency of chapter 13 (sim/fx.js). DATA + small pure text builders; no state.
// Nothing here is advice and nothing promises a result: a sheet says what a tool costs, what it fixes and what it does not, and the player decides. The client and the supplier are ordinary companies: no word about a country's people.
// A sheet reaches the screen as written (impersonal wording, G11). Every rate and fee is a number of the game (הנחת סימולציה).
import { fmt } from '../money.js';

/** Pounds as text: £1,234.50 (the amount is in pence). */
export const gbp = (c) => { const e = Math.floor(c / 100), r = c % 100; return '£' + String(e).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (r ? '.' + String(r).padStart(2, '0') : ''); };
export const rateText = (ppm) => (ppm / 1000000).toFixed(2) + ' ₪ לליש"ט';
const pc = (bp) => (bp / 100).toFixed(bp % 100 ? 1 : 0).replace(/\.0$/, '') + '%';
export const SIDE_NAME = Object.freeze({ sell: 'לירות שעוד יגיעו', buy: 'לירות שעוד צריך לשלם' });
export const PHASE = Object.freeze({ none: 'עוד אין קו ללונדון', on: 'הקו ללונדון פתוח', off: 'הקו ללונדון סגור, מה שנשלח עוד יגיע' });
export const LIMIT_NAME = (bp) => (bp == null ? 'בלי מגבלה' : `עד ${pc(bp)} מחשבונית אחת`);
export const NAME = Object.freeze({ a: 'קו קטן', b: 'קו גדול' });

/** The sheet of the line to London. q = sim/fx.js openQuote(). */
export function openLines(q) {
  const L = [];
  L.push(`${NAME[q.size]}: כל חודש חשבונית ללקוח בלונדון, כ־${fmt(q.V)} בשקלים בשער של היום (${gbp(q.gbp)}). הלקוח משלם בלירות, ${q.payM} חודשים אחרי שהחשבונית יוצאת.`);
  L.push(`עלות הסחורה ${q.uk ? `נקנית מספק בבריטניה ומשולמת בלירות ${q.ukPayM} חודשים אחרי החשבונית: כך חלק מהלירות שנכנסות מכסות לירות שיוצאות, והסחורה יקרה קצת יותר` : 'משולמת בשקלים מיד, כשהחשבונית יוצאת'}: כ־${fmt(q.cost)} לחשבונית.`);
  L.push(`עמלת פתיחה, חד־פעמית ולא חוזרת: ${fmt(q.fee)}.`);
  L.push('בין שהחשבונית יוצאת לבין שהיא משולמת השער זז, לשני הכיוונים. כל המרה בין לירות לשקלים עולה אחוז ועוד בכל כיוון.');
  L.push('כל המספרים הם הנחת סימולציה, לא הצעה של בנק או של חברה.');
  return L;
}
export const closeLines = () => ['סגירת הקו: לא יוצאות חשבוניות חדשות. מה שכבר נשלח ימשיך להגיע ולהיות משולם, ומה שקבעת עליו שער נשאר.', 'עמלת הפתיחה לא חוזרת, ופתיחה מחדש עולה עמלה חדשה.'];

/** The sheet of a forward on one invoice (sell) or one supplier bill (buy). q = hedgeQuote(...,'f'). */
export function hedgeLines(q) {
  const sell = q.side === 'sell', L = [];
  L.push(`קיבוע שער על ${gbp(q.gbp)} (${fmt(q.value)} בשער של היום ${rateText(q.rate)}): ${sell ? 'ה־' + gbp(q.gbp) + ' יוחלפו' : 'ה־' + gbp(q.gbp) + ' ייקנו'} באותו שער, ביום שהחשבונית ${sell ? 'משולמת' : 'נפרעת'} (בעוד ${q.left} ${q.left === 1 ? 'חודש' : 'חודשים'}).`);
  L.push(`עמלה, חד־פעמית ולא חוזרת: ${fmt(q.fee)} (${pc(q.bp)} מהסכום).`);
  L.push(sell ? 'אם הלירה נחלשת עד אז, מקבלים את ההפרש. אם היא מתחזקת, משלמים אותו: זו התחייבות, לא זכות.' : 'אם הלירה מתחזקת עד אז, מקבלים את ההפרש. אם היא נחלשת, משלמים אותו: זו התחייבות, לא זכות.');
  L.push('ההסדר קורה ביום התשלום, בין אם השער זז לטובתך ובין אם נגדך. אפשר לסגור מוקדם לפי ההפרש של אותו יום ועוד עמלה.');
  return L;
}
/** The sheet of a floor (sell) or a ceiling (buy): a right, not a duty, for a premium. q = hedgeQuote(...,'o'). */
export function optLines(q) {
  const sell = q.side === 'sell', L = [];
  L.push(`${sell ? 'רצפת שער' : 'תקרת שער'} על ${gbp(q.gbp)}: ${sell ? 'שער מינימום' : 'שער מקסימום'} של ${rateText(q.strike)}, בעוד ${q.left} ${q.left === 1 ? 'חודש' : 'חודשים'}.`);
  L.push(`פרמיה, חד־פעמית ולא חוזרת, גם אם לא משתמשים בזכות: ${fmt(q.fee)} (${pc(q.bp)} מהסכום).`);
  L.push(sell ? 'אם השער ביום התשלום נמוך מהרצפה, מקבלים את ההפרש. אם הוא גבוה ממנה, לא מקבלים כלום, והלירות מומרות בשער של אותו יום, כך שהרווח משינוי לטובה נשאר.' : 'אם השער ביום התשלום גבוה מהתקרה, מקבלים את ההפרש. אם הוא נמוך ממנה, לא מקבלים כלום, והלירות נקנות בשער של אותו יום, כך שהחיסכון משינוי לטובה נשאר.');
  L.push('הכי הרבה שאפשר להפסיד על הזכות עצמה הוא הפרמיה. היא לא נסגרת מוקדם.');
  return L;
}
export function unwindLines(q) {
  return [`סגירה מוקדמת של קיבוע השער על ${gbp(q.gbp)}: ההפרש של היום בין ${rateText(q.locked)} לבין ${rateText(q.rate)} ${q.diff >= 0 ? 'נכנס' : 'יוצא'} מהחשבון: ${fmt(Math.abs(q.diff))}.`, `עמלת סגירה: ${fmt(q.fee)}. עמלת הקיבוע ששולמה לא חוזרת.`, 'אחרי הסגירה החשבונית חשופה לשער שוב, ואפשר לקבע מחדש בעמלה חדשה.'];
}
/** The sheet of a conversion into or out of the pound account. q = convertQuote(). */
export function convertLines(q) {
  const L = [];
  if (q.dir === 'buy') { L.push(`קניית ${gbp(q.gbp)} לחשבון הלירות, בשער ${rateText(q.rate)}: ${fmt(q.base)} ועוד עמלת המרה ${fmt(q.fee)}, יחד ${fmt(q.total)}.`); L.push('הלירות נשארות בחשבון בשער שבו נקנו. ערכן בשקלים עולה ויורד עם השער, ומכירה מחדש עולה עמלה נוספת.'); }
  else { L.push(`המרת ${gbp(q.gbp)} משקלים: ${fmt(q.base)} בשער ${rateText(q.rate)}, פחות עמלת המרה ${fmt(q.fee)}. נכנסים לחשבון ${fmt(q.net)}.`); L.push('ההפרש בין השער שבו הלירות נקנו לבין השער של היום נרשם, לטובה או לרעה.'); }
  L.push('המרה לשם ובחזרה עולה את העמלה פעמיים: היא לא יכולה להרוויח.');
  return L;
}
export const KEEP_NAME = Object.freeze({ convert: 'להמיר לשקלים כשהכסף מגיע', keep: 'להשאיר את הלירות בחשבון' });
export const GOAL_LIMIT_TEXT = (bp) => `עד ${pc(bp)} מחשבונית אחת`;
