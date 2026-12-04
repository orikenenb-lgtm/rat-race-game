// מסלול חיים — the Hebrew words of the supplier far away of chapter 10 (sim/supply.js). DATA + small pure text builders; no state.
// Nothing here is advice and nothing promises a result: every number is a number of the game, and a sheet says what it is. The text never names the
// player's own form (the sheets reach the screen through the board decisions, printed as written: impersonal wording). The supplier is a company and a normal business: no word about a country's people.
import { fmt } from '../money.js';
import { eur, rateText } from './export.js';

export { eur, rateText };
const pc = (bp) => (bp / 100).toFixed(bp % 100 ? 1 : 0).replace(/\.0$/, '') + '%';
const months10 = (m10) => (m10 % 10 ? (m10 / 10).toFixed(1) : String(m10 / 10));

export const SIZE_NAME = Object.freeze({ a: 'הזמנה קטנה · כחודשיים של מכירות', b: 'הזמנה בינונית · כשלושה חודשים', c: 'הזמנה גדולה · חמישה חודשים' });
export const SIZE_LINE = Object.freeze({
  a: 'מעט כסף תקוע במלאי, ומחיר גבוה יותר ליחידה. צריך להזמין שוב מהר, ובינתיים כל איחור במשלוח מרגישים.',
  b: 'הגודל האמצעי: מחיר קצת נמוך יותר ליחידה, ומלאי שמספיק לכמה חודשים.',
  c: 'המחיר הנמוך ביותר ליחידה, והרבה כסף תקוע במחסן. המלאי עולה גם כסף אחסון כל חודש, ואם משהו לא נמכר הוא נשאר.',
});
export const TERMS_NAME = Object.freeze({ std: 'מקדמה 30% · היתרה ביום המשלוח', credit: 'מקדמה 10% · היתרה 60 יום אחרי ההגעה', prepay: 'תשלום מלא מראש' });
export const TERMS_LINE = Object.freeze({
  std: 'הנוסח הרגיל: מקדמה לפני הייצור, והיתרה ביום שהסחורה יוצאת לדרך. המקדמה נשארת אצל הספק עד שהסחורה מגיעה.',
  credit: 'אשראי ספק: כמעט הכול משולם אחרי שהסחורה כבר במחסן. המחיר גבוה יותר, והחוב נמדד באירו עד יום התשלום.',
  prepay: 'הספק הזה מוכר במחיר נמוך יותר, ורק בתשלום מלא מראש. הכסף יוצא לפני שיש סחורה, וביטול עולה יותר.',
});
export const SHIP_NAME = Object.freeze({ sea: 'שילוח בים', air: 'שילוח אווירי' });
export const SHIP_LINE = Object.freeze({ sea: 'בים: זול ואיטי, ויש יותר זמן שבו משהו יכול להתעכב.', air: 'באוויר: יקר, ומגיע בתוך ימים בודדים.' });
export const HEDGE_LINE = Object.freeze({
  on: 'קיבוע שער: מסכימים היום על שער ליתרה באירו. יש עמלה. ביום התשלום מקבלים את ההפרש אם היורו התייקר, ומשלמים אותו אם הוא הוזל. זו התחייבות שאי אפשר לבטל.',
  off: 'בלי קיבוע: היתרה נמדדת בשער של יום התשלום. אם היורו מתייקר עד אז, היא עולה יותר שקלים. אם הוא מוזל, פחות.',
});
export const STAGE_NAME = Object.freeze({ prod: 'בייצור', sea: 'בדרך', port: 'תקוע בנמל', owed: 'הגיע, נשאר לשלם', closed: 'נסגר', cancelled: 'בוטל' });
export const REC_TEXT = Object.freeze(['הספק עומד בלוחות זמנים כמעט תמיד, והסחורה שלו מגיעה שלמה.', 'ספק רגיל: לפעמים יש עיכוב, ולפעמים כמה פריטים פגומים.', 'לספק היסטוריה של עיכובים ושל פריטים שלא עמדו בבדיקה.']);
export const KIND_TEXT = Object.freeze({ std: 'ספק עם תנאים רגילים', cheap: 'הספק הזול: מחיר נמוך, תשלום מלא מראש' });
/** The sheet of an order (a board decision prints it). `q` is sim/supply.js quote(). */
export function orderLines(q, o) {
  const L = [];
  L.push(`הזמנה מ${o.sup}: ${o.goods}, בסך ${eur(q.eur)} (בשער של היום ${fmt(q.valueBase)}). ${SIZE_NAME[q.size]}.`);
  L.push(`${TERMS_NAME[q.terms]}. ${q.advEur > 0 ? `מקדמה: ${eur(q.advEur)}. ` : ''}${q.balEur > 0 ? `יתרה: ${eur(q.balEur)}${q.terms === 'credit' ? ', 60 יום אחרי שהסחורה מגיעה' : ', ביום שהסחורה יוצאת לדרך'}.` : ''}`.trim());
  L.push(`ייצור: כ־${q.prodDays} ימים. ${SHIP_NAME[q.ship]}: ${q.transit} ימים, ועלות שילוח ${fmt(q.S)}. הסחורה מגיעה בערך אחרי ${q.leadDays} ימים, אם אין עיכוב.`);
  if (q.terms === 'credit' && q.nonbank) L.push('יש הלוואה חוץ־בנקאית פעילה, ולכן הספק מבקש תוספת קטנה על האשראי.');
  L.push(q.hedge ? HEDGE_LINE.on : q.balEur > 0 ? HEDGE_LINE.off : 'כל הסכום משולם מראש, ולכן אין יתרה באירו שאפשר לקבע.');
  if (q.hedge) L.push(`עמלת קיבוע: ${fmt(q.hedgeFee)}.`);
  L.push(`מהחשבון יוצאים עכשיו ${fmt(q.outlayNow)}. בהמשך עוד ${fmt(q.later)} בשער של היום${q.terms === 'credit' ? ' (חלקו רק אחרי ההגעה)' : ''}. כסף שלא נמצא בחשבון ביום התשלום נרשם כחשבון שלא שולם.`);
  L.push(`המלאי שנכנס שווה כ־${months10(q.m10)} חודשי מכירות. תרחיש אחד, לא הבטחה: אם הכול מגיע שלם ונמכר בקצב הרגיל, ההזמנה משאירה ${fmt(q.scenario)} לפני מס ואחרי שילוח ועמלות.`);
  return L;
}
export const HEDGE_SHEET = (h) => [`קיבוע שער ליתרה של ${eur(h.eur)}: השער של היום, ${rateText(h.rate)}. עמלה: ${fmt(h.fee)}.`, HEDGE_LINE.on, 'ביום שהיתרה משולמת מחשבים את ההפרש בין השער שנקבע לשער של אותו יום. אם ההזמנה מתבטלת קודם, ההפרש מחושב ביום הביטול. אי אפשר לבטל את הקיבוע.'];
export const CANCEL_SHEET = (k) => [`ביטול ההזמנה לפני המשלוח: הספק שומר ${pc(k.forfeitBp)} מהמקדמה (${eur(k.keepEur)}), והשאר חוזר בשער של היום ועם עמלת המרה: ${fmt(k.refund)}.`, 'אחרי שהסחורה יוצאת לדרך אי אפשר לבטל. אם נקבע שער, ההפרש שלו מוסדר ביום הביטול.'];
export const CLAIM_SHEET = (d, ok) => [`פריטים שלא עמדו בבדיקה: ${fmt(d.val)}.`, `הספק לפעמים מסכים לזיכוי חלקי (${pc(ok.refundBp)} מהערך), ולפעמים לא. התשובה לא תלויה במה שנכתב בפנייה.`, 'אפשר לפנות פעם אחת, בתוך שלושה חודשים מההגעה.'];
