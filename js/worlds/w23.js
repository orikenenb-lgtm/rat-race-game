// World 23 — בית המסחר העולמי ("פער בין היום למחר"). Goal (all, hold 3): net worth ≥ ₪4B (the cargos at today's spot, less the line)
// AND no forced close or unpaid buyer in the last 24 paydays. CATALOG-25 §1.4 w23 / §2.2: the rule adapter `carry`
// (js/worlds/adapters/carry.js: 4 commodities with a curve shaped by their supply regime, cargos bought at spot, stored and sold forward,
// the exchange hedge's variation margin, offtake buyers with a sealed PD and letters of credit, the bank line cut in a squeeze, the dollar)
// + the tile 'W' (an offtake offer or a storage tender). Spec + as built: docs/full-upgrade/worlds/w23-carry.md. Every number is TUNE
// (gates-w23.json). Fictional only.
//
// Lazily loaded (js/worlds/index.js ensureWorld('w23')); not ranked until the DB migration. minRules 7. No content pool (legacy decks).
import { MENTOR, tilesFor, ring, INDEX_TICKER } from './common.js';
import carry from './adapters/carry.js';

const board = ring(['OWOD?LMWL', 'OMWLXO?OD', 'OWOMEODWL', 'OXMWTO?MD']); // 40 tiles, paydays on the corners, 6 × 'W'
const BOOK = { k: 'carry', n: 'המטענים שלך', d: 'המטענים במחסנים לפי מחיר השוק של היום (בשקלים), פחות מה שמשכת מקו האשראי.', cost: 0, down: 0, value: 0, cf: 0, op: { ck: 'carry' } };
const HOME = (n, cost, down, cf, d) => ({ k: 'building', n, d, cost, down, value: cost, cf });

