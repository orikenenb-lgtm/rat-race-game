# w25 · מגדל העולם (the finale)

- Rule adapter: `apex` (`js/worlds/adapters/apex.js`, `uses: ['holding', 'market', 'portfolio', 'credit', 'multinational']`)
- Tier 12 (meta.js; V-tier computes 12 from the unlock). Unlock: ★ in one of w12 / w21 / w22 **and** ★ in one of w23 / w24 (the lobby's
  linear order: after w24). Opens ∞ הכלכלה הפתוחה (CATALOG-25 §5 "As built", `js/worlds/open-economy.js`).
- minRules 7. Difficulty 5/5. All numbers are TUNE.
- Spec: CATALOG-25 §1.4 (w25 card), §2.2, §6.3 (`W25-pledge`, `W25-control`, ablations `guaranteeAll`, `ringFenceAll`).
- **Status: registered 2026-11-27** (`LAZY_IDS`, `all.js`, meta tier 12, the SQL draft row — never applied —, core re-pinned + pack w25).
  Gates round 3 (below) met every required gate; the draft's history is kept under "Draft history".

## Story
> קבוצה גלובלית רשומה בבורסה, עם בנק, חברת ביטוח, מפעלים ופרויקטים. המניה שלך היא גם הבטוחה שלך, וגם המראה של כל טעות.

## As built (rules 7)

### Files
| file | role | size |
|---|---|---|
| `js/worlds/adapters/apex.js` | rule adapter `apex` (tile `W` חברה למכירה); all state in `st.world.apex` | 215 lines (V-adapter ≤ 350) |
| `js/worlds/w25.js` | world data, characters, decks, `lessonDefs` | 130 lines |
| `tools/policies/apex.mjs` | sim plug-in + `W25-pledge`, `W25-control` | 73 lines |
| `tests/w25.test.mjs` | 15 tests | — |

`tools/sim.mjs`: `apex` in the plug-in list; `modForced` = margin calls; `modStat` = 1 (control < 50.1 % at the end) + 2 (a pledge spiral).
`tools/validate-worlds.mjs`: **A-fict** (the 7 division names vs `tools/data/real-names.txt`).

### The model
- **Divisions** (`holding` light; each a callback to its home world): מלונות מפרץ הזהב (w5) · מפעלי רכס הפלדה (w6) · רשת שוק האלון (w7) ·
  שדות רוח המדבר (w9) · בנק הגבעה הירוקה (w14) · ביטוח חוף הצדפים (w18) · אפליקציית גל־נט (w15). EBITDA ₪6–24M a month, growth 0.4–1.2 %/month,
  vol 2–8 %, sector multiples 7–16, division debt ₪0–1.5B (₪3.78B in all). Half of each EBITDA goes up to HQ, less its debt service.
- **The price** (`market.issuer`): (Σ EBITDA × 12 × multiple × the regime (bull 1.1 / normal 1 / bear 0.88) × the fx half − division debt
  − HQ bonds + HQ cash) × board confidence ÷ shares (1B at the start, ≈ ₪8.3).
- **Stake** = your shares × the price **− your pledge loan** (a pledge cannot inflate the goal). **Control** = (your shares + a pact partner's) ÷ shares.
- **The goal's stake (`stakeFair`, round 3)** = your shares at the price of a NORMAL market (the regime's multiple left out; confidence, debt and
  HQ cash count) − the pledge loan. A bull market does not make the goal and a bear market does not erase it; the bank's margin call, the
  net worth and the tower still read the market price. The panel's stake gauge shows `stakeFair` (`market` = the market stake beside it).
- **The pledge overhang (round 3):** board confidence drifts (5 %/month) to 1 − ½ × your pledge loan ÷ your stake — the market prices a
  controlling holder who may be forced to sell. Pledging to the limit (loan = 20 % of the stake) costs ≈ 10 % of the price for everyone.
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
- **Goal:** `all`, hold 3: `modValue stakeFair` ≥ ₪10B **and** `modValue control` ≥ 0.501 **and** `noDefault` (default) 24 **and**
  `liquidity` 12 months (HQ cash ÷ the monthly service of HQ bonds and guaranteed division debt). maxMonths 84.

### The guide (panel `suggested`)
Capex into the division with the best value per shekel while HQ keeps 13 months of cover; HQ bonds while leverage < 3.2 and HQ is short of
two capex steps (not in a bear market); repay when cover < 12; guarantee divisions whose dividend < 1.5 × their debt service, fence the
others; a dividend every 6 months when HQ has 24 months + a capex step; buy your own shares with personal cash while control < 53 % — and,
with a pact partner, until you own 51.5 % yourself (a partner's votes are borrowed); repay the pledge once that is safe (never in the same
breath as a pledge); pledge a little (loan ≤ 12.5 % of the pledgeable half) only to buy control, not in a bear market; sell the weakest
division when cover < 6.

### Gates (N = 36 per character, rules 7, `tools/sim.mjs --world-gates 36 w25`; round 3, engine core 44d9340f…)
| policy | in time | won | median months | bankrupt |
|---|---|---|---|---|
| guideTapper | 91% | 99% | 51 | 0% |
| blindTapper | 0% | 0% | — | 0% |
| naive | 0% | 0% | — | 3% |
| smart | 93% | 100% | 53 | 0% |
| saver | 0% | 0% | — | 0% |
| founder | 0% | 0% | — | 0% |
| diversified | 94% | 100% | 53 | 0% |
| gambler | 2% | 2% | 38 | 0% |
| f:frugal | 93% | 100% | 53 | 0% |
| f:none | 93% | 100% | 53 | 0% |
| maxDebt | 93% | 100% | 53 | 0% |
| pledgeMax | 81% | 97% | 61 | 0% |
| issueAlways | 0% | 0% | — | 0% |
| guaranteeAll | 75% | 96% | 65 | 0% |
| ringFenceAll | 89% | 100% | 57 | 0% |

