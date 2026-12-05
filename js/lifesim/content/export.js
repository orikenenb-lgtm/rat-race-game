// מסלול חיים — the Hebrew words of the client abroad of chapter 8 (sim/export.js). DATA + small pure text builders; no state.
// Nothing here is advice and nothing promises a result: every number is a number of the game, and a sheet says what it is. The text never names the
// player's own form (the sheets reach the screen through the board decisions, printed as written). The client is a company and a normal business: no word about a country's people.
import { fmt } from '../money.js';

/** Euro cents → "€12,000" (whole euros; cents only when there are some). */
export const eur = (c) => { const e = Math.floor(c / 100), r = c % 100; return '€' + String(e).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (r ? '.' + String(r).padStart(2, '0') : ''); };
const pc = (bp) => (bp / 100).toFixed(bp % 100 ? 1 : 0).replace(/\.0$/, '') + '%';
/** The rate as the shekels one euro costs: "3.98 ₪ ליורו" (ppm of an agora per euro cent: 4,000,000 = 4.00 ₪). */
export const rateText = (ppm) => (ppm / 1000000).toFixed(2) + ' ₪ ליורו';

export const PACK_NAME = Object.freeze({ a: 'מקדמה 50% · יתרה ב־30 יום', b: 'מקדמה 30% · יתרה ב־60 יום', c: 'בלי מקדמה · יתרה ב־90 יום' });
export const PACK_LINE = Object.freeze({
  a: 'מקדמה: חצי מהסכום מגיע לפני שהסחורה יוצאת, ונשאר אצלך גם אם הלקוח ישנה את דעתו אחרי המשלוח. היתרה בתוך חודש מהמסירה.',
  b: 'מקדמה קטנה יותר, ויתרה בעוד חודשיים. הלקוח מוכן לשלם על זה תוספת קטנה במחיר.',
  c: 'הסחורה יוצאת בלי שקל מראש, והיתרה מגיעה שלושה חודשים אחרי המסירה. הלקוח משלם על זה תוספת במחיר, וכל הסיכון על החשבון שלך.',
});
export const SHIP_NAME = Object.freeze({ sea: 'שילוח בים', air: 'שילוח אווירי' });
export const SHIP_LINE = Object.freeze({ sea: 'בים: זול ואיטי.', air: 'באוויר: יקר ומהיר.' });
export const LC_LINE = Object.freeze({
  on: 'מכתב אשראי: הבנק של הלקוח מתחייב לשלם את היתרה כשהמסמכים של המשלוח מוגשים. יש עמלה, ובתמורה אין סיכון שהלקוח לא ישלם.',
  off: 'בלי מכתב אשראי: אין עמלה, אבל אם הלקוח מאחר או לא משלם, זה על החשבון שלך.',
});
export const HEDGE_LINE = Object.freeze({
  on: 'קיבוע שער: מסכימים היום עם הבנק על שער ליתרה. יש עמלה. ביום התשלום מקבלים את השער שנקבע, גם אם השער ירד — וגם אם עלה, ההפרש הולך לבנק. זו התחייבות: אי אפשר לבטל, וההפרש מוסדר גם אם הלקוח לא שילם.',
  off: 'בלי קיבוע: היתרה נמדדת בשער של יום התשלום. אם היורו יורד, מקבלים פחות שקלים. אם עולה, יותר.',
});
export const STAGE_NAME = Object.freeze({ prod: 'בדרך ללקוח', due: 'ממתין לתשלום', late: 'התשלום מתעכב', part: 'שולם חלק', lost: 'אין תשלום', paid: 'שולם', closed: 'נסגר', cancelled: 'בוטל' });
export const REC_TEXT = Object.freeze(['ללקוח יש היסטוריה ארוכה של תשלומים בזמן.', 'ללקוח היסטוריה רגילה: חלק מהחשבוניות משולמות מאוחר.', 'ללקוח היסטוריה של איחורים, ולפעמים של חשבוניות שלא שולמו עד הסוף.']);
export const ASK_TEXT = Object.freeze({ 30: 'הלקוח ביקש תשלום תוך 30 יום', 60: 'הלקוח ביקש 60 יום', 90: 'הלקוח ביקש 90 יום' });
/** The sheet of an order (a board decision prints it). `q` is sim/export.js quote(). */
export function orderLines(q, o, view) {
  const L = [];
  L.push(`הזמנה מ${o.client}: ${o.goods}, בסך ${eur(q.eur)} (בשער של היום ${fmt(q.valueBase)}).`);
  L.push(`${PACK_NAME[q.pack]}. ${q.advEur > 0 ? `מקדמה: ${eur(q.advEur)}. ` : ''}יתרה: ${eur(q.balEur)}, ${q.days} יום אחרי המסירה.`);
  if (q.sizeBp < 10000) L.push(`הלקוח ביקש ${o.ask} יום, ולכן ההזמנה קטנה יותר: ${pc(q.sizeBp)} מהכמות שביקש.`);
  L.push(`מחיר הסחורה ${fmt(q.G)}, ${SHIP_NAME[q.ship]} ${fmt(q.S)} (${q.transit} ימים).${q.lcFee ? ` מכתב אשראי: ${fmt(q.lcFee)}.` : ''}${q.hedgeFee ? ` קיבוע שער: ${fmt(q.hedgeFee)}.` : ''}`);
  L.push(q.lc ? LC_LINE.on : LC_LINE.off);
  if (q.balEur > 0) L.push(q.hedge ? HEDGE_LINE.on : HEDGE_LINE.off);
  L.push(`מהחשבון יוצאים עכשיו ${fmt(q.outlay)}${q.advNet > 0 ? `, ונכנסת המקדמה: ${fmt(q.advNet)} אחרי עמלת המרה` : ''}.`);
  L.push(`תרחיש אחד, לא הבטחה: אם הכול משולם בזמן ובשער של היום, ההזמנה משאירה ${fmt(q.scenario)} לפני מס.`);
  return L;
}
export const HEDGE_SHEET = (h, c) => [`קיבוע שער ליתרה של ${eur(h.eur)}: השער של היום, ${rateText(h.rate)}. עמלה: ${fmt(h.fee)}.`, HEDGE_LINE.on, `היום ההפרש בין שער היום לשער שייקבע הוא אפס; הוא יוסדר ביום התשלום (בעוד ${h.inDays} ימים).`];
export const CANCEL_SHEET = (k) => [`ביטול ההזמנה לפני המסירה: המקדמה חוזרת ללקוח (${eur(k.advEur)}, בשער של היום ועם עמלת המרה: ${fmt(k.refund)}), והסחורה נמכרת בחלק ממחירה (${fmt(k.salvage)}).`, `השילוח כבר יצא ולא חוזר: ${fmt(k.S)}.`, 'קיבוע שער שכבר נקבע לא מתבטל.'];
