// מסלול חיים — economy constants. DATA ONLY. GAME ASSUMPTIONS: synthetic, internally consistent numbers in an Israel-like
// setting (₪, monthly pay, prime-linked loans). They are NOT real statistics and are not legal / tax advice.
// docs/life-sim/03-ECONOMY.md explains every block and how the balance targets are measured. Amounts in whole ₪, rates in bp.
export const ECON = Object.freeze({
  rules: 1,                                   // bump when a number here changes outcomes (a save keeps its own rules number)
  startAgeMonths: 18 * 12,
  // --- pay slip (one deduction line in the ledger): social 7 % of gross + 10 % of the part above ₪7,500
  tax: { socialBp: 700, threshold: 7500, aboveBp: 1000 },
  // --- living costs per month at the start price level, by housing kind and lifestyle
  living: { family: { frugal: 1700, normal: 2500, comfortable: 3700 }, rent: { frugal: 2900, normal: 3800, comfortable: 5200 } },
  lifestyles: ['frugal', 'normal', 'comfortable'],
  rentIndexEvery: 12,                         // a lease is re-priced by the price index once a year
  // --- macro state (one regime, three numbers that follow it; brief §11 "כלכלה רחבה")
  macro: {
    start: { regime: 'normal', inflBp: 250, primeBp: 600, unempBp: 400, cpiPpm: 1000000 },
    // regime transition weights per month (rows sum to 1000)
    trans: { boom: { boom: 940, normal: 55, slow: 5 }, normal: { boom: 25, normal: 945, slow: 30 }, slow: { boom: 5, normal: 75, slow: 920 } },
    target: { boom: { inflBp: 380, unempBp: 320 }, normal: { inflBp: 250, unempBp: 400 }, slow: { inflBp: 120, unempBp: 620 } },
    inflStepBp: 10, unempStepBp: 15, noiseBp: 10,   // monthly move toward the regime's target, ± noise
    primeOverInflBp: 350, primeStepBp: 25, primeEvery: 3, primeMinBp: 150, primeMaxBp: 1100,   // rate decision once a quarter
  },
  // --- work
  job: { tenureForLoan: 3, raiseEvery: 12, connHireBp: 1000, expHireBpPerYear: 400, hireMinBp: 500, hireMaxBp: 9500, noticePayMonths: 1 },
  // --- credit
  credit: { spreadBp: 450, spreadGuarBp: 300, feeBp: 100, maxDtiBp: 3500, maxSalaryMultiple: 6, minMonths: 6, maxMonths: 60,
    lateFee: 60, overdraftSpreadBp: 650, overdraftSalaryBp: 5000, overdraftBase: 1500, arrearsSpreadBp: 900, collapseArrearsMonths: 3, collapseMissed: 3, maxLoans: 3 },
  // --- unplanned expenses (brief §13: quiet periods — never two in a row)
  shock: { chanceBp: 500, cost: [400, 3500, 100], quietMonths: 3 },
  // --- chapter 1 (the first year or two): mandatory, counted goals. Open = ceil(80 % of them).
  chapter1: { needBp: 8000, workMonths: 9, cushionMonths: 2, selfMonths: 4, cleanMonths: 9, growMonths: 3 },
});
