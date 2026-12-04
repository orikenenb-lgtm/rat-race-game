// מסלול חיים — chapter 22 ("להחזיר") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js, ch20_base.js.
// The theme is one: what a life leaves for others, in time and in money. A young person who asks for the advice the player once needed (the mirror of chapter 1), a school and a community programme in South Africa that ask for support, a manager who wants to buy the business,
// a partner who plans to retire, the parents' hopes for the house, the friend from the first year, the mentor's last lesson, and the dream the player chose at eighteen. Giving is never scored against keeping and no card says which is right.
// The tools themselves are on the board (sim/legacy22.js): a card never prints a price, a sum or a date, never promises what mentoring, a fund or a plan will bring, and never says what the right thing to do is. The only thing a card records is how the player describes the dream (`lg: ['dream', 'kept' | 'moved' | 'open']`; story contract v1.16: ctx.lg).
// Mentoring, the fund, the plan for continuity and handing on the shop are board decisions only (propose → confirm).
// Every card is gated by `chapter>=22`. Labels ≤ 40 characters. No illness, death or accident (a plan for continuity is "who carries on", never "when"); no family described by its poverty; no origin or nationality named as a trait. Laws and customs are told "as it usually goes" and are a game assumption. No card here is `hard`.
export const CH22_BASE = Object.freeze([
  // ---------------------------------------------------------------- a young person asks (the mirror of the first chapter)
  { id: 'c22_young_asks', kind: 'story', base: true, tone: 'warm', feel: 'hope', title: 'מישהי שואלת איך מתחילים',
    when: { need: ['chapter>=22', '!flag:lg_ask'] }, weight: 46, cast: [], amounts: {},
    context: 'תמר, בת עשרים ושתיים, עם משכורת ראשונה שנכנסה לחשבון לפני שבועיים, שואלת בהודעה אם אפשר לקבוע חצי שעה. היא לא מבקשת כסף. היא מבקשת לדעת איך נראה חודש "רגיל" אצל מי שכבר עשה את זה, ומה היא הייתה צריכה לדעת לפני שהתחילה. בשיחה כזאת פעם ישבו מולך, ועכשיו זה התור שלך לשבת בצד השני.',
    choices: [
      { id: 'half', kind: 'check', label: 'להגיד כן ולקבוע חצי שעה', later: 'חצי שעה בבית קפה. היא מביאה מחברת עם שלוש שאלות, ואחת מהן אי אפשר לענות עליה בשורה אחת. מה שנשאר אחרי השיחה הוא ההחלטה לפגוש שוב, אם שני הצדדים רוצים.', effects: [{ time: 1 }, { flag: 'lg_ask' }, { follow: { id: 'c22_after_ask', after: [2, 3] } }] },
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס "להחזיר"', later: 'בכרטיס רואים מה חניכה לוקחת מהחודש, ומה אפשר לתת בכסף במקום בזמן. אין שם המלצה, וההחלטה נשארת פתוחה.', effects: [{ flag: 'lg_ask' }, { follow: { id: 'c22_after_ask', after: [2, 3] } }] },
      { id: 'later', kind: 'postpone', label: 'להגיד שחוזרים אליה בעוד שבוע', later: 'היא עונה "בכיף, אין לחץ". השאלות שלה נשארות בהודעה, ואפשר לחזור אליהן.', effects: [{ flag: 'lg_ask' }] },
    ], wait: 1, default: 'later' },

  { id: 'c22_ment_first_step', kind: 'story', base: true, tone: 'warm', feel: 'trust', title: 'התקציב הראשון שלה',
    when: { need: ['chapter>=22', 'lg:ment1', '!flag:lg_m1'] }, weight: 40, cast: [],
    context: 'תמר מביאה לפגישה טבלה שבנתה לבד: משכורת למעלה, שכר דירה, תחבורה, אוכל, וצבע אדום בשורה אחת שהיא לא מצליחה להסביר. היא לא שואלת מה לעשות. היא שואלת איך אתם מסתכלים על טבלה כזאת, ומה מחפשים קודם.',
    choices: [
      { id: 'ask', kind: 'check', label: 'לשאול מה היא עצמה רואה בה', later: 'היא מתעכבת על השורה האדומה ואחר כך אומרת: "זה כל מה שלא רשמתי." בשביל משפט כזה שווה לשבת. הטבלה הבאה שלה תהיה עם שורה לכל מה שלא נרשם.', effects: [{ time: 1 }, { flag: 'lg_m1' }] },
      { id: 'story', kind: 'other', label: 'לספר איך נראתה הטבלה הראשונה שלך', later: 'שורות מחוקות, סכומים מעוגלים, ושורה שנקראת "שונות" ושווה יותר מכל השאר. היא צוחקת, ומתקנת את שלה.', effects: [{ flag: 'lg_m1' }] },
      { id: 'skip', kind: 'postpone', label: 'להשאיר לה לעבור על זה לבד', later: 'היא לוקחת את הטבלה הביתה. אין תשובה בפגישה, ויש לה עוד חודש לנסות.', effects: [{ flag: 'lg_m1' }] },
    ], wait: 1, default: 'skip' },

  { id: 'c22_ment_offer', kind: 'story', base: true, tone: 'warm', feel: 'hope', title: 'הצעת העבודה שלה',
    when: { need: ['chapter>=22', 'lg:ment3', '!flag:lg_m3'] }, weight: 40, cast: [],
    context: 'לתמר יש הצעה לעבודה שנייה, בחברה גדולה יותר. השכר מעט גבוה יותר, ההתחלה בעוד חודשיים, והיא מתלבטת אם לבקש עוד. "לא רוצה שיחשבו שאני חמדנית," היא אומרת, וזה המשפט שחוזר אצל הרבה אנשים בדיוק במקום הזה.',
    choices: [
      { id: 'numbers', kind: 'check', label: 'לעבור איתה על מה שהוצע במספרים', later: 'שורה לשכר, שורה לימי חופשה, שורה לקרן ההשתלמות. היא מגלה שמה שנראה כמו תוספת קטנה הוא הפרש גדול בשנה, ושואלת מה נהוג לבקש.', effects: [{ time: 1 }, { flag: 'lg_m3' }] },
      { id: 'own', kind: 'other', label: 'להגיד שההחלטה שלה', later: 'היא מהנהנת. "אני רוצה לחשוב על זה לבד, ואחר כך אספר." מרווח כזה נותן לה לטעות בכוחות עצמה, ולדעת שיש עם מי לדבר אחרי.', effects: [{ flag: 'lg_m3' }] },
      { id: 'later', kind: 'postpone', label: 'לקבוע שיחה נוספת לפני שהיא עונה', later: 'שיחה קצרה ביום ראשון בערב. עד אז יש לה זמן לקרוא את החוזה פעם שנייה.', effects: [{ flag: 'lg_m3' }] },
    ], wait: 1, default: 'later' },

  { id: 'c22_late_week', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'חודש בלי פגישה',
    when: { need: ['chapter>=22', 'lg:late', '!flag:lg_late'] }, weight: 34, cast: [],
    context: 'החודש נגמר בלי פגישה עם תמר. לא בגלל החלטה: היה חודש מלא, וזמן פנוי לא נשאר. היא לא התלוננה. היא שלחה הודעה קצרה: "אם לא מסתדר, אין בעיה", וזה בדיוק המשפט שמראה שזה חשוב לה.',
    choices: [
      { id: 'call', kind: 'check', label: 'להתקשר ולקבוע מועד חדש', later: 'שיחה של חמש דקות, ופגישה בשבוע הבא. כמה פגישות אפשר לקיים תלוי בכמה זמן פנוי נשאר בחודש, ואין דרך לעקוף את זה.', effects: [{ time: 1 }, { flag: 'lg_late' }] },
      { id: 'note', kind: 'other', label: 'לשלוח הודעה ולהסביר', later: 'שורה כנה: "היה חודש עמוס, ואני רוצה לחזור." היא עונה בסמיילי, ובפגישה הבאה אין צורך להתנצל שוב.', effects: [{ flag: 'lg_late' }] },
      { id: 'pause', kind: 'postpone', label: 'להשאיר את זה לחודש הבא', later: 'ההודעה שלה נשארת בלי תשובה עוד כמה ימים. מי שמחכה לתשובה מזהה את הזמן שעבר.', effects: [{ flag: 'lg_late' }] },
    ], wait: 1, default: 'pause' },

  // ---------------------------------------------------------------- giving: causes in South Africa, and a plain product
  { id: 'c22_two_ways', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'שלוש דרכים לתת',
    when: { need: ['chapter>=22', 'lg:nofund', '!flag:lg_ways'] }, weight: 34, cast: [], amounts: {},
    context: 'בערב של חשבונות, ליד קופסת קבלות, עולה השאלה איך נותנים. אפשר לתת לאדם או לארגון ישירות, בהעברה חד־פעמית. אפשר להפריש לקרן שמחלקת לאורך זמן, לנושאים שבוחרים מראש, ולקבל זיכוי מס על חלק מההפרשה. אפשר לתת בזמן: חניכה, ייעוץ, שעות. אף דרך אינה "הנכונה", ולכל אחת יש מחיר אחר.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות מספרים', later: 'בכרטיס יש שלוש הפרשות, שלוש תוכניות חלוקה ושורה על הזיכוי. הזיכוי הוא חלק מהסכום ולא יותר ממנו, והכסף שהופרש לא חוזר לחשבון.', effects: [{ time: 1 }, { flag: 'lg_ways' }] },
      { id: 'which', kind: 'check', label: 'לחשוב אילו נושאים קרובים ללב', later: 'ברשימה: חינוך, קהילה מקומית, ועוד שורה אחת שנמחקת. רשימה קצרה עוזרת יותר מרשימה שלמה.', effects: [{ time: 1 }, { flag: 'lg_ways' }] },
      { id: 'later', kind: 'postpone', label: 'להשאיר את זה לחודש שקט יותר', later: 'הקבלות חוזרות לקופסה. השאלה נשארת איתך, בלי תאריך.', effects: [{ flag: 'lg_ways' }] },
    ], wait: 1, default: 'later' },

  { id: 'c22_school_jhb', kind: 'story', base: true, tone: 'warm', feel: 'hope', title: 'בית ספר בג׳והנסבורג',
    when: { need: ['chapter>=22', '!flag:lg_jhb'] }, weight: 36, cast: [], amounts: {},
    context: 'מנהלת של בית ספר יסודי בשכונה בג׳והנסבורג שולחת מכתב, אחרי שעמותה שמכירה את הפרויקט הפנתה אליך. יש בבית הספר חדר מחשבים עם שישה מחשבים לשלוש כיתות, ויש מורה שמוכנה ללמד אחר הצהריים אם יהיו ציוד ותשלום סמלי לשעות. המכתב לא מבקש "תרומה": הוא מפרט מה יש, מה חסר, ומה יידרש כדי להמשיך בלי עזרה.',
    choices: [
      { id: 'report', kind: 'check', label: 'לבקש דוח קצר על השנה שעברה', later: 'שלושה עמודים: כמה תלמידים, מה נרכש בשנה שעברה, וגם מה לא הצליח. המנהלת כותבת על מה שלא הצליח בלי להתנצל, וזה מה שגורם לסמוך על שאר הדף.', effects: [{ time: 1 }, { flag: 'lg_jhb' }, { follow: { id: 'c22_after_school', after: [3, 5] } }] },
      { id: 'fund', kind: 'other', label: 'לענות שנתינה עוברת דרך הקרן', later: 'המנהלת מבינה: ההחלטה תיעשה על פי תוכנית חלוקה, בהפרשות קבועות, ולא כהעברה חד־פעמית. היא מבקשת רק שידעו מראש מה צפוי, כדי שתוכל לתכנן שנה.', effects: [{ flag: 'lg_jhb' }, { follow: { id: 'c22_after_school', after: [3, 5] } }] },
      { id: 'later', kind: 'postpone', label: 'להודות ולהגיד שתהיה תשובה בהמשך', later: 'המנהלת עונה: "מובן, אנחנו כאן." המכתב נשאר בתיקייה, והחדר עם שישה המחשבים ממשיך לעבוד.', effects: [{ flag: 'lg_jhb' }] },
    ], wait: 1, default: 'later' },

  { id: 'c22_tax_note', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מה הזיכוי באמת עושה',
    when: { need: ['chapter>=22', 'lg:fund', '!flag:lg_tax'] }, weight: 28, cast: [], amounts: {},
    context: 'רואה החשבון, בטלפון, מסביר על הזיכוי: "זה לא מחזיר את מה שנתת. זה מחזיר חלק, ורק על סכום עד תקרה בשנה." הוא מוסיף שהכללים משתנים, ושמה שנאמר כאן הוא הנחת סימולציה לצורך המשחק, לא ייעוץ מס. בסוף מה שחשוב הוא שנתינה עולה כסף, גם אחרי הזיכוי.',
    choices: [
      { id: 'ceiling', kind: 'check', label: 'לשאול מה התקרה ומה קורה מעליה', later: 'מעל התקרה אין זיכוי, אבל ההפרשה עצמה עדיין נכונה. התקרה קובעת רק כמה מההפרשה מקבל זיכוי באותה שנה, ולכן יש מי שמפזרים הפרשות על פני שנים.', effects: [{ time: 1 }, { flag: 'lg_tax' }] },
      { id: 'more', kind: 'other', label: 'להגיד שהזיכוי לא היה השיקול', later: 'הוא מהנהן. "אז נשאר רק לבחור לאן." רואה חשבון טוב יודע מתי לסיים את ההסבר.', effects: [{ flag: 'lg_tax' }] },
      { id: 'later', kind: 'postpone', label: 'לבקש שישלח את זה בכתב', later: 'מייל של חצי עמוד, עם טבלה קטנה ושורה בסוף: "זו הנחת סימולציה, לא ייעוץ".', effects: [{ flag: 'lg_tax' }] },
    ], wait: 1, default: 'later' },

  // ---------------------------------------------------------------- the business and the people who carry it on
  { id: 'c22_manager_buys', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'המנהל רוצה לקנות',
    when: { need: ['chapter>=22', 'lg:shop', '!flag:lg_mgr'] }, weight: 46, cast: [], amounts: {},
    context: 'מי שמנהל את העסק ביום־יום, ועובד איתך שנים, מבקש שיחה בסוף היום. "אני לא רוצה לעזוב," הוא אומר, "אני רוצה לקנות. לא בבת אחת, ולא בלי שנדבר על מחיר שנראה לשנינו הוגן." הוא כבר חשב על זה, וגם על מה שהוא עוד לא יודע: חוזה השכירות, הספקים, ומה קורה ללקוחות הקבועים.',
    choices: [
      { id: 'numbers', kind: 'check', label: 'לפתוח את הכרטיס ולבדוק הערכה', later: 'בכרטיס יש הערכה מתוך השנה האחרונה, ושלוש דרכים להעברה עם מספרים: מכירה מיידית בהנחה, העברה בתשלומים, ומעבר מנוהל. אין שם המלצה.', effects: [{ time: 1 }, { flag: 'lg_mgr' }, { follow: { id: 'c22_after_manager', after: [2, 4] } }] },
      { id: 'ask', kind: 'other', label: 'לשאול איך הוא מדמיין את המימון', later: 'הוא מתכוון לשלם מהרווחים, חלק מראש וחלק לאורך זמן. התוכנית מהירה מדי בנקודה אחת, וזה מה שנוח לדבר עליו בשיחה השנייה.', effects: [{ time: 1 }, { flag: 'lg_mgr' }, { follow: { id: 'c22_after_manager', after: [2, 4] } }] },
      { id: 'later', kind: 'postpone', label: 'להגיד שצריך לחשוב על זה', later: 'הוא מנסה שלא להראות שהוא מאוכזב. "ברור, אין מהירות." הרעיון נשאר על השולחן, וגם הוא.', effects: [{ flag: 'lg_mgr' }] },
    ], wait: 1, default: 'later' },

  { id: 'c22_partner_retires', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'השותף מדבר על פרישה',
    when: { need: ['chapter>=22', 'present:partner', 'ptn:active', '!flag:lg_ptn'] }, weight: 30, cast: ['partner'],
    context: '{name:partner} {g.partner:מספר|מספרת} על תוכנית: בעוד שנתיים, שלוש, {g.partner:הוא רוצה|היא רוצה} להקטין, ובהמשך לפרוש מהעסק המשותף. {g.partner:הוא לא מבקש|היא לא מבקשת} החלטה. {g.partner:הוא רוצה|היא רוצה} לדעת איך אתם רואים את זה, כדי שאף אחד לא ייתפס בהפתעה, והשיחה הזאת צריכה להיות עם מספרים, גם אם לא היום.',
    choices: [
      { id: 'timeline', kind: 'check', label: 'לשאול איך נראית לו או לה השנה הבאה', later: '{name:partner} {g.partner:מתאר|מתארת}: פחות ימים, מסירה הדרגתית של לקוחות, ואולי מישהו שנכנס במקומו. אפשר להתחיל מזה, בלי להחליט כלום.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { flag: 'lg_ptn' }] },
      { id: 'paper', kind: 'other', label: 'להציע לכתוב הסכם שמסדר את הפרישה', later: '{name:partner} {g.partner:מסכים|מסכימה} מיד. ההסכם הראשון שלכם נכתב כשהיה קל לכתוב אותו, וגם עכשיו כדאי לעדכן אותו כשזה עוד קל.', effects: [{ trust: ['partner', 1] }, { flag: 'lg_ptn' }] },
      { id: 'later', kind: 'postpone', label: 'להגיד שחוזרים לזה בהמשך', later: '{name:partner} {g.partner:מהנהן|מהנהנת}. "בסדר, רק שלא נגלה את זה מאוחר מדי." המשפט נשאר.', effects: [{ flag: 'lg_ptn' }] },
    ], wait: 1, default: 'later' },

  { id: 'c22_plan_talk', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'שיחה על תכנון להמשכיות',
    when: { need: ['chapter>=22', 'lg:noheirs', '!flag:lg_plan'] }, weight: 36, cast: [], amounts: {},
    context: 'עורכת הדין של המשפחה מציעה לשבת על "תכנון להמשכיות". היא מסבירה שזה מסמך אחד שקובע מי ממשיך אחריך ובאיזה סדר, ואם רוצים, חלק מהרכוש שמיועד לנושאים שאכפת לך מהם. היא לא מדברת על מתי, רק על איך, וכל מה שכתוב אפשר לעדכן. המסמך נשאר יציב כשהחיים משתנים, וזה כל הרעיון.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות את האפשרויות', later: 'בכרטיס יש שלוש חלוקות ושכר טרחה חד־פעמי. אין שם המלצה, והמסמך עצמו לא משנה שום דבר בכסף היום.', effects: [{ time: 1 }, { flag: 'lg_plan' }] },
      { id: 'who', kind: 'check', label: 'לרשום מי ממשיך למי', later: 'שלושה שמות, סדר, ושורה שנמחקת ונכתבת מחדש. רשימה כזאת אומרת על הבית יותר ממה שחשבת.', effects: [{ time: 1 }, { flag: 'lg_plan' }] },
      { id: 'later', kind: 'postpone', label: 'לקבוע פגישה בחודש הבא', later: 'היא רושמת ביומן ושולחת רשימה של שלושה דברים להביא: תעודות זהות, פרטי חשבונות ושמות. הכול פשוט יותר ממה שנראה.', effects: [{ flag: 'lg_plan' }] },
    ], wait: 1, default: 'later' },

  { id: 'c22_parents_house', kind: 'story', base: true, tone: 'warm', feel: 'trust', title: 'מה ההורים רוצים לשמר',
    when: { need: ['chapter>=22', 'present:family', 'rel:family>=2', '!flag:lg_par'] }, weight: 30, cast: ['family'],
    context: 'בארוחת שישי {name:family} {g.family:שואל|שואלת} בלי הקדמה אם חשבתם פעם על הבית: מה היה הכי חשוב בו, ומה הייתם רוצים שיישאר. לא מדובר על כסף. מדובר על המטבח, הגינה, המדף עם הספרים. {g.family:הוא מדבר|היא מדברת} על המשכיות כמו על שיחה רגילה.',
    choices: [
      { id: 'listen', kind: 'check', label: 'לשבת ולשמוע מה חשוב להם', later: 'שלוש שעות, עוגה וקפה. {name:family} {g.family:מספר|מספרת} על שנים שלא היו ידועות לך, ועל מה ששווה לעבור הלאה. אף אחד לא מסכם, וכולם יודעים שזה נשאר בבית.', effects: [{ time: 1 }, { rel: ['family', 1] }, { flag: 'lg_par' }, { follow: { id: 'c22_after_parents', after: [2, 4] } }] },
      { id: 'write', kind: 'other', label: 'להציע לכתוב את זה ביחד', later: 'דף אחד בכתב יד: מה לשמור, מה אפשר לשנות, ומי אחראי על מה. {name:family} {g.family:חותם|חותמת} בתחתית, מתוך הרגל.', effects: [{ time: 1 }, { trust: ['family', 1] }, { flag: 'lg_par' }, { follow: { id: 'c22_after_parents', after: [2, 4] } }] },
      { id: 'later', kind: 'postpone', label: 'להגיד שמדברים על זה בהמשך', later: '{name:family} {g.family:מהנהן|מהנהנת}. "כשיהיה לך זמן." השיחה לא נעלמת, רק מחכה.', effects: [{ flag: 'lg_par' }] },
    ], wait: 1, default: 'later' },

  { id: 'c22_friend_returns', kind: 'story', base: true, tone: 'warm', feel: 'hope', title: 'החבר מהשנה הראשונה',
    when: { need: ['chapter>=22', 'present:friend', '!flag:lg_friend'] }, weight: 28, cast: ['friend'],
    context: '{name:friend} {g.friend:מתקשר|מתקשרת} בלי סיבה, אחרי חודשים. "בא לי לספר לך מה קרה מאז," {g.friend:הוא אומר|היא אומרת}, "ולשמוע אם עדיין יש לך את הטבלה ההיא מהשנה הראשונה." {g.friend:הוא זוכר|היא זוכרת} את הימים של ההתחלה: מי הלווה למי, ואיזו שיחה הייתה קשה. עכשיו יש לשניכם חיים שונים, ואותו ערב קפה.',
    choices: [
      { id: 'meet', kind: 'check', label: 'לקבוע ערב בשבוע הקרוב', later: 'ערב ארוך. {name:friend} {g.friend:מספר|מספרת} על עבודה, על בית, ועל שנה שבה הכול התהפך ואז חזר. בסוף שניכם צוחקים על ההתחלה, ועל כמה זה נראה אז גדול.', effects: [{ time: 1 }, { rel: ['friend', 1] }, { flag: 'lg_friend' }] },
      { id: 'mirror', kind: 'other', label: 'לספר לו או לה על תמר', later: '{name:friend} {g.friend:מקשיב|מקשיבה} {g.friend:ושואל|ושואלת} שאלה אחת: "ומי היה האדם שלך?" שניכם יודעים את התשובה, וזה לא נאמר בקול.', effects: [{ rel: ['friend', 1] }, { flag: 'lg_friend' }] },
      { id: 'later', kind: 'postpone', label: 'להגיד שחייבים להיפגש, וביום אחר', later: 'שניכם יודעים שזה יקרה. עד אז, הודעות קצרות בקבוצה.', effects: [{ flag: 'lg_friend' }] },
    ], wait: 1, default: 'later' },

  { id: 'c22_mentor_last', kind: 'story', base: true, tone: 'warm', feel: 'trust', title: 'השיעור האחרון של המנטור',
    when: { need: ['chapter>=22', 'present:mentor', 'rel:mentor>=2', '!flag:lg_mentor'] }, weight: 34, cast: ['mentor'],
    context: '{name:mentor} {g.mentor:מזמין|מזמינה} אותך לשיחה ארוכה מהרגיל. "אני {g.mentor:פורש|פורשת} מהעבודה בסוף השנה," {g.mentor:הוא אומר|היא אומרת}, "ולא ממה שאני עושה: אמשיך לקרוא, ללמד קצת, ולטייל. אבל הפגישות הקבועות נגמרות." {g.mentor:הוא שותק|היא שותקת} רגע, ואז: "יש דבר אחד שלא אמרתי לך בכל השנים, ואני רוצה לומר אותו עכשיו."',
    choices: [
      { id: 'listen', kind: 'check', label: 'לשאול מה הדבר הזה', later: '"שאין צורך להיות מי שהצליח כדי להיות מי שנותן. אנשים שחיכו להצליח קודם, לרוב לא התחילו." המשפט נאמר פעם אחת, בלי הדגשה.', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { flag: 'lg_mentor' }, { follow: { id: 'c22_after_mentor', after: [2, 3] } }] },
      { id: 'thanks', kind: 'other', label: 'להגיד תודה על כל השנים', later: '{name:mentor} {g.mentor:מחייך|מחייכת}. "לא נעלמים. רק משנים את סדר הפגישות." נשאר בין שניכם משהו שלא צריך להסביר.', effects: [{ rel: ['mentor', 1] }, { flag: 'lg_mentor' }, { follow: { id: 'c22_after_mentor', after: [2, 3] } }] },
      { id: 'later', kind: 'postpone', label: 'לבקש לקבוע עוד פגישה לפני הסוף', later: '{name:mentor} {g.mentor:רושם|רושמת} ביומן. "בשמחה, אחרי החגים."', effects: [{ flag: 'lg_mentor' }] },
    ], wait: 1, default: 'later' },

  // ---------------------------------------------------------------- the dream
  { id: 'c22_dream_end', kind: 'story', base: true, tone: 'warm', feel: 'hope', title: 'החלום שנכתב בגיל שמונה עשרה',
    when: { need: ['chapter>=22', 'lg:nodream'] }, weight: 40, cast: [],
    context: 'בתיקייה ישנה, מתחת לחשבונות, יש דף שנכתב בגיל שמונה עשרה: שורה אחת על חלום, ומספר שנראה אז גדול. עכשיו הדף מול העיניים, והמספר נראה אחרת. השאלה היא לא אם הצלחת. השאלה היא איך {g:אתה מתאר|את מתארת} את החלום הזה היום, במילים שלך.',
    choices: [
      { id: 'kept', kind: 'other', label: 'החלום נשאר, ואני קרוב אליו', later: 'השורה נקראת פעם שנייה, ואחר כך הדף חוזר למקומו. יש דברים שלא צריך להמשיך לבדוק כל חודש.', effects: [{ lg: ['dream', 'kept'] }, { flag: 'lg_dream' }] },
      { id: 'moved', kind: 'other', label: 'החלום השתנה בדרך', later: 'מי שכתב את השורה הזאת היה אחר, ואולי מה שהוא רצה באמת נמצא בשורה אחרת. לא כל חלום נשאר כמו שנכתב, וזה בסדר גמור.', effects: [{ lg: ['dream', 'moved'] }, { flag: 'lg_dream' }] },
      { id: 'open', kind: 'other', label: 'החלום עוד בדרך', later: 'הדף נשאר על השולחן, ולא חוזר לתיקייה. יש חלומות שנמדדים בשנים, ולא בפרקים.', effects: [{ lg: ['dream', 'open'] }, { flag: 'lg_dream' }] },
    ], wait: 1, default: 'open' },

]);
