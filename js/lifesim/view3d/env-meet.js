// מסלול חיים · view3d — the environment `meet-room`: a small meeting room where business is talked over.
// Data only; room-env.js builds it and stage-room.js plays it (opts.def). Metres; axes as in env-shop.js. Inner floor
// 4.4 × 4.4 m (x −2.2 … 2.2, z −4.4 … 0), walls 2.6 m. The camera looks in through the south wall.
//
// A meeting table stands lengthwise away from the camera with two chairs on each long side, so the two people who sit across
// it are both seen from the side. On the back wall: the door (west), a whiteboard on its stand with a chart drawn on it, a
// window (east). A water cooler on the east wall, a plant by the door, a sideboard with a flask, a coat stand, a clock and
// prints on the side walls. The other person is the mentor: he stands at the whiteboard and can sit down opposite the player.
import { WPAL, meetTableKit, meetChairKit, whiteboardKit, coolerKit, plantKit, sideboardKit, papersKit, coatStandKit, decal, chartDraw, clockDraw, printDraw } from './work-kit.js';

const PI = Math.PI, W = 'assets/lifesim/work/';
const LOOK = { wall: 0xeee9df, wallSide: 0xe4dfd3, floor: 0x8f98a0, floorLine: 0x848d95, tiles: 0.55, skirt: 0xf7f3ea, door: 0xb08a66, frame: 0xf7f3ea };
export const DRESSINGS = Object.freeze({
  meeting: { id: 'meeting', label: 'פגישה', look: LOOK, marks: [],
    signs: [['חדר ישיבות', 0.5, 0.16, [-1.6, 1.72, -4.468], 0, { bg: 0xf7f3e8, fg: 0x2b3f5c, border: 0x8f98a0 }]],
    decals: [
      { text: 'תוכנית צמיחה', make: () => decal(1.42, 0.94, chartDraw('תוכנית צמיחה')), at: [-0.2, 1.3, -3.985] },
      { make: () => decal(0.42, 0.42, clockDraw(), { alpha: true, px: 256 }), at: [-2.193, 2.0, -2.2], yaw: PI / 2 },
      { make: () => decal(0.8, 0.58, printDraw({ kind: 'plan', frame: '#3d434a', caption: 'העיר שלנו' })), at: [-2.193, 1.6, -1.15], yaw: PI / 2 },
      { make: () => decal(0.9, 0.62, printDraw({ colours: ['#dfe7ea', '#9fb3c0', '#5f7f93', '#f3e3b8'], frame: '#3d434a' })), at: [2.193, 1.62, -1.2], yaw: -PI / 2 },
    ] },
});

