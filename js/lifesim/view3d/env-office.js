// מסלול חיים · view3d — the environment `office-open`: a corner of an open-plan office (chapter 2).
// Data only; room-env.js builds it and stage-room.js plays it (opts.def). Metres; axes as in env-shop.js. Inner floor
// 4.8 × 4.4 m (x −2.4 … 2.4, z −4.4 … 0), walls 2.7 m. The camera looks in through the south wall.
//
// Two workstations stand along the side walls with their users' backs to the walls: the player's on the west, a colleague's on
// the east. A visitor's chair stands at the room side of the player's desk: the colleague, who waits by his own desk, sits down
// there to talk — the two face each other across one desk top and are both seen from the side. On the back
// wall, west to east: a window with the air conditioner above it and a partition screen in front, the door, the time clock, a
// filing cabinet, a cabinet of binders. A printer in the south-west corner, a plant, a notice board, a planner and a clock.
// A workstation's footprint is its long top only (`footAt`); the short wing is a second footprint (`…-wing`), so the seat in
// the corner of the L is reached by the one step a seat allows.
import { acKit } from './room-kit.js';
import { workDeskKit, officeChairKit, partitionKit, filingKit, binderKit, printerKit, plantKit, binKit, decal, chartDraw, clockDraw, noticeDraw, printDraw } from './work-kit.js';

const PI = Math.PI, W = 'assets/lifesim/work/';
const LOOK = { wall: 0xebe9e2, wallSide: 0xe1dfd7, floor: 0x7f8992, floorLine: 0x747e87, tiles: 0.5, skirt: 0xcfcdc7, door: 0x9a8468, frame: 0xf4f1ea };
export const DRESSINGS = Object.freeze({
  workday: { id: 'workday', label: 'יום עבודה', look: LOOK, marks: [],
    signs: [['שעון נוכחות', 0.5, 0.15, [0.62, 1.98, -4.386], 0, { bg: 0xf7f3e8, fg: 0x2b3f5c, border: 0x8f98a0 }]],
    decals: [
      { text: 'לוח מודעות', make: () => decal(0.8, 0.6, noticeDraw('לוח מודעות', ['ישיבת צוות · יום ג׳', 'יום הולדת לדנה'], { bg: '#e9dcc0', border: '#8a6a50', head: '#2b3f5c' })), at: [-2.393, 1.85, -1.75], yaw: PI / 2 },
      { text: 'יעדי הרבעון', make: () => decal(0.9, 0.62, chartDraw('יעדי הרבעון', { values: [0.3, 0.42, 0.5, 0.62, 0.7] })), at: [2.393, 1.85, -2.0], yaw: -PI / 2 },
      { make: () => decal(0.4, 0.4, clockDraw(), { alpha: true, px: 256 }), at: [2.393, 2.05, -0.75], yaw: -PI / 2 },
      { make: () => decal(0.6, 0.46, printDraw({ colours: ['#dfe7ea', '#a9b9a8', '#6f8f72', '#f3e3b8'], frame: '#59626b' })), at: [-2.393, 1.7, -0.75], yaw: PI / 2 },
    ] },
});

