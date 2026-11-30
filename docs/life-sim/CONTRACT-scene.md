# CONTRACT — a life scene (logic ↔ 3D / UI)

Owner: team 5 (interactions and scenes) with team 2 (board, time, turns). Readers: team 4 (environments), team 3
(characters), team 9 (UI, accessibility). Code: `js/lifesim/scenes/contract.js` (shapes and checkers), `js/lifesim/flow.js`
(the state machine), `js/lifesim/game.js` (what a view imports). Reference implementation: `js/lifesim/scenes/shop.js`.
A change here goes through the owner, with a `CONTRACT_VERSION` bump.

Status line: **v1.1 (branch `work/life-fix`, schema 4) — additive only: §8 lists every addition; nothing of v1 was renamed, removed or changed in shape.**
**v1 — implemented and tested** (`tests/lifesim_flow.test.mjs`, `tests/lifesim_shop.test.mjs`; `checkView()` runs
on every view of 500 seeds).

## 1. The one rule

A scene has two halves.

| Half | Lives in | May | May not |
|---|---|---|---|
| **Logic** | `js/lifesim/scenes/<id>.js` | own every number, rule and outcome; post to the ledger; schedule on the clock | touch the DOM, three.js, wall-clock time, `Math.random` |
| **View** (3D scene, or plain screen) | `js/lifesim/view3d/**`, `js/lifesim/ui/**` | draw `sceneView(state)`; send actions with `dispatch(state, action)`; keep purely visual state (camera, where the character stands, which animation plays) | write the state; compute money, odds or availability; decide an outcome; apply anything from an animation, a collider or a button handler |

```js
import { game } from './js/lifesim/index.js';
game.dispatch(state, action, { hooks })   // → {ok:true, from, state, …} | {ok:false, reason, state, allowed, text?}
game.sceneView(state)                     // → SceneView + {lite, flow, pending, last}   (null on the board)
game.boardView(state)                     // → the board, the date, what the next turn costs, the open offer, the owned shop
game.allowed(state)                       // → the action types the current flow state accepts
game.resume(state)                        // after a load
```

After **every** `{ok:true}` the caller saves (`storage.save`). Every state is a safe save point. A reference into `state`
does not survive `dispatch()` — read again.

## 2. Flow states and their actions

| State | Meaning for the view | Actions it accepts |
|---|---|---|
| `board-ready` | the board, input open | `roll {turn?}` · `plan {choice}` · `revisit {instance?}` · `propose {kind:'close-business', args:{id}}` |
| `rolling` | dice animation; the result is already in `state.flow.cur` | `rollDone` · `skip` |
| `moving` | pawn animation | `moveDone` · `skip` |
| `landing` | the pawn is on its square | `land` |
| `scene-loading` | load the environment named in `sceneView().place` | `sceneReady` · `sceneFailed {error}` · `useLite` · `leave` |
| `scene-active` | the player acts | `talk` · `propose {kind, args}` · `leave` |
| `dialogue` | conversation sheet open | `ask {q}` · `closeDialogue` · `leave` |
| `confirm` | confirmation sheet for `flow.cur.pending` | `confirm {id}` · `cancel` |
| `applying` | the engine applies the confirmed decision | `apply` |
| `returning` | transition back; the result is in `flow.cur.last` / `.applied` | `returned` |

Any other action answers `{ok:false, reason:'not-allowed', allowed:[…]}` and changes nothing. Input during a transition is
therefore rejected by the engine, not only by the view.

**Entry** (v2 §10): `land` on a level B / C square (or `revisit`) → `scene-loading`. The view loads `place.env`, puts the
character at `place.entry`, dresses the place by `place.variant`, and sends `sceneReady` only when the scene can be used.
Since the landing square is known from `rolling` on, loading may start during the dice animation.

**Loading failure**: send `sceneFailed`. Nothing is lost. Offer the three options it returns: try again (`sceneReady` when it
works), the light view (`useLite` — the same scene as a plain screen; `sceneView().lite` is then true), or `leave`.

