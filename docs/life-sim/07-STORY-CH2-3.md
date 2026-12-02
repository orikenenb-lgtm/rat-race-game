# 07 — The story of chapters 2 and 3

Branch `work/life-story`. Content is data: `js/lifesim/content/events/{ch2_base,ch2_followups,ch3_base,ch3_followups,dream,later}.js`
and `js/lifesim/content/people_later.js`. Tests: `tests/lifesim_story_ch23.test.mjs`. Nothing in `ui/**`, `view3d/**` or the
simulation's numbers was changed. Format of an event: `01-GDD.md` §7 and the header of `content/events/ch1_base.js`.

## 1. What exists

| | Count |
|---|---|
| Chapter 2 base events (the monthly pool) | 16 |
| Chapter 2 follow-ups | 22 |
| Chapter 3 base events | 16 |
| Chapter 3 follow-ups | 20 |
| Dream thread | 5 beats (4 in the pool + 1 follow-up), each of the 4 told per dream (6 variants) |
| New character developments ("turns") | 15 — three each for the parent, the other parent, the friend, the mentor, the rival |
| New person | 1 — the other parent (`parentb`) |

26 of the 32 base events (14 + 12) schedule at least one delayed follow-up, and one of the four dream cards does. In all: 79 cards, 229 choices, 100 variants.

## 2. How it is switched on

- **Rules number.** Everything here exists only for a life whose `state.rules >= LATER_RULES` (`content/people_later.js`,
  the value is **5**). The new events are a separate list (`LATER_EVENTS`); `EVENTS`, `ROLES` and `TURNS` are untouched. For a
  life on rules ≤ 4 the pool, the cast, the turns and therefore every draw are what they were: the golden fixtures of
  schemas 1–5 pass unchanged.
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
| mentor | `mentor` | the title still comes from the opening contact (teacher, family lawyer, business owner …); the cards use the mentor as someone who knows books and contracts |
| rival | `rival` | chapter 1 lets the rival move away (`rival_moves`). `c3_rival_shortcut` brings the rival back (`back`) and has a variant for it |
| shop owner | `{shop:owner}` | the owner of the shop scene; two cards (`c2_shop_fridays`: the shop was not bought · `c3_owner_visit`: it was bought and runs) |
| employer | `employer` | as in chapter 1: a card of an employer is withdrawn when that job ends |

Sub-accounts used in the ledger: `X:story:{social,leisure,home,study,shop,lent,travel,risk}` · `I:story:{extra,side,repaid,risk}`
(`travel` and `risk` are new names; the simulation accepts any `X:story:<sub>` / `I:story:<sub>`).

## 4. Event table

Legend: people in brackets are spoken about, not present. `−₪` / `+₪` is money through the ledger (a range = it depends on the
variant). `block` = a time block. `mem person:tag` = that person remembers it. `[x]` = only in variant x. `×n` after a
variant = its weight. `bill` = a debt falling due: no free choice; what cannot be paid becomes "חשבון שלא שולם".

### Chapter 2 — base events (16)

| id | ch | people | choices → effects (follow-ups in bold) |
|---|---|---|---|
| `c2_first_contract`<br>שלושה עמודים וחתימה<br><sub>neutral</sub> | 2 | employer, (mentor) | `sign` employer trust +1, flag contract_signed_fast, **→ c2_contract_clause** 4–7 mo<br>`home` 1 block, flag contract_read, **→ c2_contract_clause** 4–7 mo<br>`mentor` 1 block, mentor trust +1, mem mentor:asked_advice, flag contract_read, **→ c2_contract_clause** 4–7 mo |
| `c2_team_trial`<br>חודש ניסיון<br><sub>neutral</sub> | 2 | employer | `take` +₪600, 1 block, energy -1, employer trust +1, mem employer:took_shift, **→ c2_trial_result** 2–3 mo<br>`terms` +₪300, mem employer:negotiated, **→ c2_trial_result** 2–3 mo<br>`study` flag study_first, mem employer:declined_shift |
| `c2_first_bonus`<br>שורה חדשה בתלוש<br><sub>good</sub> | 2 | employer, (parent), (other parent) | `aside` +₪1,000, flag bonus_saved<br>`dinner` +₪1,000, −₪360, parent closeness +1, other parent closeness +1, mem parent:treated, mem other parent:treated<br>`split` +₪1,000, −₪500, energy +1, flag bonus_saved |
| `c2_raise_talk`<br>שנה באותו מקום<br><sub>neutral</sub> | 2 | employer | `prep` 1 block, mem employer:asked_goal, **→ c2_raise_answer** 1–2 mo<br>`ask` mem employer:asked_goal, **→ c2_raise_answer** 1–2 mo<br>`wait` flag waited_raise |
| `c2_flat_viewing`<br>קומה שלישית בלי מעלית<br><sub>neutral</sub> | 2 | friend | `go` 1 block, friend closeness +1, mem friend:showed_up, **→ c2_flat_numbers** 2–3 mo<br>`numbers` 1 block, friend trust +1, mem friend:checked, flag knows_flat_cost, **→ c2_flat_numbers** 2–3 mo<br>`no` mem friend:declined |
| `c2_washing_machine`<br>רעש אחד אחרון<br><sub>neutral</sub> | 2 | (parent) | `new` −₪1,900<br>`used` −₪600, **→ c2_machine_breaks** 2–4 mo (35%)<br>`payments` −₪500, flag owes_machine, **→ c2_machine_rest** 2–3 mo<br>`family` 1 block, parent closeness +1, mem parent:favour, flag laundry_home |
| `c2_guarantor`<br>רק חתימה<br><sub>neutral</sub> | 2 | friend | `sign` friend trust +1, friend closeness +1, flag guarantor, mem friend:guaranteed, **→ c2_guarantee_called** 4–8 mo (30%, else c2_guarantee_quiet)<br>`read` 1 block, friend trust +1, flag guarantor, flag guarantee_capped, mem friend:guaranteed, **→ c2_guarantee_called** 4–8 mo (30%, else c2_guarantee_quiet)<br>`other` 1 block, mem friend:helped_time<br>`no` mem friend:declined |
| `c2_home_share`<br>מי שגר בבית<br><sub>neutral · 3 variants: r m p</sub> | 2 | parent, (other parent) | `give` −₪400–600, parent closeness +1, mem parent:paid_share<br>`bill` 1 block, parent trust +1, mem parent:took_bill, **→ c2_bill_switched** 2–3 mo<br>`tight` mem parent:declined_share |
| `c2_parent_car`<br>הרכב לא עבר טסט<br><sub>neutral · 3 variants: r m p</sub> | 2 | other parent, (parent) | `lend` lend ₪1,400 → other parent, other parent trust +1, mem other parent:lent, **→ c2_parent_repays** 2–4 mo<br>`drive` 1 block, energy -1, other parent closeness +1, mem other parent:showed_up<br>`garage` 1 block, other parent trust +1, mem other parent:helped_time<br>`stay` mem other parent:stayed_out |
| `c2_mentor_books`<br>ארגז קבלות<br><sub>good</sub> | 2 | mentor | `come` +₪350, 1 block, mentor closeness +1, mem mentor:came, flag saw_books, **→ c2_mentor_intro** 3–5 mo (60%)<br>`trade` 1 block, mentor trust +1, mem mentor:came, flag saw_books, **→ c2_mentor_intro** 3–5 mo (70%)<br>`no` mem mentor:declined |
| `c2_pay_yourself`<br>נשאר, או במקרה לא נגמר<br><sub>neutral</sub> | 2 | other parent | `order` flag pays_self_first, other parent trust +1, **→ c2_half_year** 5–7 mo<br>`ask` 1 block, other parent closeness +1, mem other parent:asked_advice, **→ c2_half_year** 5–7 mo<br>`later` flag save_later, **→ c2_half_year** 5–7 mo |
| `c2_overdraft_call`<br>להגדיל בלחיצה<br><sub>hard</sub> | 2 | (mentor) | `map` 1 block, energy -1, flag mapped_spending, **→ c2_subscriptions** 1–2 mo<br>`mentor` 1 block, mentor trust +1, mem mentor:asked_advice, flag mapped_spending, **→ c2_subscriptions** 1–2 mo<br>`bigger` flag bigger_frame |
| `c2_trip_on_card`<br>ארבעה ימים באילת<br><sub>neutral</sub> | 2 | friend | `cash` −₪1,600, energy +2, friend closeness +1, mem friend:paid_on_time<br>`card` energy +2, friend closeness +1, flag owes_friend, mem friend:owed, **→ c2_trip_owed** 1–2 mo<br>`short` −₪650, energy +1, mem friend:came_short<br>`skip` mem friend:skipped |
| `c2_phone_payments`<br>מסך סדוק<br><sub>neutral</sub> | 2 | rival | `fix` −₪320, mem rival:ignored<br>`pay4` −₪800, mem rival:compared, flag owes_phone, **→ c2_phone_rest** 2–3 mo<br>`keep` flag cracked_phone, mem rival:ignored |
| `c2_rival_signals`<br>גרף ירוק<br><sub>neutral</sub> | 2 | rival, (friend) | `join` −₪1,200, mem rival:joined, **→ c2_signals_result** 2–4 mo<br>`proof` mem rival:asked_proof, **→ c2_rival_dodges** 1–2 mo<br>`no` mem rival:passed |
| `c2_shop_fridays`<br>מאחורי הדלפק<br><sub>good</sub> | 2 | — | `work` +₪520, 1 block, energy -1, flag knows_counter<br>`hour` 1 block, flag knows_counter<br>`no` flag passed_counter |