export const DEF = Object.freeze({
  id: 'office-open', title: 'המשרד',
  SIZE: Object.freeze({ w: 4.8, d: 4.4, h: 2.7 }),
  NAV: Object.freeze({ radius: 0.26, cell: 0.2, margin: 0.3, front: 0.2 }),
  OPENINGS: Object.freeze([
    { kind: 'window', x: -1.55, w: 1.1, h: 1.1, y: 1.0, patch: [1.2, 0.45] },
    { kind: 'door', x: -0.25, w: 0.9, h: 2.05, open: 0 },
  ]),
  /** Generated props (assets/lifesim/work/): medium takes the desks, the chairs and the grey cabinets-on-wheels — the white-and-grey set; the binders, the time clock and the plant come with high. */
  FILES: Object.freeze({
    workstation_desk: { file: W + 'workstation_desk.glb', tier: 'medium' }, office_chair: { file: W + 'office_chair.glb', tier: 'medium' }, office_partition: { file: W + 'office_partition.glb', tier: 'medium', sat: 0.8 },
    filing_cabinet: { file: W + 'filing_cabinet.glb', tier: 'medium' }, printer: { file: W + 'printer.glb', tier: 'medium' }, ac_unit: { file: W + 'ac_unit.glb', tier: 'medium' },
    binder_cabinet: { file: W + 'binder_cabinet.glb', tier: 'high' }, time_clock: { file: W + 'time_clock.glb', tier: 'high', sat: 0.3, tint: [0.9, 0.9, 0.92] }, rubber_plant: { file: W + 'rubber_plant.glb', tier: 'high' },
  }),
  ITEMS: Object.freeze([
    { key: 'desk-a', kit: (b) => workDeskKit(b), at: [-1.4, -1.8], yaw: -PI / 2, foot: [1.6, 0.6], footAt: [-1.0, -1.8], prop: 'workstation_desk' },
    { key: 'desk-a-wing', kit: () => {}, at: [-1.68, -1.3], foot: [0.74, 0.6] },
    { key: 'chair-a', kit: (b) => officeChairKit(b), at: [-1.62, -2.0], yaw: PI / 2, foot: [0.5, 0.5], prop: 'office_chair', scale: 0.82 },
    { key: 'chair-v', kit: (b) => officeChairKit(b), at: [-0.3, -2.0], yaw: -PI / 2, foot: [0.44, 0.44], prop: 'office_chair', scale: 0.82 },   // the visitor's chair, pulled up to the player's desk: where the colleague sits to talk
    { key: 'desk-b', kit: (b) => workDeskKit(b), at: [1.6, -2.2], yaw: PI / 2, foot: [1.6, 0.6], footAt: [1.2, -2.2], prop: 'workstation_desk' },
    { key: 'desk-b-wing', kit: () => {}, at: [1.88, -2.7], foot: [0.74, 0.6] },
    { key: 'chair-b', kit: (b) => officeChairKit(b), at: [2.12, -2.0], yaw: -PI / 2, foot: [0.5, 0.5], prop: 'office_chair', scale: 0.82 },
    { key: 'partition', kit: (b) => partitionKit(b), at: [-1.6, -3.72], foot: [0.92, 0.5], prop: 'office_partition' },
    { key: 'filing', kit: (b) => filingKit(b), at: [0.92, -4.14], foot: [0.4, 0.52], prop: 'filing_cabinet' },
    { key: 'binders', kit: (b) => binderKit(b), at: [1.78, -4.09], foot: [1.11, 0.62], prop: 'binder_cabinet' },
    { key: 'printer', kit: (b) => printerKit(b), at: [-2.1, -0.6], yaw: PI / 2, foot: [0.49, 0.57], prop: 'printer' },
    { key: 'time-clock', kit: (b) => b.at(0, 0.21, -0.07, 0, () => { b.box('matte', [0, 0, 0.014], [0.53, 0.42, 0.028], 0xb9b2a4, { ao: 1 }); b.box('satin', [-0.1, -0.014, 0.07], [0.24, 0.3, 0.1], 0x2f3640, { ao: 0.92 }); b.cyl('matte', [-0.1, 0.03, 0.123], 0.077, 0.008, 0xf7f3e8, { seg: 16, rotX: PI / 2, ao: 1 }); for (const y of [0.07, -0.056]) b.box('satin', [0.154, y, 0.05], [0.154, 0.02, 0.056], 0x2f3640, { ao: 1 }); }), at: [0.62, -4.326], y: 1.42, prop: 'time_clock', scale: 0.7 },
    { key: 'ac', kit: (b) => b.at(0, 0.13, -0.17, 0, () => acKit(b)), at: [-1.55, -4.23], y: 2.28, prop: 'ac_unit' },
    { key: 'plant', kit: (b) => plantKit(b, { s: 0.72 }), at: [2.12, -3.48], foot: [0.44, 0.44], prop: 'rubber_plant', scale: 0.72 },
    { key: 'bin', kit: (b) => binKit(b), at: [2.14, -1.5], foot: [0.26, 0.26] },
  ]),
  ANCHORS: Object.freeze({
    desk: { pos: [-1.15, 1.55, -1.8], stand: [-1.62, -2.9], face: PI / 2, range: 0.9, seat: { at: [-1.2, -2.0], face: PI / 2, table: { h: 0.75, edge: -0.1 } } },
    colleague: { npc: true, pos: [1.7, 2.0, -0.8], stand: [0.85, -0.9], face: 1.45, range: 1.0 },
    printer: { pos: [-2.1, 1.45, -0.6], stand: [-1.5, -0.6], face: -PI / 2, range: 0.9 },
    files: { pos: [0.92, 1.1, -4.0], stand: [0.7, -3.6], face: PI, range: 0.9 },
    binders: { pos: [1.95, 1.75, -4.1], stand: [1.3, -3.4], face: 2.5, range: 0.9 },
    clock: { pos: [0.62, 1.62, -4.4], stand: [0.3, -3.78], face: PI, range: 0.9 },
    door: { pos: [-0.25, 2.3, -4.4], stand: [-0.3, -3.78], face: PI, range: 1.0 },
  }),
  NPC: Object.freeze({
    spot: { pos: [1.7, -0.8], yaw: -1.2 }, seat: { stand: [-0.3, -2.8], at: [-0.72, -2.0], face: -PI / 2, table: { h: 0.75, edge: -0.02, in: 0.06 } }, centre: [0.4, -1.4], greet: true,
    castOf: () => 'colleague-m',
    label: (c) => (c && c.name ? c.name + ' · ' : '') + ((c && c.role) || 'עמית לעבודה'),   // [life-int2] a story card names the person's role (the manager, the agent)
  }),
  ENTRY: Object.freeze({ door: { pos: [-0.3, -3.6], yaw: 0 }, inside: { pos: [0, -0.8], yaw: 0 } }),
  CAMERAS: Object.freeze({
    room: { target: [0, 0.95, -2.2], dir: [0, 0.5, 1], w: 2.55, h: 2.35, fov: 34, follow: 0.5, followMax: 0.5 },
    talk: { dir: [0.5, 0.5, 1], w: 1.5, h: 1.3, fov: 30 },
    arrive: { target: [0, 0.9, -2.2], dir: [0.12, 1.0, 1], w: 3.4, h: 3.1, fov: 34, follow: 0, followMax: 0 },
  }),
  CAMERA_BOX: Object.freeze([-6, 1.6, 0.5, 6, 20, 30]),
  /** The shop's inside light (stage.js STAGE_LIGHTS.interior). */
  LIGHT: Object.freeze({ bg: 0x80776a, exposure: 1.04, hemi: [0xffecd6, 0x9a8870, 1.3], key: [0xffe4c0, 1.9, [1.6, 8, 5.5]], fill: [0xffe2c4, 0.5, [-4, 3, 3]] }),
  HINT: 'הקישו על הרצפה כדי ללכת, או על נקודה.',
  DRESSINGS,
  dressOf() { return DRESSINGS.workday; },
});
