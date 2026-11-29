// מסלול חיים — UI wording that is not engine text: labels of states, log lines, small helpers. Hebrew, written for the player.
import { L } from './store.js';

export const BG_NAME = Object.fromEntries(L.openings.BACKGROUNDS.map((b) => [b.id, b.name]));
export const BG_LINE = {
  rich: 'כסף בצד וקשרים, יחד עם ציפיות ותנאים של המשפחה.',
  middle: 'בית יציב ועזרה מוגבלת. רוב הדרך עליך.',
  poor: 'מעט כסף, לפעמים התחייבות לבית — וניסיון עבודה אמיתי.',
};
export const SQUARE_ICON = { calm: '🏠', errand: '🧾', news: '📰', refund: '💸', people: '👋', shop: '🏪' };
export const LIFESTYLE = { frugal: 'חסכונית', normal: 'רגילה', comfortable: 'נוחה' };
export const HOUSING = { family: 'אצל המשפחה', rent: 'חדר בשכירות' };
export const SOURCE = { owner: 'הבעלים אומר/ת', seen: 'ראית בעצמך', checked: 'נבדק על ידי איש מקצוע' };
export const SOURCE_ICON = { owner: '🗣', seen: '👁', checked: '✔' };
export const FLOW_NAME = { 'board-ready': 'הלוח מוכן', rolling: 'הקוביות מתגלגלות', moving: 'הכלי זז', landing: 'נחיתה', 'scene-loading': 'נכנסים למקום',
  'scene-active': 'בתוך הסצנה', dialogue: 'שיחה', confirm: 'מחכה לאישור שלך', applying: 'מיישמים את ההחלטה', returning: 'חוזרים ללוח' };
export const SAVE_REASON = {
  corrupt: 'קובץ השמירה נקטע או שובש ואי אפשר לקרוא אותו.',
  checksum: 'קובץ השמירה השתנה מאז שנכתב (סכום הביקורת לא מתאים).',
  'not-ours': 'מה ששמור במקום של השמירה אינו שמירה של מסלול חיים.',
  newer: 'השמירה נוצרה בגרסה חדשה יותר של המשחק. הדף הזה ישן ממנה.',
  migration: 'השמירה מגרסה ישנה, וההמרה שלה לגרסה הנוכחית נכשלה.',
  invalid: 'השמירה נקראה, אבל הנתונים בה לא מתיישבים זה עם זה.',
  storage: 'הדפדפן לא מאפשר לקרוא את האחסון המקומי (אולי מצב פרטי או אחסון חסום).',
  resume: 'השמירה נקראה, אבל אי אפשר היה להמשיך ממנה בבטחה.',
};
/** A line of state.log → Hebrew for "מה קרה" (null = not shown here; money lines are already in the time summary). */
export function logLine(e) {
  const job = (id) => (L.jobById(id) || {}).name || id;
  switch (e.t) {
    case 'hired': return '🎉 התקבלת לעבודה: ' + job(e.d) + '. השכר הראשון יגיע ביום המשכורת הבא.';
    case 'laid-off': return 'פוטרת מהעבודה (' + job(e.d) + '). החודש הזה עוד משולם.';
    case 'quit': return 'הודעת על עזיבה. החודש הזה עוד משולם.';
    case 'raise': return 'קיבלת העלאה שנתית בשכר.';
    case 'shock': return 'הוצאה לא צפויה החודש: ' + L.money.fmt(Math.abs(e.d || 0)) + '.';
    case 'loan-missed': return 'תשלום של הלוואה לא שולם במלואו החודש.';
    case 'loan-closed': return 'הלוואה נפרעה עד הסוף.';
    case 'loan-new': return 'הלוואה חדשה נכנסה לחשבון.';
    case 'loan-refused': return 'הבנק סירב לבקשת ההלוואה.';
    case 'lifestyle-refused': return 'רמת החיים שביקשת לא אושרה כרגע.';
    case 'plan-rejected': return 'תוכנית הזמן שביקשת לא התקבלה. פרטים בלשונית "תוכנית החודש".';
    case 'low-energy': return 'האנרגיה נמוכה. כדאי להשאיר בלוק פנוי בחודש הבא.';
    case 'burnout-drop': return 'התחלת את החודש בלי אנרגיה, ולכן ויתרת על פעילות אחת.';
    case 'unpaid-leave': return 'חודש בלי שכר: ויתרת על העבודה כדי להתאושש.';
    case 'arrangement-start': return 'החובות אוחדו להסדר חוב אחד עם תשלום חודשי קבוע.';
    case 'arrangement-end': return 'הסדר החוב שולם עד הסוף.';
    case 'moved': return 'עברת לחדר זול יותר.';
    case 'story-card': return 'משהו חדש קרה — יש כרטיס שמחכה לתשובה שלך.';
    case 'business-month': return (e.d >= 0 ? 'החנות סיימה חודש ברווח של ' : 'החנות סיימה חודש בהפסד של ') + L.money.fmt(Math.abs(e.d)) + '.';
    default: return null;
  }
}
export const chanceText = (bp) => 'כ־' + Math.round(bp / 500) * 5 + '%';
export const netOf = (st, job, hours = 'full') => L.netPay(L.grossFor(L.money.indexed(L.money.S(job.gross), st.macro.cpiPpm), hours));
