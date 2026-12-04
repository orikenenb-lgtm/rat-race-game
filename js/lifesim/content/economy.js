// מסלול חיים — economy constants. DATA ONLY. GAME ASSUMPTIONS: synthetic, internally consistent numbers in an Israel-like
// setting (₪, monthly pay, prime-linked loans). They are NOT real statistics and are not legal / tax advice.
// docs/life-sim/03-ECONOMY.md explains every block and how the balance targets are measured. Amounts in whole ₪, rates in bp.
export const ECON = Object.freeze({
  rules: 6,                                   // bump when a number here changes outcomes (a save keeps its own rules number; see RULES below)
  startAgeMonths: 18 * 12,
  // --- pay slip (one deduction line in the ledger): social 7 % of gross + 10 % of the part above ₪7,500
  tax: { socialBp: 700, threshold: 7500, aboveBp: 1000 },
  // --- living costs per month at the start price level, by housing kind and lifestyle
  living: { family: { frugal: 1700, normal: 2500, comfortable: 3700 }, rent: { frugal: 2900, normal: 3800, comfortable: 5200 },
    room: { frugal: 2100, normal: 2900, comfortable: 4200 } },   // a shared flat: bills and the kitchen are split
  // --- moving (a choice of the monthly plan: {move: 'room' | 'rent'}; for someone who pays rent). A cheap room in a shared
  //     flat is the housing a part-time pay can hold: ₪1,200 + frugal living ₪2,100 = ₪3,300 against ₪4,018 net of the
  //     lowest part-time job — ₪718 a month to spare, about twice what unplanned expenses cost on average.
  //     `cost` is the one-time price of the move (deposit differences, a van).
  housing: { room: { rent: 1200, cost: 500 }, rent: { rent: 2500, cost: 1200 } },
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
  chapter1: { needBp: 8000, workMonths: 9, cushionMonths: 2, selfMonths: 4, cleanMonths: 9, growMonths: 3, cleanRegain: 3 },   // cleanRegain (rules ≥ 3): clean months in a row that win the `clean` goal back
  // --- time blocks and energy (rules ≥ 2; docs/life-sim/01-GDD.md §4, 03-ECONOMY.md §12). A month has 8 blocks.
  //     energy: 0–10. A free block that is left over is rest (+2, once). The month's fall is limited so burnout builds gradually.
  time: { blocks: 8, energyStart: 7, energyMax: 10, lowAt: 3, lowHireBp: 7500, maxFall: 2, storyEnergyCap: 2,
    job: { full: { blocks: 5, energy: -2 }, long: { blocks: 5, energy: -3, fromHoursWeek: 48 }, part: { blocks: 3, energy: -1, payBp: 6000, expEvery: 2 } },
    extra: { max: 2, energy: -2, payDivisor: 5 },          // an extra shift block in a full-time job pays 1/5 of the monthly gross
    study: { blocks: [2, 3], energy: -1 }, side: { max: 3, energyAboveOne: -1 }, people: { blocks: 1, energy: 1 }, rest: { energy: 2 } },
  // --- collapse → a debt arrangement instead of the end of the game (rules ≥ 2; GDD §12)
  //     every debt becomes one debt at a rate frozen at that month's prime, a fixed payment over `months`, a one-time fee;
  //     no overdraft and no new credit while it runs and for `coolMonths` after; a renter moves to a room of at most `cheapRoom`.
  arrangement: { months: 24, feeBp: 500, cheapRoom: 1500, coolMonths: 6 },
  // --- rules 3 (docs/life-sim/03-ECONOMY.md §16 states the targets these numbers were tuned to, with the measured tables)
  v3: {
    // an unplanned expense can be as big as a month's pay (₪500–8,000, 8 % of the months, never within 3 months of the
    // last one): on average ₪340 a month — a careful worker has to keep a real cushion
    shock: { chanceBp: 800, cost: [500, 8000, 100], quietMonths: 3 },
    layoffBp: 20000,                          // every job's monthly chance of ending, × 2 (shift work: about one job in four ends within a year)
    lowLayoffBp: 20000,                       // wear: a month that starts with energy ≤ 3 doubles that chance
    zeroPayBp: 9000,                          // wear: a month that starts with energy 0 pays 90 % (sick days)
    // a debt arrangement is re-spread at most `maxCount − 1` times; after that new unpaid bills are folded in without a fee
    // and the whole debt can never be more than `capMonths` ordinary months of the household's own costs — the rest is
    // written off and stays on the credit record
    arrangement: { maxCount: 2, capMonths: 12 },
  },
  // --- rules 4 (the review of work/life-globe; docs/life-sim/03-ECONOMY.md §18 states the targets and the measured tables)
  v4: {
    // THE FAMILY HOME IS NOT FREE FOR EVER: on the birthday in `familyFullAge` (21 or 22 — fixed by the life's seed) the
    // discount ends. From that month the life pays like any renter — the market rent of a place of its own
    // (housing.rent.rent at that month's prices, re-priced every year) and a renter's living costs — and, like any
    // renter, it may move to a room in a shared flat. The screens say so from the first month (sim/month.js familyFull).
    familyFullAge: [21, 22],
    // A LIFESTYLE GROWS WITH THE INCOME (sim/credit.js lifestyleCreep): a normal / comfortable month costs, on top of the
    // table, this share of what is earned above `above` ₪ net a month (at the month's prices). Frugal: the table alone.
    // From chapter 2 on — the first year is not touched.
    creep: { above: 6500, bp: { frugal: 0, normal: 6500, comfortable: 7500 } },
    // the yearly raise: the merit part of a job's raise is multiplied by this (inflation is still added in full)
    meritBp: 5000,
    // A MONTH OFF FROM THE COURSE is a real rest: +3 instead of the usual +2 — it gives a full-time worker a point back,
    // so a worn-out student recovers and returns. Every other month rests exactly as before.
    restDeep: { energy: 3 },
    // STUDY NEXT TO A FULL-TIME JOB: a month that starts worn out (energy ≤ 3) is a month OFF from the course — no tuition
    // is charged, no block is taken, the month is not counted against the pauses the course allows, and the deadline of the
    // course moves one month — instead of a paid month that does not count
    study: { autoPauseMax: 12 },
    // PROMOTION: the first step can also be reached by plain tenure (months in the job at level 1 that replace the skill)
    tenureForLevel2: 24,
    // what a position above the entry level changes besides the pay (content/jobs/ladders.js gives the same numbers per level):
    // the chance of losing the job × layoffBp/10000, and weekly hours + hoursAdd (48 and above is a "long" job: energy −3)
    level: { 2: { layoffBp: 8000, hoursAdd: 0 }, 3: { layoffBp: 6000, hoursAdd: 6 } },
    // the scholarship's means test counts everything liquid: cash + the fund (units and sales on their way)
    // an offer abroad that was passed is replaced on the next bills day, not at once
  },
  // --- rules 5 (the balance pass measured WITH the story and with players who use every route the game offers;
  //     docs/life-sim/03-ECONOMY.md §19 states the targets, the measured tables and the levers that were tried and dropped;
  //     docs/life-sim/data/balance-log.md is the decision log). Every number here is read ONLY for a life on rules ≥ 5.
  v5: {
    // A ROOM IN A SHARED FLAT splits the rent, not the life: the living costs of a room. Frugal stays the table of
    // ECON.living.room (a thin budget must still close: the lowest part-time pay holds a room). The rent of the room
    // itself is ECON.housing.room.rent for every rules number (the plan screen prints it from there).
    roomLiving: { frugal: 2100, normal: 3800, comfortable: 5200 },
    // THE OVERDRAFT FRAME of someone with no pay yet (the first bills day of a life comes before the first salary can)
    overdraftBase: 3000,
    // A LIFESTYLE GROWS WITH EVERYTHING THAT IS EARNED: the share of the pay of the planned extra shifts that counts as
    // income for v4.creep (0 = only the basic pay, as on rules 4)
    creepExtraBp: 10000,
    // THE FUND: the month's swing around the regime's average. Measured at 900 (a share index swings about that much) and
    // LEFT at the value of rules 4 (content/invest/fund.js noiseBp): no balance target moved — balance-log.md, lever L4
    fundNoiseBp: 450,
    // PROPERTY PRICES FALL IN A SLOWDOWN and move more from month to month (content/invest/fund.js MARKET.prop on rules ≤ 4)
    prop: { driftBp: { boom: 70, normal: 30, slow: -70 }, noiseBp: 120 },
    // THE FIRST BILLS DAY OF A LIFE comes before the first pay can (03-ECONOMY §20.2): a new worker who has not been paid
    // yet gets this share of the first net pay on the bills day of the hiring month ("מקדמה על חשבון המשכורת הראשונה"),
    // and the first pay slip is smaller by exactly that sum — no money is added to a life, it arrives twenty days earlier.
    // Measured against pro-rating the first bills and against a higher opening cash; 0 switches it off.
    advanceBp: 5000,
    // CHAPTER 1 IS NOT COMPLETED BY ROLLING THE DICE (content/chapters/ch1.js, goal `own`): how many different KINDS of
    // decision the player must have taken — a job application, a plan of the month, an answer to a card, a decision at
    // one of the places on the board. A player who only keeps an application standing has one.
    ownKinds: 2,
    // THE DOWNSIDE OF LEVERAGE (03-ECONOMY §20.5; each lever was measured alone — data/balance-log.md §8). A value that
    // equals the rules-4 number means "off". Read only by a life on rules ≥ 5:
    //   letDownBp      the smallest own share of a one-room flat bought with a mortgage (content/property: 2500 on rules ≤ 4)
    //   rentCountsBp   how much of the expected rent the bank counts when it limits the payment (7000 on rules ≤ 4)
    //   slowDefaultX / slowRepairX   in a slowdown: the chance that a tenant stops paying, and that something breaks, × this / 100
    //   primeEpisode   rate-rise episodes that do not follow the state of the economy: in each `every` months, with chance
    //                  `chanceBp`, the central rate target is `addBp` higher for `months` months (fixed by the life's seed)
    letDownBp: 2500, rentCountsBp: 7000, slowDefaultX: 100, slowRepairX: 100, primeEpisode: { every: 48, chanceBp: 0, addBp: 250, months: [12, 24] },
    // A DEBT IS NOT FORGIVEN TO SOMEONE WHO OWNS A BUSINESS (the second review, S4): a shop counts against a write-off at
    // what closing it would bring, and it is closed — its stock and equipment sold, the money to the debt — before a single
    // shekel is written off. And over a whole life no more than `writeOffLife` ₪ (at the start prices) is ever written off;
    // what is above it stays a debt.
    writeOffLife: 40000,
    // A SHOP SELLS WITH THE ECONOMY: the month's turnover × this, by the state of the economy (10000 = no effect)
    bizDemandBp: { boom: 10500, normal: 10000, slow: 8500 },
    // CREDIT OUTSIDE THE BANK ("אשראי חוץ־בנקאי", sim/nonbank.js; 03-ECONOMY §21) — offered only when the bank's own limit
    // is reached. Prime plus a wide margin, an opening fee that never comes back, a looser payment limit (dtiBp of the pay,
    // the rent and what the shop leaves — the bank: 35 % of the pay and 70 % of the rent). After `callMissed` payments that were
    // not made (in a row or not) the whole loan is due with `callFeeBp` collection costs; a property that secures a second
    // mortgage is sold at `forcedBp` of its value.
    nonbank: { feeBp: 250, dtiBp: 6000, callMissed: 2, callFeeBp: 1000, forcedBp: 8000, maxLoans: 2,
      card: { spreadBp: 1000, minMonths: 12, maxMonths: 60, maxNetPays: 10 },
      guarantee: { spreadBp: 800, minMonths: 12, maxMonths: 60, maxPriceBp: 6000, minBizMonths: 3 },
      second: { spreadBp: 500, maxMonths: 120, maxShareBp: 4500, maxLtvBp: 9500, emptyRentBp: 5000 } },      // [life-tune] L26: prime + 6.5 % → + 5 % (balance-log §10)
    // THE ENFORCED ARRANGEMENT ("הסדר כפוי", sim/credit.js; 03-ECONOMY §22): what a debt becomes once the write-off
    // ceiling of a life is used up. The balance is frozen (no interest); `garnishBp` of the net pay above `protect` ₪ (at
    // the month's prices) goes to it on every pay day; nothing new is lent, and a bill that cannot be paid is not lent
    // either — the minimum is covered and nothing is added to the debt. Out: the balance is paid, or `exitMonths` months
    // in which the pay-day share was paid.
    enforced: { garnishBp: 3000, protect: 4500, exitMonths: 48 },
    // A ROOM IN A SHARED FLAT DOES NOT STAY CHEAP FOR EVER (03-ECONOMY §25): once a year a flatmate moves out. Finding the
    // next one costs `churn` ₪ (an ad, a month with a room standing empty, split), and the room is re-let at the market:
    // its rent rises `riseBp` above the price index. A life can always move back to a place of its own.
    room: { churn: 700, riseBp: 300 },
  },
  // rules 6 — the constants chapters 4–9 build on (08-CHAPTERS-4-9 G1). Chapter teams add their own keys here.
  //   contracts  the generic obligation of sim/contracts.js: `breachMonths` instalments in a row that were not paid breach it;
  //              `maxNoticeMonths` / `maxActive` bound what a contract (or a card) can ask for; `kinds` are the ones the ledger and the save accept
  v6: {
    contracts: { breachMonths: 3, maxNoticeMonths: 12, maxActive: 12, maxHistory: 24, penaltyMaxMonths: 12,
      kinds: ['partnership', 'employment', 'lease', 'supply', 'mortgage', 'credit', 'support', 'insurance', 'custom', 'export', 'import', 'franchise', 'franchisee', 'commercial', 'comlease'] },      // [ch8] 'export'  [ch10] 'import'  [ch14] 'franchise' (a unit under someone else's brand) 'franchisee' (your concept, run by someone else)
    // chapter 4 (sim/partnership.js): a partner joins the shop or a joint venture. Every amount is a multiple of the household's own month (`unit`).
    //   capK / shareBps / notices / multiples are picked by a hash of the seed and the proposal's tag (no stream); avgMonths = the months the buy-out formula averages
    partner: { quarterMonths: 3, avgMonths: 6, capK: [6, 8, 10], ventureK: [5, 6, 8], shareBps: [2000, 2500, 3000], notices: [3, 3, 6], multiples: [6, 9, 12],
      drawBp: 3500, workRevBp: 400, capRevBp: 250, capLiqBp: 8000, mediationBp: 2500, handshakePremiumBp: 5000, workShareBp: 6500, lastingMonths: 12, lessonMonths: 6,
      rateMinBp: -70, rateSpan: 281, maxProfits: 6 },
    // chapter 7 (sim/home.js): a home to live in. GAME ASSUMPTIONS, not law: prices at the start price level (they follow the property market like every flat of the
    // game), one flat purchase-tax rule, one agent fee, three mortgage tracks. Amounts are whole ₪ unless a name ends in Bp.   [ch7]
    //   kinds     the two flats on offer (offer n is one of them, fixed by the seed): price range [lo, hi, step], the monthly running cost (building committee, municipal tax, building insurance)
    //   downBp    the smallest own share — of a first home / when another property is owned;   taxBp  the purchase tax: first home / another property (PROPERTY.buy.taxBp)
    //   tracks    prime: prime + spreadBp, moves with prime · fixed: prime + overBp on the day it is signed (clamped), never moves · cpi: a real rate (prime − underBp, clamped), the balance follows the CPI
    //   refi      one refinancing per home, not before `minMonths` after the purchase: fee = feeBp of the balance + fee ₪
    home: {
      kinds: { small: { name: 'דירת 3 חדרים', price: [400000, 500000, 10000], run: 650 }, regular: { name: 'דירת 4 חדרים', price: [520000, 640000, 10000], run: 800 } },
      places: ['בשכונה ותיקה ליד הפארק', 'בבניין חדש בקצה העיר', 'ברחוב שקט עם עצים', 'ליד התחנה, בקומה שלישית', 'בשכונה עם גינה משותפת', 'על הגבעה, עם נוף לעיר'],
      months: [180, 240, 300], downBp: 2500, downOtherBp: 5000, taxBp: 100, lawyerBp: 100, agentBp: 200, move: 5000, inspect: 1400, defectBp: 4500, defect: [6000, 22000, 500],
      tracks: { prime: { spreadBp: 90 }, fixed: { overBp: 120, min: 450, max: 900 }, cpi: { underBp: 250, min: 220, max: 500 } },
      dtiBp: 3500, minIncomeMonths: 3, refi: { feeBp: 50, fee: 1500, minMonths: 6 }, wearBp: 300, wear: [1500, 5000, 100], deferMonths: 3, deferMarkBp: 3000, riseBp: 200, cpiYearBp: 400,
      cushionMonths: 3, shareBp: 3500, viewEnergy: 1 },
    // chapter 8 (sim/export.js): a client abroad (Greece), an order in euro. GAME ASSUMPTIONS, not law or advice; every amount is a multiple of the household's own month (`unit`).   [ch8]
    //   packs   payment terms: advBp = the share paid in advance, days = the balance is due this many days after delivery, priceBp = the premium the client pays for the longer credit
    //   ship    freight: bp of the order value and days in transit;  ask = what the client asks for (30 / 60 / 90 days): a shorter pack than asked shrinks the order by shorterBp a step
    //   risk    per terms length, the chance in bp (for a client of average record, in a normal economy) that the balance comes `late` (lateDays after the due day), `part` (a share of it, the rest is written off) or `lost`
    //   rec     the client's own record, fixed by the seed: x risk (bp) — a record checked before the order shows it;  stress: the same chances in a slowdown / normal / boom economy (bp)
    //   hedge   a forward on the open balance at today's rate for hedgeBp of its value, a duty that settles on the due day whether or not the client pays;  lc: a letter of credit costs lcBp and removes the credit risk
    //   salvage what goods that did not sell are worth (bp of cost);  haircut: how much of a receivable the conservative net worth leaves (bp off, on time / overdue)
    exp: {
      packs: { a: { advBp: 5000, days: 30, priceBp: 0 }, b: { advBp: 3000, days: 60, priceBp: 200 }, c: { advBp: 0, days: 90, priceBp: 400 } },
      ship: { sea: { bp: 400, transit: 25 }, air: { bp: 900, transit: 7 } },
      k: [3, 4, 5], asks: [30, 60, 90], shorterBp: 1500, costBp: 6800, lcBp: 120, hedgeBp: 150, salvageBp: 6000, haircutBp: 1000, overdueHaircutBp: 5000,
      risk: { 30: { late: 1200, part: 300, lost: 100 }, 60: { late: 1800, part: 500, lost: 250 }, 90: { late: 2600, part: 800, lost: 450 } },
      rec: [7000, 10000, 16000], recCut: [3000, 8000], stress: { slow: 15000, normal: 10000, boom: 7500 }, lateDays: 30, chaseDays: 60, partBp: [3000, 7000], maxOpen: 3, lesson: 3, checkFee: 0,
      goods: ['מארזי מתנה', 'כלי מטבח מעוצבים', 'ציוד קמפינג קל', 'משחקי קופסה', 'פריטי עיצוב לבית'], clients: ['אגאון סחר', 'פרוס יבוא', 'תאליה הום', 'אורמוס', 'נאוס בע"מ'] },
    // chapter 10 (sim/supply.js): a supplier far away (Spain), purchase orders in euro. GAME ASSUMPTIONS, not law or advice; shekel amounts relative to the household's own month (`unit`).   [ch10]
    //   line     the goods the household sells: monthly demand at cost = demBp of the unit (fixed at the first order, indexed to prices), a sale is cost × (1 + marginBp); season ±seasonBp (hash), economy (regime) and loyalty (stock-outs cost it: dropBp a month, recoverBp back)
    //   sizes    an order covers `m10`/10 months of demand; a bigger order is cheaper per unit (priceBp) but ties up cash and costs storeBp of the stock a month;  cheap = the cheaper supplier's offer: priceBp, full prepayment, a weaker record
    //   terms    std: advBp up front, the balance in euro when the goods ship · credit: advBp, the balance `days` after arrival at +priceBp (a credit line of capBp of the unit; +nonbankBp when a non-bank loan runs) · prepay: all of it up front
    //   lead     prod days (base + hash span) + sea / air transit; a delay (hash, by the economy of the arrival day) holds the goods in port;  defect = a share of an order that cannot be sold (rec of the supplier, kind, a worker in the shop halves it)
    //   cancel   before shipping only: the supplier keeps forfeitBp of the advance (cheapForfeitBp when it was a full prepayment), the rest comes back at the day's rate less the conversion spread
    //   real     what the conservative net worth leaves of stock (stockBp), goods on the way (transitBp)
    //   goal     the lesson: `lesson` months in a row with no stock-out and at most leanM10/10 months of stock — or at most cushM10/10 with cashM months of the household's cost in the account
    sup: {
      suppliers: ['אלמסן לוסרו', 'קאסה ורדה', 'ביוסקה', 'נרנחה סחר', 'מרקדו נורטה'], goods: ['כלי בית מקרמיקה', 'תיקי בד לשימוש יומיומי', 'מארזי שמן זית ומתנות', 'משחקי חצר', 'כלי אחסון לבית'],
      demBp: 5500, marginBp: 4000, seasonBp: 1500, regime: { boom: 10800, normal: 10000, slow: 8800 }, dropBp: 1500, recoverBp: 800, loyFloorBp: 6000, storeBp: 100,
      sizes: { a: { m10: 20, priceBp: 0 }, b: { m10: 30, priceBp: -200 }, c: { m10: 50, priceBp: -500 } }, cheapBp: -900,
      terms: { std: { advBp: 3000 }, credit: { advBp: 1000, priceBp: 600, days: 60, capBp: 30000, nonbankBp: 300 }, prepay: { advBp: 10000 } },
      ship: { sea: { bp: 400, transit: 25 }, air: { bp: 1100, transit: 7 } }, prod: [26, 16], rec: [0, 1, 2], recCut: [3000, 8000],
      delay: { chanceBp: 2200, minDays: 7, maxDays: 35, recBp: [5000, 10000, 16000], cheapBp: 14000, stress: { boom: 14000, normal: 10000, slow: 8000 } },
      defect: { chanceBp: 1200, minBp: 1500, maxBp: 4000, recBp: [4000, 10000, 20000], cheapBp: 18000, staffBp: 5000, claim: { std: { okBp: 6500, refundBp: 7000 }, cheap: { okBp: 2500, refundBp: 5000 }, days: 90 } },
      forfeitBp: 3000, cheapForfeitBp: 5000, cheapShare: 2500, maxOpen: 3, stockBp: 8000, transitBp: 7500, lesson: 24, leanM10: 40, cushM10: 60, cashM: 6, idleMonths: 6,
    },
    // chapter 11 (sim/recession.js): a hard year. GAME ASSUMPTIONS, not law or advice; shekel amounts relative to the household's own month (`unit`). Every roll is a hash of the seed and a tag (G7).   [ch11]
    //   lead/len   the downturn starts `lead` months (a hash) after the chapter opens and lasts `len` months: the regime is `slow`, prime's target is raised by primeAddBp, the bank's limits shrink to tightBp for the months of the downturn and `tightAfter` months more
    //   line       a committed credit line negotiated BEFORE the downturn starts (units of the household's month: a / b): an opening fee that never comes back, a fee on the unused part every month, the limit is not cut when the bank tightens; ends `after` months after the downturn
    //   ren        asking a landlord or a supplier to wait: `cutBp` of the payment for `months` months, paid back over `back` months with `premBp` on what was deferred; the answer is a hash of the target: none / half / all (odds in bp), never while a bill is unpaid; once per target
    //   staff      the shop's worker: hours cut by agreement (wages × (1 − hoursCutBp), revenue × (1 − hoursRevBp)) · let go (severance `sevMonths` of wages, no wages, revenue × (1 − releaseRevBp)) · back after the downturn (hiring and training `rehireMonths` of wages)
    //   lay        a salaried job: one draw (a hash) of `chanceBp` × the job's stability, `at` + 0…`span` months into the downturn; severance = `perYear` months of net pay per year of work (at least `minMonths`, at most `maxMonths`) — a game assumption
    //   goal       the lesson: every one of the `len` months with no unpaid bill and no enforced arrangement — or (a greedy life) credit of at least `creditBp` of the unit that was used and fully repaid by the end
    rec: {
      lead: [3, 4], len: 12, primeAddBp: 350, tightBp: 5500, tightAfter: 3,
      line: { sizes: { a: 2, b: 4 }, openBp: 150, commitBp: 25, after: 3 },
      ren: { cutBp: 3000, months: 6, back: 12, premBp: 400, noBp: 2500, halfBp: 3500, halves: 'months' },
      staff: { hoursCutBp: 2500, hoursRevBp: 300, sevMonths: 3, releaseRevBp: 1500, rehireMonths: 2 },
      lay: { chanceBp: 3000, at: 1, span: 5, perYear: 1, minMonths: 1, maxMonths: 6 },
      goal: { readyMonths: 4, creditBp: 5000 },
    },
    // chapter 12 (sim/licence.js): a licence to sell in Germany. GAME ASSUMPTIONS, not law or advice; every shekel amount is a share (bp) of the household's own month (`unit`). Every roll is a hash of the seed and a tag (G7); a reload cannot re-roll it.   [ch12]
    //   app     the application: a fee (the documents and registration papers are in it), `wait` months (a hash: 3 or 4) for the authority, one month less with a local consultant (`cons`: a fee, +passBp on the inspection); a withdrawn application gets nothing back
    //   fit     the fit-out to the standards, one time: basic (the minimum) or full; going from basic to full costs the difference. insp: the chance (bp) the inspection passes by the fit-out (none / basic / full); a failed one can be asked again for `reBp` after `reWait` month
    //   audit   a yearly audit (a fee); with less than the full fit-out it can find a fault (`findBp`). risk: the monthly chance of a check while selling (no licence / no fit-out / basic / full); fine = share of the unit; a stop of `stopMonths` for selling with no licence
    //   fix     a fine asks for the full fit-out and a licence within `fixMonths`; if it is not done the licence is suspended `stopMonths`. cert: the product certificate for the EU (valid `months`); without it a shipment of an export order may be held at the border (a hashed draw, once per order)
    //   op      selling in Germany: net sales (after VAT, which is passed on to the tax office: one plain rule), the cost of the goods, bookkeeping and VAT filing, registration once; the profit is taxed like the shop's
    lic: {
      app: { feeBp: 3500, wait: [3, 4], cons: { feeBp: 9000, waitLess: 1, passBp: 800, minWait: 2 } },
      fit: { basicBp: 15000, fullBp: 30000 }, insp: { passBp: { none: 3000, basic: 7800, full: 9500 }, capBp: 9900, reBp: 4000, reWait: 1 },
      audit: { every: 12, feeBp: 8000, findBp: { none: 6000, basic: 3000, full: 0 } },
      risk: { unlicBp: 1400, noneBp: 600, basicBp: 300, fullBp: 0 }, fine: { unlicBp: 25000, basicBp: 10000 }, stopMonths: 2, fixMonths: 3,
      cert: { feeBp: 12000, months: 24, holdBp: 3500, holdFeeBp: 700 },
      op: { regBp: 2000, salesBp: 10000, cogsBp: 6200, bookBp: 400 },
      goal: { months: 12, altMonths: 6, certMonths: 6 },
    },
    // chapter 13 (sim/fx.js): a third currency, the pound. GAME ASSUMPTIONS, not law or advice; shekel amounts relative to the household's own month (`unit`). The pound's path is a pure function of the seed and the month (G7), loosely tied to the euro's own noise.   [ch13]
    //   rate     start/mid/min/max in ppm (agorot for one penny), pull towards the middle, the month's own noise, the share (bp) of the euro's noise it follows, a rare jump (down more often than up); a conversion costs `spreadBp` each way
    //   line     the London client: a monthly invoice of `sales` × the household's month, paid after `payM` months; the cost of what is sold is `costBp` of the sale in shekels, or `ukCostBp` paid in pounds `ukPayM` months after the invoice (a UK supplier: the natural hedge); the opening fee `openBp` of one invoice
    //   fwd/opt  a forward on one invoice (fee = baseBp + perMonthBp × months left, on its value, never returned); a floor (sell) or a ceiling (buy) with a premium (baseBp + perMonthBp × months left) at `strikeBp` away from the day's rate; closing a forward early costs the fee again
    //   goal     the lesson: `months` months with the net open exposure within the limit set (at most `limits[last]`), or the open-exposure way: `altOpen` of the first `months` over `altBp` and the result of the pound positions after every cost above zero
    fx: {
      rate: { start: 4700000, mid: 4700000, min: 3700000, max: 5700000, pullBp: 350, noiseBp: 300, eurBp: 5000, jumpDownBp: 300, jumpDownSize: 600, jumpUpBp: 150, jumpUpSize: 400, spreadBp: 120 },
      line: { sales: { a: 6000, b: 12000 }, openBp: 100, payM: 3, costBp: 7500, ukCostBp: 7800, ukPayM: 2, maxOpen: 6 },
      fwd: { baseBp: 40, perMonthBp: 25, unwindBp: 40 }, opt: { baseBp: 30, perMonthBp: 30, strikeBp: 150 },
      limits: [5000, 10000], goal: { months: 12, altOpen: 6, altBp: 10000, ukLine: 6 },
    },
    // chapter 14 (sim/franchise.js): a name that is someone else's. GAME ASSUMPTIONS, not law or advice; every amount is a share (bp) of the household's own month (`unit`, 10000 = one month), so a rich life and a poor one meet the same story.
    //   rate     the dirham: agorot for one fils (ppm). It is pegged to the dollar (`pegBp`: 36725 = 3.6725 dirhams for a dollar, never moves), so the dirham moves against the shekel exactly as the dollar does; the dollar's path is a pure function of the seed
    //            (it follows `eurBp` of the euro's own noise of the month); a conversion costs `spreadBp`
    //   size     a small unit (a) or a full one (b): `mul` of the base unit below; `T` turnover at maturity, `goodsBp` of it goes to the franchisor's mandatory suppliers (priced in dollars), `run` rent + staff, `up` the standards upkeep (full) or what a lean one costs, `ramp` the first months' share of turnover
    //   offer    the franchisor's terms, by a hash of the seed and the offer number: entry fee, royalty and marketing levy (bp of turnover), term (months), the territory clause (protected costs `protBp` more; open: a hashed month in `terr.from…to` after which another unit of the brand opens nearby with chance `terr.hitBp`, turnover −`terr.cutBp`)
    //   aud      a standards audit every `every` months (and `again` months after a failed one): the chance to fail is `lean` bp when none of the last six months was kept to the full standard, `full` bp when all of them were, in between by the months kept; a failed audit is a fine of `fine` bp; a second one in a row ends the agreement
    //   renew    near the end of the term the franchisor offers a renewal: `royUp` bp more royalty, a fee of `feeBp` of the entry fee; no answer = the term ends
    //   fin      the franchisor lends the entry fee: `downBp` now, the rest in `months` instalments with `premBp` more (not a bank loan, never counted as one)
    //   lic      the other side: your concept run by an operator abroad. Entry fee `entry`, royalty `roy` bp of its turnover, set-up `setup` and training; the operator is good / average / a corner-cutter by a hash (`mixBp`), an unchecked one shows late royalties (`lateBp` a month by type) and a brand incident (`incBp`, repair `inc`); a check of the operator costs `chk`, an audit `aud`
    //   goal     the lesson: `months` months in a row under an agreement with every audit passed and the royalty paid, or the other way: an operator who paid the royalty on time `months` months in a row
    fr: {
      rate: { start: 3500000, mid: 3500000, min: 2900000, max: 4300000, pullBp: 350, noiseBp: 220, eurBp: 6000, spreadBp: 120, pegBp: 36725 },
      size: { mul: { a: 10000, b: 21000 }, T: 24000, goodsBp: 4200, run: 7600, up: { full: 1000, lean: 300 }, ramp: [4000, 6500, 8500], seasonBp: 600 },
      offer: { max: 6, gap: 2, entry: [20000, 32000, 1000], roy: [500, 800, 50], levy: [150, 300, 50], terms: [36, 48, 60], protBp: 1000, fitout: 8000, penaltyMonths: 6, terr: { from: 10, to: 24, hitBp: 6000, cutBp: 1800 } },
      aud: { every: 6, again: 3, fine: 9000, lean: 3500, full: 400 },
      renew: { royUp: 150, feeBp: 3500, ask: 3 },
      fin: { downBp: 2500, months: 12, premBp: 800 },
      lic: { mul: { a: 10000, b: 21000 }, term: 48, entry: 20000, roy: 600, setup: 4000, train: 5000, support: 500, mixBp: [4500, 3500, 2000], lateBp: [200, 900, 2800], incBp: [20, 100, 500], inc: 10000, chk: 1500, aud: 1200, fine: 4000, fix: 6, breach: 3 },
      goal: { months: 12 },
    },
    // chapter 15 (sim/scale.js): scaling into a big market (the dollar). GAME ASSUMPTIONS, not law or advice; every amount is relative to the household's own month (`unit`, bp), converted to dollars at the rate of the day the step is taken.   [ch15]
    //   lvl     three sizes of the arm abroad: full-capacity monthly sales (mulBp of the unit), the cost of the step up to it (costBp of the unit, never comes back), the fixed cost of running it (runBp of its sales) and the overhead at home (homeBp);
    //           goodsBp of the sales is the price of the goods; ramp = the share of the new capacity in the first months after a step; seasonBp = a hashed swing of the month
    //   debt    a bank loan for ltvBp of a step: prime + spreadBp, `months` equal instalments, a fee of feeBp, covenants tested every `every` months (profit of the quarter at least covBp of its debt service; cash at least cashM months of the household's own costs);
    //           a first failed test is a warning, a second in a row lets the bank act: raise the spread by raiseBp (raiseBp chance of `raiseChance`) or call the loan
    //   eq      an investor pays eqBp of a step for a share: pre-money = projected yearly profit at full capacity × valBp (a hashed band), liquidation preference prefBp of what was paid in (non-participating), a seat that must approve new debt and an exclusive distributor,
    //           a milestone (mileBp of the new level's sales, `mileMonths` after the money came) missed = a ratchet of ratchetBp more shares; buying the share back costs the greater of buyBp of what was paid in and the share of today's value
    //   dist    a distributor abroad: reach (more sales), takes a margin, takes part of the running cost; exclusive = a longer term, a lower margin, a penalty
    //   legal   a claim by a customer, an agent or a supplier (a commercial dispute) by a hash: chanceBp a month by level, settle (settleBp now) or fight (a lawyer's fee, a verdict after `verdictMonths`: winBp to win, otherwise loseBp of the claim); a claim not answered in `answer` months is settled at defBp
    //   exit    the arm is sold for saleBp of a year of its profit (trailing quarter), less feeBp; a loan is repaid first, the investor takes the greater of its preference and its share
    //   goal    the lesson: months in a row at `revBp` of the unit in sales with the terms kept, or at `altBp` with no outside money
    sc: {
      lvl: { mulBp: [0, 14000, 28000, 52000], costBp: [0, 40000, 65000, 110000], runBp: 2800, homeBp: 300, goodsBp: 5100, ramp: [5000, 7500, 9000], seasonBp: 700, spreadBp: 120, claimStart: 4 },
      debt: { ltvBp: 7000, months: 36, spreadBp: 350, feeBp: 100, every: 3, covBp: 11000, cashM: 2, raiseBp: 250, raiseChance: 6000, maxRaise: 2, prepayBp: 50 },
      eq: { eqBp: 5000, valBand: [8000, 14000, 500], valMul: 15000, prefBp: 10000, mileBp: 8000, mileMonths: 12, ratchetBp: 500, buyBp: 13000, dealBp: 300, offerMax: 8 },
      dist: { reachBp: [2800, 4000], marginBp: [1600, 1200], cutBp: [3000, 3000], term: [12, 24], penaltyMonths: [0, 6] },
      legal: { chanceBp: [0, 300, 500, 700], claimBp: [0, 10000, 22000, 40000], lawyerBp: 800, settleBp: 6000, fightBp: 2500, winBp: 4500, loseBp: 13000, defBp: 13000, answer: 2, verdictMonths: 3, levels: [200, 500] },
      exit: { saleBp: 10000, feeBp: 300 },
      goal: { months: 12, revBp: 40000, altBp: 15000 },
    },
    // chapter 16 (sim/commercial.js): a small commercial property in Canada with business tenants. GAME ASSUMPTIONS, not law or advice; every price is a share (bp) of the household's own month (`unit`, 10000 = one month), so a rich life and a poor one meet the same story.
    //   rate    the Canadian dollar: agorot for one cent (ppm), a path that is a pure function of the seed (it follows `eurBp` of the euro's noise of the month); a conversion costs `spreadBp`
    //   list    the broker's listings: kind unit (one tenant) / strip (four small tenants) / anchor (one big tenant and two small ones) by a hash of the seed and the listing's number; `mul` = price in units [lo, hi, step] (bp of the unit),
    //           `cap` = the cap rate it is priced at (bp a year), `shares` = each tenant's share of the rent (bp); costBp = taxes, insurance and upkeep a year, of the price; taxBp / lawyerBp = purchase tax and lawyer, of the price
    //   loan    a commercial mortgage in shekels: own share `downBp` (min / higher), prime + `spreadBp`, `months` (shorter than a home's), the lender counts `dscrBp` of the net rent plus `dtiBp` of net pay; `keepUnits` of a month stays in the account; prepaying costs `prepayBp`
    //   cap     value = net rent a year / cap rate; cap rate = the listing's base + `passBp` of every bp the prime is above `refPrimeBp`; never below `landBp` of the price (the land)
    //   mgr     a property manager takes `feeBp` of the rent, tenants are late `lateBp` as often and a void is `reletBp` as long; a new tenant costs `lcMonths` months of rent (manager) or an ad (`ad`, bp of the unit)
    //   ten     tenant kinds small / mid / chain: `term` months, `idxBp` yearly indexation (a flat lease starts `flatBp` higher and never moves), `dep` months of deposit, `ti` bp of ONE month's rent paid upfront (tenant improvements),
    //           `mix` = good / average / fragile (bp), `late` / `gone` = chance a month (bp) to pay late / to go out of business, by that quality (the macro scales `gone`), `renew` = chance to stay at the end of the term, `leave` = chance to leave when a cut is refused
    //   void    a vacant unit costs `voidBp` of its rent a month and waits `wait` months for the next offer (hashed); an offer waits for an answer, a no moves the next one `gap` months away
    //   ask     the big tenant asks for a cut in a slow economy: `cutBp` of its rent for `months` months; no answer in `due` months = no
    //   sale    takes `months` months at the ask (or one month at `quickBp`); agent / lawyer, tax on a gain `gainTaxBp`, the conversion spread; the conservative value is `haircutBp` of the market value
    //   goal    the lesson: `months` months in a row with at least two paying tenants, none above `maxBp` of the rent, every lease indexed; or the other way: an anchor tenant (`anchorBp` of the rent or more) that paid on time `months` months in a row
    cm: {
      rate: { start: 2650000, mid: 2650000, min: 2150000, max: 3250000, pullBp: 300, noiseBp: 200, eurBp: 5000, spreadBp: 130 },
      list: { max: 6, gap: 2, costBp: 180, taxBp: 500, lawyerBp: 100,
        kinds: { unit: { mul: [100000, 150000, 5000], cap: 820, shares: [10000] }, strip: { mul: [130000, 185000, 5000], cap: 780, shares: [3200, 2600, 2400, 1800] }, anchor: { mul: [150000, 210000, 5000], cap: 760, shares: [6500, 2000, 1500] } } },
      loan: { downBp: [4000, 5500], spreadBp: 220, months: 180, dscrBp: 9000, dtiBp: 2500, keepUnits: 10000, prepayBp: 100, lateFeeBp: 300, force: 3 },
      cap: { refPrimeBp: 600, passBp: 5000, floorBp: 550, ceilBp: 1150, landBp: 4000 },
      mgr: { feeBp: 700, lateBp: 6000, reletBp: 5000, lcMonths: 10000, ad: 400 },
      ten: {
        small: { term: [24, 36, 48], idxBp: 250, flatBp: 700, dep: 3, ti: 20000, mix: [4500, 3500, 2000], late: [150, 500, 1400], gone: [8, 30, 90], renew: [8500, 7000, 4500], leave: [1500, 3500, 6000] },
        mid: { term: [60, 84], idxBp: 250, flatBp: 700, dep: 3, ti: 60000, mix: [6000, 3000, 1000], late: [100, 350, 1000], gone: [5, 20, 60], renew: [9000, 8000, 6000], leave: [1500, 3500, 6000] },
        chain: { term: [120], idxBp: 250, flatBp: 700, dep: 6, ti: 120000, mix: [7000, 2500, 500], late: [60, 200, 700], gone: [3, 12, 40], renew: [9500, 8500, 7000], leave: [1000, 2500, 5000] },
      },
      void: { voidBp: 3500, wait: [2, 5], gap: 2, taxBp: 1000, guarMonths: 3, guarBp: 3000 },
      ask: { cutBp: 1500, months: 12, due: 2, minShareBp: 4000, fromK: 12, askBp: { boom: 0, normal: 150, slow: 600 }, again: 18 },
      sale: { months: { boom: [1, 3], normal: [2, 4], slow: [3, 6] }, quickBp: 9000, agentBp: 200, lawyerBp: 50, gainTaxBp: 2500, haircutBp: 9500 },
      chk: 1200, offerMax: 12,
      goal: { months: 12, maxBp: 5500, anchorBp: 6000 },
    },
    // chapter 17 (sim/volatile.js): a branch in a high-inflation economy with capital controls (the real). GAME ASSUMPTIONS, not law or advice; every amount is relative to the household's own month (`unit`).   [ch17]
    //   rate    the real in ppm of agorot per centavo at the opening (a hashed band), then a hashed monthly path that follows part of the inflation gap (passBp), has its own noise and a rare jump (more often down); never below floorBp of the start
    //   infl    monthly price rise in bp: a level per `phase` months (a hashed walk over `levels`) plus a hashed wobble; the cost index is its running product
    //   open    the branch: real sales at the opening prices (salesBp of the unit), the cost of opening it (setupBp, never comes back), goods / staff as a share of those sales (both follow the price index), overhead at home, tax on the NOMINAL profit, spread of a conversion
    //   price   a price list that does not move by itself: volume reacts to the real price (elasBp), repricing costs feeBp of the unit and needs `cool` months between two repricings
    //   ct      a local customer that takes shareBp of the volume: fixed price for `term` months (more volume, the price stays) or linked to the index with a lag (less volume)
    //   ctl     capital controls: a monthly limit (limitBp of the unit, gross), a fee and a transfer tax; a hashed episode (chanceBp a month, more when the real fell) of tight limits or a freeze, announced a month ahead
    //   dep     an inflation-linked deposit: index + realBp a month, tax on its interest; leaving before `term` costs penBp
    //   hair    what an arrangement counts of the money stuck in the branch: this share is taken off its value
    //   parc    customers paying in instalments: shareBp of the month's sales comes in `n` equal nominal instalments, for a little more volume
    //   goal    the lesson: `months` in a row of a positive REAL profit and at least repBp of the unit sent home in them — or, for a life that keeps its money local, the same months with idle money within idleBp of the month's costs and local savings of altBp of the unit
    vo: {
      rate: { band: [560000, 720000, 20000], floorBp: 2500, noiseBp: 160, passBp: 8500, jumpBp: 350, jumpSize: 600, upBp: 120, upSize: 400, ilsBp: 20 },
      infl: { levels: [60, 100, 150, 230], phase: 6, noiseBp: 30 },
      open: { salesBp: 20000, setupBp: 36000, goodsBp: 5300, runBp: 2400, homeBp: 300, taxBp: 3200, spreadBp: 150, ramp: [5000, 7500, 9000], seasonBp: 600, lawyerBp: 300, exitBp: 8000, exitFeeBp: 300 },
      price: { elasBp: 22000, volMin: 4000, volMax: 14000, feeBp: 120, cool: 2, plusBp: 600 },
      ct: { shareBp: 3000, feeBp: 300, fixed: { volBp: 1500, term: 6 }, linked: { volBp: 700, lag: 2, term: 12 } },
      ctl: { limitBp: 4000, feeBp: 200, taxBp: 380, chanceBp: 600, pressBp: 800, fall: 1000, look: 6, tightBp: 5000, freezeBp: 4000, dur: [2, 3], sweepMax: 2 },
      dep: { realBp: 40, taxBp: 1500, term: 6, penBp: 300 },
      hair: { bp: 3000 },
      parc: { shareBp: 4000, n: 3, volBp: 800 },
      goal: { months: 12, repBp: 50000, idleBp: 8000, altBp: 18000, priceMonths: 6, priceBand: 700, holdMonths: 6 },
    },
    // chapter 18 (sim/quality.js): a trade line from Japan — long-term supplier relationships where quality beats price. GAME ASSUMPTIONS, not law or advice; every amount is relative to the household's own month (`unit`).   [ch18]
    //   yen     the yen in ppm of agorot per sen at the opening (a hashed band), then a hashed monthly walk that leans back toward the start (pullBp), never outside loBp..hiBp of it
    //   open    the line: sales at a neutral reputation (salesBp of the unit), goods as a share of those sales at the spot price (goodsBp, paid in yen), running costs (runBp), the cost of opening it (setupBp, never comes back), a lawyer, spread of a conversion, tax on a positive operating profit
    //   spot    cheap suppliers: the cheapest price (costBp 10000), defects reaching customers = baseBp + a hashed wobble up to wobBp, a bad batch (badBp a month, +badAdd); a late delivery (lateBp a month) loses lateLoseBp of the month's sales
    //   lt      the long-term supplier: priceBp more per unit, defects ltBp + a small wobble, none late, credits credBp of the defective goods; a commitment (minBp of the neutral volume a month, shortfall pays penBp of its cost), term months, an advance of advM months of the commitment held in yen and returned at the end; leaving early costs exitBp of the committed rest; the first onboard months are worse
    //   ret     what a defect costs: the refund (the sale) plus handling warrBp of it; a customer review is a hash
    //   rep     the reputation score (0..10000, starts at startBp): +upBp a month at defects ≤ okBp, falling linearly by slopeBp for every percent above it, never more than capBp either way; it moves the price (±prBp) and the demand (±dmBp)
    //   inv     a quality-control investment: setupBp once (again if it stops and starts), yearBp every 12 months; after lag clean months the defects reaching customers fall by cutBp; stopping loses the effect at once and never refunds
    //   season  a hashed seasonal swing of the volume; a hashed dip episode (dipBp a month, dipLoseBp of the volume, dur months) that makes a commitment bite
    //   goal    the lesson: `months` in a row with the reputation at repBp or more under a running long-term contract — or, the open way, the same months without a contract with the six-month returns rate at altBp or less and a positive operating profit
    ql: {
      yen: { band: [22000, 29000, 1000], pullBp: 350, noiseBp: 280, loBp: 7200, hiBp: 13500 },
      open: { salesBp: 24000, goodsBp: 6000, runBp: 1300, setupBp: 22000, lawyerBp: 300, spreadBp: 120, taxBp: 2800, ramp: [5000, 7500, 9000], seasonBp: 900, hairBp: 3000 },
      spot: { baseBp: 250, wobBp: 650, badBp: 1100, badAdd: 1700, lateBp: 700, lateLoseBp: 2500 },
      lt: { priceBp: 1350, ltBp: 120, wobBp: 100, badBp: 200, badAdd: 1100, onboard: 2, onboardBp: 500, credBp: 8000, minBp: 8800, penBp: 6000, term: 12, advM: 2, exitBp: 2500, feeBp: 400 },
      ret: { warrBp: 6000 },
      rep: { startBp: 5000, upBp: 120, okBp: 300, slopeBp: 80, capBp: 260, prBp: 1100, dmBp: 2200 },
      inv: { setupBp: 9000, yearBp: 3500, lag: 6, cutBp: 5500 },
      dip: { dipBp: 450, dipLoseBp: 2800, dur: 2 },
      goal: { months: 12, repBp: 8000, altBp: 300, trail: 6, marginBp: 1200, marginMonths: 6, warrBp: 400, warrMonths: 6 },
    },
    // chapter 19 (sim/holding.js) [ch19]: a holding company in Singapore and the cash of a group across countries — GAME ASSUMPTIONS, not law, tax or advice; every amount is relative to the household's own month (`unit`) at the opening of the holding.
    //   cur     the currencies: a hashed path from the seed in ppm of agorot per minor unit (band = start), a monthly walk that leans back (pullBp), never outside loBp..hiBp of the start; spreadBp is paid on every conversion
    //   set     the holding: setupBp once + lawBp; each subsidiary (a branch with its own cash in its own money): subBp + subLawBp; the yearly cost: adminBp a month + subAdminBp per subsidiary + auditBp every 12 months
    //   ent     the entities: costBp of the unit a month (in its own money, at the opening rate, indexed), the subsidiaries' revenue = cost x (1 + mBp +- wobBp) after a ramp; one rule of withholding per route (whtBp)
    //   buf     the liquidity buffer of an entity: depM months of its costs with the money in short-term deposits, lineM with a credit line; capM = the most cash an entity may be given for a business reason (months of costs)
    //   rt      the routes: capital in/back (capBp, retBp), a dividend up (the entity's whtBp), a dividend home (homeBp of tax), an intercompany loan (loanBp, then docBp a year of the principal), an urgent cover (urgentBp) or from the line (lineBp)
    //   tr      the treasury: deposits pay depBp a month on cash above the buffer; a credit line (limit = limM months of the group's costs, commitment lineFeeBp a month of the limit) covers a short month; changing costs swBp of the unit and holds lockM months
    //   ep      trapped cash in Brazil: a hashed episode (startBp a month; freezeBp of them a full stop, else only tightBp of the cash may leave in a month); fz: one pool holding more than concBp of the group's cash, a hashed review freezes the group's transfers (bp a month, dur months, feeBp of the unit a month)
    //   goal    the lesson: `months` in a row with every entity at its buffer, the group's idle cash within idleBp of a month of its costs and no urgent cover - or the lean way: no shortfall for `months` and a positive operating result
    hd: {
      cur: {
        SGD: { band: [2400000, 3000000, 100000], loBp: 8200, hiBp: 12200, name: 'דולר סינגפורי' }, EUR: { band: [3800000, 4400000, 100000], loBp: 8000, hiBp: 12500, name: 'יורו' },
        GBP: { band: [4500000, 5100000, 100000], loBp: 8000, hiBp: 12500, name: 'לירה שטרלינג' }, BRL: { band: [600000, 760000, 20000], loBp: 6500, hiBp: 14000, name: 'ריאל ברזילאי' },
        noiseBp: 230, pullBp: 300, spreadBp: 100,
      },
      set: { setupBp: 12000, lawBp: 700, subBp: 4000, subLawBp: 400, adminBp: 200, subAdminBp: 100, auditBp: 5000, hairBp: 2000 },
      ent: { sg: { costBp: 300, whtBp: 0 }, eu: { costBp: 4500, mBp: 2500, wobBp: 1400, whtBp: 500 }, uk: { costBp: 3800, mBp: 2200, wobBp: 1800, whtBp: 0 }, br: { costBp: 3000, mBp: 3500, wobBp: 2800, whtBp: 1000 }, ramp: [4000, 7000, 9000], seasonBp: 600 },
      buf: { depM: 2, lineM: 1, capM: 4 },
      rt: { capBp: 50, retBp: 50, homeBp: 2500, loanBp: 40, docBp: 80, urgentBp: 250, lineBp: 80, minBp: 1000 },
      tr: { depBp: 12, limM: 3, lineFeeBp: 25, swBp: 150, lockM: 3 },
      ep: { startBp: 450, freezeBp: 3000, tightBp: 2500, dur: [2, 4] },
      fz: { concBp: 7000, bp: 900, dur: 2, feeBp: 120, minUnits: 3 },
      goal: { months: 12, idleBp: 25000, marginBp: 1200, marginMonths: 6, homeUnits: 4 },
    },
    // chapter 21 (sim/cycle.js) [ch21]: a cyclical line in Australia (a supplier to building and tourism) — GAME ASSUMPTIONS, not advice; every amount is relative to the household's own month (`unit`) at the opening of the line.
    //   cur     the Australian dollar: a hashed path in ppm of agorot per cent (band = start), a monthly walk that leans back (pullBp), never outside loBp..hiBp of the start; spreadBp is paid on every conversion
    //   cyc     the demand index (10000 = a normal year): a hashed path of turning points, each half-cycle halfM[0]..halfM[1] months, a peak of upBp[0]..upBp[1] above normal and a trough of dnBp[0]..dnBp[1] below it, plus a monthly noise; the player sees only the past
    //   ln      the line: setupBp once; revBp = a normal month of sales at the starting capacity (share of the unit); capSteps: starting steps, the most, the fewest; matBp/leaseBp/useBp/staffBp/contrBp = shares of a normal month of sales per capacity (leases and staff) or of the volume sold (rent by use, contractors)
    //   cap     one more step of capacity costs stepBp of the unit + feeBp; sold back it returns saleBp of its book less feeBp; a change of structure costs swBp of the unit and holds lockM months
    //   fund    the reserve (blockBp = one deposit step, a share of the unit): a deposit is locked lockM months, earns retBp a month, pays the conversion spread both ways and wdBp on the way out; the rule: ruleM months of the costs of a normal month with the fixed structure
    //   fwd     a forward sale: volume = volBp of a normal month for 6 or 12 months at a discount of discBp; never more than maxBp of the capacity
    //   goal    the lesson: a whole down-phase (demand under downBp for at least minM months, then back over upBp) lived through with the fund at the rule and no unpaid bill - or the variable way: both costs by use, no loss month, no unpaid bill
    cy: {
      cur: { AUD: { band: [2100000, 2700000, 50000], loBp: 8200, hiBp: 12200, name: 'דולר אוסטרלי' }, noiseBp: 230, pullBp: 300, spreadBp: 100 },
      cyc: { halfM: [11, 20], upBp: [2200, 3600], dnBp: [2800, 4200], noiseBp: 350 },
      ln: { setupBp: 15000, revBp: 11000, capSteps: [10, 16, 6], matBp: 3000, leaseBp: 900, useBp: 1400, staffBp: 2100, contrBp: 2700 },
      cap: { stepBp: 3200, feeBp: 200, saleBp: 5000, swBp: 600, lockM: 3 },
      fund: { lockM: 6, retBp: 25, wdBp: 50, ruleM: 6, hairBp: 1500, blockBp: 5000 },
      fwd: { volBp: 7000, discBp: 800, maxBp: 7500, terms: [6, 12] },
      goal: { yearUnits: 5, paidUnits: 1, fundMonths: 9, downBp: 9000, upBp: 9600, minM: 8, warmM: 12, ruleMonths: 6 },
    },
    // chapter 20 (sim/remote.js): a small team in another time zone (India), hired through an agency or directly. GAME ASSUMPTIONS, not law or advice; every amount is relative to the household's own month (`unit`).   [ch20]
    //   inr     the rupee in ppm of agorot per paisa at the opening (a hashed band), then a hashed monthly walk that leans back toward the start, never outside loBp..hiBp of it
    //   open    the desk: setup once (a registered entity and a payroll service cost more when direct), a lawyer, float held in rupees (floatM months of the opening payroll, back at the end at that day's rate), spread of a conversion
    //   team    a member's monthly wage (payBp of the unit, at the opening rate), the lead's multiple, the work units a member makes a month at full speed (per) and the ramp of a new one; skill is a hashed band per slot (never re-rolled by hiring)
    //   ag      the agency: margin on the wage (marginBp), a placement fee per hire, notice (months of a member's wage), a replacement lead at no fee, a shorter dip
    //   di      direct employment: employer costs on the wage (compBp), a payroll service every month (accBp of the unit), a recruiting fee per hire, notice months, the lead's dip is longer
    //   work    what a unit sells for (priceBp of the unit), the demand a member's work meets (demBp of the units), a hashed season; the business gives a small extra demand when the player runs one (bizBp)
    //   err     rework: baseBp of the units made + a hashed wobble; an overlap that is too narrow adds a misunderstood spec now and then (failBp a month, less with a playbook: failCut1/2; +failAdd, and a slip of slipBp of the output); the client credit on rework (credBp of its price)
    //   doc     a handover document (docs 1) and a full process (docs 2): once, effective after lag months: the errors fall by cutBp (cumulative), the player's blocks fall by one, the dip of a lost lead shrinks
    //   lead    the lead leaves at a hashed month between lo..hi (since the start); a raise (retainBp: the chance that the lead stays) costs raiseBp of the lead's wage a month; the output dips for dur months
    //   fest    a hashed festival week once a year: the output falls festBp for that month, less if planned for (planF) and with a playbook (docF)
    //   goal    the lesson: `months` in a row with sold units at units or more and at most `blocks` of the player's blocks, or, the open way, the same months with altUnits and a monthly result of altBp of the unit or more
    rm: {
      inr: { band: [38000, 48000, 1000], pullBp: 350, noiseBp: 300, loBp: 7200, hiBp: 13500 },
      open: { agSetupBp: 5000, diSetupBp: 17000, agLawBp: 200, diLawBp: 900, floatM: 2, spreadBp: 120, taxBp: 2800, hairBp: 3000 },
      team: { payBp: 2300, leadMul: 15000, per: 10, ramp: [4000, 7500], skill: [9200, 10800, 100], runBp: 280, max: 4 },
      ag: { marginBp: 3400, placeBp: 1500, notice: 1, dipBp: 3200, dur: 2, minTerm: 3 },
      di: { compBp: 1800, accBp: 350, recBp: 2200, notice: 2, dipBp: 5000, dur: 4 },
      work: { priceBp: 640, demBp: 11500, seasonBp: 800, bizBp: 1200 },
      err: { baseBp: 1800, wobBp: 700, failBp: 1400, failWide: 500, failAdd: 2600, slipBp: 1500, credBp: 3500, failCut1: 4000, failCut2: 6500, shortBp: 2500 },
      doc: { c1Bp: 9000, c2Bp: 14000, lag: 2, cut1Bp: 3500, cut2Bp: 5500, dip1: 6000, dip2: 4000 },
      lead: { lo: 10, hi: 20, retainBp: 6500, raiseBp: 2000 },
      fest: { festBp: 1800, planF: 3000, docF: 7000, from: 8, to: 10 },
      sync: { changeBp: 150 },
      goal: { months: 12, units: 22, blocks: 1, altUnits: 20, altBp: 6000, qMonths: 6, qBp: 1200, mMonths: 6, mBp: 2500 },
    },
    // chapter 22 (sim/legacy22.js, sim/legacy22_cost.js): handing on and giving. GAME ASSUMPTIONS, not law or advice (every rate is "הנחת סימולציה"); every amount is a share of the household's own month (`unitOf`).   [ch22]
    //   ment    mentoring a young person: `blocks` of the month, `costBp` of the unit a month; `stages` = months of mentoring that bring the young person to step 1..5
    //   daf     a fund set aside for giving (irrevocable: the money leaves the household's net worth): a deposit of `dep` units; a monthly grant of `gr` shares of the unit; a tax credit of `credBp` of a deposit, on at most `capU` units of deposits a game year (never more than the gift); `ahead` months the fund must cover
    //   heirs   a plan for continuity (who continues, and a share for the causes): a one-time fee of `feeBp` of the unit, `shares` of the estate for the causes
    //   succ    handing on a shop that ran at least `minM` months: value = `multBp` of a year's profit (the last twelve results), at most `capBp` of it and at least the liquidation value; sell now (`sell`), hand to a manager or partner over `hand.stage` months (one hashed slip) or a managed transition (`trans`: part now, the rest over `trans.stage` months with a block a month); tax as on a gain; a receivable counts at a haircut of `hairBp`
    //   goal    the lesson: the plan in force and a fund that covers `ahead` months for `months` in a row, or (the open way) the same months of mentoring; the other goals: `ment` months of mentoring, deposits of `dep` units in all
    lg: {
      ageCap: 75,
      ment: { blocks: 1, costBp: 120, stages: [3, 7, 12, 18, 26] },
      daf: { dep: [1, 3, 6], gr: [1000, 2500, 5000], credBp: 3500, capU: 10, ahead: 12 },
      heirs: { feeBp: 600, shares: [0, 1000, 2500] },
      succ: { minM: 24, multBp: 22000, capBp: 30000, feeBp: 300, hairBp: 1500, sell: { discBp: 8500, stage: 1, upBp: 10000 }, hand: { discBp: 10000, stage: 24, upBp: 1000, slipBp: 1500 }, trans: { discBp: 9500, stage: 12, upBp: 4000 } },
      goal: { months: 12, mentM: 12, depU: 4, altMent: 12 },
    },
    // chapter 9 (sim/family.js, sim/family_cost.js): a household with a child. GAME ASSUMPTIONS, not law or advice; the shekel amounts are in shekels (indexed to prices), the rest relative to the household's own month (`unit`).   [ch9]
    //   bands   the child's monthly cost by age in months (`to` = the first month of the next band): a baby, daycare, kindergarten, school; `blocks` = the time blocks the child takes from the month;  lifeBp = by lifestyle
    //   leave   parental leave: up to `maxMonths` months, booked while the child is younger than `maxAge` months, from next month; the pay slip is `payBp` of the usual gross in those months (reduced income, no illness)
    //   gap     a pause in the pay slip that comes to some lives (`chanceBp` by a hash of the seed, never a stream): `months` months, from `after` + 0…`span` months after the chapter opens, at `payBp` of the usual gross
    //   ins     two plain policies for the income of the household: premium = premBp of the unit a month, pays covBp of the pay that is missing in a gap, at most `cap` months, only after `waitMonths` months of cover; leaving needs `noticeMonths`
    //   save    the child's savings: a monthly deposit of levelsBp of the unit (nothing is added, nothing is promised); taking it out early costs earlyBp;  doc = the family arrangements paper (a fee of docBp of the unit)
    //   support what the parents ask for every month, bp of the unit; ended by notice
    fam: {
      bands: [{ to: 12, cost: 1600, blocks: 2 }, { to: 36, cost: 3200, blocks: 1 }, { to: 72, cost: 2000, blocks: 1 }, { to: 100000, cost: 1700, blocks: 1 }], lifeBp: { frugal: 8500, normal: 10000, comfortable: 12500 }, allowance: 170,
      leave: { maxMonths: 4, maxAge: 12, payBp: 6000 }, gap: { chanceBp: 4000, after: 10, span: 30, months: 4, payBp: 5000 },
      ins: { p1: { premBp: 350, covBp: 5000, cap: 3 }, p2: { premBp: 700, covBp: 7500, cap: 6 }, waitMonths: 6, noticeMonths: 1 },
      save: { levelsBp: [0, 400, 800, 1200], earlyBp: 500, docBp: 1500 }, support: { levelsBp: [500, 900, 1400], noticeMonths: 2 }, needMonths: { path: 2, cushion: 6 } },
  },
});
/** What each rules number switches on. A life keeps the number it started with (a schema-1 save stays on rules 1 until the
 *  player accepts the new rules — sim/legacy.js upgradeRules). */
