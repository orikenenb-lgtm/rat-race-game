// מסלול חיים — chapter 15 follow-ups. DATA ONLY (see ch14_followups.js). Five cards that come after something the player did: the week in the market, the terms of an investor, the distributor's clauses, a claim that was answered, the bank's letter.
// Same rules as ch15_base.js: a card never prints a price, a rate or a date, never promises what a market, a loan, an investor or a distributor will bring, and never says what the right thing to do is.
export const CH15_FOLLOWUPS = Object.freeze([
  { id: 'c15_after_trip', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'מה נשאר מהשבוע בשוק', cast: [],
    when: { need: ['chapter>=15'] },
    context: 'מהשבוע בשוק נשארו כרטיסי ביקור, תמונות של מדפים ושאלה אחת שחוזרת: כמה צריך להתחייב כדי להתחיל. אפשר לחשוב עליה כמו על כל מספר: מה משלמים עכשיו, מה משלמים כל חודש, ומה קורה כשהחודש חלש.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס "שוק גדול"', later: 'השלב הראשון, עם מה שהוא עולה ובשלוש דרכים לשלם. אין בו שום המלצה, והמספרים מחכים.', effects: [] },
      { id: 'cards', kind: 'check', label: 'למיין את כרטיסי הביקור', later: 'שלוש ערימות: מפיצים, משקיעים, ועורכי דין. הערימה האחרונה היא הקטנה, והיא זו שכדאי לא לשכוח.', effects: [] },
      { id: 'sleep', kind: 'postpone', label: 'להשאיר את זה ללילה', later: 'הבוקר כמעט תמיד חד יותר מהערב.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c15_after_pitch', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'שאלות לפני שחותמים', cast: [],
    when: { need: ['chapter>=15'] },
    context: 'אחרי הקריאה נשארו שלוש שאלות על דף: מה קורה אם הפעילות נמכרת בפחות ממה שהושקע, מה בדיוק צריך את האישור של המשקיע, ואיך קונים בחזרה את החלק שלו. שלוש שאלות הוגנות, והתשובות לא תמיד נעימות.',
    choices: [
      { id: 'ask', kind: 'other', label: 'לשלוח את שלוש השאלות במייל', later: 'התשובה מגיעה אחרי יומיים: שתי תשובות ברורות, ואחת שאומרת "נראה בשעתו". גם זה מידע.', effects: [] },
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס בלוח', later: 'אותה הצעה עם המספרים של היום, ומחיר הקנייה בחזרה. מה שלא בכרטיס, נשאר בהסכם.', effects: [] },
      { id: 'keep', kind: 'postpone', label: 'להשאיר את השאלות לפגישה', later: 'הדף נשאר בתיק. בפגישה אפשר לשאול ישר.', effects: [] },
    ], wait: 1, default: 'keep' },

  { id: 'c15_after_dist', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'המכירות והרווח', cast: [],
    when: { need: ['chapter>=15'] },
    context: 'אחרי השוואת שתי הגרסאות של המפיץ נשארה הערה בשוליים: המכירות עולות בכל גרסה, והרווח לא עולה באותו שיעור. עמלה היא אחוז מהמכירות, ולא מהרווח, ולכן היא נשארת גם בחודש חלש. שווה לשים לב איזה מספר מסתכלים עליו כשאומרים "גדלנו".',
    choices: [
      { id: 'board', kind: 'check', label: 'לבדוק בכרטיס מה נשאר אחרי העמלה', later: 'בכרטיס רואים את המכירות ואת הרווח, זה לצד זה. הפער ביניהם הוא העלות של ההרחבה.', effects: [] },
      { id: 'note', kind: 'other', label: 'לרשום את שני המספרים על הדף', later: 'שתי שורות: מכירות, ורווח. עוד חודש יהיה אפשר לראות איזו מהן זזה.', effects: [] },
      { id: 'drop', kind: 'postpone', label: 'להמשיך לעבוד', later: 'השאלה ממתינה, והעבודה לא.', effects: [] },
    ], wait: 1, default: 'drop' },

  { id: 'c15_after_claim', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'אחרי הדרישה', cast: [],
    when: { need: ['chapter>=15'] },
    context: 'הדרישה המשפטית נענתה, בפשרה או בהליך. בכל מקרה נשארו חוזה אחד שכדאי לכתוב אחרת, ושורה שחסרה בהסכמים הבאים. מחלוקות מסחריות קורות, ומי שלא נערך אליהן משלם ממה שיש בחשבון באותו חודש.',
    choices: [
      { id: 'contract', kind: 'other', label: 'לעדכן את נוסח ההסכם', later: 'שעה עם עורך דין, ושורה חדשה בכל הסכם: מה קורה כשיש חילוקי דעות ואיפה דנים בהם. זה לא ימנע מחלוקת, זה רק יאפשר לדעת איך היא תיפתר.', effects: [] },
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות מה נשאר בקרן', later: 'אם יש קרן משפטית, רואים כמה ממנה יצא וכמה נשאר. אם אין, רואים מה יצא מהחשבון.', effects: [] },
      { id: 'move', kind: 'postpone', label: 'לעבור הלאה', later: 'חודש עבר, והעניין נסגר. אפשר לחזור לעבודה.', effects: [] },
    ], wait: 1, default: 'move' },

  { id: 'c15_after_warning', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'בדיקה אחת לפני הבאה', cast: [],
    when: { need: ['chapter>=15'] },
    context: 'בין האזהרה לבדיקה הבאה יש שלושה חודשים. הרווח של הרבעון והכסף בחשבון הם שני דברים שונים, ומה שמשפר אחד לא תמיד משפר את השני. החזר חלקי של ההלוואה מקטין את התשלומים, אבל מוציא כסף מהחשבון. אין דרך אחת, ויש מחיר לכל אחת.',
    choices: [
      { id: 'numbers', kind: 'check', label: 'לחשב את הרבעון הבא על דף', later: 'שלושה חודשים, תשלום חודשי אחד ורווח צפוי. הפער בין השניים נראה, ואפשר לשאול מה משנה אותו.', effects: [] },
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס ולראות החזר מוקדם', later: 'בכרטיס כתוב כמה עולה החזר חלקי, מה הוא משנה, ומה נשאר בחשבון. שום דבר לא מסומן כמומלץ.', effects: [] },
      { id: 'wait', kind: 'postpone', label: 'לראות איך החודש הולך', later: 'החודש הולך, והבדיקה מתקרבת בלי רעש.', effects: [] },
    ], wait: 1, default: 'wait' },
]);
