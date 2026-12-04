// מסלול חיים — the Hebrew words of chapter 18, "איכות" (sim/quality.js). DATA + small pure text builders; no state.
// Nothing here is advice and nothing promises a result: a sheet says what a step costs, what it protects and what it does not, and the player decides. No real brand, no word about a country's people. A sheet reaches the screen as written (impersonal wording, G11).
// Every number is a game assumption (הנחת סימולציה).
import { fmt } from '../money.js';

export const pc = (bp) => (bp / 100).toFixed(bp % 100 ? (bp % 10 ? 2 : 1) : 0).replace(/\.0+$/, '') + '%';
export const yenText = (ppm) => (ppm / 10000).toFixed(3) + ' ₪ ל־100 ין';
export const yen = (sen) => '¥' + String(Math.round(sen / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const mon = (n) => (n === 1 ? 'חודש' : n === 2 ? 'חודשיים' : `${n} חודשים`);
export const SRC_NAME = Object.freeze({ spot: 'ספקים זולים לפי הזדמנות', lt: 'ספק יפני בחוזה ארוך' });
export const PHASE = Object.freeze({ none: 'עוד אין קו יפני', live: 'קו יפני', closed: 'הקו היפני נסגר' });

/** The sheet of opening the line. q = sim/quality.js openQuote(). */
export function openLines(q) {
  return [
    `קו סחורה מיפן: מכירות של בערך ${fmt(q.sales)} בחודש כשהמוניטין באמצע, אחרי שלושה חודשי הרצה. ההקמה עולה ${fmt(q.setup)} ושכר טרחה של עורך דין ${fmt(q.law)}. הכסף הזה לא חוזר.`,
    'הסחורה נקנית ביפן ומשולמת במטבע שלהם, הין, ולכן המחיר בשקלים זז עם השער. אפשר לקנות מספקים זולים לפי הזדמנות (מחיר נמוך, אבל חלק מהסחורה חוזר מלקוחות, ומדי פעם משלוח מתעכב), או לחתום עם ספק אחד על חוזה ארוך (מחיר גבוה יותר, פחות פגמים, ויש התחייבות לכמות).',
    'למוניטין של העסק יש ציון. הוא עולה לאט כשהסחורה טובה ויורד מהר כשהיא חוזרת, והוא משפיע על המחיר שאפשר לבקש ועל כמות הלקוחות. זו הנחת סימולציה, לא ייעוץ.',
  ];
}
/** A long-term contract (or its renewal). q = ltQuote(). */
export function ltLines(q) {
  const L = [`חוזה עם ספק יפני ל־${mon(q.term)}: מחיר גבוה ב־${pc(q.priceBp)} מהספקים הזולים, ופגמים שמגיעים ללקוחות בערך ${pc(q.defBp)} מהמכירות במקום הרבה יותר. הספק מחליף ${pc(q.credBp)} מהסחורה הפגומה, ואין משלוחים שמתעכבים.`];
  L.push(`התחייבות: לפחות ${pc(q.minBp)} מהכמות הרגילה בכל חודש. חודש שבו המכירות נמוכות מזה (עונה חלשה, או ירידה בביקוש) עולה ${pc(q.penBp)} מעלות החסר.`);
  if (q.renew) L.push(`חידוש: המחיר והתנאים נשארים, העלות היא שכר טרחה של ${fmt(q.law)}. ההפקדה נשארת אצל הספק.`);
  else L.push(`ערבות: ${mon(q.advM)} של ההתחייבות מוחזקים אצל הספק, במטבע שלו (${yen(q.sen)}, בערך ${fmt(q.adv)} לפי השער). הם חוזרים בסוף החוזה לפי השער של אותו יום, אחרי עמלת המרה, ושווים פחות או יותר ממה ששולם. עמלת המרה ${fmt(q.convFee)}, שכר טרחה ${fmt(q.law)}.`);
  L.push(`יציאה באמצע עולה ${pc(q.exitBp)} מההתחייבות על החודשים שנשארו. הציון של המוניטין לא משתנה בגלל החתימה: רק סחורה שמגיעה ללקוחות משנה אותו.`);
  return L;
}
/** Leaving the contract early. q = leaveQuote(). */
export function leaveLines(q) {
  return [`יציאה מהחוזה עם ${mon(q.left)} לפני סופו: קנס ${fmt(q.pen)} (${pc(q.exitBp)} מהחודשים שנשארו). הערבות חוזרת: ${fmt(q.back)} אחרי עמלה, לפי השער של היום (${yen(q.sen)}).`,
    'אחרי היציאה קונים מספקים זולים לפי הזדמנות. הציון של המוניטין נשאר כמו שהוא, ומשם הוא ינוע לפי הסחורה שתגיע.'];
}
/** The quality-control investment. q = invQuote(). */
export function invLines(q) {
  return [`בדיקת איכות בקליטת הסחורה: ${fmt(q.setup)} בהתחלה, ועוד ${fmt(q.year)} בכל שנה של השימוש. אחרי ${mon(q.lag)} רצופים, חלק גדול מהפגמים נתפס לפני שהסחורה מגיעה ללקוח, והפגמים שמגיעים ללקוחות יורדים בכ־${pc(q.cutBp)}.`,
    'ההשפעה לא מיידית. אם מפסיקים באמצע, ההשפעה נעלמת מיד והכסף לא חוזר. בחידוש אחרי הפסקה משלמים שוב את ההתחלה.',
    'זה לא מבטל פגמים, וזה לא מחליף ספק טוב. הנחת סימולציה.'];
}
export const invStopLines = () => ['להפסיק את בדיקת האיכות: היא נעצרת עכשיו, ההשפעה על הפגמים נעלמת מיד, והכסף ששולם לא חוזר. התחלה מחדש עולה שוב את התשלום הראשון ומתחילה ספירה חדשה של חודשים.'];
/** Closing the line. q = closeQuote(). */
export function closeLines(q) {
  const L = ['לסגור את הקו היפני: אין יותר הזמנות ומכירות מהקו. מה שהוקם לא חוזר.'];
  if (q.ct) L.push(`החוזה עם הספק מסתיים: קנס ${fmt(q.pen)}, והערבות חוזרת: ${fmt(q.back)} אחרי עמלה.`);
  L.push('אי אפשר לפתוח את הקו מחדש.');
  return L;
}