### Chapter 2 — follow-ups (22)

| id | ch | people | choices → effects (follow-ups in bold) |
|---|---|---|---|
| `c2_contract_clause`<br>הסעיף על השעות הנוספות<br><sub>neutral · 2 variants: read blind</sub> | 2 fu | employer | `talk` +₪380 [read], employer trust +1, mem employer:asked_goal, flag asks_in_writing<br>`note` flag asks_in_writing<br>`swallow` energy -1, mem employer:swallowed |
| `c2_trial_result`<br>סוף חודש הניסיון<br><sub>neutral · 2 variants: grant×3 thanks×2</sub> | 2 fu | employer | `again` +₪0–900 [grant], employer trust +1, mem employer:asked_goal<br>`ask` +₪0–900 [grant], employer closeness +1, mem employer:learning<br>`look` +₪0–900 [grant], flag looking_around |
| `c2_raise_answer`<br>התשובה על השכר<br><sub>neutral · 4 variants: py×3 pn×2 ay×2 an×3</sub> | 2 fu | employer | `thanks` +₪0–800 [py,ay], employer trust +1, flag raise_followup<br>`market` +₪0–800 [py,ay], 1 block, flag knows_worth |
| `c2_flat_numbers`<br>המספר שבמודעה<br><sub>good · 2 variants: numbers went</sub> | 2 fu | friend, (parent) | `keep` flag knows_flat_cost, friend trust +1<br>`help` 1 block, friend closeness +1, mem friend:helped_time<br>`friday` −₪60, friend closeness +1, parent closeness +1 |
| `c2_machine_breaks`<br>המכונה המשומשת<br><sub>hard</sub> | 2 fu | (parent) | `fix` −₪280<br>`self` 1 block, energy -1, flag fixed_self<br>`home` flag laundry_home, mem parent:favour |
| `c2_machine_rest`<br>יתרת התשלומים<br><sub>neutral · bill</sub> | 2 fu | — | `pay` −₪1,640, clear owes_machine<br>`split` −₪820, **→ c2_machine_last** 1–1 mo<br>`return` clear owes_machine, flag laundry_home |
| `c2_machine_last`<br>החצי השני<br><sub>neutral · bill</sub> | 2 fu | — | `pay` −₪900, clear owes_machine<br>`return` clear owes_machine, flag laundry_home |
| `c2_bill_switched`<br>חשבון על המקרר<br><sub>good</sub> | 2 fu | parent | `title` parent closeness +1, mem parent:home_deal<br>`teach` 1 block, parent trust +1, mem parent:home_deal |
| `c2_guarantee_called`<br>טלפון מבעל הדירה<br><sub>hard · 2 variants: capped open</sub> | 2 fu | friend, (mentor) | `pay` lend ₪1,800–3,600 → friend, mem friend:covered, **→ c2_guarantee_after** 1–3 mo<br>`find` 1 block, mem friend:talked, **→ c2_guarantee_after** 1–2 mo<br>`mentor` mentor trust +1, mem mentor:asked_advice, **→ c2_guarantee_after** 1–2 mo |
| `c2_guarantee_after`<br>מה שלא סופר<br><sub>neutral · 2 variants: covered open</sub> | 2 fu | friend | `plan` repaid 34%, flag loans_in_writing, friend trust +1, mem friend:reconciled, **→ c2_guarantee_paid** 2–4 mo<br>`forgive` write-off, friend closeness +1, mem friend:forgave<br>`good` friend trust +1, mem friend:reconciled<br>`release` clear guarantor, mem friend:asked_release<br>`hurt` friend trust -1, mem friend:hurt |
| `c2_guarantee_paid`<br>וי ליד כל שורה<br><sub>good</sub> | 2 fu | friend | `ok` repaid 100%, friend trust +1, mem friend:repaid<br>`release` repaid 100%, clear guarantor, mem friend:repaid |
| `c2_guarantee_quiet`<br>שקית מהמאפייה<br><sub>good</sub> | 2 fu | friend | `stay` friend trust +1, friend closeness +1<br>`release` clear guarantor, mem friend:asked_release |
| `c2_trip_owed`<br>החיוב ירד<br><sub>neutral</sub> | 2 fu | friend | `pay` −₪1,600, clear owes_friend, friend trust +1, mem friend:settled<br>`half` −₪800, mem friend:talked, **→ c2_trip_rest** 1–2 mo<br>`wait` friend trust -1, mem friend:late, **→ c2_trip_rest** 1–1 mo |
| `c2_trip_rest`<br>מה שנשאר מאילת<br><sub>neutral · 2 variants: half all</sub> | 2 fu | friend | `pay` −₪800–1,600, clear owes_friend, friend trust +1, mem friend:settled<br>`cant` friend trust -1, friend closeness -1, mem friend:unpaid |
| `c2_phone_rest`<br>שאר הטלפון<br><sub>neutral · bill</sub> | 2 fu | — | `pay` −₪2,400, clear owes_phone<br>`sell` −₪700, clear owes_phone, flag cracked_phone |
| `c2_signals_result`<br>חודשיים בקבוצה<br><sub>hard · pitch result · 3 variants: quiet×5 mixed×3 lucky×1</sub> | 2 fu | (friend), (rival) | `out` +₪0–1,500 [mixed,lucky], flag left_signals<br>`tell` +₪0–1,500 [mixed,lucky], flag left_signals, friend trust +1, mem friend:warned<br>`again` flag chasing, **→ c2_signals_again** 1–3 mo |
| `c2_signals_again`<br>הסיבוב השני<br><sub>hard</sub> | 2 fu | (mentor) | `close` clear chasing, flag left_signals<br>`tell` clear chasing, flag left_signals, mentor trust +1, mem mentor:came |
| `c2_rival_dodges`<br>שלושה חודשים מלאים<br><sub>neutral</sub> | 2 fu | rival | `leave` mem rival:passed<br>`door` mem rival:kept_door<br>`real` rival closeness +1, mem rival:asked_real |
| `c2_half_year`<br>חצי שנה אחרי<br><sub>neutral · 2 variants: has not</sub> | 2 fu | other parent | `tell` other parent trust +1, mem other parent:honest<br>`raise` flag raised_saving, mem other parent:honest<br>`start` flag pays_self_first, mem other parent:honest<br>`shrug` mem other parent:shrugged |
| `c2_subscriptions`<br>מה שירד בשקט<br><sub>good</sub> | 2 fu | — | `habit` +₪140, flag quarterly_check<br>`gym` +₪140, energy +1 |
| `c2_parent_repays`<br>מעטפה על השולחן<br><sub>good</sub> | 2 fu | other parent | `take` repaid 100%, other parent trust +1, mem other parent:repaid<br>`note` repaid 100%, other parent closeness +1, mem other parent:repaid, flag kept_note |
| `c2_mentor_intro`<br>נתתי את השם שלך<br><sub>good</sub> | 2 fu | mentor | `take` +₪700, 2 blocks, energy -1, mentor trust +1, mem mentor:took_intro<br>`meet` 1 block, mem mentor:took_intro<br>`pass` mem mentor:passed_intro |

