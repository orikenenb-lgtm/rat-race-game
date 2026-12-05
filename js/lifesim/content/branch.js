// מסלול חיים — chapter 6 ("סניף שני"): the numbers and the Hebrew words of a second location. DATA ONLY: no logic, no imports.
// GAME ASSUMPTIONS ("הנחת סימולציה" — a plain version of how it usually goes, never a statement about the law or advice):
//   - the second branch copies the first business: its turnover is a share of the first one's, its rent is the first one's rent with a premium
//   - opening costs three things at once: a fit-out (written down to a quarter when the place is given up), a first stock (sold back at about
//     two thirds) and a deposit of `depositMonths` rents (returned in full when the lease ends)
//   - the lease is a contract of kind 'lease' (sim/contracts.js): a monthly rent, notice, and a penalty for leaving at once
//   - a new place sells less at first: the first months climb from `rampStartBp` to the full turnover over `rampMonths`
//   - a branch near the first shop takes some of its customers (`cannibalBp`, growing with the ramp); a far one costs the owner a block of
//     travel for every month that includes a visit
//   - the stock is split between the two places: each split has a turnover for the branch and a loss for the shop; moving it costs a little
//   - somebody has to decide when the owner is not there: a manager (a promoted employee of chapter 5 or a new hire) or nobody
// The branch is an asset of kind 'stake', type 'branch' (A:business:<id>), the lease a contract, the manager an employee of sim/staff.js.
export const BRANCH = Object.freeze({
  sites: Object.freeze({
    near: Object.freeze({ id: 'near', revBp: 11200, rentBp: 11600, travel: 0, cannibalBp: 1300, rampStartBp: 5200, rampMonths: 5, fit: 14000, shared: 450, name: 'ברחוב ליד החנות' }),
    far: Object.freeze({ id: 'far', revBp: 15000, rentBp: 14500, travel: 1, cannibalBp: 150, rampStartBp: 3500, rampMonths: 7, fit: 20000, shared: 1300, name: 'בשכונה אחרת, עם חניה' }),
  }),
  rentMin: 2600,                // ₪ at the start price level: the rent is never below it
  depositMonths: 3, stockMonths: 1,       // the deposit is rents, the first stock is a month of goods at the full turnover
  fitLiqBp: 2500, stockLiqBp: 6500,       // what the fit-out and the stock fetch when the place is given up (the deposit comes back in full)
  leaseNotice: 2, leaseExitMonths: 3,     // months of notice without a penalty · months of rent that leaving at once costs
  splits: Object.freeze({                 // the share of the stock that goes to the branch: its turnover and what the first shop loses (bp)
    low: Object.freeze({ id: 'low', fillBp: 7800, shopBp: 0, name: 'רוב המלאי נשאר בחנות הראשונה' }),
    even: Object.freeze({ id: 'even', fillBp: 10000, shopBp: 700, name: 'מלאי שמתחלק שווה בשווה' }),
    high: Object.freeze({ id: 'high', fillBp: 10700, shopBp: 1900, name: 'רוב המלאי עובר לסניף' }),
  }),
  moveCost: 450,                          // ₪: moving stock between the places, once for every change of the split (at most once a quarter)
  moveEvery: 3,
  visitBp: Object.freeze([8300, 9700, 10300]),     // the branch's turnover for 0 / 1 / 2 blocks of the owner a month, when nobody manages it
  mgrFloorBp: Object.freeze({ f: 9400, m: 10000 }), // with a manager the turnover never falls below this (junior / experienced)
  mgrBoostBp: Object.freeze({ f: 700, m: 2200 }),   // and the manager adds this much (a trial month adds half)
  mgrTrialFloorBp: 9000,
  blunderBp: Object.freeze({ f: 1800, m: 800 }), trialBlunderMul: 16, presentDiv: 3,   // a month's chance (bp) that a manager decides something costly alone; ×1.6 in the trial, ÷3 if the owner came by
  blunderRentMul: 10000,                  // what it costs: this share (bp) of a month's rent
  mgrLeftDipBp: Object.freeze([1400, 900, 400]),   // turnover lost in the three months after the manager is gone
  promoteRaiseBp: 1000,                   // a promoted employee's raise
  rival: Object.freeze({ from: 7, span: 9, months: 6, bp: 1100, priceBp: 400, serviceBp: 650, priceCost: 900, serviceBlocks: 1 }),   // a rival opens nearby at branch month 7–15: −11 % for 6 months (answered: −4 % with a price cut, −6.5 % with a block of service)
  ownFee: 7500,                           // ₪: what the partner is paid so that the branch is the owner's alone
  maxRounds: 2,                           // a life opens a branch at most twice (a closed one can be tried again, once)
  maxVisit: 1,                            // the lesson: a branch that runs while the owner spends at most this many blocks a month
  rentRiseBp: 800,
  promo: Object.freeze({ cost: 700, bp: 900, months: 2 }),   // an opening promotion, once: ₪ at the start price level · turnover bp · months
});
export const WORDS = Object.freeze({
  title: 'הסניף השני',
  status: Object.freeze({ ramp: 'בהקמה: המחזור עדיין עולה', run: 'פועל', closed: 'נסגר' }),
  split: Object.freeze({ low: 'רוב המלאי בחנות הראשונה', even: 'מלאי שווה בשני המקומות', high: 'רוב המלאי בסניף' }),
  noManager: 'בלי מנהל: מי שמחליט הוא מי שנמצא שם',
  assumption: 'הנחת סימולציה',
});
