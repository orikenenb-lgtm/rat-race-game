# 04 — VISUAL / 3D: the human character and the environments in a browser

An honest technical plan. In sections 1–10 nothing has been built or measured; where a number appears there it is a
**budget to validate**, not a result. Section 9 lists what cannot be promised. **Section 11 is the first feasibility proof**
(one character, built and measured — on a software renderer, not on a phone).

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
| Download: character / scene / shared clips | ≤ 1 MiB / ≤ 1.5 MiB / ≤ 0.6 MiB | ≤ 1.5 / ≤ 2.5 / ≤ 1 MiB | ≤ 2.5 / ≤ 4 / ≤ 1 MiB |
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

## 11. Feasibility proof — what exists and what was measured (branch `work/life-3d`, 2026-11-30)

Sections 1–10 above are the plan. This section is the first thing actually built: one character in the browser, lit, with a
camera, moving. No environment yet. Everything here was run; where a number is not a real-device number it says so.

### 11.1 What exists

| Piece | Where |
|---|---|
| Asset pipeline (inspect, optimise, manifest) | `tools/lifesim-hero-asset.mjs` → `assets/lifesim/hero/hero.glb`, `hero-lo.glb`, `hero.json`; sources and licences in `ASSETS.md` |
| Viewer (load + progress + failure, materials, lights, shadow, tiers, 2D card, context loss, pause, dispose, readouts) | `js/lifesim/view3d/viewer.js`, `character.js`, `quality.js`, `fallback.js` |
| Procedural animation (stance, idle, walk, turn, sit / stand, six gestures, blending) | `js/lifesim/view3d/anim.js` |
| QA scene | `life-qa.html?ff=lifesim` (`qa-boot.js` gate → `qa.js`), `css/lifesim-3d.css` |
| Tests | `tests/lifesim_3d_e2e.py` (browser), `tests/lifesim_view3d.test.mjs` (Node) |

The viewer imports three.js (vendored r170: core, `GLTFLoader`, `OrbitControls`) and its own files only. It is **not wired
into `life.html`**: the 2D mode fetches no 3D file (asserted by the suite), and a normal lobby load fetches nothing of it.
The module name in §8 (`lab.js`, `?lab=character`) was replaced by a page of its own, `life-qa.html`.

### 11.2 The asset

5,869,464 bytes / 45,082 triangles in → **1,002,856 bytes / 36,534 triangles**
(`hero.glb`) and 896,916 bytes (`hero-lo.glb`). Against the budgets of §6: the character is **over the triangle
budget** of every tier (36,534 vs 30 K high / 18 K mid / 8 K low — there are no LODs yet, every tier draws the
same mesh) and **inside the download budget** (1.0 MB vs ≤ 2.5 / 1.5 / 1 MB; the low file is 0.86 MB).
Texture memory (estimate, RGBA8 + mips): 9.36 MB high / medium, 2.36 MB low — far inside §6.
One skinned mesh set of 8 draw calls, one skeleton of 53 bones, no morph targets, no baked clips.

### 11.3 Materials, colour, light

Linear workflow, ACES filmic tone mapping, sRGB output (`renderer.outputColorSpace`), exposure per light preset. Standard
(metal-rough) materials only — no clearcoat, no environment map, no post-processing. The two Blender node tweaks glTF does
not carry are redone in the fragment shader (skin tint, iris) — `ASSETS.md` lists them and the one deliberate deviation
(hair albedo × 1.6). Lights: a warm key (the only shadow caster), a cool fill, a rim from behind, a hemisphere; two presets
(`day`, `interior`). Contact: two blob shadows under the feet in every tier (they follow the planted feet and fade as a foot
lifts) + one PCF-soft shadow map from the key on high (2048², the character also receives it) and medium (1024², floor only).
The backdrop is a plain studio (floor disc + fog only at its far edge). Nothing is hidden behind an effect.

Compared with the reference renders (`_lifesim_assets_src/renders/hero_s2_*.png`), looked at side by side: same character —
face, hair clumps, polo / trousers / shoes colours, proportions. Differences that remain: the render's light is softer and
brighter (path-traced bounce light); iris reads dark brown here, grey there; **the polo's collar and hem differ because the
export differs from the render** (see `ASSETS.md`); skin has no subsurface scattering and no normal map, so it is flatter.

### 11.4 Quality tiers

| | high | medium | low | light alternative |
|---|---|---|---|---|
| Pixel-ratio cap | 2 | 1.5 | 1 | — |
| MSAA | yes | yes | no | — |
| Shadow map | 2048², character receives | 1024², floor only | none (blobs) | — |
| File | `hero.glb` (1024² skin) | `hero.glb` | `hero-lo.glb` (512² skin) | `hero-card.webp` (2D card) |
| Anisotropy cap | 8 | 4 | 1 | — |

Automatic pick (`quality.js` `autoTier`, checked in Node): no WebGL 2 → the 2D card; software renderer or data saver → low;
≤ 2 GB or ≤ 2 cores → low; phones → medium (low under 4 GB); desktop → high with ≥ 8 GB and ≥ 6 threads, else medium. In
`auto` the viewer also measures: a median frame above 45 ms over 2.5 s steps one tier down (never up, never to the card by
itself). **The measuring rule has not been exercised by a test**: on this machine `auto` starts at low, which has no tier
below it. The thresholds are guesses until a real phone is measured.