### Chapter 3 — base events (16)

| id | ch | people | choices → effects (follow-ups in bold) |
|---|---|---|---|
| `c3_first_team`<br>שני אנשים<br><sub>neutral</sub> | 3 | employer, (mentor) | `course` −₪450, 1 block, flag lead_trained, **→ c3_team_crisis** 2–4 mo<br>`mentor` 1 block, mentor trust +1, mem mentor:asked_advice, flag lead_trained, **→ c3_team_crisis** 2–4 mo<br>`go` flag lead_raw, **→ c3_team_crisis** 2–4 mo |
| `c3_counter_offer`<br>הצעה מהמתחרים<br><sub>neutral</sub> | 3 | employer | `tell` mem employer:showed_offer, **→ c3_counter_answer** 1–1 mo<br>`learn` 1 block, flag knows_worth<br>`stay` flag stayed_loyal |
| `c3_bulk_deal`<br>סחורה לשלושה חודשים<br><sub>neutral</sub> | 3 | — | `big` −₪3,600, **→ c3_bulk_result** 3–4 mo<br>`half` −₪1,900, **→ c3_bulk_result** 3–4 mo<br>`no` flag kept_cash |
| `c3_owner_visit`<br>מי שעמד פה לפניך<br><sub>good</sub> | 3 | — | `listen` 1 block, flag owner_tip, **→ c3_owner_tip** 2–3 mo<br>`regret` flag owner_regret<br>`later` flag owner_later |
| `c3_broker_pressure`<br>נשארו שתיים<br><sub>neutral</sub> | 3 | (mentor) | `hold` −₪2,000, flag paid_hold, **→ c3_hold_result** 1–2 mo<br>`week` 1 block, flag asked_week, **→ c3_broker_week** 1–2 mo<br>`mentor` 1 block, mentor trust +1, mem mentor:asked_advice, flag asked_week, **→ c3_broker_week** 1–2 mo<br>`walk` flag walked_broker |
| `c3_lisbon_offer`<br>מכר מליסבון<br><sub>good</sub> | 3 | mentor | `fly` −₪2,600, 2 blocks, flag saw_lisbon, mem mentor:took_intro, **→ c3_lisbon_after** 2–3 mo<br>`calls` 1 block, flag lisbon_calls, mem mentor:took_intro, **→ c3_lisbon_after** 2–3 mo<br>`pass` mem mentor:passed_intro |
| `c3_friend_gap`<br>אולי פלאפל<br><sub>neutral</sub> | 3 | friend | `treat` −₪340, friend closeness +1, mem friend:paid_for, **→ c3_gap_later** 3–5 mo<br>`falafel` 1 block, friend closeness +1, mem friend:showed_up<br>`say` friend trust +1, mem friend:honest, **→ c3_gap_later** 3–5 mo |
| `c3_wedding_abroad`<br>חתונה בקפריסין<br><sub>good</sub> | 3 | friend | `go` −₪2,400, 2 blocks, energy +1, friend closeness +1, friend trust +1, mem friend:showed_up<br>`party` −₪500, mem friend:came_short<br>`honest` 1 block, friend trust +1, mem friend:helped_time |
| `c3_friend_business`<br>עגלת קפה<br><sub>neutral</sub> | 3 | friend | `lend` lend ₪3,000 → friend, friend trust +1, mem friend:lent, flag loans_in_writing, **→ c3_cart_year** 5–8 mo<br>`hands` 2 blocks, energy -1, friend closeness +1, mem friend:helped_time, **→ c3_cart_year** 5–8 mo<br>`numbers` 1 block, friend trust +1, mem friend:checked, **→ c3_cart_year** 5–8 mo<br>`no` mem friend:declined |
| `c3_reunion`<br>מפגש מחזור<br><sub>good</sub> | 3 | friend | `honest` friend trust +1, flag honest_reunion<br>`polish` flag polished<br>`leave` −₪120, friend closeness +1, energy +1 |
| `c3_worn_out`<br>יום שלם בלי<br><sub>neutral</sub> | 3 | friend | `day` −₪350, energy +2, flag took_day<br>`sea` 1 block, energy +2, friend closeness +1, mem friend:showed_up<br>`push` flag pushed_on, mem friend:skipped |
| `c3_family_needs_help`<br>טלפון בשעה לא רגילה<br><sub>hard · 3 variants: r m p</sub> | 3 | parent, (other parent) | `give` −₪2,500–5,000, parent closeness +1, parent trust +1, mem parent:helped_money, **→ c3_family_back** 5–8 mo<br>`lend` lend ₪2,500–5,000 → parent, mem parent:lent, **→ c3_family_back** 5–8 mo<br>`papers` 2 blocks, energy -1, parent trust +1, other parent closeness +1, mem parent:helped_time, **→ c3_family_papers** 1–2 mo<br>`cant` mem parent:declined_help |
| `c3_parent_pension`<br>מעטפה עבה<br><sub>good</sub> | 3 | other parent, (parent) | `come` 1 block, other parent closeness +1, other parent trust +1, mem other parent:showed_up, **→ c3_parent_thanks** 2–4 mo<br>`prep` 1 block, other parent trust +1, mem other parent:helped_time, **→ c3_parent_thanks** 2–4 mo<br>`no` mem other parent:declined |
| `c3_sister_payslip`<br>התלוש של אחותך<br><sub>good · 2 variants: plan other</sub> | 3 | parent | `sit` 1 block, parent closeness +1, mem parent:showed_up, flag taught_sister<br>`start` −₪200, parent closeness +1, mem parent:treated<br>`mistake` parent trust +1, mem parent:honest |
| `c3_tax_letter`<br>מעטפה מרשות המסים<br><sub>neutral</sub> | 3 | mentor | `check` 1 block, mentor trust +1, mem mentor:came, **→ c3_refund** 3–5 mo (55%, else c3_no_refund)<br>`firm` flag used_firm, **→ c3_refund** 3–5 mo (55%, else c3_no_refund)<br>`skip` flag skipped_refund |
| `c3_rival_shortcut`<br>ארבעה אחוזים בחודש<br><sub>neutral · 2 variants: back here</sub> | 3 | (rival), (mentor) | `big` −₪5,000, mem rival:joined, flag in_fund, **→ c3_shortcut_result** 3–6 mo<br>`small` −₪1,000, mem rival:joined, flag in_fund, **→ c3_shortcut_result** 3–6 mo<br>`papers` 1 block, mentor trust +1, mem mentor:asked_advice, mem rival:asked_proof, **→ c3_shortcut_papers** 1–2 mo<br>`no` mem rival:passed, **→ c3_rival_after** 5–8 mo (70%) |

