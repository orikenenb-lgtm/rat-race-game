# מסלול חיים (life-sim) — PROGRESS (resumable work log)

Branch `work/life-sim` (worktree `/home/claude/wt-life`), cut from `origin/main` `797f290`. No push / PR / deploy.
Rules: pinned engine files untouched (`node tools/build-edge.mjs --check` must stay exit 0); new code only under `js/lifesim/`,
`tests/lifesim_*.test.mjs`, `tools/lifesim-*.mjs`, `docs/life-sim/`.

## Run log (newest last)

| # | Step | Status | Evidence |
|---|---|---|---|
| 1 | Read the owner brief (24 sections) and the audits R1–R4 / PLAN | done | — |
| 2 | Worktree + branch | done | `git worktree add /home/claude/wt-life -b work/life-sim origin/main` |
| 3 | Baseline run before any change | done | progress 109/109, journey 1474/0, flags 16/0, saves 156/0, `build-edge --check` exit 0, browser `p0b_unrecorded_win.py` 21/21 (ports 14700–14702) |
| 4 | Simulation core `js/lifesim/*` + `tests/lifesim_core.test.mjs` + `tools/lifesim-sim.mjs` | done | `node tests/lifesim_core.test.mjs` → 170 passed, 0 failed; `build-edge --check` exit 0; guard_lint 0 violations; preload 221/0; render_api 234/0; fallback_reasons 150/150 |
| 5 | 500-seed table | done | `docs/life-sim/data/sim-500.json` (124,084 simulated months, 0 unhealthy states) |
| 6 | Docs 00–05 | done | `docs/life-sim/00-STATE.md` … `05-TASKS.md` |
| 7 | Wave 2 (playable first year, 2D) | not started | first tasks: T3-03 ∥ T7-01, then T2-04 ∥ T7-02 (see `05-TASKS.md` §3) |

## Known gaps (do not present as finished)
- No UI: the mode cannot be played yet. The flag `lifesim` is NOT in `js/flags.js` yet (task T1-07).
- Balance targets B2, B5, B6 are out of range (the slice is too easy); B8 not measurable yet (`03-ECONOMY.md` §11).
- No 3D asset exists; no Blender on this machine (`04-VISUAL-3D.md` §9).
- A tracked file `tests/__pycache__/fakebackend.cpython-313.pyc` is rewritten by any Python test run — restore it with
  `git checkout -- tests/__pycache__/` before committing (or run with `PYTHONDONTWRITEBYTECODE=1`).

## How to resume
1. `cd /home/claude/wt-life && git status && git log --oneline -8`
2. `node tests/lifesim_core.test.mjs` (must be all-pass) and `node tools/build-edge.mjs --check` (exit 0).
3. Continue from the first row above that is not `done`; then follow `docs/life-sim/05-TASKS.md` wave order.

## Worker A — simulation (teams 2 + 3): branch `work/life-a`, worktree `/home/claude/wt-life-a`

Tasks T2-04 and T3-03. No push / PR / deploy. Order actually used: contract → golden fixture from the untouched one-file
`sim.js` → pure split → schema 2 features (the split had to come before the time system so the golden test could prove it).

| # | Step | Status | Evidence |
|---|---|---|---|
| A1 | `docs/life-sim/CONTRACT-story.md` (hook signature, before any code) | done | commit `65f7bba` |
| A2 | Golden fixture of schema 1 (2,400 lives, 8 full save texts) + `tests/lifesim_golden.test.mjs` | done | `9279d84`; written by the one-file `sim.js` of `f2d4b97` |
| A3 | Split `sim.js` → `sim/{month,work,credit,macro,goals,util}.js`, `sim.js` kept as facade | done | `d4422e8`; golden 2,400/2,400 identical, `lifesim_core` 170/0 at that commit |
| A4 | Schema 2: `time.js`, part-time, extra shifts, debt arrangement, story hook + `story` stream, migration 1 → 2, `sim/legacy.js` | done | `7db0065`; golden still 2,400/2,400 through the migration |
| A5 | `tests/lifesim_time.test.mjs` | done | 75 passed, 0 failed |
| A6 | `tests/lifesim_recovery.test.mjs` (arrangement, ledger invariants, migration, hook) | done | 90 passed, 0 failed |
| A7 | 500-seed tables with the new systems | done | `docs/life-sim/data/sim-500-s2.json` (36 months, 270,000 months, 0 unhealthy), `sim-500-s2-60m.json` (60 months) |
| A8 | Docs: `03-ECONOMY` §5, §11, §12 · `02-ARCHITECTURE` §3–5, §7, §11 · `01-GDD` §4, §12 · `05-TASKS` rows | done | this commit |