**Exit**: `leave` from `scene-loading`, `scene-active` or `dialogue`; or a decision whose proposal has `exit: true`
(buy, walk away). Both lead to `returning`; the view plays its transition and sends `returned`. From `confirm` and `applying`
there is no exit — the first has `cancel`, the second finishes by itself — so a decision can never be half-left.

**Reduced motion / repeated transition**: `skip` in `rolling` or `moving` goes straight to `landing`.

## 3. `SceneView`

```js
{
  scene: 'shop', instance: 'shop-1', level: 'B', title, status: 'open' | 'closed',
  place:  { env: 'street-shop', entry: 'street', exit: 'door', variant: 'for-sale' | 'after-purchase', shop: 'kiosk' | … },
  cast:   [{ id: 'owner', name, role, mood }],
  intro,  visits,
  facts:  [{ id: 'revenue:owner', label, value, source: 'owner' | 'seen' | 'checked' }],   // every number the player may know, as text
  missing:[{ id, label, check, checkLabel }],        // not yet confirmed by anyone independent, and which check would
  numbers:{ ask, price, statedRev, statedProfit, checkedProfit?, daysLeft, offers, leverage, cash, … },   // the same knowledge as numbers
  changes:[ 'עבר זמן ואין קונה. … הוריד את המחיר ל־₪27,000.' ],   // what changed since the last visit, each with its reason
  offers: [{ n, amount, accepted, counter }],
  advice, result,
  actions:[{ id, type, label, state: 'available' | 'blocked' | 'done', reason, cost: { money, days }, confirm, essential, exit, args, oddsBp?, odds? }],
  points: [{ id, kind: 'talk' | 'inspect' | 'paper' | 'offer' | 'consult' | 'exit', label, anchor, action }],
  dialogue: null | { with, lines: [{ who, text }], options: [{ id, label, state }] },
  save:   { safe: true, note },
}
```

Rules (`checkView()` enforces all of them):

1. **`actions` is the complete list of what can be done, and it is the accessible equivalent.** A screen that renders it as
   buttons (label, cost, state, reason) is a full way to play the scene with a keyboard or a screen reader. No essential
   action may exist only as a small target in the 3D scene.
2. **`points` are for the 3D scene.** Each has an `anchor` (a named empty in the environment: `counter`, `shelves`, `street`,
   `ledger`, `lease`, `equipment`, `phone`, `counter-deal`, `contract`, `door`) and an `action` — the id of an entry of
   `actions`. Selecting a point does exactly what the button does. A point shows its action's state: a blocked point is
   visible, marked, and gives the reason.
3. **`blocked` always has a `reason`** in Hebrew, written for the player ("חסרים ₪8,500 בחשבון.").
4. **Whatever costs money or days has `confirm: true`**, and its cost is in `cost` before anything is asked.
5. **A free way back is always available** (an action with `exit: true`, no cost, no confirmation).
6. **No economic information lives only in the picture.** If a sign in the shop shows the price, the price is also in `facts`.
7. The view is a pure function of the saved state: after a reload it is the same view.

## 4. Proposals, confirmation, application

```
scene-active ─ propose {kind, args} ─▶ confirm            proposal = { id, scene, instance, kind, args, label, lines[],
              (free and instant: ─▶ applying)                          cost:{money, days}, confirm, exit, time?, oddsBp? }
confirm ─ confirm {id} ─▶ applying ─ apply ─▶ scene-active | returning
confirm ─ cancel ─▶ scene-active
```

- `propose` changes nothing. It returns what the confirmation sheet shows: `label`, `lines` (the price, what remains in the
  account, what was not checked, the odds), `cost`, and for an action that takes days `time` = `clock.preview()` — the date it
  ends and what falls due meanwhile.
- `confirm` must carry the `id` of the proposal on the screen; another id answers `stale-proposal`.
- `apply` runs the decision through the engine **once**. Its result: `{applied:true, result:{lines[], …}}`, or
  `{applied:false, reason, text}` when the decision is no longer possible (the account changed) — then nothing was applied
  and the state is back at `scene-active`.