export const DEF = Object.freeze({
  id: 'meet-room', title: 'חדר הישיבות',
  SIZE: Object.freeze({ w: 4.4, d: 4.4, h: 2.6 }),
  NAV: Object.freeze({ radius: 0.26, cell: 0.2, margin: 0.3, front: 0.2 }),
  OPENINGS: Object.freeze([
    { kind: 'door', x: -1.6, w: 0.9, h: 2.05, open: 0 },
    { kind: 'window', x: 1.35, w: 1.1, h: 1.2, y: 0.95, patch: [1.4, 0.5] },
  ]),
  /** Generated props (assets/lifesim/work/): the whole meeting set fits the medium tier, so medium and high show the same room. */
  FILES: Object.freeze({
    meeting_table: { file: W + 'meeting_table.glb', tier: 'medium' }, meeting_chair: { file: W + 'meeting_chair.glb', tier: 'medium', sat: 0.8 }, whiteboard: { file: W + 'whiteboard.glb', tier: 'medium' },
    water_cooler: { file: W + 'water_cooler.glb', tier: 'medium' }, rubber_plant: { file: W + 'rubber_plant.glb', tier: 'high' },
  }),
  ITEMS: Object.freeze([
    { key: 'table', kit: (b) => meetTableKit(b, { w: 1.65, d: 1.02 }), at: [0, -1.9], yaw: PI / 2, foot: [1.65, 1.02], prop: 'meeting_table', scale: [0.75, 1, 0.75] },
    { key: 'chair-nw', kit: (b) => meetChairKit(b), at: [-0.97, -2.3], yaw: PI / 2, foot: [0.58, 0.6], prop: 'meeting_chair' },
    { key: 'chair-sw', kit: (b) => meetChairKit(b), at: [-0.97, -1.5], yaw: PI / 2, foot: [0.58, 0.6], prop: 'meeting_chair' },
    { key: 'chair-ne', kit: (b) => meetChairKit(b), at: [0.97, -2.3], yaw: -PI / 2, foot: [0.58, 0.6], prop: 'meeting_chair' },
    { key: 'chair-se', kit: (b) => meetChairKit(b), at: [0.97, -1.5], yaw: -PI / 2, foot: [0.58, 0.6], prop: 'meeting_chair' },
    { key: 'papers', kit: (b) => papersKit(b), at: [0.08, -1.62], y: 0.702, yaw: 0.3 },
    { key: 'whiteboard', kit: (b) => whiteboardKit(b), at: [-0.2, -4.04], foot: [1.7, 0.68], prop: 'whiteboard' },
    { key: 'cooler', kit: (b) => coolerKit(b), at: [1.9, -2.95], yaw: -PI / 2, foot: [0.49, 0.57], prop: 'water_cooler' },
    { key: 'plant', kit: (b) => plantKit(b, { s: 0.8 }), at: [-1.8, -3.05], foot: [0.5, 0.5], prop: 'rubber_plant', scale: 0.8 },
    { key: 'sideboard', kit: (b) => sideboardKit(b, { w: 1.2 }), at: [1.97, -1.2], yaw: -PI / 2, foot: [1.2, 0.42] },
    { key: 'coat-stand', kit: (b) => coatStandKit(b), at: [-1.9, -1.9], foot: [0.36, 0.36] },
  ]),
  ANCHORS: Object.freeze({
    mentor: { npc: true, pos: [0.75, 2.0, -3.35], stand: [-0.1, -3.2], face: 1.75, range: 1.3 },
    chair: { pos: [-0.8, 1.1, -2.3], stand: [-0.55, -3.2], face: PI / 2, range: 0.9, seat: { at: [-0.55, -2.3], face: PI / 2 } },
    papers: { pos: [0.08, 0.95, -1.5], stand: [0, -0.7], face: PI, range: 0.9 },
    whiteboard: { pos: [-0.65, 2.05, -4.0], stand: [-0.5, -3.25], face: PI, range: 0.9 },
    cooler: { pos: [1.9, 1.6, -2.95], stand: [1.25, -3.05], face: PI / 2, range: 0.9 },
    window: { pos: [1.35, 2.3, -4.4], stand: [1.35, -3.78], face: PI, range: 0.9 },
    door: { pos: [-1.6, 2.2, -4.4], stand: [-1.6, -3.78], face: PI, range: 1.0 },
  }),
  NPC: Object.freeze({
    spot: { pos: [0.75, -3.35], yaw: -0.3 }, seat: { stand: [0.55, -3.2], at: [0.55, -2.3], face: -PI / 2 }, centre: [-0.3, -3.3], greet: false,
    castOf: () => 'mentor-m',
    label: (c) => (c && c.name ? c.name + ' · ' : '') + 'המנטור',
  }),
  ENTRY: Object.freeze({ door: { pos: [-1.45, -3.6], yaw: 0 }, inside: { pos: [0, -0.6], yaw: 0 } }),
  CAMERAS: Object.freeze({
    room: { target: [0, 1.0, -2.3], dir: [0, 0.5, 1], w: 2.3, h: 2.1, fov: 34, follow: 0.5, followMax: 0.5 },
    talk: { dir: [0.5, 0.34, 1], w: 1.5, h: 1.3, fov: 30 },
    arrive: { target: [0, 0.9, -2.2], dir: [0.12, 1.0, 1], w: 3.2, h: 3.1, fov: 34, follow: 0, followMax: 0 },
  }),
  CAMERA_BOX: Object.freeze([-6, 1.6, 0.5, 6, 20, 30]),
  /** The shop's inside light (stage.js STAGE_LIGHTS.interior), a touch brighter for the window. */
  LIGHT: Object.freeze({ bg: 0x80776a, exposure: 1.06, hemi: [0xffecd6, 0x9a8870, 1.3], key: [0xffe4c0, 1.9, [1.6, 8, 5.5]], fill: [0xffe2c4, 0.5, [-4, 3, 3]] }),
  HINT: 'הקשה על הרצפה — ללכת. הקשה על נקודה — לגשת אליה.',
  DRESSINGS,
  dressOf() { return DRESSINGS.meeting; },
});
