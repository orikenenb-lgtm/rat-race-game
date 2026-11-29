# 05 — TASK BOARD: "מסלול חיים"

Date 2026-11-29 · Branch `work/life-sim`. Roles: **מנהל ראשי** (vision, decisions between teams) · **מנהל פרויקט** (waves,
dependencies, integration) · per team a **manager** (defines, reviews, accepts — by running the result, never on a report
alone) and **workers**. Agents were not run as ten parallel teams in this wave: one tech-lead agent did waves 0 and 1 in
sequence and says so here.

Status: ✅ done and verified by running · 🔨 in progress · ⬜ not started · ⛔ blocked (reason given).

## 1. Teams (brief §3) and their three duties

| # | Team | Manager | Implementation | Content / data / assets | Verification |
|---|---|---|---|---|---|
| 1 | Code research, architecture, saves | M1 | core modules, storage, lobby wiring | schema, migration fixtures | save / load / migration tests |
| 2 | Economy, credit, balance | M2 | formulas in `sim/*` | `content/economy.js`, jobs, loans, assets | ledger tests, 500-seed tables |
| 3 | Time, progress, game loop | M3 | month plan, time blocks, chapters | chapter goals data | loop and 80 % tests, first-10-minutes timing |
| 4 | Human characters, rig, animation | M4 | `view3d/character.js`, lab | character GLBs, clips, portraits | lab checklist, charlab e2e |
| 5 | 3D environments, light, art | M5 | `view3d/scene.js`, loaders | six scenes, stills, lightmaps | budgets, disposal test |
| 6 | Globe, countries, assets | M6 | `view3d/globe.js`, list view | country data, simplified shapes | marker / cluster / keyboard tests |
| 7 | Story, relationships, emotion | M7 | event engine, people memory | events, characters, opportunity texts | story simulation (no absent cast, follow-ups) |
| 8 | UI, mobile, Hebrew, accessibility | M8 | `ui/*`, `css/lifesim.css` | Hebrew strings | e2e desktop + phone, axe, keyboard |
| 9 | Advisor, data, service security | M9 | advisor UI, topics | answer rules | quota tests, "sees only allowed data" test |
| 10 | Tests, performance, integration | M10 | harness rows, probes | fixtures, budgets | regression matrix, perf probes, release checklist |

## 2. File ownership (no file has two owners; a wave never has two tasks on one file)

| Path | Owner team | Others |
|---|---|---|
| `js/lifesim/{rng,money,ledger,state,storage,index}.js` | 1 | read-only |
| `js/lifesim/sim.js` → split in wave 2 into `sim/{month,work,credit,macro,goals}.js` | 2 (goals: 3) | request changes through the owner |
| `js/lifesim/content/{economy,jobs}.js`, `content/{study,business,property,fund}.js` | 2 | — |
| `js/lifesim/content/openings.js`, `content/events/*`, `content/people.js`, `story.js` | 7 | 2 reviews numbers |
| `js/lifesim/opening.js` | 3 | 7 supplies data |
| `js/lifesim/time.js`, `content/chapters/*` | 3 | — |
| `js/lifesim/advisor.js`, `ui/advisor.js` | 9 | — |
| `js/lifesim/bots.js`, `tools/lifesim-sim.mjs`, `tests/lifesim_*.test.mjs`, `tests/lifesim_*.py` | 10 (each team adds its own suite file) | — |
| `js/lifesim/ui/**` (except `ui/advisor.js`), `css/lifesim.css` | 8 | — |
| `js/lifesim/view3d/{character,lab}.js`, `assets/lifesim/char/**`, `blender/lifesim_char_*.py` | 4 | — |
| `js/lifesim/view3d/{scene,loader,quality}.js`, `assets/lifesim/env/**`, `blender/lifesim_env_*.py` | 5 | — |
| `js/lifesim/view3d/globe.js`, `ui/countries.js`, `content/countries/*`, `assets/lifesim/globe/**` | 6 | — |
| `js/flags.js`, `js/lobby.js`, `js/saves.js`, `js/account.js`, `tests/run_all.sh`, `ATTRIBUTION.md`, `index.html` | 1 (single integration task per wave, T1-07) | nobody else edits them |
| **Pinned, nobody edits**: `js/engine.js`, `achievements.js`, `life.js`, `money.js`, `rng.js`, `practice.js`, `history.js`, `data/tax.js`, `finance/*`, `systems/*`, `worlds/*`, `supabase/**` | — | `node tools/build-edge.mjs --check` in every task's tests |

