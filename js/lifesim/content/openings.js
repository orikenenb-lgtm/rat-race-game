// מסלול חיים — opening content (brief §7, §14, §20). DATA ONLY: no logic, no imports besides money's ₪ helper.
// All numbers are GAME ASSUMPTIONS (synthetic, internally consistent; not real statistics) — docs/life-sim/03-ECONOMY.md §2.
// Amounts are whole ₪ here; js/lifesim/opening.js converts to agorot.
//
// Every text here reaches a screen as it is (no token is resolved): it is written without a second-person masculine form.
// A background (רקע) says what the family can give and what it asks for — never who the person is. `expBonus` and
// `skillFloor` on two poor templates are read ONLY for a life on rules ≤ 2 (the golden record of those rules); since rules 3
// the opening gives every background the same draw of experience and skills (opening.js, 03-ECONOMY §16).
// A background (רקע) says what the family can give and what it asks for — never who the person is. Personality, dream,
// education and skills are rolled from their own streams with tables that do NOT depend on the background (see PERSONA below
// and the independence test in tests/lifesim_core.test.mjs).

export const BACKGROUNDS = Object.freeze([
  { id: 'rich', name: 'בית מבוסס', w: 2 },
  { id: 'middle', name: 'בית ממעמד הביניים', w: 5 },
  { id: 'poor', name: 'בית שמתקשה כלכלית', w: 3 },
]);

// housing.kind: 'family' (lives in the family home; `cost` = monthly contribution to the home) · 'rent' (a rented room; cost = rent)
// support: money the family sends each month. condition: null | 'active' (paid only in a month the person works — a later
//          schema adds "or studies") ; months: null = open-ended, n = stops after n months.
// obligation: money the person sends home / pays for the family each month.
// debt: an opening loan {label, principal:[lo,hi], months, spreadBp} or null. guarantor: the family can co-sign a bank loan.
// connections: ids from CONNECTIONS the template always brings (others are rolled).
export const TEMPLATES = Object.freeze([
  // ---- rich
  { id: 'r1', bg: 'rich', name: 'קרן עם תנאים', line: 'יש כסף בצד וחדר בבית, אבל דמי הכיס מגיעים רק בחודש שיש בו עבודה או לימודים.',
    cash: [60000, 120000, 5000], housing: [{ kind: 'family', cost: [0, 0, 100], w: 1 }],
    support: { amount: [2500, 3500, 100], months: null, condition: 'active' }, obligation: null, debt: null, guarantor: true,
    connections: ['family_lawyer'], pressure: 'ציפייה: תואר או תפקיד "מכובד".' },
  { id: 'r2', bg: 'rich', name: 'העסק המשפחתי מחכה', line: 'מקום עבודה בעסק של המשפחה שמור לך — בשכר נמוך מהשוק ועם ציפיות גבוהות.',
    cash: [25000, 50000, 1000], housing: [{ kind: 'family', cost: [0, 0, 100], w: 1 }],
    support: null, obligation: null, debt: null, guarantor: true, familyFirm: true,
    connections: ['family_firm'], pressure: 'מי שמסרב לעסק מוותר גם על הערבות של המשפחה.' },
  { id: 'r3', bg: 'rich', name: 'עושר על הנייר', line: 'הבית גדול והשם מוכר, אבל המזומן בבית מועט. קשרים יש, כסף נזיל כמעט שאין.',
    cash: [8000, 20000, 500], housing: [{ kind: 'family', cost: [0, 0, 100], w: 3 }, { kind: 'family', cost: [400, 800, 100], w: 1 }],
    support: null, obligation: null, debt: null, guarantor: true,
    connections: ['family_lawyer', 'club'], pressure: 'שומרים על מראית עין: קשה לבקש עזרה.' },
  // ---- middle
  { id: 'm1', bg: 'middle', name: 'בית יציב, כיס קטן', line: 'גרים בבית, משתתפים קצת בהוצאות, ויש מעט חסכונות מעבודות קיץ.',
    cash: [6000, 15000, 500], housing: [{ kind: 'family', cost: [600, 1000, 100], w: 1 }],
    support: null, obligation: null, debt: null, guarantor: true, connections: [], pressure: null },
  { id: 'm2', bg: 'middle', name: 'עצמאות מוקדמת', line: 'עברת לחדר בדירת שותפים. המשפחה עוזרת קצת בשנה הראשונה, ואז זה עליך.',
    cash: [10000, 22000, 500], housing: [{ kind: 'rent', cost: [2200, 2900, 100], w: 1 }],
    support: { amount: [500, 1000, 100], months: 12, condition: null }, obligation: null, debt: null, guarantor: false, connections: [], pressure: null },
  { id: 'm3', bg: 'middle', name: 'מענק וקטנוע', line: 'מענק חד־פעמי בחשבון, קטנוע שנקנה בהלוואה, וחדר בבית המשפחה.',
    cash: [15000, 28000, 500], housing: [{ kind: 'family', cost: [700, 900, 100], w: 1 }],
    support: null, obligation: null, debt: { label: 'הלוואה לקטנוע', principal: [6000, 10000, 500], months: 24, spreadBp: 350 }, guarantor: true, connections: [], pressure: null },
  // ---- poor
  { id: 'p1', bg: 'poor', name: 'משכורת שנייה בבית', line: 'בבית סומכים על כל מי שמרוויח: חלק מכל משכורת שלך הולך כל חודש הביתה.',
    cash: [500, 3000, 100], housing: [{ kind: 'family', cost: [0, 300, 100], w: 1 }],
    support: null, obligation: { amount: [800, 1500, 100], label: 'עזרה בבית' }, debt: null, guarantor: false,
    expBonus: [12, 30], connections: ['ex_boss'], pressure: 'הבית סומך עליך: קשה לצמצם את העזרה.' },
  { id: 'p2', bg: 'poor', name: 'לבד בעיר', line: 'חדר זול שהשגת דרך מכר מהקהילה, בלי גב כלכלי — וגם בלי התחייבויות לאיש.',
    cash: [1500, 5000, 100], housing: [{ kind: 'rent', cost: [1800, 2400, 100], w: 1 }],
    support: null, obligation: null, debt: null, guarantor: false, expBonus: [6, 18], connections: ['community'], pressure: null },
  { id: 'p3', bg: 'poor', name: 'חוב של המשפחה', line: 'חתמת עם המשפחה על הלוואה ישנה, והיא משולמת גם מהכיס שלך. גם הבית צריך עזרה כל חודש.',
    cash: [1000, 4000, 100], housing: [{ kind: 'family', cost: [0, 300, 100], w: 1 }],
    support: null, obligation: { amount: [500, 900, 100], label: 'עזרה בבית' },
    debt: { label: 'הלוואה משפחתית (חתימה משותפת)', principal: [8000, 15000, 500], months: 36, spreadBp: 500 }, guarantor: false,
    skillFloor: { practical: 2 }, connections: ['community'], pressure: null },
]);