- A proposal id is unique: `<instance>:inspect:<what>`, `<instance>:offer:<n>`, `<instance>:buy`, `<instance>:decline`,
  `<instance>:adv:<hash of what is known>`. The scene remembers the ids it applied and answers a repeat with the stored result.

## 5. Save points and reload

Every state is saved as it is. `resume()` after a load:

| Saved in | After `resume()` | What the player sees |
|---|---|---|
| `rolling`, `moving` | `landing` | the pawn already on its square, same dice |
| `landing`, `scene-loading`, `scene-active`, `board-ready` | unchanged | the same |
| `dialogue` | `scene-active` | the sheet is closed; what was asked is kept |
| `confirm` | `scene-active` (or `board-ready`) | the sheet is closed; nothing was applied |
| `applying` | `scene-active` or `returning` → `board-ready` | the confirmed decision was applied, once |
| `returning` | `board-ready` | the turn is closed |

A scene holds no unsaved progress: everything asked, inspected and offered is in the instance (`state.scenes.list[id]`).
Leaving keeps it; the offer stays open until its deadline and can be reached again by landing on the square or by `revisit`.

## 6. What a logic module must provide (`defineScene`)

```js
defineScene({
  id, level: 'B' | 'C', version,
  enter(state, {turnId})                → {ok:true, instance, created} | {ok:false, none:true, text}   // idempotent per turn; never pays or rewards
  view(state, instance, {dialogue})     → SceneView
  talk(state, instance, action)         → {ok:true, line, repeat} | {ok:false, reason, text}            // free, no time; a repeat changes nothing
  propose(state, instance, action)      → {ok:true, proposal} | {ok:false, reason, text}
  apply(state, instance, proposal, env) → {ok:true, exit, repeat, result} | {ok:false, reason, text}    // env.advance(days) moves the clock
  leave?(state, instance)
  handlers: { kind: (state, item) → {text} }                                                           // for what the scene schedules
})
```

Generation rule (v2 §13): everything uncertain about a scene is drawn **once**, at `enter`, from the game seed and the
instance's serial number, and stored. No draw after that. A level C scene additionally lists its own save points in
`save.note` and may span several visits.

## 7. For the environment and character teams: the shop

| | |
|---|---|
| Environment | `street-shop`: a short street front and one small shop interior, four dressings by `place.shop` (`kiosk`, `flowers`, `phones`, `toys`) and two by `place.variant` (`for-sale`: a "למכירה" sign, tired dressing · `after-purchase`: a new sign) |
| Anchors | `street` (entry; the bench for "a day of counting customers"), `door` (exit), `counter` (the owner), `shelves`, `ledger` (the book on the counter), `lease` (a folder), `equipment` (fridge / machine), `phone` (the advisor), `counter-deal`, `contract` |
| Cast | the owner: stands behind the counter; moods `סבלני` / `מתחיל לאבד סבלנות` / `לא מוכן להתמקח יותר` / `מרוצה מהסיכום` (from `cast[0].mood`) |
| Player animations needed | walk, stop, turn, talk and listen, inspect a paper, look around, a restrained reaction to success and to disappointment |
| Time passing | an inspection that takes days returns `result.time.lines`; the view may show a short "days pass" beat — it must not block reading the result |
| Light alternative | the plain screen built from `facts` + `actions` (+ a still image); it is the `useLite` path and the low-end fallback |

## 8. Addendum v1.1 — what was added after the independent review (schema 4; additive only)

Nothing a v1 view reads has moved. A view that ignores this section keeps working. `CONTRACT_VERSION` stays 1 (no shape of
v1 changed); every item is covered by `tests/lifesim_review.test.mjs` or `tests/lifesim_board_story.test.mjs`.

### 8.1 `game.dispatch` / `game.resume` / `game.advance` — the story is on by default

| Call | What runs |
|---|---|
| `dispatch(state, action)` · `resume(state)` · `advance(state, days)` | the game **with the story** (`game.HOOKS = {story: story.hook}`) |
| `…(…, {hooks: G.HOOKS})` | the same (what the UI passes today keeps working) |
| `…(…, {hooks: {}})` | the economy alone — balance tools and tests that measure only the simulation |