Interface contracts between teams: the `choice` object and `view(state)` (`02` §4), the event format (`01` §7), the 3D view
model (`02` §9), the save wrapper (`02` §7). A contract changes only through its owner, with a schema or rules bump.

## 3. Waves (sized for 2 cores: at most 2 workers at a time; browser suites strictly one at a time)

- **Wave 0 — research and protection** ✅ (this run)
- **Wave 1 — design + simulation core** ✅ (this run)
- **Wave 2 — playable first year, 2D** : T3-03 ∥ T7-01 → T2-04 ∥ T7-02 → T8-01 ∥ T7-03 → T8-02 ∥ T9-02 → T1-07 → T10-02
- **Wave 3 — depth and balance** : T2-05 ∥ T3-04 → T2-06 ∥ T7-04 → T2-08 → T10-03
- **Wave 4 — character and scenes** : T4-01 ∥ T5-01 → T4-02 (⛔ tooling) → T4-03 ∥ T5-02 → T5-03 → T10-04
- **Wave 5 — globe, chapter 2, expansion** : T6-01 ∥ T3-05 → T6-02 → T2-07 → T7-05
- **Wave 6 — integration and hand-over** : T1-08 → T10-05 → T10-06

## 4. Tasks

### Team 1 — code, architecture, saves

| Id | Manager / worker | Goal | Depends | Files | Acceptance | Tests | Status |
|---|---|---|---|---|---|---|---|
| T1-01 | M1 / tech lead | Map the system against the brief; verify the §5 unlock bug | — | `docs/life-sim/00-STATE.md` | every brief section mapped with file references; §5 verdict backed by a run | `progress.test.mjs` 109/109; `p0b_unrecorded_win.py` 21/21 | ✅ |
| T1-02 | M1 / tech lead | Architecture: boundaries, models, ledger, saves, integration, tests | T1-01 | `02-ARCHITECTURE.md` | every entity of brief §18 has a shape; no pinned file in the plan | review | ✅ |
| T1-03 | M1 / tech lead | Seeded streams, agorot money | — | `js/lifesim/rng.js`, `money.js` | streams by name; exact integer math | `lifesim_core` A | ✅ |
| T1-04 | M1 / tech lead | State, validation, migration table | T1-03 | `js/lifesim/state.js` | `problems()` catches book / state mismatch; migration chain | `lifesim_core` F | ✅ |
| T1-05 | M1 / tech lead | Ledger | T1-03 | `js/lifesim/ledger.js` | balanced entries, unique month keys, compaction | `lifesim_core` D | ✅ |
| T1-06 | M1 / tech lead | Saves: checksum, backup, recovery, own keys | T1-04 | `js/lifesim/storage.js` | save → load → continue identical; no silent reset | `lifesim_core` F | ✅ |
| T1-07 | M1 / W1a | Wire the mode behind the flag | T8-01 | `js/flags.js`, `js/lobby.js`, `js/saves.js`, `js/account.js`, `tests/run_all.sh` | flag off: zero simulator bytes loaded, lobby unchanged (screenshot diff); flag on: card opens the mode; account deletion removes `rr2-life:*`; eviction never does | `flags.test.mjs`, `account_local.test.mjs`, `lobby_smoke.py`, `preload.test.mjs`, `build-edge --check` | ⬜ |
| T1-08 | M1 / W1b | Export / import a life as a file; schema-2 migration with fixture | wave 3 schema | `storage.js`, `tests/fixtures/lifesim/*` | an exported life imports on a clean profile and continues identically | `lifesim_saves.test.mjs` | ⬜ |

### Team 2 — economy, credit, balance

