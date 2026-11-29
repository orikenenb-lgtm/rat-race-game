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

---

## Team 7 — story, relationships (worker B, branch `work/life-b`, worktree `/home/claude/wt-life-b`)

Tasks T7-01 (event engine), T7-02 (six recurring characters), T7-03 (central opportunity), and most of T7-04's content.
No push / PR / deploy. Files touched: `js/lifesim/story.js`, `js/lifesim/content/people.js`, `js/lifesim/content/events/*`,
`tests/lifesim_story.test.mjs`, this section. Nothing else (no `sim.js`, `state.js`, `rng.js`, no pinned file).

| # | Step | Status | Evidence (run on 2026-11-29) |
|---|---|---|---|
| B1 | Event engine `js/lifesim/story.js` | done | `node tests/lifesim_story.test.mjs` → 109 passed, 0 failed (≈ 8 s) |
| B2 | People: 6 roles, 18 turns `content/people.js` | done | sections A, D, E, I of the suite |
| B3 | Events: 21 base + 12 follow-ups + 15 opportunity stages (48 events, 162 choices, 37 variants) | done | sections A, D, F |
| B4 | Opportunity `opp_stand` (6 events) and `opp_course` (9 events) | done | section G: started and ended in 720/720 lives (3 backgrounds × 3 templates × 40 seeds × 2 opportunities, 48 months) |
| B5 | Adapter to `CONTRACT-story.md` v1 (`Story.hook`) | done, verified on the real hook | the same suite on a scratch copy of `work/life-a` `450d491` + these files: 109 passed, 0 failed; that tree's `lifesim_core` 171 passed with these files present (its recursive import scan covers them) |
| B6 | Large run | done | `STORY_SEEDS=2000 STORY_MONTHS=60 node tests/lifesim_story.test.mjs` → 109 passed (119,781 months, quiet 48.6 %) |
| B7 | `lifesim_core` and the engine pin on this branch | unchanged | 170 passed, 0 failed; `node tools/build-edge.mjs --check` exit 0 |

Measured in the default run (500 seeds × 36 months, random answers, 15 % of cards left unanswered for a month): quiet months
42.0 % (asserted range 35–60 %); 8,554 cards, of them 121 hard; 2,351 character turns; 636 defaults applied; 29 follow-ups
dropped and 13 cards withdrawn because a person, a job or an asset was gone; ₪0 of story payments turned into unpaid bills.

### How it plugs in

```js
import { hook } from './story.js';
tick(state, choice, { story: hook });        // choice.event = { id, choice } answers the card on the table
card(state, { freeBlocks })                  // what the UI shows: title, context, cast, choices {label, later, enabled, why, now:{cash, blocks, energy}}
state.story.last.events                      // what happened this month (card / waiting / answered / refused / withdrawn / turn / dropped / time-with)
turnText(state, id) · peopleView(state) · problems(state)
```

- `step(state, input) → {events, effects}` is the engine: it changes only `state.story`, reads no random stream, and returns
  money / time / energy as effects. `hook(state, ctx)` is the 15-line adapter that feeds it `ctx.rng` and sends the effects
  through `ctx.pay / receive / spendBlocks / addEnergy / note`.
- Random numbers: `ctx.rng.card` decides "is there a card, and which"; `ctx.rng.followUp` decides a follow-up's chance;
  `ctx.rng.extra('variant' | 'delay')` the rest. The cast, the stake, the fee and the opportunity come from a hash of
  `state.seed` — no stream is consumed, and creating the story at month 0 or month 9 gives the same people (tested).
- Ledger: `X:story:{social, leisure, home, study, lent, stake}` and `I:story:{extra, side, repaid, stake}`; tag =
  `<event>-<choice>-<n>`. As the contract says, there are no receivables: what a friend still owes and what is still staked
  is story memory (`state.story.lent`, `state.story.assets`), not an account.
- A choice the player cannot pay for (cash at the hook) or has no free blocks for is refused before anything happens: the
  card stays and nothing is charged.

### Open points against the contract (for the integrator)

1. **People live in `state.story.people`, not in `state.people`.** The worker brief said "all state you own lives under
   `state.story`"; the contract also allows `state.people`. `state.people` is left as the simulation created it (`{}`).
   Moving it is a change in `init()` and one accessor; say which one is wanted.
2. **`first_payslip` and other texts are not indexed to prices.** Amounts are nominal ₪ (team 2 reviews the numbers).
3. **Not wired, because the contract does not offer it yet:** an event cannot change the rent, the job, the family obligation
   or the support. So `landlord_raise` from the GDD list was written as `landlord_boiler` (a one-time cost), and the `r2`
   "refuse the family firm" story and `opp_city` (T7-05) are not written.
