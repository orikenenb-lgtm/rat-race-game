# ASSETS — where every life-mode asset comes from

One table per asset: source, licence line, the tools that touched it, and what was changed. Nothing here is fetched at run
time from anywhere but this repository. State of 2026-11-30, branch `work/life-scene3d`.

**Everything under `assets/lifesim/` was generated with Meshy.** The licence line, as given by the project lead — it is NOT
asserted here to be any particular licence: *generated with the owner's Meshy account; usage rights per his plan
terms — to be confirmed by the owner before public release.*

History: the first hero was a MakeHuman character (CC0 base mesh and clothes, built in Blender, then re-skinned by Meshy's
auto-rigger — rigging task `01a22ce1-c66f-7671-8641-1aecbf1eb99f`). It was replaced on 2026-11-30 by Meshy-made player
heroes; its files (`assets/lifesim/hero/`), its material fix-ups and its procedural animation are removed from the
repository. Nothing of MakeHuman is shipped any more.

## 1. The cast (`assets/lifesim/cast/`)

A character is data — three files with one stem: `<id>.glb` (the model), `<id>-anims.glb` (ONLY its animation tracks),
`<id>.json` (the manifest: height, walk speed, what every clip is, SHA-256 of all three). `js/lifesim/view3d/character.js`
lists the entries (`CAST`) and reads height and walk speed from the manifest, so replacing a character — the two NPC women
are being regenerated — is replacing its three files. Clips are not shareable between characters (rest poses differ).

| Entry | Model bytes: high (22k tris, 1024²) / medium (≈14k, 1024²) / low (≈8k, 512²) | Tracks | Height · walk | Source (not in the repository) | Used for |
|---|---|---|---|---|---|
| `hero-m` | 1,065,204 / 797,968 / 426,204 | 269,340 | 1.76 m · 0.664 m/s | `char_hero_m.glb` 2,694,324 B, SHA-256 `949c0d1a67b6a61b…`, 22 clips | the player when the life's form is m |
| `hero-f` | 993,444 / 738,200 / 407,420 | 267,140 | 1.66 m · 0.665 m/s | `char_hero_f.glb` 2,622,448 B, SHA-256 `c2d32c3cd780154c…`, 22 clips | the player, form f |
| `hero-n` | 1,162,288 / 879,628 / 463,244 | 269,424 | 1.7 m · 0.655 m/s | `char_hero_n.glb` 2,802,572 B, SHA-256 `94e846f0458538f9…`, 22 clips | the player, neutral form (and any unknown form) |
| `shop-owner-f` | 1,124,816 / 809,780 / 459,708 | 266,984 | 1.58 m · 0.631 m/s | `char_shop_owner.glb` 2,689,012 B, SHA-256 `e90349a904b2d7d9…`, 20 clips | the shop owner when `cast[].g` is f |
| `shop-owner-m` | 1,126,080 / 832,428 / 447,948 | 238,684 | 1.74 m · 0.675 m/s | `char_man_mid.glb` 2,610,768 B, SHA-256 `1dd6ebf22e5e74e5…`, 19 clips | the shop owner when `cast[].g` is m |

Files per entry: `<id>.glb`, `<id>-md.glb`, `<id>-lo.glb`, `<id>-anims.glb`, `<id>.json`. A quality tier fetches exactly one of the three models (`TIERS[…].asset`).

Also here: `hero-card.webp` (3,434 bytes) — a 360 × 540 still of `hero-n` taken in the viewer itself: the 2D card of the QA page.

Producer's pipeline (task ids per asset: `/home/claude/meshy_assets/MANIFEST.json` and `CLIPS.md`, not in the repository):
Meshy text-to-3D → texture refine → local decimation to 22,000 triangles, re-unwrap and re-bake to one 1024² WebP
base-colour texture → Meshy rigging (24 joints) → Meshy library clips, embedded in the file as named animations (22 for a
player hero, 19–20 for an NPC). The two shop owners were regenerated once by the producer (the woman in the heroes'
proportions) and dropped into the same paths: rebuilding them was running the tool again — no code changed. The other two cast files (`char_young_woman`, `char_young_man`) are not used and not copied.

### What `tools/lifesim-hero-asset.mjs --cast <file> <id>` does

- **Model**, once per tier: the animations are taken out together with their samplers and key data (a first version disposed
  only the animation and left 1.1–1.2 MB of dead accessors in every file — found by the independent review); the mesh is
  welded; the medium and low models are simplified with meshoptimizer (`simplify`, error 0.02) to about 14,000 and 8,000
  triangles; the low model's texture is resized to 512²; normals and UVs are quantised (`KHR_mesh_quantization`, declared as
  **required** — the earlier validator error was exactly that missing declaration); everything unreferenced is pruned.
  No Draco, no Meshopt compression: three.js reads the files without a decoder.
