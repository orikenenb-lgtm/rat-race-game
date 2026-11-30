# ASSETS — where every life-mode asset comes from

One table per asset: source, licence, the tools and versions that touched it, and what was changed. Nothing here is fetched
at run time from anywhere but this repository.

## 0. What changed on 2026-11-30 (branch `work/life-scene3d`)

The owner connected his **Meshy** account. Three kinds of generated assets came in, and everything that is shipped from them is
listed below with its source and what was done to it:

1. the hero — the same MakeHuman character, **re-skinned by Meshy's auto-rigger to its 24-bone biped skeleton** (§1), with
   ten library animation clips, of which the tracks of nine are shipped in one small file (§1.1);
2. two cast members — the shop owner as a woman and as a man — each with its own model and its own tracks (§3);
3. ten props of the shop scene (§4).

**Licence line for everything generated with Meshy** (as given by the project lead; it is NOT asserted here to be any
particular licence): *generated with the owner's Meshy account; usage rights per his plan terms — to be confirmed by the
owner before public release.* The base mesh, textures and clothes of the hero are still the MakeHuman assets of the table
below (CC0); only the skinning and the motion are Meshy's.

## 1. The hero (`assets/lifesim/hero/`)

| File | Bytes | What |
|---|---|---|
| `hero.glb` | 989,376 | run-time character, high and medium tiers (35,199 triangles, 19,434 vertices, 24 bones) |
| `hero-lo.glb` | 883,448 | same mesh, smaller textures — the low tier |
| `hero-anims.glb` | 240,652 | ONLY the animation tracks of nine clips: bone rotations and the position of the hips. No mesh, no texture, no skin |
| `hero.json` | 21,897 | the manifest the tool writes: sizes, SHA-256, and what was measured on every clip |
| `hero-card.webp` | 6,496 | 360×540 still of the model — the 2D card (taken before the re-rig; the look is unchanged) |

Source of the re-rig and the clips (not in the repository): `rigged.glb` (6,443,296 bytes, SHA-256
`397038e78dca152e…`) and one GLB per clip, each a whole copy of the model with one animation
(66,052,152 bytes for the ten). Produced with the owner's Meshy account:
rigging task `01a22ce1-c66f-7671-8641-1aecbf1eb99f` (5 credits), ten animation tasks (3 credits each), Meshy CLI 0.4.0,
2026-11-30. Licence: *per the owner's Meshy plan terms; to be confirmed by the owner before a public release.*

### 1.1 The clips (`hero-anims.glb`) — what the tool did and measured

`tools/lifesim-hero-asset.mjs <dir>` reads `rigged.glb` and the ten clip files and writes the three hero files. For the clips:
the bone names of every file are checked against `rigged.glb`; scale tracks and the translation tracks of every bone but the
hips are dropped after checking that they never move (the clip files carry a constant offset of up to
1.7 cm at `RightUpLeg` against the rest pose of `rigged.glb`; it is dropped with them);
every track is put on one 30-per-second grid; **each clip is turned so that its mean head direction is +Z** (the library clips
stand at their own angle to the root — `talk` was 49.7° off) and **moved so that its hips are centred on the rest position**
(after the turn `talk` stood about 0.3 m to the side; a cross-fade would have slid the whole body); `sit_down` starts at the
centre, the seat is where it ends, `stand_up` is brought back to the centre along its length; keys are thinned to 15 per
second and rotations stored as normalised 16-bit quaternions.

