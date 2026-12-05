// מסלול חיים · view3d — the environment `home-new`: the apartment the player owns (chapter 7), one open living space: kitchen, dining corner and sofa.
// Data only; room-env.js builds it and stage-room.js plays it (opts.def). Metres; axes as in env-shop.js. Inner floor 6.0 × 4.8 m (x −3 … 3,
// z −4.8 … 0), walls 2.6 m. The camera looks in through the south wall.
//
// Along the back wall, west to east: a kitchen island with two stools, a small fridge under the window, and the front door in its frame at the
// east end. A four-seat dining set stands by the east wall, a sofa along the west wall facing a low table. The realtor (realtor-f) waits by the island
// with her folder. Two dressings by `place.variant`:
//   viewing     the open house: the home as it is shown — a rug, a plant, a folder and keys on the island, bare walls, no boxes
//   moving-in   the first day: boxes with their labels still on, the keys on the island, the rug still rolled up
//   family      [ch9] the home with a child: a bunk bed along the east wall, toy blocks on the rug, the dining set a little to the west; a parent (parent-f / parent-m) stands by the sofa
import { PAL } from './kit.js';
import { RPAL, coffeeTableKit, miniFridgeKit, floorLampKit, boxStackKit, rugKit, curtainKit } from './room-kit.js';
import { sofaModernKit, diningSetFourKit, kitchenIslandKit, apartmentDoorKit, bunkBedKit, toyBlocksKit } from './home-kit.js';      // [ch9] bunkBedKit, toyBlocksKit

const PI = Math.PI, R = 'assets/lifesim/rooms/';
const LOOK = { wall: 0xeae4d6, wallSide: 0xe3dccb, floor: 0xcdc3b0, floorLine: 0xb8ad98, tiles: 0.5, skirt: 0xd5ccba, door: 0xb98a5a, frame: 0xf3ecdc, floorMarks: [] };
const LABEL = { bg: 0xf7f3e8, fg: 0x2b2f38, border: 0x2b2f38 };
export const DRESSINGS = Object.freeze({
  family: { id: 'family', label: 'בית עם ילד', look: LOOK, curtain: RPAL.curtain, marks: [], signs: [] },      // [ch9]
  viewing: { id: 'viewing', label: 'בית פתוח', look: LOOK, curtain: RPAL.curtain, marks: [['west', -2.3, 1.45, 0.6, 0.42, 0xc98f6a, 0x7b5636, 'view']],
    signs: [['בית פתוח', 0.5, 0.16, [0.9, 1.9, -4.78], 0, { bg: 0xf7f3e8, fg: 0xc8452f, border: 0xc8452f }]] },
  'moving-in': { id: 'moving-in', label: 'יום ראשון', look: LOOK, curtain: RPAL.curtain, marks: [],
    signs: [['מטבח', 0.26, 0.13, [-1.6, 0.46, -0.1], 0, LABEL], ['שביר', 0.22, 0.12, [2.45, 0.2, -2.99], 0, { bg: 0xf7f3e8, fg: 0xc8452f, border: 0xc8452f }]] },
});