- **Clips**: the table `GAME_CLIPS` of the tool says which source clip becomes which game clip. Every animated node must be
  a joint; scale tracks and the translation of every bone but the hips are dropped after checking that they never move; every
  track is resampled to one 30-per-second grid; **each clip is turned so that its mean head direction is +Z** (the library
  clips stand at their own angle — `chat` is about 50° off) and **centred on the rest position of the hips** (sitting down
  starts there, the seat is where it ends, getting up is brought back along its length); the walk is checked for root motion
  (none: it is an in-place loop), closed into a loop, and the speed its feet imply is measured (the column above — the
  animator plays the clip at `speed / that`); keys are thinned to 15 per second (30 for the short reactions and `inspect`),
  rotations stored as normalised 16-bit quaternions.

| Game clip | Player hero: source clip | NPC: source clip | Keys | Turned by (hero-m) | Play |
|---|---|---|---|---|---|
| `idle` | `idle_neutral` (6.033 s) | `idle_neutral` (6.033 s) | 15/s | -2.4° | loop |
| `walk` | `walk` (4.2 s) | `walk` (4.2 s) | 15/s | -2.3° | loop |
| `sit_down` | `stand_to_sit` (4.767 s) | `stand_to_sit` (4.767 s) | 15/s | -3.7° | once |
| `sit_idle` | `sit_idle` (10.7 s) | `sit_idle` (11.367 s) | 15/s | -0.4° | loop |
| `stand_up` | `sit_to_stand` (6.2 s) | `sit_to_stand` (4.733 s) | 15/s | -0.5° | once |
| `talk` | `chat` (5.2 s) | `chat` (5.2 s) | 15/s | -49.7° | loop |
| `listen` | `listen` (9.367 s) | `listen` (9.367 s) | 15/s | -2.2° | loop |
| `phone` | `phone` (10.067 s) | `phone` (10.067 s) | 15/s | 1.2° | loop |
| `inspect` | `inspect` (4.4 s) | — | 30/s | -2.1° | once, window [2.5, 6.9] s |
| `agree` | `happy` (1.533 s) | `agree` (4.067 s) | 30/s | 2.7° | once |
| `confused` | `disappointed` (2.033 s) | `confused` (3.7 s) | 30/s | 0.7° | once |

Not shipped, and why: `idle` (the look-around variation; `idle_neutral` is the idle), `turn_left` / `turn_right` (about 110°
of yaw is baked into the hips — the game turns the node in code and lets the walk clip step), `sit_talk`, `texting`,
`texting_walk`, `open_door`, `thinking`, `wave` (no action of the shop scene uses them yet), and the 13 s / 11.5 s `agree` /
`confused` performances of the heroes (every character now has the short `happy` / `disappointed`; the tool still falls back to one 4 s beat of the long ones for a file without them).

Known defects of the cast, as the producer reports them and as the scene works around them: no finger bones (hands move
as a block; a phone or a sheet rests against the palm); the shop owner's apron is skinned with the legs and flares when
she sits or bends — in the shop she only stands behind the counter (idle, talk, listen); ponytails can clip on bends;
`hero-m`'s idle holds the palms forward. `texting` / `texting_walk` were measured by the tool once (loop gaps 0.01° and
2.74°, hips as in the idle) but **not watched in motion** — they are not shipped.

### Checked with the Khronos validator and in three.js

`gltf-validator` (npm, 2.0.0-dev.3.x), run on the fifteen shipped models (five characters × three tiers), the five tracks
files, the props and the seven source cast files: **0 errors everywhere**; one warning on every character model, shipped and source alike
(`NODE_SKINNED_MESH_NON_ROOT` — the skinned mesh sits under the scaled `Armature` node; three.js ignores a skinned mesh's
own transform, as the specification says); infos only otherwise. All five characters load and play every shipped clip in
three.js r170 (`tests/lifesim_3d_e2e.py`, `tests/lifesim_scene3d_e2e.py`).

## 2. Props of the shop scene (`assets/lifesim/props/`)

From the producer's output (one mesh, one material, pivot at the base centre, metres), through
`tools/lifesim-hero-asset.mjs --prop <file> <name>`: the 1024² base-colour texture is resized to **512²** WebP, normals and
UVs are quantised (`KHR_mesh_quantization`), nothing else. Only the nine the scene uses are in the repository
(1,187,816 bytes; the same nine were 2,273,216 bytes as produced).

| File | Bytes | Triangles | Size (m) | Tier that fetches it | In the scene |
|---|---|---|---|---|---|
| `bench.glb` | 136,144 | 4,000 | 1.6 × 0.871 × 0.723 | medium, high | the bench of "a day of counting customers" |
| `street_lamp.glb` | 96,952 | 3,000 | 0.798 × 3.601 × 0.799 | medium, high | the street lamp |
| `small_table.glb` | 71,424 | 2,000 | 0.925 × 0.74 × 0.925 | medium, high | the table of the phone point |
| `bar_stool.glb` | 87,648 | 2,500 | 0.431 × 0.75 × 0.432 | medium, high | the seat next to it |
| `wooden_crate.glb` | 102,348 | 1,999 | 0.6 × 0.315 × 0.414 | medium, high | the tired crate by the door while the shop is for sale |
| `moving_boxes.glb` | 46,212 | 1,200 | 0.575 × 0.9 × 0.416 | medium, high | the boxes of the day after the purchase (two places) |
| `hanging_sign.glb` | 95,900 | 2,500 | 0.9 × 0.787 × 0.15 | medium, high | blank; the text is drawn in the engine (למכירה / פתוח / סגור) |
| `potted_plant.glb` | 226,812 | 5,000 | 1.071 × 0.898 × 1.026 | high | dressing (two places) |
| `bicycle.glb` | 324,376 | 6,000 | 1.748 × 1.266 × 0.639 | high | dressing, against the neighbour's wall |

