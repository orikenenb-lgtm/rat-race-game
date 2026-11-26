# w25 · מגדל העולם (the finale) — UNREGISTERED DRAFT

- Rule adapter: `apex` (`js/worlds/adapters/apex.js`, `uses: ['holding', 'market', 'portfolio', 'credit', 'multinational']`)
- Tier 12 (planned). Unlock (planned): ★ in one of w12 / w21 / w22 **and** ★ in one of w23 / w24. Opens ∞ הכלכלה הפתוחה.
- minRules 7. Difficulty 5/5. All numbers are TUNE.
- Spec: CATALOG-25 §1.4 (w25 card), §2.2, §6.3 (`W25-pledge`, `W25-control`, ablations `guaranteeAll`, `ringFenceAll`).
- **Status: draft, not registered** (not in `LAZY_IDS` / `all.js` / meta / the SQL draft / the verifier pin). G-smart stayed open after the
  first calibration and two attempts (see Gates). `tests/w25.test.mjs` registers the world itself and skips the registry and pin tests.

## Story
> קבוצה גלובלית רשומה בבורסה, עם בנק, חברת ביטוח, מפעלים ופרויקטים. המניה שלך היא גם הבטוחה שלך, וגם המראה של כל טעות.

## As built (rules 7)

### Files
| file | role | size |
|---|---|---|
| `js/worlds/adapters/apex.js` | rule adapter `apex` (tile `W` חברה למכירה); all state in `st.world.apex` | 210 lines (V-adapter ≤ 350) |
| `js/worlds/w25.js` | world data, characters, decks, `lessonDefs` | 130 lines |
| `tools/policies/apex.mjs` | sim plug-in + `W25-pledge`, `W25-control` | 73 lines |
| `tests/w25.test.mjs` | 12 tests (2 skipped while a draft) | — |

`tools/sim.mjs`: `apex` in the plug-in list; `modForced` = margin calls; `modStat` = 1 (control < 50.1 % at the end) + 2 (a pledge spiral).
`tools/validate-worlds.mjs`: **A-fict** (the 7 division names vs `tools/data/real-names.txt`).

### The model
- **Divisions** (`holding` light; each a callback to its home world): מלונות מפרץ הזהב (w5) · מפעלי רכס הפלדה (w6) · רשת שוק האלון (w7) ·
  שדות רוח המדבר (w9) · בנק הגבעה הירוקה (w14) · ביטוח חוף הצדפים (w18) · אפליקציית גל־נט (w15). EBITDA ₪6–24M a month, growth 0.4–1.2 %/month,
  vol 2–8 %, sector multiples 7–16, division debt ₪0–1.5B (₪3.78B in all). Half of each EBITDA goes up to HQ, less its debt service.
- **The price** (`market.issuer`): (Σ EBITDA × 12 × multiple × the regime (bull 1.1 / normal 1 / bear 0.88) × the fx half − division debt
  − HQ bonds + HQ cash) × board confidence ÷ shares (1B at the start, ≈ ₪8.3).