Fallbacks, each tested: no WebGL / the player's choice → the 2D card; context lost → the card at once, the 3D view returns
when the browser restores the context (seven loss / restore rounds, six of them straight after starting a clip); model not delivered → the card with "try again";
three.js not delivered → the page says so. Hidden tab → the loop stops. Reduced motion → no ambient motion, camera presets
cut instead of moving, an unmoving view is not redrawn (0 frames in 1.5 s); a clip the player asks for still plays.
Closing the viewer disposes geometries, materials, textures, the skeleton's bone texture, decoded bitmaps and the shadow
map, and releases the WebGL context.

### 11.5 Measurements — SOFTWARE RENDERING, not a phone

Machine: a cloud container, 2 CPU cores, **no GPU**. Browser: Chrome for Testing 153.0.8010.12, headless.
WebGL renderer string: `ANGLE (Mesa, Vulkan 1.4.335 (llvmpipe (LLVM 20.1.2 256 bits) (0x00000000)), llvmpipe)` — Mesa llvmpipe behind ANGLE, i.e. every pixel is shaded on the CPU. (The suite asks
for SwiftShader like the other suites; this is what the browser reports it actually used.) The "390×844" rows are a desktop
browser with that viewport and a device pixel ratio of 3 — **an emulation, not a phone**. Frame time here is dominated by
pixel count, so it says something about relative fill cost between tiers and nothing about any real device.

| Viewport | Tier | Canvas px | Draw calls¹ | Triangles¹ | Geometries / textures² | Texture + shadow memory³ | Idle: frame avg / p95 | Walk: frame avg / p95 | Model fetch + parse⁴ | First frame⁵ |
|---|---|---|---|---|---|---|---|---|---|---|
| 390x844 (DPR 3) | high | 692×1046 | 17 | 72,560 | 11 / 7 | 9.36 MB + 16.00 MB | 138 / 183 ms (7 fps) | 132 / 167 ms (8 fps) | 90 ms | 345 ms |
| 390x844 (DPR 3) | medium | 519×784 | 17 | 72,560 | 11 / 7 | 9.36 MB + 4.00 MB | 77 / 100 ms (13 fps) | 75 / 100 ms (13 fps) | 69 ms | 245 ms |
| 390x844 (DPR 3) | low | 346×523 | 11 | 36,586 | 11 / 6 | 2.36 MB + 0.00 MB | 18 / 33 ms (57 fps) | 17 / 17 ms (60 fps) | 70 ms | 214 ms |
| 1280x800 (DPR 1) | high | 588×576 | 17 | 72,560 | 11 / 7 | 9.36 MB + 16.00 MB | 93 / 117 ms (11 fps) | 88 / 117 ms (11 fps) | 118 ms | 374 ms |
| 1280x800 (DPR 1) | medium | 588×576 | 17 | 72,560 | 11 / 7 | 9.36 MB + 4.00 MB | 79 / 100 ms (13 fps) | 73 / 100 ms (14 fps) | 96 ms | 332 ms |
| 1280x800 (DPR 1) | low | 588×576 | 11 | 36,586 | 11 / 6 | 2.36 MB + 0.00 MB | 21 / 33 ms (47 fps) | 19 / 33 ms (52 fps) | 84 ms | 261 ms |

¹ per frame, shadow pass included (`renderer.info.render`, reset by hand each frame). ² `renderer.info.memory`.
³ an estimate (RGBA8 + mip chain; the shadow map as 4 bytes per texel) — WebGL does not report real use.
⁴ from localhost; no network in it. ⁵ from creating the viewer to the first drawn frame, modules already loaded.

Bytes on the wire for the QA page with nothing cached, uncompressed (the test server does not compress; GitHub Pages serves
JS with gzip / brotli, GLB as is): model 1,003,156 (low: 897,216), scripts 969,434 of which three.js core 691,948,
everything 2,124,156. The lobby already ships the same three.js file, so a player who opened a board has it cached.

Machine-independent numbers: draw calls 11 (no shadow map) / 17 (with), triangles 36,586 / 72,560 per frame,
11 geometries, 7 textures (6 low), 8 shader programs.

Memory over open / close cycles (Chrome, forced GC, `performance.memory`): JS heap after each of 10 closes
[4.64, 5.12, 5.29, 5.32, 5.41, 5.43, 5.46, 5.46, 5.77, 5.79] MB. `renderer.info` after every re-open equals the first open. A 30-cycle run during development flattened
at about 5.9 MB (+0.03 MB over the last ten cycles). The first cycles grow by about 1 MB (JIT and module state), then it holds.

### 11.6 Animation — one method, measured