The LOW tier fetches none of them: every prop has a stand-in built from the component kit (`js/lifesim/view3d/kit.js`), which is
also what is on screen until a file arrives and what stays if it never does. Not used, and why: `ledger_book` (its baked texture carries garbled lettering; the ledger on the counter is the kit's own book), `shop_counter` (1.3 m; the
scene's counter is 2.6 m and carries four interaction points), `wall_shelf` (the shelves are the kit's because their goods are
instanced and counted — the fill level tells what the player knows), `shop_door` / `shop_window` / `awning` (they do not fit
the openings of the kit's wall, and their glass is opaque paint), `display_rack` (grade B). In the engine every prop and every
character is made matte and multiplied by one shared tint (`WORLD_TINT` 0.93, 0.89, 0.85).

## 3. Made in code (no file)

The street, the shop's walls, floor, counter, shelves, goods, fridge, signs (text drawn on a canvas) and the low-tier
stand-ins: `js/lifesim/view3d/kit.js` + `env-shop.js`. The stool, the phone and the sheet of paper a character uses:
`js/lifesim/view3d/anim.js`. three.js r170 and its addons: `ATTRIBUTION.md` (`SkeletonUtils.js` was added from the same
npm package `three@0.170.0`, MIT).

## 4. The globe (`js/lifesim/globe/`, the "גלובוס" tab of `life.html`)

**No external geometry, map data or image is used.** No licence-clean country outline set was available offline on this
machine, so the globe is drawn from data written for this game:

| What | Where | Source | Licence |
|---|---|---|---|
| Sphere, halo, marker pins | `globe/globe3d.js` | three.js primitives (`SphereGeometry`, `CylinderGeometry`) built at run time | three.js r170, MIT (`vendor/three/LICENSE`) — already vendored |
| Land masses (12 stylised polygons) | `content/chapters/countries.js` `LAND` | hand-authored for this project: a few dozen `[lon, lat]` points per continent, typed by hand, deliberately coarse | project's own work |
| Country outlines (15 countries the chapters use) | `content/chapters/countries.js` `COUNTRIES[].shape` | hand-authored for this project: 4–13 points each | project's own work |
| Globe texture | painted on a `<canvas>` at run time (`globe3d.js` `paint()`), 2048 × 1024 | generated from the two lists above | — |
| Labels, count badges | DOM elements over the canvas | the game's own fonts | as the rest of the site |

**Second pass (the review of the globe wave).** Europe and the Mediterranean were drawn again by hand, in more detail:
Iberia, France, the North Sea and Baltic coasts, Scandinavia, Italy, the Balkans, Greece, the Black Sea, Turkey, the
Levant, Sinai and the Red Sea, the north coast of Africa, Britain and Ireland, Japan's four main islands, and six
Mediterranean islands. A country may now carry `islands` (more outlines tinted and picked like its `shape`). It is still
hand-authored — `LAND` is 22 outlines of 435 points in all, typed from general knowledge of the shapes, not traced from
and not derived from any map data set — and it is still coarse: no lakes, no rivers, no borders between countries that
are not in the game. `tests/lifesim_fixes.test.mjs` section K checks eleven land points and ten sea points.

Consequences, stated on the screen ("המפה מצוירת ביד, בפירוט נמוך — היא לא מפה מדויקת"): coastlines and borders are rough,
small countries are shown with a ring around their point so that they can be found, and nothing here should be read as a
statement about real borders. Replacing `LAND` / `shape` with a licence-clean data set later needs no code change — record
its source and licence in this table when that happens.

## 5. The home scenes — `home-room`, `flat-first` (branch `work/life-env`, 2026-12-01)

Licence line of every file in this section, as for everything under `assets/lifesim/`: *generated with the owner's Meshy account; usage rights per his plan
terms — to be confirmed by the owner before public release.* Sources: `/home/claude/meshy_assets/` (`MANIFEST.json`, `CLIPS.md`; not in the repository).
Nothing was edited by hand: every file below is the output of `tools/lifesim-hero-asset.mjs` (unchanged) on the producer's file.

### 5.1 Cast (`assets/lifesim/cast/`) — `--cast <file> <id> --also=wave`

The same steps as §1 (three models per character, tracks, manifest). `--also=wave` adds the library clip `wave` to the tracks file as an optional clip: the animator
(`anim.js`) plays it as the gesture `wave` for a character whose file carries it. `inspect` is in these files (the source has it) and is not used by the rooms.

| Entry | Model bytes: high (22k tris, 1024²) / medium (≈14k, 1024²) / low (≈8k, 512²) | Tracks (12 clips) | Height · walk | Source (not in the repository) | Used for |
|---|---|---|---|---|---|
| `parent-f` | 1,128,736 / 819,460 / 453,692 | 283,956 | 1.62 m · 0.647 m/s | `char_mother.glb` 2,693,372 B, SHA-256 `fa23ad116948eff5…`, 20 clips | the parent at the door of `home-room` when `cast[].g` is f (or unknown) |
| `parent-m` | 1,067,968 / 805,336 / 411,272 | 286,340 | 1.76 m · 0.682 m/s | `char_father.glb` 2,623,740 B, SHA-256 `2898ab005eedd453…`, 20 clips | the parent, form m |
| `friend-m` | 1,049,360 / 771,864 / 412,236 | 286,020 | 1.72 m · 0.663 m/s | `char_friend.glb` 2,607,364 B, SHA-256 `22a1468b57f64cc4…`, 20 clips | the friend visiting `flat-first` |
| `friend-f` | 1,077,984 / 808,348 / 435,424 | 283,764 | 1.65 m · 0.659 m/s | `char_young_woman.glb` 2,644,648 B, SHA-256 `85670a31ac88345f…`, 20 clips | the friend visiting `flat-first` when the friend's form is f — `[life-int]`, built 2026-12-02 with the same command (`--cast … friend-f --also=wave`); before it those lives got the plain card |

Files per entry, as in §1: `<id>.glb`, `<id>-md.glb`, `<id>-lo.glb`, `<id>-anims.glb`, `<id>.json` (15 files, 7,811,585 bytes; with `friend-f` 20 files, 10,428,953 bytes).
Clips in each tracks file: idle, walk, sit_down, sit_idle, stand_up, talk, listen, phone, inspect, agree, confused, wave. Not shipped: `sit_talk` — a seated
conversation is the sitting clip with the upper body of `talk` / `listen` (the animator's seated gestures), `open_door`, `thinking`, `texting`, the turn clips.

### 5.2 Room props (`assets/lifesim/rooms/`) — `--prop <file> ../rooms/<name>`

One mesh, one material, pivot at the base centre, metres; the 1024² base-colour texture resized to **512²** WebP, normals and UVs quantised
(`KHR_mesh_quantization`, required), nothing else — exactly the treatment of §2. They live in their own folder because the shop's suite counts the files of
`assets/lifesim/props/`. The LOW tier downloads none of them (kit stand-ins: `js/lifesim/view3d/room-kit.js`).

| File | Bytes | Source bytes | Triangles | Size as produced (m) | Tier that downloads it | In the scene (placement, scale and tint: `env-home.js` / `env-flat.js`) |
|---|---|---|---|---|---|---|
| `armchair.glb` | 118,844 | 270,200 | 4,000 | 0.946 × 0.9 × 0.928 | high | home: the armchair (well-off); red-orange taken down — saturation 40 %, tint 0.80 / 0.78 / 0.76 |
| `backpack.glb` | 160,444 | 186,420 | 3,000 | 0.38 × 0.459 × 0.352 | high | home: the school backpack |
| `bookshelf.glb` | 303,420 | 566,500 | 7,999 | 1.595 × 1.8 × 0.816 | high | home: the bookshelf (well-off; scaled to 0.96 × 0.37 m) |
| `coffee_table.glb` | 67,408 | 176,204 | 2,000 | 1 × 0.201 × 0.638 | high | flat: the low table by the mattress; saturation 60 % |
| `desk_chair.glb` | 108,376 | 299,328 | 3,000 | 0.507 × 0.85 × 0.582 | medium, high | home: the desk chair — a seat |
| `dining_table_two.glb` | 74,160 | 243,588 | 2,000 | 1.11 × 0.75 × 0.858 | medium, high | flat: the table for two |
| `floor_lamp.glb` | 95,608 | 238,084 | 2,500 | 0.495 × 1.599 × 0.495 | medium, high | flat: the standing lamp |
| `folding_chair.glb` | 106,556 | 168,616 | 3,000 | 0.45 × 0.8 × 0.392 | medium, high | flat: two folding chairs — seats; red taken down — saturation 34 %, tint 0.8 |
| `gas_hob.glb` | 119,896 | 200,500 | 3,000 | 0.601 × 0.134 × 0.443 | high | flat: the two-burner hob on the kit's unit |
| `guitar.glb` | 149,424 | 343,864 | 3,000 | 0.369 × 1 × 0.111 | medium, high | home: the guitar in the corner (well-off and middle) |
| `kitchenette.glb` | 162,016 | 282,172 | 5,000 | 0.862 × 1.2 × 0.614 | medium, high | flat: the kitchen unit with the sink |
| `mattress_floor.glb` | 130,972 | 320,468 | 2,500 | 1.908 × 0.514 × 1.157 | medium, high | flat: the mattress on the floor |
| `mini_fridge.glb` | 50,612 | 60,184 | 1,500 | 0.572 × 0.849 × 0.638 | medium, high | flat: the small fridge |
| `bunk_bed.glb` | 214,656 | 214,656 | 0 | 2.0 × 1.6 × 0.95 | medium, high | [ch9] the child bunk bed of the family dressing of home-new |
| `nightstand_lamp.glb` | 112,768 | 274,480 | 3,000 | 0.597 × 0.95 × 0.571 | high | home: bedside table with lamp (well-off and middle) |
| `old_laptop.glb` | 111,716 | 126,676 | 2,000 | 0.358 × 0.275 × 0.322 | high | home: the laptop on the desk |
| `rug.glb` | 86,564 | 357,168 | 800 | 1.799 × 0.021 × 1.207 | high | home: the rug (well-off and middle); colour taken down to 70 % |
| `single_bed.glb` | 209,420 | 387,552 | 5,000 | 1.619 × 0.956 × 2 | medium, high | home: the bed (scaled to 1.0 m wide) |
| `suitcase.glb` | 121,752 | 146,316 | 3,500 | 0.322 × 0.701 × 0.279 | high | flat: the suitcase of the first days; saturation 80 % |
| `teen_desk.glb` | 108,788 | 186,272 | 4,000 | 0.897 × 0.76 × 0.599 | medium, high | home: the desk under the window |
| `wardrobe.glb` | 151,724 | 251,828 | 4,999 | 1.638 × 2 × 1.086 | medium, high | home: the wardrobe (scaled to 1.2 × 0.6 × 1.95 m) |
| `apartment_door.glb` | 115,236 | 245,688 | 3,000 | 1.24 × 2.15 × 0.722 | medium, high | home-new `[ch7]`: the inner door of the flat (in its frame, on a step), back wall |
| `dining_set_four.glb` | 233,832 | 503,736 | 6,000 | 1.682 × 0.83 × 1.701 | medium, high | home-new `[ch7]`: the table with four chairs |
| `kitchen_island.glb` | 135,684 | 252,860 | 4,000 | 1.807 × 1.284 × 1.139 | medium, high | home-new `[ch7]`: the kitchen island with two stools |
| `sofa_modern.glb` | 177,724 | 388,600 | 5,000 | 2.098 × 0.765 × 0.865 | medium, high | home-new `[ch7]`: the sofa along the west wall |
| `washing_machine.glb` | 125,288 | 188,856 | 4,000 | 0.575 × 0.852 × 0.627 | medium, high | flat: the washing machine |

21 files, 2,675,756 bytes (the same files were 5,275,276 bytes as produced). Also used by the flat, from §2 and unchanged: `props/moving_boxes.glb` (medium, high) and
`props/potted_plant.glb` (high; on the low table of the settled flat). Not used from the producer's 72 props, and why: `shop_window` / `shop_door` (their glass is opaque
paint and they do not fit the kit's openings — the rooms' window is the kit's frame with a real transparent pane, a bright sky behind it and a patch of daylight on
the floor; the doors are the kit's), `double_bed`, `sofa`, `corner_sofa`, `tv_stand`, `fridge`, `kitchen_table_chairs`, `desk_old_computer` (belong to a better flat or a
family living room — not built), the café, office, meeting, balcony and Portugal sets (other scenes).

### 5.3 Checked

`gltf-validator` on the 21 room props and the 12 new cast files: **0 errors**; 9 warnings, all `NODE_SKINNED_MESH_NON_ROOT` on the nine character models (the same
warning as §1, source and shipped alike); output kept in `/home/claude/audit/env-runs/gltf-validator.txt`. `tests/lifesim_env.test.mjs` checks every file: binary glTF 2.0,
no accessor and no buffer view that nothing refers to, no Draco / Meshopt, a 512² WebP texture per prop, pivot at the base centre, manifest hashes, tier sizes.
What the generated props look like next to the kit, and what does not look good: `docs/life-sim/04b-ENV-ROOMS.md` §6.

### 5.4 Made in code (no file)

Both rooms' walls, floor, door, window, curtain, daylight patch, wall marks and the Hebrew labels (`signBoard`: מטבח, שביר, לוח שנה, מערכת שעות, תעודת הצטיינות — drawn on a
canvas at run time, never baked into a texture), and a kit stand-in for every prop above: `js/lifesim/view3d/room-kit.js`, `room-env.js`, `env-home.js`, `env-flat.js`.

