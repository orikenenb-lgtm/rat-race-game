# 05 — TASK BOARD: "מסלול חיים"

Date 2026-11-29 · re-cut for **brief v2** (teams of v2 §3, stages of v2 §28) on branch `work/life-c`.
Roles: **מנהל ראשי** (vision, decisions between teams, the final result) · **מנהל פרויקט** (plan, dependencies, priorities,
integration, follow-up) · per team a **task manager** (defines, splits, reviews, accepts — by running the result, never on a
report alone) and **workers**.

How agents were really used so far (no number is inflated): waves 0–1 — one tech-lead agent, in sequence. Then **three
workers**, at most two at a time on this 2-core machine: worker A (simulation: time blocks, debt arrangement, the story hook —
`work/life-a`), worker B (story engine and content — `work/life-b`, in parallel with C), worker C (this branch: clock, board,
flow, scene contract, the shop's logic). Ten parallel teams were not run. Where one worker did both the building and the
checking of a task, the row says so; an independent review is still owed for those rows (§5 rule 4).

Status: ✅ done and verified by running · 🔨 built, awaiting an independent review · ⬜ not started · ⛔ blocked (reason given).

## 1. Teams (brief v2 §3) and their three duties

| # | Team (v2) | Was (v1) | Implementation | Content / assets / data | Review and tests |
|---|---|---|---|---|---|
| 1 | חקירה, ארכיטקטורה ושמירות | 1 | core modules, schema, storage, lobby wiring behind the flag | migration fixtures (golden schema 1, schema 2) | save / load / migration / recovery tests |
| 2 | לוח, זמן, תורות ומעברים | 3 (time, loop) | `clock.js`, `board.js`, `flow.js`, `game.js`, `time.js`, month halves | `content/calendar.js`, `content/board.js` | `lifesim_clock`, `lifesim_flow`, `lifesim_time` |
| 3 | דמויות, ריג ואנימציה | 4 | `view3d/character.js`, the character lab | character GLBs, clips, portraits, licences | lab checklist, animation checks (feet, joints, clothes, transitions) |
| 4 | סביבות, חומרים, תאורה ומצלמה | 5 | `view3d/{scene,loader,quality,camera}.js` | the six environments of v2 §8, shared kit (doors, windows, furniture, lights, signs) | budgets, disposal, camera-in-wall, context loss |
| 5 | אינטראקציות וסצנות משחק | — (new) | `scenes/contract.js`, `scenes/<id>.js`, `view3d/interact.js`, the light view | scene data: anchors, texts, per-scene sheet | `lifesim_shop`, scene e2e (no stuck, every blocked point explains itself, no exit that loses a decision) |
| 6 | כלכלה, נכסים ועסקים | 2 | `sim/*` (work, credit, macro, business, later study / property / fund) | `content/economy.js`, `content/scenes/shop.js` numbers, jobs | ledger tests, 500-seed tables, balance targets |
| 7 | סיפור, דיאלוגים וקשרים | 7 | `story.js` (the hook adapter), people memory | events, characters, opportunity texts, scene dialogue wording | story simulation (no absent cast, follow-ups), read-through |
| 8 | גלובוס והתקדמות | 6 + chapters of 3 | `view3d/globe.js`, the list view, `sim/goals.js`, chapters | country data, chapter goals (20–25 chapter frame) | 80 % rule, marker / cluster / keyboard tests |
| 9 | ממשק, יועץ, נגישות ומובייל | 8 + 9 | `ui/*`, `css/lifesim.css`, `advisor.js`, `ui/advisor.js` | Hebrew strings, answer rules | e2e desktop + phone, axe, keyboard, RTL, reduced motion, quota tests |
| 10 | בדיקות, אבטחה וביצועים | 10 | harness rows, probes, pilots (`tools/lifesim-pilot.mjs`) | fixtures, budgets | regression matrix, perf probes, mutation spot-checks, release checklist |

Task ids of the first plan (`T1-…` … `T10-…`) are kept as they are in §4 — they are referenced by commits and documents.
Their **team number is the v1 number**; the column "v2 team" in the mapping below says who owns them now. New tasks of
brief v2 are `V<team>-<nn>` with the v2 team number.

| v1 ids | v2 team |
|---|---|
| `T1-*` | 1 |
| `T2-*` | 6 |
| `T3-01…03` (time, loop) | 2 · `T3-04`, `T3-05` (near goal, chapter 2) → 8 |
| `T4-*` | 3 |
| `T5-*` | 4 |
| `T6-*` | 8 |
| `T7-*` | 7 |
| `T8-*`, `T9-*` | 9 |
| `T10-*` | 10 |

## 2. File ownership (no file has two owners; a wave never has two tasks on one file)

Team numbers in this table are the **v1** numbers unless a row says "v2 team".

| Path | Owner team | Others |
|---|---|---|
| `js/lifesim/{rng,money,ledger,state,storage,index}.js` | 1 | read-only |
| `js/lifesim/sim.js` → split in wave 2 into `sim/{month,work,credit,macro,goals}.js` | 2 (goals: 3) | request changes through the owner |
| `js/lifesim/content/{economy,jobs}.js`, `content/{study,business,property,fund}.js` | 2 | — |
| `js/lifesim/content/openings.js`, `content/events/*`, `content/people.js`, `story.js` | 7 | 2 reviews numbers |
| `js/lifesim/opening.js` | 3 | 7 supplies data |
| `js/lifesim/time.js`, `content/chapters/*` | 3 | — |
| `js/lifesim/{clock,board,flow,game}.js`, `content/{calendar,board}.js`, `sim/month.js` | v2 team 2 | a scene registers its clock handlers through `game.js` |
| `js/lifesim/scenes/contract.js`, `scenes/<id>.js`, `content/scenes/<id>.js` (texts: with v2 team 7; numbers: with v2 team 6), `docs/life-sim/CONTRACT-scene.md` | v2 team 5 | 3D and UI teams read the contract, never the instance |
| `js/lifesim/sim/business.js` | v2 team 6 | — |
| `tools/lifesim-{pilot,shop,play,golden2}.mjs`, `tests/lifesim_{clock,flow,shop}.test.mjs`, `tests/fixtures/lifesim/*` | v2 team 10 (each team adds its own suite file) | — |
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

## 3. Stages (brief v2 §28) — at most 2 workers at a time on 2 cores; browser suites strictly one at a time

| Stage (v2 §28) | Content | Tasks, in order (∥ = may run in parallel) | State |
|---|---|---|---|
| 1 — חקירה, גיבוי, ענף, מדידות | system map, restore point, baseline | T1-01, T1-02 | ✅ |
| 2 — מנוע זמן, מצבי משחק, חוזי סצנות | the day clock next to the month economy, the ten flow states, the scene contract, schema 3 | (T1-03…06, T2-01…04, T3-01…03 before it) → V1-01 → V2-01 ∥ V5-01 → V2-02 → V2-03 | 🔨 built on `work/life-c`, awaiting review |
| 3 — הוכחת היתכנות חזותית | one character, one environment (street + shop), light, camera, one interaction; **measure before expanding**; the camera trial of v2 §10 (isometric / fixed / third person) and the control trial of v2 §12 | V4-01 ∥ V3-01 → V4-02 (camera trial) → V5-03 (one interaction point wired to the contract) → V10-02 (measurements) | ⬜ — V3-01 ⛔ tooling (no Blender here, O-6) |
| 4 — סצנת החנות המלאה, מחוברת ללוח, לכלכלה ולשמירה | logic ✅ here; the app shell and the board screen; the light view of the scene; then the 3D scene on the same contract | V5-02 (logic) ✅🔨 → V6-01 🔨 → T8-01 → V9-01 (board screen) ∥ V9-02 (scene light view) → T1-07 (flag) → V5-04 (3D scene) → V10-03 (e2e path) | logic 🔨, screens ⬜ |
| 5 — בדיקת משחק חוזר | is the scene still interesting the third time? repetition and delays; pace of the board (O-3) | V10-04 (three plays per background, timed, notes) → V5-05 (variation: owner types, second and third offers) → V2-04 (tune `turnDays`, ring) | ⬜ |
| 6 — השנה הראשונה | background, home, work, family, dream, business, advisor | T7-01…04 (worker B) ∥ V4-03 (home, workplace) → V5-06 (home and work scenes on the contract) → T2-05 (study) → T3-04 (near goal) → T9-02, T9-03 → T2-08 (balance pass incl. the shop and the board squares) | T7-01…03 in work on `work/life-b` |
| 7 — גלובוס, יעדים, מעבר פרקים | list view first, then the globe; chapter 2 | T6-01 → T3-05 → T6-02 | ⬜ |
| 8 — הרחבת תוכן וסביבות | more scenes and environments on the shared kit and the same contract | V4-04 (first flat, meeting place) ∥ V5-07 (bank, job interview as level B; one level C chapter) → T2-07 → T7-05, T7-06 | ⬜ |
| 9 — אינטגרציה, אבטחה, נגישות, ביצועים | full regression with the flag off and on, a11y, perf budgets on named devices | T8-03 → T10-04 → T10-05 → V10-05 (security review: saves, no secrets, O-5) | ⬜ |
| 10 — מסירה לבדיקה | a working version, the eight answers of v2 §30 in Hebrew | T1-08 → T10-06 | ⬜ |

Do not start stage 5 before stage 4 is playable on a screen; do not copy the scene (stage 8) before stage 5 judged it.

## 4. Tasks

The v2 tasks come first. The tables after them are the first plan, under their **v1** team headings (mapping in §1).

### Tasks of brief v2 (ids `V<v2 team>-<nn>`)

| Id | Manager / worker | Goal | Depends | Input → output | Files (owned) | Acceptance | Tests | Status · blockers |
|---|---|---|---|---|---|---|---|---|
| V1-01 | M1 / worker C | Schema 3: clock, cycle, plan, board, flow, scenes, assets, signals; migration 2 → 3; golden record of schema 2 taken **before** the change | T2-04, T3-03 | schema-2 saves → schema-3 saves, nothing lost | `state.js`, `rng.js` (`board` stream), `sim/legacy.js` (`toSchema2`), `tools/lifesim-golden2.mjs`, `tests/fixtures/lifesim/golden-schema2.json` | six real schema-2 saves load, are byte-identical under `toSchema2`, and continue for 12 months exactly as schema 2 would | `lifesim_clock` G; `lifesim_golden` 30/0; `lifesim_recovery` 90/0 | 🔨 built and tested by worker C — review owed |
| V2-01 | M2 / worker C | The central clock in days; the month split into pay day / bills day with `tick()` unchanged; scheduled items; preview; summary | V1-01 | `advance(state, days)` | `clock.js`, `content/calendar.js`, `sim/month.js` (`tickOpen`, `tickClose`) | any split of a period = one jump; nothing due is skipped or processed twice; 1,500 schema-2 and 2,400 schema-1 golden lives identical | `lifesim_clock` 82/0 | 🔨 review owed |
| V2-02 | M2 / worker C | The life board: ring, three levels, dice for circumstances, short squares through the ledger | V2-01 | `rollTurn`, `applyShort` | `board.js`, `content/board.js` | a turn is 5 days whatever the dice; only the `board` stream moves; a square pays once | `lifesim_flow` D, E, G | 🔨 review owed |
| V2-03 | M2 / worker C | The flow state machine (ten states), atomic dispatch, unique ids, resume after load, the standing plan, board-level decisions | V2-02, V5-01 | `dispatch`, `allowed`, `resume` | `flow.js`, `game.js` | wrong-state actions change nothing; no double roll / purchase / charge / reward; reload after every action gives the same final state; an engine error commits nothing | `lifesim_flow` 68/0 | 🔨 review owed |
| V2-04 | M2 / — | Tune the pace (`turnDays`), the ring, the mix of squares after stage 5 | V10-04 | play notes → constants | `content/calendar.js`, `content/board.js` | written reason for each change; the 500-seed tables re-run | tables | ⬜ · needs O-3 |
| V5-01 | M5 / worker C | The scene contract, in code and in prose, before any scene or view | — | — | `scenes/contract.js`, `docs/life-sim/CONTRACT-scene.md` | `checkView` / `checkProposal` reject every violation listed in the contract; a module that does not follow it cannot be defined | `lifesim_flow` I; `lifesim_shop` B | 🔨 review owed (the 3D and UI teams should read it first) |
| V5-02 | M5 / worker C | The reference scene's logic: generated once; questions; five inspections; the advisor; bargaining with honest odds; buy / check more / counter / walk away; coming back; explained changes; the follow-up | V5-01, V2-01 | seed → instance → decisions → ledger | `scenes/shop.js`, `content/scenes/shop.js` | brief v2 §13, all 12 steps as logic; refresh and re-entry change nothing | `lifesim_shop` 71/0 | 🔨 review owed; texts need team 7's read-through |
| V5-03 | M5 / — | One interaction point of the 3D proof wired to the contract (the owner: `talk`) | V4-01, V5-01 | a point → `dispatch` | `view3d/interact.js` | selecting the point and pressing the plain button do the same thing | scene e2e | ⬜ |
| V5-04 | M5 / — | The full 3D shop scene on the contract: all anchors, blocked points with their reason, transitions, `sceneFailed` → light view | V9-02, V4-02, V3-01 | — | `view3d/scenes/shop.js` | brief v2 §29 for the scene; no stuck spot; no camera in a wall | `lifesim_scene_e2e.py` | ⬜ · ⛔ behind V3-01 for the character |
| V5-05 | M5 / — | Variation after the replay test: wording per owner type, second and third offers that do not feel the same | V10-04 | — | `content/scenes/shop.js` | the third visit is still read, not skipped (play notes) | read-through | ⬜ |
| V5-06 | M5 / — | Home and workplace as scenes (level B) on the contract | V4-03 | — | `scenes/{home,work}.js` | the background changes the home scene, not only the balance (v2 §16) | scene tests | ⬜ |
| V5-07 | M5 / — | Bank and job interview (level B); one level C chapter with its own save points | V5-06 | — | `scenes/*.js` | a level C scene can be left and resumed between its steps | scene tests | ⬜ |
| V6-01 | M6 / worker C | Owning the first shop: asset at cost, monthly result through the ledger, hidden facts on their days, seller's instalments, the owner's time, closing | V5-02 | — | `sim/business.js` | 24 months: every result once and on its day; the ledger's turnover equals the shop's total; the table's "truth" is what the running shop delivers | `lifesim_shop` K, L | 🔨 review owed; no rule yet for a collapse while owning a shop |
| V6-02 | M6 / — | Balance target for the shop and the board squares; decide O-1 (who can afford it) | O-1 | table → constants | `content/scenes/shop.js`, `content/board.js` | a written target and the table inside it | `tools/lifesim-shop.mjs` | ⬜ · needs the owner |
| V3-01 | M3 / — | Character v0 with the animations the shop needs (walk, stop, turn, talk / listen, inspect a paper, restrained reactions), one movement method | owner decision O-6 | — | as T4-02 / T4-03 | lab checklist | lab | ⛔ no Blender on this machine |
| V4-01 | M4 / — | The street + shop environment, greybox to scale with the anchors of `CONTRACT-scene` §7 | V5-01 | — | `view3d/scene.js`, `assets/lifesim/env/street-shop/*` | every anchor exists; budgets of `04` §6 at the low tier | budget readout | ⬜ |
| V4-02 | M4 / — | Camera trial: isometric vs. fixed vs. third person on the street + shop; choose by control, phone, readability, cost | V4-01 | three short builds → a decision note | `view3d/camera.js`, `docs/life-sim/04-VISUAL-3D.md` | a written choice with measurements on a named device | notes + probe | ⬜ |
| V4-03 | M4 / — | Parents' room and first workplace | V4-02 | — | `assets/lifesim/env/*` | as V4-01 | budget readout | ⬜ |
| V4-04 | M4 / — | First flat and a business-meeting place | V4-03 | — | same | same | same | ⬜ |
| V9-01 | M9 / — | The board screen: date, cash, the plan, what the next turn costs, the open offer, the time summary | T8-01, V2-03 | `boardView` → screen | `ui/board.js` | playable with keyboard and at 390 × 844; the days a turn costs are visible before rolling | `lifesim_e2e.py` | ⬜ |
| V9-02 | M9 / — | The scene's light view: `facts` + `actions` + the confirmation sheet + the dialogue sheet — the accessible way to play any scene | V9-01, V5-01 | `sceneView` → screen | `ui/scene.js` | the whole shop scene playable without 3D; every blocked action reads its reason | `lifesim_e2e.py`, axe | ⬜ |
| V10-01 | M10 / worker C | Pilots, the text driver, the shop table, mutation spot-checks of the guards | V2-03, V5-02 | — | `tools/lifesim-{pilot,play,shop}.mjs` | the loop of v2 §27 "מסלול מלא" runs in a terminal incl. save and load; removing a guard fails a test | `node tools/lifesim-play.mjs`; mutation runs recorded in `PROGRESS.md` | ✅ run by worker C |
| V10-02 | M10 / — | Measurements of the visual proof: fps, load time, memory over 20 scene entries, on named hardware | V4-01 | — | `tests/lifesim_perf_probe.py` | numbers with browser, device, tier; emulation never called a phone | probe | ⬜ |
| V10-03 | M10 / — | Browser path: opening → board → scene → decision → save → reload → continue, desktop and phone viewport | V9-02, T1-07 | — | `tests/lifesim_e2e.py` | the path of v2 §27 on a screen | the suite | ⬜ |
| V10-04 | M10 / — | Replay test (v2 §28 stage 5): the scene three times per background, timed | V9-02 | play notes | `docs/life-sim/data/replay-notes.md` | a list of repetitions and delays, each with a fix or a reason | — | ⬜ |
| V10-05 | M10 / — | Security review of the mode: saves, no secrets, what ranked play would need (O-5) | T1-07 | — | `docs/life-sim/07-SECURITY.md` | every item of v2 §25 answered for the local mode | review | ⬜ |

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