export const RULES = Object.freeze({
  1: Object.freeze({ time: false, arrangement: false }),
  2: Object.freeze({ time: true, arrangement: true }),
  // rules 3 (schema 4, the review of work/life-c): docs/life-sim/03-ECONOMY.md §16
  //   tracks   chapter goals by track — earned income is a salary OR a business; a goal that is held can be lost and regained
  //   fairOpen the opening gives every background the same person (experience and skills never depend on the family)
  //   debtCap  a debt arrangement is re-spread a limited number of times and can never grow past a ceiling
  //   wear     working at low energy has a price: a higher chance of losing the job
  //   grants   the advisor's question quota grows at milestones
  3: Object.freeze({ time: true, arrangement: true, tracks: true, fairOpen: true, debtCap: true, wear: true, grants: true }),
  // rules 4 (schema 6, the review of work/life-globe): docs/life-sim/03-ECONOMY.md §18
  //   v4       the family-home discount ends at 21–22 · a worn-out study month is a month off (a real rest), not a paid
  //            month that does not count · level 2 by tenure · a promotion changes stability and hours · chapter 3 has a
  //            seventh goal (depth in one track) and needs 6 of 7 · the tuned market and fund numbers (ECON4 in the content files)
  4: Object.freeze({ time: true, arrangement: true, tracks: true, fairOpen: true, debtCap: true, wear: true, grants: true, v4: true }),
  // rules 5 (the balance pass with the story on): docs/life-sim/03-ECONOMY.md §19
  //   v5       the numbers of ECON.v5 — everything of rules 4 stays switched on
  5: Object.freeze({ time: true, arrangement: true, tracks: true, fairOpen: true, debtCap: true, wear: true, grants: true, v4: true, v5: true }),
  // rules 6 (chapters 4–9, docs/life-sim/08-CHAPTERS-4-9.md G1): everything of rules 5 stays switched on and behaves as before;
  //   v6       the numbers of ECON.v6 and the chapters whose `fromRules` is 6. Until a chapter adds content a rules-6 life plays like rules 5.
  6: Object.freeze({ time: true, arrangement: true, tracks: true, fairOpen: true, debtCap: true, wear: true, grants: true, v4: true, v5: true, v6: true }),
});
export const rulesOf = (st) => RULES[st.rules] || RULES[ECON.rules];
