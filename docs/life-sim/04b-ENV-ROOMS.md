# 04b — the room environments: `home-room` and `flat-first` (branch `work/life-env`, 2026-12-01)

Companion of `04-VISUAL-3D.md` §12–§14 (the shop street is the reference). Everything measured here was measured on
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
- **Markers**: the layout of the street stage (beside the anchor, a leader, never on a person, ≥ 50 px apart, the rest in
  the chip), with the people's boxes read from the bones, so a seated person is where they sit.
- **Light**: the shop's inside preset (asserted equal in the Node suite; exposure 1.04 in the home). The window is the
  kit's frame with a transparent pane, a flat bright sky behind it and an additive patch of daylight on the floor — not a light source.
- **Shadows**: contact blobs under furniture and people on every tier; the key light's shadow map on medium (1024²) and high (2048²).
- **Tone**: generated props are multiplied by the shared tint; a file can also be desaturated in the shader
  (`sat`): armchair 40 %, folding chair 34 %, low table 60 %, rug 70 %, suitcase 80 %.

## 4. Measured: downloads (uncompressed, as the test server sends them; `data/download-env.json`)

Everything the QA page downloads for the room — three.js, the code, the player, the other person, the props. Limits asserted in
`tests/lifesim_env_e2e.py` (`budget`): low ≤ 2.5 MB, medium ≤ 4 MB.

| Environment / dressing | low | medium | high | props (medium / high) | draw calls · triangles a frame (low / medium / high) |
|---|---|---|---|---|---|
| `home-room` / `rich` | 2.43 MB (24 files) | 3.97 MB (30) | 5.28 MB (35) | 6 / 11 | 12 · 18,302 / 28 · 104,950 / 38 · 171,124 |
| `home-room` / `middle` | 2.43 MB (24 files) | 3.97 MB (30) | 4.88 MB (33) | 6 / 9 | 12 · 17,988 / 28 · 104,326 / 34 · 147,678 |
| `home-room` / `poor` | 2.43 MB (24 files) | 3.72 MB (28) | 4.55 MB (30) | 4 / 6 | 12 · 17,730 / 24 · 92,568 / 28 · 134,340 |
| `flat-first` / `moving-in` | 2.39 MB (24 files) | 3.88 MB (32) | 4.71 MB (35) | 8 / 11 | 13 · 18,052 / 35 · 107,646 / 41 · 155,892 |
| `flat-first` / `settled` | 2.39 MB (24 files) | 3.88 MB (32) | 4.81 MB (35) | 8 / 11 | 12 · 18,376 / 34 · 108,300 / 40 · 159,146 |

(The table is rewritten from `download-env.json` after the last full run; triangles include the shadow pass on medium and high.)

## 5. Tests

`node tests/lifesim_env.test.mjs` — data, navigation, anchors, action-list parity, asset integrity, budgets from the files.
`tests/lifesim_env_e2e.py` — sections gate, load (360×640, 390×844, 844×390, 1280×800), walk, keys, npc, dress, budget, lost,
fail, motion, cycles, axe, shots. Counts of the last run: the branch's final report and `/home/claude/audit/env-runs/`.

## 6. What does not look good yet (looked at in `/home/claude/audit/shots/life-env/`)

- **Two styles side by side.** Walls, floor, door, window, curtain and every low-tier piece are flat kit colour; the generated
  props on medium / high are painted and darker. On medium the mix is visible inside one picture (a painted bed next to a
  flat kit rug, bedside table and backpack; in the flat a painted mattress next to a flat low table) — `*_medium_*.png`.
- **The low tier is a different room in colour**: lighter wardrobe, a grey blanket in the struggling home where the prop's
  blanket is green on medium / high (the prop has one texture; the dressing cannot recolour it) — `home-room_poor_low_390.png` vs `home-room_poor_medium_390.png`.
- **The picture is narrower than the room on a phone**: with the character on the east side the bed (home) and the mattress
  (flat) are cut by the left edge — `flat-first_*_390.png`.
- **Non-uniform scaling**: the bed is squeezed to 62 % of its width, the wardrobe to 73 % × 55 %, the bookshelf to 60 % × 45 %
  to be furniture-sized; the wardrobe's doors and the bed's frame look slightly narrow.
- **The damp stain** of the struggling home and of the flat is a stepped block of flat colour, not a soft stain — `home-room_poor_*_1280.png`.
- **The armchair** of the well-off room stands in the front corner, is cut by the caption line and still reads red-brown — `home-room_rich_high_1280.png`.
- **Sitting**: the sitting idle is the library's slouch with the chin on the hand (also for a parent); at the desk the player
  sits with the back to the camera; the chair at the flat's table stands 40 cm out from the table; sitting down takes about
  3 s and getting up about 3.5 s; a seated person's feet are not checked against the furniture in front.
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