| gate | status | numbers |
|---|---|---|
| G-guide | met | 91% · worst 72% · founderChair 100% heirTwins 100% outsiderCeo 72% |
| G-blind | met | 0% |
| G-smart | met | smart 93% med 53 · naive 0% med — |
| G-reach | met | founderChair 100% · heirTwins 100% · outsiderCeo 78% |
| G-loss | met | naive 100% (bankrupt 3%) · maxDebt 7% · smart loses 7% |
| G-dom | **NOT met** (open, reported) | cells 3: diversified 100% · ablations guaranteeAll 75% (Δ 18 pp) · ringFenceAll 89% (Δ 4 pp) |
| G-frugal | met | f:frugal 93% vs smart 93% · f:none 93% |
| G-durable | met | 199/215 = 93% |
| G-time | met | median 71 rolls (p10 45, p90 112) · median won months smart 53 guide 51 |
| W25-pledge | met | pledgeMax spirals 44% · margin calls in 73% · in time 81% |
| W25-control | met | issueAlways lost control 100% · in time 0% |

**Round 3 (2026-11-27) — what changed and why (no gate definition touched):**
1. **The goal's stake at a normal market's price (`stakeFair`).** The draft's winners were measured at the market price, so a win in a bull
   market (k 1.1) was undone by the next bear (k 0.88 on a leveraged equity: −20 to −37 % in a month) — G-durable 81 %. The goal now reads
   the value the player built (EBITDA, debt, cash, confidence), not the mood of the market; the margin call still reads the market price,
   which is the lesson: *the bank does not wait for a normal market*. Durable 81 → 93 %.
2. **The pledge overhang.** Pledging to the limit won more often than the guide (90 % vs 83 %): leverage on a group growing ~20 %/year
   paid on average, even with spirals in 43 % of games. The market now prices the pledged stake (confidence → 1 − ½ × loan ÷ stake), so
   pledgeMax pays for its overhang every month: 81 % vs the guide's 91 %, spirals still 44 % (W25-pledge holds).
3. **The guide's control plan.** With a pact partner the guide bought only while control (incl. the partner) < 53 %, and its pledge /
   repay suggestions alternated in one breath (pledge, repay, pledge … — the buy never came). It now buys its own 51.5 % while it leans on
   a pact and repays the pledge only once that is safe. outsiderCeo 50 → 72 % (guide), 78 % (smart).
4. **naive = the leveraged buyer without capex** (the doc's own suggestion): like every other world's naive (`noTouch` in chain, energy,
   projects …) it no longer runs the panel's plan; it pledges to the limit, buys shares with the loan, acquires in new shares and places
   shares every 6 months. The draft's naive was the guide's full plan + leverage, i.e. a second pledgeMax, whose 3 lucky early wins
   (one seed, month 32–38) decided G-smart. gambler (the archetype) keeps the plan + leverage (2 % in time).

Open: G-dom (diversified = the guide's plan is the best archetype in all 3 cells; ringFenceAll only −4 pp: fencing every division is
nearly as good as the guide's mixed choice). outsiderCeo remains the hardest character (72 %).

### Draft history (attempt 2, before round 3)
- smart 83 % med 53 · naive 3 % med 33 (G-smart NOT met) · G-durable 81 % · pledgeMax 90 % · guide worst outsiderCeo 50 %.
- First calibration: naive (pledge to the limit + acquisitions in shares) 4 % in time, median 35. Attempt 1: pledge loans 8 → 10 %, naive
  also places shares while HQ cover < 24 months → 3 %, median 35. Attempt 2: naive places shares every 6 months → 3 %, median 33.

### UI contract
- Tile `W`: type `groupOffer`, name חברה למכירה, icon `crown`; `ev.data` = {cost, ebitda, multiple, newShares, controlAfter}; options `cash` / `shares` / `pass`.
- Panel `apex` (title המגדל): gauges `stake` (₪ vs 10B — **the goal's `stakeFair`**, label "שווי האחזקה שלך (במחיר של שוק רגיל)", plus
  `market` = the market stake to show beside it), `control` (vs 0.501), `ltv` (cmp le, vs 0.5), `liq` (months vs 12).
  Rows = divisions {id, n, k, home, ebitda, debt, gtd, gone, def}. Actions: `capex` `<i>` · `fence` `<i>` · `sell` `<i>` · `bond` · `repayBond` ·
  `rights` `take|skip` · `place` · `pledge` · `unpledge` · `buy` · `dividend`.
- Indicators `apex`: price, shares, own, stakeValue (market), stakeFair (the goal's), stakeTarget, control, controlTarget, pactOn, pact, hq, hqDebt, liqMonths, leverage,
  rating, pledgeLoan, ltv, call, conf, regime, regimeLabel, fx, clean, cleanTarget, defaults, calls, spirals, issued, sold, runs, last.
- `cityModels`: the stake asset gets `floors` (lit floors = price × 5, 1–60) and `divisions` [{i, k, home, gone, gtd}]; model `tower_crown`; decor `summit` (the UI's WORLD_STYLE w25 decor; `tower` is w12's).
- Market `ev.data.apex` = {mk, division}: storm, short, downgrade, antitrust, activist, boom. Mentor keys: regime, call, default, run, pactExit, discord, offerAsk.
- Lessons: `pledge_loop` (משכון מניות), `control_cost` (המחיר של שליטה).
- The goal part `modValue stakeFair` is in ₪ (hudgoal shows it as money). Lessons-meta for `pledge_loop` / `control_cost` are the UI lane's
  (t4_meta T-M2 until then).
