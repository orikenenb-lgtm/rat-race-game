# 03 — ECONOMY: model, numbers, balance targets

**Every number here is a game assumption.** The setting resembles Israel (₪, monthly pay, loans linked to a prime rate) so the
player's intuition works, but the figures are synthetic and chosen to be consistent with each other. They are not statistics,
not tax law and not advice. No real data feed is used; if one is ever added it needs a source, a date and a fallback
(`02` §10). Source of truth for the built part: `js/lifesim/content/economy.js`, `content/jobs.js`, `content/openings.js`.

Marks: **[built]** implemented and tested · **[design]** formula agreed, not built.

## 1. Units and rounding **[built]**

| Thing | Unit | Rule |
|---|---|---|
| Money | integer agorot | never a float in state; `ledger.post` throws on a fraction |
| Rates | basis points per **year** | a month of interest = `round(balance × bp / 120000)` (`money.monthInterest`) |
| Price level | parts per million, starts at 1,000,000 | `indexed(amount, cpiPpm)` |
| Probabilities | basis points | compared with `floor(u × 10000)` |
| Rounding | half up on the absolute value | one function, `mulDiv` |
| Loan payment | rounded **up** to an agora | the plan never runs long; the last payment is the small one |
| Splits | largest remainder (`allocate`) | parts always add up to the total |
| Time | one turn = one month; a year = 12 turns | annual rates are divided by 12, not compounded monthly (stated to the player as "ריבית שנתית, מחושבת כל חודש") |

## 2. The balance sheet the player sees

Liquid cash · assets (at last estimate) · liabilities (loans, overdraft, unpaid bills) · net worth · income · expenses ·
monthly flow · realised vs unrealised gain. Each is a sum of ledger accounts (`02` §6), so the report cannot disagree with
what happened. In schema 1 there are no non-cash assets yet, so net worth = cash − liabilities.

## 3. Work **[built: one job at a time]**

| Job | Track | Gross / month | Net (rule below) | Hours / week | Base hire chance | Base layoff chance / month | Yearly merit raise | Open to |
|---|---|---|---|---|---|---|---|---|
| שירות ומכירות במשמרות | service | ₪7,200 | ₪6,696 | 42 | 70 % | 1.2 % | 1.5 % | everyone |
| עוזר טכנאי | trade | ₪8,400 | ₪7,722 | 45 | 50 % | 0.8 % | 3.0 % | practical ≥ 1, or the tech certificate, or the cousin contact |
| תמיכה טכנית במשרד | office | ₪9,300 | ₪8,469 | 42 | 35 % | 0.7 % | 3.5 % | digital ≥ 2, or the tech certificate, or matriculation + people ≥ 2 |
| תפקיד זוטר בעסק המשפחתי | family | ₪6,800 | ₪6,324 | 48 | 100 % | 0.2 % | 2.0 % | template `r2` only |

- **Pay slip**: deductions = 7 % of gross + 10 % of the part above ₪7,500. One "tax" line; the gross is the income, the
  deduction is an expense, the net reaches the account.
- **Hiring** (per month of applying): `base × 4 % ÷ unemployment` + 10 points for a relevant contact + 4 points per full year
  of experience, limited to 5–95 %. A new job pays from the month after hiring. Applying while employed is allowed; the switch
  happens only to a better-paid job.
- **Layoff**: `base × unemployment ÷ 4 %` per month; the month of notice is still paid.
- **Raise**: every 12 months in the same job: merit (halved in a slowdown) + the current inflation rate.
- Starting pay follows the price level of the month of hiring.
- **[design]** ladders: each track gets 3 levels (requirements: months in level, a skill or a certificate); part-time variants
  at 60 % pay and 3 time blocks; changes in demand per track tied to the regime (trade gains in a boom, office holds in a
  slowdown).

## 4. Living costs **[built]**

Per month at the starting price level, re-priced by the index every month:

| | חסכוני | רגיל | נוח |
|---|---|---|---|
| At the family home | ₪1,700 | ₪2,500 | ₪3,700 |
| Renting a room | ₪2,900 | ₪3,800 | ₪5,200 |

Housing: contribution at home ₪0–1,000 (by template); a rented room ₪1,800–2,900, re-priced by the index once a year on the
lease date. Family obligation (poor templates): ₪500–1,500, fixed in nominal terms. Unplanned expense: 5 % chance a month,
₪400–3,500 × index, then three quiet months.

## 5. Credit **[built: bank loan, overdraft, unpaid bills]**

| Item | Rule |
|---|---|
| Bank loan | 6–60 months, level payment, rate = prime + 4.5 % (prime + 3 % with a family guarantor); 1 % opening fee; the payment is re-spread when prime moves |
| Who gets one | has a job; 3 months in it or a guarantor; no unpaid bills or missed payment; amount ≤ 6 × net pay; all loan payments together ≤ 35 % of net pay; at most 3 loans |
| Each payment | interest = balance × rate ÷ 12 → expense; the rest → principal, which is **not** an expense (test E checks every payment of a 12-month loan) |
| Missed payment | nothing leaves the account; the month's interest + ₪60 fee are added to the debt and the plan is re-spread |
| Early repayment | from cash only; all principal; the payment drops, the term stays |
| Overdraft | limit = max(₪1,500, half the net pay); rate = prime + 6.5 %; any cash at month end pays it down first |
| Unpaid bills (arrears) | what cash and the overdraft cannot cover; rate = prime + 9 % |
| Collapse | unpaid bills ≥ 3 ordinary months of spending, or one loan missed 3 months in a row. Rules 1: the game ends. Rules 2: a debt arrangement (§13) |

**[design]** collateral loans (a property secures its own mortgage: up to 70 % of the price, 15–25 years, prime + 1.5 %),
business credit lines priced by the business's months of history, and a credit score (0–100: +1 per clean month, −15 per
missed payment, −30 for an arrangement) that moves spreads by up to ±1.5 points.

## 6. The wider economy **[built]**

One regime drives three numbers, and those numbers reach several systems at once — prices are not rolled independently.

| Regime | Stays (per month) | Inflation target | Unemployment target |
|---|---|---|---|
| צמיחה (boom) | 94 % | 3.8 % | 3.2 % |
| רגיל | 94.5 % | 2.5 % | 4.0 % |
| האטה (slowdown) | 92 % | 1.2 % | 6.2 % |

Each month inflation moves 0.10 and unemployment 0.15 points toward the regime's target, ± 0.10 noise. The price index grows
by inflation ÷ 12. Once a quarter the prime rate moves one step of 0.25 toward inflation + 3.5 %, inside 1.5–11 %.

| Number | Reaches |
|---|---|
| Prime | every loan's rate and payment, the overdraft, unpaid bills; **[design]** mortgage affordability and property prices (−), deposit interest (+) |
| Price index | living costs, rent (yearly), starting pay, unplanned expenses; **[design]** stock cost and prices of a business |
| Unemployment | chance to be hired (−), chance of a layoff (+); **[design]** tenant vacancy (+), business demand (−) |
| Inflation | yearly raise; **[design]** rent renewals |
| Regime | merit raises; **[design]** fund returns (mean and spread), business sales, asking prices |

The player sees the regime as news ("הריבית עלתה ברבע אחוז"), never the transition table.

## 7. Study **[design]**

One track in chapter 1: an evening professional certificate. Tuition ₪9,600 in 12 monthly payments of ₪800, or ₪8,900 up
front; 12 months; 2 time blocks; −1 energy a month. Requirements: free blocks. Progress needs energy > 2 that month, otherwise
the month does not count (it can be repeated; nothing is lost but time). The certificate sets `edu` to `tech` and opens the
`trade` and `office` ladders; it adds to the hire chance, it does not promise a job (the hire roll still runs).

## 8. First business **[design]** (the weekend stand of `opp_stand`)

Per month, all integers:

```
customers   = base(season in seed) × demandBp(regime) × marketing(0.8–1.3) × competition(0.7–1.0)
units       = min(customers × conversion(price), stock on hand)
sales       = units × price                                   → I:sales        (turnover)
cogs        = units × unit cost                               → X:cogs         (stock leaves A:stock)
gross       = sales − cogs
costs       = pitch rent + helper wages + marketing + licence → X:…
profit      = gross − costs                                   (the P&L line)
cash flow   = profit − stock bought this month + stock used   − loan principal − owner's draw
```

The screen shows turnover, profit and cash flow as three separate lines with one sentence each, because a stand can sell a
lot, profit a little and still run out of cash when it restocks. Working capital is the stock plus the float; a partner holds
a share in basis points and receives that share of every draw. Outcomes after three months fall in one of four bands
(loses money / breaks even / small steady profit / grows) decided by the seed's season, the regime and the check the player
made — never by one roll.

## 9. First property **[design]** (chapter 3; the numbers are fixed now so earlier chapters aim at them)

Purchase: price + 6 % costs (tax, lawyer, agent). Mortgage up to 70 %, the rest is equity. Each month: rent in, mortgage
payment (interest → expense, principal → liability), maintenance 0.08 % of value, insurance ₪90, vacancy risk 4 % a month ×
unemployment ÷ 4 % when a lease ends (leases are 12 months), a tenant event stream. Value follows the index and moves against
the prime rate. Selling: a listing takes 2–6 months (longer in a slowdown), costs 2 % + tax on the realised gain, repays the
mortgage, removes the asset and its future rent (test planned in `02` §11).

## 10. Investments **[design]**

One index fund from chapter 1 (so cash has an alternative): monthly return drawn from the `market` stream, mean and spread by
regime (boom +0.9 % ± 3 %, normal +0.6 % ± 3.5 %, slowdown −0.2 % ± 5.5 %), a 0.1 % monthly fee, a 0.3 % buy / sell cost,
money arrives two days later (modelled as next month). Units are integers (milli-units). Unrealised change goes to
`Q:revaluation`; only a sale creates `I:gain` or `X:loss`. Nothing is called guaranteed anywhere in the text.

## 11. Balance: targets and how they are measured

Tool: `node tools/lifesim-sim.mjs --seeds=500 --months=36 --policies=steady,spender,idle` (deterministic; under 2 s).
Policies are in `js/lifesim/bots.js`: **steady** (looks for work at once, spends by the cushion, borrows only a small bridge),
**spender** (easy job, comfortable lifestyle, borrows when allowed), **idle** (never works). Each seed is played once per
background with the background forced.

### Measured on this branch (commit of this document; raw data `docs/life-sim/data/sim-500.json`)

| Policy | Background | n | Collapse % | Chapter 1 opened % | Median month opened | Employed at month 12 % | Median net worth, month 12 | Median net worth, month 36 |
|---|---|---|---|---|---|---|---|---|
| steady | rich | 500 | 0 | 100 | 9 | 99.2 | ₪91,947 | ₪236,187 |
| steady | middle | 500 | 0 | 99.4 | 9 | 99 | ₪45,041 | ₪157,130 |
| steady | poor | 500 | 1 | 99 | 10 | 98.2 | ₪29,686 | ₪134,453 |
| spender | rich | 500 | 0 | 100 | 9 | 98.8 | ₪59,963 | ₪122,448 |
| spender | middle | 500 | 33.2 | 63 | 10 | 98.2 | ₪18,897 | ₪65,279 |
| spender | poor | 500 | 16.6 | 71.4 | 10 | 96.4 | ₪4,296 | ₪40,659 |
| idle | rich | 500 | 70 | 0 | — | 0 | ₪21,253 | −₪7,438 |
| idle | middle | 500 | 100 | 0 | — | 0 | −₪13,324 | −₪14,523 |
| idle | poor | 500 | 100 | 0 | — | 0 | — | −₪17,611 |

Per template (steady): collapse 0–1.9 %, chapter opened 98.1–100 % for all nine. Per template (spender): the two renting
templates collapse most — `m2` 88.3 %, `p2` 39.9 % — because a comfortable lifestyle on an entry wage does not cover rent.

### Targets and verdict

| # | Target | Measure | Now | Verdict |
|---|---|---|---|---|
| B1 | No blocked opening: a careful player opens chapter 1 from every template | steady, per template ≥ 60 % | 98–100 % | met (asserted in test I) |
| B2 | Careful play rarely collapses, but can | steady collapse 2–8 % per background | 0–1 % | **too safe** |
| B3 | Choices matter | spender collapse > steady collapse | 33 % vs 0 %, 17 % vs 1 % | met (asserted) |
| B4 | The opening matters without deciding | same play: rich ends above poor, and poor still opens the chapter | ₪236K vs ₪134K; 99 % | met (asserted); the gap is mostly the starting cash |
| B5 | Chapter 1 takes about a year for a careful player, longer from a harder start | median 11–15 months; poor − rich ≥ 2 months | 9, 9, 10 | **too fast, too flat** |
| B6 | An entry-level life saves a little | steady saving rate 8–20 % of net pay | roughly half of net pay for a player living at the family home (median net worth grows ≈ ₪3,500 a month) | **too generous** |
| B7 | Not working is not survivable for long, by explicit design | idle collapse within 36 months: poor / middle 100 % | 100 % / 100 %; rich 70 % | met |
| B8 | No dominant first-year plan | no single plan > 60 % of opened chapters in every background | not measurable yet (one job, no study, no business) | open |
| B9 | Every state is healthy | `problems()` empty after every month | 0 of 124,084 months | met (asserted) |

**Honest reading**: the core is correct (the books balance, nothing impossible happens) but the game it describes is too easy,
because the only money sinks are housing, living and rare unplanned expenses. B2, B5 and B6 are expected to move into range
when the designed systems give money and time somewhere to go — tuition, the stand's capital, transport to a job in another
city, sending more home — and when time blocks limit the best job. They are tuned in wave 3 against this same table, with
`ECON.rules` bumped at each outcome-changing change. Until then no number in this file should be read as final.

## 12. Time and energy **[built, rules 2]** — `js/lifesim/time.js`, constants in `ECON.time`

| Activity | Blocks (of 8) | Energy a month | Money |
|---|---|---|---|
| Full-time job (42–45 h) | 5 | −2 | the job's gross |
| Full-time job of 48 h (the family firm) | 5 | −3 | the job's gross |
| Part-time, any job | 3 | −1 | 60 % of the gross; experience every second month |
| Extra shifts (full-time only) | 1–2 | −2 each | a fifth of the monthly gross each, on the same pay slip |
| Study (needs a track — T2-05) | 2 or 3 | −1 | — |
| Side project (needs a business — T2-06) | 1–3 | −1 per block above the first | — |
| People | 1 | +1 | — |
| Story event | what the event asks | 0 (the event may add −2…+2 in total) | — |
| Rest (automatic when ≥ 1 block is free) | — | +2, once | — |

Energy 0–10, starts at 7; the month's fall is limited to 2. Low (≤ 3): hire chance × 0.75 and a study month does not count.
Zero: one activity is given up for the month. §7 above said "progress needs energy > 2"; the built rule is one threshold for
both effects: above 3.

Sustained levels: a full-time job alone holds its level (−2 +2); with a block for people it gains 1 a month; the 48-hour job
loses 1 a month alone and holds with people; part-time gains 1 (2 with people); two extra shifts lose 2 a month.

## 13. The debt arrangement **[built, rules 2]** — `sim/credit.js`, constants in `ECON.arrangement`

`debt = loans + overdraft + unpaid bills`; `fee = 5 % × debt` (an expense); `rate = prime of that month` (frozen, no spread);
`payment = level payment over 24 months` (fixed). Each month: interest = balance × rate ÷ 12 → expense, the rest → principal,
from cash only. No overdraft and no loan while it runs; no loan for 6 months after. A renter's rent drops to at most ₪1,500 ×
index. Lifestyle → frugal; "comfortable" refused. Missed month: interest is added, nothing else. A second collapse (new unpaid
bills ≥ 3 months, where a month now includes the arrangement payment) adds the new bills + 5 % of them and spreads everything
over 24 months again at the same frozen rate.

## 14. Measured with schema 2 (500 seeds, 36 months; raw data `docs/life-sim/data/sim-500-s2.json`; 60 months in `sim-500-s2-60m.json`)

`node tools/lifesim-sim.mjs --seeds=500 --months=36 --policies=steady,spender,idle,grinder,parttime` → 270,000 months, 0 unhealthy states.

| Policy | Background | Collapse % | Recovered % of collapsed (36 m / 60 m) | Chapter 1 opened % | Median month opened | Median net worth m12 | Median net worth m36 | Low-energy months % | Lives that gave up an activity % |
|---|---|---|---|---|---|---|---|---|---|
| steady | rich | 0 | — | 100 | 9 | ₪91,947 | ₪236,187 | 0 | 0 |
| steady | middle | 0 | — | 99.4 | 9 | ₪45,041 | ₪157,130 | 0 | 0 |
| steady | poor | 1 | 100 / 100 | 100 | 10 | ₪29,440 | ₪134,511 | 0 | 0 |
| spender | rich | 0 | — | 100 | 9 | ₪53,780 | ₪97,733 | 31.3 | 37.6 |
| spender | middle | 33.2 | 0 / 91.1 | 63 | 10 | ₪18,897 | ₪65,279 | 0 | 0 |
| spender | poor | 16.6 | 13.3 / 52.9 | 73.6 | 10 | ₪4,325 | ₪41,732 | 0 | 0 |
| idle | rich | 70 | 0 / 0 | 0 | — | ₪15,513 | −₪32,616 | 0 | 0 |
| idle | middle | 100 | 0 / 0 | 0 | — | −₪25,640 | −₪103,856 | 0 | 0 |
| idle | poor | 100 | 0 / 0 | 0 | — | −₪46,565 | −₪136,412 | 0 | 0 |
| grinder | rich | 0 | — | 100 | 9 | ₪105,224 | ₪250,555 | 89.6 | 100 |
| grinder | middle | 0 | — | 100 | 9 | ₪58,324 | ₪170,686 | 88.7 | 100 |
| grinder | poor | 1 | 100 / 100 | 100 | 10 | ₪41,687 | ₪147,699 | 90.2 | 100 |
| parttime | rich | 0 | — | 100 | 9 | ₪47,459 | ₪79,429 | 0 | 0 |
| parttime | middle | 36.8 | 0 / 2.7 | 62.4 | 10 | ₪8,544 | ₪21,893 | 0 | 0 |
| parttime | poor | 38.6 | 2.1 / 2.1 | 47.4 | 21 | −₪4,315 | ₪5,237 | 0 | 0 |

"Collapse" now means "reached a debt arrangement at least once"; in the 60-month run the collapse shares are higher because
more months were lived (spender middle 36 %, poor 31 %; idle rich 92.8 %).

Reading, without softening:

- **steady** is the schema-1 table almost to the shekel: the careful bot never overworks, so the new systems do not touch it.
  B2, B5 and B6 are exactly as out of range as before.
- **Collapse no longer ends anything.** A careless renter who collapses and keeps spending the same way needs the full 24
  months: nobody has recovered by month 36, 91 % (middle) and 53 % (poor) by month 60.
- **idle**: the life goes on, in debt that only grows (−₪245K at month 60 from a poor opening). Nothing limits it. This
  replaces "not working ends the game" with "not working is a hole that keeps getting deeper" — a design decision is needed on
  whether that is acceptable (a floor, family help with a price, or a harder consequence).
- **grinder**: two extra shifts every month reach energy 0 in four months and then stay there (the shifts are given up every
  month). It still ends ≈ ₪13K ahead of steady, because the only cost of low energy so far is the hire chance. Until study and
  business give energy something to be needed for, overwork is under-priced. B8 stays open.
- **parttime** on an entry wage does not carry a rented room: 37–39 % collapse in middle and poor openings. Part-time is a
  real cost here, as intended, and is only comfortable at the family home.
- **spender / rich**: the 31 % low-energy months are the 48-hour family-firm job taken without ever giving a block to people.

## 15. The first shop — the reference scene's business model **[built]** — `scenes/shop.js`, `sim/business.js`, constants in `content/scenes/shop.js`

Every number below is a game assumption, like the rest of this document. The model exists so that the scene's sheet, the
owner's answers, the inspections, the bargaining and the months after the purchase all come from **one** set of numbers
(brief v2 §13: "הנתונים נובעים ממודל העסק").

**What is generated, once, when the player first lands** (from the game seed and the offer's serial number; a private
generator with a fixed number of draws; amounts at the price level of that day):

| Part | Range |
|---|---|
| Kind | kiosk · flower shop · phone accessories and repairs · toys and stationery — each with its own ranges |
| True month | turnover ₪12–34K · cost of goods 35–70 % of turnover · rent ₪1.6–3.4K · one part-time worker ₪2.4–4.6K · other ₪0.5–1K → **true profit** (can be negative) |
| The owner's sheet | his turnover = the true one × (1 + bias): *straight* −3…+3 % (35 % of owners) · *modest* −12…−5 % (12 %) · *rosy* +6…+16 % (35 %) · *hiding* +15…+30 % (18 %). Costs on the sheet are the true cost rates applied to that turnover. |
| Asking price | stock (40–80 % of a month's goods) + equipment (₪2.5–8K) + goodwill (9–18 months of the **stated** profit), rounded up to ₪500, at least ₪14K |
| Why he sells → lowest price he would take, patience | retiring 80–92 % of the asking price, 2–3 rounds · moving 70–86 %, 2–4 · tired 76–90 %, 2–3 · needs money fast 64–80 %, 3–4 · the business is weakening 60–78 %, 3–4 |
| Lease | 3–30 months left; at renewal the rent rises 0–5 % (45 %) or 8–25 % (55 %) |
| Equipment | good (45 %) · worn: ₪2.5–5K in 10–20 months (35 %) · failing: ₪4–9K in 2–8 months (20 %) |
| The street | nothing (60 %) · a chain store opens in 4–14 months, turnover −10…−22 % (25 %) · an office building opens, +8…+15 % (15 %) |
| Supplier's bill | none (75 %) · ₪2–7K that passes to the buyer 20 days after the purchase **unless the accountant found it** (25 %) |
| Instalments | 70 % of owners agree: 25–40 % down, the rest over 12–30 months at prime + 2–4 % |
| Time | the offer stands 25–45 days; after 10–18 days: nothing (50 %) · another buyer shows interest, the owner's lowest price +4 % of the asking price (25 %) · no buyer, the price −6 % and the lowest price −4 % (25 %); at the end: sold to someone else (60 %) or renewed once for 30 days at −8 % (40 %) |

**What the player can do** — each fixed in cost and time, shown before confirming:

| Action | Money | Days | Reveals |
|---|---|---|---|
| Seven questions to the owner | — | — | his answer: the truth, a dodge (*rosy* owners, when the truth hurts the sale) or a reassurance (*hiding* owners) — always labelled "הבעלים אומר" |
| Look around the shop | — | 0 | how the equipment looks; a wide range for the turnover (±20 %) |
| Sit a day and count customers | — | 1 | a narrow range (±5 %); what is planned in the street |
| Accountant reads the books | ₪900 | 3 | the true turnover and profit; a supplier's bill |
| Lawyer reads the lease | ₪600 | 2 | months left and the rise at renewal |
| Technician checks the equipment | ₪350 | 1 | when it must be replaced and what it costs |
| The advisor | one question of the quota | — | the player's own situation against what is known and not known |

**Bargaining.** An offer is accepted exactly when it is at or above the owner's lowest price today =
`max(40 % of the asking price, his generated lowest price + what time did − what the checked findings are worth)`.
Checked findings are worth: half of a checked repair bill · three months of a checked rent rise of 8 % or more · 2 % of the
asking price for a checked chain store · half of the goodwill that checked books do not justify. A refused offer costs one
round of patience (two if it is under 60 % of the asking price) and brings a counter-offer half-way, never under his lowest
price; when patience ends the last counter-offer is the price. **The odds shown before an offer** are computed from the same
tables: among all owners that could stand behind this asking price and fit what the bargaining has already shown, the share
whose lowest price is met. Measured over 500 seeds (first offers; mean odds shown → share accepted): −5 % 100 → 100 ·
−10 % 95 → 93 · −15 % 73 → 71 · −20 % 49 → 47 · −30 % 13 → 12; second offers after a refusal are within 6 points
(`tests/lifesim_shop.test.mjs` E).

**Owning it** (`sim/business.js`): the price is an asset at cost (`A:business:<id>`; no depreciation — an assumption). Once a
month, on the day of the month it was bought: turnover (± 6 % season, a fixed function of the shop and the month) in,
goods / rent / worker / other out, and the pay-slip tax rule on a positive profit. The owner's time: with no `side` block in
the month the turnover is 88 %, one block 100 %, two 104 %, three 107 % (the first month is a handover: 100 %). Wages, other
costs and turnover follow the price index; rent changes at the lease renewal. Instalments to the seller are an ordinary
prime-linked loan paid on bills day. Closing: stock and equipment fetch 30–50 % of their value, the lease is ended for one
month's rent, the rest of the book value is a loss; a debt to the seller stays.

### Measured — 500 seeds (`docs/life-sim/data/shop-500.json`, written by `node tools/lifesim-shop.mjs`)

"Verdict" judges a deal by the model's truth over the first 24 months (every hidden fact arriving on its day, standard
effort, no seasons): **good** — the price comes back · **fair** — at least half of it · **poor** — less · **loss** — the shop
loses money. The shop still exists after 24 months; its later value is not counted.