Locomotion is code-driven only (no root motion anywhere): the code moves the character's position and yaw; a foot on the
ground keeps its **world** position until its next step; the legs are solved by two-bone IK from the hips to those feet, the
arms by the same solver to hand targets given relative to the shoulders. Start and stop are speed ramps
(1.5 m/s² up, 1.7 m/s² down, top speed 1.15 m/s); turning in place uses the same stepping rule (a foot steps when it is more
than 5.5 cm or 14° from where it should be). All layers are blended as one pose before it is applied, with eased weights
(0.38 s in, 0.5 s out), so switching clips cross-fades.

| Measured (fixed 1/60 s steps, `tests/lifesim_3d_e2e.py` section `clips`) | Value |
|---|---|
| Foot sliding: horizontal travel of the contact point (ball of the foot; ankle while the toes are still up) per stance, over 35 steps / 4.226 m | mean **5.74 mm**, worst **21.3 mm** |
| of which by design | the heel-to-toe roll moves the ankle about the heel for ~0.1 s after touchdown (up to ~14 mm at the ankle); a planted ball does not move |
| Largest pelvis drop needed for a foot to reach the floor | 9 mm |
| Largest change of a main bone's per-step rotation from one step to the next, all 11 clips played through | 6.28° (calf_l) — at toe-off; pelvis 3.64 mm |
| Same, 15 clips interrupted mid-way one after another | 4.42° (foot_r); pelvis 2.63 mm |
| Fastest single-step rotation | 7.91° (lowerarm_r) = 475°/s |

The suite's limits (mean < 15 mm, worst < 40 mm, step-to-step change < 9°) are regression fences around these values, not
quality targets. A step-to-step change of about 6° is a change of angular speed, not a jump in position; it is still a small
visible "kick" of the trailing knee at toe-off.

### 11.7 Honest verdict

**Holds up:** the relaxed stance from the A-pose; idle (breathing, weight shift, small head motion) — the character does not
look frozen from the neck down; the walk reads as a walk at game distance, the feet stay where they land, starting, stopping
and the turn in place do not skate; sitting down and getting up are continuous and the seated pose is believable from the
front and three-quarter views; every gesture is legible; no transition pops.

**Reads as robotic or wrong** (looked at in the screenshots under `/home/claude/audit/shots/life-3d/`):
- **The face is frozen.** No blinking, no mouth movement, no expressions, no change of eye direction — the export has no
  morph targets, no jaw bone and no eye bones, so none of these can be done in code. "Talking" is a closed mouth with a
  moving hand. Head micro-motion softens it; it does not replace it. This is the largest gap to brief §7 ("מצמוץ", "הבעות
  פנים מדודות", "מבט קפוא").
- **Walk:** arm swing, pelvis sway and bob are sine waves locked to the step — even and weightless; no follow-through in the
  shoulders, wrists or head; the foot lands almost flat (11° toe-up) instead of rolling from the heel; the trailing heel
  lifts up to ~39° just before toe-off; the knees never fully straighten (kept ≥ 14° to stay away from the IK singularity),
  which looks slightly crouched; cadence is perfectly regular. The steps of the turn in place look like marking time.
- **Sit / stand:** an eased path with a forward lean — no hand support, no settling of weight, no overshoot; the hands glide
  onto the thighs and their fingers sink into the trousers.
- **Gestures:** hand targets with sine "beats" — animatronic. Wrists are not oriented to the task: the phone and the sheet
  are props placed at the hand, not gripped; thumbs pass through the sheet. All fingers share one curl value.
- No secondary motion anywhere: hair is a rigid cap, clothes are skinned only.

**Visual defects seen** (asset, skinning or shading — not animation):
- Shoulders: with the arms down, the sleeve's seam stands up as a ridge (the mesh was bound in an A-pose with the arms ~45°
  out; the sleeve cap follows the upper arm).
- Polo: low standing collar and uneven hem (export ≠ render); when seated the back hem crumples and pokes.
- Trousers (392 triangles): faceted at the hips, crotch and knees in every bent pose; **when seated a strip of bare skin
  shows between the hem and the trousers at the front**; a few small skin specks at the sides of the waist in some walk
  frames (the price of tucking the waistband under the hem); without the tuck the waistband pokes through the hem.
- Eyes: dark iris with no cornea highlight (the cornea shell is removed — no refraction in this viewer), fixed stare.
  Eyebrows / lashes are alpha cards without depth write: fine in every shot taken, unverified against hair at grazing angles.
- Skin: one albedo texture, no normal map, no subsurface scattering — flat under the key light; a visible shading step
  along the jaw / neck in the face close-up.
- Mouth interior is removed (it cannot open). Hands were only looked at in the relaxed and gesture poses, not at extremes.
- Shadows: blob shadows are ellipses, not shoe-shaped; on medium the character does not shadow itself.
- Not inspected: armpits and elbows at extreme angles, the sole of the shoes, the model under grazing rim light.

### 11.8 What must be measured on the owner's real phone (nothing below has been)

Open `life-qa.html?ff=lifesim` on the phone (Chrome on Android or Safari on iOS; note model, OS, browser version), then:
1. Which tier `auto` picks, and the renderer string in "מדדים".
2. For each of high / medium / low, idle and during "הליכה", after 30 s: frames per second, frame time average and
   95th percentile, canvas size and pixel ratio. Target of brief §26: a steady 30 fps on the tier the phone ends up on.
