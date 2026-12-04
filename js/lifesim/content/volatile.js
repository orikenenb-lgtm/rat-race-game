// מסלול חיים — the Hebrew words of chapter 17, "שוק תנודתי" (sim/volatile.js). DATA + small pure text builders; no state.
// Nothing here is advice and nothing promises a result: a sheet says what a step costs, what it protects and what it does not, and the player decides. No real brand, no word about a country's people. A sheet reaches the screen as written (impersonal wording, G11).
// Every number is a game assumption (הנחת סימולציה).
import { fmt } from '../money.js';

export const pc = (bp) => (bp / 100).toFixed(bp % 100 ? (bp % 10 ? 2 : 1) : 0).replace(/\.0+$/, '') + '%';
export const rateText = (ppm) => (ppm / 1000000).toFixed(3) + ' ₪ לריאל';
export const brl = (c) => 'R$' + String(Math.round(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const mon = (n) => (n === 1 ? 'חודש' : n === 2 ? 'חודשיים' : `${n} חודשים`);
export const LIMIT_NAME = Object.freeze({ normal: 'התקרה הרגילה', tight: 'תקרה מצומצמת', freeze: 'העברות מוקפאות' });
export const PHASE = Object.freeze({ none: 'עוד אין סניף בברזיל', live: 'סניף בברזיל', sold: 'הסניף בברזיל נמכר' });
export const CT_NAME = Object.freeze({ fixed: 'חוזה במחיר קבוע', linked: 'חוזה צמוד למדד' });

/** The sheet of opening the branch. q = sim/volatile.js openQuote(). */
export function openLines(q) {
  return [
    `סניף קטן בברזיל: מכירות של עד ${fmt(q.sales)} בחודש כשהוא בשל, אחרי שלושה חודשי הרצה, בריאלים. ההקמה עולה ${fmt(q.base)}, עמלת המרה ${fmt(q.fee - 0)} ושכר טרחה של עורך דין ${fmt(q.law)}. הכסף הזה לא חוזר.`,
    'מה שונה כאן: המחירים בריאלים עולים כל חודש. מחירון שלא מעדכנים נשחק, וריאלים שעומדים בסניף שווים פחות מחודש לחודש. הרווח נשאר בסניף עד שמעבירים אותו הביתה, ויש תקרה, עמלה ומס על כל העברה.',
    'הרווח מוצג בשתי דרכים: נקוב (מה שהספרים אומרים במחירים של היום) וריאלי (אחרי מה שהאינפלציה לקחה מהכסף שעמד). זו הנחת סימולציה, לא ייעוץ.',
  ];
}
/** A new price list. q = repriceQuote(). */
export function repriceLines(q) {
  const L = [];
  L.push(`המחירים בברזיל עלו החודש ב־${pc(q.infl)}. המחירון נקבע לפני ${q.months === 1 ? 'חודש' : q.months + ' חודשים'}, ועכשיו הוא עומד על ${pc(q.now)} ממה שהוא היה צריך להיות כדי לשמור על אותו מרווח.`);
  L.push(q.mode === 'cpi' ? `מחירון חדש לפי המדד: המרווח חוזר למה שהיה, וגם הלקוחות רגילים לזה. עלות: ${fmt(q.fee)}.` : `מחירון חדש מעל המדד (ב־${pc(q.tbp - 10000)}): מרווח גדול יותר על כל מכירה, ופחות לקוחות שמוכנים לשלם. עלות: ${fmt(q.fee)}.`);
  L.push('אפשר לעדכן מחירון רק פעם בחודשיים. מי שמתמחר כל חודש משלם עלות בכל פעם, והלקוחות מתרגלים לשינויים.');
  return L;
}
/** A contract with a local customer. q = contractQuote(). */
export function contractLines(q) {
  const L = [`לקוח מקומי יקנה ${pc(q.shareBp)} מהכמות, ${mon(q.term)}. עורך דין: ${fmt(q.fee)}.`];
  if (q.kind === 'fixed') L.push(`מחיר קבוע: הלקוח קונה ב־${pc(q.volBp)} יותר כמות, והמחיר בריאלים לא זז כל התקופה. כשהמחירים עולים, המחיר הקבוע שווה פחות מחודש לחודש. כשהם נרגעים, הוא שווה יותר. המחיר החודש עלה ב־${pc(q.infl)}.`);
  else L.push(`חוזה צמוד למדד: המחיר עוקב אחרי המחירים עם פיגור של ${mon(q.lag)}. הלקוח קונה ב־${pc(q.volBp)} יותר כמות, ופחות מבחוזה במחיר קבוע, כי הוא לוקח את הסיכון של המחירים עליו. הפיגור אומר שהמחיר תמיד קצת מאחור.`);
  L.push('אחד בכל פעם, והוא נגמר בסוף התקופה.');
  return L;
}
/** Sending money home. q = repQuote(). */
export function repLines(q) {
  const L = [`להעביר ${brl(q.brl)} לישראל: ${fmt(q.base)} לפי השער של היום (${rateText(q.rate)}). עמלה והמרה: ${fmt(q.fee)}. מס על העברה: ${fmt(q.tax)}. נכנסים לחשבון ${fmt(q.net)}.`];
  L.push(`${LIMIT_NAME[q.state]}: נשאר החודש ${fmt(q.left)} מתוך ${fmt(q.gross)} להעברה${q.capped ? '. הסכום קוצר כדי להישאר בתוך התקרה' : ''}.`);
  if (q.notice) L.push(q.notice.kind === 'freeze' ? `הודעה: בחודש הבא העברות מוקפאות ל${mon(q.notice.dur)}.` : `הודעה: בחודש הבא התקרה מצטמצמת ל${mon(q.notice.dur)}.`);
  L.push('ריאלים שנשארים בסניף לא נעלמים, אבל מחירים עולים והשער זז. זו הנחת סימולציה, ולא המלצה.');
  return L;
}
/** Money into the branch. q = injectQuote(). */
export function injectLines(q) {
  return [`להעביר לסניף ${fmt(q.base)} (${brl(q.brl)} לפי ${rateText(q.rate)}). עמלת המרה: ${fmt(q.fee)}. מהחשבון יוצאים ${fmt(q.total)}.`, 'כסף שנכנס לסניף יוצא ממנו רק דרך ההעברה הביתה: עם תקרה, עמלה ומס. אם משנים דעה, מפסידים על שתי ההמרות.'];
}
/** A deposit tied to the price index. q = depQuote(). */
export function depLines(q) {
  return [`להפקיד ${brl(q.brl)} (שווים עכשיו ${fmt(q.ils)}) בהפקדה צמודה למדד: כל חודש היא גדלה לפי עליית המחירים (החודש ${pc(q.infl)}) ועוד ${pc(q.realBp)}, אחרי מס של ${pc(q.taxBp)} על הריבית.`,
    `${mon(q.term)} מההפקדה האחרונה אפשר למשוך בלי עלות. לפני כן משיכה עולה ${pc(q.penBp)} מהסכום.`, 'ההפקדה שומרת על הכוח הקנייתי של הריאלים. היא לא שומרת על השער מול השקל.'];
}
/** Taking the deposit out. q = wdrQuote(). */
export function wdrLines(q) {
  return [`למשוך ${brl(q.brl)} מההפקדה${q.early ? `. עוד ${mon(q.left)} עד התקופה המלאה, ולכן קנס של ${brl(q.pen)} (${pc(q.penBp)})` : ' בלי קנס'}. חוזרים לסניף ${brl(q.net)}, שווים עכשיו ${fmt(q.ils)}.`];
}
/** Selling the branch. q = exitQuote(). */
export function exitLines(q) {
  return [`מכירת הסניף: ${brl(q.sale)} (בערך שנה של רווח תפעולי, כפי שהוא נראה בשלושת החודשים האחרונים), אחרי עמלה ${brl(q.net)}. הכסף נכנס לסניף ויוצא ממנו רק בהעברה הביתה, עם התקרה, העמלה והמס.`,
    `מה שהוקם עלה ${fmt(q.setup)} ואינו חוזר.`];
}
