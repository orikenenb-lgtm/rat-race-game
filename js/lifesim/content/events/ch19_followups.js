// מסלול חיים — chapter 19 follow-ups. DATA ONLY (see ch18_followups.js). Six cards that come after something the player did: the accountant's page, the auditor's list, the bank's three papers, the partner's question about a dividend, the stuck money in Brazil, the employee paid in another currency.
// Same rules as ch19_base.js: a card never prints a price, a rate or a date, never promises what a structure, a line or a deposit will bring, never says what the right thing to do is, and never advises on tax.
export const CH19_FOLLOWUPS = Object.freeze([
  { id: 'c19_after_acct', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'אחרי הדף של רואה החשבון', cast: [],
    when: { need: ['chapter>=19'] },
    context: 'הדף עם ארבעת הריבועים עדיין על השולחן. בצד השמאלי רשם מישהו בעיפרון שאלה אחת: "מה הפעילות בחו"ל מרוויחה בחודש, ומה זה יעלה להחזיק?". בלי התשובה, שאר המספרים לא אומרים הרבה. עם התשובה, אולי גם לא.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס "מרכז"', later: 'בכרטיס רואים מה עולה להקים חברה, מה עולה כל חודש, ומה עולה כל העברה. הכול מוצג מראש, בלי המלצה.', effects: [] },
      { id: 'count', kind: 'check', label: 'לחשב מה הפעילות מכניסה בפועל', later: 'שורה אחרי שורה. בסוף נשאר מספר חודשי, ולידו עלות שגם היא חודשית. מה שביניהם הוא כל מה שמהחברה.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'להשאיר את זה ללילה', later: 'הבוקר כמעט תמיד חד יותר מהערב.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c19_after_audit', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'אחרי הרשימה של המבקר', cast: [],
    when: { need: ['chapter>=19', 'hd:sub'] },
    context: 'ברשימה של המבקר נשארו שתי שורות בלי תשובה. הוא לא דורש אותן ממש עכשיו, אבל כל חודש שעובר בלי שם המסמך שמסביר אותן הופך את התשובה לקשה יותר. לכל העברה בין חברות צריך להיות כתוב למה היא הייתה, כבר ביום שבו היא נעשתה.',
    choices: [
      { id: 'write', kind: 'check', label: 'לכתוב עכשיו את שני ההסברים', later: 'בכל אחד שני משפטים. אחרי שהם כתובים, מתברר שההעברות לא היו שונות מאחרות, רק לא תועדו.', effects: [{ time: 1 }] },
      { id: 'habit', kind: 'check', label: 'לקבוע שמעכשיו כותבים בזמן אמת', later: 'שורה אחת בכל העברה, עם התאריך והסיבה. זה לוקח דקה, ואחרי שנה זה הדבר הראשון שמבקשים.', effects: [{ time: 1 }] },
      { id: 'next', kind: 'postpone', label: 'להשאיר לבדיקה של השנה הבאה', later: 'השורות נשארות בלי תשובה, ואיתן עוד שורה בשם "לא תועד".', effects: [] },
    ], wait: 1, default: 'next' },

  { id: 'c19_after_bank', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'אחרי השאלות של הבנק', cast: [],
    when: { need: ['chapter>=19', 'hd:on'] },
    context: 'אחרי הפגישה בבנק נשאר תיק אחד: מסמכי החברה, שמות המחזיקים, ושתי חשבוניות שמסבירות מאיפה בא הכסף. מי שיש לו תיק כזה לא צריך לחפש אותו בפעם הבאה. מי שאין לו מוצא שעוד שאלה אחת מתחילה את הכול מחדש.',
    choices: [
      { id: 'folder', kind: 'check', label: 'לסדר את התיק לשימוש חוזר', later: 'שלוש תיקיות לפי נושא, ועוד אחת בשם "הסברים להעברות". אחרי שבוע זה נראה מובן מאליו.', effects: [{ time: 1 }] },
      { id: 'ask', kind: 'other', label: 'לשאול את הבנק מה עוד יידרש', later: 'הרשימה קצרה ומשעממת. כמעט כל סעיף בה מופיע גם בספרים, רק לא תמיד באותה צורה.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'להשאיר את זה להמשך', later: 'התיק נשאר כמו שהוא. בפעם הבאה אפשר להתחיל ממנו.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c19_after_ptn', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'אחרי השיחה על דיבידנד', cast: ['partner'],
    when: { need: ['chapter>=19', 'hd:sub', 'present:partner'] },
    context: '{name:partner} {g.partner:חוזרת|חוזר} לנושא בקצרה. לא כדי ללחוץ, אלא כי הדוח הבא בדרך. שניהם יודעים שמה שנחלק לא יחזור בלי עמלה, ושמה שלא נחלק נשאר בקבוצה, בסניפים, כגיבוי לחודש חלש.',
    choices: [
      { id: 'rule', kind: 'other', label: 'להסכים על כלל: מחלקים אחרי כרית הביטחון', later: 'כלל אחד, כתוב בשורה: מה שמעל כרית הביטחון של כל ישות, אחרי עלויות של חודש. {name:partner} {g.partner:מסכימה|מסכים} שזה פשוט, {g.partner:ושואלת|ושואל} מה קורה אם יש חודש רע באמצע.', effects: [{ time: 1 }, { rel: ['partner', 1] }] },
      { id: 'once', kind: 'check', label: 'לחלק עכשיו סכום אחד קטן', later: 'סכום אחד, בלי כלל. {name:partner} {g.partner:מקבלת|מקבל} אותו, ושניהם מבינים שהשאלה תחזור.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'להשאיר את זה לדוח הבא', later: 'הדוח הבא נכנס לפגישה, ומי שפותח אותו קודם קובע על מה מדברים.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c19_after_stuck', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'אחרי ההודעה מברזיל', cast: [],
    when: { need: ['chapter>=19', 'hd:br'] },
    context: 'המגבלה בברזיל נמשכת. בסניף יש מזומן שמספיק לכמה חודשים, ובקבוצה יש עלויות שצריך לשלם גם בלי הכסף הזה. מי ששם כסף שם בתכנון לא אמור היה להישאר תלוי בו, ומי שלא תכנן מגלה עכשיו כמה כבר תלוי.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס ולבדוק את כרית הביטחון', later: 'בכרטיס רואים בכל ישות כמה מזומן ומה כרית הביטחון. ברזיל מציגה שורה משלה, ובה כמה אפשר להוציא החודש.', effects: [] },
      { id: 'cover', kind: 'check', label: 'לחשב מה צריך לכסות מבחוץ', later: 'שורה לכל ישות. בסוף יש סכום אחד שצריך לשלם מהחשבון הראשי עד שהמגבלה תרד, ואיתו שאלה כמה זמן זה ייקח.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'לחכות לעדכון הבא', later: 'עדכון שבועי בלי חדש. בינתיים החשבונות ממשיכים.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c19_after_emp', kind: 'follow-up', tone: 'neutral', feel: 'hope', title: 'אחרי שיחה על משכורת במטבע אחר', cast: [],
    when: { need: ['chapter>=19', 'hd:sub'] },
    context: 'משכורת במטבע של המדינה פשוטה לעובד, ופחות פשוטה לקבוצה: העלות בשקלים זזה עם השער, והסניף צריך להחזיק מזומן במטבע הזה בכל חודש. מי שחושב על זה מראש מוצא שאין צורך להמיר כל חודש, רק לבדוק שכרית הביטחון מספיקה.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס ולבדוק את כרית הביטחון', later: 'בכרטיס רואים את כרית הביטחון של כל סניף במטבע שלו ואת השווי בשקלים. משכורת אחת עדיין לא מזיזה את התמונה.', effects: [] },
      { id: 'note', kind: 'check', label: 'לרשום מתי המשכורת יוצאת בכל חודש', later: 'שורה אחת: תאריך, סכום, מטבע. מכאן קל לראות אם חודש חלש מגיע לפניה או אחריה.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'להשאיר את זה להמשך', later: 'המשכורת הראשונה יוצאת כרגיל.', effects: [] },
    ], wait: 1, default: 'sleep' },
]);
