# CONTRACT — the story hook of the month tick

Owner: teams 2 + 3 (simulation, `js/lifesim/sim/*`, `js/lifesim/time.js`). Reader: team 7 (`js/lifesim/story.js`,
`content/events/*`, `content/people.js`). Branch `work/life-a`. A change here goes through the owner.

Status line (kept current by the owner):
**v1 — signature frozen and implemented (commit `7db0065` and later on `work/life-a`); covered by `tests/lifesim_recovery.test.mjs` section D and `tests/lifesim_time.test.mjs` section E.**
**v1.1 (branch `work/life-c`, schema 3) — additive only: §7 below (`state.signals`, the hook's day). Nothing of v1 changed.**
**v1.2 (branch `work/life-fix`, schema 4) — additive only: §8 below (`ctx.asset`, `ctx.day`, the story as the board's default hook, the signal cards). Nothing of v1 / v1.1 changed.**
**v1.3 (branch `work/life-ch`, schema 7) — additive only: §9 below (`ctx.contract`). Nothing of v1 – v1.2 changed.**
**v1.4 (branch `work/life-ch`, no schema change) — additive only: §10 below (`ctx.partner`, the effect `{ptn:[op,…]}`, the conditions `ptn:…`). Nothing of v1 – v1.3 changed.**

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

## 8. Addendum v1.2 — the story on the board, real assets, signal cards (schema 4; nothing above changed)

### 8.1 The hook is the game's default

`js/lifesim/game.js` installs `story.hook` itself: `game.dispatch(state, action)`, `game.resume(state)` and
`game.advance(state, days)` run it on every pay day without the caller passing anything (`game.HOOKS`). `{hooks: {}}` turns
it off; `tick(state, choice, hooks)` is unchanged (month mode still takes the hook as an argument).
`tests/lifesim_board_story.test.mjs` F: 60 lives × 24 months through the clock are, month for month, the lives
`tick(state, choice, {story: hook})` gives.

### 8.2 `ctx` — two new members

```js
ctx.asset = {                      // a share in a small partnership as a REAL asset of the simulation (sim/business.js)
  open(id, name, amount, memo),    // amount ≥ 0 agorot from cash (0 = a share earned with work) → the asset; throws if amount > cash
  yield(id, value, memo),          // the end of a season for a partner who stays: value > book → the gain is paid out as taxed
                                   //   business income; value < book → the share is written down. → {profit, tax, net, writeDown}
  close(id, back, memo),           // leave for `back`: a gain is taxed income, a shortfall is written off → {back, gain, tax, writeOff}
}
ctx.day                            // state.clock.day at the hook (pay day on the board; bills day − 9 in month mode)
```

- The asset lives in `state.assets` (`kind: 'stake'`, `book`, `status`), in the ledger under `A:business:<id>`, in the net
  worth at half its book value (`STAKE.realBp`), and its season (three months from `open`) counts as months of running a
  business for the chapter goals. `id` follows the tag rule (`[a-z0-9_-]+`).
- The engine's own output for it is an effect `{type:'asset', op:'open' | 'yield' | 'close', id, name, amount | value | back, stake,
  tag, memo, src}`; `story.hook` sends it to `ctx.asset`. **A ctx without `asset` (a v1 harness) still gets the v1 entries**
  (`pay … X:story:stake`, `receive … I:story:stake` / `I:story:side`) — tested.
- The money model line of §2 is therefore narrower now: "no receivables" still holds for a loan to a friend; a stake in the
  stand is no longer an expense. Sub-accounts in use: `X:story:{social,leisure,home,study,lent,shop}` · `I:story:{extra,side,repaid}`.

### 8.3 `state.signals` is now read, and starts cards

`story.step()` reads `state.signals` every month (never writes it) and remembers each descriptor it used in
`state.story.sig[id]`. Memory: `state.story.shop = {instance, asset, state: 'bought' | 'closed' | 'declined' | 'expired', since}`.
Cards started by signals live in `content/events/shop_life.js` (`SIGNAL_EVENTS`, never in the monthly pool; `SIGNAL_CARDS` is
the table):

| Signal | Card | Condition |
|---|---|---|
| `shop.followup` (`outcome: 'bought'`) | `shop_first_month` → `shop_owner_call` → `shop_regular` → `shop_tab_back` | only while the shop is still run by the player |
| `business.closed` | `shop_closed_after`, a month later | every pending shop card is dropped; a shop card on the table is withdrawn |
| `shop.followup` (`outcome: 'declined'`, `after: 'sold' \| 'relist'`) | `shop_passed_sold` \| `shop_passed_relist` | — |
| `shop.expired` | `shop_missed` (at most three in a life, six months apart) | — |
| `board.people` | `street_meet` (the friend; at most four, five months apart) | the friend is around |

- A pending card born from a signal is `{id, due, from: null, choice: null, sig, ref}`; `card().sig` names the signal.
- New tokens for these cards: `{shop:name}`, `{shop:owner}`, `{g.owner:זכר|נקבה}` — read from
  `state.scenes.list[ref]` (`name`, `owner.name`, `owner.g` only). New conditions: `biz`, `shop:<state>`, and the asset id
  `'@shop'` in an event's `assets` ("a shop the player runs right now").
- On the simulation side: closing a shop now cancels the queued `…:fu` signal item (and the migration 3 → 4 removes one that
  an old save still carries), so `shop.followup` never arrives for a shop that is gone.

### 8.4 The player's form

`input.form` / `card(st, {form})` accept `'n'` (neutral) next to `'m'` and `'f'`; the default is `state.person.gender`, which
every schema-4 life has (`'n'` unless the player chose). A `{g:זכר|נקבה}` token renders both forms for `'n'`
("עומד/ת", "את/ה", "יוכל/תוכל"); a third alternative `{g:…|…|ניטרלי}` gives an explicit neutral wording.

## 9. Addendum v1.3 — obligations a card can open (schema 7; nothing above changed)

`ctx.contract` (js/lifesim/sim/contracts.js) lets a card open an obligation without writing state (08-CHAPTERS-4-9 G9):
`propose(spec) → {ok, proposal:{id, lines[], …}}` (the id is a hash of the life's seed and `spec.tag`, so the same tag is the same proposal),
`confirm(id)` (applies once; a repeat returns the stored result), `decline(id)`, `view()`. `spec` = `{tag, kind, party, dir?, monthly?, upfront?,
exitPenalty?, shareBp?, noticeMonths?, months?, asset?, label?}`, amounts in integer agorot. For a life on rules ≤ 5 `propose` answers `{ok:false, reason:'rules'}`
and writes nothing. A card still never posts to the ledger: the contract's own clock items do.

## 10. Addendum v1.4 — the partnership of chapter 4 (a contract of kind 'partnership'; nothing above changed)

`ctx.partner` (js/lifesim/sim/partnership.js) = `{propose(spec), sign(tag), decline(tag), signKind(written), declineAll(), leaves(), paper(), resolve(how), view()}`.
A card names it with the effect `{ptn: [op, ...args]}`; the hook runs it through `ctx.partner` and the card never writes state or posts to the ledger.
`propose({tag, mode:'shop'|'venture', written, split?})` makes a proposal the board shows as a sheet; the player signs it from the board (`partner-sign`) or the card's own choice signs it (`signKind`).
Conditions: `ptn:active · written · open · ended · shop · venture · dispute · ending`; the number `ptnMonths` (months of the running partnership).
On rules ≤ 5 every op answers `{ok:false, reason:'rules'}` and writes nothing. The partner's wishes and every roll are hashes of the life (G7): a reload never re-rolls them.


`ctx.staff` (chapter 5, js/lifesim/sim/staff.js; part of v1.4) = `{act(op, a, b), view()}`: ops `hire` (slot f|m; a slot can be filled again after its person left — at most twice in a life, two months after the end, a fee every time) · `dismiss` · `raise` · `mood` · `release` · `stall`. Same rules: never writes state, rolls are hashes of the life.

## 11. Addendum v1.5 — the second branch of chapter 6 (a stake asset of type 'branch'; nothing above changed)

`ctx.branch` (js/lifesim/sim/branch.js) = `{act(op, a, b)}`; a card names it with the effect `{branch: [op, a, b]}` and never writes state or posts to the ledger.
Ops: `open` (site near|far, split) · `openOwn` · `mgr` (f|m: promote a staff member or hire) · `visit` (0–1 blocks) · `split` · `rival` (price|service|ignore) · `rent` · `promo` · `close` · `mood`.
Conditions: `branch · brFree · brFreeFar · brOpenable · brMgr[:slot] · brNoMgr · brRival · brFar · brNear · brPartner · brCanMgr:f|m · brClosed`; numbers `brMonths · brRun · brBlunderAgo · brVisit · brRed`.
On rules ≤ 5 every op answers `{ok:false, reason:'rules'}`. Rolls (the manager's decisions, the rival) are hashes of the life (G7); every confirm is idempotent (G8).
## 12. Addendum v1.6 — the home of chapter 7 (no schema change; nothing above changed)

`ctx.home` (js/lifesim/sim/home.js) = `{view, inspect, rent, repair, quotes, leave}`. A card names it with the effect `{hom: [op, ...args]}`: `view` (a viewing: the next apartment comes to the table, once a month), `inspect`
(an engineer's check of the apartment on the table, once per apartment), `rent` (writes down the decision to keep renting), `repair` / `quotes` / `leave` (what to do with the repair that waits). A card never buys, refinances or sells:
those are board decisions (`home-buy`, `home-refi`, `home-sell`, …) with a propose → confirm → apply sheet. Conditions: `hom:own · listed · viewed · decided · rent · prime · fixed · cpi · rise · defect · refi · loan`; the number `homeMonths`
(months in the own home). On rules ≤ 5 every op answers `{ok:false, reason:'rules'}`. The offers, the defect and its date are hashes of the life (G7): a reload never re-rolls them.


## 13. Addendum v1.7 — the overseas client of chapter 8 (no schema change; nothing above changed)

`ctx.xport` (js/lifesim/sim/export.js) = `{check, skip}`. A card names it with the effect `{exp: [op, ...args]}`: `check` (asks for the client's references: the record `rec` of the next offer becomes visible) and `skip` (turns the offer on the table down). A card never orders, hedges or cancels: those are board decisions (`export-order`, `export-hedge`, `export-cancel`, `export-skip`) with a propose → confirm → apply sheet. Conditions: `exp:open · prod · due · late · unpaid · hedged · paid · checked · ninety · rise · drop`; the number `expOrders`. On rules ≤ 5 every op answers `{ok:false, reason:'rules'}`. Offers, the credit outcome and the euro's path are hashes of the life (G7): a reload never re-rolls them.

## 14. Addendum v1.8 — the household of chapter 9 (no schema change; nothing above changed)

`ctx.fam` (js/lifesim/sim/family.js) = `{support, leave, doc}`. A card names it with the effect `{fam: [op, ...args]}`: `support` (level 0–2: the parents' help becomes a standing contract of kind `support`), `leave` (1–4 months, once, in the child's first year), `doc` (the family arrangements paper). A card never buys a policy, sets the child's deposit or takes it out: those are board decisions (`fam-insure`, `fam-save`, `fam-takeout`, `fam-end`, `fam-leave`, `fam-doc`) with a propose → confirm → apply sheet. Conditions: `fam:open · baby · daycare · kinder · school · leave · paper · insured · inforce · saving · funded · parents · pause · pausedone · plan`; the numbers `famAge` (the child's age in months) and `famCushion` (whole months of the household's costs in the account). On rules ≤ 5 the record does not exist and every condition is false. The pause of the pay slip is a hash of the life (G7): a reload never re-rolls it. No text in chapter 9 names illness, death or an accident (G10); the policy covers "a temporary pause in the pay slip, when the reason is not named here".

## 15. Addendum v1.9 — the supplier of chapter 10 (no schema change; nothing above changed)

`ctx.supply` (js/lifesim/sim/supply.js) = `{check, skip, claim}`. A card names it with the effect `{sup: [op]}`: `check` (the supplier's own record, shown on the board from then on), `skip` (leave the offer on the table for the next one) and `claim` (raise the unsellable part of the last order with the supplier). Each is idempotent: a repeat finds what was done. Conditions `sup:<name>` (open, prod, sea, port, owed, defect, cheap, checked, line, empty, thin, full, hedged, placed, rise, drop) read the state and change nothing; the number `supOrders`. Orders, forwards and cancellations are never made by a card: they are board decisions (propose → confirm → apply).

## 16. Addendum v1.10 — the downturn of chapter 11 (no schema change; nothing above changed)

`ctx.recession` (js/lifesim/sim/recession.js) = `{ask, hours, line}`. A card names it with the effect `{rec: [op, arg]}`: `ask` (`'home'` or `'shop'`: ask the landlord or the lessor to wait; the answer is a hash of the seed and the target, so it is `no`, `half` or `full` and is never re-rolled), `hours` (cut the shop worker's hours by agreement) and `line` (`'a'` or `'b'`: open the committed credit line, before the downturn only). Each is idempotent: a repeat finds what was done. Conditions `rec:<name>` (soon, down, after, first, line, noline, shop, staff, laid, kept, search, asked, yes, half, refused, owed, renter, tight, strain) read the state and change nothing; the number `recMonth` (the month of the downturn, 0 before it). Severance, a hiring fee, a deferral and its payback are never made by a card: they are the clock's and the board's (propose → confirm → apply).

## 17. Addendum v1.11 — the licence of chapter 12 (no schema change; nothing above changed)

`ctx.licence` (js/lifesim/sim/licence.js) = `{apply, fit, cert, sell, pause, visit}`. A card names it with the effect `{lic: [op, arg]}`: `apply` (`'solo'` or `'cons'`: file the application, alone or with a local consultant), `fit` (`'basic'` or `'full'`: the fit-out to the standards), `cert` (the product certificate for the EU), `sell` / `pause` (start or stop selling in Germany) and `visit` (an unannounced visit: one check, a hash of the seed and the visit's number). Each is idempotent: a repeat finds what was done; a step that cannot be paid (an arrangement, an unpaid bill, a non-bank loan that is behind, too little cash) does nothing, and the card's own words say "if". Conditions `lic:<name>` (none, wait, failed, granted, fit, nofit, full, basic, cons, cert, nocert, sell, nosell, risky, fined, pend, stopped, fixed, export) read the state and change nothing; the number `licSales` (months of selling). A fine, an inspection and the audit are never made by a card: they are the clock's (a hash), and the board shows them.

## 18. Addendum v1.12 — the third currency of chapter 13 (no schema change; nothing above changed)

`ctx.fx` (js/lifesim/sim/fx.js) = `{open, uk, limit, keep}`. A card names it with the effect `{fx: [op, arg…]}`: `open` (`'a'` or `'b'`, and an optional second argument: open the line to London, small or large), `uk` (buy the cost of new invoices from a supplier in Britain: the natural hedge), `limit` (a limit on the open exposure in bp of one invoice, one of 5000 / 10000) and `keep` (`'keep'` or `'convert'`: what happens to the pounds of a receipt). Each is idempotent: a repeat finds what was done, and a refusal (no cash for the fee, an arrangement) changes nothing. A forward, a floor or ceiling, an early close, a conversion and closing the line are board decisions only (`fx-open`, `fx-set`, `fx-hedge`, `fx-unwind`, `fx-convert`: propose → confirm → apply once). Conditions `fx:<name>` (line, noline, uk, invoice, bill, hedged, limit, nolimit, acct, exposed, paid, worker, drop, rise) read the state and change nothing; the number `fxRun` (months the line has been open). The story never reads the rate: only `fx:drop` / `fx:rise` (the pound moved 3 % or more over two months). No card prints a price, a rate or a date.

## 19. Addendum v1.13 — a name that is someone else's, chapter 14 (no schema change; nothing above changed)

`ctx.fr` (js/lifesim/sim/franchise.js) = `{std, check, skip, opskip}`. A card names it with the effect `{fr: [op, arg…]}`: `std` (`'full'` or `'lean'`: the standard the unit under a brand is kept to), `check` (a check of the references of the operator who asks for the player's concept), `skip` (turn the brand owner's offer down; the next comes in two months), `opskip` (turn the operator down). Signing, renewing, leaving, the operator's audit and ending it are board decisions only (`fr-sign`, `fr-set`, `fr-lic`). Conditions `fr:<name>` (offer, unit, nounit, open, prot, hit, lean, full, audit, fine, renew, fin, biz, opoffer, op, noop, checked, late, found, paid) and the number `frRun` (months of the chapter's own clock).

## 20. Addendum v1.14 — a big market, chapter 15 (no schema change; nothing above changed)

`ctx.sc` (js/lifesim/sim/scale.js) = `{legal, claim, skipinv}`. A card names it with the effect `{sc: [op, arg…]}`: `legal` (a basis-point share of sales set aside as a legal reserve; 0 stops it), `claim` (`'settle'` or `'fight'`: the answer to a commercial claim), `skipinv` (the investor offer is turned down). Conditions `sc:<name>` (`arm`, `noarm`, `loan`, `noloan`, `inv`, `invoffer`, `dist`, `nodist`, `claim`, `fought`, `breach`, `legal`, `nolegal`, `lv2`, `lv3`, `drop`, `rise`, `call`, `ratchet`, `sold`, `mile`, `paid`); number `scRun` (consecutive clean months, for `scRun>=N`). Money moves only through the decisions on the board (`sc-step`, `sc-set`), propose then confirm; a card only opens the board card (`scbook`). Hashes only: nothing the card does draws a random number. The reference list of effect names is in tests/lifesim_story_ch23.test.mjs (VOCAB).

## 21. Addendum v1.15 — commercial property, chapter 16 (no schema change; nothing above changed)

`ctx.cm` (js/lifesim/sim/commercial.js) = `{check, mgr, cut, hold, skip, oskip}`. A card names it with the effect `{cm: [op, arg…]}`: `check` (references of the tenant in question), `mgr` (`'on'`/`'off'`: a property manager), `cut` / `hold` (answer the big tenant's request for a rent cut), `skip` (leave the empty unit's candidate), `oskip` (leave the broker's listing). Conditions `cm:<name>` (offer, prop, noprop, void, newt, late, gone, ask, anchor, spread, flat, mgr, nomgr, checked, listed, cad, rate) and the number `cmRun` (months of the lesson). A stand-in ctx without `cm` makes every op a no-op.

## 22. Addendum v1.16 — a volatile market, chapter 17 (no schema change; nothing above changed)

`ctx.vo` (js/lifesim/sim/volatile.js) = `{reprice, sweep, usd, parc}`. A card names it with the effect `{vo: [op, arg…]}`: `reprice` (`'cpi'` or `'plus'`: a new price list, once in two months; a refusal changes nothing), `sweep` (0, 2500 or 5000 bp of the branch's reais sent home each month, within the limit), `usd` (0 or 1: the supplier is paid by the dollar), `parc` (0 or 1: customers pay in instalments). Conditions `vo:<name>` (`branch`, `nobranch`, `sold`, `freeze`, `tight`, `notice`, `ctl`, `hot`, `calm`, `drop`, `stale`, `ct`, `noct`, `stuck`, `dep`, `nodep`, `sweep`, `usd`, `parc`, `sent`, `real`); number `voRun` (consecutive months of a positive real profit, for `voRun>=N`). Opening the branch, contracts, transfers home, deposits and the sale are board decisions only (`vo-open`, `vo-set`), propose then confirm. Hashes only. `VOCAB` in tests/lifesim_story_ch23.test.mjs lists the effect names.

## 23. Addendum v1.17 — quality, chapter 18 (no schema change; nothing above changed)

`ctx.ql` (js/lifesim/sim/quality.js) = `{inv}`. A card names it with the effect `{ql: ['inv', 0|1]}`: `inv` starts (1) or stops (0) the quality check at the door (the first payment is posted; a refusal changes nothing). Conditions `ql:<name>` (`branch`, `noline`, `closed`, `lt`, `nolt`, `spot`, `ending`, `onboard`, `inv`, `noinv`, `matured`, `bad`, `clean`, `late`, `short`, `dip`, `high`, `low`, `rising`, `falling`, `ret`, `yenup`, `yendown`); number `qlRun` (months in a row toward the lesson, for `qlRun>=N`). Opening the line, a contract (and its renewal), leaving it, the check and closing the line are board decisions (`ql-open`, `ql-set`), propose then confirm. Hashes only; the reputation is moved only by the defects of goods that reached customers (never by a card). `VOCAB` in tests/lifesim_story_ch23.test.mjs lists the effect names.

## 24. Addendum v1.18 — the centre, chapter 19 (no schema change; nothing above changed)

No new effect: the cards of chapter 19 only read the holding. Conditions `hd:<name>` (js/lifesim/story.js `hdTest`): `none`, `on`, `closed`, `sub`, `nosub`, `eu`, `uk`, `br`, `nobr`, `low` (an entity under its buffer), `idle`, `trapped`, `frozen`, `central`, `loan`, `line`, `dep`, `profit`, `loss`, `cash`, `owed`. All transfers are board decisions (`hd-set`, propose → confirm → apply, sim/holding.js); a card never moves money.

## 25. Addendum v1.19 — a remote team, chapter 20 (no schema change; nothing above changed)

`ctx.rm` (js/lifesim/sim/remote.js) = `{ov, fest, raise}`. A card names it with the effect `{rm: ['ov', 'wide'|'narrow']}` (the overlap window, applies from the next month, one sync fee), `{rm: ['fest']}` (plan ahead for the festival week) or `{rm: ['raise', 1]}` (a raise for the team lead, which lifts the chance that the lead stays); a refusal changes nothing. Conditions `rm:<name>` (`desk`, `nodesk`, `closed`, `ag`, `di`, `team`, `big`, `docs`, `nodocs`, `wide`, `narrow`, `ask`, `raised`, `gone`, `fest`, `miss`, `rework`, `clean`, `busy`, `loss`, `profit`, `rupeeup`, `rupeedown`) and the number `rmRun` (months in the current streak). Every condition reads state only; the hash-only rule holds (a reload re-rolls nothing).

## 26. Addendum v1.20 — the cycle, chapter 21 (no schema change; nothing above changed)

No new effect. Conditions `cy:<name>` (js/lifesim/story.js `cyTest`): `none`, `on`, `closed`, `boom`, `down`, `quiet`, `full`, `fund`, `rule`, `norule`, `fixed`, `var`, `big`, `contract`, `free`, `loss`, `profit`, `owed`, `phase`, `past`, `young`. All money moves are board decisions (`cy-set`, propose → confirm → apply, sim/cycle.js); a card never moves money.

## 27. Addendum v1.21 — handing on and giving, chapter 22 (no schema change except status `complete`; nothing above changed)

`ctx.lg` (js/lifesim/sim/month.js) = `{dream(out)}`. A card names it with the effect `{lg: ['dream', 'kept'|'moved'|'open']}`: the dream's ending is recorded once, no money moves. Conditions: `lg:ment`, `lg:noment`, `lg:ment1`…`lg:ment5` (her step), `lg:fund`, `lg:nofund`, `lg:funded`, `lg:plan`, `lg:heirs`, `lg:noheirs`, `lg:shop`, `lg:noshop`, `lg:succ`, `lg:nosucc`, `lg:dream`, `lg:nodream`, `lg:late`, `lg:long`; number `lgRun` (months in a row of the lesson). The young person is a fixed name in the state (no new story person); three cards play in the meeting room (`friend-f`, `partner-m`). Completing chapter 22 (or the age cap, or the player's choice) sets `status: 'complete'` and `world.end = {m, kind}`; the summary screen (`ui/views/ending.js`, facts in `ending.js`) replaces the game screen.
