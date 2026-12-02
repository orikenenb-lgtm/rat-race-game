// מסלול חיים — the dream thread: five beats across chapters 2 and 3 that come back to the dream the player chose at 18
// (content/openings.js DREAMS) and make its price concrete. DATA ONLY. Every beat has one variant per dream (`dream:<id>`).
// A dream is never scored: no beat says that keeping it is better than changing it, and none pays for either.
//   dream_price       ch.2  the mentor asks for the dream as a number
//   dream_first_step  ch.2  (follow-up, 6–9 months later) where the first year's step stands, by the cushion the player has
//   dream_tradeoff    ch.2  the dream and something that is on the table now do not fit in the same month
//   dream_portugal    ch.3  what a second country gives the dream, and what it takes from it
//   dream_checkin     ch.3  the friend asks whether it is still the same dream
export const DREAM_THREAD = Object.freeze([
  { id: 'dream_price', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'החלום, במספר',
    when: { need: ['chapter>=2', 'rel:mentor>=1', '!flag:mentor_waiting'] }, weight: 3, cast: ['mentor'],
    context: '{name:mentor} {g.mentor:שואל|שואלת}, כמו תמיד בלי הקדמות: "החלום שלך. לא במילים. במספר."',
    variants: [
      { id: 'independence', need: ['dream:independence'], context: 'עצמאות כלכלית, במספר. כלל אצבע נפוץ אומר: הוצאות של שנה, כפול עשרים וחמש. זה לא חוק טבע, זה סדר גודל, ואצלך יוצא ממנו סכום עם שישה אפסים. {name:mentor}: "לא חייבים להגיע לשם. חייבים לדעת כמה זה רחוק."' },
      { id: 'parents', need: ['dream:parents'], context: 'לעזור להורים, במספר: כמה חסר להם בחודש רגיל? לא הייתה לך תשובה. {name:mentor}: "אז הצעד הראשון הוא לא כסף. הוא שיחה, והיא קשה יותר מהעברה בנקאית."' },
      { id: 'home', need: ['dream:home'], context: 'בית ראשון, במספר: דירה קטנה באזור שלך עולה בסביבות מיליון וחצי, והבנק ירצה לראות לפחות רבע מזה ממך. {name:mentor} {g.mentor:כותב|כותבת} את הסכום על מפית, ו{g.mentor:מחלק|מחלקת} אותו במה שנשאר לך בחודש. יוצאות הרבה שנים.' },
      { id: 'family_biz', need: ['dream:family_biz'], context: 'עסק משפחתי, במספר: כמה משפחות הוא צריך לפרנס, וכמה צריך להיכנס בחודש בשביל זה? {name:mentor}: "עסק משפחתי נופל בדרך כלל לא על כסף. הוא נופל על זה שאף אחד לא כתב מי מחליט."' },
      { id: 'global', need: ['dream:global'], context: 'משהו שעובד בכמה מדינות, במספר: רואה חשבון בכל מדינה, חשבון בנק בכל מטבע, וטיסה בכל פעם שמשהו נשבר. {name:mentor}: "לפני שלוש מדינות צריך דבר אחד שעובד במדינה אחת, גם ביום שלא נמצאים שם."' },
      { id: 'balance', need: ['dream:balance'], context: 'איזון, במספר: כמה שעות בשבוע שייכות לך באמת, וכמה כסף צריך כדי שזה יישאר ככה? {name:mentor}: "איזון הוא לא מה שנשאר אחרי העבודה. הוא שורה בתקציב, והיא עולה כסף."' },
    ],
    choices: [
      { id: 'compute', kind: 'time', label: 'לשבת עם {name:mentor} עוד שעה, ולפרק את המספר לצעד ראשון של שנה אחת (בלוק זמן)', later: 'מספר גדול נהיה פחות מפחיד כשמחלקים אותו. הוא לא נהיה קטן יותר.',
        effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'came'] }, { flag: 'dream_number' }, { follow: { id: 'dream_first_step', after: [6, 9] } }] },
      { id: 'own', kind: 'check', label: 'לקחת את המפית הביתה, ולעשות את החשבון לבד', effects: [{ flag: 'dream_number' }, { follow: { id: 'dream_first_step', after: [6, 9] } }] },
      { id: 'feel', kind: 'decline', label: 'לומר שחלום לא חייב מספר, לפחות לא השנה', later: 'גם זו תשובה. חלום בלי מספר נשאר שלם, ונשאר רחוק.', effects: [{ flag: 'dream_vague' }] },
    ], wait: 1, default: 'feel' },

  { id: 'dream_first_step', kind: 'follow-up', tone: 'neutral', feel: 'pride', title: 'המפית, אחרי חצי שנה', cast: [], about: ['mentor'],
    context: 'עברה יותר מחצי שנה מאז המפית עם המספר.',
    variants: [
      { id: 'ahead', need: ['cashMonths>=3'], context: 'כרית הביטחון שלך מחזיקה שלושה חודשים, ולמה שמעליה כבר אפשר לקרוא "הצעד הראשון". מול המספר שעל המפית הוא קטן. הוא גם כבר לא אפס.' },
      { id: 'behind', need: ['!cashMonths>=3'], context: 'השנה הזאת אכלה כמעט כל מה שנכנס, והמספר שעל המפית לא התקרב. ברור עכשיו לפחות לאן הכסף הלך, וזה יותר ממה שהיה ברור לפני שנה.' },
    ],
    choices: [
      { id: 'steady', kind: 'other', label: 'להמשיך באותו קצב', effects: [{ flag: 'dream_steady' }] },
      { id: 'resize', kind: 'other', label: 'להקטין את הצעד השנתי למשהו שבאמת אפשר לעמוד בו', later: 'צעד קטן שקורה שווה יותר מצעד גדול שכתוב על מפית.', effects: [{ flag: 'dream_resized' }] },
      { id: 'tell', kind: 'time', label: 'לספר ל{name:mentor} איפה זה עומד, בלי לייפות (בלוק זמן)', need: ['present:mentor'], effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'came'] }] },
    ], wait: 1, default: 'steady' },

  { id: 'dream_tradeoff', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'שניהם לא נכנסים באותו חודש',
    when: { need: ['chapter>=2', 'cash>=3000'] }, weight: 2, cast: [], about: ['family'], amounts: { cost: 1500, half: 600, gig: 900, halfgig: 450 },
    context: 'שתי הזמנות לאותו סוף שבוע ארוך.',
    variants: [
      { id: 'independence', need: ['dream:independence'], context: 'האחת: ארבעה ימים באילת עם כל החבורה, {amt:cost}. השנייה היא שלך: זה בדיוק הסכום שתכננת להשאיר בצד החודש, לכיוון העצמאות שלך.' },
      { id: 'parents', need: ['dream:parents'], context: 'האחת: ארבעה ימים באילת עם כל החבורה, {amt:cost}. השנייה: ההורים עוברים דירה באותם ימים, ואיש שם לא יבקש ממך לבוא לסחוב ארגזים. אמרת פעם שהחלום שלך הוא שלא יחסר להם.' },
      { id: 'home', need: ['dream:home'], context: 'האחת: ארבעה ימים באילת עם כל החבורה, {amt:cost}. השנייה היא שלך: זה בדיוק מה שנשאר לך בצד החודש, לכיוון הדירה.' },
      { id: 'family_biz', need: ['dream:family_biz'], context: 'האחת: ארבעה ימים באילת עם כל החבורה, {amt:cost}. השנייה: יריד של עסקים קטנים, ש{name:family} {g.family:הציע|הציעה} ללכת אליו יחד: "רק להסתכל איך אחרים עושים את זה."' },
      { id: 'global', need: ['dream:global'], context: 'האחת: ארבעה ימים באילת עם כל החבורה, {amt:cost}. השנייה: קורס מרוכז באנגלית עסקית, במימון מקום העבודה, שההרשמה אליו נסגרת השבוע. אמרת פעם שהחלום שלך עובר דרך כמה מדינות.' },
      { id: 'balance', need: ['dream:balance'], context: 'האחת: פרויקט צד שמשלם {amt:gig} על ארבעה ימי עבודה. השנייה: סוף שבוע שלם בבית, עם האנשים שלך, בלי שום תוכנית. החלום שלך, אם זוכרים, היה שיהיה גם זמן.' },
    ],
    choices: [
      { id: 'dream', kind: 'other', label: 'ללכת על ההזמנה השנייה: זו שמקרבת את החלום', later: 'אף אחד לא מבטיח שהצעד הזה הוא שיקבע. הוא רק בכיוון.',
        effects: [{ if: ['!variant:balance'], energy: -1 }, { if: ['variant:balance'], energy: 2 }, { flag: 'dream_chosen' }] },
      { id: 'now', kind: 'other', label: 'ללכת על ההזמנה הראשונה', later: 'החלום לא בורח בגלל חודש אחד. הוא כן זז, בחודש.',
        effects: [{ if: ['!variant:balance'], out: ['leisure', 'cost', 'ארבעה ימים באילת'] }, { if: ['!variant:balance'], energy: 2 }, { if: ['variant:balance'], in: ['side', 'gig', 'פרויקט צד'] }, { if: ['variant:balance'], energy: -1 }, { flag: 'dream_waited' }] },
      { id: 'split', kind: 'other', label: 'לחלק את הימים: חצי לכאן, חצי לשם', later: 'קצת משניהם. לפעמים זה הכי טוב, ולפעמים זה לא זה ולא זה.',
        effects: [{ if: ['!variant:balance'], out: ['leisure', 'half', 'יומיים באילת'] }, { if: ['variant:balance'], in: ['side', 'halfgig', 'חצי פרויקט צד'] }, { energy: 1 }, { flag: 'dream_split' }] },
    ], wait: 1, default: 'dream' },

  { id: 'dream_portugal', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מפה חדשה, חלום ישן',
    when: { need: ['chapter>=3'] }, weight: 3, cast: [], about: ['family'],
    context: 'פרק חדש, ומפה חדשה: פורטוגל.',
    variants: [
      { id: 'independence', need: ['dream:independence'], context: 'דירה קטנה בפורטו שמושכרת דרך סוכן נשמעת כמו צעד ענק לעצמאות: הכנסה שלא תלויה בשעות שלך. היא גם דמי ניהול, חודשים ריקים, ושער אירו שזז. הכנסה "פסיבית" מתגלה כעבודה שמישהו אחר עושה, בתשלום.' },
      { id: 'parents', need: ['dream:parents'], context: 'אם דירה בחו"ל תכסה יום אחד חלק מההוצאות של ההורים, זה ייראה כמו החלום עצמו. עד אז היא התחייבות חודשית שלך, במטבע אחר, שעלולה לדרוש כסף בדיוק בחודש שבו הם יצטרכו אותך.' },
      { id: 'home', need: ['dream:home'], context: 'במחיר של הון עצמי לדירה כאן אפשר לקנות שם דירה שלמה, קטנה. זה מפתה. זה גם אומר שהכסף שנועד לבית שלך יושב בבית של מישהו אחר, במדינה אחרת.' },
      { id: 'family_biz', need: ['dream:family_biz'], context: 'עסק שהמשפחה בונה יחד צריך מישהו שנמצא. נכס מעבר לים צריך מישהו שטס. קשה להיות שניהם באותה שנה.' },
      { id: 'global', need: ['dream:global'], context: 'הנה זה: מדינה שנייה, מטבע שני, סוכן מקומי. ככה נראה היום הראשון של "משהו בינלאומי": לא משרד עם דגלים. הודעה בשתיים בלילה על דוד שהתקלקל בליסבון.' },
      { id: 'balance', need: ['dream:balance'], context: 'נכס בחו"ל נשמע כמו הכנסה בלי שעות. בפועל הוא מוסיף אזור זמן, סוכן, ועוד תיבת דואר שצריך לפתוח. השאלה היא אם הוא קונה לך זמן או לוקח ממנו.' },
    ],
    choices: [
      { id: 'write', kind: 'check', label: 'לכתוב לעצמך, בשלוש שורות, מה נכס כזה אמור לתת לחלום ומה הוא לוקח ממנו', effects: [{ flag: 'dream_abroad_clear' }] },
      { id: 'talk', kind: 'time', label: 'לדבר על זה עם {name:family}, {g.family:שמכיר|שמכירה} את החלום שלך מגיל שמונה־עשרה (בלוק זמן)', need: ['present:family'],
        effects: [{ time: 1 }, { rel: ['family', 1] }, { mem: ['family', 'asked_advice'] }, { flag: 'dream_abroad_clear' }] },
      { id: 'go', kind: 'other', label: 'להמשיך קדימה, ולתת לחלום להתעדכן תוך כדי', effects: [{ flag: 'dream_adapts' }] },
    ], wait: 1, default: 'go' },

  { id: 'dream_checkin', kind: 'story', base: true, tone: 'good', feel: 'trust', title: 'זה עדיין זה?',
    when: { need: ['chapter>=3', 'month>=30', 'rel:friend>=2'] }, weight: 2, cast: ['friend'],
    context: '{name:friend}, מאוחר בלילה, אחרי שכולם הלכו: "בגיל שמונה־עשרה סיפרת לי מה החלום שלך. זה עדיין זה?"',
    variants: [
      { id: 'independence', need: ['dream:independence'], context: '"אמרת: שההכנסות יכסו את החיים, גם בלי משכורת."' },
      { id: 'parents', need: ['dream:parents'], context: '"אמרת: שלהורים לא יחסר, ושלא ידאגו לכסף."' },
      { id: 'home', need: ['dream:home'], context: '"אמרת: מפתח לדירה שהיא שלך."' },
      { id: 'family_biz', need: ['dream:family_biz'], context: '"אמרת: עסק שהמשפחה בונה יחד."' },
      { id: 'global', need: ['dream:global'], context: '"אמרת: לבנות משהו שעובד בכמה מדינות."' },
      { id: 'balance', need: ['dream:balance'], context: '"אמרת: מספיק כסף, ומספיק זמן לאנשים שחשובים לך."' },
    ],
    choices: [
      { id: 'yes', kind: 'other', label: 'כן. ועכשיו ידוע לך גם כמה זה עולה', effects: [{ trust: ['friend', 1] }, { flag: 'dream_kept' }] },
      { id: 'changed', kind: 'other', label: 'הוא השתנה, ולספר במה', later: 'חלום שמשתנה הוא לא חלום שנכשל.', effects: [{ rel: ['friend', 1] }, { flag: 'dream_changed' }] },
      { id: 'unsure', kind: 'time', label: 'לא ברור לך, ולבקש לחשוב על זה יחד, בקול (בלוק זמן)', effects: [{ time: 1 }, { rel: ['friend', 1] }, { trust: ['friend', 1] }, { flag: 'dream_open' }] },
    ], wait: 1, default: 'yes' },
]);
