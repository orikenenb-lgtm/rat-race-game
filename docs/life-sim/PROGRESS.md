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
`tests/lifesim_story.test.mjs`) belong to worker B and are not touched here.

| # | Step | Status | Evidence |
|---|---|---|---|
| C1 | Golden fixture of schema 2, recorded with the untouched `450d491` code | done | `fa3dffd`; `tools/lifesim-golden2.mjs` 1,500/1,500 |
| C2 | Schema 3 state + migration 2 → 3; month split into `tickOpen` / `tickClose` | done | `52a0ddf`; golden 1: 2,400/2,400, golden 2: 1,500/1,500 |
| C3 | `clock.js`, `board.js`, `flow.js`, `game.js`, `scenes/contract.js`, `scenes/shop.js`, `sim/business.js`, content | code written, smoke-run only | this commit |
| C4 | Tests `lifesim_clock`, `lifesim_flow`, `lifesim_shop` | next | — |
| C5 | Text driver `tools/lifesim-play.mjs` | next | — |
| C6 | Docs: `06-BRIEF-V2-DELTA`, `CONTRACT-scene`, updates to 01 / 02 / 05, `CONTRACT-story` §7 | next | — |

How to resume: `cd /home/claude/wt-life-c && git status && git log --oneline -8`; run the four existing suites
(`lifesim_core`, `_golden`, `_time`, `_recovery`) and `node tools/lifesim-golden2.mjs`; continue from the first row not `done`.
