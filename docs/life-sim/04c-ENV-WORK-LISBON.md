# 04c — the work and Lisbon environments: `work-cafe`, `meet-room`, `office-open`, `lisbon-street` (branch `work/life-env2`, 2026-12-02)

**Polish round of 2026-12-02: `04d-ENV-POLISH.md`** — seated arms, marker taps, phone frames, the café menu, the office seating, the meeting table, the Lisbon parasol and plates, extras, and the current list of what does not look good. §4–§5 below describe the state BEFORE that round.

Companion of `04b-ENV-ROOMS.md` (the rooms are the reference; everything said there about the camera, walking, seats, markers and
shadows holds here). Measured on **software rendering** only; no phone was measured. Nothing is wired into the game: no scene
logic, no story, no `game.js`, no `ui/views/scene.js`. The four places open on the QA page and are tested there.

## 1. Files

| File | What |
|---|---|
| `js/lifesim/view3d/env-cafe.js` | `work-cafe` — the first workplace: back counter (espresso machine, menu board), service counter (pastry display, till), two round tables, the back nook (lockers, stock shelf), the mop bucket; the shift manager |
| `js/lifesim/view3d/env-meet.js` | `meet-room` — table lengthwise with four chairs, whiteboard with a drawn chart, water cooler, plant, sideboard, window; the mentor |
| `js/lifesim/view3d/env-office.js` | `office-open` — two workstations facing each other across the room, partition, filing cabinet, binders, printer, AC, time clock by the door; a colleague |
| `js/lifesim/view3d/env-lisbon.js` | `lisbon-street` — a square: four house fronts, kiosk, café terrace (tiled table, chairs, parasol), planter, lemon tree, three lamps, tram stop, rails, the tram far up the side street, laundry line, suitcase; a local; the aged player |
| `js/lifesim/view3d/work-kit.js` | kit stand-ins of the work props (what low shows) and `decal(…)`: the things drawn on a canvas (menu, chart, clock, prints, notices) |
| `js/lifesim/view3d/street-env.js` | `lisbonShell` (pavement pattern, rails, house bodies, side street, haze) and the kit stand-ins of the street props |
| `js/lifesim/view3d/env-views-more.js` | the four scene views for the QA page and the tests, and the table `ENV2` (module, who, player model); imports nothing |
| `assets/lifesim/work/` (21), `assets/lifesim/lisbon/` (10), `assets/lifesim/cast/` (+35) | `ASSETS.md` §5 |