| Id | Manager / worker | Goal | Depends | Files | Acceptance | Tests | Status |
|---|---|---|---|---|---|---|---|
| T2-01 | M2 / tech lead | Economy document with marked assumptions and measurable targets | — | `03-ECONOMY.md` | every built number matches `content/economy.js`; targets have a measure | review against the file | ✅ |
| T2-02 | M2 / tech lead | Month tick: pay slip, bills by priority, overdraft, unpaid bills, macro | T1-05 | `js/lifesim/sim.js`, `content/economy.js`, `content/jobs.js` | books balance every month; macro reaches loans, prices, hiring, raises | `lifesim_core` C, D | ✅ |
| T2-03 | M2 / tech lead | Amortising prime-linked loan, missed payment, early repayment, bank checks | T2-02 | `js/lifesim/sim.js` | principal and interest are separate lines; refused loan creates nothing | `lifesim_core` E | ✅ |
| T2-04 | M2 / W2a | Split `sim.js` into `sim/*` with no outcome change; collapse → arrangement instead of a stop | T2-03 | `js/lifesim/sim/*` | byte-identical states for 200 seeds before / after the split; an arrangement keeps the life going | golden-state test; `lifesim_core` | 🔨 built on `work/life-a`, awaiting review: `lifesim_golden` 30/0 (2,400 lives = 200 seeds × 3 × 4 players, identical), `lifesim_recovery` 90/0, `lifesim_core` 171/0 |
| T2-05 | M2 / W2b | Study track | T3-03 | `content/study.js`, `sim/study.js` | tuition in the ledger; needs blocks; no promised job | `lifesim_economy.test.mjs` | ⬜ |
| T2-06 | M2 / W2a | First business (the stand): turnover vs profit vs cash flow, stock, partner | T7-03 | `content/business.js`, `sim/business.js` | the three figures reconcile with the ledger; four outcome bands reachable | `lifesim_economy.test.mjs`; 500-seed run | ⬜ |
| T2-07 | M2 / W2b | First property and index fund | T2-06 | `content/property.js`, `content/fund.js`, `sim/assets.js` | sale removes the asset and its income; unrealised gain never reaches income | `lifesim_assets.test.mjs` | ⬜ |
| T2-08 | M2 / W2a | Balance pass to targets B2, B5, B6, B8 | T2-05, T2-06, T3-04 | `content/economy.js` (`rules` bump), `docs/life-sim/data/*` | every target of `03` §11 in range, or a written reason | `tools/lifesim-sim.mjs` tables committed | ⬜ |

### Team 3 — time, progress, loop

| Id | Manager / worker | Goal | Depends | Files | Acceptance | Tests | Status |
|---|---|---|---|---|---|---|---|
| T3-01 | M3 / tech lead | GDD: loop, first ten minutes, chapters, 80 % rule | — | `01-GDD.md` | each loop step names its engine call | review | ✅ |
| T3-02 | M3 / tech lead | Age-18 opening generator; chapter-1 goals; 80 % rounded up | T1-04 | `js/lifesim/opening.js`, goals in `sim.js` | 9 templates reachable; independence of personal attributes; opens once | `lifesim_core` B, H | ✅ |
| T3-03 | M3 / W3a | Time blocks and energy in the month plan | T2-04 | `js/lifesim/time.js`, `content/chapters/ch1.js` | impossible plans rejected with a reason; energy effects are only the two printed ones | `lifesim_time.test.mjs` | 🔨 built on `work/life-a`, awaiting review: `lifesim_time` 75/0 |
| T3-04 | M3 / W3a | Near-goal selector; first-10-minutes script | T8-02 | `js/lifesim/goals_near.js` | a near goal always exists and is 2–6 months away for the steady bot | sim metric | ⬜ |
| T3-05 | M3 / W3b | Chapter 2 with track goals ("best k of n") and the transition | T2-06 | `content/chapters/ch2.js` | chapter 2 opens once, nothing is removed, play continues after reload | `lifesim_chapters.test.mjs` | ⬜ |

### Team 4 — human character

