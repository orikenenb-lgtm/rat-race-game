# 02 — ARCHITECTURE: "מסלול חיים"

Status marks: **[built]** = in the repo on this branch and covered by a `tests/lifesim_*.test.mjs` suite · **[planned]**.
Since brief v2 (schema 3) the core has a second half next to the month economy: the clock, the board, the flow state machine
and scenes — **§12**. `06-BRIEF-V2-DELTA.md` records the decisions.

## 1. Boundaries

```
index.html ── js/main.js ── js/lobby.js ──(flag lifesim, dynamic import)──▶ js/lifesim/ui/app.js        [planned]
                                                                            │
        ┌───────────────────────────────────────────────────────────────────┤
        ▼                         ▼                          ▼               ▼
 js/lifesim/ui/*          js/lifesim/view3d/*        js/lifesim/storage.js   js/lifesim/services/*
 screens, sheets, a11y    character, rooms, globe    saves, backup, export   advisor wording (optional), telemetry-free
 [planned]                [planned]                  [built]                 [planned]
        │                         │                          │
        └──────────── read state, send choices ──────────────┘
                                  ▼
                     js/lifesim/index.js  (public surface)                                        [built]
   sim.js  opening.js  state.js  ledger.js  money.js  rng.js  advisor.js  bots.js  content/*.js   [built]
   game.js ─ flow.js ─ clock.js ─ board.js ─ scenes/{contract,shop}.js ─ sim/business.js           [built, schema 3]
```

| Layer | May import | Must not |
|---|---|---|
| **Simulation core** `js/lifesim/{sim,opening,state,ledger,money,rng,advisor,bots,storage,index}.js` | its own files and `content/*` | anything outside `js/lifesim`; `document`, `window`, `localStorage`, `Date`, `Math.random`, `performance`, three.js |
| **Content** `js/lifesim/content/**` | `money.js` helpers at most | logic, state mutation, randomness |
| **UI** `js/lifesim/ui/**` | core via `index.js`; `js/flags.js`, `js/motion.js`, `js/audio.js`, `js/bus.js` (none pinned) | writing to state directly (only `game.dispatch` / `game.resume` / storage calls); computing money, odds or availability itself |
| **3D** `js/lifesim/view3d/**` | three.js, `js/render/quality.js`; reads `game.boardView` / `game.sceneView` and the character view model | holding game state; deciding an outcome; applying anything from an animation or a collider (`CONTRACT-scene.md` §1) |
| **Storage** `js/lifesim/storage.js` | core (state validation) | the board game's `rr2-save-*`, `rr2-progress`, `rr-player` keys |
| **Services** `js/lifesim/services/**` | `fetch` to approved endpoints only | being required for play (the mode is fully playable offline) |

Rules that are tested today (test C, last assertion): every file under `js/lifesim` imports only relative paths inside the
folder and mentions no browser global. The same test will fail the build if a later file breaks the rule; `ui/` and `view3d/`
will be excluded from that scan by path when they arrive.

