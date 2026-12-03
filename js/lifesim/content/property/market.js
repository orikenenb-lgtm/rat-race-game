// מסלול חיים — the first property (brief v2 §17 "נדל"ן: רכישה, מימון, תחזוקה, שוכרים, תקופות ריקות ומכירה שאינה מיידית").
// DATA ONLY. GAME ASSUMPTIONS: synthetic, internally consistent numbers in an Israel-like setting — NOT real prices, NOT the
// real purchase tax, mortgage rules or rent tax (those are simplified into single rates and marked as assumptions on the
// screens). Amounts in whole ₪ (or whole € for a property abroad) at the start price level. The rules are in sim/property.js.
export const PROPERTY = Object.freeze({
  kinds: Object.freeze({
    // a storage unit: cheap enough for a first purchase, low upkeep, short empty periods
    storage: { name: 'מחסן להשכרה', country: 'il', cur: 'ILS', price: [46000, 78000, 1000], yieldBp: [780, 960, 20], repairBp: 250, repair: [300, 1400, 50], insureBp: 20, vacantCost: 90,
      minDownBp: 5000, maxMonths: 96, findBp: { boom: 8000, normal: 7000, slow: 5500 }, defectBp: 2500, defect: [800, 3000, 100], inspect: 350, places: ['באזור התעשייה', 'ליד התחנה המרכזית', 'בשכונה החדשה'] },
    // a one-room flat in a small town
    studio: { name: 'דירת חדר', country: 'il', cur: 'ILS', price: [248000, 362000, 2000], yieldBp: [560, 700, 20], repairBp: 800, repair: [600, 4200, 100], insureBp: 15, vacantCost: 420,
      minDownBp: 2500, maxMonths: 240, findBp: { boom: 7000, normal: 5500, slow: 4000 }, defectBp: 3500, defect: [3000, 12000, 500], inspect: 1400, places: ['בעיירה בדרום', 'בעיר קטנה בצפון', 'ליד המכללה'] },
    // chapter 3: a small flat abroad, priced and rented in euro (no local mortgage for a foreign buyer in this game)
    flat_pt: { name: 'דירה קטנה בפורטוגל', country: 'pt', cur: 'EUR', price: [52000, 84000, 1000], yieldBp: [620, 800, 20], repairBp: 800, repair: [200, 1100, 50], insureBp: 15, vacantCost: 110,
      minDownBp: 10000, maxMonths: 0, findBp: { boom: 7500, normal: 6000, slow: 4500 }, defectBp: 3500, defect: [800, 3200, 100], inspect: 450, places: ['בפורטו', 'בעיירת חוף', 'ליד האוניברסיטה בקוימברה'], agentOnly: true },
  }),
  buy: Object.freeze({ taxBp: 300, lawyerBp: 100 }),                 // purchase tax and lawyer, of the price (assumption: one flat rate)
  mortgage: Object.freeze({ spreadBp: 150, dtiBp: 3500, rentCountsBp: 7000, minIncomeMonths: 3 }),   // prime + 1.5 %; the payment may take 35 % of net pay + 70 % of the expected rent
  rent: Object.freeze({ taxBp: 1000, leaseMonths: 12, defaultBp: { self: 150, agent: 250 }, renewBaseBp: 4000, renewPerRelBp: 600 }),   // 10 % on rent received (assumption)
  agent: Object.freeze({ feeBp: 800, reletMonths: 1, repairMarkBp: 1500, findBonusBp: 1000 }),   // a managing agent: 8 % of the rent, a month's rent to find a tenant, repairs cost 15 % more
  self: Object.freeze({ adCost: 300, tiredAt: 3 }),                  // looking after it yourself: an ad for a new tenant; with energy ≤ 3 a repair waits a month
  care: Object.freeze({ deferMonths: 3, deferMarkBp: 3000, relStart: 6, relMax: 10, relPrompt: 1, relOpen: -2, leaveAt: 2 }),
  sale: Object.freeze({ agentBp: 200, lawyerBp: 50, gainTaxBp: 2500, months: { boom: [1, 3], normal: [2, 4], slow: [3, 6] }, quickBp: 9200 }),   // a sale takes months; "quick" sells in one month at 92 %
  value: Object.freeze({ haircutBp: 9500 }),                         // the conservative value: 95 % of the market value, less the costs and tax of selling
  eventsKeep: 40,
});
/** [ch7] The home the player lives in (sim/home.js) is a property of this game with `home: true`, but it is NOT one of the kinds above: it is never offered at the agent's desk or on the world map.
 *  This is only the band the save validator checks it against (state.js problems): prices as ECON.v6.home.kinds, no rent, no yield. */
export const HOME_KIND = Object.freeze({ name: 'בית למגורים', country: 'il', cur: 'ILS', price: Object.freeze([400000, 640000, 10000]), yieldBp: Object.freeze([0, 0, 1]) });
