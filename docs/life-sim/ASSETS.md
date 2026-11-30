# ASSETS — where every life-mode asset comes from

One table per asset: source, licence, the tools and versions that touched it, and what was changed. Nothing here is fetched
at run time from anywhere but this repository.

## 1. The hero (`assets/lifesim/hero/`)

| File | Bytes | What |
|---|---|---|
| `hero.glb` | 1,002,856 | run-time character, high and medium tiers (36,534 triangles, 19,563 vertices, 53 bones) |
| `hero-lo.glb` | 896,916 | same mesh, smaller textures — the low tier |
| `hero-card.webp` | 6,496 | 360×540 still of the 3D model, taken in the viewer itself (day light) — the 2D card |
| `hero.json` | — | written by the pipeline: every step, sizes, SHA-256 of the source and of both outputs |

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

## 3. The globe (`js/lifesim/globe/`, the "גלובוס" tab of `life.html`)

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