Last full run on this branch (all pure Node): `lifesim_core` 171/0 · `lifesim_golden` 30/0 · `lifesim_time` 75/0 ·
`lifesim_recovery` 90/0 · `saves` 156/0 · `progress` 109/109 · `preload` 221/0 · `render_api` 234/0 · `fallback_reasons` 150/150 ·
`flags` 16/0 · `node tools/build-edge.mjs --check` exit 0.

Files touched outside the worker's own list, each because the task required it (review these first):
- `js/lifesim/state.js` (team 1): `SCHEMA = 2`, new fields, `problems()` checks, `MIGRATIONS[1]`, `liabilities()` counts an arrangement.
- `js/lifesim/rng.js` (team 1): `STREAMS` gets `story` (append only).
- `js/lifesim/index.js` (team 1): new exports (`time`, `upgradeRules`, `legacy1`, `toSchema1`, `collapseWarning`, `arrangementDue`, `grossFor`, `RULES`, `rulesOf`, …).
- `js/lifesim/bots.js` (team 10): `steady` gives a block to people and repays an arrangement early; new `grinder`, `parttime`.
- `tests/lifesim_core.test.mjs` (team 10): 6 edits for the lead decision and schema 2 — an ended game is tested on a rules-1 life and a
  new check shows a rules-2 life continuing; the missed-payments check expects an arrangement; "newer schema" uses `SCHEMA + 1`;
  the migration-chain check runs 0 → 1 → 2; `bankruptPct` → `collapsePct`; the import scan walks sub-folders. 170 → 171 checks.

Known gaps / honest notes:
- Study and side project have no engine yet (T2-05, T2-06). `time.js` already costs them; a plan with `study` is accepted only
  when `state.study` exists and is not paused, `side` only with an active business in `state.assets`. Until then the only
  things that use time are the job, extra shifts, people, and story blocks.
- With nothing else to spend energy on, overwork costs little: the `grinder` bot ends ≈ ₪13–15K richer than `steady` after 36
  months while sitting at energy 0 (its extra shifts are then given up every month, so the gain is from the first months only).
  B8 (no dominant plan) stays open; B2, B5, B6 are unchanged by this work.
- A player who never works now lives on in growing debt (median net worth −₪136K at month 36, −₪245K at month 60 from a poor
  opening): the arrangement is re-spread again and again. Nothing caps it. Needs a design decision (T2-08 / T7-05).
- The lowered room rent of an arrangement (`ECON.arrangement.cheapRoom` ₪1,500) and its 5 % fee are new game assumptions, not tuned.

How to resume: `cd /home/claude/wt-life-a && git status && git log --oneline -8`, then the five commands of the "last full
run" line above.

## Worker C — brief v2 (board → life scene → board): branch `work/life-c`, worktree `/home/claude/wt-life-c`

Cut from `work/life-a` `450d491`. No push / PR / deploy. Story files (`story.js`, `content/events/*`, `content/people.js`,
`tests/lifesim_story.test.mjs`) belong to worker B (`work/life-b`) and were not touched. Brief v2: `0aa0e895-attachment.txt`.

| # | Step | Status | Evidence |
|---|---|---|---|
| C1 | Golden fixture of schema 2, recorded with the untouched `450d491` code | done | `fa3dffd`; `node tools/lifesim-golden2.mjs` → 1,500/1,500 |
| C2 | Schema 3 state + migration 2 → 3; month split into `tickOpen` / `tickClose` | done | `52a0ddf`; golden 1: 2,400/2,400, golden 2: 1,500/1,500 |
| C3 | `clock.js`, `board.js`, `flow.js`, `game.js`, `scenes/contract.js`, `scenes/shop.js`, `sim/business.js`, content | done | `d6f9346` |
| C4 | `tests/lifesim_clock.test.mjs` | done | 82 passed, 0 failed |
| C5 | `tests/lifesim_flow.test.mjs` | done | 68 passed, 0 failed |
| C6 | `tests/lifesim_shop.test.mjs`, `tools/lifesim-shop.mjs`, `data/shop-500.json` | done | 71 passed, 0 failed |
| C7 | Text driver `tools/lifesim-play.mjs` (automatic and `-i`) | done | run: seeds 7 rich (declined), 5 rich naive (bought, 3 months of results), 7 middle — exit 0, health check ✔ |
| C8 | Docs: `06-BRIEF-V2-DELTA`, `CONTRACT-scene`, `01` §2 / §11, `02` §9 / §12, `03` §15, `05` (v2 teams and stages), `CONTRACT-story` §7 | done | this commit |

Last full run on this branch (all pure Node, run one after another): `lifesim_core` 171/0 · `lifesim_golden` 30/0 ·
`lifesim_time` 75/0 · `lifesim_recovery` 90/0 · `lifesim_clock` 82/0 · `lifesim_flow` 68/0 · `lifesim_shop` 71/0 · `saves` 156/0 ·
`progress` 109/109 · `preload` 221/0 · `render_api` 234/0 · `fallback_reasons` 150/150 · `flags` 16/0 ·
`node tools/build-edge.mjs --check` exit 0 · `tests/guard_lint.py` 0 violations.
Not run here: every browser (Playwright) suite — nothing on this branch touches a page — and worker B's `lifesim_story`.