## 6. The work and Lisbon environments — `work-cafe`, `meet-room`, `office-open`, `lisbon-street` (branch `work/life-env2`, 2026-12-02)

Licence line of every file in this section, as for everything under `assets/lifesim/`: *generated with the owner's Meshy account; usage rights per his plan
terms — to be confirmed by the owner before public release.* Sources: `/home/claude/meshy_assets/` (`MANIFEST.json`, `CLIPS.md`; not in the repository).
Nothing was edited by hand: every file below is the output of `tools/lifesim-hero-asset.mjs` (unchanged) on the producer's file — exactly the treatment of §5.

### 6.1 Cast (`assets/lifesim/cast/`) — `--cast <file> <id> --also=wave`

| Entry | Model bytes: high (22k tris, 1024²) / medium (≈14k, 1024²) / low (≈8k, 512²) | Tracks | Height · walk | Source (not in the repository) | Clips |
|---|---|---|---|---|---|
| `manager-f` | 1,077,984 / 808,348 / 435,424 | 283,764 | 1.65 m · 0.659 m/s | `char_young_woman.glb` 2,644,648 B, SHA-256 `85670a31ac88345f…` | 12 clips |
| `cafe-manager-f` | 1,098,436 / 820,164 / 452,936 (low cut to ≈6.5k tris) | 283,976 | 1.62 m · 0.616 m/s | `char_employee_f.glb` 2,682,932 B, SHA-256 `90703dcaf17d3a0e…` (green apron) | 12 clips |
| `mentor-m` | 1,053,220 / 783,192 / 414,772 | 286,184 | 1.7 m · 0.68 m/s | `char_mentor.glb` 2,622,808 B, SHA-256 `f188798d1c0a8e59…` | 12 clips |
| `colleague-m` | 974,748 / 715,368 / 389,408 | 286,316 | 1.8 m · 0.701 m/s | `char_young_man.glb` 2,534,420 B, SHA-256 `11637e2021b045f6…` | 12 clips |
| `local-m` | 1,022,156 / 750,244 / 396,192 | 286,272 | 1.74 m · 0.669 m/s | `char_man_mid.glb` 2,583,140 B, SHA-256 `82179e4f737f286e…` | 12 clips |
| `partner-f` | 1,295,468 / 720,036 / 431,300 | 283,672 | 1.65 m · 0.664 m/s | `char_partner_f.glb` 2,922,148 B, SHA-256 `5a0dba1a52d2b50a…` | 20 clips (12 used) |
| `partner-m` | 1,101,724 / 673,400 / 318,400 | 286,068 | 1.78 m · 0.698 m/s | `char_partner_m.glb` 2,638,068 B, SHA-256 `4deead9118d21431…` | 20 clips (12 used) |
| `hero-m-30` | 1,021,324 / 765,004 / 404,792 | 286,156 | 1.76 m · 0.702 m/s | `char_hero_m_30.glb` 2,645,660 B, SHA-256 `62d52fb26349dbc6…` | 12 clips |
| `hero-f-30` | 997,956 / 737,872 / 416,812 | 283,944 | 1.66 m · 0.69 m/s | `char_hero_f_30.glb` 2,627,972 B, SHA-256 `237f72e45b0100eb…` | 12 clips |
| `hero-n-30` | 1,076,636 / 781,756 / 459,624 | 286,356 | 1.7 m · 0.65 m/s | `char_hero_n_30.glb` 2,719,604 B, SHA-256 `8c6f272fe306cfd1…` | 12 clips |
| `employee-f` [ch5] | 1,098,436 / 820,164 / 406,680 (low tier rebuilt lean, `--lo-tris=5500`, so the work-cafe stays <= 2.5 MiB) | 283,976 | | `char_employee_f.glb` (meshy_assets/cast) |
| `employee-m` [ch5] | 962,864 / 694,160 / 405,348 | 286,344 | | `char_employee_m.glb` |
| `customer-f` [ch5] | 1,114,612 / 847,600 / 456,592 | 283,960 | | `char_customer_f.glb` |
| `realtor-f` `[ch7]` | 993,908 / 548,704 / 297,672 | 283,944 | 1.68 m · 0.624 m/s | `char_realtor_f.glb` 2,550,332 B, SHA-256 `2cc1cf4b5a4711ae…` (`--lean --also=wave`) | 12 clips |
| `buyer-m` `[ch9]` | 1,022,156 / 580,340 / 287,408 | 286,272 | 1.74 m · 0.669 m/s | `char_man_mid.glb` 2,583,140 B, SHA-256 `82179e4f737f286e…` (`--lean --also=wave`) | the client from Athens in `meet-room` (chapter 8 cards), no longer the mentor's model |