| The 500 offers | good | fair | poor | loss |
|---|---|---|---|---|
| bought at the asking price | 41.0 % | 32.2 % | 14.4 % | 12.4 % |
| bought at the owner's lowest price (no findings) | 54.8 % | 23.4 % | 9.4 % | 12.4 % |

Asking price: median ₪57,500 (10th–90th percentile ₪18,500–₪107,500). True monthly profit: median ₪2,790 (on the owner's
sheet: ₪3,596); 6.4 % of the shops lose money every month; the sheet overstates the profit by more than ₪200 in 57.6 %;
26.4 % hide an upside (a modest owner, or the office building).

Four scripted players, each through the real state machine, with a life that can afford any shop (test capital):

| Player | Buys | Of what it bought: good / fair / poor / loss | Median two-year result minus price | Paid (of asking) | Fees · days |
|---|---|---|---|---|---|
| naive — asks about instalments, buys at the asking price | 100 % | 41.0 / 32.2 / 14.4 / 12.4 % | **−₪6,626** | 100 % | ₪0 · 0 |
| haggler — a look, bargains at any chance above a fifth, buys | 100 % | 52.4 / 24.8 / 10.4 / 12.4 % | **+₪2,089** | 85 % | ₪0 · 0 |
| careful — every question, every check, offers at even odds, buys only what the checked profit pays back in two years | 72.4 % (walks away from 27.6 %) | 81.2 / 14.4 / 3.3 / 1.1 % | **+₪19,047** | 80 % | ₪1,850 · 7 |
| decliner — looks and leaves | 0 % | — | — | — | ₪0 · 0 |

Reading it honestly:

- **Not all good, not all bad**, and preparation — not the dice — moves the result: ₪25,700 between the naive and the careful
  median. Care is not a guarantee: 18.8 % of what the careful player buys still does not return its price in two years
  (a chain store or a lease rise that the two-year test of "checked profit" does not weigh).
- The haggler shows that bargaining alone is worth about ₪8,700 at the median and does nothing against a bad shop
  (12.4 % losers, the same as the naive player).
- **Affordability with the seed's own money, on day 5 of a life**: cash for the asking price — rich 37 %, middle 7 %, poor 0 %;
  the down payment where the owner takes instalments (69 % do) — rich 50 %, middle 31 %, poor 0.7 %. For most 18-year-olds the
  first visit is for learning, checking and walking away, and the shop is a goal to save toward. Whether that is the intended
  role of the reference scene is an owner decision (`06-BRIEF-V2-DELTA` §6, O-1).
- Not tuned to a target. There is no balance target for the shop yet; B2, B5, B6, B8 (§11) are untouched by this work.

### Board squares **[built]** — `content/board.js`

A turn costs 5 days whatever the dice show. Short squares: an errand ₪40–240 (`X:errand`, paid like any bill: cash → overdraft
→ unpaid) · money that comes back ₪30–180 (`I:other`) · the economy news (no change) · a meeting in the street (a signal for
the story engine, no money) · an ordinary day. With 6 errand and 4 refund squares of 24 the board costs a player about ₪100 a
month net (6 turns) — an assumption, not yet balanced against the living costs of §4.

## 16. Rules 3 — what the independent review changed **[built, schema 4]** — `ECON.rules = 3`, constants in `ECON.v3`, `ECON.housing`, `ECON.chapter1`

A life keeps the rules number it started with. Rules 1 and 2 are untouched, byte for byte (`tests/lifesim_golden.test.mjs`:
2,400 schema-1 lives; `tests/lifesim_clock.test.mjs` G: 1,500 schema-2 lives). A new life starts on rules 3;
`upgradeRules(state)` moves an older one there when the player accepts. Everything below is a game assumption.

### 16.1 What changed

| Area | Rules 2 | Rules 3 | Where |
|---|---|---|---|
| The opening | two poor templates added 6–30 months of experience and a skill floor; family contacts (`ex_boss`, `community`, `family_lawyer`, `club`) raised the hiring chance | experience (0–18 months) and skills are the same draw for every background; only a contact the person rolled (`teacher` → office, `friend_biz` → service, `cousin_trade` → trade) helps an application. A background decides capital, housing, support, obligations, a guarantor, the family firm and who the mentor is | `opening.js`, `sim/work.js` |
| Chapter goals | five milestones; `work` and `self` needed a salary | five goals in four tracks (§16.2); earned income = salary **or** business; `cushion`, `clean`, `grow` count only while they hold | `sim/goals.js`, `content/chapters/ch1.js` |
| Net worth | a business at the price paid | **conservative**: a business at what it would fetch today (`liquidation − one month's rent`, never below 0; a share in the stand at half its book value). `netWorthBook()` keeps the ledger's number; `grow` counts the conservative one | `state.js` |
| Unplanned expense | 5 % of months, ₪400–3,500 | 8 % of months, ₪500–8,000 (average ₪340 a month); still never within 3 months of the last one. Same two draws of `shock` | `sim/credit.js`, `ECON.v3.shock` |
| Losing a job | the job's base × unemployment | × 2 (shift work 2.4 % a month in a normal economy) | `ECON.v3.layoffBp` |
| Wear | low energy: harder to be hired, a study month not counted | + a month that starts with energy ≤ 3 doubles the chance of losing the job; a month that starts with energy 0 pays 90 % of the slip ("ימי מחלה") | `ECON.v3.lowLayoffBp`, `zeroPayBp` |
| Housing | family home or a rented room, fixed | a renter can move (`plan.move`): a room in a shared flat ₪1,200 + living 2,100 / 2,900 / 4,200 (move ₪500), or back to a place of their own ₪2,500 (move ₪1,200); re-priced by the index a year after moving in | `sim/credit.js stepMove`, `ECON.housing`, `ECON.living.room` |
| Debt arrangement | every collapse re-spread the whole debt with a new 5 % fee, without limit | re-spread once (`maxCount` 2). After that new unpaid bills join **without a fee**, and the debt can never be more than 12 months of the household's own costs (housing + frugal living + what it sends home): the excess is written off (`I:relief`) and recorded (`record.written`, log `debt-capped`) | `sim/credit.js`, `ECON.v3.arrangement` |
| Advisor quota | 3 for the whole life | 3 + 1 at each milestone: first earned month, first business, every year lived, the chapter | `advisor.js MILESTONES` |

The streams of a seed move exactly as on rules 2 (same draws every month), so two players with one seed still meet the same
economy; only the tables read from the draws differ.

### 16.2 Chapter 1 goals — four tracks, what exactly counts

Need `ceil(0.8 × 5) = 4`, at the same bills day, with no unpaid bill and no running arrangement. The opening is recorded once
and stays. `chapterStatus(state).rows` carries these sentences with the life's own numbers.

| Goal | Tracks | Keep | Counted |
|---|---|---|---|
| `work` — nine months of livelihood | career · business | once | `state.chapter.earn ≥ 9`: a month a salary was paid **or** a month a business of the player ran (a shop that posted its monthly result; the three-month season of a share in the stand). One month counts once |
| `cushion` — two months of costs in the account | stability | **held** | no overdraft and cash ≥ 2 × the ordinary monthly outgo. Lost when the cash is spent, counted again when it is back |
| `self` — four months in a row carried by one's own income | career · business | once | net salary + what the businesses left after tax ≥ every household expense of the month, four months running. Family support and loans are not earned income. A deliberate "achieved once" rule: it proves the player can carry themselves |
| `clean` — nine months without an unpaid bill | stability | **held** | nine clean months in a row; lost the month a bill is not paid or a loan payment is missed; regained after **three** clean months in a row (`cleanRegain`), not nine |
| `grow` — net worth up by three months of costs since 18 | assets | **held** | the **conservative** net worth ≥ opening net worth + 3 × the monthly outgo. The price paid for a shop is not growth |

Measured (`tests/lifesim_review.test.mjs` T): 25 lives with a profitable shop (true profit ≥ ₪4,500), three blocks a month in
it and no job for 36 months — **24 of 25 open the chapter** (median month 9; `work` 25, `self` 24). The same lives on rules 2:
0 of 8. A steady career life loses its cushion in month 2 and has it back in month 3; a life whose cash is spent every month
never opens the chapter on a cushion it no longer has.

### 16.3 Balance targets of rules 3, and what was measured

500 seeds × 3 forced backgrounds × 5 scripted players × 36 months, month mode, no story (`node tools/lifesim-sim.mjs --seeds=500
--months=36 --policies=steady,spender,idle,grinder,parttime --out=docs/life-sim/data/sim-500-s3.json`; 270,000 months, 0
unhealthy states). "In the red" = a month that ended with an overdraft or an unpaid bill. "No salary" = a month without a
salary after the first one. The tests of section E hold the targets on 300 seeds.

| # | Target | Measured (rich / middle / poor) | Verdict |
|---|---|---|---|
| R1 | steady: 30–52 % of the lives have a month without a salary | 40.6 / 41.2 / 42.2 % (rules 2: about 24 % laid off, almost none felt it) | met |
| R2 | steady: a month in the red — rich ≤ 3 %, middle 4–20 %, poor ≥ 80 % | 0.6 / 9.4 / 92.0 % | met |
| R3 | steady: a debt arrangement — rich ≤ 1 %, middle ≤ 3 %, poor 2–9 %; ≥ 70 % of them out of it by month 36 | 0 / 0.2 / 4.2 %; 95 % of the poor ones recovered | met — for a rich careful worker the risk stays the lost months of pay, not debt; that is deliberate |
| R4 | steady: chapter by month 12 — rich ≥ 95 %, middle 85–97 %, poor 60–85 %; by 36 ≥ 97 % | 99.6 / 93.4 / 75.2 %; by 36: 100 / 99 / 99.6 % | met |
| R5 | overwork does not dominate: the grinder ends with less than the steady worker in every background | ₪211,347 < ₪227,091 · ₪131,722 < ₪145,885 · ₪105,078 < ₪118,929; a month without a salary 64 % against 41 % | met (rules 2: the grinder ended ₪13–14K **ahead**) |
| R6 | part-time holds a room in a shared flat: lowest open-market part-time pay − (room + frugal living) ≥ 2 × the average unplanned expense; arrangement ≤ 6 % for a middle renter, ≤ 14 % for a poor one | ₪4,018 − ₪3,300 = ₪718 ≥ ₪680; m2 1.6 %, p2 8.0 % (rules 2: 36.8 % / 38.6 % of the background) | met |
| R7 | idle: the debt is bounded — at most 2 arrangements in a life, a capped balance never above 12 months of costs | most arrangements in one life 2; median debt at month 36 ₪23,780 / ₪41,180 / ₪46,542 (rules 2: net worth −₪32,616 / −₪103,856 / −₪136,412 and growing); over 60 months, 240 lives: never above the ceiling | met |

Before → after, the same tool (median net worth at month 36 in brackets):

| Player | Background | Arrangement % before → after | Chapter opened % before → after | Median net worth before → after |
|---|---|---|---|---|
| steady | rich | 0 → 0 | 100 → 100 | ₪236,187 → ₪227,091 |
| steady | middle | 0 → 0.2 | 99.4 → 99 | ₪157,130 → ₪145,885 |
| steady | poor | 1 → 4.2 | 100 → 99.6 | ₪134,511 → ₪118,929 |
| spender | rich | 0 → 0 | 100 → 99.8 | ₪97,733 → ₪84,535 |
| spender | middle | 33.2 → 34.4 | 63 → 63 | ₪65,279 → ₪51,766 |
| spender | poor | 16.6 → 18.8 | 73.6 → 66.8 | ₪41,732 → ₪29,582 |
| idle | rich | 70 → 74.6 | 0 → 0 | −₪32,616 → −₪23,801 |
| idle | middle | 100 → 100 | 0 → 0 | −₪103,856 → −₪41,243 |
| idle | poor | 100 → 100 | 0 → 0 | −₪136,412 → −₪46,781 |
| grinder | rich | 0 → 0 | 100 → 100 | ₪250,555 → ₪211,347 |
| grinder | middle | 0 → 0.2 | 100 → 99.4 | ₪170,686 → ₪131,722 |
| grinder | poor | 1 → 3.8 | 100 → 99.2 | ₪147,699 → ₪105,078 |
| parttime | rich | 0 → 0 | 100 → 100 | ₪79,429 → ₪71,725 |
| parttime | middle | 36.8 → 0.8 | 62.4 → 71.2 | ₪21,893 → ₪15,198 |
| parttime | poor | 38.6 → 8.2 | 47.4 → 45.8 | ₪5,237 → ₪4,603 |

Reading it honestly:

- The steady worker's median chapter month is still 9–10: the review's "100 % by month 9–10" became 93 % / 75 % by month 12
  for middle / poor, but a rich or careful middle start still opens the chapter as early as the goals allow. The goals'
  thresholds were not raised (their wording carries the numbers); if chapter 1 should take longer, that is a goals decision.
- A poor part-time start still opens the chapter in under half of the lives: a room is held, a cushion of two months is not
  built on ₪718 a month. That is the price of part-time, not a bug.
- The spender is as before: the warning player.
- Not measured in this table: lives on the board with the story and a shop (the tests play 270 of them for health, not for
  balance). The shop's own table is §15.

### 16.4 The shop after the review (addendum to §15)

- **Bargaining.** A counter-offer is `max(the middle between the standing price and the offer, the owner's lowest price +
  his margin)`; the margin is 2–8 % of the asking price, fixed per owner and hidden. An offer under 60 % of the asking price
  is an insult: a quarter of the owners end the talks (the price stays), half raise their lowest price by 5 % of the asking
  price, and it is answered as if it had been made at the 60 % line — so it can never buy a lower counter than the lowest
  polite offer. The rule is printed on the confirmation sheet. A rival buyer raises the standing price by the same amount as
  the lowest price, so the new price reveals nothing.
- **The odds shown** are the exact posterior: among all owners the generator could have made for this asking price (reason,
  lowest price, margin, patience), those who would have given every answer this owner gave. Measured on 4,000 shops, shown →
  accepted: first offers 3.5 → 3.9, 29.9 → 29.8, 50.2 → 50.2, 70.9 → 71.1, 92.4 → 93.1 %; later offers 2.5 → 2.1,
  30.4 → 32.9, 49.7 → 51.0, 70.1 → 63.9, 91.0 → 90.4 % (n ≈ 330 a band; a separate run of 16,000 shops, split by
  inspections and by drift, has every group within 1.3 standard errors).
- **One offer at the minimum, 2,000 shops:** the counter is the hidden lowest price in 0 (the review: 892 of 1,000); talks
  ended 23.5 %, lowest price raised 50.5 %; against the lowest polite offer it is never cheaper and dearer in more than 60 %.
  Mean price paid, of asking: no bargaining 100 % · one offer 5 % under 94.9 % · one lowball 91.2 % · lowballs until it ends
  90.9 % · a polite ladder 84.3 %.
- **The scripted players** (500 seeds, `docs/life-sim/data/shop-500.json`): naive unchanged (100 % bought, median −₪6,626);
  haggler paid 85 % of asking, median +₪1,052 (was +₪2,089: it no longer lands on the floor); careful 72.2 % bought, 81.2 %
  good, median +₪18,882, paid 80 %.
- **Net worth.** What a shop would fetch is a median 3 % of an asking price paid (10th–90th percentile 0–12 %; the review
  measured 9 % before the lease break is taken off). Paying the asking price moves the book net worth by nothing and the
  shown net worth down by almost the whole price.
- **Follow-up.** Closing the shop cancels its queued follow-up signal; the story then tells the closing, not the first month.
- **The poor background** still cannot pay for a shop on day one, by design (the review's recommendation: keep the price, do
  not subsidise). Its low-capital entry is the stand of the story: a share is a real asset (`sim/business.js openStake`),
  ₪6–9K for a full partner, or nothing for a share earned with work — offered to the same seeds whatever the background.

## 17. The first year completed — study, promotion, property, the fund, foreign currency **[built, schema 5]**

GAME ASSUMPTIONS throughout: synthetic numbers; the purchase tax, the tax on rent, the tax on a gain and the mortgage rules
are single flat rates of this game, not the law (the screens say "הנחת סימולציה"). §7, §9 and §10 above were the design;
this section is what is built. Randomness: none of these systems has a stream — every draw is `invest.draw(state, tag)`,
a hash of the life's seed and a tag (asset id + month), so a reload cannot re-roll and the path of a seed does not depend
on what the player did.

