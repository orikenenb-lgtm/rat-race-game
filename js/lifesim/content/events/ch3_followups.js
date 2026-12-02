// מסלול חיים — chapter 3 follow-ups. DATA ONLY (see ch1_followups.js, ch2_followups.js).
// THE PITCH RESULTS: c3_shortcut_result carries the weights of what a closed fund gives back. For ₪5,000 put in the
// expected return is ₪1,410 (11 in 20: nothing · 6 in 20: two fifths · 3 in 20: the money and a little more), and the
// same proportions for the small entry. The lucky variant says in so many words that it was luck, and leaves the flag
// `fund_lucky`, so that the rival's call afterwards (c3_rival_after) speaks to someone who got out, not to someone who lost.
const IN_BIG = 'chose:c3_rival_shortcut=big', IN_SMALL = 'chose:c3_rival_shortcut=small|chose:c3_shortcut_papers=small';
const FROZEN = 'האתר של הקרן לא עולה כבר שבוע. בקבוצה של המשקיעים כולם שואלים את אותה שאלה, ואף אחד לא עונה. עורכת דין שמישהו שכר אומרת: "אולי בעוד שנים. אולי אף פעם."';
const PART = 'הקרן "עוצרת משיכות באופן זמני". מי שלחץ מספיק קיבל חלק: אליך חזרו {amt:back}. על השאר נשלח מכתב מנומס.';
const LUCKY = 'הספקת למשוך: {amt:back}. שבועיים אחר כך הקרן עצרה משיכות, ורוב מי שנשאר לא ראה את כספו. יצאת עם רווח קטן, ובמזל גדול.';
const BACK = ['variant:part_big,lucky_big,part_small,lucky_small'], LUCK = ['variant:lucky_big,lucky_small'];
const GRANT = ['variant:show_match,number_ok,bluff_works'];