| Clip in the game | Source file · Meshy name | Shipped | Turned by | Loop |
|---|---|---|---|---|
| `walk` | walk.glb · Casual_Walk | 4.2 s, 64 keys (15/s) | -2.3° | loop, gap 0° |
| `sit_down` | stand_to_sit.glb · Stand_to_Sit_Transition_M | 4.767 s, 73 keys (15/s) | -3.7° | once |
| `sit_idle` | sit_idle.glb · Chair_Sit_Idle_M | 10.7 s, 162 keys (15/s) | -0.4° | loop, gap 0.19° |
| `stand_up` | sit_to_stand.glb · Sit_to_Stand_Transition_M | 6.2 s, 94 keys (15/s) | -0.5° | once |
| `talk` | chat.glb · Stand_and_Chat | 5.2 s, 79 keys (15/s) | -49.7° | loop, gap 0° |
| `listen` | listen.glb · Listening_Gesture | 9.367 s, 142 keys (15/s) | -2.2° | loop, gap 0.3° |
| `phone` | phone.glb · Phone_Call_Gesture | 10.067 s, 152 keys (15/s) | 1.2° | loop, gap 0.41° |
| `agree` | agree.glb · Agree_Gesture | 4.067 s, 123 keys (30/s) | -4.6° | once, window [0.23, 4.3] s of the source |
| `confused` | confused.glb · Confused_Scratch | 3.7 s, 112 keys (30/s) | 3.8° | once, window [0.3, 4] s of the source |

- **`walk` has no root motion** (the hips travel [0.003, 0] m over the clip — it is an in-place walk; the check and the
  strip are still in the tool). The speed its feet imply is **0.66 m/s** at 1× (forward kinematics of both feet, the lower
  one taken as planted); the game plays it at 1.5× for 1.0 m/s. The delivered clip did not close on itself
  (6.17° between its last and first key): the gap is blended away over its last 8 source keys.
- **The library "Idle" is measured and NOT shipped** (4.033 s; hips turned about 40° away from the head, knees bent — a wary
  half-crouch, not someone standing in a shop). The game's idle is the calm upright `listen` clip at half speed.
- `agree` and `confused` are 13 s and 11.5 s performances; only one restrained beat of each is shipped (the windows in the
  table), at the full 30 keys per second because they are the fastest motion in the set.

What the Meshy auto-rig changed in the model, and what it costs — see `04-VISUAL-3D.md` §12.6 (no finger bones any more, 24
bones instead of 53; the eyebrow / eyelash cards came back OPAQUE and are set to BLEND again by the tool; the teeth and tongue
are removed again).

### Sources and licences

| Part | Source | Licence | Checked |
|---|---|---|---|
| Body mesh, skin texture, eyes, eyebrows, eyelashes, teeth, tongue, shoes, the 53-bone "game_engine" rig | MakeHuman core / system assets (pack `makehuman_system_assets`) | CC0 | pack list below, read 2026-11-30 |
| Hair `culturalibre_hair_05` | MakeHuman asset pack `hair01` | CC0 | same |
| Polo `namuhekam_male_polo_shirt` | MakeHuman asset pack `shirts01` | CC0 | same |
| Trousers `cortu_cargo_pants` | MakeHuman asset pack `pants01` | CC0 | same |
| Assembling, fitting, export | Blender + the MPFB 2 add-on | MPFB 2 is GPL — **a tool only**; no MPFB code is shipped, and the add-on's licence does not attach to the exported mesh | — |

Pack list: <https://static.makehumancommunity.org/assets/assetpacks/index.html>. On 2026-11-30 that page lists
`makehuman_system_assets` under "System assets and materials for system assets, shared under CC0" and `hair01`, `shirts01`,
`pants01` under "Mesh assets shared under CC0". The same page also has CC-BY sections — none of the four packs is in them.

What was **not** verified in this run: which pack each individual file came from. That mapping is the build record handed
over with the export (the Blender file is not in the repository); the material names inside the GLB
(`hero.culturalibre_hair_05`, `hero.namuhekam_male_polo_shirt`, `hero.cortu_cargo_pants`) agree with it. The eyebrow, eyelash,
eye, shoe, teeth and tongue pieces are assumed to be MakeHuman system assets because of their MakeHuman names
(`eyebrow003`, `eyelashes02`, `high-poly`, `shoes04`, `teeth_base`, `tongue01`) — confirm in the Blender file before release.

CC0 needs no attribution; the sources are named in `ATTRIBUTION.md` anyway.

### The export that came in (not in the repository)

