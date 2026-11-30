// מסלול חיים · view3d — the environment `street-shop` of the reference scene "הזדמנות עסקית — חנות ראשונה"
// (docs/life-sim/CONTRACT-scene.md §7): a short street front and one small shop, built from the kit (kit.js), in metres.
//
// Axes: X = east (screen right), Y = up, Z = south (towards the fixed camera). The shop's inner floor is 6 × 5 m
// (x −3…3, z −5…0), walls 0.2 m, ceiling 3 m. The pavement runs z 0.2…3.2, the road beyond it.
// What is here, per scene, as brief v2 §8 asks: sizes and scale (this header), the walking area and collision (NAV), the
// interaction points (ANCHORS — the ten named anchors of the contract, each with where to stand and which way to face),
// the camera frames and the box the camera may never leave (CAMERAS, CAMERA_BOX), light presets (in stage.js), entry and
// exit (ENTRY, ANCHORS.door), the before / after dressings (dressOf), the resource budget (quality.js) and the light
// alternative (the 2D sheet — ui/views/scene.js).
//
// The dressing tells the story of the shop MODEL, and only what the player may know (CONTRACT §3 rule 6: no economic
// information lives only in the picture; here also the reverse — the picture never shows more than the facts list):
//   shelves   fuller or emptier by the monthly turnover the player KNOWS: the checked figure if a professional checked it,
//             else the middle of the band he saw with his own eyes, else what the owner says
//   fridge    looks worn only after the player looked around and the view says it looks worn
//   sign      "למכירה" while the offer is open · a fresh sign with the business name and moving boxes after the purchase ·
//             shutters down and "סגור" when the offer is closed without a purchase
import * as THREE from 'three';
import { PAL, createBuilder, door, windowFrame, shelf, counter, till, chair, table, crate, streetLamp, ceilingLamp, awning, bench, tree, fridge, cabinet, shutter, signBoard, blobLayer, goods, seq, disposeGroup } from './kit.js';

export const ENV_ID = 'street-shop';
const PI = Math.PI;
/** Where the character appears, by `place.entry`. yaw 0 faces +Z (the camera); π faces the shop. */
export const ENTRY = Object.freeze({ street: { pos: [0.5, 1.75], yaw: PI }, inside: { pos: [1.6, -1.15], yaw: PI } });
/** The owner's place behind the counter. */
export const OWNER_SPOT = Object.freeze({ pos: [0.9, -3.98], yaw: 0 });
/**
 * The named anchors of the contract. pos = where the marker floats (metres), stand = where the character stands to use it,
 * face = the way it looks while using it, zone = which side of the front wall it is on, range = how near is near enough.
 */
export const ANCHORS = Object.freeze({
  counter: { pos: [0.9, 2.02, -3.98], stand: [0.9, -2.5], face: PI, zone: 'in', range: 1.1 },
  'counter-deal': { pos: [1.75, 1.42, -3.2], stand: [1.7, -2.5], face: PI, zone: 'in', range: 1.0 },
  contract: { pos: [0.95, 1.2, -3.02], stand: [0.9, -2.5], face: PI, zone: 'in', range: 1.0 },
  ledger: { pos: [-0.05, 1.24, -3.14], stand: [0.05, -2.5], face: PI, zone: 'in', range: 1.0 },
  lease: { pos: [2.78, 1.28, -1.0], stand: [2.18, -1.0], face: PI / 2, zone: 'in', range: 1.0 },
  equipment: { pos: [2.62, 2.2, -2.25], stand: [1.9, -2.2], face: PI / 2, zone: 'in', range: 1.0 },
  shelves: { pos: [-2.74, 2.15, -2.5], stand: [-2.2, -2.6], face: -PI / 2, zone: 'in', range: 1.1 },
  phone: { pos: [-1.75, 1.2, -0.75], stand: [-1.75, -1.5], face: 0, zone: 'in', range: 1.0 },
  door: { pos: [1.6, 1.1, -0.05], stand: [1.6, -0.62], face: 0, zone: 'in', range: 1.0 },
  street: { pos: [-1.3, 1.25, 2.6], stand: [-1.3, 2.06], face: PI, zone: 'out', range: 1.1 },   // right in front of the bench: sitting down lands on its seat
});
/** A way in that is not an action: outside, the door walks the character into the shop. */
export const WAY_IN = Object.freeze({ pos: [1.6, 2.35, 0.3], stand: [1.6, -1.05], face: PI, zone: 'out' });
/** Floor rectangles [x0, z0, x1, z1] (already pulled in from the walls) and furniture (grown by the radius in nav.js). */
export const NAV = Object.freeze({
  radius: 0.26, cell: 0.2,
  walk: [[-6.4, 0.55, 6.4, 2.92], [1.38, -0.5, 1.82, 0.65], [-2.72, -4.6, 2.72, -0.32]],
  block: [
    [-0.4, -3.5, 2.2, -2.9],        // the counter
    [-0.7, -4.9, 3.0, -3.52],       // behind the counter: the owner's side
    [2.2, -3.5, 3.0, -2.95],        // the counter flap
    [-3.0, -5.0, -0.8, -4.62],      // shelves on the back wall
    [-3.0, -4.3, -2.62, -0.7],      // shelves on the west wall
    [-1.4, -2.2, -0.4, -1.6],       // the display table
    [-2.72, -1.14, -1.36, -0.32],   // the small table by the window, and the dead corner between it, the shelves and the front wall
    [-1.26, -0.96, -0.84, -0.54],   // its chair
    [2.3, -2.62, 3.0, -1.88],       // the fridge
    [2.56, -1.46, 3.0, -0.54],      // the cabinet with the lease folder
    [1.06, -1.02, 1.14, -0.06],     // the open door leaf
    [-2.06, 2.36, -0.54, 2.86],     // the bench
    [-3.72, 2.62, -3.48, 2.88],     // the street lamp
    [3.9, 1.9, 4.7, 2.7],           // the tree planter
    [-5.95, 0.2, -4.05, 1.08],      // the bicycle against the neighbour's wall (a bare strip of wall on the low tier)
    [2.38, 0.2, 3.2, 0.98],         // crates by the door
  ],
});
/**
 * Camera frames. `dir` points from the target to the camera; the distance is fitted to the canvas so that a box of
 * half-width `w` and half-height `h` around the target is inside the picture (a narrow phone moves the camera back).
 * `follow` = how much of the character's X the target follows (0 = a fixed frame).
 */