export const CH3_FOLLOWUPS = Object.freeze([
  // ---------------------------------------------------------------- the two newcomers
  { id: 'c3_team_crisis', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'בקשה מהדלת האחורית', cast: ['employer'], amounts: { adv: 800 },
    context: 'המבוגר מבין שני החדשים מבקש ממך הלוואה עד המשכורת: {amt:adv}. "זה בינינו. לא צריך לערב את {name:employer}."',
    variants: [
      { id: 'trained', need: ['flag:lead_trained'], context: 'ידעת שבקשה כזאת תגיע. לא ידעת שכל כך מהר. ויש לך בשבילה תשובה שלא הייתה לך לפני חודשיים.' },
      { id: 'raw', need: ['!flag:lead_trained'], context: 'על זה אף אחד לא הכין אותך.' },
    ],
    choices: [
      { id: 'own', kind: 'money', label: 'להלוות לו מהכיס שלך', later: 'אולי יחזיר ביום המשכורת. ואולי מעכשיו יש בעבודה מישהו שחייב לך כסף.',
        effects: [{ lend: ['crew', 'adv', 'הלוואה לחדש מהעבודה'] }, { flag: 'lent_crew' }, { follow: { id: 'c3_crew_repays', after: [1, 2], chanceBp: 7500, else: { id: 'c3_crew_quit', after: [2, 3] } } }] },
      { id: 'proper', kind: 'other', label: 'להפנות אותו ל{name:employer}, ולהציע לבוא איתו', later: 'מקדמה על חשבון המשכורת היא עניין של המעסיק, לא שלך. הוא אולי ייעלב. הוא גם יידע איפה עומדים איתך.',
        effects: [{ trust: ['employer', 1] }, { mem: ['employer', 'by_the_book'] }] },
      { id: 'listen', kind: 'time', label: 'לשאול קודם מה קרה', later: 'לפעמים הבקשה היא לא על כסף. לפעמים היא בדיוק על כסף.', effects: [{ time: 1 }, { flag: 'crew_trust' }] },
      { id: 'advance', kind: 'check', label: 'להציע מקדמה מסודרת, עם תאריך קיזוז', need: ['flag:lead_trained'], later: 'זה עובר דרך {name:employer}, בכתב. הוא מקבל את הכסף, ואף אחד לא חייב לאף אחד בשקט.',
        effects: [{ trust: ['employer', 1] }, { mem: ['employer', 'by_the_book'] }, { flag: 'crew_trust' }] },
    ], wait: 1, default: 'proper' },

  { id: 'c3_crew_repays', kind: 'follow-up', tone: 'good', feel: 'trust', title: 'עד השקל', cast: [], rates: { all: 10000 },
    when: { need: ['lent:crew>=1'] },
    context: 'ביום המשכורת הוא מחזיר את ההלוואה, עד השקל. "לא שכחתי."',
    choices: [
      { id: 'ok', kind: 'other', label: 'לקבל, ולהגיד תודה', effects: [{ repay: ['crew', 'all', 'החזר מהחדש מהעבודה'] }, { flag: 'crew_trust' }] },
      { id: 'rule', kind: 'check', label: 'לקבל, ולומר שבפעם הבאה זה דרך המשרד', effects: [{ repay: ['crew', 'all', 'החזר מהחדש מהעבודה'] }, { flag: 'crew_rule' }] },
    ], wait: 0, default: 'ok' },

  { id: 'c3_crew_quit', kind: 'follow-up', tone: 'hard', feel: 'disappointment', title: 'הודעה קצרה', cast: ['employer'],
    when: { need: ['lent:crew>=1'] },
    context: 'הוא התפטר בהודעה קצרה. על ההלוואה לא נאמרה מילה.',
    choices: [
      { id: 'let', kind: 'other', label: 'לוותר על הכסף, ולזכור את הכלל', effects: [{ writeoff: 'crew' }, { flag: 'crew_rule' }] },
      { id: 'tell', kind: 'check', label: 'לספר ל{name:employer} מה קרה', later: 'לא נעים, והכסף לא יחזור גם ככה. מה שנשאר זה איך {name:employer} רואה אותך אחרי זה.',
        effects: [{ writeoff: 'crew' }, { trust: ['employer', 1] }, { mem: ['employer', 'by_the_book'] }] },
    ], wait: 1, default: 'let' },

  // What the employer says depends on how the offer was used: shown (show_*), quoted without the paper (number_*), or
  // inflated (bluff_*). Showing has the best expectation and can go cold; a number alone is safe and small; a bluff has
  // the biggest prize, the worst odds, and costs trust when the paper is asked for.
  { id: 'c3_counter_answer', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'אחרי השיחה', cast: ['employer'],
    context: 'השיחה עם {name:employer}, יום אחרי.',
    variants: [
      { id: 'show_match', need: ['chose:c3_counter_offer=show'], w: 3, amounts: { grant: 1500 }, context: '"להשוות אני לא {g.employer:יכול|יכולה}. מענק הישארות, {amt:grant}, ותפקיד עם שם אחר בסידור: כן. ואני {g.employer:מעריך|מעריכה} שבאת אליי עם זה קודם."' },
      { id: 'show_cold', need: ['chose:c3_counter_offer=show'], w: 2, amounts: { grant: 0 }, context: '"אם שם טוב לך יותר, לא אעמוד בדרך." בלי כעס, וגם בלי הצעה. את המשמרות הטובות של החודש הבא קיבל מישהו אחר.' },
      { id: 'number_ok', need: ['chose:c3_counter_offer=number'], w: 2, amounts: { grant: 700 }, context: '"מאיפה המספר הזה?" סיפרת. "אז יש נייר. חבל שהוא לא על השולחן." ובכל זאת: מענק של {amt:grant}, ותאריך לשיחה הבאה.' },
      { id: 'number_no', need: ['chose:c3_counter_offer=number'], w: 3, amounts: { grant: 0 }, context: '"מאיפה המספר הזה?" בלי הנייר, השיחה נשארה על תחושות. "נדבר בסוף הרבעון."' },
      { id: 'bluff_called', need: ['chose:c3_counter_offer=bluff'], w: 2, amounts: { grant: 0 }, context: '"באמת? אפשר לראות?" בהצעה שבידך לא כתוב "כמעט חתמתי". כתוב בה איפה הם יושבים. {name:employer} {g.employer:מחזיר|מחזירה} לך את הדף בלי מילה.' },
      { id: 'bluff_works', need: ['chose:c3_counter_offer=bluff'], w: 1, amounts: { grant: 2200 }, context: '{name:employer} לא {g.employer:ביקש|ביקשה} לראות. מענק הישארות, {amt:grant}, הגיע בתוך שבוע. ומאז, בכל שיחה על העתיד, {g.employer:הוא מסתכל|היא מסתכלת} עליך שנייה אחת יותר מדי.' },
    ],
    choices: [
      { id: 'stay', kind: 'other', label: 'להודות, ולחזור לעבודה',
        effects: [{ if: GRANT, in: ['extra', 'grant', 'מענק הישארות'] }, { if: ['variant:show_match'], trust: ['employer', 1] }, { if: ['variant:show_cold,bluff_called'], trust: ['employer', -1] }, { flag: 'stayed_after_offer' }] },
      { id: 'date', kind: 'check', label: 'לבקש תאריך לשיחת השכר הבאה', need: ['variant:show_match,show_cold,number_ok,number_no,bluff_works'],
        effects: [{ if: GRANT, in: ['extra', 'grant', 'מענק הישארות'] }, { if: ['variant:show_match'], trust: ['employer', 1] }, { if: ['variant:show_cold'], trust: ['employer', -1] }, { mem: ['employer', 'asked_goal'] }, { flag: 'raise_followup' }] },
      { id: 'own', kind: 'check', label: 'להודות שהגזמת, ולהראות אותה כמו שהיא', need: ['variant:bluff_called'], later: 'לא נעים. זו גם הדרך היחידה שבה ההצעה האמיתית עוד שווה משהו בחדר הזה.',
        effects: [{ mem: ['employer', 'came_clean'] }, { flag: 'stayed_after_offer' }] },
    ], wait: 1, default: 'stay' },

  // ---------------------------------------------------------------- the shop
  // Three months after the supplier's offer, for all three answers. In money, against what was paid:
  //   big  (₪3,600): 3 in 6 → ₪4,700 · 2 in 6 → ₪3,000 · 1 in 6 → ₪2,900 (cash was needed and stock was sold cheap)   expected +₪233, worst −₪700
  //   half (₪1,900): 3 in 5 → ₪2,150 · 2 in 5 → ₪1,800                                                             expected +₪110, worst −₪100
  //   no   (₪0):     2 in 5 → ₪200 (a cash-only clearance the till could take) · 3 in 5 → nothing                    expected +₪80,  worst ₪0
  // More stock: more expected gain (in ₪ and in %), more to lose. tests/lifesim_story_ch23.test.mjs checks that order.
  { id: 'c3_bulk_result', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'שלושה חודשים אחרי ההצעה', cast: [], about: ['mentor'], assets: ['@shop'],
    context: 'שלושה חודשים אחרי ההצעה של הספק.',
    variants: [
      { id: 'good_big', need: ['chose:c3_bulk_deal=big'], w: 3, amounts: { back: 4700 }, context: 'העונה הייתה טובה, והמדפים התרוקנו בזמן. מהסחורה שהוזמנה מראש נכנסו {amt:back}.' },
      { id: 'slow_big', need: ['chose:c3_bulk_deal=big'], w: 2, amounts: { back: 3000 }, context: 'העונה איחרה. חלק נמכר בהנחה, וחלק עדיין במחסן. עד עכשיו נכנסו ממנה {amt:back}, פחות ממה שעלתה.' },
      { id: 'squeeze_big', need: ['chose:c3_bulk_deal=big'], w: 1, amounts: { back: 2900 }, context: 'חודש אחרי ההזמנה המקרר של החנות שבק, והכסף היה על המדף. חלק מהסחורה נמכר מהר ובזול, כדי לשחרר מזומן. בסך הכול נכנסו ממנה {amt:back}, פחות ממה שעלתה.' },
      { id: 'good_half', need: ['chose:c3_bulk_deal=half'], w: 3, amounts: { back: 2150 }, context: 'העונה הייתה טובה, והמדפים התרוקנו בזמן. מהסחורה שהוזמנה מראש נכנסו {amt:back}.' },
      { id: 'slow_half', need: ['chose:c3_bulk_deal=half'], w: 2, amounts: { back: 1800 }, context: 'העונה איחרה. חלק נמכר בהנחה. עד עכשיו נכנסו ממנה {amt:back}, קצת פחות ממה שעלתה. החצי שנשאר בקופה כיסה את החודש בלי בעיה.' },
      { id: 'spot_no', need: ['chose:c3_bulk_deal=no'], w: 2, amounts: { back: 200 }, context: 'באמצע העונה ספק אחר חיסל מלאי, במזומן בלבד, למי שהגיע באותו יום. המזומן שנשאר בקופה היה שם. על הסחורה הזאת נשארו לך {amt:back} יותר מהרגיל.' },
      { id: 'calm_no', need: ['chose:c3_bulk_deal=no'], w: 3, amounts: { back: 0 }, context: 'העונה עברה בלי הפתעות. את ההנחה לא קיבלת, וגם לא ישבת אף יום על מדפים מלאים מדי. בשורה התחתונה, ההפרש הוא אפס.' },
    ],
    choices: [
      { id: 'log', kind: 'other', label: 'לרשום את התוצאה, לקראת ההזמנה הבאה', effects: [{ in: ['side', 'back', 'מכירת הסחורה שהוזמנה מראש'] }, { flag: 'stock_log' }] },
      { id: 'mentor', kind: 'check', label: 'לעבור על המספרים עם {name:mentor}', need: ['present:mentor'], later: 'שעה אחת: מה נמכר, מה לא, ומה היה קורה בהזמנה אחרת.',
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
  // The decision is the player's: ask for the money back as the form allows, or pay for a proper check and keep the flat
  // reserved (c3_appraisal). The story cannot buy a flat (a purchase, if any, happens in the property market), so the
  // report card ends the reservation — in the player's own words ("לבטל"), with what the report and the form give back.
  { id: 'c3_hold_result', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'הטופס של דמי הרצינות', cast: [], amounts: { check: 1400 },
    when: { need: ['flag:paid_hold'] },
    context: 'בבית קראת את הטופס, ועשית את החשבון של הדירה בשקט. הוא לא יצא כמו במצגת. יום ראשון מחר.',
    variants: [
      { id: 'refund', w: 2, amounts: { back: 2000 }, context: 'בטופס כתוב שמי שמבקש לבטל מקבל את הסכום בחזרה בתוך שבעה ימים.' },
      { id: 'partial', w: 1, amounts: { back: 1500 }, context: 'בטופס כתוב שבביטול מנכים "דמי טיפול": חוזרים {amt:back}.' },
      { id: 'kept', w: 1, amounts: { back: 0 }, context: 'בטופס כתוב, בשורה קטנה, שהסכום "אינו מוחזר במקרה של ביטול מצד הקונה".' },
    ],
    choices: [
      { id: 'cancel', kind: 'other', label: 'לבקש לבטל, בכתב', later: 'מה שחוזר הוא מה שכתוב בטופס. מעכשיו: קודם קוראים, אחר כך משלמים.',
        effects: [{ if: ['variant:refund,partial'], in: ['repaid', 'back', 'החזר דמי רצינות'] }, { unflag: 'paid_hold' }, { flag: 'reads_first' }] },
      { id: 'check', kind: 'money', label: 'לא לבטל עדיין. להזמין שמאית', later: 'עוד {amt:check}, על דירה שהחשבון שלה כבר לא יצא טוב. בתמורה: דוח של מי שלא מוכרת כלום, והדירה נשארת שמורה עד שהוא מגיע.',
        effects: [{ out: ['home', 'check', 'שמאות לדירה'] }, { flag: 'reads_first' }, { if: ['variant:refund'], flag: 'hold_refund' }, { if: ['variant:partial'], flag: 'hold_partial' }, { if: ['variant:kept'], flag: 'hold_kept' },
          { follow: { id: 'c3_appraisal', after: [1, 1] } }] },
    ], wait: 0, default: 'cancel' },

  { id: 'c3_appraisal', kind: 'follow-up', tone: 'neutral', feel: 'comeback', title: 'הדוח של השמאית', cast: [], about: ['friend'],
    when: { need: ['flag:paid_hold'] },
    context: 'הדוח של השמאית הגיע.',
    variants: [
      { id: 'low', w: 3, amounts: { back: 2000 }, context: 'לפי הדוח הדירה שווה פחות מהמחיר המבוקש, ושכר הדירה באזור נמוך ב־20% ממה שנאמר בסיור. איש המכירות, פתאום, "מוכן לדבר על המחיר". מול דוח כזה גם על דמי הרצינות אין ויכוח: אם מבטלים, {amt:back} חוזרים.' },
      { id: 'fair_refund', need: ['flag:hold_refund'], w: 1, amounts: { back: 2000 }, context: 'לפי הדוח המחיר סביר, ושכר הדירה שהוצג קרוב למה שמקבלים באזור. מה שהדוח לא יודע לומר: מאיפה יבוא ההון העצמי. לפי הטופס, אם מבטלים, {amt:back} חוזרים.' },
      { id: 'fair_partial', need: ['flag:hold_partial'], w: 1, amounts: { back: 1500 }, context: 'לפי הדוח המחיר סביר, ושכר הדירה שהוצג קרוב למה שמקבלים באזור. מה שהדוח לא יודע לומר: מאיפה יבוא ההון העצמי. לפי הטופס, אם מבטלים, חוזרים {amt:back}: השאר הוא "דמי טיפול".' },
      { id: 'fair_kept', need: ['flag:hold_kept'], w: 1, amounts: { back: 0 }, context: 'לפי הדוח המחיר סביר, ושכר הדירה שהוצג קרוב למה שמקבלים באזור. מה שהדוח לא יודע לומר: מאיפה יבוא ההון העצמי. והטופס לא השתנה: גם אם מבטלים, דמי הרצינות לא חוזרים.' },
    ],
    choices: [
      { id: 'file', kind: 'other', label: 'לבטל, ולשמור את הדוח ואת השאלות', later: 'אם תהיה קנייה, היא תהיה בשוק הנכסים, עם המספרים שלך ולא עם של המצגת.',
        effects: [{ in: ['repaid', 'back', 'החזר דמי רצינות'] }, { unflag: 'paid_hold' }, { flag: 'property_questions' }] },
      { id: 'eyes', kind: 'time', label: 'לבטל, ולחפש אחרת עם {name:friend}', need: ['present:friend'], later: 'זוג עיניים נוסף רואה את מה שהתרגלת לא לראות.',
        effects: [{ in: ['repaid', 'back', 'החזר דמי רצינות'] }, { unflag: 'paid_hold' }, { time: 1 }, { rel: ['friend', 1] }, { flag: 'property_questions' }] },
    ], wait: 1, default: 'file' },

  { id: 'c3_broker_week', kind: 'follow-up', tone: 'good', feel: 'comeback', title: 'שבוע אחרי', cast: [], about: ['friend'],
    context: 'שבוע אחרי הסיור.',
    variants: [
      { id: 'still', w: 3, context: 'שתי הדירות עדיין במודעה, ושלושת המתעניינים של אותו יום כנראה עדיין מתעניינים. המספרים בכתב נמוכים ממה שנאמר בעל־פה: שכר הדירה "הצפוי" ירד ב־20%.' },
      { id: 'sold', w: 1, context: 'הדירה נמכרה. איש המכירות: "אמרתי." המספרים בכתב לא הגיעו אף פעם.' },
    ],
    choices: [
      { id: 'list', kind: 'other', label: 'להמשיך לחפש, עם רשימת השאלות שלך', effects: [{ flag: 'property_questions' }] },
      { id: 'eyes', kind: 'time', label: 'לראות דירה אחרת, הפעם עם {name:friend}', need: ['present:friend'], later: 'זוג עיניים נוסף רואה את מה שהתרגלת לא לראות.', effects: [{ time: 1 }, { rel: ['friend', 1] }, { flag: 'property_questions' }] },
      { id: 'pause', kind: 'postpone', label: 'לעצור את החיפוש לחצי שנה', later: 'קודם כרית הביטחון. הדירות יהיו שם גם אחר כך, אולי במחיר אחר.', effects: [{ flag: 'property_later' }] },
    ], wait: 1, default: 'list' },

  // ---------------------------------------------------------------- Lisbon
  { id: 'c3_lisbon_after', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'ההצעה מליסבון, בכתב', cast: ['mentor'],
    context: 'הצעת העבודה מליסבון מונחת מולך, כתובה. התשלום באירו, בסוף התקופה, והאירו לא מבטיח להישאר איפה שהוא היום.',
    variants: [
      { id: 'saw', need: ['flag:saw_lisbon'], context: 'ראית שם שלוש דירות. באחת מהן הדייר לא שילם כבר חודשיים, והסוכן דיבר על זה כמו על מזג האוויר.' },
      { id: 'calls', need: ['!flag:saw_lisbon'], context: 'בשיחות הכול נשמע מסודר. את מה שלא מראים בשיחת וידאו, לא ראית.' },
    ],
    choices: [
      { id: 'take', kind: 'time', label: 'לקחת את העבודה לשלושה חודשים', need: ['!flag:saw_lisbon'], later: 'שלושה חודשים של ערבים עם לקוחות ועם סוכן באזור זמן אחר. הסכום בשקלים ייקבע לפי השער של יום התשלום, ולפי מה שבאמת ישולם.',
        effects: [{ time: 2 }, { energy: -1 }, { flag: 'lisbon_work' }, { trust: ['mentor', 1] }, { follow: { id: 'c3_lisbon_pay', after: [3, 3] } }] },
      { id: 'terms', kind: 'time', label: 'לקחת, בלי הדירה שהדייר בה לא משלם', need: ['flag:saw_lisbon'], later: 'מי שראה את הדירות יודע על מה להתעקש. הסכום בשקלים ייקבע לפי השער של יום התשלום.',
        effects: [{ time: 2 }, { flag: 'lisbon_work' }, { trust: ['mentor', 1] }, { follow: { id: 'c3_lisbon_pay', after: [3, 3] } }] },
      { id: 'one', kind: 'time', label: 'לקחת לקוח אחד בלבד, לנסות', later: 'מעט כסף, מעט ערבים. מספיק כדי לדעת אם זה בשבילך.', effects: [{ time: 1 }, { flag: 'lisbon_work' }, { follow: { id: 'c3_lisbon_pay', after: [2, 2] } }] },
      { id: 'no', kind: 'decline', label: 'להודות, ולוותר', later: 'מהבדיקה עצמה כבר למדת משהו.', effects: [{ flag: 'lisbon_passed' }] },
    ], wait: 1, default: 'no' },

  // The pay, in euro. Same work, two rates of exchange; and for who took everything unseen, one time in five the third
  // month is not paid. (take: expected ₪4,200 · terms: ₪5,700 · one client: ₪700.)
  { id: 'c3_lisbon_pay', kind: 'follow-up', tone: 'good', feel: 'pride', title: 'תשלום באירו', cast: [], about: ['mentor'],
    context: 'התשלום מליסבון נכנס לחשבון, באירו.',
    variants: [
      { id: 'take_down', need: ['chose:c3_lisbon_after=take'], w: 2, amounts: { pay: 4200 }, context: 'האירו ירד מאז שסיכמת על המחיר: בשקלים זה יצא {amt:pay}, פחות ממה שחישבת.' },
      { id: 'take_up', need: ['chose:c3_lisbon_after=take'], w: 2, amounts: { pay: 4800 }, context: 'האירו עלה מאז שסיכמת על המחיר: בשקלים זה יצא {amt:pay}, קצת יותר ממה שחישבת.' },
      { id: 'take_short', need: ['chose:c3_lisbon_after=take'], w: 1, amounts: { pay: 3000 }, context: 'רק שני חודשים מתוך שלושה. בעלים של אחת הדירות לא שילם לסוכן, והסוכן לא שילם לך. נכנסו {amt:pay}, ומייל מנומס.' },
      { id: 'terms_down', need: ['chose:c3_lisbon_after=terms'], w: 1, amounts: { pay: 5400 }, context: 'האירו ירד מאז שסיכמת על המחיר: בשקלים זה יצא {amt:pay}, פחות ממה שחישבת. כל שלושת החודשים שולמו.' },
      { id: 'terms_up', need: ['chose:c3_lisbon_after=terms'], w: 1, amounts: { pay: 6000 }, context: 'האירו עלה מאז שסיכמת על המחיר: בשקלים זה יצא {amt:pay}, קצת יותר ממה שחישבת. כל שלושת החודשים שולמו.' },
      { id: 'one_down', need: ['chose:c3_lisbon_after=one'], w: 1, amounts: { pay: 650 }, context: 'לקוח אחד, חודש אחד. האירו ירד בינתיים: בשקלים זה יצא {amt:pay}.' },
      { id: 'one_up', need: ['chose:c3_lisbon_after=one'], w: 1, amounts: { pay: 750 }, context: 'לקוח אחד, חודש אחד. האירו עלה בינתיים: בשקלים זה יצא {amt:pay}.' },
    ],
    choices: [
      { id: 'keep', kind: 'other', label: 'לקבל, ולשמור את המסמכים לדיווח', later: 'ככלל, גם הכנסה מלקוח בחו"ל היא הכנסה שמדווחים עליה כאן. איך בדיוק, שווה לברר לפני סוף השנה.',
        effects: [{ in: ['side', 'pay', 'עבודה מול לקוחות לליסבון'] }, { flag: 'abroad_income' }] },
      { id: 'tell', kind: 'check', label: 'לקבל, ולספר ל{name:mentor} איך זה יצא', need: ['present:mentor'], later: '{name:mentor} {g.mentor:ישאל|תשאל} דבר אחד: אם זה היה שווה את הערבים.',
        effects: [{ in: ['side', 'pay', 'עבודה מול לקוחות לליסבון'] }, { rel: ['mentor', 1] }, { flag: 'abroad_income' }] },
    ], wait: 1, default: 'keep' },

  // ---------------------------------------------------------------- the friend
  { id: 'c3_gap_later', kind: 'follow-up', tone: 'good', feel: 'reconciliation', title: 'מי מזמין את מי', cast: ['friend'],
    context: '{name:friend}, בסוף ערב:',
    variants: [
      { id: 'paid', need: ['chose:c3_friend_gap=treat'], context: '"אני {g.friend:יודע|יודעת} שזה בא ממקום טוב. אבל אני לא רוצה להיות מי שמזמינים תמיד. לפעמים אני {g.friend:מזמין|מזמינה}, גם אם זה יהיה פלאפל."' },
      { id: 'said', need: ['chose:c3_friend_gap=say'], context: '"חשבתי על מה שאמרת. הצעה: פעם אחת בוחרים מקום לפי הכיס שלי, פעם לפי שלך. וכל אחד משלם על עצמו, בלי דרמה."' },
    ],
    choices: [
      { id: 'ok', kind: 'other', label: 'להסכים, ולתת ל{name:friend} לבחור את המקום', effects: [{ trust: ['friend', 1] }, { mem: ['friend', 'reconciled'] }] },
      { id: 'joke', kind: 'other', label: 'להסכים, אם הפלאפל הוא מזה שליד התחנה', effects: [{ rel: ['friend', 1] }, { mem: ['friend', 'reconciled'] }] },
      { id: 'push', kind: 'decline', label: 'לומר שקשה לך לא לפנק כשאפשר', later: 'זה נכון, וזה גם בדיוק מה ש{name:friend} {g.friend:ביקש|ביקשה} שלא יקרה.', effects: [{ trust: ['friend', -1] }, { mem: ['friend', 'pushed'] }] },
    ], wait: 1, default: 'ok' },

  // The loan to the cart has its own key (`cart`) and the variant follows the CHOICE (lent / helped with hands or numbers).
  { id: 'c3_cart_year', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'העגלה, חצי שנה אחרי', cast: ['friend'],
    context: 'עגלת הקפה של {name:friend}, חצי שנה אחרי.',
    variants: [
      { id: 'works_lent', need: ['chose:c3_friend_business=lend'], w: 3, rates: { part: 10000 }, context: 'יש תור בבוקר. {name:friend} {g.friend:מחזיר|מחזירה} את כל ההלוואה, חודש לפני הזמן, עם כוס קפה שהשם שלך כתוב עליה.' },
      { id: 'slow_lent', need: ['chose:c3_friend_business=lend'], w: 2, rates: { part: 5000 }, context: 'העגלה מחזיקה את עצמה, בקושי. "יש לי חצי. את החצי השני אני {g.friend:מבקש|מבקשת} לפרוס לעוד חצי שנה. כתבתי את זה, הנה הדף."' },
      { id: 'closed_lent', need: ['chose:c3_friend_business=lend'], w: 1, rates: { part: 3300 }, context: 'העגלה נסגרה אחרי החורף. {name:friend} {g.friend:מכר|מכרה} את המכונה, ו{g.friend:מביא|מביאה} לך את מה שהתקבל עליה: שליש מההלוואה. "את השאר אחזיר. אני רק לא {g.friend:יודע|יודעת} מתי."' },
      { id: 'works_free', need: ['chose:c3_friend_business=hands,numbers'], w: 3, context: 'יש תור בבוקר. על העגלה שלט קטן: "תודה למי שעזר להקים". הקפה שלך שם בחינם, "לכל החיים, או עד שנפשוט רגל".' },
      { id: 'closed_free', need: ['chose:c3_friend_business=hands,numbers'], w: 1, context: 'העגלה נסגרה אחרי החורף. {name:friend}: "לא הספיקו הכוסות. לפחות עכשיו אני {g.friend:יודע|יודעת} לחשב את זה לפני, ולא אחרי."' },
    ],
    choices: [
      { id: 'take', kind: 'other', label: 'לקבל את מה שהוחזר', need: ['variant:works_lent,slow_lent,closed_lent'],
        effects: [{ repay: ['cart', 'part', 'החזר מ{name:friend} על ההלוואה לעגלה'] }, { trust: ['friend', 1] }, { mem: ['friend', 'repaid'] },
          { if: ['variant:slow_lent,closed_lent'], follow: { id: 'c3_cart_rest', after: [5, 7], chanceBp: 6000 } }] },
      { id: 'cup', kind: 'other', label: 'לקבל, ולהשאיר את הכוס על המדף בעגלה', need: ['variant:works_lent'],
        effects: [{ repay: ['cart', 'part', 'החזר מ{name:friend} על ההלוואה לעגלה'] }, { rel: ['friend', 1] }, { mem: ['friend', 'repaid'] }] },
      { id: 'forgive', kind: 'other', label: 'לקבל, ולוותר על השאר', need: ['variant:slow_lent,closed_lent'], later: 'הכסף שנשאר לא יחזור. זו החלטה שלך, לא חובה.',
        effects: [{ repay: ['cart', 'part', 'החזר מ{name:friend} על ההלוואה לעגלה'] }, { writeoff: 'cart' }, { rel: ['friend', 1] }, { mem: ['friend', 'forgave'] }] },
      { id: 'coffee', kind: 'other', label: 'לשבת {g.friend:איתו|איתה} על קפה, כמו פעם', need: ['variant:works_free,closed_free'], effects: [{ rel: ['friend', 1] }, { mem: ['friend', 'showed_up'] }] },
      { id: 'next', kind: 'check', label: 'לשאול מה הלאה, ולהקשיב עד הסוף', need: ['variant:works_free,closed_free'], effects: [{ trust: ['friend', 1] }] },
    ], wait: 1, default: 'take' },

  { id: 'c3_cart_rest', kind: 'follow-up', tone: 'good', feel: 'trust', title: 'לא שכחתי אף חודש', cast: ['friend'], rates: { all: 10000 }, amounts: { meal: 180 },
    when: { need: ['lent:cart>=1'] },
    context: '{name:friend} {g.friend:מעביר|מעבירה} את יתרת ההלוואה. "לקח זמן. לא שכחתי אף חודש."',
    choices: [
      { id: 'ok', kind: 'other', label: 'לקבל, ולסגור את הדף', effects: [{ repay: ['cart', 'all', 'יתרת ההלוואה לעגלה של {name:friend}'] }, { trust: ['friend', 1] }, { mem: ['friend', 'repaid'] }] },
      { id: 'meal', kind: 'money', label: 'לקבל, ולצאת יחד לארוחה, עליך',
        effects: [{ repay: ['cart', 'all', 'יתרת ההלוואה לעגלה של {name:friend}'] }, { out: ['social', 'meal', 'ארוחה עם {name:friend}'] }, { rel: ['friend', 1] }, { mem: ['friend', 'repaid'] }] },
    ], wait: 0, default: 'ok' },

  // ---------------------------------------------------------------- the family
  { id: 'c3_family_papers', kind: 'follow-up', tone: 'good', feel: 'comeback', title: 'יום עם קלסר', cast: ['family'], about: ['parentb'],
    context: 'יום שלם סביב השולחן בסלון, עם קלסר.',
    variants: [
      { id: 'r', need: ['tpl:r1|tpl:r2|tpl:r3'], context: 'בקלסר נמצאו לקוח שני שחייב כסף ואיש לא רדף אחריו, והסדר תשלומים שהבנק מוכן לו. זה קונה חודש.' },
      { id: 'm', need: ['tpl:m1|tpl:m2|tpl:m3'], context: 'בקלסר נמצאו ביטוח כפול שמשולם כבר שנתיים, ודחיית תשלום אחת שהבנק הסכים לה. זה לא נס: זה חודש של אוויר.' },
      { id: 'p', need: ['tpl:p1|tpl:p2|tpl:p3'], context: 'בקלסר נמצאו הנחה בארנונה שאיש לא ביקש אף פעם, והסדר פריסה בחברת החשמל. זה קונה חודש, ובלי ניתוק.' },
    ],
    choices: [
      { id: 'file', kind: 'other', label: 'להשאיר להם קלסר מסודר, ורשימה חודשית', effects: [{ trust: ['family', 1] }, { trust: ['parentb', 1] }, { mem: ['parentb', 'helped_time'] }, { flag: 'family_file' }] },
      { id: 'again', kind: 'time', label: 'לקבוע שחוזרים לזה יחד בעוד חודש', effects: [{ time: 1 }, { rel: ['family', 1] }, { rel: ['parentb', 1] }, { mem: ['parentb', 'showed_up'] }, { flag: 'family_file' }] },
    ], wait: 1, default: 'file' },

  // The opening line fits every home (in the established home nobody lost a job). A loan to the home does not always come
  // back on the date: two times in five half of it is asked to wait (c3_family_rest).
  { id: 'c3_family_back', kind: 'follow-up', tone: 'good', feel: 'pride', title: 'חצי שנה אחרי הטלפון', cast: ['family'], about: ['parentb'], rates: { all: 10000, half: 5000 }, amounts: { part: 1000 },
    context: 'חצי שנה אחרי הטלפון ההוא, הבית שוב סוגר את החודש בכוחות עצמו.',
    variants: [
      { id: 'gave', need: ['chose:c3_family_needs_help=give'], context: '{name:family} {g.family:מושיט|מושיטה} לך מעטפה. "לא ביקשת בחזרה, אז זה לא החזר. זה חלק. את השאר נחזיר בדרך שלנו." בפנים {amt:part}.' },
      { id: 'lent', need: ['chose:c3_family_needs_help=lend'], w: 3, context: '{name:family} {g.family:פורש|פורשת} על השולחן דף: כל תשלום, עם תאריך, ולידו הסכום כולו. "הלוואה היא הלוואה. גם מהילדים."' },
      { id: 'lent_half', need: ['chose:c3_family_needs_help=lend'], w: 2, context: '{name:family} {g.family:פורש|פורשת} על השולחן דף, וחצי מהסכום. "את החצי השני אני {g.family:מבקש|מבקשת} לדחות בשלושה חודשים. כתבתי תאריך."' },
    ],
    choices: [
      { id: 'take', kind: 'other', label: 'לקחת את המעטפה, כי זה חשוב להם', need: ['variant:gave'], effects: [{ in: ['repaid', 'part', 'החזר חלקי מההורים'] }, { trust: ['family', 1] }, { mem: ['family', 'repaid'] }] },
      { id: 'refuse', kind: 'other', label: 'לא לקחת: "זו לא הייתה הלוואה"', need: ['variant:gave'], later: '{name:family} {g.family:יתווכח|תתווכח}. בסוף המעטפה תחזור אליך בדרך אחרת, בסיר.', effects: [{ rel: ['family', 1] }, { mem: ['family', 'gave_freely'] }] },
      { id: 'repay', kind: 'other', label: 'לקבל את ההחזר המלא', need: ['variant:lent'], effects: [{ repay: ['home', 'all', 'החזר ההלוואה מההורים'] }, { trust: ['family', 1] }, { mem: ['family', 'repaid'] }] },
      { id: 'half', kind: 'other', label: 'לקבל חצי, ולוותר על השאר', need: ['variant:lent'], effects: [{ repay: ['home', 'half', 'החזר חלקי מההורים'] }, { writeoff: 'home' }, { rel: ['family', 1] }, { mem: ['family', 'repaid'] }, { mem: ['family', 'gave_freely'] }] },
      { id: 'wait', kind: 'other', label: 'לקבל את החצי, ולרשום את התאריך החדש', need: ['variant:lent_half'], later: 'תאריך שני, בכתב. גם הוא כוונה, לא ערובה.',
        effects: [{ repay: ['home', 'half', 'החזר חלקי מההורים'] }, { trust: ['family', 1] }, { mem: ['family', 'repaid'] }, { follow: { id: 'c3_family_rest', after: [3, 5] } }] },
      { id: 'forgive', kind: 'other', label: 'לקבל את החצי, ולוותר על השני', need: ['variant:lent_half'], later: 'הכסף שנשאר לא יחזור. זו החלטה שלך, לא חובה.',
        effects: [{ repay: ['home', 'half', 'החזר חלקי מההורים'] }, { writeoff: 'home' }, { rel: ['family', 1] }, { mem: ['family', 'repaid'] }, { mem: ['family', 'gave_freely'] }] },
    ], wait: 1, default: 'take' },

  { id: 'c3_family_rest', kind: 'follow-up', tone: 'good', feel: 'trust', title: 'החצי השני', cast: ['family'], rates: { all: 10000 },
    when: { need: ['lent:home>=1'] },
    context: '{name:family} {g.family:מעביר|מעבירה} את החצי השני של ההלוואה.',
    variants: [
      { id: 'ontime', w: 1, context: 'בדיוק בתאריך שנכתב על הדף. "אמרתי שלושה חודשים."' },
      { id: 'late', w: 1, context: 'חודש אחרי התאריך שנכתב על הדף, ועם משפט אחד: "זה לקח יותר ממה שחשבתי. סליחה על החודש."' },
    ],
    choices: [
      { id: 'ok', kind: 'other', label: 'לקבל, ולסגור את הדף', effects: [{ repay: ['home', 'all', 'יתרת ההלוואה מההורים'] }, { trust: ['family', 1] }, { mem: ['family', 'repaid'] }] },
      { id: 'dinner', kind: 'other', label: 'לקבל, ולהישאר לארוחת ערב', effects: [{ repay: ['home', 'all', 'יתרת ההלוואה מההורים'] }, { rel: ['family', 1] }, { mem: ['family', 'repaid'] }] },
    ], wait: 0, default: 'ok' },

  { id: 'c3_parent_thanks', kind: 'follow-up', tone: 'good', feel: 'trust', title: 'קופה ששכחו', cast: ['parentb'],
    context: '{name:parentb} {g.parentb:מתקשר|מתקשרת}, וזה כשלעצמו נדיר. "אחרי הפגישה עם היועצת התחלתי לחפש, ומצאתי קופה ישנה ממקום עבודה של לפני עשרים שנה. שכחתי שהיא קיימת. בלי השאלות שלך לא הייתי {g.parentb:מחפש|מחפשת}."',
    choices: [
      { id: 'own', kind: 'check', label: 'לשאול אם אפשר לעבור ככה גם על שלך', later: 'לשבת יחד גם על הניירת שלך. {name:parentb} {g.parentb:יביא|תביא} את אותה מעטפה עבה.', effects: [{ trust: ['parentb', 1] }, { flag: 'own_papers' }] },
      { id: 'joke', kind: 'other', label: 'להגיד: "הכי משעמם, והכי חשוב השנה"', effects: [{ rel: ['parentb', 1] }] },
    ], wait: 1, default: 'joke' },

  // ---------------------------------------------------------------- the tax letter
  { id: 'c3_refund', kind: 'follow-up', tone: 'good', feel: 'joy', title: 'החזר מס', cast: [], about: ['mentor'], amounts: { meal: 220 },
    context: 'הודעה מהבנק: החזר מס נכנס לחשבון.',
    variants: [
      { id: 'self', need: ['chose:c3_tax_letter=check'], amounts: { back: 1200 }, context: 'כל הסכום שלך: {amt:back}.' },
      { id: 'firm', need: ['chose:c3_tax_letter=firm'], amounts: { back: 900 }, context: 'החברה לקחה את העמלה שלה. נשארו {amt:back}.' },
    ],
    choices: [
      { id: 'aside', kind: 'other', label: 'להעביר את כולו לכרית הביטחון', effects: [{ in: ['extra', 'back', 'החזר מס'] }, { flag: 'refund_saved' }] },
      { id: 'meal', kind: 'money', label: 'רובו בצד, ומהשאר ארוחה עם {name:mentor}', need: ['present:mentor'],
        effects: [{ in: ['extra', 'back', 'החזר מס'] }, { out: ['social', 'meal', 'ארוחה עם {name:mentor}'] }, { rel: ['mentor', 1] }] },
    ], wait: 1, default: 'aside' },

  { id: 'c3_no_refund', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'תשובה מרשות המסים', cast: [], about: ['mentor'],
    context: 'התשובה הגיעה: לפי החישוב, השנה לא מגיע לך החזר. גם לא נדרש ממך דבר.',
    choices: [
      { id: 'file', kind: 'other', label: 'לשמור את הטפסים, לבדיקה של השנה הבאה', effects: [{ flag: 'tax_file' }] },
      { id: 'thanks', kind: 'other', label: 'להגיד ל{name:mentor} תודה על השעה', need: ['present:mentor', 'chose:c3_tax_letter=check'], effects: [{ rel: ['mentor', 1] }] },
      { id: 'again', kind: 'other', label: 'לקבוע תזכורת לבדיקה בשנה הבאה', need: ['chose:c3_tax_letter=check'], later: 'שנה אחרת, עבודה אחרת, חישוב אחר.', effects: [{ flag: 'tax_file' }, { flag: 'tax_reminder' }] },
      { id: 'ask', kind: 'check', label: 'לבקש מהחברה את החישוב, בכתב', need: ['chose:c3_tax_letter=firm'], later: 'מהחישוב רואים מה נבדק ומה לא. בשנה הבאה אפשר יהיה לבדוק את זה לבד.', effects: [{ flag: 'tax_file' }, { flag: 'knows_tax_form' }] },
    ], wait: 1, default: 'file' },

  // ---------------------------------------------------------------- the rival's fund
  { id: 'c3_shortcut_papers', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'ארבע שאלות', cast: ['mentor'], about: ['rival'], amounts: { small: 1000 },
    context: '{name:mentor} {g.mentor:קרא|קראה} את החוזה של הקרן עם עט ביד. "ארבע שאלות. מי מחזיק את הכסף בפועל? איפה כתוב מה קורה כשדירה לא נמכרת? מי בודק את המספרים שהם שולחים? ומי מפקח עליהם, ואיפה אפשר לבדוק את זה? אני לא {g.mentor:אומר|אומרת} לך מה לעשות. אני {g.mentor:אומר|אומרת} שתשובות לא מצאתי."',
    choices: [
      { id: 'ask', kind: 'check', label: 'להעביר את השאלות ל{name:rival}, בכתב', later: 'מי שיש לו תשובות טובות, שולח אותן מהר.',
        effects: [{ mem: ['rival', 'asked_proof'] }, { follow: { id: 'c3_rival_after', after: [4, 7], chanceBp: 7000 } }] },
      { id: 'small', kind: 'money', label: 'להיכנס בכל זאת, עם סכום קטן', later: 'ארבע שאלות בלי תשובה לא נעלמות כשהסכום קטן. אפשר להפסיד את כולו.',
        effects: [{ out: ['risk', 'small', 'כניסה לקרן של {name:rival}'] }, { mem: ['rival', 'joined_fund'] }, { mem: ['mentor', 'ignored_advice'] }, { flag: 'in_fund' }, { flag: 'was_in_fund' }, { follow: { id: 'c3_shortcut_result', after: [3, 6] } }] },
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
      { id: 'close', kind: 'other', label: 'לסגור את זה, ולרשום כמה זה עלה',
        effects: [{ if: BACK, in: ['risk', 'back', 'מה שחזר מהקרן של {name:rival}'] }, { if: LUCK, flag: 'fund_lucky' }, { unflag: 'in_fund' }, { follow: { id: 'c3_rival_after', after: [2, 4] } }] },
      { id: 'mentor', kind: 'check', label: 'לספר ל{name:mentor} הכול, עם המספרים', need: ['present:mentor'], later: '{name:mentor} {g.mentor:יקשיב|תקשיב} עד הסוף. השאלה הראשונה תהיה מה היה חסר לך כדי לשאול קודם.',
        effects: [{ if: BACK, in: ['risk', 'back', 'מה שחזר מהקרן של {name:rival}'] }, { if: LUCK, flag: 'fund_lucky' }, { unflag: 'in_fund' }, { trust: ['mentor', 1] }, { mem: ['mentor', 'came'] }, { follow: { id: 'c3_rival_after', after: [2, 4] } }] },
    ], wait: 1, default: 'close' },

  // WHO the rival is talking to is read from the fund itself: `was_in_fund` (set by every way in, never cleared) and
  // `fund_lucky` (set by the lucky result). The chapter-2 signals group plays no part here.
  { id: 'c3_rival_after', kind: 'follow-up', tone: 'neutral', feel: 'reconciliation', title: 'קול אחר', cast: ['rival'],
    context: '{name:rival} {g.rival:מתקשר|מתקשרת}, והקול אחר. הקרן קרסה, והרכב החדש נמכר. "שמתי שם הכול. גם כסף שלא היה שלי."',
    variants: [
      { id: 'lost', need: ['flag:was_in_fund', '!flag:fund_lucky'], context: '"וגם את הכסף שלך הכנסתי לשם. את זה אני לא {g.rival:יודע|יודעת} איך לתקן."' },
      { id: 'lucky', need: ['flag:was_in_fund', 'flag:fund_lucky'], context: '"הכסף שלך יצא משם בזמן. של רוב מי שהבאתי, לא. את זה אני לא {g.rival:יודע|יודעת} איך לתקן."' },
      { id: 'out', need: ['!flag:was_in_fund'], context: '"מכל מי שהצעתי לו, רק ממך שמעתי שאלות. הייתי {g.rival:צריך|צריכה} לשאול אותן בעצמי."' },
    ],
    choices: [
      { id: 'there', kind: 'time', label: 'לשבת יחד ערב אחד, בלי "אמרתי לך"', effects: [{ time: 1 }, { rel: ['rival', 1] }, { trust: ['rival', 1] }, { mem: ['rival', 'was_there'] }, { mem: ['rival', 'stood_by'] }] },
      { id: 'list', kind: 'check', label: 'לעזור לעשות רשימה: למי, כמה, ומתי', later: 'רשימה לא מחזירה כסף. היא הופכת פחד למספרים.',
        effects: [{ time: 1 }, { trust: ['rival', 1] }, { mem: ['rival', 'stood_by'] }, { flag: 'rival_plan' }] },
      { id: 'cold', kind: 'decline', label: 'לומר שקשה לך לשמוע את זה עכשיו', effects: [{ rel: ['rival', -1] }, { mem: ['rival', 'kept_distance'] }] },
    ], wait: 1, default: 'cold' },
]);