3. Time from tapping the link to the first drawn frame, on Wi-Fi and on mobile data, first visit and second visit.
4. Whether `auto` steps down by itself when started on a tier that does not hold (set high, then choose auto).
5. Ten minutes on "הליכה" at the chosen tier: does the frame rate fall (thermal throttling), does the phone get hot.
6. Battery drop over those ten minutes; and the same with "הפחתת תנועה" on (the view should stop redrawing).
7. Switch to another app for a minute and come back; lock and unlock; rotate the phone: does the view return, does it
   show the card and recover after a context loss.
8. Open and close the view 10 times ("לסגור את התצוגה" / "לפתוח את התצוגה"): does the tab reload or slow down.
9. Pinch zoom and one-finger orbit: do they feel right, does the page scroll instead of the camera anywhere.
10. Does the 2D card ("תצוגה קלה") look like the same character.
A desktop with a real GPU should be measured the same way for the 60 fps goal.

### 11.9 Next asset fixes (in Blender, in this order)

1. **Morph targets** for blink (both eyes), a few mouth shapes (open, wide, narrow, closed-smile) and brows up / down — or a
   jaw bone + eyelid bones. Without them the face stays frozen. Bring teeth and tongue back then, at a few hundred triangles.
2. **Eye bones** (or separate eye objects) for gaze direction.
3. **Apply the modifiers on export** so the polo's collar and hem match the render; re-check the trousers' rise so the
   shirt covers them when seated; replace the 392-triangle trousers with a version that has loops at knees and hips.
4. **Re-bind or correct the shoulders** for an arms-down pose (corrective shape or a sleeve weight pass).
5. **LODs** to meet §6: about 18 K and 8 K triangles (the body is 22 K of the 36.5 K; hair 4.9 K; polo 4.1 K; shoes 3.3 K).
6. **Texture atlas**: one 1024² (or 2048²) atlas for skin + eyes + brows / lashes → one material less per part, fewer draw
   calls; add a skin normal map and a roughness map.
7. A few seconds of **captured or hand-keyed motion** for walk and sit as baked clips; the procedural layer then becomes what
   it is good at — foot planting, look-at, gestures on top — instead of the whole performance.

## 12. The reference scene in 3D — "הזדמנות עסקית — חנות ראשונה" (branch `work/life-scene3d`, 2026-11-30)

This section replaces what §11 says about the animation and the rig (the hero now moves by library clips on a Meshy
skeleton) and adds the first environment. Everything measured here was measured on **software rendering**
(`ANGLE … llvmpipe`): it tells which tier costs more, never how a phone runs. No phone has been measured.

### 12.1 What exists

| Part | File | What it is |
|---|---|---|
| Stage | `js/lifesim/view3d/stage.js` | one canvas: the environment, the hero, the owner, a fixed camera with four frames, tap-to-move, keyboard, the interaction points, entry and exit beats, context loss, pause, dispose |
| Environment | `env-shop.js` | `street-shop` in metres: a 6 × 5 m shop, 3 m ceiling, a 3 m pavement, a road, two neighbours; anchors, floor and furniture rectangles, camera frames and the camera box, the dressings |
| Kit | `kit.js` | door, window frame, shelf, counter, till, chair, table, crate, street lamp, ceiling lamp, awning, bench, tree, fridge, cabinet, shutter, sign board; merged vertex-coloured geometry, instanced goods and contact blobs; `loadProp` for the generated props |
| Navigation | `nav.js` | pure: a 0.2 m grid over floor rectangles, A* without corner cutting, string pulling, `los()` |
| Cast | `character.js` (`CAST`, `loadCast`) | a character = model per tier + its own tracks + height + walk speed; the hero is the entry `hero` |
| Motion | `anim.js` | nine library clips cross-faded; code-driven locomotion; procedural turn, document, nod, look |
| On the page | `ui/views/scene.js` (+ three hooks in `ui/main.js`) | the slot, the loading / failure / leaving states, the settings, and the one dynamic import |

The stage never sees the game state. It gets `game.sceneView(state)` and the flow state, and reports one thing: "the player
chose the action with this id" — which runs through the same function as the button of that entry (`runAction`).
One deliberate reading of the contract: the bargaining point (`pt-offer`, bound to the first offer step) opens the list of
offers instead of proposing that first amount — a point must not pick a price for the player.

### 12.2 The place tells what the player knows — and no more

`dressOf(view)` is a pure function of the scene view: the shelves are filled by the monthly turnover the player KNOWS (the
checked figure, else the middle of the band he saw, else what the owner says — four bands, 0.42 … 0.9 of the goods); the
fridge looks worn only after he looked and the view says so; "למכירה" while the offer is open; a fresh sign with the business
name, a fresh door and moving boxes after the purchase; shutters and "סגור" when the offer is closed without a purchase.
Two of these read the TEXT of facts (`revenue:seen`, `equip:seen`) and the name is cut out of `cast[0].role` — a wish for the
contract: `place.dress = {stockBand, equipLook, name}`.

### 12.3 Flow, input, safety

