# 01 — GDD: "מסלול חיים", the life-economy mode

Phase ב of the brief; §2 and §11 follow **brief v2** (`06-BRIEF-V2-DELTA.md`). Status of every part is marked: **[core]** = implemented in `js/lifesim` and tested in this run ·
**[design]** = designed here, not built. Numbers are in `03-ECONOMY.md`; data shapes in `02-ARCHITECTURE.md`.

## 1. Pillars

1. **Cause and effect you can read back.** Every change of the balance is a ledger entry with a Hebrew memo. After a bad year
   the player can open the ledger and see what did it.
2. **Uncertain, not arbitrary.** The economy of a seed (prices, interest, unemployment, months of unplanned expenses) is fixed
   by the seed and is the same whatever the player does; what the player controls is exposure. A good decision can fail.
3. **Circumstances are not character.** The background decides money, housing, support and obligations. Personality, dream,
   education and base skills come from tables that do not look at the background (tested).
4. **Few meters, real choices.** Money, time, energy, and the people around you. Nothing is shown that does not change a decision.
5. **A reason to start again.** Three backgrounds × three templates × rolled attributes × six dreams × the seed.

## 2. Core loop — board → life scene → board (brief v2 §1; replaces "one turn is one month")

Three layers: the **board** (the local path, opportunities, events), **life scenes** (a 3D place entered from selected
squares, where the player talks, inspects and decides) and the **globe** (countries, assets, long-term progress —
**[design]**). The month economy of this document is unchanged underneath; what changed is how the player moves through time.

| Step | Brief v2 §1 | What the player sees | Engine (`js/lifesim/game.js` → `flow.js`) |
|---|---|---|---|
| 1 | the board, ready | date and age, cash, what the next turn costs in days, the next pay day / bills day, an open offer, the monthly plan | `boardView(st)` · state `board-ready` **[core]** |
| 2 | roll | two dice; the result is fixed the moment the roll is accepted | `dispatch({type:'roll'})` · `rolling` **[core]** |
| 3 | the character moves | pawn animation (can be skipped) | `moving` **[core]** |
| 4 | landing | **5 days pass** — whatever the dice showed — and anything that fell due is processed and listed | `land` → `clock.advance(CAL.turnDays)` **[core]** |
| 5a | a short square (level A) | one line and a short animation: an errand, money that comes back, the economy news, a meeting, an ordinary day | `board.applyShort` through the ledger **[core]** |
| 5b | a scene square (level B / C) | entry into the scene; the player asks, looks, checks, consults, bargains | `scene-loading` → `scene-active` / `dialogue` **[core logic]**, 3D **[design]** |
| 6 | the decision | a confirmation sheet: what it is, what it costs now, how many days it takes and what falls due meanwhile, what was not checked | `propose` → `confirm` **[core]** |
| 7 | results applied | through the engine only: ledger, clock, ownership | `applying` **[core]** |
| 8 | back to the board | the result line; a follow-up is on the calendar | `returning` → `board-ready` **[core]** |

**Dice decide circumstances, never success** (v2 §1): which square, and the small detail of a short square. What the player
knows, checks, prepares and chooses decides the result of a scene (`03-ECONOMY` §15 shows it in numbers).

**Steps are not days.** A turn is 5 days. The month arrives on its dates: **pay day on the 1st** (job market, pay slip,
support, the story of the month) and **bills day on the 10th** (housing, living, family, interest, loans, the unplanned
expense, month end). There is no "end month" button; the monthly choices (work, lifestyle, time blocks, a loan) are a
**standing plan** the player edits on the board and the calendar reads on those two days. Details: `06-BRIEF-V2-DELTA` §2.

**Square levels** (v2 §11): **A** short action, seconds, no scene · **B** decision scene, about ½–2 minutes · **C** significant
chapter, a few minutes, with save points. On the board today: five A types and one B scene (the shop). Not every square is a
task, and no scene makes the player walk only to press the same button: every action is also in the plain list
(`CONTRACT-scene.md` §3).

**The reference scene** — "הזדמנות עסקית — חנות ראשונה" (v2 §13) **[core logic]**: the owner; a look around; the sheet of income
and costs; seven questions; five checks (two free, three paid, 0–3 days each); the advisor; bargaining with the odds shown;
buy in cash or in instalments / check more / counter-offer / walk away; the purchase through the ledger; back to the board;
a follow-up three or four weeks later. The offer stands 25–45 days and can be left and revisited; whatever changes meanwhile
comes with its reason.

