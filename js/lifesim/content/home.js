// מסלול חיים — the Hebrew words of chapter 7 ("בית"), sim/home.js. DATA + small pure text builders; no state.
// Every number on a sheet is a number of the game ("הנחת סימולציה"): prices, the purchase-tax rule, the agent's fee and the three mortgage
// tracks are simplified. Nothing here recommends a product or a choice: the sheets show both sides in numbers and the player decides.
// The texts reach the screen through the board decisions (printed as written), so they carry no second-person verb forms of the player.
import { fmt } from '../money.js';

export const TRACK = Object.freeze({ prime: 'prime', fixed: 'fixed', cpi: 'cpi' });
const pc = (bp) => (bp / 100).toFixed(bp % 100 ? (bp % 10 ? 2 : 1) : 0).replace(/\.0+$/, '') + '%';
export const pct = pc;
/** The name of a track as the bank would write it. */
export const trackName = (t, spreadBp = 0) => (t === 'prime' ? `פריים ועוד ${pc(spreadBp)}` : t === 'fixed' ? 'ריבית קבועה לא צמודה' : 'צמודה למדד');
export const TRACK_SHORT = Object.freeze({ prime: 'פריים', fixed: 'קבועה', cpi: 'צמודה למדד' });
/** Plain words for what each track is and what it risks. */
export const TRACK_TEXT = Object.freeze({
  prime: 'הריבית היא הפריים של היום ועוד תוספת קבועה. הפריים משתנה במשק כל כמה חודשים, וההחזר החודשי משתנה איתו: עולה כשהוא עולה, יורד כשהוא יורד.',
  fixed: 'הריבית נקבעת ביום החתימה ולא משתנה עד סוף התקופה, וההחזר החודשי ידוע מראש. את הוודאות משלמים בריבית התחלתית גבוהה יותר.',
  cpi: 'הריבית נמוכה יותר, אבל כל חודש החוב מתעדכן לפי עליית המחירים (המדד): כשהמחירים עולים, החוב וההחזר עולים איתם, וגם כשכבר שילמת חלק.',
});
export const MONTHS_NAME = Object.freeze({ 180: '15 שנה', 240: '20 שנה', 300: '25 שנה' });
export const KIND_ICON = Object.freeze({ small: '3', regular: '4' });
export const END = Object.freeze({ sold: 'הדירה נמכרה והמשכנתה נפרעה.', forced: 'הדירה נמכרה במכירה מהירה כדי לפרוע את המשכנתה.' });

