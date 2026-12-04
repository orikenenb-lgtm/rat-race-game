// מסלול חיים — the Hebrew words of chapter 16, "נדל"ן מסחרי" (sim/commercial.js). DATA + small pure text builders; no state.
// Nothing here is advice and nothing promises a result: a sheet says what a commercial property costs, what its tenants pay, what is not protected, and the player decides. The tenants are ordinary small businesses and a chain: no real brand,
// no word about a country's people. A sheet reaches the screen as written (impersonal wording, G11). Every number is a game assumption (הנחת סימולציה).
import { fmt } from '../money.js';

/** Canadian dollars as text: CAD 1,234 (the amount is in cents). */
export const cad = (c) => 'CAD ' + String(Math.round(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const rateText = (ppm) => (ppm / 1000000).toFixed(2) + ' ₪ לדולר קנדי';
export const pc = (bp) => (bp / 100).toFixed(bp % 100 ? (bp % 10 ? 2 : 1) : 0).replace(/\.0+$/, '') + '%';
const mon = (n) => (n === 1 ? 'חודש' : n === 2 ? 'חודשיים' : `${n} חודשים`);

export const KIND_NAME = Object.freeze({ unit: 'יחידה מסחרית עם שוכר אחד', strip: 'פס חנויות קטן', anchor: 'מרכז קטן עם שוכר עוגן' });
export const PLACES = Object.freeze(['ברחוב ראשי בפרבר של טורונטו', 'ליד תחנת רכבת קלה בוונקובר', 'בשכונה ותיקה במונטריאול', 'בעיר קטנה ליד אוטווה', 'על שדרה עם חנויות בקלגרי']);
/** Small businesses, a mid-size tenant and a chain (generic: no brand, no place that exists). */
export const SMALL = Object.freeze(['מאפייה שכונתית', 'מספרה', 'חנות פרחים', 'סטודיו לפילאטיס', 'משרד רואי חשבון', 'חנות ציוד לבית', 'בית קפה קטן', 'חנות לחיות מחמד']);
export const MID = Object.freeze(['מרכול שכונתי', 'חנות ציוד ספורט גדולה', 'מכון כושר', 'חנות רהיטים']);
export const CHAIN = Object.freeze(['רשת של חנויות נוחות', 'רשת של בתי מרקחת', 'רשת של חנויות ביגוד']);
export const Q_HINT = Object.freeze(['הפניות טובות: משלם בזמן, והעסק יציב', 'הפניות סבירות: לפעמים מאחר, והעסק רגיש לעונות', 'הפניות מעורבות: איחורים בעבר, ועסק שעוד לא עבר שנה קשה']);
export const PHASE = Object.freeze({ none: 'עוד אין נכס מסחרי', prop: 'נכס מסחרי בקנדה', listed: 'נכס מסחרי שמוצע למכירה' });
export const TYPE_NAME = Object.freeze({ small: 'עסק קטן', mid: 'שוכר בינוני', chain: 'רשת' });
export const IDX_NAME = Object.freeze({ true: 'צמוד: מתעדכן פעם בשנה', false: 'שטוח: לא מתעדכן' });

/** The sheet of buying a listing. q = sim/commercial.js buyQuote(). */
export function buyLines(q) {
  const L = [];
  L.push(`${KIND_NAME[q.kind]} ${q.place}: ${q.tenants.length === 1 ? 'שוכר אחד' : q.tenants.length + ' שוכרים'}. מחיר ${cad(q.priceCad)} (${fmt(q.price)} בשער של היום), ועוד מס רכישה ${fmt(q.tax)}, עורך דין ${fmt(q.lawyer)} ועמלת המרה ${fmt(q.spread)}. אלה לא חוזרים.`);
  L.push(...q.tenants.map((t) => `${t.name} (${TYPE_NAME[t.type]}): ${pc(t.shareBp)} מהשכירות, ${cad(t.rent)} בחודש, חוזה ${t.idx ? 'צמוד' : 'שטוח'}, עוד ${mon(t.left)}.${q.known ? ' ' + Q_HINT[t.q] + '.' : ''}`));
  L.push(q.known ? 'ההפניות על השוכרים נבדקו.' : `על השוכרים לא ידוע כמעט כלום. בדיקת הפניות עולה ${fmt(q.chk)} ומראה איך כל אחד מהם שילם בעבר.`);
  L.push(`משכנתה מסחרית: ${fmt(q.loan)} (הון עצמי ${pc(q.downBp)}), פריים ועוד ${pc(q.spreadBp)}, ${q.months} חודשים: היום ${pc(q.rateBp)} ו־${fmt(q.pay)} בחודש. התשלום זז עם הפריים. ההון העצמי קודם לכול: ${fmt(q.down)}.`);
  L.push(`שכירות נטו בחודש (אחרי מיסים, ביטוח ואחזקה): ${fmt(q.noi)}. שיעור ההיוון עכשיו ${pc(q.capBp)}: שווי הנכס הוא השכירות נטו בשנה חלקי השיעור הזה, והשיעור עולה כשהפריים עולה. ירידה בשווי היא לא כסף שיצא, ועלייה היא לא כסף שנכנס.`);
  L.push(q.mgr ? `חברת ניהול לוקחת ${pc(q.mgrBp)} מהשכירות. שוכרים מאחרים פחות, ושוכר חדש נמצא מהר יותר, ועולה חודש שכירות.` : 'בלי חברת ניהול: חוסכים את האחוזים, ושוכרים מאחרים יותר, ושוכר חדש לוקח יותר זמן ועולה פרסום.');
  L.push(`השכירות והשווי בדולרים קנדיים, והמשכנתה בשקלים: היום ${rateText(q.rate)}, והמרה עולה ${pc(q.fxBp)}. אם הדולר הקנדי נחלש, השכירות בשקלים קטנה והתשלום נשאר. כל המספרים הם הנחת סימולציה.`);
  return L;
}
export const mgrLines = (q) => [q.on ? `חברת ניהול: ${pc(q.feeBp)} מהשכירות. שוכרים מאחרים פחות ויחידה ריקה מתמלאת מהר יותר. שוכר חדש עולה חודש שכירות.` : 'בלי חברת ניהול: אין עמלה. שוכרים מאחרים יותר, וצריך יותר זמן למצוא שוכר חדש. שוכר חדש עולה פרסום.'];
export const checkLines = (q) => [`בדיקת הפניות: ${fmt(q.chk)}. מקבלים תמונה של איך השוכר שילם בעבר ואיך עבר חודשים חלשים: לא ביטחון, אבל מידע.`];
/** The sheet of a tenant for a vacant unit. q = letQuote(). */
export function letLines(q) {
  const L = [];
  L.push(`${q.name} (${TYPE_NAME[q.type]}) מבקש את היחידה: חוזה ל־${mon(q.term)}, שכירות ${cad(q.rent)} בחודש, ${q.idx ? `צמודה: מתעדכנת ב־${pc(q.idxBp)} בכל שנה` : 'שטוחה: לא מתעדכנת בכל התקופה (ולכן מתחילה גבוהה יותר)'}.`);
  L.push(`מה שמשלמים עכשיו: השקעה בשטח לשוכר ${fmt(q.ti)} (לא חוזרת), ו${q.mgr ? 'עמלת תיווך ' + fmt(q.lc) : 'פרסום ' + fmt(q.lc)}. פיקדון של ${mon(q.dep)} שכירות (${fmt(q.depIls)}) נשאר אצלך ומוחזר בסוף.`);
  L.push(q.known ? `הפניות: ${Q_HINT[q.q]}.` : `על השוכר לא ידוע כמעט כלום. בדיקת הפניות עולה ${fmt(q.chk)}.`);
  L.push(`ככל שהחוזה ארוך יותר, ההכנסה ברורה יותר לטווח ארוך. אבל שוכר שנופל בחוזה ארוך משאיר חור ארוך, ויחידה ריקה עולה כסף כל חודש. כל המספרים הם הנחת סימולציה.`);
  return L;
}
export const cutLines = (q) => [`${q.name} מבקש להוריד את השכירות ב־${pc(q.cutBp)} ל־${mon(q.months)}. ההפרש הוא ${fmt(q.loss)} בחודש.`, 'מי שמסרב לא יודע אם העסק נשאר: שוכרים שנדחים עוזבים לפעמים. מי שמסכים יודע מה הוא מפסיד, ולא יודע אם זה עוצר את הבקשה הבאה. אין כאן תשובה נכונה.'];
export const sellLines = (q) => [q.quick ? `מכירה מהירה: חודש אחד, ב־${pc(q.bp)} מהשווי (${fmt(q.price)}).` : `מכירה במחיר השווי: ${fmt(q.price)}, אחרי ${mon(q.months)} בערך.`,
  `יורדים: תיווך ועורך דין ${fmt(q.costs)}, עמלת המרה ${fmt(q.spread)}, פירעון מוקדם של המשכנתה ${fmt(q.prepay)}${q.gainTax > 0 ? ', ומס על רווח ' + fmt(q.gainTax) : ''}. הפיקדונות של השוכרים (${fmt(q.dep)}) עוברים לקונה, והמשכנתה (${fmt(q.loan)}) נפרעת מהמכירה.`,
  q.net >= 0 ? `מה שנשאר בחשבון: ${fmt(q.net)}.` : `המחיר לא מכסה את החוב: חסרים ${fmt(-q.net)}, ויורדים מהחשבון.`];