Mutation spot-checks (a guard was removed by `sed`, the suite run, the file restored; all were caught):

| Guard removed / rule broken | Caught by |
|---|---|
| `board.applyShort`: "this turn already applied" | `lifesim_flow` — 2 failures |
| `shop.apply`: "this decision id was already applied" | `lifesim_flow` — 2 failures |
| clock: a cycle half due exactly on the target day is skipped | `lifesim_clock` — 13 failures |
| clock: a processed item is not removed from the queue | `lifesim_clock` — crash (runaway guard) |
| a turn costs as many days as the dice show | `lifesim_flow` — 3 failures |
| `confirm` jumps back instead of going to `applying` | `lifesim_flow` — crash on the first played game |
| an inspection changes the true turnover | `lifesim_shop` — 1 failure |
| offers accepted ₪3,000 under the owner's lowest price | `lifesim_shop` — 2 failures |
| the odds ignore what a high counter-offer shows | `lifesim_shop` — 1 failure (calibration) |
| the shop generated from seed + day of landing | `lifesim_shop` — 1 failure (check added after the first run missed it) |
| the next monthly result of a shop drifts by a day | `lifesim_shop` — 1 failure |

Files touched outside the worker's new files, each because the task required it (review these first):
- `js/lifesim/state.js` (team 1): `SCHEMA = 3`, `FLOW_STATES`, `schema3Fields`, `MIGRATIONS[2]`, `assetsBook`, `netWorth` counts
  active assets at book value, `problems()` checks for the clock, the cycle, the board, the flow, scenes, assets, signals.
- `js/lifesim/rng.js` (team 1): `STREAMS` gets `board` (append only).
- `js/lifesim/sim/month.js` (v2 team 2): `tick` = `tickOpen` + `tickClose`; the clock day follows in month mode. No step moved.
- `js/lifesim/sim/legacy.js`: `toSchema2`; `toSchema1` goes through it. `js/lifesim/sim.js`, `index.js`: new exports.
- `js/lifesim/sim/goals.js`: the "living on your salary" streak does not count `X:business:*` as personal spending.
- `tests/lifesim_recovery.test.mjs`, `tests/lifesim_core.test.mjs`: schema numbers now read `L.SCHEMA` (7 assertions' texts and
  expected values; no check removed).
- `docs/life-sim/CONTRACT-story.md`: status line + §7 (additive).

Known gaps / honest notes:
- No screen, no 3D, no globe, no flag: the loop is played by tests and by the text driver only.
- **`work/life-a` moved while this branch was built**: it is now `ba0fdef` (worker B's story engine merged). This branch is
  still based on `450d491` and was NOT merged or rebased (not asked). A **trial merge** of `work/life-a` into a throw-away
  detached worktree (aborted and removed afterwards; no branch changed) gave: one conflict, in `docs/life-sim/PROGRESS.md`
  only (both sides appended a section — keep both); on the merged tree `lifesim_story` 109/0, `lifesim_core` 171/0,
  `lifesim_golden` 30/0, `lifesim_time` 75/0, `lifesim_recovery` 90/0, `lifesim_clock` 82/0, `lifesim_flow` 68/0,
  `lifesim_shop` 71/0. A probe on that tree played the board with the real `story.hook` (30 lives × 150 turns, 752 months):
  0 unhealthy states, every economy stream identical with and without the story, every save parses. Still owed after the
  real merge: a committed test that plays the board with `story.hook` and answers cards through `state.plan.event`, and
  story events that consume `state.signals` (`CONTRACT-story` §7).
- A debt arrangement while owning a shop: the books stay healthy, but there is no rule for the shop (not seized, not sold).
- An application for a job is a one-time request in the standing plan: it is sent once and removed. A UI must offer
  "keep applying" itself (the pilots re-send it every month).
- `tools/lifesim-play.mjs -i` needs a terminal; with piped input it stops at end of input without saving.
- The shop is expensive for an 18-year-old (see `06-BRIEF-V2-DELTA` §6, O-1) — measured, not decided.
- A tracked file `tests/__pycache__/fakebackend.cpython-313.pyc` is rewritten by Python test runs: run with
  `PYTHONDONTWRITEBYTECODE=1` (as done here) or restore it before committing.

How to resume: `cd /home/claude/wt-life-c && git status && git log --oneline -12`; run the seven `lifesim_*` suites and
`node tools/build-edge.mjs --check`; `node tools/lifesim-play.mjs --seed=5 --bg=rich --style=naive --capital=80000` to watch
the loop; then `docs/life-sim/05-TASKS.md` §3, stage 3 (visual proof) and stage 4 (board screen and the scene's light view).