export const DEF = Object.freeze({
  id: 'home-new', title: 'הדירה שלך',
  SIZE: Object.freeze({ w: 6.0, d: 4.8, h: 2.6 }),
  NAV: Object.freeze({ radius: 0.26, cell: 0.2, margin: 0.3, front: 0.2 }),
  OPENINGS: Object.freeze([{ kind: 'window', x: -0.45, w: 1.1, h: 1.0, y: 1.2, patch: [1.2, 0.5, 0.62] }, { kind: 'door', x: 2.3, w: 0.9, h: 2.05, open: 0, peephole: true, colour: 0xb98a5a }]),
  /** Generated props (assets/lifesim/rooms/): medium shows the big pieces, high adds the small ones. */
  FILES: Object.freeze({      // [ch9] bunk_bed
    sofa_modern: { file: R + 'sofa_modern.glb', tier: 'medium' }, dining_set_four: { file: R + 'dining_set_four.glb', tier: 'medium' }, kitchen_island: { file: R + 'kitchen_island.glb', tier: 'medium' },
    apartment_door: { file: R + 'apartment_door.glb', tier: 'medium' }, bunk_bed: { file: R + 'bunk_bed.glb', tier: 'medium' }, mini_fridge: { file: R + 'mini_fridge.glb', tier: 'medium' }, moving_boxes: { file: 'assets/lifesim/props/moving_boxes.glb', tier: 'medium' },
    coffee_table: { file: R + 'coffee_table.glb', tier: 'high', tint: [0.86, 0.86, 0.86], sat: 0.6 }, floor_lamp: { file: R + 'floor_lamp.glb', tier: 'high' },
    potted_plant: { file: 'assets/lifesim/props/potted_plant.glb', tier: 'high' },
  }),
  ITEMS: Object.freeze([
    { key: 'island', kit: (b) => kitchenIslandKit(b), at: [-1.75, -4.2], foot: [1.8, 1.14], prop: 'kitchen_island' },
    { key: 'fridge', kit: (b) => miniFridgeKit(b), at: [-0.45, -4.47], foot: [0.57, 0.64], prop: 'mini_fridge' },
    { key: 'inner-door', kit: (b) => apartmentDoorKit(b), at: [0.9, -4.44], foot: [1.24, 0.72], prop: 'apartment_door' },
    { key: 'dining', in: ['viewing', 'moving-in'], kit: (b) => diningSetFourKit(b), at: [1.0, -2.1], yaw: PI / 2, foot: [1.7, 1.68], prop: 'dining_set_four' },
    { key: 'dining-fam', in: ['family'], kit: (b) => diningSetFourKit(b), at: [0.95, -2.1], yaw: PI / 2, foot: [1.7, 1.68] },      // [ch9] a little to the west; no GLB in this dressing (the bunk bed takes the budget of the medium tier)
    { key: 'bunk', in: ['family'], kit: (b) => bunkBedKit(b), at: [2.4, -0.95], yaw: PI / 2, foot: [2.0, 1.2], prop: 'bunk_bed' },      // [ch9]
    { key: 'rug-fam', in: ['family'], kit: (b) => rugKit(b, { w: 1.9, d: 1.3, colour: 0x6f9fb0, second: RPAL.rugB, third: RPAL.rugA }), at: [-1.55, -1.5], yaw: PI / 2 },      // [ch9]
    { key: 'toys', in: ['family'], kit: (b) => toyBlocksKit(b), at: [-1.35, -1.2], y: 0.02 },      // [ch9]
    { key: 'sofa', kit: (b) => sofaModernKit(b), at: [-2.55, -1.5], yaw: PI / 2, foot: [2.1, 0.87], prop: 'sofa_modern' },
    { key: 'low-table', kit: (b) => coffeeTableKit(b), at: [-1.55, -1.5], yaw: PI / 2, foot: [1.0, 0.64], prop: 'coffee_table' },
    { key: 'lamp', kit: (b) => floorLampKit(b), at: [-2.65, -3.0], foot: [0.3, 0.3], prop: 'floor_lamp' },
    { key: 'boxes-a', in: ['moving-in'], kit: (b) => boxStackKit(b, { n: 1 }), at: [-1.6, -0.25], yaw: 0.1, foot: [0.58, 0.42] },
    { key: 'boxes-b', in: ['moving-in'], kit: (b) => boxStackKit(b, { n: 3 }), at: [2.45, -3.2], yaw: -0.1, foot: [0.58, 0.42], prop: 'moving_boxes' },
    { key: 'rug', in: ['viewing'], kit: (b) => rugKit(b, { w: 1.9, d: 1.3, colour: RPAL.rugC, second: RPAL.rugB, third: RPAL.rugA }), at: [-1.55, -1.5], yaw: PI / 2 },
    { key: 'curtain', kit: (b, d) => curtainKit(b, { w: 1.1, h: 1.1, y: 2.3, colour: d.curtain }), at: [-0.45, -4.8] },
    { key: 'plant', in: ['viewing'], kit: (b) => { b.cyl('matte', [0, 0.06, 0], 0.07, 0.12, 0xb5673f, { seg: 12, rTop: 0.09 }); b.ball('matte', [0, 0.22, 0], 0.13, PAL.green, { squash: 0.9 }); }, at: [-1.2, -4.2], y: 0.97 },
    { key: 'folder', in: ['viewing', 'moving-in'], kit: (b) => { b.box('matte', [0, 0.01, 0], [0.3, 0.02, 0.22], 0x4f7f86, { ao: 1 }); b.box('matte', [0.25, 0.012, 0.04], [0.12, 0.01, 0.06], 0xc9a44c, { ao: 1 }); }, at: [-2.2, -3.75], y: 0.95, yaw: 0.2 },
  ]),
  ANCHORS: Object.freeze({
    door: { pos: [2.3, 2.2, -4.8], stand: [2.3, -4.1], face: PI, range: 1.0 },
    realtor: { npc: true, pos: [-0.7, 2.0, -2.7], stand: [-0.5, -1.8], face: PI, range: 1.3 },
    island: { pos: [-1.75, 1.1, -4.2], stand: [-1.75, -3.0], face: PI, range: 0.9 },
    window: { pos: [-0.45, 2.0, -4.8], stand: [-0.3, -3.5], face: PI, range: 0.9 },
    sofa: { pos: [-2.55, 0.8, -1.5], stand: [-0.8, -1.5], face: -PI / 2, range: 0.9 },
    table: { pos: [1.0, 1.05, -2.1], stand: [2.15, -2.3], face: -PI / 2, range: 0.9, seat: { at: [1.45, -2.5], face: -PI / 2, table: { h: 0.75, edge: -0.12 } } },
  }),
  NPC: Object.freeze({
    spot: { pos: [-0.7, -2.7], yaw: 0.5 }, seat: { stand: [2.3, -1.7], at: [1.5, -1.7], face: -PI / 2, table: { h: 0.75, edge: -0.12 } }, centre: [0.3, -0.9], greet: true,
    castOf: (c) => (c && c.person === 'family' ? (c.g === 'm' ? 'parent-m' : 'parent-f') : 'realtor-f'),      // [ch9] the parents come to the home with a child
    label: (c) => (c && c.name ? c.name + ' · ' : '') + (c && c.person === 'family' ? 'הורה' : 'מתווכת'),
  }),
  ENTRY: Object.freeze({ door: { pos: [2.3, -4.0], yaw: 0 }, inside: { pos: [0.9, -0.6], yaw: 0 } }),
  CAMERAS: Object.freeze({
    room: { target: [0, 1.0, -2.4], dir: [0, 0.5, 1], w: 3.0, h: 2.35, fov: 34, follow: 0.5, followMax: 0.55 },
    talk: { dir: [-0.5, 0.34, 1], w: 1.5, h: 1.3, fov: 30 },
    arrive: { target: [0, 0.9, -2.4], dir: [-0.12, 1.0, 1], w: 3.9, h: 3.4, fov: 34, follow: 0, followMax: 0 },
  }),
  CAMERA_BOX: Object.freeze([-6, 1.6, 0.5, 6, 20, 30]),
  LIGHT: Object.freeze({ bg: 0x80776a, exposure: 1.06, hemi: [0xffecd6, 0x9a8870, 1.3], key: [0xffe4c0, 1.9, [1.6, 8, 5.5]], fill: [0xffe2c4, 0.5, [-4, 3, 3]] }),
  HINT: 'הקשה על הרצפה — ללכת. הקשה על נקודה — לגשת אליה.',
  DRESSINGS,
  dressOf(view, opts = {}) { const id = (view && view.place && view.place.variant) || opts.variant; return DRESSINGS[id] || DRESSINGS.viewing; },
});
