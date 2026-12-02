// מסלול חיים — chapter 3 ("מעבר לים") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js, ch2_base.js.
// Themes: growth (two newcomers to teach, an offer from a competitor, stock for a shop, a first investment flat) ·
// relationships under money pressure · an opportunity abroad (Portugal) · a family that needs help · the rival's shortcut,
// which looks good and is not. Every card is gated by `chapter>=3`.
//
// A PITCH ("מובטח", a closed fund, a signals group) is always an expense with a modelled result: the money leaves through
// X:story:risk, and what comes back — usually less, often nothing — returns months later through I:story:risk. The
// weights of the result are in ch3_followups.js; tests/lifesim_story_ch23.test.mjs checks that the expected return of
// every pitch is far below what was put in, so that entering one is never a strategy.
// Nothing here is advice about a real product: the cards name no real fund, coin or company, and what sounds like law
// ("usually", "as a rule") is said as a general habit of the world, never as a promise about the player's case.
// Labels and instalments: see the header of ch2_base.js.
// THE FUND: every way in writes `mem rival joined_fund` and the flag `was_in_fund`, which is never cleared. c3_rival_after
// reads that flag — not the chapter-2 signals group, which has its own memory (`joined_signals`).
const HOME_R = 'tpl:r1|tpl:r2|tpl:r3', HOME_M = 'tpl:m1|tpl:m2|tpl:m3', HOME_P = 'tpl:p1|tpl:p2|tpl:p3';
const PITCH = 'קרן פרטית שקונה דירות בחו"ל, משפצת ומוכרת. ארבעה אחוזים בחודש, מובטח בחוזה. אני שם עם כל מה שיש לי. מינימום כניסה: {amt:big}."';
export const CH3_BASE = Object.freeze([
  // ---------------------------------------------------------------- growth at work
  // Not a promotion (the story cannot write the job, and the simulation gives a team only at career level 3): two newcomers
  // are put beside the player to learn. True for any job held for half a year.
  { id: 'c3_first_team', kind: 'story', base: true, tone: 'neutral', feel: 'pride', title: 'שני חדשים',
    when: { need: ['chapter>=3', 'jobMonths>=6'] }, weight: 3, cast: ['employer'], about: ['mentor'], amounts: { course: 450 },
    context: '{name:employer} {g.employer:סוגר|סוגרת} את הדלת. "מהחודש שני החדשים צמודים אליך. מה שהם לומדים, הטעויות שלהם, וזה שיישארו: הכול עליך." אחד מהם מבוגר ממך בעשר שנים.',
    choices: [
      { id: 'course', kind: 'money', label: 'ללכת לסדנת הדרכה, שני ערבים', later: 'סדנה לא מלמדת להוביל אנשים. היא נותנת שמות לדברים שיקרו בכל מקרה.',
        effects: [{ out: ['study', 'course', 'סדנת הדרכה'] }, { time: 1 }, { flag: 'lead_trained' }, { follow: { id: 'c3_team_crisis', after: [2, 4] } }] },
      { id: 'mentor', kind: 'check', label: 'לשאול את {name:mentor} איך מלמדים מבוגר ממך', need: ['present:mentor'], later: 'שעה אחת. {name:mentor} {g.mentor:היה|הייתה} פעם בשני הצדדים של השאלה הזאת.',
        effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'lead_trained' }, { follow: { id: 'c3_team_crisis', after: [2, 4] } }] },
      { id: 'go', kind: 'other', label: 'ללמוד תוך כדי תנועה', later: 'ככה רוב האנשים לומדים להוביל אחרים. ככה גם נעשות רוב הטעויות הראשונות.',
        effects: [{ flag: 'lead_raw' }, { follow: { id: 'c3_team_crisis', after: [2, 4] } }] },
    ], wait: 1, default: 'go' },

  // The offer cannot be taken (the story cannot change the job), and the card says why in the player's own terms: the
  // commute. The decision is what to do with the paper — and each way of using it has its own answer (c3_counter_answer).
  { id: 'c3_counter_offer', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הצעה מהמתחרים',
    when: { need: ['chapter>=3', 'jobMonths>=12'] }, weight: 2, cast: ['employer'],
    context: 'חברה מתחרה פנתה אליך: אותו תפקיד, 15% יותר, בכתב ובתוקף לשבוע. רק שהם יושבים בעיר אחרת: שעה וחצי לכל כיוון, כל יום. לעבור לשם, זה כבר ברור לך, לא יקרה השנה. נשארה השאלה מה עושים עם הנייר. {name:employer} עוד לא {g.employer:יודע|יודעת}.',
    choices: [
      { id: 'show', kind: 'other', label: 'להראות את ההצעה ל{name:employer}', later: 'לפעמים זה מביא הצעה נגדית. לפעמים זה רק משנה את האופן שבו מסתכלים עליך.',
        effects: [{ mem: ['employer', 'showed_offer'] }, { follow: { id: 'c3_counter_answer', after: [1, 1] } }] },
      { id: 'number', kind: 'check', label: 'לבקש שיחת שכר עם המספר, בלי הנייר', later: 'ערב של הכנה. מספר בלי מסמך הוא טענה: לפעמים היא מספיקה, ולפעמים השאלה הבאה היא מאיפה הוא.',
        effects: [{ time: 1 }, { flag: 'knows_worth' }, { mem: ['employer', 'asked_goal'] }, { follow: { id: 'c3_counter_answer', after: [1, 2] } }] },
      { id: 'bluff', kind: 'other', label: 'לומר שכמעט חתמת שם', later: 'בלוף עובד עד שמבקשים לראות את הנייר. ובנייר כתוב גם איפה הם יושבים.',
        effects: [{ mem: ['employer', 'bluffed'] }, { follow: { id: 'c3_counter_answer', after: [1, 1] } }] },
      { id: 'keep', kind: 'decline', label: 'לשמור את ההצעה במגירה', later: 'שקט בעבודה. והמספר יחכה לשיחת השכר הבאה.', effects: [{ flag: 'knows_worth' }, { flag: 'stayed_loyal' }] },
    ], wait: 1, default: 'keep' },

  // Stock ahead of the season. More stock = more discount and more exposure; declining keeps the till liquid, and the
  // result card (c3_bulk_result, for all three choices) shows what that was worth. No choice beats another on both.
  { id: 'c3_bulk_deal', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'סחורה לשלושה חודשים',
    when: { need: ['chapter>=3', 'biz', 'cash>=4500'] }, weight: 3, cast: [], assets: ['@shop'], amounts: { stock: 3600, half: 1900 },
    context: 'הספק הקבוע של החנות מציע: סחורה לשלושה חודשים מראש, {amt:stock} בהזמנה אחת במקום ארבע קטנות, ב־20% הנחה. המחסן שלך קטן, העונה עוד לא התחילה, וזה כסף שלא יהיה בקופה אם משהו יישבר.',
    choices: [
      { id: 'big', kind: 'money', label: 'להזמין לשלושה חודשים', later: 'אם העונה טובה, ההנחה היא רווח. אם לא, או אם צריך פתאום מזומן, זה כסף שיושב על מדף.',
        effects: [{ out: ['shop', 'stock', 'סחורה לשלושה חודשים'] }, { follow: { id: 'c3_bulk_result', after: [3, 4] } }] },
      { id: 'half', kind: 'money', label: 'להזמין לחודש וחצי, ב־10% הנחה', later: 'חצי מההנחה, חצי מהסיכון. חצי מהכסף נשאר בקופה.',
        effects: [{ out: ['shop', 'half', 'סחורה לחודש וחצי'] }, { follow: { id: 'c3_bulk_result', after: [3, 4] } }] },
      { id: 'no', kind: 'decline', label: 'להמשיך בהזמנות קטנות', later: 'בלי הנחה. המזומן נשאר בקופה, למה שלא מתוכנן, ולמה שמזדמן.',
        effects: [{ flag: 'kept_cash' }, { follow: { id: 'c3_bulk_result', after: [3, 4] } }] },
    ], wait: 1, default: 'no' },

  { id: 'c3_owner_visit', kind: 'story', base: true, tone: 'good', feel: 'trust', title: 'מי שעמד פה לפניך',
    when: { need: ['chapter>=3', 'biz', 'shop:bought'] }, weight: 2, cast: [], assets: ['@shop'],
    context: '{shop:owner} {g.owner:עובר|עוברת} ליד {shop:name}, {g.owner:נעצר|נעצרת} מול החלון, ו{g.owner:נכנס|נכנסת}. "לא באתי לבדוק. טוב, קצת באתי לבדוק. שתי דקות, ואני {g.owner:אומר|אומרת} מה רואים מבחוץ. או שלא, אם זה לא מתאים."',
    choices: [
      { id: 'listen', kind: 'time', label: 'להקשיב, עם קפה', later: 'עצה של מי שעמד פה עשרים שנה. לא כל מה שעבד אז עובד היום.',
        effects: [{ time: 1 }, { flag: 'owner_tip' }, { follow: { id: 'c3_owner_tip', after: [2, 3] } }] },
      { id: 'regret', kind: 'check', label: 'לשאול מה היה הכי כדאי לעשות אחרת', effects: [{ flag: 'owner_regret' }] },
      { id: 'later', kind: 'postpone', label: 'להודות, ולקבוע ליום פחות עמוס', effects: [{ flag: 'owner_later' }] },
    ], wait: 1, default: 'later' },

  // ---------------------------------------------------------------- a first property, and the pressure to sign today
  { id: 'c3_broker_pressure', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'נשארו שתיים',
    when: { need: ['chapter>=3', 'cash>=20000', '!flag:paid_hold'] }, weight: 3, cast: [], about: ['mentor'], amounts: { hold: 2000 },
    context: 'איש מכירות של פרויקט חדש, אחרי סיור של רבע שעה: "דירת חדר להשקעה, בעיר קטנה בצפון. נשארו שתיים בבניין, ויש לי עוד שלושה מתעניינים היום. את ההון העצמי נסדר אחר כך. דמי רצינות של {amt:hold} שומרים לך אותה עד יום ראשון."',
    choices: [
      { id: 'hold', kind: 'money', label: 'לשלם דמי רצינות', later: 'דמי רצינות לא תמיד חוזרים. זה תלוי במה שכתוב בטופס, ואותו עוד לא קראת.',
        effects: [{ out: ['home', 'hold', 'דמי רצינות על דירה'] }, { flag: 'paid_hold' }, { follow: { id: 'c3_hold_result', after: [1, 2] } }] },
      { id: 'week', kind: 'check', label: 'לבקש את המספרים בכתב, ושבוע', later: 'הדירה יכולה להימכר בינתיים. יכול גם להתברר שאף אחד לא מיהר.',
        effects: [{ time: 1 }, { flag: 'asked_week' }, { follow: { id: 'c3_broker_week', after: [1, 2] } }] },
      { id: 'mentor', kind: 'check', label: 'לעבור על החשבון עם {name:mentor}', need: ['present:mentor'], later: 'שכירות, חודשים ריקים, תיקונים, מס. שעה אחת, והרבה שורות.',
        effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'asked_week' }, { follow: { id: 'c3_broker_week', after: [1, 2] } }] },
      { id: 'walk', kind: 'decline', label: 'ללכת. לא מחליטים כך עד יום ראשון', effects: [{ flag: 'walked_broker' }] },
    ], wait: 0, default: 'walk' },

  // ---------------------------------------------------------------- an opportunity abroad
  // The pay arrives at the end, in euro, through c3_lisbon_pay: what it is worth in ₪ depends on the rate of that day.
  // Flying costs money and buys what a video call does not show: who has seen the flats can take the work without the one
  // that does not pay (`terms`, in c3_lisbon_after).
  { id: 'c3_lisbon_offer', kind: 'story', base: true, tone: 'good', feel: 'doubt', title: 'מכר מליסבון',
    when: { need: ['chapter>=3', 'rel:mentor>=2', '!flag:mentor_waiting'] }, weight: 3, cast: ['mentor'], amounts: { trip: 1800 },
    context: '{name:mentor}: "מכר ותיק שלי עבר לליסבון לפני שנים, ומנהל שם דירות לבעלים מחו"ל. הוא מחפש מישהו מפה שיחזיק בשבילו את הקשר עם הישראלים: כמה שעות בשבוע, מהבית, תשלום באירו, בסוף כל רבעון. לפני שעונים לו, כדאי לראות את המקום בעיניים."',
    choices: [
      { id: 'fly', kind: 'money', label: 'לטוס לארבעה ימים, לראות בעיניים', later: 'טיסה זולה ואכסניה, בשביל עבודה שעוד לא קיימת. מה שרואים שם לא רואים בשום מצגת.',
        effects: [{ out: ['travel', 'trip', 'נסיעת בדיקה לליסבון'] }, { time: 2 }, { energy: 1 }, { flag: 'saw_lisbon' }, { mem: ['mentor', 'took_intro'] }, { follow: { id: 'c3_lisbon_after', after: [2, 3] } }] },
      { id: 'calls', kind: 'check', label: 'שלוש שיחות וידאו, וחוזה לדוגמה', later: 'זול בהרבה. בשיחת וידאו רואים את מה שמראים בה.',
        effects: [{ time: 1 }, { flag: 'lisbon_calls' }, { mem: ['mentor', 'took_intro'] }, { follow: { id: 'c3_lisbon_after', after: [2, 3] } }] },
      { id: 'pass', kind: 'decline', label: 'לומר שמדינה אחת מספיקה לך כרגע', effects: [{ mem: ['mentor', 'passed_intro'] }] },
    ], wait: 1, default: 'pass' },

  // ---------------------------------------------------------------- relationships under money pressure
  { id: 'c3_friend_gap', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'אולי פלאפל',
    when: { need: ['chapter>=3', 'rel:friend>=2', 'job|biz', 'cashMonths>=3'] }, weight: 3, cast: ['friend'], amounts: { meal: 340 },
    context: 'הזמנת את {name:friend} למסעדה החדשה, זו שכולם מדברים עליה. התשובה מגיעה אחרי שעה: "אולי פלאפל? החודש אני קצת {g.friend:לחוץ|לחוצה}." זו הפעם השלישית ברצף. אצלך יש בחודשים האחרונים קצת אוויר. אצל {name:friend}, כבר מזמן לא.',
    choices: [
      { id: 'treat', kind: 'money', label: 'להזמין: "עליי, בלי חשבונות"', later: 'ערב טוב. לא בטוח איך זה מרגיש בצד השני, בפעם השלישית.',
        effects: [{ out: ['social', 'meal', 'ארוחה עם {name:friend}'] }, { rel: ['friend', 1] }, { mem: ['friend', 'paid_for'] }, { follow: { id: 'c3_gap_later', after: [3, 5] } }] },
      { id: 'falafel', kind: 'time', label: 'פלאפל, ואחריו הליכה ארוכה', effects: [{ time: 1 }, { rel: ['friend', 1] }, { mem: ['friend', 'showed_up'] }] },
      { id: 'say', kind: 'check', label: 'לומר בקול: "הכסף בינינו השתנה"', later: '"ואני לא רוצה שזה ישנה אותנו." שיחה שאפשר לפספס בה, וגם שיחה שרוב האנשים לא מנהלים בכלל.',
        effects: [{ trust: ['friend', 1] }, { mem: ['friend', 'honest'] }, { follow: { id: 'c3_gap_later', after: [3, 5] } }] },
    ], wait: 1, default: 'falafel' },

  { id: 'c3_wedding_abroad', kind: 'story', base: true, tone: 'good', feel: 'joy', title: 'חתונה בקפריסין',
    when: { need: ['chapter>=3', 'rel:friend>=3'] }, weight: 2, cast: ['friend'], amounts: { go: 2400, gift: 500 },
    context: '{name:friend} {g.friend:מתחתן|מתחתנת}. בקפריסין, בעוד חודשיים. "רק ארבעים איש, ואני לא {g.friend:מתחתן|מתחתנת} בלעדיך." טיסה, שני לילות ומתנה: בסביבות {amt:go}.',
    choices: [
      { id: 'go', kind: 'money', label: 'לטוס לחתונה',
        effects: [{ out: ['social', 'go', 'החתונה של {name:friend} בקפריסין'] }, { time: 2 }, { energy: 1 }, { rel: ['friend', 1] }, { trust: ['friend', 1] }, { mem: ['friend', 'showed_up'] }] },
      { id: 'party', kind: 'money', label: 'לא לטוס, ולבוא למסיבה בארץ עם מתנה', later: '{name:friend} {g.friend:יבין|תבין}. בתמונות מקפריסין יהיה מקום ריק אחד.',
        effects: [{ out: ['social', 'gift', 'מתנה לחתונה של {name:friend}'] }, { mem: ['friend', 'came_short'] }] },
      { id: 'honest', kind: 'time', label: 'לומר שזה לא בתקציב, ולעזור בהכנות', later: 'לא נעים לומר. קל יותר לשמוע את זה עכשיו מאשר שבוע לפני.',
        effects: [{ time: 1 }, { trust: ['friend', 1] }, { mem: ['friend', 'helped_time'] }] },
    ], wait: 1, default: 'honest' },

  { id: 'c3_friend_business', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'עגלת קפה', tags: ['money-ask'],
    when: { need: ['chapter>=3', 'rel:friend>=2', 'cash>=5000', '!lent:friend>=1', '!lent:bail>=1', '!lent:cart>=1'], notWithin: { tags: [['money-ask', 6]] } }, weight: 2, cast: ['friend'], amounts: { sum: 3000 },
    context: '{name:friend} {g.friend:פותח|פותחת} עסק: עגלת קפה ליד תחנת הרכבת. יש רישיון, יש עגלה, חסרה מכונה. "{amt:sum}. לא מתנה: הלוואה, עם דף חתום. אני לא {g.friend:מבקש|מבקשת} תשובה היום."',
    choices: [
      { id: 'lend', kind: 'money', label: 'להלוות {amt:sum}, עם לוח החזרים כתוב', later: 'עסק חדש יכול להצליח, ויכול להיסגר בתוך שנה. לוח החזרים הוא כוונה, לא ערובה.',
        effects: [{ lend: ['cart', 'sum', 'הלוואה לעגלת הקפה של {name:friend}'] }, { trust: ['friend', 1] }, { mem: ['friend', 'lent'] }, { flag: 'loans_in_writing' }, { follow: { id: 'c3_cart_year', after: [5, 8] } }] },
      { id: 'hands', kind: 'time', label: 'לא כסף: שני סופי שבוע של עבודה',
        effects: [{ time: 2 }, { energy: -1 }, { rel: ['friend', 1] }, { mem: ['friend', 'helped_time'] }, { follow: { id: 'c3_cart_year', after: [5, 8] } }] },
      { id: 'numbers', kind: 'check', label: 'לשבת יחד על התוכנית, לפני המכונה', later: 'כמה כוסות ביום צריך כדי לכסות את ההוצאות? המספר יכול לצאת סביר. הוא יכול גם לצאת מפחיד, ועדיף לדעת את זה לפני.',
        effects: [{ time: 1 }, { trust: ['friend', 1] }, { mem: ['friend', 'checked'] }, { follow: { id: 'c3_cart_year', after: [5, 8] } }] },
      { id: 'no', kind: 'decline', label: 'לומר שעם חברים אין לך עסקי כסף', later: 'הקפה הראשון בעגלה יהיה עליך. {name:friend} {g.friend:יחייך|תחייך}, ו{g.friend:יחפש|תחפש} את הסכום במקום אחר.', effects: [{ mem: ['friend', 'declined'] }] },
    ], wait: 2, default: 'no' },

  { id: 'c3_reunion', kind: 'story', base: true, tone: 'good', feel: 'humour', title: 'מפגש מחזור',
    when: { need: ['chapter>=3'] }, weight: 2, cast: ['friend'], amounts: { food: 120 },
    context: 'מפגש מחזור. כולם שואלים "ומה איתך?", וכל תשובה נשמעת כמו קורות חיים. {name:friend} {g.friend:לוחש|לוחשת} לך: "מי שמספר הכי הרבה, בדרך כלל חייב הכי הרבה."',
    choices: [
      { id: 'honest', kind: 'other', label: 'לענות ביושר, כולל החלק שעוד לא הולך', effects: [{ trust: ['friend', 1] }, { flag: 'honest_reunion' }] },
      { id: 'polish', kind: 'other', label: 'לספר את הגרסה היפה', later: 'אף אחד לא יבדוק. {name:friend} {g.friend:יודע|יודעת} את האמת.', effects: [{ flag: 'polished' }] },
      { id: 'leave', kind: 'money', label: 'לצאת מוקדם עם {name:friend}, לאכול משהו', effects: [{ out: ['social', 'food', 'ארוחה אחרי מפגש המחזור'] }, { rel: ['friend', 1] }, { energy: 1 }] },
    ], wait: 1, default: 'honest' },

  { id: 'c3_worn_out', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'יום שלם בלי',
    when: { need: ['chapter>=3', 'energy<=4'] }, weight: 3, cast: ['friend'], amounts: { day: 350 },
    context: '{name:friend}, אחרי שביטלת בפעם השלישית: "אני לא {g.friend:כועס|כועסת}. אני {g.friend:שואל|שואלת} מתי בפעם האחרונה היה לך יום שלם בלי עבודה, בלי חשבונות ובלי טלפון."',
    choices: [
      { id: 'day', kind: 'money', label: 'לקחת יום חופש, ולבלות אותו בחוץ', effects: [{ out: ['leisure', 'day', 'יום בחוץ'] }, { energy: 2 }, { flag: 'took_day' }] },
      { id: 'sea', kind: 'time', label: 'לצאת עם {name:friend} לים, בלי טלפון', effects: [{ time: 1 }, { energy: 2 }, { rel: ['friend', 1] }, { mem: ['friend', 'showed_up'] }] },
      { id: 'push', kind: 'postpone', label: 'לומר שעוד חודש אחד כזה, ואז נחים', later: 'זה מה שנאמר גם בחודש שעבר.', effects: [{ flag: 'pushed_on' }, { mem: ['friend', 'skipped'] }] },
    ], wait: 1, default: 'push' },

  // ---------------------------------------------------------------- the family
  // The loan to the home keeps its own key (`home`). cash>=5000: the largest sum a home asks for, so that giving and lending
  // are open in every background.
  { id: 'c3_family_needs_help', kind: 'story', base: true, tone: 'hard', feel: 'doubt', title: 'טלפון בשעה לא רגילה', tags: ['money-ask'],
    when: { need: ['chapter>=3', 'cash>=5000', '!lent:family>=1', '!lent:home>=1'], notWithin: { tags: [['money-ask', 6]] } }, weight: 3, cast: ['family'], about: ['parentb'],
    context: '{name:family} {g.family:מתקשר|מתקשרת} בשעה לא רגילה.',
    variants: [
      { id: 'r', need: [HOME_R], amounts: { sum: 5000 }, context: '"העסק של המשפחה תקוע עם לקוח גדול שלא משלם כבר ארבעה חודשים. יש נכסים, אין מזומן, והבנק סגר לנו את המסגרת עד שהלקוח ישלם. אני לא {g.family:רגיל|רגילה} לבקש. אני {g.family:מבקש|מבקשת} ממך {amt:sum}: לא למשכורות, לתשלום אחד לספק שלא יחכה."' },
      { id: 'm', need: [HOME_M], amounts: { sum: 3500 }, context: '"מקום העבודה של {name:parentb} נסגר. דמי האבטלה מגיעים רק בחודש הבא, והמשכנתה לא מחכה. חסרים לנו {amt:sum} לחודש הזה. רציתי שזה יגיע אליך ממני, לא מאחותך."' },
      { id: 'p', need: [HOME_P], amounts: { sum: 2500 }, context: '"מקום העבודה של {name:parentb} נסגר, ושני חשבונות שלא שולמו הצטברו. אנחנו עובדים על זה, שנינו. אם אפשר לעזור עם {amt:sum} החודש, זה עוצר את הניתוק. ואם אי אפשר, {g:תגיד|תגידי|אומרים} לי ישר. זה לא משנה שום דבר בינינו."' },
    ],
    choices: [
      { id: 'give', kind: 'money', label: 'לתת {amt:sum}, בלי לבקש בחזרה', effects: [{ out: ['home', 'sum', 'עזרה להורים'] }, { rel: ['family', 1] }, { trust: ['family', 1] }, { mem: ['family', 'helped_money'] }, { follow: { id: 'c3_family_back', after: [5, 8] } }] },
      { id: 'lend', kind: 'money', label: 'להלוות {amt:sum}, עם תאריך', later: 'גם בתוך המשפחה, כסף שיש עליו תאריך שומר על שני הצדדים. ואין ודאות שהתאריך יעמוד.',
        effects: [{ lend: ['home', 'sum', 'הלוואה להורים'] }, { mem: ['family', 'lent'] }, { follow: { id: 'c3_family_back', after: [5, 8] } }] },
      { id: 'papers', kind: 'time', label: 'לקחת יום, ולעבור איתם על כל הניירת', later: 'חשבונות, זכויות, מי חייב מה. אין הבטחה שיימצא משהו. לפעמים מוצאים הנחה שאף אחד לא ידע עליה.',
        effects: [{ time: 2 }, { energy: -1 }, { trust: ['family', 1] }, { rel: ['parentb', 1] }, { mem: ['family', 'helped_time'] }, { follow: { id: 'c3_family_papers', after: [1, 2] } }] },
      { id: 'cant', kind: 'decline', label: 'לומר ביושר שכרגע אין לך איך', later: 'אף אחד לא יאשים אותך. גם זו תשובה שמשפחה צריכה לדעת לשמוע.', effects: [{ mem: ['family', 'declined_help'] }] },
    ], wait: 1, default: 'cant' },

  // One of the positive answers costs no time block (`phone`), so that a month without free time is not a forced refusal.
  { id: 'c3_parent_pension', kind: 'story', base: true, tone: 'good', feel: 'trust', title: 'מעטפה עבה',
    when: { need: ['chapter>=3'] }, weight: 2, cast: ['parentb'], about: ['family'],
    context: '{name:parentb} {g.parentb:מניח|מניחה} מולך מעטפה עבה. "הדוח השנתי של הפנסיה. אני {g.parentb:קורא|קוראת} אותו כל שנה, וכל שנה לא {g.parentb:מבין|מבינה} מה כתוב בו. יש לי פגישה עם יועצת בשבוע הבא. אפשר שנלך יחד?"',
    choices: [
      { id: 'come', kind: 'time', label: 'לבוא לפגישה, ולרשום כל מה שנאמר', later: 'ההחלטות שם הן של {name:parentb} ושל היועצת, לא שלך. שניים שומעים יותר מאחד.',
        effects: [{ time: 1 }, { rel: ['parentb', 1] }, { trust: ['parentb', 1] }, { mem: ['parentb', 'showed_up'] }, { follow: { id: 'c3_parent_thanks', after: [2, 4] } }] },
      { id: 'prep', kind: 'check', label: 'להכין יחד רשימת שאלות, ערב לפני',
        effects: [{ time: 1 }, { trust: ['parentb', 1] }, { mem: ['parentb', 'helped_time'] }, { follow: { id: 'c3_parent_thanks', after: [2, 4] } }] },
      { id: 'phone', kind: 'other', label: 'לעבור על הסיכום בטלפון, אחרי הפגישה', later: 'בלי להיות בחדר שומעים רק את מה שנרשם. זה עדיין יותר מכלום.',
        effects: [{ mem: ['parentb', 'kept_in_touch'] }, { follow: { id: 'c3_parent_thanks', after: [2, 4], chanceBp: 5000 } }] },
      { id: 'no', kind: 'decline', label: 'לומר שזה לא התחום שלך', later: '{name:family} {g.family:יבוא|תבוא} במקומך. {name:parentb} לא {g.parentb:יתווכח|תתווכח}, וגם לא {g.parentb:ישאל|תשאל} שוב.', effects: [{ mem: ['parentb', 'declined'] }, { mem: ['parentb', 'stepped_back'] }] },
    ], wait: 1, default: 'no' },

  { id: 'c3_sister_payslip', kind: 'story', base: true, tone: 'good', feel: 'pride', title: 'התלוש של אחותך',
    when: { need: ['chapter>=3'] }, weight: 2, cast: ['family'], amounts: { start: 200 },
    context: 'אחותך הקטנה, זו מלהקת הריקוד, קיבלה תלוש ראשון מעבודת הקיץ. היא מניחה אותו מולך כמו שאלה במבחן: "ברוטו אני מבינה. נטו אני מבינה. למה יש ביניהם כל כך הרבה שורות?"',
    variants: [
      { id: 'plan', need: ['chose:first_payslip=plan'], context: '{name:family}, מהמטבח: "בדיוק את זה שאלו אותי פה לפני כמה שנים, עם תלוש ראשון אחר. ישבנו עליו שעה."' },
      { id: 'other', need: ['!chose:first_payslip=plan'], context: '{name:family}, מהמטבח: "אל תסתכלי עליי. יש בבית מי שכבר {g:עבר|עברה|עברו} את זה."' },
    ],
    choices: [
      { id: 'sit', kind: 'time', label: 'לשבת איתה על התלוש, שורה שורה', effects: [{ time: 1 }, { rel: ['family', 1] }, { mem: ['family', 'showed_up'] }, { flag: 'taught_sister' }] },
      { id: 'start', kind: 'money', label: 'לתת לה {amt:start} "קרן התחלה"', later: 'התנאי: חצי מהם נשאר בצד. אם הוא יחזיק, זה כבר עניין שלה.', effects: [{ out: ['social', 'start', 'קרן התחלה לאחות הקטנה'] }, { rel: ['family', 1] }, { mem: ['family', 'treated'] }] },
      { id: 'mistake', kind: 'other', label: 'לספר לה על הטעות הכי יקרה שלך', later: 'הסיפור יישאר איתה הרבה יותר מכל הסבר.', effects: [{ trust: ['family', 1] }, { mem: ['family', 'honest'] }] },
    ], wait: 1, default: 'mistake' },

  // ---------------------------------------------------------------- a letter from the tax authority
  { id: 'c3_tax_letter', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מעטפה מרשות המסים',
    when: { need: ['chapter>=3', 'worked>=12'] }, weight: 2, cast: ['mentor'],
    context: 'מעטפה מרשות המסים. בפנים אין שום דרישה, רק דף מידע על החזרי מס לשכירים שהחליפו עבודה, או שעבדו רק חלק מהשנה. {name:mentor}: "לא כל אחד מקבל החזר. לבדוק לוקח ערב אחד."',
    choices: [
      { id: 'check', kind: 'check', label: 'למלא את הבקשה, ולהראות ל{name:mentor}', later: 'ערב של טפסים, ושעה של {name:mentor} בסופו. יכול להיות שמגיע לך החזר, ויכול להיות שלא. ואם כן, הוא מגיע אחרי חודשים.',
        effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'came'] }, { follow: { id: 'c3_refund', after: [3, 5], chanceBp: 5500, else: { id: 'c3_no_refund', after: [3, 5] } } }] },
      { id: 'firm', kind: 'other', label: 'להעביר לחברה שעושה את זה בעמלה', later: 'בלי ערב של טפסים. ואם יש החזר, חלק ממנו לא שלך.',
        effects: [{ flag: 'used_firm' }, { follow: { id: 'c3_refund', after: [3, 5], chanceBp: 5500, else: { id: 'c3_no_refund', after: [3, 5] } } }] },
      { id: 'skip', kind: 'postpone', label: 'להניח את המעטפה במגירה', effects: [{ flag: 'skipped_refund' }] },
    ], wait: 1, default: 'skip' },

  // ---------------------------------------------------------------- the rival's shortcut
  { id: 'c3_rival_shortcut', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'ארבעה אחוזים בחודש',
    when: { need: ['chapter>=3', 'cash>=6000', '!flag:in_fund'] }, weight: 3, cast: [], about: ['rival', 'mentor'], onShow: [{ back: 'rival' }], amounts: { big: 5000, small: 1000 },
    context: 'הודעה מ{name:rival}: "יש לי משהו בשבילך. לא בטלפון."',
    variants: [
      { id: 'back', need: ['flag:rival_left'], context: '{g.rival:הוא חזר|היא חזרה} לעיר אחרי תקופה ארוכה, עם רכב חדש ועם מצגת. "' + PITCH },
      { id: 'showed', need: ['!flag:rival_left', 'flag:rival_showed'], context: '{g.rival:הוא מגיע|היא מגיעה} לקפה ברכב חדש, ועם מצגת. "אני {g.rival:יודע|יודעת} מה הראיתי לך אז, עם החודשים האדומים. זה משהו אחר. ' + PITCH },
      { id: 'here', need: ['!flag:rival_left', '!flag:rival_showed'], context: '{g.rival:הוא מגיע|היא מגיעה} לקפה ברכב חדש, ועם מצגת. "' + PITCH },
    ],
    choices: [
      { id: 'big', kind: 'money', label: 'להיכנס עם {amt:big}', later: '"מובטח" היא מילה של מי שמוכר. כסף שנכנס למקום כזה יכול להיעלם כולו, ואין ממי לדרוש אותו בחזרה.',
        effects: [{ out: ['risk', 'big', 'כניסה לקרן של {name:rival}'] }, { mem: ['rival', 'joined_fund'] }, { flag: 'in_fund' }, { flag: 'was_in_fund' }, { follow: { id: 'c3_shortcut_result', after: [3, 6] } }] },
      { id: 'small', kind: 'money', label: 'להיכנס עם סכום קטן, לנסות', later: 'סכום קטן מפסידים בדיוק כמו סכום גדול. רק בקטן.',
        effects: [{ out: ['risk', 'small', 'כניסה לקרן של {name:rival}'] }, { mem: ['rival', 'joined_fund'] }, { flag: 'in_fund' }, { flag: 'was_in_fund' }, { follow: { id: 'c3_shortcut_result', after: [3, 6] } }] },
      { id: 'papers', kind: 'check', label: 'לבקש את החוזה, ולהראות ל{name:mentor}', need: ['present:mentor'], later: '{name:mentor} לא {g.mentor:יגיד|תגיד} לך מה לעשות. {g.mentor:הוא ישאל|היא תשאל} שאלות.',
        effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { mem: ['rival', 'asked_proof'] }, { follow: { id: 'c3_shortcut_papers', after: [1, 2] } }] },
      { id: 'no', kind: 'decline', label: 'לומר ש־4% בחודש "מובטח" זה לא בשבילך', effects: [{ mem: ['rival', 'passed'] }, { follow: { id: 'c3_rival_after', after: [5, 8], chanceBp: 7000 } }] },
    ], wait: 1, default: 'no' },
]);
