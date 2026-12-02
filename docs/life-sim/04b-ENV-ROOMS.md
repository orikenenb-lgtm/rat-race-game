# 04b — the room environments: `home-room` and `flat-first` (branch `work/life-env`, 2026-12-01)

**Polish round of 2026-12-02: `04d-ENV-POLISH.md`** (seated arms and facing, sit / stand in under 2 s, marker taps, the phone frame, `ROOM_ENVS` loaded on demand). §6 below is the list BEFORE that round.

Companion of `04-VISUAL-3D.md` §12–§14 (the shop street is the reference). The four environments built on the same stage afterwards (`work-cafe`, `meet-room`, `office-open`, `lisbon-street`): `04c-ENV-WORK-LISBON.md`. Everything measured here was measured on
**software rendering** (llvmpipe / SwiftShader): it says which tier costs more, never how a phone runs. No phone was measured.
Nothing here is wired into the game: no scene logic, no story, no `game.js`, no `ui/views/scene.js`. What exists is two
environments that open on the QA page and are tested there.

## 1. Files

| File | What |
|---|---|
| `js/lifesim/view3d/env-home.js` | `home-room`: data — size, openings, items, anchors, the other person, cameras, light, three dressings |
| `js/lifesim/view3d/env-flat.js` | `flat-first`: the same, two dressings |
| `js/lifesim/view3d/room-env.js` | builds any room from that data: shell, door, window with daylight, kit stand-ins, generated props, wall marks, Hebrew labels; the walking area and the prop list per tier |
| `js/lifesim/view3d/room-kit.js` | furniture built from the kit (what the low tier shows, and what stays when a prop does not arrive) |
| `js/lifesim/view3d/stage-room.js` | the stage of a room: `createStage(host, opts)` with the API of `stage.js` |
| `js/lifesim/view3d/env-views.js` | scene views for the QA page and the tests (imports nothing) |
| `js/lifesim/view3d/qa-env.js`, `css/lifesim-env.css` | the QA page: `life-qa.html?ff=lifesim&env=home-room` / `flat-first` |
| `tests/lifesim_env.test.mjs`, `tests/lifesim_env_e2e.py` | Node and browser suites |

## 2. Hook-up after the merge (not done here, on purpose)

`stage.js` is untouched and does not import the rooms (the shop's download would grow by about 90 KB). The two stage modules
export the same `createStage(host, opts)`; the caller picks the module by `place.env`:

```js
const STAGE_MODS = { 'street-shop': '../../view3d/stage.js', 'home-room': '../../view3d/stage-room.js', 'flat-first': '../../view3d/stage-room.js' };
import(STAGE_MODS[view.place.env]).then((m) => m.createStage(host, { env: view.place.env, background: view.place.background, variant: view.place.variant, cast: view.cast[0], hero, quality, … }));
```

What the stage reads from a scene view: `place.env`; `place.background` (`rich` / `middle` / `poor` — the ids of
`content/openings.js`) for the home, `place.variant` (`moving-in` / `settled`) for the flat; `cast[0]` (`g`, `name`, and the
optional `pose: 'sit'`) — no cast, nobody in the room; `points[].anchor` ∈ home: `door`, `parent`, `desk`, `bed`, `wardrobe`,
`backpack` · flat: `door`, `friend`, `kitchen`, `fridge`, `washer`, `table`, `mattress`; `actions`; `dialogue`.
`ui/views/scene.js` needs `ENVS_3D` extended and the module picked as above; the phone layout of `css/lifesim-3d.css` applies as is
(the room stage uses the same `.s3-*` classes).

## 3. What a room is

- **Camera**: fixed, outside the missing south wall, about 27° above the horizontal, narrower than the room, follows the
  character sideways (at most 0.5 m). A conversation is framed across the line between the two people, from inside the
  width of the opening — so no wall is ever between the camera and a person. Always inside `CAMERA_BOX`.
- **Walking**: `nav.js` on one floor rectangle and the footprint of every item of the dressing; the other person is an
  obstacle. The Node suite walks every anchor from both entry spots and every anchor from every other, per dressing and
  per state of the other person.
- **Seats**: the desk chair and the edge of the bed (home), a chair at the table (flat). The step onto a seat and back is
  the only place where the character crosses the collision rectangles. The other person has a seat too (the bed edge, the
  second chair). There is no `sit_talk` clip in use: a seated conversation is the sitting clip with the upper body of talk / listen.
  The rooms ask for an **upright seat** (`anim.play('sit', { upright: true })`, opt-in; the shop and the character QA page do not):
  the library's sitting idle is a slouch with the chin on the hand, so above the pelvis the body is the `listen` clip (or the running
  gesture) at 40 : 1 against the sitting clip, and the chest and the head are levelled procedurally (80 % / 65 % of their tilt from the
  rest pose is taken out at the spine and at the neck).