| System | File | What it does | Ledger |
|---|---|---|---|
| Study | `sim/study.js`, `content/study/courses.js` | one course: ₪9,600 (₪1,200 fee, never returned, + 10 payments), 24 study blocks (2–3 a month; a month that starts with energy ≤ 3 is paid and not counted), 24 months to finish, 6 months of pause, a 25 % scholarship by RULE (cash under ₪6,000 on the day). Finishing: certificate + 1 skill (max 3). It changes who MAY apply and halves the wait for the first promotion; it never changes a hiring chance. | `X:study` |
| Promotion | `sim/career.js`, `content/jobs/ladders.js` | 3 levels on each employment track. Asking is a decision. Eligibility is a rule (months at the level; the skill, or the certificate, or 36 months of experience). The outcome is "is there an open position": 80 / 60 / 30 % by the state of the economy, fixed for the life, the job and the month; a refusal waits 6 months. | pay slip |
| Property | `sim/property.js`, `content/property/market.js` | storage unit ₪46–78K, studio ₪248–362K (mortgage: 25 % own share, prime + 1.5 %, payment ≤ 35 % of net pay + 70 % of rent), flat abroad €52–84K (cash, agent only). Purchase tax 3 % + lawyer 1 %. Monthly: rent or an empty month, insurance, 10 % tax on rent, repairs (prompt, or deferred up to 3 months at + 30 % — the tenant's relationship score falls and he leaves), lease end (renewal depends on the relationship), agent 8 % + a month's rent per new tenant + 15 % on repairs + more missed payments. Sale: 1–6 months by the economy (or one month at 92 %), agent 2 %, lawyer 0.5 %, 25 % of a gain, mortgage paid from the proceeds. | `A:property:<id>`, `L:loan:<n>`, `I:property:rent/gain`, `X:property:*` |
| Fund | `sim/invest.js`, `content/invest/fund.js` | index fund: average month + 1.1 / + 0.6 / − 0.7 % (boom / normal / slowdown) ± 4.5 %; 0.5 % to buy, 0.5 % to sell, 0.8 % a year taken monthly, 25 % of a gain, money arrives 3 days after a sale. | `A:invest:fund`, `A:invest:pending`, `X:invest:fee/loss`, `I:invest:gain` |
| Currency | `sim/invest.js` | euro around ₪4.00 (band 3.20–4.80); receiving rounds down, paying rounds up, 1 % spread each way. | `X:fx` |

Net worth (`state.js`): the conservative number adds what a sale today would leave — a property at 95 % of its market value
less the costs and tax of selling, the fund after its fee and tax; the book number adds what was paid. Buying anything
lowers the conservative net worth on the day (tests `lifesim_property` B, `lifesim_invest` F).

Measured (tests): 22.8 % of 12-month fund periods end lower (300 seeds × 8 years); average month − 0.7 % in a slowdown;
empty months ≈ 9 % of property months; deferring repairs lost tenants in 150 lives where prompt care lost none.

### Chapters 1–3: 500 seeds × 3 backgrounds × 5 tracks × 2 styles × 144 months (`tools/lifesim-chapters.mjs`, raw: `data/chapters-500.json`)

`steady` / `spender` are the monthly policies of `bots.js`; the track decisions are in the tool's header. `ch2 %`, `ch3 %`:
lives that opened the chapter; `ch3 done %`: lives that completed chapter 3; `m→`: median month.

```
500 seeds × 3 backgrounds × 5 tracks × 2 styles × 144 months = 15000 lives; unhealthy checks: 0
style    track     bg      ch2 %   ch3 %   ch3 done %  m→2   m→3   m done3  NW ₪      cert%  L2%   L3%   prop%  arr%
steady   career    rich    100     100     0           9     21    —        1334239   100    100   90.4  0      0
steady   career    middle  100     99.8    0           10    22    —        951002    99.8   99.8  90    0      0.4
steady   career    poor    100     100     0           11    24    —        900875    100    100   90.8  0      4.2
steady   career+   rich    100     100     100         9     21    33       1387396   100    100   90.4  100    0
steady   career+   middle  100     99.8    99.4        10    22    34       999266    99.8   99.8  90    99.6   0.6
steady   career+   poor    100     100     100         11    24    37       941206    100    100   90.8  100    4.2
steady   assets    rich    100     100     100         9     21    33       1301093   0      0     0     100    0
steady   assets    middle  99.8    97.8    96.2        9     27    39       829482    0      0     0     97.8   0.2
steady   assets    poor    100     98.6    97.8        10    33    45       767632    0      0     0     99     4.2
steady   business  rich    100     98.2    98          9     21    33       1415971   0      32    22.8  98.2   0
steady   business  middle  99.8    97.4    97.2        10    27    39       974002    0      32    22    97.4   0.2
steady   business  poor    100     98.6    98          10    30    43       916218    0      32    21.8  98     4.2
steady   mixed     rich    100     100     100         9     21    33       1630803   100    100   90.4  100    0.2
steady   mixed     middle  100     99.8    99.4        10    22    35       1131031   99.8   99.8  90    99.4   0.6
steady   mixed     poor    100     100     100         11    24    37       1056655   100    100   90.8  100    4.2
spender  career    rich    100     69.4    0           10    22    —        495744    62.4   69.4  51    0      0.2
spender  career    middle  99.2    75      0           12    31    —        348691    99.6   99.2  67    0      36.8
spender  career    poor    96      72.4    0           14    38    —        285286    98.2   97    60.4  0      38.8
spender  career+   rich    100     69.4    67.2        10    22    36       540301    62.4   69.4  51    69.4   0.2
spender  career+   middle  99.2    75      65.8        12    31    53       384360    99.6   99.2  67    72.8   37
spender  career+   poor    96      72.4    64.8        14    38    65       312437    98.2   97    60.4  69.6   39
spender  assets    rich    100     100     100         9     23    38       596852    0      0     0     100    0
spender  assets    middle  98.4    62.4    62.4        11    42    67       313883    0      0     0     62.4   37.6
spender  assets    poor    96      62.4    61          13    56    83       234702    0      0     0     62.4   41.6
spender  business  rich    100     98.4    98.4        10    21    34       948355    0      55    46    98.4   0
spender  business  middle  99.2    70      64.2        12    33    53       370674    0      39.6  25.4  65.6   36.8
spender  business  poor    97      68.4    62          13    43    67       310246    0      39.2  25.4  64     39.4
spender  mixed     rich    100     100     100         10    23    40       618615    62.4   69.4  50.8  100    0.2
spender  mixed     middle  99.2    75.8    66.4        12    31    54       398247    99.6   99.2  67    74     37
spender  mixed     poor    96      72.4    64.8        14    38    65       325545    98.2   97    60.4  69.6   39
```

Reading it: careful play opens chapter 2 for ≥ 99.8 % and completes chapter 3 for 96–100 % of every background on every
track that has a second source of income, in 33–45 months; the tracks are within 4 points of each other. `career` alone
reaches chapter 3 and never completes it — the stated design of chapter 3 (01-GDD §10). Easy-going play is where the
background shows: a rich life completes on the owning tracks (98–100 %), middle and poor lives 61–66 % on every track
(within 5 points of each other), because 37–42 % of them go through a debt arrangement. Known limits: the scripted
players are competent, and the base economy is still generous (median net worth ₪0.8–1.6M after 12 careful years — the
open balance targets B2 / B5 / B6 of §11 are unchanged by this work), so these rates say "nobody is shut out and no track
dominates", not "the chapters are hard enough".

## 18. Rules 4 — what the independent review of the globe wave changed **[built, schema 6]** — `ECON.rules = 4`, constants in `ECON.v4`

A life keeps the rules number it started with. A schema-5 save (rules 1, 2 or 3) is migrated to schema 6 and **keeps its
rules** — its family home, its lifestyle table, its study months and its six chapter-3 goals — until the player accepts
the new rules (`sim/legacy.js upgradeRules` → rules 4). Tests: `tests/lifesim_fixes.test.mjs` sections G and I.

### 18.1 What applies to every life (faults, not balance)

| Fix | Rule | Where |
|---|---|---|
| A collapse and what is owned (M1) | Before any debt is spread: every fund unit is sold and that money — like every sale already on its way — pays the arrangement first; a property with a mortgage is put on a quick sale (92 %, one month) and its mortgage **stays a secured loan** paid from the sale, the rest going to the arrangement before the account; only what a sale does not cover joins the arrangement, after the property is gone. If the debt is paid before a buyer is found the forced sale is called off. A capped arrangement is written down by at most `max(0, debt − debtCover)`, where `debtCover` = cash + the fund + every property at its conservative value less its own mortgage. | `sim/credit.js` `seizeAssets`, `securedLoan`, `debtCover`, `capArrangement`, `toArrangement`; `sim/property.js` `forceList`, `closeSale`; `sim/invest.js` `onSettle` |
| No free re-roll (S2) | A passed offer abroad is replaced on the next bills day. The length of a sale is one fixed draw per property: unlisting and listing again cannot shorten it. | `globe/decisions.js` `offerWait`; `sim/property.js` `listQuote` |
| Scholarship (S3) | The means test counts cash + the fund at what a sale today leaves + sales on their way. | `sim/study.js` `means` |
| Save checks (S8) | Σ loans = −Σ `L:loan:*`; a property's `loanId` names an existing mortgage and every mortgage secures one owned property; market numbers and property prices inside bands; fund cost and units against what was paid in; goal keys only of built, opened chapters. | `state.js` `problems`, `BANDS` |

### 18.2 What rules 4 switch on

| Number | Value | Why |
|---|---|---|
| `familyFullAge` | 21 or 22 (fixed by the seed) | The family home is not free for ever: from that birthday the life pays the market rent of a place of its own and a renter's living costs, and may move to a room. Shown from the first month (`view(st).familyFull`). |
| `creep` | above ₪6,500 net: normal 65 %, comfortable 75 %, frugal 0 — **from chapter 2** | A lifestyle grows with the income. A frugal month always costs the table alone. Chapter 1 keeps the economy of §16. |
| `meritBp` | 5000 | The merit part of the yearly raise is halved (inflation is still added in full). |
| `study.autoPauseMax`, `restDeep` | 12 months; +3 | A study month that starts with energy ≤ 3 is a **month off**: no tuition, no blocks, the deadline moves a month, and its rest is +3 instead of +2 — so a full-time worker (−1 a month with the course) recovers and returns. Before: the month was paid for and did not count (39 of 40 naive lives lost the course). |
| `tenureForLevel2` | 24 months | Level 2 can be asked for without the skill or a certificate after two years in the job. |
| `level` | 2: layoff × 0.8 · 3: layoff × 0.6, +6 hours a week | A promotion changes stability and hours (`job.stableBp`, `job.hoursAdd` — additive hooks read by `sim/work.js` and `time.js`); 48 hours and above is a "long" job (energy −3). |
| chapter 3 | 7 goals, 6 needed | The seventh goal is **depth in one track**: level 3 with a certificate, or 24 months of pay at level ≥ 2; a shop of 24 months with 12 profitable ones; or 24 months of rent. `sources` also holds with ONE strong source: 12 months in which earned income covered the month 1.2 times over. |

### 18.3 Targets and what was measured — 200 seeds × 3 backgrounds × 5 tracks × 5 styles × 144 months

`node tools/lifesim-chapters.mjs --seeds=200 --write` → `docs/life-sim/data/chapters-200.json` (15,000 lives, 0 unhealthy
checks). Styles: `steady` (careful) and `spender` of `bots.js`, and three **human-like** styles kept in the tool —
`random` (acts on whim, a third of the months nothing is decided, changes lifestyle for no reason), `greedy` (every extra
shift it can stand, less than half the cushion, never inspects) and `cautious` (frugal first, 1.5 × the cushion, decides
every second month). All three read the goals screen late and then keep the reserve the goal asks for. The "before"
column is the same tool on the untouched 9979282 code (rules 3).

Median net worth at year 12, ₪ thousands (10th percentile in brackets), and chapter 3 completed, %:

| style · background | | career | career+ | assets | business | mixed |
|---|---|---|---|---|---|---|
| steady · rich | before | 1,340 · 0 % | 1,389 · 100 % | 1,303 · 100 % | 1,419 · 97.5 % | 1,639 · 100 % |
| | **after** | 429 (301) · 93 % | 485 (340) · 100 % | 434 (272) · 100 % | 550 (348) · 100 % | 552 (358) · 100 % |
| steady · middle | before | 964 · 0 % | 1,008 · 100 % | 834 · 97 % | 998 · 97.5 % | 1,131 · 100 % |
| | **after** | 283 (146) · 77 % | 324 (149) · 83 % | 236 (65) · 66.5 % | 325 (103) · 82 % | 362 (147) · 82.5 % |
| steady · poor | before | 919 · 0 % | 958 · 100 % | 766 · 99.5 % | 937 · 98 % | 1,050 · 100 % |
| | **after** | 229 (95) · 75.5 % | 264 (126) · 85 % | 159 (76) · 38.5 % | 266 (108) · 82.5 % | 275 (126) · 87 % |
| random · middle | before | 427 (20) · 0 % | 439 (21) · 7.5 % | 764 (144) · 89.5 % | 863 (245) · 96 % | 512 (27) · 74.5 % |
| | **after** | 184 (59) · 51.5 % | 231 (73) · 76.5 % | 198 (24) · 65 % | 260 (51) · 79 % | 244 (83) · 77.5 % |
| greedy · middle | before | 432 (20) · 0 % | 432 (20) · 0 % | 884 (304) · 96 % | 1,061 (497) · 96.5 % | 409 (24) · 67 % |
| | **after** | 328 (203) · 77 % | 375 (229) · 95.5 % | 265 (164) · 81.5 % | 416 (221) · 97.5 % | 317 (204) · 95 % |
| cautious · middle | before | 961 (444) · 0 % | 1,004 (483) · 100 % | 820 (283) · 96.5 % | 1,005 (418) · 98.5 % | 1,096 (486) · 100 % |
| | **after** | 287 (148) · 76 % | 324 (145) · 81 % | 236 (68) · 63 % | 330 (101) · 79.5 % | 347 (146) · 82 % |
| spender · middle | before | 361 (17) · 0 % | 398 (17) · 67.5 % | 326 (−4) · 65.5 % | 382 (−2) · 65.5 % | 413 (17) · 68 % |
| | **after** | 12 (−8) · 0 % | 33 (−4) · 11 % | 46 (−9) · 1 % | 26 (−5) · 14.5 % | 37 (−4) · 12.5 % |

Against the review's targets:

| Target | Measured | |
|---|---|---|
| careful median net worth at year 12 ≈ ₪250–450K (middle) | ₪236–362K on the five tracks | met (the assets track is ₪14K under the band) |
| … ≤ ₪700K (rich) | ₪429–552K | met |
| imperfect 10th percentile near ₪0–40K | random ₪24–83K (middle), ₪26–71K (poor); spender below zero; greedy ₪164–229K | partly: the random style is in or near the band on two tracks, the greedy style is far above it (it earns more than the careful one) |
| family-home discount ends at 21–22, then market rent | built | met |
| chapter 2 `step` by plain tenure | level 2 after 24 months in the job; 98–100 % of working lives reach it | met |
| chapter 3 completed by 40–70 % of human-like lives on every track | random 51.5–79 %, cautious 63–82 %, greedy 77–97.5 % (middle) | **not met as a band**: the random style is inside it on career and assets and 6–9 points above on the other three; the cautious style is inside it on assets only; the greedy style is above it everywhere. Tried and rejected: raising chapter 3's growth goal to 12 months brings random to 45–73 % and cautious to 55–77 %, but drops a poor background on the assets track to 12–28 % |
| cautious not below random | +24.5, +4.5, −2, +0.5, +4.5 points | met within the noise of 200 seeds (±7); the assets track is 2 points behind |
| a career alone and a business alone can finish chapter 3; no dominant track | career 75.5–93 %, business 82–100 % (careful); careful middle 66.5–83 % across tracks | met |

Known and stated: a lifestyle that is always "comfortable" with consumer loans (`spender`) now ends near nothing and
almost never completes chapter 3 — at 75 % of the income above the line it is affordable only from about ₪11,300 net a
month. A poor background on the assets track completes chapter 3 in 31–39 % of careful lives. The story hook is off in
these runs (`hooks: {}`), so the costs and gifts of story cards are not in the numbers.

## 19. Rules 5 — the balance pass measured with the story on **[built, schema 6]** — `ECON.rules = 5`, constants in `ECON.v5`

A life keeps the rules number it started with: a rules-3 or rules-4 life is byte-identical to what it was (240 recorded
lives per rules number, `tests/fixtures/lifesim/golden-rules3|4|5.json`, `tests/lifesim_balance.test.mjs` A) until the
player accepts the new rules (`upgradeRules` → rules 5). No schema change. The decision log of the pass — every lever
tried, with before and after — is `docs/life-sim/data/balance-log.md`.

### 19.1 How it is measured now

`node tools/lifesim-chapters.mjs --seeds=200` — 200 seeds × 3 backgrounds × 5 tracks × 5 styles × 144 months = 15,000
lives, 0 unhealthy checks required. Three things changed in the MEASUREMENT (no life changes because of them):

1. **The story is on** (`game.advance` with the game's own hooks; every style answers the cards from what the card
   shows). `--story=off` is the comparison column. On rules 4 the story moves chapter-3 completion by −4.5…+8.5 points per
   cell, 70 of 75 cells by 3 points or less, and the careful median net worth by ₪7K at most: story cards are small money.
2. **A player whose month does not close moves to a room in a shared flat, and moves back** to a place of its own when
   three months of what that costs are in the account (a route the game has offered since rules 3; no scripted player
   used it). The random style gets round to either move in half of the half-years; the spender never moves.
3. **The greedy style borrows**: the biggest property the bank will finance at the smallest own share (up to three), a
   shop on the seller's instalments, a bank loan into the fund. The rules-4 definition (extra shifts, no debt) is kept as
   `hustler`.

The "rules 4" rows below are rules 4 measured this way (`data/chapters-200-r4.json`, story off:
`data/chapters-200-r4-storyoff.json`) — not the table of §18.3, whose players never moved and never borrowed.

### 19.2 What rules 5 change

| Number (`ECON.v5`) | Rules 4 | Rules 5 | Why |
|---|---|---|---|
| `roomLiving` | room: 2,100 / 2,900 / 4,200 | 2,100 / **3,800 / 5,200** | A room in a shared flat splits the rent, not the life: a normal or comfortable month costs what it costs in a place of one's own. Frugal stays, so the lowest part-time pay still holds a room. On rules 4 the room saved ₪2,200 a month and the player who never left it ended richer than the careful one. |
| `creepExtraBp` | 0 | **10000** | The pay of planned extra shifts is income for the lifestyle (`v4.creep`) like the basic pay. On rules 4 it was saved whole. |
| `prop` | drift 55 / 25 / −25 bp a month (boom / normal / slowdown), swing ±60 | **70 / 30 / −70, swing ±120** | Property is what the leveraged player holds. On rules 4 it almost never fell (worst calendar year −2.5 % at the 5th percentile). Now: a calendar year −7.6 %…+9.1 % (p5–p95), the deepest fall from a peak 11 % at the median and 26 % at the 90th percentile, year-12 level 84–188 % of the start. |
| `bizDemandBp` | — | **boom 10500 · normal 10000 · slowdown 8500** | A shop sells with the economy; its rent and wages do not move, so a slowdown takes most of a thin margin. The business track was the richest by ₪60K. |
| `overdraftBase` | 1,500 | **3,000** | The frame of someone with no pay yet. The first bills day of a life comes before the first pay can (§19.5). |
| `fundNoiseBp` | 450 | 450 | Measured at 900 and left alone (no effect on any target). |

Read only by a life on rules ≥ 5: `sim/credit.js` (`livingTable`, `extraGross`, the overdraft limit), `opening.js`,
`sim/invest.js` (`stepMarket`), `sim/business.js` (`monthResult`). `tests/lifesim_balance.test.mjs` B checks each one
against the same state on rules 4.

### 19.3 Targets and what was measured — 200 seeds, story on

Median net worth at year 12, ₪ thousands (10th percentile in brackets), and chapter 3 completed, %:

| style · background | | career | career+ | assets | business | mixed |
|---|---|---|---|---|---|---|
| steady · rich | rules 4, story off | 429 (304) · 93 % | 485 (345) · 100 % | 434 (280) · 100 % | 719 (404) · 100 % | 552 (358) · 100 % |
|  | rules 4, story on | 436 (302) · 93 % | 486 (345) · 100 % | 434 (280) · 100 % | 719 (403) · 100 % | 559 (362) · 100 % |
| | **rules 5** | **436 (302) · 93 %** | **490 (335) · 100 %** | **435 (267) · 100 %** | **621 (349) · 100 %** | **565 (344) · 100 %** |
| steady · middle | rules 4, story off | 281 (154) · 78.5 % | 322 (170) · 85.5 % | 236 (80) · 65.5 % | 420 (153) · 87 % | 357 (173) · 84.5 % |
|  | rules 4, story on | 282 (154) · 79.5 % | 324 (170) · 84.5 % | 234 (80) · 65.5 % | 420 (152) · 87 % | 358 (173) · 84 % |
| | **rules 5** | **282 (150) · 79.5 %** | **322 (168) · 83.5 %** | **230 (81) · 65 %** | **338 (109) · 86 %** | **355 (171) · 83.5 %** |
| steady · poor | rules 4, story off | 265 (160) · 76.5 % | 299 (171) · 86.5 % | 274 (76) · 63.5 % | 386 (166) · 90 % | 308 (173) · 87.5 % |
|  | rules 4, story on | 261 (158) · 76 % | 294 (173) · 86.5 % | 273 (76) · 63.5 % | 386 (166) · 90 % | 308 (169) · 87 % |
| | **rules 5** | **228 (150) · 73 %** | **262 (169) · 86 %** | **219 (71) · 61 %** | **278 (106) · 81 %** | **269 (162) · 86 %** |
| cautious · rich | rules 4, story off | 431 (292) · 92.5 % | 478 (339) · 100 % | 426 (282) · 100 % | 719 (402) · 100 % | 543 (362) · 100 % |
|  | rules 4, story on | 435 (292) · 92 % | 485 (337) · 100 % | 429 (285) · 100 % | 720 (404) · 100 % | 544 (359) · 100 % |
| | **rules 5** | **435 (292) · 92 %** | **483 (328) · 100 %** | **432 (274) · 100 %** | **621 (352) · 100 %** | **552 (351) · 100 %** |
| cautious · middle | rules 4, story off | 287 (150) · 78 % | 324 (162) · 83.5 % | 241 (84) · 63.5 % | 435 (154) · 87 % | 343 (155) · 84.5 % |
|  | rules 4, story on | 289 (151) · 77 % | 325 (159) · 84.5 % | 242 (85) · 63.5 % | 437 (153) · 87.5 % | 346 (153) · 85 % |
| | **rules 5** | **289 (149) · 77 %** | **322 (151) · 84 %** | **232 (85) · 63 %** | **362 (117) · 84.5 %** | **346 (151) · 83 %** |
| cautious · poor | rules 4, story off | 262 (151) · 71.5 % | 298 (160) · 82.5 % | 277 (78) · 63 % | 385 (142) · 85 % | 294 (160) · 82.5 % |
|  | rules 4, story on | 265 (151) · 72.5 % | 298 (160) · 83 % | 279 (80) · 63 % | 386 (142) · 85.5 % | 299 (160) · 82 % |
| | **rules 5** | **230 (148) · 68 %** | **259 (152) · 81 %** | **217 (77) · 58 %** | **288 (105) · 78.5 %** | **269 (150) · 79.5 %** |
| random · rich | rules 4, story off | 388 (272) · 72.5 % | 444 (318) · 99 % | 457 (318) · 100 % | 657 (382) · 100 % | 477 (335) · 100 % |
|  | rules 4, story on | 391 (275) · 71 % | 443 (327) · 99 % | 462 (322) · 100 % | 656 (386) · 100 % | 474 (342) · 100 % |
| | **rules 5** | **337 (218) · 69.5 %** | **389 (262) · 99 %** | **410 (250) · 99.5 %** | **556 (282) · 99 %** | **415 (270) · 100 %** |
| random · middle | rules 4, story off | 269 (156) · 70 % | 320 (193) · 98 % | 320 (180) · 93.5 % | 446 (207) · 97.5 % | 330 (205) · 98 % |
|  | rules 4, story on | 276 (160) · 71.5 % | 324 (193) · 98 % | 325 (181) · 95.5 % | 441 (216) · 97.5 % | 338 (202) · 98.5 % |
| | **rules 5** | **222 (98) · 62 %** | **265 (122) · 90 %** | **260 (115) · 79.5 %** | **308 (97) · 90.5 %** | **269 (136) · 89.5 %** |
| random · poor | rules 4, story off | 241 (148) · 63 % | 281 (177) · 96.5 % | 291 (165) · 92 % | 380 (190) · 96.5 % | 298 (189) · 98 % |
|  | rules 4, story on | 243 (160) · 64.5 % | 284 (190) · 97.5 % | 296 (165) · 93.5 % | 380 (184) · 97.5 % | 302 (201) · 98 % |
| | **rules 5** | **168 (79) · 52 %** | **204 (104) · 78.5 %** | **204 (90) · 66 %** | **261 (80) · 85.5 %** | **216 (111) · 83.5 %** |
| greedy · rich | rules 4, story off | 472 (368) · 84 % | 654 (510) · 100 % | 711 (536) · 100 % | 1031 (694) · 99.5 % | 770 (598) · 100 % |
|  | rules 4, story on | 466 (370) · 85 % | 643 (502) · 100 % | 724 (542) · 100 % | 1016 (678) · 99.5 % | 770 (593) · 100 % |
| | **rules 5** | **463 (378) · 85 %** | **623 (425) · 97.5 %** | **582 (359) · 99 %** | **807 (483) · 98.5 %** | **643 (383) · 99 %** |
| greedy · middle | rules 4, story off | 327 (205) · 78.5 % | 493 (239) · 83.5 % | 581 (458) · 100 % | 782 (496) · 98.5 % | 590 (453) · 100 % |
|  | rules 4, story on | 341 (213) · 78 % | 497 (300) · 84 % | 581 (456) · 100 % | 771 (480) · 99 % | 598 (448) · 100 % |
| | **rules 5** | **343 (243) · 81.5 %** | **417 (273) · 86.5 %** | **406 (235) · 91.5 %** | **520 (323) · 96 %** | **455 (269) · 97 %** |
| greedy · poor | rules 4, story off | 316 (213) · 83 % | 462 (234) · 78 % | 513 (395) · 99.5 % | 669 (446) · 98 % | 512 (404) · 100 % |
|  | rules 4, story on | 321 (219) · 79 % | 461 (268) · 82 % | 503 (381) · 99.5 % | 639 (432) · 96.5 % | 516 (415) · 100 % |
| | **rules 5** | **278 (205) · 79 %** | **340 (208) · 77.5 %** | **286 (171) · 74.5 %** | **405 (225) · 92.5 %** | **353 (211) · 89 %** |
| spender · middle | rules 4, story off | 12 (-8) · 0 % | 33 (-4) · 11 % | 46 (-9) · 1 % | 26 (-5) · 14.5 % | 37 (-4) · 12.5 % |
|  | rules 4, story on | 13 (-8) · 0 % | 34 (-2) · 8 % | 12 (-11) · 0 % | 25 (-7) · 11.5 % | 35 (-3) · 9 % |
| | **rules 5** | **12 (-8) · 0 %** | **28 (-2) · 9 %** | **10 (-13) · 1 %** | **16 (-9) · 6 %** | **35 (-3) · 8.5 %** |

| Target | Rules 4 (this harness, story on) | Rules 5 | |
|---|---|---|---|
| careful median net worth at year 12 ≈ ₪250–450K (middle) | ₪234–420K | ₪230–355K | **met on four tracks**; the assets track is ₪20K under the band (it was ₪16K under) |
| … rich: at most ₪700K | ₪434–719K (business above) | ₪435–621K | **met** |
| chapter 3 completed by 40–70 % of human-like lives on every track and background | random 64.5–100 %, cautious 63–100 %, greedy 78–100 %; 3 of 45 cells inside the band | random 52–100 %, cautious 58–100 %, greedy 74.5–99 %; 7 of 45 cells inside | **not met.** Middle: random 62–90.5, cautious 63–84.5, greedy 81.5–97. Poor: random 52–85.5, cautious 58–81, greedy 74.5–92.5. Rich: 69.5–100. See below |
| careful play: no cell under ~30 % or over ~85 % | 63.5–100 %; 9 of 15 cells over 85 | 61–100 %; 8 of 15 over 85 (five of them rich) | **partly**: nothing is under 30; a rich background completes it in 93–100 % |
| no dominant track (careful, middle) | completion 65.5–87 %; net worth ₪234–420K, business ₪62K above the next | completion 65–86 %; ₪230–355K, business ₪338K against ₪355K mixed | **met** |
| greedy: 10th percentile near ₪0–60K, clearly wider spread than cautious | p10 ₪213–480K (middle); p90 − p10 ₪226–603K against ₪271–584K | p10 ₪235–323K (middle), ₪171–225K (poor); p90 − p10 on the borrowing tracks ₪341K, ₪330K, ₪569K, ₪361K against ₪327K, ₪306K, ₪512K, ₪377K | **not met.** The median fell (₪341–771K → ₪343–520K) and the worst tenth of the borrowing tracks fell by ₪27–221K (middle), but it is nowhere near zero and the spread is not clearly wider |
| imperfect play (random) ends near nothing for its worst tenth | p10 ₪160–216K (middle) | ₪97–136K (middle), ₪79–111K (poor) | **not met**, closer |
| a poor background on the assets track is not shut out | careful 63.5 %, cautious 63 % (with nobody moving: 38 %, 32 %) | careful 61 %, cautious 58 % | **met** — by the smaller home, a route that exists; nothing was handed out |
| cautious not below random | −13.5…−32 points on four tracks | −6…−16.5 on four tracks (middle); +2.5…−8 (poor) | **not met**, half as far: the random style stays in the shared flat for years, the cautious one moves out as soon as it can pay |

**Why completion stays above the band.** Chapter 3 is completed with six of seven goals; every style skips the flat
abroad and holds the rest. Five of those six are a matter of time and of not being in arrears; the sixth, `grow`, is nine
months of outgo — about ₪65–80K above the net worth at the chapter's opening. A careful median of ₪250–450K at year 12
(the first target) means almost every life that is not in trouble passes ₪80K at some point in twelve years. The two
targets pull against each other, and no number of the economy separates them. What does move completion is the goal
itself — measured as a what-if, in memory only (100 seeds, `g5`, `g2`, `g3` of the log):

| `grow`, months of outgo | careful: middle · poor · rich | cautious: middle · poor | random: middle · poor | greedy: middle · poor |
|---|---|---|---|---|
| 9 (as built) | 67–84 · 63–85 · 92–100 | 67–86 · 60–83 | 60–93 · 55–87 | 82–97 · 73–91 |
| 15 | 58–76 · 40–61 · 89–100 | 52–74 · 37–57 | 53–84 · 39–72 | 73–90 · 30–65 |
| 24 | 18–54 · 3–32 · 52–94 | 18–50 · 4–30 | 39–70 · 18–57 | 47–73 · 13–41 |
| 36 | 2–24 · 0–12 · 33–76 | 1–20 · 0–10 | 21–61 · 5–36 | 15–50 · 0–15 |

Fifteen months is the value that brings a middle and a poor background nearest the band without shutting anyone out
(careful play: no cell under 40 %; a poor background on the assets track 46 %); a rich background stays at 89–100 %.

A single growth number cannot put every background inside the band: the goal is an absolute sum, so it is capital that
decides it. **It was not shipped**: every number of chapter 3's goals is also written out in the goal's Hebrew text
(`content/chapters/ch3.js`), which this pass does not own — a changed number with the old sentence would show the player
two different goals. A change of the goal needs its wording changed in the same commit.

**Why greed has no ruin.** The risks are the model's own and all of them were raised or measured (property that falls in
a slowdown, a shop that sells less in one, the payment that moves with prime, empty months, repairs, layoffs). The
leveraged player is kept solvent by the bank: a mortgage is given only while the payment stays inside 35 % of net pay
plus 70 % of the expected rent, the rent pays most of it, and prime moves inside 4.5–7.5 % in one life. Debt
arrangements of the greedy style: 0–4.5 % of the lives. A wilder property path (drift 90 / 35 / −120, swing ±150) took
its worst tenth down by another ₪40–100K and widened it, but meant a fall of 20 % from a peak in the median life and 42 %
at the 90th percentile — rejected as not believable. A wider prime band was measured and rejected: rates fall when
prices and jobs do, which cushions the borrower.

