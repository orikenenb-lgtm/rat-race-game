# 07 — The story of chapters 2 and 3

Branch `work/life-story`. Content is data: `js/lifesim/content/events/{ch2_base,ch2_followups,ch3_base,ch3_followups,dream,later}.js`
and `js/lifesim/content/people_later.js`. Tests: `tests/lifesim_story_ch23.test.mjs`. Nothing in `ui/**`, `view3d/**` or the
simulation's numbers was changed. Format of an event: `01-GDD.md` §7 and the header of `content/events/ch1_base.js`.

## 1. What exists

| | Count |
|---|---|
| Chapter 2 base events (the monthly pool) | 16 |
| Chapter 2 follow-ups | 24 |
| Chapter 3 base events | 16 |
| Chapter 3 follow-ups | 23 |
| Dream thread | 5 beats (4 in the pool + 1 follow-up), each of the 4 told per dream (6 variants) |
| New character developments ("turns") | 15 — three each for the parent, the other parent, the friend, the mentor, the rival |
| New person | 1 — the other parent (`parentb`) |

26 of the 32 base events (14 + 12) schedule at least one delayed follow-up, and one of the four dream cards does. In all: 84 cards, 262 choices, 135 variants.

The layer was reviewed independently after it was written (`audit/story-review-report.md`: 2 blocking, 25 important, 24 cosmetic
findings). §10 lists every finding and what was done about it; the tests of section I of `tests/lifesim_story_ch23.test.mjs`
hold the fixes in place.

## 2. How it is switched on

- **Rules number.** Everything here exists only for a life whose `state.rules >= LATER_RULES` (`content/people_later.js`,
  the value is **5**). The new events are a separate list (`LATER_EVENTS`); `EVENTS`, `ROLES` and `TURNS` are untouched. For a
  life on rules ≤ 4 the pool, the cast, the turns and therefore every draw are what they were: the golden fixtures of
  schemas 1–5 pass unchanged.
- **After the merge (branch `work/life-int`): the story is live.** `RULES[5]` exists and a new life is on rules 5, so it gets
  the later story with nothing set by hand; the suite no longer sets the rules number; `tests/lifesim_story.test.mjs` and
  `tests/lifesim_board_story.test.mjs` were adjusted as listed below; `story.js` reads `credit.livingTable(st)` for its
  estimate of the monthly outgo on rules ≥ 5; `card()` names a default that is on the card for a later-rules life (item 11
  of §8 is done — a life on rules ≤ 4 gets the declared id, as before) and marks a bill that cannot be paid (`bill`,
  `unpaid`), which the card explains in Hebrew; eight cards open in a 3D room (04b-ENV-ROOMS §8). What follows is the
  note as it was written before the merge.
- **On this branch `ECON.rules` is still 4 and there is no `RULES[5]`**, so no new life gets the later story yet. The tests
  give a life `rules = 5` by hand (the simulation then reads the newest rules it has).
- **Reconciliation at the merge with the balance branch** (which introduces rules 5): nothing to edit in the story. Once
  `RULES[5]` exists and `ECON.rules` is 5, new lives get the later story by themselves. To do then:
  1. `tests/lifesim_story.test.mjs` builds its lookup table from `EVENTS` only (line 24, `byId`); with the gate open a
     chapter-2 card reaches section D and the lookup returns `undefined` (checked by opening the gate locally: it stops at
     line 240). The lookup has to include `LATER_EVENTS`, and its "asset" check has to know the id `@shop`.
     `tests/lifesim_board_story.test.mjs` line 52 expects exactly six people in the cast; a later-rules life has seven
     (measured the same way: 51 passed, 1 failed — that line). Both are expectations of the tests, not of the game.
  2. If the balance branch decides that rules 5 must NOT carry the story (for example to keep its own fixtures of rules 5
     fixed), change the one constant `LATER_RULES` to the number that should.
- **Chapter.** Every base card carries `chapter>=2` or `chapter>=3` in its conditions (`state.world.chapter`). A follow-up is
  not gated by the chapter: it belongs to the choice that created it.

Edits to existing files, all of them:

| File | Edit |
|---|---|
| `js/lifesim/content/events/index.js` | one import and one name in the export list (`LATER_EVENTS`) |
| `js/lifesim/story.js` | +24 / −7 lines: the import; `BY_ID` also knows the later events; `laterOn(st)`, `poolOf(st)`, `turnsOf(st)`; `castLater(S)` (creates the other parent, without a random draw, for a later-rules life); two conditions — `chapter>=N` (a number) and `dream:<id>`; `turnText` and `peopleView` also know the later lists |

No effect was added: the cards use `rel`, `trust`, `mem`, `flag`, `unflag`, `time`, `energy`, `out`, `in`, `lend`, `repay`,
`writeoff`, `follow` and the existing `if`. Two **conditions** were added (`chapter`, `dream`) because the brief asks for a
chapter gate and a dream thread and neither could be expressed.

## 3. The cast

