// מסלול חיים — what the board and the scenes start in the story (brief v2 §13 step 12; CONTRACT-story §7). DATA ONLY.
// These cards are never drawn from the monthly pool and no choice of the ordinary catalogue schedules them: each one is
// started by a neutral descriptor in state.signals (js/lifesim/story.js absorbs it and names the card in SIGNAL_CARDS below),
// or by a choice of another card of this file. Format, conditions and tokens: see ch1_base.js. Extra tokens here:
//   {shop:name} the shop of the signal · {shop:owner} its former owner · {g.owner:זכר|נקבה} the former owner's form.
// assets: ['@shop'] = the card is about a shop the player still runs: it is dropped — also from the table — the day the
// shop is closed, so nobody is asked about the first month of a shop that no longer exists.
// A card never changes the shop's own numbers (turnover, rent, price): those belong to sim/business.js. What a card moves is
// the household's money (X:story:* / I:story:*), time blocks, energy and what people remember.
export const SHOP_LIFE = Object.freeze([
  // ---- the shop was bought ------------------------------------------------------------------------------------------
  { id: 'shop_first_month', kind: 'business', tone: 'neutral', feel: 'doubt', title: 'חודש ראשון מאחורי הדלפק', assets: ['@shop'], about: ['mentor'],
    context: 'חודש ראשון עם {shop:name}. הקופה נסגרה כל ערב, אבל רק עכשיו יש מול העיניים חודש שלם: מה נכנס, מה יצא, ומה נשאר. חלק מהמספרים דומים למה ש{shop:owner} {g.owner:הראה|הראתה}. חלק פחות.',
    choices: [
      { id: 'books', kind: 'check', label: 'לשבת ערב אחד על המספרים, ולהשוות למה שנאמר לפני הקנייה (בלוק זמן)', later: 'מה שיתגלה לא ישנה את המחיר ששולם. הוא כן ישנה את החודש הבא.',
        effects: [{ time: 1 }, { flag: 'shop_knows_numbers' }, { follow: { id: 'shop_owner_call', after: [1, 2] } }] },
      { id: 'regulars', kind: 'time', label: 'לעמוד שבוע מאחורי הדלפק ולהכיר את הלקוחות הקבועים (בלוק זמן)', later: 'לקוחות לא מופיעים בספרים. הם כן זוכרים מי אמר להם שלום.',
        effects: [{ time: 1 }, { flag: 'shop_knows_regulars' }, { follow: { id: 'shop_owner_call', after: [1, 2] } }] },
      { id: 'mentor', kind: 'check', label: 'להראות את החודש ל{name:mentor}, ולשאול מה חסר בתמונה (בלוק זמן)', need: ['present:mentor'],
        effects: [{ time: 1 }, { mem: ['mentor', 'came'] }, { flag: 'shop_second_opinion' }, { follow: { id: 'shop_owner_call', after: [1, 2] } }] },
      { id: 'carry', kind: 'postpone', label: 'להמשיך כרגיל. חודש אחד הוא עוד לא תמונה', later: 'גם זה נכון. המספרים יחכו.',
        effects: [{ follow: { id: 'shop_owner_call', after: [1, 2] } }] },
    ], wait: 1, default: 'carry' },

  { id: 'shop_owner_call', kind: 'business', tone: 'good', feel: 'trust', title: 'שיחה מהבעלים הקודמים', assets: ['@shop'],
    context: '{shop:owner}, שמכר{g.owner:|ה} לך את {shop:name}, {g.owner:מתקשר|מתקשרת}. "רק רציתי לשמוע איך הולך. ויש כמה דברים קטנים שלא הספקתי להגיד: באיזה יום הספק באמת מגיע, ומי מהלקוחות משלם רק בסוף החודש."',
    choices: [
      { id: 'coffee', kind: 'time', label: 'לקבוע קפה ולשמוע הכול, עם דף ועט (בלוק זמן)', later: 'מה ש{shop:owner} {g.owner:יודע|יודעת} על החנות לא כתוב בשום ספר.',
        effects: [{ time: 1 }, { flag: 'shop_handover' }, { follow: { id: 'shop_regular', after: [2, 3] } }] },
      { id: 'phone', kind: 'check', label: 'להקשיב עכשיו בטלפון, לרשום, ולהודות', effects: [{ flag: 'shop_handover_short' }, { follow: { id: 'shop_regular', after: [2, 3] } }] },
      { id: 'brief', kind: 'decline', label: 'לענות בקצרה. החנות כבר שלך', later: 'לא חייבים להישאר בקשר. גם לא חייבים לנתק.', effects: [{ follow: { id: 'shop_regular', after: [2, 4] } }] },
    ], wait: 1, default: 'phone' },

  { id: 'shop_regular', kind: 'business', tone: 'neutral', feel: 'doubt', title: 'לרשום על החשבון', assets: ['@shop'], amounts: { tab: 180 },
    context: 'לקוח קבוע של {shop:name}, מאלה שמגיעים כל בוקר, שואל בשקט אם אפשר "לרשום" עד סוף החודש. אצל {shop:owner}, לדבריו, זה תמיד היה אפשר.',
    choices: [
      { id: 'tab', kind: 'money', label: 'לרשום לו {amt:tab}, ולפתוח מחברת חובות', later: 'אולי ישלם בזמן. מחברת היא לא חוזה.',
        effects: [{ lend: ['regular', 'tab', 'רישום על החשבון ללקוח קבוע'] }, { flag: 'shop_tab' }, { follow: { id: 'shop_tab_back', after: [1, 2] } }] },
      { id: 'limit', kind: 'check', label: 'להסכים: עד {amt:tab}, ועם תאריך שכתוב במחברת', later: 'כלל ברור לא מבטיח תשלום. הוא כן מקל על השיחה הבאה.',
        effects: [{ lend: ['regular', 'tab', 'רישום על החשבון ללקוח קבוע'] }, { flag: 'shop_tab' }, { flag: 'shop_tab_rules' }, { follow: { id: 'shop_tab_back', after: [1, 2] } }] },
      { id: 'no', kind: 'decline', label: 'להסביר בנימוס שמעכשיו משלמים במקום', later: 'יש לקוחות שיבינו. אולי לא כולם.', effects: [{ flag: 'shop_no_tab' }] },
    ], wait: 1, default: 'no' },

  { id: 'shop_tab_back', kind: 'business', tone: 'neutral', feel: 'outcome', title: 'סוף החודש במחברת', assets: ['@shop'], rates: { all: 10000, half: 5000 },
    context: 'סוף החודש. המחברת פתוחה על הדלפק.',
    variants: [
      { id: 'paid', w: 4, mod: [['flag:shop_tab_rules', 3]], context: 'הלקוח הגיע בבוקר הראשון של החודש ושילם הכול, עם תודה.' },
      { id: 'half', w: 2, context: 'הוא שילם חצי, והבטיח את השאר "בשבוע הבא".' },
    ],
    choices: [
      { id: 'take', kind: 'money', label: 'לקבל את הכסף ולמחוק את השורה', need: ['variant:paid'], effects: [{ repay: ['regular', 'all', 'לקוח קבוע שילם את החשבון'] }] },
      { id: 'take_keep', kind: 'check', label: 'לקבל, ולהשאיר את המחברת פתוחה גם לחודש הבא', need: ['variant:paid'], effects: [{ repay: ['regular', 'all', 'לקוח קבוע שילם את החשבון'] }, { flag: 'shop_tab_open' }] },
      { id: 'wait', kind: 'postpone', label: 'לקחת את החצי, ולחכות לשאר', need: ['variant:half'], later: 'השאר רשום במחברת. לא בטוח שהוא יגיע.', effects: [{ repay: ['regular', 'half', 'תשלום חלקי מלקוח קבוע'] }, { flag: 'shop_tab_open' }] },
      { id: 'close', kind: 'decline', label: 'לקחת את החצי, לוותר על השאר ולסגור את המחברת', need: ['variant:half'], effects: [{ repay: ['regular', 'half', 'תשלום חלקי מלקוח קבוע'] }, { writeoff: 'regular' }, { flag: 'shop_no_tab' }] },
    ], wait: 1 },

  // ---- the shop was closed ------------------------------------------------------------------------------------------
  { id: 'shop_closed_after', kind: 'business', tone: 'neutral', feel: 'loss', title: 'השלט ירד', about: ['friend'],
    context: 'התריס של {shop:name} ירד בפעם האחרונה. המפתחות חזרו לבעל הבית, ומה שנשאר הוא ארגז קבלות ומחברת אחת.',
    choices: [
      { id: 'write', kind: 'check', label: 'לשבת ערב אחד ולכתוב מה היה נעשה אחרת (בלוק זמן)', later: 'דף כזה לא מחזיר כסף. הוא שווה משהו בפעם הבאה.', effects: [{ time: 1 }, { flag: 'shop_lessons' }] },
      { id: 'friend', kind: 'time', label: 'לספר ל{name:friend} הכול, בלי לייפות', need: ['present:friend'], effects: [{ rel: ['friend', 1], if: ['rel:friend<=3'] }, { mem: ['friend', 'talked'] }] },
      { id: 'on', kind: 'other', label: 'לסגור את הארגז ולהמשיך הלאה', effects: [] },
    ], wait: 2, default: 'on' },

  // ---- the offer was declined, or ran out -----------------------------------------------------------------------------
  { id: 'shop_passed_sold', kind: 'business', tone: 'neutral', feel: 'outcome', title: 'שלט חדש בחלון', amounts: { small: 35 },
    context: 'עברת ליד {shop:name}. בחלון שלט: "בהנהלה חדשה". מישהו אחר קנה את מה שלא קנית.',
    choices: [
      { id: 'peek', kind: 'money', label: 'להיכנס, לקנות משהו קטן ({amt:small}) ולראות איך זה נראה עכשיו', effects: [{ out: ['shop', 'small', 'קנייה קטנה בחנות שלא נקנתה'] }, { flag: 'shop_peeked' }] },
      { id: 'note', kind: 'check', label: 'לרשום מה היה צריך להיות שונה כדי שהתשובה תהיה כן', effects: [{ flag: 'shop_criteria' }] },
      { id: 'peace', kind: 'other', label: 'להמשיך ללכת. ההחלטה נלקחה, והיא עומדת', effects: [] },
    ], wait: 1, default: 'peace' },
  { id: 'shop_passed_relist', kind: 'business', tone: 'neutral', feel: 'outcome', title: 'עדיין למכירה',
    context: 'עברת ליד {shop:name}. השלט "למכירה" עדיין בחלון, והמחיר שעל הדף כבר נמוך יותר. אף אחד לא קנה.',
    choices: [
      { id: 'note', kind: 'check', label: 'לרשום באיזה מחיר, ואחרי אילו בדיקות, זה היה משתלם', effects: [{ flag: 'shop_criteria' }] },
      { id: 'pass', kind: 'other', label: 'להמשיך ללכת', effects: [] },
    ], wait: 1, default: 'pass' },
  { id: 'shop_missed', kind: 'business', tone: 'neutral', feel: 'outcome', title: 'ההצעה נסגרה', max: 3, when: { notWithin: { self: 6 } },
    context: 'ההצעה על {shop:name} נסגרה בלי תשובה, והעסק נמכר למישהו אחר. גם לא להחליט זו החלטה.',
    choices: [
      { id: 'next', kind: 'check', label: 'לקבוע מראש מה בודקים בפעם הבאה, ותוך כמה ימים', effects: [{ flag: 'shop_criteria' }] },
      { id: 'fine', kind: 'other', label: 'זה בסדר. לא כל דלת צריך לפתוח', effects: [] },
    ], wait: 1, default: 'fine' },

  // ---- "פגישה ברחוב" on the board ------------------------------------------------------------------------------------
  { id: 'street_meet', kind: 'social', tone: 'good', feel: 'trust', title: 'פגישה ברחוב', cast: ['friend'], max: 4, when: { notWithin: { self: 5 } }, amounts: { coffee: 28 },
    context: 'ברחוב, בדרך לסידורים, {name:friend} {g.friend:עוצר|עוצרת} מולך. "יש חצי שעה? יש קפה טוב בפינה."',
    choices: [
      { id: 'coffee', kind: 'money', label: 'לשבת לקפה ({amt:coffee})', effects: [{ out: ['social', 'coffee', 'קפה עם {name:friend}'] }, { rel: ['friend', 1], if: ['rel:friend<=3'] }, { mem: ['friend', 'talked'] }] },
      { id: 'walk', kind: 'time', label: 'ללכת יחד כמה רחובות, בלי לשבת', effects: [{ mem: ['friend', 'talked'] }] },
      { id: 'later', kind: 'postpone', label: 'לנופף, ולקבוע לפעם אחרת', effects: [] },
    ], wait: 1, default: 'walk' },
]);

/** Which card a descriptor of state.signals starts (story.js absorb()). `needs`: the card is started only while this holds. */
export const SIGNAL_CARDS = Object.freeze({
  'shop.followup:bought': { card: 'shop_first_month', needs: 'shop-active' },
  'shop.followup:declined:sold': { card: 'shop_passed_sold' },
  'shop.followup:declined:relist': { card: 'shop_passed_relist' },
  'shop.expired': { card: 'shop_missed' },
  'business.closed': { card: 'shop_closed_after', after: 1 },
  'board.people': { card: 'street_meet' },
});
/** The name an asset of the story has in the books (sim/business.js openStake). */
export const ASSET_NAMES = Object.freeze({ stand: 'חלק בדוכן בשוק' });