**Nothing pinned is touched.** `js/lifesim` does not import `js/rng.js` or `js/money.js` (both are in the verifier's bundle);
it carries its own small copies of the two ideas. `node tools/build-edge.mjs --check` exit 0 was re-run after adding the files.

## 2. Independence from rendering, frame rate and time zone **[built]**

- The only way the state changes is `tick(state, choice)` (one month), `advisor.*` and the opening generator. None of them
  read a clock, a frame counter or `Math.random`.
- Test C runs a 36-month game twice — once normally, once with `Math.random` and `Date` replaced by counters and
  `process.env.TZ` set to `Pacific/Kiritimati` — and requires byte-identical state and zero calls.
- Game time is a month counter. The game date is `{year, month}` derived from it (`gameDate(state)` in `state.js`); there is no real date in a
  save. A wrapper may add "saved at" for display; the core ignores it.
- The UI commits a month by replacing its state with the result of `step(state, choice)` (works on a copy) and saving it. An
  animation is a presentation of an already computed month; a refresh during the animation loads the committed month.
- Math is integer except one place, the level payment of a loan, where `(1+r)^n` is built by repeated IEEE multiplication
  (deterministic on every JS engine) instead of `Math.pow`, then rounded up to a whole agora.

## 3. Data models (brief §18)

All are plain JSON inside `state`. `[built]` fields exist in schema 1; the others are the agreed shape for the waves that add
them (each addition is a schema bump with a migration, §7).

```text
state                                  [built]
  schema: 2 · rules: 2 (1 for a migrated schema-1 life) · seed: uint32 · month: int ≥ 0 · status: 'active' | 'bankrupt' (rules 1 only) · endedMonth
  time        (schema 2)               [built] energy 0–10, plan{extra, study, side, people}, last{m, hours, blocks{…}, dropped, eased, rejected[], energy{before, after, raw, lines[]}, …}
  arrangement (schema 2)               [built] null | {start, restart, count, total, balance, rateBp, months, monthsLeft, payment, missed, paid} ; record{arrangements, lastEnd}
  story, people (schema 2)             [built: empty containers] story{seen, pending, cooldown, current, flags}, people{} — the inside is team 7's (CONTRACT-story.md)
  rng: { <stream name>: uint32 }       every stream of the game, see §5
  person      (דמות)                   [built] bg, tpl, bgRolled, chosen{bg,tpl,dream}, edu, skills{practical,people,digital 0–3},
                                               traits{risk,social,pace 0–2}, dream, connections[]
                                       [planned] name, gender form, look{face, skin, hair, body, outfit ids} (visual only),
                                               energy 0–10, certificates[]
  household   (משק בית)                [built] cash (agorot ≥ 0), housing{kind 'family'|'rent', cost, cpiAt, since},
                                               support{amount, monthsLeft|null, condition|null}, obligation{amount,label},
                                               lifestyle, guarantor
                                       [planned] country id, dependants, insurance[]
  job         (עבודה)                  [built] {id, gross, since, raises, ending} | null ; work{employedMonths, expMonths, lastLayoff, applied}
                                       [planned] hours kind (full / part), level on the track ladder, employer person id
  study       (לימודים)                [planned] {trackId, started, monthsDone, monthsTotal, tuitionPaid, blocks, paused} | null
  loans[]     (הלוואה)                 [built] {id, kind 'opening'|'bank', label, principal, balance, spreadBp, rateBp, months,
                                               monthsLeft, payment, start, missed, paidPrincipal, paidInterest}
                                       [planned] collateral asset id, guarantor person id, fixed / prime-linked flag
  overdraft {limit, balance} · arrears {balance, streak}                         [built]
  macro       (כלכלה רחבה)             [built] regime 'boom'|'normal'|'slow', inflBp, primeBp, unempBp, cpiPpm
                                       [planned] demandBp (consumer demand), fx{<currency>: ratePpm}
  assets[]    (נכס / עסק / השקעה)      [planned] common: {id, kind 'business'|'property'|'fund', country, name, bought{month, price, costs},
                                               financing{loanIds[], equity}, partners[{person, shareBp}], value (last estimate),
                                               story[{m, tag}] , status 'active'|'for-sale'|'sold'|'closed'}
     business                                  + pricing, stock (units, cost), staff[], rent, marketingLevel, receivables, payables
     property                                  + tenant{rent, since, leaseEnd} | vacantSince, maintenanceFund, insurance, listing{askedPrice, monthsListed}
     fund                                      + units (integer milli-units), costBasis  (realised vs unrealised gain kept apart)
  people{}    (קשר)                    [planned] {id, role, name, present, closeness 0–5, trust 0–5, memory[{m, tag}], turns[]}
  story       (אירוע)                  [planned] seen{eventId: month}, pending[{id, due, from, choice}], cooldown{tag: untilMonth}, current{id, shownMonth}
  goals       (יעד)                    [built] chapter, done{goalId: month}, selfStreak, cleanStreak, openNetWorth, completedMonth
                                       [planned] dream{milestones done}, history of chapters[{n, openedMonth}]
  advisor     (שאלת יועץ)              [built] quota, used, pending{id, topic, m}|null, answered{id: {m, topic, answer}}, granted[]
  countries{}                          [planned] {id: {entered: month, history[{m, tag}]}}  — the country's own data is content, not state
  log[]                                [built] last 60 short notes {m, t, d} for the month summary
  ledger                               [built] §6
```

**Country vs chapter vs asset** are three separate keys (`countries`, `goals`, `assets`); an asset points at a country by id; a
chapter goal may mention a country or an asset kind but owns neither. Opening a chapter writes only to `goals`.

## 4. The month **[built]**

Since schema 3 the month is two halves — `tickOpen` (steps 0–3b, pay day) and `tickClose` (steps 4–8, bills day) — that the clock runs on their dates; `tick` is both, back to back, and gives month for month the state it gave before (§12). `tick(state, choice, hooks)` in `js/lifesim/sim/month.js` (`sim.js` is the facade; the code is split into `sim/{month,work,credit,macro,goals,legacy,util}.js` and `time.js`). Since schema 2: `choice` also takes `hours`, `plan{extra, study, side, people}`, `drop`, `event`, and `repay.loanId` may be `'arrangement'`; `hooks.story(state, ctx)` is called once, at step 3b (after income, before borrowing and bills) — the full contract is `CONTRACT-story.md`. The header of `sim/month.js` lists the steps; the order is part of the rules
(`ECON.rules`), because changing it changes outcomes. `choice` today: `{lifestyle, apply, quit, borrow{amount, months},
repay{loanId, amount}}`; every field is optional and an invalid field is ignored (a refused loan is noted in `state.log` and
creates no money — test E). Planned fields: `blocks{…}` (time plan), `event{id, choice}`, `study`, per-asset orders.

Derived, read-only numbers come from `view(state)`, `chapterStatus(state)`, `loanOffer(state, amount, months)`,
`openJobs(state)`. Screens, bots and the advisor use these and nothing else, so a number has one source.

## 5. Randomness **[built]**

- Generator: mulberry32; a stream is one uint32 in `state.rng[name]`.
- A stream's start value is `mix32(seed ^ mix32(fnv1a(name)))` — it depends on the **name**, so adding a stream never moves
  another. `STREAMS` is append-only; `migrate()` creates a missing stream from the seed (tested).
- Streams in schema 1: twelve `open.*` (one per rolled attribute), `macro`, `job`, `shock`. Schema 2 adds `story`: the tick draws exactly 2 numbers from it every month, hook or no hook, and hands them to the story engine (tested). Planned: `market`,
  `business`, `tenant`, `look` (appearance; never affects the economy).
- **Fixed consumption**: every month takes exactly 3 draws of `macro`, 2 of `job`, 2 of `shock`, whatever the player chose.
  Test C plays one seed with three different policies and requires identical macro values, shock months and stream positions.
  This is what makes two players' results comparable and stops "reload until lucky": a reload returns the same streams.
- Probabilities are integers in basis points compared with `floor(u × 10000)`; amounts are drawn on a grid (`intStep`).

## 6. Money and the ledger **[built]**

- Every amount is an integer number of **agorot**. Rates are basis points; the price index is parts per million.
  `mulDiv(a, n, d)` computes `round(a·n/d)` without leaving the safe-integer range; `ledger.post` throws on a non-integer.
- **Double entry**. Accounts: `A:cash`; `L:loan:<id>`, `L:overdraft`, `L:arrears`; `Q:opening`; `I:salary`, `I:support`;
  `X:tax`, `X:housing`, `X:living`, `X:family`, `X:interest`, `X:fees`, `X:shock`. Debits positive, credits negative, every
  entry sums to zero. Planned accounts follow the same families: `A:asset:<id>`, `A:fund:<id>`, `A:stock:<id>`,
  `I:rent:<id>`, `I:sales:<id>`, `I:gain`, `X:cogs:<id>`, `X:wages:<id>`, `X:maint:<id>`, `X:loss`, `Q:revaluation`
  (unrealised changes of value go to `Q:revaluation`, never to income).
- An entry: `{n, m, key, kind, memo, lines}`. The key must start with `m<month>:` and be new; a second "m7:salary" throws.
  That is the guard against double income in a turn; a past month can never be posted to.
- Net worth = assets − liabilities = opening equity + all income − all expenses. Tests D check, for every month of ten lives:
  each entry balances; the change of cash equals the cash lines; a cash increase is only ever against income, a liability or
  opening equity, and never larger than them; at most one salary and one support entry; the change of net worth equals income
  minus expenses.
- `problems(state)` compares the books with the state (cash, overdraft, arrears, every loan) and is run after every simulated
  month in the 500-seed test and on every load.
- **Size**: months older than 24 are folded into per-month account totals (`ledger.archive`); balances are untouched. An
  80-month save is under 40 KB (tested); the plan for a 40-year life is ≈ 480 archived months × ≈ 15 accounts ≈ 150 KB, which
  fits local storage; if assets multiply accounts, the archive moves to yearly totals (a migration).
- Currency: schema 1 has one currency (₪). With the second country: each country has a currency, `macro.fx` holds integer
  rates in ppm, a conversion is one entry with two cash accounts (`A:cash:ILS`, `A:cash:EUR`) and a `X:fees` line for the
  spread; the test "convert there and back never gains" is in §11.

## 7. Saves, versions, migration, recovery **[built: local · planned: export, lobby wiring]**

| Topic | Behaviour |
|---|---|
| Keys | `rr2-life:<slot>` the save · `rr2-life:bak:<slot>` previous good save · `rr2-life:bad:<slot>` copy of an unreadable save. Never `rr2-save-*` (the board game's sweep in `js/saves.js` would treat it as an engine save). |
| Format | `{"app":"rr-lifesim","schema":1,"sum":<fnv1a of the state text>,"state":{…}}` |
| What a save keeps | everything: cash, loans, ledger, age (month), pending events, every random stream, the advisor quota and stored answers (tests F) |
| Save | refuses an unhealthy state (`problems()` non-empty) so a bug cannot overwrite a good save; copies the previous good save to the backup first; reports a full or blocked storage as `{ok:false, reason:'storage'}` (UI: "לא נשמר", same wording family as `STR.S7`) |
| Load | parse → app tag → checksum → version → `migrate()` → `problems()`. A failure at any step falls back to the backup and says why; the broken text is kept under `bad:`. With no readable copy: `{ok:false}` → the recovery screen. **No silent reset.** |
| Newer save | refused and left byte-for-byte untouched ("המשחק נשמר בגרסה חדשה יותר — רענן") |
| Migration | `MIGRATIONS[n]` turns schema n into n+1 on a copy; the loader chains them, re-creates missing streams, then validates. Rollback is free: the original text is still in storage until the migrated state is saved, and then it is the backup. Each migration ships with: field map, defaults, a fixture save of the old schema, and a test. |
| Migration 1 → 2 **[built]** | `MIGRATIONS[1]`: no field renamed or removed; adds `time`, `arrangement`, `record`, `story`, `people`, `work.partMonths`, the `story` stream; **keeps `rules: 1`**. Fixture: eight complete schema-1 save texts in `tests/fixtures/lifesim/golden-schema1.json`. Tests: each loads, is healthy, and its schema-1 view is the original byte for byte (`lifesim_recovery` C); 2,400 lives and the eight saves play on month-for-month as under schema 1 (`lifesim_golden`). The first save after loading keeps the schema-1 text as the backup. |
| Rules number | `state.rules` records the economy version the life started with (`ECON.rules`). A balance change bumps it; old lives keep their number and their constants (a `RULES[n]` table), the same idea as the board game's rule sets. |
| Old board-game saves | not migrated into the simulator: they are a different game and stay playable where they are. "Migration from old saves" in the brief applies here to simulator schema bumps only. |
| Sync | none in schema 1. Planned first step: export / import a save file; server sync needs owner approval and a migration on production. |

## 8. Plugging into the existing game without touching pinned files **[planned — wave 2, small]**

| File (not pinned) | Change |
|---|---|
| `js/flags.js` | `lifesim: false` in `DEFAULTS`; `lifesim: [true, false]` in `ALLOWED`. `?ff=lifesim` turns it on for a tester. `tests/flags.test.mjs` gets one case. |
| `js/lobby.js` | when `flag('lifesim')`: one card on the home screen ("מסלול חיים · חדש") and `case 'life': return import('./lifesim/ui/app.js').then((m) => m.open(root))`. With the flag off not one byte of the simulator is downloaded. |
| `index.html` | no `modulepreload` for the simulator (keeps PF-6, the lobby byte budget) |
| `js/saves.js` | `NEVER_EVICT` gains `rr2-life:` so the board game's eviction never deletes a life |
| `js/account.js` | `isDeviceKey` gains the `rr2-life:` prefix so "delete my data on this device" removes lives too |
| `tests/run_all.sh` | rows for `lifesim_core` (tier 0) and the later suites |
| `tests/preload.test.mjs`, `render_api.test.mjs` | no change expected; both were re-run with the new folder present and pass |

Energy (⚡ rolls), stars, achievements, daily / weekly and groups are not connected to the simulator.

## 9. UI and 3D contracts **[contract built · screens planned]**

- `ui/app.js` owns one `state` and one `slot`. Every action is `r = game.dispatch(state, action); if (r.ok) storage.save(…)`;
  after a load, `game.resume(state)`. A reference into the state does not survive a dispatch (it commits a copy).
- A scene is drawn from `game.sceneView(state)` and the board from `game.boardView(state)`; the full contract — flow states,
  the `SceneView`, proposals, save points, the accessible list, the anchors of the shop — is **`CONTRACT-scene.md`**.
- The character still receives a **view model**, never the state:
  `{ageBand: 18|25|35|…, look, outfit, posture: 'neutral'|'tired'|'proud', props: ['boxes','old-pc'], timeOfDay}`.
- The 3D layer may drop frames, lose its WebGL context or be absent; the game continues: `sceneFailed` → `useLite`.
- One scene at a time; switching disposes the previous one (budgets in `04` §6). The landing square is known from `rolling`
  on, so the scene can be preloaded during the dice animation.

## 10. Online and competition **[planned, needs owner decision]**

Unranked by default. The design keeps the door open: a life is fully described by `{seed, forced template, rules, list of
monthly choices}`; a server could replay it with the same core (pure, deterministic, integer) the way `verify-result` replays
board games. Nothing is sent anywhere in schema 1.

## 12. Clock, board, flow, scenes **[built, schema 3]**

| Module | What it is | State it owns |
|---|---|---|
| `content/calendar.js` | 30-day month, pay day 1st, bills day 10th, a turn = 5 days, a visit = 1 day | — |
| `clock.js` | the one clock: `advance(st, days, {handlers, hooks})`, `schedule` / `cancel`, `preview`, `describe`, `signal` | `state.clock {day, seq, items[{id, due, kind, data, n}], done{id: day}, last}` · `state.signals[]` |
| `sim/month.js` | `tickOpen` (steps 0–3b) · `tickClose` (4–8) · `tick` = both | `state.cycle {m, rec, netSalary}` between the two |
| `board.js` + `content/board.js` | the ring of 24, levels A / B / C, `rollTurn` (3 draws of `board`), `applyShort` | `state.board {pos, turn, laps, visits}` |
| `flow.js` | the ten states, `makeFlow({scenes, handlers, boardDecisions})` → `dispatch` / `allowed` / `resume` / `sceneView` | `state.flow {state, cur}` · `state.plan` |
| `scenes/contract.js` | `defineScene`, `checkView`, `checkProposal` | — |
| `scenes/shop.js` + `content/scenes/shop.js` | the reference scene's logic: `generate`, `oddsBp`, `truth` (tests only), the module `shop` | `state.scenes {n, open, lastClosed, list{id: instance}}` |
| `sim/business.js` | an owned shop: `openBusiness`, the monthly result and hidden-fact handlers, `closeBusiness` | `state.assets[]` · ledger `A:business:<id>`, `I:business`, `X:business:*` |
| `game.js` | the assembly a view imports: `dispatch`, `allowed`, `resume`, `boardView`, `sceneView`, `advance` | — |

Rules (each has a test; `06-BRIEF-V2-DELTA` §1 has the reasons):

1. **One clock.** Nothing else knows what day it is. `problems()` checks `state.month === floor(day / 30)` and that a month is
   open exactly from the 1st to the 10th.
2. **In date order, once.** `advance()` processes the cycle halves and the queued items up to the target day, earliest first
   (same day: cycle, then items in scheduling order). An id is unique while queued and for 400 days after it ran. A missing
   handler throws. Any split of a period gives the same state as one jump.
3. **One mover.** The board game changes state only through `flow.dispatch()`. It clones, runs the transition, commits on
   success; an exception commits nothing. Month mode (`tick()`) is for bots and tools and also carries the clock.
4. **Streams.** A roll takes exactly three draws of `board`. A scene instance is generated by a private generator seeded from
   `(game seed, 'shop:' + serial)`; no world stream moves, so the economy of a seed is the same whatever the player meets.
5. **Hidden facts are state.** They are stored in the instance (local, unranked play). `view()` never returns them; the tests
   scan every view for hidden keys and numbers.
6. **Net worth** = cash + active assets at book value − liabilities (a shop is carried at cost: `03-ECONOMY` §15).

Ledger keys of the new entries: `m<month>:board:<turn>` · `m<month>:shop:<instance>:<check>` · `m<month>:biz:<asset>:buy` ·
`m<month>:biz:<asset>:<k>:{rev,goods,rent,wages,other,tax}` · `m<month>:biz:<asset>:{lease,equip,area,debt,close}`.

## 11. Test strategy (brief §21)

Run today (branch `work/life-c`, schema 3): `lifesim_core` **171 / 0** · `lifesim_golden` **30 / 0** (2,400 schema-1 lives byte-identical) · `lifesim_time` **75 / 0** · `lifesim_recovery` **90 / 0** · `lifesim_clock` **82 / 0** (incl. 1,500 schema-2 lives byte-identical) · `lifesim_flow` **68 / 0** · `lifesim_shop` **71 / 0**.

| Area (brief §21) | Test | Status |
|---|---|---|
| Economy: entries balance; no money from nowhere; no double income; loans and repayment; interest and terms consistent | sections A, D, E | **built** |
| Economy: a sale removes ownership and future income; currency conversion cannot profit from rounding | `lifesim_assets.test.mjs` (sell → `A:asset` zero, no further `I:rent`; 10,000 random there-and-back conversions never gain) | planned with assets / second country |
| Progress: 80 % threshold; opens once; saved; continues after opening | section H | **built** for chapter 1; chapter 2 transition test planned |
| Story: no event with an absent person or a sold asset; follow-ups match the choice; no implausible repetition | `lifesim_story.test.mjs`: 2,000 seeds × 60 months with random choices; assert cast present, follow-up source choice equal, cooldown respected, ≥ 35 % quiet months | planned |
| Advisor: no double consumption; failure burns nothing; never negative; answers from the right state | section G | **built** |
| Saves: old and new; refresh mid-action; close and return; migration and restore | section F (save at any month → continue = uninterrupted; save every month; truncated, edited and forged saves; newer schema; migration 0 → 1; full storage) | **built**; fixtures per schema from the first bump |
| Security: other players' data; double action on retry; buying without money by editing the request; user content runs no code; outside input checked | local mode: forged-save test (F) and "refused loan creates no money" (E) are built. Server items apply only if a server is added (§10) | partly built |
| Experience: full path on desktop and phone; Hebrew RTL; keyboard; 3D and fallback; error and weak connection | `lifesim_e2e.py` (Playwright, 1280 × 800 and 390 × 844): opening → 12 months → chapter opened → reload → continue; `a11y_e2e.py` cases; `?ff=board2d:on`-style forced 2D | planned with the UI |
| Time (brief v2 §27): no double charge and no vanished event when several days pass | `lifesim_clock`: day by day vs. one jump vs. random splits (120 lives × 400 days, and with an owned shop); 300 scheduled items across random jumps, each once on its day; one-time plan requests used once; `preview` = what `advance` then does | **built** |
| Flow (brief v2 §15, §27): double roll / purchase / charge / reward; outcome after a reload; no exit that loses a decision; failures | `lifesim_flow`: 167 wrong-state actions leave the state byte-identical; a save + load after every action of six games gives the same final state; an engine that throws half way commits nothing | **built** |
| Scene (brief v2 §13, §27): refresh does not re-roll a deal; re-entry gives no reward; a blocked interaction always explains itself | `lifesim_shop`: 500 seeds; inspections reveal and never change the model; odds calibrated against acceptance; every change over time explained | **built** (logic); camera / collision tests wait for the 3D scene |
| **Many seeds** | section I and `tools/lifesim-sim.mjs`: 500 seeds × 3 backgrounds × 2 policies × 36 months; health check after every month; per-background and per-template table; assertions: every template has a way forward, careless play collapses more than careful play, backgrounds are not forced equal | **built** |
| Dominant paths | `tools/lifesim-sim.mjs --dominance` (planned): share of winning lives per first-year plan; fail if one plan exceeds 60 % in every background | planned with time blocks and study |

Test hygiene: pure Node suites join tier 0 of `tests/run_all.sh`; browser suites run one at a time (2 cores) on ports
14700–14720.

## 13. Schema 4 and rules 3 — after the independent review **[built]** (branch `work/life-fix`)

| What | Where |
|---|---|
| `SCHEMA = 4`: `state.chapter {earn, bizNet, bizRan, lost, regain}`, `state.person.gender`; migration 3 → 4 (`state.js migrate3`) keeps every schema-3 field and the life's rules number, and removes a stale shop follow-up from the queue | `state.js`; fixture `tests/fixtures/lifesim/golden-schema3.json` (18 saves, every flow state) |
| `ECON.rules = 3`; a life keeps its number: `rulesOf(state)` switches `tracks`, `fairOpen`, `debtCap`, `wear`, `grants`. `generateOpening(seed, {rules})` rolls the opening of an older number (the golden runs use it) | `content/economy.js`, `opening.js`, `sim/legacy.js` (`legacy1.open`, `legacy2`) |
| The story is wired into the game: `game.HOOKS`; the hook's `ctx.asset`; `story.absorb()` reads `state.signals` | `game.js`, `sim/month.js`, `story.js`, `content/events/shop_life.js` |
| `problems()` also refuses: a flow state that cannot move (a decision state with nothing pending, a scene state without its instance, a turn that does not match the board), and anything processed after "now" (clock ids, signals, ledger months, goals, loans) | `state.js` |
| Import cycle, on purpose and safe: `clock.js → sim/month.js → sim/business.js → clock.js` (only functions are used across it, never at module evaluation) | — |
| Hebrew form: `lang.js` (`pick`, `render`, `g`, `formOf`); texts that reach a screen directly carry no token | `lang.js`, lint in `tests/lifesim_review.test.mjs` H |

## 14. Schema 5 — the first year completed and the globe **[built]**

- `state.study` (null | the course) and `state.world` {chapter, opened, goals, countries, props, fund, market, career,
  certs, history, …}. Migration 4 → 5 adds both with defaults and changes nothing else (`state.js`); fixture
  `tests/fixtures/lifesim/golden-schema4.json` (12 saves written by the untouched `4228039` code).
- A life that uses none of it is unchanged: the new step of bills day (`sim/month.js` 5b) and the chapters after the first
  write to `state.world` only — never to the log, the ledger or a stream. The schema-1 and schema-2 golden lives stay
  byte-identical (`toSchema2` drops `study` and `world`).
- New pure modules: `sim/{study,career,property,invest,chapters,history}.js`, `scenes/desk.js`, `globe/{model,decisions}.js`.
  Browser-only: `globe/globe3d.js` (three.js by relative path, dynamic import from the globe tab only), `ui/views/globe.js`.
- Decisions about what is owned are board decisions of the flow machine (`globe/decisions.js` → `game.js`
  `BOARD_DECISIONS`): propose → confirmation sheet → apply once, on a copy.

## 15. Schema 6 and rules 4 — after the independent review of the globe wave **[built]** (branch `work/life-globe-fix`)

- `state.js`: `SCHEMA = 6`, `schema6World`, `MIGRATIONS[5]` (`migrate5`), `BANDS`, the new checks of `problems()`.
  Schema 6 adds counters inside `state.world` only (`career.senior`, `bizRanN`, `bizProfitN`, `rentN`, `goals[n].c.strong`)
  and optional fields that exist only when used (`listing.forced`, a fund sale's `toDebt`, `arrangement.seized` /
  `fromSales`, `world.offerN['<kind>:until']`, `job.stableBp` / `job.hoursAdd`, `study.off`, `housing.full`).
  Fixture: `tests/fixtures/lifesim/golden-schema5.json` (ten saves written by the untouched 9979282 code,
  `tools/lifesim-golden5.mjs`). The fixtures of schemas 1–4 are byte-identical (sha-256 in `tests/lifesim_fixes.test.mjs`).
- `content/economy.js`: `ECON.rules = 4`, `ECON.v4`, `RULES[4].v4`. Everything that changes an outcome reads
  `rulesOf(st).v4`; the fixes of faults (18.1 of 03-ECONOMY) apply to every life.
- `content/chapters/index.js` `goalsFor(chapter, rules)`: a goal that carries `rules: n` exists from rules n on;
  `sim/chapters.js` reads the goals of a life through it (`goalsOfLife`).
- `sim/credit.js` ⇄ `sim/property.js` ⇄ `sim/invest.js` import each other (a collapse sells; a sale pays the
  arrangement). Every use is inside a function — no top-level use across the cycle.
- `game.js`: `currentChapter(state)`, `playedChapters(state)`, `boardView().chapter` (the chapter being played) and
  `boardView().chapters`. `globe/model.js`: `worldLogLine`, `eurText`, `chaptersPlanned`.
- UI files changed by this branch: `ui/views/board.js` (goal panel), `ui/views/status.js` (chapter panel, arrangement
  and collapse lines, the family home, the lifestyle rule), `ui/views/summary.js` (every chapter), `ui/views/globe.js`
  (planned chapters apart, "לפי ספר החשבונות", the euro), `ui/journal.js` (chapter lines), `ui/main.js` (`deskSheet()` — the
  desk's own header is put in place after the shared sheet is drawn; `ui/views/scene.js` is not touched), `ui/text.js`
  (one line: `logLine` falls back to `L.worldLogLine`), `css/lifesim-globe.css` (landscape phones).
- `globe/globe3d.js`: the dashed edge of a country that is not open is a vector line on the sphere
  (`THREE.LineDashedMaterial`, its scale follows the zoom); the texture keeps the fill and a thin solid edge.
