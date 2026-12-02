// מסלול חיים — the dream thread: five beats across chapters 2 and 3 that come back to the dream the player chose at 18
// (content/openings.js DREAMS) and make its price concrete. DATA ONLY. Four beats have one variant per dream (`dream:<id>`).
// A dream is never scored: no beat says that keeping it is better than changing it, and none pays for either.
//   dream_price       ch.2  the mentor asks for the dream as a number
//   dream_first_step  ch.2  (follow-up, 6–9 months later) where the first year's step stands, by the cushion the player has
//   dream_tradeoff    ch.2  the dream and something that is on the table now do not fit in the same month
//   dream_portugal    ch.3  what a second country gives the dream, and what it takes from it
//   dream_checkin     ch.3  the friend asks whether it is still the same dream
// Only the "home" dream has a napkin (the mentor writes the price of a flat on one); every other variant speaks of "the
// number" — tests/lifesim_story_ch23.test.mjs checks that the word appears nowhere else.
const NOT_HOME_PARENTS = ['!dream:home', '!dream:parents'];
export const DREAM_THREAD = Object.freeze([
  { id: 'dream_price', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'החלום, במספר',
    when: { need: ['chapter>=2', 'rel:mentor>=1', '!flag:mentor_waiting'] }, weight: 3, cast: ['mentor'],
    context: '{name:mentor} {g.mentor:שואל|שואלת}, כמו תמיד בלי הקדמות: "החלום שלך. לא במילים. במספר."',
    variants: [
      { id: 'independence', need: ['dream:independence'], context: 'עצמאות כלכלית, במספר. כלל אצבע נפוץ אומר: הוצאות של שנה, כפול עשרים וחמש. זה לא חוק טבע, זה סדר גודל, ואצלך יוצא ממנו סכום עם שישה אפסים. {name:mentor}: "לא חייבים להגיע לשם. חייבים לדעת כמה זה רחוק."' },
      { id: 'parents', need: ['dream:parents'], context: 'לעזור להורים, במספר: כמה חסר להם בחודש רגיל? לא הייתה לך תשובה. {name:mentor}: "אז הצעד הראשון הוא לא כסף. הוא שיחה, והיא קשה יותר מהעברה בנקאית."' },
      { id: 'home', need: ['dream:home'], context: 'בית ראשון, במספר: דירה למגורים באזור שלך עולה פי כמה מדירת חדר בעיירה רחוקה, בסביבות מיליון וחצי, ובדרך כלל הבנק רוצה לראות בערך רבע מזה ממך. {name:mentor} {g.mentor:כותב|כותבת} את הסכום על מפית, ו{g.mentor:מחלק|מחלקת} אותו במה שנשאר לך בחודש. יוצאות הרבה שנים.' },
      { id: 'family_biz', need: ['dream:family_biz'], context: 'עסק משפחתי, במספר: כמה משפחות הוא צריך לפרנס, וכמה צריך להיכנס בחודש בשביל זה? {name:mentor}: "עסק משפחתי נופל בדרך כלל לא על כסף. הוא נופל על זה שאף אחד לא כתב מי מחליט."' },
      { id: 'global', need: ['dream:global'], context: 'משהו שעובד בכמה מדינות, במספר: רואה חשבון בכל מדינה, חשבון בנק בכל מטבע, וטיסה בכל פעם שמשהו נשבר. {name:mentor}: "לפני שלוש מדינות צריך דבר אחד שעובד במדינה אחת, גם ביום שלא נמצאים שם."' },
      { id: 'balance', need: ['dream:balance'], context: 'איזון, במספר: כמה שעות בשבוע שייכות לך באמת, וכמה כסף צריך כדי שזה יישאר ככה? {name:mentor}: "איזון הוא לא מה שנשאר אחרי העבודה. הוא שורה בתקציב, והיא עולה כסף."' },
    ],
    choices: [
      { id: 'compute', kind: 'time', label: 'לפרק את המספר עם {name:mentor} לצעד של שנה', later: 'עוד שעה אחת. מספר גדול נהיה פחות מפחיד כשמחלקים אותו. הוא לא נהיה קטן יותר.',
        effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'came'] }, { flag: 'dream_number' }, { follow: { id: 'dream_first_step', after: [6, 9] } }] },
      { id: 'own', kind: 'check', label: 'לקחת את השאלה הביתה, ולחשב לבד', effects: [{ flag: 'dream_number' }, { follow: { id: 'dream_first_step', after: [6, 9] } }] },
      { id: 'feel', kind: 'decline', label: 'לומר שחלום לא חייב מספר, לא השנה', later: 'גם זו תשובה. חלום בלי מספר נשאר שלם, ונשאר רחוק.', effects: [{ flag: 'dream_vague' }] },
    ], wait: 1, default: 'feel' },

  // Told by the cushion the player really has (three months of outgo or not). Two dreams have their own words: `home`
  // (the napkin of dream_price) and `parents` (whose first step was a talk, not money).
  { id: 'dream_first_step', kind: 'follow-up', tone: 'neutral', feel: 'pride', title: 'המספר, אחרי חצי שנה', cast: [], about: ['mentor'],
    context: 'עברה יותר מחצי שנה מאז השיחה על החלום במספר.',
    variants: [
      { id: 'ahead', need: [...NOT_HOME_PARENTS, 'cashMonths>=3'], context: 'כרית הביטחון שלך מחזיקה שלושה חודשים, ולמה שמעליה כבר אפשר לקרוא "הצעד הראשון". מול המספר ההוא הוא קטן. הוא גם כבר לא אפס.' },
      { id: 'behind', need: [...NOT_HOME_PARENTS, '!cashMonths>=3'], context: 'השנה הזאת אכלה כמעט כל מה שנכנס, והמספר ההוא לא התקרב. ברור עכשיו לפחות לאן הכסף הלך, וזה יותר ממה שהיה ברור לפני שנה.' },
      { id: 'home_ahead', need: ['dream:home', 'cashMonths>=3'], context: 'כרית הביטחון שלך מחזיקה שלושה חודשים, ולמה שמעליה כבר אפשר לקרוא "הצעד הראשון". מול המספר שעל המפית הוא קטן. הוא גם כבר לא אפס.' },
      { id: 'home_behind', need: ['dream:home', '!cashMonths>=3'], context: 'השנה הזאת אכלה כמעט כל מה שנכנס, והמספר שעל המפית לא התקרב. ברור עכשיו לפחות לאן הכסף הלך, וזה יותר ממה שהיה ברור לפני שנה.' },
      { id: 'parents_ahead', need: ['dream:parents', 'cashMonths>=3'], context: 'כרית הביטחון שלך מחזיקה שלושה חודשים. את השאלה "כמה חסר להם בחודש רגיל" עוד צריך לשאול בקול, ועכשיו יש לך על מה לעמוד כשהתשובה תגיע.' },
      { id: 'parents_behind', need: ['dream:parents', '!cashMonths>=3'], context: 'השנה הזאת אכלה כמעט כל מה שנכנס. השיחה עם ההורים, זו שקשה יותר מהעברה בנקאית, לא עולה כסף. היא עדיין מחכה.' },
    ],
    choices: [
      { id: 'steady', kind: 'other', label: 'להמשיך באותו קצב', effects: [{ flag: 'dream_steady' }] },
      { id: 'resize', kind: 'other', label: 'להקטין את הצעד למשהו שאפשר לעמוד בו', later: 'צעד קטן שקורה שווה יותר מצעד גדול שנשאר על הנייר.', effects: [{ flag: 'dream_resized' }] },
      { id: 'tell', kind: 'time', label: 'לספר ל{name:mentor} איפה זה עומד', need: ['present:mentor'], later: 'בלי לייפות. שעה אחת.', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'came'] }] },
    ], wait: 1, default: 'steady' },

  // Each dream has its OWN pair: something good that is on the table this month, and the step that belongs to the dream.
  // The choices are named for what they are (no label says which one "brings the dream closer"), staying at home costs no
  // energy, and an unanswered card takes the choice that spends nothing.
  { id: 'dream_tradeoff', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'שניהם לא נכנסים באותו חודש',
    when: { need: ['chapter>=2', 'cash>=3000'] }, weight: 2, cast: [], about: ['family'],
    context: 'שני דברים טובים, וחודש אחד.',
    variants: [
      { id: 'independence', need: ['dream:independence'], amounts: { cost: 600, half: 300 }, context: 'ההופעה שכל החבורה מחכה לה שנה, {amt:cost} לכרטיס, נופלת בדיוק על החודש שבו תכננת להשאיר את אותו סכום בצד, בפעם השישית ברצף.' },
      { id: 'parents', need: ['dream:parents'], amounts: { cost: 900, half: 450 }, context: 'סוף שבוע בצפון עם החבורה, {amt:cost}, נופל על הימים שבהם ההורים עוברים דירה. איש שם לא יבקש ממך לבוא לסחוב ארגזים. אמרת פעם שהחלום שלך הוא שלא יחסר להם.' },
      { id: 'home', need: ['dream:home'], amounts: { cost: 1200, half: 600 }, context: 'ספה אמיתית לחדר, יד שנייה במצב מצוין, {amt:cost}. המוכרת מחזיקה אותה עד הערב. זה בדיוק מה שנשאר לך בצד החודש, לכיוון הדירה שתהיה שלך.' },
      { id: 'family_biz', need: ['dream:family_biz'], amounts: { gig: 500, halfgig: 250 }, context: 'משמרת כפולה ביום שישי, {amt:gig} תוספת, נופלת על יריד של עסקים קטנים ש{name:family} {g.family:הציע|הציעה} ללכת אליו יחד: "רק להסתכל איך אחרים עושים את זה."' },
      { id: 'global', need: ['dream:global'], amounts: { cost: 800, half: 400 }, context: 'שלושה ימים של פסטיבל במדבר עם החבורה, {amt:cost}, נופלים על קורס מרוכז באנגלית עסקית, חינם דרך העירייה, שלא ייפתח שוב השנה. אמרת פעם שהחלום שלך עובר דרך כמה מדינות.' },
      { id: 'balance', need: ['dream:balance'], amounts: { gig: 900, halfgig: 450 }, context: 'פרויקט צד שמשלם {amt:gig} על ארבעה ימי עבודה נופל על סוף שבוע שלם בבית, עם האנשים שלך, בלי שום תוכנית. החלום שלך, אם זוכרים, היה שיהיה גם זמן.' },
    ],
    choices: [
      { id: 'deposit', kind: 'other', label: 'להשאיר בצד כרגיל, ולוותר על ההופעה', need: ['variant:independence'], later: 'הכסף נשאר בחשבון. החבורה תשלח סרטונים.', effects: [{ flag: 'dream_chosen' }] },
      { id: 'show', kind: 'money', label: 'ללכת להופעה', need: ['variant:independence'], later: 'חודש אחד בלי להשאיר בצד. הרצף נשבר, לא התוכנית.', effects: [{ out: ['leisure', 'cost', 'כרטיס להופעה'] }, { energy: 2 }, { flag: 'dream_waited' }] },
      { id: 'boxes', kind: 'other', label: 'לבוא לסחוב ארגזים', need: ['variant:parents'], later: 'יומיים של מדרגות. אף אחד לא ביקש, וכולם ישימו לב.', effects: [{ energy: -1 }, { flag: 'dream_chosen' }] },
      { id: 'north', kind: 'money', label: 'לנסוע לצפון עם החבורה', need: ['variant:parents'], later: 'הם יסתדרו גם בלעדיך. ככה הם אמרו.', effects: [{ out: ['leisure', 'cost', 'סוף שבוע בצפון'] }, { energy: 2 }, { flag: 'dream_waited' }] },
      { id: 'fund', kind: 'other', label: 'להשאיר את הכסף לדירה', need: ['variant:home'], later: 'הספה תימכר עד הערב. תהיה אחרת.', effects: [{ flag: 'dream_chosen' }] },
      { id: 'sofa', kind: 'money', label: 'לקנות את הספה', need: ['variant:home'], later: 'גם בית שעוד לא שלך הוא בית שגרים בו עכשיו.', effects: [{ out: ['home', 'cost', 'ספה יד שנייה'] }, { energy: 1 }, { flag: 'dream_waited' }] },
      { id: 'fair', kind: 'other', label: 'ללכת ליריד עם {name:family}', need: ['variant:family_biz'], later: 'יום של דוכנים ושל שאלות. בלי התחייבות לכלום.', effects: [{ flag: 'dream_chosen' }] },
      { id: 'shift', kind: 'other', label: 'לקחת את המשמרת הכפולה', need: ['variant:family_biz'], later: 'יריד כזה יש פעם בשנה. משמרת כפולה יש כל חודש.', effects: [{ in: ['extra', 'gig', 'משמרת כפולה'] }, { energy: -1 }, { flag: 'dream_waited' }] },
      { id: 'course', kind: 'other', label: 'להירשם לקורס', need: ['variant:global'], later: 'שלושה ימים בכיתה, בזמן שכולם במדבר.', effects: [{ energy: -1 }, { flag: 'dream_chosen' }] },
      { id: 'festival', kind: 'money', label: 'לנסוע לפסטיבל', need: ['variant:global'], later: 'אנגלית אפשר ללמוד גם בשנה הבאה. אם הקורס ייפתח.', effects: [{ out: ['leisure', 'cost', 'פסטיבל במדבר'] }, { energy: 2 }, { flag: 'dream_waited' }] },
      { id: 'rest', kind: 'other', label: 'סוף שבוע בבית, בלי תוכנית', need: ['variant:balance'], later: 'בלי התוספת. עם האנשים.', effects: [{ energy: 2 }, { flag: 'dream_chosen' }] },
      { id: 'gig', kind: 'other', label: 'לקחת את פרויקט הצד', need: ['variant:balance'], later: 'ארבעה ימים שלא חוזרים, וסכום שכן נשאר.', effects: [{ in: ['side', 'gig', 'פרויקט צד'] }, { energy: -1 }, { flag: 'dream_waited' }] },
      { id: 'split', kind: 'other', label: 'קצת משניהם', later: 'חצי לכאן, חצי לשם. לפעמים זה הכי טוב, ולפעמים זה לא זה ולא זה.',
        effects: [{ if: ['variant:independence,parents,global'], out: ['leisure', 'half', 'חצי מהתוכנית עם החבורה'] }, { if: ['variant:home'], out: ['home', 'half', 'ספה פשוטה יותר'] },
          { if: ['variant:family_biz'], in: ['extra', 'halfgig', 'חצי משמרת'] }, { if: ['variant:balance'], in: ['side', 'halfgig', 'חצי פרויקט צד'] }, { energy: 1 }, { flag: 'dream_split' }] },
    ], wait: 1, default: 'deposit' },

  { id: 'dream_portugal', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מפה חדשה, חלום ישן',
    when: { need: ['chapter>=3'] }, weight: 3, cast: [], about: ['family'],
    context: 'מפה חדשה על המסך: פורטוגל.',
    variants: [
      { id: 'independence', need: ['dream:independence'], context: 'דירה קטנה בפורטו שמושכרת דרך סוכן נשמעת כמו צעד ענק לעצמאות: הכנסה שלא תלויה בשעות שלך. היא גם דמי ניהול, חודשים ריקים, ושער אירו שזז. הכנסה "פסיבית" מתגלה כעבודה שמישהו אחר עושה, בתשלום.' },
      { id: 'parents', need: ['dream:parents'], context: 'אם דירה בחו"ל תכסה יום אחד חלק מההוצאות של ההורים, זה ייראה כמו החלום עצמו. עד אז היא התחייבות חודשית שלך, במטבע אחר, שעלולה לדרוש כסף בדיוק בחודש שבו הם יצטרכו אותך.' },
      { id: 'home', need: ['dream:home'], context: 'במחיר של הון עצמי לדירה כאן אפשר לקנות שם דירה שלמה, קטנה. זה מפתה. זה גם אומר שהכסף שנועד לבית שלך יושב בבית של מישהו אחר, במדינה אחרת.' },
      { id: 'family_biz', need: ['dream:family_biz'], context: 'עסק שהמשפחה בונה יחד צריך מישהו שנמצא. נכס מעבר לים צריך מישהו שטס. קשה להיות שניהם באותה שנה.' },
      { id: 'global', need: ['dream:global'], context: 'הנה זה: מדינה שנייה, מטבע שני, סוכן מקומי. ככה נראה היום הראשון של "משהו בינלאומי": לא משרד עם דגלים. הודעה בשתיים בלילה על דוד שהתקלקל בליסבון.' },
      { id: 'balance', need: ['dream:balance'], context: 'נכס בחו"ל נשמע כמו הכנסה בלי שעות. בפועל הוא מוסיף אזור זמן, סוכן, ועוד תיבת דואר שצריך לפתוח. השאלה היא אם הוא קונה לך זמן או לוקח ממנו.' },
    ],
    choices: [
      { id: 'write', kind: 'check', label: 'לכתוב מה זה נותן לחלום, ומה לוקח ממנו', later: 'שלוש שורות, לעצמך.', effects: [{ flag: 'dream_abroad_clear' }] },
      { id: 'talk', kind: 'time', label: 'לדבר על זה עם {name:family}', need: ['present:family'], later: '{name:family} {g.family:מכיר|מכירה} את החלום שלך מגיל שמונה־עשרה.',
        effects: [{ time: 1 }, { rel: ['family', 1] }, { mem: ['family', 'asked_advice'] }, { flag: 'dream_abroad_clear' }] },
      { id: 'go', kind: 'other', label: 'להמשיך, ולתת לחלום להתעדכן בדרך', effects: [{ flag: 'dream_adapts' }] },
    ], wait: 1, default: 'go' },

  { id: 'dream_checkin', kind: 'story', base: true, tone: 'good', feel: 'trust', title: 'זה עדיין זה?',
    when: { need: ['chapter>=3', 'month>=30', 'rel:friend>=2'] }, weight: 2, cast: ['friend'],
    context: '{name:friend}, מאוחר בלילה, אחרי שכולם הלכו:',
    variants: [
      { id: 'independence', need: ['dream:independence'], context: '"בגיל שמונה־עשרה אמרת לי: שההכנסות יכסו את החיים, גם בלי משכורת. זה עדיין זה?"' },
      { id: 'parents', need: ['dream:parents'], context: '"בגיל שמונה־עשרה אמרת לי: שלהורים לא יחסר, ושלא ידאגו לכסף. זה עדיין זה?"' },
      { id: 'home', need: ['dream:home'], context: '"בגיל שמונה־עשרה אמרת לי: מפתח לדירה שהיא שלך. זה עדיין זה?"' },
      { id: 'family_biz', need: ['dream:family_biz'], context: '"בגיל שמונה־עשרה אמרת לי: עסק שהמשפחה בונה יחד. זה עדיין זה?"' },
      { id: 'global', need: ['dream:global'], context: '"בגיל שמונה־עשרה אמרת לי: לבנות משהו שעובד בכמה מדינות. זה עדיין זה?"' },
      { id: 'balance', need: ['dream:balance'], context: '"בגיל שמונה־עשרה אמרת לי: מספיק כסף, ומספיק זמן לאנשים שחשובים לך. זה עדיין זה?"' },
    ],
    choices: [
      { id: 'yes', kind: 'other', label: 'כן. ועכשיו ידוע לך גם כמה זה עולה', effects: [{ trust: ['friend', 1] }, { flag: 'dream_kept' }] },
      { id: 'changed', kind: 'other', label: 'הוא השתנה, ולספר במה', later: 'חלום שמשתנה הוא לא חלום שנכשל.', effects: [{ rel: ['friend', 1] }, { flag: 'dream_changed' }] },
      { id: 'unsure', kind: 'time', label: 'עוד לא ברור לך. לחשוב על זה יחד', effects: [{ time: 1 }, { rel: ['friend', 1] }, { trust: ['friend', 1] }, { flag: 'dream_open' }] },
    ], wait: 1, default: 'yes' },
]);