| Id | Manager / worker | Goal | Depends | Files | Acceptance | Tests | Status |
|---|---|---|---|---|---|---|---|
| T4-00 | M4 / tech lead | Honest plan: quality, sources, licences, rig, budgets, lab spec | — | `04-VISUAL-3D.md` | states what cannot be promised | review | ✅ |
| T4-01 | M4 / W4a | Character lab with a code-made mannequin | T8-01 | `js/lifesim/view3d/lab.js`, `character.js` | cameras, lights, tiers, readouts, disposal work with no asset | `lifesim_charlab_e2e.py` | ⬜ |
| T4-02 | M4 / W4b | Base character v0 through the pipeline | T4-01, **owner decision D3 (tooling)** | `blender/lifesim_char_*.py`, `assets/lifesim/char/*`, `ATTRIBUTION.md` rows (via T1-07 owner) | passes the lab checklist at the low tier; every file has source + licence | lab checklist with screenshots | ⛔ no Blender on this machine |
| T4-03 | M4 / W4a | Idle (breath, blink, gaze), sit, stand, walk, type; three postures | T4-02 | `assets/lifesim/anim/*`, `character.js` | no foot sliding, no poke-through in the lab clips | lab checklist | ⬜ |
| T4-04 | M4 / W4b | Face presets, skin tones, hair, builds, outfits, age bands; 2D portraits | T4-03 | `assets/lifesim/char/*`, `assets/lifesim/portrait/*` | appearance never read by the simulation (import-scan test) | `lifesim_core` C scan extended | ⬜ |

### Team 5 — environments

| Id | Manager / worker | Goal | Depends | Files | Acceptance | Tests | Status |
|---|---|---|---|---|---|---|---|
| T5-01 | M5 / W5a | Scene loader: one scene alive, progressive load, disposal, context loss | T8-01 | `js/lifesim/view3d/{scene,loader,quality}.js` | 20 scene switches return `renderer.info.memory` to baseline | `lifesim_scene_e2e.py` | ⬜ |
| T5-02 | M5 / W5b | `room-family` and `work-service` with baked light and story props; stills | T5-01, D3 | `blender/lifesim_env_*.py`, `assets/lifesim/env/*` | within the low and mid budgets of `04` §6 | budget readout in the lab | ⬜ |
| T5-03 | M5 / W5a | `room-rent`, `street`, `bank-desk`, `first-business` | T5-02 | same | same | same | ⬜ |

### Team 6 — globe, countries, assets

| Id | Manager / worker | Goal | Depends | Files | Acceptance | Tests | Status |
|---|---|---|---|---|---|---|---|
| T6-01 | M6 / W6a | Country and asset list view with real state (the non-3D alternative first) | T2-06 | `js/lifesim/ui/countries.js`, `content/countries/home.js` | every figure on a card equals a ledger sum | `lifesim_globe.test.mjs` | ⬜ |
| T6-02 | M6 / W6b | 3D globe: rotate (touch, mouse, keys), bounded zoom, pick a country, markers, clusters | T6-01, T5-01 | `js/lifesim/view3d/globe.js`, `assets/lifesim/globe/*` | page zoom not disabled; gestures only on the canvas; list one tap away | `lifesim_globe_e2e.py` (phone + desktop) | ⬜ |

### Team 7 — story, relationships

| Id | Manager / worker | Goal | Depends | Files | Acceptance | Tests | Status |
|---|---|---|---|---|---|---|---|
| T7-00 | M7 / tech lead | Opening templates and dreams (data); event format; character table | — | `content/openings.js`, `01-GDD.md` §5–8 | 3 × 3 templates, no trait tied to class | `lifesim_core` B | ✅ |
| T7-01 | M7 / W7a | Event engine: eligibility, cast, memory, follow-ups, quiet periods, own stream | T2-04 | `js/lifesim/story.js` | story draws never move `macro` / `job` / `shock` | `lifesim_story.test.mjs` | ⬜ |
| T7-02 | M7 / W7b | Six recurring characters with memory and three turns each | T7-01 | `content/people.js` | a departed character is never cast | story simulation, 2,000 seeds | ⬜ |
| T7-03 | M7 / W7a | The chapter-1 opportunity `opp_stand` (5 stages) and `opp_course` | T7-02 | `content/events/opp_*.js` | preparation, partial information, choice, result, continuation all reachable | story simulation | ⬜ |
| T7-04 | M7 / W7b | 12 base events + 6 follow-ups, written and wired to the economy | T7-03 | `content/events/ch1_*.js` | ≤ ⅓ negative; ≥ 35 % quiet months; each has a non-money choice where a person asks | story simulation + human read-through | ⬜ |
| T7-05 | M7 / W7a | `opp_city`; collapse and comeback storyline | T2-04 | `content/events/*` | a collapsed life continues | story simulation | ⬜ |
| T7-06 | M7 / W7b | Gender form for Hebrew text | T8-02 | `content/**` strings, `ui/text.js` | no masculine-only sentence when the feminine form is chosen | string lint | ⬜ |