### Chapter 3 — follow-ups (20)

| id | ch | people | choices → effects (follow-ups in bold) |
|---|---|---|---|
| `c3_team_crisis`<br>בקשה מהדלת האחורית<br><sub>neutral · 2 variants: trained raw</sub> | 3 fu | employer | `own` lend ₪800 → crew, flag lent_crew, **→ c3_crew_repays** 1–2 mo (75%, else c3_crew_quit)<br>`proper` employer trust +1, mem employer:by_the_book<br>`listen` 1 block, flag crew_trust |
| `c3_crew_repays`<br>עד השקל<br><sub>good</sub> | 3 fu | — | `ok` repaid 100%, flag crew_trust<br>`rule` repaid 100%, flag crew_rule |
| `c3_crew_quit`<br>הודעה קצרה<br><sub>hard</sub> | 3 fu | employer | `let` write-off, flag crew_rule<br>`tell` write-off, employer trust +1, mem employer:by_the_book |
| `c3_counter_answer`<br>אחרי לילה של מחשבה<br><sub>neutral · 3 variants: match×2 cold×2 talk×1</sub> | 3 fu | employer | `stay` +₪0–1,500 [match], employer trust +1 [match,talk], employer trust -1 [cold], flag stayed_after_offer<br>`date` +₪0–1,500 [match], employer trust +1 [match,talk], employer trust -1 [cold], mem employer:asked_goal, flag raise_followup |
| `c3_bulk_result`<br>מה שנשאר על המדף<br><sub>neutral · 4 variants: good_big×3 slow_big×2 good_half×3 slow_half×2</sub> | 3 fu | (mentor) | `log` +₪1,700–4,500, flag stock_log<br>`mentor` +₪1,700–4,500, 1 block, mentor trust +1, mem mentor:came, flag stock_log |
| `c3_owner_tip`<br>חצי שעה מוקדם יותר<br><sub>good · 2 variants: works×3 flat×2</sub> | 3 fu | — | `keep` +₪0–420 [works], flag early_fridays<br>`call` +₪0–420 [works], flag owner_friend |
| `c3_hold_result`<br>הטופס של דמי הרצינות<br><sub>neutral · 3 variants: refund×2 partial×1 kept×1</sub> | 3 fu | (friend) | `note` +₪0–2,000 [refund,partial], clear paid_hold, flag reads_first<br>`tell` +₪0–2,000 [refund,partial], clear paid_hold, flag reads_first, friend trust +1, mem friend:warned |
| `c3_broker_week`<br>שבוע אחרי<br><sub>good · 2 variants: still×3 sold×1</sub> | 3 fu | (friend) | `list` flag property_questions<br>`eyes` 1 block, friend closeness +1, flag property_questions<br>`pause` flag property_later |
| `c3_lisbon_after`<br>ההצעה מליסבון, בכתב<br><sub>neutral · 2 variants: saw calls</sub> | 3 fu | mentor | `take` +₪1,950, 2 blocks, energy -1, flag lisbon_work, mentor trust +1<br>`one` +₪600, 1 block, flag lisbon_work<br>`no` flag lisbon_passed |
| `c3_gap_later`<br>מי מזמין את מי<br><sub>good · 2 variants: paid said</sub> | 3 fu | friend | `ok` friend trust +1, mem friend:reconciled<br>`joke` friend closeness +1, mem friend:reconciled<br>`push` friend trust -1, mem friend:pushed |
| `c3_cart_year`<br>העגלה, חצי שנה אחרי<br><sub>neutral · 5 variants: works_lent×3 slow_lent×2 closed_lent×1 works_free×3 closed_free×1</sub> | 3 fu | friend | `take` repaid 100%/50%/33%, friend trust +1, mem friend:repaid, **→ c3_cart_rest** 5–7 mo (60%) [slow_lent,closed_lent]<br>`cup` repaid 100%/50%/33%, friend closeness +1, mem friend:repaid<br>`forgive` repaid 100%/50%/33%, write-off, friend closeness +1, mem friend:forgave<br>`coffee` friend closeness +1, mem friend:showed_up<br>`next` friend trust +1 |
| `c3_cart_rest`<br>לא שכחתי אף חודש<br><sub>good</sub> | 3 fu | friend | `ok` repaid 100%, friend trust +1, mem friend:repaid<br>`meal` repaid 100%, −₪180, friend closeness +1, mem friend:repaid |
| `c3_family_papers`<br>יום עם קלסר<br><sub>good · 3 variants: r m p</sub> | 3 fu | parent, (other parent) | `file` parent trust +1, other parent trust +1, mem other parent:helped_time, flag family_file<br>`again` 1 block, parent closeness +1, other parent closeness +1, mem other parent:showed_up, flag family_file |
| `c3_family_back`<br>חזרה לעבודה<br><sub>good · 2 variants: gave lent</sub> | 3 fu | parent, (other parent) | `take` +₪1,000, parent trust +1, mem parent:repaid<br>`refuse` parent closeness +1, mem parent:gave_freely<br>`repay` repaid 100%, parent trust +1, mem parent:repaid<br>`half` repaid 50%, write-off, parent closeness +1, mem parent:repaid, mem parent:gave_freely |
| `c3_parent_thanks`<br>קופה ששכחו<br><sub>good</sub> | 3 fu | other parent | `own` other parent trust +1, flag own_papers<br>`joke` other parent closeness +1 |
| `c3_refund`<br>החזר מס<br><sub>good · 2 variants: self firm</sub> | 3 fu | (mentor) | `aside` +₪900–1,200, flag refund_saved<br>`meal` +₪900–1,200, −₪220, mentor closeness +1 |
| `c3_no_refund`<br>תשובה מרשות המסים<br><sub>neutral</sub> | 3 fu | (mentor) | `file` flag tax_file<br>`thanks` mentor closeness +1 |
| `c3_shortcut_papers`<br>שלוש שאלות<br><sub>neutral</sub> | 3 fu | mentor, (rival) | `ask` mem rival:asked_proof, **→ c3_rival_after** 4–7 mo (70%)<br>`small` −₪1,000, mem rival:joined, mem mentor:ignored_advice, flag in_fund, **→ c3_shortcut_result** 3–6 mo<br>`no` mem rival:passed, mentor closeness +1, **→ c3_rival_after** 5–8 mo (70%) |
| `c3_shortcut_result`<br>הקרן<br><sub>hard · pitch result · 6 variants: frozen_big×11 part_big×6 lucky_big×3 frozen_small×11 part_small×6 lucky_small×3</sub> | 3 fu | (rival), (mentor) | `close` +₪0–5,400 [part_big,lucky_big,part_small,lucky_small], clear in_fund, **→ c3_rival_after** 2–4 mo<br>`mentor` +₪0–5,400 [part_big,lucky_big,part_small,lucky_small], clear in_fund, mentor trust +1, mem mentor:came, **→ c3_rival_after** 2–4 mo |
| `c3_rival_after`<br>קול אחר<br><sub>neutral · 2 variants: in out</sub> | 3 fu | rival | `there` 1 block, rival closeness +1, rival trust +1, mem rival:was_there, mem rival:stood_by<br>`list` 1 block, rival trust +1, mem rival:stood_by, flag rival_plan<br>`cold` rival closeness -1, mem rival:kept_distance |