**Near goals.** At any time the board shows one near goal that takes 2–6 months: the cheapest missing chapter goal for
this player ("עוד ₪3,400 לכרית של חודשיים"), computed from `chapterStatus(st).missing`. The dream is the far goal.

**Order inside a month** (fixed, so results never depend on click order): pay day — economy → work events → income → the story
hook; bills day — borrowing → bills by priority (housing, living, family, interest, loans, unplanned) → early repayment →
clear unpaid bills and overdraft → month end (raise, rent re-pricing, limits, collapse check, goals). **[core]**,
`js/lifesim/sim/month.js`. Month mode (`tick()`: both halves at once) remains for the bots and the balance tables.

## 3. The first ten minutes

| Minute | Beat | Content |
|---|---|---|
| 0–1 | "מסלול חיים" card in the lobby → "להגריל חיים" or "לבחור רקע" | seed shown as a short code that can be shared |
| 1–3 | **Meet the character**: the 18th birthday, in the room at the family home (or the rented room). Three short panels: where you live, what the family gives and asks, who you are (traits, skills) | opening template text + rolled attributes |
| 3–4 | **The dream**: the rolled dream is offered; the player may keep it or choose another | 6 dreams |
| 4–6 | **First meaningful choice**: month 1 plan. Which job to apply for (2–4 are open to this person), lifestyle level, and one story card from the template (r2: the family firm's offer; p1: how much to send home this month; m2: sign the room lease for a year or month-to-month) | `openJobs`, template hooks |
| 6–8 | **First result**: months 1–3 played. First pay slip with gross → deductions → net explained once; first unplanned expense or first quiet month | ledger lines |
| 8–10 | **The central opportunity appears** (§6) and the near goal changes to its first step | opportunity stage 1 |

Measured target for phase ד: a new player reaches the first pay slip within 6 minutes on a phone (to be measured, not claimed).

## 4. Time, energy, attention **[core since schema 2 — `js/lifesim/time.js`, `tests/lifesim_time.test.mjs`]**

Built as designed below, with these decisions made while building (the numbers are in `ECON.time`):

- **Rest is automatic**: if at least one block is left free, the month gives +2, once. There is no "rest" button.
- **Extra shifts** (`plan.extra`, 0–2 blocks, full-time jobs only) were added: each pays a fifth of the monthly gross on the
  same pay slip and costs −2 energy. They are what makes overwork possible before study and business exist.
- **Part-time** exists for every job: 3 blocks, −1 energy, 60 % of the pay, experience at half speed (`choice.hours`).
- **Energy falls by 2 a month at most**, so burnout takes months. From 7 with two extra shifts: 5, 3 (warning), 1, 0.
- **The two effects, exactly**: at ≤ 3 an application has ¾ of its chance and a study month does not count; at 0 one activity is
  given up for the month (the player's `choice.drop`; default order extra shifts → side project → study → work, and a month of
  work given up is a month without pay). A player who eased the plan himself has made that choice and loses nothing more.
- Study and side project are costed but stay unavailable until their own tasks (T2-05, T2-06) add a track / a business.
- Every month's summary has an energy line with each cause (`time.timeSummary(state)`), and separate lines for a rejected plan,
  a given-up activity, low energy and how to recover.

Original design:

A month has **8 blocks of time**. Sleep and errands are outside them.

| Activity | Blocks | Energy per month | Notes |
|---|---|---|---|
| Full-time job (42–48 h / week) | 5 | −2 (−3 for 48 h) | the job's `hoursWeek` in `content/jobs.js` |
| Part-time job | 3 | −1 | lower pay, slower experience |
| Study track | 2–3 | −1 | evening course; needs the blocks free |
| Side project / business set-up | 1–3 | −1 per block above 1 | |
| People (family, friend, mentor) | 1 | +1 | also moves the relationship |
| Rest | 1 | +2 | |

- Energy is 0–10 and starts at 7. At 3 or less a warning line appears ("אתה שחוק: החודש קשה יותר להתקבל לעבודה ולהתרכז
  בלימודים"); at 0 one activity of the player's choice is dropped for the month. It rebuilds with rest and people. No medical
  language, no hidden penalties: the two effects above are the whole rule and are printed on the plan screen.
- Blocks make the brief's exploits impossible by construction: two full-time jobs need 10 blocks; study on top of a 48-hour job
  leaves nothing for rest.
- Delegation (a hired manager gives blocks back, costs pay and adds risk) arrives with the business in chapter 2.
- Only four numbers are ever on the status screen: cash, monthly flow, free blocks, energy. Relationships are shown as people,
  not as meters.

## 5. The age-18 opening **[core]**

Implemented in `js/lifesim/opening.js` with data in `js/lifesim/content/openings.js`.

- **Uniform start**: age 18, month 0, the same economy start. Age 18 is a design choice; the game does not claim it settles any
  legal question (military or national service, legal age for credit) — those are simply not modelled in schema 1.
- **Separately rolled, each from its own random stream** (`open.*`): background, template inside the background, cash, housing
  option and cost, family support, obligation, opening debt, education, three skills, work experience, a contact, dream, three
  traits. Because each stream is always consumed the same number of times, choosing a background by hand changes circumstances
  only — the same seed keeps its education, traits, dream and rolled contact (test B, 300 seeds).
- **Roll or choose**: normal play offers "להגריל" or a manual choice of background, template and dream; the state records what
  was chosen (`person.chosen`). A future competition mode uses one seed and one forced template for everyone.

| Background | Template | What it gives | What it asks |
|---|---|---|---|
| עשירה | `r1` קרן עם תנאים | ₪60–120K, home free, ₪2.5–3.5K a month | support is paid only in months you work (later: or study) |
| | `r2` העסק המשפחתי מחכה | ₪25–50K, home free, a guaranteed junior job in the family firm, family guarantee for loans | the job pays below market; refusing has a story cost (§8) |
| | `r3` עושר על הנייר | contacts, home, guarantee; only ₪8–20K | appearances: asking for help is hard |
| ביניים | `m1` בית יציב, כיס קטן | ₪6–15K, home for ₪600–1,000 a month, guarantee | little capital |
| | `m2` עצמאות מוקדמת | ₪10–22K, ₪500–1,000 a month for the first year | rent ₪2,200–2,900 from day one |
| | `m3` מענק וקטנוע | ₪15–28K | a scooter loan of ₪6–10K |
| ענייה | `p1` מפרנס שני בבית | 12–30 extra months of work experience, an employer who values you | ₪800–1,500 a month to the home; ₪0.5–3K cash |
| | `p2` לבד בעיר | a cheap room through the community, no obligations | no support at all; ₪1.5–5K cash |
| | `p3` חוב של המשפחה | a trade (practical skill ≥ 2) | a co-signed family loan of ₪8–15K, ₪500–900 a month to the home |

Hebrew text is written in the masculine form for now, like the rest of the game; a gender choice with templated text is task
`T7-06`.

## 6. Dream and the central opportunity of chapter 1

**Dreams [core: data]**: עצמאות כלכלית · לעזור להורים · בית ראשון · עסק משפחתי · חברה בינלאומית · איזון בין פרנסה לחיים.
A dream is a personal target with three milestones; it is never part of the 80 % chapter count, and it is reported separately
from objective achievements ("הישגים" vs "החלום שלי"). Wealth is never scored as worth: the end-of-chapter screen shows the
dream's milestones and the people, then the money.

**Central opportunity [design]** — one per game, chosen by the seed from those that fit the person, unfolding over 5–8 months:

| Id | Fits | Stages |
|---|---|---|
| `opp_stand` דוכן עם חבר | anyone with the friend contact, or `people ≥ 2` | preparation (a friend proposes a weekend food stand; needs ₪6–9K and 2 blocks) → partial information (he shows last year's numbers from a cousin's stand; one of three checks can be bought with time: count customers, read the licence terms, ask the mentor) → choice (in as a partner, lend him money, help with time only, decline) → result after 3 months (sales depend on the season already in the seed and on the check you made) → continuation (he remembers what you did; the stand can become the chapter-2 business) |
| `opp_course` קורס מקצועי | `practical ≥ 1` or `digital ≥ 1` | open day → the price and the evening schedule are known, the job market in a year is not → enrol now (loan or savings), wait for the subsidised round in 6 months, decline → certificate opens the `trade` or `office` ladder; no promised job |
| `opp_city` עבודה בעיר אחרת | anyone employed 3 months | an offer with higher pay → rent there is known only as a range until you visit (1 block) → move, negotiate remote days, stay → new costs, the family reacts, a new contact |

Each stage is an event of the format in §7, so the opportunity uses the same engine as everything else.

## 7. Events **[design]**

One format for every significant event (brief §13). Stored as data in `js/lifesim/content/events/*.js`:

```js
{
  id: 'friend_asks_loan',            // unique; never reused
  kind: 'story',                     // story | economy | opportunity-stage | follow-up
  when: {                            // all must hold
    minMonth: 4, maxMonth: 60,
    need: ['rel:friend>=2', 'flag:!friend_left', 'cash>=months:1'],   // tiny expression language, evaluated on state only
    notWithin: { self: 999, tag: ['money-ask', 6] },                  // never twice; no other "money-ask" within 6 months
  },
  weight: 3,                         // among the eligible events of the month
  cast: ['friend'],                  // must be present and not departed, otherwise the event is not eligible
  context: 'טקסט פתיחה…',
  choices: [
    { id: 'lend',    label: 'להלוות ₪2,000', now: { cash: -200000 }, later: 'אולי יחזיר, אולי לא', effects: [...], followUps: [{ id: 'friend_repays', after: [3, 6], chanceBp: 7000 }, { id: 'friend_avoids', after: [4, 7], else: true }] },
    { id: 'time',    label: 'לעזור לו לחפש עבודה (בלוק אחד)', now: { blocks: -1 }, effects: [...] },
    { id: 'check',   label: 'לשבת יחד על המספרים שלו', now: { blocks: -1 }, effects: [...] },
    { id: 'decline', label: 'לומר שאי אפשר כרגע', effects: [{ rel: ['friend', -1] }, { memory: ['friend', 'declined_loan'] }] },
  ],
  wait: 2,                           // months the card can stay unanswered before its default choice applies
  default: 'decline',
}
```

Rules of the engine:

- **Eligibility is checked against the state** — an event whose cast member left, or whose asset was sold, is never drawn; a
  follow-up names the choice that created it and is dropped if its condition no longer holds (tests in `02` §11).
- **Memory**: `state.story.seen[id] = month`, `state.story.pending = [{id, due, from, choice}]`,
  `state.people[pid].memory = [{m, tag}]`. Saved with the game.
- **Its own random stream** (`story`), drawn exactly once per month for "which card" and once for "does a follow-up happen",
  so story never shifts the economy.
- **Quiet periods**: at most one story card a month; after any card with a cost or a conflict, two months with no new
  negative card (follow-ups and good news are allowed); a base chance that leaves about 40 % of months with no card at all.
  The unplanned-expense system already works this way: three quiet months after each one **[core]**.
- **Tone budget**: of the first 12 + 6 events, no more than a third may be a loss or a conflict; there is no illness or death
  event in chapter 1.
- **No moral scoring**: declining to help costs closeness with that person, not "karma"; helping gives no promised return.

**First event list (12 + 6)** — ids and one line each, to be written in wave 2:
`first_payslip`, `friend_asks_loan`, `boss_extra_shift`, `sibling_school_trip`, `mentor_coffee`, `landlord_raise` (renters) /
`home_chores_deal` (at home), `phone_breaks` (uses the shock), `rival_brags`, `family_dinner_expectations`, `payday_temptation`,
`cousin_wedding`, `quiet_weekend` (good: rest); follow-ups: `friend_repays`, `friend_avoids`, `boss_remembers`,
`mentor_introduces`, `rival_stumbles`, `family_proud`.

## 8. Recurring characters **[design]**

Six, created at the opening from the template (names from a neutral list, none of a real person):

| Role | Wants | Limit | Will help with | Remembers |
|---|---|---|---|---|
| הורה (family) | to see you stable; in `r2`, in the firm; in `p1`, your help at home | money (poor), patience (rich) | a place to live, a guarantee, a talk | whether you kept sending money, whether you took the firm job |
| אח או אחות צעירים | attention, small things | none to give | — (they ask) | what you promised |
| חבר | a partner for his ideas | impulsive, short of money | effort, contacts, the stand | loans asked and repaid, who showed up |
| מעסיק | reliability | the business comes first | shifts, a reference, a raise | extra shifts taken or refused, how you left |
| מנטור (teacher / community / family lawyer, by the rolled contact) | to see you think | only an hour a month | one introduction, honest questions | whether you came back after advice |
| מתחרה (a peer on the same track) | to be ahead | — | nothing, sometimes information | who won the last comparison |

Each has `closeness` 0–5, `trust` 0–5, a `present` flag (a character can move away or cut contact, and the engine then never
casts them), and a memory list. A character develops: three scripted "turns" per chapter keyed to memory tags (the friend who
was helped twice starts a business with someone else if you keep declining; the parent in `r1` loosens the condition after a
year of steady work). They are never vending machines: every request has at least one non-money choice, and no character asks
for money more than once in six months (the `money-ask` tag above).

## 9. The advisor **[core: quota + 3 topics · design: UI, more topics]**

- **Quota**: 3 questions at the start; +1 at each milestone, once (`advisor.MILESTONES`, granted at the end of the month on
  rules 3): the first month with earned income, the first business, every year lived, the opening of the chapter. (The
  dream's second milestone will join when dreams have milestones.) Help about the interface and the rules is a separate "?"
  and costs nothing: `game.help(topic)` takes no state.
- **From the board**: `{type:'propose', kind:'consult', args:{topic}}` — `board` ("what now?"), `loan`, `job`, `cushion` — through
  the same confirm → apply path as every decision; inside the shop scene the question is about that shop.
- **Flow**: the player picks a topic → the sheet shows the exact wording of the question and "נשארו לך 2 שאלות מתוך 3" → an
  explicit button "לשאול (שאלה אחת)". Only then `request(id)` is called.
- **Semantics** (tested, section G):
  - `request(id)` records the pending question and consumes nothing.
  - `resolve(id, answer)` consumes exactly one, once. Calling it again, or pressing the button twice, returns the stored answer
    and consumes nothing — the request id is created when the sheet opens, not when the button is pressed.
  - `fail(id)` (error, timeout after 8 s, sheet closed before the answer) consumes nothing.
  - A second question while one is pending is refused (`busy`). The quota can never go below zero (`problems()` checks it).
  - The answer is saved in the game, so reopening an answered question after a reload is free.
- **Answer structure**: snapshot · upside · risk · what is missing · 2–3 options · assumptions and uncertainty.
- **What it may see**: the same `view(st)` the screens use, the ledger, the open offers. It has no access to `state.rng`, to
  future draws or to event conditions; it never performs a transaction — options are text, the player acts.
- **Rule-based** in schema 1. A language model is out of scope until the owner approves a service; if one is added later it
  only rewrites the wording of an answer whose numbers were computed by the rules, with a server-side key, a rate limit and a
  fixed prompt that treats game text as data.

## 10. Chapters, countries and the 80 % rule

Three different things (brief §10):

| Thing | What it is | Where |
|---|---|---|
| **Chapter** (פרק) | a stage of life with counted goals; opens the next one | `state.goals`, `content/chapters/*.js` |
| **Country** | a place on the globe with its own prices, currency rate and rules; you can hold assets in several | `state.countries[id]`, `content/countries/*.js` |
| **Owned asset** | a business, a property, an investment account — belongs to the player, sits in a country, has its own story | `state.assets[]` |

- **Rule [core]**: a chapter opens the next when `done ≥ ceil(80 % × counted)` and the player has no unpaid bills. Integer
  arithmetic: `goalsNeeded(n) = floor((n·8000 + 9999) / 10000)` — 5 → 4, 6 → 5, 11 → 9, 25 → 20 (tested for n = 1…40).
- **Rules 3**: a goal is either a milestone (`keep: 'once'` — `work`, `self`) or a state (`keep: 'held'` — `cushion`, `clean`,
  `grow`): a held goal that is lost stops counting until it is regained. The opening is recorded once
  (`goals.completedMonth`) and stays. (Rules ≤ 2: every goal is a milestone.) Details and the exact wording: `03` §16.2.
- The screen lists every counted goal with ✓ or what is missing in numbers; uncounted goals (dream, optional tracks) are
  listed separately and labelled "לא נספר".
- **Tracks**: goals are tagged career / business / assets / stability. From chapter 2 a chapter offers 8–10 goals across the
  four tracks and counts the best `k` of them, so a pure career player and a pure business player both pass.
- Opening a chapter never removes anything: countries and assets stay.
- **Chapter 1 today [core]**: 5 counted goals in four tracks — nine months of livelihood, from a job **or** a business of your
  own (career · business) · a cushion of two months (stability) · four months in a row in which earned income covers all
  spending (career · business) · nine clean months (stability) · the conservative net worth up by three months of spending
  since 18 (assets). Need 4. A life with a shop and no employer can open the chapter.
- **Plan for 20–25 chapters [design]**: difficulty grows by responsibility, not multiplication: 1 first year · 2 first
  business or certificate · 3 first property (tenants, vacancy) · 4 employees · 5 a second country (currency) · 6 partners …
  A chapter is marked "ready" only when it has content, a balance run and tests; until then it is not offered.

**Globe data model [design]** (details in `02` §3): the globe shows countries; a marker is an owned asset; clusters when more
than 3 markers fall within 40 px; a country card lists count and kinds of assets, income, expenses, debt, monthly flow,
estimated value, chapter goals that touch it, open opportunities, and the player's history there. An asset card adds its
story: bought when, financed how, partners, what happened (taken from ledger entries tagged with the asset id and from story
memory). A list view with the same cards is always one tap away and is the default without WebGL.

## 11. Screens and phone budget **[design]**

- Status screen: one row of four numbers (cash, monthly flow, free blocks, energy), the game date and age, what is due in
  the next two months, the near goal. Status bar height on a 390 × 844 phone ≤ 96 px (lesson of R4-10).
- Decision sheet, always in this order: what the action is · what you pay now · what you commit to later · what is known ·
  what is not certain · what the button does (the button's label names the action and the amount).
- States: loading, error, empty, offline (the mode is fully local, so offline only affects the lobby around it), "welcome
  back" after a reload in the middle of a month — the month was not committed, so the plan screen reopens as it was.
- Keyboard: every sheet opens with focus on its title, Escape closes without choosing, the primary action is never focused by
  default (lesson of R4-08). Numbers are wrapped in first-strong isolates (`fmt(..., {iso:true})`). Colour is never the only
  signal: gains and losses carry "+" and "−" and a word.
- Since brief v2 a scene is a place the player acts in, not a backdrop. What stays: the 3D layer holds no game state and
  decides nothing; every action of a scene is also a plain, labelled control (`sceneView().actions`); when a scene cannot
  load the same scene is played as a plain screen (`useLite`). No number is shown only inside the 3D picture.
- A reload in the middle of anything is safe: the roll that was drawn stays, an unconfirmed sheet is closed, a confirmed
  decision is completed once (`CONTRACT-scene.md` §5).

## 12. Collapse and recovery

- **Financial collapse [core]**: unpaid bills worth three ordinary months, or one loan missed three months in a row. The core
  marks the game `bankrupt` and stops.
- **Built in schema 2 (rules 2)** — `sim/credit.js startArrangement`, `tests/lifesim_recovery.test.mjs` section A: the life stays
  `active`. All debts become one debt with a 5 % fee, the rate frozen at that month's prime, a fixed payment over 24 months
  (interest is the only expense line); the overdraft is closed and no loan is given until it is paid and for 6 months after; a
  renter moves to a room of at most ₪1,500 (indexed); the lifestyle drops to frugal and "comfortable" is refused while it runs;
  a month that cannot pay adds its interest and makes the plan a month longer; a second collapse spreads the whole debt again;
  it can be paid early (`repay: {loanId: 'arrangement'}`); a chapter does not open while it runs. The warning before a collapse
  is `view(state).collapse`. The characters' reactions are task T7-05. A life started on rules 1 still ends on a collapse
  until the player accepts the new rules (`upgradeRules`).
- **Design it came from**: collapse is a chapter of the story, not a game-over screen: a debt arrangement (a fixed payment for
  24 months, no new credit), a move back to the family home or to a cheaper room, and the characters react. The life goes on.
  The warning comes early: the status screen shows "חשבונות שלא שולמו: חודש 1 מתוך 3".
- **Broken save**: the game opens a recovery screen with three choices — continue from the previous save (its month is shown),
  export the broken save as a file, start a new life. Nothing is deleted without the player choosing it **[core: storage]**.

## 13. Out of scope for chapter 1

Marriage and children, military or national service, pensions, real tax law, real market data, multiplayer, ranking,
purchases. Each is either a later chapter or needs an owner decision.

## 14. Chapters 2 and 3, and the globe **[built, schema 5]** (adds to §10)

- **22 chapters as data** (`content/chapters/index.js`): 1–3 built, 4–22 `planned` — a name, a country and the ONE new
  dependency each is about (a partner, employees, a second branch, a home, a customer abroad, …). A planned chapter has no
  goals, cannot be opened and is never shown as available or done; after chapter 3 the game says the next one is not built.
- **Country ≠ chapter ≠ asset.** 22 chapters play in 15 countries; an asset names its country; no goal asks to own a share
  of a country's assets.
- **Chapter 2 "אחריות"** (5 goals, 4 open the next): a step forward at work (level 2, the certificate, or a business of 12
  months) · six months of income that is not your own hours (a tenant who paid, a business that ran) · a reserve that grows
  with every property · 12 clean months · net worth + 6 months of outgo. New here: a tenant who remembers how he was
  treated, an agent who costs money and makes his own mistakes, a course that has to fit in the month.
- **Chapter 3 "מעבר לים"** (6 goals, 5 open the next): responsibility for others (level 3, or six profitable months of
  something run by someone else) · six months of rent from another country · six months with two sources of income · a
  bigger reserve · 12 clean months · net worth + 9 months. New here: Portugal, the euro, an asset that can only be run by
  an agent. **Design decision:** a salary alone reaches 4 of the 6 — from chapter 3 a second source of income is needed
  (a rented storage unit is enough); a flat abroad is one goal, not a condition.
- **The move to the next chapter** happens once, on the bills day the goals hold (no unpaid bill, no debt arrangement), is
  written in `state.world.opened`, and never removes a country, an asset, a certificate or an earlier opening.
- **The globe** (`ui/views/globe.js`): a 3D globe and a list that draw the same model (`globe/model.js`): per country — the
  number and kinds of assets, last month's income and expenses from the ledger, debts, cash flow, the conservative value,
  goals with what exactly counts and what is missing, opportunities, personal history; per asset — when, how financed,
  partners, what happened along the way. Everything is read from the state; nothing is written for the screen.
- **Board:** four of the six "יום רגיל" squares are now the college, the bank, the estate agent (level B desk scenes on the
  scene contract — `scenes/desk.js`, drawn by the existing decision sheet) and the talk at work (level A).

## 15. After the review of the globe wave **[built, schema 6, rules 4]** (adds to §10, §12, §14)

- **The chapter being played is what every screen shows.** The board's "לאן הולכים", the status screen, the summary (every
  chapter that was played), the journal (a line when a chapter is completed and when the next one opens), the advisor's
  answer and its milestones (one question for every chapter completed) all read `game.currentChapter(state)` /
  `game.playedChapters(state)` — the same object the globe shows.
- **Chapter 3 can be completed by depth in one track** (rules 4): seven goals, six needed. A career to its top, a shop
  that has run two profitable years, or two years of rent each reach `depth`; one strong source of income counts for
  `sources`. A flat abroad and a second source are the wide way to the same six. A life on rules 3 keeps six goals and five.
- **A collapse never forgives someone who owns things.** The fund is sold toward the debt, a mortgaged property goes to a
  quick sale and its mortgage is paid from it, and nothing is written off while what is owned could pay. The arrangement
  screen says so in words, and the collapse warning says it before it happens (`view(st).arrangement.assetRules /
  assetLines`, `view(st).collapseAssets`).
- **Study next to a full-time job is hard and possible.** The clerk and the plan screen say what it costs (`time.js
  studyLoad`); a worn-out month is a month off — unpaid, uncounted, announced — and the course resumes by itself.
- **The family home ends.** At 21 or 22 the life pays market rent; the status screen says when from the first month.
- **A desk is not a shop.** The college, the estate agent and the bank carry their own sheet header (`sceneView().sheet`).