Landing → `scene-loading` (a panel with "plain view" and "back to the board" from the first moment; the 3D code was already
requested when the dice showed a scene square) → models → first frame → a 1.3 s camera move from above into the street
(skipped by a tap, by reduced motion, by the setting, and on every repeated visit) → `sceneReady` → the player has control.
A tap on the floor walks there; a tap on a point walks to where one stands to use it and uses it on arrival; arrows / WASD
walk, Enter uses the nearest point, Tab goes through the points. A point is used only within its range AND with a straight
walkable line to it. Outside the phase `play` and the flow `scene-active` the stage refuses everything (the engine does
too). Collision is checked on every step of the locomotion; a character that ends up off the floor is put back on it; a walk
that makes no progress is planned again once and then stopped with a line of text. Exit: a short beat in the street with the
place as it is now, then `returned`. Every action is also in the sheet under the picture; choosing it there never requires
walking (the character walks over by itself, without blocking). A reload at any moment rebuilds the stage from the view; where
the character stood is not saved — with progress in the scene it starts inside, else in the street.
Failure: no WebGL / files missing / 40 s → `sceneFailed` and three ways on (try again · plain view · leave). A lost WebGL
context drops to the sheet with a notice and "try again in 3D". Hidden tab, another screen of the game, or the stage scrolled
out of view: the loop stops.

### 12.4 The camera — the short experiment of brief §10

Three families were put on a 390 × 844 screen (canvas 346 × 354), the character at four spots; counted: how many of the scene's
10 points are in the picture with nothing in front of them, and how tall the character is (`--only=camera`,
`data/camera-experiment.json`, pictures `camera_*.png`):

| Family | street | door | counter | shelves |
|---|---|---|---|---|
| fixed | 2/10 · 66 px | 9/10 · 67 px | 9/10 · 65 px | 9/10 · 66 px |
| iso | 1/10 · 48 px | 5/10 · 60 px | 5/10 · 59 px (hidden) | 5/10 · 57 px |
| third | 0/10 · 0 px | 4/10 · 204 px | 4/10 · 147 px | 4/10 · 0 px (hidden) |

- **fixed** (chosen): a frame per zone — the street front, the whole room seen from the south with the front wall and the roof
  lifted away, and a closer frame for a conversation. Inside, 9 of 10 points are visible and unobstructed from every spot (the
  tenth is the street bench, held at the edge of the picture); the character is small (about 65 px) but never hidden.
- **isometric** (45°, near-orthographic): the east wall hides half the room (5 of 10) and the character behind the counter line;
  it would need a second wall cut away, and reads smaller on a phone.
- **third person**: a big character (150–200 px) and 4 of 10 points; in a 6 × 5 m room the camera is pushed into the character's
  back, shelves hide him, and it needs a second control for the camera — on a phone that is a joystick. Rejected for this scene.

The fixed camera cannot pass through a wall by construction: it is always inside `CAMERA_BOX` (south of the front wall, above
head height) and only eases between frames. The board keeps its 2D view. Cost of the choice: the hero is seen from behind
when he faces the counter.

### 12.5 Budget per tier and what was measured (SOFTWARE RENDERING — not a phone)

| Tier | Fetched for the scene (models only) | Shadow | Generated props | Budget: draw calls · triangles on screen |
|---|---|---|---|---|
| low | 3.07 MB — hero-lo + tracks 1.07 MB, owner + tracks 1.99 MB | contact blobs only | none (kit stand-ins) | ≤ 45 · ≤ 65,000 |
| medium | 4.54 MB — hero + tracks 1.17 MB, owner 1.99 MB, 8 props 1.37 MB | 1024² | 8 | ≤ 70 · ≤ 90,000 (+ the shadow pass) |
| high | 5.53 MB — the same + 2 props | 2048², self-shadow | 10 | ≤ 80 · ≤ 105,000 (+ the shadow pass) |

Plus, once per visit of the site: three.js 0.66 MB and about 0.15 MB of scene code (uncompressed). **The characters are the
budget**: the hero is 35,199 triangles and the owner 22,000, against about 6,000 for the whole environment and 22,000 / 36,000
for the props. The triangle budget of §6 for a phone is not met by the hero on any tier (unchanged from §11).

