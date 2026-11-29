# CONTRACT — the story hook of the month tick

Owner: teams 2 + 3 (simulation, `js/lifesim/sim/*`, `js/lifesim/time.js`). Reader: team 7 (`js/lifesim/story.js`,
`content/events/*`, `content/people.js`). Branch `work/life-a`. A change here goes through the owner.

Status line (kept current by the owner):
**v1 — signature frozen and implemented (commit `7db0065` and later on `work/life-a`); covered by `tests/lifesim_recovery.test.mjs` section D and `tests/lifesim_time.test.mjs` section E.**
**v1.1 (branch `work/life-c`, schema 3) — additive only: §7 below (`state.signals`, the hook's day). Nothing of v1 changed.**

## 1. The one hook point

```js
import { tick, step } from './sim.js';          // sim.js stays as a facade over sim/{month,work,credit,macro,goals}.js

tick(state, choice = {}, hooks = {})            // mutates and returns state — one month
step(state, choice = {}, hooks = {})            // the same on a copy (what the UI uses)

hooks.story?.(state, ctx)                       // ← the only place the story engine is called from the simulation
```

- Called **exactly once per `tick`** of a life whose `state.status === 'active'`, and never otherwise.
- Position in the month ("3b"): after `state.month` was advanced, after the economy moved (1), after work events —
  layoff, application, hiring — (2) and after income was posted (3: salary, family support); **before** borrowing (4), bills
  (5), early repayment (6), clearing of unpaid bills / overdraft (7) and month end (8: raise, energy, collapse check, goals).
  So money the story takes is paid from this month's income, and the bills of the month still come after it.
- The return value is ignored. The hook must be synchronous and deterministic (no clock, no `Math.random`, no I/O).
- The simulation does not catch: an exception in the hook leaves `tick` unfinished. `step()` works on a copy, so the UI's
  committed state is safe; in tests a throw should fail loudly.
- With no hook installed the month runs exactly the same, minus the story.

## 2. `ctx`

```js
ctx = {
  month,                     // int — state.month (already this month's number)
  answer,                    // choice.event passed through untouched (shape is team 7's: {id, choice}); null when absent
  rng: {
    card,                    // float in [0,1) — THE draw for "which card this month"
    followUp,                // float in [0,1) — THE draw for "does a follow-up happen"
    extra(tag),              // float in [0,1) — deterministic function of (the story stream's position, tag:string);
  },                         //   consumes nothing; the same tag in the same month returns the same number
  energy,                    // int 0–10 at the start of this month
  low,                       // bool — energy ≤ ECON.time.lowAt (3)
  plan,                      // frozen copy {work, extra, study, side, people, story, free, total} — time blocks of this month
  freeBlocks(),              // int — blocks still free right now
  spendBlocks(n, label),     // → true and the blocks are taken (counted as `story` blocks) | false and nothing changed
  pay(tag, memo, amount, account = 'X:story'),      // → {paid, unpaid}: from cash, then overdraft, the rest becomes an unpaid bill
  receive(tag, memo, amount, account = 'I:story'),  // → amount: cash in
  addEnergy(delta, label),   // int; the month's total from the story is limited to −2…+2; shown in the month summary with `label`
  note(t, d),                // a line in state.log {m, t, d}
}
```

Rules of the helpers:

| Helper | Rule |
|---|---|
| `rng` | Stream `story` (`state.rng.story`). The tick draws **exactly two** numbers from it every month — also when no hook is installed and when there is no card — so the stream position is always `2 × months`. The story engine must not call `rng.next(state, …)` itself on any stream. `extra(tag)` is for secondary detail (a delay inside `after: [3, 6]`, a `chanceBp`); it never moves a stream. |
| `pay` / `receive` | `amount` = positive integer agorot (throws otherwise). `tag` is a short `[a-z0-9_-]+` string, unique within the month — the ledger key is `m<month>:story:<tag>` and a repeated key throws (use `<eventId>-<choiceId>`). `account` must match `X:story` / `X:story:<sub>` for `pay` and `I:story` / `I:story:<sub>` for `receive`. Entry kind is `'story'`, `memo` is the Hebrew line the ledger shows. |
| money model | There are no receivables in schema 2. Lending to a friend is `pay` (an expense) now and `receive` (income) if it comes back. Net worth stays `cash − liabilities`. |
| `spendBlocks` | Takes from the blocks that are still free this month. `n` = integer ≥ 0. With a `label` it leaves a log line `story-blocks`. A choice that costs a block is only applicable when it returns `true`; the UI can ask in advance with `time.planMonth(state, choice).free`. Story blocks cost no energy by themselves (use `addEnergy`), but a month with no free block left has no rest (+2 is lost). |
| `ctx.plan.people` | `1` when the player gave a block to people this month (+1 energy is already counted by the simulation); the story engine decides whom it moves. |

## 3. What the story engine may read and write

| | |
|---|---|
| Writes directly | only `state.story` and `state.people` |
| Writes through `ctx` | money (`pay`, `receive`), time (`spendBlocks`), energy (`addEnergy`), log (`note`) |
| Reads | anything in `state` except `state.rng` (it gets its numbers from `ctx.rng`); derived numbers from `view(state)` |
| Never | `state.rng`, the ledger, `household`, `job`, `loans`, `overdraft`, `arrears`, `arrangement`, `time`, `goals`, `macro` |

Not offered in v1 (ask the owner when an event needs it): changing the job, the housing, the family obligation or the support
from an event. `opp_city` (a move) and `r2` (refusing the family firm) need these; they will come as `ctx.*` helpers, not as
direct writes.

## 4. State the simulation provides for the story (schema 2)

```js
state.story  = { seen: {}, pending: [], cooldown: {}, current: null, flags: {} }   // created empty; the inside is team 7's
state.people = {}                                                                  // created empty; team 7 fills it on its first call
state.rng.story                                                                    // uint32 — do not touch
```

- The migration from schema 1 creates the same three for an old save. The opening generator does not create people: build the
  cast on the first hook call (`if (!state.story.cast) …`), from `state.person.tpl` / `state.person.connections`.
- A card shown to the player before month `m` lives in `state.story.current`; the player's answer arrives in the tick of month
  `m` as `ctx.answer`.

Simulation facts an event may test (all plain state, all saved):

| Fact | Where |
|---|---|
| what happened last month / this month so far | `state.log` entries `{m, t, d}` with `t` in: `hired`, `laid-off`, `quit`, `hours`, `unpaid-leave`, `raise`, `shock`, `loan-new`, `loan-refused`, `loan-missed`, `loan-closed`, `lifestyle-refused`, `plan-rejected`, `burnout-drop`, `low-energy`, `story-blocks`, `arrangement-start`, `arrangement-more`, `arrangement-missed`, `arrangement-end`, `moved`, `rules-upgraded`, `bankrupt` (rules-1 lives only). The log keeps the last 60 lines. The unplanned expense (`shock`) and month-end notes of month `m` are written after the hook: read them in month `m + 1`. |
| collapse and recovery (GDD §12, task T7-05) | `state.arrangement` — `null`, or `{start, count, balance, payment, monthsLeft, …}` while a debt arrangement runs; `state.record.arrangements` (how many ever), `state.record.lastEnd` (month the last one was fully paid). A collapse no longer stops the life: `state.status` stays `'active'`. |
| warning before a collapse | `view(state).collapse` → `{arrearsBp, missed, of}` (unpaid bills as a share of the collapse threshold in bp; the worst run of missed loan payments; out of 3) |
| time and energy | `state.time.energy`, `view(state).blocks`, `view(state).lowEnergy` |
| work | `state.job` (`hours: 'full' | 'part'`), `state.work.*` |

## 5. The `choice` object after this wave (02-ARCHITECTURE §4)

```js
choice = {
  lifestyle, apply, quit, borrow: {amount, months, label?}, repay: {loanId, amount},        // schema 1, unchanged
  hours: 'full' | 'part',          // with `apply`: the kind of position asked for; alone: change hours in the current job
  plan: { extra: 0–2, study: 0|2|3, side: 0–3, people: 0|1 },   // time blocks; kept from month to month until changed
  drop: 'extra' | 'side' | 'study' | 'work',   // which activity to give up in a month that starts with energy 0
  event: <anything>,               // the answer to the current story card → ctx.answer
}
```

Every field stays optional; an invalid field is ignored and, for the plan, reported (`plan-rejected` in the log, reason in
`state.time.last.rejected`).

## 6. Test obligations on team 7's side that this contract makes possible

- "story draws never move `macro` / `job` / `shock`": compare `state.rng` of a life played with and without the hook — every
  stream, including `story`, must be identical.
- A hook that only uses `ctx` can never break `problems(state)`; run it after every month.

## 7. Addendum v1.1 — the board, the clock and `state.signals` (schema 3; nothing above changed)

Since schema 3 the month is driven by a calendar (`js/lifesim/clock.js`): the hook is called on **pay day, the 1st of the
month** (`tickOpen`), and the bills of §1 come nine days later, on the 10th (`tickClose`). In month mode (`tick()`) both still
happen in one call. The signature, `ctx`, the two draws per month and every rule of §1–§6 are exactly as before.
`choice.event` reaches the hook from the standing plan (`state.plan.event`), once, and is then removed.

**New, read-only for the story engine: `state.signals`** — neutral descriptors of things that happened on the board or in a
scene, so that a follow-up event can be chosen without the scene knowing anything about the story:

```js
state.signals = [ { id, day, type, data }, … ]     // newest last; at most 80 are kept
```

| `type` | When | `data` |
|---|---|---|
| `board.people` | the player landed on "פגישה ברחוב" | `{turn}` |
| `shop.bought` | the first shop was bought | `{instance, asset, price, pay: 'cash' | 'seller', checked: [fact ids], offers: n}` |
| `shop.declined` | the player walked away from the deal | `{instance, checked: [fact ids], offers: n}` |
| `shop.expired` | the offer ended without a decision | `{instance, visits}` |
| `shop.followup` | scheduled by the scene: 30 days after a purchase, 21 days after walking away | `{instance, outcome: 'bought', asset}` · `{instance, outcome: 'declined', after: 'sold' | 'relist'}` |
| `business.closed` | the player closed the shop | `{asset, months}` |

Rules:

- A descriptor carries ids and numbers only — no text, no judgement, no money to pay. Wording and consequences are team 7's.
- `id` is unique; a descriptor is added once, on the day it happens (`day` = `state.clock.day`, 30 days to a month).
  A scheduled one (`shop.followup`) appears on its day however time was advanced.
- The story engine **reads** `state.signals` and records what it used in its own `state.story` (for example
  `state.story.seen['sig:' + id]`). It never writes or removes signals.
- More about the thing itself is readable state: `state.scenes.list[instance]` (`status`, `result`, `name`, `owner.name`) and
  `state.assets` (`name`, `months`, `last`, `total`). Do not read the instance's `truth`, `hidden`, `floor`, `patience`:
  they are what the player does not know.
- Tested on the simulation side: `tests/lifesim_shop.test.mjs` J (a hook reads the follow-up in the month after it appeared).

## Implementation status

| Part | State |
|---|---|
| This document | written first, before the code (`65f7bba`) |
| `tick(state, choice, hooks)` / `step(…)` with `hooks.story` at step 3b | built — `js/lifesim/sim/month.js` |
| `ctx.rng` (`card`, `followUp`, `extra(tag)`), stream `story`, schema-2 fields `state.story` / `state.people` | built — `rng.js` `STREAMS`, `state.js` |
| `ctx.pay` / `receive` / `note` | built; bad input throws (tested) |
| `ctx.spendBlocks` / `freeBlocks` / `plan` / `addEnergy` | built — `js/lifesim/time.js` |
| `state.arrangement`, `state.record`, `view().collapse`, `view().arrangement` | built — `sim/credit.js` |

## Notes for team 7 after the implementation

1. **Lives on rules 1.** A schema-1 save is migrated with `state.rules === 1` and keeps the old economy (no time plan, a collapse
   ends the game) until the player accepts the new rules (`upgradeRules(state)`). The hook is still called for such a life while
   it is active: `ctx.plan` is then 8 loose blocks, `spendBlocks` works against those 8, `addEnergy` does nothing (returns 0),
   `ctx.energy` is 7 and `ctx.low` is false. A life that has ended (`status === 'bankrupt'`, rules 1 only) never calls the hook.
2. **Run your tests against this branch**: `import { tick, step, view, generateOpening, problems } from '../js/lifesim/index.js'`
   in `/home/claude/wt-life-a`. `index.js` also exports `time` (`time.planMonth`, `time.timeSummary`, `time.NAMES`).
3. **The import scan is now recursive.** `tests/lifesim_core.test.mjs` (section C) reads every `.js` under `js/lifesim/` except
   `ui/`, `view3d/`, `services/`: only relative imports that stay inside `js/lifesim`, and none of the words `document`,
   `window`, `localStorage`, `requestAnimationFrame`, `performance`, `THREE` outside comments. `story.js`, `content/people.js` and
   `content/events/*` are covered by it as soon as they exist.
4. **`state.story.flags`** is created empty for you; `state.story` may hold more keys of yours (it is plain JSON and is saved).
   `problems(state)` only checks that `state.story` and `state.people` are objects.
5. **People block.** `ctx.plan.people === 1` is the only signal; which person it was is yours to store (for example from
   `ctx.answer` or a field of your own in `choice.event`).
6. **Collapse storyline (T7-05).** The month a collapse happens ends with `state.arrangement.restart === state.month` and a log
   line `arrangement-start` (first) or `arrangement-more` (again); you see it in the hook of the next month. A renter's move is
   the log line `moved`. The end is `arrangement-end` and `state.record.lastEnd`. While it runs: no loans, no overdraft, the
   lifestyle `comfortable` is refused, and a chapter does not open.
