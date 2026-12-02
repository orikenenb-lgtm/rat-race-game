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

