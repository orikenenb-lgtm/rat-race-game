// מסלול חיים — the reference scene "הזדמנות עסקית — חנות ראשונה": numbers and texts. DATA ONLY.
// Texts may carry form tokens (lang.js): {g:זכר|נקבה|ניטרלי} = the player, {g.owner:זכר|נקבה} = the owner of this shop;
// scenes/shop.js resolves them before anything reaches a view.
// GAME ASSUMPTIONS: synthetic, internally consistent figures for a very small neighbourhood shop in an Israel-like setting.
// They are not market data, not legal and not tax advice. Amounts in whole ₪ at the start price level; rates in bp.
// Ranges are [lo, hi, step]. docs/life-sim/03-ECONOMY.md §15 explains the model and shows the measured 500-seed table.
export const SHOP = Object.freeze({
  // --- the four kinds of first shop: monthly turnover, cost of goods (share of turnover), rent, a part-time worker, other costs
  types: Object.freeze([
    { id: 'kiosk', w: 3, name: 'קיוסק שכונתי', rev: [18000, 34000, 500], cogsBp: [6400, 7000, 50], rent: [1600, 2600, 100], wages: [2800, 3800, 100], other: [500, 900, 50], equip: [3000, 8000, 500] },
    { id: 'flowers', w: 2, name: 'חנות פרחים קטנה', rev: [14000, 26000, 500], cogsBp: [4800, 5600, 50], rent: [1800, 3000, 100], wages: [2400, 3400, 100], other: [600, 1000, 50], equip: [3000, 7000, 500] },
    { id: 'phones', w: 2, name: 'דוכן אביזרים ותיקוני טלפונים', rev: [12000, 24000, 500], cogsBp: [3500, 4500, 50], rent: [2000, 3400, 100], wages: [3400, 4600, 100], other: [500, 900, 50], equip: [2500, 6000, 500] },
    { id: 'toys', w: 3, name: 'חנות צעצועים וכלי כתיבה', rev: [16000, 30000, 500], cogsBp: [5500, 6200, 50], rent: [2200, 3400, 100], wages: [2600, 3600, 100], other: [500, 900, 50], equip: [2500, 6500, 500] },
  ]),
  owners: Object.freeze([{ name: 'יוסי', g: 'm' }, { name: 'מרים', g: 'f' }, { name: 'אברהם', g: 'm' }, { name: 'רותי', g: 'f' }, { name: 'סמיר', g: 'm' }, { name: 'לאה', g: 'f' }, { name: 'בוריס', g: 'm' }, { name: 'נועה', g: 'f' }]),
  // --- how the owner presents the numbers: the bias of the turnover he states against the true one (bp of the true turnover)
  honesty: Object.freeze([
    { id: 'straight', w: 35, biasBp: [-300, 300, 50] },      // tells it as it is
    { id: 'modest', w: 12, biasBp: [-1200, -500, 50] },      // keeps poor records, states less than there is
    { id: 'rosy', w: 35, biasBp: [600, 1600, 50] },          // remembers the good months
    { id: 'hiding', w: 18, biasBp: [1500, 3000, 50] },       // knows what he is doing
  ]),
  // --- why the shop is for sale, and with it the lowest price the owner would take (bp of the asking price) and his patience
  reasons: Object.freeze([
    { id: 'retire', w: 28, floorBp: [8000, 9200, 50], patience: [2, 3], text: '{g.owner:יוצא|יוצאת} לפנסיה', say: 'אני {g.owner:יוצא|יוצאת} לפנסיה.' },
    { id: 'move', w: 20, floorBp: [7000, 8600, 50], patience: [2, 4], text: '{g.owner:עובר|עוברת} לגור בעיר אחרת', say: 'אני {g.owner:עובר|עוברת} לגור בעיר אחרת.' },
    { id: 'tired', w: 24, floorBp: [7600, 9000, 50], patience: [2, 3], text: '{g.owner:התעייף|התעייפה} אחרי הרבה שנים', say: 'התעייפתי, אחרי הרבה שנים כאן.' },
    { id: 'debt', w: 14, floorBp: [6400, 8000, 50], patience: [3, 4], text: '{g.owner:צריך|צריכה} כסף מהר כדי לסגור חובות', say: 'אני {g.owner:צריך|צריכה} כסף מהר, כדי לסגור חובות.' },
    { id: 'failing', w: 14, floorBp: [6000, 7800, 50], patience: [3, 4], text: 'העסק נחלש ו{g.owner:הוא|היא} רוצה לצאת', say: 'העסק נחלש, ואני רוצה לצאת.' },
  ]),
  // --- the asking price: stock + equipment + goodwill (months of the STATED monthly profit); never below `minAsk`
  price: { stockBp: [4000, 8000, 500], goodwillMonths: [9, 18], minAsk: 14000, roundTo: 500, floorMinBp: 4000, insultBp: 6000,
    // an offer under `insultBp` of the asking price is an insult. What it risks is a RULE the player is told before offering:
    // endBp of the owners stop bargaining on the spot (the standing price stays), hardenBp raise their lowest price by
    // shiftBp of the asking price, the rest only lose patience (twice as fast). Which owner this is was fixed with the shop.
    insult: { endBp: 2500, hardenBp: 5000, shiftBp: 500 },
    // a counter-offer never goes all the way down: it stays this far (bp of the asking price, fixed per owner) above the
    // owner's lowest price — so a refusal shows a range, never the exact number
    counterPadBp: [200, 800, 50] },
  // --- facts behind the counter
  lease: { monthsLeft: [3, 30], rise: [{ w: 45, bp: [0, 500, 100] }, { w: 55, bp: [800, 2500, 100] }], concedeMonths: 3 },
  equip: [{ id: 'good', w: 45, cost: null, inDays: null }, { id: 'worn', w: 35, cost: [2500, 5000, 100], inDays: [300, 600] }, { id: 'failing', w: 20, cost: [4000, 9000, 100], inDays: [60, 240] }],
  equipConcedeBp: 5000,                                        // a checked repair bill takes half of itself off the owner's lowest price
  area: [{ id: 'none', w: 60 }, { id: 'chain', w: 25, bp: [1000, 2200, 100], inDays: [120, 420] }, { id: 'anchor', w: 15, bp: [800, 1500, 100], inDays: [120, 420] }],
  areaConcedeBp: 200,                                          // a checked competitor: 2 % of the asking price
  debt: [{ w: 75, amount: null }, { w: 25, amount: [2000, 7000, 100] }], debtAfterDays: 20,
  booksConcedeBp: 5000,                                        // checked books: half of the goodwill that the overstated profit does not justify
  finance: { okBp: 7000, minDownBp: [2500, 4000, 500], months: [12, 30, 6], spreadBp: [200, 400, 50] },
  // --- time: how long the offer stands, what may change on the way (always explained), what happens after
  deadlineDays: [25, 45],
  drift: [{ id: 'none', w: 50 }, { id: 'buyer', w: 25, afterDays: [10, 18], shiftBp: 400 }, { id: 'anxious', w: 25, afterDays: [10, 18], priceBp: 600, shiftBp: -400 }],
  after: [{ id: 'sold', w: 60 }, { id: 'relist', w: 40, days: 30, priceBp: 800, shiftBp: -500 }],
  liquidationBp: [3000, 5000, 100],                            // what stock and equipment fetch if the shop is closed (bp of their value)
  cooldownDays: 60,                                            // quiet time between one offer and the next
  // --- what the player can do, what it costs and how long it takes
  inspections: Object.freeze({
    look: { fee: 0, days: 0, label: 'להסתובב בחנות ולהסתכל', anchor: 'shelves', kind: 'inspect', reveals: ['equip', 'revenue'] },
    watch: { fee: 0, days: 1, label: 'לשבת יום מול החנות ולספור לקוחות', anchor: 'street', kind: 'inspect', reveals: ['revenue', 'area'] },
    books: { fee: 900, days: 3, label: 'בדיקת הספרים אצל רואה חשבון', anchor: 'ledger', kind: 'paper', reveals: ['revenue', 'debt'] },
    lease: { fee: 600, days: 2, label: 'בדיקת חוזה השכירות אצל עורך דין', anchor: 'lease', kind: 'paper', reveals: ['lease'] },
    tech: { fee: 350, days: 1, label: 'בדיקת הציוד בידי טכנאי', anchor: 'equipment', kind: 'inspect', reveals: ['equip'] },
  }),
  lookBandBp: 2000, watchBandBp: 500,                          // how wide the turnover estimate is after looking / after a day of counting
  offerSteps: [500, 1000, 1500, 2000, 3000],                   // the ready-made lower offers (bp under the standing price)
  followUpDays: { bought: 30, declined: 21 },
  // --- running the shop once it is yours (sim/business.js)
  run: { effortBp: [8800, 10000, 10400, 10700], seasonBp: 600, breakLeaseMonths: 1 },
  horizonMonths: 24,                                           // the verdict of a deal looks two years ahead
});

