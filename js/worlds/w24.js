// World 24 — אוצר המדינה ("מדינת אי בדיונית: ריבית מול צמיחה, ואמון"). Goal (all, hold 3): GDP per resident ≥ +25 % AND debt / GDP ≤ 60 %
// AND a rating ≥ A AND satisfaction ≥ 50. CATALOG-25 §1.4 w24 / §2.1: the new world module `public` (js/worlds/mech/public.js: the
// levers — taxes, services, transfers —, programmes with lags, the global regime, the fiscal impulse, bonds that roll over at the world
// rate + a spread, credibility and an announced fiscal rule, state companies, a sovereign fund, the global fund's programme) + the tile 'W'
// (an offer to the state). Spec + as built: docs/full-upgrade/worlds/w24-public.md. Every number is TUNE (gates-w24.json).
// FICTIONAL ONLY and NEUTRAL: no real country, party, person or ideology; every lever shows both of its costs; no text says which policy is
// right (validator N-neutral, tools/data/neutral-words.txt).
//
// Lazily loaded (js/worlds/index.js ensureWorld('w24')); not ranked until the DB migration. minRules 7. No content pool (legacy decks).
import { MENTOR, tilesFor, ring, INDEX_TICKER } from './common.js';
import pub from './mech/public.js';

const board = ring(['OWOD?LMWL', 'OMWLXO?OD', 'OWOMEODWL', 'OXMWTO?MD']); // 40 tiles, paydays on the corners, 6 × 'W' (הצעה למדינה)
const HOME = (n, cost, down, cf, d) => ({ k: 'building', n, d, cost, down, value: cost, cf });