export const CAMERAS = Object.freeze({
  street: { target: [0.2, 1.45, 0.7], dir: [0.1, 0.3, 1], w: 3.5, h: 2.5, fov: 30, follow: 0.55, followMax: 2.4 },
  // a look INTO the room from the doorway side, not down onto it: the back wall stands up, people are seen from the front /
  // side. Narrower than the room, so it follows the character a little; on a tall phone canvas the height decides.
  interior: { target: [0, 1.0, -2.7], dir: [0, 0.5, 1], w: 2.75, h: 2.5, fov: 34, follow: 0.55, followMax: 0.75 },
  // a conversation is seen from the side of the counter: both faces, nobody's back
  talk: { target: [0.9, 1.12, -3.2], dir: [-0.8, 0.36, 1], w: 1.55, h: 1.3, fov: 30, follow: 0, followMax: 0 },
  // far and high: where the short move into the street starts
  arrive: { target: [0, 1.0, 0.2], dir: [0.25, 1.15, 1], w: 7.5, h: 5.2, fov: 30, follow: 0, followMax: 0 },
});
/** The camera never leaves this box [x0, y0, z0, x1, y1, z1]: it is always south of the front wall and above head height. */
export const CAMERA_BOX = Object.freeze([-7, 1.7, 0.9, 7, 30, 40]);

/**
 * Generated props (assets/lifesim/props/, docs/life-sim/ASSETS.md §3). `tier`: the lowest quality tier that fetches the file —
 * the LOW tier fetches none and shows the kit's own stand-ins, which are also what is on screen until a file arrives and
 * what stays if it never does. `at`: where it stands ([x, y, z], yaw, scale); `swaps`: the stand-in it replaces;
 * `dress`: shown only with that dressing ('tired' = for sale · 'moving' = the day after the purchase).
 */
export const PROPS = Object.freeze({
  bench: { file: 'assets/lifesim/props/bench.glb', tier: 'medium', swaps: 'bench', at: [[[-1.3, 0, 2.6], PI, 0.94]] },
  street_lamp: { file: 'assets/lifesim/props/street_lamp.glb', tier: 'medium', swaps: 'street_lamp', at: [[[-3.6, 0, 2.75], 0, 1]] },
  small_table: { file: 'assets/lifesim/props/small_table.glb', tier: 'medium', swaps: 'small_table', at: [[[-1.75, 0, -0.75], 0, 0.8]] },
  bar_stool: { file: 'assets/lifesim/props/bar_stool.glb', tier: 'medium', swaps: 'bar_stool', at: [[[-1.02, 0, -0.75], 0, 0.82]] },
  wooden_crate: { file: 'assets/lifesim/props/wooden_crate.glb', tier: 'medium', swaps: 'tired', dress: 'tired', at: [[[2.72, 0, 0.6], 0.25, 0.9]] },
  moving_boxes: { file: 'assets/lifesim/props/moving_boxes.glb', tier: 'medium', swaps: 'moving', dress: 'moving', at: [[[2.72, 0, 0.6], 0.1, 0.9], [[0.4, 0, -1.2], 0.4, 1]] },
  hanging_sign: { file: 'assets/lifesim/props/hanging_sign.glb', tier: 'medium', front: true, at: [[[2.66, 2.08, 0.34], 0, 0.8]] },
  potted_plant: { file: 'assets/lifesim/props/potted_plant.glb', tier: 'high', at: [[[-2.86, 0, 0.62], 0, 0.62], [[2.62, 0, -4.3], 0.6, 0.7]] },
  bicycle: { file: 'assets/lifesim/props/bicycle.glb', tier: 'high', at: [[[-5.0, 0, 0.72], 0, 1]] },
});
const TIER_RANK = { low: 0, medium: 1, high: 2 };
/** The prop files a tier fetches. → [[name, file], …] */
export const propsFor = (tierId) => Object.entries(PROPS).filter(([, p]) => TIER_RANK[tierId] >= TIER_RANK[p.tier]).map(([n, p]) => [n, p.file]);

