# 06 — BRIEF v2 DELTA: what the new owner brief changes, keeps and drops

Date 2026-11-29 · Branch `work/life-c` (cut from `work/life-a` `450d491`) · Schema 3.
Brief v2 = `0aa0e895-attachment.txt` (30 sections). Brief v1 = `e9f01d65-attachment.txt` (24 sections). Where they differ,
v2 wins. This document is the map; the rules themselves live in `01-GDD`, `02-ARCHITECTURE`, `03-ECONOMY` §15,
`CONTRACT-scene.md`, `CONTRACT-story.md` §7 and the code.

Status marks: **[built]** = in the repo on this branch and covered by a test that was run · **[design]** = written, not built ·
**[open]** = needs a decision or a tool that is not there.

## 0. The change in one paragraph

v1 was a month-by-month life: plan the month, press "end month", read the summary. No dice. v2 keeps that economy but puts
it under **three layers**: a **board** (dice → move → land), **life scenes** entered from selected squares (a 3D place where
the player talks, inspects and decides) and a **globe** for the long view. The loop is
*roll → move → land → scene → actions and decision → results applied → back to the board*. Board steps are not days. There is
**one central game clock**; an **explicit state machine** with unique ids stops double actions; and one scene —
**"הזדמנות עסקית — חנות ראשונה"** — is built first, as the quality reference, before any other scene is copied.

What this branch delivers of that: the clock, the board, the state machine, the scene contract and the complete LOGIC of the
reference scene, all pure and tested, plus a text driver that plays the loop in a terminal. No UI, no 3D, no globe yet.

## 1. Decision record

