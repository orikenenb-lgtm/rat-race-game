# 04d — polish round of the six environments (branch `work/life-env2`, 2026-12-02)

Companion of `04b-ENV-ROOMS.md` and `04c-ENV-WORK-LISBON.md`; where this file and those differ, this one is newer. Measured on
**software rendering** only; no phone was measured. Nothing is wired into the game.

## 1. What changed, by file

| File | What |
|---|---|
| `js/lifesim/view3d/seat-pose.js` (new) | the upper body of a seated person, in code: both arms by two-bone IK to the table top in front of the seat or to the thighs, the chest and the head squared to where the person looks; a speaking hand; a sip. Installed as the animator's layer |
| `js/lifesim/view3d/tap-guard.js` (new) | a tap is resolved at pointerdown against the marker under the pointer (a marker that left the spot < 150 ms ago still counts); markers hold while a pointer is down; one action per tap. Used by `stage-room.js` **and `stage.js`** (the shop) |
| `js/lifesim/view3d/extras.js` (new) | recolouring of a second body of an already loaded model (clothes turned in hue and tinted below the neck, hair toned, skin kept) — what an extra is made of |
| `anim.js` `[life-env3]` | `setLayer(fn)`; an `upright` seat is taken in 1.55 s and left in 1.5 s (the clip is played faster); on an upright seat a gesture is 45 % itself and 55 % the still `listen` body |
| `stage-room.js` `[life-env3]` | `env-home.js` / `env-flat.js` are fetched in `boot()` only when the stage is asked for one of them (`ROOM_ENVS` is now `id → [module, export]`; `createStage(host, { env: 'home-room' })` works as before); the other person's walk is finished with one more step when it ends beside its end; the tap guard; `createSeatPose` per person and `seat.table`; `fitRoom` (the room frame solved for the picture's shape); extras (`syncExtras`, `extrasStep`); shadow softness by map and box size; debug hooks `seatPose`, `extras`, `tap`, `framed`, `fit`, `look` |
| `room-env.js` `[life-env3]` | a standing extra is an obstacle of the walking area; `decal.tiers` |
| `qa-env.js`, `env-views-more.js` `[life-env3]` | the variant of an ENV2 place (`&variant=with-rival`) |
| `stage.js` `[life-env3]` | the tap guard (nine marked lines) |
| `character.js` | not touched |

## 2. Data an environment may now carry

- `ANCHORS.<seat>.seat.table = { h, edge, in? }` and `NPC.seat.table`: the table top's height, how far in front of the seat's own spot its near edge is
  (negative: the feet are under the table), how far past the edge the wrists rest. No `table`: hands on the thighs (the bed).
- `CAMERAS.room.fit = { always?, items?, pts?, margin?, pan? }` (or `fit: false`): on a picture narrower than 1.3 : 1 — or always — the camera's distance and aim
  are solved so that the footprint (floor and top) of every item, the back wall and `pts` are inside the picture less `margin` px (default 10 / 46 / 10 / 62:
  the name line above, the caption below). An item may give `tall` (its height, default 0.85 m) or `fit: false`.
- `EXTRAS = [{ id, of: 'npc' | 'hero', in?, scale?, look: { hue?, cloth?, hair? }, seat? | stand? | walk? }]` — see `extras.js`.
- `DRESSINGS[…].decals[].tiers`; `FILES[…].tint` on a file.

## 3. The seven items of the round

1. **Seated people.** Hands rest on the table (desk, dining table, café and terrace tables, meeting table, the player's office desk) or on the thighs
   (the bed; anyone whose arms do not reach the top). Seats were moved so that the feet are under the table: the table edge is 9–12 cm behind the
   seat's own spot. The rest a hand takes is decided once per seat. Heads and chests are turned to the other person (the clips' own twist is taken out).
   In a conversation the left hand stays, the right hand lifts and moves with the speech. Sitting down and getting up each take under 2 s (measured in
   `sec_seat` for nine pairs: hero m / f / n, the three aged heroes, both parents, friend, manager, mentor, colleague, local).
