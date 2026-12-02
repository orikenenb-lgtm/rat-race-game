// מסלול חיים — chapter 3 ("מעבר לים") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js, ch2_base.js.
// Themes: growth (a first team, an offer from a competitor, stock for a shop, a first investment flat) · relationships
// under money pressure · an opportunity abroad (Portugal) · a family that needs help · the rival's shortcut, which looks
// good and is not. Every card is gated by `chapter>=3`.
//
// A PITCH ("מובטח", a closed fund, a signals group) is always an expense with a modelled result: the money leaves through
// X:story:risk, and what comes back — usually less, often nothing — returns months later through I:story:risk. The
// weights of the result are in ch3_followups.js; tests/lifesim_story_ch23.test.mjs checks that the expected return of
// every pitch is far below what was put in, so that entering one is never a strategy.
// Nothing here is advice about a real product: the cards name no real fund, coin or company.
const HOME_R = 'tpl:r1|tpl:r2|tpl:r3', HOME_M = 'tpl:m1|tpl:m2|tpl:m3', HOME_P = 'tpl:p1|tpl:p2|tpl:p3';
const PITCH = '"קרן פרטית שקונה דירות בחו"ל, משפצת ומוכרת. ארבעה אחוזים בחודש, מובטח בחוזה. אני שם עם כל מה שיש לי. מינימום כניסה: {amt:big}."';

