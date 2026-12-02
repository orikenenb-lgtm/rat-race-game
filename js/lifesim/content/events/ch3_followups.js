// מסלול חיים — chapter 3 follow-ups. DATA ONLY (see ch1_followups.js, ch2_followups.js).
// THE PITCH RESULTS: c3_shortcut_result carries the weights of what a closed fund gives back. For ₪5,000 put in the
// expected return is ₪1,410 (11 in 20: nothing · 6 in 20: two fifths · 3 in 20: the money and a little more), and the
// same proportions for the small entry. The lucky variant says in so many words that it was luck.
const IN_BIG = 'chose:c3_rival_shortcut=big', IN_SMALL = 'chose:c3_rival_shortcut=small|chose:c3_shortcut_papers=small';
const FROZEN = 'האתר של הקרן לא עולה כבר שבוע. בקבוצה של המשקיעים כולם שואלים אותה שאלה, ואף אחד לא עונה. עורך דין שמישהו שכר אומר: "אולי בעוד שנים. אולי אף פעם."';
const PART = 'הקרן "עוצרת משיכות באופן זמני". מי שלחץ מספיק קיבל חלק: אליך חזרו {amt:back}. על השאר נשלח מכתב מנומס.';
const LUCKY = 'הספקת למשוך: {amt:back}. שבועיים אחר כך הקרן עצרה משיכות, ורוב מי שנשאר לא ראה את כספו. יצאת עם רווח קטן, ובמזל גדול.';