### 19.4 Known and stated

- Property bought to let is financed like a first home (a quarter of the price as the own share) and prime barely moves
  inside one life (§19.6): these two numbers are where a believable downside of leverage would have to come from. Both
  are in content files with their own wording and screens.
- The random style's worst tenth of a poor background has a debt arrangement in 16.5–20 % of the lives and still ends
  with ₪79–111K.
- `story.js` estimates a life's monthly outgo for its card conditions from `ECON.living` — for a life in a shared flat on
  rules 5 with a normal or comfortable lifestyle that estimate is ₪900–1,000 lower than what bills day charges
  (`livingTable`). No test depends on it; the owner of the story should read `credit.livingTable(st)`.
- Chapter 2 and chapter 1 were not touched. The spender ends as before (median ₪10–35K, middle).

### 19.5 The first board turns — `node tools/lifesim-first10.mjs --seeds=200 --turns=12`

Through `game.dispatch` with the story on; three players (careful: applies at once, spends by the cushion · easy:
comfortable lifestyle, the easiest job · passive: touches nothing) × three backgrounds.

| | turns 1–6 (the first 30 days) | first bills day (turn 8) | first pay (turn 12) |
|---|---|---|---|
| cash, median — rich | ₪37,000 → ₪36,850 | ₪34,274 (careful) | ₪40,662 |
| — middle | ₪15,370 → ₪15,850 | ₪10,974 | ₪16,337 |
| — poor | ₪2,400 → ₪2,300 | ₪0 | ₪6,710 |
| in the red (overdraft or an unpaid bill) | **0 % for every background and player** | poor: 92 % (careful), 100 % (easy), 99 % (passive); middle 0.5–1 %; rich 0 | |
| an unpaid bill — poor, rules 4 → rules 5 | 0 | careful **53.5 % → 13.5 %** · easy 96 % → 68 % · passive 72.5 % → 29 % | |
| a debt arrangement | 0 | 0 | 0 |
| a meaningful decision that can be afforded this turn (careful) | turn 1: 100 % (a job to apply for) · turns 2–6: **31, 10, 17.5, 31, 20 %** | 57–71 % from turn 7 | |

- **Nobody can go broke before the first bills day**: nothing is charged in the first six turns, whatever is done.
- **A poor background meets its first bills before its first pay.** On rules 4 half of the careful players ended that
  day with an unpaid bill (a late fee, the dearest interest, and the nine clean months of chapter 1 start again) without
  having decided anything. The frame of ₪3,000 turns it into an overdraft for most of them. They are still in the red
  (92 %): the opening cash of the poor templates (₪500–5,000, `content/openings.js`) is less than one month of bills —
  that is the background, and it is content.
- **Turns 2–6 are thin**: after the application of turn 1, four turns in five have no decision besides the lifestyle and
  the time plan (always there, not counted). The answer of the application comes on pay day; a story card or a decision
  square arrives on 10–31 % of the turns. This is the board's mix and the story's pace, not a number of the economy:
  not changed here.

### 19.6 Realism — the model's magnitudes next to a plausible Israel-like range

**Not statistics and not advice.** The "plausible range" column is the engineer's rough order of magnitude for the
mid-2020s, written from general knowledge without a data source; it is there only to show where the game's synthetic
numbers sit, and every figure in it should be checked against a dated source before anyone relies on it. Model values:
`content/economy.js`, `content/jobs.js`, `jobs/ladders.js`, `property/market.js`, `scenes/shop.js`, `invest/fund.js`;
the measured rows are 300 seeds × 144 months through the engine (`/home/claude/audit/balance-runs/macro.mjs`).

| What | Model | Plausible range | |
|---|---|---|---|
| Net monthly pay, entry level (age 18–20, full time) | ₪6,324–8,469 (gross ₪6,800–9,300) | about ₪5,500–8,000 net for entry service, trade and support work | in range; the office job is at the top of it |
| Net pay at level 2 / level 3 | ₪7,241–9,704 / ₪8,539–11,853 | shift leader or technician about ₪7,500–11,000; team leader about ₪9,500–14,000 | in range, low side at level 3 |
| Deductions from the pay slip | 7 % + 10 % of the part above ₪7,500 (7.0–11.4 % of these salaries) | income tax, national insurance, health and pension together: roughly 12–20 % at these salaries | **outlier, low** — the model has no pension line |
| Part-time pay (60 %) | ₪3,794–5,189 net | — | consistent with the full-time rows |
| Rent, a room in a shared flat | ₪1,200 | about ₪1,500–3,200 depending on the city | **outlier, low** (plausible only far from the centre) |
| Rent, a small place of one's own | ₪2,500 (poor openings: ₪1,800–2,400) | about ₪2,800–5,500; ₪2,200–3,200 far from the centre | low side |
| Living costs without rent, one person | ₪2,100 (room, frugal) · ₪2,900–5,200 (own place) + up to 65–75 % of net pay above ₪6,500 | about ₪2,500–5,000 | in range |
| One-room flat, purchase price | ₪248,000–362,000 | about ₪600,000–1,500,000 | **outlier, about a third of a real price** — the whole property ladder is scaled down so a first purchase fits inside 12 years |
| … its gross rental yield | 5.6–7.0 % a year | about 2.5–4 % | **outlier, high** (follows from the low price: the rent itself, ₪1,160–2,110, is low-plausible) |
| Storage unit | ₪46,000–78,000, yield 7.8–9.6 % | about ₪60,000–200,000, yield 4–7 % | price low side, yield high |
| Smallest own share in a mortgage | 25 % (studio), 50 % (storage unit) | 25 % for a first home, 50 % for a property bought to let | **outlier for a flat bought to let** (the game lends as if it were a first home) |
| Mortgage rate | prime + 1.5 %, fully variable, up to 20 years | a mix of tracks around prime − 0.5 % … prime + 1.5 %, up to 30 years | in range; all-variable is riskier than a real mix |
| Mortgage payment against income | ₪1,843 a month on a mid studio at prime 6 % = 24 % of ₪7,722 net; the bank's limit is 35 % of net pay + 70 % of the expected rent | payments of about 25–35 % of net income are common; regulation caps it higher | in range |
| Shop, gross margin | kiosk 30–36 %, toys 38–45 %, flowers 44–52 %, phone repairs 55–65 % | kiosk 20–30 %, toys 35–45 %, flowers 45–60 %, accessories and repairs 50–70 % | in range; the kiosk a little high |
| Shop, what is left for the owner | 9.5–18.9 % of turnover at the middle of the ranges (₪2,480–3,500 a month on ₪18,000–26,000) | about 5–15 % of turnover for small retail | upper side; the turnover itself is **small** (a real kiosk turns over several times more) — a deliberately small first shop |
| Shop in a slowdown (rules 5) | turnover × 0.85; in a boom × 1.05 | retail sales fall a few per cent to 10–15 % in a recession | upper side of a plausible fall |
| Fund (tracks a share index), a calendar year | −9.5 % … +20 % (p5–p95), median +6.2 % before 0.8 % fees | about −20 % … +30 %, long-run average 6–9 % | **outlier: too calm** (lever L4 tried, not needed for any target) |
| Fund, 12-year average | 5.5 % a year at the median (0.4–10.1 % p10–p90) | 5–9 % nominal | in range |
| Property prices, a calendar year (rules 5) | −7.6 % … +9.1 % (p5–p95), median +3.4 %; deepest fall from a peak 11 % (median), 26 % (p90) | −10 % … +15 %; falls of 5–15 % locally, 25–35 % in the worst foreign cycles | in range (rules 4 was an outlier: worst year −2.5 %) |
| Inflation | 2.6 % a year over a life (2.0–3.2 %); any month 1.2–3.8 % | target band 1–3 %, recent years up to about 5 % | in range |
| Prime rate | starts at 6 %; inside one life 4.5–7.5 % | about 1.6 % (2015–21) to 6.25 % (2023–24) | level in range; **the band inside one life is narrow** (lever L6 tried and rejected) |
| Consumer loan / overdraft / unpaid bills | prime + 4.5 % (3 % with a guarantor) / + 6.5 % / + 9 % | about prime + 2–8 % / + 5–10 % | in range |
| Unemployment | 3.2–6.2 % | about 3–5 %, higher in recessions | in range |
| Unplanned expense | 8 % of the months, ₪500–8,000 | — | a game device |

## 20. Rules 5 after the integration (branch `work/life-int`) **[built, schema 6]**

Rules 5 had not shipped to anyone, so the integration changed them in place; a life on rules ≤ 4 is byte-identical
(`tests/fixtures/lifesim/golden-rules3|4.json`: 720 of 720 hashes each; `golden-rules5.json` was recorded again). The
story of chapters 2–3 is live on rules 5, and every table of this section is measured with it. Raw data of every run:
`/home/claude/audit/int-runs/` (not in the repository); the final table is `data/chapters-200-r5.json`, the first board
turns `data/first10-200-r5.json`.

### 20.1 Chapter 3's growth goal: 15 months of outgo (was 9)

`content/chapters/ch3.js`: `months: 9, months5: 15`, and the sentence of the goal is written from the same field
(`{months}` — "בתשעה" on rules ≤ 4, "ב־15" on rules 5). Median net worth at year 12, ₪ thousands (10th percentile) ·
chapter 3 completed, %:

| style · background | measurement | career | career+ | assets | business | mixed |
|---|---|---|---|---|---|---|
| steady · rich | balance branch, 9 months, 200 seeds | 436 (302) · 93 % | 490 (335) · 100 % | 435 (267) · 100 % | 621 (349) · 100 % | 565 (344) · 100 % |
| | merged tree before B, 9 months, 100 seeds | 438 (303) · 91 % | 490 (333) · 99 % | 442 (273) · 100 % | 550 (345) · 100 % | 558 (342) · 100 % |
| | **final, 15 months, 200 seeds** | 441 (303) · 90 % | 492 (333) · 99.5 % | 437 (271) · 98.5 % | 581 (353) · 99 % | 567 (345) · 100 % |
| steady · middle | balance branch, 9 months, 200 seeds | 282 (150) · 79.5 % | 322 (168) · 83.5 % | 230 (81) · 65 % | 338 (109) · 86 % | 355 (171) · 83.5 % |
| | merged tree before B, 9 months, 100 seeds | 291 (148) · 82 % | 333 (171) · 85 % | 248 (82) · 67 % | 338 (126) · 83 % | 356 (176) · 84 % |
| | **final, 15 months, 200 seeds** | 286 (155) · 60.5 % | 326 (171) · 72.5 % | 231 (80) · 54 % | 338 (126) · 72.5 % | 351 (176) · 73 % |
| steady · poor | balance branch, 9 months, 200 seeds | 228 (150) · 73 % | 262 (169) · 86 % | 219 (71) · 61 % | 278 (106) · 81 % | 269 (162) · 86 % |
| | merged tree before B, 9 months, 100 seeds | 233 (155) · 75 % | 269 (171) · 84 % | 231 (77) · 63 % | 270 (105) · 75 % | 271 (161) · 84 % |
| | **final, 15 months, 200 seeds** | 232 (151) · 32.5 % | 263 (168) · 56.5 % | 219 (74) · 42.5 % | 273 (115) · 61 % | 271 (164) · 60.5 % |
| cautious · rich | balance branch, 9 months, 200 seeds | 435 (292) · 92 % | 483 (328) · 100 % | 432 (274) · 100 % | 621 (352) · 100 % | 552 (351) · 100 % |
| | merged tree before B, 9 months, 100 seeds | 434 (306) · 91 % | 481 (335) · 100 % | 439 (278) · 100 % | 581 (339) · 100 % | 547 (352) · 100 % |
| | **final, 15 months, 200 seeds** | 434 (298) · 89 % | 482 (333) · 100 % | 436 (276) · 97.5 % | 609 (355) · 99 % | 553 (353) · 100 % |
| cautious · middle | balance branch, 9 months, 200 seeds | 289 (149) · 77 % | 322 (151) · 84 % | 232 (85) · 63 % | 362 (117) · 84.5 % | 346 (151) · 83 % |
| | merged tree before B, 9 months, 100 seeds | 293 (163) · 79 % | 327 (173) · 86 % | 249 (90) · 67 % | 354 (135) · 81 % | 354 (176) · 85 % |
| | **final, 15 months, 200 seeds** | 289 (153) · 60.5 % | 322 (165) · 72.5 % | 234 (88) · 50 % | 360 (134) · 74 % | 348 (156) · 73 % |
| cautious · poor | balance branch, 9 months, 200 seeds | 230 (148) · 68 % | 259 (152) · 81 % | 217 (77) · 58 % | 288 (105) · 78.5 % | 269 (150) · 79.5 % |
| | merged tree before B, 9 months, 100 seeds | 238 (155) · 74 % | 267 (152) · 84 % | 230 (82) · 61 % | 271 (104) · 75 % | 270 (152) · 85 % |
| | **final, 15 months, 200 seeds** | 233 (150) · 33 % | 264 (157) · 53.5 % | 220 (81) · 41 % | 287 (118) · 60 % | 270 (154) · 57 % |
| random · rich | balance branch, 9 months, 200 seeds | 337 (218) · 69.5 % | 389 (262) · 99 % | 410 (250) · 99.5 % | 556 (282) · 99 % | 415 (270) · 100 % |
| | merged tree before B, 9 months, 100 seeds | 345 (225) · 70 % | 401 (251) · 97 % | 421 (241) · 99 % | 546 (290) · 99 % | 437 (265) · 100 % |
| | **final, 15 months, 200 seeds** | 335 (205) · 67 % | 389 (251) · 96 % | 404 (247) · 97.5 % | 544 (266) · 97 % | 420 (265) · 99 % |
| random · middle | balance branch, 9 months, 200 seeds | 222 (98) · 62 % | 265 (122) · 90 % | 260 (115) · 79.5 % | 308 (97) · 90.5 % | 269 (136) · 89.5 % |
| | merged tree before B, 9 months, 100 seeds | 231 (133) · 63 % | 273 (156) · 93 % | 265 (124) · 82 % | 328 (113) · 90 % | 274 (144) · 91 % |
| | **final, 15 months, 200 seeds** | 222 (99) · 52 % | 269 (134) · 78.5 % | 258 (108) · 72 % | 313 (95) · 83.5 % | 270 (134) · 79 % |
| random · poor | balance branch, 9 months, 200 seeds | 168 (79) · 52 % | 204 (104) · 78.5 % | 204 (90) · 66 % | 261 (80) · 85.5 % | 216 (111) · 83.5 % |
| | merged tree before B, 9 months, 100 seeds | 172 (93) · 49 % | 209 (108) · 74 % | 207 (83) · 67 % | 246 (85) · 83 % | 222 (109) · 80 % |
| | **final, 15 months, 200 seeds** | 166 (73) · 33.5 % | 199 (98) · 56.5 % | 197 (90) · 46.5 % | 233 (71) · 71 % | 207 (107) · 62 % |
| greedy · rich | balance branch, 9 months, 200 seeds | 463 (378) · 85 % | 623 (425) · 97.5 % | 582 (359) · 99 % | 807 (483) · 98.5 % | 643 (383) · 99 % |
| | merged tree before B, 9 months, 100 seeds | 458 (388) · 83 % | 630 (408) · 97 % | 581 (339) · 99 % | 770 (454) · 99 % | 625 (388) · 98 % |
| | **final, 15 months, 200 seeds** | 458 (370) · 83 % | 634 (421) · 97 % | 580 (360) · 94.5 % | 781 (474) · 99.5 % | 650 (387) · 98 % |
| greedy · middle | balance branch, 9 months, 200 seeds | 343 (243) · 81.5 % | 417 (273) · 86.5 % | 406 (235) · 91.5 % | 520 (323) · 96 % | 455 (269) · 97 % |
| | merged tree before B, 9 months, 100 seeds | 358 (245) · 81 % | 417 (252) · 88 % | 405 (226) · 90 % | 538 (273) · 95 % | 449 (257) · 95 % |
| | **final, 15 months, 200 seeds** | 343 (250) · 75.5 % | 416 (267) · 60.5 % | 396 (229) · 78 % | 526 (319) · 84 % | 446 (270) · 83.5 % |
| greedy · poor | balance branch, 9 months, 200 seeds | 278 (205) · 79 % | 340 (208) · 77.5 % | 286 (171) · 74.5 % | 405 (225) · 92.5 % | 353 (211) · 89 % |
| | merged tree before B, 9 months, 100 seeds | 285 (211) · 77 % | 355 (227) · 76 % | 290 (164) · 73 % | 407 (208) · 92 % | 348 (220) · 92 % |
| | **final, 15 months, 200 seeds** | 277 (204) · 62 % | 344 (208) · 31 % | 289 (150) · 39 % | 415 (210) · 69 % | 341 (203) · 64 % |
| spender · middle | balance branch, 9 months, 200 seeds | 12 (-8) · 0 % | 28 (-2) · 9 % | 10 (-13) · 1 % | 16 (-9) · 6 % | 35 (-3) · 8.5 % |
| | merged tree before B, 9 months, 100 seeds | 10 (-8) · 0 % | 29 (-5) · 8 % | 11 (-12) · 1 % | 12 (-7) · 11 % | 34 (-6) · 15 % |
| | **final, 15 months, 200 seeds** | 9 (-13) · 0 % | 15 (-10) · 2.5 % | 10 (-13) · 0 % | 16 (-10) · 2 % | 16 (-10) · 3.5 % |