`hero.glb`, 5,869,464 bytes, SHA-256 `93132901ec1b2053f52011b0dcc2d6ebcf8047fd3890f6d5167f58a371f3d04b`, written by "Khronos glTF Blender I/O v5.2.40".
45,082 triangles in 10 meshes, one skin of 53 joints, **no animation, no morph targets**, rest pose = A-pose,
11 PNG textures (4,259,278 bytes), every material `alphaMode: BLEND` and double sided,
`KHR_materials_clearcoat` with factor 0.

| Mesh | Triangles | Vertices | Material |
|---|---|---|---|
| base | 22,148 | 11,911 | hero.body |
| cargo_pants | 392 | 232 | hero.cortu_cargo_pants |
| hair_05 | 4,948 | 2,604 | hero.culturalibre_hair_05 |
| eyebrow003 | 192 | 124 | hero.eyebrow003 |
| eyelashes02 | 368 | 250 | hero.eyelashes02 |
| high-poly | 2,040 | 1,076 | hero.high-poly |
| Polo_t-shirt | 4,106 | 2,349 | hero.namuhekam_male_polo_shirt |
| shoes04 | 3,320 | 1,846 | hero.shoes04 |
| teeth_base | 7,120 | 4,494 | hero.teeth_base |
| tongue01 | 448 | 253 | hero.tongue01 |

| Texture | Size | Type | Bytes |
|---|---|---|---|
| young_lightskinned_male_diffuse | 1024×1024 | image/png | 1,115,166 |
| cargo_pants_diff | 1024×1024 | image/png | 32,925 |
| hair_05 | 1024×1024 | image/png | 20,719 |
| eyebrow003 | 512×512 | image/png | 92,174 |
| eyebrow003 | 512×512 | image/png | 64,875 |
| eyelashes02 | 512×512 | image/png | 124,911 |
| brown_eye | 1024×1024 | image/png | 610,817 |
| Polo_Base_Color | 1024×1024 | image/png | 20,719 |
| shoes04_diffuse | 1024×1024 | image/png | 714,208 |
| teeth | 1024×1024 | image/png | 837,345 |
| tongue01_diffuse | 1024×1024 | image/png | 625,419 |

Found while inspecting (each one is handled by the pipeline step named in the next section):
- `hair_05` and `Polo_Base_Color` are the same flat white image; `cargo_pants_diff` is white with an alpha mask that covers
  every triangle → three textures that carry no information.
- The eyebrow "normal map" is a black image with alpha — not a normal map.
- `shoes04_diffuse` is a black leather shoe; the look chosen by the owner is an off-white shoe (in Blender a shader override).
- The eye mesh has an outer cornea shell (980 of 2,040 triangles) mapped to a transparent texel.
- Teeth + tongue are 7,568 triangles and 1.46 MB of textures behind a mouth that cannot open (no jaw bone, no morph target).
- The trousers are 392 triangles in total. The knees and the waistband are coarse.
- The polo in the export has a low standing collar and a jagged hem; the reference renders show a folded collar and a clean
  hem. The export does not match the render there — most likely modifiers (subdivision / solidify) that were not applied on
  export. This is an asset fix, not something the viewer can repair.

### What the pipeline does (`tools/lifesim-hero-asset.mjs`)

Tools: `@gltf-transform/core` + `/extensions` + `/functions` 4.5.1 (MIT), `sharp` 0.35.6 (Apache-2.0; libvips LGPL),
Node v22.23.5. They are build tools: installed outside the repository, never shipped, never installed by a test.

    LIFESIM_TOOLS=<dir with node_modules> node tools/lifesim-hero-asset.mjs <path to the Blender export hero.glb>

