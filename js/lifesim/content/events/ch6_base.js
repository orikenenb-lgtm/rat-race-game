// מסלול חיים — chapter 6 ("סניף שני") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js, ch5_base.js.
// Themes: the idea of a second place · what the partner says · choosing the place and the landlord · the first weeks · who decides when the owner is not there ·
// the manager's costly decision · a slow first quarter · splitting the stock · a rival opens nearby · the regular customer at the new place · the landlord's rise ·
// the road · a quiet month · a branch in the red. Every card is gated by `chapter>=6` (rules >= 6, content/people_ch6.js).
// WHAT THE STORY MAY DO: it never writes simulation state. Opening, a manager, the owner's visits, the stock split, the answer to a rival, a rent rise and a closing go through
// the effect {branch: [op, arg, arg2]} → ctx.branch.act → the same functions the screens call (sim/branch.js). The money of a card is only the card's own small costs.
// The numbers (deposit, notice, penalty, ramp-up) are GAME ASSUMPTIONS — a text that names one says "הנחת סימולציה"; no text recommends a place, a person or a number.
// People have forms of their own (lessor, rival, regular, partner and the two employees): {g.<id>:…|…}. No card says right or wrong. Labels: at most 40 characters.
export const CH6_BASE = Object.freeze([
  // ---------------------------------------------------------------- the idea, the partner, the place
  { id: 'c6_idea', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'עוד מקום אחד', tags: ['branch'],
    when: { need: ['chapter>=6', 'biz', 'brOpenable', '!brClosed'], notWithin: { self: 5 } }, weight: 35, max: 2, cast: ['regular'],
    context: 'לקוחה קבועה שואלת אם יש חנות גם בצד השני של העיר, כי שם היא גרה. אין. החנות עובדת, הצוות מסתדר, ובחשבון יש קצת יותר ממה שהיה. מקום שני הוא לא החנות הראשונה בעותק: הוא עוד שכירות, עוד מלאי, וצריך מישהו שיחליט שם כשבעל העסק נמצא במקום אחר.',
    choices: [
      { id: 'look', kind: 'time', label: 'לעבור על כמה מקומות פנויים (שעה)', later: 'שעה ברחובות. שני מקומות נראים אפשריים, ואחד מהם קרוב מדי לחנות.', effects: [{ time: 1 }, { flag: 'c6_idea' }] },
      { id: 'numbers', kind: 'check', label: 'לחשב קודם כמה זה עולה (שעה)', later: 'ערב מול הדוחות: פיקדון, התאמה, מלאי ראשון, ועוד חודשים שבהם המחזור נמוך. הפיקדון חוזר, השאר פחות.', effects: [{ time: 1 }, { flag: 'c6_idea' }, { flag: 'c6_counted' }] },
      { id: 'wait', kind: 'decline', label: 'להישאר עם מקום אחד עוד קצת', later: 'מקום אחד שמסתדר הוא גם החלטה. הרעיון יחזור, או שלא.', effects: [] },
    ], wait: 1, default: 'wait' },

  { id: 'c6_partner_view', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מה השותף אומר על סניף', tags: ['branch', 'partner'],
    when: { need: ['chapter>=6', 'ptn:active', 'ptn:shop', 'flag:c6_idea', '!branch', '!flag:c6_pv'], notWithin: { self: 6 } }, weight: 30, max: 1, cast: ['partner'], about: ['partner'], amounts: { fee: 7500 },
    context: '{name:partner} שמע על הרעיון לסניף שני. "ההסכם שלנו הוא על העסק", {g.partner:הוא אומר|היא אומרת}. "אם יש עוד מקום, או שהוא חלק מההסכם, או שמסכמים עכשיו משהו אחר. אחר כך כבר קשה להסכים." מה שנאמר כאן נשאר בזיכרון של שני הצדדים, גם אם לא נכתב.',
    choices: [
      { id: 'all', kind: 'other', label: 'הסניף נכנס להסכם, עם אותו חלק', later: 'השותף לוקח את אותו אחוז גם מהרווח של הסניף, כשיש רווח. בהפסד אין חלק, ואין גם החזר.', effects: [{ flag: 'c6_pv' }, { trust: ['partner', 1] }, { mem: ['partner', 'branch_in_deal'] }] },
      { id: 'own', kind: 'money', label: 'לשלם לשותף כדי שהסניף יישאר שלך', later: 'תשלום חד־פעמי של בערך {amt:fee} ביום שהסניף נפתח (הנחת סימולציה). אחרי זה אין לשותף חלק ברווח שלו, וגם אין לו חלק בהפסד.', effects: [{ flag: 'c6_pv' }, { flag: 'pv_own' }, { mem: ['partner', 'branch_alone'] }] },
      { id: 'open', kind: 'decline', label: 'להשאיר את זה פתוח לעכשיו', later: 'כשלא סוכם משהו אחר, ההסכם נשאר כמו שהוא: הסניף חלק ממנו. מי ששותק מסכים, וגם זה נזכר.', effects: [{ flag: 'c6_pv' }, { mem: ['partner', 'left_open'] }] },
    ], wait: 1, default: 'open' },

  { id: 'c6_where', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'שני מקומות פנויים', tags: ['branch'],
    when: { need: ['chapter>=6', 'biz', 'brFree', 'flag:c6_idea'], notWithin: { self: 4 } }, weight: 35, max: 3, cast: ['lessor'], about: ['lessor'],
    context: '{name:lessor} {g.lessor:מראה|מראה} שני מקומות. הראשון ברחוב ליד החנות: שכירות נמוכה יותר, לקוחות מוכרים, ו{g.lessor:הוא אומר|היא אומרת} בגלוי שחלק מהם כבר קונים אצלך. השני בשכונה אחרת, עם חניה: שכירות גבוהה יותר, המחזור יכול להיות גדול יותר, וכל ביקור שם עולה זמן נסיעה. בשניהם: פיקדון של שלושה חודשי שכירות שחוזר, התאמה שלא חוזרת, ומחזור שמתחיל נמוך (הנחת סימולציה).',
    choices: [
      { id: 'near', kind: 'money', label: 'לשכור ברחוב ליד החנות', later: 'קרוב: אפשר לקפוץ בהפסקה. ומי שקונה אצלך כבר יכול לקנות שם, במקום כאן.',
        effects: [{ branch: ['open', 'near', 'even'], if: ['!flag:pv_own'] }, { branch: ['openOwn', 'near', 'even'], if: ['flag:pv_own'] }, { meet: 'lessor' }, { trust: ['lessor', 1] }, { mem: ['lessor', 'signed_near'] }, { flag: 'br_near' }, { follow: { id: 'c6_first_weeks', after: [1, 2] } }] },
      { id: 'far', kind: 'money', label: 'לשכור בשכונה אחרת, עם חניה', need: ['brFreeFar'], later: 'רחוק: כמעט בלי חפיפה עם החנות, אבל כל יום שם הוא נסיעה. ומי שמחליט שם כשלא נמצאים — צריך לדעת שהוא מחליט.',
        effects: [{ branch: ['open', 'far', 'even'], if: ['!flag:pv_own'] }, { branch: ['openOwn', 'far', 'even'], if: ['flag:pv_own'] }, { meet: 'lessor' }, { trust: ['lessor', 1] }, { mem: ['lessor', 'signed_far'] }, { flag: 'br_far' }, { follow: { id: 'c6_first_weeks', after: [1, 2] } }] },
      { id: 'think', kind: 'decline', label: 'לבקש עוד שבוע לחשוב', later: 'בעל המקום מחכה. אם יימצא שוכר אחר, המקום ילך. זה בסדר גמור.', effects: [{ meet: 'lessor' }, { mem: ['lessor', 'asked_time'] }] },
    ], wait: 1, default: 'think' },

  // ---------------------------------------------------------------- who decides when the owner is not there
  { id: 'c6_manager', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מי מחליט בסניף', tags: ['branch', 'hire'],
    when: { need: ['chapter>=6', 'branch', 'brNoMgr'], notWithin: { self: 5 } }, weight: 35, max: 3, cast: ['staffa', 'staffb'], amounts: { fee: 1800 },
    context: 'בסניף יש מי שפותח בבוקר ומי שעומד מאחורי הדלפק, אבל כשצריך להחליט, להחזיר סחורה, להוריד מחיר או להגיד לספק כן, אין שם אף אחד שמחליט. מי שנמצא שם רק לעתים, מתקשר ומחליט מרחוק. אפשר למנות מנהל מהצוות של החנות הראשונה, עם תוספת שכר, ואז החנות הראשונה נשארת בלי העובד הזה.',
    choices: [
      { id: 'f', kind: 'money', label: 'למנות את העובדת למנהלת הסניף', need: ['brCanMgr:f'], later: 'עובדת מהחנות הראשונה עוברת לשם, עם תוספת שכר. היא מכירה את הלקוחות פחות מהמנהל המנוסה, ולומדת תוך כדי תנועה.',
        effects: [{ branch: ['mgr', 'f'] }, { trust: ['staffa', 1] }, { mem: ['staffa', 'promoted'] }, { follow: { id: 'c6_manager_after', after: [2, 3] } }] },
      { id: 'm', kind: 'money', label: 'למנות את מנהל המשמרות למנהל הסניף', need: ['brCanMgr:m'], later: 'מי שמחזיק את החנות הראשונה עובר לשם. החנות מרגישה בזה, והסניף מקבל מישהו שיודע להחליט לבד.',
        effects: [{ branch: ['mgr', 'm'] }, { trust: ['staffb', 1] }, { mem: ['staffb', 'promoted'] }, { follow: { id: 'c6_manager_after', after: [2, 3] } }] },
      { id: 'alone', kind: 'other', label: 'להישאר בלי מנהל לעת עכשיו', later: 'בלי מנהל, המחזור תלוי במי שנמצא שם. כל בלוק זמן בסניף הוא בלוק שלא ניתן לחנות.', effects: [{ flag: 'no_manager' }] },
    ], wait: 1, default: 'alone' },

  { id: 'c6_manager_alone', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'ההחלטה שהתקבלה בלעדיך', tags: ['branch', 'staff-event'],
    when: { need: ['chapter>=6', 'branch', 'brMgr', 'brBlunderAgo<=1'], notWithin: { self: 5 } }, weight: 20, max: 4, cast: ['staffa', 'staffb'],
    context: '',   // [ch6] the variants carry the whole text (the engine joins the base and the variant)
    variants: [
      { id: 'f', need: ['brMgr:f'], context: '{name:staffa} {g.staffa:החליט|החליטה} לבד באמצע השבוע להזמין כמות גדולה מספק שלא הכרת, כי המחיר היה טוב. ההזמנה הגיעה, והחשבון כבר ירד מהכסף של העסק. אף אחד לא שאל אותך, כי לא היית שם. זה בדיוק מה שביקשת: מישהו שמחליט.' },
      { id: 'm', need: ['brMgr:m'], context: '{name:staffb} {g.staffb:אישר|אישרה} לבד, בלי להתקשר, החלפת ספק לפני החג. "המחיר היה טוב והזמן קצר", {g.staffb:הוא אמר|היא אמרה}. עכשיו חצי מהמדף לא נמכר והחשבון ירד. זה לא היה פזיז, זה היה החלטה שנעשתה בלי כל המידע.' },
    ],
    choices: [
      { id: 'rules', kind: 'time', label: 'להגדיר יחד מה מחליטים לבד (שעה)', later: 'שעה של שיחה: מה מחליטים בלי לשאול, ומה שואלים. מנהל ששואל אחרי שהוחלט מרגיש אחרת ממנהל ששואל לפני.',
        effects: [{ time: 1 }, { branch: ['mood', 1] }, { flag: 'rules_set' }, { follow: { id: 'c6_manager_after', after: [1, 2] } }] },
      { id: 'pass', kind: 'other', label: 'להגיד שהפעם זה בסדר', later: 'ההפסד נשאר אצלך. מי שהחליט שם לב שלא נאמר כלום, ולא תמיד מבין למה.', effects: [{ branch: ['mood', 0] }, { flag: 'let_it_pass' }] },
      { id: 'visit', kind: 'check', label: 'לבוא יותר פעמים בחודשים הקרובים', later: 'ביקור הוא גם פיקוח, והמנהל מרגיש גם את זה. לבוא יותר זה לא לסמוך פחות. זה לא תמיד נשמע כך.', effects: [{ branch: ['visit', 1] }, { flag: 'visits_more' }] },
    ], wait: 1, default: 'pass' },

  { id: 'c6_travel', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הדרך לשם', tags: ['branch'],
    when: { need: ['chapter>=6', 'branch', 'brFar', 'brVisit>=1', 'brMonths>=2'], notWithin: { self: 8 } }, weight: 8, max: 2, cast: [],
    context: 'שעה לשם, שעה חזרה, ועוד חניה. כל חודש שיש בו ביקור בסניף הרחוק לוקח בלוק זמן על הדרך עצמה, לפני שנגעו בקופה. החנות הראשונה מרגישה כשהבעלים לא שם, וגם הסניף מרגיש כשהוא לא נמצא שם.',
    choices: [
      { id: 'less', kind: 'other', label: 'לבוא רק כשיש סיבה', later: 'ביקור אחד בחודש במקום שניים. יש יותר זמן לחנות הראשונה ויותר שקט לבית, ופחות עין על הסניף.', effects: [{ branch: ['visit', 1] }, { energy: 1 }] },
      { id: 'keep', kind: 'other', label: 'להמשיך באותו קצב', later: 'לא כל שינוי הכרחי. הנסיעה היא חלק מהמחיר של מקום רחוק, והיא כבר בחשבון.', effects: [] },
      { id: 'none', kind: 'other', label: 'לא לבוא יותר, ולהתקשר', later: 'בלי ביקורים החנות הראשונה מקבלת את כל הזמן. הסניף מנוהל בטלפון, ומה שנראה רק מקרוב לא נראה.', effects: [{ branch: ['visit', 0] }] },
    ], wait: 1, default: 'keep' },

  // ---------------------------------------------------------------- the first months
  { id: 'c6_slow_quarter', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'רבעון ראשון איטי', tags: ['branch'],
    when: { need: ['chapter>=6', 'branch', 'brMonths>=2', 'brMonths<=5'], notWithin: { self: 6 } }, weight: 12, max: 1, cast: [], amounts: { promo: 700 },
    context: 'שלושה חודשים, והסניף עוד לא מכסה את עצמו. זה לא מפתיע: מקום חדש מתחיל עם מעט לקוחות, ועולה לאט (הנחת סימולציה). השאלה היא לא אם זה איטי, אלא כמה כסף נשאר בחשבון עד שזה יעלה.',
    choices: [
      { id: 'wait', kind: 'other', label: 'לחכות, כמו שחשבנו מראש', later: 'סבלנות היא לא תוכנית, אבל לפעמים היא מה שהמספרים אומרים. בדקו שהחשבון מחזיק עד אז.', effects: [{ flag: 'waited_ramp' }] },
      { id: 'promo', kind: 'money', label: 'מבצע פתיחה בחלון (בערך {amt:promo})', later: 'שלט, שקית במתנה, חודשיים קצרים של יותר כניסות. יכול להצליח ויכול להיעלם, והעלות כבר יצאה.', effects: [{ branch: ['promo'] }, { flag: 'ran_promo' }] },
      { id: 'visit', kind: 'time', label: 'לבוא יותר בחודשים הראשונים (בלוק)', later: 'מי שרואה את הלקוחות בעצמו מבין מה חסר. זה עולה זמן, ואת הזמן הזה לא נותנים לחנות הראשונה.', effects: [{ time: 1 }, { branch: ['visit', 2] }, { energy: -1 }] },
    ], wait: 1, default: 'wait' },

  { id: 'c6_stock_split', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מי מקבל את המלאי', tags: ['branch'],
    when: { need: ['chapter>=6', 'branch', 'brMonths>=3'], notWithin: { self: 8 } }, weight: 9, max: 2, cast: [],
    context: 'המלאי לא מתחלק מעצמו. בחנות הראשונה המדפים מלאים, ובסניף יש רשימת חסרים. כל מה שעובר לסניף ממלא שם מדף ומשאיר חור כאן. העברה עולה מעט ואפשר לעשות אותה פעם ברבעון (הנחת סימולציה).',
    choices: [
      { id: 'low', kind: 'other', label: 'רוב המלאי נשאר בחנות הראשונה', later: 'החנות הראשונה לא מרגישה כלום. בסניף יש פחות מה למכור, ומי שבא חוזר עם פחות.', effects: [{ branch: ['split', 'low'] }] },
      { id: 'even', kind: 'other', label: 'לחלק שווה בשווה', later: 'שני מקומות מלאים בחצי: כל אחד קצת פחות ממה שהיה, ושניהם עובדים.', effects: [{ branch: ['split', 'even'] }] },
      { id: 'high', kind: 'other', label: 'רוב המלאי עובר לסניף', later: 'המדפים בסניף מלאים. בחנות הראשונה מי שהיה רגיל למצוא מוצר, מגלה שאין.', effects: [{ branch: ['split', 'high'] }] },
      { id: 'keep', kind: 'decline', label: 'להשאיר את החלוקה כמו שהיא', later: 'שום דבר לא זז, ושום דבר לא עולה.', effects: [] },
    ], wait: 1, default: 'keep' },

  // ---------------------------------------------------------------- people around the branch
  { id: 'c6_rival', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'שלט חדש ממול', tags: ['branch'],
    when: { need: ['chapter>=6', 'branch', 'brRival'], notWithin: { self: 6 } }, weight: 30, max: 2, cast: ['across'], about: ['across'], amounts: { price: 900 },
    context: '{name:across} פתח חנות קטנה ממול לסניף. שלט "מבצע פתיחה", מחירים נמוכים לחודשיים, ומי שהיה בדרך אליכם נעצר אצלו. אין כאן אשמים: שתי החנויות מנסות לפרנס בעליהן. השאלה היא מה עושים בחודשיים האלה.',
    choices: [
      { id: 'price', kind: 'money', label: 'להתאים מחירים לחודשיים', later: 'עלות של בערך {amt:price} ומחזור שנשמר יותר. כשהמבצע שלו נגמר, גם שלך נגמר, ואז הלקוחות כבר החליטו.', effects: [{ branch: ['rival', 'price'] }, { meet: 'across' }, { mem: ['across', 'matched'] }, { follow: { id: 'c6_rival_after', after: [3, 5] } }] },
      { id: 'service', kind: 'time', label: 'להישאר שעה עם הלקוחות בסניף', later: 'מי שמגיע מקבל שיחה ושירות. לא מוריד מחיר, ולוקח בלוק זמן. הלקוחות הקבועים זוכרים מי היה שם.', effects: [{ time: 1 }, { branch: ['rival', 'service'] }, { meet: 'across' }, { mem: ['across', 'held'] }, { follow: { id: 'c6_rival_after', after: [3, 5] } }] },
      { id: 'ignore', kind: 'decline', label: 'לא להגיב, ולראות מה קורה', later: 'חלק מהלקוחות ילכו, חלק יחזרו. שני הצדדים נורמליים.', effects: [{ branch: ['rival', 'ignore'] }, { meet: 'across' }, { follow: { id: 'c6_rival_after', after: [3, 5] } }] },
    ], wait: 1, default: 'ignore' },

  { id: 'c6_regular_branch', kind: 'story', base: true, tone: 'good', feel: 'trust', title: 'היא הגיעה גם לכאן', tags: ['branch'],
    when: { need: ['chapter>=6', 'branch', 'brMonths>=3'], notWithin: { self: 9 } }, weight: 9, max: 2, cast: ['regular'], about: ['regular'], amounts: { gift: 40 },
    context: '{name:regular} נכנסה לסניף ביום שישי, עם שקית מהחנות הראשונה. "חיפשתי אותך שם. אמרו לי שעברת לכאן." היא מכירה את שני המקומות, יודעת מה יש בכל אחד, ושואלת, בלי כעס, למה אותו מוצר עולה כאן קצת אחרת.',
    choices: [
      { id: 'honest', kind: 'other', label: 'להסביר: שכירות אחרת, מחיר אחר', later: 'תשובה ישרה. אנשים שמבינים למה, לא תמיד מסכימים, ותמיד זוכרים שענו להם.', effects: [{ rel: ['regular', 1] }, { mem: ['regular', 'explained'] }] },
      { id: 'gift', kind: 'money', label: 'להוסיף משהו קטן לשקית', later: 'בערך {amt:gift}. מחווה, לא הנחה. היא מחייכת, ולא בטוח שזה מה ששאלה.', effects: [{ out: ['shop', 'gift', 'מתנה קטנה ללקוחה קבועה'] }, { rel: ['regular', 1] }, { mem: ['regular', 'gift'] }] },
      { id: 'same', kind: 'decline', label: 'להגיד שיבדקו את המחיר', later: 'להגיד "אבדוק" ולבדוק זו התחייבות קטנה. מי שלא בודק מגלה שזוכרים.', effects: [{ mem: ['regular', 'will_check'] }] },
    ], wait: 1, default: 'same' },

  { id: 'c6_landlord_rise', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'העלאת שכירות', tags: ['branch'],
    when: { need: ['chapter>=6', 'branch', 'brMonths>=9'], notWithin: { self: 10 } }, weight: 14, max: 1, cast: ['lessor'], about: ['lessor'],
    context: '{name:lessor} מתקשר. "אני מעדכן את השכירות בכל הבניין, שמונה אחוזים", {g.lessor:הוא אומר|היא אומרת}, "כמו שעשיתי לכולם." זה לא קנס ולא איום, זו שיחה. ושוכר שיודע לשלם בזמן שווה משהו למי שמשכיר, אבל לא תמיד מספיק (הנחת סימולציה).',
    choices: [
      { id: 'accept', kind: 'other', label: 'להסכים לשמונה אחוזים', later: 'השכירות עולה לכל החודשים הבאים. בעל המקום מודה, והשיחה קצרה.', effects: [{ branch: ['rent', 800] }, { trust: ['lessor', 1] }, { mem: ['lessor', 'accepted_rise'] }] },
      { id: 'ask', kind: 'time', label: 'להציע ארבעה אחוזים (שיחה)', later: 'מי ששילם בזמן ומדבר בגלוי, לפעמים מקבל חצי. ולפעמים לא. תלוי כמה בעל המקום סומך.', effects: [{ time: 1 }, { branch: ['rent', 400], if: ['trust:lessor>=2'] }, { branch: ['rent', 800], if: ['trust:lessor<=1'] }, { mem: ['lessor', 'negotiated'] }] },
      { id: 'leave', kind: 'other', label: 'להגיד שבודקים מקומות אחרים', later: 'אמירה בגלוי. {name:lessor} יזכור, וההסכם נשאר כמו שהוא עד שמשהו משתנה.', effects: [{ mem: ['lessor', 'may_leave'] }, { flag: 'checked_other_places' }] },
    ], wait: 1, default: 'accept' },

  { id: 'c6_partner_doubt', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'השותף שואל על החנות הראשונה', tags: ['branch', 'partner'],
    when: { need: ['chapter>=6', 'branch', 'ptn:active', 'brMonths>=3'], notWithin: { self: 8 } }, weight: 10, max: 2, cast: ['partner'], about: ['partner'],
    context: '{name:partner} {g.partner:מביא|מביאה} את המספרים של החנות הראשונה. "מאז שנפתח הסניף יש פחות לקוחות כאן. חלק עברו לשם, וחלק לא." אין האשמה, יש שאלה: אם סניף אחד לוקח לקוחות מהשני, למה זה טוב להסכם, ולמי.',
    choices: [
      { id: 'show', kind: 'time', label: 'לשבת איתו על שני הדוחות (שעה)', later: 'שני דוחות על השולחן. אנשים שרואים את אותם מספרים מסכימים יותר ממה שציפו, או חלוקים יותר, אבל על אותם נתונים.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { mem: ['partner', 'shown_numbers'] }, { follow: { id: 'c6_partner_after', after: [2, 3] } }] },
      { id: 'move', kind: 'other', label: 'להחזיר חלק מהמלאי לחנות הראשונה', later: 'הסניף יקבל פחות, בחנות יישאר יותר. ההעברה עולה מעט ואפשר רק פעם ברבעון.', effects: [{ branch: ['split', 'low'] }, { mem: ['partner', 'stock_back'] }, { follow: { id: 'c6_partner_after', after: [2, 3] } }] },
      { id: 'hold', kind: 'decline', label: 'להגיד שזה חלק מהתחלה של מקום חדש', later: 'ייתכן. מי שאומר "יעבור" צריך שיעבור, אחרת הוא מקבל את השאלה שוב.', effects: [{ mem: ['partner', 'dismissed'] }, { follow: { id: 'c6_partner_after', after: [2, 3] } }] },
    ], wait: 1, default: 'hold' },

  // ---------------------------------------------------------------- running without the owner
  { id: 'c6_quiet_two', kind: 'story', base: true, tone: 'good', feel: 'rest', title: 'חודש בלי טלפון מהסניף', tags: ['branch'],
    when: { need: ['chapter>=6', 'branch', 'brMgr', 'brRun>=3'], notWithin: { self: 10 } }, weight: 6, max: 2, cast: [], amounts: { meal: 220 },
    context: 'חודש שלם בלי שיחה מהסניף. נפתח בזמן, נסגר בזמן, ומישהו אחר החליט את מה שהיה צריך להחליט. זה מרגיש כמו שקט, ואולי גם קצת כמו חוסר חשיבות. ככה נראה סניף שמחזיק את עצמו, כשמישהו מחזיק אותו.',
    choices: [
      { id: 'rest', kind: 'other', label: 'לנצל את השקט כדי לנוח', later: 'לא כל חודש חייב להיות שיפור.', effects: [{ energy: 1 }] },
      { id: 'books', kind: 'check', label: 'לעבור על הספרים של שני המקומות (שעה)', later: 'שעה מול שני הדוחות. אולי יתברר שהשקט היה גם רווחי, ואולי רק שקט.', effects: [{ time: 1 }, { flag: 'checked_both_books' }] },
      { id: 'meal', kind: 'money', label: 'להזמין את שני הצוותים לארוחה', later: 'בערך {amt:meal}. מי שמחזיק מקום שלא נמצאים בו, אוהב לדעת שרואים.', effects: [{ out: ['social', 'meal', 'ארוחה עם שני הצוותים'] }, { branch: ['mood', 1] }, { flag: 'two_teams_meal' }] },
    ], wait: 1, default: 'rest' },

  { id: 'c6_close_thought', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'שלושה חודשים באדום', tags: ['branch'],
    when: { need: ['chapter>=6', 'branch', 'brRed>=3', 'brMonths>=6'], notWithin: { self: 8 } }, weight: 24, max: 2, cast: [],
    context: 'שלושה חודשים ברצף שבהם הסניף הסתיים בהפסד. לא כל הפסד הוא סיבה לסגור, וגם לא כל סיבה לסגור נראית כמו הפסד. סגירה עכשיו עולה: חלק מהמלאי והציוד נמכר בפחות, הפיקדון חוזר, ויציאה מהחוזה בלי הודעה מראש עולה שלושה חודשי שכירות (הנחת סימולציה).',
    choices: [
      { id: 'close', kind: 'money', label: 'לסגור את הסניף (עם קנס יציאה)', later: 'ההחלטה נחתמת ואי אפשר לבטל. המלאי נמכר, הפיקדון חוזר, והעובד חוזר לחנות הראשונה.', effects: [{ branch: ['close'] }, { flag: 'branch_closed_by_me' }, { follow: { id: 'c6_closed_after', after: [1, 2] } }] },
      { id: 'hold', kind: 'other', label: 'להמשיך עוד שלושה חודשים ולבדוק שוב', later: 'שלושה חודשים נוספים של שכירות ושל שכר. אם מתחיל שיפור, זה יראה. אם לא, יש שוב החלטה.', effects: [{ flag: 'held_on' }] },
      { id: 'visit', kind: 'time', label: 'להשקיע בו עוד זמן בחודש הבא (בלוק)', later: 'מי שבא יותר רואה יותר, ולפעמים מגלה שהבעיה אצלו. זה גם הבלוק שלא ניתן לחנות.', effects: [{ time: 1 }, { branch: ['visit', 2] }, { energy: -1 }] },
    ], wait: 1, default: 'hold' },
]);