Used for: `realtor-f` the realtor of `home-new` (chapter 7: the open house, the second look, the day of the keys) · `manager-f` the shift manager of `work-cafe` · `mentor-m` the mentor of `meet-room` · `colleague-m` the colleague of `office-open` · `local-m` the neighbour at the café
table of `lisbon-street` (the same source as `shop-owner-m`, in the producer's regenerated version, with `wave`) · `partner-f` / `partner-m` the partner of chapter 4 at the table of `meet-room` (`--lean`: 8-bit normals and weights in md / lo, because the model's flat shading splits the vertices) · `hero-m-30` / `hero-f-30` / `hero-n-30` the player ten years
on, by the life's form — the player's model on the Lisbon street (`ENV2[…].hero(form)`, `js/lifesim/view3d/env-views-more.js`).
Files per entry, as in §1: `<id>.glb`, `<id>-md.glb`, `<id>-lo.glb`, `<id>-anims.glb`, `<id>.json` (35 files, 17,564,574 bytes). Clips in each tracks file: idle, walk, sit_down,

[life-rc] `cafe-manager-f` (2026-12-03): the café's shift manager no longer shares `friend-f`'s model (`char_young_woman.glb`). Same command as the others (`LIFESIM_TOOLS=<dir> node tools/lifesim-hero-asset.mjs --cast char_employee_f.glb cafe-manager-f --also=wave --lo-tris=6500`); the only difference is the low tier's `--lo-tris=6500` (new flag, default 8000 = every earlier entry), because this mesh welds to 9,273 vertices at 8k triangles and the café's low download came to 2.54 MiB. `manager-f` stays on disk and in `CAST` (unused by the café now).
sit_idle, stand_up, talk, listen, phone, inspect, agree, confused, wave. Not shipped: `char_rival` (a second person in the meeting room is not built — the stage plays
one other person), `sit_talk`, `open_door`, `thinking`, `texting`, the turn clips.

