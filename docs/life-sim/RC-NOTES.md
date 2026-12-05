# מסלול חיים — release candidate notes (`work/life-rc`, 2026-12-03)

Branch `work/life-rc`, worktree `/home/claude/wt-life-rc`: `work/life-int` (`0d82a1f`) with `work/life-int2` (`fa0f421`) merged in
(merge commit `f8e29f7`), then the friend-f checks of the polished flat. Not pushed, no PR, not deployed. The `lifesim` flag is
still **off by default** (`js/flags.js` `DEFAULTS.lifesim: false`); pinned engine files untouched (`build-edge --check` exit 0).

- **Rules number:** 5 (`ECON.rules`, `js/lifesim/content/economy.js`). Lives started on rules 3 and 4 keep them; their golden
  lives (`tests/fixtures/lifesim/golden-rules3.json`, `-rules4.json`) are byte-identical to life-int's, and so is
  `golden-rules5.json` (life-int2 changed no simulation file, so nothing was regenerated).
- **Save schema:** 6 (`SCHEMA`, `js/lifesim/state.js`).

## How to open it locally

1. In the worktree: `python3 -m http.server 16600 --bind 127.0.0.1`.
2. The game: `http://127.0.0.1:16600/life.html?ff=lifesim` (or the lobby with `?ff=lifesim` and the card "מסלול חיים (ניסיוני)").
3. The QA page of the 3D places: `http://127.0.0.1:16600/life-qa.html?ff=lifesim&env=<id>&q=low|medium|high&who=…` —
   `env` = `home-room` (`bg=rich|middle|poor`, `who=f|m|none`), `flat-first` (`variant=moving-in|settled`,
   `who=friend|friend-f|none`), `work-cafe`, `meet-room` (`variant=meeting|with-rival`), `office-open`, `lisbon-street`;
   `&pose=sit` seats the other person, `&hero=m|f|n` the player's form. Without `env` the page opens `home-room`.

## What this candidate contains (plain words)

- **The board and the first year:** a new life from a family background (well-off, middle, struggling) and a form (m / f / no
  gender); a dice board with pay days, bills days, a shop, a college, a bank and a realty desk; the first six turns are planned
  so a new player sees the main squares; small choices on twelve one-line squares (pay or skip, two ways each).
- **Money that behaves like money:** a salary, rent, living costs, a ledger of every shekel ("חשבון" tab), bank loans with a
  monthly-payment limit, early repayment, a debt arrangement with a ceiling, investments, property with a mortgage and tenants,
  a business (the shop) with its monthly results.
- **Credit outside the bank:** when the bank's own limit refuses, a credit-card company (and, with a shop, a business loan with a
  personal guarantee; at a purchase, a second mortgage) offers the money at a higher rate. Every term, the total cost and the risk
  are on the screen before the button and again on the signing sheet. Two missed payments → the whole balance is called; a forced
  sale at 80 %.
- **The enforced arrangement:** past the write-off ceiling the balance is frozen and 30 % of the pay above ₪4,500 goes to it,
  no new credit, until 48 paid months or the balance is gone.
- **Status screen with obligations:** loans by kind and the instalments still to come; the coming pay and bills days.
- **Three chapters and the globe:** chapter goals (chapter 3's growth goal is 16 months of the household's own costs, at least
  the opening net worth, family money not counted); the globe tab shows the countries reached (Israel, Portugal) in 3D or as a list.
- **The story:** cards with people (family, a friend, a partner, a manager, a mentor, a colleague, a neighbour in Lisbon) whose
  memory of past answers changes later cards; follow-up cards name the earlier choice.
- **3D places (three.js r170, vendored, loaded only when a picture is shown):** the shop (street and interior), the family home
  room, the first rented flat (with the friend of either form: `friend-m`, `friend-f`), a café, an open office, a meeting room,
  a Lisbon street with the player ten years older. People walk, sit with their hands at rest on the table or thighs, talk and
  listen; extras (a café customer, a passer-by, a rival) are recoloured copies of a loaded body. Every action in the picture is
  also a button under it; "מצב קל", no WebGL 2, a lost context or a file that does not arrive all fall back to the plain card.
