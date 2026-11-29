# 04 — VISUAL / 3D: the human character and the environments in a browser

An honest technical plan. Nothing in this document has been built or measured yet; where a number appears it is a **budget to
validate**, not a result. Section 9 lists what cannot be promised.

## 1. Where we start

| Fact | Evidence |
|---|---|
| Renderer | three.js 0.170.0, self-hosted, WebGL 2 (`vendor/three/`, `ATTRIBUTION.md`). Only `GLTFLoader`, `OrbitControls`, `RoomEnvironment`, `BufferGeometryUtils` are vendored — no KTX2, Draco or meshopt decoder |
| Existing 3D | board cities and pawns built in Blender from scripts (`blender/build_*.py`); stylised, static; no skinned mesh and no `AnimationMixer` in `js/` |
| Quality tiers | `js/render/quality.js`: high / mid / low / auto (pixel ratio, shadows, decoration density) and a 2D mode (`js/render/board2d.js`) |
| Failure handling | reasons for falling back, context loss, slow load (`js/render/overlay.js`, `tests/stability_e2e.py`, `tests/fallback_reasons.test.mjs`) |
| Measurements so far | software rendering only (Chromium + SwiftShader; R3 §C). **No real-phone numbers exist in the repo** |
| This machine | 2 cores, no GPU, **no Blender installed**, no glTF tooling (`gltf-transform`, `gltfpack`, `toktx` absent) |

## 2. What quality is realistic

Target look: **naturalistic, lightly stylised** — real proportions and believable faces, simplified surfaces. Not photoreal.

Why not photoreal: convincing skin needs subsurface scattering, hair needs thousands of sorted transparent strands or cards,
and eyes need refraction; each is either missing from three.js' standard materials or too costly for a mid-range phone at
30 fps next to a UI. A near-photoreal face that falls short reads as "plastic skin and an empty look" — exactly what the
brief asks to avoid. A slightly stylised face stays pleasant at low detail and survives lower quality tiers.

| Aspect | Achievable on a mid-range phone (budget to validate) | Not achievable / not planned |
|---|---|---|
| Body | anatomically proportioned mesh, 8–18 K triangles by tier | muscle simulation, cloth simulation |
| Skin | PBR (albedo, normal, roughness), a warm rim light and a tuned tone curve to avoid the plastic look; 5–6 skin tones as texture variants | true subsurface scattering, pores at close-up |
| Face | 16–20 blend shapes: blink L/R, brow up / down, smile, frown, jaw open, 4 mouth shapes, squint, cheek; measured expressions mixed at ≤ 60 % | lip-sync to speech, wrinkles that form with expression |
| Eyes | separate eyeballs, a cornea highlight, look-at with limits and micro-saccades, blink every 2–6 s with jitter | refraction, wet lash line |
| Hair | modelled hair shells with alpha-tested edges, 6–8 styles | strand hair, physics |
| Clothes | separate skinned meshes on the same skeleton; the body under them is hidden by mask to prevent poke-through | cloth simulation, layered garments in any combination |
| Motion | idle with breathing and weight shift, sit, stand up, walk, type, carry a box, hand over, phone; cross-fades | full-body IK on uneven ground, motion matching |
| Ageing | bands at 18, 25, 35, 45, 55, 65: a blend-shape set + a texture variant + hair change, applied when a band is crossed (never every turn) | continuous ageing |
| Posture and mood | 3 idle variants (neutral, tired, proud) chosen from the state; subtle | any medical or psychological labelling |

Customisation offered to the player: 6–8 face presets (blend-shape mixes), skin tone, hair style and colour, 3 builds, outfit.
Appearance comes from its own random stream (`look`) or the player's choice and has **no** effect on the economy, on other
characters' trust, or on any roll. Clothes and the room change only through purchases and decisions recorded in the state.

## 3. Sources and licences