| # | Decision | Why | Where |
|---|---|---|---|
| D-1 | **The internal time unit is one day.** A month is always 30 days, a year 12 months (360 days). No weekdays, no hours. | v2 §14 asks for one unit, documented. Days are the smallest unit that changes a decision (a 3-day check, a deadline in 12 days); hours would add book-keeping and no play. | `content/calendar.js`, `clock.js` |
| D-2 | **The month economy is kept and runs on dates.** The month of schema 2 was split, with no change of outcome, into its two halves: **pay day — the 1st** (job market answers, pay slip, family support, the story hook) and **bills day — the 10th** (borrowing, housing, living, family, interest, loan payments, unplanned expense, month end). Between the two the month's working record waits in `state.cycle`. | v2 §14: "עבד תשלומים במועדם". Re-writing the economy per day would have thrown away 2,400 + 1,500 golden lives and the balance work; splitting at the one natural seam (after income, before bills) gives real dates and keeps every number. | `sim/month.js` `tickOpen` / `tickClose`; golden tests |
| D-3 | **`tick()` stays** and is exactly `tickOpen` + `tickClose`. Bots, balance tools and month-mode tests use it. The board game never calls it: it moves time only through `clock.advance()`. | One economy, two drivers. Proven identical: 540 lives × 30 months (`lifesim_clock` D), 1,500 schema-2 golden lives (G), 2,400 schema-1 golden lives. | `lifesim_clock.test.mjs` D, G |
| D-4 | **A board turn costs 5 days, whatever the dice showed.** Going back to an open opportunity without rolling costs 1 day. Inside a scene only actions that say so take time (a day of counting customers, a 3-day accountant); talking and looking take none. | v2 §1, §14: steps ≠ days; "אם יצא 12, אין לדלג סתם על 12 ימי חיים". 5 days ≈ 6 turns a month — a tunable number, not a principle. | `CAL.turnDays`, `CAL.visitDays`; `lifesim_flow` E |
| D-5 | **Everything due on the way is processed, in date order, exactly once.** The month cycle is derived from `state.month` + `state.cycle` (it cannot be queued twice or forgotten). One-off items have an id that is unique while queued and for 400 days after; an item leaves the queue and enters `clock.done` before its handler runs. A missing handler is an error, never a skip. | v2 §14 "מנע עיבוד כפול … אין לדלג על חיוב, דדליין או אירוע". Test: one jump = single days = a random split, byte for byte, with and without an owned shop. | `clock.js`; `lifesim_clock` C, E |
| D-6 | **The player's monthly choices are a standing plan in the save** (`state.plan`), read by the clock on pay day and bills day. One-time requests in it (an application, a loan, an answer to a story card, a new time plan) are removed once used. | With a board there is no "end month" button; the month happens when its date arrives, also inside a 3-day inspection. The choice therefore has to be state, not an argument. | `flow.js` action `plan`; `lifesim_clock` F |
| D-7 | **Ten explicit flow states**, exactly the list of v2 §15, stored in the save. `dispatch(state, action)` is the only way the game moves; it is atomic (works on a copy, commits a finished transition). | v2 §15. A view cannot write the state, so "results through the engine" is structural, not a convention. | `flow.js`; `lifesim_flow` |
| D-8 | **Unique ids**: a turn is `t<n>`, a visit `v<n>`, a scene instance `shop-<n>`, a decision `<instance>:<kind>[:<n>]`, a clock item its own id, a ledger entry its key. Each layer refuses a repeat by itself. | v2 §15 "כל אירוע או החלטה משמעותיים יקבלו מזהה ייחודי". Mutation checks: removing any one guard makes a test fail. | `board.js`, `scenes/shop.js`, `clock.js`, `ledger.js` |
| D-9 | **Every state is a safe save point; the caller saves after every accepted action.** `resume()` after a load skips animations (the turn was already drawn), closes an unconfirmed sheet (nothing was applied), completes a confirmed decision (it would have been), completes a return. | v2 §24. Test: 6 games, a save + load + resume after each of their actions, final state byte-identical to the uninterrupted game. | `flow.js` `resume`; `lifesim_flow` H |
| D-10 | **A scene has two halves that never mix**: logic (`js/lifesim/scenes/<id>.js`, pure) and view (3D or plain UI). The view draws `view()` and sends actions. `view().actions` is the complete list of what can be done — it *is* the accessible non-3D equivalent; every 3D interaction point only triggers one of its entries. | v2 §12 last line, §15 last line, §23. | `scenes/contract.js`, `CONTRACT-scene.md` |
| D-11 | **The shop is generated once**, from the game seed and the offer's serial number, by a private generator (no world stream moves), and stored whole — true numbers, what the owner says, hidden facts, his lowest price and patience, what will change and when. Inspections reveal; they cannot re-roll. An offer is accepted exactly when it reaches the lowest price. The odds shown are the true share of owners, among those the player's knowledge allows, who would accept. | v2 §13, §17 "אל תשתמש באקראיות שרירותית במקום מודל". Tests: calibration over 500 seeds; hidden model unchanged across 740 full inspection rounds. | `scenes/shop.js`; `lifesim_shop` A, C, E |
| D-12 | **Dice decide circumstances only**: where the pawn lands and the small detail of a short square. Nothing in a scene reads the dice. | v2 §1. | `board.js`; `lifesim_flow` D |
| D-13 | **Owning the shop is real economy**, minimal: the price is an asset at cost (`A:business:<id>`), a monthly result through the ledger, the pay-slip tax rule on profit, instalments to the seller as an ordinary loan, the owner's time as `side` blocks, closing with a write-off. | v2 §29: a result must be "מחובר למצב המשחק האמיתי". A purchase that led nowhere would have been a prototype. | `sim/business.js`; `lifesim_shop` K |
| D-14 | **The story engine is not touched.** A scene emits neutral descriptors into `state.signals` (ids and numbers, no text, no judgement) and schedules the follow-up through the clock; the story team reads them in its hook. | Worker B owns `story.js`. v2 §13 step 12. | `clock.signal`, `CONTRACT-story.md` §7 |
| D-15 | **Only built types are on the board.** Five short squares and the shop. Level C ("פרק משמעותי") has its contract and no square. | v2 §29 "אין placeholders במסלול שמוצג כמוכן". | `content/board.js` |
| D-16 | **Schema 3**, migration 2 → 3 adds fields only; `rules` is not bumped (no number of the month economy changed). | v2 §24. Six real schema-2 saves load, keep every old byte, and play on. | `state.js`; `lifesim_clock` G |

## 2. How the month economy and the board live together (the concrete model)

```
day:      0 ........ 29 | 30 ............. 39 ........ 59 | 60 ............. 69 ......
date:     1.1      30.1 | 1.2             10.2      30.2 | 1.3             10.3
                        | PAY DAY          BILLS DAY      | PAY DAY          BILLS DAY
                        | tickOpen (m=1)   tickClose      | tickOpen (m=2)   tickClose
state.month:   0        |        1  (cycle open 1.2–10.2) |        2
board turns:  t1 t2 t3 t4 t5 t6 | t7 t8 … each +5 days, whatever the dice
scene action: "רואה חשבון — 3 ימים" → clock.advance(3) → anything due in those 3 days is processed first
```

- `state.month` = number of pay days that happened = `floor(day / 30)`; `problems()` checks it, and checks that a month is
  open exactly between the 1st and the 10th.
