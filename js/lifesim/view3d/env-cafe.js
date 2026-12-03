// מסלול חיים · view3d — the environment `work-cafe`: the first workplace, a small neighbourhood café seen from its street side.
// Data only; room-env.js builds it and stage-room.js plays it (opts.def). Metres; axes as in env-shop.js (X east, Y up, Z south =
// towards the camera). Inner floor 4.8 × 4.7 m (x −2.4 … 2.4, z −4.7 … 0), walls 2.7 m.
//
// From the back wall towards the camera: the back counter (espresso machine; today's menu on a framed board on the wall above it, a
// shelf of cups over that), the staff aisle, the service counter (a pastry display and the till), then the customers' side — two
// round tables with bentwood chairs. East of the staff door, behind a short stub of wall, the back nook: staff lockers under a
// transom window, a stock shelf; the mop bucket waits at the end of the aisle. Composed for a phone first: everything that
// matters stands between z −4.7 and −1, nothing but floor in the last metre before the camera.
// The player works here: the way in (ENTRY.door) is behind the counter. The other person is the shift manager.
import { counter } from './kit.js';
import { WPAL, espressoKit, pastryKit, registerKit, roundTableKit, cafeChairKit, lockerKit, mopKit, stockShelfKit, backCounterKit, cupsKit, wallShelfKit, decal, menuDraw, printDraw, noticeDraw, clockDraw } from './work-kit.js';

const PI = Math.PI, W = 'assets/lifesim/work/';
const LOOK = { wall: 0xf0e3ca, wallSide: 0xe7d8bc, floor: 0xb99270, floorLine: 0xa67f5c, planks: 0.26, skirt: 0x7a5a40, door: 0x7a5a40, frame: 0xf3ead9 };
export const MENU = Object.freeze([['קפה הפוך', '14'], ['אספרסו', '9'], ['תה נענע', '10'], ['קרואסון', '12']]);
const BASE_DRESSINGS = Object.freeze({
  shift: { id: 'shift', label: 'משמרת', look: LOOK,
    marks: [],
    signs: [['לעובדים בלבד', 0.5, 0.16, [0.45, 1.72, -4.768], 0, { bg: 0xf7f3e8, fg: 0x3a3f4a, border: 0x7a5a40 }]],
    decals: [
      { text: 'התפריט שלנו', make: () => decal(1.5, 1.0, menuDraw('התפריט שלנו', MENU, { frame: '#7a5a40' }), { px: 768 }), at: [-1.02, 1.56, -4.688] },   // the menu: a framed board on the back wall, drawn here
      { make: () => decal(0.8, 0.58, printDraw({ colours: ['#e9dcc0', '#b98f66', '#7a5a40', '#f3ead9'], caption: 'קפה של בוקר' })), at: [-2.393, 1.62, -1.75], yaw: PI / 2 },
      { text: 'מבצע היום', make: () => decal(0.5, 0.62, noticeDraw('מבצע היום', ['קפה + מאפה', '19 ₪'], { bg: '#2f4a3f', head: '#f0d58a', border: '#b5713c' })), at: [-2.393, 1.5, -3.3], yaw: PI / 2 },
      { text: 'סידור משמרות', make: () => decal(0.62, 0.46, noticeDraw('סידור משמרות', ['א׳–ג׳ · בוקר', 'ד׳–ה׳ · ערב'], { border: '#6f879c', head: '#2b3f5c' })), at: [2.393, 1.72, -3.3], yaw: -PI / 2 },
      { make: () => decal(0.42, 0.42, clockDraw(), { alpha: true, px: 256 }), at: [2.393, 2.0, -2.05], yaw: -PI / 2 },
      { make: () => decal(0.6, 0.76, printDraw({ colours: ['#dfe7e4', '#a9bfb2', '#6f8f72', '#f0d9a0'], frame: '#7a5a40' })), at: [2.393, 1.6, -0.95], yaw: -PI / 2 },
    ] },
});

// [ch6] the same room as the second branch (a story place of content/story_places_ch6.js): the sign over the door, the opening notice, the schedule of two places — and two
// more items (a shelf end-cap, the staff schedule board) that exist only in this dressing. The low tier downloads no prop: the kits below stand in.
export const DRESSINGS = Object.freeze({ ...BASE_DRESSINGS, branch: Object.freeze({ ...BASE_DRESSINGS.shift, id: 'branch', label: 'הסניף השני',
  signs: [['הסניף השני', 0.5, 0.16, [0.45, 1.72, -4.768], 0, { bg: 0xf7f3e8, fg: 0x3a3f4a, border: 0x7a5a40 }]],
  decals: BASE_DRESSINGS.shift.decals.map((d) => (d.text === 'מבצע היום' ? { ...d, text: 'מבצע פתיחה', make: () => decal(0.5, 0.62, noticeDraw('מבצע פתיחה', ['חודשיים', 'מחירי היכרות'], { bg: '#2f4a3f', head: '#f0d58a', border: '#b5713c' })) }
    : d.text === 'סידור משמרות' ? { ...d, text: 'שני מקומות', make: () => decal(0.62, 0.46, noticeDraw('שני מקומות', ['חנות · סניף', 'מי מחליט כשלא כאן'], { border: '#6f879c', head: '#2b3f5c' })) } : d)) }) });
