// מסלול חיים — UI wording that is not engine text: labels of states, log lines, small helpers. Hebrew, written for the player.
import { L } from './store.js';

export const BG_NAME = Object.fromEntries(L.openings.BACKGROUNDS.map((b) => [b.id, b.name]));
export const BG_LINE = {
  rich: 'כסף בצד וקשרים, יחד עם ציפיות ותנאים של המשפחה.',
  middle: 'בית יציב ועזרה מוגבלת. רוב הדרך עליך.',
  poor: 'מעט כסף, ולפעמים התחייבות לבית. נקודת הפתיחה קשה יותר; הכישורים והחלום לא תלויים בה.',
};
/** The player's Hebrew form for this layer's own strings: gg(st)('זכר|נקבה|ניטרלי') (lang.js; the engine's texts are already rendered). */
export const gg = (st) => (body) => L.lang.g(st, body);
/** The name of a job as the screen says it: in the player's form when the job has one (`title: 'זכר|נקבה'`); `name` is what the ledger keeps. */
export const jobName = (j, form) => (!j ? '' : j.title ? L.lang.pick(j.title, form || 'n') : j.name);
export const jobNameOf = (st, j) => jobName(j, L.lang.formOf(st));
export const GENDERS = [['n', 'בלי מגדר', 'בשתי הלשונות'], ['f', 'בלשון נקבה', 'את, מוכנה'], ['m', 'בלשון זכר', 'אתה, מוכן']];
export const SQUARE_ICON = { calm: '🏠', errand: '🧾', news: '📰', refund: '💸', people: '👋', shop: '🏪', college: '🎓', realty: '🏢', bank: '🏦', career: '💼', ptn: '🤝', staffday: '🧑‍🍳', branchday: '🏬', hom: '🏡', exp: '🚢', sup: '📦', rec: '📉', lic: '📋', fx: '💷', fr: '🏷️', cm: '🏬', fam: '👨‍👩‍👧', vo: '🌎', ql: '🎌', hd: '🏦', cy: '🦘', rm: '🧑‍💻', lg: '🌱' };
export const LIFESTYLE = { frugal: 'חסכונית', normal: 'רגילה', comfortable: 'נוחה' };
export const HOUSING = { family: 'אצל המשפחה', rent: 'דירה בשכירות', room: 'חדר בדירת שותפים', own: 'דירה בבעלותך' };      // [ch7] own
export const SOURCE = { owner: 'כך נאמר לך בחנות', seen: 'ראית בעצמך', checked: 'נבדק בידי בעל מקצוע' };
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
export const LOAN_NO = {
  amount: 'הסכום קטן מדי (המינימום ₪1,000).', months: 'מספר החודשים מחוץ לטווח שהבנק מציע.', arrangement: 'אין אשראי חדש כל עוד הסדר חוב פעיל.',
  record: 'עוד לא עברה חצי שנה מסיום הסדר החוב.', 'too-many-loans': 'יש כבר שלוש הלוואות פעילות.', arrears: 'יש חשבון שלא שולם או תשלום הלוואה שלא שולם.',
  'no-income': 'אין הכנסה מעבודה.', tenure: 'הוותק בעבודה קצר מדי, ואין ערב מהמשפחה.', 'too-large': 'הסכום גדול מדי ביחס לשכר.', dti: 'ההחזר החודשי גבוה מדי ביחס לשכר.',
};
/** A line of state.log → Hebrew for "מה קרה" (null = not shown here; money lines are already in the time summary). */
export function logLine(e, logForm = 'n') {
  const job = (id) => jobName(L.jobById(id), logForm) || id;
  switch (e.t) {
    case 'hired': return '🎉 התקבלת לעבודה: ' + job(e.d) + '. השכר הראשון יגיע ביום המשכורת הבא.';
    case 'advance': return 'קיבלת מהעבודה החדשה מקדמה של ' + L.money.fmt(Math.abs(e.d || 0)) + ' על חשבון המשכורת הראשונה. המשכורת הראשונה תהיה קטנה בדיוק בסכום הזה.';
    case 'laid-off': return 'פוטרת מהעבודה (' + job(e.d) + '). החודש הזה עוד משולם.';
    case 'quit': return 'הודעת על עזיבה. החודש הזה עוד משולם.';
    case 'raise': return 'קיבלת העלאה שנתית בשכר.';
    case 'shock': return 'הוצאה לא צפויה החודש: ' + L.money.fmt(Math.abs(e.d || 0)) + '.';
    case 'loan-missed': return 'תשלום של הלוואה לא שולם במלואו החודש.';
    case 'loan-closed': return 'הלוואה נפרעה עד הסוף.';
    case 'loan-new': return 'הלוואה חדשה נכנסה לחשבון.';
    case 'loan-refused': return 'הבנק סירב לבקשת ההלוואה' + (LOAN_NO[e.d] ? ': ' + LOAN_NO[e.d] : '.');
    case 'lifestyle-refused': return 'רמת החיים שביקשת לא אושרה כרגע.';
    case 'plan-rejected': return 'תוכנית הזמן שביקשת לא התקבלה. הפירוט במסך "תוכנית".';
    case 'low-energy': return 'האנרגיה נמוכה. כדאי להשאיר בלוק פנוי בחודש הבא.';
    case 'burnout-drop': return 'התחלת את החודש בלי אנרגיה, ולכן ויתרת על פעילות אחת.';
    case 'unpaid-leave': return 'חודש בלי שכר: ויתרת על העבודה כדי להתאושש.';
    case 'arrangement-start': return 'החובות אוחדו להסדר חוב אחד עם תשלום חודשי קבוע.';
    case 'arrangement-end': return 'הסדר החוב שולם עד הסוף.';
    case 'moved': return 'עברת לחדר זול יותר.';
    case 'moved-room': return 'עברת לחדר בדירת שותפים. השכירות ירדה ב־' + L.money.fmt(Math.abs(e.d || 0)) + ' לחודש.';
    case 'moved-rent': return 'עברת לדירה משלך. השכירות עלתה ב־' + L.money.fmt(Math.abs(e.d || 0)) + ' לחודש.';
    case 'move-refused': return 'המעבר שביקשת לא התבצע (אי אפשר לעבור מבית המשפחה, למקום שכבר גרים בו, או לדירה יקרה יותר בזמן הסדר חוב).';
    case 'arrangement-more': return 'חובות חדשים צורפו להסדר החוב, והוא נפרס מחדש.';
    case 'arrangement-fold': return 'חשבונות שלא שולמו צורפו להסדר החוב, בלי עמלה נוספת.';
    case 'arrangement-missed': return 'תשלום של הסדר החוב לא שולם החודש. הריבית שלו נוספה לחוב.';
    case 'debt-capped': return 'חלק מהחוב שמעל התקרה נמחק: ' + L.money.fmt(Math.abs(e.d || 0)) + '.';
    case 'advisor-grant': return '🎁 אבן דרך: קיבלת שאלה נוספת ליועץ.';
    case 'chapter-open': return '🏁 הפרק הראשון הושלם: מספיק יעדים מתקיימים יחד, והפרק הבא נפתח.';
    case 'goal-lost': return 'יעד שהושג הפסיק להיספר. הוא יחזור כשהתנאי שלו יתקיים שוב.';
    case 'goal-regained': return 'יעד שאבד חזר להיספר.';
    case 'sick-days': return 'ימי מחלה: התחלת את החודש בלי אנרגיה, והשכר של החודש ירד.';
    case 'business-bought': return 'קנית חנות.';
    case 'business-closed': return 'החנות נסגרה.';
    case 'stake-bought': return 'נכנסת לשותפות בדוכן.';
    case 'stake-season': return 'עונה של הדוכן הסתיימה.';
    case 'stake-closed': return 'יצאת מהשותפות בדוכן.';
    case 'rules-upgraded': return 'החיים האלה עברו לכללים החדשים של המשחק.';
    case 'story-turn': return null;
    case 'story-card': return 'משהו חדש קרה — יש כרטיס שמחכה לתשובה שלך.';
    case 'business-month': return (e.d >= 0 ? 'החנות סיימה חודש ברווח של ' : 'החנות סיימה חודש בהפסד של ') + L.money.fmt(Math.abs(e.d)) + '.';
    default: return L.worldLogLine ? L.worldLogLine(e) : null;      // study, promotion, property, the fund, a collapse (globe/model.js)
  }
}
export const chanceText = (bp) => 'כ־' + Math.round(bp / 500) * 5 + '%';
export const netOf = (st, job, hours = 'full') => L.netPay(L.grossFor(L.money.indexed(L.money.S(job.gross), st.macro.cpiPpm), hours));
