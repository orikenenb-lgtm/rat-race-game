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