| # | Step | Lossy? | Effect |
|---|---|---|---|
| 1 | materials → `OPAQUE`, single sided (alpha cards: brows and lashes; double sided: hair, polo, trousers) | no | correct depth and sorting |
| 2 | remove the 3 flat textures, the fake normal map, the black shoe texture | shoe: **yes** (stitching detail gone; colour set by the viewer) | −0.86 MB |
| 3 | remove the cornea shell triangles | no (the viewer has no refraction) | −980 triangles |
| 4 | remove teeth and tongue (`--keep-mouth` keeps them) | no while the mouth cannot open — **must come back** with a jaw bone or morph targets | −7,568 triangles, −1.46 MB |
| 5 | remove `KHR_materials_clearcoat` (factor 0) | no | standard material instead of physical |
| 6 | textures → WebP (`EXT_texture_webp`): skin 1024² q90 (512² in the low file), eye 512² (256²), brows / lashes 512² (256²) lossless | **yes** (eye from 1024²; skin q90) | 4.26 MB → 160,188 B (54,256 B low) |
| 7 | `KHR_mesh_quantization`: normals 10 bit, UV 12 bit, weights 8 bit; positions stay float32 | negligible | −0.4 MB; one skin kept (quantised positions would give one skin per mesh) |
| 8 | trousers: the waistband's 58 vertices above the hem are pulled 11 % towards the body axis (eased in over 5 cm) | **yes** (shape of a part that is under the shirt) | waistband corners no longer poke through the hem. Cutting the hidden triangles instead was tried and rejected: it opened more bare skin when sitting |

Result: 5,869,464 → 1,002,856 bytes (17 %), 45,082 → 36,534 triangles.

| Run-time mesh | Triangles | Vertices |
|---|---|---|
| base | 22,148 | 11,911 |
| cargo_pants | 392 | 211 |
| hair_05 | 4,948 | 2,604 |
| eyebrow003 | 192 | 124 |
| eyelashes02 | 368 | 250 |
| high-poly | 1,060 | 552 |
| Polo_t-shirt | 4,106 | 2,189 |
| shoes04 | 3,320 | 1,722 |

Textures in `hero.glb`: young_lightskinned_male_diffuse 1024² 80,726 B, eyebrow003 512² 29,552 B, eyelashes02 512² 35,044 B, brown_eye 512² 14,866 B.
Textures in `hero-lo.glb`: young_lightskinned_male_diffuse 512² 23,050 B, eyebrow003 256² 10,756 B, eyelashes02 256² 15,332 B, brown_eye 256² 5,118 B.

WebP and quantisation are read by three.js r170's own `GLTFLoader` (already vendored); no Draco, meshopt or KTX2 decoder is
needed or shipped. `SkeletonUtils` is not vendored: there is one character and it is never cloned.

### What glTF does not carry (redone in `js/lifesim/view3d/character.js`)

- Skin: mix 60 % of the warm tint (0.62, 0.36, 0.24) over the skin texture — one `mix()` in the fragment shader.
- Eyes: iris darkened (×0.85) and desaturated (75 %), found by the saturation of the texel; plus a small emissive lift (0.16)
  because the real-time view has no bounce light inside the eye socket. The render's iris reads grey; here it reads dark
  brown — close, not identical.
- Flat colours as given: polo (0.80, 0.22, 0.08), trousers (0.05, 0.09, 0.19), shoes (0.82, 0.80, 0.76).
- **Deviation:** hair albedo is (0.045, 0.025, 0.012) × 1.6. With the exact value the hair reads black under ACES without
  the render's bounce light; ×1.6 gives the brown of the reference render.

## 2. Props of the QA scene

Phone, sheet of paper and stool are built in code (`js/lifesim/view3d/anim.js`) from boxes, a plane and cylinders. No files.

## 3. The cast (`assets/lifesim/cast/`)

A character is an entry of `CAST` in `js/lifesim/view3d/character.js`: a model file per tier, its own tracks file, its height
and the speed its walk clip implies. Clips are **not** shareable between characters (each has its own rest pose), so each
has its own tracks, put through the same steps as the hero's by `tools/lifesim-hero-asset.mjs --cast <file> <id>`.

