# 00 — STATE: the system as it is, measured against the owner brief

Date 2026-11-29 · Branch `work/life-sim` from `origin/main` `797f290` (production) · Phase א of the brief (§22).
This document maps the existing game to the 24 sections of the brief. It reuses the audits of 2026-11-28
(`/home/claude/audit/R1…R4`, `PLAN.md`; in the repo: `docs/FEATURE_MATRIX.md`, `docs/full-upgrade/*`) and does not repeat them.

Legend: ✅ exists and works · 🟡 exists, needs fixing or is partial · ❌ missing · 🆕 added on this branch (simulation core only, no UI).

## 0. The decision that frames everything

The brief describes a different game from the one in production: a monthly life simulator that starts at age 18, instead of
a dice board game with 25 maps. The existing game is live, ranked, and its engine is pinned by SHA-256 in
`supabase/functions/verify-result` (`tools/build-edge.mjs`). The owner's standing rule is "בלי להרוס כלום".

Lead decision (taken before this run): the life simulator is a **new mode, "מסלול חיים"**, behind a feature flag that is off by
default, next to the board game. Consequences:

- No pinned file changes: `js/engine.js`, `achievements.js`, `life.js`, `money.js`, `rng.js`, `practice.js`, `history.js`,
  `data/tax.js`, `finance/*`, `systems/*`, `worlds/*`. `node tools/build-edge.mjs --check` must stay exit 0 with no re-pin.
- New code lives in `js/lifesim/*` (and later `css/lifesim.css`, `assets/lifesim/*`). It imports nothing from the board game.
- Unranked, local saves under their own keys (`rr2-life:*`) with their own schema number.
- The 25 maps, ranked play, groups, saves and the server are not touched.

## 1. What was verified by running, in this run

| Check | Command | Result |
|---|---|---|
| Unlock rule and progress store | `node tests/progress.test.mjs` | 109 / 109 passed |
| Journey goals | `node tests/journey.test.mjs` | 1474 passed, 0 failed |
| Feature flags | `node tests/flags.test.mjs` | 16 passed, 0 failed |
| Save shell | `node tests/saves.test.mjs` | 156 passed, 0 failed |
| Engine pin | `node tools/build-edge.mjs --check` | exit 0 (before and after the new files) |
| **Brief §5 bug in a real browser** | `python3 tests/p0b_unrecorded_win.py --real=http://localhost:14702/` (Chromium + SwiftShader, offline fake backend, copies served on 14700–14702) | **21 / 21 passed** |
| Static guards after adding `js/lifesim` | `guard_lint.py`, `preload.test.mjs`, `render_api.test.mjs`, `fallback_reasons.test.mjs` | 0 violations · 221 / 0 · 234 / 0 · 150 / 150 |
| New simulation core | `node tests/lifesim_core.test.mjs` | 170 passed, 0 failed |

Not run in this run: the full regression matrix (`tests/run_all.sh`, about an hour on this machine), the other browser suites,
perf probes, any real phone. No production system was contacted.

### The brief's §5 bug: "finishing world 1 does not open the next"

**Status: fixed in production code; a regression test exists; verified here by running.**

- Rule: `js/worlds-groups.js:66-76` `openMaps` (linear order; an unbuilt map is skipped) and `js/progress.js:159`
  `worldFinished` — a map counts as finished after a ★, a recorded best time, **or** a practice escape (`cleared`).
  `js/progress.js:197` `isUnlocked`.
- History: the bug was real (fixes "P0 2026-11-24" and "P0b": a 0★ win, a practice win, and a win whose page was closed during
  the celebration did not open the next map).
- Regression tests: `tests/progress.test.mjs:21-27` (0★ escape opens w2), `:108-128` (every boundary w1→w2→w3→w4, practice
  escape, repair of stuck saves, reward once), `:144` (same win after reload not counted twice); browser:
  `tests/p0b_unrecorded_win.py` (reload during the celebration: w2 opens, counted once, the player sees it).
- What I ran: both, results in the table above. The browser run played a real near-end w1 game to the win in both variants
  ("reload" and "lobby") and checked `isUnlocked('w2')` before and after.
- Still open from the same family (not a blocker, from R1): device transfer loses maps after w4 on the **server** side
  (T02, needs a production migration; the client side T01 shipped in `797f290`).

## 2. Map of the brief, section by section