### Team 8 — UI, mobile, Hebrew, accessibility

| Id | Manager / worker | Goal | Depends | Files | Acceptance | Tests | Status |
|---|---|---|---|---|---|---|---|
| T8-01 | M8 / W8a | App shell: opening flow, status screen, month plan, end-of-month summary, save indicator, recovery screen | T2-04 | `js/lifesim/ui/{app,opening,status,plan,summary,recover}.js`, `css/lifesim.css` | a 12-month life playable with keyboard only and at 390 × 844; status bar ≤ 96 px | `lifesim_e2e.py` | ⬜ |
| T8-02 | M8 / W8b | Decision sheet (the six fixed parts), ledger view, loan sheet | T8-01 | `ui/{sheet,ledger,loan}.js` | every number comes from `view()` or the ledger; focus never starts on the primary action | `lifesim_e2e.py`, axe | ⬜ |
| T8-03 | M8 / W8a | States: loading, error, empty, storage full, reduced motion, skip animation | T8-02 | `ui/*` | each state reachable in a test | `lifesim_e2e.py` | ⬜ |

### Team 9 — advisor

| Id | Manager / worker | Goal | Depends | Files | Acceptance | Tests | Status |
|---|---|---|---|---|---|---|---|
| T9-01 | M9 / tech lead | Quota semantics and rule-based answers for 3 topics | T1-04 | `js/lifesim/advisor.js` | double click, failure and timeout burn nothing; never negative | `lifesim_core` G | ✅ |
| T9-02 | M9 / W9a | Advisor sheet: wording, quota, explicit button, 8 s timeout path, free rules help | T8-02 | `ui/advisor.js` | pressing twice consumes one; closing consumes none | `lifesim_e2e.py` advisor cases | ⬜ |
| T9-03 | M9 / W9a | Topics for study, business, property; "sees only allowed data" proof | T2-06 | `advisor.js` | the advisor module cannot import `rng.js` or read `state.rng` (scan + proxy test) | `lifesim_advisor.test.mjs` | ⬜ |

### Team 10 — tests, performance, integration

| Id | Manager / worker | Goal | Depends | Files | Acceptance | Tests | Status |
|---|---|---|---|---|---|---|---|
| T10-01 | M10 / tech lead | Core suite and the many-seeds tool | T2-03 | `tests/lifesim_core.test.mjs`, `tools/lifesim-sim.mjs`, `js/lifesim/bots.js` | 500 seeds, health check every month, tables | 170 passed, 0 failed | ✅ |
| T10-02 | M10 / W10a | Browser path test + regression rows | T1-07 | `tests/lifesim_e2e.py`, `tests/run_all.sh` rows (through T1-07's owner) | opening → 12 months → chapter opened → reload → continue, desktop and phone viewport | the suite itself; tier 0 + 1 of `run_all.sh` | ⬜ |
| T10-03 | M10 / W10b | Dominance report | T2-08 | `tools/lifesim-sim.mjs --dominance` | report committed; B8 judged | tool run | ⬜ |
| T10-04 | M10 / W10a | Performance: before / after, budgets, scene switches, context loss, rotation, return from background | T5-02 | `tests/lifesim_perf_probe.py`, `tests/perf_budgets.json` (new ids only) | numbers recorded with browser, hardware, resolution, tier; real devices named | probe runs | ⬜ |
| T10-05 | M10 / W10b | Full regression of the board game with the flag off and on | T1-07 | — | no new failure against the `797f290` baseline | `tests/run_all.sh --tier=2` | ⬜ |
| T10-06 | M10 / W10a | Hand-over: run guide, test results, limits, restore guide, asset and licence list | all | `docs/life-sim/06-HANDOVER.md` | the eight points of brief §23 answered in Hebrew | review | ⬜ |

## 5. Definition of done for any task

1. Its tests were run and the counts are written in the task row and in `PROGRESS.md`.
2. `node tests/lifesim_core.test.mjs` and `node tools/build-edge.mjs --check` pass.
3. Only files the task owns changed (`git diff --stat` in the review).
4. A reviewer who did not write the code ran the result.
5. One commit per logical step; nothing pushed without the owner's approval.