const TYPES = Object.freeze({
  kiosk: { accent: PAL.teal, second: PAL.trim, shape: 'box', colours: [PAL.red, PAL.yellow, PAL.blue, PAL.orange, PAL.white, PAL.green], size: [0.11, 0.17, 0.1], equip: 'fridge' },
  flowers: { accent: 0x8a5fa0, second: 0xf6e7ee, shape: 'ball', colours: [PAL.pink, PAL.red, PAL.yellow, PAL.purple, PAL.white, 0xf29a4a], size: [0.2, 0.3, 0.2], equip: 'fridge' },
  phones: { accent: PAL.blue, second: PAL.trim, shape: 'box', colours: [PAL.black, PAL.white, PAL.blue, PAL.white, PAL.red, PAL.steel], size: [0.13, 0.2, 0.05], equip: 'bench' },
  toys: { accent: PAL.orange, second: PAL.yellow, shape: 'box', colours: [PAL.red, PAL.yellow, PAL.blue, PAL.green, PAL.pink, PAL.purple], size: [0.15, 0.15, 0.13], equip: 'machine' },
});
const BANDS = [[1600000, 0.42], [2200000, 0.58], [2800000, 0.74], [Infinity, 0.9]];   // monthly turnover in agorot → how full the shelves are
const shekels = (text) => [...String(text).matchAll(/₪([\d,]+)/g)].map((m) => Number(m[1].replace(/,/g, '')) * 100);

/**
 * What the place looks like for this view. Pure: reads the SceneView only (facts, numbers, place, status, cast).
 * → { shop, variant, status, sale, fresh, boxes, closed, fill, fillFrom: 'said' | 'seen' | 'checked', worn, name }
 */
export function dressOf(view) {
  const place = view.place || {}, n = view.numbers || {}, facts = view.facts || [];
  const seen = facts.find((f) => f.id === 'revenue:seen'), band = seen ? shekels(seen.value) : [];
  const known = n.checkedRev != null ? [n.checkedRev, 'checked'] : band.length >= 2 ? [(band[0] + band[1]) / 2, 'seen'] : [n.statedRev || 0, 'said'];
  const eq = facts.find((f) => f.id === 'equip:seen' || f.id === 'equip:checked');
  const bought = place.variant === 'after-purchase', closed = view.status === 'closed' && !bought;
  const role = (view.cast && view.cast[0] && view.cast[0].role) || '';
  return {
    shop: TYPES[place.shop] ? place.shop : 'kiosk', variant: bought ? 'after-purchase' : 'for-sale', status: view.status || 'open',
    sale: !bought && !closed, fresh: bought, boxes: bought, closed,
    fill: BANDS.find((b) => known[0] < b[0])[1], fillFrom: known[1], worn: !!(eq && /בלוי/.test(eq.value)),
    name: role.replace(/^הבעלים של\s*/, '') || 'החנות',
  };
}

/**
 * Build the environment once. → { group, anchors, setZone(zone, k), dress(d), stats(), dispose() }
 * `mats` = createMaterials(); `tier` = a quality tier (goods density, shadows).
 */
