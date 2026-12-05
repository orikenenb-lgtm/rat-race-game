# 08 — Chapters 4–9: build-ready specs

Branch `work/life-plan` from `work/life-rc` at `622a01a`. **Docs only**: nothing under `js/`, `tests/`, `tools/` or `assets/`
was changed. This document turns the six one-line stubs of `content/chapters/index.js` (4 שותף אמיתי · 5 עובדים · 6 סניף שני ·
7 בית · 8 לקוח מעבר לים (gr) · 9 משפחה) into specs that separate teams can build in parallel. Every decision below is made;
where a number is a starting value for the balance team it says so. Plain-Hebrew summary for the owner:
`08-CHAPTERS-4-9-SUMMARY-HE.md`.

Read with: `01-GDD.md` (§7 events, §10 chapters, §12 collapse, §13 out of scope), `02-ARCHITECTURE.md` (§3 data, §6 ledger,
§7 saves, §12 clock / flow), `03-ECONOMY.md` §17–26, `CONTRACT-story.md`, `CONTRACT-scene.md`, `07-STORY-CH2-3.md` §7–§8,
`04b` / `04c` / `04d`, `ASSETS.md`, `RC-NOTES.md`.

## 0. Ground rules for every chapter of this document

These apply to chapters 4–9 alike; the per-chapter sections only add to them.

