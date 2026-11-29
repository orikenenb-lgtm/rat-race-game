// World 25 — מגדל העולם, the finale ("המניה שלך היא גם הבטוחה שלך"). Goal (all, hold 3): your stake at a NORMAL market's price ≥ ₪10B AND control ≥ 50.1 % AND no
// division default in the last 24 paydays AND HQ liquidity ≥ 12 months of the group's debt service. CATALOG-25 §1.4 w25 / §2.2: the rule
// adapter `apex` (js/worlds/adapters/apex.js: seven light divisions from the earlier worlds, the group's own share price, your stake and
// control, a pact partner or two heirs, your shares pledged for personal loans with margin calls that sell them, group debt with guarantees
// or ring-fences, the bank division's depositors, capex, rights issues, placements, dividends) + the tile 'W' (a company for sale).
// Spec + as built: docs/full-upgrade/worlds/w25-apex.md. Every number is TUNE (gates-w25.json). Fictional only.
//
// Lazily loaded (js/worlds/index.js ensureWorld('w25')); not ranked until the DB migration. minRules 7. No content pool (legacy decks).
import { MENTOR, tilesFor, ring, INDEX_TICKER } from './common.js';
import apex from './adapters/apex.js';

const board = ring(['OWOD?LMWL', 'OMWLXO?OD', 'OWOMEODWL', 'OXMWTO?MD']); // 40 tiles, paydays on the corners, 6 × 'W' (חברה למכירה)
const TOWER = { k: 'apex', n: 'המניות שלך בקבוצה', d: 'המניות שלך לפי מחיר הבורסה היום, פחות ההלוואה האישית כנגד המניות.', cost: 0, down: 0, value: 0, cf: 0, op: { ck: 'apex' } };
const HOME = (n, cost, down, cf, d) => ({ k: 'building', n, d, cost, down, value: cost, cf });

