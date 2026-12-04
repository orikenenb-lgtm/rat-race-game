// מסלול חיים — chapter 20 follow-ups. DATA ONLY (see ch18_followups.js). Five cards that come after something the player did: the agency's pitch, a spec understood another way, the lead's raise, the festival week, the lead who left.
// Same rules as ch20_base.js: a card never prints a price, a wage or a date, never promises what an agency, a document or a raise will bring, and never says what the right thing to do is.
export const CH20_FOLLOWUPS = Object.freeze([
  { id: 'c20_after_pitch', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'מה נשאר מהשיחה עם הסוכנות', cast: [],
    when: { need: ['chapter>=20'] },
    context: 'מהשיחה נשארו שלושה דברים: מצגת, חוזה עם חודשים מינימליים, ושאלה אחת שחוזרת: מה קורה בשבוע הרביעי, כשהמפרט לא ברור והלקוח כבר מחכה. אפשר לחשוב עליה במספרים: מה עולה כל דרך, כמה זמן זה לוקח מהחודש, ומה נשאר אחרי שהצוות כבר פועל.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס "צוות רחוק"', later: 'שם רואים מה עולה לפתוח, איך שתי הדרכים שונות, וכמה זמן הצוות לוקח מהחודש. אין בכרטיס המלצה, והמספרים מחכים.', effects: [] },
      { id: 'questions', kind: 'check', label: 'לרשום שאלות לשיחה הבאה', later: 'שלוש שורות: מה קורה בעזיבה של ראש הצוות, מה נכלל בחשבונית, ואיך מודדים עבודה שנגמרה. התשובות שוות יותר מהמחיר.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'להשאיר את זה ללילה', later: 'הבוקר כמעט תמיד חד יותר מהערב.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c20_after_spec', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'אחרי המפרט שהובן אחרת', cast: [],
    when: { need: ['chapter>=20', 'rm:desk'] },
    context: 'שבועיים אחרי, מפרט חדש עובר בצוות ומגיע בדיוק כפי שביקשו. אין דרך לדעת אם זה בזכות הסיכום הכתוב, השיחה, או סתם מזל של מפרט פשוט יותר. מה שאפשר לראות הוא כמה פעמים הצוות שואל שאלה לפני שהוא מתחיל, וזה מספר שעולה לאט.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס ולבדוק את העבודה החוזרת', later: 'בכרטיס רואים את אחוז העבודה שחזרה בחודש האחרון, ואת מה שהמסמך כבר משנה, אם נכתב.', effects: [] },
      { id: 'thank', kind: 'check', label: 'להגיד לצוות שהשינוי הורגש', later: 'שורה בקבוצה. מישהו עונה בסמיילי, ומישהו אחר שולח שאלה שהיה מתבייש לשאול קודם.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'להמשיך לראות מה קורה', later: 'עוד כמה שבועות של נתונים, ואז אפשר לדבר בביטחון.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c20_after_raise', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'אחרי השיחה עם ראש הצוות', cast: [],
    when: { need: ['chapter>=20', 'rm:desk'] },
    context: 'ראש הצוות חוזר לעבודה כרגיל, ובשיחה הבאה הוא מציע דבר אחד חדש: לכתוב רשימה של מה שהוא מחליט בלי לשאול. אם הוא עוזב ביום מן הימים, הרשימה שווה יותר מכל הבטחה. אי אפשר לדעת אם הוא יישאר, ואפשר לדעת מה נשאר אם לא.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס ולבדוק מסמך מסירה', later: 'בכרטיס רואים כמה עולה לכתוב מסמך ומה הוא משנה כשמישהו עוזב. זו לא תחליף לאדם טוב, ואין בו הבטחה.', effects: [] },
      { id: 'list', kind: 'check', label: 'לבקש ממנו לכתוב את הרשימה', later: 'שעה ועמוד אחד: מה הוא מאשר לבד, ומה מחכה לך. הרשימה לא תפתור הכול, אבל היא קיימת.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'להמשיך כרגיל', later: 'ימים רגילים. מה שנאמר בשיחה נשאר בראש של כל אחד משניכם.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c20_after_fest', kind: 'follow-up', tone: 'neutral', feel: 'hope', title: 'אחרי שבוע החג', cast: [],
    when: { need: ['chapter>=20', 'rm:desk'] },
    context: 'הצוות חוזר בבוקר שאחרי החג, עם שני אנשים שמסרו תוצר לפני שיצאו וחבר אחד שעבד בשבוע עצמו. שבוע כזה חוזר בכל שנה באותו אזור של לוח השנה, ואפשר לתכנן אליו בלי הפתעה. מה שנשאר זה החלטה: האם לכתוב בלוח את התאריכים לשנה הבאה, או לגלות אותם שוב.',
    choices: [
      { id: 'cal', kind: 'check', label: 'לרשום בלוח השנה את חגי הצוות', later: 'רשימה קצרה של שבועות בשנה שבהם הצוות לא יהיה זמין. בפעם הבאה אף אחד לא יופתע, כולל הלקוחות.', effects: [{ time: 1 }] },
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס ולבדוק את החודש', later: 'בכרטיס רואים כמה יחידות נמכרו בשבוע החג, ואת ההפרש ממה שהיה בחודש רגיל.', effects: [] },
      { id: 'sleep', kind: 'postpone', label: 'לחזור לעבודה', later: 'בוקר רגיל. עוד שנה עד השבוע הבא.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c20_after_left', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'אחרי שראש הצוות עזב', cast: [],
    when: { need: ['chapter>=20', 'rm:desk'] },
    context: 'המחליף מתחיל, והמסמכים שראש הצוות הקודם השאיר פתוחים על המסך. מה שכתוב ברור, ומה שלא כתוב נוצר מחדש בשאלות. עוד חודש יהיה אפשר לראות כמה מהעבודה חזרה לקצב. עד אז כל אחד בצוות עושה קצת יותר ממה שנדרש.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס ולבדוק את הקצב', later: 'בכרטיס רואים כמה יחידות נמכרו, מה חזר לתיקון, וכמה בלוקים הצוות לוקח עכשיו.', effects: [] },
      { id: 'meet', kind: 'check', label: 'לקבוע שיחה עם המחליף', later: 'חצי שעה בלי לחץ: מה ברור לו, מה חסר, ומה הוא היה רוצה לדעת. יש לו רשימה של שאלות, ורובן סבירות.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'לתת להם זמן', later: 'חודש אחד של סבלנות. הקצב חוזר, לא תמיד באותו חודש.', effects: [] },
    ], wait: 1, default: 'sleep' },
]);