| Viewport | Tier | Zone | Canvas | Median frame ms | p95 ms | Draw calls | Triangles (with shadow pass) | Geometries / textures / programs | Shadow map | Props |
|---|---|---|---|---|---|---|---|---|---|---|
| 390 | low | street | 346×354 | 33.3 | 33.4 | 39 | 61,835 | 39 / 12 / 14 | — | 0 |
| 390 | low | interior | 346×354 | 33.3 | 50 | 30 | 61,253 | 39 / 12 / 14 | — | 0 |
| 390 | medium | street | 346×354 | 199.9 | 416.6 | 64 | 158,227 | 46 / 21 / 21 | 1024 | 8 |
| 390 | medium | interior | 346×354 | 166.7 | 250.1 | 49 | 152,103 | 46 / 21 / 22 | 1024 | 8 |
| 390 | high | street | 346×354 | 266.7 | 533.4 | 70 | 190,227 | 49 / 23 / 21 | 2048 | 10 |
| 390 | high | interior | 346×354 | 216.6 | 533.4 | 54 | 178,103 | 49 / 23 / 22 | 2048 | 10 |
| 1280 | low | street | 1116×448 | 83.3 | 183.3 | 39 | 61,835 | 39 / 12 / 14 | — | 0 |
| 1280 | low | interior | 1116×448 | 66.7 | 166.7 | 31 | 61,265 | 39 / 12 / 14 | — | 0 |
| 1280 | medium | street | 1116×448 | 333.3 | 1116.6 | 64 | 158,227 | 47 / 21 / 21 | 1024 | 8 |
| 1280 | medium | interior | 1116×448 | 333.3 | 500 | 49 | 152,103 | 47 / 21 / 22 | 1024 | 8 |
| 1280 | high | street | 1116×448 | 450 | 916.6 | 70 | 190,227 | 49 / 23 / 21 | 2048 | 10 |
| 1280 | high | interior | 1116×448 | 433.4 | 749.9 | 55 | 184,103 | 49 / 23 / 22 | 2048 | 10 |

10 enter / exit cycles on the low tier: `renderer.info` identical on every entry (32 geometries, 18 textures, 13 programs at
that time; the stage and canvas are removed on every exit); JS heap after GC 6.75 → 7.83 MB over the ten (about 0.1 MB per
cycle — it has not been followed further; the UI's own journal grows with every visit). On this machine `auto` picks low.

### 12.6 The Meshy rig and clips — honest comparison with the procedural animation of §11

Better: the walk, the conversation, listening, the phone call and the two reactions are human motion with weight shifts —
the procedural versions read as a puppet. The cast members (the shop owner) look like people of this world; next to them the
MakeHuman hero looks like a different game (a Meshy-made hero is being produced; the loader takes it as another cast entry).
Worse, measured:
- **Feet slide.** The stance foot is no longer pinned by IK: mean ≈ 19–26 mm, worst ≈ 56–61 mm per stance at the clip's own
  speed (was 5.7 / 21 mm). Turning on the spot borrows the walk clip, so the feet step, but they are not planted.
- **Blends hitch.** The hips of two clips can be 0.4 m apart (standing ↔ seat): the largest change of the pelvis step between
  two 1/60 s frames is 11–18 mm (was < 4 mm). Rotations: ≤ 8.3° (limit 9°).
- **The library idle is unusable** (a wary half-crouch) and is not shipped; standing calmly is `listen` at half speed, so
  "idle" and "listening" differ only by a procedural nod.
- **The auto-rig**: 24 bones, **no fingers** (the hands are mittens in every clip — the phone and the sheet of paper sit near
  the hand, not in a grip); shoulders ride high and wide when the arms come up (visible in `agree`); the polo's hem and the
  hair move rigidly with the spine and head (no secondary motion, as before); eyebrow / eyelash cards came back opaque and
  are fixed by the tool. Not inspected closely: skinning of the collar and of the trousers' crotch in the sitting clips.
- `sit_idle` is a slouch with the chin on the hand; `agree` is a two-handed gesture, more than "restrained".
Still impossible: blinking, mouth, expression, gaze, fingers.

### 12.7 Known visual defects of the scene (looked at in `/home/claude/audit/shots/life-scene3d/`)

- On a wide desktop stage (1116 × 448) the interior frame leaves the room small in the middle with the neighbours' roofs
  around it; the street frame cuts the top of the facade.
- The points are 44 px buttons over a room that is about 300 px wide on a phone: around the counter four of them crowd the
  owner; the door point covers the character when he stands at the door.
- The kit's goods are plain boxes (cones for flowers); only the kiosk dressing was looked at — `flowers`, `phones` and `toys`
  were not opened in a browser.
- Generated props are darker and more saturated than the flat kit even under the shared tint; the street lamp is close to
  the camera and large; glass is flat paint on generated props, a transparent sheet on the kit's window.
- The owner stays behind the counter after the purchase; nobody else is in the street.
- Hebrew on the signs is drawn on a canvas with the page's font stack; it was read by its author only.

## 13. Update, same day — the player and the owners are Meshy cast members (this corrects §11 and parts of §12)

What changed after §12 was written: the MakeHuman hero is gone (asset, material fix-ups by name, the procedural document
pose). The player is `hero-m` / `hero-f` / `hero-n` by the form chosen for the life (`state.person.gender`); the shop owner is
`shop-owner-f` / `shop-owner-m` by `cast[].g`. A character is three files and a line in `CAST`; height and walk speed are
read from its manifest. The two owners were regenerated by the producer once and replaced by running the tool again — no
code changed. Wherever §11 and §12 describe the hero's mesh (35,199 triangles, flat colours, the 53-bone rig, hero-lo.glb),
read this section instead. §12.3 (flow), §12.4 (camera) and §12.7 (defects of the scene) stand.

- **Motion now**: idle = the library `idle_neutral` (no more `listen` at half speed); document = the `inspect` clip from the
  moment the object is at table height, with the sheet resting against the palm; success = the short fist pump; disappointment
  = the shrug. Still procedural: turning on the spot (the library turn clips bake about 110° of yaw into the hips — not
  shipped), the listening nod, look-at. Measured on `hero-m` (QA page): foot travel per stance mean ≈ 19 mm, worst ≈ 56 mm;
  largest change of a bone's step between two 1/60 s frames ≈ 10° (the fist pump; the limit in the suite is 12°, it was 9°
  for the procedural animation); pelvis ≤ 18 mm (limit 20, was 4).