### 6.2 Props of the workplaces (`assets/lifesim/work/`) — `--prop <file> ../work/<name>`

| File | Bytes | Source bytes | Triangles | Size as produced (m) | Tier that downloads it | In the scene |
|---|---|---|---|---|---|---|
| `ac_unit.glb` | 57,276 | 67,344 | 1,200 | 0.898 × 0.204 × 0.34 | medium, high | office: above the window |
| `binder_cabinet.glb` | 239,072 | 372,164 | 6,000 | 1.109 × 1.915 × 0.622 | high | office: back wall |
| `cafe_chair.glb` | 133,912 | 358,508 | 3,000 | 0.451 × 0.862 × 0.447 | medium, high (café) · high (street) | café: three bentwood chairs — two are seats; Lisbon: the two chairs of the terrace — seats |
| `cafe_table_round.glb` | 78,040 | 170,496 | 2,000 | 0.665 × 0.74 × 0.665 | medium, high | café: two tables |
| `cash_register.glb` | 103,280 | 123,176 | 2,499 | 0.361 × 0.446 × 0.441 | medium, high | café: the till, on the kit's counter |
| `espresso_machine.glb` | 180,892 | 288,472 | 5,000 | 0.321 × 0.52 × 0.455 | medium, high | café: on the back counter; saturation 82 % |
| `filing_cabinet.glb` | 68,852 | 109,488 | 2,000 | 0.401 × 1.32 × 0.516 | medium, high | office: back wall |
| `meeting_chair.glb` | 87,972 | 175,388 | 3,000 | 0.582 × 0.851 × 0.638 | medium, high | meeting room: four chairs — two are seats; saturation 80 % |
| `meeting_table.glb` | 97,004 | 250,792 | 3,000 | 2.2 × 0.705 × 1.363 | medium, high | meeting room: the table, at its own size (uniform scale 1) |
| `mop_bucket.glb` | 285,544 | 461,924 | 6,000 | 1.113 × 1.304 × 0.841 | high | café: at the end of the staff aisle (scale 0.6; saturation 70 %) |
| `office_chair.glb` | 151,020 | 221,192 | 5,000 | 0.776 × 1.1 × 0.763 | medium, high | office: two chairs — both are seats (scale 0.82) |
| `office_partition.glb` | 65,764 | 187,832 | 1,500 | 0.925 × 1.501 × 0.601 | medium, high | office: the screen behind the player's desk; saturation 80 % |
| `pastry_display.glb` | 215,000 | 384,216 | 6,000 | 1.7 × 1.302 × 0.757 | medium, high | café: the pastry display of the service counter |
| `printer.glb` | 126,736 | 206,540 | 3,000 | 0.491 × 1.103 × 0.568 | medium, high | office: south-east corner |
| `rubber_plant.glb` | 219,504 | 438,824 | 5,000 | 1.085 × 1.501 × 1.11 | high | meeting room (scale 0.8) and office (scale 0.72) |
| `shelf_endcap.glb` [ch6] | 265,984 | 553,260 | 4,500 | see manifest | high | café dressed as the second branch: a shelf end-cap by the west wall (scale 0.62) — `char`: meshy_assets/props, 512², simplified |
| `staff_schedule_board.glb` [ch6] | 68,552 | 140,792 | 1,500 | see manifest | high | café dressed as the second branch: the schedule board on the east wall (scale 0.5) |
| `staff_locker.glb` | 288,572 | 397,920 | 9,000 | 1.591 × 1.798 × 0.459 | high | café: the back nook (scaled to 1.35 × 1.62 m) |
| `stock_shelf.glb` | 224,284 | 405,552 | 5,000 | 3.366 × 2.001 × 0.872 | high | café: the back nook (scale 0.42) |
| `time_clock.glb` | 132,600 | 150,304 | 1,998 | 0.762 × 0.601 × 0.208 | high | office: by the door (scale 0.7) |
| `water_cooler.glb` | 104,388 | 156,288 | 3,000 | 0.485 × 1.35 × 0.566 | medium, high | meeting room: the corner by the window |
| `whiteboard.glb` | 97,288 | 151,736 | 2,500 | 1.696 × 1.902 × 0.682 | medium, high | meeting room: the chart is drawn in the engine in front of it |
| `workstation_desk.glb` | 242,624 | 333,820 | 6,998 | 1.597 × 1.252 × 1.4 | medium, high | office: two workstations (the second mirrored) |

