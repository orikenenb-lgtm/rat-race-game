// מסלול חיים — the Hebrew words of the hard year of chapter 11 (sim/recession.js). DATA + small pure text builders; no state.
// Nothing here is advice and nothing promises a result: every number is a number of the game, and a sheet says what it is. A sheet reaches the screen as written (impersonal wording, G11).
// Respectful about work: a job that ends is told as something that happened to the job, never as a verdict on the person. No word about illness, death or an accident.
import { fmt } from '../money.js';

const pc = (bp) => (bp / 100).toFixed(bp % 100 ? 1 : 0).replace(/\.0$/, '') + '%';
export const PRIME_PLUS = (bp) => `פריים ועוד ${pc(bp)}`;

export const LINE_NAME = Object.freeze({ a: 'מסגרת קטנה · כחודשיים של הוצאות הבית', b: 'מסגרת גדולה · כארבעה חודשים של הוצאות הבית' });
/** The sheet of a committed credit line (a board decision prints it). q = sim/recession.js lineQuote(). */
export function lineLines(q) {
  const L = [];
  L.push(`מסגרת אשראי מחויבת: הבנק מתחייב לתת עד ${fmt(q.limit)}, ולא לצמצם אותה כשהוא מצמצם מסגרות אחרות. ${LINE_NAME[q.size]}.`);
  L.push(`עמלת פתיחה, חד־פעמית ולא חוזרת: ${fmt(q.open)}.`);
  L.push(`כל חודש עמלה על החלק שלא נוצל: עד ${fmt(q.commit)} בחודש. אם לא משתמשים במסגרת בכלל, העמלות הן כל מה שהיא עולה.`);
  L.push(`כשמשתמשים בה, הריבית היא ריבית המינוס הרגילה: ${PRIME_PLUS(q.spreadBp)}. המשיכה קורית מעצמה כשחשבון לא מכסה חיוב, ויש להחזיר אותה.`);
  L.push(`המסגרת בתוקף עד ${q.after} חודשים אחרי שההאטה נגמרת. הסכומים והעמלות הם הנחת סימולציה, לא הצעה של בנק אמיתי.`);
  L.push(q.windowLeft > 0 ? `הבנק עוד פותח מסגרות כאלה עוד ${q.windowLeft} ${q.windowLeft === 1 ? 'חודש' : 'חודשים'}. כשההאטה מתחילה, הוא מפסיק.` : 'זה החודש האחרון שבו הבנק פותח מסגרות כאלה.');
  return L;
}
export const LINE_CANCEL_SHEET = (l) => [`סגירת המסגרת של ${fmt(l.limit)}. עמלות שכבר שולמו לא חוזרות.`, 'אחרי הסגירה לא פותחים מסגרת חדשה באותה האטה, והגבול של המינוס חוזר לגודל הרגיל, שבזמן האטה קטן יותר.'];

/** The sheet of a request to wait (rent, a lease, a supplier). q = sim/recession.js askQuote(). */
export function askLines(q) {
  const L = [];
  L.push(`פנייה אל ${q.who} עם בקשה: להוריד ${pc(q.cutBp)} מהתשלום (${fmt(q.cut)} בחודש) במשך ${q.months} חודשים.`);
  L.push(`מה שנדחה חוזר: ${q.back} תשלומים חודשיים, ועוד ${pc(q.premBp)} על הסכום שנדחה. אם כל ${q.months} החודשים יאושרו, הדחייה ${fmt(q.deferred)} והתוספת ${fmt(q.prem)}.`);
  L.push('הצד השני יכול להסכים לכל הבקשה, לחלק ממנה, או לא להסכים. הוא לא ישנה את דעתו בפנייה שנייה, ולכן שואלים פעם אחת.');
  L.push('דחייה היא לא ויתור: התשלום חוזר, עם תוספת. היא קונה זמן, לא כסף.');
  return L;
}
export const ASK_RESULT = Object.freeze({
  no: (who) => `${who} לא מסכים להוריד. נשארים התנאים הרגילים.`,
  half: (who, m) => `${who} מסכים לחלק מהבקשה: ${m} חודשים של הנחה בתשלום, והדחייה חוזרת אחר כך עם התוספת.`,
  full: (who, m) => `${who} מסכים: ${m} חודשים של הנחה בתשלום, והדחייה חוזרת אחר כך עם התוספת.`,
});

export const STAFF_NAME = Object.freeze({ hours: 'לקצר משמרות בהסכמה', release: 'לסיים את העבודה של העובד', restore: 'להחזיר הכול כמו שהיה' });
export function staffLines(q) {
  const L = [];
  if (q.mode === 'hours') {
    L.push(`קיצור משמרות בהסכמה: שכר העובד יורד ב־${pc(q.cutBp)} (${fmt(q.saveWages)} בחודש), והעובד נשאר.`);
    L.push(`פחות שעות בחנות הן גם פחות מכירות: הערכה של ${pc(q.revBp)} מהמחזור (${fmt(q.loseRev)} בחודש) עד שההאטה נגמרת.`);
    L.push('כשההאטה נגמרת השעות והשכר חוזרים למה שהיו. אפשר גם להחזיר קודם.');
  } else if (q.mode === 'release') {
    L.push(`סיום העבודה של העובד: פיצויים של ${q.sevMonths} חודשי שכר, ${fmt(q.sev)}, ביום ההחלטה. אחרי זה אין שכר: ${fmt(q.saveWages)} בחודש פחות.`);
    L.push(`בלי עובד החנות מוכרת פחות: הערכה של ${pc(q.revBp)} מהמחזור (${fmt(q.loseRev)} בחודש). זו הערכה, לא הבטחה.`);
    L.push(`כשההאטה נגמרת מחזירים עובד: גיוס והכשרה עולים ${q.rehireMonths} חודשי שכר (${fmt(q.rehire)}), והניסיון שהיה לא חוזר מעצמו. זו הנחת סימולציה.`);
  } else {
    L.push(q.was === 'release' ? `החזרת עובד לחנות: גיוס והכשרה, ${fmt(q.rehire)}. השכר והמחזור חוזרים למה שהיו.` : 'חזרה לשעות המלאות: השכר והמחזור חוזרים למה שהיו.');
  }
  L.push('החלטה אחת בכל האטה, ועוד החלטה אחת להחזיר. אין כאן בחירה נכונה: מה שנחסך עכשיו מול מה שעולה אחר כך.');
  return L;
}

/** What the screens say of the downturn's phase. */
export const PHASE_TEXT = Object.freeze({
  soon: 'חדשות רעות באופק: ההאטה עוד לא התחילה, ויש חלון קצר להתכונן. אחר כך הבנק מצמצם והחוזים מתקשחים.',
  down: 'ההאטה כאן: הביקוש יורד, הפריים עולה והבנק מצמצם מסגרות.',
  after: 'ההאטה נגמרה. המשק מתאושש לאט, והבנק עוד זהיר כמה חודשים.',
});
export const LAYOFF_TEXT = Object.freeze({
  notice: (sev) => `המקום שבו עבדת קיצץ בתפקידים, והתפקיד שלך בין אלה שנסגרו. החודש הנוכחי משולם, ופיצויים של ${fmt(sev)} מגיעים היום (הנחת סימולציה: חודש שכר לכל שנת עבודה, לפחות חודש).`,
  none: 'המקום שבו עבדת קיצץ בתפקידים, והתפקיד שלך נשאר.',
});