- **Markers**: the layout of the street stage (beside the anchor, a leader, never on a person, ≥ 50 px apart, the rest in
  the chip), with the people's boxes read from the bones, so a seated person is where they sit.
- **Light**: the shop's inside preset (asserted equal in the Node suite; exposure 1.04 in the home). The window is the
  kit's frame with a transparent pane, a flat bright sky behind it and an additive patch of daylight on the floor — not a light source.
- **Shadows**: contact blobs under furniture and people on every tier; the key light's shadow map on medium (1024²) and high (2048²).
- **Tone**: generated props are multiplied by the shared tint; a file can also be desaturated in the shader
  (`sat`): armchair 24 %, folding chair 34 %, low table 60 %, wardrobe 62 %, rug 70 %, suitcase 80 %. A dressing may restyle a file
  (`dress.files`): in the struggling home the same bed and wardrobe files are drawn at 28 % / 38 % of their colour.
- **Walls**: marks are `[wall, along, y, w, h, colour, frame?, kind?]` — `poster` / `view` put simple shapes on the sheet, `mat` is a framed
  picture with a mount, `soft` is a damp stain drawn as one small soft texture (no outline).

## 4. Measured: downloads (uncompressed, as the test server sends them; `data/download-env.json`; MiB = 2^20 bytes, the `totalMB` keys too)

Everything the QA page downloads for the room — three.js, the code, the player, the other person, the props. Limits asserted in
`tests/lifesim_env_e2e.py` (`budget`): low ≤ 2.5 MiB, medium ≤ 4 MiB.

| Environment / dressing | low | medium | high | props (medium / high) | draw calls · triangles a frame (low / medium / high) |
|---|---|---|---|---|---|
| `home-room` / `rich` | 2.43 MiB (24 files) | 3.87 MiB (29) | 5.29 MiB (35) | 5 / 11 | 12 · 18,446 / 26 · 99,590 / 38 · 171,412 |
| `home-room` / `middle` | 2.43 MiB (24 files) | 3.87 MiB (29) | 4.88 MiB (33) | 5 / 9 | 12 · 18,144 / 26 · 98,990 / 34 · 147,990 |
| `home-room` / `poor` | 2.43 MiB (24 files) | 3.73 MiB (28) | 4.55 MiB (30) | 4 / 6 | 13 · 17,660 / 25 · 92,426 / 29 · 134,198 |
| `flat-first` / `moving-in` | 2.39 MiB (24 files) | 3.89 MiB (32) | 4.72 MiB (35) | 8 / 11 | 14 · 18,018 / 36 · 107,576 / 42 · 155,822 |
| `flat-first` / `settled` | 2.39 MiB (24 files) | 3.89 MiB (32) | 4.82 MiB (35) | 8 / 11 | 13 · 18,414 / 35 · 108,374 / 41 · 159,220 |

(The table is rewritten from `download-env.json` after the last full run — 2026-12-02, commit `0b287d0`; triangles include the shadow pass on medium and high.)

## 5. Tests

`node tests/lifesim_env.test.mjs` — data, navigation, anchors, action-list parity, asset integrity, budgets from the files.
`tests/lifesim_env_e2e.py` — sections gate, load (360×640, 390×844, 844×390, 1280×800), walk, keys, npc, dress, budget, lost,
fail, motion, cycles, axe, shots (the tiers of every dressing at 390 and 1280, and the seated conversation of each room). Counts of the last run: the branch's final report and `/home/claude/audit/env-runs/`.

## 6. What does not look good yet (looked at in `/home/claude/audit/shots/life-env/`, round of 2026-12-02)

Fixed in this round: the seated slouch (people now sit upright and look at each other — `sit_talk_*.png`), the red-orange wardrobe,
the blank poster rectangles, the stepped damp stain, the same green bed in the struggling home, the red armchair, the chair standing
40 cm from the flat's table.

Still not good:
- **Two styles side by side.** Walls, floor, door, window, curtain and every low-tier piece are flat kit colour; the generated
  props on medium / high are painted. On medium the mix is inside one picture (a painted bed next to a flat kit rug, bedside table and
  backpack; in the flat a painted mattress next to a flat low table) — `home-room_middle_medium_1280.png`, `flat-first_moving-in_medium_1280.png`.
- **The low tier is still a simpler room**: plain blanket and pillow, box furniture; the wardrobe now has the tone of the generated
  one, the bed does not (grey blanket in the struggling home on low, grey-green on medium / high) — `home-room_poor_low_390.png`.