/** One mortgage track as a short comparison line: rate now, monthly payment, and what moves it. */
export function trackLine(q) {
  return `${trackName(q.track, q.spreadBp)}: ריבית ${pc(q.rateBp)}, החזר ${fmt(q.payment)} בחודש`;
}
/** The lines of the confirmation sheet of a purchase (what leaves the account, what the loan is, and the other side of renting). q = home.quote(). */
export function buyLines(q) {
  const L = [];
  L.push(`${q.offer.name}. מחיר ${fmt(q.price)}${q.discount > 0 ? ` (אחרי הנחה של ${fmt(q.discount)} על הליקוי שנמצא בבדיקה)` : ''}.`);
  L.push(`מהחשבון יוצאים עכשיו ${fmt(q.cash)}: הון עצמי ${fmt(q.down)} (${pc(q.downBp)} מהמחיר), מס רכישה ${fmt(q.tax)}, עורך דין ${fmt(q.lawyer)}, תיווך ${fmt(q.agent)}, הובלה ושיפוצים קטנים ${fmt(q.move)}.`);
  if (q.owed > 0) {
    L.push(`משכנתה: ${fmt(q.owed)} ל־${MONTHS_NAME[q.months] || q.months / 12 + ' שנה'}, מסלול "${trackName(q.track, q.spreadBp)}", ריבית ${pc(q.rateBp)}. ההחזר החודשי ${fmt(q.payment)}.`);
    L.push(TRACK_TEXT[q.track]);
    L.push(q.track === 'prime' ? `אם הפריים יעלה ב־${pc(q.riseBp)}, ההחזר יהיה ${fmt(q.paymentRise)} בחודש.` : q.track === 'fixed' ? 'אם הפריים יעלה, ההחזר לא משתנה. אם הוא יירד, גם.' : `אם המדד יעלה ${pc(q.cpiYearBp)} בשנה, הקרן תגדל בשנה הראשונה בכ־${fmt(q.cpiGrowth)}, וההחזר החודשי יעלה בהתאם.`);
  } else L.push('בלי משכנתה: כל המחיר שולם מההון העצמי.');
  L.push(`עלויות הבית כל חודש: ${fmt(q.running)} (ועד בית, ארנונה וביטוח מבנה), וההחזר, יחד ${fmt(q.running + q.payment)}. שכר הדירה היום: ${fmt(q.rentNow)}.`);
  L.push('הבית לא מכניס שכר דירה: הוא חוסך אותו. מחירי דירות עולים ויורדים עם השוק, והבית נספר בשווי הנקי לפי מה שמכירה היום הייתה משאירה.');
  L.push('הכול כאן הנחת סימולציה, לא ייעוץ: המשחק מראה מספרים, וההחלטה שלך.');
  return L;
}
export const RENT_LINES = (q) => [
  `להמשיך לשכור. ההחלטה נרשמת, עם המספרים של ${q.offer.name} כבסיס להשוואה.`,
  `שכר דירה היום: ${fmt(q.rentNow)}. הבית היה עולה ${fmt(q.running + (q.payment || 0))} בחודש (החזר, ועד בית, ארנונה וביטוח), ועוד ${fmt(q.cash)} מראש.`,
  'שכירות היא לא "כסף שהולך לאיבוד" וקנייה היא לא "כסף שנשאר": זו בחירה בין שני סוגי עלות וסיכון. ההחלטה הזאת נשארת פתוחה, וכל חודש אפשר לחזור אליה.',
];
export const REFI_LINES = (r) => [
  `מחזור משכנתה: סוגרים את ההלוואה הקיימת (${fmt(r.balance)}) ופותחים חדשה באותו סכום ובאותה תקופה שנשארה (${r.months} חודשים), במסלול "${trackName(r.track, r.spreadBp)}".`,
  `ריבית היום במסלול הזה: ${pc(r.rateBp)} (עכשיו ${pc(r.rateOld)}). ההחזר החודשי: ${fmt(r.payment)} (עכשיו ${fmt(r.paymentOld)}).`,
  `עמלת המחזור: ${fmt(r.fee)}. אפשר לעשות מחזור פעם אחת בלבד לכל בית.`,
  r.paymentOld > r.payment ? `ההחזר יורד ב־${fmt(r.paymentOld - r.payment)} בחודש, ועמלה של ${fmt(r.fee)} מחזירה את עצמה אחרי כ־${Math.ceil(r.fee / (r.paymentOld - r.payment))} חודשים, אם הריבית נשארת כך.` : 'ההחזר לא יורד. מחזור כזה עולה עמלה וקונה בעיקר שינוי של סוג הסיכון.',
];
export const SELL_LINES = (q, listing) => [
  `מכירת הדירה: ${listing.quick ? 'מכירה מהירה, חודש אחד, ב־92% מהשווי' : `מכירה רגילה: ${listing.range[0] === listing.range[1] ? listing.range[0] : listing.range[0] + '–' + listing.range[1]} חודשים עד שמוצאים קונה`}.`,
  `מהמחיר (${fmt(q.price)}) יורדים תיווך (${fmt(q.agent)}) ועורך דין (${fmt(q.lawyer)}); בלי מס על רווח, כי זו דירה יחידה (הנחת סימולציה). המשכנתה (${fmt(q.loan)}) נפרעת מהמכירה.`,
  `נשארים בחשבון ${fmt(q.net)}${q.net < 0 ? ' — כלומר חסר כסף לסגור את המשכנתה' : ''}. אחרי המכירה חוזרים לשכור, וצריך להוציא על הובלה.`,
];
/** Kind names of the postings of this chapter (content/ledger_kinds.js has their Hebrew). */
export const HOME_KINDS = Object.freeze({ 'home-move': 'מעבר דירה', 'home-repair': 'תיקון בבית', 'home-refi': 'מחזור משכנתה', 'loan-index': 'הצמדה למדד' });