| | balance branch (9 months, 200 seeds) | merged tree before the change (9 months, 100 seeds) | final (15 months, 200 seeds) |
|---|---|---|---|
| careful — completed, rich · middle · poor | 93–100 · 65–86 · 61–86 | 91–100 · 67–85 · 63–84 | 90–100 · 54–73 · 32.5–61 |
| cautious | 92–100 · 63–84.5 · 58–81 | 91–100 · 67–86 · 61–85 | 89–100 · 50–74 · 33–60 |
| random | 69.5–100 · 62–90.5 · 52–85.5 | 70–100 · 63–93 · 49–83 | 67–99 · 52–83.5 · 33.5–71 |
| greedy | 85–99 · 81.5–97 · 74.5–92.5 | 83–99 · 81–95 · 73–92 | 83–99.5 · 60.5–84 · 31–69 |
| human-like cells inside 40–70 % (of 45) | 7 | 6 | **15** |
| careful cells over 85 % (of 15) | 8 | 5 | 5 (all of them the rich background) |
| careful cells under 30 % | 0 | 0 | 0 (lowest: 32.5 %, poor on the career track) |
| careful median net worth, middle · rich, ₪K | 230–355 · 435–621 | 248–356 · 438–558 | 231–351 · 437–581 |

Not met, and stated: a rich background completes the chapter in 90–100 % of careful lives (the goal is an absolute sum,
so capital decides it); the cautious style is still behind the random one on four tracks (−6…−22 points, middle).
Fifteen months is harder on a struggling-family background than the what-if of §19.3 predicted (32.5–61 % against
40–61 %): the story of chapters 2–3 is on now, and the own-decisions goal, the advance and the write-off ceiling of this
section are in the same run.

### 20.2 The first bills day of a struggling-family background — one lever at a time

`node tools/lifesim-first10.mjs --seeds=200 --turns=12`, each lever set in memory (`/home/claude/audit/int-runs/exp-c.mjs`).
"As built" is rules 5 of the balance branch (the overdraft frame of ₪3,000).

| lever | poor careful: unpaid on the first bills day (turn 8) | overdraft or unpaid on it | in the red at any turn before the first pay (1–11) | cash at turn 6 → 8 → 12, median | easy: unpaid · red | passive: unpaid · red | middle careful cash at turn 12 | poor careful cash at 12 as % of middle |
|---|---|---|---|---|---|---|---|---|
| as built (overdraft frame 3000) | 11.5 % | 91.5 % | 92.0 % | ₪2300 → ₪0 → ₪6710 | 66.0 % · 100.0 % | 25.5 % · 99.0 % | ₪16337 | 41 % |
| pro-rate 75 % | 5.0 % | 74.0 % | 77.5 % | ₪2300 → ₪0 → ₪6710 | 25.5 % · 99.0 % | 8.5 % · 89.5 % | ₪17370 | 39 % |
| pro-rate 50 % | 4.5 % | 49.0 % | 51.5 % | ₪2300 → ₪150 → ₪6771 | 7.0 % · 83.0 % | 5.0 % · 61.5 % | ₪18502 | 37 % |
| pro-rate 25 % | 3.5 % | 32.0 % | 32.0 % | ₪2300 → ₪689 → ₪6870 | 4.5 % · 46.0 % | 4.5 % · 36.0 % | ₪19419 | 35 % |
| advance 30 % (9 days of 30) | 6.5 % | 47.5 % | 51.0 % | ₪2300 → ₪150 → ₪4817 | 28.0 % · 92.0 % | 25.5 % · 99.0 % | ₪16337 | 29 % |
| advance 50 % | 6.0 % | 32.0 % | 33.0 % | ₪2300 → ₪1352 → ₪4653 | 21.5 % · 70.0 % | 25.5 % · 99.0 % | ₪16337 | 28 % |
| opening cash +1000 | 5.5 % | 69.0 % | 70.5 % | ₪3300 → ₪0 → ₪6710 | 34.0 % · 99.0 % | 9.5 % · 85.5 % | ₪16337 | 41 % |
| opening cash +2000 | 4.0 % | 36.0 % | 39.0 % | ₪4300 → ₪258 → ₪6765 | 14.5 % · 91.5 % | 4.5 % · 62.0 % | ₪16337 | 41 % |
| opening cash +3000 | 3.5 % | 14.5 % | 18.5 % | ₪5300 → ₪764 → ₪6996 | 5.5 % · 69.0 % | 3.5 % · 26.0 % | ₪16337 | 43 % |
| advance 30 % + pro-rate 75 % | 4.5 % | 32.0 % | 34.5 % | ₪2300 → ₪745 → ₪5347 | 11.0 % · 72.5 % | 8.5 % · 89.5 % | ₪17370 | 31 % |
| advance 30 % + cash +1000 | 4.0 % | 28.0 % | 30.0 % | ₪3300 → ₪1007 → ₪5633 | 14.0 % · 76.5 % | 9.5 % · 85.5 % | ₪16337 | 34 % |
| advance 50 % + cash +1000 | 3.5 % | 23.5 % | 24.5 % | ₪3300 → ₪2349 → ₪5633 | 12.5 % · 44.5 % | 9.5 % · 85.5 % | ₪16337 | 34 % |
| advance 30 % + pro-rate 50 % | 3.5 % | 18.5 % | 20.0 % | ₪2300 → ₪1390 → ₪6088 | 4.5 % · 40.0 % | 5.0 % · 61.5 % | ₪18502 | 33 % |
| advance 35 % | 6.5 % | 41.0 % | 42.5 % | ₪2300 → ₪345 → ₪4672 | 24.0 % · 86.0 % | 25.5 % · 99.0 % | ₪16337 | 29 % |
| advance 40 % | 6.0 % | 39.0 % | 40.5 % | ₪2300 → ₪681 → ₪4653 | 22.5 % · 82.0 % | 25.5 % · 99.0 % | ₪16337 | 28 % |
| advance 45 % | 6.0 % | 34.0 % | 35.5 % | ₪2300 → ₪1016 → ₪4653 | 22.0 % · 76.5 % | 25.5 % · 99.0 % | ₪16337 | 28 % |

**Chosen: the advance.** A new worker who has not been paid yet gets half of the first net pay on the bills day of the
hiring month, and the first pay slip is smaller by exactly that sum (`ECON.v5.advanceBp = 5000`, `sim/work.js`
`stepAdvance`). It is the only lever that adds no money to a life — the same pay arrives twenty days earlier — so the
background stays as tight as it was: cash at the first pay 28 % of a middle background's (41 % with a higher opening
cash). 40 % is the smallest advance that meets the target (6.0 % / 39.0 %), with one point to spare; half was taken for
the margin and because it is a sentence a player understands. Pro-rating has no story behind it (the first bills come
forty days into the life) and helps the player who does nothing most; a higher opening cash is a gift.

Final tree (with the scheduled first turns of §20.3), careful play, struggling-family background, 200 seeds: **8.0 %**
end the first bills day with a bill that was not paid (was 11.5–13.5 %; target ≤ 10), **33.5 %** in overdraft or unpaid
(was 92 %; target ≤ 40). The ones still in the red are almost all lives that were not hired on the first pay day (about
one in five) and renters of the `p2` template. Easy-going play: 22 % / 72 %; a player who touches nothing: 30.5 % / 99 %
— the advance is for someone who went to work. The second review's probe (`poor.mjs`: 120 struggling-family openings,
frugal, best-chance job, 75 days, story off): 103 → **41** with an unpaid bill or an overdraft; of the 97 hired on the
first pay day, 80 → **20**.

### 20.3 The first six board turns are scheduled; a small spend is a choice; chapter 1 needs own decisions

- **Scheduled turns** (`content/board.js` `first`, `board.js` `rollTurn`): the first six turns of a life land on a street
  meeting (while the first application is decided), the college, the bank, a small spend that is a choice, the shop
  street and one more small choice. The dice shown are the ones that lead there; the three draws of the `board` stream
  are made as always. From the seventh turn the dice are dice.
- **An errand is never a debt** (`board.js` `shortEffect`): a want — the gift, the meal out — is a sheet with two
  buttons, "לשלם" (and +1 energy) or "הפעם לא"; without the money it is passed over. A need is paid from the account
  only: with too little a cheaper way is found, with nothing it waits. Nothing is charged to the overdraft or left as a
  bill that was not paid (the second review, M3: "ארוחה בחוץ עם חברים" at ₪0 became a debt).
- **Chapter 1 has a sixth goal that cannot be the one that is skipped** (`content/chapters/ch1.js` `own`, `sim/goals.js`):
  own decisions of at least two different kinds — a job application · a plan of the month · an answer to a card (not its
  default) · a decision at a place on the board or a question to the advisor. Five of six goals complete the chapter and
  `own` must be among them, so a player who decides needs what they needed before (four of the other five), and a
  player who only rolls cannot complete it.

A meaningful decision that can be afforded, % of careful lives, by turn (200 seeds × 3 backgrounds; the same for each):

| turn | 1 | 2 | 3 | 4 | 5 | 6 | 7–12 |
|---|---|---|---|---|---|---|---|
| rules 4 / rules 5 before | 100 | 31 | 10 | 17.5 | 31 | 20 | 57–71 |
| final: job · card · scene | 100 | 100 | 100 | 0 | 100 | 0 | 100 |
| final, with the small choice counted | 100 | 100 | 100 | 100 | 100 | 100 | 100 |

Turns 4 and 6 are the small choice only — a real decision of the kind the game is about, and a light one; the tool
reports it apart (`small`). From the first pay day a story card is on the table in every life (the street meeting of
turn 1 brings it). The second review's probe (`passive.mjs`, 40 seeds a background, roll only with one application
standing, 60 months): chapter 1 completed in 33 / 33 / 40 of 40 (poor / middle / rich) → **0 / 0 / 0**.

### 20.4 A shop and a write-off; the ceiling of a life

On rules 5 a shop counts against a write-off at what closing it would bring (`debtCover`), it is closed — stock and
equipment sold, the money to the debt — before anything is written off (`capArrangement`), and over a whole life at most
`ECON.v5.writeOffLife` (₪40,000 at the start prices) is written off; the rest stays a debt. The review's life (seed 7,
a kiosk on the seller's credit, never works, 48 months): ₪106,803 written off with the shop still owned → **₪43,978**,
shop closed, ₪94,615 still owed. **What got worse, on purpose:** the debt of a life that never pays is no longer
bounded — rules 3–4 held it under twelve months of the household's costs for ever; on rules 5 an idle life owes a median
of about ₪240K after five years. Also on rules 5: the first instalment of a loan is due the month after it is paid out.

### 20.5 The downside of leverage — four levers, one at a time: none makes greed risky

100 seeds × 5 tracks × greedy, cautious, steady × middle and poor backgrounds = 3,000 lives a run, 0 unhealthy in each;
every lever is an `ECON.v5` number set in memory (`/home/claude/audit/int-runs/exp-e.mjs`). ₪ thousands by track
(career · career+ · assets · business · mixed); `e0` = no lever. `i40` / `i50`: own share of a flat bought to let 25 % →
40 % / 50 %. `ii` / `ii400`: rate-rise episodes that do not follow the economy (70 % chance every 48 / 36 months, +2.5 % /
+4 % for 12–24 months — prime reaches 9–10 %). `iii`: in a slowdown a tenant stops paying four times as often and
something breaks two and a half times as often. `iv`: the bank counts 50 % of the expected rent instead of 70 %.

| lever | bg | greedy p10 ₪K (5 tracks) | greedy median | greedy p90−p10 | cautious p10 | cautious p90−p10 | spread ratio greedy/cautious | greedy done3 % | steady median | steady p10 | steady done3 % | written % max |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| e0 | middle | 245 · 252 · 224 · 266 · 261 | 358 · 422 · 392 · 541 · 442 | 187 · 338 · 329 · 597 · 369 | 163 · 173 · 90 · 135 · 176 | 261 · 310 · 305 · 429 · 356 | 0.72 · 1.09 · 1.08 · 1.39 · 1.04 | 76 · 65 · 77 · 87 · 85 | 291 · 334 · 248 · 338 · 351 | 148 · 171 · 82 · 126 · 176 | 62 · 75 · 58 · 70 · 74 | 0 |
| e0 | poor | 204 · 204 · 140 · 197 · 209 | 281 · 347 · 293 · 428 · 346 | 144 · 307 · 301 · 423 · 318 | 155 · 154 · 82 · 104 · 153 | 173 · 214 · 261 · 423 · 258 | 0.83 · 1.43 · 1.15 · 1.00 · 1.23 | 64 · 32 · 43 · 64 · 60 | 233 · 268 · 230 · 266 · 271 | 155 · 163 · 75 · 104 · 162 | 36 · 57 · 46 · 57 · 61 | 0 |
| i40 | middle | 245 · 255 · 206 · 256 · 247 | 358 · 410 · 379 · 522 · 427 | 187 · 341 · 366 · 595 · 371 | 163 · 173 · 90 · 135 · 176 | 261 · 310 · 305 · 429 · 356 | 0.72 · 1.10 · 1.20 · 1.39 · 1.04 | 76 · 81 · 83 · 94 · 83 | 291 · 334 · 248 · 338 · 351 | 148 · 171 · 82 · 126 · 176 | 62 · 75 · 58 · 70 · 74 | 0 |
| i40 | poor | 204 · 206 · 160 · 213 · 188 | 281 · 317 · 260 · 404 · 305 | 144 · 272 · 240 · 422 · 279 | 155 · 154 · 82 · 104 · 153 | 173 · 214 · 261 · 423 · 258 | 0.83 · 1.27 · 0.92 · 1.00 · 1.08 | 64 · 61 · 65 · 87 · 68 | 233 · 268 · 230 · 266 · 271 | 155 · 163 · 75 · 104 · 162 | 36 · 57 · 46 · 57 · 61 | 0 |
| i50 | middle | 245 · 249 · 209 · 261 · 218 | 358 · 402 · 350 · 523 · 375 | 187 · 313 · 344 · 576 · 380 | 163 · 173 · 90 · 135 · 176 | 261 · 310 · 305 · 429 · 356 | 0.72 · 1.01 · 1.13 · 1.34 · 1.07 | 76 · 90 · 87 · 97 · 95 | 291 · 334 · 248 · 338 · 351 | 148 · 171 · 82 · 126 · 176 | 62 · 75 · 58 · 70 · 74 | 0 |
| i50 | poor | 204 · 216 · 164 · 223 · 187 | 281 · 314 · 245 · 397 · 285 | 144 · 216 · 218 · 401 · 237 | 155 · 154 · 82 · 104 · 153 | 173 · 214 · 261 · 423 · 258 | 0.83 · 1.01 · 0.84 · 0.95 · 0.92 | 64 · 76 · 74 · 92 · 77 | 233 · 268 · 230 · 266 · 271 | 155 · 163 · 75 · 104 · 162 | 36 · 57 · 46 · 57 · 61 | 0 |
| iv | middle | 245 · 252 · 224 · 266 · 261 | 358 · 422 · 391 · 541 · 442 | 187 · 338 · 329 · 597 · 367 | 163 · 173 · 90 · 135 · 176 | 261 · 310 · 305 · 429 · 356 | 0.72 · 1.09 · 1.08 · 1.39 · 1.03 | 76 · 65 · 76 · 87 · 85 | 291 · 334 · 248 · 338 · 351 | 148 · 171 · 82 · 126 · 176 | 62 · 75 · 58 · 70 · 74 | 0 |
| iv | poor | 204 · 204 · 140 · 197 · 212 | 281 · 347 · 289 · 428 · 346 | 144 · 307 · 301 · 423 · 315 | 155 · 154 · 82 · 104 · 153 | 173 · 214 · 261 · 423 · 258 | 0.83 · 1.43 · 1.15 · 1.00 · 1.22 | 64 · 32 · 41 · 64 · 61 | 233 · 268 · 230 · 266 · 271 | 155 · 163 · 75 · 104 · 162 | 36 · 57 · 46 · 57 · 61 | 0 |
| iii | middle | 245 · 235 · 187 · 260 · 235 | 358 · 408 · 401 · 526 · 429 | 187 · 354 · 364 · 585 · 396 | 163 · 173 · 90 · 135 · 176 | 261 · 309 · 301 · 429 · 356 | 0.72 · 1.14 · 1.21 · 1.36 · 1.11 | 76 · 61 · 76 · 82 · 85 | 291 · 334 · 240 · 335 · 349 | 148 · 170 · 82 · 126 · 176 | 62 · 75 · 57 · 70 · 74 | 0 |
| iii | poor | 204 · 197 · 123 · 193 · 197 | 281 · 333 · 284 · 393 · 327 | 144 · 300 · 313 · 428 · 316 | 155 · 154 · 82 · 104 · 153 | 173 · 214 · 260 · 423 · 258 | 0.83 · 1.40 · 1.20 · 1.01 · 1.23 | 64 · 25 · 40 · 62 · 59 | 233 · 266 · 232 · 262 · 270 | 155 · 163 · 75 · 104 · 157 | 36 · 57 · 46 · 57 · 60 | 0 |
| ii | middle | 245 · 252 · 206 · 263 · 248 | 358 · 401 · 387 · 526 · 420 | 187 · 327 · 344 · 591 · 369 | 163 · 172 · 90 · 135 · 175 | 261 · 309 · 303 · 427 · 357 | 0.72 · 1.06 · 1.13 · 1.39 · 1.03 | 76 · 64 · 73 · 87 · 84 | 291 · 334 · 244 · 336 · 346 | 148 · 169 · 82 · 126 · 175 | 62 · 76 · 57 · 70 · 75 | 0 |
| ii | poor | 204 · 187 · 118 · 188 · 202 | 281 · 328 · 265 · 403 · 322 | 144 · 308 · 305 · 439 · 298 | 155 · 153 · 82 · 105 · 152 | 173 · 214 · 258 · 422 · 257 | 0.83 · 1.44 · 1.18 · 1.04 · 1.16 | 64 · 29 · 34 · 62 · 55 | 233 · 264 · 226 · 265 · 270 | 155 · 162 · 75 · 105 · 160 | 36 · 57 · 47 · 57 · 62 | 0 |
| ii400 | middle | 245 · 241 · 176 · 278 · 234 | 358 · 393 · 355 · 519 · 439 | 187 · 337 · 358 · 552 · 381 | 163 · 170 · 90 · 135 · 174 | 261 · 310 · 303 · 427 · 353 | 0.72 · 1.09 · 1.18 · 1.29 · 1.08 | 76 · 62 · 71 · 84 · 82 | 291 · 333 · 245 · 335 · 350 | 148 · 168 · 82 · 128 · 174 | 62 · 76 · 57 · 70 · 75 | 0 |
| ii400 | poor | 204 · 179 · 115 · 183 · 196 | 281 · 326 · 257 · 381 · 309 | 144 · 309 · 302 · 430 · 289 | 155 · 153 · 82 · 105 · 153 | 173 · 213 · 258 · 422 · 257 | 0.83 · 1.45 · 1.17 · 1.02 · 1.13 | 64 · 26 · 36 · 64 · 49 | 233 · 263 · 229 · 264 · 270 | 155 · 162 · 75 · 105 · 160 | 36 · 57 · 47 · 57 · 61 | 0 |

**Verdict: none of them works, and none was switched on** (`letDownBp 2500`, `rentCountsBp 7000`, `slowDefaultX 100`,
`slowRepairX 100`, `primeEpisode.chanceBp 0` — the values of rules 4; the code paths stay so that the measurement can be
repeated). The target was a greedy 10th percentile well below the cautious one and a clearly wider spread. Measured: the
greedy worst tenth ends at ₪224–266K (middle) with no lever and at ₪176–278K with the strongest one — **above** the
cautious worst tenth (₪90–176K) on every track, in every run. The spread ratio stays between 0.72 and 1.45.
- (i) A bigger own share makes the greedy player SAFER, not poorer: less debt, more of the chapter completed (poor
  background 32–64 % → 61–87 % at 40 %). It is more realistic and it is the opposite of the target.
- (ii) Rate episodes take ₪0–48K off the worst tenth of the borrowing tracks and nothing off the median that matters.
- (iii) Clustered trouble takes ₪6–37K off it.
- (iv) Counting less rent changes nothing: the greedy player's pay alone carries the payment the bank allows.
Why: the bank limits the payment to 35 % of net pay, so a leveraged player always has a salary that covers the debt, and
property that falls 11 % at the median comes back within the twelve years. A believable ruin would need a mechanic that
does not exist — losing the job while the flat is empty and under water, with a forced sale at a loss that the salary
cannot refill. That is a design decision, not a number.

## 21. Credit outside the bank (rules 5, branch `work/life-int`, the depth pass) **[built, schema 6]** — `sim/nonbank.js`, constants in `ECON.v5.nonbank`

GAME ASSUMPTIONS: synthetic lenders, not real products or enforcement law. Four number-only levers had failed to make greed
risky (§20.5): the bank's payment limit keeps a leveraged player solvent. The new mechanic is the step past that limit.

- **When it is offered:** only when the bank's own limit is reached — the bank refuses the same sum for its payment limit
  (`dti`), its size (`too-large`) or the number of loans (`too-many-loans`), or (a purchase) the buyer lacks the bank's
  smallest own share or its payment limit binds. A refusal for another reason (arrears, an arrangement, the cooling-off
  months after one, no job) blocks every lender. While the bank lends the sum, nothing else is offered (`bank-ok`).
- **Three lenders:** the card company (`card`, prime + 10 %, up to 10 net pays, 12–60 months); a business loan with a
  personal guarantee for the owner of a shop that has run 3 months (`guarantee`, prime + 8 %, up to 60 % of the price);
  a second mortgage that completes the own share of a property bought to let (`second`, prime + 6.5 %, up to 45 % of the
  price, the two mortgages together at most 95 %, 120 months). Opening fee 2.5 %, never returned. The lender's own payment
  limit is 60 % of pay + rent + the shop's profit (the bank: 35 % of pay + 70 % of rent).