2. **Marker taps.** `tap-guard.js`, in all six environments and the shop. Browser tests: `sec_tap` of `lifesim_env_e2e.py` (the race made on purpose; the real
   150 ms inside one task; 400 ms later; a pointer held for 1.5 s of walking; one action per tap; Enter on a focused marker) and `sec_tap` of `lifesim_scene3d_e2e.py`.
3. **Phone composition.** `fitRoom`; asserted at 360×640 and 390×844 (`load`: `framed()` has no point outside the picture or under the caption line).
   The Lisbon camera looks along the ground (7° above the horizontal): whole fronts, the roof line and sky; the laundry hangs between the top floors, above the tram.
4. **Café**: the menu is a framed board on the back wall, drawn at 768 px on a 1.5 × 1.0 m board; `menu_board.glb` removed; the register's keys and screen face the staff
   aisle (looked at from there). **Office**: the seated talk is at the player's desk (a visitor's chair); the colleague waits by his own desk, not in front of the
   binders; the time clock is grey (`sat` 0.3; the kit plate too). **Meeting room**: the table at its own size (2.2 × 1.36 m, scale 1) in a room 0.5 m deeper.
   **Lisbon**: the parasol is the kit's pole with a striped canopy drawn in code on every tier (`cafe_parasol.glb` removed); the two name plates are boards with body
   (`signPlate`) on the kiosk's eave and the shelter's roof edge, text filling the plate; medium = fronts, kiosk, lamps — the terrace is kit with a drawn tile top.
5. **People**: a customer at the café's west table (sits, lifts a hand to the mouth every 11 s — there is no cup in the hand); the rival in the meeting room
   (dressing `with-rival`); a passer-by on the far pavement of the Lisbon side street. All three are **recoloured second bodies of the other person's model**
   (see §5): they are there only when that person is.