| # | Rule | Why / where it comes from |
|---|---|---|
| G1 | **Rules 6.** Everything in chapters 4–9 that can change an outcome exists only for a life with `rules >= 6` (`ECON.rules = 6`, `RULES[6] = {…RULES[5], v6: true}`, constants in `ECON.v6`). A life on rules ≤ 5 is byte-identical to today: its golden lives (`golden-rules3/4/5.json`) must not move by one byte. A rules-5 life that completes chapter 3 keeps seeing "הפרק הבא עוד לא נבנה" until the player accepts the new rules (`sim/legacy.js upgradeRules` → 6), exactly as rules 3 → 4 → 5 worked. | 02 §7 "Rules number", 03 §18–19 |
| G2 | **A chapter is built per rules number.** `content/chapters/index.js` gets `fromRules` on a chapter (`fromRules: 6` for 4–9). `chapterOf(n, rules)` / `lastBuilt(rules)` / `sim/chapters.js updateChapters` treat a chapter as `planned` for a life whose rules number is below `fromRules`. Without this, a rules-5 golden life that completes chapter 3 inside 144 months would open chapter 4 and its `world` would change. | `sim/chapters.js` line "if (next && next.status === 'built' …)" |
| G3 | **One schema bump for all six chapters: schema 7**, done once by the infrastructure team (§10.2) before any chapter team starts. It adds `state.contracts` and nothing else at the top level. Everything a chapter needs beyond it is an **optional field that exists only when used** (the schema-6 convention: `listing.forced`, `job.stableBp`, …) and that `problems()` checks when present. No chapter team bumps the schema. | 02 §15; avoids six competing migrations |
| G4 | **One `must` goal per chapter.** Each chapter has 6 counted goals (need `ceil(80 %)` = 5). Exactly one is the chapter's lesson and carries `must: true` (the precedent is chapter 1's `own` goal on rules 5): the chapter cannot be completed without it, and it has a route for **every** track, so a pure career, business or assets life can reach it its own way. The other five are reserve · clean · grow (all relative to the player's own numbers) · one second mechanic goal · `steady` (depth in one track inside this chapter). Infra adds `must` to `sim/chapters.js` (today only `sim/goals.js` knows it). Balance pass 2 adds, for every chapter 4–22, a second must outside the six (the capital test) and a window after which an uncompleted chapter closes as missed — 03-ECONOMY "The capital test and the chapter's window". | brief §20 ("כמה מסלולי התקדמות"), ch1 `own` |
| G5 | **Thresholds are relative.** "A month" in a goal is the household's own cost (`growUnit(st, g)` of `sim/chapters.js`: housing + living, never less than a frugal shared room). A growth goal is also at least a share (`baseBp6`) of the net worth the chapter opened with, and family money received during the chapter does not count (`ownOnly`). No goal names a shekel amount. | 03 §23 |
| G6 | **All money through the ledger, balanced, keyed once.** New keys start `m<month>:ctr:<contractId>:<k>:<line>` (the generic module, §10.3) or the chapter's own prefix listed in its section. A repeated key throws (02 §6). New accounts follow the existing families (`A:`, `L:`, `I:`, `X:`, `Q:`); each one is added to `content/ledger_kinds.js` with a Hebrew name, or the screen says "תנועה אחרת" and `lifesim_int` M2 fails. | 02 §6 |
| G7 | **No new random stream.** Every uncertain thing is a hash of the seed and a tag (`sim/invest.js draw(st, tag)`), fixed per life, per contract and per month. A reload cannot re-roll; the economy of a seed (macro, shocks) never depends on what the player chose. The streams `macro`, `job`, `shock`, `story`, `board` keep their fixed consumption. | 02 §5, 03 §17 |
| G8 | **Decisions go propose → confirm → apply** (`flow.js` board decisions or a scene of `CONTRACT-scene.md`), with a deterministic proposal id; `apply` runs once and a repeat returns the stored result. Every recurring effect is a **clock item** with a unique id that schedules its successor (the shop's pattern, `sim/business.js`), so a jump of several months meets every due date once, in order. | 02 §12, CONTRACT-scene §4–5 |
| G9 | **The story never writes simulation state.** What a card needs from these chapters (open a support obligation, a hire that a person asks for, an instalment plan) goes through new `ctx.*` helpers of story contract v1.3 (§10.4), which call the same functions the board decisions call. | CONTRACT-story §3, 07 §8 rows 1–5 |
| G10 | **Tone.** The rules of 07 §7 hold for every new card: no illness, death or accident (also not as the reason for an insurance policy); no origin named; no family described by its poverty; no choice labelled right or wrong; "a no to a person is remembered by that person and nothing else"; laws are "how it usually goes" and every rate, tax, severance or mortgage rule is labelled **הנחת סימולציה**. No screen recommends a financial product; the bank, agent and lawyer sheets show both sides in numbers and the player decides (the game gives no personal financial advice). | 07 §7, brief §17 |
| G11 | **Hebrew form.** A goal sentence is written impersonally or with second-person forms that are spelled the same for every form (שלך, ממך, בך) — it reaches the screen without `render()` today. A goal that truly needs a verb gets `{g:…}` tokens and infra makes `textOf` call `lang.render(text, {player: formOf(st)})` (one line in `sim/chapters.js`). New story people get both forms (`{g.<id>:…}`), a name from `NAMES`, and the `mirror`/seed rule of `people_later.js` so no trait hangs on a gender. | `lang.js`, 07 §7 "Form, automated" |
| G12 | **One other person per 3D place.** The low-tier limit is 2.5 MiB per place and a place with one person is already at 2.35–2.43 MiB (RC-NOTES). A second person is a recoloured double (as today) or is spoken of. Every 3D place has the plain card as its fallback; nothing is decided only in the picture. | RC-NOTES "Downloads", CONTRACT-scene §1 |

**Ages and where the player is.** Careful lives completed chapter 3 at months 33–45 (03 §17, rules 4; rules 5 similar or a
little later): chapter 4 opens at about 21–24, and a life that keeps a steady pace reaches chapter 9 at about 30–36. The
player model is `hero-<form>` (18) through chapter 4 and `hero-<form>-30` from chapter 5 on (it is already used on the Lisbon
street). No chapter here needs an older player model.

**The board.** The ring has six `errand` squares (positions 1, 6, 10, 14, 19, 23). On rules ≥ 6, from the chapter that
introduces it, one errand square becomes that chapter's place and stays so: ch4 → 1, ch5 → 6, ch6 → 10, ch7 → 14, ch8 → 19,
ch9 → 23. `content/board.js` gets `ringFor(st)` (infra); the three draws of `board` per roll are unchanged, only the square a
position names changes; the scheduled first six turns of a life (chapter 1) never meet a changed square.

---
