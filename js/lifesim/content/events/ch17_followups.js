// מסלול חיים — chapter 17 follow-ups. DATA ONLY (see ch15_followups.js). Five cards that come after something the player did: the week in the city, a new price list, the supplier's dollars, the bank's new rules, instalments for customers.
// Same rules as ch17_base.js: a card never prints a price, a rate or a date, never promises what a market, a deposit or a contract will bring, and never says what the right thing to do is.
export const CH17_FOLLOWUPS = Object.freeze([
  { id: 'c17_after_trip', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'מה נשאר מהשבוע בעיר', cast: [],
    when: { need: ['chapter>=17'] },
    context: 'מהשבוע נשארו כרטיסי ביקור, מחירונים עם תאריכים מחוקים ושאלה אחת שחוזרת: אם הכסף נשאר שם חצי שנה, מה הוא שווה. אפשר לחשוב עליה במספרים: מה המחירים עושים, מה השער עושה, ומה מותר להוציא.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס "שוק תנודתי"', later: 'מה עולה לפתוח סניף, איך המחירים נעים, ואיך מעבירים רווח הביתה. אין בו המלצה, והמספרים מחכים.', effects: [] },
      { id: 'cards', kind: 'check', label: 'למיין את כרטיסי הביקור', later: 'שלוש ערימות: סוחרים, בנקים, ועורכי דין. הערימה האחרונה היא הקטנה, והיא זו שכדאי לא לשכוח.', effects: [] },
      { id: 'sleep', kind: 'postpone', label: 'להשאיר את זה ללילה', later: 'הבוקר כמעט תמיד חד יותר מהערב.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c17_after_reprice', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'חודש אחרי המחירון החדש', cast: [],
    when: { need: ['chapter>=17', 'vo:branch'] },
    context: 'חודש אחרי שהמחירון הוחלף, המנהל מגיש דף. כמה לקוחות שאלו, אחד הלך, ורוב המכירות נשארו כמו קודם. הוא מוסיף ברגע אחרון שבעוד חודשיים אפשר שוב, ושהחלפה מוקדמת יותר לא תעבור. המספרים בדף ישבו שם גם בלי ההחלטה, אבל עכשיו יש להם הסבר.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולבדוק מול המדד', later: 'המחירון מול המדד, והמרווח כמו שהוא היום. אם הוא קרוב, אין מה להזיז.', effects: [] },
      { id: 'thanks', kind: 'other', label: 'להגיד למנהל שהדף היה שימושי', later: 'הוא מחייך בזהירות. בפעם הבאה הדף יגיע מוקדם יותר.', effects: [] },
      { id: 'later', kind: 'postpone', label: 'לבדוק שוב בסוף הרבעון', later: 'הרבעון יגיע, והמדד לא יחכה.', effects: [] },
    ], wait: 1, default: 'later' },

  { id: 'c17_after_dollars', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'החשבונית הראשונה בדולרים', cast: [],
    when: { need: ['chapter>=17', 'vo:branch', 'vo:usd'] },
    context: 'החשבונית הראשונה של הספק מגיעה בדולרים. מחיר הסחורה בריאלים תלוי עכשיו בשער ולא במחירים בברזיל, ושני אלה לא תמיד זזים יחד. חודש שהריאל חלש נראה יקר, חודש שהוא נרגע נראה זול. אין דרך לדעת מראש איזה מהם יבוא.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות את העלות', later: 'עלות הסחורה בחודש האחרון, ומה שהיא הייתה לפני כן. ההפרש הוא כל מה שהשינוי עשה.', effects: [] },
      { id: 'note', kind: 'other', label: 'לרשום לבדוק בסוף הרבעון', later: 'שורה ביומן: סחורה בדולרים, בדיקה בעוד שלושה חודשים. עד אז יש מספרים.', effects: [] },
      { id: 'sleep', kind: 'postpone', label: 'להמשיך הלאה', later: 'החשבונית נכנסת לתיק, ומשם היא ממשיכה לבד.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c17_after_ctl', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'אחרי ההודעה של הבנק המרכזי', cast: [],
    when: { need: ['chapter>=17', 'vo:branch'] },
    context: 'ההודעה כבר מאחור, והחשבון מתנהג כרגיל: המכירות נכנסות, החשבונות המקומיים משולמים. מה ששונה הוא מה שנשאר בסניף. כשההעברות מוגבלות, כל חודש שבו לא מעבירים עד התקרה הוא חודש שהתקרה שלו אבדה, והיא לא נצברת.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות כמה נשאר', later: 'כמה נשאר מהתקרה, כמה כסף יש בסניף, ומה ההפרש. המספרים האלה מתעדכנים כל חודש.', effects: [] },
      { id: 'manager', kind: 'check', label: 'לדבר עם המנהל על תזרים בסניף', later: 'הוא מראה איך הכסף נע בסניף בחודש: נכנס מהקופה, יוצא לספק ולצוות, ונשאר מה שנשאר. כל מה שנשאר נשחק קצת.', effects: [] },
      { id: 'sleep', kind: 'postpone', label: 'לחכות לחודש הבא', later: 'חודש חדש, תקרה חדשה.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c17_after_parc', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'התשלומים שמתחילים להגיע', cast: [],
    when: { need: ['chapter>=17', 'vo:branch', 'vo:parc'] },
    context: 'התשלומים של הלקוחות מתחילים להגיע, אחד אחרי השני, בסכום שנקבע בקופה. המכירות עלו קצת, והלקוחות מרוצים. מה שלא נראה בקופה הוא ההפרש: ריאל שמגיע חודשיים אחרי המכירה כבר קונה פחות ממה שנקבע, והמחירים בינתיים עלו.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות את ההכנסות', later: 'מה נכנס החודש מהמכירות של החודש, ומה נכנס מתשלומים של חודשים קודמים. ההפרש בין שני אלה הוא מה שהתשלומים שינו.', effects: [] },
      { id: 'adjust', kind: 'other', label: 'לבדוק אם המחירון מכסה את זה', later: 'המנהל משווה: מחירון שלא כולל את המחיר של ההמתנה משאיר פחות. החלטה על זה לא נדרשת היום.', effects: [] },
      { id: 'sleep', kind: 'postpone', label: 'להשאיר את זה כמו שזה', later: 'התשלומים ממשיכים להגיע, והחנות ממשיכה למכור.', effects: [] },
    ], wait: 1, default: 'sleep' },
]);