Rule: an asset enters the repo only with a line in `ATTRIBUTION.md` (what, version, source URL, licence, date fetched, the
file's hash) and its licence text under `vendor/` or `assets/lifesim/LICENSES/`. Nothing has been downloaded in this run.
No real person's likeness, scan or photo is used; faces are parametric mixes.

| Source | Use | Licence as read on 2026-11-29 | Notes |
|---|---|---|---|
| **MPFB 2 / MakeHuman** (Blender add-on) | base body mesh, skeleton, face and body shapes, base skins | Add-on code GPL (a tool, not shipped); the licence page states that all core assets are CC0 — https://static.makehumancommunity.org/about/license.html | That page does not itemise the core assets, and community asset packs carry their own terms (some CC-BY). Use core assets only, or record each pack. Confirm per file before the first import |
| **Quaternius — Universal Animation Library** | humanoid animations (sitting, locomotion, emotes) retargeted to our skeleton | CC0 on the pack's page; "a portion of the kit is completely free" — https://quaternius.com/packs/universalanimationlibrary.html | 120+ clips, GLB / FBX / Blend. Check that the clips we need are in the free part; record the version |
| **Poly Haven** | HDRIs for lighting / baking, PBR textures, a few props | CC0, no attribution required — https://polyhaven.com/license | Site content other than assets is not CC0 |
| **Own work in Blender** | all six environments, clothes, hair, props | project-owned (as today, `blender/`) | the default |
| three.js addons to vendor: `KTX2Loader` + Basis transcoder, `MeshoptDecoder` | compressed textures and geometry | three.js MIT; Basis Universal transcoder Apache-2.0; meshoptimizer MIT (to be confirmed from the vendored files' headers at import) | adds ≈ 250–500 KB loaded only with the 3D mode |
| **Mixamo** (Adobe) | **not used** | Adobe's FAQ allows use in games but forbids distributing the raw character or animation files — https://community.adobe.com/questions-696/mixamo-faq-licensing-royalties-ownership-eula-and-tos-589400 | This site is a public static repository: the files would be directly downloadable, which is the forbidden case |
| Ready Player Me, VRoid, paid marketplaces, AI-generated meshes | **not used** | terms not reviewed / style mismatch / cost needs owner approval | — |

## 4. Pipeline

```
Blender (MPFB base → our edits → clothes, hair → rig check → blend shapes → bake)        [needs Blender; see §8]
   └─ export glTF 2.0 (.glb): skeleton ≤ 60 deforming bones, ≤ 4 influences per vertex
       └─ gltf-transform: prune, weld, meshopt compression, KTX2 (UASTC for normal maps, ETC1S for albedo) or WebP fallback
           └─ assets/lifesim/char/{body,hair_*,outfit_*}.glb · anim/*.glb (clips only, shared skeleton)
               └─ js/lifesim/view3d/character.js: GLTFLoader + AnimationMixer, one skeleton, parts attached by name
```

- **Rig**: MPFB's game-engine style rig trimmed to ≤ 60 deforming bones; fingers reduced to 2 joints on the low tier.
- **Animation**: clips authored / retargeted in Blender onto that skeleton, exported once; the browser only plays and
  cross-fades. Procedural layers on top: breathing (spine and chest scale, 12–16 per minute), blink, gaze, small weight shift.
  Feet are pinned by keeping walk in place and moving the camera or the floor (no root-motion mismatch, so no sliding).
- **Scale and naming**: 1 unit = 1 m, character origin at the floor between the feet, +Y up, facing +Z; names
  `char_<part>_<variant>_lod<n>`, `env_<scene>_<object>`; every prop's pivot at its base centre.
- **Environments**: built from Blender scripts like today; lighting baked into lightmaps (one 1024² or 2048² atlas a scene);
  only the character casts a real-time shadow, onto a shadow-catcher plane; repeated objects are instanced; props tell the
  story (an old PC, moving boxes, a contract on the table, a stall before opening) and are switched by the view model.

## 5. Scenes of the first path

| Scene id | Used for | Story props driven by state |
|---|---|---|
| `room-family` | status screen when living at home | bed, desk, old PC; the room improves only by purchases |
| `room-rent` | status screen when renting; "first apartment" | boxes on moving month, bare walls first |
| `work-service` / `work-trade` / `work-office` | the job (one built first: `work-service`) | uniform, tools |
| `street` | month transition, meetings with the friend | season from the seed |
| `bank-desk` | loan and advisor sheets | the contract appears when an offer is open |
| `first-business` | the stand, before and after opening | stock level, the queue |

Only one scene is alive at a time. Leaving a scene disposes its geometry, textures and render targets
(`renderer.info.memory` must return to the baseline; tested by switching 20 times).

## 6. Budgets (to validate on real devices, then freeze in `tests/perf_budgets.json`)

| | Low (economy) | Mid (phones) | High (desktop) |
|---|---|---|---|
| Character triangles (with hair and clothes) | 8 K | 18 K | 30 K |
| Character textures | 1 × 1024² set | 2 × 1024² | 2 × 2048² |
| Blend shapes active | 6 | 16 | 20 |
| Scene triangles | 60 K | 150 K | 300 K |
| Draw calls | ≤ 60 | ≤ 100 | ≤ 180 |
| Real-time shadows | none (blob) | character only, 1024 | character + key props, 2048 soft |
| Pixel ratio cap | 1 | 1.5 | 2 |
| GPU texture memory | ≤ 48 MB | ≤ 96 MB | ≤ 192 MB |
| Download: character / scene / shared clips | ≤ 1 MB / ≤ 1.5 MB / ≤ 0.6 MB | ≤ 1.5 / ≤ 2.5 / ≤ 1 MB | ≤ 2.5 / ≤ 4 / ≤ 1 MB |
| Frame-rate goal | playable stills + light motion | 30 fps steady | 60 fps |

LOD: three character LODs generated in the pipeline; scene LOD only for the street. Loading is progressive: the UI is usable
first, then a still image of the scene, then the 3D scene, then the character; a decision never waits for a model.

## 7. 2D fallback and the economy tier

For a device with no WebGL 2, a software renderer, or the player's choice ("מצב חסכוני"):

- a **portrait** of the same character (face preset, skin tone, hair, outfit, age band) and a **still** of each scene,
  rendered in Blender from the same assets at build time, shipped as WebP;
- the same screens and information; expression and posture switch between 3 pre-rendered variants;
- the globe is replaced by the country list with the same cards.

Because the stills come from the same models, the two modes look like one game, and the low tier is never a placeholder.
The detection reuses `js/render/quality.js` and the reasons in `js/render/overlay.js`.

## 8. The character test scene (brief §8)

`js/lifesim/view3d/lab.js`, opened with `?ff=lifesim&lab=character` (never linked from the game):

| Control | Options |
|---|---|
| Camera presets | face close-up (0.6 m) · bust · full body · three-quarter walk-by; fixed positions so screenshots compare |
| Lighting | daylight HDRI · interior warm key + cool fill · overcast |
| State | rest (idle + breathing + blink + gaze) · walk · sit ↔ stand · each action clip |
| Face | each blend shape 0–100 %; the named expressions (שמחה, גאווה, ספק, אכזבה) at their capped values |
| Variants | face presets, skin tones, hair, builds, outfits, age bands, LOD 0–2, quality tier |
| Readouts | triangles, draw calls, textures, GPU memory (`renderer.info`), frame time (median and 95th percentile over 10 s) |

Checklist run for every character build (results stored as screenshots + a JSON of the readouts under
`docs/life-sim/shots/charlab/<build>/`): elbows, knees, shoulders and wrists at extreme poses · clothes through skin in every
clip · foot sliding in walk · shadow acne and peter-panning · hair edges against bright and dark backgrounds · eye direction,
eyelid cover and highlight · every expression at full value and at its cap · the three postures · each age band.
An automated pass (`tests/lifesim_charlab_e2e.py`) takes the fixed-camera screenshots and fails on missing parts, a NaN
bounding box, or a readout above budget; the visual judgement stays with a human reviewer.

## 9. What cannot be promised

1. **Photorealism or film quality** — not on phones in a browser; the target is naturalistic and lightly stylised.
2. **Any frame rate on a real phone** — until a real phone is measured. This environment renders in software; numbers from it
   say nothing about a phone. The brief's 30 / 60 fps are goals; the report will name the devices actually tested.
3. **That the first character will look good** — MPFB gives a correct human base, not an art-directed one. It needs an art
   pass (face presets, skin, hair, clothes) and review rounds; the first build may be rejected in the lab.
4. **Building the character on this machine as it is** — there is no Blender and no GPU here. Options: install Blender here
   (free, about 350 MB; CPU-only baking is slow but works for 1024² maps) or run the Blender steps on the owner's PC.
5. **Free combination of clothes and hair with zero poke-through** — outfits are authored sets; mixing is limited to tested pairs.
6. **A globe with real borders at full detail on low-end phones** — the globe uses simplified country shapes (Natural Earth
   1:110m; its licence is to be confirmed and recorded at import — not checked in this run) with a list alternative that is always available.
7. **Licence certainty before import** — the table in §3 is what the sources' pages said on 2026-11-29; each file is checked
   again when it is fetched, and anything unclear is replaced by own work.

## 10. Order of work

1. Lab scaffold with a stand-in mannequin made in code (proves loading, tiers, readouts, disposal) — no assets needed.
2. Tooling decision (§9.4), then base character v0 through the whole pipeline at the low tier; lab checklist.
3. 2D portrait + still pipeline from the same model.
4. `room-family` and `work-service`; then idle, sit, walk, type.
5. Face presets, skin tones, hair, three outfits; age band 18 → 25.
6. Real-device measurement, budgets frozen, remaining scenes.