### The dream thread (5)

| id | ch | people | choices → effects (follow-ups in bold) |
|---|---|---|---|
| `dream_price`<br>החלום, במספר<br><sub>neutral · 6 variants: independence parents home family_biz global balance</sub> | 2 | mentor | `compute` 1 block, mentor trust +1, mem mentor:came, flag dream_number, **→ dream_first_step** 6–9 mo<br>`own` flag dream_number, **→ dream_first_step** 6–9 mo<br>`feel` flag dream_vague |
| `dream_first_step`<br>המפית, אחרי חצי שנה<br><sub>neutral · 2 variants: ahead behind</sub> | fu | (mentor) | `steady` flag dream_steady<br>`resize` flag dream_resized<br>`tell` 1 block, mentor trust +1, mem mentor:came |
| `dream_tradeoff`<br>שניהם לא נכנסים באותו חודש<br><sub>neutral · 6 variants: independence parents home family_biz global balance</sub> | 2 | (parent) | `dream` energy -1 [!balance], energy +2 [balance], flag dream_chosen<br>`now` −₪1,500 [!balance], energy +2 [!balance], +₪900 [balance], energy -1 [balance], flag dream_waited<br>`split` −₪600 [!balance], +₪450 [balance], energy +1, flag dream_split |
| `dream_portugal`<br>מפה חדשה, חלום ישן<br><sub>neutral · 6 variants: independence parents home family_biz global balance</sub> | 3 | (parent) | `write` flag dream_abroad_clear<br>`talk` 1 block, parent closeness +1, mem parent:asked_advice, flag dream_abroad_clear<br>`go` flag dream_adapts |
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
| 4 | 3 | `c3_family_needs_help` → `c3_family_papers` (a day with a folder) or `c3_family_back` (the envelope; "הלוואה היא הלוואה. גם מהילדים") | gave / lent / time / declined | ₪2,500–5,000 or two blocks |
| 5 | 3 | turn `family_says_it` ("לא היינו צריכים לבקש פעמיים") — or turn `family_stops_telling` | helped and trust ≥ 4 — or `declined_share` AND `declined_help` | **warm** — or **cost** (trust −1, the news now comes late, from the sister) |

