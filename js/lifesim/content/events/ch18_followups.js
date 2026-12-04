// מסלול חיים — chapter 18 follow-ups. DATA ONLY (see ch17_followups.js). Five cards that come after something the player did: the week in Tokyo, the five-year offer, a batch of returns, a customer's review, the quality check.
// Same rules as ch18_base.js: a card never prints a price, a rate or a date, never promises what a supplier, a contract or a check will bring, and never says what the right thing to do is.
export const CH18_FOLLOWUPS = Object.freeze([
  { id: 'c18_after_trip', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'מה נשאר מהשבוע בטוקיו', cast: [],
    when: { need: ['chapter>=18'] },
    context: 'מהשבוע נשארו כרטיסי ביקור, דוגמאות בתיק ושאלה אחת שחוזרת: מי מהם יעמוד מאחורי הסחורה גם בחודש הגרוע. אפשר לחשוב עליה במספרים: מה עולה כל דרך, כמה חוזר, ומה מחויבים בו.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס "איכות"', later: 'מה עולה לפתוח קו, איך הספקים שונים, ומה המוניטין עושה. אין בכרטיס המלצה, והמספרים מחכים.', effects: [] },
      { id: 'samples', kind: 'check', label: 'לעבור על הדוגמאות שהובאו', later: 'שלוש ערימות על השולחן. אחת מהן נראית זהה לשאר, ושעה אחר כך מתברר שהיא לא.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'להשאיר את זה ללילה', later: 'הבוקר כמעט תמיד חד יותר מהערב.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c18_after_five', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'אחרי השיחה על חמש שנים', cast: [],
    when: { need: ['chapter>=18', 'ql:branch'] },
    context: 'ההצעה לחמש שנים עדיין בהודעה של הספק. בינתיים הכמות נמכרת, החוזה ממשיך לפי התנאים שבכרטיס, והשאלה היא אם להתחייב לעוד שנים או להישאר גמיש. מי שמתחייב לטווח ארוך מרוויח מחיר ויציבות, ובתמורה אין לו היכולת לשנות כיוון כשהשוק זז.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס ולבדוק את החידוש', later: 'בכרטיס רואים את החוזה הפעיל, מה נשאר ממנו ומה החידוש עולה. חמש שנים אין שם: רק שנה, בכל פעם מחדש.', effects: [] },
      { id: 'note', kind: 'check', label: 'לרשום שאלות למפגש הבא', later: 'שלוש שאלות על דף: מה קורה בירידה בביקוש, מה קורה בשינוי שער, ומי משלם כשיש פגם. התשובות שוות יותר מהמחיר.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'להשאיר את זה לחודש הבא', later: 'כמה דברים נעשים טוב יותר אחרי חודש של נתונים.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c18_after_batch', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'חודש אחרי המשלוח שחזר', cast: [],
    when: { need: ['chapter>=18', 'ql:branch'] },
    context: 'הקופסאות נעלמו מהכניסה, אבל החשבון עדיין זוכר אותן. החזרות הן שורה בספרים, ועוד שורה שלא רואים: לקוחות שקנו מספקים אחרים, וכאלה שלא חזרו לשאול. אפשר לבדוק מה קרה אצל הספק, מה משתנה בקליטה, ואיך בכלל עוקבים אחרי מה שחוזר.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס "איכות"', later: 'החזרות, זיכויים והמוניטין החודש מול החודש הקודם. המספרים נוחים להשוואה.', effects: [] },
      { id: 'log', kind: 'check', label: 'להתחיל יומן של החזרות', later: 'עמוד אחד: תאריך, מוצר, סיבה. אחרי שלושה שבועות רואים שאותה סיבה חוזרת. זה כבר יותר ממה שהיה לפני.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'להשאיר את זה לשבוע הבא', later: 'כנראה החודש הבא יהיה שקט יותר. ואם לא, אז לפחות יהיה מה להשוות.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c18_after_review', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'מה קרה אחרי הביקורת', cast: [],
    when: { need: ['chapter>=18', 'ql:branch'] },
    context: 'הביקורת עדיין שם, ומתחתיה כמה תגובות. חלק מהמסתכלים קוראים רק את הכוכבים, חלק קוראים את מה שנענה. ההבדל בין עסק שמתקן לבין עסק שמתווכח מורגש בשורה אחת. אפשר לבדוק מה קורה למכירות בשבועות האחרונים, ולעבור על ביקורות אחרות.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס "איכות"', later: 'מוניטין, מחיר וביקוש בגללו. שום ביקורת לא מופיעה שם ישירות: רק מה שהסחורה שהגיעה ללקוחות עשתה.', effects: [] },
      { id: 'others', kind: 'check', label: 'לקרוא עוד ביקורות על המוצר', later: 'עשר ביקורות. אחת חוזרת על עצמה בשלוש גרסאות, והשאר נוגעות לדברים שאפשר לתקן בקלות.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'לא לחשוב על זה עד מחר', later: 'מחר הכול ייראה קצת פחות דחוף.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c18_after_check', kind: 'follow-up', tone: 'neutral', feel: 'hope', title: 'הבדיקה בקליטה, אחרי כמה חודשים', cast: [],
    when: { need: ['chapter>=18', 'ql:branch', 'ql:inv'] },
    context: 'הבדיקה בקליטה כבר חלק מהשגרה: מדגם, טופס, ומדי פעם קופסה שנשארת בצד. עוד לא ברור כמה זה משפיע, כי כל חודש הוא אחר. מה שכן ברור הוא שהעובד שהציע את זה מרגיש שנשמע, ושמי שבודק רואה דברים שאחרים לא רואים.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס ולראות כמה זה עובד', later: 'בכרטיס רואים כמה חודשים של בדיקה עברו, ומתי ההשפעה אמורה להתחיל. אין שם הבטחה, רק ספירה.', effects: [] },
      { id: 'thank', kind: 'check', label: 'להגיד לעובד מה השתנה בזכותו', later: 'הוא מחייך ומוסיף הצעה קטנה לשיפור הטופס. כך זה בדרך כלל: מי ששומעים אותו ממשיך לשאול.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'להמשיך כמו שזה', later: 'שום דבר לא משתנה היום. ההשפעה, אם יש כזאת, באה לאט.', effects: [] },
    ], wait: 1, default: 'sleep' },
]);