- **Phone layout:** tap on a marker = one action (the tap guard claims only that marker's own release); the person's name line
  wraps to two lines and never gets cut.

## Downloads (MiB = 2^20 bytes)

In the game, low tier (what a phone gets), measured by `lifesim_int_e2e`, `lifesim_int2_e2e` and `lifesim_scene3d_e2e` on this
branch — limit 2.5 MiB; all on tier low:

| place | MiB | bytes |
|---|---|---|
| shop (street + interior) | 2.38 | — (`download-scene3d.json` low `totalMB`) |
| home-room (390 / 1280) | 2.347 / 2.385 | 2,460,508 / 2,500,544 |
| flat-first, friend m | 2.365 | 2,479,408 |
| flat-first, friend f | 2.365 | 2,479,434 |
| café | 2.390 | 2,506,483 |
| office | 2.368 | 2,483,117 |
| meeting room | 2.426 | 2,544,159 |
| Lisbon m / f / n | 2.390 / 2.400 / 2.443 | 2,506,495 / 2,516,303 / 2,561,523 |

QA page (`lifesim_env_e2e` budget, `docs/life-sim/data/download-env.json`), worst dressing per place — low ≤ 2.5, medium ≤ 4.0:
home-room 2.47 / 3.91 · flat-first friend m 2.43 / 3.92 · flat-first friend f 2.45 / 3.95 · café 2.48 / 3.91 · meeting room
2.46 / 3.57 · office 2.43 / 3.82 · Lisbon 2.47 / 3.87 · shop (scene3d) 2.38 / 3.72. Nothing was over; no bytes had to be won back.
Tightest: the café on low (2.48 of 2.5 on the QA page) and the flat with friend-f on medium (3.95 of 4.0).

## Known gaps (not finished; do not present as finished)

Balance (03-ECONOMY §26.2, data/balance-log.md §10; 200 seeds per cell):
- **Greed's worst tenth** is not below caution's: greedy p10 below the cautious p10 on 1 of 4 middle tracks, inside ₪0–80K on none;
  greedy/cautious spread ≥ 1.4 on 1 of 4. A loss that lasts (the lender's debt following the player) is a design question.
- **A rich background completes chapter 3 too often:** 92.5–100 % on four careful tracks; ≤ 85 % holds in only 4 of 15
  human-like cells.
- **Random beats cautious in chapter 3** on four middle tracks (−4.5 … −17.5 points), because the growth goal is measured in the
  current month's own costs: the random style lives in a cheap shared room 35–47 % of its months, so a cheap month on the check
  day counts double. Cautious net worth is still ₪52–90K above random on four tracks.
- Forced sales inside 15–35 % on 2 of 4 middle tracks; greedy chapter 3 inside 25–60 % only partly (poor: 1 of 4).
- **Not built:** a standing order to savings (07-STORY §8 row 4b — needs a savings account in the state).
- Shop: the two identical 🤝 markers (S14) and no owned-shop visit (S15) — handed to the 3D side in PROGRESS, not done.

3D (04-VISUAL-3D §11.8 / §12, 04c §6, 04d §5):
- **No face animation** (no blinking, mouth, expression or gaze) and **no finger bones** (a hand is one flat piece).
- **Extras are recoloured doubles** of the place's own person (the customer has the manager's face, the rival the mentor's,
  the passer-by the neighbour's); a real second cast file does not fit the low / medium limits.
- **friend-f and manager-f are the same source model** (`char_young_woman.glb`, identical bytes) — the friend in the flat and
  the café's shift manager look the same person.
- Sitting down at a table passes through the chair edge for about half a second; elbows pass through meeting-chair arm rests.
- In the tour shots of the café, office and meeting room the person's name line is not visible before the talk starts (the tag
  test reads it after the talk starts); not investigated.
- Low tier is flat colour; two styles side by side on medium in the older rooms; frame times not recorded; `auto` quality not exercised.
- **No real-phone measurement:** every number above is from software rendering (SwiftShader) in headless Chrome; 04-VISUAL-3D §11.8
  lists what must be measured on a phone.

## Suites on this candidate

See the table below (filled from the final run; logs under `/home/claude/audit/rc-runs/`).

Final run on `622a01a` (this file's suite table was added after it; no code changed). Node logs `/home/claude/audit/rc-runs/final/node/`,
browser logs (one suite at a time, port 16600) `/home/claude/audit/rc-runs/final/browser/`. The browser run's rewrites of
`download-env.json` / `download-scene3d.json` were key reorders only (no byte value changed) and were restored.

| suite | exit | result |
|---|---|---|
| lifesim_balance | 0 | 37 passed, 0 failed |
| lifesim_board_story | 0 | 53 passed, 0 failed |
| lifesim_chapters | 0 | 79 passed, 0 failed |
| lifesim_clock | 0 | 83 passed, 0 failed |
| lifesim_core | 0 | 173 passed, 0 failed |
| lifesim_depth | 0 | 113 passed, 0 failed |
| lifesim_env | 0 | 1383 passed, 0 failed |
| lifesim_fixes | 0 | 176 passed, 0 failed |
| lifesim_flow | 0 | 69 passed, 0 failed |
| lifesim_golden | 0 | 30 passed, 0 failed |
| lifesim_int | 0 | 57 passed, 0 failed |
| lifesim_int2 | 0 | 70 passed, 0 failed |
| lifesim_invest | 0 | 49 passed, 0 failed |
| lifesim_property | 0 | 84 passed, 0 failed |
| lifesim_recovery | 0 | 90 passed, 0 failed |
| lifesim_review | 0 | 167 passed, 0 failed |
| lifesim_scene_nav | 0 | 68 passed, 0 failed |
| lifesim_shop | 0 | 73 passed, 0 failed |
| lifesim_story | 0 | 109 passed, 0 failed |
| lifesim_story_ch23 | 0 | 200 passed, 0 failed |
| lifesim_study | 0 | 58 passed, 0 failed |
| lifesim_time | 0 | 75 passed, 0 failed |
| lifesim_view3d | 0 | 277 passed, 0 failed |
| flags | 0 | 19 passed, 0 failed |
| preload | 0 | 221 passed, 0 failed |
| saves | 0 | 156 passed, 0 failed |
| account_local | 0 | 9 passed, 0 failed |
| contrast | 0 | 847 passed, 0 failed |
| fallback_reasons | 0 | fallback_reasons: 152/152 passed |
| guard_lint | 0 | guard_lint: 0 violation(s); allowlist: stability_e2e.py (T1: own 503 route for every *.sup |
| ui_e2e (browser) | 0 | 228 passed, 0 failed |
| int_e2e (browser) | 0 | 59 passed, 0 failed |
| int2_e2e (browser) | 0 | 115 passed, 0 failed |
| scene3d_e2e (browser) | 0 | 124 passed, 0 failed |
| env_e2e (browser) | 0 | 641 passed, 0 failed |
| 3d_e2e (browser) | 0 | 132 passed, 0 failed |
| globe_e2e (browser) | 0 | 102 passed, 0 failed |