export function buildShopEnv(mats, tier, shopType = 'kiosk') {
  const T = TYPES[shopType] || TYPES.kiosk, root = new THREE.Group(); root.name = 'street-shop';
  const own = [];                                   // meshes this file made outside the builders (signs, glass, goods)
  let tris = 0;

  /* ---- the street: pavement, curb, road, neighbours, props (always visible) */
  const s = createBuilder();
  s.box('matte', [0, -0.06, 1.7], [18, 0.12, 3.0], PAL.pave, { ao: 1 });
  for (let x = -8; x <= 8; x++) s.floor('matte', [x, 0.003, 1.7], [0.025, 3.0], PAL.paveLine);
  for (const z of [1.2, 2.2]) s.floor('matte', [0, 0.003, z], [18, 0.025], PAL.paveLine);
  s.box('matte', [0, -0.06, 3.3], [18, 0.12, 0.2], PAL.curb, { ao: 0.9 });
  s.floor('matte', [0, -0.12, 7.4], [18, 8], PAL.road); s.floor('matte', [0, -0.13, -3], [18, 6.4], PAL.road);
  for (let x = -7.5; x <= 7.5; x += 2.5) s.floor('matte', [x, -0.117, 6.3], [1.2, 0.12], PAL.roadLine);
  // neighbours: two plain fronts, different heights and colours, so the shop sits in a street and not in a void
  s.box('matte', [-5.25, 1.75, -1.6], [3.9, 3.5, 3.6], PAL.nbA, { ao: 0.84 }); s.box('matte', [-5.25, 3.56, -1.6], [4.0, 0.14, 3.7], PAL.nbTrim, { ao: 1 });
  s.box('matte', [-5.25, 0.2, 0.215], [3.9, 0.4, 0.03], PAL.plinth, { ao: 0.8 });
  s.box('matte', [-6.2, 1.05, 0.21], [0.95, 2.1, 0.05], PAL.nbDoor, { ao: 0.85 }); s.box('matte', [-6.2, 2.2, 0.215], [1.1, 0.1, 0.06], PAL.nbTrim, { ao: 1 });
  for (const x of [-4.55]) { s.box('satin', [x, 1.55, 0.21], [1.3, 1.3, 0.04], PAL.nbGlass, { ao: 0.9 }); s.box('matte', [x, 0.86, 0.23], [1.5, 0.08, 0.1], PAL.nbTrim, { ao: 1 }); s.box('matte', [x, 1.55, 0.235], [0.05, 1.3, 0.02], PAL.nbTrim, { ao: 1 }); }
  for (const x of [-6.2, -4.55]) s.box('satin', [x, 2.9, 0.21], [0.8, 0.55, 0.04], PAL.nbGlass, { ao: 0.9 });
  s.box('matte', [5.25, 1.45, -1.6], [3.9, 2.9, 3.6], PAL.nbB, { ao: 0.84 }); s.box('matte', [5.25, 2.96, -1.6], [4.0, 0.14, 3.7], PAL.nbTrim, { ao: 1 });
  s.box('matte', [5.25, 0.2, 0.215], [3.9, 0.4, 0.03], PAL.plinth, { ao: 0.8 });
  s.at(4.5, 0, 0.215, 0, () => shutter(s, { w: 1.9, h: 2.1 })); s.box('matte', [4.5, 2.2, 0.22], [2.1, 0.12, 0.08], PAL.nbTrim, { ao: 1 });
  s.box('satin', [6.35, 1.5, 0.21], [0.9, 1.2, 0.04], PAL.nbGlass, { ao: 0.9 }); s.box('matte', [6.35, 0.86, 0.23], [1.05, 0.08, 0.1], PAL.nbTrim, { ao: 1 });
  s.at(4.3, 0, 2.3, 0, () => tree(s));
  for (const x of [-5.6, 6.6]) { s.cyl('matte', [x, 0.36, 2.95], 0.07, 0.72, PAL.metalDark, { seg: 8 }); s.blob([x, 0.006, 2.95], [0.45, 0.45], 0.4); }
  const street = s.build(mats, 'street'); root.add(street.group); tris += street.triangles;
  // stand-ins: built from the kit, each in its own group, so that a generated prop can take its place (PROPS below)
  const standIn = {}, standBlobs = [];
  const stand = (key, fn) => { const q = createBuilder(); fn(q); const built = q.build(mats, 'kit:' + key); root.add(built.group); tris += built.triangles; standBlobs.push(...built.blobs); standIn[key] = built.group; };
  stand('street_lamp', (q) => q.at(-3.6, 0, 2.75, PI, () => streetLamp(q)));
  stand('bench', (q) => q.at(-1.3, 0, 2.6, PI, () => bench(q)));
  stand('small_table', (q) => { q.at(-1.75, 0, -0.75, 0, () => table(q)); q.box('satin', [-1.75, 0.765, -0.75], [0.075, 0.012, 0.15], PAL.black, { ao: 1, rotY: 0.5 }); });
  stand('bar_stool', (q) => q.at(-1.05, 0, -0.75, -PI / 2, () => chair(q)));
  stand('ledger_book', (q) => { q.box('matte', [-0.05, 1.0, -3.14], [0.3, 0.05, 0.22], 0x7a2e2a, { ao: 1, rotY: 0.18 }); q.box('matte', [-0.05, 1.028, -3.14], [0.27, 0.008, 0.19], PAL.paper, { ao: 1, rotY: 0.18 }); });

  /* ---- the shell: floor, three walls, furniture that never changes */
  const b = createBuilder();
  b.floor('matte', [0, 0.001, -2.5], [6, 5], PAL.floor);
  for (let x = -2; x <= 2; x++) b.floor('matte', [x, 0.004, -2.5], [0.02, 5], PAL.floorB);
  for (let z = -4; z <= -1; z++) b.floor('matte', [0, 0.004, z], [6, 0.02], PAL.floorB);
  b.box('matte', [0, 1.5, -5.1], [6.4, 3, 0.2], PAL.wallIn, { ao: 0.82 }); b.box('matte', [-3.1, 1.5, -2.45], [0.2, 3, 5.1], PAL.wallIn, { ao: 0.82 }); b.box('matte', [3.1, 1.5, -2.45], [0.2, 3, 5.1], PAL.wallIn, { ao: 0.82 });
  b.box('matte', [0, 0.06, -4.985], [6, 0.12, 0.03], PAL.wallDark, { ao: 1 }); b.box('matte', [-2.985, 0.06, -2.5], [0.03, 0.12, 5], PAL.wallDark, { ao: 1 }); b.box('matte', [2.985, 0.06, -2.5], [0.03, 0.12, 5], PAL.wallDark, { ao: 1 });
  b.box('matte', [0, 2.2, -4.985], [6, 0.9, 0.012], T.accent, { ao: 1, lift: 0.9 });         // a painted band on the back wall
  // the cut line of the front wall (seen when the wall is lifted away): a low dark stub, with the doorway left open
  for (const [x0, x1] of [[-3.2, 1.1], [2.1, 3.2]]) b.box('matte', [(x0 + x1) / 2, 0.05, 0.1], [x1 - x0, 0.1, 0.2], PAL.wallDark, { ao: 1 });
  b.at(0.9, 0, -3.2, 0, () => counter(b, { w: 2.6, colour: PAL.wood, panel: PAL.woodLight }));
  b.box('satin', [2.6, 0.93, -3.22], [0.8, 0.045, 0.52], PAL.trim, { ao: 1 }); b.box('matte', [2.96, 0.5, -3.22], [0.06, 0.9, 0.5], PAL.wood, { ao: 0.8 });
  b.at(1.75, 0.975, -3.2, 0, () => till(b));
  // the ledger (a thick book), the contract (a clipboard), and the lease folder on the cabinet
  b.box('matte', [0.95, 0.985, -3.02], [0.24, 0.012, 0.32], PAL.woodDark, { ao: 1, rotY: -0.1 }); b.box('matte', [0.95, 0.993, -3.02], [0.21, 0.004, 0.28], PAL.paper, { ao: 1, rotY: -0.1 });
  b.at(2.78, 0, -1.0, -PI / 2, () => cabinet(b, { w: 0.9, d: 0.4 }));
  b.box('matte', [2.78, 0.96, -1.0], [0.24, 0.05, 0.32], PAL.blue, { ao: 1, rotY: 0.12 }); b.box('matte', [2.78, 0.988, -1.0], [0.2, 0.006, 0.27], PAL.paper, { ao: 1, rotY: 0.12 });
  // the display table in the middle
  b.box('matte', [-0.9, 0.36, -1.9], [1.0, 0.72, 0.6], PAL.woodLight, { ao: 0.74 }); b.box('satin', [-0.9, 0.735, -1.9], [1.06, 0.035, 0.66], PAL.wood, { ao: 1 }); b.blob([-0.9, 0.006, -1.85], [1.6, 1.25], 0.5);
  const slots = [];
  const unit = (x, z, rot, w, rows) => b.at(x, 0, z, rot, () => { for (const sl of shelf(b, { w, rows, colour: PAL.woodLight, back: PAL.wood })) slots.push({ ...sl, ox: x, oz: z, rot }); });
  unit(0.9, -4.8, 0, 2.3, 4); unit(-1.75, -4.8, 0, 1.9, 4);
  for (const z of [-3.7, -2.5, -1.3]) unit(-2.8, z, PI / 2, 1.16, 4);
  b.at(-1.2, 0, -2.4, 0, () => ceilingLamp(b, { colour: T.accent })); b.at(1.3, 0, -2.0, 0, () => ceilingLamp(b, { colour: T.accent }));
  const shell = b.build(mats, 'shell'); root.add(shell.group); tris += shell.triangles;

  /* ---- the equipment (two looks: kept / worn) */
  const equip = {};
  for (const worn of [false, true]) {
    const e = createBuilder();
    e.at(2.62, 0, -2.25, -PI / 2, () => {
      if (T.equip === 'fridge') fridge(e, { worn, brand: T.accent });
      else { e.box('matte', [0, 0.45, 0], [0.72, 0.9, 0.62], worn ? 0xa39a86 : PAL.steel, { ao: 0.78 }); e.box('satin', [0, 1.2, -0.05], [0.66, 0.6, 0.5], worn ? 0x8d8676 : PAL.metal, { ao: 0.85 }); e.box('glow', [0, 1.25, 0.205], [0.4, 0.28, 0.006], worn ? 0x9aa39c : 0xbfe6d8, { ao: 1 }); e.blob([0, 0.006, 0.1], [1.3, 1.3], 0.55); }
    });
    const built = e.build(mats, worn ? 'equip-worn' : 'equip'); built.group.visible = !worn; equip[worn ? 'worn' : 'kept'] = built; root.add(built.group); tris += built.triangles / 2;
  }

  /* ---- goods on the shelves and the display table: instanced, ranked, so the fill level only changes a count */
  const rnd = seq(0x5a17 + shopType.length * 977), items = [], density = tier && tier.id === 'low' ? 0.6 : 1;
  for (const sl of slots) {
    const cos = Math.cos(sl.rot), sin = Math.sin(sl.rot), step = T.size[0] + 0.035;
    for (let x = sl.x0 + T.size[0] / 2; x <= sl.x1 - T.size[0] / 2; x += step) {
      if (rnd() > density) { rnd(); rnd(); rnd(); continue; }
      const hgt = Math.min(sl.gap, T.size[1] * (0.75 + rnd() * 0.5)), lz = sl.z + (rnd() - 0.5) * 0.05;
      items.push({ x: sl.ox + x * cos + lz * sin, y: sl.y, z: sl.oz - x * sin + lz * cos, sx: T.size[0], sy: hgt, sz: T.size[2], rotY: sl.rot + (rnd() - 0.5) * 0.25, colour: T.colours[Math.floor(rnd() * T.colours.length)], rank: rnd() });
    }
  }
  for (let i = 0; i < 14; i++) items.push({ x: -1.32 + (i % 7) * 0.14, y: 0.7525, z: -2.02 + Math.floor(i / 7) * 0.22, sx: T.size[0], sy: T.size[1] * 0.8, sz: T.size[2], rotY: (rnd() - 0.5) * 0.4, colour: T.colours[i % T.colours.length], rank: rnd() });
  // what stands on the shelves, per kind of shop — always the SAME ranked items, so a fill level shows the same goods, more or fewer:
  //   kiosk    packets (boxes)                      flowers  a clay pot with a round bunch of flowers in it
  //   phones   boxed phones and a row of accessories   toys     boxes and balls
  const part = (list, shape, map) => { const m = goods(map ? list.map(map) : list, shape); root.add(m); own.push(m); tris += m.userData.total * (shape === 'box' ? 12 : shape === 'cyl' ? 40 : 110); return m; };
  const stockParts = shopType === 'flowers'
    ? [part(items, 'cyl', (it) => ({ ...it, sx: it.sx * 0.62, sz: it.sx * 0.62, sy: it.sy * 0.42, colour: 0xb5673f })), part(items, 'ball', (it) => ({ ...it, y: it.y + it.sy * 0.38, sx: it.sx * 1.05, sz: it.sx * 1.05, sy: it.sy * 0.72 })), part(items, 'cyl', (it) => ({ ...it, y: it.y + it.sy * 0.3, sx: 0.025, sz: 0.025, sy: it.sy * 0.25, colour: PAL.greenDark }))]
    : shopType === 'toys' ? [part(items.filter((_, i) => i % 3 !== 1), 'box'), part(items.filter((_, i) => i % 3 === 1), 'ball', (it) => ({ ...it, sx: it.sx * 0.95, sy: it.sx * 0.95, sz: it.sx * 0.95 }))]
    : shopType === 'phones' ? [part(items.filter((_, i) => i % 2 === 0), 'box', (it) => ({ ...it, sx: 0.12, sy: 0.2, sz: 0.045, colour: it.colour === PAL.black ? 0x2f3540 : it.colour })), part(items.filter((_, i) => i % 2 === 1), 'box', (it) => ({ ...it, sx: 0.075, sy: 0.13, sz: 0.03 }))]
    : [part(items, 'box')];
  const stock = { userData: { total: items.length, setFill: (f) => { let n = 0; for (const m of stockParts) n += m.userData.setFill(f); return shopType === 'flowers' ? Math.round(n / 3) : n; } } };

  /* ---- the front: wall, door, window, awning, fascia — lifted away when the character is inside */
  const f = createBuilder();
  const wall = (x0, x1, y0, y1) => f.box('matte', [(x0 + x1) / 2, (y0 + y1) / 2, 0.1], [x1 - x0, y1 - y0, 0.2], PAL.wall, { ao: y0 === 0 ? 0.84 : 1 });
  wall(-3.2, -2.5, 0, 3.4); wall(0.5, 1.1, 0, 3.4); wall(2.1, 3.2, 0, 3.4); wall(-2.5, 0.5, 0, 0.7); wall(-2.5, 0.5, 2.3, 3.4); wall(1.1, 2.1, 2.18, 3.4);
  f.box('matte', [0, 0.18, 0.215], [6.4, 0.36, 0.03], PAL.plinth, { ao: 0.8 }); f.box('matte', [0, 3.46, 0.08], [6.5, 0.12, 0.3], PAL.trim, { ao: 1 });
  f.at(-1, 0, 0.1, 0, () => windowFrame(f, { w: 3, h: 1.6, y: 0.7 }));
  f.at(-1, 2.42, 0.2, 0, () => awning(f, { w: 3.4, colour: T.accent, second: T.second }));
  f.box('matte', [1.6, 0.01, 0.42], [1.0, 0.02, 0.5], PAL.metalDark, { ao: 1 });                       // the door mat
  f.at(2.62, 2.05, 0.26, 0, () => { f.box('matte', [0, 0, 0], [0.1, 0.16, 0.12], PAL.metalDark, { ao: 1 }); f.box('glow', [0, -0.1, 0.02], [0.08, 0.05, 0.08], PAL.lamp, { ao: 1 }); });
  const front = f.build(mats, 'front'); tris += front.triangles;
  // roof and parapet (also lifted away)
  const r = createBuilder();
  r.box('matte', [0, 3.1, -2.5], [6.4, 0.2, 5.4], PAL.roof, { ao: 1 }); r.box('matte', [-3.1, 3.3, -2.5], [0.2, 0.3, 5.4], PAL.wall, { ao: 1 }); r.box('matte', [3.1, 3.3, -2.5], [0.2, 0.3, 5.4], PAL.wall, { ao: 1 }); r.box('matte', [0, 3.3, -5.1], [6.4, 0.3, 0.2], PAL.wall, { ao: 1 });
  const roof = r.build(mats, 'roof'); tris += roof.triangles;
  // the two door looks (old colour open · fresh colour open) and the closed shutters
  const doors = {};
  for (const [key, colour] of [['old', PAL.door], ['fresh', PAL.doorNew]]) { const d = createBuilder(); d.at(1.6, 0, 0.1, 0, () => door(d, { w: 1, h: 2.1, open: 1, colour })); doors[key] = d.build(mats, 'door-' + key); tris += doors[key].triangles / 2; }
  const sh = createBuilder(); sh.at(1.6, 0, 0.22, 0, () => shutter(sh, { w: 1.02, h: 2.14 })); sh.at(-1, 0.7, 0.24, 0, () => shutter(sh, { w: 3.06, h: 1.64 }));
  const shut = sh.build(mats, 'shutters');
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.6), mats.glass); glass.position.set(-1, 1.5, 0.1); glass.name = 'glass'; glass.renderOrder = 2;
  const facade = new THREE.Group(); facade.name = 'facade'; facade.add(front.group, roof.group, doors.old.group, doors.fresh.group, shut.group, glass); root.add(facade);

  /* ---- what the dressing switches: signs, boxes */
  const signs = new THREE.Group(); signs.name = 'signs'; facade.add(signs);
  const boxes = createBuilder();
  crate(boxes, [2.62, 0, 0.56], [0.5, 0.36, 0.4], { rotY: 0.1 }); crate(boxes, [2.9, 0, 0.72], [0.36, 0.3, 0.32], { rotY: -0.2 }); crate(boxes, [2.64, 0.36, 0.56], [0.4, 0.3, 0.34], { rotY: -0.15 }); boxes.blob([2.72, 0.006, 0.62], [1.2, 0.95], 0.5);
  crate(boxes, [0.2, 0, -1.25], [0.55, 0.4, 0.42], { rotY: 0.3 }); crate(boxes, [0.28, 0.4, -1.25], [0.42, 0.32, 0.36], { rotY: -0.1 }); crate(boxes, [0.72, 0, -1.05], [0.4, 0.3, 0.34], { rotY: 0.7 }); boxes.blob([0.4, 0.006, -1.18], [1.3, 0.95], 0.5);
  crate(boxes, [-0.9, 0.7525, -1.9], [0.44, 0.3, 0.36], { rotY: 0.2 });
  const moving = boxes.build(mats, 'moving-boxes'); root.add(moving.group); tris += moving.triangles;
  // a tired pair of empty crates by the door while the shop is for sale
  const idle = createBuilder(); crate(idle, [2.7, 0, 0.6], [0.5, 0.3, 0.4], { colour: PAL.cardDark, rotY: 0.25 }); idle.box('matte', [2.95, 0.3, 0.42], [0.04, 0.6, 0.5], PAL.woodDark, { ao: 0.8, rotZ: 0.2 }); idle.blob([2.75, 0.006, 0.6], [1.1, 0.9], 0.45);
  const tired = idle.build(mats, 'tired'); root.add(tired.group); tris += tired.triangles;

  const allBlobs = [...street.blobs, ...standBlobs, ...shell.blobs, ...equip.kept.blobs];
  const layer = blobLayer(allBlobs); root.add(layer); own.push(layer);
  const extra = { moving: blobLayer(moving.blobs), tired: blobLayer(tired.blobs) }; moving.group.add(extra.moving); tired.group.add(extra.tired); own.push(extra.moving, extra.tired);

  let dressed = null;
  function setSigns(d) {
    for (const m of [...signs.children]) { signs.remove(m); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); }
    const fascia = d.fresh
      ? signBoard(d.name, 3.3, 0.62, { bg: T.accent, fg: PAL.trim, border: PAL.trim, sub: 'בעלים חדשים · פתוח' })
      : signBoard(d.name, 3.3, 0.62, { bg: 0xd9cdb6, fg: 0x6b5d4a });
    fascia.position.set(-1, 3.02, 0.215); signs.add(fascia);
    if (d.sale) { const sale = signBoard('למכירה', 1.5, 0.66, { bg: PAL.white, fg: PAL.red, border: PAL.red }); sale.position.set(-1.45, 1.3, 0.16); sale.rotation.z = -0.04; signs.add(sale); }
    for (const m of hang.children.filter((c) => c.name === 'sign')) { hang.remove(m); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); }
    if (placed.hanging_sign) { const t = signBoard(d.sale ? 'למכירה' : d.closed ? 'סגור' : 'פתוח', 0.5, 0.26, d.sale ? { bg: PAL.white, fg: PAL.red } : d.closed ? { bg: PAL.red, fg: PAL.white } : { bg: T.accent, fg: PAL.trim }); t.position.set(2.66, 2.3, 0.41); hang.add(t); }
    if (d.closed) { const c = signBoard('סגור', 0.8, 0.42, { bg: PAL.red, fg: PAL.white, border: PAL.white }); c.position.set(1.6, 1.45, 0.25); signs.add(c); }
  }
  const placed = {}, hang = new THREE.Group(); hang.name = 'hanging-sign'; facade.add(hang); let propTris = 0;
  const api = {
    group: root, type: shopType, anchors: ANCHORS,
    /** A generated prop arrived: put a copy at each of its places and retire the stand-in it replaces. */
    addProp(name, object) {
      const P = PROPS[name]; if (!P || placed[name]) return false; const g = new THREE.Group(); g.name = 'prop:' + name;
      P.at.forEach(([p, yaw, sc], i) => { const o = i ? object.clone() : object; o.position.set(p[0], p[1], p[2]); o.rotation.y = yaw; o.scale.setScalar(sc); g.add(o); });
      propTris += (object.userData.triangles || 0) * P.at.length; placed[name] = g;
      const host = P.swaps === 'tired' ? tired.group : P.swaps === 'moving' ? moving.group : P.front ? hang : root;
      if (P.swaps === 'tired' || P.swaps === 'moving') for (const c of host.children) { if (c.name !== 'blobs') c.visible = false; } else if (P.swaps && standIn[P.swaps]) standIn[P.swaps].visible = false;
      host.add(g); if (P.front && dressed) { dressed.key = ''; api.dress(dressed); }
      return true;
    },
    props: () => Object.keys(placed),
    /** Lift the front wall and the roof away (k = 0 … 1 = gone). The stage fades between the two. */
    setFront(k) { facade.visible = k < 0.5; api.front = k; },
    front: 0,
    /** Apply a dressing (from dressOf). Cheap: visibility switches, one instance count, and new sign textures when the text changes. */
    dress(d) {
      const key = [d.sale, d.fresh, d.closed, d.name].join('|');
      if (!dressed || dressed.key !== key) setSigns(d);
      moving.group.visible = d.boxes; tired.group.visible = !d.boxes && !d.closed;
      doors.old.group.visible = !d.fresh && !d.closed; doors.fresh.group.visible = d.fresh; shut.group.visible = d.closed;
      equip.kept.group.visible = !d.worn; equip.worn.group.visible = d.worn;
      const shown = stock.userData.setFill(d.fill);
      dressed = { key, ...d, goodsShown: shown, goodsTotal: stock.userData.total };
      return dressed;
    },
    dressed: () => dressed,
    stats: () => ({ triangles: Math.round(tris), propTriangles: Math.round(propTris), props: Object.keys(placed).length, goods: stock.userData.total, blobs: allBlobs.length }),
    dispose() { disposeGroup(root, mats); },
  };
  return api;
}