`c3_sister_payslip` calls chapter 1 back: if the player once went over the first payslip with the parent, the parent says so.

### The other parent (`parentb`)

| # | Chapter | Beat | Depends on | Kind |
|---|---|---|---|---|
| 1 | 2 | `c2_pay_yourself` — "זה לא נשאר. זה במקרה לא נגמר" | — | a question |
| 2 | 2 | `c2_half_year` — the same question six months later; the answer is read from the account (two months of cushion or not) | the real cash | neutral |
| 3 | 2 | `c2_parent_car` → `c2_parent_repays` — the loan comes back a day early, with a note | `lent` / `showed_up` / `helped_time` / `stayed_out` | a loan given |
| 4 | 2–3 | turn `parentb_first_loan` — the parent tells about a first loan, at 22 | `repaid` | **warm** |
| 5 | 3 | `c3_parent_pension` → `c3_parent_thanks`, turn `parentb_calls` — or turn `parentb_withdraws` | came along and trust ≥ 4 — or stayed out and shrugged | **warm** — or **cost** (trust −1) |

### The friend (`friend`)

| # | Chapter | Beat | Depends on | Kind |
|---|---|---|---|---|
| 1 | 1 | `friend_asks_loan` and its chain; turns `friend_leans`, `friend_drifts`, `friend_grows` (existing) | loans asked and repaid | both |
| 2 | 2 | `c2_trip_on_card` → `c2_trip_owed` → `c2_trip_rest` — the player owes the friend | `owed`, `settled`, `late`, `unpaid` | a favour owed |
| 3 | 2 | `c2_guarantor` → `c2_guarantee_called` (3 in 10) → `c2_guarantee_after` → `c2_guarantee_paid`, or `c2_guarantee_quiet` | signed / capped / refused | **cost** (up to ₪3,600 out for months) or **warm** (the bakery bag) |
| 4 | 2 | turn `friend_even` ("יצא שאנחנו פיטים") — or turn `friend_keeps_score` | settled and showed up — or `unpaid` | **warm** — or **cost** (three steps of trust in all; the friend no longer fronts money) |
| 5 | 3 | `c3_friend_gap` → `c3_gap_later`, `c3_wedding_abroad`, `c3_friend_business` → `c3_cart_year` → `c3_cart_rest`, turn `friend_witness` | who paid for whom, a loan to the cart | both |

### The mentor (`mentor`)

| # | Chapter | Beat | Depends on | Kind |
|---|---|---|---|---|
| 1 | 1 | `mentor_coffee` → `mentor_introduces`; turns `mentor_opens`, `mentor_waits`, `mentor_confides` (existing) | came back after advice | warm |
| 2 | 2 | `c2_first_contract` (read it together) → `c2_contract_clause`; `c2_mentor_books` → `c2_mentor_intro` | `asked_advice`, `came` | **warm** (an introduction, a paid evening job) |
| 3 | 2 | turn `mentor_notebook` — the cash-flow notebook of the mentor's first year | came three times | **warm** |
| 4 | 3 | `c3_lisbon_offer` → `c3_lisbon_after`; `c3_tax_letter` → `c3_refund` / `c3_no_refund`; `c3_shortcut_papers` (three questions) | `took_intro`, `asked_advice` | help with no promise |
| 5 | 3 | turn `mentor_asks_you` (the question goes the other way) — or turn `mentor_less_time` | trust ≥ 4 and asked twice — or went into the fund after the three questions / passed two introductions | **warm** — or **cost** (trust −1) |

### The rival (`rival`)

| # | Chapter | Beat | Depends on | Kind |
|---|---|---|---|---|
| 1 | 1 | `rival_brags` → `rival_stumbles`; turns `rival_softens`, `rival_ahead`, `rival_moves` (existing) | who laughed | both |
| 2 | 2 | `c2_phone_payments`; `c2_rival_signals` → `c2_signals_result` or `c2_rival_dodges` | joined / asked for proof / passed | **cost** (₪1,200, usually gone) |
| 3 | 2 | turn `rival_red_months` — the rival sends, unasked, three full months of the account, two of them red | asked how much of the rival's own money is there, or left the door open | **warm** (honesty) |
| 4 | 3 | `c3_rival_shortcut` → `c3_shortcut_result` | in with ₪5,000 / ₪1,000 / papers first / no | **cost** (expected return 28 %) |
| 5 | 3 | `c3_rival_after` (the call) → turn `rival_thanks` — or turn `rival_silence` | sat with the rival or helped make the list — or lost money and kept away | **warm** — or **cost** |

## 6. The dream thread

| # | Chapter | Beat | What it does |
|---|---|---|---|
| 1 | 2 | `dream_price` | the mentor asks for the dream as a number; each dream gets its own arithmetic (a flat: about a quarter of the price from the buyer; independence: a rule of thumb, said as one; helping parents: "how much is missing in an ordinary month?") |
| 2 | 2 | `dream_first_step` (6–9 months later) | reads the account: three months of cushion or not; the player keeps the pace, makes the step smaller, or tells the mentor |
| 3 | 2 | `dream_tradeoff` | two invitations for the same long weekend; one of them is the dream's |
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
  result card. Expected return: signals ₪267 of ₪1,200 (22 %; 89 % of lives lose); the fund ₪1,410 of ₪5,000 (28 %; 85 %
  lose; 55 % lose everything). The lucky variant says it was luck. Staying for another round returns nothing. Every way in
  has a way to check first and a "no" that costs nothing, not even closeness.
- "מובטח" is said once, by the seller, and answered in the same card. No card uses the word "תשואה". "ריבית" appears only
  as the price of a debt. One term: "כרית ביטחון". Never "זרע", never "צמודה לפריים".
- No choice is labelled right or wrong; a "no" to a person is remembered by that person and nothing else.
- Every string was rendered for the three player forms × three backgrounds × both forms of every character: no unresolved
  token, no "אתה" in the feminine form, no double form ("x/y") outside the neutral wording.

## 8. What needs a new mechanic and was left out

