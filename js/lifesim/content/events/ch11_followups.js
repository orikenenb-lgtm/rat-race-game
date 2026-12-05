// מסלול חיים — chapter 11 follow-ups. DATA ONLY (see ch4_followups.js, ch10_followups.js). Five cards that come after something the player did: the page after the news, the letter from the bank, the answer of the landlord or the lease, the worker after
// the agreement, the weeks of looking for the next job. Same rules as ch11_base.js: a card never prints a price, a rate or a date, never promises what a request or a line will bring, and never says what the right thing to do is. A job that ended is
// a thing that happened to the job. No card here is on the player's side or against them: the numbers are on the board.
export const CH11_FOLLOWUPS = Object.freeze([
  { id: 'c11_after_news', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'הדף עם שלוש העמודות', cast: [],
    when: { need: ['chapter>=11'] },
    context: 'הדף עדיין על השולחן: מה נכנס, מה יוצא, ומה אפשר להחליט מוקדם. זה לא נראה כמו תוכנית. זה נראה כמו שאלה, וטוב שהיא כתובה. כמה מהשורות האלה אפשר לשנות בלי שיכאב, וכמה מהן הן בעצם קבועות?',
    choices: [
      { id: 'list', kind: 'check', label: 'לסמן מה אפשר לשנות, ומה לא', later: 'שתי רשימות. הראשונה קצרה מכפי שחשבת, והשנייה ארוכה. זה עדיין מידע שלא היה כשהתחלת.', effects: [{ time: 1 }] },
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס "שנה קשה" בלוח', later: 'שם כל כלי כתוב עם העלות שלו: מסגרת, בקשה להמתין, העובד בחנות. אף אחד מהם לא מסומן כמומלץ.', effects: [] },
      { id: 'sleep', kind: 'postpone', label: 'להשאיר את זה למחר', later: 'הדף נשאר איפה שהיה.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c11_bank_after', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'מכתב מהבנק', cast: [],
    when: { need: ['chapter>=11'] },
    context: 'מכתב מהבנק, קצר, עם תשובה על הבקשה.',
    variants: [
      { id: 'line', need: ['rec:line'], context: 'מכתב קצר, בלי חגיגות: המסגרת נפתחה, הסכום כתוב, והעמלה על החלק שלא נוצל תרד בכל חודש. משיכה מהמסגרת תיקרא כמו מינוס, בפריים ועוד אחוזים כמו בכל מינוס, ותחזור לחשבון כשיהיה כסף. אם מסגרת לא תשמש בכלל, מה שעלתה הוא כל מה שהיא תעלה.' },
      { id: 'none', need: ['!rec:line'], context: 'מכתב קצר ומנומס: הבנק לא פתח מסגרת. לפעמים החלון כבר נסגר, לפעמים חסר משהו, חשבון שלא שולם, הכנסה קצרה מדי, או כסף לעמלת הפתיחה. זו לא מסקנה לגביך. זו פשוט תשובה, ויש עוד דרכים ופחות נוחות.' },
    ],
    choices: [
      { id: 'read', kind: 'check', label: 'לקרוא את המכתב עד הסוף', later: 'כל פרט כתוב, כולל מה שלא נעים לקרוא. הכרטיס "שנה קשה" בלוח מראה את אותם מספרים.', effects: [{ time: 1 }] },
      { id: 'plan', kind: 'other', label: 'לחשוב מה עושים עכשיו', later: 'כמה אפשרויות: מה שיש בחשבון, בקשה למי שמקבלים ממנו, ואשראי מחוץ לבנק, שעולה יותר ולא חוזר. זו החלטה ולא מבחן.', effects: [] },
      { id: 'skip', kind: 'postpone', label: 'לקבל, ולהמשיך', later: 'המכתב נכנס לתיק.', effects: [] },
    ], wait: 1, default: 'skip' },

  { id: 'c11_ask_answer', kind: 'follow-up', tone: 'neutral', feel: 'relief', title: 'התשובה', cast: [],
    when: { need: ['chapter>=11', 'rec:asked'] },
    context: 'התשובה לבקשה חוזרת.',
    variants: [
      { id: 'yes', need: ['rec:yes'], context: 'התשובה חוזרת, והיא כן: ההסכמה היא לכל התקופה שביקשת. כמה חודשים בתשלום קטן יותר, ואחר כך מחזירים את מה שנדחה, עם תוספת קטנה. זו לא מתנה. זה זמן, ומישהו שהסכים לתת אותו.' },
      { id: 'half', need: ['rec:half', '!rec:yes'], context: 'התשובה חוזרת, והיא חלקית: ההסכמה היא לפחות מהמבוקש, לתקופה קצרה יותר. זה פחות ממה שרצית, ויותר מכלום. מה שנדחה חוזר אחר כך, עם תוספת קטנה.' },
      { id: 'no', need: ['rec:refused', '!rec:yes', '!rec:half'], context: 'התשובה חוזרת, והיא לא. נאמר בנימוס שאין אפשרות כרגע, ושזה לא קשור אליך. התנאים נשארים כמו שהם, ושאלת הזמן נשארת פתוחה. אי אפשר לשאול שוב על אותו דבר באותה שנה, אבל אפשר לשאול אחרים.' },
    ],
    choices: [
      { id: 'plan', kind: 'check', label: 'לסמן מתי מתחילים להחזיר', later: 'הכרטיס "שנה קשה" בלוח מראה כמה נדחה וכמה כבר הוחזר. חשבון שלא שולם בשלב ההחזר נשאר חשבון שלא שולם.', effects: [{ time: 1 }] },
      { id: 'thank', kind: 'other', label: 'להודות לו, בכל תשובה', later: 'הודעה קצרה. אנשים זוכרים מי אמר תודה גם כשלא קיבל מה שביקש.', effects: [{ flag: 'rc_thanked' }] },
      { id: 'next', kind: 'other', label: 'לחשוב איזו שיחה עוד אפשר לקיים', later: 'ספק, בעל מקום, מישהו שעוד לא שאלת. כל אחד יכול להגיד כן, חצי או לא, ושום תשובה לא מבטיחה את הבאה.', effects: [] },
    ], wait: 1, default: 'thank' },

  { id: 'c11_worker_after', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'העובד אחרי ההסכם', cast: [],
    when: { need: ['chapter>=11', 'rec:staff'] },
    context: 'העובד נשאר, והמשמרות קצרות יותר. בחנות שקט בשעות שהיו מלאות, ובאחרות יש מי שמכיר כל לקוח בשם. אין תלונות, ואף אחד לא אמר שום דבר מיוחד. הכסף שנחסך והמכירות שירדו מופיעים באותו עמוד, ושניהם אמיתיים.',
    choices: [
      { id: 'ask', kind: 'check', label: 'לשאול אותו איך זה לו', later: 'התשובה כנה: קצת קשה, ובכל זאת עדיף על האלטרנטיבה. יש שאלה אחת: מתי חוזרים לשעות המלאות? אפשר להגיד "כשההאטה נגמרת". ואפשר גם להחזיר מוקדם, אם המספרים מרשים.', effects: [{ time: 1 }] },
      { id: 'board', kind: 'other', label: 'לבדוק בלוח מה עלה ומה ירד', later: 'שורה אחת למשכורת שנחסכה, ושורה אחת למחזור שירד. אין שום הכרעה. יש מספרים.', effects: [] },
      { id: 'quiet', kind: 'postpone', label: 'להמשיך כרגיל', later: 'ההסכם עומד.', effects: [] },
    ], wait: 1, default: 'quiet' },

  { id: 'c11_search_after', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'שבועות של חיפוש', cast: [],
    when: { need: ['chapter>=11'] },
    context: 'עברו כמה שבועות מאז שהתפקיד נסגר.',
    variants: [
      { id: 'still', need: ['rec:search'], context: 'שלושה שבועות, שבעה מכתבים, שתי שיחות ותשובה אחת, "בינתיים לא". בהאטה זה לא מפתיע ולא מעיד על מי שמחפש. מה שכן משתנה הוא הכסף שנשאר, ומה אפשר לקצר בינתיים. הפיצויים שנכנסו הם הזמן, והוא מתמעט בקצב ידוע.' },
      { id: 'found', need: ['!rec:search'], context: 'יש מקום חדש. לא בדיוק מה שהיה, ואולי בשכר שונה, אבל יש. החיפוש נגמר, וזה מרגיש כמו נשימה שמתאפשרת. מי שעובר מקום בשנה כזאת לוקח איתו גם משהו שלא רואים: ניסיון של איך מחפשים כשקשה.' },
    ],
    choices: [
      { id: 'keep', kind: 'time', label: 'להמשיך לפנות ולהתקשר לאנשים', later: 'עוד ערב, עוד שלוש פניות. רוב העבודות נמצאות בשיחה, לא במודעה.', effects: [{ time: 1 }, { energy: -1 }] },
      { id: 'widen', kind: 'other', label: 'לבדוק עבודה זמנית או תחום קרוב', later: 'לא מה שתכננת, ומשהו שנכנס לחשבון. לפעמים זה גשר, ולפעמים זה פשוט חודש.', effects: [{ time: 1 }] },
      { id: 'rest', kind: 'other', label: 'לקחת יום בלי חיפוש', later: 'יום אחד בלי קורות חיים. החיפוש ממשיך מחר.', effects: [{ energy: 1 }] },
    ], wait: 1, default: 'rest' },
]);
