// מסלול חיים · view3d — the environment `lisbon-street`: a small square on a Lisbon street, late afternoon (chapter 3, Portugal).
// Data only; it plays on the room stage (stage-room.js, opts.def) and is built by room-env.js with the street's own ground and
// fronts (DEF.SHELL = lisbonShell, street-env.js) — the pattern of the shop street: fronts along the north, the camera south.
// Metres; axes as in env-shop.js. The walking area is the square: x −5.2 … 5.2, z −4.6 … −0.3; the house fronts stand at z −5.
//
// West to east: a kiosk, the café terrace (a tiled table, two bentwood chairs, a parasol) in front of a tiled town house whose
// door is the player's new home, a lemon tree by that door, a stone planter, the tram rails that come down the side street
// between the houses (the yellow tram stands far up it), the tram stop shelter, a third house. A laundry line hangs across the
// side street between two balconies; three lamps stand along the fronts; the player's suitcase waits by the stop.
// The light is its own: a low warm sun from the west with long shadows, a peach sky — not the white noon of the Israeli street.
// The player here is ten years older (hero-m-30 / hero-f-30 / hero-n-30); the other person is a local at the café table.
import { suitcaseKit } from './room-kit.js';
import { cafeChairKit, decal, noticeDraw } from './work-kit.js';
import { LPAL, lisbonShell, houseKit, kioskKit, shelterKit, lisbonLampKit, tiledTableKit, parasolKit, planterKit, lemonTreeKit, laundryKit, railingKit, tramKit } from './street-env.js';

const PI = Math.PI, L = 'assets/lifesim/lisbon/';
export const DRESSINGS = Object.freeze({
  evening: { id: 'evening', label: 'אחר הצהריים', look: {}, marks: [], signs: [],
    decals: [
      { text: 'קיוסק', make: () => decal(0.9, 0.3, noticeDraw('קיוסק', [' '], { bg: '#e9dfc2', head: '#2a4a40' })), at: [-4.3, 1.95, -2.86] },
      { text: 'תחנת החשמלית', make: () => decal(1.3, 0.34, noticeDraw('תחנת החשמלית', [' '], { bg: '#2c4a44', head: '#f1e6cf' })), at: [3.02, 1.86, -2.8], yaw: -PI / 2 },
    ] },
});