- **The picture is narrower than the room on a phone**: the bed (home) and the mattress (flat) are cut by the left edge — `*_390.png`.
- **Non-uniform scaling**: the bed is squeezed to 62 % of its width, the wardrobe to 73 % × 55 %, the bookshelf to 60 % × 45 %.
- **Foreground pieces cut by the caption line**: the armchair (well-off), the spare mattress (struggling — a large pale slab in the
  front corner), the clothes on the floor (middle), the boxes by the flat's table — `home-room_rich_high_1280.png`, `home-room_poor_high_1280.png`.
- **Wall pictures are flat shapes** (squares and bands), not drawings; the flat's east wall is nearly bare.
- **Sitting**: the upright seat is a correction on top of clips that were not made for it — arms hang beside the body (no hands on the
  table or the knees), the head still moves a lot in the talk clip; at the desk the player sits with the back to the camera; sitting
  down takes about 3 s and getting up about 3.5 s; a seated person's feet are not checked against the furniture in front; on the bed
  the parent's lower legs cross the bed frame's corner in some frames — `sit_talk_home-room_1280.png`.
- **People**: the parent stands in the library's idle with the arms a little out; feet slide as in the shop (no foot lock);
  the friend's wave was only checked as "the clip plays", it was not watched frame by frame.
- **Hebrew labels** (box labels, the note on the wall) are tiny at phone size and were read by their author only.
- **The hallway** behind the bedroom door is three dark boxes.
- Desktop: the picture shows the outside of the side walls and dark ground around the room.

## 7. Not done

- No scene logic, no economy, no story wiring; the views are fixtures. Leaving the room is a short beat, not a walk through the door.
- No doors opening, no objects picked up, no lights switched; `open_door`, `sit_talk`, `texting` clips are not shipped for the new cast.
- The player heroes have no `wave` (their files were not rebuilt), so nobody waves back.
- Frame times were not recorded for the rooms (draw calls and triangles are, in `download-env.json`).
- `auto` quality steps down by measurement exactly as in the street stage; on this machine it starts at low, so the step was not exercised.

## 8. Hooked up to the game (branch `work/life-int`)

The rooms are wired to STORY CARDS, not to the flow machine: a card that happens at home is still a card on the board,
answered through the plan; the room is a second way to look at it.

| File | What |
|---|---|
| `js/lifesim/content/story_places.js` | which card happens where: four cards a room (data) |
| `js/lifesim/story_place.js` | `storyPlace(state, card)` → a scene view of the contract's shape (place, cast, actions, points), or null. Pure |
| `js/lifesim/ui/views/story3d.js` | mounts `stage-room.js` in a slot inside the card; the plain card under it is the accessible list and the fallback |

- **home-room**: `first_payslip`, `home_chores_deal` (the parent the life started with, `family`), `c2_parent_repays`,
  `c3_parent_pension` (the other parent, `parentb`). The model is `parent-m` or `parent-f` by that person's own form
  (`person.g`); the dressing is the life's background. Only while the life lives in the family home.
- **flat-first**: `friend_pays_part`, `stand_without_you`, `c2_guarantee_after`, `c2_guarantee_quiet`, with the friend.
  Only while the life rents (a place of its own or a room), `moving-in` for six months after the move, then `settled`.
  **Only a friend whose form is masculine**: the cast has no `friend-f`, so a life whose friend is a woman gets the plain
  card (about half of the lives).
- **Parity**: the picture has two points — the person ("לענות ל…": the focus goes to the card's choices) and the door
  ("לסגור את התמונה"). Each is also a button of the card; the choices exist only in the list. Nothing is decided,
  charged or timed in 3D.
- **The plain card** is shown when the card has no room, the life is not at the place, "מצב קל" is on, the device has no
  WebGL 2 (checked before three.js is asked for), the files do not arrive, the context is lost, or the picture was closed.
- **Downloads** (software rendering, tier low): home-room 2.43–2.47 MB, flat-first 2.45 MB — inside the 2.5 MB limit of
  §4; asserted for the tier the page got in `tests/lifesim_int_e2e.py` (`home`, `flat`). [life-int2] Those figures were in
  10^6 bytes; every lifesim download budget is now in MiB (2^20 bytes), and the suite asserts in MiB: home-room 2.346 MiB
  (390) / 2.384 MiB (1280), flat-first 2.364 MiB, on `06c7712`.

Not done: the other cards that mention a home (`c2_home_share` is told in the kitchen, the family dinners in the living
room — rooms that do not exist); a first-flat scene of the flow machine; a female friend; the medium and high tiers of
the story scene were not measured in the game (only on the QA page, §4).