21 files. The LOW tier downloads none of them (kit stand-ins: `js/lifesim/view3d/work-kit.js`). Removed on `work/life-env2` in the polish round (2026-12-02): `menu_board.glb` — the café's menu is a framed board drawn on the wall (`menuDraw`), no easel stands on the counter.

### 6.3 Props of the Lisbon street (`assets/lifesim/lisbon/`) — `--prop <file> ../lisbon/<name>`

| File | Bytes | Source bytes | Triangles | Size as produced (m) | Tier that downloads it | In the scene |
|---|---|---|---|---|---|---|
| `balcony_railing.glb` | 396,460 | 667,228 | 8,000 | 1.6 × 1.337 × 0.494 | high | Lisbon: on the first floor of the third house (scale 0.8) |
| `cobble_planter.glb` | 215,100 | 582,404 | 4,000 | 1.398 × 0.673 × 1.4 | high | Lisbon: the stone planter |
| `laundry_line.glb` | 209,836 | 407,868 | 5,000 | 3.002 × 1.357 × 0.2 | high | Lisbon: across the side street (1.2 of its length) |
| `lemon_tree.glb` | 244,576 | 428,848 | 6,000 | 1.429 × 1.6 × 0.821 | high | Lisbon: by the house door |
| `lisbon_lamp.glb` | 120,304 | 263,492 | 3,000 | 0.782 × 3.407 × 0.716 | medium, high | Lisbon: three lamps |
| `street_kiosk.glb` | 280,708 | 443,612 | 6,000 | 2.532 × 3.099 × 2.217 | medium, high | Lisbon: the kiosk (scale 0.72) |
| `tiled_cafe_table.glb` | 140,952 | 379,884 | 2,500 | 0.894 × 0.72 × 0.896 | high | Lisbon: the terrace table |
| `townhouse_facade_a.glb` | 382,628 | 733,716 | 8,000 | 3.996 × 6.185 × 0.886 | medium, high | Lisbon: four house fronts from one file — two mirrored, three with their own tone |
| `tram_stop_shelter.glb` | 182,056 | 308,792 | 5,000 | 3.573 × 2.501 × 1.933 | high | Lisbon: the tram stop (scale 0.8) |
| `tram_yellow.glb` | 555,364 | 903,548 | 11,998 | 8.385 × 4.797 × 2.914 | high | Lisbon: far up the side street, standing |

