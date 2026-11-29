# 02 — ARCHITECTURE: "מסלול חיים"

Status marks: **[built]** = in the repo on this branch and covered by `tests/lifesim_core.test.mjs` · **[planned]**.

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
```

| Layer | May import | Must not |
|---|---|---|
| **Simulation core** `js/lifesim/{sim,opening,state,ledger,money,rng,advisor,bots,storage,index}.js` | its own files and `content/*` | anything outside `js/lifesim`; `document`, `window`, `localStorage`, `Date`, `Math.random`, `performance`, three.js |
| **Content** `js/lifesim/content/**` | `money.js` helpers at most | logic, state mutation, randomness |
| **UI** `js/lifesim/ui/**` | core via `index.js`; `js/flags.js`, `js/motion.js`, `js/audio.js`, `js/bus.js` (none pinned) | writing to state directly (only `tick` / `step` / advisor / storage calls); computing money itself |
| **3D** `js/lifesim/view3d/**` | three.js, `js/render/quality.js`; reads a **view model** built by the UI | importing the core's mutators; holding game state |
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

`tick(state, choice, hooks)` in `js/lifesim/sim/month.js` (`sim.js` is the facade; the code is split into `sim/{month,work,credit,macro,goals,legacy,util}.js` and `time.js`). Since schema 2: `choice` also takes `hours`, `plan{extra, study, side, people}`, `drop`, `event`, and `repay.loanId` may be `'arrangement'`; `hooks.story(state, ctx)` is called once, at step 3b (after income, before borrowing and bills) — the full contract is `CONTRACT-story.md`. The header of `sim/month.js` lists the steps; the order is part of the rules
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

## 9. UI and 3D contracts **[planned]**

- `ui/app.js` owns one `state` and one `slot`. Every action is `state = step(state, choice); storage.save(...)`.
- The 3D layer receives a **view model**, never the state:
  `{scene: 'room-family'|'room-rent'|'work-service'|…, ageBand: 18|25|35|…, look, outfit, posture: 'neutral'|'tired'|'proud', props: ['boxes','old-pc'], timeOfDay}`.
  It may drop frames, lose its WebGL context or be absent; the game continues (2D portrait and a still image of the scene).
- One scene at a time; switching disposes the previous one (budgets in `04` §6).

## 10. Online and competition **[planned, needs owner decision]**

Unranked by default. The design keeps the door open: a life is fully described by `{seed, forced template, rules, list of
monthly choices}`; a server could replay it with the same core (pure, deterministic, integer) the way `verify-result` replays
board games. Nothing is sent anywhere in schema 1.

## 11. Test strategy (brief §21)

Run today (branch `work/life-a`): `lifesim_core` **171 / 0** · `lifesim_golden` **30 / 0** (2,400 schema-1 lives byte-identical) · `lifesim_time` **75 / 0** · `lifesim_recovery` **90 / 0**.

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
| **Many seeds** | section I and `tools/lifesim-sim.mjs`: 500 seeds × 3 backgrounds × 2 policies × 36 months; health check after every month; per-background and per-template table; assertions: every template has a way forward, careless play collapses more than careful play, backgrounds are not forced equal | **built** |
| Dominant paths | `tools/lifesim-sim.mjs --dominance` (planned): share of winning lives per first-year plan; fail if one plan exceeds 60 % in every background | planned with time blocks and study |

Test hygiene: pure Node suites join tier 0 of `tests/run_all.sh`; browser suites run one at a time (2 cores) on ports
14700–14720.
