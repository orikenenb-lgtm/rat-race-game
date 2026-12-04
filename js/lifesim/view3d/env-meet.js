// מסלול חיים · view3d — the environment `meet-room`: a small meeting room where business is talked over.
// Data only; room-env.js builds it and stage-room.js plays it (opts.def). Metres; axes as in env-shop.js. Inner floor
// 4.8 × 4.9 m (x −2.4 … 2.4, z −4.9 … 0), walls 2.6 m. The camera looks in through the south wall.
//
// A meeting table stands lengthwise away from the camera with two chairs on each long side, so the two people who sit across
// it are both seen from the side. On the back wall: the door (west), a whiteboard on its stand with a chart drawn on it, a
// window (east). A water cooler in the corner by the window, a plant and a sideboard with a flask on the east wall, a clock
// and prints on the side walls. The west side of the table is left free: it is the way round. The other person is the mentor: he stands at the whiteboard and can sit down opposite the player.
import { meetTableKit, meetChairKit, whiteboardKit, coolerKit, plantKit, sideboardKit, papersKit, decal, chartDraw, clockDraw, printDraw } from './work-kit.js';

const PI = Math.PI, W = 'assets/lifesim/work/';
const LOOK = { wall: 0xeee9df, wallSide: 0xe4dfd3, floor: 0x8f98a0, floorLine: 0x848d95, tiles: 0.55, skirt: 0xf7f3ea, door: 0xb08a66, frame: 0xf7f3ea };
const MEETING = { id: 'meeting', label: 'פגישה', look: LOOK, marks: [],
    signs: [['חדר ישיבות', 0.5, 0.16, [-1.75, 1.72, -4.968], 0, { bg: 0xf7f3e8, fg: 0x2b3f5c, border: 0x8f98a0 }]],
    decals: [
      { text: 'תוכנית צמיחה', make: () => decal(1.42, 0.94, chartDraw('תוכנית צמיחה')), at: [-0.2, 1.3, -4.462] },
      { make: () => decal(0.42, 0.42, clockDraw(), { alpha: true, px: 256 }), at: [-2.393, 2.0, -2.3], yaw: PI / 2 },
      { make: () => decal(0.8, 0.58, printDraw({ kind: 'plan', frame: '#3d434a', caption: 'העיר שלנו' })), at: [-2.393, 1.6, -1.2], yaw: PI / 2 },
      { make: () => decal(0.9, 0.62, printDraw({ colours: ['#dfe7ea', '#9fb3c0', '#5f7f93', '#f3e3b8'], frame: '#3d434a' })), at: [2.393, 1.75, -2.45], yaw: -PI / 2 },
    ] };
export const DRESSINGS = Object.freeze({
  meeting: MEETING,
  /** [life-env3] the same room for the scenes with the rival in it (EXTRAS below): `place.variant === 'with-rival'` */
  'with-rival': { ...MEETING, id: 'with-rival', label: 'פגישה עם המתחרה' },
});

