# w24 · אוצר המדינה

- World module: `public` (`js/worlds/mech/public.js`, `uses: ['market', 'rate', 'stages']`) — the catalog's sixth new engine module.
- Tier 11. Unlock: ★ in two of w20 / w21 / w22.
- minRules 7. Difficulty 5/5. All numbers are TUNE.
- Spec: CATALOG-25 §1.4 (w24 card, **neutrality rule**), §2.1, §6.3 (`W24-rg`, `W24-cred`, ablation `privatiseAll`).
- This file is the **as built** record (engine lane, wave A6).

## Story
> אתה שר האוצר של מדינת אי קטנה ובדיונית. מדינה לא פושטת רגל כמו עסק, אבל הריבית שהעולם דורש ממנה אומרת לך כמה מאמינים לך.

## Neutrality (as built)
- The state is the fictional island **אי־אלמוגה**; its companies are fictional (חברת החשמל של האי, חברת הדואר של האי, חברת המים הלאומית).
- No real country, institution, ideology, party or politician: validator **N-neutral** (`checkPublic` in `tools/validate-worlds.mjs`,
  denylist `tools/data/neutral-words.txt`: whole words after one Hebrew prefix letter, `*` = prefix, phrases = substrings) scans the world
  config and every string literal of `w24.js` and `mech/public.js`. The recovery programme is a fictional "קרן עולמית".
- Every lever's label carries both of its costs (₪ a year **and** the satisfaction change; taxes also the growth drag).
- No text names a "right" policy: lessons and quizzes are arithmetic (r vs g, a broken promise and the spread); the mentor reports what the
  numbers did. The guide's `suggested` flags are about the goal's four numbers only.

## As built (rules 7)

### Files
| file | role | size |
|---|---|---|
| `js/worlds/mech/public.js` | world module `public` (tile `W` הצעה למדינה); all state in `st.world.public` | 217 lines |
| `js/worlds/w24.js` | world data, characters, decks, `lessonDefs` | 130 lines |
| `tools/policies/public.mjs` | sim plug-in + `W24-rg`, `W24-cred` | 73 lines |
| `tests/w24.test.mjs` | 14 tests | — |

