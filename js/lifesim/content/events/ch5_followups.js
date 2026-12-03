// מסלול חיים — chapter 5 ("עובדים") follow-ups. DATA ONLY. Format: see ch3_followups.js. Each is started by a choice of ch5_base.js (`follow`) and is
// dropped when the person is gone or the conditions no longer hold. The regular customer (regular) is a recurring person: she appears in
// the base card and returns here, once, with an answer that depends on what the shop did. No card says who was right.
export const CH5_FOLLOWUPS = Object.freeze([
  { id: 'c5_first_week', kind: 'follow-up', tone: 'good', feel: 'pride', title: 'השבוע הראשון', when: { need: ['staff>=1'] }, cast: [], amounts: {},
    context: 'עבר שבוע. הקופה לא נתקעה, אף אחד לא נעלם באמצע משמרת, ובסוף היום נשאר לך זמן לחשוב על דבר אחד שלא היה לך קודם: יש בחנות מישהו שהמשכורת שלו תלויה בך.',
    variants: [
      { id: 'f', need: ['staff:f'], context: 'עבר שבוע. {name:staffa} כבר {g.staffa:יודע|יודעת} איפה כל דבר, ו{g.staffa:שאל|שאלה} פעם אחת על משהו שלא היה כתוב. בסוף היום נשאר לך זמן לחשוב על דבר אחד שלא היה לך קודם: יש בחנות מישהו שהמשכורת שלו תלויה בך.' },
      { id: 'm', need: ['!staff:f', 'staff:m'], context: 'עבר שבוע. {name:staffb} {g.staffb:שינה|שינתה} את סדר המדפים בלי לשאול, והלקוחות מוצאים הכול מהר יותר. בסוף היום נשאר לך זמן לחשוב על דבר אחד שלא היה לך קודם: יש בחנות מישהו שהמשכורת שלו תלויה בך.' },
    ],
    choices: [
      { id: 'feedback', kind: 'time', label: 'לתת משוב ישר בסוף השבוע (שעה)', later: 'מה עבד, מה לא, מה היית רוצה אחרת. אנשים בתקופת ניסיון מעדיפים לדעת.', effects: [{ time: 1 }, { staff: ['mood', 'f', 1], if: ['variant:f'] }, { staff: ['mood', 'm', 1], if: ['variant:m'] }, { flag: 'gave_feedback' }] },
      { id: 'ask', kind: 'check', label: 'לשאול מה היה קשה ומה חסר', later: 'שאלה אחת, עשר דקות. התשובה לא תמיד נוחה, וכמעט תמיד שימושית.', effects: [{ flag: 'asked_what_missing' }] },
      { id: 'space', kind: 'other', label: 'לתת להם להסתדר לבד', later: 'אמון הוא גם להימנע מלעמוד מעל הכתף. הוא גם אומר שאף אחד לא יודע איך הולך.', effects: [{ flag: 'hands_off' }] },
    ], wait: 1, default: 'space' },

  { id: 'c5_mistake_after', kind: 'follow-up', tone: 'neutral', feel: 'outcome', title: 'מה נשאר מהטעות', when: { need: ['staff>=1'] }, cast: [],
    context: 'עברו כמה שבועות מההזמנה הכפולה. הסחורה כבר נמכרה, או לא, והחשבון סגור. מה שנשאר זה האופן שבו אנשים בחנות מתנהגים כשמשהו משתבש.',
    variants: [
      { id: 'talked', need: ['flag:mistake_talked'], context: 'עברו כמה שבועות מההזמנה הכפולה. הנוהל תלוי ליד הקופה, ופעם אחת כבר עצרו אותך כדי לבדוק מול המלאי. "לפי הנוהל", אמרו, והחיוך היה אמיתי.' },
      { id: 'covered', need: ['flag:mistake_covered'], context: 'עברו כמה שבועות מההזמנה הכפולה. אף אחד לא הזכיר אותה. מי שטעה נזהר יותר, ומבקש פחות עזרה, כאילו להתפרש כמי ששואל זה סיכון.' },
      { id: 'returned', need: ['flag:mistake_returned'], context: 'עברו כמה שבועות מההזמנה הכפולה. הספק החזיר חלק, והעובדים ראו אותך מתקשר, מתעקש ומסכם בכתב. זה נשאר איתם יותר משהיה צפוי.' },
    ],
    choices: [
      { id: 'again', kind: 'check', label: 'לבקש מכולם לחתום על ההזמנות החדשות', later: 'עוד נייר, ופחות טעויות. בחנות קטנה זה גם סימן שמישהו שם לב.', effects: [{ flag: 'orders_signed' }] },
      { id: 'drop', kind: 'other', label: 'להשאיר, וללמוד מהפעם הבאה', later: 'לא כל טעות צריכה נוהל. כל טעות כן צריכה מישהו שזוכר.', effects: [] },
    ], wait: 1, default: 'drop' },

  { id: 'c5_regular_back', kind: 'follow-up', tone: 'good', feel: 'reconciliation', title: 'שוב יום חמישי', when: { need: ['biz'] }, cast: ['regular'], amounts: { gift: 120 },
    context: '{name:regular} שוב בחנות, ביום חמישי כרגיל.',
    variants: [
      { id: 'ordered', need: ['mem:regular:ordered'], context: '{name:regular} באה ביום חמישי, ואחרי הקנייה הוסיפה, בלי שביקשו: "מה שהזמנת לי היה בדיוק זה." היא הביאה שתי שכנות, ו{g.regular:היא רוצה|היא רוצה} לדעת אם אפשר לעשות כזה דבר לכולן.' },
      { id: 'staff', need: ['mem:regular:served_by_staff'], context: '{name:regular} באה ביום חמישי, ושאלה בשמו של מי שטיפל בהזמנה שלה. "הוא זכר מה אני קונה", {g.regular:היא אומרת|היא אומרת}, "כמעט אף אחד כבר לא זוכר."' },
      { id: 'told_no', need: ['mem:regular:told_no'], context: '{name:regular} באה ביום חמישי, למרות הכול. "מצאתי את זה בסופר", {g.regular:היא אומרת|היא אומרת}, "אבל אני לא עוברת אליהם בגלל זה." היא קנתה את הרגיל, ונשארה לספר.' },
    ],
    choices: [
      { id: 'gift', kind: 'money', label: 'להוסיף לה משהו קטן על חשבון החנות', later: '{amt:gift}. לקוחה קבועה מרגישה מי שם לב, ולא תמיד מספרת. אין בזה הבטחה לשום דבר.', effects: [{ out: ['shop', 'gift', 'מתנה ללקוחה קבועה'] }, { rel: ['regular', 1] }, { mem: ['regular', 'gift'] }] },
      { id: 'listen', kind: 'time', label: 'לעצור ולשמוע מה חסר לה בחנות (שעה)', later: 'לקוחה קבועה יודעת על החנות דברים שלא רואים מבפנים.', effects: [{ time: 1 }, { rel: ['regular', 1] }, { trust: ['regular', 1] }, { mem: ['regular', 'asked'] }] },
      { id: 'hello', kind: 'other', label: 'להגיד שלום ולמכור כרגיל', later: 'זה מספיק. היא לא מחכה ליותר.', effects: [] },
    ], wait: 1, default: 'hello' },

  { id: 'c5_raise_after', kind: 'follow-up', tone: 'neutral', feel: 'outcome', title: 'אחרי השיחה על השכר', when: { need: ['staff>=1'] }, cast: [],
    context: 'עבר חודש מהשיחה על השכר. אפשר לראות את התוצאה בחשבון, וגם באופן שבו אנשים עומדים מאחורי הדלפק.',
    variants: [
      { id: 'gave', need: ['flag:gave_raise'], context: 'חודש אחרי העלייה בשכר. הסכום החודשי גבוה יותר, וזה כבר חלק מהמספר שצריך להרוויח כל חודש. מי שקיבל נראה שקט יותר, לא נלהב יותר. ככה לפעמים נראה ביטחון.' },
      { id: 'half', need: ['flag:half_raise'], context: 'חודש אחרי הפשרה על השכר. נקבעה שיחה נוספת, והתאריך מתקרב. שני הצדדים יודעים מה הם מצפים לשמוע.' },
      { id: 'refused', need: ['flag:refused_raise'], context: 'חודש אחרי שהסברת למה אי אפשר. העבודה נעשית כרגיל. מבין הדברים שלא נאמרו: השיחה הזאת תחזור, בצורה זו או אחרת.' },
    ],
    choices: [
      { id: 'date', kind: 'check', label: 'לקבוע תאריך לשיחה הבאה על השכר', later: 'תאריך הופך את זה מהסכמה לא כתובה למשהו שאפשר לסמוך עליו, לשני הצדדים.', effects: [{ staff: ['mood', 'f', 1], if: ['staff:f'] }, { flag: 'raise_date' }] },
      { id: 'quiet', kind: 'other', label: 'להמשיך כרגיל', later: 'לפעמים שקט הוא באמת שקט.', effects: [] },
    ], wait: 1, default: 'quiet' },

  { id: 'c5_leave_after', kind: 'follow-up', tone: 'neutral', feel: 'reconciliation', title: 'אחרי שיחת הפרידה', when: { need: ['chapter>=5'] }, cast: [],
    context: 'חלפו כמה שבועות מהשיחה אחרי הסגירה.',
    variants: [
      { id: 'left', need: ['flag:let_go'], context: 'חלפו כמה שבועות מאז שנפרדתם. הסינר נשאר על הקולב עוד יום, ואז מישהו הזיז אותו. החנות עובדת, ומי שנשאר יודע שזה יכול לקרות גם לו, ושאפשר להיפרד כמו שצריך.' },
      { id: 'stayed', need: ['!flag:let_go', 'staff>=1'], context: 'חלפו כמה שבועות מהשיחה אחרי הסגירה. העובד נשאר. לא ברור אם בגלל מה שנאמר או בגלל שלא היה לאן ללכת, ואולי אין צורך לדעת.' },
    ],
    choices: [
      { id: 'ref', kind: 'other', label: 'להציע מכתב המלצה, או להגיד תודה', later: 'מילה כנה עולה פחות מכל מה שתקנה, ונשארת הרבה יותר.', effects: [{ flag: 'said_thanks' }] },
      { id: 'next', kind: 'check', label: 'לחשוב מי ומה חסר עכשיו בחנות', later: 'שאלה פתוחה. אפשר לענות עליה בעוד חודש.', effects: [{ flag: 'planned_after_leave' }] },
    ], wait: 1, default: 'next' },
]);