New action payloads (the action *types* and flow states are unchanged):

| Action | Meaning |
|---|---|
| `{type:'plan', choice:{move:'room' \| 'rent'}}` | a renter moves to a room in a shared flat, or back to a place of their own; carried out once, on the next pay day; refused (log `move-refused`) for a life in the family home |
| `{type:'propose', kind:'consult', args:{topic:'board' \| 'loan' \| 'job' \| 'cushion'}}` | a question to the advisor **from the board**: `propose` → `confirm` → `apply`, like `close-business`. `proposal.question` is `1`, or `0` when the answer to this question in this situation is already stored (then it is free). The answer is in the `apply` result (`result.answer`, `result.lines`, `result.consumed`) and stays in `state.advisor.answered[proposal.id]`. Refusals: `bad-topic`, `no-quota`, `busy` — each with a Hebrew `text` |
| `{type:'plan', choice:{event:{id, choice}}}` | (unchanged) the answer to the story card; now it really is applied on the board, on the next pay day |

New pure helpers on `game`: `help(topic)` → `{topic, title, lines}` \| `null` and `helpTopics()` → `[{id, title}]` (free: no
state goes in, so no question can be consumed) · `storyCard(state)` → the rendered card or `null` · `HOOKS`.

### 8.2 `game.boardView(state)` — new fields

| Field | Content |
|---|---|
| `netWorth` | **changed meaning, same field**: the *conservative* net worth — a business at what it would fetch today (liquidation less the lease break), not at the price paid. A life without a business sees the same number as before |
| `netWorthBook` | the ledger's number (a business at what was paid). Show both when `assets.length > 0` |
| `assets` | `[{id, kind: 'business' \| 'stake', name, book, realisable}]` — everything owned and active (a shop, a share in the stand) |
| `business.realisable` | what closing the shop would bring in today (`business.book` is unchanged) |
| `chapter` | `chapterStatus(state)` — see 8.4 |
| `card` | the story card on the table (the object `story.card()` returns, with `sig`: the signal that started it, or `null`) |
| `storyEvents` | what the story did on the last pay day (`[{type:'card' \| 'answered' \| 'withdrawn' \| 'dropped' \| …}]`) |
| `advisor` | `{left, quota, used, topics:[{id, label, question}], answers:[{id, topic, month, answer}], milestones:[{id, n, text, granted}], help:[{id, title}]}` |

### 8.3 `SceneView` of the shop — new fields

| Field | Content |
|---|---|
| `cast[].g` | `'m' \| 'f'` — the owner's grammatical form (every text of the view is already written in it) |
| `cast[].mood` | one more value: the owner who was insulted and stopped bargaining ("נעלב — אין יותר על מה לדבר במחיר") |
| `actions[].insult` (+ `risk`) | on an `offer` action that is below the insult line: `true`, with the rule in Hebrew in `risk` |
| `offers[].ended`, `offers[].hardened` | what an insulting offer did (`counter` is `null` when the talks ended) |
| `numbers.ended`, `numbers.insultBelow`, `numbers.insult` | talks ended by an insult · the insult line in agorot · `{endBp, hardenBp, shiftBp}` — the stated rule |
| `proposal.insult` | on the confirmation sheet of an insulting offer: `{endBp, hardenBp, shiftBp}`; the same rule is one of `proposal.lines` |
| apply result of an offer | `result.ended`, `result.hardened` next to `accepted`, `counter`, `final` |

Changed behaviour behind unchanged fields: a counter-offer is never the owner's lowest price (it stops a hidden margin above
it), so no line says "this is the lowest price" any more; `oddsBp` / `odds` remain the true acceptance frequency.

### 8.4 `chapterStatus(state)` — new fields (and what `CHAPTER1_GOALS` now carries)

`total`, `need`, `done`, `missing`, `completedMonth` are as before. `open` now stays `true` once the chapter was opened.