| In the brief | In the data | Notes |
|---|---|---|
| father, mother | `family` and `parentb` | `family` is the parent the life started with and is called "אבא" or "אמא" by the seed (chapter 1). `parentb` is created as the OTHER one: the opposite name and form. So in half of the lives the parent who asks about savings and whose car breaks is the father, and in half the mother. No card names "אבא" or "אמא" in its text (tested), so no trait hangs on a parent's gender. The UI can map either id to the father / mother model by `person.g`. |
| childhood friend | `friend` | |
| mentor | `mentor` | the title still comes from the opening contact (teacher, family lawyer, an acquaintance, a business owner, a neighbour) and every line has to fit all five: the mentor has no clients and no business in these cards (the receipts are the house committee's, the introductions are to "מכר שלי"), and what the mentor gives is an hour. The engine shows one card a month at most, so "שעה בחודש, לא יותר" holds by construction |
| rival | `rival` | chapter 1 lets the rival move away (`rival_moves`). `c3_rival_shortcut` brings the rival back (`back`) and has a variant for it |
| shop owner | `{shop:owner}` | the owner of the shop scene; two cards (`c2_shop_fridays`: the shop was not bought · `c3_owner_visit`: it was bought and runs) |
| employer | `employer` | as in chapter 1: a card of an employer is withdrawn when that job ends |

Sub-accounts used in the ledger: `X:story:{social,leisure,home,study,shop,lent,travel,risk}` · `I:story:{extra,side,repaid,risk}`
(`travel` and `risk` are new names; the simulation accepts any `X:story:<sub>` / `I:story:<sub>`).

Money that is lent or set aside is remembered in `state.story.lent` under a key of its own, so that a repayment card can
never close a different loan to the same person (chapter 1 keeps its loans under `friend` and `family`):

| key | what | opened by | closed by |
|---|---|---|---|
| `aside` | ₪600 set aside for half a year | `c2_pay_yourself.order` | `c2_half_year` (always the whole sum) |
| `bail` | the guarantee that was paid | `c2_guarantee_called.pay` | `c2_guarantee_after` → `c2_guarantee_paid`, or forgiven |
| `parentb` | the loan for the car | `c2_parent_car.lend` | `c2_parent_repays` |
| `cart` | the loan to the coffee cart | `c3_friend_business.lend` | `c3_cart_year` → `c3_cart_rest` (6 in 10), forgiven, or never |
| `home` | the loan to the parents | `c3_family_needs_help.lend` | `c3_family_back` → `c3_family_rest`, or half forgiven |
| `crew` | the loan to the newcomer at work | `c3_team_crisis.own` | `c3_crew_repays`, or written off in `c3_crew_quit` |

## 4. Event table

Legend: people in brackets are spoken about, not present. `−₪` / `+₪` is money through the ledger (a range = it depends on the
variant). `block` = a time block. `mem person:tag` = that person remembers it. `[x]` = the effect happens only in variant x.
`⟨x⟩` after a choice = the choice is offered only in variant x, or only when that condition holds. `×n` after a variant = its
weight. `bill` = a debt falling due: no free choice; what cannot be paid becomes "חשבון שלא שולם". The table is generated
from the data (so are the samples of §9).

### Chapter 2 — base events (16)

| id | ch | people | choices → effects (follow-ups in bold) |
|---|---|---|---|
| `c2_first_contract`<br>שלושה עמודים וחתימה<br><sub>neutral</sub> | 2 | employer, (mentor) | `sign` employer trust +1, flag contract_signed_fast, **→ c2_contract_clause** 4–7 mo<br>`home` 1 block, flag contract_read, **→ c2_contract_clause** 4–7 mo<br>`mentor` ⟨present:mentor⟩ 1 block, mentor trust +1, mem mentor:asked_advice, flag contract_read, **→ c2_contract_clause** 4–7 mo |
| `c2_team_trial`<br>חודש ניסיון<br><sub>neutral</sub> | 2 | employer | `take` +₪600, 1 block, energy -1, employer trust +1, mem employer:took_shift, **→ c2_trial_result** 2–3 mo<br>`terms` +₪300, mem employer:negotiated, **→ c2_trial_result** 2–3 mo<br>`study` flag study_first, mem employer:declined_shift |
| `c2_first_bonus`<br>שורה חדשה בתלוש<br><sub>good</sub> | 2 | employer, (parent), (other parent) | `aside` +₪1,000, flag bonus_saved<br>`dinner` +₪1,000, −₪360, parent closeness +1, other parent closeness +1, mem parent:treated, mem other parent:treated<br>`split` +₪1,000, −₪500, energy +1, flag bonus_saved |
| `c2_raise_talk`<br>שנה באותו מקום<br><sub>neutral</sub> | 2 | employer | `prep` 1 block, mem employer:asked_goal, **→ c2_raise_answer** 1–2 mo<br>`ask` mem employer:asked_goal, **→ c2_raise_answer** 1–2 mo<br>`wait` flag waited_raise |
| `c2_flat_viewing`<br>קומה שלישית בלי מעלית<br><sub>neutral</sub> | 2 | friend | `go` 1 block, friend closeness +1, mem friend:showed_up, **→ c2_flat_numbers** 2–3 mo<br>`numbers` 1 block, friend trust +1, mem friend:checked, flag knows_flat_cost, **→ c2_flat_numbers** 2–3 mo<br>`no` mem friend:declined |
| `c2_washing_machine`<br>רעש אחד אחרון<br><sub>neutral</sub> | 2 | (parent) | `new` −₪1,900<br>`used` −₪600, **→ c2_machine_breaks** 2–4 mo (35%)<br>`payments` −₪665, flag owes_machine, **→ c2_machine_rest** 1 mo, **→ c2_machine_last** 2 mo<br>`family` ⟨present:family⟩ 1 block, parent closeness +1, mem parent:favour, flag laundry_home |
| `c2_guarantor`<br>רק חתימה<br><sub>neutral</sub> | 2 | friend | `sign` friend trust +1, friend closeness +1, flag guarantor, mem friend:guaranteed, **→ c2_guarantee_called** 4–8 mo (30%, else c2_guarantee_quiet)<br>`read` 1 block, friend trust +1, flag guarantor, flag guarantee_capped, mem friend:guaranteed, **→ c2_guarantee_called** 4–8 mo (30%, else c2_guarantee_quiet)<br>`other` 1 block, mem friend:helped_time<br>`no` mem friend:declined |
| `c2_home_share`<br>מי שגר בבית<br><sub>neutral · 3 variants: r m p</sub> | 2 | parent, (other parent) | `give` −₪400–600, parent closeness +1, mem parent:paid_share<br>`bill` 1 block, parent trust +1, mem parent:took_bill, **→ c2_bill_switched** 2–3 mo<br>`tight` mem parent:declined_share |
| `c2_parent_car`<br>הרכב לא עבר טסט<br><sub>neutral · 3 variants: r m p</sub> | 2 | other parent, (parent) | `lend` set aside / lend ₪1,400 (key `parentb`), other parent trust +1, mem other parent:lent, **→ c2_parent_repays** 2–4 mo<br>`drive` 1 block, energy -1, other parent closeness +1, mem other parent:showed_up<br>`garage` 1 block, other parent trust +1, mem other parent:helped_time<br>`stay` mem other parent:stayed_out, mem other parent:stepped_back |
| `c2_mentor_books`<br>ארגז קבלות<br><sub>good</sub> | 2 | mentor | `come` +₪350, 1 block, mentor closeness +1, mem mentor:came, flag saw_books, **→ c2_mentor_intro** 3–5 mo (60%)<br>`trade` 1 block, mentor trust +1, mem mentor:came, flag saw_books, **→ c2_mentor_intro** 3–5 mo (70%)<br>`later` flag books_later<br>`no` mem mentor:declined |
| `c2_pay_yourself`<br>נשאר, או במקרה לא נגמר<br><sub>neutral</sub> | 2 | other parent | `order` set aside / lend ₪600 (key `aside`), flag pays_self_first, other parent trust +1, **→ c2_half_year** 5–7 mo<br>`ask` 1 block, other parent closeness +1, mem other parent:asked_advice, **→ c2_half_year** 5–7 mo<br>`later` flag save_later, **→ c2_half_year** 5–7 mo |
| `c2_overdraft_call`<br>להגדיל בלחיצה<br><sub>hard</sub> | 2 | (mentor) | `map` 1 block, energy -1, flag mapped_spending, **→ c2_subscriptions** 1–2 mo<br>`mentor` ⟨present:mentor⟩ 1 block, mentor trust +1, mem mentor:asked_advice, flag mapped_spending, **→ c2_subscriptions** 1–2 mo<br>`bigger` energy +1, flag bigger_frame, **→ c2_frame_fee** 3–5 mo<br>`ignore` flag ignored_frame |
| `c2_trip_on_card`<br>ארבעה ימים באילת<br><sub>neutral</sub> | 2 | friend | `cash` −₪1,600, energy +2, friend closeness +1, mem friend:paid_on_time<br>`card` energy +2, friend closeness +1, flag owes_friend, mem friend:owed, **→ c2_trip_owed** 1–2 mo<br>`short` −₪650, energy +1, mem friend:came_short<br>`skip` mem friend:skipped |
| `c2_phone_payments`<br>מסך סדוק<br><sub>neutral</sub> | 2 | rival | `fix` −₪320, mem rival:ignored<br>`pay4` −₪800, mem rival:compared, flag owes_phone, **→ c2_phone_rest** 1 mo, **→ c2_phone_rest** 2 mo, **→ c2_phone_rest** 3 mo<br>`keep` flag cracked_phone, mem rival:ignored |
| `c2_rival_signals`<br>גרף ירוק<br><sub>neutral</sub> | 2 | rival, (friend) | `join` −₪400, −₪800, mem rival:joined_signals, **→ c2_signals_result** 2–4 mo<br>`proof` mem rival:asked_proof, **→ c2_rival_dodges** 1–2 mo<br>`no` mem rival:passed |
| `c2_shop_fridays`<br>מאחורי הדלפק<br><sub>good</sub> | 2 | — | `work` +₪520, 1 block, energy -1, flag knows_counter<br>`hour` 1 block, flag knows_counter<br>`no` flag passed_counter |

### Chapter 2 — follow-ups (24)

| id | ch | people | choices → effects (follow-ups in bold) |
|---|---|---|---|
| `c2_contract_clause`<br>הסעיף על השעות הנוספות<br><sub>neutral · 2 variants: read blind</sub> | 2 fu | employer | `talk` +₪380 [read], employer trust +1, mem employer:asked_goal, flag asks_in_writing<br>`note` flag asks_in_writing<br>`swallow` energy -1, mem employer:swallowed |
| `c2_trial_result`<br>סוף חודש הניסיון<br><sub>neutral · 4 variants: grant×3 thanks×2 terms_ok×2 terms_no×3</sub> | 2 fu | employer | `again` +₪0–900 [grant,terms_ok], employer trust +1, mem employer:asked_goal<br>`ask` +₪0–900 [grant,terms_ok], employer closeness +1, mem employer:learning<br>`look` +₪0–900 [grant,terms_ok], flag looking_around |
| `c2_raise_answer`<br>התשובה על השכר<br><sub>neutral · 4 variants: py×3 pn×2 ay×2 an×3</sub> | 2 fu | employer | `thanks` +₪0–800 [py,ay], employer trust +1, flag raise_followup<br>`market` +₪0–800 [py,ay], 1 block, flag knows_worth |
| `c2_flat_numbers`<br>המספר שבמודעה<br><sub>good · 2 variants: numbers went</sub> | 2 fu | friend, (parent) | `keep` flag knows_flat_cost, friend trust +1<br>`help` 1 block, friend closeness +1, mem friend:helped_time<br>`friday` −₪60, friend closeness +1, parent closeness +1 |
| `c2_machine_breaks`<br>המכונה המשומשת<br><sub>hard</sub> | 2 fu | (parent) | `fix` −₪280<br>`self` 1 block, energy -1, flag fixed_self, **→ c2_machine_self** 1 mo<br>`home` flag laundry_home, mem parent:favour |
| `c2_machine_self`<br>לפי הסרטון<br><sub>neutral · 2 variants: filter×3 flood×2</sub> | 2 fu | (parent) | `keep` ⟨filter⟩ energy +1, flag fixes_things<br>`tell` ⟨filter⟩ parent closeness +1, flag fixes_things<br>`tech` ⟨flood⟩ −₪280<br>`home` ⟨flood⟩ flag laundry_home, mem parent:favour |
| `c2_machine_rest`<br>תשלום שני מתוך שלושה<br><sub>neutral · bill</sub> | 2 fu | — | `pay` −₪665<br>`sell` −₪380, unflag owes_machine, flag laundry_home |
| `c2_machine_last`<br>תשלום אחרון<br><sub>neutral · bill</sub> | 2 fu | — | `pay` −₪665, unflag owes_machine<br>`note` −₪665, unflag owes_machine, flag counts_total |
| `c2_bill_switched`<br>חשבון על המקרר<br><sub>good</sub> | 2 fu | parent | `title` parent closeness +1, mem parent:home_deal<br>`teach` 1 block, parent trust +1, mem parent:home_deal |
| `c2_guarantee_called`<br>טלפון מבעל הדירה<br><sub>hard · 2 variants: capped open</sub> | 2 fu | friend, (mentor) | `pay` set aside / lend ₪1,800–3,600 (key `bail`), mem friend:covered, **→ c2_guarantee_after** 1–3 mo<br>`find` 1 block, mem friend:talked, **→ c2_guarantee_after** 1–2 mo<br>`mentor` ⟨present:mentor⟩ mentor trust +1, mem mentor:asked_advice, flag asked_in_writing, **→ c2_guarantee_after** 1–2 mo |
| `c2_guarantee_after`<br>מה שלא סופר<br><sub>neutral · 3 variants: covered open asked</sub> | 2 fu | friend | `plan` ⟨covered⟩ back 34% of `bail`, flag loans_in_writing, friend trust +1, mem friend:reconciled, **→ c2_guarantee_paid** 2–4 mo<br>`forgive` ⟨covered⟩ write off `bail`, friend closeness +1, mem friend:forgave<br>`good` ⟨open,asked⟩ friend trust +1, mem friend:reconciled<br>`release` ⟨open,asked⟩ unflag guarantor, mem friend:asked_release<br>`hurt` ⟨open,asked⟩ friend trust -1, mem friend:hurt |
| `c2_guarantee_paid`<br>וי ליד כל שורה<br><sub>good</sub> | 2 fu | friend | `ok` back 100% of `bail`, friend trust +1, mem friend:repaid<br>`release` back 100% of `bail`, unflag guarantor, mem friend:repaid |
| `c2_guarantee_quiet`<br>שקית מהמאפייה<br><sub>good</sub> | 2 fu | friend | `stay` friend trust +1, friend closeness +1<br>`release` unflag guarantor, mem friend:asked_release |
| `c2_trip_owed`<br>החיוב ירד<br><sub>neutral</sub> | 2 fu | friend | `pay` −₪1,600, unflag owes_friend, friend trust +1, mem friend:settled<br>`half` −₪800, mem friend:talked, **→ c2_trip_rest** 1–2 mo<br>`wait` friend trust -1, mem friend:late, **→ c2_trip_rest** 1 mo |
| `c2_trip_rest`<br>מה שנשאר מאילת<br><sub>neutral · 2 variants: half all</sub> | 2 fu | friend | `pay` −₪800–1,600, unflag owes_friend, friend trust +1, mem friend:settled<br>`cant` friend trust -1, friend closeness -1, mem friend:unpaid |
| `c2_phone_rest`<br>יום החיוב של הטלפון<br><sub>neutral · bill · up to 3 times · 3 variants: p2 p3 p4</sub> | 2 fu | — | `pay` −₪800, unflag owes_phone [p4]<br>`sell` ⟨p2,p3⟩ −₪0–600, unflag owes_phone, flag cracked_phone<br>`done` ⟨p4⟩ −₪800, unflag owes_phone, flag phone_paid |
| `c2_signals_result`<br>חודשיים בקבוצה<br><sub>hard · 3 variants: wiped×5 mixed×3 lucky</sub> | 2 fu | (friend), (rival) | `out` +₪0–1,500 [mixed,lucky], flag left_signals<br>`tell` ⟨present:friend⟩ +₪0–1,500 [mixed,lucky], flag left_signals, friend trust +1, mem friend:warned<br>`again` ⟨lucky⟩ −₪400, flag chasing, **→ c2_signals_again** 1–3 mo |
| `c2_signals_again`<br>החודש הנוסף<br><sub>hard</sub> | 2 fu | (mentor) | `close` unflag chasing, flag left_signals<br>`tell` ⟨present:mentor⟩ unflag chasing, flag left_signals, mentor trust +1, mem mentor:came |
| `c2_rival_dodges`<br>שלושה חודשים מלאים<br><sub>neutral</sub> | 2 fu | rival | `leave` mem rival:passed<br>`door` mem rival:kept_door<br>`real` rival closeness +1, mem rival:asked_real |
| `c2_half_year`<br>חצי שנה אחרי<br><sub>neutral · 3 variants: kept has not</sub> | 2 fu | other parent | `tell` back 100% of `aside` [kept], other parent trust +1, mem other parent:honest<br>`raise` ⟨kept⟩ back 100% of `aside`, flag raised_saving, mem other parent:honest<br>`start` ⟨has,not⟩ flag pays_self_first, mem other parent:honest<br>`shrug` ⟨has,not⟩ mem other parent:shrugged |
| `c2_frame_fee`<br>שורה חדשה בדף החשבון<br><sub>neutral · bill</sub> | 2 fu | — | `pay` −₪75, unflag bigger_frame<br>`shrink` −₪75, unflag bigger_frame, flag frame_back |
| `c2_subscriptions`<br>מה שירד בשקט<br><sub>good</sub> | 2 fu | — | `habit` +₪140, flag quarterly_check<br>`gym` +₪140, energy +1 |
| `c2_parent_repays`<br>מעטפה על השולחן<br><sub>good</sub> | 2 fu | other parent | `take` back 100% of `parentb`, other parent trust +1, mem other parent:repaid<br>`note` back 100% of `parentb`, other parent closeness +1, mem other parent:repaid, flag kept_note |
| `c2_mentor_intro`<br>נתתי את השם שלך<br><sub>good</sub> | 2 fu | mentor | `take` +₪900, 2 blocks, energy -1, mentor trust +1, mem mentor:took_intro<br>`meet` 1 block, mem mentor:took_intro<br>`pass` mem mentor:passed_intro |

### Chapter 3 — base events (16)

| id | ch | people | choices → effects (follow-ups in bold) |
|---|---|---|---|
| `c3_first_team`<br>שני חדשים<br><sub>neutral</sub> | 3 | employer, (mentor) | `course` −₪450, 1 block, flag lead_trained, **→ c3_team_crisis** 2–4 mo<br>`mentor` ⟨present:mentor⟩ 1 block, mentor trust +1, mem mentor:asked_advice, flag lead_trained, **→ c3_team_crisis** 2–4 mo<br>`go` flag lead_raw, **→ c3_team_crisis** 2–4 mo |
| `c3_counter_offer`<br>הצעה מהמתחרים<br><sub>neutral</sub> | 3 | employer | `show` mem employer:showed_offer, **→ c3_counter_answer** 1 mo<br>`number` 1 block, flag knows_worth, mem employer:asked_goal, **→ c3_counter_answer** 1–2 mo<br>`bluff` mem employer:bluffed, **→ c3_counter_answer** 1 mo<br>`keep` flag knows_worth, flag stayed_loyal |
| `c3_bulk_deal`<br>סחורה לשלושה חודשים<br><sub>neutral</sub> | 3 | — | `big` −₪3,600, **→ c3_bulk_result** 3–4 mo<br>`half` −₪1,900, **→ c3_bulk_result** 3–4 mo<br>`no` flag kept_cash, **→ c3_bulk_result** 3–4 mo |
| `c3_owner_visit`<br>מי שעמד פה לפניך<br><sub>good</sub> | 3 | — | `listen` 1 block, flag owner_tip, **→ c3_owner_tip** 2–3 mo<br>`regret` flag owner_regret<br>`later` flag owner_later |
| `c3_broker_pressure`<br>נשארו שתיים<br><sub>neutral</sub> | 3 | (mentor) | `hold` −₪2,000, flag paid_hold, **→ c3_hold_result** 1–2 mo<br>`week` 1 block, flag asked_week, **→ c3_broker_week** 1–2 mo<br>`mentor` ⟨present:mentor⟩ 1 block, mentor trust +1, mem mentor:asked_advice, flag asked_week, **→ c3_broker_week** 1–2 mo<br>`walk` flag walked_broker |
| `c3_lisbon_offer`<br>מכר מליסבון<br><sub>good</sub> | 3 | mentor | `fly` −₪1,800, 2 blocks, energy +1, flag saw_lisbon, mem mentor:took_intro, **→ c3_lisbon_after** 2–3 mo<br>`calls` 1 block, flag lisbon_calls, mem mentor:took_intro, **→ c3_lisbon_after** 2–3 mo<br>`pass` mem mentor:passed_intro |
| `c3_friend_gap`<br>אולי פלאפל<br><sub>neutral</sub> | 3 | friend | `treat` −₪340, friend closeness +1, mem friend:paid_for, **→ c3_gap_later** 3–5 mo<br>`falafel` 1 block, friend closeness +1, mem friend:showed_up<br>`say` friend trust +1, mem friend:honest, **→ c3_gap_later** 3–5 mo |
| `c3_wedding_abroad`<br>חתונה בקפריסין<br><sub>good</sub> | 3 | friend | `go` −₪2,400, 2 blocks, energy +1, friend closeness +1, friend trust +1, mem friend:showed_up<br>`party` −₪500, mem friend:came_short<br>`honest` 1 block, friend trust +1, mem friend:helped_time |
| `c3_friend_business`<br>עגלת קפה<br><sub>neutral</sub> | 3 | friend | `lend` set aside / lend ₪3,000 (key `cart`), friend trust +1, mem friend:lent, flag loans_in_writing, **→ c3_cart_year** 5–8 mo<br>`hands` 2 blocks, energy -1, friend closeness +1, mem friend:helped_time, **→ c3_cart_year** 5–8 mo<br>`numbers` 1 block, friend trust +1, mem friend:checked, **→ c3_cart_year** 5–8 mo<br>`no` mem friend:declined |
| `c3_reunion`<br>מפגש מחזור<br><sub>good</sub> | 3 | friend | `honest` friend trust +1, flag honest_reunion<br>`polish` flag polished<br>`leave` −₪120, friend closeness +1, energy +1 |
| `c3_worn_out`<br>יום שלם בלי<br><sub>neutral</sub> | 3 | friend | `day` −₪350, energy +2, flag took_day<br>`sea` 1 block, energy +2, friend closeness +1, mem friend:showed_up<br>`push` flag pushed_on, mem friend:skipped |
| `c3_family_needs_help`<br>טלפון בשעה לא רגילה<br><sub>hard · 3 variants: r m p</sub> | 3 | parent, (other parent) | `give` −₪2,500–5,000, parent closeness +1, parent trust +1, mem parent:helped_money, **→ c3_family_back** 5–8 mo<br>`lend` set aside / lend ₪2,500–5,000 (key `home`), mem parent:lent, **→ c3_family_back** 5–8 mo<br>`papers` 2 blocks, energy -1, parent trust +1, other parent closeness +1, mem parent:helped_time, **→ c3_family_papers** 1–2 mo<br>`cant` mem parent:declined_help |
| `c3_parent_pension`<br>מעטפה עבה<br><sub>good</sub> | 3 | other parent, (parent) | `come` 1 block, other parent closeness +1, other parent trust +1, mem other parent:showed_up, **→ c3_parent_thanks** 2–4 mo<br>`prep` 1 block, other parent trust +1, mem other parent:helped_time, **→ c3_parent_thanks** 2–4 mo<br>`phone` mem other parent:kept_in_touch, **→ c3_parent_thanks** 2–4 mo (50%)<br>`no` mem other parent:declined, mem other parent:stepped_back |
| `c3_sister_payslip`<br>התלוש של אחותך<br><sub>good · 2 variants: plan other</sub> | 3 | parent | `sit` 1 block, parent closeness +1, mem parent:showed_up, flag taught_sister<br>`start` −₪200, parent closeness +1, mem parent:treated<br>`mistake` parent trust +1, mem parent:honest |
| `c3_tax_letter`<br>מעטפה מרשות המסים<br><sub>neutral</sub> | 3 | mentor | `check` 1 block, mentor trust +1, mem mentor:came, **→ c3_refund** 3–5 mo (55%, else c3_no_refund)<br>`firm` flag used_firm, **→ c3_refund** 3–5 mo (55%, else c3_no_refund)<br>`skip` flag skipped_refund |
| `c3_rival_shortcut`<br>ארבעה אחוזים בחודש<br><sub>neutral · 3 variants: back showed here</sub> | 3 | (rival), (mentor) | `big` −₪5,000, mem rival:joined_fund, flag in_fund, flag was_in_fund, **→ c3_shortcut_result** 3–6 mo<br>`small` −₪1,000, mem rival:joined_fund, flag in_fund, flag was_in_fund, **→ c3_shortcut_result** 3–6 mo<br>`papers` ⟨present:mentor⟩ 1 block, mentor trust +1, mem mentor:asked_advice, mem rival:asked_proof, **→ c3_shortcut_papers** 1–2 mo<br>`no` mem rival:passed, **→ c3_rival_after** 5–8 mo (70%) |

### Chapter 3 — follow-ups (23)

| id | ch | people | choices → effects (follow-ups in bold) |
|---|---|---|---|
| `c3_team_crisis`<br>בקשה מהדלת האחורית<br><sub>neutral · 2 variants: trained raw</sub> | 3 fu | employer | `own` set aside / lend ₪800 (key `crew`), flag lent_crew, **→ c3_crew_repays** 1–2 mo (75%, else c3_crew_quit)<br>`proper` employer trust +1, mem employer:by_the_book<br>`listen` 1 block, flag crew_trust<br>`advance` ⟨flag:lead_trained⟩ employer trust +1, mem employer:by_the_book, flag crew_trust |
| `c3_crew_repays`<br>עד השקל<br><sub>good</sub> | 3 fu | — | `ok` back 100% of `crew`, flag crew_trust<br>`rule` back 100% of `crew`, flag crew_rule |
| `c3_crew_quit`<br>הודעה קצרה<br><sub>hard</sub> | 3 fu | employer | `let` write off `crew`, flag crew_rule<br>`tell` write off `crew`, employer trust +1, mem employer:by_the_book |
| `c3_counter_answer`<br>אחרי השיחה<br><sub>neutral · 6 variants: show_match×3 show_cold×2 number_ok×2 number_no×3 bluff_called×2 bluff_works</sub> | 3 fu | employer | `stay` +₪0–2,200 [show_match,number_ok,bluff_works], employer trust +1 [show_match], employer trust -1 [show_cold,bluff_called], flag stayed_after_offer<br>`date` ⟨show_match,show_cold,number_ok,number_no,bluff_works⟩ +₪0–2,200 [show_match,number_ok,bluff_works], employer trust +1 [show_match], employer trust -1 [show_cold], mem employer:asked_goal, flag raise_followup<br>`own` ⟨bluff_called⟩ mem employer:came_clean, flag stayed_after_offer |
| `c3_bulk_result`<br>שלושה חודשים אחרי ההצעה<br><sub>neutral · 7 variants: good_big×3 slow_big×2 squeeze_big good_half×3 slow_half×2 spot_no×2 calm_no×3</sub> | 3 fu | (mentor) | `log` +₪0–4,700, flag stock_log<br>`mentor` ⟨present:mentor⟩ +₪0–4,700, 1 block, mentor trust +1, mem mentor:came, flag stock_log |
| `c3_owner_tip`<br>חצי שעה מוקדם יותר<br><sub>good · 2 variants: works×3 flat×2</sub> | 3 fu | — | `keep` +₪0–420 [works], flag early_fridays<br>`call` +₪0–420 [works], flag owner_friend |
| `c3_hold_result`<br>הטופס של דמי הרצינות<br><sub>neutral · 3 variants: refund×2 partial kept</sub> | 3 fu | — | `cancel` +₪0–2,000 [refund,partial], unflag paid_hold, flag reads_first<br>`check` −₪1,400, flag reads_first, flag hold_refund [refund], flag hold_partial [partial], flag hold_kept [kept], **→ c3_appraisal** 1 mo |
| `c3_appraisal`<br>הדוח של השמאית<br><sub>neutral · 4 variants: low×3 fair_refund fair_partial fair_kept</sub> | 3 fu | (friend) | `file` +₪0–2,000, unflag paid_hold, flag property_questions<br>`eyes` ⟨present:friend⟩ +₪0–2,000, unflag paid_hold, 1 block, friend closeness +1, flag property_questions |
| `c3_broker_week`<br>שבוע אחרי<br><sub>good · 2 variants: still×3 sold</sub> | 3 fu | (friend) | `list` flag property_questions<br>`eyes` ⟨present:friend⟩ 1 block, friend closeness +1, flag property_questions<br>`pause` flag property_later |
| `c3_lisbon_after`<br>ההצעה מליסבון, בכתב<br><sub>neutral · 2 variants: saw calls</sub> | 3 fu | mentor | `take` ⟨!flag:saw_lisbon⟩ 2 blocks, energy -1, flag lisbon_work, mentor trust +1, **→ c3_lisbon_pay** 3 mo<br>`terms` ⟨flag:saw_lisbon⟩ 2 blocks, flag lisbon_work, mentor trust +1, **→ c3_lisbon_pay** 3 mo<br>`one` 1 block, flag lisbon_work, **→ c3_lisbon_pay** 2 mo<br>`no` flag lisbon_passed |
| `c3_lisbon_pay`<br>תשלום באירו<br><sub>good · 7 variants: take_down×2 take_up×2 take_short terms_down terms_up one_down one_up</sub> | 3 fu | (mentor) | `keep` +₪650–6,000, flag abroad_income<br>`tell` ⟨present:mentor⟩ +₪650–6,000, mentor closeness +1, flag abroad_income |
| `c3_gap_later`<br>מי מזמין את מי<br><sub>good · 2 variants: paid said</sub> | 3 fu | friend | `ok` friend trust +1, mem friend:reconciled<br>`joke` friend closeness +1, mem friend:reconciled<br>`push` friend trust -1, mem friend:pushed |
| `c3_cart_year`<br>העגלה, חצי שנה אחרי<br><sub>neutral · 5 variants: works_lent×3 slow_lent×2 closed_lent works_free×3 closed_free</sub> | 3 fu | friend | `take` ⟨works_lent,slow_lent,closed_lent⟩ back 100%/50%/33% of `cart`, friend trust +1, mem friend:repaid, **→ c3_cart_rest** 5–7 mo (60%) [slow_lent,closed_lent]<br>`cup` ⟨works_lent⟩ back 100%/50%/33% of `cart`, friend closeness +1, mem friend:repaid<br>`forgive` ⟨slow_lent,closed_lent⟩ back 100%/50%/33% of `cart`, write off `cart`, friend closeness +1, mem friend:forgave<br>`coffee` ⟨works_free,closed_free⟩ friend closeness +1, mem friend:showed_up<br>`next` ⟨works_free,closed_free⟩ friend trust +1 |
| `c3_cart_rest`<br>לא שכחתי אף חודש<br><sub>good</sub> | 3 fu | friend | `ok` back 100% of `cart`, friend trust +1, mem friend:repaid<br>`meal` back 100% of `cart`, −₪180, friend closeness +1, mem friend:repaid |
| `c3_family_papers`<br>יום עם קלסר<br><sub>good · 3 variants: r m p</sub> | 3 fu | parent, (other parent) | `file` parent trust +1, other parent trust +1, mem other parent:helped_time, flag family_file<br>`again` 1 block, parent closeness +1, other parent closeness +1, mem other parent:showed_up, flag family_file |
| `c3_family_back`<br>חצי שנה אחרי הטלפון<br><sub>good · 3 variants: gave lent×3 lent_half×2</sub> | 3 fu | parent, (other parent) | `take` ⟨gave⟩ +₪1,000, parent trust +1, mem parent:repaid<br>`refuse` ⟨gave⟩ parent closeness +1, mem parent:gave_freely<br>`repay` ⟨lent⟩ back 100% of `home`, parent trust +1, mem parent:repaid<br>`half` ⟨lent⟩ back 50% of `home`, write off `home`, parent closeness +1, mem parent:repaid, mem parent:gave_freely<br>`wait` ⟨lent_half⟩ back 50% of `home`, parent trust +1, mem parent:repaid, **→ c3_family_rest** 3–5 mo<br>`forgive` ⟨lent_half⟩ back 50% of `home`, write off `home`, parent closeness +1, mem parent:repaid, mem parent:gave_freely |
| `c3_family_rest`<br>החצי השני<br><sub>good · 2 variants: ontime late</sub> | 3 fu | parent | `ok` back 100% of `home`, parent trust +1, mem parent:repaid<br>`dinner` back 100% of `home`, parent closeness +1, mem parent:repaid |
| `c3_parent_thanks`<br>קופה ששכחו<br><sub>good</sub> | 3 fu | other parent | `own` other parent trust +1, flag own_papers<br>`joke` other parent closeness +1 |
| `c3_refund`<br>החזר מס<br><sub>good · 2 variants: self firm</sub> | 3 fu | (mentor) | `aside` +₪900–1,200, flag refund_saved<br>`meal` ⟨present:mentor⟩ +₪900–1,200, −₪220, mentor closeness +1 |
| `c3_no_refund`<br>תשובה מרשות המסים<br><sub>neutral</sub> | 3 fu | (mentor) | `file` flag tax_file<br>`thanks` ⟨present:mentor & chose:c3_tax_letter=check⟩ mentor closeness +1<br>`again` ⟨chose:c3_tax_letter=check⟩ flag tax_file, flag tax_reminder<br>`ask` ⟨chose:c3_tax_letter=firm⟩ flag tax_file, flag knows_tax_form |
| `c3_shortcut_papers`<br>ארבע שאלות<br><sub>neutral</sub> | 3 fu | mentor, (rival) | `ask` mem rival:asked_proof, **→ c3_rival_after** 4–7 mo (70%)<br>`small` −₪1,000, mem rival:joined_fund, mem mentor:ignored_advice, flag in_fund, flag was_in_fund, **→ c3_shortcut_result** 3–6 mo<br>`no` mem rival:passed, mentor closeness +1, **→ c3_rival_after** 5–8 mo (70%) |
| `c3_shortcut_result`<br>הקרן<br><sub>hard · 6 variants: frozen_big×11 part_big×6 lucky_big×3 frozen_small×11 part_small×6 lucky_small×3</sub> | 3 fu | (rival), (mentor) | `close` +₪0–5,400 [part_big,lucky_big,part_small,lucky_small], flag fund_lucky [lucky_big,lucky_small], unflag in_fund, **→ c3_rival_after** 2–4 mo<br>`mentor` ⟨present:mentor⟩ +₪0–5,400 [part_big,lucky_big,part_small,lucky_small], flag fund_lucky [lucky_big,lucky_small], unflag in_fund, mentor trust +1, mem mentor:came, **→ c3_rival_after** 2–4 mo |
| `c3_rival_after`<br>קול אחר<br><sub>neutral · 3 variants: lost lucky out</sub> | 3 fu | rival | `there` 1 block, rival closeness +1, rival trust +1, mem rival:was_there, mem rival:stood_by<br>`list` 1 block, rival trust +1, mem rival:stood_by, flag rival_plan<br>`cold` rival closeness -1, mem rival:kept_distance |

### The dream thread (5)

| id | ch | people | choices → effects (follow-ups in bold) |
|---|---|---|---|
| `dream_price`<br>החלום, במספר<br><sub>neutral · 6 variants: independence parents home family_biz global balance</sub> | 2 | mentor | `compute` 1 block, mentor trust +1, mem mentor:came, flag dream_number, **→ dream_first_step** 6–9 mo<br>`own` flag dream_number, **→ dream_first_step** 6–9 mo<br>`feel` flag dream_vague |
| `dream_first_step`<br>המספר, אחרי חצי שנה<br><sub>neutral · 6 variants: ahead behind home_ahead home_behind parents_ahead parents_behind</sub> | fu | (mentor) | `steady` flag dream_steady<br>`resize` flag dream_resized<br>`tell` ⟨present:mentor⟩ 1 block, mentor trust +1, mem mentor:came |
| `dream_tradeoff`<br>שניהם לא נכנסים באותו חודש<br><sub>neutral · 6 variants: independence parents home family_biz global balance</sub> | 2 | (parent) | `deposit` ⟨independence⟩ flag dream_chosen<br>`show` ⟨independence⟩ −₪600–1,200, energy +2, flag dream_waited<br>`boxes` ⟨parents⟩ energy -1, flag dream_chosen<br>`north` ⟨parents⟩ −₪600–1,200, energy +2, flag dream_waited<br>`fund` ⟨home⟩ flag dream_chosen<br>`sofa` ⟨home⟩ −₪600–1,200, energy +1, flag dream_waited<br>`fair` ⟨family_biz⟩ flag dream_chosen<br>`shift` ⟨family_biz⟩ +₪500–900, energy -1, flag dream_waited<br>`course` ⟨global⟩ energy -1, flag dream_chosen<br>`festival` ⟨global⟩ −₪600–1,200, energy +2, flag dream_waited<br>`rest` ⟨balance⟩ energy +2, flag dream_chosen<br>`gig` ⟨balance⟩ +₪500–900, energy -1, flag dream_waited<br>`split` −₪300–600 [independence,parents,global], −₪300–600 [home], +₪250–450 [family_biz], +₪250–450 [balance], energy +1, flag dream_split |
| `dream_portugal`<br>מפה חדשה, חלום ישן<br><sub>neutral · 6 variants: independence parents home family_biz global balance</sub> | 3 | (parent) | `write` flag dream_abroad_clear<br>`talk` ⟨present:family⟩ 1 block, parent closeness +1, mem parent:asked_advice, flag dream_abroad_clear<br>`go` flag dream_adapts |
| `dream_checkin`<br>זה עדיין זה?<br><sub>good · 6 variants: independence parents home family_biz global balance</sub> | 3 | friend | `yes` friend trust +1, flag dream_kept<br>`changed` friend closeness +1, flag dream_changed<br>`unsure` 1 block, friend closeness +1, friend trust +1, flag dream_open |

## 5. Character arcs across chapters 1–3

Each arc is five beats. A beat is an event or a "turn" (a development that happens once, as a note, when its memory
conditions hold). Every arc has at least one warm payoff and one cost, and both depend on what the player did.

### The parent the life started with (`family`)

| # | Chapter | Beat | Depends on | Kind |
|---|---|---|---|---|
| 1 | 1 | `first_payslip`, `home_chores_deal` → turns `family_asks_less`, `family_loosens` (existing) | trust, a year of steady work | warm |
| 2 | 2 | `c2_home_share` — the home asks for a share (three wordings by background) → `c2_bill_switched` | `paid_share` / `took_bill` / `declined_share` | money or time, or a memory |
| 3 | 2 | turn `family_consults` — the parent stops asking for a share and starts asking for an opinion | `paid_share` or `home_deal` or `took_bill` | **warm** |
| 4 | 3 | `c3_family_needs_help` → `c3_family_papers` (a day with a folder) or `c3_family_back` (the envelope; "הלוואה היא הלוואה. גם מהילדים"; two times in five the loan comes back as a half and a new date → `c3_family_rest`) | gave / lent / time / declined | ₪2,500–5,000 or two blocks |
| 5 | 3 | turn `family_says_it` ("לא היינו צריכים לבקש פעמיים") — or turn `family_stops_telling` | helped and trust ≥ 4 — or `declined_share` AND `declined_help` | **warm** — or **cost** (trust −1, the news now comes late, from the sister) |

`c3_sister_payslip` calls chapter 1 back: if the player once went over the first payslip with the parent, the parent says so.

### The other parent (`parentb`)

| # | Chapter | Beat | Depends on | Kind |
|---|---|---|---|---|
| 1 | 2 | `c2_pay_yourself` — "זה לא נשאר. זה במקרה לא נגמר"; setting ₪600 aside really takes it out of the account for half a year | — | a question, and money that is not available |
| 2 | 2 | `c2_half_year` — the same question six months later; who set money aside gets it back and is told so, the others are answered from the account (two months of cushion or not) | the recorded choice, then the real cash | neutral |
| 3 | 2 | `c2_parent_car` → `c2_parent_repays` — the loan comes back a day early, with a note | `lent` / `showed_up` / `helped_time` / `stayed_out` | a loan given |
| 4 | 2–3 | turn `parentb_first_loan` — the parent tells about a first loan, at 22 | `repaid` | **warm** |
| 5 | 3 | `c3_parent_pension` → `c3_parent_thanks`, turn `parentb_calls` — or turn `parentb_withdraws` | came along and trust ≥ 4 — or a PATTERN: stepped back (`c2_parent_car.stay`, `c3_parent_pension.no`) and shrugged at the savings question, or stepped back both times. One refusal alone changes nothing | **warm** — or **cost** (trust −1) |

### The friend (`friend`)

| # | Chapter | Beat | Depends on | Kind |
|---|---|---|---|---|
| 1 | 1 | `friend_asks_loan` and its chain; turns `friend_leans`, `friend_drifts`, `friend_grows` (existing) | loans asked and repaid | both |
| 2 | 2 | `c2_trip_on_card` → `c2_trip_owed` → `c2_trip_rest` — the player owes the friend | `owed`, `settled`, `late`, `unpaid` | a favour owed |
| 3 | 2 | `c2_guarantor` → `c2_guarantee_called` (3 in 10) → `c2_guarantee_after` (told by what the player did with the call: paid / found the friend / asked the mentor) → `c2_guarantee_paid`, or `c2_guarantee_quiet` | signed / capped / refused | **cost** (up to ₪3,600 out for months) or **warm** (the bakery bag) |
| 4 | 2 | turn `friend_even` ("יצא שאנחנו פיט") — or turn `friend_keeps_score` | settled and showed up — or `unpaid` | **warm** — or **cost** (three steps of trust in all; the friend no longer fronts money) |
| 5 | 3 | `c3_friend_gap` → `c3_gap_later`, `c3_wedding_abroad`, `c3_friend_business` → `c3_cart_year` → `c3_cart_rest`, turn `friend_witness` | who paid for whom, a loan to the cart | both |

### The mentor (`mentor`)

| # | Chapter | Beat | Depends on | Kind |
|---|---|---|---|---|
| 1 | 1 | `mentor_coffee` → `mentor_introduces`; turns `mentor_opens`, `mentor_waits`, `mentor_confides` (existing) | came back after advice | warm |
| 2 | 2 | `c2_first_contract` (read it together) → `c2_contract_clause`; `c2_mentor_books` (the house committee's receipts) → `c2_mentor_intro` | `asked_advice`, `came` | **warm** (an introduction, a paid evening job) |
| 3 | 2 | turn `mentor_notebook` — the cash-flow notebook of the mentor's first year away from the parents' home | came three times | **warm** |
| 4 | 3 | `c3_lisbon_offer` → `c3_lisbon_after` → `c3_lisbon_pay`; `c3_tax_letter` → `c3_refund` / `c3_no_refund`; `c3_shortcut_papers` (four questions, the fourth: who supervises them) | `took_intro`, `asked_advice` | help with no promise |
| 5 | 3 | turn `mentor_asks_you` (the question goes the other way) — or turn `mentor_less_time` | trust ≥ 4 and asked twice — or went into the fund after the three questions / passed two introductions | **warm** — or **cost** (trust −1) |

### The rival (`rival`)

| # | Chapter | Beat | Depends on | Kind |
|---|---|---|---|---|
| 1 | 1 | `rival_brags` → `rival_stumbles`; turns `rival_softens`, `rival_ahead`, `rival_moves` (existing) | who laughed | both |
| 2 | 2 | `c2_phone_payments`; `c2_rival_signals` → `c2_signals_result` or `c2_rival_dodges` | joined (`joined_signals`) / asked for proof / passed | **cost** (a ₪400 fee that is gone and ₪800 in a trading account, usually gone too) |
| 3 | 2 | turn `rival_red_months` — the rival sends, unasked, three full months of the account, two of them red | asked how much of the rival's own money is there, or left the door open | **warm** (honesty) |
| 4 | 3 | `c3_rival_shortcut` (a rival who once showed the red months says so: "זה משהו אחר") → `c3_shortcut_result` | in with ₪5,000 / ₪1,000 / papers first / no | **cost** (expected return 28 %) |
| 5 | 3 | `c3_rival_after` (the call; told by the fund itself — lost / got out with luck / never in — through the flags `was_in_fund` and `fund_lucky`, never by the chapter-2 signals group) → turn `rival_thanks` — or turn `rival_silence` | sat with the rival or helped make the list — or put money into either of the rival's offers and kept away | **warm** — or **cost** |

## 6. The dream thread

| # | Chapter | Beat | What it does |
|---|---|---|---|
| 1 | 2 | `dream_price` | the mentor asks for the dream as a number; each dream gets its own arithmetic (a flat: about a quarter of the price from the buyer; independence: a rule of thumb, said as one; helping parents: "how much is missing in an ordinary month?") |
| 2 | 2 | `dream_first_step` (6–9 months later) | reads the account: three months of cushion or not; the player keeps the pace, makes the step smaller, or tells the mentor. Two dreams have their own words: the home dream (the napkin exists only there) and the parents dream (whose first step was a talk) |
| 3 | 2 | `dream_tradeoff` | two good things and one month, a different pair for every dream: a concert against the sixth deposit in a row (independence) · a weekend up north against the parents' move (parents) · a second-hand sofa against the flat fund (home) · a double shift against a small-business fair with the parent (family business) · a desert festival against a free course (global) · a paid side project against a weekend at home (balance). Every choice is named for what it is; an unanswered card takes the one that spends nothing |
| 4 | 3 | `dream_portugal` | what a flat abroad gives that dream and what it takes ("הכנסה פסיבית מתגלה כעבודה שמישהו אחר עושה, בתשלום") |
| 5 | 3 | `dream_checkin` | the friend quotes the dream of age 18 and asks if it is still the one; "it changed" is a full answer |

The dream is never scored: no beat pays for keeping it, and none costs trust for changing it (tested).

## 7. Sensitive handling — what is enforced by tests

- No illness, death or accident. No origin is named. No word that names a family by its poverty.
- A background changes the words spoken in the home, never the choices that are offered (four cards have background
  variants; every opening template fits exactly one variant of each).
- The struggling home asks without apology and without pity: "אנחנו מסתדרים, כמו תמיד, אבל החודש הזה יצא צפוף … ואם אין,
  נמצא דרך אחרת"; the established home asks for a share as a matter of principle; the middle home because a bill went up.
- **Pitches** (the signals group, the rival's fund): the money goes out as an expense and comes back, if at all, through one
  result card. Expected return: signals ₪267 of ₪1,200 (22 %; 89 % of lives lose) — the ₪1,200 are a ₪400 subscription fee,
  which is gone whatever happens and is never said to come back, and ₪800 in the player's own trading account; the fund
  ₪1,410 of ₪5,000 (28 %; 85 % lose; 55 % lose everything), ₪282 of ₪1,000 for the small entry. The lucky variant says it
  was luck. Staying another month in the signals group means paying the fee again and returns nothing. Every way in has a
  way to check first and a "no" that costs nothing, not even closeness.
- **Debts behave like debts.** Instalments are equal payments, one bill card a month, and the card prints the total beside
  the cash price before the click (washing machine: 3 × ₪665 = ₪1,995 against ₪1,900; phone: 4 × ₪800 = ₪3,200, the
  sticker price). No choice of a bill is free: a used machine or phone can be sold, and the difference is still paid.
- **Nothing is a legal promise.** Where a card touches law it says how things usually go ("בדרך כלל", "ככלל", "כלל אצבע"):
  overtime without written approval ("סעיף כזה קובע נוהל, ולא תמיד את סוף הסיפור"), what a guarantor is asked for, income
  from abroad, deposits that "do not always come back", a bank that "usually" wants about a quarter.
- "מובטח" is said once, by the seller, and answered in the same card. No card uses the word "תשואה". "ריבית" appears only
  as the price of a debt. One term: "כרית ביטחון". Never "זרע", never "צמודה לפריים".
- No choice is labelled right or wrong; a "no" to a person is remembered by that person and nothing else.
- Every string was rendered for the three player forms × three backgrounds × both forms of every character: no unresolved
  token, no "אתה" in the feminine form, no double form ("x/y") outside the neutral wording.
- **Form, automated** (section B): (1) a role word that exists in one form only (שר האוצר, איש קשר, הלקוח הראשון, כעד,
  אחד מאיתנו …) never reaches a player of the other form or of the neutral form; (2) no card addresses the player in the
  plural ("שניכם", "חזרתם"): lang.js has no plural, and the masculine plural is wrong for two women; (3) no second-person
  verb stands outside a `{g:…}` token, also behind a prefix ("שתבוא"); (4) agreement of the characters — the lexicon is
  every word that some token of the game writes in two forms (about 370 words), and none of them may stand bare after a
  character's name, after "אני" or after "הוא / היא"; the eighteen places where the subject is a third party or a thing
  are a reviewed list in the test, and a stale entry fails.
- **Labels**: no choice label is longer than 55 characters in any rendering (the longest is 37; none passes 40). A label
  does not repeat the price: `card()` returns it as `now` and the screen shows it beside the label.

## 8. What needs a new mechanic and was left out

| # | What a card wanted | Why it is not there | What it would need |
|---|---|---|---|
| 1 | Actually moving out of the family home (`c2_flat_viewing`), a rent that goes up at renewal | the story may not write `household.housing` (CONTRACT-story §3) | a `ctx.housing` helper owned by the simulation |
| 2 | A promotion or a move to the competitor (`c2_team_trial`, `c3_first_team`, `c3_counter_offer`) | the story may not write `job` | `ctx.job` (level, pay); today these cards pay a one-time grant |
| 3 | Instalments as a real debt (washing machine, phone) | the story cannot open a loan | `ctx.loan.open`; today every further payment is a bill card of its own, one month apart (the phone's card comes three times: `max: 3`), with the total printed on the first card. Nothing appears among the loans of the status screen |
| 4 | A standing order to savings (`c2_pay_yourself`) | no savings account the story can reach | a transfer effect; today ONE sum (₪600) is set aside the way a loan is (`lent.aside`): it leaves through `X:story:lent` and returns whole through `I:story:repaid` half a year later. It is not a monthly order, and the books show it as money lent, not as savings |
| 3b | **[life-int, depth pass]** instalments among the obligations | — | done: `story.obligations(st)` lists every waiting bill follow-up with a payment of its own (the machine's second and last payment, the phone's next ones) with its sum and month; the status screen prints them under "התחייבויות" next to the loans (by kind: בנק / משכנתה / למוכר / חוץ־בנקאי). They are still bill cards, not a loan of the simulation |
| 4b | **[life-int, depth pass]** a standing order that really moves money monthly | left out, on purpose | it needs a savings account in the state (a new field with its own ledger account, counted in the net worth, in `debtCover` and the collapse rules, in the save checks and in a migration), a choice in the monthly plan and the card's rewrite — more than a small change; `c2_pay_yourself` keeps the one-time ₪600 aside |
| 5 | A monthly support to the parents | an effect is one payment | a recurring obligation the simulation carries |
| 6 | Portugal cards about the player's OWN flat (the agent, a tenant, the rate on the day rent arrives) | no condition can see `state.world.props` | a condition such as `prop:pt` and a signal from the property simulation |
| 7 | A partner in life (relationships under money pressure) | GDD §13: out of scope; the cast has no such person | told with the friend (`c3_friend_gap`) and the family instead |
| 8 | A loan to a person as a receivable | contract v1: a loan is an expense now and income when it returns | unchanged, on purpose |
| 9 | Taking the competitor's offer (`c3_counter_offer`), buying the flat (`c3_broker_pressure`) | the story may not write `job` or the property list | the card says why moving is not on the table (the commute) and asks what to do with the paper; the flat's report card ends the reservation in the player's own words, and a purchase happens in the property market |
| 10 | A bigger overdraft that is really bigger (`c2_overdraft_call.bigger`) | the story may not write `overdraft.limit` | today: a quiet night now (energy +1) and a ₪75 fee three to five months later |
| 11 | The default of a card when its declared default is not offered in the variant on the table | `card()` returns `default: ev.default` as declared | the engine already falls back to the first free choice; the screen then shows no "בלי תשובה: …" line for such a card (`c2_machine_self`, `c2_guarantee_after`, `c3_cart_year`, `c3_family_back`, `dream_tradeoff`). Changing `card()` would touch chapter 1 as well, so it was left |

Open points for the UI owners (nothing was run in a browser on this branch): a **bill** card can show with every choice
disabled when the account is empty — the engine then pays it by the simulation's rule after the waiting month; and
`peopleView()` returns seven people for a later-rules life.

## 9. Six sample events, as the player reads them

Rendered by the engine (`Story.card`) for a player who chose the feminine form, in a life where the parent is "אמא" and the
other parent "אבא", the friend is נועם, the mentor is שחר (a woman), the rival is יובל and the employer is עדי (a woman).
Names and forms change with every life. After every choice: what it costs or brings now (`now`, as the screen tags it), and
"בהמשך" — what the card says in advance about what is uncertain (`later`). The six were chosen to show the cards that the
review rewrote. The same six, without ids, are in `out/דוגמאות-סיפור-פרקים-2-3-v2.md`.

**1. קבוצת סיגנלים: דמי מנוי שהלכו, וחשבון מסחר משלך**

**גרף ירוק** (`c2_rival_signals`)

יובל שולח לך צילום מסך: גרף ירוק, ומספר עם הרבה אפסים. "קבוצת סיגנלים סגורה. דמי מנוי של ₪400 לחודש, פותחים חשבון מסחר עם ₪800, ופשוט עושים מה שכתוב בקבוצה. אני שם כבר חודשיים."

- **להצטרף: מנוי, וחשבון מסחר** — עולה ₪1,200
  - בהמשך: דמי המנוי לא חוזרים, בכל מקרה. צילום מסך מראה את היום הטוב, ואת הכסף שבחשבון המסחר אפשר להפסיד עד השקל האחרון.
- **לבקש לראות שלושה חודשים מלאים** — בלי עלות מיידית
  - בהמשך: שלושה חודשים של החשבון, לא צילום מסך אחד. מי שיש לו מה להראות, מראה.
- **לומר שזה לא בשבילך** — בלי עלות מיידית

*כעבור 2–4 חודשים, אם הצטרפת. בחמש מכל תשע פעמים:*

**חודשיים בקבוצה** (`c2_signals_result`, גרסה `wiped`)

חודשיים בקבוצת הסיגנלים. דמי המנוי, ₪400, שולמו והלכו: ככה זה עם דמי מנוי. הסיגנלים דחפו לעסקאות גדולות מהחשבון. שלוש ברצף הלכו לכיוון ההפוך, ומההפקדה שלך בחשבון המסחר, ₪800, לא נשאר דבר. מנהל הקבוצה כבר מפרסם צילום מסך חדש.

- **לסגור את החשבון, ולרשום כמה זה עלה** — בלי עלות מיידית
- **לסגור, ולספר לנועם מה קרה** — בלי עלות מיידית
  - בהמשך: כל מה שקרה, בלי לייפות, לפני שצילום המסך מגיע גם אליו.

*באחת מכל תשע פעמים:*

**חודשיים בקבוצה** (`c2_signals_result`, גרסה `lucky`)

חודשיים בקבוצת הסיגנלים. דמי המנוי, ₪400, שולמו והלכו: ככה זה עם דמי מנוי. סיגנל אחד פגע בגדול, במקרה. בחשבון המסחר שלך יש עכשיו ₪1,500: קצת יותר מכל מה שיצא, כולל המנוי. באותו שבוע שלושה אחרים בקבוצה מחקו חשבון על הסיגנל שבא אחריו.

- **לסגור את החשבון, ולרשום כמה זה עלה** — מכניס ₪1,500
- **לסגור, ולספר לנועם מה קרה** — מכניס ₪1,500
  - בהמשך: כל מה שקרה, בלי לייפות, לפני שצילום המסך מגיע גם אליו.
- **לשלם עוד חודש מנוי, ולהמשיך לסחור** — עולה ₪400
  - בהמשך: פעם אחת זה עבד. זה לא אומר דבר על הפעם הבאה: את כל מה שבחשבון אפשר להפסיד, והמנוי משולם בכל מקרה.


**2. מכונת כביסה בתשלומים: שלושה תשלומים שווים, וחשבון בכל חודש**

**רעש אחד אחרון** (`c2_washing_machine`)

מכונת הכביסה בדירה השמיעה רעש אחד אחרון והשתתקה. בעלת הדירה: "המכונה לא שלי. היא נשארה מהדיירים הקודמים." בחנות מציעים חדשה ב₪1,900, "או בשלושה תשלומים, בלי להרגיש".

- **לקנות חדשה, בתשלום אחד** — עולה ₪1,900
- **לקנות משומשת מלוח המודעות** — עולה ₪600
  - בהמשך: בלי אחריות. יכולה להחזיק שנים, ויכולה להחזיק חודשיים.
- **לקחת חדשה, בשלושה תשלומים** — עולה ₪665
  - בהמשך: שלושה תשלומים של ₪665, אחד עכשיו ואחד בכל חודש: ₪1,995 בסך הכול, לא ₪1,900. ועד שזה נגמר, כל חודש מתחיל עם חיוב.
- **לכבס אצל ההורים בינתיים** — בלוק זמן אחד
  - בהמשך: שקית כביסה באוטובוס פעם בשבוע. אמא תשמח לראות אותך, ותשאל שאלות.

*חודש אחרי, אם לקחת בתשלומים:*

**תשלום שני מתוך שלושה** (`c2_machine_rest`)

יום החיוב: התשלום השני על מכונת הכביסה, ₪665. נשאר אחריו עוד אחד כזה.

- **לשלם את התשלום** — עולה ₪665
- **למכור אותה, ולכסות את ההפרש** — עולה ₪380
  - בהמשך: מכונה משומשת נמכרת בפחות ממה שנשאר לשלם עליה. המכירה סוגרת את רוב היתרה, ₪380 יוצאים מהכיס, ושוב אין מכונה.

*ועוד חודש אחרי, אם שילמת:*

**תשלום אחרון** (`c2_machine_last`)

התשלום השלישי, והאחרון, על מכונת הכביסה: ₪665. בסך הכול ₪1,995, ₪95 יותר מהמחיר בתשלום אחד.

- **לשלם ולסגור** — עולה ₪665
- **לשלם, ולרשום כמה עלו התשלומים** — עולה ₪665
  - בהמשך: בפעם הבאה שמציעים "בלי להרגיש", המספר הזה יהיה בכיס.


**3. הצעה מהמתחרים: מה עושים עם הנייר**

**הצעה מהמתחרים** (`c3_counter_offer`)

חברה מתחרה פנתה אליך: אותו תפקיד, 15% יותר, בכתב ובתוקף לשבוע. רק שהם יושבים בעיר אחרת: שעה וחצי לכל כיוון, כל יום. לעבור לשם, זה כבר ברור לך, לא יקרה השנה. נשארה השאלה מה עושים עם הנייר. עדי עוד לא יודעת.

- **להראות את ההצעה לעדי** — בלי עלות מיידית
  - בהמשך: לפעמים זה מביא הצעה נגדית. לפעמים זה רק משנה את האופן שבו מסתכלים עליך.
- **לבקש שיחת שכר עם המספר, בלי הנייר** — בלוק זמן אחד
  - בהמשך: ערב של הכנה. מספר בלי מסמך הוא טענה: לפעמים היא מספיקה, ולפעמים השאלה הבאה היא מאיפה הוא.
- **לומר שכמעט חתמת שם** — בלי עלות מיידית
  - בהמשך: בלוף עובד עד שמבקשים לראות את הנייר. ובנייר כתוב גם איפה הם יושבים.
- **לשמור את ההצעה במגירה** — בלי עלות מיידית
  - בהמשך: שקט בעבודה. והמספר יחכה לשיחת השכר הבאה.

*חודש אחרי, אם הראית את ההצעה. בשלוש מכל חמש פעמים:*

**אחרי השיחה** (`c3_counter_answer`, גרסה `show_match`)

השיחה עם עדי, יום אחרי. "להשוות אני לא יכולה. מענק הישארות, ₪1,500, ותפקיד עם שם אחר בסידור: כן. ואני מעריכה שבאת אליי עם זה קודם."

- **להודות, ולחזור לעבודה** — מכניס ₪1,500
- **לבקש תאריך לשיחת השכר הבאה** — מכניס ₪1,500

*אם אמרת שכמעט חתמת. בשתיים מכל שלוש פעמים:*

**אחרי השיחה** (`c3_counter_answer`, גרסה `bluff_called`)

השיחה עם עדי, יום אחרי. "באמת? אפשר לראות?" בהצעה שבידך לא כתוב "כמעט חתמתי". כתוב בה איפה הם יושבים. עדי מחזירה לך את הדף בלי מילה.

- **להודות, ולחזור לעבודה** — בלי עלות מיידית
- **להודות שהגזמת, ולהראות אותה כמו שהיא** — בלי עלות מיידית
  - בהמשך: לא נעים. זו גם הדרך היחידה שבה ההצעה האמיתית עוד שווה משהו בחדר הזה.


**4. הבית מבקש עזרה, וחצי שנה אחרי (בית מבוסס)**

**טלפון בשעה לא רגילה** (`c3_family_needs_help`, גרסה `r`)

אמא מתקשרת בשעה לא רגילה. "העסק של המשפחה תקוע עם לקוח גדול שלא משלם כבר ארבעה חודשים. יש נכסים, אין מזומן, והבנק סגר לנו את המסגרת עד שהלקוח ישלם. אני לא רגילה לבקש. אני מבקשת ממך ₪5,000: לא למשכורות, לתשלום אחד לספק שלא יחכה."

- **לתת ₪5,000, בלי לבקש בחזרה** — עולה ₪5,000
- **להלוות ₪5,000, עם תאריך** — עולה ₪5,000
  - בהמשך: גם בתוך המשפחה, כסף שיש עליו תאריך שומר על שני הצדדים. ואין ודאות שהתאריך יעמוד.
- **לקחת יום, ולעבור איתם על כל הניירת** — 2 בלוקי זמן · אנרגיה −1
  - בהמשך: חשבונות, זכויות, מי חייב מה. אין הבטחה שיימצא משהו. לפעמים מוצאים הנחה שאף אחד לא ידע עליה.
- **לומר ביושר שכרגע אין לך איך** — בלי עלות מיידית
  - בהמשך: אף אחד לא יאשים אותך. גם זו תשובה שמשפחה צריכה לדעת לשמוע.

*כעבור 5–8 חודשים, אם הלווית. בשתיים מכל חמש פעמים:*

**חצי שנה אחרי הטלפון** (`c3_family_back`, גרסה `lent_half`)

חצי שנה אחרי הטלפון ההוא, הבית שוב סוגר את החודש בכוחות עצמו. אמא פורשת על השולחן דף, וחצי מהסכום. "את החצי השני אני מבקשת לדחות בשלושה חודשים. כתבתי תאריך."

- **לקבל את החצי, ולרשום את התאריך החדש** — מכניס ₪2,500
  - בהמשך: תאריך שני, בכתב. גם הוא כוונה, לא ערובה.
- **לקבל את החצי, ולוותר על השני** — מכניס ₪2,500
  - בהמשך: הכסף שנשאר לא יחזור. זו החלטה שלך, לא חובה.

*אם נתת בלי לבקש בחזרה:*

**חצי שנה אחרי הטלפון** (`c3_family_back`, גרסה `gave`)

חצי שנה אחרי הטלפון ההוא, הבית שוב סוגר את החודש בכוחות עצמו. אמא מושיטה לך מעטפה. "לא ביקשת בחזרה, אז זה לא החזר. זה חלק. את השאר נחזיר בדרך שלנו." בפנים ₪1,000.

- **לקחת את המעטפה, כי זה חשוב להם** — מכניס ₪1,000
- **לא לקחת: "זו לא הייתה הלוואה"** — בלי עלות מיידית
  - בהמשך: אמא תתווכח. בסוף המעטפה תחזור אליך בדרך אחרת, בסיר.


**5. הקרן של המתחרה, והטלפון שאחריה**

**ארבעה אחוזים בחודש** (`c3_rival_shortcut`, גרסה `here`)

הודעה מיובל: "יש לי משהו בשבילך. לא בטלפון." הוא מגיע לקפה ברכב חדש, ועם מצגת. "קרן פרטית שקונה דירות בחו"ל, משפצת ומוכרת. ארבעה אחוזים בחודש, מובטח בחוזה. אני שם עם כל מה שיש לי. מינימום כניסה: ₪5,000."

- **להיכנס עם ₪5,000** — עולה ₪5,000
  - בהמשך: "מובטח" היא מילה של מי שמוכר. כסף שנכנס למקום כזה יכול להיעלם כולו, ואין ממי לדרוש אותו בחזרה.
- **להיכנס עם סכום קטן, לנסות** — עולה ₪1,000
  - בהמשך: סכום קטן מפסידים בדיוק כמו סכום גדול. רק בקטן.
- **לבקש את החוזה, ולהראות לשחר** — בלוק זמן אחד
  - בהמשך: שחר לא תגיד לך מה לעשות. היא תשאל שאלות.
- **לומר ש־4% בחודש "מובטח" זה לא בשבילך** — בלי עלות מיידית

*כעבור 3–6 חודשים, אם נכנסת. ב־11 מכל 20 פעמים:*

**הקרן** (`c3_shortcut_result`, גרסה `frozen_big`)

הקרן של יובל. האתר של הקרן לא עולה כבר שבוע. בקבוצה של המשקיעים כולם שואלים את אותה שאלה, ואף אחד לא עונה. עורכת דין שמישהו שכר אומרת: "אולי בעוד שנים. אולי אף פעם."

- **לסגור את זה, ולרשום כמה זה עלה** — בלי עלות מיידית
- **לספר לשחר הכול, עם המספרים** — בלי עלות מיידית
  - בהמשך: שחר תקשיב עד הסוף. השאלה הראשונה תהיה מה היה חסר לך כדי לשאול קודם.

*ואחר כך, למי שהכסף שלו היה שם:*

**קול אחר** (`c3_rival_after`, גרסה `lost`)

יובל מתקשר, והקול אחר. הקרן קרסה, והרכב החדש נמכר. "שמתי שם הכול. גם כסף שלא היה שלי." "וגם את הכסף שלך הכנסתי לשם. את זה אני לא יודע איך לתקן."

- **לשבת יחד ערב אחד, בלי "אמרתי לך"** — בלוק זמן אחד
- **לעזור לעשות רשימה: למי, כמה, ומתי** — בלוק זמן אחד
  - בהמשך: רשימה לא מחזירה כסף. היא הופכת פחד למספרים.
- **לומר שקשה לך לשמוע את זה עכשיו** — בלי עלות מיידית

*אותו טלפון, למי שסירב (גם אם פעם, בפרק 2, הצטרף לקבוצת הסיגנלים):*

**קול אחר** (`c3_rival_after`, גרסה `out`)

יובל מתקשר, והקול אחר. הקרן קרסה, והרכב החדש נמכר. "שמתי שם הכול. גם כסף שלא היה שלי." "מכל מי שהצעתי לו, רק ממך שמעתי שאלות. הייתי צריך לשאול אותן בעצמי."

- **לשבת יחד ערב אחד, בלי "אמרתי לך"** — בלוק זמן אחד
- **לעזור לעשות רשימה: למי, כמה, ומתי** — בלוק זמן אחד
  - בהמשך: רשימה לא מחזירה כסף. היא הופכת פחד למספרים.
- **לומר שקשה לך לשמוע את זה עכשיו** — בלי עלות מיידית


**6. החלום והחודש: לכל חלום יש המחיר שלו**

*למי שחלם על בית משלו:*

**שניהם לא נכנסים באותו חודש** (`dream_tradeoff`, גרסה `home`)

שני דברים טובים, וחודש אחד. ספה אמיתית לחדר, יד שנייה במצב מצוין, ₪1,200. המוכרת מחזיקה אותה עד הערב. זה בדיוק מה שנשאר לך בצד החודש, לכיוון הדירה שתהיה שלך.

- **להשאיר את הכסף לדירה** — בלי עלות מיידית
  - בהמשך: הספה תימכר עד הערב. תהיה אחרת.
- **לקנות את הספה** — עולה ₪1,200 · אנרגיה +1
  - בהמשך: גם בית שעוד לא שלך הוא בית שגרים בו עכשיו.
- **קצת משניהם** — עולה ₪600 · אנרגיה +1
  - בהמשך: חצי לכאן, חצי לשם. לפעמים זה הכי טוב, ולפעמים זה לא זה ולא זה.

*למי שחלם שלהורים לא יחסר:*

**שניהם לא נכנסים באותו חודש** (`dream_tradeoff`, גרסה `parents`)

שני דברים טובים, וחודש אחד. סוף שבוע בצפון עם החבורה, ₪900, נופל על הימים שבהם ההורים עוברים דירה. איש שם לא יבקש ממך לבוא לסחוב ארגזים. אמרת פעם שהחלום שלך הוא שלא יחסר להם.

- **לבוא לסחוב ארגזים** — אנרגיה −1
  - בהמשך: יומיים של מדרגות. אף אחד לא ביקש, וכולם ישימו לב.
- **לנסוע לצפון עם החבורה** — עולה ₪900 · אנרגיה +2
  - בהמשך: הם יסתדרו גם בלעדיך. ככה הם אמרו.
- **קצת משניהם** — עולה ₪450 · אנרגיה +1
  - בהמשך: חצי לכאן, חצי לשם. לפעמים זה הכי טוב, ולפעמים זה לא זה ולא זה.

## 10. The independent review, finding by finding

Source: `audit/story-review-report.md` (head `99a1f73`). "Test" names the check in `tests/lifesim_story_ch23.test.mjs`
(section I unless another letter is given).

### Blocking

| # | Finding | Status | What was done |
|---|---|---|---|
| B1 | `c3_rival_after` says "your money" to someone who joined the signals group in chapter 2 and refused the fund | Fixed | every way into the fund sets the flag `was_in_fund` (never cleared); the lucky result sets `fund_lucky`; three variants — `lost`, `lucky`, `out` — keyed on those flags only. The signals group writes `joined_signals`, the fund `joined_fund`. Test: "I rival" (five scenarios through the engine) |
| B2 | `c3_family_back`: "went back to work" in a home where nobody lost a job | Fixed | one opening line for every home ("הבית שוב סוגר את החודש בכוחות עצמו"), new title. Test: "I family" (9 templates × 3 variants) |

### Important

| # | Finding | Status | What was done |
|---|---|---|---|
| 1 | `parentb_withdraws` after a single refusal | Fixed | needs `stepped_back` AND (`shrugged` OR `stepped_back` twice). Test: "I parent" |
| 2 | nine strings address a woman in the masculine | Fixed | all nine, and the plural forms that the new lint found beside them ("חזרתם", "שקבעתם", "שכתבתם", "שלא היו לכם"), "שותף אחר" and "מישהו שיחזיק את המשמרת". Automated: section B (role words, plural, second person behind a prefix, agreement of the characters) |
| 3 | a napkin that was never there | Fixed | the napkin only in the `home` variants; the parents dream has its own two variants. Test: "I dream: the napkin" |
| 4 | a signals fee that behaves like a deposit | Fixed | not the reviewer's "managed account": a ₪400 subscription fee that is gone, and ₪800 in the player's own trading account, which is what can be lost or left. "סיגנלים". Test: "I signals" |
| 5 | returning a used machine erases the debt | Fixed | sell it and pay the difference (₪380); no bill has a free choice. Test: A "no choice of a bill is free", "I machine" |
| 6 | the price and the shape of instalments | Fixed | machine 3 × ₪665 = ₪1,995 (+₪95, not +₪240), phone 4 × ₪800, one bill card a month, the total printed before the click. Test: "I machine", "I phone" |
| 7 | `c3_counter_offer` cannot be accepted | Fixed | the card says why moving is off the table and asks what to do with the paper: show it / quote the number / bluff / keep it; six answers keyed by the choice |
| 8 | `c3_broker_pressure`: a forced cancellation, a flat for ₪8,000 | Fixed | "איש מכירות של פרויקט חדש", a one-room flat in a small northern town, `cash>=20000`; the form is read and the player decides: cancel, or pay ₪1,400 for an appraiser (`c3_appraisal`) |
| 9 | `c2_pay_yourself`: the choice changes nothing | Fixed | ₪600 really leaves the account for half a year (one sum, not ₪300 a month — see §8 #4); the follow-up is keyed by the choice |
| 10 | `dream_tradeoff`: Eilat again, a label that gives the answer | Fixed | six different pairs, named choices, no energy price for staying home. The default is NOT "split" (see below) |
| 11 | Lisbon: ₪2,600 to earn ₪1,950 | Fixed | three months pay ₪4,200–6,000, paid at the end with two exchange-rate variants (`c3_lisbon_pay`); the flight costs ₪1,800 and buys the `terms` choice; the reporting line, as a general rule |
| 12 | ₪5,000 do not bridge a payroll | Fixed | "לא למשכורות, לתשלום אחד לספק שלא יחכה"; `cash>=5000` |
| 13 | a loan to the family always comes back whole | Fixed | `lent_half` (2 in 5) and `c3_family_rest`, on time or a month late. The parents never fail to repay (a decision, not an oversight) |
| 14 | the mentor became a business owner | Fixed | no clients, no business; the house committee's receipts; the notebook is of "the first year away from the parents' home". Test: "I mentor" |
| 15 | the friend whose money is always short pays for everyone; "your salaries" | Fixed | "איך זה יכוסה, לא שואלים"; the gap card needs `cashMonths>=3` and no longer says who earns more |
| 16 | five follow-ups ignore the choice | Fixed | all five. Test: "I guarantee", "I tax", "I team", "I trial", "I raise" |
| 17 | variants chosen by `lent:friend>=1` | Fixed | variants by `chose:`; loans under their own keys (§3). Test: "I follow-ups", "I guarantee: its repayment … leaves the other loan" |
| 18 | the overtime clause shown as final | Fixed | "סעיף כזה קובע נוהל, ולא תמיד את סוף הסיפור" |
| 19 | `c3_bulk_deal`: the half order beats the full one | Fixed | big +₪233 (6.5 %) worst −₪700 · half +₪110 (5.8 %) worst −₪100 · none +₪80 worst ₪0; the named risk is a variant (`squeeze_big`); `cash>=4500`. The reviewer's own numbers would have left the half order ahead in %. Test: "I stock" |
| 20 | no free time turns a card into a forced refusal | Partly | `c3_parent_pension.phone` and `c2_mentor_books.later` cost no block and are not refusals. `c2_shop_fridays` was left: its "no" writes no memory of any person. Test: "I time" |
| 21 | fractions in words; an employer who talks like HR | Fixed | "15% יותר", "20% הנחה"; no "תקן", no "תקציב סגור", no "תואר אחר על הדלת". Test: "I register" |
| 22 | a bigger overdraft with no price, and it is the default | Fixed | default "להתעלם מההודעה"; `bigger` → `c2_frame_fee` (₪75, a fee and not interest: the simulation already charges the interest) |
| 23 | contradictions with the game's numbers | Fixed | the flat price is set against the one-room flat of the market; `c3_first_team` is two newcomers to teach, true at any level; nobody is driven anywhere |
| 24 | long labels | Fixed | see the numbers under §7; test in section B |
| 25 | the supervision question is missing | Fixed | "ומי מפקח עליהם, ואיפה אפשר לבדוק את זה?" — no body is named |

### Cosmetic

| # | Status | | # | Status | |
|---|---|---|---|---|---|
| 1 | Fixed | "והשתתקה" | 13 | Fixed | the choice was replaced |
| 2 | Fixed | "שדילגת עליו" | 14 | Fixed | no plural at all |
| 3 | Fixed | "אין שום דרישה, רק" | 15 | Partly | 135 colons in 708 strings before, 146 in 869 after: reduced where a card was rewritten, not combed |
| 4 | Fixed | "את אותה שאלה" | 16 | Fixed | once; "זה קונה חודש" in the other two |
| 5 | Fixed | "פיט" | 17 | Fixed | "אולי" 29 → 15 |
| 6 | Fixed | the choice was rewritten | 18 | Fixed | the mentor's joke 5 → 2 |
| 7 | Fixed | "ממה שנראה לך" | 19 | Fixed | "שולף מהמגירה", "פורש על השולחן" |
| 8 | Fixed | "זה ידוע לך" | 20 | Fixed | "מפה חדשה על המסך" |
| 9 | Fixed | "לא מתחתן בלעדיך" | 21 | Fixed | "לקחת יום חופש, ולבלות אותו בחוץ" |
| 10 | Fixed | "תגיד / תגידי / אומרים לי ישר" | 22 | Fixed | "כל כך הרבה שורות" |
| 11 | Fixed | "ואחרי רגע:" | 23 | Fixed | the landlady, the technician, the pension adviser, the lawyer, the appraiser, the seller of the sofa |
| 12 | Fixed | the quote first, then the question | 24 | Not fixed | "ההורים" assumes two parents in one home: a design decision, as the review itself says |

Smaller remarks of the review: the unused amount `cake` was removed; `c2_mentor_intro` pays ₪900 (was ₪700); a declared
default that is not offered in a variant — left, see §8 #11; `c3_owner_tip` still pays once.

### Where the review was not followed

- **Signals group (important 4).** The review proposed a managed account, so that "came back / withdraw / stay in" would be
  true. The fee was made a fee instead — the more common pattern, and the one the brief asked for: it is gone, and the
  money at risk is the player's own.
- **`dream_tradeoff`, default "split" (important 10).** "Split" spends money. Every other card of the layer keeps the rule
  that an unanswered card spends nothing (test C), so the default is the choice that spends nothing.
- **Stock numbers (important 19).** With the proposed ₪2,400 / ₪1,750 the half order still returns more per ₪ than the
  full one. The numbers were chosen so that the bigger order wins on expectation, in ₪ and in %, and loses on the worst case.
- **`c3_first_team` (important 23).** Not gated by the career level (that would need a new condition): the card was
  rewritten so that it is true at any level.