export default {
  id: 'w23', order: 23, name: 'בית המסחר העולמי', mechanic: 'carry', modules: ['carry'], minRules: 7, mech: [carry],
  tagline: 'אוניות, מחסנים ועקומת מחירים. מרוויחים על הפער בין היום למחר — עד שהעקומה מתהפכת, הבנק סוגר את הקו או שהקונה לא משלם.',
  goalLabel: 'שווי של ₪4 מיליארד, ו־24 חודשים בלי סגירה בכוח ובלי קונה שלא שילם',
  lesson: 'עסקת carry נראית כמו רווח נעול, אבל היא נעולה רק אם שלושה דברים מחזיקים: העקומה, הקונה והמימון. משאירים מזומן לביטחונות, מבטחים את הקונה, ומגדרים את הדולר.',
  story: 'יש לך בית מסחר בנמל. אתה קונה מטען נפט, נחושת, חיטה או גז במחיר של היום, שם אותו במחסן, מממן אותו בקו אשראי מהבנק — ומוכר אותו קדימה במחיר של עוד כמה חודשים. כשיש עודף היצע, המחיר של מחר גבוה מהיום, והפער משלם על האחסון והריבית. אבל אם המחיר קופץ, הגידור בבורסה דורש מזומן מיד; אם הקונה לא משלם, המטען נמכר בהנחה; ואם הבנק מקצץ את הקו — מוכרים בכוח.',
  theme: { // legacy render fields only; the real look is WORLD_STYLE.w23 (render lane)
    sky: ['#fde68a', '#334155'], fog: '#94a3b8', board: '#334155', boardEdge: '#d97706', center: '#1e293b', accent: '#d97706',
    light: { hemiSky: '#fde68a', hemiGround: '#1e293b', sun: '#fbbf24' }, decor: 'tankers',
  },
  board,
  tiles: tilesFor(board, { W: { type: 'tradeOffer', name: 'הצעה בנמל', color: '#d97706', ink: '#ffffff', icon: 'ship' }, O: { name: 'הזדמנות' }, M: { name: 'השוק' }, X: { name: 'תקלה בנמל' } }),
  loan: { unit: 1000000, autoUnit: 1000000, pct: 1.1, cap: 6, bankrupt: 80 },
  creditPct: 3,
  sideReportFee: 400,
  goal: { type: 'all', hold: 3, of: [{ type: 'nw', target: 4000000000 }, { type: 'noDefault', months: 24, key: 'margin', label: 'חודשים בלי סגירה בכוח ובלי קונה שלא שילם' }] },
  maxMonths: 84,
  stars: { t2: 72, t3: 62 },
  start: {},
  doodadWealth: 0.0015,
  tipDoodad: 4000000,
  bounds: { nwMax: 20000000000, passiveMax: 300000000 },
  econ: { loanUnit: 1000000, autoUnit: 1000000, ddMinFee: 150000, sideReportFee: 400, tipDoodad: 4000000, doodadWealth: 0.0015, band: { deal: [3000000, 40000000], monthly: [-2000000, 3000000] } },
  lessonDefs: [
    { id: 'carry_trade', cat: 'world', title: 'carry', text: 'קונים היום, מאחסנים ומוכרים קדימה: כשהמחיר של מחר גבוה מספיק, הפער משלם על האחסון והמימון. אבל הגידור בבורסה דורש מזומן בכל פעם שהמחיר עולה, והבנק יכול לקצץ את הקו. בלי כרית מזומן, עסקה "נעולה" נמכרת בכוח.' },
    { id: 'counterparty', cat: 'world', title: 'סיכון צד נגדי', text: 'חוזה טוב בדיוק כמו מי שחתום עליו. קונה בדירוג נמוך משלם פרמיה גבוהה כי הוא עלול לא לשלם. מכתב אשראי מהבנק עולה מעט ומעביר את הסיכון לבנק.' },
  ],
  systems: {
    cycle: { amp: 0.6 },
    rivals: { preset: 'HARD' },
    dd: { prior: [0.30, 0.32, 0.24, 0.14], cf: 'CF_HARD', vf: 'VF_HARD', minFee: 150000,
      pool: [['tenant', 'השוכר הגדול חתם רק לשנה'], ['roof', 'הגג לא שופץ עשרים שנה'], ['books', 'הדוחות "לפי ההנהלה"'], ['permit', 'יש חריגת בנייה'], ['lien', 'יש שעבוד ישן'], ['area', 'האזור מתרוקן']] },
    focus: { scoutInspect2Mult: 0.5 },
  },
  chains: { exclude: [] },
  models: { carry: 'tanker_port', building: 'stone_block', stake: 'stone_block', side: 'stone_block', biz: 'stone_block' },
  kinds: { carry: { label: 'המטענים', debtLabel: 'קו אשראי' }, building: { label: 'נכס', debtLabel: 'משכנתא' }, side: { label: 'עסק צדדי', debtLabel: 'הלוואה' }, biz: { label: 'עסק', debtLabel: 'הלוואה' }, stake: { label: 'שותפות', debtLabel: 'הלוואה' } },
  tickers: { IDX: { ...INDEX_TICKER, model: null } },

  characters: [
    { id: 'oilTrader', gender: 'm', age: 49, family: { partner: 'married', kids: 3 }, name: 'סוחר נפט', icon: 'barrel', maxMonths: 84, stars: { t2: 72, t3: 62 },
      desc: 'יואב סוחר עשרים שנה. הבנקים סומכים עליו וקווי האשראי שלו רחבים — אבל אין לו אף מחסן משלו, וכל מחסן מוחכר עולה כל חודש.',
      pros: ['קו אשראי גדול (פי 5 מהשווי)'], cons: ['אין מחסנים משלו — 10 מוחכרים'],
      salary: 60000, cash: 1200000000,
      expenses: [['משכנתא', 12000], ['רכב', 5000], ['אוכל ושוטף', 11000], ['ילדים', 8000], ['ביטוחים ושוטף', 4000]],
      start: { own: 0, rent: 10, mult: 5, spr: 0.01 }, assets: [BOOK] },
    { id: 'shipOwner', gender: 'f', age: 55, family: { partner: 'married', kids: 2 }, name: 'בעלת הצי', icon: 'anchor', maxMonths: 84, stars: { t2: 72, t3: 62 },
      desc: 'מיכל ירשה צי ומחסנים בנמל. האחסון שלה זול — אבל המחסנים עולים כסף גם כשהם ריקים, והבנק נותן לה קו קטן יותר.',
      pros: ['16 מחסנים משלה (בלי דמי חכירה)'], cons: ['קו אשראי קטן (פי 3.5)', 'פחות מזומן'],
      salary: 50000, cash: 850000000,
      expenses: [['בית', 14000], ['רכב', 4000], ['אוכל ושוטף', 10000], ['ילדים', 6000], ['ביטוחים ושוטף', 5000]],
      start: { own: 16, rent: 0, mult: 3.5, spr: 0.015 }, assets: [BOOK] },
    { id: 'tradeFinancier', gender: 'f', age: 44, family: { partner: 'single', kids: 0 }, name: 'מממנת סחר', icon: 'bank', maxMonths: 84, stars: { t2: 72, t3: 62 },
      desc: 'נעמה ניהלה מימון סחר בבנק. אצלה הכסף הכי זול — אבל הבנק הקודם שלה מכיר אותה, והקו שלה הכי קפדני.',
      pros: ['המימון הכי זול (ריבית +0.3%)'], cons: ['קו אשראי פי 4 בלבד', '8 מחסנים מוחכרים'],
      salary: 55000, cash: 1000000000,
      expenses: [['שכירות', 9000], ['רכב', 3000], ['אוכל ושוטף', 7000], ['ביטוחים ושוטף', 3000]],
      start: { own: 0, rent: 8, mult: 4, spr: 0.003 }, assets: [BOOK] },
  ],

  starterDeal: { k: 'stock', tk: 'IDX', p: 100, n: 'קרן מדד ב־100', d: 'כסף בצד שאפשר למכור ביום אחד.' },
  deals: [
    HOME('דירה ליד הנמל', 6000000, 2500000, 14000, 'דירה בעיר הנמל.'),
    HOME('בניין משרדים קטן', 25000000, 10000000, 50000, 'בניין עם שוכרים ותיקים.'),
    HOME('מחסן קטן להשכרה', 8000000, 3500000, 18000, 'מחסן ששוכר חברת שילוח.'),
  ],
  goldenChance: 1 / 30,
  golden: [HOME('בניין מפירוק במחיר מציאה', 20000000, 8000000, 75000, 'המפרק מוכר בניין מניב ב־30% הנחה.')],

  doodads: [
    { n: 'יאכטה בנמל', aMult: 0.5, inst: true, q: 'כמה מטענים היא עולה?' },
    { n: 'כנס סוחרים בחו"ל', aMult: 0.3, q: 'רעיונות טובים — וכרטיס טיסה יקר.' },
    { n: 'ארוחת ערב עם הבנקאים', aMult: 0.25, need: true, d: 'הבנק רוצה לשמוע איך הולך.', q: 'יש הוצאות שבאות עם התפקיד.' },
    { n: 'שעון זהב', aMult: 0.3, q: 'הוא לא מודד את העקומה.' },
    { n: 'מסיבה לצוות הנמל', aMult: 0.2, need: true, d: 'הצוות עבד שבועיים בלי הפסקה.', q: 'הוצאה שבאה עם התפקיד.' },
  ],

  market: [
    { mk: 'canal', n: 'תעלה חסומה', d: 'אונייה תקועה בתעלה: שלושה חודשים דמי החכירה של המחסנים כפולים.', q: 'עלות קבועה שקופצת אוכלת את כל הפער.' },
    { mk: 'sanctions', n: 'סנקציות', d: 'אחד הקונים הוקפא: חוזים איתו בלי מכתב אשראי לא ישולמו.', q: 'חוזה טוב בדיוק כמו מי שחתום עליו.' },
    { mk: 'glut', n: 'עודף במחסנים בעולם', d: 'עודף גדול באחת הסחורות: המחיר של מחר גבוה בהרבה מהיום.', q: 'עודף היצע הוא הזמן של ה־carry.' },
    { mk: 'shock', n: 'הלם היצע', d: 'מחסור פתאומי באחת הסחורות: המחיר קופץ ב־12% עד 32%, והגידור בבורסה דורש ביטחונות.', q: 'מי שמוכר קדימה משלם ביטחונות כשהמחיר עולה — גם אם המטען שלו שווה יותר.' },
    { mk: 'fraud', n: 'קבלות מחסן מזויפות', d: 'מתברר שאחד הקונים בדירוג נמוך זייף קבלות. חוזים איתו בלי מכתב אשראי לא ישולמו.', q: 'דירוג נמוך הוא אזהרה, לא רק פרמיה.' },
    { mk: 'squeeze', n: 'מחסור בדולרים', d: 'הבנקים מקצצים קווי אשראי ל־60% לארבעה חודשים, והדולר מתחזק.', q: 'המימון יכול להיעלם בדיוק כשצריך אותו.' },
    { mk: 'rateUp', n: 'הריבית בעולם עולה', d: 'המימון על קו האשראי יקר יותר.', q: 'ריבית גבוהה מצמצמת את הפער.' },
    { mk: 'rateDown', n: 'הריבית בעולם יורדת', d: 'המימון זול יותר.', q: 'ריבית נמוכה מגדילה את הפער.' },
  ],
  crises: [
    { n: 'תביעה של חברת שילוח', d: 'חברת שילוח תובעת על עיכוב. פשרה עולה כסף.', cash: -1500000, cashLabel: 'פשרה בתביעה' },
    { n: 'תקלה במערכות', d: 'פריצה למערכות של בית המסחר. התיקון עולה כסף.', cash: -800000, cashLabel: 'תיקון מערכות' },
    { noSalary: true, n: 'חודש בלי משכורת', d: 'הדירקטוריון הקפיא את המשכורת שלך החודש.' },
  ],
  mystery: [
    { w: 8, kind: 'cash', amount: 1500000, title: 'החזר מכס', text: 'קיבלת החזר מכס על משלוח ישן: ₪1,500,000.', after: 'החזר הוא לא הכנסה קבועה.' },
    { w: 6, kind: 'cash', amount: -800000, title: 'קנס בנמל', text: 'קנס על עיכוב פריקה: ₪800,000.', after: 'גם זמן בנמל עולה כסף.' },
    { w: 3, kind: 'golden', title: 'טלפון מהמפרק' },
    { w: 4, kind: 'quiz', title: 'שאלת אבא עשיר', text: 'קנית מטען ב־100 ומכרת אותו קדימה ב־106. המחיר קפץ ל־115. מה קורה לקופה שלך היום?', answers: ['כלום — המטען שווה יותר', 'יוצא ממנה מזומן: הגידור בבורסה דורש ביטחונות על העלייה', 'נכנס אליה מזומן'], correct: 1, reward: 'lesson', lesson: 'carry_trade', explain: 'המטען שווה יותר, אבל הוא במחסן. הגידור דורש מזומן עכשיו. לכן משאירים כרית.' },
    { w: 4, kind: 'quiz', title: 'שאלת אבא עשיר', text: 'קונה בדירוג C מציע 5.5% מעל הבורסה. מה כדאי לבדוק?', answers: ['כלום — פרמיה גבוהה היא רווח', 'מה קורה אם הוא לא משלם, וכמה עולה מכתב אשראי', 'רק את מחיר הנפט'], correct: 1, reward: 'lesson', lesson: 'counterparty', explain: 'פרמיה גבוהה היא המחיר של הסיכון שהוא לא ישלם. מכתב אשראי מעביר את הסיכון לבנק.' },
  ],
  mentor: {
    ...MENTOR,
    start: 'התפקיד שלך: {who}. כאן היעד: {goal}. כל חודש עכשיו: {cf}.',
    payday0: 'הפער בין היום למחר הוא הרווח — אם העקומה, הקונה והבנק מחזיקים.',
    dealAsk: ['מה קורה לעסקה אם המחיר קופץ מחר?'],
    buyGood: 'הכנסה בחודש רגיל: {cf}.',
    regime: '{n}: {label}.',
    margin: 'קריאת ביטחונות: {amt} על הגידור. המטען שווה יותר — אבל הוא במחסן.',
    forced: 'לא היה מספיק מזומן לביטחונות, או שהבנק קיצץ את הקו: מטענים נמכרו בכוח, בהנחה.',
    cpDefault: '{b} לא שילם. המטען נמכר בשוק בהנחה.',
    cut: 'הבנקים מקצצים קווים.',
    offerAsk: 'מי עוד צריך לעמוד בהבטחה כדי שהעסקה הזאת תרוויח?',
    lostTime: 'נגמר הזמן — הגעת ל־{pct} מהיעד. כאן מנצחים כשקונים רק כשהפער משלם על האחסון והמימון, ומשאירים מזומן לביטחונות.',
    won: 'בית מסחר של ₪4 מיליארד — ושנתיים בלי שאף עסקה נסגרה בכוח.',
  },
};