| Entry | Files | Bytes | Triangles · height | Source (not in the repository) | Used for |
|---|---|---|---|---|---|
| `shop-owner-f` | `shop-owner-f.glb` + `shop-owner-f-anims.glb` (+ `shop-owner-f.json`) | 1,852,056 + 238,236 | 22,000 · 1.58 m | `char_shop_owner.glb` 2,262,884 bytes, SHA-256 `fb4b838f06a1208d…`, ten clips inside | the shop owner when `cast[].g` is `f` |
| `shop-owner-m` | `shop-owner-m.glb` + `shop-owner-m-anims.glb` (+ `shop-owner-m.json`) | 1,836,572 + 240,364 | 22,000 · 1.74 m | `char_man_mid.glb` 2,255,668 bytes, SHA-256 `928a17dbdaf730a8…`, ten clips inside | the shop owner when `cast[].g` is `m` |

Meshy text-to-3D → rigging → ten library clips (the producer's pipeline and task ids: `/home/claude/meshy_assets/MANIFEST.json`,
not in the repository). One baked 1024² WebP base-colour texture, one material, 24 joints. In the tool: the embedded
animations are taken out of the model file, normals / UVs / weights are quantised; the tracks get steps a–f of §1.1.
Their walk clips imply 0.572 and 0.675 m/s. Licence: *generated with the owner's Meshy account; usage rights per his plan
terms — to be confirmed by the owner before public release.* The other two cast files (`char_young_woman`, `char_young_man`)
are not used by this scene and are not copied.

## 4. Props of the shop scene (`assets/lifesim/props/`)

Copied unchanged from the producer's output (`/home/claude/meshy_assets/props/`): one mesh, one material, one baked 1024² WebP
base-colour texture (`EXT_texture_webp`), pivot at the base centre, metres, no Draco / Meshopt. Only the ten the scene uses
are in the repository (2,478,412 bytes of the 27 files / 8.4 MB produced). Licence, all ten: *generated with the owner's Meshy account;
usage rights per his plan terms — to be confirmed by the owner before public release.*

| File | Bytes | Triangles | Size (m) | Tier that fetches it | In the scene |
|---|---|---|---|---|---|
| `bench.glb` | 224,416 | 4,000 | 1.6 × 0.871 × 0.723 | medium, high | the bench of "a day of counting customers" |
| `street_lamp.glb` | 212,980 | 3,000 | 0.798 × 3.601 × 0.799 | medium, high | the street lamp |
| `small_table.glb` | 143,608 | 2,000 | 0.925 × 0.74 × 0.925 | medium, high | the table of the phone point |
| `bar_stool.glb` | 150,932 | 2,500 | 0.431 × 0.75 × 0.432 | medium, high | the seat next to it |
| `ledger_book.glb` | 205,196 | 1,499 | 0.34 × 0.165 × 0.192 | medium, high | the ledger on the counter |
| `wooden_crate.glb` | 233,316 | 1,999 | 0.6 × 0.315 × 0.414 | medium, high | the tired crate by the door while the shop is for sale |
| `moving_boxes.glb` | 102,640 | 1,200 | 0.575 × 0.9 × 0.416 | medium, high | the boxes of the day after the purchase (two places) |
| `hanging_sign.glb` | 168,516 | 2,500 | 0.9 × 0.787 × 0.15 | medium, high | blank; the text is drawn in the engine (למכירה / פתוח / סגור) |
| `potted_plant.glb` | 466,916 | 5,000 | 1.071 × 0.898 × 1.026 | high | dressing (two places) |
| `bicycle.glb` | 569,892 | 6,000 | 1.748 × 1.266 × 0.639 | high | dressing, against the neighbour's wall |

The LOW tier fetches none of them: every prop has a stand-in built from the component kit (`js/lifesim/view3d/kit.js`), which is
also what is on screen until a file arrives and what stays if it never does. Not used, and why: `shop_counter` (1.3 m; the
scene's counter is 2.6 m and carries four interaction points), `wall_shelf` (the shelves are the kit's because their goods are
instanced and counted — the fill level tells what the player knows), `shop_door` / `shop_window` / `awning` (they do not fit
the openings of the kit's wall, and their glass is opaque paint), `display_rack` (grade B). In the engine each prop's material
is made matte and multiplied by the shared tint `WORLD_TINT` (0.93, 0.89, 0.85), the same one the cast gets.
