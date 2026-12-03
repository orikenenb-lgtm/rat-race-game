// מסלול חיים — the Hebrew words of the partnership of chapter 4 (sim/partnership.js). DATA + small pure text builders; no state.
// Nothing here is advice about a real agreement: every number is a number of the game, and the sheet says what it is.
// The text never names the player's own form (the sheets reach the screen through the board decisions, which print them as written);
// the partner's form is the partner's own (`pf` = 'm' | 'f').
import { fmt } from '../money.js';

export const MODE_NAME = Object.freeze({ shop: 'שותפות בחנות', venture: 'מיזם משותף' });
export const OPTION_NAME = Object.freeze({ distribute: 'לחלק את הרווח כל חודש', reinvest: 'להשאיר את חלק השותף בעסק', pass: 'להשאיר את ההחלטה לשותף' });
export const OPTION_LINE = Object.freeze({
  distribute: 'חלק השותף ברווח משולם לו בכל חודש של הרבעון.',
  reinvest: 'חלק השותף ברווח לא משולם ברבעון הזה: הוא נוסף להון שלו בעסק, וחוזר אליו ביציאה.',
  pass: 'ההחלטה של הרבעון הזה נשארת לשותף.',
});
export const BRINGS = Object.freeze({ capital: 'הון', work: 'עבודה', both: 'הון ועבודה' });
const pc = (bp) => (bp / 100).toFixed(bp % 100 ? 1 : 0).replace(/\.0$/, '') + '%';
const v = (pf, m, f) => (pf === 'f' ? f : m);

/** The terms sheet: the lines of the confirmation sheet for a partnership proposal (a board decision prints them). */
export function sheetLines(c, who, pf, view) {
  const T = c.terms, P = c.pt, L = [];
  L.push(`${MODE_NAME[P.mode]} עם ${who}: ${P.written ? 'הסכם בכתב' : 'הסכמה בעל פה, בלי נייר'}.`);
  L.push(P.mode === 'shop'
    ? `${who} ${v(pf, 'מביא', 'מביאה')} ${BRINGS[P.brings]}${P.qc > 0 ? ` (הון: ${fmt(P.qc)}, נכנס לחנות ונרשם כחוב להחזר)` : ''}${P.work ? `; ${v(pf, 'עובד', 'עובדת')} בחנות ו${v(pf, 'מושך', 'מושכת')} ${fmt(view.drawM)} בחודש` : ''}.`
    : P.pc > 0 ? `הון למיזם: ${fmt(P.pc)} ממך ו־${fmt(P.qc)} מ${who}. ההון שלך יוצא מהחשבון ונרשם כנכס.` : `${who} ${v(pf, 'מביא', 'מביאה')} את ההון (${fmt(P.qc)}); ההשתתפות שלך היא עבודה, בלי כסף מהחשבון.`);
  L.push(`חלוקת הרווח: ${pc(T.shareBp)} ל${who}, ${pc(10000 - T.shareBp)} לך. ${P.mode === 'shop' ? 'ההפסד של החנות נשאר שלך.' : 'הפסד מחולק לפי אותו יחס, והוא מקטין את ההון של כל צד.'}`);
  L.push(P.decide === 'joint' ? 'החלטה אחת בכל רבעון, ביחד: בלי הסכמה יש מחלוקת, ויש דרך לסגור אותה.' : 'החלטה אחת בכל רבעון: ההכרעה שלך, והשותף שומע לפני.');
  if (P.written) {
    L.push(`סעיף יציאה: הודעה מראש של ${T.noticeMonths} חודשים. מחיר היציאה: החלק של היוצא × (ממוצע הרווח של ${view.avgMonths} חודשים אחרונים × מכפיל ${P.multiple}), ולא פחות מההון שנשאר לו.`);
    L.push('מחלוקת: גישור בעלות קבועה (' + fmt(view.fee) + '), או הסכמה לדעת השותף. מחלוקת שלא נסגרה עד הרבעון הבא מסיימת את ההסכם.');
  } else {
    L.push('אין סעיף יציאה ואין דרך כתובה לסגור מחלוקת. יציאה היא מיידית, והמחיר "יסתדר": במשחק זה אומר תוספת של ' + pc(view.premiumBp) + ' למי ששילם, ומחלוקת שנספרת.');
  }
  L.push(view.exclusive ? 'שותפות אחת בכל פעם.' : '');
  return L.filter(Boolean);
}
export const END_TEXT = Object.freeze({
  exit: 'השותפות הסתיימה ביציאה לפי הסעיף.', party: 'השותף יצא, והסעיף נשמר.', asset: 'העסק נסגר, והשותפות הסתיימה עם הסדר.', dispute: 'מחלוקת שלא נסגרה בזמן סיימה את השותפות.', mutual: 'השותפות הסתיימה בהסכמה.',
});
