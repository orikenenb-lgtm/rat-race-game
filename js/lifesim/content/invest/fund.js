// מסלול חיים — a simple investment product and the market numbers that move with the wider economy (brief v2 §17
// "השקעות: סיכון, תנודתיות, עמלות ונזילות"). DATA ONLY. GAME ASSUMPTIONS: synthetic numbers; not investment advice and not
// a forecast. The rules are in sim/invest.js. Nothing here promises a return: in a slowdown the average month is negative.
//   driftBp   the average change of a month, by the state of the economy (ECON.macro regime)
//   noiseBp   the month's swing around it: two fixed draws of the life's seed, added (so a middle month is the likeliest)
//   buyFeeBp / sellFeeBp   taken from every order · mgmtBp  a year's management fee, taken monthly from the holding
//   settleDays   a sale reaches the account only after this many days (liquidity) · taxBp  tax on a nominal gain when sold
export const FUND = Object.freeze({ id: 'index', name: 'קרן מחקה מדד מניות', bank: 'הבנק', banker: { name: 'אורן', g: 'm' },
  driftBp: Object.freeze({ boom: 110, normal: 60, slow: -70 }), noiseBp: 450,
  buyFeeBp: 50, sellFeeBp: 50, mgmtBp: 80, settleDays: 3, taxBp: 2500, minOrder: 500, steps: Object.freeze([1000, 3000, 10000, 30000]) });
// the price level of property (ppm of the level at the opening) and the euro
export const MARKET = Object.freeze({
  prop: Object.freeze({ driftBp: Object.freeze({ boom: 55, normal: 25, slow: -25 }), noiseBp: 60, primeMidBp: 600, primePullBp: 4 }),   // every 1 % of prime above 6 % takes 0.04 % a month
  // agorot for one euro cent, in ppm (4,000,000 = ₪4.00 for €1). It wanders around `mid`; a conversion costs `spreadBp` each way.
  eur: Object.freeze({ start: 4000000, mid: 4000000, pullBp: 400, noiseBp: 220, min: 3200000, max: 4800000, spreadBp: 100 }),
});
