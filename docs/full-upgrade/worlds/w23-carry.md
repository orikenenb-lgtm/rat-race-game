# w23 · בית המסחר העולמי

- Rule adapter: `carry` (`js/worlds/adapters/carry.js`, `uses: ['market', 'portfolio', 'credit', 'multinational', 'auction']`)
- Tier 11. Unlock: ★ in one of w20 / w21 **and** ★ in one of w11 / w16.
- minRules 7. Difficulty 5/5. All numbers are TUNE.
- Spec: CATALOG-25 §1.4 (w23 card), §2.2, §6.3 (`W23-carry`, `W23-cash`, ablations `noLC`, `noFxHedge`).
- This file is the **as built** record (engine lane, wave A6).

## Story
> אוניות, מחסנים ועקומת מחירים. מרוויחים על הפער בין היום למחר, עד שהעקומה מתהפכת, הבנק סוגר את הקו או שהלקוח לא משלם.

## As built (rules 7)

### Files
| file | role | size |
|---|---|---|
| `js/worlds/adapters/carry.js` | rule adapter `carry` (tile `W` הצעה בנמל); all state in `st.world.carry` | 214 lines (V-adapter ≤ 350) |
| `js/worlds/w23.js` | world data, characters, decks, `lessonDefs` | 130 lines |
| `tools/policies/carry.mjs` | sim plug-in + `W23-carry`, `W23-cash` | 80 lines |
| `tests/w23.test.mjs` | 14 tests | — |

Changes in `tools/sim.mjs`: `carry` in the plug-in list; `modForced` = forced closes + unpaid buyers (`events`); `modStat` = unpaid buyers.
`tools/validate-worlds.mjs`: a generic `checkFict(tag, names)` and **C-fict** (the 8 buyers vs `tools/data/real-names.txt`), in the CLI.
The pack is w23.js + adapters/carry.js (no data file).

### The catalog's composition, as built
None of `market`, `portfolio`, `credit`, `multinational` or `auction` is imported; their ideas are re-implemented inside the adapter, so
those modules and their packs stay untouched.

- **`market.curve`:** 4 commodities (נפט גולמי · נחושת · חיטה · גז נוזלי), spot index 100 at the start, a cargo = $25M at 100.
  - Supply regime per commodity (monthly contango slope / spot drift): glut +2.4 % / −0.6 %, normal +1.2 % / 0, tight −1.2 % / +1.2 %.
    Glut → normal 8 %/payday; normal → glut 7 %, → tight 10 %; tight → normal 20 %. Turning tight = a +15 % jump.
  - Forward F(t) = spot × (1 + slope × t × (1 − t/30)) for t = 3 / 6 / 12: concave, so the short tenors earn more a month but must be re-opened.
  - Spot vol ± 4–7 %/month, bounds 40–250.
- **The carry (a panel tap):** a lot of up to 4 cargos at spot, sold forward on the exchange. Cash: 20 % haircut + 0.3 % fee; 80 % on the line.
  Storage 0.25 %/month of value; the line at 5 % + the character's spread; the dollar hedge 0.08 %/month.
  Net carry a month = (F/S − 1)/t − storage − 0.8 × rate/12 − fx hedge − fee/t. Glut ≈ +1.2 %, normal ≈ −0.1…+0.3 %, tight < 0.
- **`portfolio` margin:** the exchange hedge is marked every payday; the change is paid / received in cash (variation margin). Held to
  delivery, the position earns the locked spread whatever the spot did. **A price spike drains cash while the cargo sits in the tank.**
- **Forced close (a `margin` event):** at payday, cash < 0 or the line drawn > its limit → the biggest cargos are sold at spot × 0.88 until it
  fits; the bank cuts the multiple × 0.7 (floor 2); lesson `carry_trade`.
- **The line:** last payday's net worth × the character's multiple (5 / 3.5 / 4); a squeeze (market card) cuts it to 60 % for 4 months.
- **`credit.counterparty` (W offtake):** 8 fictional buyers with a public rating (A A B B B C C C) and a sealed PD (A 1–3 %, B 4–9 %,
  C 12–24 %). The buyer pays F × (1 + 2 / 3.5 / 5.5 %); no margin, but at delivery one payday draw decides payment — unpaid: the
  cargo is sold at spot × 0.9 (a `margin` event too, lesson `counterparty`). A **letter of credit** (1.2 % of the contract) makes the bank pay.
  The offtake marks the cargo at spot + the share of the locked spread earned so far.