export default {
  id: 'w25', order: 25, name: 'מגדל העולם', mechanic: 'apex', modules: ['apex'], minRules: 7, mech: [apex],
  tagline: 'קבוצה גלובלית רשומה בבורסה: בנק, ביטוח, מפעלים ופרויקטים. המניה שלך היא גם הבטוחה שלך — וגם המראה של כל טעות.',
  goalLabel: 'אחזקה של ₪10 מיליארד במחיר של שוק רגיל, שליטה של 50.1%, שנתיים בלי חטיבה שקורסת, ומזומן במטה לשנה של חוב',
  lesson: 'כשהמניה שלך היא הבטוחה שלך, כל ירידה במחיר מוכרת לך עוד מניות ומורידה את המחיר עוד. מממנים צמיחה בזהירות: מניות חדשות מדללות שליטה, חוב קבוצתי מעביר סיכון, ומשכון מניות מכה בך עצמך.',
  story: 'הגעת לפסגה: קבוצה רשומה בבורסה עם מלונות, מפעל, רשת חנויות, שדות רוח, בנק, חברת ביטוח ואפליקציה — כל אחת מעולם שכבר עברת. מחיר המניה תלוי ברווח של כולן, בחוב ובאמון של השוק. אתה יכול להשקיע בחטיבות, לגייס חוב, להנפיק מניות או לקחת הלוואה אישית כנגד המניות שלך. כל דרך עולה משהו אחר: שליטה, סיכון של כל הקבוצה, או קריאת ביטחונות שמוכרת לך מניות בדיוק כשהמחיר נמוך.',
  theme: { // legacy render fields only; the real look is WORLD_STYLE.w25 (render lane)
    sky: ['#fde68a', '#111827'], fog: '#374151', board: '#111827', boardEdge: '#d4af37', center: '#1f2937', accent: '#047857',
    light: { hemiSky: '#fde68a', hemiGround: '#111827', sun: '#fbbf24' }, decor: 'summit',
  },
  board,
  tiles: tilesFor(board, { W: { type: 'groupOffer', name: 'חברה למכירה', color: '#d4af37', ink: '#111827', icon: 'crown' }, O: { name: 'הזדמנות' }, M: { name: 'השוק' }, X: { name: 'תקלה במטה' } }),
  loan: { unit: 1000000, autoUnit: 1000000, pct: 1.1, cap: 6, bankrupt: 80 },
  creditPct: 3,
  sideReportFee: 400,
  goal: { type: 'all', hold: 3, of: [{ type: 'modValue', key: 'stakeFair', target: 10000000000, label: 'שווי האחזקה שלך (בשוק רגיל)' }, { type: 'modValue', key: 'control', target: 0.501, label: 'שליטה' },
    { type: 'noDefault', months: 24, key: 'default', label: 'חודשים בלי חטיבה שקורסת' }, { type: 'liquidity', months: 12, label: 'מזומן במטה: חודשים של החזר חוב' }] },
  maxMonths: 84,
  stars: { t2: 72, t3: 62 },
  start: {},
  doodadWealth: 0.0015,
  tipDoodad: 4000000,
  bounds: { nwMax: 50000000000, passiveMax: 300000000 },
  econ: { loanUnit: 1000000, autoUnit: 1000000, ddMinFee: 150000, sideReportFee: 400, tipDoodad: 4000000, doodadWealth: 0.0015, band: { deal: [3000000, 40000000], monthly: [-2000000, 3000000] } },
  lessonDefs: [
    { id: 'pledge_loop', cat: 'world', title: 'משכון מניות', text: 'הלוואה כנגד המניות שלך היא הזולה ביותר — עד שהמחיר יורד. אז הבנק דורש ביטחונות, מוכר מניות שלך, והמכירה עצמה מורידה את המחיר עוד. ככה ירידה קטנה הופכת לסחרור.' },
    { id: 'control_cost', cat: 'world', title: 'המחיר של שליטה', text: 'כל מניה חדשה שהחברה מנפיקה מקטינה את החלק שלך. שליטה עולה כסף: כדי לשמור עליה צריך לקנות את החלק שלך בכל הנפקה, או לממן את הצמיחה בדרך אחרת — שגם לה יש מחיר.' },
  ],
  systems: {
    cycle: { amp: 0.6 },
    rivals: { preset: 'HARD' },
    dd: { prior: [0.30, 0.32, 0.24, 0.14], cf: 'CF_HARD', vf: 'VF_HARD', minFee: 150000,
      pool: [['tenant', 'השוכר הגדול חתם רק לשנה'], ['roof', 'הגג לא שופץ עשרים שנה'], ['books', 'הדוחות "לפי ההנהלה"'], ['permit', 'יש חריגת בנייה'], ['lien', 'יש שעבוד ישן'], ['area', 'האזור מתרוקן']] },
    focus: { scoutInspect2Mult: 0.5 },
  },
  chains: { exclude: [] },
  models: { apex: 'tower_crown', building: 'stone_block', stake: 'stone_block', side: 'stone_block', biz: 'stone_block' },
  kinds: { apex: { label: 'המניות שלך', debtLabel: 'הלוואה כנגד המניות' }, building: { label: 'נכס', debtLabel: 'משכנתא' }, side: { label: 'עסק צדדי', debtLabel: 'הלוואה' }, biz: { label: 'עסק', debtLabel: 'הלוואה' }, stake: { label: 'שותפות', debtLabel: 'הלוואה' } },
  tickers: { IDX: { ...INDEX_TICKER, model: null } },

  characters: [
    { id: 'founderChair', gender: 'm', age: 68, family: { partner: 'married', kids: 3 }, name: 'המייסד', icon: 'crown', maxMonths: 84, stars: { t2: 72, t3: 62 },
      desc: 'אברהם בנה את הקבוצה מחנות אחת. יש לו 60% מהמניות — אבל חמישית מהן כבר ממושכנות בבנק, כנגד הלוואה שלקח לפני שנים.',
      pros: ['60% מהמניות'], cons: ['20% מהמניות שלו ממושכנות כבר עכשיו'],
      salary: 200000, cash: 50000000,
      expenses: [['בית', 30000], ['רכב', 8000], ['אוכל ושוטף', 15000], ['נכדים', 10000], ['ביטוחים ושוטף', 8000]],
      start: { own: 0.6, pf: 0.2 }, assets: [TOWER] },
    { id: 'heirTwins', gender: 'f', age: 41, family: { partner: 'married', kids: 2 }, name: 'התאומות היורשות', icon: 'people', maxMonths: 84, stars: { t2: 72, t3: 62 },
      desc: 'דפנה ושירה ירשו 55% מהקבוצה ומצביעות יחד. רוב הזמן הן מסכימות — אבל לא תמיד, ואחת מהן עלולה למכור חלק מהמניות שלה.',
      pros: ['55% מהמניות, בלי משכון'], cons: ['אחת האחיות עלולה למכור (לא ידוע מתי)'],
      salary: 150000, cash: 150000000,
      expenses: [['בית', 25000], ['רכב', 6000], ['אוכל ושוטף', 12000], ['ילדים', 9000], ['ביטוחים ושוטף', 6000]],
      start: { own: 0.55, twins: true }, assets: [TOWER] },
    { id: 'outsiderCeo', gender: 'm', age: 50, family: { partner: 'married', kids: 1 }, name: 'המנכ"ל מבחוץ', icon: 'briefcase', maxMonths: 84, stars: { t2: 72, t3: 62 },
      desc: 'יונתן הגיע מבחוץ עם 25% מהמניות והסכם הצבעה עם שותף שמחזיק 20% — יחד 45%, לא רוב. ויום אחד השותף יצא מההסכם.',
      pros: ['הכי הרבה מזומן אישי לקניית מניות'], cons: ['25% משלו + 20% של שותף', 'השותף ייצא (לא ידוע מתי)'],
      salary: 250000, cash: 1500000000,
      expenses: [['בית', 20000], ['רכב', 6000], ['אוכל ושוטף', 12000], ['ילדים', 6000], ['ביטוחים ושוטף', 6000]],
      start: { own: 0.25, pact: 0.2 }, assets: [TOWER] },
  ],

  starterDeal: { k: 'stock', tk: 'IDX', p: 100, n: 'קרן מדד ב־100', d: 'כסף בצד שאפשר למכור ביום אחד.' },
  deals: [
    HOME('דירה במגדל', 6000000, 2500000, 14000, 'דירה בקומה גבוהה.'),
    HOME('בניין משרדים קטן', 25000000, 10000000, 50000, 'בניין עם שוכרים ותיקים.'),
    HOME('חנות בלובי', 8000000, 3500000, 18000, 'חנות עם שוכר רשת.'),
  ],
  goldenChance: 1 / 30,
  golden: [HOME('בניין מפירוק במחיר מציאה', 20000000, 8000000, 75000, 'המפרק מוכר בניין מניב ב־30% הנחה.')],

  doodads: [
    { n: 'מטוס פרטי', aMult: 0.5, inst: true, q: 'כמה מניות הוא עולה?' },
    { n: 'כנס משקיעים בחו"ל', aMult: 0.3, q: 'רעיונות טובים — וכרטיס טיסה יקר.' },
    { n: 'ארוחת ערב עם הדירקטוריון', aMult: 0.25, need: true, d: 'הדירקטוריון רוצה לשמוע על התוכנית.', q: 'יש הוצאות שבאות עם התפקיד.' },
    { n: 'שעון זהב', aMult: 0.3, q: 'הוא לא מודד את המחיר של המניה.' },
    { n: 'מסיבה לעובדי המטה', aMult: 0.2, need: true, d: 'המטה עבד שבועיים בלי הפסקה.', q: 'הוצאה שבאה עם התפקיד.' },
  ],

  market: [
    { mk: 'storm', n: 'סערה בכל השווקים', d: 'כל החטיבות מרוויחות 10% פחות, והשוק יורד.', q: 'בקבוצה גדולה, סערה פוגעת בכולם באותו זמן.' },
    { mk: 'short', n: 'דוח של מוכר בחסר', d: 'קרן פרסמה דוח שלילי על הקבוצה: האמון במניה יורד לחצי שנה.', q: 'כשהמניה שלך היא הבטוחה שלך, דוח כזה פוגע בך פעמיים.' },
    { mk: 'downgrade', n: 'הורדת דירוג', d: 'חברת הדירוג מורידה את התחזית: המניה יורדת מעט.', q: 'דירוג נמוך מייקר כל חוב — ומבריח מפקידים מהבנק.' },
    { mk: 'antitrust', n: 'רשות התחרות', d: 'הרשות מחייבת למכור את אחת החטיבות. הכסף נכנס למטה.', q: 'לפעמים מוכרים לא כי רוצים.' },
    { mk: 'activist', n: 'משקיע אקטיביסט', d: 'משקיע גדול קונה מניות ודורש שינויים: האמון עולה מעט.', q: 'לחץ מבחוץ יכול גם לעזור.' },
    { mk: 'boom', n: 'שוק עולה', d: 'המשקיעים אופטימיים: המכפילים עולים.', q: 'שוק עולה הוא זמן טוב לגייס — ולא לשכוח שהוא לא נשאר.' },
  ],
  crises: [
    { n: 'תביעה נגד המטה', d: 'תביעה של ספק. הפשרה יוצאת מהכיס שלך.', cash: -1500000, cashLabel: 'פשרה בתביעה' },
    { n: 'תקלה במערכות', d: 'פריצה למערכות המטה. התיקון עולה כסף.', cash: -800000, cashLabel: 'תיקון מערכות' },
    { noSalary: true, n: 'חודש בלי משכורת', d: 'הדירקטוריון הקפיא את המשכורת שלך החודש.' },
  ],
  mystery: [
    { w: 8, kind: 'cash', amount: 1500000, title: 'החזר מס', text: 'קיבלת החזר מס: ₪1,500,000.', after: 'החזר הוא לא הכנסה קבועה.' },
    { w: 6, kind: 'cash', amount: -800000, title: 'קנס מהרשות', text: 'קנס על דיווח מאוחר לבורסה: ₪800,000.', after: 'חברה רשומה מדווחת בזמן.' },
    { w: 3, kind: 'golden', title: 'טלפון מהמפרק' },
    { w: 4, kind: 'quiz', title: 'שאלת אבא עשיר', text: 'לקחת הלוואה כנגד המניות שלך. המחיר יורד 20%. מה הבנק עושה?', answers: ['כלום', 'דורש ביטחונות, ואם אין — מוכר מניות שלך, והמחיר יורד עוד', 'מוריד לך ריבית'], correct: 1, reward: 'lesson', lesson: 'pledge_loop', explain: 'המכירה בכוח מורידה את המחיר, וזה מביא עוד קריאה. ככה נוצר סחרור.' },
    { w: 4, kind: 'quiz', title: 'שאלת אבא עשיר', text: 'יש לך 52% מהקבוצה. היא מנפיקה 10% מניות חדשות ואתה לא קונה מהן. כמה יש לך עכשיו?', answers: ['52%', 'בערך 47% — איבדת את השליטה', '62%'], correct: 1, reward: 'lesson', lesson: 'control_cost', explain: '52 מתוך 110 זה בערך 47%. כדי לשמור על השליטה קונים את החלק שלך בהנפקה.' },
  ],
  mentor: {
    ...MENTOR,
    start: 'התפקיד שלך: {who}. כאן היעד: {goal}.',
    payday0: 'כל דרך לממן צמיחה עולה משהו אחר: שליטה, סיכון לכל הקבוצה, או סיכון למניות שלך.',
    dealAsk: ['מאיפה הכסף — ממך, מהמטה או מבעלי המניות?'],
    buyGood: 'הכנסה בחודש רגיל: {cf}.',
    regime: 'בשוק: {label}.',
    call: 'קריאת ביטחונות: המניות הממושכנות שוות פחות. הבנק מוכר מניות שלך — והמחיר יורד עוד.',
    default: '{n} לא עמדה בחוב שלה ועברה לנושים.',
    run: 'הדירוג ירד: מפקידים מושכים כסף מהבנק של הקבוצה.',
    pactExit: 'השותף שלך יצא מהסכם ההצבעה: השליטה שלך ירדה.',
    discord: 'אחת האחיות לא הסכימה ומכרה חלק מהמניות שלה.',
    offerAsk: 'מאיפה הכסף — ממך, מהמטה או מבעלי המניות?',
    lostTime: 'נגמר הזמן — הגעת ל־{pct} מהיעד. כאן מנצחים כשמממנים צמיחה בלי לאבד שליטה, בלי לסכן את כל הקבוצה ובלי לתת למחיר המניה לבחור בשבילך.',
    won: 'המגדל שלך: ₪10 מיליארד, שליטה, ושנתיים בלי שאף חטיבה קרסה. מכאן — הכלכלה הפתוחה.',
  },
};