- **Before the click** (plan screen `#lsNb`, the realty desk's `buy-second`): the payment, the rate as "פריים ועוד X%",
  the fee, the total cost at today's rate, why not the bank, and the risk line; the confirmation sheet repeats every term
  (`nonbank.quote().lines`, the one gendered phrase through `lang.js g()`).
- **Arrears:** every missed payment counts (in a row or not). After `callMissed` (2) the lender calls the loan: the whole
  balance is due plus 10 % collection costs. A second mortgage: the property is sold in a forced sale within a month at
  80 % of its value (`listing.lender`, cannot be taken off the market); the bank's mortgage is paid first, this loan
  second; what is left of the loan is a bill that was not paid; the own money put in can be lost whole (`sold.lost`).
  A guarantee: the shop is closed, its stock and equipment go to the loan, the rest is a bill that was not paid. A card
  loan: all of it is. From there the rules of unpaid bills and of a collapse take over (§13, §20.4) — nothing in this
  module writes a debt off. A called loan collects its interest until its security is sold.
- **Exploits measured** (`tests/lifesim_depth.test.mjs` D): borrowing from the card company to buy fund units loses
  (₪127,396 against ₪136,893 for the same life after 26 months); taking a loan and repaying it the same bills day costs at
  least the fee (₪2,000 on ₪80,000).
- **The harness** (`tools/lifesim-chapters.mjs`): the greedy style uses every offer — a second mortgage at the agent's
  desk when the bank would not finance the studio, a bank or card loan for the own share it still lacks, a card loan for
  the fund once the bank is at its limit, a guarantee loan on the business track — and keeps no cushion back for it (§26 L25: once it has read the goals screen it keeps the reserve the goal asks for).
  cautious and steady never do.

## 22. The enforced arrangement (rules 5) — `sim/credit.js` `enforce`, `stepGarnish`, `enforcedView`; constants in `ECON.v5.enforced`

The write-off ceiling of a life (₪40,000, §20.4) left the debt of a life that never pays unbounded (a median of about
₪240,000 after five years). On rules 5, once the ceiling is used up and the debt is still above what the household can
carry, the arrangement becomes ENFORCED:
- the balance is frozen (no interest); every property still owned goes to a quick sale; a renter moves to a room in a
  shared flat; the lifestyle is frugal and stays frugal; no overdraft, no loan, nothing outside the bank;
- on every pay day 30 % of the net pay above a protected ₪4,500 (at the month's prices) goes straight to the debt;
- a bill that cannot be paid does not become a new debt: the minimum is covered (`I:support:minimum`, shown as "כוסה
  כמינימום") — and a month lived on it costs one point of energy;
- the way out: the balance is paid (pay-day share, early repayment, a sale), or 48 months in which a salary came in and its
  share was taken; then what is left is closed (`arrangement-discharge`, recorded in `record.discharged`).
The status screen (`#lsRecovery`) prints the frozen debt, the share, the protected income, the months counted, the five
rules and the way back. Measured (`lifesim_depth` F, 24 seeds × middle and poor, idle, no story): all 48 lives reach it;
debt median ₪43,223 after 5, 10 and 15 years (max ₪80,040), never growing once it starts; a life that goes back to work
pays it off in 40 months (₪48,785).

## 23. Chapter 3's growth goal relative to the player's own starting point (rules 5)

Opening cash never counted (the base is the net worth on the day the chapter opened). What made the goal easy for a
rich background: a month was measured in the household's outgo — small while it lives in the family home — and family
support (₪2,500–3,500 a month in template r1) grew the net worth. On rules 5 (`content/chapters/ch3.js` grow:
`months5: 14, unit5: 'own', floor5, ownOnly5, baseBp5: 10000`): a month is housing + living (not family help or debt
payments), never less than a frugal room in a shared flat; the growth is at least the net worth the chapter opened with;
family money that arrived during the chapter is not growth. Sentence: "השווי הנקי גדל מאז שהפרק נפתח ב־14 חודשי הוצאות,
ולא פחות ממה שהיה כשהפרק נפתח". The same rule for every background; nothing on the screen differs by background.

## 24. The one-line squares become small choices (rules 5) — `content/board.js` `choices`, `board.js` `smallChoice`

Four square types (12 of 24 squares) offer two ways, with a trade-off the game already models; the confirmation sheet
has the two labels as its buttons (≤ 40 characters):
| square | first way | second way |
|---|---|---|
| יום רגיל (calm) | לנוח בבית — energy +1 | עבודה קטנה מהצד — ₪80–240, energy −1 |
| כסף שחוזר (refund) | להשאיר את הכסף בחשבון | לפנק את עצמך בזה — the sum in and out, energy +1 |
| חדשות כלכליות (news) | לקרוא ניתוח מלא — ₪30, and what a 1 % rise of prime does to this life's payments | רק את הכותרת |
| פגישה ברחוב (people) | לשבת לקפה ביחד — ₪25, energy +1 | להגיד שלום ולהמשיך |
A way that cannot be paid from the account is not offered (the square applies the second way in one line); nothing
becomes a debt; the meeting is a signal to the story either way. Measured (`tools/lifesim-first10.mjs --seeds=60
--turns=24`): a decision on the square landed on, per turn, careful play: 0.39 → 0.76 (rich and middle), 0.38 → 0.72
(poor); a scene 0.25 in both; any decision on the table 0.91 → 0.97. The six scheduled turns of the first month keep
their one-line squares (`board.js` `firstPlain`: the street meeting of turn 1 is a moment, not a choice — the first turns
stay short).

## 25. A room in a shared flat does not stay cheap (rules 5) — `ECON.v5.room`, `sim/month.js`

Once a year (with the lease's re-pricing) a flatmate moves out: ₪700 to find the next one, and the room is re-let 3 %
above the index (10 % was measured first and dropped: after ten years a room cost 2.6 times its rent, and every life that lived in one was poorer than the bank loan of the greedy style could explain). Measured cause of "cautious behind random" (§20.1): with the room off for everybody, random completes
chapter 3 in 36–64 % and cautious in 54–74 % (middle, 80 seeds); with it on, random ends in a room in 46–63 % of lives
and cautious in 0–35 %, and random's goals are measured in a cheaper outgo. The churn alone moved little (random 69–81 %).
The rest was the style definition: the cautious player never ran short, so it never took a room, and moved back to a
place of its own as soon as three months were in hand. Changed in the harness (rules ≥ 5): cautious takes a room when the
family discount ends, and moves back only with six months of the dearer place in hand and a fifth to spare.

### 21.1 Measured — 200 seeds × 3 backgrounds × 5 tracks × 5 styles, story on (`data/chapters-200-r5.json`; before: the record of commit 4f291a3)

Terms as shipped then (§26: the second mortgage is prime + 5 % now): card prime + 10 % (≤ 10 net pays), guarantee prime + 8 %, second mortgage prime + 6.5 % (≤ 45 % of the
price, ≤ 95 % with the bank's), fee 2.5 %, lender's limit 60 %, called after 2 missed payments, +10 % collection costs,
forced sale at 80 %. Tried and dropped (100 seeds, greedy middle/poor, `/home/claude/audit/depth-runs/sw*.txt`): a call
after 2 missed payments IN A ROW (greedy worst tenth ₪127–165K middle, still above cautious on two tracks); forced sale 85 %
with 5 % costs (p10 18–65K but medians ₪244–358K); a third missed payment (p10 57–119K); a card loan for the fund in the
greedy style (it loses on average: removed); a shared room re-let 10 % above the index (every life in a room poorer).
₪ thousands:

| style | bg | track | median before → after | p10 before → after | p90 − p10 before → after | chapter 3 done % before → after |
|---|---|---|---|---|---|---|
| greedy | middle | career | 343 → 343 | 250 → 250 | 175 → 176 | 75.5 → 76.5 |
| greedy | middle | career+ | 416 → 339 | 267 → 41 | 330 → 530 | 60.5 → 5.5 |
| greedy | middle | assets | 396 → 294 | 229 → 58 | 328 → 446 | 78 → 19.5 |
| greedy | middle | business | 526 → 390 | 319 → 116 | 499 → 606 | 84 → 20.5 |
| greedy | middle | mixed | 446 → 386 | 270 → 161 | 361 → 450 | 83.5 → 48.5 |
| greedy | poor | career | 277 → 275 | 204 → 200 | 136 → 140 | 62 → 69 |
| greedy | poor | career+ | 344 → 195 | 208 → 6 | 301 → 452 | 31 → 3.5 |
| greedy | poor | assets | 289 → 152 | 150 → -15 | 310 → 393 | 39 → 6.5 |
| greedy | poor | business | 415 → 287 | 210 → 15 | 437 → 521 | 69 → 8 |
| greedy | poor | mixed | 341 → 265 | 203 → 10 | 322 → 472 | 64 → 22 |
| greedy | rich | career | 458 → 458 | 370 → 370 | 492 → 492 | 83 → 73.5 |
| greedy | rich | career+ | 634 → 594 | 421 → 150 | 770 → 1047 | 97 → 28.5 |
| greedy | rich | assets | 580 → 533 | 360 → 267 | 732 → 839 | 94.5 → 70 |
| greedy | rich | business | 781 → 685 | 474 → 286 | 969 → 1121 | 99.5 → 44 |
| greedy | rich | mixed | 650 → 627 | 387 → 309 | 775 → 851 | 98 → 85 |
| cautious | middle | career | 289 → 350 | 153 → 174 | 271 → 276 | 60.5 → 70 |
| cautious | middle | career+ | 322 → 390 | 165 → 187 | 318 → 315 | 72.5 → 78 |
| cautious | middle | assets | 234 → 373 | 88 → 90 | 307 → 459 | 50 → 68 |
| cautious | middle | business | 360 → 410 | 134 → 152 | 458 → 491 | 74 → 83.5 |
| cautious | middle | mixed | 348 → 398 | 156 → 185 | 376 → 391 | 73 → 78 |
| cautious | poor | career | 233 → 318 | 150 → 212 | 177 → 241 | 33 → 87 |
| cautious | poor | career+ | 264 → 355 | 157 → 245 | 211 → 250 | 53.5 → 97.5 |
| cautious | poor | assets | 220 → 298 | 81 → 199 | 260 → 222 | 41 → 86.5 |
| cautious | poor | business | 287 → 362 | 118 → 218 | 390 → 313 | 60 → 93 |
| cautious | poor | mixed | 270 → 372 | 154 → 256 | 256 → 290 | 57 → 97.5 |
| cautious | rich | career | 434 → 481 | 298 → 363 | 594 → 536 | 89 → 83 |
| cautious | rich | career+ | 482 → 531 | 333 → 409 | 628 → 560 | 100 → 93 |
| cautious | rich | assets | 436 → 566 | 276 → 392 | 758 → 660 | 97.5 → 99.5 |
| cautious | rich | business | 609 → 642 | 355 → 438 | 703 → 667 | 99 → 96 |
| cautious | rich | mixed | 553 → 596 | 353 → 425 | 794 → 729 | 100 → 100 |
| steady | middle | career | 286 → 286 | 155 → 155 | 271 → 271 | 60.5 → 64.5 |
| steady | middle | career+ | 326 → 326 | 171 → 171 | 302 → 302 | 72.5 → 75.5 |
| steady | middle | assets | 231 → 231 | 80 → 80 | 319 → 319 | 54 → 55.5 |
| steady | middle | business | 338 → 338 | 126 → 126 | 419 → 411 | 72.5 → 76 |
| steady | middle | mixed | 351 → 351 | 176 → 176 | 374 → 374 | 73 → 74.5 |
| steady | poor | career | 232 → 230 | 151 → 148 | 176 → 179 | 32.5 → 44.5 |
| steady | poor | career+ | 263 → 260 | 168 → 162 | 205 → 210 | 56.5 → 66 |
| steady | poor | assets | 219 → 205 | 74 → 74 | 270 → 253 | 42.5 → 47 |
| steady | poor | business | 273 → 266 | 115 → 108 | 354 → 340 | 61 → 64 |
| steady | poor | mixed | 271 → 267 | 164 → 162 | 252 → 253 | 60.5 → 68 |
| steady | rich | career | 441 → 441 | 303 → 303 | 590 → 590 | 90 → 82.5 |
| steady | rich | career+ | 492 → 492 | 333 → 333 | 627 → 627 | 99.5 → 92.5 |
| steady | rich | assets | 437 → 437 | 271 → 271 | 848 → 848 | 98.5 → 98 |
| steady | rich | business | 581 → 575 | 353 → 353 | 698 → 690 | 99 → 95 |
| steady | rich | mixed | 567 → 567 | 345 → 345 | 904 → 904 | 100 → 100 |
| random | middle | career | 222 → 218 | 99 → 96 | 244 → 246 | 52 → 53 |
| random | middle | career+ | 269 → 262 | 134 → 132 | 249 → 249 | 78.5 → 78.5 |
| random | middle | assets | 258 → 254 | 108 → 102 | 295 → 297 | 72 → 69.5 |
| random | middle | business | 313 → 306 | 95 → 95 | 494 → 491 | 83.5 → 81 |
| random | middle | mixed | 270 → 270 | 134 → 134 | 280 → 279 | 79 → 81 |
| random | poor | career | 166 → 160 | 73 → 70 | 192 → 193 | 33.5 → 36.5 |
| random | poor | career+ | 199 → 197 | 98 → 96 | 209 → 207 | 56.5 → 61.5 |
| random | poor | assets | 197 → 183 | 90 → 82 | 220 → 217 | 46.5 → 41 |
| random | poor | business | 233 → 223 | 71 → 63 | 404 → 397 | 71 → 74 |
| random | poor | mixed | 207 → 206 | 107 → 102 | 219 → 221 | 62 → 66 |
| random | rich | career | 335 → 332 | 205 → 203 | 536 → 537 | 67 → 44.5 |
| random | rich | career+ | 389 → 389 | 251 → 251 | 543 → 543 | 96 → 70.5 |
| random | rich | assets | 404 → 401 | 247 → 241 | 725 → 730 | 97.5 → 94.5 |
| random | rich | business | 544 → 529 | 266 → 263 | 820 → 816 | 97 → 91.5 |
| random | rich | mixed | 420 → 423 | 265 → 260 | 747 → 752 | 99 → 98.5 |

Against the targets (borrowing tracks career+, assets, business, mixed):
- greedy p10 below cautious p10: **met** on all eight (middle ₪41 / 58 / 116 / 161K against ₪187 / 90 / 152 / 185K; poor
  ₪6 / −15 / 15 / 10K against ₪245 / 199 / 218 / 256K). In ₪0–60K for a middle background on two of four tracks.
- greedy p90 − p10 at least 1.5 × cautious: middle 1.68 / 0.97 / 1.23 / 1.15 — **met on one of four**; poor 1.81 / 1.77 /
  1.67 / 1.62 — met on all four.
- greedy median above cautious: **not met** on any track (middle ₪339 / 294 / 390 / 386K against ₪390 / 373 / 410 / 398K).
  Part of the gap is goal 3: the cautious style now keeps a cheap room and its median rose ₪50–140K.
- forced sales by a lender in 28–50 % of greedy lives (middle), 36–75 % (poor); a debt arrangement in 21–37 % / 27–53 %.
- careful (steady) play: median net worth within ₪0–14K of before on every cell; chapter-3 completion moved by the growth
  goal (§23), not by the lenders (steady never borrows outside the bank).

## 26. The tuning pass (rules 5, branch `work/life-int`, [life-tune]) — leverage as a gamble, chapter 3 by background

Rules 5 are unreleased and were changed in place; rules 3 and 4 are byte-identical (720 / 720 golden hashes each). Every
lever was measured alone first (100 seeds, story on; raw runs `/home/claude/audit/tune-runs/`, not in the repository), the
decision log is `data/balance-log.md` §10, the final table `data/chapters-200-r5.json` (200 seeds × 3 backgrounds × 5 tracks
× 5 styles × 144 months, 0 unhealthy lives). What changed:

- **L24 — the cautious harness style moves back from a shared room with the careful twentieth to spare** (it needed a fifth).
  Measured cause of the 86.5–97.5 % chapter-3 completion of a cautious poor life: it took a room when the family discount
  ended (§25) and the move back was out of its reach without family help — 65 % of its months in a room, 45 of 60 lives
  ended in one, ₪88–105K above careful play. The room both raised its savings and lowered the month the growth goal is
  measured in. With the room rule off as well it still completed 78–94 % (the move back is the cause, not the move).
- **L25 — the greedy harness style keeps the reserve the goal asks for on the lenders' route too.** Every human-like style
  reads the goals screen late (`reserveFocus`) and then keeps the reserve the goal names; the bank route honoured it through
  `cushion()`, the lenders' route (§21) bypassed it, so a greedy life spent the reserve on the next flat and missed the
  reserve goal in 91.5–97.5 % of lives. A definition fix, not a softer player: it still takes every offer.
- **L26 — a second mortgage at prime + 5 % (was + 6.5 %).** Synthetic lenders; + 5 % sits inside the range a lender of this
  kind charges and above the bank's + 1.5 %. The card company (+ 10 %) and the guarantee loan (+ 8 %) are unchanged.
- **L28 — chapter 3's growth goal: 16 months of the household's own costs (was 14).** The sentence takes the number from
  `months5` in `content/chapters/ch3.js` ("ב־16 חודשי הוצאות"); nothing else of the goal changed.

Measured and not shipped (balance-log §10): the greedy style taking an offer only when the household's projected month at
today's prime stays positive (with and without the rent it will pay once the family discount ends, with a ₪1,000 margin) —
it lifted the worst tenth out of the target and changed the median little; all lenders' margins − 1.5 points; second
mortgage + 4.5 %; a forced sale at 75 %; collection costs 20 %; a call after a third missed payment; growth 18 months; a
growth of at least twice the opening net worth; 16 months with 1.5 × the opening net worth.

### 26.1 Measured — before (the record of commit caec4ec / 867ba97) → after (this tree), ₪ thousands

| style | bg | track | median before → after | p10 before → after | p90 − p10 before → after | chapter 3 done % before → after | forced % before → after |
|---|---|---|---|---|---|---|---|
| greedy | middle | career | 343 → 343 | 250 → 250 | 176 → 176 | 76.5 → 71.5 | 0 → 0 |
| greedy | middle | career+ | 339 → 379 | 41 → 117 | 530 → 477 | 5.5 → 28 | 44.5 → 29 |
| greedy | middle | assets | 294 → 345 | 58 → 108 | 446 → 425 | 19.5 → 26.5 | 49.5 → 38.5 |
| greedy | middle | business | 390 → 433 | 116 → 171 | 606 → 586 | 20.5 → 56 | 28 → 14.5 |
| greedy | middle | mixed | 386 → 417 | 161 → 181 | 450 → 449 | 48.5 → 71 | 36 → 27.5 |
| greedy | poor | career | 275 → 275 | 200 → 200 | 140 → 140 | 69 → 58 | 0 → 0 |
| greedy | poor | career+ | 195 → 249 | 6 → 43 | 452 → 447 | 3.5 → 7.5 | 59 → 45.5 |
| greedy | poor | assets | 152 → 196 | -15 → 7 | 393 → 427 | 6.5 → 10.5 | 74.5 → 58.5 |
| greedy | poor | business | 287 → 334 | 15 → 41 | 521 → 514 | 8 → 29.5 | 36 → 26 |
| greedy | poor | mixed | 265 → 297 | 10 → 72 | 472 → 424 | 22 → 42.5 | 57 → 43 |
| greedy | rich | career | 458 → 458 | 370 → 370 | 492 → 492 | 73.5 → 73.5 | 0 → 0 |
| greedy | rich | career+ | 594 → 624 | 150 → 274 | 1047 → 921 | 28.5 → 47 | 33 → 14 |
| greedy | rich | assets | 533 → 561 | 267 → 280 | 839 → 826 | 70 → 82.5 | 18.5 → 13 |
| greedy | rich | business | 685 → 694 | 286 → 338 | 1121 → 1095 | 44 → 78.5 | 10 → 6.5 |
| greedy | rich | mixed | 627 → 618 | 309 → 324 | 851 → 822 | 85 → 93.5 | 10.5 → 8.5 |
| cautious | middle | career | 350 → 295 | 174 → 153 | 276 → 279 | 70 → 59.5 | — |
| cautious | middle | career+ | 390 → 332 | 187 → 165 | 315 → 326 | 78 → 71 | — |
| cautious | middle | assets | 373 → 252 | 90 → 88 | 459 → 320 | 68 → 50.5 | — |
| cautious | middle | business | 410 → 358 | 152 → 136 | 491 → 464 | 83.5 → 72.5 | — |
| cautious | middle | mixed | 398 → 360 | 185 → 156 | 391 → 387 | 78 → 71 | — |
| cautious | poor | career | 318 → 245 | 212 → 159 | 241 → 178 | 87 → 38.5 | — |
| cautious | poor | career+ | 355 → 279 | 245 → 177 | 250 → 205 | 97.5 → 62.5 | — |
| cautious | poor | assets | 298 → 230 | 199 → 90 | 222 → 274 | 86.5 → 46.5 | — |
| cautious | poor | business | 362 → 293 | 218 → 130 | 313 → 358 | 93 → 64 | — |
| cautious | poor | mixed | 372 → 289 | 256 → 171 | 290 → 249 | 97.5 → 67 | — |
| cautious | rich | career | 481 → 443 | 363 → 306 | 536 → 594 | 83 → 79.5 | — |
| cautious | rich | career+ | 531 → 490 | 409 → 341 | 560 → 628 | 93 → 93 | — |
| cautious | rich | assets | 566 → 448 | 392 → 290 | 660 → 763 | 99.5 → 96 | — |
| cautious | rich | business | 642 → 606 | 438 → 363 | 667 → 703 | 96 → 95 | — |
| cautious | rich | mixed | 596 → 564 | 425 → 358 | 729 → 795 | 100 → 100 | — |
| steady | middle | career | 286 → 286 | 155 → 155 | 271 → 271 | 64.5 → 57 | — |
| steady | middle | career+ | 326 → 326 | 171 → 171 | 302 → 302 | 75.5 → 69 | — |
| steady | middle | assets | 231 → 231 | 80 → 80 | 319 → 319 | 55.5 → 49 | — |
| steady | middle | business | 338 → 338 | 126 → 126 | 411 → 411 | 76 → 71.5 | — |
| steady | middle | mixed | 351 → 351 | 176 → 176 | 374 → 374 | 74.5 → 71.5 | — |
| steady | poor | career | 230 → 230 | 148 → 148 | 179 → 179 | 44.5 → 34 | — |
| steady | poor | career+ | 260 → 260 | 162 → 162 | 210 → 210 | 66 → 55.5 | — |
| steady | poor | assets | 205 → 205 | 74 → 74 | 253 → 253 | 47 → 39.5 | — |
| steady | poor | business | 266 → 266 | 108 → 108 | 340 → 340 | 64 → 59.5 | — |
| steady | poor | mixed | 267 → 267 | 162 → 162 | 253 → 253 | 68 → 59 | — |
| steady | rich | career | 441 → 441 | 303 → 303 | 590 → 590 | 82.5 → 80 | — |
| steady | rich | career+ | 492 → 492 | 333 → 333 | 627 → 627 | 92.5 → 91.5 | — |
| steady | rich | assets | 437 → 437 | 271 → 271 | 848 → 848 | 98 → 95.5 | — |
| steady | rich | business | 575 → 575 | 353 → 353 | 690 → 690 | 95 → 93.5 | — |
| steady | rich | mixed | 567 → 567 | 345 → 345 | 904 → 904 | 100 → 100 | — |
| random | middle | career | 218 → 218 | 96 → 96 | 246 → 246 | 53 → 47 | — |
| random | middle | career+ | 262 → 262 | 132 → 132 | 249 → 249 | 78.5 → 75.5 | — |
| random | middle | assets | 254 → 254 | 102 → 102 | 297 → 297 | 69.5 → 68 | — |
| random | middle | business | 306 → 306 | 95 → 95 | 491 → 491 | 81 → 80 | — |
| random | middle | mixed | 270 → 270 | 134 → 134 | 279 → 279 | 81 → 77 | — |
| random | poor | career | 160 → 160 | 70 → 70 | 193 → 193 | 36.5 → 30.5 | — |
| random | poor | career+ | 197 → 197 | 96 → 96 | 207 → 207 | 61.5 → 56 | — |
| random | poor | assets | 183 → 183 | 82 → 82 | 217 → 217 | 41 → 39.5 | — |
| random | poor | business | 223 → 223 | 63 → 63 | 397 → 397 | 74 → 71 | — |
| random | poor | mixed | 206 → 206 | 102 → 102 | 221 → 221 | 66 → 59.5 | — |
| random | rich | career | 332 → 332 | 203 → 203 | 537 → 537 | 44.5 → 43 | — |
| random | rich | career+ | 389 → 389 | 251 → 251 | 543 → 543 | 70.5 → 68.5 | — |
| random | rich | assets | 401 → 401 | 241 → 241 | 730 → 730 | 94.5 → 94 | — |
| random | rich | business | 529 → 529 | 263 → 263 | 816 → 816 | 91.5 → 91 | — |
| random | rich | mixed | 423 → 423 | 260 → 260 | 752 → 752 | 98.5 → 98 | — |

### 26.2 Against the targets

| target | before | after | |
|---|---|---|---|
| greedy median − cautious median, middle, career+ / assets / business / mixed (₪20–80K) | −51 / −80 / −20 / −13 | +48 / +93 / +75 / +57 | **partly** (all ≥ +20; assets above +80) |
| greedy p10 below cautious p10 and inside ₪0–80K, middle (≥ 3 of 4) | 41 / 58 / 116 / 161 vs 187 / 90 / 152 / 185: 2 of 4 | 117 / 108 / 171 / 181 vs 165 / 88 / 136 / 156: below on 1, inside on 0 | **not met** |
| spread ratio greedy / cautious ≥ 1.4, middle (≥ 3 of 4) | 1.68 / 0.97 / 1.23 / 1.15: 1 | 1.46 / 1.33 / 1.26 / 1.16: 1 | **not met** |
| forced sales 15–35 % of greedy lives (middle) | 44.5 / 49.5 / 28 / 36 | 29 / 38.5 / 14.5 / 27.5 | **partly** (2 of 4 inside) |
| chapter 3, steady · cautious · random, middle and poor, 40–70 % (30 cells) | 14 inside | 16 inside | **partly** |
| cautious poor | 86.5–97.5 % | 38.5–67 % | **met** (career 38.5) |
| rich ≤ ~85 % (15 human-like cells) | 4 | 4 | **not met** |
| greedy 25–60 % | middle 5.5–48.5, poor 3.5–22 (borrowing tracks) | middle 26.5–71, poor 7.5–42.5 | **partly** (middle 3 of 4 inside or near; poor 1 of 4) |
| careful median, middle ₪250–450K / rich ≤ ₪700K | 231–351 / 437–575 | 231–351 / 437–575 (careful play never borrows outside the bank) | unchanged (assets 231) |
| cautious ≥ random, chapter 3 (middle) | −0.5 / −1.5 / +2.5 / −3 (+17 career) | −4.5 / −17.5 / −7.5 / −6 (+12.5 career) | **worse** — see below |
| first bills day, struggling background, careful: unpaid / overdraft or unpaid | 8.0 % / 33.5 % | 8 % / 33.5 % (`lifesim-first10 --seeds=200 --turns=12`) | unchanged |

Why the worst tenth of greed did not come down with the median up: the levers that make a forced sale more expensive
(75 %, 20 % collection costs) moved the greedy p10 by ₪0–13K — a life whose flat is sold by a lender has eight to ten
years left to earn its way back, so the tenth percentile at year 12 is set by how often greed is caught, not by the size of
one loss. Catching more often (6.5 %, no reserve) is what made the median fall below caution. A wider spread needs a
loss that lasts (the lender's debt following the player into the enforced arrangement) — a design question, not a number.
What got worse: the cautious style is behind the random one on four tracks again (−4.5…−17.5 points, middle) — it no longer
lives in a room for a decade; the random style is in a room 35–47 % of its months, and the growth goal is measured in the
current month's own costs, so a cheap room on the day the goal is checked counts double. Its net worth is still ₪52–90K
above the random one on four tracks and level on the assets track (₪252K against ₪254K).

## Chapters 4 and 5 — completion among lives that reach each (rules 6, `tools/lifesim-chapters.mjs --seeds=200 --months=180`, story on, 5 tracks pooled)

Record: `docs/life-sim/data/chapters-200-r6.json` (75 cells, 15,000 lives, 0 unhealthy). Chapters are played in order 4 → 5: a life reaches chapter 5 through chapter 4, in the months that are left of 180.

| style | ch4 rich / middle / poor | ch5 rich / middle / poor | target |
|---|---|---|---|
| steady (careful) | 68 / 62 / 57 % (n 967/767/686) | 77 / 67 / 41 % (n 655/475/389) | 40–70 middle/poor, ≤ 85 rich: met |
| greedy | 53 / 37 / 29 % | 44 / 37 / 26 % (n 456/253/152) | 25–60: met |
| random | 72 / 66 / 60 % | 48 / 34 / 26 % | — |
| cautious | 89 / 81 / 76 % | 68 / 57 / 37 % | above the band in chapter 4 (no change); chapter 5 inside it but poor 37 |
| spender | 0 % (few reach it) | 0 % (none reach it) | — |

- Chapter 4 did not move (the earlier record: 68/62/57 careful, 53/37/29 greedy); its knobs are `ECON.v6.partner`, reserve 4 months, `grow` as in chapter 3.
- Chapter 5 knobs (`content/chapters/ch5.js`, `content/staff.js`): payroll goal (the `must`) 10 months, tenure 12, clean 9, cushion 12 months of expenses + 6 of payroll, quit draw 30 % at morale <= 1 (was 40 %).
- Growth goal: `months5: 12` of the player's own growUnit and `baseBp5: 1000` (+10 % of the start). The old +100 % of the start was out of reach for a staffed shop (94–99 % missed it); now 40–70 % of lives that finish the other goals reach it, by track.
- The harness now plays the staff like a player: stall + hires by style, raises for the careful styles when morale slips, and no longer closes a shop that carries staff (staff cost more than it earns by design: the owner's time is what is bought).
- By track (steady, middle): business, career, career+ finish 84–91 %; assets and mixed lives hire late or not at all (22 / 50 %).
- Lives that open chapter 5 late (month 140+) rarely finish within 180 months: this is why greedy and poor are low, not the goals.

## Chapter 6 — the second branch (rules 6; `content/branch.js`, `sim/branch.js`, goals in `content/chapters/ch6.js`)
- A branch is a stake asset of type `branch` whose model comes from the first shop: near (rev 112 %, rent 116 %, ramp 5 months from 52 %, cannibalises 13 % of the shop, no travel) or far (rev 150 %, rent 145 %, ramp 7 months from 35 %, 1 block of travel, shared overhead 13 %).
- Opening = 3 months deposit through a `lease` contract (exit penalty 3 months, notice 2) + fit-out + one month of stock; the stock is split low / even / high between the places and a transfer costs 450 per move (never value from nothing).
- The owner's visits (0–2 blocks) come out of the side blocks; a manager (a promoted ch5 employee or a new hire) is the dependency: without one the `runs` goal cannot count (the month needs `managed` and visits <= 1).
- A manager decides alone now and then (costly decision: f 18 %, m 8 % a month, hashes of the life); the rival opens from month 7 for 6 months (answer: price / service / ignore).
- Goals (6 counted, `runs` is the `must`): runs (6 months profitable in a row, <= 1 visit a month), both shops profitable 6 months, alive 12 months, cushion, clean 9, grow 9 months (5 % of own growUnit above 1000 bp).
- Harness (200 seeds x 180 months, story on, business track, % of lives that reach chapter 6): steady 47–53 %, careful rich 60 / middle 49 / poor 40, random 35–48, greedy rich 27 (middle / poor reach chapter 6 in 2–6 % of the seeds, n 4–11: too few to judge). Mixed / career lives open a branch and do not finish (no free blocks for the visits).
- Chapters 4 and 5 are identical across every run (they finish before chapter 6 opens); golden6 / golden7 are byte-identical.
- The must goal (a written partnership with an exit clause that lasts, or a clause honoured to the end) is what separates the styles: greedy signs the handshake and gets the lesson only by writing it down later (`ptn paper`, six months).
- Knobs used: `ECON.v6.partner` (shares 20–30 %, notice 3–6 months, multiples 6–12, lastingMonths 12, lessonMonths 6), reserve 4 months, `grow` as in chapter 3. A longer `lastingMonths` or a harder `grow` would pull cautious down but takes greedy-poor under 25 %; not changed.

## Chapter 7 — a home (balance, rules 6, `--ch7=on`)

`node tools/lifesim-chapters.mjs --seeds=200 --months=200 --styles=steady,cautious,greedy --ch7=on` (story on, through the seam: chapters 5 and 6 stand in as copies of 4, chapter 7 opens when 4 is done). Share of lives that reached chapter 7 and completed it, pooled over the five tracks (career, career+, assets, business, mixed):

| style | rich | middle | poor | target |
|---|---|---|---|---|
| steady | 67 % | 60 % | 43 % | careful: 40–70 middle/poor, ≤ 85 rich: met |
| cautious | 75 % | 65 % | 51 % | met |
| greedy | 13 % | 6 % | 4 % | 25–60: **not met** |

- Six goals, all six needed (`needBp` 10000). With five of six a renter finished in about 90 % of lives, because `grow` alone was missed; with six the renter has to hold everything on one bills day.
- The `must` goal (a documented decision, then 12 months within 35 % of net income, a 2-month cushion, nothing unpaid) is what greedy fails: it spends to the last month, so the cushion never holds (about 80 % miss it); it does write the decision down.
- A renter completes: the assets/mixed tracks, which never buy, finish 43–90 %. The plain-career track, which buys with the money it has, finishes 4–43 %: a stretched purchase costs the growth goal.
- Knobs: `ECON.v6.home`, `CHAPTER7_GOALS` (`grow` months 6, `baseBp5` 3500; `reserve` 3 months; `clean` 12; `home` 12 months, `shareBp` 3500, `cushion` 2).
- Records: /tmp-only logs; rerun the command above (about 10 minutes per style).

## Chapter 8 — a client overseas (balance, rules 6, `--ch8=on`)

`node tools/lifesim-chapters.mjs --ch8=on --seeds=200 --styles=cautious,greedy --story=on` (chapters 5–7 stand in as copies of 4; chapter 8 opens at the end of 4; about 7 minutes).

| style | rich | middle | poor | target |
|---|---|---|---|---|
| cautious, career | 52 % | 48 % | 31 % | careful 40–70 middle/poor, ≤ 85 rich: met (poor n=16) |
| cautious, career+ / assets / business | 78–92 % | 68–79 % | 49–58 % | middle/poor met on assets, business, career+ poor; career+ middle 79 and rich assets/mixed 92: over |
| cautious, mixed | 92 % | 84 % | 54 % | middle 84, rich 92: over |
| greedy, career | 29 % | 34 % | 38 % | 25–60: met |
| greedy, assets/business/mixed | 9–21 % | n ≤ 9 | n ≤ 3 | under 25 (the greedy rarely reaches chapter 8 on these tracks, and then misses growth and clean months) |

- Six goals, five of six needed (`needBp` 8000); `export` is the `must` (3 orders paid in full under protected terms, a written-off order never counts). Greedy reaches it in 70–90 % of the lives that reach the chapter and always misses `expo`, so it needs all five others.
- Orders per life 6–35; write-offs in 21–71 % of lives (greedy highest). Goal knobs in `CHAPTER8_GOALS`: `reserve` 6 months, `clean` 24, `sources` 9 months, `grow` months 6 with `baseBp5` 7500, `expo` 6 months at 4 months of household spending.
- Money knobs in `ECON.v6.exp` (packs, shipping, risk by terms, `rec`, macro stress, haircut 10 % / 50 %, `chaseDays` 60, hedge 1.5 %, letter of credit 1.2 %). Credit outcomes are hashes of the life (G7).
- Known miss: careful is a little easy on the middle/rich business and mixed tracks, greedy a little hard off the career track; the same trade-off as chapter 7, not tuned further.

## Chapter 9 — a household with a child (balance, rules 6, `--ch9=on`)

`node tools/lifesim-chapters.mjs --ch9=on --seeds=200 --months=216 --styles=cautious,greedy` (chapters 5–8 stand in as copies of 4; chapter 9 opens at the end of 4, which for career lives is around month 120, so the run is 216 months; about 9 minutes). Lives that reach the chapter, completion %, all tracks pooled per background:

| style | rich | middle | poor | target |
|---|---|---|---|---|
| cautious | 82 % (n=883) | 59 % (n=732) | 36 % (n=656) | middle met, rich met (≤ 85), poor 36 (a little under 40) |
| greedy | 44 % (n=596) | 26 % (n=425) | 8 % (n=280) | 25–60 pooled: 30 % met; poor greedy mostly misses the plan |

- Six goals, five needed, `plan` is the `must` (paper + funded deposit + protection for 12 months). `grow` (3 months, 15 % of the opening net worth) is almost never met by the bots, so a pass means all five others at the same time; `reserve` 10 months of the household's own costs is the knob that separates rich from poor (9 months: middle 74–89 %, 12 months: poor 13–22 %).
- Per track (cautious, pooled backgrounds): career 20–28 %, career+ 46–93 %, assets 20–94 %, business 37–92 %, mixed 42–95 %; the rich lives are over 90 % on every track but career (relative goals cannot separate them). `sources` has a second way for a salary track: one source that covers the whole household month for a year (`strong4` 100 %).
- Costs in `ECON.v6.fam`: child 1,600 / 3,200 / 2,000 / 1,700 ₪ by age band, allowance 170 ₪, leave up to 4 months at 60 % pay, a hash-drawn pause of the pay slip in 40 % of households (4 months at 50 %), policies 3.5 % / 7 % of the household month (cover 50 % / 75 % of the missing net pay for 3 / 6 months after a 6-month wait), child deposit 4–12 %, early withdrawal fee 5 %, the paper 15 %, the parents' help 5 / 9 / 14 %.
- Exploit probes (tests I): buying and ending a policy in a loop and a deposit and early take-out loop never beat the same life without them; a reload cannot re-roll the pause.
- Known miss: the cautious poor lives are a little hard (36 %), the greedy poor lives are hard (8 %): they never keep the two-month cushion the policy path needs.

## Chapters 4–9 in the real order (rules 6; `data/chapters-200-r6.json`)

`node tools/lifesim-chapters.mjs --seeds=200 --months=216 --styles=<style>` (story on, all 5 tracks; % of lives that reached the chapter and completed it; n in brackets in the JSON). Chapter 6 now has a second route for lives with no free blocks (12 months of a team led at work at level 3 or an agent-run property in profit, only for lives with no real shop; cushion needs no branch); a hired slot can be filled again once. One lever on the merge: chapter 7 growth base 3500 → 1000 bp.

| style | bg | ch4 | ch5 | ch6 | ch7 | ch8 | ch9 |
|---|---|---|---|---|---|---|---|
| steady | rich | 70% | 85.3% | 81.5% | 51.1% | 64.2% | 67.3% |
| steady | middle | 67.2% | 77.9% | 73.2% | 44.6% | 59.8% | 61.7% |
| steady | poor | 60.2% | 61.5% | 56.9% | 33.1% | 46.4% | 61.5% |
| cautious | rich | 90.3% | 79.7% | 79.4% | 74.3% | 77.4% | 82% |
| cautious | middle | 87.6% | 67.3% | 76.5% | 63.9% | 69.3% | 70.7% |
| cautious | poor | 80.2% | 53.8% | 70.6% | 44.8% | 52.7% | 62.7% |
| random | rich | 72.7% | 59.8% | 56.4% | 39.6% | 56.5% | 12.5% |
| random | middle | 68.7% | 45.9% | 45.6% | 30.4% | 57.9% | 4.6% |
| random | poor | 65.6% | 35.3% | 39.9% | 31.9% | 31.8% | 0% |
| greedy | rich | 63.9% | 57% | 62.2% | 21.7% | 8.7% | 50% |
| greedy | middle | 54.9% | 44.7% | 42.5% | 13.4% | 27.3% | 33.3% |
| greedy | poor | 43.9% | 34.9% | 27.3% | 11.1% | 0% | — |

- Targets (careful 40–70 middle/poor, ≤85 rich; greedy 25–60): MET for steady ch4–6 (ch5 middle 78 and ch6 middle 73 a little over), ch8, ch9; cautious ch5, ch7, ch8 (ch4 88/80 and ch6 77/71 over: the careful style is easy there).
- NOT met: steady ch7 poor 33; greedy ch7 (22/13/11) and ch8 (few lives reach it); cautious ch4 middle/poor; random ch9. Greedy ch5–6 met.
- Spender never gets past chapter 3 (0 % in chapter 4, as in the earlier record).

## Chapter 10 — a supplier far away (balance, rules 6, `--ch10=on`)

`node tools/lifesim-chapters.mjs --ch10=on --seeds=200 --months=216 --styles=cautious,greedy` (chapters 5–9 stand in as copies of 4; chapter 10 opens at the end of 4; about 12 minutes). Lives that reached it, share that met five of six goals:

| style | rich | middle | poor | target |
|---|---|---|---|---|
| cautious | 91 % (n=883) | 71 % (n=732) | 38 % (n=656) | middle met, poor 38 (a little under 40), rich 91 (over 85) |
| greedy | 42 % (n=596) | 24 % (n=425) | 14 % (n=280) | 25–60 pooled: about 31 % met; poor greedy mostly misses |

- Six goals, five needed, `chain` is the `must` (24 months in a row with no empty shelf, stock at most four months of sales or six with six months of costs in the account). Others: `margin` (8 household months of line profit), `reserve` (15 months), `clean` (42 months), `sources`, `grow` (5 months and 55 % of the opening net worth: almost never met by the bots).
- Constants in `ECON.v6.sup`: deposit 30 % (credit 10 %, +6 % price, 60 days; cheap supplier prepaid in full), sea 25 days, air 7 days, delay in 22 % of sea orders (7–35 days, hashed with the supplier's record and the regime), unsellable part 15–40 % in 12 % of batches, a dispute is paid in part by a hash, a cancelled deposit keeps 30 % (50 % at the cheap one). Forward on the balance reuses `ECON.v6.exp.hedgeBp`.
- The bots: reorder-point rules (cautious 5–6 months of cover, greedy 4.5); greedy runs dry in 40 % of lives that order and loses the run.
- Exploit probes (tests I): order + forward + cancel loops never beat the same life with no orders; a reload cannot re-roll the offer, the delay or the defect.
- Known miss: rich cautious lives are above the 85 % ceiling and poor cautious lives are a little under 40 %: the relative goals separate the backgrounds less than the bots' habits do.

## Chapter 11 — a hard year (balance, rules 6, `--ch11=on`)

`node tools/lifesim-chapters.mjs --ch11=on --seeds=200 --months=216 --styles=cautious,greedy` (chapters 5–10 stand in as copies of 4; chapter 11 opens at the end of 4). Lives that reached it, share that met five of six goals:

| style | rich | middle | poor | target |
|---|---|---|---|---|
| cautious | 92 % (n=883) | 70 % (n=732) | 40 % (n=656) | middle and poor inside 40–70; rich 92 (over 85) |
| greedy | 33 % (n=596) | 25 % (n=425) | 13 % (n=280) | about 26 % pooled, at the low edge of 25–60 |

- Six goals, five needed, `through` is the `must` (12 recession months with no unpaid bill and no enforced arrangement; or credit really used, at least half a month of costs, fully repaid, no enforced arrangement ever). Others: `ready` (a committed line, or four months of costs, on the day it starts), `reserve` (12 months), `clean` (30), `sources`, `grow`.
- `ECON.v6.rec`: starts 3–4 months after the chapter opens, lasts 12; prime +350 bp target (about +100 bp reached), regime slow, bank limits cut to 55 % after 3 months; committed line a/b (opening fee 1.5 %, 0.25 % a month on the unused part, one per downturn, ends 3 months after); a request to wait (30 % of the rent for 6 months, paid back over 12 with a 4 % premium; answer by hash: 25 % no, 35 % half, 40 % full); the shop's worker (hours −25 %, or release with 3 months severance and a 2-month hiring cost); layoff draw 30 % once for a salaried life, severance a month of net pay per year (1–6, a game assumption).
- Exploit probes (tests I): open + cancel loops, drawing the line, asking to wait, release then hours never end richer than a life that did nothing; a reload cannot re-roll the answer, the layoff or the downturn.
- Known misses: rich cautious is above 85 % (the relative goals separate backgrounds less than the bots do); `grow` is almost never met by the bots; greedy is at the low edge.

## Chapter 12 — the licence (balance, rules 6, `--ch12=on`)

`node tools/lifesim-chapters.mjs --ch12=on --seeds=200 --months=216 --styles=steady,cautious,random,greedy,spender` (chapters 5–11 stand in as copies of 4; chapter 12 opens at the end of 4). Engine `sim/licence.js`, every amount a share of the household's own month (`ECON.v6.lic`): application fee 0.35u, wait 3–4 months (hash; consultant 0.9u: one month less, +8 points of passing), fit-out basic 1.5u or full 3u, certificate 1.2u for 24 months, registration 0.2u, audit 0.8u a year; a monthly check hits an unlicensed seller 14 %, a basic fit-out 3 %, a full one never; a fine is 2.5u (licensed 1.0u) and a stop of 2 months.
Goals: 6, need 5, `must` = `licensed` (12 months selling with a licence and no fine, or after a fine corrected in 3 months, 6 months). The two growth goals are relative to the life's own size (`build` 9 % of the opening net worth, `grow` 3 months of own costs or 50 %, the larger).
Finished (all lives that reach chapter 12, 200 seeds x 4 tracks):
- cautious: middle 71.5, poor 48.2, rich 82.9, all 69.2 (target 40–70 / 85: middle is 1.5 points over).
- steady: middle 65.4, poor 38.7, rich 74.0, all 61.3. random: all 49.3 (poor 33.5, rich 62.0).
- greedy (among those reaching chapter 12): all 25.8, middle 20.7, poor 8.9, rich 37.4 — near the lower edge; the fine is almost certain (96 %+), the alternative path is rarely met by the bot.
- spender: almost nobody reaches chapter 12 (n small, see the tool output).
Open: greedy poor/middle low, cautious middle 71.5; the first run with a 12-month cushion put rich careful at 97 %, so the cushion is 10 months and `sources` was replaced by `build`.

## Chapter 13 — a third currency (balance, rules 6, `--ch13=on`)

`node tools/lifesim-chapters.mjs --ch13=on --seeds=100 --months=216 --styles=cautious,greedy` (chapters 5–12 stand in; chapter 13 opens at the end of 4). Share that met five of six goals, lives that reached it:

| style | rich | middle | poor | target |
|---|---|---|---|---|
| cautious | 97 % (n=448) | 82 % (n=369) | 59 % (n=331) | poor inside 40–70; middle and rich above target |
| greedy | 22 % (n=287) | 8 % (n=210) | 6 % (n=143) | 14 % pooled, under 25–60 |

- Six goals, five needed, `fxlimit` is the `must`. Others: `ukline` (6 invoices), `reserve` (12 months), `clean` (30), `sources`, `grow` (3 months, base 3500 bp). `ECON.v6.fx`: rate band 3.7–5.7, jumps down 3–6 %, up 1.5–4 %; forward 0.4 % + 0.25 %/month; ceiling 0.3 % + 0.3 %/month.
- Exploit probes (tests): hedge/unwind loops and account conversions never end richer than doing nothing; a reload cannot re-roll the rate.
- Known misses: careful middle/rich too high (the relative goals separate backgrounds less than bots do, as in ch11); greedy below 25 % because the bot is almost never in cushion/clean, so five of six needs every other goal. Next knobs: ukline invoices, grow base.

## Chapter 14 — a franchise (balance, rules 6, `--ch14=on`)

`node tools/lifesim-chapters.mjs --ch14=on --seeds=200 --months=216` (chapters 5–13 stand in; chapter 14 opens at the end of 4). Share that met five of six goals, lives that reached it:

| style | rich | middle | poor | target |
|---|---|---|---|---|
| cautious | 84 % (n=883) | 74 % (n=732) | 47 % (n=656) | middle a little above 70 |
| steady | 76 % | 69 % | 34 % | poor under 40 |
| random | 66 % | 53 % | 40 % | inside |
| greedy (60 seeds) | 35 % | 21 % | 9 % | 25 % pooled, at the low edge |

- Six goals, five needed, `frstand` is the `must` (12 months under a franchise with every audit passed, or the open way: a licensee that paid royalties 12 months). Others: `frpaid` (result of two units after 18 months), `reserve` (10 months), `sources`, `build` (base 300 bp), `grow` (3 months, base 2500 bp). Spender never reaches the chapter (as in 11 and 13).
- `ECON.v6.fr`: dollar path from the seed (60 % of the euro's noise), AED = USD / 3.6725 (peg), spread 1.2 %; entry 2–3.2 × the life's unit (+10 % for a protected territory), fit-out 0.8, turnover 2.4, goods 42 %, running costs 76 %, royalty 5–8 %, levy 1.5–3 %, the full standard 10 % (lean 3 %); audit every 6 months, chance of failing 4 % (full) to 35 % (lean) by the last six months, fine 0.9 unit, two in a row ends the agreement; renewal asks +1.5 pt royalty and 35 % of the entry; the first term pays back in about 28 months.
- Exploit probes (tests): sign → leave loops and operator sign → end loops only lose money; a reload cannot re-roll an audit; switching to the full standard just before an audit helps only by the share of the window.
- Known misses: careful middle/rich high (relative goals separate backgrounds less than the bots do); greedy poor 9 % (the bot rarely reaches the chapter with a reserve); `grow` is rarely met by the bots.

## Chapter 15 "שוק גדול" balance (`ECON.v6.sc`; 200 seeds, 216 months, story on, `--ch15=on`)

| style | rich | middle | poor |
|---|---|---|---|
| cautious | 90 % | 68 % | 40 % |
| steady | 90 % | 68 % | 35 % |
| random | 66 % | 44 % | 30 % |
| greedy | 58 % | 35 % | 30 % |

- Six goals, five needed, `scgrow` is the `must` (12 months at 4x the household unit in sales, or the open way: 1.5x with no loan, no investor and no claim). Others: `sclegal`, `reserve`, `sources`, `build`, `scpaid`.
- Levels 1-3 cost 0.4 / 0.65 / 1.1 of the unit x multiple; debt = 70 % of cost, 36 months, prime + 3.5 %, covenant check every 3 months (cover 1.1x, 2 months of cash), two misses in a row raise the rate or call the loan (hash of seed and month). Equity: 50 % cap, valuation band by hash, liquidation preference 1x shown as a liability, so a raise is net-worth neutral.
- Exploit probes (tests): raise then buy-back loops only lose the 3 % fee and premium; reload cannot re-roll a covenant or a claim; the distributor margin is lost control for the same sales.
- Known misses: steady poor 35 % (target 40); careful middle just inside 70; the poor/middle gap stays about 30 points.

## Chapter 16 — commercial property (Canada)  [ch16]
`node tools/lifesim-chapters.mjs --ch16=on --seeds=100 --months=216 --styles=cautious,greedy,steady` (chapters 5–15 stand in; 16 opens at the end of 4). Share that met five of six goals, lives that reached it:
| style | rich | middle | poor | target |
|---|---|---|---|---|
| cautious | 59 % (n=448) | 43 % (n=369) | 16 % (n=331) | middle inside; poor under 40 |
| steady | 45 % | 27 % | 6 % | — |
| greedy | 25 % (n=287) | 9 % (n=210) | 3 % (n=143) | 15 % pooled, under 25 |
- `ECON.v6.cm`: CAD path from the seed (50 % of the euro's noise, 1.3 % spread); listings strip / anchor / unit at 10–21 months of the life's own unit; commercial mortgage prime + 2.2 %, own share 40 / 55 %, 15 years, 1 % prepayment; purchase tax 5 %, lawyer 1 %.
- Value = max(40 % of price, net rent / cap rate); cap = base + 0.5 x (prime - 6 %), 5.5-11.5 %. A revaluation is never posted; net worth counts 95 % of it after sale costs, minus mortgage and deposits.
- Tenant that goes out of business, late month and renewal are hashes of seed, lease and month (a reload cannot re-roll); void 2-5 months at 35 % of rent in costs; deposit kept on default.
- Six goals, five needed, `cmspread` is the `must` (12 months with two tenants, none over 55 %, all indexed; or an anchor tenant on time 12 months). 20-30 % of cautious lives miss it, 6-8 % of greedy win only via the anchor way.
- Known misses: poor lives rarely have cash for the 40 % own share plus tax (bought 60-80 %), `build` / `grow` are the goals most often missing; greedy middle/poor under target. Next knobs: own share 40 -> 35 %, tax 5 -> 4 %, reserve months.

## Chapter 17 "שוק תנודתי" balance (`ECON.v6.vo`; 200 seeds, 216 months, story on, `--ch17=on`)

| style | rich | middle | poor |
|---|---|---|---|
| cautious | 83 % | 70 % | 56 % |
| steady | 76 % | 62 % | 43 % |
| random | 82 % | 68 % | 54 % |
| greedy | 62 % | 33 % | 18 % |

- Six goals, five needed, `voreal` is the `must`: 12 months in a row of a positive REAL profit (nominal minus what inflation took from idle money, plus the net deposit interest) and 5 months of household outgo sent home in the last 12 (`repBp`), or the open way: the same months with at most 0.8 months of plain cash idle and 1.8 months of costs saved in the branch. Others: `voprice` (7 % band, 6 months), `vohold`, `reserve`, `sources`, `build`.
- Path: a hashed BRL path from the seed (inflation 0.6 / 1 / 1.5 / 2.3 % a month, depreciation follows the gap with noise and rare jumps); transfers cost 1.5 % spread + 2 % fee + 3.8 % tax, a monthly cap of 0.4 of the unit, hashed tight and freeze episodes announced a month ahead; an arrangement counts local money at a 30 % haircut.
- Exploit probes (tests): convert and reconvert, deposit and early-withdraw, and repeated repricing only lose fees and tax; a reload cannot re-roll a freeze; a repricing waits 2 months. The spender style never reaches chapter 17. Known misses: greedy poor 18 % (target 25 for the style overall: 43 %); cautious middle 69.8 % is just inside 70.

## Chapter 18 "איכות" balance (`ECON.v6.ql`; 200 seeds, 216 months, story on, `--ch18=on`, tracks career+mixed)

| style (career / mixed) | rich | middle | poor |
|---|---|---|---|
| cautious | 83 / 98 % | 65 / 82 % | 53 / 69 % |
| steady | 80 / 99 % | 64 / 89 % | 49 / 70 % |
| random | 55 / 92 % | 53 / 69 % | 49 / 47 % |
| greedy | 40 / 25 % | 34 / 4 % | 23 / 2 % |

- Six goals, five needed, `qrep` is the `must`: reputation at 80 % of the scale for 12 months in a row under a running long-term contract; or (no contract) 12 months with six-month returns under 3 % of sales and a positive operating result. Others: `qmargin` (12 %, 6 months), `qwarr` (4 %, 6 months), `reserve`, `sources`, `build`.
- Model: long-term price +13.5 %, defects ~1.9 % (incident 2 %/month) against spot ~7.6 % (bad batch 11 %/month, late delivery 7 %); commitment 88 % of volume (a month below pays 60 % of the shortfall); guarantee 2 months in yen (haircut 30 % for an arrangement); reputation +120 a month at ≤3 % defects, −0.8 per 1 % above, cap ±260; price ±11 %, demand ±22 %; quality check 0.9 + 0.35 unit, 6 months lag, −55 % defects.
- Exploit probes (tests): leave and re-sign, toggling the check, and reloading only cost fees or change nothing; defects are hashes of (seed, month). Known misses: greedy mixed (misses `reserve` and the must) and greedy poor 2–23 % (target 25); mixed-track lives are easy (they open the chapter early).

## Chapter 19 "מרכז" balance (`ECON.v6.hd`; 200 seeds, 216 months, story on, `--ch19=on`, chapters 5-18 as stand-ins)
- Goals: 6, need 4 (`needBp` 6600); must = `hdlesson` (12 months, every entity at its כרית ביטחון, idle cash up to 250 % of group cost, or the lean way: no cover, profit > 0, 2+ entities).
- Thresholds: margin 12 % for 6 months, home dividends 4 units, `hdpaid` once. `idleBp` 25000, `marginBp` 1200, `homeUnits` 4.
- Completion % (middle / poor), per track career, career+, assets, business, mixed:
- steady   42/16, 58/28, 65/43, 58/40, 73/32
- cautious 68/37, 86/70, 76/60, 84/71, 80/59
- greedy   89/83, 16/16, 29/32, 43/26, 36/30 (rich 61-92)
- random   26/27, 33/28, 38/24, 33/24, 39/33 (a passive life never finishes: nothing opens without a setup).
- Known gaps: careful middle is above 70 on career+, business, mixed (cautious acts every month); steady poor is below 40 on career, career+ and mixed; greedy middle is below 25 on career+.
- Levers if tuned later: `needBp`, `idleBp`, `marginBp`, `homeUnits`, and the `hdStep` policy in `tools/lifesim-chapters.mjs`.
- Freeze and trapped cash are proven in the tests (section F/G of `lifesim_ch19.test.mjs`); the sim policies rarely meet them (freezes 0).

## Chapter 20 "צוות רחוק" balance (`ECON.v6.rm`; 200 seeds, 216 months, story on, `--ch20=on`, tracks career+mixed)

Seam: chapter 20 opens at the end of chapter 4 (5-19 stand-ins). Run: `node tools/lifesim-chapters.mjs --ch20=on --seeds=200 --months=216 --tracks=career,mixed`. All six goals done, % of lives that reached the chapter (lives in brackets):

| style | career rich / middle / poor | mixed rich / middle / poor |
|---|---|---|
| cautious (agency, playbook level 2 early, narrow window) | 86.5 (156) / 69.2 (133) / 60.0 (70) | 97.0 / 82.4 / 59.4 |
| steady (agency, wide window, playbook later) | 81.2 (154) / 65.9 (132) / 44.4 (63) | 94.3 / 88.7 / 42.1 |
| greedy (direct, 4 people, rarely writes) | 46.6 / 52.6 / 31.8 | 36.6 / 3.6 / 1.2 |
| random | 8.2 / 9.7 / 5.4 | 29.2 / 10.8 / 9.1 |
| spender | never reaches the chapter | |

- Targets: careful and steady poor >= 40 % (met: 42-60), careful career middle <= 70 % (met: 69.2; the mixed track is richer and sits at 82-89), greedy over all backgrounds 31 % (>= 25; mixed poor 1.2 % is under, noted), random under 30 %, a passive life cannot finish (needBp).
- Lever notes: `work.priceBp` 640, lesson = 12 months, 22 units, at most 1 block (or the open way: 20 units, 60 % of months); the playbook cuts errors 3500/5500 bp and one block; a wide window costs one block until the playbook is at level 2; a missing block adds 2500 bp to the failure chance.
- Known gap: lives that carry a job and children have no free block for a team, so the lesson is slow for them (by design: time is the resource).

## Chapter 21 "מחזור" balance (`ECON.v6.cy`; 40 seeds, 216 months, story on, `--ch21=on`, chapters 5-20 as stand-ins; middle / poor)
- Goals: 6, need 4 (`needBp` 6600); must = `cylesson` (one whole down-phase, demand index under 90 % for 8+ months then back over 96 %, with the line running 12+ months before it: reserve at its rule (6 months of normal-month costs) all through and no unpaid bill; or the variable way: rent by use + contractors, no loss month, no unpaid bill).
- Others: `cyfund` 9 months at the rule, `cyyear` 5 units in 12 months, `cypaid` 1 unit, `reserve`, `sources`.
- Model: demand = hashed turning points (halves 11-20 months, peaks +22-36 %, troughs -28-42 %) + noise; fixed costs 30 % of a normal month per capacity (lease 9, staff 21), by use 41 %; a step costs 32 % of the unit, sells back 50 %; fund locked 6 months, +0.25 %/month, spread 1 % each way; forward 70 % of a month at -8 %.
- Completion % (middle / poor): steady career 69/33, career+ 82/72, assets 75/82, business 75/65, mixed 93/93; cautious 67/30, 82/79, 79/80, 83/71, 73/62; greedy (variable way) 84/57, 0/0, 25/0, 10/0, 19/8; random 0-5.
- Known gaps: careful middle is above 70 on career+, assets, business, mixed; careful/steady poor career is 30-33 (under 40); greedy is under 25 on career+, assets poor, business, mixed. Levers: `needBp`, `yearUnits`, `minM`/`warmM`, and the `cyStep` policy in `tools/lifesim-chapters.mjs`.
- Exploit probes (tests J): capacity buy/sell and deposit/withdraw loops lose; the path is a hash of (seed, month of opening), the screen carries only lived months.

## Pacing (rules 6; `data/pacing-before.json`, `data/pacing-after.json`, `tools/lifesim-pacing.mjs`)
- Measured with the chapters bot: 100 seeds × (careful, random, greedy) × 5 tracks, middle background, 480 months, story on. A board turn is counted from the clock (the bots never roll); a turn is quiet when it crosses no pay day, bills day or item and lands on no square that asks for a decision.
- Before: careful lives finished chapter 9 at month 300 and chapter 16 at 448 (median of the lives that got there; 56 % / 18 % got there), 2,688 turns to chapter 16, 22–47 % of the turns quiet (47 % in chapters 1–3).
- Turn length by chapter (`CAL.turnDaysFor`): 5 days in chapters 1–3, 10 in 4–9, 15 in 10–15, 30 from 16. The day clock meets every pay day and bills day exactly once in any jump (50 seeds × 300 months, tests/lifesim_pacing.test.mjs), so no money moves because of it; the small flows of a plain square (errand, refund) grow with the turn so a month of squares moves the same money.
- Quiet-stretch skip, "לדלג עד ההחלטה הבאה": offered when the next event is at least two whole turns away, nothing waits (no story card, not the scheduled first turns); it plays the ordinary turns (same draws, same ledger) and stops before an event or after a turn that asks for something. Skip = hand-played turns, state for state; there is no state "inside" a skip. In practice it matters in chapters 1–3 (5-day turns); from 10-day turns on the clock leaves less than two quiet turns.
- Pure waits shortened for rules 6 only (`r6` on a goal, `goalsFor`): clean months ch8 24→12, ch10 42→15, ch11 30→12, ch12 36→12, ch13 30→12; growth baselines ch3 100 %→10 % (and 16→6 months), ch4 100→30 %, ch7 10→3 %, ch8 75→30 %, ch10 55→25 %, ch14 25→10 %, ch5/ch6 12→6 months, ch2 6→4; cushions ch5 12→8, ch6 10→6; ch10 chain 24→18. The first offer of chapters 4–7 (partner, stall, hires, branch, viewing) is drawn with a weight like the later chapters' (40).
- After (careful, all tracks): chapter 9 at month 210, chapter 16 at 336 (target 180 / 300: not reached; a 20-seed run of the same bot reached 196 / 302), 1,035 turns (897 actions with the skip) to chapter 16, quiet turns ≤ 23 % in every chapter with the skip (18 % in ch1–3; by hand 47 % in ch1–3, 18–23 % in ch4–9, 0 from 15 days). Random 342 / 430, greedy 353 / 439.
- Completion (share of the lives that opened a chapter that finished it, 480 months): ch4 72.7→70.6, ch5 87.7→89.2, ch6 86.0→89.3, ch7 85.4→87.6, ch8 95.4→98.1, ch9 80.8→85.3 (all within ±5). ch10 77.7→93.0, ch11 +11, ch12 +12, ch14 +15, ch16 +27 moved only because chapters now open early enough to finish inside 480 months; among lives that opened them by month 420 the change is ≤ +4.6 (ch13 −13 is a different mix of lives: 411 reach it now against 177).
- What still sets the pace: lessons that wait for money or for a draw (chapter 4 partner, chapter 5 payroll, chapter 6 branch) have a long tail (p90 100+ months) in the bot's hands; not shortened.
- The hero: from age 45 a little grey in the hair (`greyOf`, at most 0.65), done in the material of the one baked mesh (dark pixels at the top of the head), no asset; posture not done.

## Chapter 22 "להחזיר" balance (`ECON.v6.lg`; 200 seeds, 216 months, story on, `--ch22=on`, track balanced, 5 styles)

Seam: chapter 22 opens at the end of chapter 4 (5-21 stand-ins). Run: `node tools/lifesim-chapters.mjs --ch22=on --seeds=200 --months=216 --tracks=balanced`. Chapter finished (the life summary reached), % of lives that reached the chapter (lives in brackets):

| style | rich | middle | poor |
|---|---|---|---|
| cautious (plan, mentoring, deposit to 9 months, grants) | 78.4 (88) | 69.9 (83) | 48.8 (41) |
| steady | 64.4 | 58.3 | 38.9 (36) |
| greedy (sells the shop, mentors early) | 80.6 | 63.6 | 28.2 (78) |
| random | 32.8 | 26.6 | 21.8 |
| spender | never reaches the chapter | | |

- Targets: careful middle <= 70 (69.9), careful poor >= 40 (48.8), greedy >= 25 (28.2 poor), a passive life cannot finish (5 of 6, `needBp` 8000). Steady poor 38.9 is just under 40 (time left in the seam, noted).
- Goals: must `lgdone` (a continuity plan, and the shop decision if one ran long enough, plus a fund covering 12 months ahead for 12 months in a row, or the same plan with 12 months of mentoring); mentoring 18 months, fund deposits 4 months of outgo, grants paid in 18 months, a cushion of 11 months, two income sources. The growth goal of the other chapters is not used: giving is not held against the player.
- Levers: tax credit 35 % of the deposit, ceiling 10 months of outgo a year, credit never above the gift; succession pays 85 % at once (sale), 100 % over 24 months (hand on), 95 % over 12 months with a block each month (transition); value = the larger of liquidation and 2.2 x the last 12 months' profit; mentoring costs 1.2 % of a month and one time block (it takes the people block first).
- Known gap: lives with a job and a child have no free block for mentoring unless they drop people-time (by design: time is the resource).

## The capital test and the chapter's window (rules 6, balance pass 2; `cap6` of `content/chapters/index.js`, `sim/chapters.js`)

Why: by chapter 8 a careful life holds hundreds of thousands to millions, and every goal of chapters 4–22 is measured in the household's own months, so wealth made the later chapters trivial (careful 83–100 %, rich 94–100 % in almost every chapter, balance pass 1). Raising goal numbers did not help (a cautious life keeps whatever a goals screen asks for), and requiring all six goals made the greedy life stall at chapter 8. What wealth can not do by itself is (a) grow by a share of itself and (b) be put to work — so the fix measures exactly that, and gives every chapter a time.

1. **The capital test** — one more must per chapter 4–22, outside the six counted goals (`needBp` keeps its meaning, the goals screen shows it as a seventh row "ההון עובד"). It holds while EITHER the conservative net worth grew by `bp` of the net worth the chapter opened with (never less than three months of the household's own cost; family money received during the chapter does not count — the growth goal's own rules) OR the money in the account above twelve months of ordinary outgo is at most `idle` of the net worth. Money in a property, a business, the fund, a deposit or a debt paid early is not idle; the screen names no product (G10). Wealth makes the growth route harder (a share of a big number, which salary savings do not move) and an idle pile fails the allocation route; a small household passes the allocation route without trying, because it has no idle money — which is why the poor background and the greedy (invested, leveraged) style stay winnable.
2. **The window** — a chapter not completed `w` months after it opened closes as **missed** (`goals[n].missed`, an optional field: no schema change; `problems()` checks it): the life moves on to the next chapter, the history records why ("chapter-missed": counted goals short, the must goal, the capital test), the chapter list shows "נסגר בלי שהושלם", and the missed chapter keeps its goals screen. The window is about the 90th percentile of the time careful and greedy lives need for the chapter's own goals. **Grace:** once the chapter's own goals hold (`goals[n].ready`, optional, checked by `problems()`), the capital test has `CAP_GRACE` = 6 more months; then the chapter closes either way ("יעדי הפרק הושגו, אבל מבחן ההון לא התקיים…" — what was reached stays). So a missed test costs a life at most six months, and a life that can not reach a chapter's goals no longer stalls in it forever: more lives reach the late chapters than before the pass. Chapter 22 has neither (the age cap ends the life).

| ch | w | bp | idle | | ch | w | bp | idle |
|---|---|---|---|---|---|---|---|---|
| 4 | 48 | 100 % | 5 % | | 14 | 24 | 40 % | 50 % |
| 5 | 96 | 40 % | 35 % | | 15 | 36 | 20 % | 45 % |
| 6 | 60 | 30 % | 15 % | | 16 | 60 | 100 % | 50 % |
| 7 | 72 | 100 % | 10 % | | 17 | 72 | 100 % | 65 % |
| 8 | 36 | 60 % | 20 % | | 18 | 60 | 60 % | 70 % |
| 9 | 30 | 60 % | 20 % | | 19 | 54 | 60 % | 75 % |
| 10 | 48 | 100 % | 40 % | | 20 | 48 | 30 % | 70 % |
| 11 | 24 | 30 % | 35 % | | 21 | 60 | 60 % | 75 % |
| 12 | 30 | 40 % | 50 % | | 22 | — | 40 % | 50 % |
| 13 | 24 | 40 % | 55 % | | | | | |

The idle share rises with the chapter because every style's cash share rises over a life (at chapter 19 even the greedy life keeps ~60 % of its net worth in the account); where a growth share of 100 % stands, the growth route is in practice closed inside the six months of grace and the allocation route decides. Measured with tools/lifesim-chapters.mjs `life()`, real order, story on, 5 tracks × 30 seeds, 720 months, cautious by background and greedy pooled; the before/after table is in the balance-pass record (audit, balance-pass.md).
