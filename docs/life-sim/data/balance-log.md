# Balance pass — rules 5 — decision log

Branch `work/life-balance` (worktree `/home/claude/wt-life-balance`), cut from `work/life-merge` `46ff9f5`. No push / PR /
deploy. Every number is a game assumption (03-ECONOMY.md). Raw outputs of every run: `/home/claude/audit/balance-runs/`
(not in the repository); the final tables are in `docs/life-sim/data/chapters-200-r5*.json`.

Measurement: `node tools/lifesim-chapters.mjs --seeds=200` = 200 seeds × 3 backgrounds × 5 tracks × 5 styles × 144 months
= 15,000 lives; "done3" = chapter 3 completed at any time in those 12 years; net worth = the conservative number at month 144.
Unhealthy lives must be 0 in every run. One lever at a time; a subset of the grid for a first look, the full grid before a
lever is kept.

## 0. What changed in the MEASUREMENT (tools only — no life changes)

| # | Change | Why | Effect measured |
|---|---|---|---|
| M1 | The story hook is ON by default (`game.advance` with the game's own hooks); every style answers the cards from what the card shows (`answerCard`). `--story=off` keeps the old column. | Task 1. | rules 4, same harness, off → on: chapter-3 completion moves by −6.5…+8.5 points per cell (64 of 75 cells within ±3); careful middle median net worth ₪234–362K (was ₪236–362K). The story is small money: cards cost or bring tens to a few hundred ₪. |
| M2 | The `greedy` style uses LEVERAGE (a studio on a 20-year mortgage at the smallest own share, else a storage unit on 8 years; a shop on the seller's instalments; a bank loan into the fund). The old definition is kept as `hustler`. | Task 2 asks for greed to carry leverage / vacancy / rate / concentration risk; the old greedy style never borrowed, so no number of the model could reach it. | see §2 |
| M3 | A player whose month does not close moves to a room in a shared flat (`plan.move = 'room'`, a route the game has offered since rules 3). | Task 3 asks for a believable route for a thin budget; no scripted player ever used this one. | see §1 — it is the largest single effect found in this pass |
| M4 | … and moves BACK to a place of its own once three months of what that would cost are in the account and the pay covers it with a twentieth to spare (steady, cautious, greedy at once; random in half of the half-years; spender never moves). `--room=stay` / `--room=always` / `--room=off` keep the other variants. The greedy style buys up to three properties (one storage unit at most). | Staying in the room for life was the optimiser's route, not a human's: with `--room=always` 87–100 % of careful lives completed chapter 3 and a poor background ended richer than a middle one. | rules 4, 200 seeds, story on, the room used but never left (`b0`) → left again (`A0`): careful poor 91–100 % → 63.5–90 %, careful middle 74.5–91.5 % → 65.5–87 % |

**Consequence for every table below:** the "before" column is rules 4 measured with THIS harness (story on, the room used and
left, greedy with leverage): `A0-r4-on.json`. It is not the table of 03-ECONOMY §18.3 (story off, nobody moves, greedy without debt).



## 1. The smaller home (M3 / M4) — what it does to rules 4, before any number changed

Chapter 3 completed, %, rules 4, story on, 200 seeds (career · career+ · assets · business · mixed):

| style · background | nobody moves (`r4-storyon`) | the room, used and left (`A0-r4-on`) |
|---|---|---|
| steady · middle | 78.5 · 82.5 · 66.5 · 82 · 82 | 79.5 · 84.5 · 65.5 · 87 · 84 |
| steady · poor | 75.5 · 84.5 · **38** · 82.5 · 85.5 | 76 · 86.5 · **63.5** · 90 · 87 |
| cautious · poor | 68 · 85 · **32** · 80.5 · 85.5 | 72.5 · 83 · **63** · 85.5 · 82 |
| random · middle | 54 · 78 · 64.5 · 80.5 · 77.5 | 71.5 · 98 · 95.5 · 97.5 · 98.5 |
| random · poor | 39.5 · 65.5 · 43.5 · 74 · 67 | 64.5 · 97.5 · 93.5 · 97.5 · 98 |

The route that eases a poor background on the assets track (task 3) already exists in the game: a smaller home while the
budget does not close. Nothing was handed out. Its side effect is the random style: it moves in when a comfortable half
year empties the account and then does not get round to moving out — on rules 4 a room saved ₪1,300 of rent AND ₪900 of
living costs a month, so the style that decides least ended richer than the careful one (random middle ₪276–441K against
₪234–420K) and completed chapter 3 in 93.5–98.5 % of the lives on four tracks. Lever L2 answers this.

## 2. Levers — one at a time (100 seeds × 3 backgrounds × 5 tracks × steady, random, greedy, cautious = 6,000 lives each; cumulative)

Raw: `/home/claude/audit/balance-runs/e0…e7, f1, f2` (`exp.mjs` changes ECON.v5 in memory only). "done3" = chapter 3
completed, %, lowest–highest of the five tracks; NW = median net worth at year 12, ₪K; p10 = its 10th percentile.

| # | Lever (ECON.v5) | Why it is believable | Before → after | Decision |
|---|---|---|---|---|
| e0 | — (rules 5 with every lever at its rules-4 value) | | random middle done3 67–99, poor 62–100, p10 middle ₪174–234K · greedy middle 78–100, NW ₪351–793K, p10 ₪218–517K · steady middle 68–86, NW ₪243–430K | the starting point (100 seeds; A0 is the same on 200) |
| L1 | `creepExtraBp` 0 → 10000 | The lifestyle of rules 4 grows with the basic pay only; the pay of extra shifts (+40 % of the gross for two blocks) was saved whole. People spend what they earn, whatever shift earned it. | greedy NW middle ₪351–793K → ₪416–704K; greedy career+ done3 85 → 99 (middle), 79 → 96 (poor). Measured alone it is confounded: the higher outgo sends the greedy style to the room, which on the rules-4 room table saves more than the lever takes. Isolated again in the final set: see L1′ | kept (see L1′) |
| L2 | `roomLiving` normal 2900 → 3800, comfortable 4200 → 5200 (frugal stays 2100) | A room in a shared flat splits the rent, not the life: food, transport and the phone cost what they cost. Frugal stays, so the lowest part-time pay still holds a room (₪3,300 against ₪4,018 net). | random done3 middle 65–100 → 61–95, poor 61–99 → 52–90; random NW middle ₪274–429K → ₪232–354K, p10 ₪190–224K → ₪119–154K; greedy p10 poor ₪285–399K → ₪172–244K; steady poor 67–88 → 65–85, steady middle unchanged | **kept** — the largest effect of the pass |
| L3a | `prop` drift boom/normal/slow 55/25/−25 → 90/35/−120 bp a month, swing ±60 → ±150 | Property is the leveraged asset; on rules 4 it never falls (worst calendar year −2.5 % at the 5th percentile, deepest fall from a peak 4 % at the median). | greedy p10 middle ₪247–365K → ₪188–291K, poor ₪172–244K → ₪116–212K; greedy done3 poor 78–99 → 72–94; steady and cautious within ±3 points. But the index itself: year-12 level 63–218 (p5–p95), deepest fall 20 % at the median and 42 % at p90 | **rejected as too wild** → L3b |
| L3b | `prop` 70/30/−70, swing ±120 | The same reason; a slowdown of average length (12 months) takes about 8 %, a long one about 20 %. Index at year 12: 84–188 (p5–p95), a calendar year −7.6 %…+9.1 %, deepest fall 11 % at the median, 26 % at p90. | in the final set (f2 against e0): greedy p10 middle ₪218–517K → ₪225–273K on the tracks that borrow (career+ ₪267K, assets ₪225K, business ₪273K, mixed ₪262K) | **kept** |
| L4 | `fundNoiseBp` 450 → 900 | The fund swings less than a share index does (a calendar year −9.5 %…+20 % at p5–p95). | every cell within ±2 points and ±₪17K: the scripted players hold too little of it for the swing to show | **rejected** (no effect on any target; the low volatility is listed as a realism outlier) |
| L5 | `bizDemandBp` boom 10500 · normal 10000 · slow 8500 | A shop sells with the economy; rent and wages do not move with it, so a slowdown takes most of a thin margin. | business track: steady NW middle ₪387K → ₪338K (the other tracks ₪242–336K — it was the richest track by ₪50K), poor ₪317K → ₪271K; done3 steady poor 80 → 74, cautious poor 77 → 73, greedy poor 94 → 87 | **kept** (no dominant track) |
| L6 | prime by the state of the economy: inflation + 5 % in a boom, + 2 % in a slowdown, steps of 0.5 % (rules 4: + 3.5 % always, steps of 0.25 %) | Prime moves inside 4.5–7.5 % in a rules-4 life; real rate cycles are wider. | greedy p10 middle ₪185–249K → ₪202–265K, done3 within ±4 points: rates fall exactly when prices and jobs do, so the lever cushions the leveraged player instead of hurting | **rejected** — the hook was removed from sim/macro.js (commit 5170f87); the narrow band is listed as a realism outlier |
| L7 | `overdraftBase` 1500 → 3000 | The first bills day of a life comes before the first pay can; a bank gives a new account a small frame. | first board turns (200 seeds): careful poor players with an unpaid bill on the first bills day 53.5 % → 13.5 %, easy-going 96 % → 68 %, passive 72.5 % → 29 %. Twelve years (f1 → f2): every cell within ±4 points, debt arrangements of the random style on a poor background 16–22 % → 15–22 % | **kept** |
| L1′ | `creepExtraBp` 10000 against 0 **inside the final set** (`g1` → `f2`) | as L1 | greedy NW middle: career+ ₪437K → ₪416K, assets ₪471K → ₪412K, business ₪609K → ₪536K, mixed ₪485K → ₪450K; greedy poor on assets ₪368K → ₪285K, done3 88 → 73; random done3 poor 60–92 → 55–87 | **kept** |
| L3b′ | `prop` 70/30/−70 ±120 against the rules-4 path **inside the final set** (`g4` → `f2`) | as L3b | greedy p10 middle: career+ ₪289K → ₪267K, assets ₪268K → ₪225K, business ₪313K → ₪273K; poor assets ₪203K → ₪166K; greedy done3 poor 79–96 → 73–91; steady and cautious within ±2 points and ±₪9K | **kept** |
| L8 | chapter 3's growth goal: 9 → 15 / 24 / 36 months of outgo — **a what-if in memory only** (`g5`, `g2`, `g3`) | The one number that moves completion (see §4). | steady middle 67–84 → 58–76 / 18–54 / 2–24; steady poor 63–85 → 40–61 / 3–32 / 0–12; random middle 60–93 → 53–84 / 39–70 / 21–61; cautious middle 67–86 → 52–74 / 18–50 / 1–20; greedy middle 82–97 → 73–90 / 47–73 / 15–50; steady rich 92–100 → 89–100 / 52–94 / 33–76 | **not shipped**: the number is written out in the goal's Hebrew text (`content/chapters/ch3.js`: "בתשעה חודשי הוצאות"), which this pass may not edit. 15 months is the recommended value, to be changed together with its wording |

Earlier, by the first engineer of this pass (rules 4, 200 seeds, steady / cautious / random × middle / poor):
`t2-room-always` — the room whenever the pay leaves less than a tenth, for life: careful 90.5–100 %, i.e. the optimiser's
route makes the chapter trivial → M4. `l1` / `l1b` — L2 with and without moving back. Two values left uncommitted in the
working tree at hand-over (`roomLiving` 3800/5200 and `prop` 90/35/−120 ±150) are kept in `git stash` ("prev-engineer:
unmeasured v5 lever values"); the first is L2, the second is L3a.

## 3. The final set and the full grid

`ECON.v5`: roomLiving 2100/3800/5200 · creepExtraBp 10000 · prop 70/30/−70 ±120 · bizDemandBp 10500/10000/8500 ·
overdraftBase 3000 · fundNoiseBp 450 (unchanged). Five numbers changed; two levers and one what-if rejected.

200 seeds × 3 backgrounds × 5 tracks × 5 styles × 144 months, story on — 15,000 lives, **0 unhealthy checks** in each run:
`docs/life-sim/data/chapters-200-r4.json` (before: rules 4, this harness), `chapters-200-r4-storyoff.json` (the same
with the story off), `chapters-200-r5.json` (after; written by section J of `tests/lifesim_chapters.test.mjs`). The table
by cell is 03-ECONOMY §19.3.

| | rules 4, story off | rules 4, story on | rules 5, story on |
|---|---|---|---|
| steady — done3 rich · middle · poor | 93–100 · 65.5–87 · 63.5–90 | 93–100 · 65.5–87 · 63.5–90 | 93–100 · 65–86 · 61–86 |
| cautious | 92.5–100 · 63.5–87 · 63–85 | 92–100 · 63.5–87.5 · 63–85.5 | 92–100 · 63–84.5 · 58–81 |
| random | 72.5–100 · 70–98 · 63–98 | 71–100 · 71.5–98.5 · 64.5–98 | 69.5–100 · 62–90.5 · 52–85.5 |
| greedy | 84–100 · 78.5–100 · 78–100 | 85–100 · 78–100 · 79–100 | 85–99 · 81.5–97 · 74.5–92.5 |
| steady — median NW, ₪K, middle | 236–420 | 234–420 | 230–355 |
| steady — rich | 429–719 | 434–719 | 435–621 |
| random — p10, ₪K, middle · poor | 156–207 · 148–190 | 160–216 · 160–201 | 97–136 · 79–111 |
| greedy — median, middle | 327–782 | 341–771 | 343–520 |
| greedy — p10, middle · poor | 205–496 · 213–446 | 213–480 · 219–432 | 235–323 · 171–225 |
| human-like cells inside 40–70 % (of 45) | | 3 | 7 |
| careful cells over 85 % (of 15) | | 9 | 8 |

## 4. Verdict by target

| Target | |
|---|---|
| 1. A story-on baseline of rules 4, story-off beside it | done (§3; 70 of 75 cells within ±3 points, −4.5…+8.5) |
| 2a. Chapter 3 completed by 40–70 % of the human-like styles on every track and background | **not met** (random 52–100, cautious 58–100, greedy 74.5–99; 7 of 45 cells inside, was 3) |
| 2b. Careful play: no cell under ~30 % or over ~85 % | **partly** (61–100; nothing under 30; 8 cells over 85, five of them the rich background) |
| 2c. No dominant track | **met** (careful middle 65–86 %, ₪230–355K; the business track no longer ₪62K above the rest) |
| 2d. Greedy: worst tenth near ₪0–60K, clearly wider spread than cautious | **not met** (p10 ₪235–323K middle, ₪171–225K poor; spread ×0.96–1.11 of the cautious one on the borrowing tracks) |
| 3. A poor background on the assets track | **met** by the smaller home: careful 38 % → 61 %, cautious 32 % → 58 % |
| 4. The first board turns | measured; one number changed (L7); two findings left to content (§5) |
| 5. Realism table | done (03-ECONOMY §19.6), eight outliers flagged |
| careful median ₪250–450K (middle) / rich at most ₪700K | met on four tracks (assets ₪230K) / met (₪435–621K; rules 4 had ₪719K on business) |

Why 2a and 2d are not met, in one paragraph each: 03-ECONOMY §19.3.

## 5. The first board turns (200 seeds × 3 backgrounds × 3 players, `tools/lifesim-first10.mjs`)

- Turns 1–6 (the first 30 days): cash does not move (rich ₪37,000 → ₪36,850, middle ₪15,370 → ₪15,850, poor ₪2,400 →
  ₪2,300); nobody is in the red; nobody can go broke.
- The first bills day is turn 8, the first pay turn 12. Poor background on that day: cash ₪0; in the red 92 % (careful) /
  100 % (easy) / 99 % (passive); an unpaid bill on rules 4 53.5 % / 96 % / 72.5 % → rules 5 13.5 % / 68 % / 29 % (L7).
  Middle: 0.5–1 % in the red; rich: none. No debt arrangement in twelve turns.
- A meaningful affordable decision (careful player): turn 1 100 %; turns 2–6 31, 10, 17.5, 31, 20 %; turns 7–12 57–71 %.
  Not a number of the economy (the board's squares and the story's pace) — reported, not changed.

## 6. Mutation spot-checks of the new tests (each number put back to its rules-4 value, one at a time, then restored)

`tests/lifesim_balance.test.mjs` (37 checks), on the final tree; every mutation was seen and the file restored (`git status` clean after):

| Mutation | Checks that failed |
|---|---|
| `roomLiving` back to 2900 / 4200 | B2 (1) |
| `overdraftBase` back to 1500 | A rules-5 golden, B1, D (3) |
| `creepExtraBp` back to 0 | A rules-5 golden (1) |
| `prop` back to 55/25/−25 ±60 | A rules-5 golden, B4 × 3 (4) |
| `bizDemandBp` back to 10000 everywhere | A rules-5 golden, B5 × 2 (3) |
| `fundNoiseBp` 450 → 900 (the rejected lever switched on) | A rules-5 golden, B4 × 3 (4) |
| `sim/business.js`: the demand read without the rules gate | A rules-3 and rules-4 golden, B5 × 2 (4) |
| `sim/credit.js`: the room table read without the rules gate | B2 (1) |
| `sim/invest.js`: `ECON.v5` read without the rules gate | A rules-3 and rules-4 golden, B4 × 5 (7) |

## 7. What is still not good

1. Completion of chapter 3 is above the band for every human-like style on most tracks, and 93–100 % for a rich background.
   The lever is the growth goal (L8) and needs its wording changed with it.
2. Greed has no ruin: its worst tenth ends with ₪171–323K. The bank's own payment limit keeps it solvent; the two numbers
   that would change that (a quarter as the own share of a flat bought to let, prime inside 4.5–7.5 %) are outside this pass
   or were measured without effect.
3. The cautious style completes chapter 3 less often than the random one on four tracks (−6…−16.5 points, middle).
4. A poor background is in overdraft on its first bills day in 92 % of careful lives.
5. Turns 2–6 of a new life offer a decision in 10–31 % of the lives.
6. Realism outliers left as they are: pay-slip deductions (low), the room's rent (low), the price and the yield of the
   one-room flat (a third / double), the own share of a flat bought to let, the fund's volatility (low), prime's band
   inside one life (narrow), the size of the first shop (small).
7. `story.js` reads `ECON.living` for its estimate of the monthly outgo; for a life in a shared flat on rules 5 it is
   ₪900–1,000 low (normal / comfortable).

## 8. The last full run (on the tree of this commit; every suite run, none skipped)

| Suite | Result |
|---|---|
| `lifesim_balance` (new) | 37 passed, 0 failed |
| `lifesim_chapters` (section J: 15,000 lives on rules 5, story on) | 72 passed, 0 failed |
| `lifesim_core` · `clock` · `flow` · `golden` · `invest` · `property` · `recovery` | 172 · 83 · 68 · 30 · 49 · 84 · 90 passed, 0 failed |
| `lifesim_review` · `scene_nav` · `shop` · `story` · `study` · `time` · `view3d` | 167 · 68 · 72 · 109 · 58 · 75 · 221 passed, 0 failed |
| `lifesim_fixes` · `lifesim_board_story` | 175 · 52 passed, 0 failed |
| `flags` · `saves` · `preload` | 19 · 156 · 221 passed, 0 failed |
| `guard_lint.py` | 0 violations |
| `node tools/build-edge.mjs --check` | exit 0 |
| `tools/lifesim-golden6.mjs` | rules 3, 4 and 5: 720 / 720 hashes identical each |
| `lifesim_ui_e2e.py` (once, port 15310 — the numbers a new life shows changed, and the suite names the rules number) | 228 passed, 0 failed |

Not run: `lifesim_3d_e2e.py`, `lifesim_globe_e2e.py`, `lifesim_scene3d_e2e.py` (nothing they read was touched).

## 8. The integration (branch `work/life-int`) — what changed in rules 5 after this log was written

Rules 5 were still unreleased, so they were changed in place; the lives of rules 3 and 4 are byte-identical. Every
measurement, with its tables: 03-ECONOMY §20.

| # | Change | Before → after | Decision |
|---|---|---|---|
| L8 | chapter 3's growth goal 9 → 15 months of outgo, the sentence written from the same field | careful middle 65–86 % → 54–73 %, poor 61–86 % → 32.5–61 %; human-like cells inside 40–70 %: 7 → 15 of 45 | **shipped** |
| L9 | the first bills day of a struggling-family background: pro-rating / an advance / a higher opening cash, one at a time | careful: unpaid 11.5 % → 8.0 %, in the red 92 % → 33.5 % with an advance of half the first net pay | **the advance, 50 %** (40 % is the smallest that meets the target; pro-rating and opening cash rejected) |
| L10 | the first six turns scheduled; a want is a pay-or-skip choice; an errand is never a debt | a decision on turns 2–6: 31, 10, 17.5, 31, 20 % → 100 % on each (two of the five are the small choice) | **shipped** |
| L11 | chapter 1's sixth goal: own decisions of two kinds, and it cannot be skipped | roll-only play completes chapter 1: 33 / 33 / 40 of 40 → 0 / 0 / 0 | **shipped** |
| L12 | a shop counts against a write-off and is closed before one; at most ₪40,000 written off in a life | seed 7: ₪106,803 → ₪43,978 | **shipped** — an idle life's debt is no longer bounded |
| L13 | the first instalment of a loan the month after the payout | — | **shipped** |
| L14–L17 | own share of a flat bought to let 40 % / 50 % · rate-rise episodes · trouble clustered in a slowdown · the bank counts 50 % of the rent | greedy 10th percentile ₪224–266K → ₪176–278K at most, still above the cautious one (₪90–176K) | **all rejected** — none makes greed risky; left at the rules-4 values |

## 9. The depth pass (branch `work/life-int`, after 4f291a3) — rules 5 changed again (unreleased; rules 3 and 4 byte-identical)

| # | Change | Before → after (200 seeds, story on) | Decision |
|---|---|---|---|
| L18 | credit outside the bank, offered only at the bank's limit; called after 2 missed payments; forced sale at 80 % (§21) | greedy p10, middle, borrowing tracks: ₪229–319K → ₪41–161K, all below cautious; poor: ₪150–210K → ₪−15–15K | **shipped**; greedy median now below cautious (not met) |
| L19 | the enforced arrangement after the write-off ceiling (§22) | idle life's debt after 5 years: median ≈ ₪240K, growing → ₪43K, frozen (5 / 10 / 15 years) | **shipped** |
| L20 | growth goal: 14 months of the household's own costs (≥ a frugal room), at least the opening net worth, family money not counted (§23) | careful completion: rich 90–100 → 82.5–100 %, middle 54–73 → 55.5–76 %, poor 32.5–61 → 44.5–68 % | **shipped**; rich still above ~85 % on three tracks |
| L21 | the one-line squares become two-way choices (§24) | a decision on the square landed on: 0.39 → 0.76 a turn (careful, first 24 turns; the six scheduled turns stay one line) | **shipped** |
| L22 | a shared room: a flatmate leaves once a year — ₪700 and the room 3 % above the index (§25); the cautious harness style takes a room at the end of the family discount | cautious − random (middle): −6 / −22 / −9.5 / −6 → −0.5 / −1.5 / +2.5 / −3 points (career+, assets, business, mixed) | **shipped** (10 % measured and dropped) |
| L23 | levers measured and dropped: calls only after missed payments in a row; forced 85 % with 5 % costs; a third missed payment; the card for the fund | — | dropped (tables: /home/claude/audit/depth-runs/sw1–2.txt, sweep runs) |

## 10. The tuning pass (branch `work/life-int`, [life-tune]) — rules 5 changed again (unreleased; rules 3 and 4 byte-identical)

One lever at a time, 100 seeds, story on, 0 unhealthy lives in every run; raw runs `/home/claude/audit/tune-runs/`
(`x-*.json`, `exp.mjs` sets a lever in memory, `ch.mjs` is a copy of the harness with switchable styles). Greedy is compared
with the cautious style after L24 (100 seeds). Middle background, borrowing tracks career+ / assets / business / mixed;
Δmed = greedy median − cautious median, ₪K; p10 = greedy 10th percentile, ₪K (cautious 173 / 90 / 137 / 176); ratio =
spread p90 − p10 greedy / cautious; f = forced sales by a lender, %; d3 = greedy chapter-3 completion, %.

| # | Lever | Result (100 seeds unless said) | Decision |
|---|---|---|---|
| L24 | cautious harness: move back from a room with 6 months in hand and a twentieth to spare (was a fifth) | cautious poor chapter 3: 87–97.5 → 57–74 % (14 months), 38.5–67 % (final, 16 months, 200 seeds); middle 70–83.5 → 58–76 %; also measured: 3 months / a twentieth (same as careful) 53–71 % poor; 6 / a tenth 65–77 %; no room at the end of the family discount 78–94 % poor (the move back is the cause) | **shipped** (6 / a twentieth) |
| L25a | greedy harness: take a lender's offer only if the household's projected month at today's prime stays ≥ 0 | Δmed −26 / +53 / +83 / +20, p10 93 / 84 / 97 / 151, f 44 / 36 / 21 / 28 | rejected: lifts the worst tenth out of the target, nb still 99–100 % |
| L25b | … ≥ ₪1,000 | p10 162 / 139 / 160 / 163, f 29 / 27 / 13 / 22 | rejected (same) |
| L25c | … counting the rent it will pay when the family discount ends (with / without family support) | Δmed −29 / +68 / +89 / +10, p10 93 / 87 / 97 / 149, ratio 2 of 4 ≥ 1.4, d3 8 / 35 / 26 / 46 (with support left out: the same within 22K and 1 point) | rejected |
| L25 | greedy harness: on the lenders' route it keeps the reserve the goals screen asks for once it has read it (`reserveFocus`; the bank route already did through `cushion()`) | Δmed +34 / +64 / +85 / +21, p10 127 / 103 / 152 / 165, f 29 / 42 / 11 / 32, d3 29 / 21 / 59 / 67 (was 6 / 17 / 21 / 46) | **shipped** — a definition fix; it still takes every offer |
| L26 | second mortgage prime + 6.5 % → + 5 % (on L25) | Δmed +39 / +87 / +90 / +45, p10 110 / 74 / 166 / 181, ratio 1.52 / 1.41 / 1.44 / 1.22, f 27 / 41 / 10 / 25 | **shipped** |
| L26b | + 4.5 % (old greedy style) | Δmed −2 / +55 / +69 / +45, f 44 / 44 / 21 / 27, d3 7 / 24 / 19 / 50 | not taken (style fix first) |
| L26c | every lender − 1.5 points (card 8.5, guarantee 6.5, second 5; old greedy style) | same as + 5 % on the second alone within 7K and 3 points | rejected — the card and the guarantee are not what greed uses on the borrowing tracks |
| L27a | forced sale 75 % (was 80 %; on L25 + L26) | p10 110 / 86 / 162 / 168 (±13K), median 0…−14K | rejected — a forced life has years to earn back |
| L27b | collection costs 20 % (was 10 %) | p10 117 / 76 / 161 / 182 | rejected (same) |
| L27c | a call after the 3rd missed payment (was 2nd; with L25c) | f 27 / 25 / 12 / 12, p10 125 / 137 / 122 / 177 | rejected — fewer catches, a higher worst tenth |
| L28 | chapter 3 growth: 16 months (was 14); the sentence follows `months5` | human-like cells (steady, cautious, random × middle, poor) inside 40–70 %: 15 → 20 of 30 at 100 seeds; 14 → 16 of 30 in the final 200-seed table; poor careful career 50 → 36 % (100 seeds), 34 % (200) | **shipped** |
| L28b | 18 months | 22 of 30 inside, but poor careful career 24 %, cautious 28 % | rejected (shuts the poor career track) |
| L28c | growth ≥ twice the opening net worth (`baseBp5` 20000) | rich careful 47–97 %, but assets middle 38 %, poor 20 % | rejected |
| L28d | 16 months + 1.5 × the opening net worth | rich careful 58–100 %, poor assets 33 % | rejected |

Final table (200 seeds, every style; `data/chapters-200-r5.json`; 03-ECONOMY §26), middle background, borrowing tracks:
greedy median ₪379 / 345 / 433 / 417K against cautious ₪332 / 252 / 358 / 360K (Δ +48 / +93 / +75 / +57; before
−51 / −80 / −20 / −13); greedy p10 ₪117 / 108 / 171 / 181K against ₪165 / 88 / 136 / 156K; ratio 1.46 / 1.33 / 1.26 / 1.16;
forced 29 / 38.5 / 14.5 / 27.5 %; greedy chapter 3 28 / 26.5 / 56 / 71 % (poor 7.5 / 10.5 / 29.5 / 42.5 %).
The golden lives of rules 5 changed 78 of 720 hashes, all from L28 (the margin alone changes none: the frozen golden
players never borrow outside the bank — the commit message of 7674fb8 names both).

Mutation spot-checks: section J read against the pre-tune table (`LIFESIM_J_IN=…full-base.json`) fails 8 checks (the
cautious and random band, the cautious poor line, the 30-cell count, the 45-cell count, greedy completion, the greedy
median, the spread line, forced sales); `months5` back to 14 fails lifesim_int (4) and lifesim_fixes (1); the second
mortgage back to + 6.5 % fails lifesim_depth A (1). Files restored after each (`git status` clean).

What is still not good: the worst tenth of greed stays above the cautious one on three of four middle tracks and never
inside ₪0–80K; the spread is 1.4 × the cautious one on one track; a rich background completes chapter 3 in 80–100 % of
careful lives (4 of 15 human-like rich cells at most 85 %); the random style completes it more often than the cautious one
on four tracks (the goal's month follows the current housing); a poor careful life on the career track completes it in 34 %.