- **`multinational` fx:** cargos are in dollars; USD/ILS starts 3.6–3.8, drifts −0.2 %/month ± 1.5 % (bounds 2.8–4.8). With the dollar hedge
  on, a new cargo locks today's rate (its mark and its margin use it).
- **`auction` (W tender):** 3 own tanks at 12 % of a cargo's value each; low bid 85 % wins if the sealed rival bid (70–115 %) is lower,
  high bid 110 %. Own tanks cost 0.1 %/month fixed, chartered ones 0.4 %/month (× 2 during a canal blockage); up to 160 chartered.
- **Net worth** = cash + the cargos (spot, or the offtake's earned mark) in ₪ − the line drawn.

### The distinct rule — the carry trade
A carry looks like a locked profit. It is locked only if three things hold at once: **the curve** (a spike asks for margin now),
**the buyer** (he may not pay) and **the funding** (the bank may cut the line). The guide's cushion, letters of credit and the dollar hedge
are what make it "locked".

### Market cards
`canal` (charter × 2 for 3 months) · `sanctions` (a buyer frozen: his contracts without an LC are not paid) · `glut` (a commodity to glut) ·
`shock` (a commodity to tight + a 12–32 % jump) · `fraud` (a C-rated buyer's fake receipts: his non-LC contracts default next payday) ·
`squeeze` (the line × 0.6 for 4 months, the dollar +5 %) · `rateUp` / `rateDown` (± 1 %, 2–9 %).

### Fixed draws (stream `world`)
- **init: 9** — 4 regimes, the fx start, 4 for the sealed buyer PDs.
- **payday: 11** — per commodity the regime and the price (8), the fx, the event target, the buyers' payment.
- **`W` landing: 3** — the kind (offtake 62 % / tender), the buyer + tenor, the commodity + the rival bid.

### The guide (panel `suggested`, public data only)
1. Hedge the dollar (first).
2. Carry the best commodity / tenor while its net carry ≥ 0.2 %/month (ties go to the commodity the book holds least of), keeping a cash
   **cushion = 20 % of the biggest commodity's exposure + 1 % of the book** (a supply shock's margin call) and the line ≤ 85 % of its limit.
3. Charter a tank when full and the next carry pays ≥ 0.4 %; release idle chartered tanks (keep 2 when a carry is planned).
4. Close early (the worst carry) when cash < 0, the line is over its limit, or cash < half the cushion.
5. W: offtakes with a letter of credit (if the carry is not deeply negative); tenders at the low bid when the cushion allows.

### Characters
| character | cash | tanks | line × NW | line spread |
|---|---|---|---|---|
| oilTrader | ₪1.2B | 10 chartered | 5 | +1 % |
| shipOwner | ₪0.85B | 16 own | 3.5 | +1.5 % |
| tradeFinancier | ₪1.0B | 8 chartered | 4 | +0.3 % |

### Goal
- `all`, hold 3: `nw` ≥ ₪4B **and** `noDefault` key `margin`, 24 paydays (the adapter reports the payday of the last forced close or unpaid buyer).
- maxMonths 84 (★★ 72, ★★★ 62). `bounds.nwMax` ₪20B.

### Gates (N = 36 per character, rules 7, `tools/sim.mjs` world gates, 459 s)
| policy | in time | won | median months | bankrupt |
|---|---|---|---|---|
| guideTapper | 94% | 100% | 66 | 0% |
| blindTapper | 0% | 0% | — | 0% |
| naive | 9% | 18% | 82 | 70% |
| smart | 94% | 100% | 66 | 0% |
| saver | 0% | 0% | — | 0% |
| founder | 35% | 49% | 69 | 35% |
| diversified | 94% | 100% | 67 | 0% |
| gambler | 10% | 17% | 69 | 69% |
| f:frugal | 94% | 100% | 66 | 0% |
| f:none | 94% | 100% | 66 | 0% |
| maxDebt | 94% | 100% | 66 | 0% |
| carryMax | 34% | 51% | 71 | 32% |
| noTrade | 0% | 0% | — | 0% |
| noLC | 62% | 95% | 78 | 0% |
| noFxHedge | 83% | 100% | 70 | 0% |

| gate | status | numbers |
|---|---|---|
| G-guide | met | 94% · worst 89% · oilTrader 100% shipOwner 89% tradeFinancier 94% |
| G-blind | met | 0% |
| G-smart | met | smart 94% med 66 · naive 9% med 82 |
| G-reach | met | oilTrader 100% · shipOwner 89% · tradeFinancier 94% |
| G-loss | met | naive 91% (bankrupt 70%) · maxDebt 6% (bankrupt 0%) · smart loses 6% |
| G-dom | **NOT met** | cells 3: saver 0% founder 0% diversified 100% gambler 0% · ablations: noLC 62% (Δ 32 pp) · noFxHedge 83% (Δ 11 pp) |
| G-frugal | met | f:frugal 94% vs smart 94% · f:none 94% |
| G-durable | met | 216/216 = 100% |
| G-time | met | median 95 rolls (p10 76, p90 113) · median won months smart 66 guide 66 |
| W23-carry | met | carryMax blow-ups 85% · in time 34% |
| W23-cash | met | noTrade in time 0% |

**Open gates:** G-dom only — `diversified` is the guide's module play; the other archetypes map to never trading (saver), full leverage
(founder) and full leverage without hedges / LCs (gambler), and all three lose. Both catalog ablations lose by ≥ 5 pp.

**Tuning history:**
1. First pass: the guide was capped by 40 chartered tanks and the charter cost of idle tanks; smart 0 % in time. Cap → 160, release idle tanks.
2. Glut slope 2.2 → 2.8 %: smart fast but full leverage (naive / carryMax) faster still. Forced closes got costlier (spot × 0.88, the
   multiple × 0.7), shocks bigger, more normal → tight turns (which hit the leveraged books that also carry normal-regime cargos).
3. The guide's cushion became concentration-aware (a shock on its biggest commodity) and its plan diversifies ties.
4. A carry tap opens a lot of 4 cargos (the guide was capped at 16 taps per roll); the shock card's size became 12–32 % (a cushion of 20 %
   is beaten sometimes — the guide's own risk).
5. First full calibration (slope 2.45 %): every required gate met except G-loss (smart lost 4 %). **Attempt 1:** slope 2.4 % → all required met.

**Deviations from the catalog:**
- One forward curve per commodity with three regimes (no separate rolling of a carry); "contango → backwardation" is the regime turn's jump.
- The buyer's PD is decided by one shared payday draw for the contracts due that payday (fixed draws).
- The "blending plant" and ship charters are not built; capacity is tanks (chartered or won in a tender). Freight = the canal card on charter costs.
- `noDefault` covers both kinds of event under the key `margin` (the goal has one clock).

### Registration
- `LAZY_IDS` + `js/worlds/all.js`; meta: tier 11 ← 1 of w20 / w21 + 1 of w11 / w16; status lazy; playable; diff 5; rankTiebreak nwRatio.
- SQL draft row (nw_max ₪20B): unranked, never applied. Sim plug-in list.
- Re-pin: core +7 chars (885,709 / 900,000); pack `w23` = w23.js + adapters/carry.js (36,809 chars).
- Lessons (with the pack): `carry_trade` (carry) and `counterparty` (סיכון צד נגדי) — need lessons-meta entries (UI lane; t4_meta T-M2 until then).

### UI contract
- Tile `W`: type `tradeOffer`, name הצעה בנמל, icon `ship`. `ev.data` = offtake `{kind, buyer, rating, commodity, c, cargos, months, price, premium, lcFee, cash}`
  with options `lc` / `credit` / `pass`; tender `{kind, tanks, low, high, value}` with `low` / `high` / `pass`. `ev.tag` קונה מבקש מטען / מכרז מחסנים.
- Panel `carry` (title בית המסחר): gauges `nw` (₪), `clean` (paydays without an event / 24), `line` (₪ drawn vs limit), `cushion` (% cash ÷ exposure vs 10).
  Rows = positions `{id, commodity, c, cargos, left, lock, spot, buyer, rating, lc, fxHedged, mark}`.
  Actions: `fxh` (on/off) · `carry` `c:t` (12; `net`, `cash`, `cargos`, `regime`, `spot`, `fwd`) · `unwind` `<id>` · `charter` · `release` · `paydown`.
- Indicators `carry`: netWorth, nwTarget, book, exposure, drawn, line, rate, fx, fxHedge, tanks, tanksUsed, own, rent, clean, cleanTarget,
  forced, defaults, calls, events, closed, squeeze, last {vm, costs, interest, fixed}, curves [{c, n, regime, label, spot, f3, f6, f12}].
- `cityModels`: the book asset gets `ships` [{id, c, n, left, offtake}], `tanks`, `curves`. Asset model `tanker_port`; decor `tankers`.
- Market `ev.data.carry` = {mk, commodity, buyer, jump}. Mentor keys: regime, margin, forced, cpDefault, cut, offerAsk.