export const DEF = Object.freeze({
  id: 'lisbon-street', title: 'רחוב בליסבון',
  outdoor: true,
  SIZE: Object.freeze({ w: 11, d: 5, h: 6.2 }),
  NAV: Object.freeze({ radius: 0.26, cell: 0.2, margin: 0.3, front: 0.3, walk: Object.freeze([Object.freeze([-5.2, -4.6, 5.2, -0.3])]) }),
  OPENINGS: Object.freeze([]),
  SHELL: lisbonShell,
  /** What lisbonShell builds around the square. */
  STREET: Object.freeze({ ground: [-16, -8, 16, 5], rails: [0.75, 1.65], gap: [-0.6, 3.0], front: -5, far: -24, houses: [[-6.6, LPAL.plasterRose], [-2.6, LPAL.plaster], [5.0, LPAL.plaster], [9.0, LPAL.plasterRose]] }),
  /** Generated props (assets/lifesim/lisbon/, docs/life-sim/ASSETS.md §5). Medium: the house front (one file, four houses), the kiosk, the tiled table and the lamps. */
  FILES: Object.freeze({
    townhouse_facade_a: { file: L + 'townhouse_facade_a.glb', tier: 'medium' }, street_kiosk: { file: L + 'street_kiosk.glb', tier: 'medium' }, tiled_cafe_table: { file: L + 'tiled_cafe_table.glb', tier: 'medium' }, lisbon_lamp: { file: L + 'lisbon_lamp.glb', tier: 'medium' },
    cafe_chair: { file: 'assets/lifesim/work/cafe_chair.glb', tier: 'high' }, tram_stop_shelter: { file: L + 'tram_stop_shelter.glb', tier: 'high' }, cafe_parasol: { file: L + 'cafe_parasol.glb', tier: 'high', sat: 0.7 },
    cobble_planter: { file: L + 'cobble_planter.glb', tier: 'high' }, lemon_tree: { file: L + 'lemon_tree.glb', tier: 'high' }, laundry_line: { file: L + 'laundry_line.glb', tier: 'high' }, balcony_railing: { file: L + 'balcony_railing.glb', tier: 'high' },
    tram_yellow: { file: L + 'tram_yellow.glb', tier: 'high' }, suitcase: { file: 'assets/lifesim/rooms/suitcase.glb', tier: 'high', sat: 0.8 },
  }),
  ITEMS: Object.freeze([
    { key: 'house-a', kit: (b) => houseKit(b, { colour: 0xb9a7a0 }), at: [-6.6, -5.44], prop: 'townhouse_facade_a', scale: [-1, 1, 1], tint: [1.0, 0.9, 0.86] },
    { key: 'house-b', kit: (b) => houseKit(b), at: [-2.6, -5.44], prop: 'townhouse_facade_a' },
    { key: 'house-c', kit: (b) => houseKit(b, { colour: 0xc9b98f }), at: [5.0, -5.44], prop: 'townhouse_facade_a', scale: [-1, 1, 1], tint: [1.0, 0.95, 0.78] },
    { key: 'house-d', kit: (b) => houseKit(b, { colour: LPAL.tileDeep }), at: [9.0, -5.44], prop: 'townhouse_facade_a', tint: [0.92, 0.96, 1.0] },
    { key: 'kiosk', kit: (b) => kioskKit(b, { s: 0.8 }), at: [-4.3, -3.6], foot: [2.0, 1.78], prop: 'street_kiosk', scale: 0.8 },
    { key: 'table', kit: (b) => tiledTableKit(b), at: [-1.9, -2.2], foot: [0.89, 0.89], prop: 'tiled_cafe_table' },
    { key: 'chair-w', kit: (b) => cafeChairKit(b), at: [-2.81, -2.2], yaw: PI / 2, foot: [0.45, 0.45], prop: 'cafe_chair' },
    { key: 'chair-e', kit: (b) => cafeChairKit(b), at: [-0.99, -2.2], yaw: -PI / 2, foot: [0.45, 0.45], prop: 'cafe_chair' },
    { key: 'parasol', kit: (b) => parasolKit(b), at: [-1.9, -3.05], foot: [0.44, 0.44], prop: 'cafe_parasol' },
    { key: 'lemon', kit: (b) => lemonTreeKit(b), at: [-1.25, -4.5], foot: [0.6, 0.5], prop: 'lemon_tree' },
    { key: 'planter', kit: (b) => planterKit(b), at: [-0.2, -3.4], foot: [1.4, 1.4], prop: 'cobble_planter' },
    { key: 'lamp-a', kit: (b) => lisbonLampKit(b), at: [-0.38, -4.6], foot: [0.3, 0.3], prop: 'lisbon_lamp' },
    { key: 'lamp-b', kit: (b) => lisbonLampKit(b), at: [2.78, -4.6], foot: [0.3, 0.3], prop: 'lisbon_lamp' },
    { key: 'lamp-c', kit: (b) => lisbonLampKit(b), at: [-5.25, -1.2], foot: [0.3, 0.3], prop: 'lisbon_lamp' },
    { key: 'shelter', kit: (b) => shelterKit(b, { s: 0.8 }), at: [3.8, -2.8], yaw: -PI / 2, foot: [2.86, 1.54], prop: 'tram_stop_shelter', scale: 0.8 },
    { key: 'suitcase', kit: (b) => suitcaseKit(b), at: [2.3, -1.25], yaw: 0.4, foot: [0.32, 0.28], prop: 'suitcase' },
    { key: 'laundry', kit: (b) => laundryKit(b, { w: 3.6 }), at: [1.2, -5.3], y: 2.35, prop: 'laundry_line', scale: [1.2, 1, 1] },
    { key: 'railing', kit: (b) => railingKit(b), at: [5.0, -4.72], y: 2.6, prop: 'balcony_railing', scale: [0.8, 0.8, 0.8] },
    { key: 'tram', kit: (b) => tramKit(b), at: [1.2, -15.5], yaw: PI / 2, prop: 'tram_yellow' },
  ]),
  ANCHORS: Object.freeze({
    local: { npc: true, pos: [-0.6, 2.0, -1.3], stand: [0.25, -1.4], face: -1.45, range: 1.3 },
    table: { pos: [-1.9, 1.05, -2.2], stand: [-2.5, -1.4], face: PI / 2, range: 0.9, seat: { at: [-2.39, -2.2], face: PI / 2 } },
    kiosk: { pos: [-4.3, 2.45, -2.9], stand: [-4.3, -2.3], face: PI, range: 1.0 },
    tramstop: { pos: [3.5, 2.3, -2.8], stand: [2.3, -2.8], face: PI / 2, range: 1.0 },
    lemon: { pos: [-1.25, 1.75, -4.5], stand: [-1.2, -3.85], face: PI, range: 0.9 },
    suitcase: { pos: [2.3, 0.95, -1.25], stand: [1.65, -1.25], face: PI / 2, range: 0.9 },
    door: { pos: [-2.6, 2.75, -5.0], stand: [-2.6, -4.2], face: PI, range: 1.0 },
  }),
  NPC: Object.freeze({
    spot: { pos: [-0.6, -1.3], yaw: 0.4 }, seat: { stand: [-1.3, -1.4], at: [-1.41, -2.2], face: -PI / 2 }, centre: [-1.0, -0.9], greet: true,
    castOf: () => 'local-m',
    label: (c) => (c && c.name ? c.name + ' · ' : '') + 'שכן מהרחוב',
  }),
  ENTRY: Object.freeze({ door: { pos: [1.7, -2.2], yaw: -0.5 }, inside: { pos: [0.4, -1.2], yaw: 0 } }),
  CAMERAS: Object.freeze({
    room: { target: [-0.6, 1.25, -2.7], dir: [0, 0.4, 1], w: 3.2, h: 2.5, fov: 34, follow: 0.85, followMax: 2.8 },
    talk: { dir: [0.5, 0.3, 1], w: 1.6, h: 1.35, fov: 30 },
    arrive: { target: [0, 1.4, -3.0], dir: [0.1, 0.7, 1], w: 5.0, h: 4.0, fov: 34, follow: 0, followMax: 0 },
  }),
  CAMERA_BOX: Object.freeze([-10, 1.6, 0.5, 10, 20, 34]),
  /** Late afternoon in Lisbon: a peach sky, a low amber sun from the south-west, a cool fill from the east. Not the shop street's light. */
  LIGHT: Object.freeze({ name: 'lisbon-evening', bg: 0xf3cf9e, fog: 0xf3cf9e, fogNear: 30, fogFar: 70, exposure: 1.02, shadow: 11, hemi: [0xffe6c2, 0xb39672, 1.05], key: [0xffc07a, 2.5, [-7.5, 6.5, 6]], fill: [0xb9cde6, 0.42, [5, 3, 4]] }),
  HINT: 'הקשה על המדרכה — ללכת. הקשה על נקודה — לגשת אליה.',
  DRESSINGS,
  dressOf() { return DRESSINGS.evening; },
});