| Field | Content |
|---|---|
| `holding` | enough goals hold right now (can become `false` again after the chapter was opened) |
| `rows[]` | per goal: `{id, track, tracks[], trackNames[], text, keep: 'once' \| 'held', done, since, lost, have, need, unit: 'months' \| 'agorot', progress, counts}` — `progress` is one Hebrew line with the numbers, `counts` says exactly what is counted, `lost` is the month a held goal stopped counting |
| `tracks` | `{career, business, assets, stability: {name, total, done}}` |
| `rule` | the rule of the chapter in one Hebrew sentence |

`CHAPTER1_GOALS[i]` keeps `id`, `track`, `text` and adds `tracks`, `keep`, `legacy`. `state.goals.done[id]` is still "the month
it was reached, or absent" — but on rules 3 a **held** goal (`cushion`, `clean`, `grow`) is removed from it when it is lost.
For the exact wording per life use `rows[].text` (a life on rules ≤ 2 has the old, salary-only goals).

### 8.5 Texts and the player's form

`state.person.gender` is `'m' | 'f' | 'n'` (`generateOpening(seed, {gender})`; default `'n'`, neutral wording). Everything the
core *returns* (scene views, proposals, results, story cards, `time.timeSummary(state)`, advisor answers) is already
rendered in it. Tables a screen prints directly — `openings.TEMPLATES / DREAMS / PERSONA / CONNECTIONS`, `JOBS`,
`CHAPTER1_GOALS`, `time.RULES_TEXT / REASONS / NAMES`, `BOARD.types`, `advisor.TOPICS`, `game.help()` — carry no token and no
second-person masculine form. `time.rulesText(state)` gives the rules of *this* life (rules 3 add what wear costs).
`lang.g(state, 'זכר|נקבה|ניטרלי')` is available for a screen's own strings. `clock.dateText(day)` now reads `"12.3, שנה 1"`.

### 8.6 `SceneView.sheet` — a desk scene's own words for the decision sheet (additive, schema 6)

A desk scene (`scenes/desk.js`: `college`, `realty`, `bank`) is drawn by the shop's decision sheet. The sheet's header was
written for the shop ("המחיר עכשיו … תוקף ההצעה", a section called "להתמקח", a note about counter-offers). A desk now
carries its own words; a scene without `sheet` (the shop) is drawn exactly as before.

```
sheet: { keyline: [Hebrew, …]   the header line, in order (joined with " · ")
         priceLabel: Hebrew      the caption of numbers.price in the decision bar
         sections: { offer: Hebrew }   the name of the "offer" section and of its tab
         offerNote: Hebrew       the note of that section (instead of the one about counter-offers)
         cash: agorot }
```

`ui/views/scene.js` reads `view.sheet` directly (merge `work/life-merge`): the header line (`#lsKeyline`), the caption in
`#lsDecBar .ls-decbar-p small`, the heading `#lsSec-offer`, the `offer` tab and the note of the `offer` section; the root
carries `data-sheet="desk"`. The DOM patch `ui/main.js deskSheet()` that did this after the draw is deleted. A desk scene's
`place.env` is `desk-<id>`; no such environment exists in 3D, so the flow answers `useLite` and the scene is the plain
decision sheet. Browser test: `tests/lifesim_ui_e2e.py` section `world3`.

### 8.7 The shop's view as data, not as Hebrew (additive, merge `work/life-merge`)

The 3D dressing (`view3d/env-shop.js dressOf`) used to read two things out of display text with regular expressions. It now
reads fields; the Hebrew can change without touching it.

```
place.name          Hebrew   the shop's name (the sign) — was cut out of cast[0].role
numbers.equipWorn   boolean  present once the equipment was seen or checked: true = worn — was /בלוי/ on the fact's text
```

`cast[0].role` of the shop is now "בעל <shop>" / "בעלת <shop>" by `cast[0].g`. What the owner SAID (the dialogue's lines) is
kept apart from the sentence around it inside `scenes/shop.js` — nothing strips a "… אומר: " prefix any more.