6. **Low tier**: rounder kit chairs (meeting, office), a made bed and mattress (pillow, folded sheet, band), the drawn menu, parasol stripes and tile top on low too.
7. **Light**: one exposure indoors (1.04; the shop's own interior stays 1.0), the key shadow equally soft on every tier and place.

## 4. Measured: downloads

Before → after this round (uncompressed; `data/download-env.json`, full run on `b773d10`: 615 passed, 0 failed; MiB = 2^20 bytes). Limits: low ≤ 2.5 MiB, medium ≤ 4 MiB.

| Environment / dressing | low | medium | high | headroom low / medium (KB) | draw calls · triangles (low / medium / high) |
|---|---|---|---|---|---|
| `home-room/rich` | 2.44 → 2.46 MiB (27) | 3.88 → 3.90 MiB (32) | 5.30 → 5.32 MiB (38) | 62 → 36 / 123 → 97 | 12 · 18,614 / 26 · 99,590 / 38 · 171,412 |
| `home-room/middle` | 2.44 → 2.46 MiB (27) | 3.88 → 3.90 MiB (32) | 4.89 → 4.92 MiB (36) | 62 → 36 / 123 → 97 | 12 · 18,312 / 26 · 98,990 / 34 · 147,990 |
| `home-room/poor` | 2.44 → 2.46 MiB (27) | 3.74 → 3.76 MiB (31) | 4.56 → 4.59 MiB (33) | 62 → 36 / 269 → 243 | 14 · 17,830 / 26 · 92,428 / 30 · 134,200 |
| `flat-first/moving-in` | 2.40 → 2.42 MiB (27) | 3.90 → 3.92 MiB (35) | 4.73 → 4.75 MiB (38) | 100 → 77 / 105 → 82 | 14 · 18,150 / 36 · 107,576 / 42 · 155,822 |
| `flat-first/settled` | 2.40 → 2.42 MiB (27) | 3.90 → 3.92 MiB (35) | 4.83 → 4.85 MiB (38) | 100 → 77 / 105 → 82 | 13 · 18,546 / 35 · 108,374 / 41 · 159,220 |
| `work-cafe/shift` | 2.46 → 2.47 MiB (28) | 3.89 → 3.91 MiB (33) | 5.26 → 5.19 MiB (36) | 42 → 25 / 113 → 96 | 20 · 28,294 / 40 · 126,600 / 46 · 205,400 |
| `meet-room/meeting` | 2.44 → 2.46 MiB (28) | 3.56 → 3.57 MiB (32) | 4.29 → 4.31 MiB (33) | 63 → 45 / 455 → 437 | 14 · 19,360 / 32 · 99,956 / 34 · 140,420 |
| `meet-room/with-rival` | new: 2.46 MiB (28) | new: 3.57 MiB (32) | new: 4.31 MiB (33) | — → 45 / — → 437 | 16 · 27,362 / 34 · 113,958 / 36 · 162,422 |
| `office-open/workday` | 2.42 → 2.43 MiB (28) | 3.80 → 3.82 MiB (34) | 4.88 → 4.90 MiB (37) | 86 → 69 / 201 → 184 | 15 · 19,644 / 37 · 133,398 / 43 · 188,410 |
| `lisbon-street/evening` | 2.45 → 2.47 MiB (29) | 3.98 → 3.86 MiB (32) | 6.62 → 6.50 MiB (41) | 49 → 28 / 22 → 139 | 20 · 33,434 / 44 · 165,026 / 63 · 302,017 |

The round added about 38 KB of code to every place (`seat-pose.js` 10, `tap-guard.js` 5, `extras.js` 6, `stage-room.js` +13, data) and took 20 KB back from the four data
environments and 9–11 KB from the rooms (`env-home.js` / `env-flat.js` on demand). **Headroom on the low tier is thinner than before the round** (café 42 → 25 KB, Lisbon
49 → 28 KB, home 62 → 36 KB). Lisbon's medium tier went from 22 KB to 139 KB of headroom (the tiled table moved to high). High lost two files (menu board, parasol).
Not done: splitting `work-kit.js` (30 KB, the kits of three places in one file) per place; `GLTFLoader` still pulls `BufferGeometryUtils` (32 KB).

## 5. What does not look good yet

- **Extras are doubles.** The customer has the manager's face and build, the rival the mentor's (glasses, bald head), the passer-by the neighbour's. Their
  clothes and hair are recoloured, they are 4–6 % taller or shorter. A real second cast file (≈ 0.7 MB on low) does not fit the low and medium limits.
  They cast no shadow of their own (a contact blob only). The rival stands in the library's idle with the arms a little out. No extra without the other person.
- **The sip** is a hand lifted to the mouth; no cup leaves the table.
- **Sitting down at a table** ends with the feet under the table: on the last step the body passes through the edge of the chair and the table for about half a second.
  Nobody pulls a chair out.
- **Arms**: no finger bones — a hand is one flat piece, palm down; on the thighs the wrist bends sharply for the shortest bodies; at the office visitor's chair the
  colleague's arms are nearly straight to reach the desk top; elbows are not checked against chair arm rests (meeting chairs: they pass through them).
- **Lisbon on a phone**: the whole square is in the picture, so people are about 60 px tall; the tram stop is cut by the right edge on purpose; the tram stands still;
  the kiosk's plate stands on the eave like a shop sign rather than being part of the kiosk.
- **Markers** still gather at the top of the office picture (door, clock, files, binders).
- **Low tier** is still flat colour: no drawn texture on walls, floors or furniture apart from decals.
- **Two styles side by side** on medium (painted props beside kit pieces) is unchanged in the two older rooms.
- Non-uniform scaling remains for the home's bed, wardrobe and bookshelf and the café's lockers.
- Frame times were not recorded; `auto` quality was not exercised.
