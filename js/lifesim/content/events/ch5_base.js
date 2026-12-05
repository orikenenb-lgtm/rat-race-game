// מסלול חיים — chapter 5 ("עובדים") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js, ch3_base.js.
// Themes: a first place to employ in · hiring (an interview with each of the two people) · the first payday · a regular customer ·
// a mistake that costs money · a quiet month · an absence · a request for a raise · an employee who may leave · the week before payday ·
// the dependency on the experienced employee · what a contract says. Every card is gated by `chapter>=5` (rules >= 6, content/people_ch5.js).
// WHAT THE STORY MAY DO: it never writes simulation state. A hire, a raise, a leave or a mood goes through the effect {staff: [op, who, arg]}
// → ctx.staff.act → the same functions the screens call (sim/staff.js). `staffFree:f` / `staffFree:m` say whether the hire can be made.
// The numbers (wage, the employer's percentage, trial, notice, severance) are GAME ASSUMPTIONS — every text that names one says
// "הנחת סימולציה"; no text recommends a product, a person or a number. Absence is "חופש, מילואים או סיבה אישית" — never illness.
// Employees are people with a form of their own (staffa — a woman, staffb — a man): {g.staffa:…|…}. No card says right or wrong.
// Labels: at most 40 characters (tests/lifesim_ch5.test.mjs).
export const CH5_BASE = Object.freeze([
  // ---------------------------------------------------------------- a place to employ in
  { id: 'c5_stall', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'דוכן קטן',
    when: { need: ['chapter>=5', 'canStall', 'cash>=12000'], notWithin: { self: 4 } }, weight: 40, max: 3, cast: [], amounts: { price: 7500 },
    context: 'שכן מהשוק מוכר את הדוכן שלו: מדפים, שלט, שכירות לשנה קדימה ומלאי של חודש. בסביבות {amt:price}. "זה לא הרבה, אבל מהיום הראשון זה שלך." כדי להעסיק מישהו צריך קודם מקום שיש בו עבודה.',
    choices: [
      { id: 'open', kind: 'money', label: 'לקנות את הדוכן', later: 'הדוכן לא מרוויח מעצמו. הוא צריך זמן, ובשלב מסוים גם עוד זוג ידיים.', effects: [{ staff: ['stall'] }, { flag: 'stall_open' }] },
      { id: 'count', kind: 'check', label: 'לבלות יום מול הדוכן ולספור לקוחות', later: 'יום אחד לא מספר הכול. הוא כן מראה אם יש מי שעובר שם.', effects: [{ time: 1 }, { flag: 'stall_counted' }] },
      { id: 'no', kind: 'decline', label: 'לא עכשיו', later: 'ההצעה נשארת פתוחה, או שמישהו אחר יקנה. שני הצדדים נורמליים.', effects: [] },
    ], wait: 1, default: 'no' },

  // ---------------------------------------------------------------- hiring
  { id: 'c5_interview_f', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'ראיון בחנות', tags: ['hire'],
    when: { need: ['chapter>=5', 'biz', 'staffFree:f', 'cash>=4000'], notWithin: { self: 5 } }, weight: 35, max: 3, cast: ['staffa'], amounts: { fee: 1800 },
    context: '{name:staffa} {g.staffa:הגיע|הגיעה} לראיון בחנות, עם סינר מקופל על הזרוע. {g.staffa:הוא עבד|היא עבדה} שנתיים בבית קפה ו{g.staffa:יכול|יכולה} לבוא ארבעה ימים בשבוע. "אני לא {g.staffa:מחפש|מחפשת} ללמוד אצלך הכול. אני {g.staffa:רוצה|רוצה} לדעת שמה שסוכם מגיע בזמן."',
    choices: [
      { id: 'hire', kind: 'money', label: 'להעסיק, עם שלושה חודשי ניסיון', later: 'שכר ברוטו, ועוד אחוזים על המעסיק, כל חודש, גם בחודש חלש. הפרטים בכתב לפני החתימה. ({amt:fee} דמי גיוס)',
        effects: [{ out: ['staff', 'fee', 'דמי גיוס'] }, { staff: ['hire', 'f', 'paid'] }, { trust: ['staffa', 1] }, { mem: ['staffa', 'hired'] }, { flag: 'hired_f' }, { follow: { id: 'c5_first_week', after: [1, 2] } }] },
      { id: 'brief', kind: 'check', label: 'להעסיק, ולהסביר מה בדיוק מצפים (שעה)', later: 'שעה אחת של הסבר. מי שיודע מה מצפים ממנו עושה פחות טעויות, ויודע מתי לשאול.',
        effects: [{ out: ['staff', 'fee', 'דמי גיוס'] }, { staff: ['hire', 'f', 'paid'] }, { time: 1 }, { staff: ['mood', 'f', 1] }, { trust: ['staffa', 1] }, { mem: ['staffa', 'hired'] }, { mem: ['staffa', 'briefed'] }, { flag: 'hired_f' }, { follow: { id: 'c5_first_week', after: [1, 2] } }] },
      { id: 'later', kind: 'decline', label: 'להגיד לה שתהיה תשובה בשבוע הבא', later: 'לפעמים מי שמחכה מוצא מקום אחר. לפעמים אין עוד מקום בתקציב. שניהם אמיתיים.', effects: [{ mem: ['staffa', 'not_now'] }] },
    ], wait: 1, default: 'later' },

  { id: 'c5_interview_m', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מנהל משמרות עם ניסיון', tags: ['hire'],
    when: { need: ['chapter>=5', 'biz', 'staffFree:m', 'cash>=7000'], notWithin: { self: 6 } }, weight: 35, max: 3, cast: ['staffb'], amounts: { fee: 3200 },
    context: '{name:staffb} {g.staffb:מגיע|מגיעה} עם המלצה משני מקומות, ושנים של ניהול משמרות. {g.staffb:הוא אומר|היא אומרת}: "אני {g.staffb:יודע|יודעת} לנהל חנות בלי שתעמדו מעליי. זה עולה יותר. ומי שמחזיק את הכול, צריך לדעת שמחזיקים אותו בחזרה."',
    choices: [
      { id: 'hire', kind: 'money', label: 'להעסיק כמנהל משמרות', later: 'שכר גבוה בהרבה מעובד חדש. בחנות קטנה ההחזר ממנו לא מובטח: מה שמשתחרר זה הזמן שלך.',
        effects: [{ out: ['staff', 'fee', 'דמי גיוס'] }, { staff: ['hire', 'm', 'paid'] }, { trust: ['staffb', 1] }, { mem: ['staffb', 'hired'] }, { flag: 'hired_m' }, { follow: { id: 'c5_first_week', after: [1, 2] } }] },
      { id: 'numbers', kind: 'check', label: 'לשבת על המספרים לפני ההחלטה (שעה)', later: 'ערב אחד מול הדוחות. יתברר כמה מחזור צריך כדי ששכר כזה יסתדר.',
        effects: [{ time: 1 }, { flag: 'ran_numbers_m' }, { mem: ['staffb', 'asked_time'] }] },
      { id: 'no', kind: 'decline', label: 'להגיד שזה גדול על החנות כרגע', later: 'אמירה כנה. {name:staffb} {g.staffb:יזכור|תזכור} שנאמר בגלוי.', effects: [{ mem: ['staffb', 'declined'] }] },
    ], wait: 1, default: 'no' },

  { id: 'c5_first_wage', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'יום המשכורת הראשון',
    when: { need: ['chapter>=5', 'staff>=1', 'staffMonths<=1'] }, weight: 12, max: 1, cast: [],
    context: 'מחר ה־10. אף אחד בחנות לא שאל על המשכורת, אבל כולם יודעים באיזה יום היא מגיעה. אצל מי שעובד אצלך, יום המשכורת הוא לא עניין של נוחות: חשבונות שלהם תלויים בו. אפשר לדחות ספק בשבוע. עובד לא מחכה באותה נימוס.',
    choices: [
      { id: 'auto', kind: 'check', label: 'להגדיר העברה קבועה ליום המשכורת', later: 'ההעברה יוצאת. זה לא מבטיח שיהיה בחשבון מה להעביר.', effects: [{ flag: 'wage_auto' }] },
      { id: 'buffer', kind: 'other', label: 'להשאיר בחשבון כרית של משכורת חודש', later: 'כסף שיושב ולא עובד. בחודש חלש הוא ההבדל בין משכורת בזמן לבין שיחה לא נעימה.', effects: [{ staff: ['mood', 'f', 1], if: ['staff:f'] }, { staff: ['mood', 'm', 1], if: ['staff:m'] }, { flag: 'wage_buffer' }] },
      { id: 'hand', kind: 'other', label: 'להעביר ידנית, כל חודש', later: 'גמישות מלאה, וגם אחריות מלאה על זה שלא שוכחים.', effects: [{ flag: 'wage_manual' }] },
    ], wait: 1, default: 'hand' },

  // ---------------------------------------------------------------- the people around the counter
  { id: 'c5_regular_intro', kind: 'story', base: true, tone: 'good', feel: 'trust', title: 'לקוחה שבאה כל חמישי', tags: ['regular'],
    when: { need: ['chapter>=5', 'biz'] }, weight: 5, max: 1, cast: ['regular'], amounts: { order: 250 },
    context: '{name:regular} באה כל יום חמישי, קונה אותו דבר ומספרת מה קורה בשכונה. היום היא שואלת אם אפשר להזמין לה משהו שלא מחזיקים: "אני לא ממהרת. רק שיהיה שם."',
    choices: [
      { id: 'order', kind: 'money', label: 'להזמין לה, ולכתוב את שמה על החבילה', later: '{amt:order} על הזמנה אחת. ייתכן שהיא עוד באה בכל מקרה, וייתכן שבפעם הבאה היא מזמינה יותר.',
        effects: [{ out: ['shop', 'order', 'הזמנה מיוחדת ללקוחה'] }, { rel: ['regular', 1] }, { mem: ['regular', 'ordered'] }, { follow: { id: 'c5_regular_back', after: [2, 3] } }] },
      { id: 'staff', kind: 'other', label: 'לבקש מעובד בחנות לטפל בזה', need: ['staff>=1'], later: 'מי שמטפל בלקוחה קבועה לומד את החנות. ומי שנשאר לבד עם בקשה כזאת לומד גם מה לא סומכים עליו.',
        effects: [{ staff: ['mood', 'f', 1], if: ['staff:f'] }, { staff: ['mood', 'm', 1], if: ['!staff:f', 'staff:m'] }, { mem: ['regular', 'served_by_staff'] }, { follow: { id: 'c5_regular_back', after: [2, 3] } }] },
      { id: 'honest', kind: 'decline', label: 'להגיד בכנות שזה לא משהו שמחזיקים', later: 'היא קונה את זה במקום אחר. ואולי היא חוזרת בכל זאת.', effects: [{ mem: ['regular', 'told_no'] }, { follow: { id: 'c5_regular_back', after: [3, 4] } }] },
    ], wait: 1, default: 'honest' },

  { id: 'c5_mistake', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הזמנה כפולה', tags: ['staff-event'],
    when: { need: ['chapter>=5', 'staff>=1', 'staffMonths>=2'], notWithin: { self: 8 } }, weight: 6, max: 2, cast: [], amounts: { loss: 650, back: 300 },
    context: '',   // [ch5] the variants carry the whole text (the engine joins the base and the variant)
    variants: [
      { id: 'f', need: ['staff:f'], context: 'ההזמנה של סוף השבוע הגיעה כפולה: {name:staffa} {g.staffa:הקליד|הקלידה} אותה פעמיים, ורק כשהמשלוח נפרק מישהו שם לב. סחורה בסך {amt:loss} שאין לה מקום על המדף. {g.staffa:הוא יודע|היא יודעת}, ולא אמר כלום.' },
      { id: 'm', need: ['!staff:f', 'staff:m'], context: 'ההזמנה של סוף השבוע הגיעה כפולה: {name:staffb} {g.staffb:אישר|אישרה} אותה בלי לבדוק מול המלאי, ורק כשהמשלוח נפרק מישהו שם לב. סחורה בסך {amt:loss} שאין לה מקום על המדף.' },
    ],
    choices: [
      { id: 'cover', kind: 'money', label: 'לספוג את זה ולא להעלות את זה', later: 'ההפסד נשאר אצלך. מי שטעה שם לב שלא נאמר דבר, ולא תמיד מבין למה.', effects: [{ out: ['shop', 'loss', 'סחורה כפולה'] }, { flag: 'mistake_covered' }, { follow: { id: 'c5_mistake_after', after: [1, 2] } }] },
      { id: 'talk', kind: 'time', label: 'לכתוב יחד נוהל להזמנות (שעה)', later: 'שעה של שיחה על איך בודקים, מי חותם, ומתי שואלים. ההפסד נשאר, אבל הטעות הבאה פחות סבירה.',
        effects: [{ out: ['shop', 'loss', 'סחורה כפולה'] }, { time: 1 }, { staff: ['mood', 'f', 1], if: ['variant:f'] }, { staff: ['mood', 'm', 1], if: ['variant:m'] }, { flag: 'mistake_talked' }, { follow: { id: 'c5_mistake_after', after: [1, 2] } }] },
      { id: 'return', kind: 'check', label: 'לנסות להחזיר חלק לספק (שעה)', later: 'הספק מחזיר חלק, בדרך כלל, ובתנאי שהחבילות לא נפתחו. טלפון אחד, ועוד אחד.',
        effects: [{ out: ['shop', 'loss', 'סחורה כפולה'] }, { in: ['shop', 'back', 'החזר חלקי מהספק'] }, { time: 1 }, { flag: 'mistake_returned' }, { follow: { id: 'c5_mistake_after', after: [1, 2] } }] },
    ], wait: 1, default: 'cover' },

  { id: 'c5_quiet_month', kind: 'story', base: true, tone: 'good', feel: 'rest', title: 'חודש שקט', tags: ['staff-event'],
    when: { need: ['chapter>=5', 'staff>=1', 'staffMonths>=3', 'staffMorale>=3'], notWithin: { self: 10 } }, weight: 5, max: 2, cast: [], amounts: { meal: 200 },
    context: 'חודש שבו שום דבר לא קרה. החנות נפתחה בזמן, הסתדרה גם בלי הנוכחות שלך, והמשכורת יצאה ביומה. שבוע שלם בלי טלפון מהחנות, וזה מרגיש מוזר. ככה נראה עסק שמחזיק את עצמו.',
    choices: [
      { id: 'rest', kind: 'other', label: 'לנצל את השקט כדי לנוח', later: 'לא כל חודש חייב להיות שיפור.', effects: [{ energy: 1 }] },
      { id: 'books', kind: 'check', label: 'לעבור על המספרים של החודש (שעה)', later: 'שעה מול הדוחות. אולי יתברר שהחודש השקט היה גם חודש רווחי, ואולי לא.', effects: [{ time: 1 }, { flag: 'checked_books' }] },
      { id: 'meal', kind: 'money', label: 'להזמין את הצוות לארוחה קטנה', later: 'ארוחה אחת, {amt:meal}. עובדים זוכרים מי שם לב אליהם כשלא היה דחוף.', effects: [{ out: ['social', 'meal', 'ארוחה עם הצוות'] }, { staff: ['mood', 'f', 1], if: ['staff:f'] }, { staff: ['mood', 'm', 1], if: ['staff:m'] }, { flag: 'team_meal' }] },
    ], wait: 1, default: 'rest' },

  { id: 'c5_absent', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מישהו לא יגיע', tags: ['staff-event'],
    when: { need: ['chapter>=5', 'staffAbsent>=1'], notWithin: { self: 3 } }, weight: 14, max: 5, cast: [], amounts: { closed: 180 },
    context: 'אחד מהצוות לא יהיה החודש: חופש, מילואים או סיבה אישית. זו לא תקלה, זה חיים, והמשכורת ממשיכה לצאת. אבל המשמרת עדיין צריכה מישהו מאחורי הדלפק.',
    choices: [
      { id: 'cover', kind: 'time', label: 'לעמוד בעצמך מאחורי הדלפק', later: 'שני בלוקי זמן, וקצת פחות כוח בסוף החודש. אבל החנות נפתחת כרגיל.', effects: [{ time: 2 }, { energy: -1 }] },
      { id: 'close', kind: 'money', label: 'לסגור שעה מוקדם יותר כל יום', later: 'לקוחות שהגיעו ומצאו סגור לא תמיד חוזרים. ההפסד הוא {amt:closed}, ואולי עוד.', effects: [{ out: ['shop', 'closed', 'שעות סגורות בחנות'] }] },
      { id: 'ask', kind: 'other', label: 'לבקש מהעובד השני להאריך משמרות', need: ['staff>=2'], later: 'הוא יסכים, בדרך כלל. ובסוף החודש יזכור כמה שעות נוספות היו.', effects: [{ staff: ['mood', 'f', -1], if: ['staff:f'] }] },
    ], wait: 1, default: 'cover' },

  // ---------------------------------------------------------------- asks and goodbyes
  { id: 'c5_raise_request', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'בקשה לעלייה בשכר', tags: ['staff-event'],
    when: { need: ['chapter>=5', 'staff>=1', 'staffMonths>=6', 'staffMorale>=2'], notWithin: { self: 8 } }, weight: 6, max: 2, cast: ['staffa', 'staffb'],
    context: '',   // [ch5] the variants carry the whole text (the engine joins the base and the variant)
    variants: [
      { id: 'f', need: ['staff:f'], context: '{name:staffa} {g.staffa:מבקש|מבקשת} רגע לשיחה. "עברו כמה חודשים. אני {g.staffa:רוצה|רוצה} לדבר על השכר, ולא רק להמשיך להסתדר."' },
      { id: 'm', need: ['!staff:f', 'staff:m'], context: '{name:staffb} {g.staffb:מבקש|מבקשת} רגע לשיחה. "המשרה גדלה מאז שהתחלתי. אני {g.staffb:רוצה|רוצה} שהשכר ישקף את זה."' },
    ],
    choices: [
      { id: 'yes', kind: 'money', label: 'להסכים לעלייה של 10%', later: 'העלייה נשארת, והיא גם מגדילה את העלות של כל חודש. קרוב לוודאי שיהיה קשה להחזיר.',
        effects: [{ staff: ['raise', 'f', 1000], if: ['variant:f'] }, { staff: ['raise', 'm', 1000], if: ['variant:m'] }, { flag: 'gave_raise' }, { follow: { id: 'c5_raise_after', after: [1, 2] } }] },
      { id: 'half', kind: 'check', label: 'להציע 5% עכשיו, ובדיקה בעוד שלושה חודשים', later: 'פשרה שמבטיחה שיחה נוספת. מי שהתכוון ליותר מרגיש מה שמרגיש.',
        effects: [{ staff: ['raise', 'f', 500], if: ['variant:f'] }, { staff: ['raise', 'm', 500], if: ['variant:m'] }, { flag: 'half_raise' }, { follow: { id: 'c5_raise_after', after: [1, 2] } }] },
      { id: 'no', kind: 'decline', label: 'להסביר למה אי אפשר כרגע, עם מספרים', later: 'תשובה כנה עם נתונים נשמעת אחרת מ"אין". היא לא תמיד מספיקה.',
        effects: [{ staff: ['mood', 'f', -1], if: ['variant:f'] }, { staff: ['mood', 'm', -1], if: ['variant:m'] }, { flag: 'refused_raise' }, { follow: { id: 'c5_raise_after', after: [1, 2] } }] },
    ], wait: 1, default: 'no' },

  { id: 'c5_wants_leave', kind: 'story', base: true, tone: 'hard', feel: 'loss', title: 'מישהו שוקל לעזוב', tags: ['staff-event'],
    when: { need: ['chapter>=5', 'staffLow:f|staffLow:m', 'staffMonths>=4'], notWithin: { self: 8 } }, weight: 9, max: 2, cast: ['staffa', 'staffb'],
    context: '',   // [ch5] the variants carry the whole text (the engine joins the base and the variant)
    variants: [
      { id: 'f', need: ['staffLow:f'], context: '{name:staffa} {g.staffa:נשאר|נשארה} אחרי הסגירה. "לא פשוט להגיד, אבל אני {g.staffa:מחפש|מחפשת} משהו אחר. לא בגלל אנשים, בגלל שאין לי לאן לגדול כאן."' },
      { id: 'm', need: ['!staffLow:f', 'staffLow:m'], context: '{name:staffb} {g.staffb:נשאר|נשארה} אחרי הסגירה. "קיבלתי הצעה. אני לא {g.staffb:מבקש|מבקשת} שתתחרה בה. {g.staffb:רציתי|רציתי} שתשמע ממני קודם."' },
    ],
    choices: [
      { id: 'raise', kind: 'money', label: 'להציע עלייה ושיחה על התפקיד', later: 'לפעמים זה מספיק. לפעמים ההחלטה כבר התקבלה, והעלייה רק מייקרת את החודשים הבאים.',
        effects: [{ staff: ['raise', 'f', 1000], if: ['variant:f'] }, { staff: ['raise', 'm', 1000], if: ['variant:m'] }, { staff: ['mood', 'f', 1], if: ['variant:f'] }, { staff: ['mood', 'm', 1], if: ['variant:m'] }, { flag: 'tried_keep' }, { follow: { id: 'c5_leave_after', after: [1, 2] } }] },
      { id: 'listen', kind: 'time', label: 'לשבת ולשמוע מה היה צריך להיות אחרת (שעה)', later: 'בלי הבטחות. לפעמים רק זה משנה, ולפעמים זה מאפשר פרידה טובה.',
        effects: [{ time: 1 }, { staff: ['mood', 'f', 2], if: ['variant:f'] }, { staff: ['mood', 'm', 2], if: ['variant:m'] }, { flag: 'listened_leave' }, { follow: { id: 'c5_leave_after', after: [1, 2] } }] },
      { id: 'wish', kind: 'other', label: 'לאחל הצלחה ולהסכים לסיים', later: 'ההעסקה מסתיימת ביוזמת העובד, בלי פיצויים. בחודשים הקרובים יהיה צורך במישהו חדש, או לעבוד בלי.',
        effects: [{ staff: ['release', 'f'], if: ['variant:f'] }, { staff: ['release', 'm'], if: ['variant:m'] }, { flag: 'let_go' }, { follow: { id: 'c5_leave_after', after: [1, 2] } }] },
    ], wait: 1, default: 'listen' },

  // ---------------------------------------------------------------- pressure and dependency
  { id: 'c5_before_payday', kind: 'story', base: true, tone: 'hard', feel: 'doubt', title: 'השבוע שלפני ה־10', tags: ['staff-event'],
    when: { need: ['chapter>=5', 'staff>=1', 'cashMonths<=1'], notWithin: { self: 6 } }, weight: 12, max: 3, cast: [], amounts: { sale: 1100 },
    context: 'עוד כמה ימים לתאריך המשכורת, והחשבון נראה כמו בסוף חודש חלש. ספק אפשר לבקש ממנו עוד שבוע. משכורת לא מתנהלת ככה: מי שלא קיבל בזמן לא מחכה בנימוס, ויש על זה תוספת. וחשבון שלא שולם הוא גם חשבון שלא שולם.',
    choices: [
      { id: 'sale', kind: 'money', label: 'למכור מלאי בהנחה השבוע', later: 'נכנס {amt:sale}, ברווח קטן או בלי. הלקוחות ירוויחו, והמדף יתרוקן.', effects: [{ in: ['shop', 'sale', 'מכירת מלאי בהנחה'] }, { flag: 'discount_sale' }] },
      { id: 'tell', kind: 'check', label: 'להגיד לצוות מה המצב לפני התאריך', later: 'שיחה לא נעימה. אנשים שמרגישים שהמעסיק מדבר איתם ישר סולחים יותר, אבל זה לא מחליף משכורת.',
        effects: [{ time: 1 }, { staff: ['mood', 'f', 1], if: ['staff:f'] }, { staff: ['mood', 'm', 1], if: ['staff:m'] }, { flag: 'told_staff' }] },
      { id: 'wait', kind: 'other', label: 'להמשיך כרגיל ולראות מה נכנס', later: 'ייתכן שיהיה מספיק. אם לא, המשכורת מאחרת, והעובדים ידעו.', effects: [{ flag: 'waited_payday' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c5_key_dependency', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מי יודע איפה הכול', tags: ['staff-event'],
    when: { need: ['chapter>=5', 'staffKey', 'staffMonths>=5'] }, weight: 6, max: 1, cast: ['staffb'], amounts: { bonus: 400 },
    context: '{name:staffb} {g.staffb:מכיר|מכירה} את הספקים בשמם, את הלקוחות בשמם ואת הקוד של הכספת. מה שברור: אם {g.staffb:הוא ייעדר|היא תיעדר} שבוע, החנות תתקיים. אם {g.staffb:הוא ילך|היא תלך}, דברים יתחילו להישבר, לאט. זו לא בעיה של {g.staffb:הוא|היא}. זו שאלה של העסק.',
    choices: [
      { id: 'write', kind: 'time', label: 'לבקש נוהל כתוב ומחליף (שעה)', later: 'מי שמלמד מחליף מרגיש לפעמים שהוא מכין לעצמו פיטורים. כדאי להגיד במפורש שזה לא כך.',
        effects: [{ time: 1 }, { staff: ['mood', 'm', 1], if: ['staff:m'] }, { flag: 'wrote_procedures' }, { mem: ['staffb', 'shared_knowledge'] }] },
      { id: 'bonus', kind: 'money', label: 'להוסיף תוספת קטנה על העבודה הנוספת', later: '{amt:bonus} חד־פעמי. אין כאן הבטחה שהוא יישאר, רק אות שנשים לב.', effects: [{ out: ['staff', 'bonus', 'תוספת על שיתוף הידע'] }, { staff: ['mood', 'm', 1], if: ['staff:m'] }, { flag: 'key_bonus' }, { mem: ['staffb', 'valued'] }] },
      { id: 'leave', kind: 'other', label: 'להשאיר הכול כמו שהוא', later: 'כל עוד זה עובד, אין סיבה לגעת. הבעיה מופיעה רק ביום שזה מפסיק.', effects: [{ flag: 'kept_dependency' }] },
    ], wait: 1, default: 'leave' },

  { id: 'c5_mentor_contract', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'מה כתוב בחוזה',
    when: { need: ['chapter>=5', 'staff>=1', 'present:mentor'] }, weight: 5, max: 1, cast: ['mentor'],
    context: '{name:mentor} {g.mentor:מביט|מביטה} בחוזה העסקה שהכנת. "יש בו שלושה דברים שאנשים מפספסים: תקופת ניסיון, הודעה מראש, ופיצויים אחרי שנה. זה לא סוד, אבל מי שלא שאל, שילם על זה אחר כך." כל הכללים כאן הם הנחת סימולציה, לא הלכה.',
    choices: [
      { id: 'sit', kind: 'time', label: 'לעבור על החוזה ביחד, סעיף סעיף (שעה)', later: 'שעה אחת. בסופה יש רשימה של מה שכדאי לשאול איש מקצוע ומה אפשר לקבוע לבד.', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'knows_contract' }] },
      { id: 'read', kind: 'check', label: 'לקרוא לבד ולחזור עם שאלות', later: 'לא עולה זמן עכשיו. השאלות יצטברו.', effects: [{ flag: 'knows_contract' }] },
      { id: 'skip', kind: 'decline', label: 'להשאיר את זה לפעם אחרת', later: 'החוזה מחכה. {name:mentor} לא ישאל שוב.', effects: [{ mem: ['mentor', 'ignored_advice'] }] },
    ], wait: 2, default: 'skip' },
]);