Existing files touched, each at a marked point (`[life-env2]`): `stage-room.js` (takes an environment as `opts.def`; `LIGHT.shadow` / `name` / `fog*`; the plan view's height),
`room-env.js` (`NAV.walk`, `footAt`, `DEF.SHELL`, `dress.decals`, a per-copy `tint` of a prop, decal texts in `dressed()`), `character.js` (seven `CAST` entries),
`qa-env.js` (the four ids, their views, `import(E2.mod)` next to the stage), `tests/lifesim_env.test.mjs`, `tests/lifesim_env_e2e.py`, `ASSETS.md` §5.

## 2. Hook-up after the merge (not done here)

A room never downloads these modules: the caller fetches the environment's module next to the stage and hands its `DEF` over.

```js
const ENV_MODS = { 'work-cafe': 'env-cafe.js', 'meet-room': 'env-meet.js', 'office-open': 'env-office.js', 'lisbon-street': 'env-lisbon.js' };
Promise.all([import('../../view3d/stage-room.js'), import('../../view3d/' + ENV_MODS[env])]).then(([m, e]) => m.createStage(host, { env, def: e.DEF, cast: view.cast[0], hero, quality, … }));
```

`hero` on the Lisbon street is `hero-<form>-30`. `place.variant === 'with-rival'` dresses the meeting room with the rival. `points[].anchor` ∈ café: `till`, `espresso`, `clear`, `break` (seat), `locker`, `manager`, `door` · meeting: `mentor`, `chair` (seat),
`papers`, `whiteboard`, `cooler`, `window`, `door` · office: `desk` (seat), `colleague`, `printer`, `files`, `binders`, `clock`, `door` · Lisbon: `local`, `table` (seat), `kiosk`,
`tramstop`, `lemon`, `suitcase`, `door` (the house door — the way out). `cast[0].pose === 'sit'` seats the other person opposite the player's seat.

## 3. What was done about the weaknesses of the first two rooms

- **Phone crop**: every place is composed inside the width a portrait picture shows at the middle of the room; `tests/lifesim_env_e2e.py` (`load`) asserts at 360×640 and 390×844
  that the middle of every main piece is in the picture and above the caption line.
- **Foreground**: nothing but floor in the last metre before the camera (the café's tables at z −1.3, the meeting table's end at −1.1).
- **Walls**: every wall carries something — clocks, framed prints, notices, the menu, the chart, shelves, the transom window over the lockers.
- **One style per tier**: medium takes a whole visual group (café: the service line and the tables; meeting: everything but the plant; office: the white-and-grey set;
  street: fronts, kiosk, table, lamps); what stays kit on medium stands apart from it (the back nook, the binders, the plants, the tram stop).
- **Hebrew**: the menu, the chart title and the door plates are drawn at 512 px on boards 0.5–1.4 m wide.
- **Seats**: every seated pair faces each other and is seen from the side (`upright` seat as in the rooms).

## 4. Measured: downloads (uncompressed; `data/download-env.json`, full run on `de59659`; MiB = 2^20 bytes, the `totalMB` keys too)

| Environment | low | medium | high | props (medium / high) | draw calls · triangles a frame (low / medium / high) |
|---|---|---|---|---|---|
| `work-cafe` | 2.46 MiB (27 files) | 3.89 MiB (32) | 5.26 MiB (36) | 5 / 9 | 18 · 20,378 / 38 · 112,768 / 46 · 186,400 |
| `meet-room` | 2.44 MiB (27) | 3.56 MiB (31) | 4.29 MiB (32) | 4 / 5 | 16 · 18,642 / 34 · 99,956 / 36 · 140,420 |
| `office-open` | 2.42 MiB (27) | 3.80 MiB (33) | 4.88 MiB (36) | 6 / 9 | 15 · 19,178 / 35 · 123,396 / 41 · 178,408 |
| `lisbon-street` | 2.45 MiB (28) | 3.98 MiB (32) | 6.62 MiB (41) | 4 / 13 | 12 · 25,328 / 33 · 155,256 / 52 · 277,568 |

Limits asserted: low ≤ 2.5 MiB, medium ≤ 4 MiB. Headroom is thin: the street's medium tier is 23 KB under its limit, the café's low tier 44 KB.

## 5. What does not look good yet (looked at in `/home/claude/audit/shots/life-env2/`)

- **Seated conversation in the office**: the two sit 3.3 m apart at their own desks; the frame that holds both is wide and, on a phone, shows a band of the cut wall and
  the ground outside under the room — `sit_talk_office-open_390.png`. Hands hang beside the body in every seated shot (no hands on the table) — `sit_talk_meet-room_1280.png`.
- **Office**: the printer stands in the front-left corner and is cut by the edge on a phone — `office-open_workday_medium_390.png`; the colleague stands in front of the binders;
  the orange plate of the time clock is the loudest thing in the room.
- **Café**: the menu board is a floor easel standing on the back counter; its drawn menu floats about 13 cm in front of the generated board (the file's panel leans) —
  `work-cafe_shift_high_1280.png`; rows of the menu are small on a phone; the espresso machine is small in the picture; no ceiling lamps; the cash register's front was not checked.
- **Meeting room**: the plant and the sideboard on the east wall are cut by the edge on a phone — `meet-room_meeting_medium_390.png`; the table is the file at 75 % length and width
  with full height (non-uniform); kit chairs on low are boxes.
- **Lisbon**: the house fronts are cut above the first floor and no sky shows; the kiosk is cut by the left edge until the player walks west —
  `lisbon-street_evening_high_1280.png`; the parasol's texture is blotchy (saturation taken down); the laundry hangs in front of the tram from the usual viewpoint; the tram stands
  still; the balcony railing (third house) and the fourth house are seen only after walking east; the side-street walls are plain; kit chairs, lemon tree and parasol on medium
  next to painted fronts — `lisbon-street_evening_medium_1280.png`; the two Hebrew plates (קיוסק, תחנת החשמלית) float in front of the generated kiosk and shelter and were not checked from close.
- **Low tier everywhere** is a simpler place (box furniture, kit people-sized pieces), as in the rooms.
- Markers crowd the top of the picture where several anchors are on the back wall (office: door, clock, files, binders).

## 6. Not done

- No scene logic, economy or story wiring; the views are fixtures.
- One other person per place: the rival in the meeting room and a seated customer in the café are not built (`char_rival` is not shipped).
- The tram does not move; no doors open; nothing is picked up.
- One dressing per place (no before / after).
- Frame times were not recorded; `auto` quality was not exercised (this machine starts at low).

## 7. Hooked up to the game (branch `work/life-int2`, on top of `work/life-int`)

Wired to STORY CARDS exactly as the two rooms (04b §8): the plain card is the source of truth; the picture has two points —
the person ("לענות ל…": the focus goes to the card's choices) and the door ("לסגור את התמונה") — each also a button of the
card; the choices are only in the list; nothing is decided, charged or timed in 3D.

| File | What |
|---|---|
| `js/lifesim/content/story_places_work.js` | which card happens where, for whom, under which condition (data) |
| `js/lifesim/story_place_work.js` | `workPlace(state, card)` → a scene view or null (pure); called first by `storyPlace` (`story_place.js`, two marked lines) |
| `js/lifesim/ui/views/story3d.js` `[life-int2]` | fetches the place's environment module next to `stage-room.js` and passes `def`; `hero-<form>-30` on the Lisbon street; after a tap on a marker beside the player the focus is given back to the choice |
| `env-office.js`, `env-lisbon.js` `[life-int2]` | the name line takes `cast.role` when a view gives one (the manager in the office, the agent in Lisbon) |

| Place | Cards | Who is shown | Only when |
|---|---|---|---|
| `work-cafe` | `c2_first_contract`, `c2_team_trial`, `c2_trial_result`, `c2_raise_talk` | the employer as the shift manager (`manager-f`) | the life works now in the shift job (`service`), the employer's form is feminine |
| `office-open` | `c2_first_contract`, `c3_first_team`, `c3_counter_answer` (the employer, "המנהל"), `c3_team_crisis` (the newcomer, "העובד החדש") | `colleague-m` | the life works now in the office job (`office`); for the employer's cards, the employer's form is masculine |
| `meet-room` | `dream_price`, `c3_lisbon_offer`, `c3_shortcut_papers` | the mentor (`mentor-m`) | the mentor's form is masculine |
| `lisbon-street` | `c3_lisbon_after`, variant `saw` | the agent who showed the flats (`local-m`), the player ten years older | the life flew to Lisbon (`flag:saw_lisbon`) |

All of them: rules ≥ 5 (`LATER_RULES`) only. Not wired, on purpose: `c2_mentor_books` and `c2_mentor_intro` (phone calls),
`c3_tax_letter` (a letter), `c3_lisbon_pay` (a transfer), `dream_portugal` (a map on a screen), the employer's cards of the
trade and family jobs (no such place). **The `with-rival` dressing is not used**: no card has the rival present together
with the mentor (`c3_rival_shortcut` is the rival alone at a café, `c3_shortcut_papers` the mentor alone), and the rival
exists only as a recoloured second body of the mentor's model (04d §5), so it cannot be shown without the mentor.

Downloads in the game (tier low, software rendering, `tests/lifesim_int2_e2e.py`; MiB = 2^20 bytes, the one unit of every
lifesim download budget — env, scene3d, int and int2 suites, `download-*.json`, these docs), on `06c7712`: café 2.390 MiB,
office 2.368, meeting room 2.426, Lisbon 2.390 / 2.400 / 2.443 (player's form m / f / n) — the same files as the QA
page less its own code.