Changes in `tools/sim.mjs`: `public` in the plug-in list; `modForced` = broken rules; `modStat` = the game's average spread (bp).
The pack is w24.js + mech/public.js. The state's money is **not** the player's cash (the minister's own salary and deals are small).

### The model
- **GDP** ₪40B a year, 2M residents (+0.6 %/year). Nominal growth = real growth + 2 % inflation. The goal's "per resident" is nominal ÷ the start.
- **Real growth** = potential + the world + the fiscal impulse + noise (± 1.2 %).
  - Potential = 1.5 % − the tax drag (0 / 0.3 / 0.7 %) − ageing 0.3 % + 0.3 % per investor factory + the programmes after their lag
    (infrastructure ₪1.5 %-of-GDP a year × 18 months, lag 6; education 1 % × 20 months, lag 9; each +1.6 %, a second of a kind +60 %)
    + a tech hub (+1 %, once education is active, services ≥ mid and GDP per resident passes a sealed 1.0–1.1).
  - The world (the `market` regime idea): boom +1.5 % / normal 0 / recession −3 %; multiplier 0.15 / 0.4 / 0.8 × a sealed 0.75–1.25
    (the **economist** sees the exact multiplier). Impulse = multiplier × (primary deficit − 1 %), ± 2.5 %.
- **Levers** (3 levels each): taxes 29 / 32 / 35 % of GDP (satisfaction +6 / 0 / −6), services 11 / 13 / 15 % (−7 / 0 / +7), transfers
  8 / 10 / 12 % (−6 / 0 / +6), + 6 % base spending. A cut costs −3 satisfaction (decaying); a reversal within 6 months (stop-go) −4 credibility.
- **Budget:** primary = taxes + dividends (state companies 0.25 / 0.2 / 0.15 %, the port fee 0.1 %) − spending − programmes; the balance adds
  to the debt (or, with the fund on, a surplus fills the sovereign fund, which earns 6 / 4 / −8 % by regime; the ratios use net debt).
- **Bonds (the `rate` idea):** the stock rolls 1/96 a month (plus new borrowing) at the world rate (3 %, ± 1 % per card, 1.5–7 %) + the spread.
  Spread = 0.3 % + 6 % × (debt/GDP − 50 %) + 30 % × (12-month deficit − 3 %) + 0.04 % × (60 − credibility) + 1.5 % in a tantrum.
  Rating from the spread: AAA < 0.5 % < AA < 1 % < A < 2 % < BBB < 3.5 % < BB < 5.5 % < B.
- **The fiscal rule:** a deficit ≤ 3 % of GDP (4.5 % in a recession — an escape clause). Announcing: +5 credibility; checked from 12 months on;
  kept: +0.5 a month (to 90); broken: −25 and the rule ends (lesson `credibility`); dropping it: −15. Without a rule credibility drifts to 45.
- **Satisfaction** moves 25 %/month toward 54 + the levers + growth ((real − 2 %) × 250, ± 8) − 8 in the global fund's programme − 12 for
  3 months after a disaster + the character's start bonus (decaying 1.5 %/month).
- **State companies:** privatise (debt − 4 / 3 / 2.5 % of GDP now; the dividend is lost). A fast privatisation — a sale less than 12 months after
  the previous one — fetches 40 % of the price (balance round 2026-11-27: buyers see a seller in a hurry; the label says so and shows today's price). **The global fund** (when the spread ≥ 3.5 %):
  the spread capped at 1.5 % for 24 months; taxes not low, transfers not high; credibility +10.

### Market cards
`recession` · `disaster` (2 % of GDP, a programme held 3 months) · `tourism` (+1 % GDP) · `exports` (the world improves) · `tantrum`
(+1.5 % spread for 6 months) · `ageing` (permanent: transfers +0.5 %, growth −0.3 %) · `rateUp` / `rateDown`.

### Fixed draws (stream `world`)
- **init: 3** — the regime, the sealed multiplier, the sealed tech-hub threshold.
- **payday: 4** — the regime, growth noise, an event target, a spare.
- **`W` landing: 3** — the kind (port concession 40 % while not given / investor), the terms, the years.

### Tile W (הצעה למדינה)
- **Port concession:** debt − 1.6–2.4 % of GDP now; the port fee (0.1 % a year) is lost. `take` / `pass` (safe). The guide takes it while debt > 62 %.
- **Investor:** +0.3 % potential growth for good; a 0.2 %-of-GDP tax break for 3–5 years. `take` (up to 3) / `pass`. The guide takes it.

### The guide (panel `suggested`, public data only)
1. Infrastructure and education at once (debt < 100 %); a second of each while debt < 68 % before month 40.
2. Announce the rule once the projected deficit (−primary + debt × coupon) ≤ 2.6 % and the 12-month deficit ≤ 3 %.
3. One lever at a time, never reversing one within 6 months (except in a recession): in a recession taxes back to mid; with a rule at risk,
   taxes up or transfers down; satisfaction < 51 → taxes down / services up / transfers up if the budget allows; deficit over its limit →
   transfers down or taxes up (satisfaction ≥ 57); debt > 60 % in a boom (or > 66 %) → taxes up (satisfaction ≥ 56); debt ≤ 56 % → taxes back to mid.
4. Privatise one company at a time while debt > 70 % after month 18, a year apart (never at the rushed price); the global fund only at a spread ≥ 5 %.

### Characters
| character | debt/GDP | credibility | satisfaction | edge |
|---|---|---|---|---|
| economist | 70 % | 50 | 52 | sees the exact multiplier |
| formerBanker | 75 % | 70 | 50 | a low starting spread |
| reformer | 90 % | 50 | 72 (a bonus that fades) | the residents' support |

### Goal
- `all`, hold 3: `modValue gdpPerRes` ≥ 1.25 **and** `modValue debtGdp` ≤ 0.60 (`cmp le`) **and** `modValue rating` ≥ 4 (A) **and**
  `modValue satisfaction` ≥ 50. maxMonths 84 (★★ 72, ★★★ 62). rankTiebreak `ratio`.

### Gates (N = 36 per character, rules 7, `tools/sim.mjs` world gates, 431 s)
| policy | in time | won | median months | bankrupt |
|---|---|---|---|---|
| guideTapper | 93% | 100% | 64 | 0% |
| blindTapper | 0% | 31% | 114 | 0% |
| naive | 0% | 0% | — | 0% |
| smart | 93% | 100% | 64 | 0% |
| saver | 0% | 0% | — | 0% |
| founder | 0% | 50% | 115 | 0% |
| diversified | 71% | 100% | 71 | 0% |
| gambler | 0% | 0% | — | 0% |
| f:frugal | 93% | 100% | 64 | 0% |
| f:none | 93% | 100% | 64 | 0% |
| maxDebt | 93% | 100% | 64 | 0% |
| spendAlways | 0% | 0% | — | 0% |
| austerityAlways | 0% | 0% | — | 0% |
| ruleBreaker | 1% | 60% | 106 | 0% |
| privatiseAll | 94% | 100% | 61 | 0% |

| gate | status | numbers |
|---|---|---|
| G-guide | met | 93% · worst 78% · economist 100% formerBanker 100% reformer 78% |
| G-blind | met | 0% |
| G-smart | met | smart 93% med 64 · naive 0% med — |
| G-reach | met | economist 100% · formerBanker 100% · reformer 78% |
| G-loss | met | naive 100% (bankrupt 0%) · maxDebt 7% (bankrupt 0%) · smart loses 7% |
| G-dom | **NOT met** | cells 3: saver 0% founder 0% diversified 100% gambler 0% · ablations: privatiseAll 94% (Δ -1 pp) |
| G-frugal | met | f:frugal 93% vs smart 93% · f:none 93% |
| G-durable | met | 216/216 = 100% |
| G-time | met | median 91 rolls (p10 75, p90 116) · median won months smart 64 guide 64 |
| W24-rg | met | smart 93% · austerityAlways 0% · spendAlways 0% |
| W24-cred | met | ruleBreaker 2.56% · smart 1.07% · Δ 1.49 pp |

### Balance round 2026-11-27 (G-dom ablation)
`privatiseAll` (sell all three companies at once) no longer matches the guide: a second sale within 12 months fetches 40 % of the price,
so the debt falls much less while every dividend is lost all the same. Lesson: selling assets is a one-off — selling them in a hurry is a
cheap one-off. The guide sells one a year apart. w24 is not live yet (no saves), so no balance stamp is needed. Tries: rush price 60 % →
Δ 3 pp; 45 % → Δ 4.6 pp; 50 % with a 24-month window → Δ 1 pp (the guide waits too long); dividends × 1.4 → no change (reverted).
Review fix: the label calls it a fast privatisation (less than 12 months after the previous one). Re-run on core 353acc6320c3: every number
below is unchanged (the label only; the record file is identical apart from the engine hash).

N = 36, rules 7, core engine 353acc6320c3:

| policy | in time | won | median months | bankrupt |
|---|---|---|---|---|
| guideTapper | 92% | 100% | 65 | 0% |
| blindTapper | 0% | 31% | 114 | 0% |
| naive | 0% | 0% | — | 0% |
| smart | 92% | 100% | 65 | 0% |
| saver | 0% | 0% | — | 0% |
| founder | 0% | 50% | 115 | 0% |
| diversified | 69% | 100% | 74 | 0% |
| gambler | 0% | 0% | — | 0% |
| f:frugal | 92% | 100% | 65 | 0% |
| f:none | 92% | 100% | 65 | 0% |
| maxDebt | 92% | 100% | 65 | 0% |
| spendAlways | 0% | 0% | — | 0% |
| austerityAlways | 0% | 0% | — | 0% |
| ruleBreaker | 1% | 60% | 106 | 0% |
| privatiseAll | 86% | 100% | 63 | 0% |

| gate | status | numbers |
|---|---|---|
| G-guide guideTapper in time ≥ 60 % pooled, worst character ≥ 50 % | met | 92% · worst 78% · economist 100% formerBanker 97% reformer 78% |
| G-blind blindTapper in time ≤ 8 % | met | 0% |
| G-smart smart ≥ naive + 5 pp and smart median months < naive | met | smart 92% med 65 · naive 0% med — |
| G-reach every character: smart in time ≥ 40 % | met | economist 100% · formerBanker 97% · reformer 78% |
| G-loss naive or maxDebt bankrupt / out of time ≥ 15 % AND smart loses ≥ 5 % | met | naive 100% (bankrupt 0%) · maxDebt 8% (bankrupt 0%) · smart loses 8% |
| G-dom no archetype best in > 60 % of cells (A4); every module ablation loses to smart by ≥ 5 pp | NOT met | cells 3: saver 0% founder 0% diversified 100% gambler 0% · ablations: privatiseAll 86% (Δ 6 pp) |
| G-frugal f:frugal is not the best (it does not beat smart by > 5 pp) | met | f:frugal 92% vs smart 92% · f:none 92% |
| G-durable ≥ 85 % of winners (smart, guide) still meet the goal 24 months after the win | met | 216/216 = 100% |
| G-time median won rolls (smart + guide) 60–100 | met | median 93 rolls (p10 75, p90 117) · median won months smart 65 guide 65 |
| W24-rg austerityAlways and spendAlways both lose to smart by ≥ 10 pp in time | met | smart 92% · austerityAlways 0% · spendAlways 0% |
| W24-cred ruleBreaker average spread ≥ smart + 1 pp | met | ruleBreaker 2.56% · smart 1.09% · Δ 1.47 pp |

G-dom stays **NOT met** only for its A4 part (`diversified` = the guide's own play); the ablation part is met (Δ 6 pp, was −1 pp).

**Open gates:** G-dom — `diversified` is the guide's play; the archetypes map to austerity (saver), the rule breaker (founder) and spending
(gambler), and all lose; the ablation `privatiseAll` does **not** lose (94 % vs 93 %): selling every company at once buys the debt part
early and the lost dividends are small inside 84 months.

**Tuning history:**
1. First pass: recessions every few years, a 3.5 % world rate and satisfaction centred at 40 — the guide could neither consolidate nor keep
   satisfaction ≥ 50 (0 % in time). Satisfaction centred at 52 → 54, recessions rarer, the guide rewritten (one lever at a time, no stop-go).
2. Debt bound the goal: revenue +1 pp at every tax level, privatisation from debt > 70 %, the rule guarded before it breaks.
3. A blind player (no levers) reached +25 % on base growth: base 2.1 → 1.5 %, each programme 1.2 → 1.6 %.
4. First full calibration: every required gate and both world gates met.

**Deviations from the catalog:**
- The "global regime from `market`" is the module's own 3-regime chain (no `market` import, like the other A5/A6 worlds).
- Growth per resident is measured in nominal terms (2 % inflation), the same terms as debt/GDP (r vs g).
- The sovereign fund is a switch (surpluses go to the fund, not to the debt); it does not invest through `portfolio`.
- No "state companies" W kind: the companies are panel actions; the W tile is the port concession or an investor.

### Registration
- `LAZY_IDS` + `js/worlds/all.js`; meta: tier 11 ← 2 of w20 / w21 / w22; status lazy; playable; diff 5; rankTiebreak `ratio`.
- SQL draft row (nw_max ₪1B — the player's own money is small): unranked, never applied. Sim plug-in list.
- Lessons (with the pack): `r_vs_g` (ריבית מול צמיחה) and `credibility` (אמינות) — need lessons-meta entries (UI lane; t4_meta T-M2 until then).

### UI contract
- Tile `W`: type `stateOffer`, name הצעה למדינה, icon `columns`. `ev.data` = port `{kind, now, lost, k}` or investor `{kind, cut, years, growth}`;
  options `take` / `pass`; `ev.tag` הצעה למדינה.
- Panel `public` (title האוצר): gauges `perRes` (vs 1.25), `debt` (cmp le, vs 0.6), `rating` (index 1–6 with `text` B…AAA, vs 4), `sat` (0–100 vs 50).
  Rows = programmes `{id, k, n, left, active}`. Actions: `tax` / `svc` / `tr` `0|1|2` (each with `yearly` ₪, `sat`, `drag`) · `prog` `infra|edu`
  (`yearly`, `months`, `lag`, `growth`) · `rule` `on|off` · `priv` `0|1|2` (`now`, `lostYearly`) · `fund` `on|off` · `gfund`.
- Indicators `public`: island, gdp, pop, perRes, perResTarget, debt, fund, debtGdp, debtTarget, spread, rate, worldRate, rating, ratingIx,
  ratingTarget, satisfaction, satTarget, growth, potential, primary, deficit12, cred, rule, regime, regimeLabel, levers {tax, svc, tr},
  multiplier (exact for the economist, the table's for the others), exact, hub, breaks, stopGo, avgSpread, privatised, gfund, last, programmes [...].
- `cityModels`: every model gets `gauges` {debtGdp, spread, sat}; decor `capitol`. Market `ev.data.public` = {mk, island}.
  Mentor keys: regime, ruleKept, ruleBroken, tantrum, hub, offerAsk.