- **Look**: hero, owner and props are now one generated style under one tint. The kit's flat walls and furniture are plainer
  than the generated props next to them.
- **Known defects of the cast** (reported by the producer, not all verified here): no finger bones; the shop owner's apron
  flares when she sits or bends — she only stands behind the counter; ponytails can clip on bends; `hero-m`'s idle holds the
  palms forward (seen in the QA picture).
- **Cost — worse than before**: every character is one 2.3–2.6 MB file for every tier (22,000 triangles, 1024² texture; no low
  variant, no LOD — quantising the mesh made the Khronos validator reject an accessor, so the models ship as produced).

| Tier | Models fetched for the scene | Shadow | Generated props |
|---|---|---|---|
| low | 5.45 MB — the player 2.78 MB, the owner 2.68 MB | contact blobs | none (kit stand-ins) |
| medium | 6.83 MB — the same + 8 props 1.37 MB | 1024² | 8 |
| high | 7.82 MB — the same + 10 props 2.36 MB | 2048², self-shadow | 10 |

Measured again with the Meshy heroes (`--only=perf`; the owners were the first generation — the regenerated ones have the same
triangle count). **Software rendering (llvmpipe) — not a phone; no phone has been measured:**

| Viewport | Tier | Zone | Canvas | Median frame ms | p95 ms | Draw calls | Triangles (with shadow pass) | Geometries / textures / programs | Shadow map |
|---|---|---|---|---|---|---|---|---|---|
| 390 | low | street | 346×354 | 33.4 | 100 | 32 | 48,636 | 32 / 9 / 9 | — |
| 390 | low | interior | 346×354 | 33.3 | 66.7 | 23 | 48,054 | 32 / 9 / 9 | — |
| 390 | medium | street | 346×354 | 183.3 | 450.1 | 52 | 132,350 | 39 / 18 / 16 | 1024 |
| 390 | medium | interior | 346×354 | 150 | 300 | 37 | 126,226 | 39 / 18 / 17 | 1024 |
| 390 | high | street | 346×354 | 200 | 433.3 | 58 | 164,350 | 41 / 20 / 16 | 2048 |
| 390 | high | interior | 346×354 | 200 | 466.6 | 42 | 152,226 | 41 / 20 / 17 | 2048 |
| 1280 | low | street | 1116×448 | 66.7 | 83.4 | 32 | 48,636 | 32 / 9 / 9 | — |
| 1280 | low | interior | 1116×448 | 66.6 | 83.4 | 24 | 48,066 | 32 / 9 / 9 | — |
| 1280 | medium | street | 1116×448 | 233.4 | 483.3 | 52 | 132,350 | 40 / 18 / 16 | 1024 |
| 1280 | medium | interior | 1116×448 | 216.8 | 483.3 | 37 | 126,226 | 40 / 18 / 17 | 1024 |
| 1280 | high | street | 1116×448 | 333.3 | 799.9 | 58 | 164,350 | 42 / 20 / 16 | 2048 |
| 1280 | high | interior | 1116×448 | 299.9 | 566.6 | 43 | 158,226 | 42 / 20 / 17 | 2048 |

Budget per tier (draw calls · triangles on screen without the shadow pass): low ≤ 40 · ≤ 52,000; medium ≤ 60 · ≤ 75,000;
high ≤ 65 · ≤ 90,000 — the measured rows are inside it, and 44,000 of those triangles are the two characters on every tier.
For a phone the first thing to cut is the characters (a 8–10k LOD and a 512² texture for the low tier).

## 14. Review round (independent review of d3841fd) — what changed, measured again

§12.5, §13's cost table and "no low variant" are superseded by this section. Software rendering (llvmpipe) throughout — **no phone has been measured**.

### 14.1 The phone
- On an upright phone the page does not scroll while a scene is shown in 3D: the picture is the full width and 46 % of the
  height (370 × 388 px at 390 × 844; 340 × 294 at 360 × 640), and the decision sheet is its own scroll area under it — nothing
  is ever behind the picture, and a reaction in the picture is seen while the sheet is used. The status row of the page is
  hidden there (price and account are in the scene's own line). Two sticky layouts were tried first (60 % and 44–48 % of the
  height, the sheet scrolling under the picture): controls ended up behind the picture and the 2D suite caught it.
- The interior frame looks INTO the room from the doorway side (about 27° above the horizontal, not a top-down dollhouse), is
  narrower than the room and follows the character sideways; a conversation is framed from the side of the counter, so both
  faces are seen. Landscape (844 × 390): the picture fills the height above the decision bar. Desktop: at most 940 px wide.