export const CH3_BASE = Object.freeze([
  // ---------------------------------------------------------------- growth at work
  { id: 'c3_first_team', kind: 'story', base: true, tone: 'neutral', feel: 'pride', title: 'שני אנשים',
    when: { need: ['chapter>=3', 'jobMonths>=6'] }, weight: 3, cast: ['employer'], about: ['mentor'], amounts: { course: 450 },
    context: '{name:employer} {g.employer:סוגר|סוגרת} את הדלת. "מהחודש יש לך שני אנשים. הסידור שלהם, הטעויות שלהם, וזה שיישארו: הכול עליך." אחד מהם ותיק ממך בשלוש שנים.',
    choices: [
      { id: 'course', kind: 'money', label: 'ללכת לסדנת ניהול של שני ערבים, על חשבונך ({amt:course}, בלוק זמן)', later: 'סדנה לא הופכת אף אחד למנהל. היא נותנת שמות לדברים שיקרו בכל מקרה.',
        effects: [{ out: ['study', 'course', 'סדנת ניהול'] }, { time: 1 }, { flag: 'lead_trained' }, { follow: { id: 'c3_team_crisis', after: [2, 4] } }] },
      { id: 'mentor', kind: 'check', label: 'לשאול את {name:mentor} איך מנהלים מישהו שוותיק ממך (בלוק זמן)', need: ['present:mentor'],
        effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'lead_trained' }, { follow: { id: 'c3_team_crisis', after: [2, 4] } }] },
      { id: 'go', kind: 'other', label: 'ללמוד תוך כדי תנועה', later: 'ככה רוב האנשים לומדים לנהל. ככה גם נעשות רוב הטעויות הראשונות.',
        effects: [{ flag: 'lead_raw' }, { follow: { id: 'c3_team_crisis', after: [2, 4] } }] },
    ], wait: 1, default: 'go' },

  { id: 'c3_counter_offer', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הצעה מהמתחרים',
    when: { need: ['chapter>=3', 'jobMonths>=12'] }, weight: 2, cast: ['employer'],
    context: 'חברה מתחרה פנתה אליך: אותו תפקיד, שכר גבוה בשישית. ההצעה כתובה, ובתוקף לשבוע. {name:employer} עוד לא {g.employer:יודע|יודעת}.',
    choices: [
      { id: 'tell', kind: 'other', label: 'לספר ל{name:employer}, ולשאול אם יש מה להציע מולה', later: 'לפעמים זה מביא הצעה נגדית. לפעמים זה רק משנה את האופן שבו מסתכלים עליך.',
        effects: [{ mem: ['employer', 'showed_offer'] }, { follow: { id: 'c3_counter_answer', after: [1, 1] } }] },
      { id: 'learn', kind: 'check', label: 'ללכת לשיחה אצל המתחרים, רק כדי להבין כמה התפקיד שלך שווה (בלוק זמן)', effects: [{ time: 1 }, { flag: 'knows_worth' }] },
      { id: 'stay', kind: 'decline', label: 'לסרב בנימוס, ולא לספר לאף אחד', later: 'שקט בעבודה. והמספר שבהצעה יישאר לך בראש.', effects: [{ flag: 'stayed_loyal' }] },
    ], wait: 1, default: 'stay' },

  { id: 'c3_bulk_deal', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'סחורה לשלושה חודשים',
    when: { need: ['chapter>=3', 'biz', 'cash>=6000'] }, weight: 3, cast: [], assets: ['@shop'], amounts: { stock: 3600, half: 1900 },
    context: 'הספק הקבוע של החנות מציע: סחורה לשלושה חודשים מראש, {amt:stock} בהזמנה אחת במקום ארבע קטנות, ובהנחה של חמישית. המחסן שלך קטן, והעונה עוד לא התחילה.',
    choices: [
      { id: 'big', kind: 'money', label: 'להזמין לשלושה חודשים ({amt:stock})', later: 'אם העונה טובה, ההנחה היא רווח. אם לא, זה כסף שיושב על מדף.',
        effects: [{ out: ['shop', 'stock', 'סחורה לשלושה חודשים'] }, { follow: { id: 'c3_bulk_result', after: [3, 4] } }] },
      { id: 'half', kind: 'money', label: 'להזמין לחודש וחצי, בהנחה קטנה יותר ({amt:half})',
        effects: [{ out: ['shop', 'half', 'סחורה לחודש וחצי'] }, { follow: { id: 'c3_bulk_result', after: [3, 4] } }] },
      { id: 'no', kind: 'decline', label: 'להמשיך בהזמנות קטנות. המזומן נשאר בקופה', effects: [{ flag: 'kept_cash' }] },
    ], wait: 1, default: 'no' },

  { id: 'c3_owner_visit', kind: 'story', base: true, tone: 'good', feel: 'trust', title: 'מי שעמד פה לפניך',
    when: { need: ['chapter>=3', 'biz', 'shop:bought'] }, weight: 2, cast: [], assets: ['@shop'],
    context: '{shop:owner} {g.owner:עובר|עוברת} ליד {shop:name}, {g.owner:נעצר|נעצרת} מול החלון, ו{g.owner:נכנס|נכנסת}. "לא באתי לבדוק. טוב, קצת באתי לבדוק. שתי דקות, ואני {g.owner:אומר|אומרת} מה רואים מבחוץ. או שלא, אם זה לא מתאים."',
    choices: [
      { id: 'listen', kind: 'time', label: 'להקשיב, עם קפה (בלוק זמן)', later: 'עצה של מי שעמד פה עשרים שנה. לא כל מה שעבד אז עובד היום.',
        effects: [{ time: 1 }, { flag: 'owner_tip' }, { follow: { id: 'c3_owner_tip', after: [2, 3] } }] },
      { id: 'regret', kind: 'check', label: 'לשאול מה היה הדבר שהכי כדאי היה לעשות אחרת', effects: [{ flag: 'owner_regret' }] },
      { id: 'later', kind: 'postpone', label: 'להודות, ולבקש לקבוע ליום פחות עמוס', effects: [{ flag: 'owner_later' }] },
    ], wait: 1, default: 'later' },

  // ---------------------------------------------------------------- a first property, and the pressure to sign today
  { id: 'c3_broker_pressure', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'נשארו שתיים',
    when: { need: ['chapter>=3', 'cash>=8000'] }, weight: 3, cast: [], about: ['mentor'], amounts: { hold: 2000 },
    context: 'סוכן נדל"ן, אחרי סיור של רבע שעה: "שני חדרים להשקעה, בעיר שמתפתחת. נשארו שתיים בבניין, ויש לי עוד שלושה מתעניינים היום. דמי רצינות של {amt:hold} שומרים לך אותה עד יום ראשון."',
    choices: [
      { id: 'hold', kind: 'money', label: 'לשלם דמי רצינות ({amt:hold})', later: 'דמי רצינות לא תמיד חוזרים. זה תלוי במה שכתוב בטופס, ואותו עוד לא קראת.',
        effects: [{ out: ['home', 'hold', 'דמי רצינות על דירה'] }, { flag: 'paid_hold' }, { follow: { id: 'c3_hold_result', after: [1, 2] } }] },
      { id: 'week', kind: 'check', label: 'לבקש את המספרים בכתב, ושבוע לבדוק אותם (בלוק זמן)', later: 'אולי הדירה תימכר בינתיים. אולי יתברר שאף אחד לא מיהר.',
        effects: [{ time: 1 }, { flag: 'asked_week' }, { follow: { id: 'c3_broker_week', after: [1, 2] } }] },
      { id: 'mentor', kind: 'check', label: 'לעבור עם {name:mentor} על החשבון של הדירה: שכירות, חודשים ריקים, תיקונים, מס (בלוק זמן)', need: ['present:mentor'],
        effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'asked_week' }, { follow: { id: 'c3_broker_week', after: [1, 2] } }] },
      { id: 'walk', kind: 'decline', label: 'ללכת. החלטה כזאת לא מקבלים עד יום ראשון', effects: [{ flag: 'walked_broker' }] },
    ], wait: 0, default: 'walk' },

  // ---------------------------------------------------------------- an opportunity abroad
  { id: 'c3_lisbon_offer', kind: 'story', base: true, tone: 'good', feel: 'doubt', title: 'מכר מליסבון',
    when: { need: ['chapter>=3', 'rel:mentor>=2', '!flag:mentor_waiting'] }, weight: 3, cast: ['mentor'], amounts: { trip: 2600 },
    context: '{name:mentor}: "מכר ותיק שלי עבר לליסבון לפני שנים, ומנהל שם דירות לבעלים מחו"ל. הוא מחפש מישהו מפה שיהיה איש הקשר שלו לישראלים: כמה שעות בשבוע, מהבית, תשלום באירו. לפני שעונים לו, כדאי לראות את המקום בעיניים."',
    choices: [
      { id: 'fly', kind: 'money', label: 'לטוס לארבעה ימים, לראות בעיניים ({amt:trip}, שני בלוקי זמן)', later: 'נסיעה יקרה בשביל עבודה שעוד לא קיימת. מה שרואים שם לא רואים בשום מצגת.',
        effects: [{ out: ['travel', 'trip', 'נסיעת בדיקה לליסבון'] }, { time: 2 }, { flag: 'saw_lisbon' }, { mem: ['mentor', 'took_intro'] }, { follow: { id: 'c3_lisbon_after', after: [2, 3] } }] },
      { id: 'calls', kind: 'check', label: 'לקבוע שלוש שיחות וידאו, ולבקש חוזה לדוגמה (בלוק זמן)', later: 'זול בהרבה. בשיחת וידאו רואים את מה שמראים בה.',
        effects: [{ time: 1 }, { flag: 'lisbon_calls' }, { mem: ['mentor', 'took_intro'] }, { follow: { id: 'c3_lisbon_after', after: [2, 3] } }] },
      { id: 'pass', kind: 'decline', label: 'לומר שמדינה אחת מספיקה לך כרגע', effects: [{ mem: ['mentor', 'passed_intro'] }] },
    ], wait: 1, default: 'pass' },

  // ---------------------------------------------------------------- relationships under money pressure
  { id: 'c3_friend_gap', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'אולי פלאפל',
    when: { need: ['chapter>=3', 'rel:friend>=2', 'job|biz'] }, weight: 3, cast: ['friend'], amounts: { meal: 340 },
    context: 'הזמנת את {name:friend} למסעדה החדשה, זו שכולם מדברים עליה. התשובה מגיעה אחרי שעה: "אולי פלאפל? החודש אני קצת {g.friend:לחוץ|לחוצה}." זו הפעם השלישית ברצף. המשכורות שלכם כבר מזמן לא דומות.',
    choices: [
      { id: 'treat', kind: 'money', label: 'להזמין: "עליי, בלי חשבונות" ({amt:meal})', later: 'ערב טוב. לא בטוח איך זה מרגיש בצד השני, בפעם השלישית.',
        effects: [{ out: ['social', 'meal', 'ארוחה עם {name:friend}'] }, { rel: ['friend', 1] }, { mem: ['friend', 'paid_for'] }, { follow: { id: 'c3_gap_later', after: [3, 5] } }] },
      { id: 'falafel', kind: 'time', label: 'פלאפל, ואחריו הליכה ארוכה (בלוק זמן)', effects: [{ time: 1 }, { rel: ['friend', 1] }, { mem: ['friend', 'showed_up'] }] },
      { id: 'say', kind: 'check', label: 'לומר את זה בקול: "הכסף ביני לבינך השתנה, ואני לא רוצה שזה ישנה אותנו"', later: 'שיחה שאפשר לפספס בה. וגם שיחה שרוב האנשים לא מנהלים בכלל.',
        effects: [{ trust: ['friend', 1] }, { mem: ['friend', 'honest'] }, { follow: { id: 'c3_gap_later', after: [3, 5] } }] },
    ], wait: 1, default: 'falafel' },

  { id: 'c3_wedding_abroad', kind: 'story', base: true, tone: 'good', feel: 'joy', title: 'חתונה בקפריסין',
    when: { need: ['chapter>=3', 'rel:friend>=3'] }, weight: 2, cast: ['friend'], amounts: { go: 2400, gift: 500 },
    context: '{name:friend} {g.friend:מתחתן|מתחתנת}. בקפריסין, בעוד חודשיים. "רק ארבעים איש, ואני לא {g.friend:מתחתן|מתחתנת} בלי {g:שתהיה|שתהיי} שם." טיסה, שני לילות ומתנה: בסביבות {amt:go}.',
    choices: [
      { id: 'go', kind: 'money', label: 'לטוס ({amt:go}, שני בלוקי זמן)',
        effects: [{ out: ['social', 'go', 'החתונה של {name:friend} בקפריסין'] }, { time: 2 }, { energy: 1 }, { rel: ['friend', 1] }, { trust: ['friend', 1] }, { mem: ['friend', 'showed_up'] }] },
      { id: 'party', kind: 'money', label: 'לא לטוס, ולהגיע למסיבה בארץ עם מתנה יפה ({amt:gift})', later: '{name:friend} {g.friend:יבין|תבין}. בתמונות מקפריסין יהיה חסר מישהו.',
        effects: [{ out: ['social', 'gift', 'מתנה לחתונה של {name:friend}'] }, { mem: ['friend', 'came_short'] }] },
      { id: 'honest', kind: 'time', label: 'לומר ביושר שזה לא בתקציב של השנה, ולהציע לעזור בהכנות (בלוק זמן)', later: 'לא נעים לומר. קל יותר לשמוע את זה עכשיו מאשר שבוע לפני.',
        effects: [{ time: 1 }, { trust: ['friend', 1] }, { mem: ['friend', 'helped_time'] }] },
    ], wait: 1, default: 'honest' },

  { id: 'c3_friend_business', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'עגלת קפה', tags: ['money-ask'],
    when: { need: ['chapter>=3', 'rel:friend>=2', 'cash>=5000', '!lent:friend>=1'], notWithin: { tags: [['money-ask', 6]] } }, weight: 2, cast: ['friend'], amounts: { sum: 3000 },
    context: '{name:friend} {g.friend:פותח|פותחת} עסק: עגלת קפה ליד תחנת הרכבת. יש רישיון, יש עגלה, חסרה מכונה. "{amt:sum}. לא מתנה: הלוואה, עם דף חתום. אני לא {g.friend:מבקש|מבקשת} תשובה היום."',
    choices: [
      { id: 'lend', kind: 'money', label: 'להלוות {amt:sum}, עם לוח החזרים כתוב', later: 'עסק חדש יכול להצליח, ויכול להיסגר בתוך שנה. לוח החזרים הוא כוונה, לא ערובה.',
        effects: [{ lend: ['friend', 'sum', 'הלוואה לעגלת הקפה של {name:friend}'] }, { trust: ['friend', 1] }, { mem: ['friend', 'lent'] }, { flag: 'loans_in_writing' }, { follow: { id: 'c3_cart_year', after: [5, 8] } }] },
      { id: 'hands', kind: 'time', label: 'לא כסף: שני סופי שבוע של עבודה בהקמה (שני בלוקי זמן)',
        effects: [{ time: 2 }, { energy: -1 }, { rel: ['friend', 1] }, { mem: ['friend', 'helped_time'] }, { follow: { id: 'c3_cart_year', after: [5, 8] } }] },
      { id: 'numbers', kind: 'check', label: 'לשבת יחד על התוכנית: כמה כוסות ביום צריך כדי לכסות את ההוצאות (בלוק זמן)', later: 'אולי המספר ייצא סביר. אולי הוא ייצא מפחיד, ועדיף לדעת את זה לפני המכונה.',
        effects: [{ time: 1 }, { trust: ['friend', 1] }, { mem: ['friend', 'checked'] }, { follow: { id: 'c3_cart_year', after: [5, 8] } }] },
      { id: 'no', kind: 'decline', label: 'לומר שעם חברים קרובים אין לך עסקי כסף, ולהבטיח להיות הלקוח הראשון', effects: [{ mem: ['friend', 'declined'] }] },
    ], wait: 2, default: 'no' },

  { id: 'c3_reunion', kind: 'story', base: true, tone: 'good', feel: 'humour', title: 'מפגש מחזור',
    when: { need: ['chapter>=3'] }, weight: 2, cast: ['friend'], amounts: { food: 120 },
    context: 'מפגש מחזור. כולם שואלים "ומה איתך?", וכל תשובה נשמעת כמו קורות חיים. {name:friend} {g.friend:לוחש|לוחשת} לך: "מי שמספר הכי הרבה, בדרך כלל חייב הכי הרבה."',
    choices: [
      { id: 'honest', kind: 'other', label: 'לענות ביושר, כולל החלק שעוד לא הולך', effects: [{ trust: ['friend', 1] }, { flag: 'honest_reunion' }] },
      { id: 'polish', kind: 'other', label: 'לספר את הגרסה היפה', later: 'אף אחד לא יבדוק. {name:friend} {g.friend:יודע|יודעת} את האמת.', effects: [{ flag: 'polished' }] },
      { id: 'leave', kind: 'money', label: 'לצאת מוקדם עם {name:friend}, לאכול משהו ({amt:food})', effects: [{ out: ['social', 'food', 'ארוחה אחרי מפגש המחזור'] }, { rel: ['friend', 1] }, { energy: 1 }] },
    ], wait: 1, default: 'honest' },

  { id: 'c3_worn_out', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'יום שלם בלי',
    when: { need: ['chapter>=3', 'energy<=4'] }, weight: 3, cast: ['friend'], amounts: { day: 350 },
    context: '{name:friend}, אחרי שביטלת בפעם השלישית: "אני לא {g.friend:כועס|כועסת}. אני {g.friend:שואל|שואלת} מתי בפעם האחרונה היה לך יום שלם בלי עבודה, בלי חשבונות ובלי טלפון."',
    choices: [
      { id: 'day', kind: 'money', label: 'לקחת יום חופש אחד, על חשבונך ({amt:day})', effects: [{ out: ['leisure', 'day', 'יום חופש'] }, { energy: 2 }, { flag: 'took_day' }] },
      { id: 'sea', kind: 'time', label: 'לצאת עם {name:friend} לים, בלי טלפון (בלוק זמן)', effects: [{ time: 1 }, { energy: 2 }, { rel: ['friend', 1] }, { mem: ['friend', 'showed_up'] }] },
      { id: 'push', kind: 'postpone', label: 'לומר שעוד חודש אחד כזה, ואז נחים', later: 'זה מה שנאמר גם בחודש שעבר.', effects: [{ flag: 'pushed_on' }, { mem: ['friend', 'skipped'] }] },
    ], wait: 1, default: 'push' },

  // ---------------------------------------------------------------- the family
  { id: 'c3_family_needs_help', kind: 'story', base: true, tone: 'hard', feel: 'doubt', title: 'טלפון בשעה לא רגילה', tags: ['money-ask'],
    when: { need: ['chapter>=3', 'cash>=3000', '!lent:family>=1'], notWithin: { tags: [['money-ask', 6]] } }, weight: 3, cast: ['family'], about: ['parentb'],
    context: '{name:family} {g.family:מתקשר|מתקשרת} בשעה לא רגילה.',
    variants: [
      { id: 'r', need: [HOME_R], amounts: { sum: 5000 }, context: '"העסק של המשפחה תקוע עם לקוח גדול שלא משלם כבר ארבעה חודשים. יש נכסים, אין מזומן, והמשכורות של העובדים בעוד שבוע. אני לא {g.family:רגיל|רגילה} לבקש. חסרים לנו {amt:sum} כדי לגשר על החודש."' },
      { id: 'm', need: [HOME_M], amounts: { sum: 3500 }, context: '"מקום העבודה של {name:parentb} נסגר. דמי האבטלה מגיעים רק בחודש הבא, והמשכנתה לא מחכה. חסרים לנו {amt:sum} לחודש הזה. רציתי שזה יגיע אליך ממני, לא מאחותך."' },
      { id: 'p', need: [HOME_P], amounts: { sum: 2500 }, context: '"מקום העבודה של {name:parentb} נסגר, ושני חשבונות שלא שולמו הצטברו. אנחנו עובדים על זה, שנינו. אם אפשר לעזור עם {amt:sum} החודש, זה עוצר את הניתוק. ואם אי אפשר, לומר לי ישר. זה לא משנה שום דבר בינינו."' },
    ],
    choices: [
      { id: 'give', kind: 'money', label: 'לתת {amt:sum}, בלי לבקש בחזרה', effects: [{ out: ['home', 'sum', 'עזרה להורים'] }, { rel: ['family', 1] }, { trust: ['family', 1] }, { mem: ['family', 'helped_money'] }, { follow: { id: 'c3_family_back', after: [5, 8] } }] },
      { id: 'lend', kind: 'money', label: 'להלוות {amt:sum}, עם תאריך', later: 'גם בתוך המשפחה, כסף שיש עליו תאריך שומר על שני הצדדים. ואין ודאות שהתאריך יעמוד.',
        effects: [{ lend: ['family', 'sum', 'הלוואה להורים'] }, { mem: ['family', 'lent'] }, { follow: { id: 'c3_family_back', after: [5, 8] } }] },
      { id: 'papers', kind: 'time', label: 'לקחת יום, ולעבור איתם על כל הניירת: חשבונות, זכויות, מי חייב מה (שני בלוקי זמן)', later: 'אין הבטחה שיימצא משהו. לפעמים מוצאים הנחה שאף אחד לא ידע עליה.',
        effects: [{ time: 2 }, { energy: -1 }, { trust: ['family', 1] }, { rel: ['parentb', 1] }, { mem: ['family', 'helped_time'] }, { follow: { id: 'c3_family_papers', after: [1, 2] } }] },
      { id: 'cant', kind: 'decline', label: 'לומר ביושר שכרגע אין לך איך', later: 'אף אחד לא יאשים אותך. גם זו תשובה שמשפחה צריכה לדעת לשמוע.', effects: [{ mem: ['family', 'declined_help'] }] },
    ], wait: 1, default: 'cant' },

  { id: 'c3_parent_pension', kind: 'story', base: true, tone: 'good', feel: 'trust', title: 'מעטפה עבה',
    when: { need: ['chapter>=3'] }, weight: 2, cast: ['parentb'], about: ['family'],
    context: '{name:parentb} {g.parentb:מניח|מניחה} מולך מעטפה עבה. "הדוח השנתי של הפנסיה. אני {g.parentb:קורא|קוראת} אותו כל שנה, וכל שנה לא {g.parentb:מבין|מבינה} מה כתוב בו. יש לי פגישה עם יועץ בשבוע הבא. אפשר שנלך יחד?"',
    choices: [
      { id: 'come', kind: 'time', label: 'לבוא לפגישה, ולרשום כל מה שנאמר (בלוק זמן)', later: 'ההחלטות שם הן של {name:parentb} ושל היועץ, לא שלך. שניים שומעים יותר מאחד.',
        effects: [{ time: 1 }, { rel: ['parentb', 1] }, { trust: ['parentb', 1] }, { mem: ['parentb', 'showed_up'] }, { follow: { id: 'c3_parent_thanks', after: [2, 4] } }] },
      { id: 'prep', kind: 'check', label: 'לשבת יחד ערב לפני, ולהכין רשימת שאלות לפגישה (בלוק זמן)',
        effects: [{ time: 1 }, { trust: ['parentb', 1] }, { mem: ['parentb', 'helped_time'] }, { follow: { id: 'c3_parent_thanks', after: [2, 4] } }] },
      { id: 'no', kind: 'decline', label: 'לומר שזה לא התחום שלך, ולהציע ש{name:family} {g.family:יבוא|תבוא} במקומך', effects: [{ mem: ['parentb', 'declined'] }] },
    ], wait: 1, default: 'no' },

  { id: 'c3_sister_payslip', kind: 'story', base: true, tone: 'good', feel: 'pride', title: 'התלוש של אחותך',
    when: { need: ['chapter>=3'] }, weight: 2, cast: ['family'], amounts: { start: 200 },
    context: 'אחותך הקטנה, זו מלהקת הריקוד, קיבלה תלוש ראשון מעבודת הקיץ. היא מניחה אותו מולך כמו שאלה במבחן: "ברוטו אני מבינה. נטו אני מבינה. למה ביניהם נעלם כל כך הרבה?"',
    variants: [
      { id: 'plan', need: ['chose:first_payslip=plan'], context: '{name:family}, מהמטבח: "בדיוק את זה שאלו אותי פה לפני כמה שנים, עם תלוש ראשון אחר. ישבנו עליו שעה."' },
      { id: 'other', need: ['!chose:first_payslip=plan'], context: '{name:family}, מהמטבח: "אל תסתכלי עליי. יש בבית מי שכבר עבר את זה."' },
    ],
    choices: [
      { id: 'sit', kind: 'time', label: 'לשבת איתה על התלוש, שורה אחרי שורה (בלוק זמן)', effects: [{ time: 1 }, { rel: ['family', 1] }, { mem: ['family', 'showed_up'] }, { flag: 'taught_sister' }] },
      { id: 'start', kind: 'money', label: 'לתת לה {amt:start} "קרן התחלה", בתנאי שחצי מהם נשאר בצד', effects: [{ out: ['social', 'start', 'קרן התחלה לאחות הקטנה'] }, { rel: ['family', 1] }, { mem: ['family', 'treated'] }] },
      { id: 'mistake', kind: 'other', label: 'לספר לה על הטעות הכי יקרה שלך עד היום', later: 'היא תזכור את הסיפור הרבה יותר מכל הסבר.', effects: [{ trust: ['family', 1] }, { mem: ['family', 'honest'] }] },
    ], wait: 1, default: 'mistake' },

  // ---------------------------------------------------------------- the mentor as an accountant
  { id: 'c3_tax_letter', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מעטפה מרשות המסים',
    when: { need: ['chapter>=3', 'worked>=12'] }, weight: 2, cast: ['mentor'],
    context: 'מעטפה מרשות המסים. בפנים שום דרישה: דף מידע על החזרי מס לשכירים שהחליפו עבודה, או שעבדו רק חלק מהשנה. {name:mentor}: "לא כל אחד מקבל החזר. לבדוק לוקח ערב אחד."',
    choices: [
      { id: 'check', kind: 'check', label: 'למלא את הבקשה יחד עם {name:mentor}, ערב אחד (בלוק זמן)', later: 'אולי מגיע לך החזר, אולי לא. ואם כן, הוא מגיע אחרי חודשים.',
        effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'came'] }, { follow: { id: 'c3_refund', after: [3, 5], chanceBp: 5500, else: { id: 'c3_no_refund', after: [3, 5] } } }] },
      { id: 'firm', kind: 'other', label: 'להעביר את זה לחברה שעושה את זה בשבילך, תמורת רבע ממה שיוחזר', later: 'בלי ערב של טפסים. ואם יש החזר, רבע ממנו לא שלך.',
        effects: [{ flag: 'used_firm' }, { follow: { id: 'c3_refund', after: [3, 5], chanceBp: 5500, else: { id: 'c3_no_refund', after: [3, 5] } } }] },
      { id: 'skip', kind: 'postpone', label: 'להניח את המעטפה במגירה', effects: [{ flag: 'skipped_refund' }] },
    ], wait: 1, default: 'skip' },

  // ---------------------------------------------------------------- the rival's shortcut
  { id: 'c3_rival_shortcut', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'ארבעה אחוזים בחודש',
    when: { need: ['chapter>=3', 'cash>=6000', '!flag:in_fund'] }, weight: 3, cast: [], about: ['rival', 'mentor'], onShow: [{ back: 'rival' }], amounts: { big: 5000, small: 1000 },
    context: 'הודעה מ{name:rival}: "יש לי משהו בשבילך. לא בטלפון."',
    variants: [
      { id: 'back', need: ['flag:rival_left'], context: '{g.rival:הוא חזר|היא חזרה} לעיר אחרי תקופה ארוכה, עם רכב חדש ועם מצגת. ' + PITCH },
      { id: 'here', need: ['!flag:rival_left'], context: '{g.rival:הוא מגיע|היא מגיעה} לקפה ברכב חדש, ועם מצגת. ' + PITCH },
    ],
    choices: [
      { id: 'big', kind: 'money', label: 'להיכנס עם {amt:big}', later: '"מובטח" היא מילה של מי שמוכר. כסף שנכנס למקום כזה יכול להיעלם כולו, ואין ממי לדרוש אותו בחזרה.',
        effects: [{ out: ['risk', 'big', 'כניסה לקרן של {name:rival}'] }, { mem: ['rival', 'joined'] }, { flag: 'in_fund' }, { follow: { id: 'c3_shortcut_result', after: [3, 6] } }] },
      { id: 'small', kind: 'money', label: 'להיכנס עם סכום קטן, לראות איך זה עובד ({amt:small})', later: 'סכום קטן מפסידים בדיוק כמו סכום גדול. רק בקטן.',
        effects: [{ out: ['risk', 'small', 'כניסה לקרן של {name:rival}'] }, { mem: ['rival', 'joined'] }, { flag: 'in_fund' }, { follow: { id: 'c3_shortcut_result', after: [3, 6] } }] },
      { id: 'papers', kind: 'check', label: 'לבקש את החוזה ואת הדוחות, ולהראות אותם ל{name:mentor} (בלוק זמן)', need: ['present:mentor'], later: '{name:mentor} לא {g.mentor:יגיד|תגיד} לך מה לעשות. {g.mentor:הוא ישאל|היא תשאל} שאלות.',
        effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { mem: ['rival', 'asked_proof'] }, { follow: { id: 'c3_shortcut_papers', after: [1, 2] } }] },
      { id: 'no', kind: 'decline', label: 'לומר שמה שמובטח בארבעה אחוזים בחודש, לא בשבילך', effects: [{ mem: ['rival', 'passed'] }, { follow: { id: 'c3_rival_after', after: [5, 8], chanceBp: 7000 } }] },
    ], wait: 1, default: 'no' },
]);