// ---- rolled independently of the background -------------------------------------------------------------------------
export const EDUCATION = Object.freeze([
  { id: 'none12', name: '12 שנות לימוד בלי בגרות מלאה', w: 3 },
  { id: 'bagrut', name: 'בגרות מלאה', w: 5 },
  { id: 'tech', name: 'בגרות ותעודת מקצוע טכנולוגית', w: 2 },
]);
export const SKILLS = Object.freeze(['practical', 'people', 'digital']);   // each 0–3, one draw each
export const SKILL_NAMES = Object.freeze({ practical: 'ידיים טובות', people: 'יחסי אנוש', digital: 'מחשבים' });
export const EXPERIENCE_MONTHS = Object.freeze([0, 18]);   // months of work before 18 (summer jobs…), + a template's expBonus
export const CONNECTIONS = Object.freeze([
  { id: 'family_lawyer', name: 'משרד עורכי הדין של המשפחה', rolled: false },
  { id: 'family_firm', name: 'העסק המשפחתי', rolled: false },
  { id: 'club', name: 'חברים מהמועדון', rolled: false },
  { id: 'ex_boss', name: 'עסק בשכונה שמכיר את המשפחה', rolled: false },
  { id: 'community', name: 'מכר מהקהילה', rolled: false },
  { id: 'teacher', name: 'אמון של מורה מהתיכון', rolled: true, w: 3 },
  { id: 'friend_biz', name: 'ראש עסקי בחבורה', rolled: true, w: 3 },
  { id: 'cousin_trade', name: 'בעל מקצוע במשפחה', rolled: true, w: 2 },
  { id: 'none', name: null, rolled: true, w: 2 },
]);
export const DREAMS = Object.freeze([
  { id: 'independence', name: 'עצמאות כלכלית', line: 'שההכנסות יכסו את החיים שלי גם בלי משכורת.', w: 1 },
  { id: 'parents', name: 'לעזור להורים', line: 'שלהורים שלי לא יחסר, ושלא ידאגו לכסף.', w: 1 },
  { id: 'home', name: 'בית ראשון', line: 'מפתח לדירה שהיא שלי.', w: 1 },
  { id: 'family_biz', name: 'עסק משפחתי', line: 'עסק שהמשפחה בונה יחד ועובר הלאה.', w: 1 },
  { id: 'global', name: 'חברה בינלאומית', line: 'לבנות משהו שעובד בכמה מדינות.', w: 1 },
  { id: 'balance', name: 'איזון בין פרנסה לחיים', line: 'מספיק כסף, ומספיק זמן לאנשים שחשובים לי.', w: 1 },
]);
/** Traits: three independent axes, uniform. They colour story choices; they never change prices, pay or luck.
 *  Written as nouns ("זהירות", not "זהיר"): a screen prints them as they are, for every player. */
export const PERSONA = Object.freeze({
  risk: ['זהירות', 'שיקול דעת', 'תעוזה'],
  social: ['שקט', 'חברותיות', 'הובלה'],
  pace: ['תכנון', 'גמישות', 'ספונטניות'],
});