| § | Topic | Board game today | For the life simulator |
|---|---|---|---|
| 2 | Safety, branch, restore point | ✅ worktree per lane, pinned engine, fake backend for tests, `tests/guard_lint.py` | ✅ branch `work/life-sim`; restore point = `origin/main` `797f290`; nothing pushed |
| 3 | Team structure | ✅ `docs/AGENT_ORGANIZATION.md`, `docs/TASK_BOARD.md` (older lanes) | 🆕 `05-TASKS.md` (10 teams, waves for 2 cores) |
| 5 | Existing game checked | ✅ audits R1–R4, baseline screenshots `/home/claude/audit/shots/` | see §1 above |
| 5 | Zoom not disabled site-wide | ✅ viewport has no `user-scalable=no` (`index.html:5`); `touch-action:manipulation` by default, `none` only on the canvas, the dice and the roll button (`css/game.css:96-102`, `css/game-play.css:361`) | keep: gestures handled per element |
| 6 | Loop, turn = month | 🟡 a turn is a dice roll on a board; months pass on pay-day tiles. The dice decide where you land | 🆕 `js/lifesim/sim.js` `tick()` = one month; no dice. ❌ screens |
| 7 | Age-18 opening, 3 backgrounds | ❌ 76 fixed adult characters with a job (`js/worlds/w*.js`) | 🆕 `js/lifesim/opening.js`, `content/openings.js`: 3 backgrounds × 3 templates, separately rolled attributes, seed |
| 8 | Realistic human 3D character | ❌ pawns only (`assets/pawns/*.glb`: car, crown, rocket…); no skinned mesh, no `AnimationMixer` anywhere in `js/` | ❌ plan in `04-VISUAL-3D.md` |
| 9 | Environments | 🟡 stylised board cities built in Blender (`blender/build_*.py`, `assets/w1…w4`), stand-ins for w5+ (`js/render/standins*.js`) | ❌ six interior / street scenes: plan in `04-VISUAL-3D.md` |
| 10 | 3D globe, countries, chapters | ❌ no globe. "Worlds" are 6 groups of maps (`js/worlds-groups.js`); the unlock rule is "finish the previous map", not 80 % | 🆕 80 % rule (rounded up) in `sim.js` `goalsNeeded` / `chapterStatus`; ❌ globe, countries |
| 11 | Economy | 🟡 integer ₪; assets, liabilities, cash flow, taxes, pension, inflation exist (`js/engine.js`, `js/finance/*`). Known gaps (R1/R2): bank loans are interest-only (`engine.js:447`), starting debts are expense labels with no balance (39 of 76 characters), no ledger | 🆕 agorot integers, double-entry ledger, amortising prime-linked loan, overdraft, macro state. ❌ study, business, property, investments (designed in `03-ECONOMY.md`) |
| 12 | Time, energy, relationships | 🟡 "⚡ זריקות" is a play-session limiter (`js/energy.js`), and a life "כוח" meter exists (`js/life.js`); neither is a time budget | ❌ designed in `01-GDD.md` §4 |
| 13 | Story, recurring characters | 🟡 event chains and a mentor voice (`js/systems/chains.js`, `mentor.js`), scripted rivals (`rivals.js`); no persons with memory | ❌ designed in `01-GDD.md` §7–8 (event spec, 6 characters) |
| 14 | Dream, central opportunity | 🟡 5 dreams with missions (`js/systems/dreams.js`) | 🆕 6 dreams rolled or chosen (data only); ❌ the chapter-1 opportunity (designed) |
| 15 | Advisor with a question quota | 🟡 a mentor that comments for free, 💡 hints; no quota, no question flow | 🆕 quota logic (request → resolve / fail, idempotent) and rule-based answers for 3 topics in `js/lifesim/advisor.js`. ❌ UI |
| 16 | Hebrew RTL UI, accessibility | ✅ / 🟡 full Hebrew RTL, skip link, focus trap, reduced motion (`js/motion.js`), a11y suite `tests/a11y_e2e.py`; open items in R4 (phone HUD budget, tokens) | ❌ new screens; must reuse the lobby's patterns and the a11y suite |
| 17 | Friends, online, ranked | ✅ daily / weekly / groups on w1–w4 with server verification; 🚩 rooms off | not connected. The simulator is unranked until a server replay exists (`02-ARCHITECTURE.md` §10) |
| 18 | Architecture, saves | ✅ engine separated from rendering (`tests/render_api.test.mjs`), save shell with backup, quarantine, migration (`js/saves.js`) | 🆕 separate core, schema 1, checksum, backup, migration table, recovery. ❌ wiring into the lobby |
| 19 | Performance | 🟡 budgets and a probe exist (`tests/perf_budgets.json`, `tests/perf_probe.py`); measured on SwiftShader only (R3 §C). No real-device numbers in the repo | ❌ budgets proposed in `04-VISUAL-3D.md` §6; nothing measured yet |
| 20 | First-path content | — | 🆕 3 backgrounds, 9 templates, 6 dreams, 4 jobs (3 tracks + family firm). ❌ 5 characters, study track, business, property, 12 + 6 events |
| 21 | Tests | ✅ about 100 suites (`tests/`) | 🆕 `tests/lifesim_core.test.mjs`; plan for the rest in `02-ARCHITECTURE.md` §11 |
| 23 | Deliverables | ✅ many docs | 🆕 `docs/life-sim/00…05`, `PROGRESS.md`, `data/sim-500.json` |
| 24 | Acceptance | — | **not met yet**: there is no playable path. This run delivers phases א and ב and the simulation core of phase ג |

