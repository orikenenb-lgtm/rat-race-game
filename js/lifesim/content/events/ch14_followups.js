// מסלול חיים — chapter 14 follow-ups. DATA ONLY (see ch13_followups.js). Five cards that come after something the player did: the brochures of the hall, the annex that was read, the trip to a unit, the report of a failed audit, the references of an operator.
// Same rules as ch14_base.js: a card never prints a price, a rate or a date, never promises what a franchise or a licence will bring, and never says what the right thing to do is.
export const CH14_FOLLOWUPS = Object.freeze([
  { id: 'c14_after_expo', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'שלוש חוברות על השולחן', cast: [],
    when: { need: ['chapter>=14'] },
    context: 'שלוש חוברות מהתערוכה על השולחן. אחרי כמה ימים רואים שהן אומרות את אותו דבר בשלוש צורות: שם, הדרכה, תמיכה, ואחוז. מה שמבדיל ביניהן כתוב בשורה קטנה: מי מחויב לקנות ממי, ובכמה.',
    choices: [
      { id: 'compare', kind: 'check', label: 'לכתוב עמודה לכל חוברת', later: 'שלוש עמודות על דף. בשורה של הספקים המחייבים המספרים שונים הכי הרבה, ובה גם הכי קל לא להסתכל.', effects: [{ time: 1 }] },
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס "זיכיון"', later: 'ההצעה של בעל מותג אחד, עם מה שהיא עולה לכל גודל וסעיף. אין בה השוואה לאחרים, וזה חלק מהסיבה לשבת עם החוברות.', effects: [] },
      { id: 'drop', kind: 'postpone', label: 'לזרוק שתיים ולהשאיר אחת', later: 'חוברת אחת על השולחן. מה שנזרק כבר לא יפתיע.', effects: [] },
    ], wait: 1, default: 'drop' },

  { id: 'c14_after_annex', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'שלוש שאלות על דף', cast: [],
    when: { need: ['chapter>=14'] },
    context: 'אחרי הקריאה נשארו שלוש שאלות על דף: מה קורה אם הספק מעלה מחיר, מה נחשב "כשל חמור", ומה קורה לציוד ולמלאי בסוף. שלוש שאלות הוגנות. את התשובות אפשר לקבל לפני החתימה, והן חלק מהשיחה ולא חלק מההסכם עד שמכניסים אותן אליו.',
    choices: [
      { id: 'ask', kind: 'other', label: 'לשלוח את שלוש השאלות במייל', later: 'התשובה מגיעה אחרי יומיים: שתי תשובות ברורות, ואחת שאומרת "לפי שיקול דעת". גם זה מידע.', effects: [{ time: 1 }] },
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס בלוח', later: 'אותה הצעה עם המספרים של היום, והביקורת, והקנס. מה שלא בכרטיס נשאר בנספח.', effects: [] },
      { id: 'keep', kind: 'postpone', label: 'להשאיר את השאלות לפגישה', later: 'הדף נשאר בתיק. בפגישה אפשר לשאול ישר.', effects: [] },
    ], wait: 1, default: 'keep' },

  { id: 'c14_after_trip', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'מה נשאר מהנסיעה', cast: [],
    when: { need: ['chapter>=14'] },
    context: 'מהנסיעה נשארו תמונות, חולצה עם לוגו וחשבון קטן של מלון. וגם מספר אחד שהמנהל הראה, של החודש החלש. אפשר לחשוב עליו כמו על כל מספר שנאמר ליד הקפה: יפה לשמוע, וחשוב לבדוק.',
    choices: [
      { id: 'weak', kind: 'check', label: 'לשאול איך המספר נראה בשנה אחרת', later: 'בשנה אחרת, בהאטה, החודש החלש יצא נמוך יותר, וגם אז התמלוגים נגבו. הכול כתוב, ואף אחד לא הסתיר.', effects: [{ time: 1 }] },
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס ולהשוות', later: 'ההצעה, אחרי הנסיעה, נראית אחרת במעט: אותם מספרים, והפעם עם פנים.', effects: [] },
      { id: 'sleep', kind: 'postpone', label: 'להשאיר את זה ללילה', later: 'הבוקר כמעט תמיד חד יותר מהערב.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c14_audit_failed', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'דוח הביקורת', cast: [],
    when: { need: ['chapter>=14', 'fr:fine'] },
    context: 'דוח הביקורת הגיע: כמה שורות שלא עברו, וקנס. בעל המותג כותב בנימוס שביקורת חוזרת תהיה בעוד שלושה חודשים, ושאם גם היא תיכשל, ההסכם יסתיים. אין כאן עניין אישי: זה נוהל. יש שלושה חודשים להשלים מה שחסר.',
    choices: [
      { id: 'fix', kind: 'other', label: 'לתקן מה שחסר ולעבוד לפי המלא', later: 'רשימה על הקיר, וסימון ליד כל שורה. מעכשיו הסטנדרט המלא, והכרטיס מראה את העלות. הביקורת החוזרת בודקת חצי שנה, ולא יום.', effects: [{ time: 2 }, { fr: ['std', 'full'] }] },
      { id: 'read', kind: 'check', label: 'לקרוא את הדוח שוב ולהבין בדיוק מה', later: 'כל שורה כתובה עם הסעיף שלה. שתיים מהן חדות, שתיים קטנות. אחרי הקריאה הרשימה ברורה יותר, והפחד קטן ממנה.', effects: [{ time: 1 }] },
      { id: 'ask', kind: 'other', label: 'לבקש הסבר על שורה אחת', later: 'המענה מגיע בדף אחד: השורה נשארת, וההסבר נוסף. זה לא ערעור, זו הבנה.', effects: [{ time: 1 }] },
    ], wait: 1, default: 'read' },

  { id: 'c14_after_check', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'ההפניות הגיעו', cast: [],
    when: { need: ['chapter>=14', 'fr:opoffer|fr:op', 'fr:checked'] },
    context: 'ההפניות על המפעיל הגיעו, והן בכרטיס "זיכיון". הן לא מבטיחות כלום: הן מספרות איך המפעיל עבד עם אחרים עד היום. זה עוזר, ואין בזה ביטחון. מי שעבד יפה עד עכשיו יכול להתחיל לאחר, ומי שאיחר יכול להשתפר.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולהחליט שם', later: 'הפניות, תנאים ומה עולה כל גודל, על דף אחד. ההחלטה אותה החלטה, עם יותר מידע.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'להשאיר את זה ללילה', later: 'ההפניות לא ברחו. גם המפעיל לא.', effects: [] },
      { id: 'no', kind: 'decline', label: 'להודות לו ולדחות', later: 'תשובה קצרה ונעימה. אם משהו ישתנה, יש לו את המספר.', effects: [{ fr: ['opskip'] }] },
    ], wait: 1, default: 'sleep' },
]);