| # | What a card wanted | Why it is not there | What it would need |
|---|---|---|---|
| 1 | Actually moving out of the family home (`c2_flat_viewing`), a rent that goes up at renewal | the story may not write `household.housing` (CONTRACT-story §3) | a `ctx.housing` helper owned by the simulation |
| 2 | A promotion or a move to the competitor (`c2_team_trial`, `c3_first_team`, `c3_counter_offer`) | the story may not write `job` | `ctx.job` (level, pay); today these cards pay a one-time grant |
| 3 | Instalments as a real debt (washing machine, phone) | the story cannot open a loan | `ctx.loan.open`; today a bill card comes two or three months later, with the total printed on the first card |
| 4 | A standing order to savings (`c2_pay_yourself`) | no savings account the story can reach | a transfer effect; today a flag, and the follow-up reads the real account |
| 5 | A monthly support to the parents | an effect is one payment | a recurring obligation the simulation carries |
| 6 | Portugal cards about the player's OWN flat (the agent, a tenant, the rate on the day rent arrives) | no condition can see `state.world.props` | a condition such as `prop:pt` and a signal from the property simulation |
| 7 | A partner in life (relationships under money pressure) | GDD §13: out of scope; the cast has no such person | told with the friend (`c3_friend_gap`) and the family instead |
| 8 | A loan to a person as a receivable | contract v1: a loan is an expense now and income when it returns | unchanged, on purpose |

Open points for the UI owners (nothing was run in a browser on this branch): a **bill** card can show with every choice
disabled when the account is empty — the engine then pays it by the simulation's rule after the waiting month; and
`peopleView()` returns seven people for a later-rules life.

## 9. Six sample events, as the player reads them

Rendered by the engine for a player who chose the masculine form, in a life where the parent is "אבא", the friend is
מעיין, the mentor is עדי (a woman) and the rival is גל (a woman). Names and forms change with every life.


**1. רק חתימה** (`c2_guarantor`)

מעיין חותם על דירה, ובעל הדירה דורש ערב. "זו רק חתימה. אני משלם תמיד בזמן, אתה יודע. וההורים שלי כבר ערבים לאחי."

- **לחתום על הערבות**
  - מה לא ודאי: ערב משלם רק אם השוכר לא משלם. ואז הוא משלם את כל מה שכתוב.
- **לקרוא יחד את כתב הערבות, ולבקש שיוגבל בסכום ובזמן (בלוק זמן)** — עכשיו: בלוק זמן אחד
  - מה לא ודאי: בעל הדירה אולי יסכים לתקרה. הסיכון קטן, לא נעלם.
- **לא לחתום, ולעזור לו למצוא פתרון אחר: פיקדון גדול יותר, או ערב נוסף (בלוק זמן)** — עכשיו: בלוק זמן אחד
- **לומר שעל ערבות לא חותמים אצלך, לאף אחד**
  - מה לא ודאי: כלל ברור. מעיין יצטרך רגע לעכל אותו.

*כעבור 4–8 חודשים, בשלוש מכל עשר פעמים:*

**טלפון מבעל הדירה** (`c2_guarantee_called`, גרסה `open`)

טלפון מבעל הדירה של מעיין: שני חודשים לא שולמו. "החתימה שלך על הערבות. אני מעדיף לסגור את זה יפה." מעיין לא עונה לטלפון מאתמול. בכתב הערבות אין תקרה. הוא מבקש את שני החודשים: ₪3,600.

- **לשלם ₪3,600, ולדבר עם מעיין אחר כך** — עכשיו: −₪3,600
  - מה לא ודאי: הכסף יוצא היום. אם ומתי יחזור, תלוי במעיין.
- **קודם למצוא את מעיין, פנים אל פנים (בלוק זמן)** — עכשיו: בלוק זמן אחד
  - מה לא ודאי: בעל הדירה לא יחכה הרבה. אבל הוא יחכה שבוע.
- **לשאול את עדי מה ערב חייב ומה לא, לפני שמשלמים שקל**

**2. ארבעה ימים באילת** (`c2_trip_on_card`)

מעיין מצא דיל: ארבעה ימים באילת, כל החבורה. "אני שם את הכול על הכרטיס שלי, והכסף יחזור אליי כשיהיה לך. ₪1,600. לא חושבים על זה עכשיו."

- **לנסוע, ולהעביר את הכסף עוד היום (₪1,600)** — עכשיו: −₪1,600, אנרגיה +2
- **לנסוע על הכרטיס של מעיין, ולהחזיר אחר כך** — עכשיו: אנרגיה +2
  - מה לא ודאי: חוב לחבר לא נושא ריבית. הוא נושא משהו אחר.
- **להצטרף רק לסוף השבוע, בתקציב שנקבע מראש (₪650)** — עכשיו: −₪650, אנרגיה +1
- **לוותר הפעם, ולהזמין את כולם אליך כשיחזרו**

*כעבור חודש־חודשיים, אם נסעת על הכרטיס שלו:*

**החיוב ירד** (`c2_trip_owed`)

חזרתם שזופים. עברו שבועות, ומעיין לא הזכיר את הכסף אפילו פעם. השבוע ירד החיוב מהכרטיס שלו: ₪1,600.

- **להעביר את הכול עכשיו (₪1,600)** — עכשיו: −₪1,600
- **להעביר חצי עכשיו (₪800), ולומר בדיוק מתי מגיע השאר** — עכשיו: −₪800
- **לבקש עוד חודש, ולהגיד את זה לפני שנשאלת**
  - מה לא ודאי: הכסף חסר לו עכשיו, לא בחודש הבא.

**3. מי שגר בבית** (`c2_home_share`, גרסה `p`)

אבא תופס אותך במטבח, כשאין שם אף אחד אחר. "לאמא קיצצו שעות בעבודה. אנחנו מסתדרים, כמו תמיד, אבל החודש הזה יצא צפוף. אם יש לך ₪600, זה סוגר את החשבונות. ואם אין, נמצא דרך אחרת."

- **לתת ₪600** — עכשיו: −₪600
- **להציע לקחת על עצמך חשבון אחד של הבית, ולבדוק אם אפשר להוזיל אותו (בלוק זמן)** — עכשיו: בלוק זמן אחד
  - מה לא ודאי: שעתיים בטלפון מול נציג. לא בטוח שיורד שקל.
- **לומר בכנות שהחודש גם אצלך צפוף**
  - מה לא ודאי: אף אחד לא יכעס. זה יירשם בכל זאת.

*אותו קלף בבית מבוסס:*