export const BRANCH_ITEMS = Object.freeze([
  { key: 'endcap', in: ['branch'], kit: (b) => b.box('matte', [0, 0.65, 0], [0.4, 1.3, 0.9], 0xc9a77c, { ao: 0.8 }), at: [-2.0, -0.45], yaw: 0, foot: [0.4, 0.9], prop: 'shelf_endcap', scale: 0.62 },
  { key: 'schedule', in: ['branch'], kit: (b) => b.box('matte', [0, 0, 0], [0.05, 0.5, 0.7], 0xf3ead9, { ao: 0.9 }), at: [2.33, -0.5], y: 1.35, yaw: -PI / 2, prop: 'staff_schedule_board', scale: 0.5 },
]);

export const DEF = Object.freeze({
  id: 'work-cafe', title: 'בית הקפה — מקום העבודה הראשון',
  SIZE: Object.freeze({ w: 4.8, d: 4.7, h: 2.7 }),
  NAV: Object.freeze({ radius: 0.26, cell: 0.2, margin: 0.3, front: 0.2 }),
  OPENINGS: Object.freeze([
    { kind: 'door', x: 0.45, w: 0.9, h: 2.05, open: 0 },
    { kind: 'window', x: 1.72, w: 1.1, h: 0.5, y: 1.95, patch: [0.9, 0.3, 0.5] },
  ]),
  /** Generated props (assets/lifesim/work/, docs/life-sim/ASSETS.md §6): the lowest tier that downloads each. Medium takes the service line and the tables — one painted set in the middle of the picture. */
  FILES: Object.freeze({
    pastry_display: { file: W + 'pastry_display.glb', tier: 'medium' }, espresso_machine: { file: W + 'espresso_machine.glb', tier: 'medium', sat: 0.82 }, cash_register: { file: W + 'cash_register.glb', tier: 'medium' },
    cafe_table_round: { file: W + 'cafe_table_round.glb', tier: 'medium' }, cafe_chair: { file: W + 'cafe_chair.glb', tier: 'medium' },
    shelf_endcap: { file: W + 'shelf_endcap.glb', tier: 'high' }, staff_schedule_board: { file: W + 'staff_schedule_board.glb', tier: 'high' },       // [ch6]
    staff_locker: { file: W + 'staff_locker.glb', tier: 'high' }, stock_shelf: { file: W + 'stock_shelf.glb', tier: 'high' }, mop_bucket: { file: W + 'mop_bucket.glb', tier: 'high', sat: 0.7 },
  }),
  ITEMS: Object.freeze([
    { key: 'back-counter', kit: (b) => backCounterKit(b, { w: 2.0 }), at: [-1.4, -4.42], foot: [2.0, 0.56] },
    { key: 'espresso', kit: (b) => espressoKit(b), at: [-1.98, -4.4], y: 0.9, prop: 'espresso_machine' },
    { key: 'cups-back', kit: (b) => cupsKit(b, { n: 3, jar: false }), at: [-1.62, -4.3], y: 0.9 },
    { key: 'shelf', kit: (b) => { wallShelfKit(b, { w: 1.5 }); b.at(-0.5, 0.015, 0.1, 0, () => cupsKit(b, { n: 5 })); b.at(0.45, 0.015, 0.1, 0, () => cupsKit(b, { n: 2 })); }, at: [-1.45, -4.7], y: 2.2 },
    { key: 'pastry', kit: (b) => pastryKit(b), at: [-1.55, -2.82], foot: [1.7, 0.76], prop: 'pastry_display' },
    { key: 'till-counter', kit: (b) => counter(b, { w: 0.75, d: 0.6, h: 0.95, colour: WPAL.displayWood, panel: 0x9c7254, top: 0xd9d2c0 }), at: [-0.32, -2.82], foot: [0.75, 0.6] },
    { key: 'register', kit: (b) => registerKit(b), at: [-0.32, -2.82], y: 0.97, yaw: PI, prop: 'cash_register' },
    { key: 'mop', kit: (b) => mopKit(b, { s: 0.6 }), at: [-2.12, -3.62], foot: [0.5, 0.45], prop: 'mop_bucket', scale: 0.6 },
    { key: 'table-a', kit: (b) => roundTableKit(b), at: [-1.35, -1.3], foot: [0.67, 0.67], prop: 'cafe_table_round' },
    { key: 'cups-a', kit: (b) => cupsKit(b, { n: 2, jar: false }), at: [-1.42, -1.26], y: 0.745 },
    { key: 'chair-a', kit: (b) => cafeChairKit(b), at: [-2.01, -1.3], yaw: PI / 2, foot: [0.42, 0.42], prop: 'cafe_chair' },
    { key: 'table-b', kit: (b) => roundTableKit(b), at: [1.0, -1.3], foot: [0.67, 0.67], prop: 'cafe_table_round' },
    { key: 'chair-b1', kit: (b) => cafeChairKit(b), at: [0.34, -1.3], yaw: PI / 2, foot: [0.42, 0.42], prop: 'cafe_chair' },
    { key: 'chair-b2', kit: (b) => cafeChairKit(b), at: [1.66, -1.3], yaw: -PI / 2, foot: [0.42, 0.42], prop: 'cafe_chair' },
    ...BRANCH_ITEMS,       // [ch6] only in DRESSINGS.branch (`in`)
    { key: 'stub', kit: (b) => b.box('matte', [0, 1.35, 0], [0.1, 2.7, 0.6], LOOK.wall, { ao: 0.84 }), at: [0.98, -4.4], foot: [0.1, 0.6] },
    { key: 'locker', kit: (b) => lockerKit(b, { dw: 0.45, h: 1.62 }), at: [1.72, -4.47], foot: [1.36, 0.42], prop: 'staff_locker', scale: [0.85, 0.9, 0.9] },
    { key: 'stock', kit: (b) => stockShelfKit(b, { w: 1.42, h: 0.84, d: 0.37 }), at: [2.2, -3.3], yaw: -PI / 2, foot: [1.42, 0.37], prop: 'stock_shelf', scale: 0.42 },
  ]),
  ANCHORS: Object.freeze({
    till: { pos: [-0.32, 1.6, -2.82], stand: [-0.32, -3.67], face: 0, range: 0.9 },
    espresso: { pos: [-1.98, 1.72, -4.4], stand: [-1.5, -3.67], face: -2.6, range: 0.9 },
    clear: { pos: [-1.35, 1.05, -1.3], stand: [-0.5, -1.3], face: -PI / 2, range: 0.9 },
    break: { pos: [1.0, 1.05, -1.3], stand: [0.63, -0.6], face: PI / 2, range: 0.9, seat: { at: [0.76, -1.3], face: PI / 2, table: { h: 0.74, edge: -0.09, in: 0.03 } } },
    locker: { pos: [1.72, 1.95, -4.47], stand: [1.5, -3.65], face: PI, range: 0.9 },
    manager: { npc: true, pos: [1.7, 2.0, -2.3], stand: [1.0, -2.05], face: 1.92, range: 1.3 },
    door: { pos: [0.45, 2.24, -4.7], stand: [0.45, -4.0], face: PI, range: 1.0 },
  }),
  NPC: Object.freeze({
    spot: { pos: [1.7, -2.3], yaw: -0.6 }, seat: { stand: [1.37, -0.6], at: [1.24, -1.3], face: -PI / 2, table: { h: 0.74, edge: -0.09, in: 0.03 } }, centre: [0.4, -2.0], greet: false,
    castOf: (c) => (c && c.model) || 'cafe-manager-f',       // [ch5] a story place of chapter 5 names the employee's model
    label: (c) => (c && c.name ? c.name + ' · ' : '') + (c && c.model && c.role ? c.role : 'מנהלת המשמרת'),
  }),
  /** [life-env3] A customer at the west table (extras.js): a second body of the shift manager's model in other clothes, darker hair, a little taller; she lifts her cup now and then. */
  EXTRAS: Object.freeze([{ id: 'customer', of: 'npc', scale: 1.04, look: { hue: 150, cloth: [0.8, 0.86, 0.95], hair: [0.42, 0.4, 0.42] }, seat: { at: [-1.59, -1.3], face: PI / 2, table: { h: 0.74, edge: -0.09, in: 0.03 }, sip: true } }]),
  ENTRY: Object.freeze({ door: { pos: [0.45, -3.75], yaw: 0 }, inside: { pos: [0.5, -2.2], yaw: 0 } }),
  CAMERAS: Object.freeze({
    room: { target: [0, 0.95, -2.35], dir: [0, 0.5, 1], w: 2.55, h: 2.45, fov: 34, follow: 0.5, followMax: 0.5 },
    talk: { dir: [-0.5, 0.34, 1], w: 1.5, h: 1.3, fov: 30 },
    arrive: { target: [0, 0.9, -2.3], dir: [0.12, 1.0, 1], w: 3.4, h: 3.2, fov: 34, follow: 0, followMax: 0 },
  }),
  CAMERA_BOX: Object.freeze([-6, 1.6, 0.5, 6, 20, 30]),
  /** The shop's inside light (stage.js STAGE_LIGHTS.interior). */
  LIGHT: Object.freeze({ bg: 0x80776a, exposure: 1.04, hemi: [0xffecd6, 0x9a8870, 1.3], key: [0xffe4c0, 1.9, [1.6, 8, 5.5]], fill: [0xffe2c4, 0.5, [-4, 3, 3]] }),
  HINT: 'הקישו על הרצפה כדי ללכת, או על נקודה.',
  DRESSINGS,
  dressOf(view) { return view && view.place && view.place.variant === 'branch' ? DRESSINGS.branch : DRESSINGS.shift; },       // [ch6]
});
