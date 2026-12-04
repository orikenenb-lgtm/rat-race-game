// מסלול חיים — chapter 12 ("רישיון") follow-ups. DATA ONLY. Format: see ch11_followups.js. Reached through `follow` of a base card (c12_form, c12_consultant, c12_wait, c12_competitor_note, c12_audit_notice).
// Same rules as the base cards: no price, no promised result, no right or wrong. A visit of the authority is told as an ordinary day; its result is a hash of the seed and is in the board's card, never in the card's words.
export const CH12_FOLLOWUPS = Object.freeze([
  { id: 'c12_form_after', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'אישור קבלה', cast: [],
    when: { need: ['chapter>=12'] },
    context: 'מכתב קצר, שוב בגרמנית.',
    variants: [
      { id: 'filed', need: ['lic:wait|lic:granted|lic:failed'], context: 'אישור קבלה, ובו מספר תיק וחודשים: הרשות רשמה את הבקשה והתשובה שלה תגיע בסוף ההמתנה. בשורה האחרונה כתוב שמי שמושך את הבקשה לא מקבל את האגרה בחזרה. כל מה שנשאר עכשיו הוא ההתאמה והמסמכים, והם כתובים בכרטיס "רישיון בגרמניה" בלוח.' },
      { id: 'open', need: ['lic:none'], context: 'מכתב שחוזר: הבקשה לא נקלטה. אולי חסר משהו בחשבון, אולי חשבון שלא שולם שעדיין פתוח, ואולי פשוט הגשה שלא יצאה. אין בו כעס, ואין בו הסבר שאפשר לסמוך עליו. בלוח כתוב מה מונע את ההגשה, ומה היא עולה.' },
    ],
    choices: [
      { id: 'read', kind: 'check', label: 'לקרוא את המכתב עד הסוף', later: 'כל שורה נקראת פעמיים, ובסוף ברור מה הצעד הבא. הוא כתוב בכרטיס "רישיון בגרמניה" בלוח.', effects: [{ time: 1 }] },
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס בלוח', later: 'שם רואים מה הבא בתור: התאמה לתקנים, תעודת מוצר, ומכירה. כל שלב כתוב עם מה שהוא עולה, ושום שלב לא מסומן כמומלץ.', effects: [] },
      { id: 'skip', kind: 'postpone', label: 'להכניס לתיקייה', later: 'המכתב נכנס לתיק, ליד שאר הדפים.', effects: [] },
    ], wait: 1, default: 'skip' },

  { id: 'c12_cons_after', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'הרשימה של היועצת', cast: [],
    when: { need: ['chapter>=12'] },
    context: 'היועצת המקומית שולחת רשימה של שבע שורות, ולצד כל שורה עמודה: מי עושה, ומתי. שלוש מהן באחריותה, ארבע באחריות העסק.',
    choices: [
      { id: 'divide', kind: 'check', label: 'לחלק את המשימות', later: 'שעה עם הרשימה. מה שבאחריות העסק מקבל תאריך, ומה שבאחריות היועצת נשאר אצלה. את ההתאמה לתקנים היא לא עושה.', effects: [{ time: 1 }] },
      { id: 'ask', kind: 'other', label: 'לשאול מה לא בתוך השכר שלה', later: 'התשובה קצרה: ההתאמה, ביקורת חוזרת אם צריך, והביקורת השנתית. מה שלא כלול נכתב בגלוי, ואין בה שום הפתעה.', effects: [{ time: 1 }] },
      { id: 'skip', kind: 'postpone', label: 'לעבור על זה בסוף השבוע', later: 'הרשימה נשארת פתוחה על המסך.', effects: [] },
    ], wait: 1, default: 'skip' },

  { id: 'c12_visit', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'מבקר בלי הודעה', cast: [],
    when: { need: ['chapter>=12', 'lic:sell'] },
    context: 'בעשר בבוקר מגיע לחנות אדם עם תעודה ותיק. הוא מציג את עצמו כמבקר מהרשות ואומר שהוא עושה סבב בעסקים שמוכרים לגרמניה. הוא לא אומר מי שלח אותו. הוא מבקש לראות את הרישיון, את התיוג ואת המסמכים, ואחר כך כותב דף. הביקור הוא יום רגיל בשבילו, ובשבילך אולי לא.',
    choices: [
      { id: 'open', kind: 'other', label: 'להראות לו הכול', later: 'שעה של פתיחת מגירות. הוא כותב, ולא אומר מה כתב. התוצאה מופיעה בכרטיס "רישיון בגרמניה" בלוח, ולא בשיחה.', effects: [{ time: 1 }, { lic: ['visit'] }, { follow: { id: 'c12_fine_after', after: [1, 2] } }] },
      { id: 'acc', kind: 'other', label: 'להזמין את רואה החשבון', later: 'רואה החשבון מגיע אחרי חצי שעה, והמבקר ממשיך כרגיל. התוצאה מופיעה בלוח, אותה תוצאה שהייתה גם בלעדיו.', effects: [{ time: 1 }, { lic: ['visit'] }, { follow: { id: 'c12_fine_after', after: [1, 2] } }] },
      { id: 'ask', kind: 'check', label: 'לבקש מסמך על הסמכות שלו', later: 'הוא מוציא את הדף, בלי להתרגז. זה לא משנה מה ימצא, אבל הוא יודע מי שואל.', effects: [{ time: 1 }, { lic: ['visit'] }, { follow: { id: 'c12_fine_after', after: [1, 2] } }] },
    ], wait: 1, default: 'open' },

  { id: 'c12_fine_after', kind: 'follow-up', tone: 'neutral', feel: 'regret', title: 'מה שנכתב בדף', cast: [],
    when: { need: ['chapter>=12'] },
    context: 'מכתב של הרשות על הביקור.',
    variants: [
      { id: 'fined', need: ['lic:fined'], context: 'מכתב עם קנס, שורת הליקוי ומועד לתיקון: שלושה חודשים להגיע להתאמה מלאה ורישיון בתוקף. אם לא, הרישיון מושעה. הקנס נרשם בחשבון, ואם אין ממה לשלם הוא הופך לחשבון שלא שולם. התיקון כתוב בלוח עם המחיר שלו.' },
      { id: 'clean', need: ['!lic:fined'], context: 'מכתב קצר: לא נמצא כלום, והתיק נסגר. אין בו ברכה ואין בו בקשה. עסקים רבים מקבלים את המכתב הזה, ולא כולם יודעים כמה היה קרוב.' },
    ],
    choices: [
      { id: 'fix', kind: 'other', label: 'להשלים את ההתאמה המלאה', later: 'אם יש בחשבון מספיק, ההתאמה המלאה נרשמת, ותוך שלושה חודשים מהקנס זה נחשב תיקון במועד. הכרטיס "רישיון בגרמניה" בלוח מראה את הימים שנשארו.', effects: [{ time: 1 }, { lic: ['fit', 'full'] }] },
      { id: 'read', kind: 'check', label: 'לעבור על המכתב עם רואה החשבון', later: 'עשר דקות. מה נכתב, מה אפשר לתקן, ומה לא. הוא לא ממליץ, ורק מסביר מה כתוב.', effects: [{ time: 1 }] },
      { id: 'skip', kind: 'postpone', label: 'לשים בצד', later: 'המכתב נשאר, והימים בכרטיס ממשיכים לרוץ.', effects: [] },
    ], wait: 1, default: 'skip' },

  { id: 'c12_audit_after', kind: 'follow-up', tone: 'neutral', feel: 'relief', title: 'מבקרת השנה', cast: [],
    when: { need: ['chapter>=12', 'lic:granted'] },
    context: 'דוח הביקורת השנתית מגיע בעמוד אחד. הוא מציין תאריך, שם של מבקרת, ושורה על מה שנמצא ומה שלא. התשלום על הביקורת כבר יצא מהחשבון, וחוזר בשנה הבאה באותו חודש.',
    choices: [
      { id: 'read', kind: 'check', label: 'לקרוא את הדוח עד הסוף', later: 'עמוד אחד, בלי הפתעות. מה שנמצא ומה שלא נמצא כתוב בכרטיס "רישיון בגרמניה" בלוח, עם המועד של הביקורת הבאה.', effects: [{ time: 1 }] },
      { id: 'cushion', kind: 'other', label: 'לבדוק כרית ביטחון לשנה הבאה', later: 'חשבון קצר: אגרה, התאמה, ואולי קנס. "כרית ביטחון" כאן היא לא תחזית. היא הדרך להבטיח שחשבון שלא שולם לא יצא מאחד מהם.', effects: [{ time: 1 }] },
      { id: 'skip', kind: 'postpone', label: 'לתייק ולהמשיך', later: 'הדוח נכנס לתיק הרישיון.', effects: [] },
    ], wait: 1, default: 'skip' },
]);