4. **The course costs time only at its turning points.** The monthly study blocks belong to the study track (T2-05); the
   flag `state.story.flags.certificate` is there for it to read. Likewise `stand_formal` / `stand_continues` and the asset
   `state.story.assets.stand` are the hand-over to the first business (T2-06). If the simulation later holds the business in
   `state.assets` with `id: 'stand'`, a `status` of `sold` / `closed` there is honoured by the story (tested).
5. Free blocks in the stand-in ctx of the schema-1 tree are a fixed 3 a month; on the real hook they come from `time.js`.

### Event format (what `content/events/*.js` may contain)

`{id, kind: story | follow-up | opportunity, base (in the monthly pool), must (drawn as soon as eligible), opp, stage, tone:
good | neutral | hard, feel, title, tags[], when: {minMonth, maxMonth, need[], notWithin: {self, tags: [[tag, months]]}},
weight, max, cast[], about[], assets[], amounts{}, rates{}, onShow[], context, variants[{id, w, need[], mod[[cond, ±w]],
context, amounts, rates}], choices[{id, kind, label, later, need[], effects[]}], wait, default}`

- Conditions (`need`): `month>=` `cash>=` `cashMonths>=` `worked>=` `jobMonths>=` `energy<=` `skill:x>=` `rel:p>=` `trust:p>=`
  `memCount:p:tag>=` `since:flag>=` `count:event>=` `lent:p>=` `staked:asset>=` · `job[:id]` `housing:rent|family`
  `has:obligation|support|guarantor|loan` `tpl:` `conn:` `present:p` `met:p` `flag:` `seen:` `chose:event=a,b` `mem:p:tag`
  `asset:` `opp:<id>|idle|active` `variant:a,b` `regime:` `shockRecent` `arrears` `overdraft`. `!` negates, `|` is "or".
  A condition on the economic background (`bg:`) is rejected by the lint.
- Effects: `rel` `trust` `mem` `flag` `unflag` `time` `energy` `out [sub, amount, memo]` `in` `lend [person, amount, memo]`
  `repay [person, rate, memo]` `writeoff` `invest [asset, amount, memo]` `grant` `payout` `dividend` `meet` `leave` `back`
  `oppEnd` `follow {id, after: [lo, hi], chanceBp, else}`; any effect may carry `if: [conditions]`.
- Text tokens: `{name:friend}` `{title:mentor}` `{amt:key}` `{g:זכר|נקבה}` (the player; `state.person.gender`, default `m`)
  `{g.friend:זכר|נקבה}` (a character; each character's form is fixed per life by the seed, names are used for both).
  Sentences that address the player are written without a gendered word where Hebrew allows it; 19 strings carry a
  `{g:…}` pair. Task T7-06 still has to add the gender choice itself and a read-through by a Hebrew editor.

### Rules the engine enforces (each has a test)

- A card is drawn only when its cast is present, met and not departed (an employer only while the job goes on), its assets
  are held, and its own conditions hold; a card already on the table is **withdrawn** when that stops being true.
- A follow-up carries the event and the choice that created it and is shown only if that is still what the player chose; it
  is dropped when a person left, the job changed, or the asset was sold. A new workplace is a new person with no memory.
- At most one new card a month; no new hard card for two months after a hard card; per-event `max` and `notWithin`; one
  money request per tag window. 60 % of free months draw no base card.
- Nobody leaves while a card of theirs is on the table or while the opportunity is running.
- A turn (character development) never moves money, time or energy.

### Known gaps (do not present as finished)

- No UI: nothing renders the card yet (T8-01 / T8-02).
- Only two events are `hard` and one is tagged `disappointment`; loss and doubt mostly come from outcome variants (the stand's
  `thin` / `loss` bands, the failed practical exam, a friend who avoids a debt) and from turns (`family_hurt`,
  `employer_cools`, `friend_drifts`). Whether that is the right emotional mix needs a human read-through (T7-04 acceptance).
- By month 60 the base pool is nearly used up (most events appear once): chapter 2 needs its own content.
- Rare paths in the default run: `friend_pays_part` 4 lives, `friend_settles` 5, `course_retake` 10, `mentor_return` 3 of 500.
- Collapse storyline (T7-05) is not written; the story only notes a rough period (`flags.rough`) and offers `back_on_feet`.

### How to resume

1. `cd /home/claude/wt-life-b && git status && git log --oneline -6`
2. `node tests/lifesim_story.test.mjs` (109 / 0), `node tests/lifesim_core.test.mjs` (170 / 0), `node tools/build-edge.mjs --check` (exit 0).
3. After merging with `work/life-a`: the suite detects the hook by itself (first line of its report says which tick ran).
