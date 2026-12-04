// מסלול חיים — chapter 16 follow-ups. DATA ONLY (see ch14_followups.js). Six cards that come after something the player did: the answer to the broker's sheet, what the trip showed, the tenant who explained, the big tenant after the answer to its request, the chain after the sheet, the first year of the property.
// Same rules as ch16_base.js: a card never prints a price, a rate or a date, never promises what a property will bring, and never says what the right thing to do is.
export const CH16_FOLLOWUPS = Object.freeze([
  { id: 'c16_after_broker', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'שלוש שורות בדף של המתווכת', cast: [],
    when: { need: ['chapter>=16'] },
    context: 'אחרי כמה ימים מתבררות שלוש שורות בדף שאפשר לשאול עליהן: כמה חודשים נשארו לכל חוזה, אם הוא צמוד או שטוח, ומה קורה כשהשוכר הגדול ביותר עוזב. המתווכת עונה על כל שאלה, ובכל תשובה יש משפט אחד שמתחיל ב"בדרך כלל".',
    choices: [
      { id: 'list', kind: 'check', label: 'לכתוב את השאלות ולשלוח', later: 'שלוש שאלות, שלוש תשובות. הן מסכמות בעיקר מה כתוב בחוזים, ומשאירות את העתיד כמו שהוא: לא ידוע.', effects: [{ time: 1 }] },
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס "נכס מסחרי"', later: 'ההצעה עם כל שוכר, החלק שלו מהשכירות, והמשכנתה בשני גדלים של הון עצמי. אף אחד מהם לא מסומן.', effects: [] },
      { id: 'drop', kind: 'postpone', label: 'להשאיר את זה לעוד כמה ימים', later: 'הדף נשאר פתוח. המתווכת לא לוחצת, וגם לא שוכחת.', effects: [] },
    ], wait: 1, default: 'drop' },

  { id: 'c16_after_trip', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'מה נשאר מהרחוב', cast: [],
    when: { need: ['chapter>=16'] },
    context: 'כמה ימים אחרי הביקור מה שנשאר הוא לא החזית היפה אלא שלוש פרטים: החנות הסגורה שבפינה, קבלה על שולחן של בעל עסק שמאחר, והשאלה של בעלת המאפייה: "יש לך חודשים לעמוד בלי שכירות?" לא כתוב איפה בהצעה.',
    choices: [
      { id: 'months', kind: 'check', label: 'לחשב כמה חודשים אפשר לעמוד', later: 'מספר אחד על דף: כמה חודשים של משכנתה ועלויות, בלי שכירות מיחידה אחת, ובלי שכירות משלוש. הוא לא קבוע, וזה חלק מהמספר.', effects: [{ time: 1 }] },
      { id: 'refs', kind: 'check', label: 'לבדוק הפניות על השוכרים', later: 'הבדיקה עולה כסף. הפניות של איך כל שוכר שילם בעבר הן לא ביטחון, אבל הן מראות מי מאחר ומי לא.', effects: [{ time: 1 }, { cm: ['check'] }] },
      { id: 'file', kind: 'postpone', label: 'לשים את הרשימה בתיק', later: 'שלוש שורות בתיק. הן ממתינות להחלטה, והיא עוד לא התקבלה.', effects: [] },
    ], wait: 1, default: 'file' },

  { id: 'c16_after_late', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'ההסבר של בעל העסק', cast: [],
    when: { need: ['chapter>=16', 'cm:prop'] },
    context: 'בעל העסק שמאחר שולח הסבר מסודר: הלקוחות חזרו, שני תשלומים הגיעו מאוחר, והוא מבקש חודש. ההסבר נשמע אמיתי. ההסבר הזה גם נשמע בדיוק כמו ההסבר ששוכר שהולך להיסגר היה שולח. אין דרך לדעת, חוץ ממה שכתוב בדפים: האם היו איחורים קודם, והאם יש ערבות אישית.',
    choices: [
      { id: 'terms', kind: 'check', label: 'לקרוא מה כתוב בחוזה על איחור', later: 'סעיף אחד: שכירות שלא שולמה נצברת כחוב, ואחרי שלושה חודשים ברצף החוזה נגמר והפיקדון נשאר אצל הבעלים. החוזה לא מחכה לשוכר, ואין בו חרטה.', effects: [{ time: 1 }] },
      { id: 'refs', kind: 'check', label: 'לבדוק הפניות על העסק', later: 'הבדיקה עולה כסף, וחוזרת בכמה ימים: איך העסק שילם בעבר. לא ביטחון, אבל תמונה.', effects: [{ time: 1 }, { cm: ['check'] }] },
      { id: 'ok', kind: 'postpone', label: 'לקבל את ההסבר ולהמשיך', later: 'החודש הבא יראה אם זה חד־פעמי.', effects: [] },
    ], wait: 1, default: 'ok' },

  { id: 'c16_after_cut', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'השוכר הגדול אחרי התשובה', cast: [],
    when: { need: ['chapter>=16', 'cm:prop'] },
    context: 'כמה שבועות אחרי התשובה, השוכר הגדול מופיע שוב. לא לבקש עוד דבר: לשאול אם יש משהו שצריך לתקן בחזית, ולהזכיר שהוא מתכנן לפתוח עוד סניף. אי אפשר לדעת אם זה בא מתוך הנחה שניתנה, מתוך סירוב, או שזה פשוט מי שהוא. שוכר גדול זוכר איך דיברו איתו, וגם שוכר קטן.',
    choices: [
      { id: 'front', kind: 'other', label: 'לעבור איתו על החזית ולתקן מה שחסר', later: 'שתי תקלות קטנות, אחת הוסדרה באותו שבוע. הוא מודה, ושיחה של עשר דקות מסתיימת בלי שום בקשה.', effects: [{ time: 1 }] },
      { id: 'ask', kind: 'check', label: 'לשאול איך העסק עומד', later: 'הוא עונה בכנות מדודה: השנה הייתה קשה, והבאה תלויה במה שיקרה בחורף. זה לא אומר כלום על החוזה, וזה כן מה שיש.', effects: [{ time: 1 }] },
      { id: 'brief', kind: 'postpone', label: 'לענות בקצרה ולהמשיך', later: 'שיחה של שתי דקות. הוא נשאר, או שלא. החוזה אומר מה כתוב בו.', effects: [] },
    ], wait: 1, default: 'brief' },

  { id: 'c16_after_chain', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'ההשקעה בשטח של הרשת', cast: [],
    when: { need: ['chapter>=16', 'cm:prop'] },
    context: 'הרשת שולחת רשימה של מה שנדרש בשטח: תקרה, תאורה, חזית, וקיר מיוחד לשילוט. הרשימה הגיונית, וגם יקרה. ההשקעה הזאת נשארת במבנה אם הרשת עוזבת, ובדרך כלל לא מועילה לשוכר הבא. מצד שני, מי שחותם על עשר שנים יודע מי משלם בכל חודש. הכרטיס "נכס מסחרי" כותב כמה ההשקעה בשטח, וכמה פיקדון הרשת משאירה.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולהשוות', later: 'שתי שורות: חוזה צמוד וחוזה שטוח, וההשקעה בשטח שווה בשניהם. הצמוד מתחיל נמוך יותר ומתעדכן פעם בשנה, והשטוח מתחיל גבוה ולא זז.', effects: [{ time: 1 }] },
      { id: 'lawyer', kind: 'other', label: 'לבקש מעורך דין לעבור על ההסכם', later: 'שעה אצל עורך דין, שורה אחת מסומנת: מה קורה אם הרשת מוכרת את הסניף. בלי המלצה, רק הסבר על מה כתוב ומה לא.', effects: [{ time: 1 }] },
      { id: 'wait', kind: 'postpone', label: 'להשאיר את הרשימה בצד', later: 'הרשימה נשארת. הרשת לא ממתינה לנצח, וגם לא לוחצת.', effects: [] },
    ], wait: 1, default: 'wait' },

  { id: 'c16_year', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'שנה עם נכס מסחרי', cast: [],
    when: { need: ['chapter>=16', 'cm:prop'] },
    context: 'שנה מהשכירות הראשונה. הכרטיס "נכס מסחרי" מכיל עכשיו שנה של חודשים: מי שילם בזמן, מי איחר, כמה עלה תשלום המשכנתה, ומה השער עשה. השכירות נטו של השנה כתובה בשורה אחת, ושווי הנכס בשורה אחרת, ושתי השורות לא קשורות זו לזו. אחת היא כסף שנכנס, והשנייה מספר שהבנק מחשב.',
    choices: [
      { id: 'sum', kind: 'check', label: 'לסכם את השנה על דף אחד', later: 'ארבע שורות: שכירות, תשלום המשכנתה, עלויות, מה שנשאר. השורה האחרונה קטנה מהראשונה, וזה מה שהיא אמורה להיות.', effects: [{ time: 1 }] },
      { id: 'mentor', kind: 'other', label: 'להראות את הדף למישהו שמבין', later: 'שעה של שיחה על דף אחד. הערה אחת נשארת: לא כל הנתונים באים ממי שהחתים את השוכרים.', effects: [{ time: 1 }] },
      { id: 'next', kind: 'postpone', label: 'להמשיך לשנה הבאה', later: 'השנה הבאה מתחילה כמו האחרונה, עם חוזים שהתקדמו בשנה.', effects: [] },
    ], wait: 1, default: 'next' },
]);
