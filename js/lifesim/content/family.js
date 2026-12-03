// מסלול חיים — the Hebrew words of the household of chapter 9 (sim/family.js). DATA + small pure text builders; no state.
// Nothing here is advice and nothing promises a result: every number is a number of the game, and a sheet says what it is, what it covers and what it does not.
// G10: no illness, death or accident anywhere — not even as the reason for a policy. A policy protects the household's income when the pay slip is cut for a reason that is not up to the household
// (the game never names the reason); a child is a monthly cost and a block of time; the parents ask, they are not in need. No sheet says "right" or "wrong": the numbers of both sides are shown.
// The sheets never name the player's own form (they reach the screen as written, through the board decisions).
import { fmt } from '../money.js';

const pc = (bp) => (bp / 100).toFixed(bp % 100 ? 1 : 0).replace(/\.0$/, '') + '%';
export const BAND_NAME = Object.freeze(['שנה ראשונה: תינוק', 'מעון', 'גן', 'בית ספר']);
export const BAND_LINE = Object.freeze([
  'שנה ראשונה: ציוד, חיתולים, אוכל ושעות שינה שאף אחד לא מחזיר. העלות החודשית נמוכה, והזמן הוא מה שחסר.',
  'מעון: התשלום החודשי הגבוה ביותר בדרך. בלי מקום במעון, צריך פתרון אחר, וגם הוא עולה.',
  'גן: העלות יורדת, והימים קצרים מימי העבודה.',
  'בית ספר: עלות חודשית רגועה יחסית, ובצדה חוגים, ציוד והסעות.',
]);
export const PROD = Object.freeze({
  p1: { name: 'הגנה על שכר — בסיסית', short: 'בסיסית' },
  p2: { name: 'הגנה על שכר — מורחבת', short: 'מורחבת' },
});
export const SAVE_NAME = Object.freeze(['בלי הפקדה', 'הפקדה קטנה', 'הפקדה בינונית', 'הפקדה גדולה']);
export const SUPPORT_NAME = Object.freeze(['סכום קטן', 'סכום בינוני', 'סכום גדול']);
export const WHAT_COVERS = 'הפוליסה מכסה הפסקה זמנית בתלוש השכר, כשהסיבה אינה בידי משק הבית. היא אינה מכסה פיטורים, סיום עסק או הכנסה שלא הייתה, ואינה נכנסת לתוקף מיד: יש תקופת המתנה.';

export const leaveSheet = (q) => [
  `חופשת לידה של ${q.months} ${q.months === 1 ? 'חודש' : 'חודשים'}, מהחודש הבא.`,
  `בחודשים האלה התלוש הוא ${pc(q.payBp)} מהרגיל. לפי המשכורת של היום זה בערך ${fmt(q.lossPerMonth)} פחות בחודש, ${fmt(q.loss)} בסך הכול.`,
  'ההוצאות של הבית ממשיכות כרגיל. אפשר להזמין חופשה רק בשנה הראשונה של הילד, ופעם אחת.',
  'הדרך הזאת לא ממלאת את הפער: הכסף שחסר צריך לבוא מהחשבון.',
];
export const insSheet = (q) => [
  `${PROD[q.prod].name}: ${fmt(q.monthly)} בחודש, מתחילים לשלם מהחודש הבא.`,
  `מה היא נותנת: בחודשים שבהם התלוש נחתך שלא בידי משק הבית, ${pc(q.covBp)} מהסכום שחסר, עד ${q.cap} חודשים רצופים.`,
  `מתי: רק אחרי ${q.wait} חודשים של כיסוי. הפסקה שמתחילה לפני כן לא מכוסה בכלל.`,
  'מה לא: פיטורים, סיום עסק, הכנסה שלא הייתה לך. אם אין משכורת, אין מה לכסות.',
  `יציאה: הודעה של חודש. הפרמיה שולמה היא לא חוזרת. ${q.hasJob ? '' : 'עכשיו אין משכורת שמקבלת הגנה, ולכן הפוליסה לא תשלם כלום אלא אם תהיה אחת. '}`.trim(),
  'זה לא מוצר שמבטיח משהו: חלק מהמשפחות משלמות שנים ולא מקבלות כלום, וזה בדיוק המחיר של הביטחון.',
];
export const saveSheet = (q) => q.level === 0 ? ['הפסקת הפקדה חודשית. מה שכבר נחסך נשאר בחשבון של הילד.'] : [
  `${SAVE_NAME[q.level]}: ${fmt(q.deposit)} בחודש, מהמשכורת הבאה שאחרי שהחודש מכוסה.`,
  'הכסף נשאר בחשבון על שם הילד. במשחק לא נרשמת בו ריבית, וגם לא מובטח בו שום דבר.',
  `משיכה לפני הזמן מחזירה את הכסף פחות עמלה של ${pc(q.earlyBp)}.`,
  'חודש שבו אין בחשבון מספיק, ההפקדה מדלגת, ולא נרשם חוב.',
];
export const takeOutSheet = (q) => [`למשוך את כל מה שנחסך לילד (${fmt(q.balance)}) לחשבון הבית.`, `עמלת משיכה מוקדמת: ${fmt(q.fee)}. מגיעים לחשבון ${fmt(q.net)}.`, 'ההפקדה החודשית נעצרת, ואפשר להפעיל אותה שוב.'];
export const docSheet = (q) => [
  `מסמך הסדרים משפחתי: ייפוי כוח, ומי מטפל בענייני הילד כשההורים אינם זמינים. אצל עורך דין, ${fmt(q.fee)} חד־פעמי.`,
  'זה נייר, לא החלטה כספית: הוא כותב מי מחליט, ובמה, כשאי אפשר לשאול. הוא לא עולה כסף כל חודש.',
  'אין צורך לחתום עליו עכשיו. מי שלא חתם, הדברים האלה פשוט עדיין לא כתובים.',
];
export const supportSheet = (q) => [
  `עזרה קבועה להורים: ${fmt(q.monthly)} בחודש, בלי תאריך סיום.`,
  `אפשר להפסיק בהודעה של ${q.notice} חודשים, בלי קנס.`,
  'כל חודש שהסכום לא משולם נרשם כחשבון שלא שולם, כמו כל התחייבות אחרת.',
  'הסכום הזה הוא חלק מההוצאות של הבית, ונכנס לחישוב של כרית הביטחון.',
];
export const endSheet = (c) => [`לסיים את ${c.name}.`, c.notice > 0 ? `ההודעה מראש היא ${c.notice} ${c.notice === 1 ? 'חודש' : 'חודשים'}: התשלום ממשיך עד סופה.` : 'הסיום מיידי.', 'מה ששולם עד היום לא חוזר.'];
export const END_TEXT = Object.freeze({ cover: (n, a) => `הפוליסה שילמה ${fmt(a)} על חודש ${n} של ההפסקה בתלוש.` });
