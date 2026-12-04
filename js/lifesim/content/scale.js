// מסלול חיים — the Hebrew words of chapter 15, "שוק גדול" (sim/scale.js). DATA + small pure text builders; no state.
// Nothing here is advice and nothing promises a result: a sheet says what a step costs, what each way of paying asks, what a clause does and does not protect, and the player decides. The investor, the bank, the distributor and the lawyer
// are ordinary people at ordinary companies: no real brand, no word about a country's people. A sheet reaches the screen as written (impersonal wording, G11). Every number is a game assumption (הנחת סימולציה).
import { fmt } from '../money.js';

export const pc = (bp) => (bp / 100).toFixed(bp % 100 ? (bp % 10 ? 2 : 1) : 0).replace(/\.0+$/, '') + '%';
export const usd = (c) => '$' + String(Math.round(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const rateText = (ppm) => (ppm / 1000000).toFixed(2) + ' ₪ לדולר';
const mon = (n) => (n === 1 ? 'חודש' : n === 2 ? 'חודשיים' : `${n} חודשים`);
export const LEVEL_NAME = Object.freeze(['עוד אין פעילות בארה"ב', 'נקודת מכירה קטנה בארה"ב', 'צוות ומחסן בארה"ב', 'פעילות מלאה בארה"ב']);
export const FIN_NAME = Object.freeze({ own: 'מהחשבון, לאט', debt: 'הלוואה מהבנק', equity: 'משקיע שמצטרף' });
export const KIND_CLAIM = Object.freeze(['לקוח טוען שמשלוח הגיע לא כמו שסוכם', 'סוכן שעבד איתך בעבר דורש עמלה שלדעתו חסרה', 'ספק מקומי טוען שהזמנה בוטלה בלי הודעה מראש']);
export const PHASE = Object.freeze({ none: 'עוד אין פעילות בארה"ב', live: 'פעילות בארה"ב', sold: 'הפעילות בארה"ב נמכרה' });

/** The sheet of a step up. q = sim/scale.js stepQuote(). */
export function stepLines(q) {
  const L = [];
  L.push(`${LEVEL_NAME[q.L]}: מכירות של עד ${fmt(q.sales)} בחודש כשהפעילות בשלה, אחרי שלושה חודשי הרצה. ההקמה עולה ${fmt(q.base)} ועמלת המרה של ${fmt(q.fee)}, ואת הכסף הזה לא מקבלים בחזרה. הכול בדולרים, והשער זז.`);
  if (q.fin === 'own') L.push(`תשלום מהחשבון: ${fmt(q.total)} עכשיו. אין חוב, אין התחייבות לאף אחד, ואין מי שמחליט יחד איתך. מה שיוצא מהחשבון לא נשאר שם לימים קשים.`);
  if (q.fin === 'debt') {
    L.push(`הלוואה מהבנק: ${fmt(q.P)} (${pc(7000)} מההקמה), עמלה ${fmt(q.arr)}. מהחשבון יוצאים ${fmt(q.down)}. ריבית: פריים ועוד ${pc(q.spr)} (היום ${pc(q.rateBp)} בשנה, והיא זזה עם הפריים). ${q.months} תשלומי קרן שווים, הראשון עם הריבית: ${fmt(q.first)}.`);
    L.push(`תנאים (קובננטים): כל שלושה חודשים הבנק בודק שני דברים. האחד: הרווח התפעולי של הרבעון מכסה את התשלומים על ההלוואה פי ${(q.cov / 10000).toFixed(2)}. השני: בחשבון נשארים לפחות ${q.cashM} חודשי הוצאות של הבית. בדיקה שנכשלה היא אזהרה. אחרי שתיים ברצף הבנק יכול להעלות את הריבית על ההלוואה, או לדרוש את כל ההלוואה מיד. מה שלא משלמים נהיה חשבון שלא שולם.`);
  }
  if (q.fin === 'equity') {
    L.push(`משקיע שמצטרף: משלם ${fmt(q.put)} (חצי מההקמה) תמורת ${pc(q.shareBp)} מהפעילות. שווי לפני ההשקעה, לפי הרווח הצפוי: ${fmt(q.pre)}. עלות עורך דין להסכם: ${fmt(q.deal)}. מהחשבון יוצאים ${fmt(q.down)}.`);
    L.push(`מה זה אומר: המשקיע מקבל ${pc(q.shareBp)} מהרווח של כל חודש, גם אם הפעילות גדלה. יש לו מושב בדירקטוריון: חוב חדש ומפיץ בלעדי צריכים את האישור שלו. העדפת נזילות: אם הפעילות נמכרת, המשקיע מקבל קודם בחזרה את מה ששילם (${fmt(q.pref)}), או את החלק שלו מהמחיר אם זה יוצא יותר, ורק אחר כך מתחלק השאר.`);
    L.push(`אבן דרך: ${mon(q.mileMonths)} אחרי ההשקעה הפעילות צריכה למכור לפחות ${fmt(q.mile)} בחודש. אם לא, המשקיע מקבל עוד ${pc(q.ratchetBp)} מהפעילות. אפשר לקנות את החלק בחזרה בכל רגע: המחיר הוא הגבוה מבין ${fmt(q.buy)} לבין החלק שלו בשווי של אותו יום.`);
  }
  return L;
}
export function loanLines(l, primeBp, cashM) {
  const L = [`נשאר להחזיר ${fmt(l.rem)}, עוד ${l.left - l.k} תשלומים. ריבית: פריים ועוד ${pc(l.spr + l.raised)} (עכשיו ${pc(primeBp + l.spr + l.raised)} בשנה).`];
  L.push(`בדיקת הבנק כל שלושה חודשים: הרווח התפעולי של הרבעון פי ${(l.cov / 10000).toFixed(2)} מהתשלומים, ולפחות ${cashM} חודשי הוצאות בחשבון. ${l.br > 0 ? 'הבדיקה האחרונה נכשלה: זו אזהרה. עוד בדיקה שנכשלת והבנק פועל.' : l.last && l.last.ok ? 'הבדיקה האחרונה עברה.' : 'עוד לא נבדק.'}`);
  return L;
}
export function eqLines(i) {
  return [`המשקיע מחזיק ${pc(i.bp)} מהפעילות ומקבל כל חודש את החלק שלו מהרווח (עד עכשיו ${fmt(i.paid)}). הוא שילם ${fmt(i.put)} והעדפת הנזילות שלו היא הסכום הזה.`,
    i.met === true ? 'אבן הדרך נבדקה והושגה.' : i.met === false ? 'אבן הדרך לא הושגה, ולכן החלק שלו גדל.' : 'אבן הדרך עוד לא נבדקה.'];
}
export function distLines(q) {
  if (q.end) return [q.ex && q.pen > 0 ? `יציאה מהמפיץ הבלעדי לפני סוף התקופה עולה ${fmt(q.pen)}, שישה חודשי עמלה, ואחריה אפשר לעבוד עם מפיץ אחר או לבד.` : 'יציאה מהמפיץ בהודעה: בלי קנס.'];
  const L = [`${q.ex ? 'מפיץ בלעדי' : 'מפיץ רגיל'} בארה"ב: מכירות גבוהות ב־${pc(q.reachBp)}, והוא לוקח ${pc(q.marginBp)} מהמכירות. הוא גם מכסה חלק מהצוות והמשרד: העלות הקבועה יורדת ב־${pc(q.cutBp)}. עורך דין להסכם: ${fmt(q.fee)}.`];
  L.push(q.ex ? `בלעדי: ${q.term} חודשים בלי אפשרות למכור דרך אחר, ויציאה מוקדמת עולה ${q.penalty} חודשי עמלה. המשקיע, אם יש, צריך לאשר.` : `רגיל: בלי תקופה קבועה, אפשר לסיים בהודעה בלי קנס, ואפשר גם למכור בדרכים אחרות. העמלה גבוהה יותר.`);
  L.push('המכירות עולות, אבל חלק גדול מהעלייה הולך למפיץ. מה שנשאר בסוף הוא הרווח, לא המכירות.');
  return L;
}
export function claimLines(q) {
  const L = [`${KIND_CLAIM[q.kind]}. הדרישה: ${fmt(q.claim)} (בדולרים, לפי השער של היום). זו מחלוקת מסחרית רגילה, ויש עוד ${mon(q.due)} לענות לפני שהיא נסגרת מעצמה בתנאים הקשים ביותר.`];
  if (q.mode === 'settle') L.push(`פשרה: משלמים עכשיו ${fmt(q.settle)} ועוד ${fmt(q.lawyer)} לעורך דין, ${fmt(q.now)} בסך הכול, והעניין נסגר.${q.reserve > 0 ? ` הקרן המשפטית (${fmt(q.reserve)}) משלמת קודם.` : ''}`);
  else L.push(`להילחם: עורך דין עולה ${fmt(q.lawyer)} עכשיו, והפסק מגיע בעוד ${mon(q.verdict)}. פסק שהוא לטובתך: לא משלמים על הדרישה (שכר הטרחה לא חוזר). פסק נגדך: משלמים ${fmt(q.lose)}, יותר מהדרישה. ההכרעה נקבעת מראש מהנתונים, ואי אפשר לשנות אותה בטעינה מחדש.${q.reserve > 0 ? ` הקרן המשפטית (${fmt(q.reserve)}) משלמת קודם.` : ''}`);
  return L;
}
export function exitLines(q) {
  const L = [`מכירת הפעילות בארה"ב: מחיר ${fmt(q.sale)} (שנה של הרווח התפעולי של הרבעון האחרון, כפול מכפיל קבוע), עמלה ${fmt(q.fee)}. הסכום נמוך ממה שההקמה עלתה, כי מה שהוקם לא נמכר בעלותו.`];
  if (q.loan > 0) L.push(`ההלוואה מהבנק (${fmt(q.loan)}) נפרעת קודם מהמחיר.`);
  if (q.put > 0) L.push(`המשקיע מקבל ${fmt(q.invPay)}: הגבוה מבין מה ששילם (${fmt(q.pref)}) לבין החלק שלו (${fmt(q.invShare)}), ואם המחיר נמוך מזה, כל מה שנשאר.`);
  L.push(`לחשבון נכנסים ${fmt(Math.max(0, q.delta))}${q.delta < 0 ? ` (חסר ${fmt(-q.delta)} שיוצא מהחשבון)` : ''}.${q.reserve > 0 ? ` הקרן המשפטית (${fmt(q.reserve)}) חוזרת לחשבון.` : ''} אחרי המכירה אי אפשר לפתוח שוב.`);
  return L;
}
export function buyLines(q) {
  return [`קנייה בחזרה של ${pc(q.shareBp)} מהמשקיע: ${fmt(q.price)} (הגבוה מבין ${pc(13000)} ממה ששילם, ${fmt(q.put)}, לבין החלק שלו בשווי של היום, ${fmt(q.share)}), ועוד ${fmt(q.deal)} לעורך דין.`, 'אחרי הקנייה אין משקיע, אין מושב בדירקטוריון, ואין עוד חלק ברווח. מה ששולם מעל הסכום המקורי הוא עלות.'];
}
export function repayLines(q) {
  return [`החזר מוקדם של ${fmt(q.amt)} מההלוואה${q.part === 'all' ? ' (כולה)' : ''}, ועמלה של ${fmt(q.fee)}. ${q.rem > 0 ? `נשארים ${fmt(q.rem)}, והתשלום החודשי נשאר כמו שהיה, אז ההלוואה נגמרת מוקדם יותר.` : 'ההלוואה נסגרת, ואין עוד בדיקות של הבנק.'}`, 'ההחזר מקטין את החוב ואת הריבית, אבל מוציא כסף מהחשבון, ואת הבדיקה של הבנק על מזומן בודקים אחרי זה.'];
}