export const TEXT = Object.freeze({
  title: 'הזדמנות עסקית — חנות ראשונה',
  intro: (o, shop) => `${o.name}, ${o.g === 'f' ? 'בעלת' : 'בעל'} ${shop}, ${o.g === 'f' ? 'מציעה' : 'מציע'} את העסק למכירה.`,
  questions: Object.freeze({
    reason: 'למה העסק נמכר?', revenue: 'כמה נכנס בחודש?', lease: 'מה מצב חוזה השכירות?', equip: 'מה מצב הציוד?',
    area: 'מה קורה באזור — מתחרים, שינויים?', debt: 'יש חובות לספקים?', finance: 'אפשר לשלם חלק עכשיו והשאר בתשלומים?',
  }),
  factLabels: Object.freeze({ price: 'המחיר', revenue: 'מחזור חודשי', profit: 'רווח חודשי', lease: 'חוזה השכירות', equip: 'הציוד', area: 'האזור', debt: 'חובות לספקים', reason: 'סיבת המכירה', finance: 'תשלומים', deadline: 'תוקף ההצעה', parts: 'ממה מורכב המחיר' }),
  vague: Object.freeze({
    lease: 'השכירות? בעל הבית בסדר גמור, אף פעם לא היו בעיות.', equip: 'הציוד עובד. מה שעובד — עובד.',
    area: 'האזור תמיד היה טוב לעסקים.', debt: 'עם הספקים אני {g.owner:מסתדר|מסתדרת}, {g:אל תדאג|אל תדאגי|אין מה לדאוג}.', reason: 'הגיע הזמן לשינוי, זה הכול.',
  }),
  lie: Object.freeze({
    lease: 'החוזה מסודר לשנים קדימה, בלי הפתעות.', equip: 'הציוד כמו חדש.', area: 'אין שום דבר חדש באזור.', debt: 'אין שום חובות.', reason: 'פשוט הגיע הזמן לנוח.',
  }),
  mood: Object.freeze({ calm: '{g.owner:סבלני|סבלנית}', tense: '{g.owner:מתחיל|מתחילה} לאבד סבלנות', final: 'לא {g.owner:מוכן|מוכנה} להתמקח יותר', ended: '{g.owner:נעלב|נעלבה} — אין יותר על מה לדבר במחיר', agreed: '{g.owner:מרוצה|מרוצה} מהסיכום' }),
  blocked: Object.freeze({
    closed: 'ההצעה כבר לא פתוחה.', done: 'כבר נעשה.', 'no-cash': (x) => `חסרים ${x} בחשבון.`, 'past-deadline': 'הבדיקה תסתיים אחרי שההצעה תפוג.',
    final: '{g.owner:בעל החנות לא מוכן|בעלת החנות לא מוכנה} להמשיך להתמקח. המחיר האחרון עומד.', agreed: 'כבר סיכמתם על מחיר.', 'bad-amount': 'הסכום צריך להיות בין ההצעה הנמוכה ביותר שמותרת למחיר הנוכחי.',
    'ask-first': 'קודם צריך לשאול את {g.owner:בעל|בעלת} החנות אם אפשר לשלם בתשלומים.', 'no-finance': '{g.owner:בעל החנות רוצה|בעלת החנות רוצה} את כל הסכום במזומן.',
    arrangement: 'בזמן הסדר חוב אי אפשר לקחת התחייבות חדשה.', 'has-business': 'כבר יש לך עסק פעיל.', 'no-quota': 'לא נשארו שאלות ליועץ.',
    'same-question': 'היועץ כבר ענה על השאלה הזאת — התשובה שמורה, ואין מידע חדש לשאול עליו.', ended: 'המשחק הזה הסתיים.',
  }),
});