- Points: beside the anchor with a leader, never on a person (the layout knows the screen boxes of both people), at least
  50 px apart, only the points of the zone the character is in; a point with no free place goes into the chip
  "פעולות נוספות", which opens a list. Measured in the suite from 11 places at 360 and 390: no point on a head, no pair closer
  than 48 px, none lost. The owner's name is one line at the top, not over a face.
- Honest reading of the result: at 390 the interior now reads as a small shop — counter, till, shelves with stock, the owner
  behind the counter, the player in front, both unobstructed. It is still a small picture: the shelves on the west wall are
  cut by the frame when the character stands on the east side, 6–7 round buttons with leaders are visible at once, and the
  chip covers the top-left corner. At 360 × 640 the picture is 282 px high and the room is tight.

### 14.2 Assets per tier (the low tier is real now)
`tools/lifesim-hero-asset.mjs --cast` writes three models per character: 22,000 triangles + 1024² (high), ≈14,000 + 1024²
(medium), ≈8,000 + 512² (low); the animation key data that the first version left dead inside the models is removed; normals
and UVs are quantised with `KHR_mesh_quantization` declared as required (that declaration was what the validator missed).
Props carry 512² textures. The owner is loaded after the street is usable. What the scene downloads in all (three.js, scene
code, player, owner, props — uncompressed, as the test server sends them; `data/download-scene3d.json`):

| Tier | Total | Files | Character models (bytes) |
|---|---|---|---|
| low | 2.37 MiB | 17 | hero-n-lo.glb 463,244, shop-owner-f-lo.glb 459,708 |
| medium | 3.71 MiB | 24 | hero-n-md.glb 879,628, shop-owner-f-md.glb 809,780 |
| high | 4.8 MiB | 26 | hero-n.glb 1,162,288, shop-owner-f.glb 1,124,816 |

Asserted in `tests/lifesim_scene3d_e2e.py` (`budget`): low ≤ 2.5 MiB, medium ≤ 4 MiB.

| Viewport | Tier | Zone | Canvas | Median frame ms | p95 ms | Draw calls | Triangles (with shadow pass) | Geometries / textures / programs | Shadow map |
|---|---|---|---|---|---|---|---|---|---|
| 390 | low | street | 370×388 | 16.7 | 33.4 | 30 | 20,588 | 32 / 9 / 9 | — |
| 390 | low | interior | 370×388 | 33.3 | 66.7 | 20 | 19,898 | 32 / 9 / 9 | — |
| 390 | medium | street | 370×388 | 100 | 133.3 | 48 | 92,883 | 38 / 17 / 16 | 1024 |
| 390 | medium | interior | 370×388 | 100 | 133.2 | 34 | 85,261 | 38 / 17 / 17 | 1024 |
| 390 | high | street | 370×388 | 166.7 | 300 | 54 | 156,883 | 40 / 19 / 16 | 2048 |
| 390 | high | interior | 370×388 | 166.6 | 300 | 39 | 143,261 | 40 / 19 / 17 | 2048 |
| 1280 | low | street | 940×496 | 50 | 50.1 | 32 | 20,636 | 32 / 9 / 9 | — |
| 1280 | low | interior | 940×496 | 50 | 50.1 | 22 | 19,946 | 32 / 9 / 9 | — |
| 1280 | medium | street | 940×496 | 200 | 283.3 | 52 | 97,396 | 38 / 17 / 16 | 1024 |
| 1280 | medium | interior | 940×496 | 166.7 | 283.3 | 35 | 85,273 | 38 / 17 / 17 | 1024 |
| 1280 | high | street | 940×496 | 283.3 | 366.6 | 58 | 161,396 | 41 / 19 / 16 | 2048 |
| 1280 | high | interior | 940×496 | 250 | 466.6 | 41 | 149,273 | 41 / 19 / 17 | 2048 |

### 14.3 Also fixed
A WebGL context lost on the way out completes the return to the board; "try again" after the code itself failed to load
reloads the page (a failed module stays failed; every state is a save point); Escape closes the conversation; the focus goes
to the canvas when a focused point leaves; taps right after skipping the entry move do not walk; the dead corner by the
window table is no longer floor; the owner reacts to an offer (accepted → the short happy clip, an insult that ended or
hardened the talks → the shrug); after "a day of counting customers" the player sits down on the bench and gets up; the walk
is 1.25 m/s; stock reads as stock in the other three dressings (potted flowers, boxed phones, boxes and balls); the idle
arms are brought in from the library's half A-pose; the ledger is the kit's own book.

### 14.4 Not done in this round (still open)
- **Foot sliding** is not fixed: no IK foot-lock, no phase-matched blending. The walk speed already comes from each
  character's own manifest; the library turn clips are still unused (turning on the spot is code + the walk clip).
- **The owned shop and the closed shop are still only the exit beat.** No engine hook was added; landing on your own shop
  does not open the scene.
- The confirmation sheet still covers the picture on desktop (not docked).
- Two art styles are no longer in one cast (the heroes and the owners are one generation), but the kit's flat walls and
  furniture are plainer than the generated props next to them.
- QA page: no face camera fitted to the shorter owner.