- `clock.advance(state, days)` loop: take the earliest thing due up to the target day — a cycle half, or the first queued
  item; on the same day the cycle goes first, then items in the order they were scheduled — set the day to its date, run it,
  repeat; then set the day to the target. An item a handler schedules inside the window is met in the same call.
- **Before a significant action the cost in time is shown**: every scene action carries `cost: {money, days}`; a proposal
  with days carries `time = clock.preview(state, days)` — the dates and what falls on them ("בזמן הזה: יום חיובים (10 בחודש
  2)"). `preview()` is tested to name exactly what `advance()` then processes. The board view carries
  `nextTurn = preview(turnDays)` and `nextCycle`.
- **After time passed** `advance()` returns, and keeps in the save, a summary: one line per processed thing with the change
  of the account and anything left unpaid (`clock.describe`).
- Walking inside a scene, talking and looking do not move the calendar (v2 §14).
- Two time "currencies" exist and are kept apart on purpose: **days** (the calendar; elapsed time) and **blocks** (how the
  player's month is divided: work, shifts, study, side project, people — `time.js`, unchanged). An inspection by a
  professional is elapsed days, not the player's blocks. Running the shop is blocks (`side`).

What v2 §14 lists, and where each is: steps on the board `state.board.pos` · duration of an activity — the number of days the
action names · day and date `state.clock.day` · pay and expense cycles — the month cycle · future payments — `state.clock.items`.

## 3. Section by section

| v2 § | Topic | vs. the branch before this work | Verdict |
|---|---|---|---|
| 1 | Three layers; roll → move → land → scene → decide → apply → back; steps ≠ days | v1 had "one turn = one month, no dice" (`01-GDD` §2). | **Changed.** Board + flow + scene logic **[built]**; globe **[design]**; the screens **[design]**. `01-GDD` §2 rewritten. |
| 2 | Protect the existing project | Same rules as v1 §2. | **Kept.** No pinned file touched; `build-edge --check` exit 0; nothing pushed. |
| 3 | Team structure, ten domain teams | The list is **different**: v2 has "לוח, זמן, תורות ומעברים" (2) and a new "אינטראקציות וסצנות משחק" (5); economy moves to 6, globe to 8; UI + advisor merge into 9; security joins tests in 10. | **Changed.** `05-TASKS` §1–3 rewritten; old task ids kept, mapped to the new teams. |
| 4 | Skills, models, tools | As v1 §4. Adds: a concept image is not proof of a real-time asset. | **Kept.** `04-VISUAL-3D` already says it. |
| 5 | Research before building | Done in `00-STATE` (incl. the "world 1 → world 2" check). | **Kept.** |
| 6 | 3D level; engine choice | `04-VISUAL-3D`: stay on three.js, tiers, no cinematic promise. | **Kept.** |
| 7 | Main character | `04-VISUAL-3D` §2–4, §8. v2 adds an explicit animation list (start / stop, turn, phone, inspect a paper, restrained reactions) and "one movement method". | **Kept + added [design]**: the shop scene needs talk / listen, inspect a paper, walk, restrained success / disappointment. Tooling still **[open]** (no Blender here). |
| 8 | Environments | v1 list was room-family, room-rent, work, street, bank, first business. v2 list: parents' room, first workplace, street, **a shop for sale**, first flat, a business-meeting place; per-scene sheet (sizes, path, interaction points, camera limits, collision, entry / exit, before / after state, budget, light alternative). | **Changed order**: "street + shop for sale" becomes the first environment, because the reference scene needs it. The per-scene sheet is the `place` + `points` part of the scene contract **[built as data]**; the environments **[design]**. |
| 9 | Asset pipeline | `04-VISUAL-3D` §4. | **Kept.** |
| 10 | Camera families and the transition into a scene | New. | **[design]** for the camera. The transition steps are the flow states: input stops at `rolling` (no action but the animation's own), the landing answers at once (`land`), `scene-loading` is the explicit loading state, control returns only at `scene-active`; `skip` exists for reduced motion and repeated transitions **[built]**. |
| 11 | Three levels of squares | New. | **[built]**: `BOARD.levels` A / B / C; five A types, one B scene; C contract only. Target durations recorded as data, to be tuned by play. |
| 12 | Controls and interactions | New. | Logic half **[built]**: each action has a label, a state (available / blocked / done), a reason when blocked, a result; no action is accepted during a transition; every essential action is in the plain list. Input method (tap-to-go vs. joystick) **[open]**, to be chosen by the trial v2 asks for. |
| 13 | The reference scene | v1 had `opp_stand` (a weekend stand) as the central opportunity, as story events. | **New, [built] as logic** — all 12 steps: landing → street and shop → the owner → look around → the income and cost sheet → questions → consult → bargain → buy / check more / counter-offer / walk away → apply → back → a scheduled follow-up. `opp_stand` stays with the story team (see open decision O-2). |
| 14 | Time and turns | v1 §12 had months and blocks only. | **Changed, [built]** — §2 above. |
| 15 | State machine, no double actions | v1 had "commit after the month is computed". | **New, [built]** — `flow.js`. |
| 16 | Family background and opening | As v1 §7: three backgrounds, ≥ 3 templates each, independent personal rolls, seed kept. v2 adds: the background must also shape the home scene and relationships. | **Kept [built]**; the home scene **[design]**. |
| 17 | Realistic economy | As v1 §11. Business: customers, pricing, stock, workers, rent, competition, working capital. | **Kept**; the business part moved from **[design]** to a first **[built]** slice (turnover, goods, rent, a worker, other costs, a competitor, a lease renewal, equipment, a supplier's bill). Pricing and stock decisions, staff changes: **[design]**. |
| 18 | Emotion and recurring characters | As v1 §13; worker B. | **Kept**, untouched here. The shop owner is a scene character with a fixed nature (how he answers), not yet a recurring person: **[open]** O-4. |
| 19 | Dream and comeback | As v1 §14, `01-GDD` §6, §12. v2 names recoveries: back to work, selling part of an asset, changing the business, a partner. | **Kept**; closing the shop **[built]**; selling it as a going concern and taking a partner **[design]**. |
| 20 | Globe and chapters; 80 % rounded up | As v1 §10; `sim/goals.js`. | **Kept [built]** for chapter 1; globe **[design]**. |
| 21 | Limited advisor | As v1 §15. | **Kept [built]**, and used inside the scene: the question, the quota and a confirmation are shown before sending; a repeat or a double click consumes nothing; the same question with no new knowledge is not sold twice. |
| 22 | Audio | New section (v1 mentioned it briefly). | **[design]**, optional for the first path. Nothing built. |
| 23 | UI and accessibility | As v1 §16. Adds: never hide economic information inside a pretty scene; skip repeated scenes while keeping open decisions. | **Kept**; the contract makes both structural: every number is in `view().facts`, and leaving a scene keeps the offer open. Screens **[design]**. |
| 24 | Saves and migrations | As v1 §18, plus: board state, the active scene, decisions already applied. | **[built]**: all of them are in the save; schema 3 with a tested migration; a broken save is never reset silently (unchanged). |
| 25 | Security and online | As v1 §17–18. | **Kept**: local and unranked. Note for a ranked future: the shop's hidden model is in the local save, so it would have to be generated and held on a server (O-5). |
| 26 | Performance | As v1 §19, `04-VISUAL-3D` §6. Adds: preload the expected scene, release unused scenes. | **[design]**. The flow gives the hook: at `rolling` the landing square is already known, so the scene can start loading during the dice animation. |
| 27 | Mandatory tests | v1 §21, re-listed around the board and the scene. | See §4 below — what is covered now and what waits for the UI. |
| 28 | Order of execution, stages 1–10 | v1 §22 had phases א–ז. | **Changed.** `05-TASKS` §3 follows the ten stages. This branch finishes stage 2 and the logic half of stage 4. |
| 29 | Definition of done | Stricter than v1 §24: playable, wired to the real state, reconciles with the economy, saves and loads, a way back, touch and desktop, checked visually, within budget, licences known, no placeholders, no unreported damage. | **Kept as the bar.** By it the reference scene is **not done**: it has no screen and no 3D. Its logic meets the six points that do not need a screen. |
| 30 | Hand-over and report | As v1 §23. | **Kept**; `05-TASKS` T10-06. |

## 4. v2 §27 — the mandatory tests, as of this branch

| v2 §27 | Covered by | State |
|---|---|---|
| Full path: opening → background → board → scene → decision → result → save → load → chapter transition | `lifesim_flow` B, H; `tools/lifesim-play.mjs`. The chapter transition is in `lifesim_core` H (month mode). | built, except "chapter transition reached from the board in one run" |
| Economy: balances, interest, payments, sale, ownership, rounding | `lifesim_core` A, D, E; `lifesim_recovery`; `lifesim_shop` F, K | built (sale of a going concern: not built) |
| Time: no double charge, no vanished event across several days | `lifesim_clock` B–F, H | built |
| Scene: stuck, camera in a wall | — | needs the 3D scene |
| Scene: a blocked interaction without an explanation; an exit that loses a decision | `lifesim_shop` B; `lifesim_flow` C, J | built |
| Animation | — | needs the character |
| Result: refresh does not re-roll an existing deal; re-entry gives no extra reward | `lifesim_shop` A, C, H; `lifesim_flow` G, H | built |
| Progress: 80 % and the next world opens and is saved | `lifesim_core` H | built for chapter 1 |
| Advisor: quota, failure, duplicates | `lifesim_core` G; `lifesim_shop` I | built |
| Saves: old, new, migration, restore | `lifesim_core` F; `lifesim_recovery` C; `lifesim_clock` G | built |
| Story: consistent characters and follow-ups | worker B's `lifesim_story`; the follow-up descriptor: `lifesim_shop` J | B's part not on this branch |
| Accessibility and mobile | — | needs the UI |
| Many seeds for balance | `lifesim_core` I; `lifesim_shop` L (`data/shop-500.json`) | built |

## 5. What was dropped or replaced

- **"No dice" (v1, `01-GDD` §2).** Replaced: dice exist, for circumstances only.
- **"One turn is one month" and the "לסיים את החודש" button.** Replaced by the calendar; the month arrives on its dates.
- **The month plan as an argument of `tick()` in the UI loop.** Replaced by `state.plan` (the function signature is unchanged).
- **3D as "a backdrop to the screens" (`01-GDD` §11, `02` §9).** Replaced: scenes are places the player acts in. The rule that
  survives is stronger: the 3D layer still holds no game state and decides nothing, and every action has a non-3D equivalent.
- **The view model `{scene, ageBand, look, outfit, posture, props}`** stays for the character; a scene's own data is now the
  `SceneView` of the contract.
- Nothing of the schema-2 economy, saves or tests was removed.

## 6. Open owner decisions (only the real ones)

| # | Question | Why it is the owner's | What happens meanwhile |
|---|---|---|---|
| O-1 | **Who can afford the first shop?** Measured on day 5 of a life, with the seed's own money: cash for the asking price — rich 37 %, middle 7 %, poor 0 %; the down payment where the owner takes instalments — rich 50 %, middle 31 %, poor under 1 %. Median asking price ₪57,500. | It decides what the reference scene is *for* a poor or middle start: a real purchase, or (most times) a lesson in checking and walking away. Options: keep (realistic); add smaller offers (a stall at ₪8–20K); let the bank finance a purchase inside the scene; a partner or a family loan (story). | Kept as measured. The scene is fully playable without buying; the offer stays open 25–45 days and can be revisited. |
| O-2 | **`opp_stand` (v1's weekend stand, built by the story team as events) and the shop scene** are two "first business" paths. Keep both (stand first, shop later), or make the stand a scene too? | Scope and pacing of chapter 1. | Both exist; they do not conflict (the stand lives in `state.story`, the shop in `state.scenes` / `state.assets`). |
| O-3 | **Pace of the board: 5 days a turn** (≈ 6 turns a month, ≈ 70 turns in the first year). | It sets session length and how often a scene appears. A number to tune by playing (v2 §28 stage 5). | 5. One constant: `CAL.turnDays`. |
| O-4 | Should the shop's former owner become a **recurring character** (memory, later turns) after the deal? | Story scope; needs worker B's cast. | He is a scene character only; the follow-up descriptor carries the instance id so the story can pick him up. |
| O-5 | **Ranked or online play of this mode.** | The hidden model of a deal is in the local save. Ranked play would need the generation and the answers on a server. | Local and unranked, as before. |
| O-6 | **3D tooling** (unchanged from `04-VISUAL-3D` §9, decision D3): no Blender on this machine. | Blocks stage 3 of v2 §28. | Logic and contracts first; the text driver stands in for the screen. |

## 7. Honest limits of this branch

- No screen and no 3D: the loop is played by tests and by `tools/lifesim-play.mjs`. By v2 §29 nothing here is "done" as a
  player-facing feature.
- The mode is still not wired to the lobby and has no flag (task T1-07).
- The shop's numbers are game assumptions that were measured, not tuned to a target: at the asking price 41 % of the offers
  pay back within two years, 32 % half-way, 14 % less, 12 % lose money (`03-ECONOMY` §15).
- A collapse (debt arrangement) while owning a shop is healthy in the books but has no rule of its own (the shop is not
  seized or sold). The balance targets B2, B5, B6, B8 of `03-ECONOMY` §11 are unchanged by this work.
- Board squares are a first ring of 24; errands and refunds are small and not balanced against the month economy.
- A reference into the state does not survive `dispatch()` (it commits a copy). UI code must re-read after every action.
