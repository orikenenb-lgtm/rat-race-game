// מסלול חיים — chapter 18 ("איכות") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js, ch17_base.js.
// The theme is one: a long relationship with a supplier, where the cheapest price is not always the cheapest. A week in Tokyo, two quotes on a table, a supplier who wants five years, a batch that comes back, a customer's review, a partner who wants the cheaper line,
// an employee who proposes a check at the door, a delivery that is late, a month below the commitment, a yen that moved, a mentor on reputation as something that is built slowly and spent quickly.
// The tools themselves are on the board (sim/quality.js): a card never prints a price, a rate or a date, never promises what a supplier, a contract or a check will bring, and never says what the right thing to do is. A card can start or stop the quality check (`ql` effect, story contract v1.14: ctx.ql)
// and says in plain words what it is. The supplier, the customer and the employee are ordinary people at ordinary companies: no real brand, no word about a country's people.
// Every card is gated by `chapter>=18`. Labels ≤ 40 characters. No illness, death or accident; no family described by its poverty. Laws and customs are told "as it usually goes" and are a game assumption. No card here is `hard`.
export const CH18_BASE = Object.freeze([
  // ---------------------------------------------------------------- before the line
  { id: 'c18_tokyo_visit', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'שבוע בטוקיו',
    when: { need: ['chapter>=18', 'ql:noline', '!flag:ql_trip'] }, weight: 36, cast: [], amounts: {},
    context: 'שבוע של פגישות בטוקיו: תערוכה של יצרנים, מפעלים קטנים עם מכונות מסודרות, ואנשי מכירות שמציגים מדף של דוגמאות. המחירים שונים מאוד מיצרן ליצרן. כשמבקשים לראות שורה אחת, כמה מהסחורה חוזר בשנה, חלק עונים מיד וחלק מחייכים ומחליפים נושא.',
    choices: [
      { id: 'ask', kind: 'check', label: 'לשאול כל ספק כמה סחורה חוזרת', later: 'שלוש תשובות בשלוש שפות גוף. ספק אחד מוציא קלסר ומראה גרף. אחר אומר "מעט מאוד", ולא מוכן לכתוב מספר.', effects: [{ time: 2 }, { energy: -1 }, { flag: 'ql_trip' }, { follow: { id: 'c18_after_trip', after: [2, 3] } }] },
      { id: 'floor', kind: 'check', label: 'לבקש לראות את קו הייצור', later: 'שעה בין המכונות. מה שרואים שם לא נכנס לשום קלסר: איך בודקים, מי חותם, ומה קורה לחתיכה שלא עברה.', effects: [{ time: 2 }, { flag: 'ql_trip' }, { follow: { id: 'c18_after_trip', after: [2, 3] } }] },
      { id: 'video', kind: 'postpone', label: 'לעשות שיחות וידאו מהבית', later: 'כמה שיחות באנגלית ובעזרת מתרגמת, בשעות מוזרות. אפשר להבין ככה את המחירים, וקשה יותר להבין את הסחורה.', effects: [{ time: 1 }, { flag: 'ql_trip' }] },
    ], wait: 1, default: 'video' },

  { id: 'c18_price_or_goods', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'שתי הצעות על השולחן',
    when: { need: ['chapter>=18', 'ql:noline|flag:ql_trip', '!flag:ql_two'] }, weight: 30, cast: [], amounts: {},
    context: 'שתי הצעות על אותו מוצר. הראשונה זולה בכמה עשרות אחוזים, מספק שמוכר לכל מי שמתקשר. השנייה גבוהה יותר, מספק שמבקש חוזה לשנה וכמות קבועה בכל חודש. בדף של הזול כתוב מחיר, ובדף של השני כתוב מחיר ועוד שורה: התחייבות. שורה שלישית לא כתובה באף אחד מהם: כמה מהסחורה תחזור מהלקוחות, ומה זה יעלה.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס "איכות"', later: 'שם רואים מה עולה לפתוח קו, ומה כל אחת משתי הדרכים אומרת במספרים: עלות, פגמים, התחייבות. אין שם המלצה.', effects: [{ time: 1 }, { flag: 'ql_two' }] },
      { id: 'calc', kind: 'check', label: 'לחשב מה החזרות עושות למחיר', later: 'שורה בגיליון: סחורה שחוזרת היא לא רק הכסף שהוחזר. זה גם הטיפול, הסחורה שלא נמכרה, והלקוח שלא חוזר. המחיר הזול נראה אחרת אחרי שורה כזאת.', effects: [{ time: 1 }, { flag: 'ql_two' }, { follow: { id: 'c18_after_trip', after: [2, 3] } }] },
      { id: 'later', kind: 'postpone', label: 'להשאיר את זה לשבוע הבא', later: 'שתי ההצעות נשארות על השולחן, ואף אחת מהן לא מקבלת תשובה. ההצעה הזולה, אגב, תקפה רק עד סוף החודש.', effects: [{ flag: 'ql_two' }] },
    ], wait: 1, default: 'later' },

  { id: 'c18_mentor_reputation', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'מוניטין הוא נכס',
    when: { need: ['chapter>=18', 'ql:branch|flag:ql_two', 'present:mentor', 'rel:mentor>=1', '!flag:ql_ment'] }, weight: 18, cast: ['mentor'],
    context: '{name:mentor} {g.mentor:כותבת|כותב} שורה אחת על דף: "מוניטין". מתחתיה שני חצים. "לוקח שנה לבנות אותו, והוא עולה בקצב של לקוח אחרי לקוח. אצל כל עסק יש חודש שבו הוא נשבר: משלוח אחד שחוזר, ולקוח אחד שמספר. המוניטין לא מופיע במאזן, אבל הוא קובע כמה אפשר לבקש על המוצר וכמה לקוחות יגיעו."',
    choices: [
      { id: 'how', kind: 'check', label: 'לשאול איך יודעים מה הוא שווה', later: '{name:mentor} {g.mentor:מחייכת|מחייך}. "לא יודעים בדיוק. מסתכלים על שתי שורות: כמה לקוחות חוזרים, ומה מוכנים לשלם בלי להתמקח. כשהן יורדות, זה כבר קרה."', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { flag: 'ql_ment' }] },
      { id: 'slow', kind: 'check', label: 'לשאול למה הוא עולה לאט כל כך', later: '"כי כל לקוח בודק פעם אחת," עונה {name:mentor}. "הוא זוכר חודש רע הרבה יותר מכמה חודשים טובים. זה לא הוגן, אבל כך זה עובד."', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { flag: 'ql_ment' }] },
      { id: 'mine', kind: 'other', label: 'להגיד שההחלטה שלך', later: '{name:mentor} {g.mentor:מהנהנת|מהנהן}. "בסדר. הדף נשאר אצלך."', effects: [{ mem: ['mentor', 'ignored_advice'] }, { flag: 'ql_ment' }] },
    ], wait: 1, default: 'mine' },

  // ---------------------------------------------------------------- the line at work
  { id: 'c18_supplier_five_years', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הספק מבקש חמש שנים',
    when: { need: ['chapter>=18', 'ql:lt', 'ql:ending|ql:high', '!flag:ql_five'] }, weight: 44, cast: [], amounts: {},
    context: 'נציג הספק מגיע עם הצעה: חוזה לחמש שנים במקום שנה. המחיר ליחידה יורד מעט, ובתמורה הכמות המינימלית נשארת גם בחודשים חלשים. הוא אומר שבשביל לשמור על רמת האיכות הוא צריך לדעת מה לייצר מראש. מבחינתו זה סיכון משותף. מבחינתך, זה חמש שנים של התחייבות שהביקוש יכול להתרחק ממנה.',
    choices: [
      { id: 'ask', kind: 'check', label: 'לשאול מה קורה כשהביקוש יורד', later: 'הוא עונה ישר: אפשר לדבר על כמות מופחתת בחודשים כאלה, אבל לא בלי תמורה. בעל מקצוע טוב לא מציע גמישות בחינם.', effects: [{ time: 1 }, { flag: 'ql_five' }, { follow: { id: 'c18_after_five', after: [2, 3] } }] },
      { id: 'year', kind: 'other', label: 'להשאיר שנה, ולחדש בכל פעם', later: 'הוא מסכים בלי להתלהב. מה שנחתם בכרטיס "איכות" הוא חוזה של שנה, והדרך הזאת שומרת שנה אחר שנה על האפשרות לצאת.', effects: [{ time: 1 }, { flag: 'ql_five' }] },
      { id: 'later', kind: 'postpone', label: 'לבקש זמן לחשוב על זה', later: 'הנציג מציע לחזור בעוד חודש. ההצעה לא נעלמת, אבל גם לא מחכה לנצח.', effects: [{ flag: 'ql_five' }] },
    ], wait: 1, default: 'later' },

  { id: 'c18_batch_returns', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'משלוח שחוזר',
    when: { need: ['chapter>=18', 'ql:branch', 'ql:bad', '!flag:ql_batch'] }, weight: 60, cast: [], amounts: {},
    context: 'מהבוקר נערמות קופסאות בכניסה למחסן: לקוחות מחזירים. חלק מהסחורה שהגיעה החודש לא עומדת בבדיקה פשוטה, ומי שפתח אותה ראה את זה מיד. כל החזרה היא החזר כסף, ועוד טיפול, ועוד לקוח שמספר לאחרים. הספק עונה בדוא"ל: "זה קורה לפעמים." מה שלא כתוב: כמה פעמים.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות כמה חזר', later: 'בכרטיס רואים כמה מהמכירות חזר החודש, כמה עלה הטיפול, ומה קרה למוניטין. המספר הזה הוא לא אחד שאפשר לתקן בשיחה.', effects: [{ time: 1 }, { flag: 'ql_batch' }, { follow: { id: 'c18_after_batch', after: [1, 2] } }] },
      { id: 'call', kind: 'check', label: 'להתקשר לספק ולדרוש הסבר', later: 'שיחה מנומסת וארוכה. הספק מבטיח לבדוק, ומוסיף שמי שקונה בכמויות קטנות מקבל את הסחורה כמו שהיא.', effects: [{ time: 1 }, { flag: 'ql_batch' }, { follow: { id: 'c18_after_batch', after: [1, 2] } }] },
      { id: 'sort', kind: 'postpone', label: 'למיין את הקופסאות ולהמשיך', later: 'שעתיים של מיון. מה שאפשר למכור שוב נמכר בהנחה, והשאר נכנס לפח. החודש הבא יראה אם זה היה חד־פעמי.', effects: [{ time: 1 }, { energy: -1 }, { flag: 'ql_batch' }] },
    ], wait: 1, default: 'sort' },

  { id: 'c18_customer_review', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'ביקורת של לקוחה',
    when: { need: ['chapter>=18', 'ql:branch', 'ql:ret|ql:low|ql:high', '!flag:ql_review'] }, weight: 34, cast: [], amounts: {},
    context: 'לקוחה כותבת ביקורת על המוצר, בדף שכל מי שמחפש אותו רואה. היא מתארת מה קיבלה, כמה חיכתה, ומה אמרו לה כשפנתה. אין בה כעס, אבל כל משפט מדויק. אחרי שעה עוד שני אנשים כתבו תגובה מתחתיה. מה שיענו לה יהיה כתוב שם הרבה אחרי שהמוצר עצמו ייעלם.',
    choices: [
      { id: 'answer', kind: 'check', label: 'לענות לה בעובדות', later: 'שלוש שורות: מה קרה, מה נעשה, ומה אפשר לקבל. בלי התנצלות ארוכה ובלי הסברים. היא מגיבה אחרי יום ושואלת שאלה אחת.', effects: [{ time: 1 }, { flag: 'ql_review' }, { follow: { id: 'c18_after_review', after: [2, 3] } }] },
      { id: 'call', kind: 'check', label: 'להתקשר אליה ולשמוע', later: 'שיחה של עשר דקות. היא רצתה בעיקר שמישהו יקשיב. ההחלטה מה לעשות בפועל נשארת פתוחה, אבל הטון בביקורת משתנה.', effects: [{ time: 1 }, { energy: -1 }, { flag: 'ql_review' }, { follow: { id: 'c18_after_review', after: [2, 3] } }] },
      { id: 'leave', kind: 'postpone', label: 'להשאיר את הביקורת בלי תגובה', later: 'הביקורת נשארת כמו שהיא. כמה לקוחות עוצרים אצלה, וכמה ממשיכים לחפש.', effects: [{ flag: 'ql_review' }] },
    ], wait: 1, default: 'leave' },

  { id: 'c18_partner_cheaper', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'השותף רוצה את הקו הזול',
    when: { need: ['chapter>=18', 'ql:lt', 'present:partner', 'ptn:active', '!flag:ql_ptn'] }, weight: 26, cast: ['partner'],
    context: '{name:partner} {g.partner:מניחה|מניח} על השולחן שני מספרים. "אם נחזור לספקים הזולים, נחסוך בסחורה כל חודש. החוזה עם היפנים קשור אותנו לכמות." יש בזה היגיון. ויש שאלה שלא כתובה בגיליון: כמה עולה הסחורה שחוזרת, ומה קורה למחיר שאפשר לבקש כשהמוניטין יורד.',
    choices: [
      { id: 'numbers', kind: 'check', label: 'לבקש לראות את ההחזרות בשני הצדדים', later: 'שורה אחרי שורה, עם החזרות, טיפול וזיכויים. {name:partner} {g.partner:שותקת|שותק} רגע ואומר שזה מספר שלא כלל בחישוב.', effects: [{ time: 1 }, { rel: ['partner', 1] }, { flag: 'ql_ptn' }] },
      { id: 'agree', kind: 'other', label: 'להסכים לבדוק את זה אחרי החוזה', later: 'מחליטים לחכות לסוף התקופה ולהחליט אז. {name:partner} {g.partner:מהנהן|מהנהן}, ומציין שכל חודש של המתנה זה עוד חודש של התחייבות.', effects: [{ time: 1 }, { flag: 'ql_ptn' }] },
      { id: 'hold', kind: 'postpone', label: 'להשאיר את זה כמו שזה', later: 'השיחה מסתיימת בלי החלטה. הגיליון נשאר פתוח.', effects: [{ flag: 'ql_ptn' }] },
    ], wait: 1, default: 'hold' },

  { id: 'c18_employee_check', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'עובד מציע בדיקה בקליטה',
    when: { need: ['chapter>=18', 'ql:branch', 'ql:noinv', 'ql:bad|ql:ret|ql:spot', '!flag:ql_emp'] }, weight: 40, cast: [], amounts: {},
    context: 'עובד במחסן בא עם הצעה פשוטה: לפתוח מדגם מכל משלוח כשהוא מגיע, לפני שהסחורה יוצאת למדף. זה דורש שעה בכל משלוח, ציוד בדיקה, והחלטה מה עושים עם משלוח שלא עבר. הוא אומר שבמקום הקודם שלו זה הוריד את ההחזרות. הפרטים, כולל כמה זה עולה ואיך זה נספר, כתובים בכרטיס "איכות". ההשפעה לא מיידית.',
    choices: [
      { id: 'start', kind: 'check', label: 'להתחיל בדיקה בקליטה', later: 'התחלה: ציוד, נוהל של עמוד אחד, ושעה שמסומנת ביומן בכל משלוח. התשלום ההתחלתי נרשם. אחרי כמה חודשים רואים אם זה משנה, ולא לפני.', effects: [{ time: 1 }, { ql: ['inv', 1] }, { flag: 'ql_emp' }, { follow: { id: 'c18_after_check', after: [3, 4] } }] },
      { id: 'cost', kind: 'check', label: 'לשאול כמה זה עולה ומה מקבלים', later: 'הוא מגיע עם דף: עלות אחת בהתחלה ועוד סכום בכל שנה. מקבלים פחות החזרות אחרי תקופה, לא מקבלים משלוח בלי פגמים.', effects: [{ time: 1 }, { flag: 'ql_emp' }] },
      { id: 'later', kind: 'postpone', label: 'להגיד שחושבים על זה', later: 'העובד מניח את הדף על השולחן ואומר שיחזור לשאול. הוא לא נראה מופתע.', effects: [{ flag: 'ql_emp' }] },
    ], wait: 1, default: 'later' },

  { id: 'c18_late_delivery', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'משלוח שמתעכב',
    when: { need: ['chapter>=18', 'ql:branch', 'ql:late', '!flag:ql_late'] }, weight: 52, cast: [], amounts: {},
    context: 'המשלוח של החודש עוד לא הגיע. הספק הזול כותב שהספינה מתעכבת בנמל, ולא יודע לומר לכמה זמן. המדפים מתרוקנים, ולקוחות שבאו לקנות עוזבים עם מספר טלפון. כל יום בלי מוצר הוא מכירה שלא תחזור. ספק בחוזה ארוך מתחייב ללוח זמנים, ואצלו משלוח מתעכב כמעט לא קורה.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות מה אבד', later: 'בכרטיס רואים כמה מכירות הלכו החודש ואיך זה נשאר בספרים. את החודש הזה אי אפשר להחזיר.', effects: [{ time: 1 }, { flag: 'ql_late' }] },
      { id: 'air', kind: 'check', label: 'לשאול את הספק על משלוח מהיר', later: 'הוא עונה שאפשר, ושהמחיר יהיה גבוה פי כמה מהרגיל. מה שיגיע, יגיע בשבוע.', effects: [{ time: 1 }, { flag: 'ql_late' }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות ולהודיע ללקוחות', later: 'הודעה קצרה לכל מי שהשאיר פרטים. חלק מחכים, וחלק קונים במקום אחר.', effects: [{ flag: 'ql_late' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c18_demand_dip', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'חודש חלש מול ההתחייבות',
    when: { need: ['chapter>=18', 'ql:lt', 'ql:dip|ql:short', '!flag:ql_dip'] }, weight: 52, cast: [], amounts: {},
    context: 'המכירות ירדו החודש. השוק איטי, ולקוחות דוחים החלטות. מול זה עומדת ההתחייבות לספק: הכמות המינימלית נשארת, ועל מה שהמכירות לא מכסות משלמים קנס. זו לא תקלה של הספק. זה בדיוק מה שנחתם, וזה הסיכון שבצד של מי שמבקש מחיר טוב בתמורה לכמות.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות את החסר', later: 'בכרטיס רואים כמה מהכמות המינימלית לא נמכרה, וכמה עלה על זה הקנס. בחודש שאחרי הוא יכול להיות אחר.', effects: [{ time: 1 }, { flag: 'ql_dip' }] },
      { id: 'supplier', kind: 'check', label: 'לשאול את הספק על גמישות', later: 'הוא מקשיב ועונה: אפשר לדבר על חודש אחד, אבל לא להפוך את זה לדרך. בעל מקצוע טוב מגן על ההתחייבות שלו באותה מידה שהוא מגן על האיכות.', effects: [{ time: 1 }, { flag: 'ql_dip' }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות לחודש הבא', later: 'החודש הבא יראה אם זו עונה או התחלה של משהו. הקנס, אם היה, כבר נרשם.', effects: [{ flag: 'ql_dip' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c18_yen_moves', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הין זז',
    when: { need: ['chapter>=18', 'ql:branch', 'ql:yenup|ql:yendown', '!flag:ql_yen'] }, weight: 30, cast: [], amounts: {},
    context: 'הסחורה והערבות לספק הן בין, והשער של הין זז מאז שהקו נפתח. כשהוא עולה, כל משלוח עולה יותר בשקלים, והערבות שווה יותר. כשהוא יורד, ההפך. אף אחד לא יודע לאן הוא ילך, גם לא בבנק. שינוי בשער לא משנה את האיכות של הסחורה, אבל משנה כמה נשאר מהמחיר בסוף החודש.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות את השער', later: 'בכרטיס רואים איפה הין עומד, ומה שווה הערבות היום. אין שם תחזית, ולא מישהו שיודע.', effects: [{ time: 1 }, { flag: 'ql_yen' }] },
      { id: 'calc', kind: 'check', label: 'לחשב מה שינוי של 8% עושה לחודש', later: 'שורה בגיליון: על קנייה חודשית רגילה, שמונה אחוזים בשער זה סכום שמורגש. הוא לא מבטל את ההבדל בין ספק לספק, אבל עוטף אותו.', effects: [{ time: 1 }, { flag: 'ql_yen' }] },
      { id: 'later', kind: 'postpone', label: 'לא לעשות כלום כרגע', later: 'השער ממשיך לזוז, והתשלום החודשי נקבע לפי היום שבו הוא מבוצע.', effects: [{ flag: 'ql_yen' }] },
    ], wait: 1, default: 'later' },

  { id: 'c18_contract_ends', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'החוזה מתקרב לסוף',
    when: { need: ['chapter>=18', 'ql:lt', 'ql:ending', '!flag:ql_end'] }, weight: 40, cast: [], amounts: {},
    context: 'נשארו חודשיים לחוזה עם הספק. אפשר לחדש אותו בכרטיס "איכות", בשכר טרחה ובאותם תנאים. אפשר גם לתת לו להסתיים ולחזור לספקים הזולים, ואז הערבות חוזרת לפי השער של אותו יום. מה שקבוע בכל מקרה: חודש בלי חוזה פעיל מאפס את הספירה של מי שמחכה להשלים אותה.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולבדוק את החידוש', later: 'בכרטיס כתוב מה החידוש עולה, מה קורה לערבות, ומה זה אומר לתקופה. ההחלטה נשארת בכרטיס, לא כאן.', effects: [{ time: 1 }, { flag: 'ql_end' }] },
      { id: 'numbers', kind: 'check', label: 'להשוות את ההחזרות בשנה שעברה', later: 'שנה של חודשים עם החוזה מול חודשים בלי. מי שמסתכל על זה בעיניים פתוחות רואה שני סוגי חודשים ושני סוגי טלפונים מלקוחות.', effects: [{ time: 1 }, { flag: 'ql_end' }] },
      { id: 'later', kind: 'postpone', label: 'להחליט בשבוע האחרון', later: 'שבוע אחרון הוא זמן קצר להחלטה על שנה. הספק מבין, ומחכה.', effects: [{ flag: 'ql_end' }] },
    ], wait: 1, default: 'later' },

  { id: 'c18_competitor_cheaper', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מתחרה מוכר זול יותר',
    when: { need: ['chapter>=18', 'ql:branch', 'ql:spot|ql:low', '!flag:ql_comp'] }, weight: 28, cast: [], amounts: {},
    context: 'מתחרה פתח חנות ממול ומוכר מוצר דומה בפחות. כמה לקוחות כבר שאלו. אפשר להוריד מחיר ולמכור יותר, ולהתמודד עם מרווח קטן יותר. אפשר להישאר במחיר ולהסביר למה. מה שלא נראה מבחוץ הוא מה שקורה אצלו בצד השני: כמה מהסחורה שלו חוזרת, ומה הלקוחות אומרים עליה אחרי חצי שנה.',
    choices: [
      { id: 'hold', kind: 'check', label: 'להישאר במחיר ולהסביר מה בפנים', later: 'שלט קטן ליד הקופה: איך בודקים, מה אפשר להחזיר ובתוך כמה זמן. חלק מהלקוחות קוראים, חלק לא, וחלק חוזרים אחרי שבועיים.', effects: [{ time: 1 }, { flag: 'ql_comp' }] },
      { id: 'check', kind: 'check', label: 'לקנות את המוצר שלו ולפתוח אותו', later: 'שעה על השולחן עם המוצר וסכין. הוא טוב, אבל לא אותו הדבר. מה שרואים אחרי החזקה של שבוע זה כבר סיפור אחר.', effects: [{ time: 1 }, { flag: 'ql_comp' }] },
      { id: 'wait', kind: 'postpone', label: 'לראות מה קורה בחודש הקרוב', later: 'חודש של התבוננות. לקוחות בודדים עוברים, ואחרים חוזרים עם שאלה.', effects: [{ flag: 'ql_comp' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c18_good_name', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'לקוחות שחוזרים בשם',
    when: { need: ['chapter>=18', 'ql:branch', 'ql:high', 'ql:rising', '!flag:ql_name'] }, weight: 30, cast: [], amounts: {},
    context: 'לקוח חדש נכנס ושואל בשם: "זה העסק ההוא? שמעתי שאין צורך לבדוק מה קונים כאן." משפט כזה לא מופיע בשום פרסומת. הוא מגיע ממישהו שקנה לפני חצי שנה ולא הוחזר לו כלום. יש בזה רווח: אפשר לבקש קצת יותר, ולא צריך להתמקח. ויש גם מחיר: מישהו עכשיו מצפה שהחודש הבא יהיה כמו שהיה.',
    choices: [
      { id: 'thanks', kind: 'check', label: 'להודות ולשאול מי המליץ', later: 'הוא מזכיר שם של מי שקנה בקיץ. כמה לקוחות מגיעים ככה, ונשארים מאחורי אותו משפט.', effects: [{ time: 1 }, { flag: 'ql_name' }] },
      { id: 'board', kind: 'check', label: 'לבדוק מה המוניטין עושה למחיר', later: 'בכרטיס רואים מה המחיר והביקוש בגלל המוניטין, מול האמצע. זה לא כסף בבנק, אבל הוא משפיע על כל מכירה.', effects: [{ time: 1 }, { flag: 'ql_name' }] },
      { id: 'quiet', kind: 'postpone', label: 'לחייך ולחזור לעבודה', later: 'הלקוח קונה. את המשפט לא כותבים בשום מקום, והוא נשאר שם.', effects: [{ flag: 'ql_name' }] },
    ], wait: 1, default: 'quiet' },
]);