10 files; with §6.2: 31 files, 5,927,608 bytes. Removed in the polish round: `cafe_parasol.glb` (blotchy texture) — the terrace parasol is the kit's pole with a striped canopy drawn in code (`parasolTop`, `street-env.js`) on every tier. Also used by the street, unchanged: `work/cafe_chair.glb` (high) and
`rooms/suitcase.glb` (high; the player's suitcase by the tram stop). The LOW tier downloads none (kit stand-ins: `js/lifesim/view3d/street-env.js`).
Not used, and why: `ficus_tree` (grade B — `rubber_plant` stands in), `townhouse_facade_b` (a wide front with an open back; the row is `townhouse_facade_a` four times),
`cafe_counter` (the café's service line is the pastry display and the kit's counter with the till), `pastel_de_nata`, `delivery_scooter`, `sack_truck`, `balcony_chair`,
`balcony_table`, `office_desk`, `warehouse_shelf` (no place for them in these four scenes).

### 6.4 Checked

`tests/lifesim_env.test.mjs` checks every file of §6.2–§6.3 (binary glTF 2.0, no accessor and no buffer view that nothing refers to, no Draco / Meshopt, one 512² WebP
texture, pivot at the base centre, named by an environment and by this file) and every cast entry of §6.1 (manifest hashes, tier sizes and triangle counts, the clips
the stage plays, height and walk speed). `gltf-validator` on the 33 props and the 28 new cast files (21 models, 7 tracks files): **0 errors**; 21 warnings, all `NODE_SKINNED_MESH_NON_ROOT` on the 21 character models (the same
warning as §1); output kept in `/home/claude/audit/env2-runs/gltf-validator.txt`.

### 6.5 Made in code (no file)

The four places' walls, floors, doors, windows and daylight (`room-env.js`, as for the rooms); the Lisbon square's patterned pavement (a canvas: cream stone with dark
waves), rails, house bodies, side street and haze (`street-env.js` `lisbonShell`); a kit stand-in for every prop above (`work-kit.js`, `street-env.js`); and everything
written or drawn: the café's menu (התפריט שלנו — four rows with prices), מבצע היום, סידור משמרות, לעובדים בלבד, חדר ישיבות, the chart תוכנית צמיחה on the whiteboard, יעדי הרבעון,
לוח מודעות, שעון נוכחות, קיוסק, תחנת החשמלית, the wall clocks and the framed prints — canvases drawn at run time (`work-kit.js` `decal`), never baked into a texture.
