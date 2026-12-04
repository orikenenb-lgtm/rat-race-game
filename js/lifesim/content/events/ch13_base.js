// מסלול חיים — chapter 13 ("מטבע שלישי") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js, ch11_base.js.
// The theme is one: money that arrives in a currency whose rate nobody controls. A buyer in London who pays in pounds, the bank's desk that lays three sheets on the table, the first invoice, a pound that moves overnight (down in one card, up in another),
// a partner who is sure of the next move, a mentor with a drawing of two arrows, a trade show, a worker who asks for part of the pay in pounds, an accountant with a new line in the report, a pound account, a supplier in Britain, a year in pounds.
// The tools themselves are on the board (sim/fx.js): a card never prints a price, a rate or a date, never promises what a hedge or an open position will bring, and never says what the right thing to do is. A card can open the line the player asks for,
// ask for the UK supplier, set the limit or keep the receipts in the pound account (`fx` effects, story contract v1.12: ctx.fx) and says in plain words what each one is. The client and the supplier are ordinary companies: no word about a country's people.
// Every card is gated by `chapter>=13`. Labels ≤ 40 characters. No illness, death or accident; no family described by its poverty. Laws are told "as it usually goes" and are a game assumption. No card here is `hard`.
export const CH13_BASE = Object.freeze([
  // ---------------------------------------------------------------- before the line
  { id: 'c13_news', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'החדשות על הלירה',
    when: { need: ['chapter>=13', 'fx:noline', '!flag:fx_news'] }, weight: 30, cast: [], amounts: {},
    context: 'בחדשות של הבוקר שני כלכלנים מדברים על הלירה שטרלינג. אחד אומר שהיא תתחזק, השני שהיא תיחלש, ושניהם מדברים בביטחון מלא. מי שמוכר או קונה במטבע שאינו שלו מכניס לחשבון עוד דבר אחד שאף אחד לא מבטיח לו: השער ביום שהכסף מגיע.',
    choices: [
      { id: 'read', kind: 'check', label: 'לקרוא את הניתוח עד הסוף', later: 'עמוד וחצי. בסוף הוא אומר שאי אפשר לדעת, וזה כנראה החלק הכי כנה בו.', effects: [{ time: 1 }, { flag: 'fx_news' }] },
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס "מטבע שלישי" בלוח', later: 'שם רואים את השער של היום, חשבוניות אם יש, והכלים כולם עם מה שהם עולים. אף אחד מהם לא מסומן כמומלץ.', effects: [{ flag: 'fx_news' }] },
      { id: 'on', kind: 'postpone', label: 'להמשיך את היום כרגיל', later: 'חדשות על שערים נשארות חדשות עד שיש חשבונית שתלויה בהן.', effects: [] },
    ], wait: 1, default: 'on' },

  { id: 'c13_buyer_pays', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'קונה מלונדון',
    when: { need: ['chapter>=13', 'fx:noline', '!flag:fx_buyer'] }, weight: 40, cast: [], amounts: {},
    context: 'הקונה מלונדון כותב אחרי שראה דוגמאות מהסחורה. הוא רוצה חשבונית אחת בחודש, ולשלם בלירות שטרלינג, שלושה חודשים אחרי שהיא יוצאת. זה נשמע פשוט. מה שלא כתוב במייל: בין החשבונית לתשלום השער זז, פעם לכאן ופעם לכאן, והסכום שיגיע בשקלים לא נקבע היום.',
    choices: [
      { id: 'small', kind: 'other', label: 'לפתוח קו קטן, חשבונית בחודש', later: 'המייל נענה. אם החשבון מכסה את עמלת הפתיחה, הקו מופיע בכרטיס "מטבע שלישי" בלוח, והחשבונית הראשונה יוצאת בחודש הבא.', effects: [{ time: 1 }, { flag: 'fx_buyer' }, { fx: ['open', 'a'] }, { follow: { id: 'c13_after_buyer', after: [2, 3] } }] },
      { id: 'big', kind: 'other', label: 'לפתוח קו גדול, פי שניים', later: 'המייל נענה. אם החשבון מכסה את עמלת הפתיחה, הקו מופיע בכרטיס בלוח. חשבוניות גדולות יותר הן גם סכום גדול יותר שמחכה לשער.', effects: [{ time: 1 }, { flag: 'fx_buyer' }, { fx: ['open', 'b'] }, { follow: { id: 'c13_after_buyer', after: [2, 3] } }] },
      { id: 'refs', kind: 'check', label: 'לבקש ממנו הפניות לפני שמחליטים', later: 'הוא שולח שני שמות של חברות שעובדים איתו. עשרים דקות בטלפון, והתמונה ברורה יותר. עוד לא נפתח שום קו.', effects: [{ time: 1 }, { flag: 'fx_buyer' }, { follow: { id: 'c13_buyer_again', after: [1, 2] } }] },
      { id: 'no', kind: 'decline', label: 'להודות לו, ולא עכשיו', later: 'תשובה מנומסת. אם יהיה עניין, הדלת פתוחה, ויש עוד אנשים בלונדון.', effects: [{ flag: 'fx_buyer' }] },
    ], wait: 1, default: 'no' },

  { id: 'c13_fx_desk', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'שולחן המט"ח בבנק',
    when: { need: ['chapter>=13', 'fx:line', '!flag:fx_desk'] }, weight: 30, cast: [], amounts: {},
    context: 'בבנק מזמינים לשיחה של עשר דקות עם מי שיושב בשולחן המט"ח. הוא לא מוכר כלום, הוא מניח שלושה דפים. קיבוע שער: שער ידוע מראש, בעמלה, והתחייבות לשני הכיוונים. רצפה: פרמיה על זכות, בלי התחייבות. והדף השלישי ריק: החשיפה נשארת פתוחה, וזה לא עולה כלום עד שזה כן עולה. בסוף הוא אומר: "איזה מהם מתאים, את זה רק המספרים שלך יגידו."',
    choices: [
      { id: 'read', kind: 'check', label: 'לעבור על שלושת הדפים בנחת', later: 'כל דף כותב מה הוא עולה, מה הוא קובע ומה לא. אותם הדפים נמצאים בכרטיס "מטבע שלישי" בלוח, על כל חשבונית.', effects: [{ time: 1 }, { flag: 'fx_desk' }, { follow: { id: 'c13_after_desk', after: [1, 2] } }] },
      { id: 'floor', kind: 'check', label: 'לשאול על הרצפה בפירוט', later: 'משלמים פרמיה. אם השער ביום התשלום נמוך מהרצפה, מקבלים את ההפרש. אם לא, הפרמיה נשארת אצל הבנק. הוא מוסיף ביושר שרוב הזמן היא לא משמשת.', effects: [{ time: 1 }, { flag: 'fx_desk' }] },
      { id: 'take', kind: 'other', label: 'לקחת את הדפים ולהמשיך', later: 'שלושה דפים בתיק. הם מחכים.', effects: [{ flag: 'fx_desk' }] },
    ], wait: 1, default: 'take' },

  { id: 'c13_first_invoice', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'החשבונית הראשונה',
    when: { need: ['chapter>=13', 'fx:line', 'fx:invoice', 'fx:nolimit', '!flag:fx_first'] }, weight: 40, cast: [], amounts: {},
    context: 'החשבונית הראשונה יצאה ללונדון. בכרטיס "מטבע שלישי" כתוב כמה הלירות שוות היום בשקלים, בעוד כמה חודשים הן מגיעות, ומה אפשר לעשות עד אז. חשבונית אחת פתוחה היא סכום קטן. כשיש כמה יחד, מי שלא מסתכל בכרטיס מגלה את השער ביום התשלום, ורק אז.',
    choices: [
      { id: 'half', kind: 'other', label: 'לקבוע מגבלה של חצי חשבונית', later: 'המגבלה נרשמת. היא לא מונעת שום דבר, היא רק מה שנספר: בסוף כל חודש הכרטיס בודק אם החשיפה הפתוחה בתוכה, ומה לא מכוסה בקיבוע או ברצפה לא נחשב מוגן.', effects: [{ flag: 'fx_first' }, { fx: ['limit', 5000] }] },
      { id: 'one', kind: 'other', label: 'לקבוע מגבלה של חשבונית אחת', later: 'המגבלה נרשמת. חשבונית אחת פתוחה היא המגבלה הרחבה ביותר שהכרטיס מכיר, ומי שעובר אותה מתחיל את הספירה מחדש.', effects: [{ flag: 'fx_first' }, { fx: ['limit', 10000] }] },
      { id: 'look', kind: 'check', label: 'לראות את הכרטיס בלי לקבוע שום דבר', later: 'חמש דקות עם המספרים. אפשר לקבוע מגבלה בכל חודש, ואפשר גם לא.', effects: [{ time: 1 }, { flag: 'fx_first' }] },
      { id: 'later', kind: 'postpone', label: 'להשאיר את זה לחודש הבא', later: 'עוד חשבונית ללונדון בדרך, והשער ימשיך לזוז בלי קשר.', effects: [] },
    ], wait: 1, default: 'later' },

  // ---------------------------------------------------------------- the rate moves
  { id: 'c13_pound_drops', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הלירה ירדה בלילה',
    when: { need: ['chapter>=13', 'fx:drop', 'fx:invoice', '!flag:fx_drop'] }, weight: 60, cast: [], amounts: {},
    context: 'בבוקר פותחים את האפליקציה והלירה נמוכה בכמה אחוזים מלפני שבוע. אין מה לעשות עם זה כמו שעושים עם חדשות. החשבוניות שעוד לא שולמו שוות פחות שקלים מאתמול. הסכום שיגיע ביום התשלום הוא השער של אותו יום, ואותו אף אחד לא מכיר.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות כמה זה', later: 'המספר בשקלים, חשבונית אחרי חשבונית. לא מפחיד ולא מרגיע, פשוט המספר.', effects: [{ time: 1 }, { flag: 'fx_drop' }, { follow: { id: 'c13_after_drop', after: [1, 2] } }] },
      { id: 'desk', kind: 'other', label: 'להתקשר לשולחן המט"ח', later: 'הוא מקשיב עד הסוף. "קיבוע שנקבע עכשיו נקבע לפי השער של היום, ולא לפי מה שהיה אתמול." אחרי שהשער ירד אי אפשר לקבוע את מה שהיה.', effects: [{ time: 1 }, { flag: 'fx_drop' }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות ולראות לאן זה הולך', later: 'המתנה היא גם החלטה. לפעמים השער חוזר, לפעמים לא, ואף אחד לא יודע מראש.', effects: [] },
    ], wait: 1, default: 'wait' },

  { id: 'c13_pound_rises', kind: 'story', base: true, tone: 'neutral', feel: 'relief', title: 'הלירה עלתה',
    when: { need: ['chapter>=13', 'fx:rise', 'fx:invoice', '!flag:fx_rise'] }, weight: 50, cast: [], amounts: {},
    context: 'הלירה עלתה בכמה אחוזים בשבועות האחרונים, והחשבוניות שעוד לא שולמו שוות יותר שקלים מאז שיצאו. מי שקיבע שער מקבל את מה שקבע, גם כשהשער היום גבוה ממנו. מי שלא קיבע מקבל לפי השער של יום התשלום, כל עוד הוא נשאר כמו שהוא.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות איפה זה עומד', later: 'ליד כל חשבונית כתוב אם קבעו עליה משהו. לפעמים זה נראה אחרת מכפי שזכרת.', effects: [{ time: 1 }, { flag: 'fx_rise' }] },
      { id: 'plan', kind: 'other', label: 'להשאיר את התוכנית כמו שהיא', later: 'עלייה היא לא סיבה להחליף תוכנית, וגם לא סיבה להישאר איתה. זה רק מידע על היום.', effects: [{ flag: 'fx_rise' }] },
      { id: 'later', kind: 'postpone', label: 'לא עכשיו', later: 'מחר השער יהיה אחר.', effects: [] },
    ], wait: 1, default: 'later' },

  // ---------------------------------------------------------------- people around
  { id: 'c13_partner_bets', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'השותף בטוח בלירה',
    when: { need: ['chapter>=13', 'fx:invoice', 'ptn:active', 'present:partner', '!flag:fx_partner'] }, weight: 28, cast: ['partner'],
    context: '{name:partner} {g.partner:מגיע|מגיעה} עם גרף בטלפון. "הלירה ירדה יותר מדי, והיא תחזור. הייתי מחכה עם הקיבוע." הגרף באמת נראה כאילו הוא מראה משהו. גרף של העבר הוא תמיד גרף של העבר, וגם מי שצודק לא יודע אם צדק בגלל הסיבה או בגלל המזל.',
    choices: [
      { id: 'open', kind: 'other', label: 'להשאיר את החשבוניות פתוחות הפעם', later: '{name:partner} {g.partner:מחייך|מחייכת}. ההחלטה נרשמת כהחלטה, והחשיפה גם. אם השער יחזור, זה לטובתכם, ואם לא, גם זה.', effects: [{ flag: 'fx_partner' }, { trust: ['partner', 1] }] },
      { id: 'both', kind: 'check', label: 'לעבור יחד על מה קורה בכל כיוון', later: 'שתי עמודות: מה קורה אם הלירה חוזרת, ומה אם הלירה ממשיכה לרדת. {name:partner} {g.partner:מסתכל|מסתכלת} על העמודה השנייה זמן ארוך מהרגיל. אחרי זה כל אחד מחליט לבד.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { mem: ['partner', 'worked_together'] }, { flag: 'fx_partner' }] },
      { id: 'fix', kind: 'other', label: 'להגיד שהכרטיס יקבע מה עושים', later: '{name:partner} {g.partner:מהנהן|מהנהנת}. "בסדר. אני רק {g.partner:אומר|אומרת} מה שאני {g.partner:רואה|רואה}."', effects: [{ flag: 'fx_partner' }] },
    ], wait: 1, default: 'fix' },

  { id: 'c13_mentor_matching', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'לירה מול לירה',
    when: { need: ['chapter>=13', 'fx:line', 'present:mentor', 'rel:mentor>=1', '!flag:fx_mentor'] }, weight: 16, cast: ['mentor'],
    context: '{name:mentor} {g.mentor:מצייר|מציירת} על דף שני חצים: אחד נכנס, אחד יוצא. "מי שמקבל לירות וגם משלם לירות, חלק מהחשיפה שלו מתבטל מעצמו. ספק בבריטניה, למשל. זה לא עולה כמו קיבוע, אבל זה גם לא בחינם: הסחורה שלו יקרה קצת יותר, ואם הוא לא מתאים, חזרת לאותה נקודה." אין כאן המלצה. יש חץ אחד, חץ שני, והפרש.',
    choices: [
      { id: 'uk', kind: 'other', label: 'לבקש ממנו היכרות עם ספק בבריטניה', later: 'שם וטלפון על פתק. מהחשבוניות הבאות העלות תהיה בלירות, והכרטיס "מטבע שלישי" מראה מה זה עושה לחשיפה ולמחיר.', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'fx_mentor' }, { fx: ['uk'] }] },
      { id: 'calc', kind: 'check', label: 'לחשב יחד כמה הלירות היוצאות מכסות', later: 'שעה עם דף ועט. המספר לא גדול כמו שקיוו ולא קטן כמו שחששו. הכרטיס מראה אותו כל חודש מחדש.', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'fx_mentor' }] },
      { id: 'own', kind: 'other', label: 'להגיד שההחלטה שלך', later: '{name:mentor} {g.mentor:מהנהן|מהנהנת}. "בסדר. אם {g:תרצה|תרצי} לעבור על זה, אני כאן."', effects: [{ mem: ['mentor', 'ignored_advice'] }, { flag: 'fx_mentor' }] },
    ], wait: 1, default: 'own' },

  { id: 'c13_london_show', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'תערוכה בלונדון',
    when: { need: ['chapter>=13', 'fx:noline|fx:paid', '!flag:fx_show'] }, weight: 18, cast: [], amounts: {},
    context: 'מוזמנים לתערוכה של יומיים בלונדון: כרטיס, מלון, ושיחות עם אנשים שאולי יהפכו ללקוחות ואולי לא. הנסיעה עולה זמן וכסף, והלירה מתחילה להיות חלק מהחיים: כל מה ששולם שם משולם במטבע שלא בחשבון, וכל מה שנמכר שם נקבע בו.',
    choices: [
      { id: 'go', kind: 'other', label: 'לנסוע ליומיים', later: 'שני אנשים נתנו כרטיס ביקור. מי שירצה ישלח הזמנה: אם הקו ללונדון לא פתוח, הוא נפתח בגודל הקטן כשהחשבון מכסה את העמלה, ואם הוא כבר פתוח, השיחות נשארות שיחות.', effects: [{ time: 2 }, { energy: -1 }, { flag: 'fx_show' }, { fx: ['open', 'a'] }, { follow: { id: 'c13_after_show', after: [2, 3] } }] },
      { id: 'samples', kind: 'other', label: 'לשלוח דוגמאות במקום לנסוע', later: 'עולה פחות, ומשפיע פחות. חבילה לא מרשימה כמו מפגש, וגם אף אחד לא נעלב ממנה.', effects: [{ time: 1 }, { flag: 'fx_show' }] },
      { id: 'skip', kind: 'decline', label: 'לוותר על התערוכה השנה', later: 'התערוכה תהיה גם שנה הבאה. היומיים נשארים ביומן.', effects: [{ flag: 'fx_show' }] },
    ], wait: 1, default: 'skip' },

  { id: 'c13_employee_pound', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'בקשה על המשכורת',
    when: { need: ['chapter>=13', 'fx:line', 'fx:worker', '!flag:fx_worker'] }, weight: 22, cast: [], amounts: {},
    context: 'העובד שלך שואל אם אפשר לקבל חלק מהמשכורת בלירות. הוא מתכנן נסיעה ארוכה, וראה שהקו ללונדון עובד. בישראל משכורת משולמת בשקלים, בדרך כלל. אפשר להצמיד אותה למטבע, והיא עדיין נכנסת לחשבון בשקלים, לפי השער של היום. זו הנחת סימולציה, כמו שהמשכורות במשחק שולמו עד עכשיו.',
    choices: [
      { id: 'explain', kind: 'check', label: 'להסביר איך זה עובד, ולשלם כרגיל', later: 'שיחה של חמש דקות. העובד מבין, ושואל אם אפשר לפחות לדעת מראש מה יהיה השער. על זה אין תשובה, ואומרים לו את זה.', effects: [{ time: 1 }, { flag: 'fx_worker' }] },
      { id: 'advance', kind: 'other', label: 'להציע מקדמה בשקלים לקראת הנסיעה', later: 'הוא מודה. המקדמה היא מה שהוא ביקש באמת: כסף לפני הנסיעה, בלי קשר לאיזה מטבע.', effects: [{ flag: 'fx_worker' }] },
      { id: 'think', kind: 'postpone', label: 'לבקש יומיים לחשוב', later: 'העובד לא נלחץ. "בטח."', effects: [] },
    ], wait: 1, default: 'think' },

  // ---------------------------------------------------------------- numbers and papers
  { id: 'c13_accountant_asks', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'רואת החשבון שואלת',
    when: { need: ['chapter>=13', 'fx:line', 'fx:invoice', 'fx:nolimit', 'fxRun>=2', '!flag:fx_acc'] }, weight: 30, cast: [], amounts: {},
    context: 'רואת החשבון מחזירה את הדוח של החודש עם שורה חדשה: הפרשי שער. "הפרשי שער נרשמים כהכנסה או כהוצאה, גם כשלא עשית שום דבר," היא כותבת, "פשוט כי השער זז." ובשורה האחרונה שאלה אחת: כמה מהלירות שעוד יגיעו הן בלי שום הגנה? אין צורך בתשובה לה. צריך שתהיה תשובה.',
    choices: [
      { id: 'limit', kind: 'other', label: 'לקבוע מגבלה על החשיפה', later: 'המגבלה נרשמת. היא לא מונעת כלום, היא קובעת מה נספר כחודש בתוך הגבולות.', effects: [{ flag: 'fx_acc' }, { fx: ['limit', 10000] }] },
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולספור', later: 'שורה אחרי שורה: מה מוגן, מה לא, וכמה זה בשקלים של היום. המספר שונה ממה שנדמה בלי לספור.', effects: [{ time: 1 }, { flag: 'fx_acc' }] },
      { id: 'later', kind: 'postpone', label: 'לענות לה בסוף החודש', later: 'ההודעה נשארת בתיבה.', effects: [] },
    ], wait: 1, default: 'later' },

  { id: 'c13_account_offer', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'חשבון לירות',
    when: { need: ['chapter>=13', 'fx:line', 'fx:paid', '!fx:acct', '!flag:fx_acct'] }, weight: 26, cast: [], amounts: {},
    context: 'בבנק מציעים לפתוח חשבון במטבע חוץ: הלירות מהלקוח נכנסות כמו שהן, בלי להמיר מיד. אפשר לשלם איתן ספק בבריטניה בלי להמיר פעמיים. כל המרה, לשם ולחזרה, עולה עמלה, והלירות שבחשבון נשארות חשופות לשער כל יום שהן שם.',
    choices: [
      { id: 'keep', kind: 'other', label: 'להשאיר את הלירות בחשבון מעכשיו', later: 'מהקבלה הבאה הלירות נשארות לירות. את הערך שלהן בשקלים הכרטיס מראה כל חודש, ואת ההמרה, אם רוצים, עושים בכרטיס.', effects: [{ flag: 'fx_acct' }, { fx: ['keep', 'keep'] }] },
      { id: 'convert', kind: 'other', label: 'להמשיך להמיר כשהכסף מגיע', later: 'כל קבלה מומרת בשער של היום, עם העמלה. זה פשוט יותר, ומוציא את הלירות מהחשיפה.', effects: [{ flag: 'fx_acct' }, { fx: ['keep', 'convert'] }] },
      { id: 'ask', kind: 'postpone', label: 'לשאול כמה זה עולה ולחזור', later: 'הם ישלחו דף. אין לחץ.', effects: [] },
    ], wait: 1, default: 'ask' },

  { id: 'c13_uk_supplier', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'ספק מבריטניה',
    when: { need: ['chapter>=13', 'fx:line', '!fx:uk', 'fx:paid|fxRun>=3', '!flag:fx_uksup'] }, weight: 26, cast: [], amounts: {},
    context: 'ספק קטן מבריטניה כותב שהוא שמע על הקו. הוא מציע סחורה דומה, בתשלום בלירות חודשיים אחרי החשבונית שלו. המחיר גבוה קצת ממה ששולם עד עכשיו, ובתמורה חלק מהלירות שנכנסות מכסות לירות שיוצאות. הוא לא מבטיח שהסחורה טובה יותר. הוא מבטיח לשלוח דוגמה.',
    choices: [
      { id: 'yes', kind: 'other', label: 'לקנות ממנו מהחשבוניות הבאות', later: 'ההזמנה נרשמת. מהחשבונית הבאה העלות בלירות, והכרטיס מראה מה זה עושה לחשיפה ולמחיר.', effects: [{ time: 1 }, { flag: 'fx_uksup' }, { fx: ['uk'] }] },
      { id: 'sample', kind: 'check', label: 'להזמין דוגמה ולבדוק קודם', later: 'הדוגמה מגיעה. היא טובה, ובדיוק כמו שהוא אמר, לא יותר.', effects: [{ time: 1 }, { flag: 'fx_uksup' }] },
      { id: 'no', kind: 'decline', label: 'להישאר עם הספק של היום', later: 'תשובה קצרה ונעימה. אם משהו ישתנה, יש לו את המספר.', effects: [{ flag: 'fx_uksup' }] },
    ], wait: 1, default: 'no' },

  { id: 'c13_year_end', kind: 'story', base: true, tone: 'neutral', feel: 'pride', title: 'שנה של לירות',
    when: { need: ['chapter>=13', 'fx:line', 'fxRun>=12', '!flag:fx_year'] }, weight: 40, cast: [], amounts: {},
    context: 'שנה שלמה של חשבוניות ללונדון. אפשר לפתוח את הכרטיס ולראות מה קרה: כמה הגיע, כמה עלו ההמרות והעמלות, ומה הייתה התוצאה של הלירות עצמן. בשנה אחת התוצאה יכולה לצאת לכאן או לכאן, ואין הבטחה שבשנה הבאה זה ייצא אותו דבר.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולסכם', later: 'עמודה אחת של עמלות, עמודה אחת של הפרשי שער. הראשונה ידועה מראש, והשנייה לא הייתה.', effects: [{ time: 1 }, { flag: 'fx_year' }] },
      { id: 'tell', kind: 'other', label: 'לספר למישהו קרוב איך היה', later: 'שיחה קצרה על קפה. כשמספרים בקול, גם המספרים נשמעים אחרת.', effects: [{ rel: ['friend', 1] }, { flag: 'fx_year' }] },
      { id: 'on', kind: 'postpone', label: 'להמשיך לחודש הבא', later: 'החשבונית הבאה כבר יצאה.', effects: [] },
    ], wait: 1, default: 'on' },
]);
