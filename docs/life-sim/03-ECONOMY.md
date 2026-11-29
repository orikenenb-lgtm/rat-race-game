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
