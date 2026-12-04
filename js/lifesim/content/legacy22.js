// מסלול חיים — the Hebrew words of chapter 22, "להחזיר" (sim/legacy22.js): mentoring, a fund for giving, a plan for continuity, handing on a shop, and the end of a life. DATA + small pure text builders; no state.
// Nothing here is advice and nothing promises a result: a sheet says what a step costs, what it leaves and what it does not, and the player decides. Giving is never scored against keeping: no line says what is right.
// The words are neutral about family and about endings: "תכנון להמשכיות", never a word about death. Every number is a game assumption (הנחת סימולציה).
import { fmt } from '../money.js';

const mon = (n) => (n === 1 ? 'חודש' : n === 2 ? 'חודשיים' : `${n} חודשים`);
export const pc = (bp) => (bp / 100).toFixed(bp % 100 ? (bp % 10 ? 2 : 1) : 0).replace(/\.0+$/, '') + '%';
/** The young person the player mentors (one fixed name, a woman: the 3D place uses the young woman's model). */
export const MENTEE = Object.freeze({ name: 'מאיה', form: 'f' });
export const STAGE_NAME = Object.freeze(['עוד לא התחלתם', 'מחפשת כיוון', 'הצעד הראשון', 'עבודה ראשונה', 'עומדת ברגליים', 'מנחה בעצמה']);
export const KIND_NAME = Object.freeze({ sell: 'מכירה עכשיו', hand: 'העברה למנהל או לשותף', trans: 'מעבר מנוהל' });
export const CAUSE_NAME = Object.freeze({ edu: 'חינוך', com: 'קהילה מקומית', mix: 'חינוך וקהילה' });
export const GRANT_NAME = Object.freeze(['מתון', 'בינוני', 'גדול']);
export const END_NAME = Object.freeze({ chapter: 'הפרק האחרון הושלם', age: 'הגעת לגיל שבו הסיפור נסגר', choice: 'בחרת לסיים כאן' });

export function mentLines(q) {
  return q.on
    ? ['להפסיק את החניכה: הפגישות נעצרות, ומאיה ממשיכה בלעדיך. אפשר להתחיל שוב מאוחר יותר, והחודשים שכבר נספרו נשארים.']
    : [`חניכה של מאיה: בלוק אחד מהחודש לפגישה, ועוד ${fmt(q.cost)} בחודש לקפה, לספרים ולנסיעות.`,
      'חודש בלי בלוק פנוי הוא חודש בלי פגישה, וההתקדמות שלה נעצרת עד הפגישה הבאה. כמה חודשים הצעד הראשון לוקח, אי אפשר לדעת מראש.',
      'זו הנחת סימולציה: אין כאן תוצאה מובטחת, ואין בחירה נכונה.'];
}
export function depLines(q) {
  return [`להפריש ${fmt(q.amount)} לקרן נתינה (${mon(q.units)} של הוצאות הבית). הכסף יוצא מהשווי הנקי של הבית ולא חוזר: הקרן מחלקת אותו, חודש אחר חודש, לפי התוכנית.`,
    q.credit > 0 ? `זיכוי מס של ${fmt(q.credit)} (${pc(q.credBp)} מההפרשה, עד תקרה בשנה). אחרי הזיכוי ההפרשה עדיין עולה ${fmt(q.amount - q.credit)}.` : 'אין זיכוי מס על ההפרשה הזאת: התקרה של השנה כבר נוצלה.',
    `בקרן יש עכשיו ${fmt(q.bal)}, ואחרי ההפרשה ${fmt(q.bal + q.amount)}. כסף שהופרש לא חוזר לחשבון.`,
    'זו הנחת סימולציה על מבנה פשוט של קרן נתינה: לא ייעוץ מס, ולא המלצה כמה לתת.'];
}
export function planLines(q) {
  return [`תוכנית חלוקה: ${fmt(q.amt)} בחודש (${GRANT_NAME[q.gi]}), לנושא: ${CAUSE_NAME[q.causes]}. הסכום צמוד למדד.`,
    `מספיק כסף בקרן ל־${Math.max(0, Math.floor(q.bal / Math.max(1, q.amt)))} חודשים. כדי לספור כקרן מאובטחת צריך כיסוי של ${q.ahead} חודשים קדימה.`,
    'אפשר לשנות את התוכנית בכל חודש. החלוקה לא יוצרת זיכוי נוסף: הזיכוי ניתן פעם אחת, בהפרשה.'];
}
export function heirsLines(q) {
  return [`תכנון להמשכיות: מסמך שקובע מי ממשיך אחריך ובאיזה סדר, ${q.share > 0 ? `וכמה (${pc(q.share)}) מהרכוש מיועד לנושאים שבחרת` : 'בלי חלק לנושאים'}.`,
    `עלות חד־פעמית: ${fmt(q.fee)} (עורך דין וחתימה). זה לא משנה שום דבר בכסף היום, ונשאר בתוקף עד שמחליפים אותו.`,
    'המסמך הוא הנחת סימולציה על "איך זה בדרך כלל הולך", לא נוסח משפטי.'];
}
export function succLines(q) {
  const base = [`${KIND_NAME[q.kind]} של ${q.name}. הערכה לפי שנה של תוצאות: ${fmt(q.value)} (עד ${pc(q.capBp)} מרווח שנתי, ולא פחות מהשווי בפירוק). המחיר בפועל: ${fmt(q.price)}.`];
  if (q.kind === 'sell') base.push(`התשלום מיד, בהנחה על מכירה מהירה. מס על הרווח: ${fmt(q.tax)}.`);
  else if (q.kind === 'hand') base.push(`${fmt(q.up)} מיד, והשאר בתשלומים שווים על פני ${mon(q.stage)}. תשלום אחד עלול להידחות בחודש. מס על הרווח: ${fmt(q.tax)}, שנוכה מהסכום.`);
  else base.push(`${fmt(q.up)} מיד, והשאר על פני ${mon(q.stage)}, בלוק אחד בחודש מהזמן שלך להעברת הידע. חודש בלי בלוק הוא חודש בלי תשלום. מס על הרווח: ${fmt(q.tax)}.`);
  base.push(`שכר טרחה: ${fmt(q.fee)}. זה קורה פעם אחת בחיים האלה, ואי אפשר לבטל. אחרי ההעברה העסק כבר לא של הבית.`, 'הנחת סימולציה: ההערכה מבוססת רק על התוצאות של העסק, לא על מותג או על לקוחות.');
  return base;
}
export function endLines(q) {
  return ['לסיים את החיים האלה ולראות סיכום. אחרי הסיכום אפשר להתחיל חיים חדשים, אבל לא להמשיך את אלה.', q.chapter22 ? 'הפרק האחרון עוד לא הושלם, והסיכום יהיה קצר יותר.' : 'הסיכום יהיה קצר: הדרך, הכסף והחלום.', 'אי אפשר לבטל.'];
}
