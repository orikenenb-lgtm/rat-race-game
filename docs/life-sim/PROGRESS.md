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