export const DEF = Object.freeze({
  id: 'meet-room', title: 'חדר הישיבות',
  SIZE: Object.freeze({ w: 4.8, d: 4.9, h: 2.6 }),
  NAV: Object.freeze({ radius: 0.26, cell: 0.2, margin: 0.3, front: 0.2 }),
  OPENINGS: Object.freeze([
    { kind: 'door', x: -1.75, w: 0.9, h: 2.05, open: 0 },
    { kind: 'window', x: 1.35, w: 1.1, h: 1.2, y: 0.95, patch: [1.4, 0.5] },
  ]),
  /** Generated props (assets/lifesim/work/): the whole meeting set fits the medium tier, so medium and high show the same room. */
  FILES: Object.freeze({
    meeting_table: { file: W + 'meeting_table.glb', tier: 'medium' }, meeting_chair: { file: W + 'meeting_chair.glb', tier: 'medium', sat: 0.8 }, whiteboard: { file: W + 'whiteboard.glb', tier: 'medium' },
    water_cooler: { file: W + 'water_cooler.glb', tier: 'medium' }, rubber_plant: { file: W + 'rubber_plant.glb', tier: 'high' },
  }),
  ITEMS: Object.freeze([
    { key: 'table', kit: (b) => meetTableKit(b, { w: 2.2, d: 1.36 }), at: [0, -2.2], yaw: PI / 2, foot: [2.2, 1.36], prop: 'meeting_table' },
    { key: 'chair-nw', kit: (b) => meetChairKit(b), at: [-0.99, -2.65], yaw: PI / 2, foot: [0.58, 0.6], prop: 'meeting_chair' },
    { key: 'chair-sw', kit: (b) => meetChairKit(b), at: [-0.99, -1.75], yaw: PI / 2, foot: [0.58, 0.6], prop: 'meeting_chair' },
    { key: 'chair-ne', kit: (b) => meetChairKit(b), at: [0.99, -2.65], yaw: -PI / 2, foot: [0.58, 0.6], prop: 'meeting_chair' },
    { key: 'chair-se', kit: (b) => meetChairKit(b), at: [0.99, -1.75], yaw: -PI / 2, foot: [0.58, 0.6], prop: 'meeting_chair' },
    { key: 'papers', kit: (b) => papersKit(b), at: [0.1, -1.9], y: 0.706, yaw: 0.3 },
    { key: 'whiteboard', kit: (b) => whiteboardKit(b), at: [-0.2, -4.54], foot: [1.7, 0.68], prop: 'whiteboard' },
    { key: 'cooler', kit: (b) => coolerKit(b), at: [2.1, -4.6], foot: [0.49, 0.57], prop: 'water_cooler' },
    { key: 'plant', kit: (b) => plantKit(b, { s: 0.8 }), at: [2.06, -1.35], foot: [0.5, 0.5], prop: 'rubber_plant', scale: 0.8 },
    { key: 'sideboard', kit: (b) => sideboardKit(b, { w: 1.0 }), at: [2.17, -2.45], yaw: -PI / 2, foot: [1.0, 0.42] },
  ]),
  ANCHORS: Object.freeze({
    mentor: { npc: true, pos: [1.0, 2.0, -4.12], stand: [0.15, -3.75], face: 1.98, range: 1.3 },
    chair: { pos: [-0.9, 1.1, -2.65], stand: [-0.7, -3.6], face: PI / 2, range: 0.9, seat: { at: [-0.57, -2.65], face: PI / 2, table: { h: 0.705, edge: -0.11 } } },
    papers: { pos: [0.1, 0.95, -1.9], stand: [0, -0.6], face: PI, range: 0.9 },
    whiteboard: { pos: [-0.65, 2.05, -4.5], stand: [-0.9, -3.8], face: PI, range: 0.9 },
    cooler: { pos: [2.1, 1.6, -4.6], stand: [2.0, -3.9], face: PI, range: 0.9 },
    window: { pos: [1.45, 2.3, -4.9], stand: [1.4, -4.1], face: PI, range: 0.9 },
    door: { pos: [-1.75, 2.2, -4.9], stand: [-1.75, -4.28], face: PI, range: 1.0 },
  }),
  NPC: Object.freeze({
    spot: { pos: [1.0, -4.12], yaw: -0.35 }, seat: { stand: [0.7, -3.6], at: [0.57, -2.65], face: -PI / 2, table: { h: 0.705, edge: -0.11 } }, centre: [-0.3, -3.75], greet: false,
    castOf: (c) => (c && (c.model === 'friend-f' || c.model === 'buyer-m' || c.model === 'realtor-f' || c.model === 'local-m' || (c.model === 'partner-m' && c.person !== 'partner')) ? c.model : c && c.person === 'partner' ? (c.g === 'f' ? 'partner-f' : 'partner-m') : 'mentor-m'),      // [life-ch] chapter 4: the partner sits where the mentor does; [ch13] the London buyer (local-m) and the bank desk (partner-m)
    label: (c) => (c && c.name ? c.name + ' · ' : '') + (c && c.person === 'partner' ? (c.g === 'f' ? 'השותפה' : 'השותף') : c && (c.model === 'local-m' || c.model === 'partner-m' || c.model === 'buyer-m' || c.model === 'realtor-f' || c.model === 'friend-f') && c.role ? c.role : 'המנטור'),
  }),
  /** [life-env3] The rival (extras.js), only in the dressing `with-rival`: he stands by the window with his eyes on the table. A second body of the mentor's model: dark suit, dark hair, taller. */
  EXTRAS: Object.freeze([{ id: 'rival', of: 'npc', in: ['with-rival'], scale: 1.06, look: { hue: 0, cloth: [0.17, 0.2, 0.32], hair: [0.3, 0.26, 0.24] }, stand: { pos: [2.05, -3.3], yaw: -1.0, look: [0, -2.2] } }]),
  ENTRY: Object.freeze({ door: { pos: [-1.65, -4.1], yaw: 0 }, inside: { pos: [0, -0.6], yaw: 0 } }),
  CAMERAS: Object.freeze({
    room: { target: [0, 0.95, -2.2], dir: [0, 0.5, 1], w: 2.55, h: 2.35, fov: 34, follow: 0.5, followMax: 0.5 },
    talk: { dir: [0.5, 0.34, 1], w: 1.5, h: 1.3, fov: 30 },
    arrive: { target: [0, 0.9, -2.2], dir: [0.12, 1.0, 1], w: 3.2, h: 3.1, fov: 34, follow: 0, followMax: 0 },
  }),
  CAMERA_BOX: Object.freeze([-6, 1.6, 0.5, 6, 20, 30]),
  /** The shop's inside light (stage.js STAGE_LIGHTS.interior), a touch brighter for the window. */
  LIGHT: Object.freeze({ bg: 0x80776a, exposure: 1.04, hemi: [0xffecd6, 0x9a8870, 1.3], key: [0xffe4c0, 1.9, [1.6, 8, 5.5]], fill: [0xffe2c4, 0.5, [-4, 3, 3]] }),
  HINT: 'הקישו על הרצפה כדי ללכת, או על נקודה.',
  DRESSINGS,
  dressOf(view) { return view && view.place && view.place.variant === 'with-rival' ? DRESSINGS['with-rival'] : DRESSINGS.meeting; },
});