אבא תופס אותך במטבח, כשאין שם אף אחד אחר. "כסף לא חסר פה, וזה בדיוק העניין. מי שגר בבית ומרוויח, משתתף: ₪400 החודש, סמלי. לא בשבילנו. כדי שלא תתרגל לחיים שמישהו אחר משלם."

**4. טלפון בשעה לא רגילה** (`c3_family_needs_help`, גרסה `m`)

אבא מתקשר בשעה לא רגילה. "מקום העבודה של אמא נסגר. דמי האבטלה מגיעים רק בחודש הבא, והמשכנתה לא מחכה. חסרים לנו ₪3,500 לחודש הזה. רציתי שזה יגיע אליך ממני, לא מאחותך."

- **לתת ₪3,500, בלי לבקש בחזרה** — עכשיו: −₪3,500
- **להלוות ₪3,500, עם תאריך** — עכשיו: −₪3,500
  - מה לא ודאי: גם בתוך המשפחה, כסף שיש עליו תאריך שומר על שני הצדדים. ואין ודאות שהתאריך יעמוד.
- **לקחת יום, ולעבור איתם על כל הניירת: חשבונות, זכויות, מי חייב מה (שני בלוקי זמן)** — עכשיו: 2 בלוקי זמן, אנרגיה -1
  - מה לא ודאי: אין הבטחה שיימצא משהו. לפעמים מוצאים הנחה שאף אחד לא ידע עליה.
- **לומר ביושר שכרגע אין לך איך**
  - מה לא ודאי: אף אחד לא יאשים אותך. גם זו תשובה שמשפחה צריכה לדעת לשמוע.

*כעבור 5–8 חודשים, אם נתת בלי לבקש בחזרה:*

**חזרה לעבודה** (`c3_family_back`, גרסה `gave`)

אמא חזרה לעבוד. אבא מושיט לך מעטפה. "לא ביקשת בחזרה, אז זה לא החזר. זה חלק. את השאר נחזיר בדרך שלנו." בפנים ₪1,000.

- **לקחת את המעטפה, כי זה חשוב להם** — עכשיו: +₪1,000
- **לא לקחת: "זו לא הייתה הלוואה"**
  - מה לא ודאי: אבא יתווכח. בסוף המעטפה תחזור אליך בדרך אחרת, בסיר.

**5. ארבעה אחוזים בחודש** (`c3_rival_shortcut`, גרסה `here`)

הודעה מגל: "יש לי משהו בשבילך. לא בטלפון." היא מגיעה לקפה ברכב חדש, ועם מצגת. "קרן פרטית שקונה דירות בחו"ל, משפצת ומוכרת. ארבעה אחוזים בחודש, מובטח בחוזה. אני שם עם כל מה שיש לי. מינימום כניסה: ₪5,000."

- **להיכנס עם ₪5,000** — עכשיו: −₪5,000
  - מה לא ודאי: "מובטח" היא מילה של מי שמוכר. כסף שנכנס למקום כזה יכול להיעלם כולו, ואין ממי לדרוש אותו בחזרה.
- **להיכנס עם סכום קטן, לראות איך זה עובד (₪1,000)** — עכשיו: −₪1,000
  - מה לא ודאי: סכום קטן מפסידים בדיוק כמו סכום גדול. רק בקטן.
- **לבקש את החוזה ואת הדוחות, ולהראות אותם לעדי (בלוק זמן)** — עכשיו: בלוק זמן אחד
  - מה לא ודאי: עדי לא תגיד לך מה לעשות. היא תשאל שאלות.
- **לומר שמה שמובטח בארבעה אחוזים בחודש, לא בשבילך**

*כעבור 3–6 חודשים, ב־11 מכל 20 פעמים:*

**הקרן** (`c3_shortcut_result`, גרסה `frozen_big`)

הקרן של גל. האתר של הקרן לא עולה כבר שבוע. בקבוצה של המשקיעים כולם שואלים אותה שאלה, ואף אחד לא עונה. עורך דין שמישהו שכר אומר: "אולי בעוד שנים. אולי אף פעם."

- **לסגור את הפרק הזה, ולרשום כמה הוא עלה**
- **לספר לעדי את כל הסיפור, עם המספרים**
  - מה לא ודאי: עדי תקשיב עד הסוף, ואז תשאל מה היה חסר לך כדי לשאול קודם.

*ב־3 מכל 20 פעמים:*

הקרן של גל. הספקת למשוך: ₪5,400. שבועיים אחר כך הקרן עצרה משיכות, ורוב מי שנשאר לא ראה את כספו. יצאת עם רווח קטן, ובמזל גדול.

**6. החלום, במספר** (`dream_price`, גרסה `home`)

עדי שואלת, כמו תמיד בלי הקדמות: "החלום שלך. לא במילים. במספר." בית ראשון, במספר: דירה קטנה באזור שלך עולה בסביבות מיליון וחצי, והבנק ירצה לראות לפחות רבע מזה ממך. עדי כותבת את הסכום על מפית, ומחלקת אותו במה שנשאר לך בחודש. יוצאות הרבה שנים.

- **לשבת עם עדי עוד שעה, ולפרק את המספר לצעד ראשון של שנה אחת (בלוק זמן)** — עכשיו: בלוק זמן אחד
  - מה לא ודאי: מספר גדול נהיה פחות מפחיד כשמחלקים אותו. הוא לא נהיה קטן יותר.
- **לקחת את המפית הביתה, ולעשות את החשבון לבד**
- **לומר שחלום לא חייב מספר, לפחות לא השנה**
  - מה לא ודאי: גם זו תשובה. חלום בלי מספר נשאר שלם, ונשאר רחוק.

*כעבור 6–9 חודשים, כשבחשבון יש פחות משלושה חודשי הוצאות:*

**המפית, אחרי חצי שנה** (`dream_first_step`, גרסה `behind`)

עברה יותר מחצי שנה מאז המפית עם המספר. השנה הזאת אכלה כמעט כל מה שנכנס, והמספר שעל המפית לא התקרב. ברור עכשיו לפחות לאן הכסף הלך, וזה יותר ממה שהיה ברור לפני שנה.

- **להמשיך באותו קצב**
- **להקטין את הצעד השנתי למשהו שבאמת אפשר לעמוד בו**
  - מה לא ודאי: צעד קטן שקורה שווה יותר מצעד גדול שכתוב על מפית.
- **לספר לעדי איפה זה עומד, בלי לייפות (בלוק זמן)** — עכשיו: בלוק זמן אחד

