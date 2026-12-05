// מסלול חיים — the Hebrew name of every kind of ledger entry, for the screen "למה היתרה השתנתה". DATA ONLY.
// A kind that is not listed gets OTHER: a raw key never reaches the screen (tests/lifesim_int.test.mjs, section M2).
export const LEDGER_KINDS = Object.freeze({
  opening: 'פתיחה', salary: 'שכר', advance: 'מקדמה על השכר', support: 'תמיכה מהמשפחה',
  housing: 'מגורים', living: 'מחיה', family: 'עזרה בבית', shock: 'הוצאה לא צפויה', interest: 'ריבית', bills: 'חשבונות', settle: 'כיסוי חוב',
  loan: 'הלוואה', 'loan-new': 'הלוואה חדשה', 'loan-payment': 'תשלום הלוואה', 'loan-extra': 'פירעון מוקדם', 'loan-missed': 'תשלום הלוואה שלא שולם',
  arrangement: 'הסדר חוב', 'arrangement-payment': 'תשלום הסדר חוב', 'arrangement-missed': 'הסדר חוב — תשלום שלא שולם', 'arrangement-extra': 'הסדר חוב — תשלום נוסף', 'arrangement-cap': 'הסדר חוב — מחיקה',
  board: 'הלוח', story: 'אירוע', scene: 'סצנה', shop: 'חנות', inspection: 'בדיקה',
  business: 'העסק', 'business-buy': 'קניית עסק', 'business-close': 'סגירת עסק', 'business-seized': 'מימוש העסק לטובת החוב',
  study: 'לימודים', invest: 'קרן השקעות', property: 'נכס', 'property-buy': 'קניית נכס', 'property-sale': 'מכירת נכס',
  'nonbank-new': 'אשראי חוץ־בנקאי', 'nonbank-called': 'הלוואה שהועמדה לפירעון', 'nonbank-seized': 'מימוש העסק לטובת ההלוואה', 'nonbank-settle': 'פירעון משכנתה שנייה מהמכירה',
  'arrangement-garnish': 'הסדר כפוי — חלק מהשכר', 'arrangement-discharge': 'הסדר כפוי — סיום', minimum: 'כיסוי המינימום', saving: 'הוראת קבע לחיסכון',
  contract: 'הסכם', 'contract-upfront': 'הסכם — תשלום מראש', 'contract-penalty': 'הסכם — קנס או החזר',
  partnership: 'שותפות', 'partnership-buyout': 'שותפות — סיום ופיצוי', 'partnership-fee': 'שותפות — גישור', 'partnership-capital': 'שותפות — הון',
  payroll: 'שכר עובדים', 'payroll-hire': 'דמי גיוס', 'payroll-severance': 'פיצויי פיטורים', 'payroll-penalty': 'תוספת הלנת שכר',      // [ch5]
  branch: 'הסניף השני', 'branch-open': 'פתיחת סניף', 'branch-close': 'סגירת סניף',      // [ch6]
  'home-move': 'מעבר דירה', 'home-repair': 'תיקון בבית', 'home-refi': 'מחזור משכנתה', 'loan-index': 'הצמדה למדד',      // [ch7]
  export: 'הזמנה ללקוח מעבר לים', 'export-fee': 'הזמנה לחו"ל — עמלה', 'export-fwd': 'קיבוע שער — הסדר', 'export-writeoff': 'חשבון שלא שולם — נמחק', 'export-tax': 'מס על רווח הזמנה',      // [ch8]
  'family-allowance': 'קצבת ילדים', 'family-save': 'חיסכון לילד', 'family-save-out': 'משיכה מחיסכון הילד', 'family-doc': 'מסמך הסדרים משפחתי', 'family-cover': 'תגמול מהפוליסה',      // [ch9]
  supply: 'הזמנה מספק רחוק', 'supply-fee': 'קיבוע שער — עמלה', 'supply-fwd': 'קיבוע שער — הסדר', 'supply-tax': 'מס על רווח הקו מספרד',      // [ch10]
  'licence-fee': 'רישיון — אגרה ויועץ', 'licence-fit': 'רישיון — התאמה לתקנים', 'licence-cert': 'תעודת מוצר לאירופה', 'licence-fine': 'קנס', 'licence-hold': 'משלוח שנעצר בגבול', 'licence-audit': 'ביקורת שנתית', 'licence-sales': 'מכירות בגרמניה', 'licence-goods': 'עלות הסחורה בגרמניה', 'licence-book': 'הנהלת חשבונות ומע"מ', 'licence-tax': 'מס על הרווח מגרמניה',      // [ch12]
  'recession-fee': 'מסגרת אשראי — עמלה', 'recession-relief': 'דחייה שהוסכמה — הנחה בתשלום', 'recession-payback': 'דחייה שהוסכמה — החזר', 'recession-severance': 'פיצויים', 'recession-staff': 'עובד בחנות — גיוס והכשרה',      // [ch11]
  fx: 'הקו ללונדון', 'fx-fee': 'מטבע — עמלה או פרמיה', 'fx-fwd': 'קיבוע שער — הסדר', 'fx-conv': 'המרת לירות',      // [ch13]
  franchise: 'יחידה תחת מותג של אחר', 'franchise-fee': 'זיכיון — דמי כניסה והסדרים', 'franchise-royalty': 'זיכיון — תמלוגים ומיסי שיווק', 'franchise-fine': 'זיכיון — קנס ביקורת', 'franchise-fin': 'זיכיון — תשלומי מימון', 'franchise-lic': 'זיכיון שניתן — דמי כניסה ותמלוגים', 'franchise-cost': 'זיכיון שניתן — עלויות המותג',      // [ch14]
  volatile: 'שוק תנודתי — הסניף בברזיל', 'volatile-fee': 'שוק תנודתי — עמלות ושכר טרחה', 'volatile-ctl': 'שוק תנודתי — העברות', 'volatile-dep': 'שוק תנודתי — הפקדה צמודה',      // [ch17]
  quality: 'איכות — הקו היפני', 'quality-fee': 'איכות — עמלות, קנסות ושכר טרחה', 'quality-adv': 'איכות — ערבות לספק במטבע יפני',      // [ch18]
  scale: 'שוק גדול — הפעילות בארה"ב', 'scale-fee': 'שוק גדול — עמלות ושכר טרחה', 'scale-loan': 'שוק גדול — הלוואה מהבנק', 'scale-equity': 'שוק גדול — משקיע', 'scale-legal': 'שוק גדול — סיכון משפטי', 'scale-exit': 'שוק גדול — מכירת הפעילות',      // [ch15]
  commercial: 'נכס מסחרי', 'commercial-buy': 'נכס מסחרי — קנייה', 'commercial-sale': 'נכס מסחרי — מכירה', 'commercial-let': 'נכס מסחרי — שוכר חדש', 'commercial-loan': 'משכנתה מסחרית',      // [ch16]
  cycle: 'מחזור — הקו באוסטרליה',      // [ch21]
  holding: 'מרכז — חברת האחזקות', 'holding-fee': 'מרכז — ניהול, ביקורת ועמלות', 'holding-move': 'מרכז — העברות בין הישויות',      // [ch19]
  remote: 'צוות רחוק', 'remote-fee': 'צוות רחוק — עמלות, גיוס והסדרים', 'remote-float': 'צוות רחוק — כסף ברופי',      // [ch20]
  legacy: 'להחזיר — קרן נתינה', 'legacy-credit': 'להחזיר — זיכוי מס על הפרשה', 'legacy-grant': 'להחזיר — חלוקה מהקרן', 'legacy-ment': 'להחזיר — חניכה', 'legacy-fee': 'להחזיר — שכר טרחה', 'legacy-sale': 'להחזיר — העברת העסק',      // [ch22]
  test: 'בדיקה פנימית',
});
export const OTHER = 'תנועה אחרת';
export const kindLabel = (kind) => (Object.prototype.hasOwnProperty.call(LEDGER_KINDS, kind) ? LEDGER_KINDS[kind] : OTHER);