- **Stake** = your shares × the price **− your pledge loan** (a pledge cannot inflate the goal). **Control** = (your shares + a pact partner's) ÷ shares.
- **`portfolio.pledge`:** up to half your shares pledged; a personal loan up to 40 % of their value at 10 %; above 50 % a margin call sells
  your shares at the price × (1 − 1.5 × the share sold), and confidence drops by twice that — the reflexive loop (3+ sales in one payday =
  a spiral). **A margin call is a `default` event** (it resets the 24-payday clock). Lesson `pledge_loop`.
- **`credit`:** a guaranteed division borrows at 5 % and HQ carries its loss; a fenced one at 7 % and defaults alone when its EBITDA × 0.9 <
  its debt service (a `default` event). HQ cash < 0 → the weakest guaranteed division is seized (contagion). The bank division's depositors
  run (EBITDA −10 %/payday; a default after 3 paydays) while the group's rating (net debt ÷ EBITDA: A < 2 < BBB < 3.5 < BB < 5 < B) is BB or B.
- **Funding:** capex ₪300M (+1.8–2.2 %/month of it as EBITDA after 6 months, less in a division already twice its size), HQ bonds ₪500M
  at 5.5 % (while leverage ≤ 5), a rights issue (10 % at 85 %; take your part with personal cash or be diluted), a placement (5 % at 95 %:
  dilution, lesson `control_cost`), dividends (20 % of HQ cash, up to ₪200M; your part to you), buying your own shares (₪200M with a price
  impact), selling a division (90 % of its equity value to HQ).
- **Characters:** founderChair 60 % (a fifth already pledged), heirTwins 55 % (a sealed discord: one may sell 8 % around month 24–39),
  outsiderCeo 25 % + a 20 % pact (a sealed exit: half the games, month 18–66) and ₪1.5B of personal cash.
- **Fixed draws:** init 4, payday 10, W 3. **W:** a company for sale (pay from HQ cash, or in new shares; a sealed quality 0.7–1.3).
- **Goal:** `all`, hold 3: `modValue stakeValue` ≥ ₪10B **and** `modValue control` ≥ 0.501 **and** `noDefault` (default) 24 **and**
  `liquidity` 12 months (HQ cash ÷ the monthly service of HQ bonds and guaranteed division debt). maxMonths 84.

### The guide (panel `suggested`)
Capex into the division with the best value per shekel while HQ keeps 13 months of cover; HQ bonds while leverage < 3.2 and HQ is short of
two capex steps (not in a bear market); repay when cover < 12; guarantee divisions whose dividend < 1.5 × their debt service, fence the
others; a dividend every 6 months when HQ has 24 months + a capex step; buy your own shares with personal cash (always below 53 % control);
repay the pledge; pledge a little only to defend control (< 50.5 %); sell the weakest division when cover < 6.

### Gates (N = 36 per character, rules 7, `tools/sim.mjs` world gates; attempt 2)
| policy | in time | won | median months | bankrupt |
|---|---|---|---|---|
| guideTapper | 83% | 94% | 53 | 0% |
| blindTapper | 0% | 0% | — | 0% |
| naive | 3% | 3% | 33 | 0% |
| smart | 83% | 94% | 53 | 0% |
| saver | 0% | 0% | — | 0% |
| founder | 0% | 0% | — | 0% |
| diversified | 83% | 95% | 54 | 0% |
| gambler | 3% | 3% | 33 | 0% |
| f:frugal | 83% | 94% | 53 | 0% |
| f:none | 83% | 94% | 53 | 0% |
| maxDebt | 83% | 94% | 53 | 0% |
| pledgeMax | 90% | 98% | 54 | 0% |
| issueAlways | 0% | 0% | — | 0% |
| guaranteeAll | 72% | 91% | 60 | 0% |
| ringFenceAll | 81% | 95% | 60 | 0% |

| gate | status | numbers |
|---|---|---|
| G-guide | met | 83% · worst 50% · founderChair 100% heirTwins 100% outsiderCeo 50% |
| G-blind | met | 0% |
| G-smart | **NOT met** | smart 83% med 53 · naive 3% med 33 |
| G-reach | met | founderChair 100% · heirTwins 100% · outsiderCeo 50% |
| G-loss | met | naive 97% (bankrupt 0%) · maxDebt 17% (bankrupt 0%) · smart loses 17% |
| G-dom | **NOT met** | cells 3: saver 0% founder 0% diversified 100% gambler 0% · ablations: guaranteeAll 72% (Δ 11 pp) · ringFenceAll 81% (Δ 3 pp) |
| G-frugal | met | f:frugal 83% vs smart 83% · f:none 83% |
| G-durable | **NOT met** | 163/202 = 81% |
| G-time | met | median 75 rolls (p10 45, p90 131) · median won months smart 53 guide 53 |
| W25-pledge | met | pledgeMax spirals 43% · margin calls in 69% · in time 90% |
| W25-control | met | issueAlways lost control 100% · in time 0% |

**Why it is a draft.** Required: G-guide, G-blind, G-loss, G-time met; **G-smart NOT met** — naive's 3 % of wins are early leveraged
runs (median 33 months) while smart's median is 53 (the clause "smart median months < naive" compares winners only).
- First calibration: naive (pledge to the limit + acquisitions in shares) 4 % in time, median 35.
- Attempt 1: pledge loans 8 → 10 %, naive also places shares while HQ cover < 24 months → 3 %, median 35.
- Attempt 2: naive places shares every 6 months → 3 %, median 33. Stopped here (rule: two attempts).
- Also open: G-dom (diversified 100 % of cells; `ringFenceAll` Δ 3 pp), **G-durable 81 %** (the price follows the regime, so a winner can
  drop below ₪10B again), and `pledgeMax` wins more often than the guide (90 % vs 83 %) — leverage on a rising group pays on average, even
  though it spirals in 43 % of games. The outsiderCeo is the weakest character (50 %).
- Next step suggestions (not done): count control and stake on the hold window's minimum; a pledge spiral resets control (forced sale of
  pact shares); naive = the leveraged buyer without capex.

### UI contract (as drafted)
- Tile `W`: type `groupOffer`, name חברה למכירה, icon `crown`; `ev.data` = {cost, ebitda, multiple, newShares, controlAfter}; options `cash` / `shares` / `pass`.
- Panel `apex` (title המגדל): gauges `stake` (₪ vs 10B), `control` (vs 0.501), `ltv` (cmp le, vs 0.5), `liq` (months vs 12).
  Rows = divisions {id, n, k, home, ebitda, debt, gtd, gone, def}. Actions: `capex` `<i>` · `fence` `<i>` · `sell` `<i>` · `bond` · `repayBond` ·
  `rights` `take|skip` · `place` · `pledge` · `unpledge` · `buy` · `dividend`.
- Indicators `apex`: price, shares, own, stakeValue, stakeTarget, control, controlTarget, pactOn, pact, hq, hqDebt, liqMonths, leverage,
  rating, pledgeLoan, ltv, call, conf, regime, regimeLabel, fx, clean, cleanTarget, defaults, calls, spirals, issued, sold, runs, last.
- `cityModels`: the stake asset gets `floors` (lit floors = price × 5, 1–60) and `divisions` [{i, k, home, gone, gtd}]; model `tower_crown`; decor `tower`.
- Market `ev.data.apex` = {mk, division}: storm, short, downgrade, antitrust, activist, boom. Mentor keys: regime, call, default, run, pactExit, discord, offerAsk.
- Lessons: `pledge_loop` (משכון מניות), `control_cost` (המחיר של שליטה).