export default {
  id: 'w24', order: 24, name: 'אוצר המדינה', mechanic: 'public', modules: ['public'], minRules: 7, mech: [pub],
  tagline: 'אתה שר האוצר של מדינת אי קטנה ובדיונית. מדינה לא פושטת רגל כמו עסק — אבל הריבית שהעולם דורש אומרת לך כמה מאמינים לך.',
  goalLabel: 'תוצר לתושב +25%, חוב עד 60% מהתוצר, דירוג A ומעלה, ושביעות רצון 50 ומעלה',
  lesson: 'גירעון מחזיר את עצמו רק כשהצמיחה גבוהה מהריבית. אמון נבנה כשעומדים במה שהכרזת, ונשבר מהר. וכל מנוף עולה משהו: במספרים, בצמיחה או בשביעות הרצון.',
  story: 'מינו אותך לשר האוצר של אי־אלמוגה, מדינת אי קטנה ובדיונית. יש לך שלושה מנופים — מסים, שירותים וקצבאות — ותוכניות חינוך ותשתיות שמשלמות רק אחרי שנים. החוב מתגלגל בריבית שהעולם דורש, והיא עולה כשהחוב והגירעון גדלים או כשלא מאמינים לך. אתה יכול להכריז על כלל לגירעון: שמירה עליו בונה אמון, שבירה שלו מורידה אותו. היעד: תוצר לתושב גבוה ב־25%, חוב של עד 60% מהתוצר, דירוג A ותושבים שמרוצים לפחות במידה.',
  theme: { // legacy render fields only; the real look is WORLD_STYLE.w24 (render lane)
    sky: ['#e0f2fe', '#0f766e'], fog: '#fde7c8', board: '#fde7c8', boardEdge: '#0f766e', center: '#f8fafc', accent: '#0f766e',
    light: { hemiSky: '#e0f2fe', hemiGround: '#a16207', sun: '#fef3c7' }, decor: 'capitol',
  },
  board,
  tiles: tilesFor(board, { W: { type: 'stateOffer', name: 'הצעה למדינה', color: '#0f766e', ink: '#ffffff', icon: 'columns' }, O: { name: 'הזדמנות' }, M: { name: 'העולם' }, X: { name: 'תקלה במשרד' } }),
  loan: { unit: 100000, autoUnit: 100000, pct: 1.1, cap: 6, bankrupt: 80 },
  creditPct: 3,
  sideReportFee: 400,
  goal: { type: 'all', hold: 3, of: [{ type: 'modValue', key: 'gdpPerRes', target: 1.25, label: 'תוצר לתושב (פי)' }, { type: 'modValue', key: 'debtGdp', target: 0.6, cmp: 'le', label: 'חוב לתוצר' },
    { type: 'modValue', key: 'rating', target: 4, label: 'דירוג (A = 4)' }, { type: 'modValue', key: 'satisfaction', target: 50, label: 'שביעות רצון' }] },
  maxMonths: 84,
  stars: { t2: 72, t3: 62 },
  start: {},
  doodadWealth: 0.002,
  tipDoodad: 20000,
  bounds: { nwMax: 1000000000, passiveMax: 10000000 },
  econ: { loanUnit: 100000, autoUnit: 100000, ddMinFee: 5000, sideReportFee: 400, tipDoodad: 20000, doodadWealth: 0.002, band: { deal: [300000, 4000000], monthly: [-200000, 300000] } },
  lessonDefs: [
    { id: 'r_vs_g', cat: 'world', title: 'ריבית מול צמיחה', text: 'יחס החוב לתוצר יורד כשהתוצר גדל מהר יותר מהריבית על החוב, וגדל כשהריבית גבוהה מהצמיחה. גירעון שמביא צמיחה יכול להחזיר את עצמו; גירעון בזמן שהריבית גבוהה מהצמיחה רק מגדיל את החוב — והריבית עולה אחריו.' },
    { id: 'credibility', cat: 'world', title: 'אמינות', text: 'מי שמלווה למדינה מסתכל גם על המספרים וגם על ההבטחות. כלל שהוכרז ונשמר מוריד את הריבית; כלל שנשבר מעלה אותה יותר מאשר אם לא היה כלל בכלל. גם שינוי כיוון הלוך וחזור מוריד אמון.' },
  ],
  systems: {
    cycle: { amp: 0.4 },
    rivals: { preset: 'HARD' },
    dd: { prior: [0.30, 0.32, 0.24, 0.14], cf: 'CF_HARD', vf: 'VF_HARD', minFee: 5000,
      pool: [['tenant', 'השוכר חתם רק לשנה'], ['roof', 'הגג לא שופץ עשרים שנה'], ['books', 'הדוחות "לפי ההנהלה"'], ['permit', 'יש חריגת בנייה'], ['lien', 'יש שעבוד ישן'], ['area', 'האזור מתרוקן']] },
    focus: { scoutInspect2Mult: 0.5 },
  },
  chains: { exclude: [] },
  models: { building: 'stone_block', stake: 'stone_block', side: 'stone_block', biz: 'stone_block' },
  kinds: { building: { label: 'נכס', debtLabel: 'משכנתא' }, side: { label: 'עסק צדדי', debtLabel: 'הלוואה' }, biz: { label: 'עסק', debtLabel: 'הלוואה' }, stake: { label: 'שותפות', debtLabel: 'הלוואה' } },
  tickers: { IDX: { ...INDEX_TICKER, model: null } },

  characters: [
    { id: 'economist', gender: 'f', age: 52, family: { partner: 'married', kids: 2 }, name: 'כלכלנית', icon: 'chart', maxMonths: 84, stars: { t2: 72, t3: 62 },
      desc: 'אורית לימדה מאקרו עשרים שנה. היא רואה בדיוק כמה כל שקל של גירעון מזיז את הצמיחה עכשיו — אבל אף אחד עוד לא יודע אם להאמין לה.',
      pros: ['רואה את המכפיל המדויק של כל שינוי בתקציב'], cons: ['אמון רגיל (50)'],
      salary: 45000, cash: 300000,
      expenses: [['משכנתא', 9000], ['רכב', 3000], ['אוכל ושוטף', 9000], ['ילדים', 5000], ['ביטוחים ושוטף', 3000]],
      start: { debt: 0.7, cred: 50, sat: 52, see: true } },
    { id: 'formerBanker', gender: 'm', age: 57, family: { partner: 'married', kids: 3 }, name: 'בנקאי לשעבר', icon: 'bank', maxMonths: 84, stars: { t2: 72, t3: 62 },
      desc: 'רמי ניהל בנק גדול. השווקים מכירים אותו, אז הריבית מתחילה נמוכה — אבל הוא קיבל חוב גבוה יותר, ושביעות הרצון קצת מתחת לממוצע.',
      pros: ['אמון גבוה בהתחלה (70): ריבית נמוכה'], cons: ['חוב 75% מהתוצר', 'שביעות רצון 50'],
      salary: 45000, cash: 600000,
      expenses: [['בית', 12000], ['רכב', 4000], ['אוכל ושוטף', 10000], ['ילדים', 7000], ['ביטוחים ושוטף', 4000]],
      start: { debt: 0.75, cred: 70, sat: 50 } },
    { id: 'reformer', gender: 'f', age: 39, family: { partner: 'single', kids: 0 }, name: 'רפורמטורית', icon: 'spark', maxMonths: 84, stars: { t2: 72, t3: 62 },
      desc: 'נגה הגיעה עם הרבה תמיכה מהתושבים — אבל גם עם חוב של 90% מהתוצר שהשאירו לה.',
      pros: ['שביעות רצון גבוהה (72)'], cons: ['חוב 90% מהתוצר'],
      salary: 45000, cash: 200000,
      expenses: [['שכירות', 7000], ['רכב', 2500], ['אוכל ושוטף', 6000], ['ביטוחים ושוטף', 2500]],
      start: { debt: 0.9, cred: 50, sat: 72 } },
  ],

  starterDeal: { k: 'stock', tk: 'IDX', p: 100, n: 'קרן מדד ב־100', d: 'כסף בצד שאפשר למכור ביום אחד.' },
  deals: [
    HOME('דירה קטנה להשכרה', 1200000, 400000, 3500, 'דירה בעיר הבירה.'),
    HOME('חנות קטנה', 2000000, 700000, 6000, 'חנות עם שוכר ותיק.'),
    HOME('דירה ליד הים', 1800000, 600000, 5000, 'דירה לחופשות.'),
  ],
  goldenChance: 1 / 30,
  golden: [HOME('דירה מפירוק במחיר מציאה', 1500000, 500000, 9000, 'המפרק מוכר דירה מניבה ב־30% הנחה.')],

  doodads: [
    { n: 'חליפה לטקס', aMult: 0.3, need: true, d: 'יש טקס של יום העצמאות של האי.', q: 'הוצאה שבאה עם התפקיד.' },
    { n: 'שעון יקר', aMult: 0.4, q: 'הוא לא מודד את הגירעון.' },
    { n: 'חופשה באי השכן', aMult: 0.3, q: 'נחמד — וכרטיס טיסה יקר.' },
    { n: 'ארוחת ערב עם השגרירים', aMult: 0.25, need: true, d: 'השגרירים רוצים לשמוע על התקציב.', q: 'יש הוצאות שבאות עם התפקיד.' },
  ],

  market: [
    { mk: 'recession', n: 'מיתון בעולם', d: 'הביקוש לייצוא של האי יורד. הצמיחה נחלשת עד שהעולם יתאושש.', q: 'במיתון, כל שינוי בתקציב משפיע על הצמיחה יותר מהרגיל — לשני הכיוונים.' },
    { mk: 'disaster', n: 'סערה גדולה', d: 'סערה פוגעת באי: הוצאה חד־פעמית של 2% מהתוצר, ותוכנית בבנייה נעצרת לשלושה חודשים.', q: 'אירוע כזה הוא בדיוק הסיבה שמדינות משאירות מרווח.' },
    { mk: 'tourism', n: 'שנת תיירות', d: 'התיירים מגיעים: התוצר עולה ב־1%.', q: 'מזל טוב הוא לא תוכנית — אבל אפשר להשתמש בו.' },
    { mk: 'exports', n: 'מחיר הייצוא עולה', d: 'המחיר של מה שהאי מוכר לעולם עולה: הצמיחה מתחזקת.', q: 'כשהשנים טובות, השאלה היא מה עושים עם העודף.' },
    { mk: 'tantrum', n: 'בהלה בשוק האג"ח', d: 'המשקיעים בעולם נלחצים: חצי שנה הריבית על אג"ח חדש גבוהה ב־1.5%.', q: 'חוב גבוה הופך כל בהלה ליקרה יותר.' },
    { mk: 'ageing', n: 'האוכלוסייה מזדקנת', d: 'יותר פנסיונרים: הקצבאות עולות והצמיחה יורדת מעט — לתמיד.', q: 'יש שינויים שלא חולפים, ואת התקציב צריך להתאים אליהם.' },
    { mk: 'rateUp', n: 'הריבית בעולם עולה', d: 'החוב שמתגלגל עכשיו יקר יותר.', q: 'הריבית בעולם היא לא בשליטתך — מבנה החוב כן.' },
    { mk: 'rateDown', n: 'הריבית בעולם יורדת', d: 'החוב שמתגלגל עכשיו זול יותר.', q: 'ריבית נמוכה עוזרת רק לחוב שמתגלגל בזמן הזה.' },
  ],
  crises: [
    { n: 'תביעה נגד המשרד', d: 'ספק תובע את המשרד. הפשרה יוצאת מהכיס שלך כשר.', cash: -15000, cashLabel: 'פשרה בתביעה' },
    { n: 'תקלה במחשב', d: 'המחשב שלך התקלקל. תיקון.', cash: -6000, cashLabel: 'תיקון' },
    { noSalary: true, n: 'חודש בלי משכורת', d: 'משכורות השרים הוקפאו החודש.' },
  ],
  mystery: [
    { w: 8, kind: 'cash', amount: 15000, title: 'פרס ספרות', text: 'הספר שכתבת זכה בפרס: ₪15,000.', after: 'פרס הוא לא הכנסה קבועה.' },
    { w: 6, kind: 'cash', amount: -8000, title: 'קנס חניה', text: 'חנית ליד הפרלמנט: ₪8,000 (כולל הגרר).', after: 'גם שרים משלמים קנסות.' },
    { w: 3, kind: 'golden', title: 'טלפון מהמפרק' },
    { w: 4, kind: 'quiz', title: 'שאלת אבא עשיר', text: 'החוב הוא 80% מהתוצר. הריבית על החוב 5%, והתוצר גדל ב־3% בשנה. התקציב מאוזן לפני הריבית. מה קורה ליחס החוב?', answers: ['יורד', 'עולה: הריבית גבוהה מהצמיחה', 'לא זז'], correct: 1, reward: 'lesson', lesson: 'r_vs_g', explain: 'כשהריבית גבוהה מהצמיחה, החוב גדל מהר יותר מהתוצר — גם בלי גירעון לפני הריבית.' },
    { w: 4, kind: 'quiz', title: 'שאלת אבא עשיר', text: 'מדינה הכריזה על כלל לגירעון ושברה אותו. מה קורה בדרך כלל לריבית שהיא משלמת?', answers: ['יורדת', 'עולה: מי שמלווה מאמין לה פחות', 'לא משתנה'], correct: 1, reward: 'lesson', lesson: 'credibility', explain: 'הבטחה שנשברה עולה באמון — ואמון נמוך עולה בריבית.' },
  ],
  mentor: {
    ...MENTOR,
    start: 'התפקיד שלך: {who}. כאן היעד: {goal}.',
    payday0: 'כל מנוף עולה משהו. תסתכל מה הוא עושה לחוב, לצמיחה ולשביעות הרצון — ומה העולם עושה באותו זמן.',
    dealAsk: ['מה זה עושה לתקציב היום, ומה בעוד שנתיים?'],
    buyGood: 'הכנסה בחודש רגיל: {cf}.',
    regime: 'בעולם: {label}.',
    ruleKept: 'הכלל נשמר: האמון עולה.',
    ruleBroken: 'הכלל שהכרזת עליו נשבר: האמון ירד, והריבית שהעולם דורש עלתה.',
    tantrum: 'בהלה בשוק האג"ח.',
    hub: 'חברות טכנולוגיה פותחות מרכז באי: הצמיחה עולה.',
    offerAsk: 'מה זה נותן היום, ומה זה עולה בשנים הבאות?',
    lostTime: 'נגמר הזמן — הגעת ל־{pct} מהיעד. כאן כל ארבעת המספרים צריכים להחזיק ביחד: צמיחה, חוב, דירוג ושביעות רצון.',
    won: 'האי צומח, החוב בשליטה, הדירוג A והתושבים מרוצים — ארבעה מספרים ביחד.',
  },
};