## 3. What exists and works (keep, reuse)

| Capability | Where | Reuse in the simulator |
|---|---|---|
| Static ES modules, no build step, self-hosted three.js 0.170 | `index.html:33`, `vendor/three/` | same stack; lazy `import()` of `js/lifesim/ui/*` |
| Feature flags with URL and storage overrides | `js/flags.js` | add `lifesim: false` (one line in `DEFAULTS` and `ALLOWED`; not a pinned file) |
| Lobby router and cards | `js/lobby.js:368-380` (`case 'open'`, `'history'`…), the ∞ card markup at `:1204` | one more card and one more `case 'life'`, shown only when the flag is on |
| 2D fallback and renderer-failure handling | `js/render/board2d.js`, `overlay.js`, `quality.js`, `tests/stability_e2e.py` | the same detection decides 3D or 2D portrait |
| Save hygiene | `js/saves.js` (sweep, backup, quarantine, quota messages `STR.S7`) | same behaviour re-implemented in `js/lifesim/storage.js`; later: add `rr2-life:` to `NEVER_EVICT` and to `js/account.js` `DEVICE_KEYS` |
| Money formatter with RTL isolates | `js/money.js` (pinned, integer ₪) | not imported (pinned, ₪ not agorot); `js/lifesim/money.js` `fmt` follows the same visual rules |
| Test harness | `tests/run_all.sh`, `serve_copies.sh`, `fakebackend.py`, `guard_lint.py` | add the lifesim suites as tier 0 rows |
| Blender pipeline for own assets | `blender/rr_lib.py`, `ATTRIBUTION.md` | the environments are built the same way; licences recorded in `ATTRIBUTION.md` |

## 4. What exists and needs fixing (board game; not part of this branch)

These come from the audits and stay in their own lanes (`/home/claude/audit/PLAN.md`). They matter here only because the
simulator must not copy the same mistakes:

| Item | Evidence | Lesson for the simulator |
|---|---|---|
| Debts with no balance; "אין חובות" while paying one | R1 §א, T11 | every debt is a liability account in the ledger; `state.problems()` fails if the books and the state disagree |
| Interest-only loans | R2 line 214 | amortising loans; principal and interest are different ledger lines |
| Numbers on one card disagree | R4-03, T12 | the UI reads `view(st)` and ledger entries only; no second calculation in the UI |
| Device transfer loses progress on the server | T02 | simulator saves are local in schema 1; export / import of a save file is planned before any sync |
| Ranked boards accept unverified results | T45 | no ranking for the simulator until the server can replay a seed + choice log |
| Phone HUD takes 45 % of the screen | R4-10 | a budget for the simulator's status bar from day one (`01-GDD.md` §11) |

## 5. What is missing for the brief (the build list)

Ordered by dependency; the task ids are in `05-TASKS.md`.

1. Simulator screens: opening, month screen, decision sheet, month summary, ledger view, recovery screen (team 8).
2. Events and story: event engine, 6 recurring characters with memory, 12 + 6 events, the chapter-1 opportunity (teams 3, 7).
3. Economy depth: study track, first business, first property, a simple index investment (team 2).
4. Time and energy budget (team 3).
5. Human character and six environments, with a 2D fallback (teams 4, 5).
6. Globe with countries, owned-asset markers and a list alternative (team 6).
7. Advisor UI on top of the quota logic (team 9).
8. Lobby wiring behind the flag, account-deletion keys, regression rows (teams 1, 10).

## 6. Restore point

- Code: `git worktree remove /home/claude/wt-life && git branch -D work/life-sim` removes this work completely.
  Production is `origin/main` `797f290`; this branch never touched it.
- Data: the simulator writes only `rr2-life:*` keys. Nothing it does can alter `rr2-save-*`, `rr2-progress` or `rr-player`
  (asserted in `tests/lifesim_core.test.mjs`, section F).
