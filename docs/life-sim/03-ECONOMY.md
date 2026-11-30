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