export const CH3_FOLLOWUPS = Object.freeze([
  // ---------------------------------------------------------------- the first team
  { id: 'c3_team_crisis', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'בקשה מהדלת האחורית', cast: ['employer'], amounts: { adv: 800 },
    context: 'הוותיק בצוות שלך מבקש מקדמה על חשבון המשכורת: {amt:adv}. "זה בינינו. לא צריך לערב את {name:employer}."',
    variants: [
      { id: 'trained', need: ['flag:lead_trained'], context: 'ידעת שבקשה כזאת תגיע. לא ידעת שכל כך מהר.' },
      { id: 'raw', need: ['!flag:lead_trained'], context: 'על זה אף אחד לא הכין אותך.' },
    ],
    choices: [
      { id: 'own', kind: 'money', label: 'להלוות לו מהכיס שלך ({amt:adv})', later: 'אולי יחזיר ביום המשכורת. ואולי מעכשיו יהיה לך עובד שחייב לך כסף.',
        effects: [{ lend: ['crew', 'adv', 'הלוואה לעובד בצוות'] }, { flag: 'lent_crew' }, { follow: { id: 'c3_crew_repays', after: [1, 2], chanceBp: 7500, else: { id: 'c3_crew_quit', after: [2, 3] } } }] },
      { id: 'proper', kind: 'other', label: 'להסביר שמקדמה עוברת דרך {name:employer}, ולהציע לבוא איתו לשיחה', later: 'הוא אולי ייעלב. הוא גם יידע איפה עומדים איתך.',
        effects: [{ trust: ['employer', 1] }, { mem: ['employer', 'by_the_book'] }] },
      { id: 'listen', kind: 'time', label: 'לשאול קודם מה קרה, ולחפש יחד פתרון אחר (בלוק זמן)', effects: [{ time: 1 }, { flag: 'crew_trust' }] },
    ], wait: 1, default: 'proper' },

  { id: 'c3_crew_repays', kind: 'follow-up', tone: 'good', feel: 'trust', title: 'עד השקל', cast: [], rates: { all: 10000 },
    when: { need: ['lent:crew>=1'] },
    context: 'ביום המשכורת העובד מהצוות מחזיר את המקדמה, עד השקל. "לא שכחתי."',
    choices: [
      { id: 'ok', kind: 'other', label: 'לקבל, ולהגיד תודה', effects: [{ repay: ['crew', 'all', 'החזר מהעובד בצוות'] }, { flag: 'crew_trust' }] },
      { id: 'rule', kind: 'check', label: 'לקבל, ולומר שבפעם הבאה זה עובר בדרך הרגילה', effects: [{ repay: ['crew', 'all', 'החזר מהעובד בצוות'] }, { flag: 'crew_rule' }] },
    ], wait: 0, default: 'ok' },

  { id: 'c3_crew_quit', kind: 'follow-up', tone: 'hard', feel: 'disappointment', title: 'הודעה קצרה', cast: ['employer'],
    when: { need: ['lent:crew>=1'] },
    context: 'העובד מהצוות התפטר בהודעה קצרה. על המקדמה לא נאמרה מילה.',
    choices: [
      { id: 'let', kind: 'other', label: 'לוותר על הכסף, ולזכור את הכלל לפעם הבאה', effects: [{ writeoff: 'crew' }, { flag: 'crew_rule' }] },
      { id: 'tell', kind: 'check', label: 'לספר ל{name:employer} מה קרה, גם אם זה לא נעים', later: 'הכסף לא יחזור גם ככה. מה שנשאר זה איך {name:employer} רואה אותך אחרי זה.',
        effects: [{ writeoff: 'crew' }, { trust: ['employer', 1] }, { mem: ['employer', 'by_the_book'] }] },
    ], wait: 1, default: 'let' },

  { id: 'c3_counter_answer', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'אחרי לילה של מחשבה', cast: ['employer'],
    context: 'סיפרת ל{name:employer} על ההצעה.',
    variants: [
      { id: 'match', w: 2, amounts: { grant: 1500 }, context: '"להשוות אני לא {g.employer:יכול|יכולה}. מענק הישארות, {amt:grant}, ותואר אחר על הדלת: כן. ואני {g.employer:מעריך|מעריכה} שבאת אליי קודם."' },
      { id: 'cold', w: 2, amounts: { grant: 0 }, context: '"אם שם טוב לך יותר, לא אעמוד בדרך." בלי כעס, וגם בלי הצעה. את המשמרות הטובות של החודש הבא קיבל מישהו אחר.' },
      { id: 'talk', w: 1, amounts: { grant: 0 }, context: '"להשוות אין לי איך. אבל מעניין אותי מה, חוץ מכסף, היה משאיר אותך פה." שיחה של שעה, הראשונה מסוגה.' },
    ],
    choices: [
      { id: 'stay', kind: 'other', label: 'להישאר',
        effects: [{ if: ['variant:match'], in: ['extra', 'grant', 'מענק הישארות'] }, { if: ['variant:match,talk'], trust: ['employer', 1] }, { if: ['variant:cold'], trust: ['employer', -1] }, { flag: 'stayed_after_offer' }] },
      { id: 'date', kind: 'check', label: 'להישאר, ולבקש לקבוע מראש מתי מדברים שוב על שכר',
        effects: [{ if: ['variant:match'], in: ['extra', 'grant', 'מענק הישארות'] }, { if: ['variant:match,talk'], trust: ['employer', 1] }, { if: ['variant:cold'], trust: ['employer', -1] }, { mem: ['employer', 'asked_goal'] }, { flag: 'raise_followup' }] },
    ], wait: 1, default: 'stay' },

  // ---------------------------------------------------------------- the shop
  { id: 'c3_bulk_result', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'מה שנשאר על המדף', cast: [], about: ['mentor'], assets: ['@shop'],
    context: 'הסחורה שהוזמנה מראש, שלושה חודשים אחרי.',
    variants: [
      { id: 'good_big', need: ['chose:c3_bulk_deal=big'], w: 3, amounts: { back: 4500 }, context: 'העונה הייתה טובה, והמדפים התרוקנו בזמן. מהסחורה הזאת נכנסו {amt:back}.' },
      { id: 'slow_big', need: ['chose:c3_bulk_deal=big'], w: 2, amounts: { back: 2900 }, context: 'העונה איחרה. חלק נמכר בהנחה, וחלק עדיין במחסן. עד עכשיו נכנסו ממנה {amt:back}, פחות ממה שעלתה.' },
      { id: 'good_half', need: ['chose:c3_bulk_deal=half'], w: 3, amounts: { back: 2350 }, context: 'העונה הייתה טובה, והמדפים התרוקנו בזמן. מהסחורה הזאת נכנסו {amt:back}.' },
      { id: 'slow_half', need: ['chose:c3_bulk_deal=half'], w: 2, amounts: { back: 1700 }, context: 'העונה איחרה. חלק נמכר בהנחה, וחלק עדיין במחסן. עד עכשיו נכנסו ממנה {amt:back}, פחות ממה שעלתה.' },
    ],
    choices: [
      { id: 'log', kind: 'other', label: 'לרשום את התוצאה ליד ההזמנה, לקראת ההזמנה הבאה', effects: [{ in: ['side', 'back', 'מכירת הסחורה שהוזמנה מראש'] }, { flag: 'stock_log' }] },
      { id: 'mentor', kind: 'check', label: 'לעבור עם {name:mentor} על מה שנמכר ומה שלא (בלוק זמן)', need: ['present:mentor'],
        effects: [{ in: ['side', 'back', 'מכירת הסחורה שהוזמנה מראש'] }, { time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'came'] }, { flag: 'stock_log' }] },
    ], wait: 1, default: 'log' },

  { id: 'c3_owner_tip', kind: 'follow-up', tone: 'good', feel: 'trust', title: 'חצי שעה מוקדם יותר', cast: [], assets: ['@shop'],
    context: 'העצה של {shop:owner} הייתה פשוטה: לפתוח בימי שישי חצי שעה מוקדם יותר, "כי אז עוברים פה כל ההורים מהגן". ניסית חודש.',
    variants: [
      { id: 'works', w: 3, amounts: { more: 420 }, context: 'זה עבד. לא מהפכה: {amt:more} בחודש הראשון.' },
      { id: 'flat', w: 2, amounts: { more: 0 }, context: 'זה לא שינה הרבה. ההורים מהגן כנראה עברו לגן אחר.' },
    ],
    choices: [
      { id: 'keep', kind: 'other', label: 'להמשיך לפתוח מוקדם בימי שישי', effects: [{ if: ['variant:works'], in: ['side', 'more', 'פתיחה מוקדמת בימי שישי'] }, { flag: 'early_fridays' }] },
      { id: 'call', kind: 'other', label: 'להתקשר ל{shop:owner}, ולספר איך זה יצא', effects: [{ if: ['variant:works'], in: ['side', 'more', 'פתיחה מוקדמת בימי שישי'] }, { flag: 'owner_friend' }] },
    ], wait: 1, default: 'keep' },

  // ---------------------------------------------------------------- the flat that had to be signed today
  { id: 'c3_hold_result', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'הטופס של דמי הרצינות', cast: [], about: ['friend'],
    when: { need: ['flag:paid_hold'] },
    context: 'בבית קראת את הטופס, ועשית את החשבון של הדירה בשקט. הוא לא יצא כמו במצגת, וביקשת לבטל.',
    variants: [
      { id: 'refund', w: 2, amounts: { back: 2000 }, context: 'בטופס כתוב שהסכום חוזר בתוך שבעה ימים. הוא חזר: {amt:back}.' },
      { id: 'partial', w: 1, amounts: { back: 1500 }, context: 'בטופס כתוב שמנכים "דמי טיפול". חזרו אליך {amt:back}.' },
      { id: 'kept', w: 1, amounts: { back: 0 }, context: 'בטופס כתוב, בשורה קטנה, שהסכום "אינו מוחזר במקרה של ביטול מצד הקונה". הסוכן מצטער מאוד.' },
    ],
    choices: [
      { id: 'note', kind: 'other', label: 'לרשום לעצמך: קודם קוראים, אחר כך משלמים', effects: [{ if: ['variant:refund,partial'], in: ['repaid', 'back', 'החזר דמי רצינות'] }, { unflag: 'paid_hold' }, { flag: 'reads_first' }] },
      { id: 'tell', kind: 'other', label: 'לספר על זה ל{name:friend}, לפני החיפוש הבא שלכם', need: ['present:friend'],
        effects: [{ if: ['variant:refund,partial'], in: ['repaid', 'back', 'החזר דמי רצינות'] }, { unflag: 'paid_hold' }, { flag: 'reads_first' }, { trust: ['friend', 1] }, { mem: ['friend', 'warned'] }] },
    ], wait: 1, default: 'note' },

  { id: 'c3_broker_week', kind: 'follow-up', tone: 'good', feel: 'comeback', title: 'שבוע אחרי', cast: [], about: ['friend'],
    context: 'שבוע אחרי הסיור.',
    variants: [
      { id: 'still', w: 3, context: 'שתי הדירות עדיין במודעה, ושלושת המתעניינים של אותו יום כנראה עדיין מתעניינים. המספרים בכתב נמוכים ממה שנאמר בעל־פה: שכר הדירה "הצפוי" ירד בחמישית.' },
      { id: 'sold', w: 1, context: 'הדירה נמכרה. הסוכן: "אמרתי." המספרים בכתב לא הגיעו אף פעם.' },
    ],
    choices: [
      { id: 'list', kind: 'other', label: 'להמשיך לחפש, עם רשימת השאלות שלך ביד', effects: [{ flag: 'property_questions' }] },
      { id: 'eyes', kind: 'time', label: 'לקבוע סיור בדירה אחרת, הפעם עם {name:friend} כזוג עיניים נוסף (בלוק זמן)', need: ['present:friend'], effects: [{ time: 1 }, { rel: ['friend', 1] }, { flag: 'property_questions' }] },
      { id: 'pause', kind: 'postpone', label: 'לעצור את החיפוש לחצי שנה, ולהגדיל קודם את כרית הביטחון', effects: [{ flag: 'property_later' }] },
    ], wait: 1, default: 'list' },

  // ---------------------------------------------------------------- Lisbon
  { id: 'c3_lisbon_after', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'ההצעה מליסבון, בכתב', cast: ['mentor'], amounts: { three: 1950, one: 600 },
    context: 'הצעת העבודה מליסבון מונחת מולך, כתובה. התשלום באירו, והאירו לא מבטיח להישאר איפה שהוא היום.',
    variants: [
      { id: 'saw', need: ['flag:saw_lisbon'], context: 'ראית שם שלוש דירות. באחת מהן הדייר לא שילם כבר חודשיים, והסוכן דיבר על זה כמו על מזג האוויר.' },
      { id: 'calls', need: ['!flag:saw_lisbon'], context: 'בשיחות הכול נשמע מסודר. את מה שלא מראים בשיחת וידאו, לא ראית.' },
    ],
    choices: [
      { id: 'take', kind: 'time', label: 'לקחת את העבודה לשלושה חודשים (תוספת של {amt:three}, שני בלוקי זמן)', later: 'שלושה חודשים של ערבים עם לקוחות ועם סוכן באזור זמן אחר. הסכום בשקלים תלוי בשער של אותו יום.',
        effects: [{ in: ['side', 'three', 'עבודה כאיש קשר לליסבון'] }, { time: 2 }, { energy: -1 }, { flag: 'lisbon_work' }, { trust: ['mentor', 1] }] },
      { id: 'one', kind: 'time', label: 'לקחת לקוח אחד בלבד, לנסות (תוספת של {amt:one}, בלוק זמן)', effects: [{ in: ['side', 'one', 'לקוח ראשון מליסבון'] }, { time: 1 }, { flag: 'lisbon_work' }] },
      { id: 'no', kind: 'decline', label: 'להודות, ולוותר. מהבדיקה עצמה כבר למדת משהו', effects: [{ flag: 'lisbon_passed' }] },
    ], wait: 1, default: 'no' },

  // ---------------------------------------------------------------- the friend
  { id: 'c3_gap_later', kind: 'follow-up', tone: 'good', feel: 'reconciliation', title: 'מי מזמין את מי', cast: ['friend'],
    context: '{name:friend}, בסוף ערב:',
    variants: [
      { id: 'paid', need: ['chose:c3_friend_gap=treat'], context: '"אני {g.friend:יודע|יודעת} שזה בא ממקום טוב. אבל אני לא רוצה להיות מי שמזמינים תמיד. לפעמים אני {g.friend:מזמין|מזמינה}, גם אם זה יהיה פלאפל."' },
      { id: 'said', need: ['chose:c3_friend_gap=say'], context: '"חשבתי על מה שאמרת. הצעה: פעם אחת בוחרים מקום לפי הכיס שלי, פעם לפי שלך. וכל אחד משלם על עצמו, בלי דרמה."' },
    ],
    choices: [
      { id: 'ok', kind: 'other', label: 'להסכים, ולתת ל{name:friend} לבחור את המקום הבא', effects: [{ trust: ['friend', 1] }, { mem: ['friend', 'reconciled'] }] },
      { id: 'joke', kind: 'other', label: 'להסכים, בתנאי שהפלאפל הוא מהמקום ההוא ליד התחנה', effects: [{ rel: ['friend', 1] }, { mem: ['friend', 'reconciled'] }] },
      { id: 'push', kind: 'decline', label: 'לומר שקשה לך לא לפנק כשאפשר', later: 'זה נכון, וזה גם בדיוק מה ש{name:friend} {g.friend:ביקש|ביקשה} שלא יקרה.', effects: [{ trust: ['friend', -1] }, { mem: ['friend', 'pushed'] }] },
    ], wait: 1, default: 'ok' },

  { id: 'c3_cart_year', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'העגלה, חצי שנה אחרי', cast: ['friend'],
    context: 'עגלת הקפה של {name:friend}, חצי שנה אחרי.',
    variants: [
      { id: 'works_lent', need: ['lent:friend>=1'], w: 3, rates: { part: 10000 }, context: 'יש תור בבוקר. {name:friend} {g.friend:מחזיר|מחזירה} את כל ההלוואה, חודש לפני הזמן, עם כוס קפה שהשם שלך כתוב עליה.' },
      { id: 'slow_lent', need: ['lent:friend>=1'], w: 2, rates: { part: 5000 }, context: 'העגלה מחזיקה את עצמה, בקושי. "יש לי חצי. את החצי השני אני {g.friend:מבקש|מבקשת} לפרוס לעוד חצי שנה. כתבתי את זה, הנה הדף."' },
      { id: 'closed_lent', need: ['lent:friend>=1'], w: 1, rates: { part: 3300 }, context: 'העגלה נסגרה אחרי החורף. {name:friend} {g.friend:מכר|מכרה} את המכונה, ו{g.friend:מביא|מביאה} לך את מה שהתקבל עליה: שליש מההלוואה. "את השאר אחזיר. אני רק לא {g.friend:יודע|יודעת} מתי."' },
      { id: 'works_free', need: ['!lent:friend>=1'], w: 3, context: 'יש תור בבוקר. על העגלה שלט קטן: "תודה למי שעזר להקים". הקפה שלך שם בחינם, "לכל החיים, או עד שנפשוט רגל".' },
      { id: 'closed_free', need: ['!lent:friend>=1'], w: 1, context: 'העגלה נסגרה אחרי החורף. {name:friend}: "לא הספיקו הכוסות. לפחות עכשיו אני {g.friend:יודע|יודעת} לחשב את זה לפני, ולא אחרי."' },
    ],
    choices: [
      { id: 'take', kind: 'other', label: 'לקבל את מה שהוחזר', need: ['variant:works_lent,slow_lent,closed_lent'],
        effects: [{ repay: ['friend', 'part', 'החזר מ{name:friend} על ההלוואה לעגלה'] }, { trust: ['friend', 1] }, { mem: ['friend', 'repaid'] },
          { if: ['variant:slow_lent,closed_lent'], follow: { id: 'c3_cart_rest', after: [5, 7], chanceBp: 6000 } }] },
      { id: 'cup', kind: 'other', label: 'לקבל, ולהשאיר את הכוס עם השם שלך על המדף בעגלה', need: ['variant:works_lent'],
        effects: [{ repay: ['friend', 'part', 'החזר מ{name:friend} על ההלוואה לעגלה'] }, { rel: ['friend', 1] }, { mem: ['friend', 'repaid'] }] },
      { id: 'forgive', kind: 'other', label: 'לקבל, ולוותר על השאר', need: ['variant:slow_lent,closed_lent'], later: 'הכסף שנשאר לא יחזור. זו החלטה שלך, לא חובה.',
        effects: [{ repay: ['friend', 'part', 'החזר מ{name:friend} על ההלוואה לעגלה'] }, { writeoff: 'friend' }, { rel: ['friend', 1] }, { mem: ['friend', 'forgave'] }] },
      { id: 'coffee', kind: 'other', label: 'לשבת {g.friend:איתו|איתה} על קפה, כמו פעם', need: ['variant:works_free,closed_free'], effects: [{ rel: ['friend', 1] }, { mem: ['friend', 'showed_up'] }] },
      { id: 'next', kind: 'check', label: 'לשאול מה הלאה, ולהקשיב עד הסוף', need: ['variant:works_free,closed_free'], effects: [{ trust: ['friend', 1] }] },
    ], wait: 1, default: 'take' },

  { id: 'c3_cart_rest', kind: 'follow-up', tone: 'good', feel: 'trust', title: 'לא שכחתי אף חודש', cast: ['friend'], rates: { all: 10000 }, amounts: { meal: 180 },
    when: { need: ['lent:friend>=1'] },
    context: '{name:friend} {g.friend:מעביר|מעבירה} את יתרת ההלוואה. "לקח זמן. לא שכחתי אף חודש."',
    choices: [
      { id: 'ok', kind: 'other', label: 'לקבל, ולסגור את הדף', effects: [{ repay: ['friend', 'all', 'יתרת ההלוואה לעגלה של {name:friend}'] }, { trust: ['friend', 1] }, { mem: ['friend', 'repaid'] }] },
      { id: 'meal', kind: 'money', label: 'לקבל, ולצאת יחד לארוחה על חשבונך ({amt:meal})',
        effects: [{ repay: ['friend', 'all', 'יתרת ההלוואה לעגלה של {name:friend}'] }, { out: ['social', 'meal', 'ארוחה עם {name:friend}'] }, { rel: ['friend', 1] }, { mem: ['friend', 'repaid'] }] },
    ], wait: 0, default: 'ok' },

  // ---------------------------------------------------------------- the family
  { id: 'c3_family_papers', kind: 'follow-up', tone: 'good', feel: 'comeback', title: 'יום עם קלסר', cast: ['family'], about: ['parentb'],
    context: 'יום שלם סביב השולחן בסלון, עם קלסר.',
    variants: [
      { id: 'r', need: ['tpl:r1|tpl:r2|tpl:r3'], context: 'מצאתם לקוח שני שחייב כסף ואיש לא רדף אחריו, והסדר תשלומים שהבנק מוכן לו. זה לא נס: זה חודש של אוויר.' },
      { id: 'm', need: ['tpl:m1|tpl:m2|tpl:m3'], context: 'מצאתם ביטוח כפול שמשולם כבר שנתיים, ודחיית תשלום אחת שהבנק מאשר במקרים כאלה. זה לא נס: זה חודש של אוויר.' },
      { id: 'p', need: ['tpl:p1|tpl:p2|tpl:p3'], context: 'מצאתם הנחה בארנונה שאיש לא ביקש אף פעם, והסדר פריסה בחברת החשמל. זה לא נס: זה חודש של אוויר, ובלי ניתוק.' },
    ],
    choices: [
      { id: 'file', kind: 'other', label: 'להשאיר להם את הקלסר מסודר, עם רשימה: מה עושים בכל חודש', effects: [{ trust: ['family', 1] }, { trust: ['parentb', 1] }, { mem: ['parentb', 'helped_time'] }, { flag: 'family_file' }] },
      { id: 'again', kind: 'time', label: 'לקבוע שחוזרים לזה יחד בעוד חודש (בלוק זמן)', effects: [{ time: 1 }, { rel: ['family', 1] }, { rel: ['parentb', 1] }, { mem: ['parentb', 'showed_up'] }, { flag: 'family_file' }] },
    ], wait: 1, default: 'file' },

  { id: 'c3_family_back', kind: 'follow-up', tone: 'good', feel: 'pride', title: 'חזרה לעבודה', cast: ['family'], about: ['parentb'], rates: { all: 10000, half: 5000 }, amounts: { part: 1000 },
    context: '{name:parentb} {g.parentb:חזר|חזרה} לעבוד.',
    variants: [
      { id: 'gave', need: ['chose:c3_family_needs_help=give'], context: '{name:family} {g.family:מושיט|מושיטה} לך מעטפה. "לא ביקשת בחזרה, אז זה לא החזר. זה חלק. את השאר נחזיר בדרך שלנו." בפנים {amt:part}.' },
      { id: 'lent', need: ['chose:c3_family_needs_help=lend'], context: '{name:family} {g.family:מניח|מניחה} מולך דף: כל תשלום, עם תאריך. "הלוואה היא הלוואה. גם מהילדים."' },
    ],
    choices: [
      { id: 'take', kind: 'other', label: 'לקחת את המעטפה, כי זה חשוב להם', need: ['variant:gave'], effects: [{ in: ['repaid', 'part', 'החזר חלקי מההורים'] }, { trust: ['family', 1] }, { mem: ['family', 'repaid'] }] },
      { id: 'refuse', kind: 'other', label: 'לא לקחת: "זו לא הייתה הלוואה"', need: ['variant:gave'], later: '{name:family} {g.family:יתווכח|תתווכח}. בסוף המעטפה תחזור אליך בדרך אחרת, בסיר.', effects: [{ rel: ['family', 1] }, { mem: ['family', 'gave_freely'] }] },
      { id: 'repay', kind: 'other', label: 'לקבל את ההחזר המלא', need: ['variant:lent'], effects: [{ repay: ['family', 'all', 'החזר ההלוואה מההורים'] }, { trust: ['family', 1] }, { mem: ['family', 'repaid'] }] },
      { id: 'half', kind: 'other', label: 'לקבל חצי, ולוותר על השאר', need: ['variant:lent'], effects: [{ repay: ['family', 'half', 'החזר חלקי מההורים'] }, { writeoff: 'family' }, { rel: ['family', 1] }, { mem: ['family', 'repaid'] }, { mem: ['family', 'gave_freely'] }] },
    ], wait: 1, default: 'take' },

  { id: 'c3_parent_thanks', kind: 'follow-up', tone: 'good', feel: 'trust', title: 'קופה ששכחו', cast: ['parentb'],
    context: '{name:parentb} {g.parentb:מתקשר|מתקשרת}, וזה כשלעצמו נדיר. "אחרי הפגישה עם היועץ התחלתי לחפש, ומצאתי קופה ישנה ממקום עבודה של לפני עשרים שנה. שכחתי שהיא קיימת. בלי השאלות שלך לא הייתי {g.parentb:מחפש|מחפשת}."',
    choices: [
      { id: 'own', kind: 'check', label: 'לשאול אם אפשר לעבור ככה, יחד, גם על הניירת שלך', effects: [{ trust: ['parentb', 1] }, { flag: 'own_papers' }] },
      { id: 'joke', kind: 'other', label: 'להגיד שזו הייתה הפגישה הכי משעממת והכי חשובה של השנה', effects: [{ rel: ['parentb', 1] }] },
    ], wait: 1, default: 'joke' },

  // ---------------------------------------------------------------- the tax letter
  { id: 'c3_refund', kind: 'follow-up', tone: 'good', feel: 'joy', title: 'החזר מס', cast: [], about: ['mentor'], amounts: { meal: 220 },
    context: 'הודעה מהבנק: החזר מס נכנס לחשבון.',
    variants: [
      { id: 'self', need: ['chose:c3_tax_letter=check'], amounts: { back: 1200 }, context: 'כל הסכום שלך: {amt:back}.' },
      { id: 'firm', need: ['chose:c3_tax_letter=firm'], amounts: { back: 900 }, context: 'החברה לקחה את הרבע שלה. נשארו {amt:back}.' },
    ],
    choices: [
      { id: 'aside', kind: 'other', label: 'להעביר את כולו לכרית הביטחון', effects: [{ in: ['extra', 'back', 'החזר מס'] }, { flag: 'refund_saved' }] },
      { id: 'meal', kind: 'money', label: 'רובו בצד, ובחלק להזמין את {name:mentor} לארוחה ({amt:meal})', need: ['present:mentor'],
        effects: [{ in: ['extra', 'back', 'החזר מס'] }, { out: ['social', 'meal', 'ארוחה עם {name:mentor}'] }, { rel: ['mentor', 1] }] },
    ], wait: 1, default: 'aside' },

  { id: 'c3_no_refund', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'תשובה מרשות המסים', cast: [], about: ['mentor'],
    context: 'התשובה הגיעה: לפי החישוב, השנה לא מגיע לך החזר. גם לא נדרש ממך דבר.',
    choices: [
      { id: 'file', kind: 'other', label: 'לשמור את הטפסים, לבדיקה של השנה הבאה', effects: [{ flag: 'tax_file' }] },
      { id: 'thanks', kind: 'other', label: 'להגיד ל{name:mentor} תודה על הערב, בכל מקרה', need: ['present:mentor'], effects: [{ rel: ['mentor', 1] }] },
    ], wait: 1, default: 'file' },

  // ---------------------------------------------------------------- the rival's fund
  { id: 'c3_shortcut_papers', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'שלוש שאלות', cast: ['mentor'], about: ['rival'], amounts: { small: 1000 },
    context: '{name:mentor} {g.mentor:קרא|קראה} את החוזה של הקרן עם עט ביד. "שלוש שאלות. מי מחזיק את הכסף בפועל? איפה כתוב מה קורה כשדירה לא נמכרת? ומי בודק את המספרים שהם שולחים? אני לא {g.mentor:אומר|אומרת} לך מה לעשות. אני {g.mentor:אומר|אומרת} שתשובות לא מצאתי."',
    choices: [
      { id: 'ask', kind: 'check', label: 'להעביר את שלוש השאלות ל{name:rival}, ולחכות לתשובות בכתב', later: 'מי שיש לו תשובות טובות, שולח אותן מהר.',
        effects: [{ mem: ['rival', 'asked_proof'] }, { follow: { id: 'c3_rival_after', after: [4, 7], chanceBp: 7000 } }] },
      { id: 'small', kind: 'money', label: 'להיכנס בכל זאת, עם סכום קטן ({amt:small})', later: 'שלוש שאלות בלי תשובה לא נעלמות כשהסכום קטן. אפשר להפסיד את כולו.',
        effects: [{ out: ['risk', 'small', 'כניסה לקרן של {name:rival}'] }, { mem: ['rival', 'joined'] }, { mem: ['mentor', 'ignored_advice'] }, { flag: 'in_fund' }, { follow: { id: 'c3_shortcut_result', after: [3, 6] } }] },
      { id: 'no', kind: 'decline', label: 'לוותר, ולהודות ל{name:mentor} על השעה', effects: [{ mem: ['rival', 'passed'] }, { rel: ['mentor', 1] }, { follow: { id: 'c3_rival_after', after: [5, 8], chanceBp: 7000 } }] },
    ], wait: 1, default: 'no' },

  { id: 'c3_shortcut_result', kind: 'follow-up', pitch: true, tone: 'hard', feel: 'disappointment', title: 'הקרן', cast: [], about: ['rival', 'mentor'],
    when: { need: ['flag:in_fund'] },
    context: 'הקרן של {name:rival}.',
    variants: [
      { id: 'frozen_big', need: [IN_BIG], w: 11, amounts: { back: 0 }, context: FROZEN },
      { id: 'part_big', need: [IN_BIG], w: 6, amounts: { back: 2000 }, context: PART },
      { id: 'lucky_big', need: [IN_BIG], w: 3, amounts: { back: 5400 }, context: LUCKY },
      { id: 'frozen_small', need: [IN_SMALL], w: 11, amounts: { back: 0 }, context: FROZEN },
      { id: 'part_small', need: [IN_SMALL], w: 6, amounts: { back: 400 }, context: PART },
      { id: 'lucky_small', need: [IN_SMALL], w: 3, amounts: { back: 1080 }, context: LUCKY },
    ],
    choices: [
      { id: 'close', kind: 'other', label: 'לסגור את הפרק הזה, ולרשום כמה הוא עלה',
        effects: [{ if: ['variant:part_big,lucky_big,part_small,lucky_small'], in: ['risk', 'back', 'מה שחזר מהקרן של {name:rival}'] }, { unflag: 'in_fund' }, { follow: { id: 'c3_rival_after', after: [2, 4] } }] },
      { id: 'mentor', kind: 'check', label: 'לספר ל{name:mentor} את כל הסיפור, עם המספרים', need: ['present:mentor'], later: '{name:mentor} {g.mentor:יקשיב|תקשיב} עד הסוף, ואז {g.mentor:ישאל|תשאל} מה היה חסר לך כדי לשאול קודם.',
        effects: [{ if: ['variant:part_big,lucky_big,part_small,lucky_small'], in: ['risk', 'back', 'מה שחזר מהקרן של {name:rival}'] }, { unflag: 'in_fund' }, { trust: ['mentor', 1] }, { mem: ['mentor', 'came'] }, { follow: { id: 'c3_rival_after', after: [2, 4] } }] },
    ], wait: 1, default: 'close' },

  { id: 'c3_rival_after', kind: 'follow-up', tone: 'neutral', feel: 'reconciliation', title: 'קול אחר', cast: ['rival'],
    context: '{name:rival} {g.rival:מתקשר|מתקשרת}, והקול אחר. הקרן קרסה, והרכב החדש נמכר. "שמתי שם הכול. גם כסף שלא היה שלי."',
    variants: [
      { id: 'in', need: ['mem:rival:joined'], context: '"וגם את הכסף שלך הכנסתי לשם. את זה אני לא {g.rival:יודע|יודעת} איך לתקן."' },
      { id: 'out', need: ['!mem:rival:joined'], context: '"מכל מי שהצעתי לו, רק ממך שמעתי שאלות. הייתי {g.rival:צריך|צריכה} לשאול אותן בעצמי."' },
    ],
    choices: [
      { id: 'there', kind: 'time', label: 'לשבת יחד ערב אחד, בלי "אמרתי לך" (בלוק זמן)', effects: [{ time: 1 }, { rel: ['rival', 1] }, { trust: ['rival', 1] }, { mem: ['rival', 'was_there'] }, { mem: ['rival', 'stood_by'] }] },
      { id: 'list', kind: 'check', label: 'לעזור לעשות רשימה: למי חייבים, כמה, ובאיזה סדר (בלוק זמן)', later: 'רשימה לא מחזירה כסף. היא הופכת פחד למספרים.',
        effects: [{ time: 1 }, { trust: ['rival', 1] }, { mem: ['rival', 'stood_by'] }, { flag: 'rival_plan' }] },
      { id: 'cold', kind: 'decline', label: 'לומר שקשה לך לשמוע את זה עכשיו', effects: [{ rel: ['rival', -1] }, { mem: ['rival', 'kept_distance'] }] },
    ], wait: 1, default: 'cold' },
]);
