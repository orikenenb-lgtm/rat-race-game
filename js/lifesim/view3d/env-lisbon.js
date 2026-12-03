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
import { cafeChairKit, signPlate, plateDraw } from './work-kit.js';
import { LPAL, lisbonShell, houseKit, kioskKit, shelterKit, lisbonLampKit, tiledTableKit, parasolKit, planterKit, lemonTreeKit, laundryKit, railingKit, tramKit, parasolTop, tileTop } from './street-env.js';

const PI = Math.PI, L = 'assets/lifesim/lisbon/';
export const DRESSINGS = Object.freeze({
  evening: { id: 'evening', label: 'אחר הצהריים', look: {}, marks: [], signs: [],
    decals: [
      { make: () => parasolTop(), at: [-1.4, 2.3, -2.72] },
      { make: () => tileTop(0.86), at: [-1.4, 0.733, -2.0], tiers: ['low', 'medium'] },   // the kit table's top is drawn tiles: the terrace (table, chairs, parasol) is one style below the high tier
      { text: 'קיוסק', make: () => signPlate(0.86, 0.3, plateDraw('קיוסק', { bg: '#efe6cc', fg: '#2a4a40' }), { text: 'קיוסק' }), at: [-3.3, 1.66, -2.84] },
      { text: 'תחנת החשמלית', make: () => signPlate(1.5, 0.3, plateDraw('תחנת החשמלית', { bg: '#2c4a44', fg: '#f4ead2', border: '#f4ead2' }), { text: 'תחנת החשמלית', px: 768 }), at: [3.67, 1.95, -2.8], yaw: -PI / 2 },
    ] },
});

export const DEF = Object.freeze({
  id: 'lisbon-street', title: 'רחוב בליסבון',
  outdoor: true,
  SIZE: Object.freeze({ w: 11, d: 5, h: 6.2 }),
  NAV: Object.freeze({ radius: 0.26, cell: 0.2, margin: 0.3, front: 0.3, walk: Object.freeze([Object.freeze([-5.0, -4.6, 5.6, -0.3])]) }),
  OPENINGS: Object.freeze([]),
  SHELL: lisbonShell,
  /** What lisbonShell builds around the square. */
  STREET: Object.freeze({ ground: [-16, -8, 17, 5], rails: [1.75, 2.65], gap: [0.4, 4.0], front: -5, far: -22, houses: [[-5.6, LPAL.plasterRose], [-1.6, LPAL.plaster], [6.0, LPAL.plaster], [10.0, LPAL.plasterRose]] }),
  /** Generated props (assets/lifesim/lisbon/, docs/life-sim/ASSETS.md §6). Medium: the house front (one file, four houses), the kiosk and the lamps — the terrace is kit and drawn pieces together. */
  FILES: Object.freeze({
    townhouse_facade_a: { file: L + 'townhouse_facade_a.glb', tier: 'medium' }, street_kiosk: { file: L + 'street_kiosk.glb', tier: 'medium' }, lisbon_lamp: { file: L + 'lisbon_lamp.glb', tier: 'medium' },
    tiled_cafe_table: { file: L + 'tiled_cafe_table.glb', tier: 'high' },
    cafe_chair: { file: 'assets/lifesim/work/cafe_chair.glb', tier: 'high' }, tram_stop_shelter: { file: L + 'tram_stop_shelter.glb', tier: 'high' },
    cobble_planter: { file: L + 'cobble_planter.glb', tier: 'high' }, lemon_tree: { file: L + 'lemon_tree.glb', tier: 'high' }, laundry_line: { file: L + 'laundry_line.glb', tier: 'high' }, balcony_railing: { file: L + 'balcony_railing.glb', tier: 'high' },
    tram_yellow: { file: L + 'tram_yellow.glb', tier: 'high', sat: 0.78 }, suitcase: { file: 'assets/lifesim/rooms/suitcase.glb', tier: 'high', sat: 0.8 },
  }),
  ITEMS: Object.freeze([
    { key: 'house-a', kit: (b) => houseKit(b, { colour: 0xb9a7a0 }), at: [-5.6, -5.44], prop: 'townhouse_facade_a', scale: [-1, 1, 1], tint: [1.0, 0.9, 0.86] },
    { key: 'house-b', kit: (b) => houseKit(b), at: [-1.6, -5.44], prop: 'townhouse_facade_a' },
    { key: 'house-c', kit: (b) => houseKit(b, { colour: 0xc9b98f }), at: [6.0, -5.44], prop: 'townhouse_facade_a', scale: [-1, 1, 1], tint: [1.0, 0.95, 0.78] },
    { key: 'house-d', kit: (b) => houseKit(b, { colour: LPAL.tileDeep }), at: [10.0, -5.44], prop: 'townhouse_facade_a', tint: [0.92, 0.96, 1.0] },
    { key: 'kiosk', kit: (b) => kioskKit(b, { s: 0.72 }), at: [-3.3, -3.45], foot: [1.82, 1.6], prop: 'street_kiosk', scale: 0.72 },
    { key: 'table', kit: (b) => tiledTableKit(b), at: [-1.4, -2.0], foot: [0.89, 0.89], prop: 'tiled_cafe_table' },
    { key: 'chair-w', kit: (b) => cafeChairKit(b), at: [-2.17, -2.0], yaw: PI / 2, foot: [0.45, 0.45], prop: 'cafe_chair' },
    { key: 'chair-e', kit: (b) => cafeChairKit(b), at: [-0.63, -2.0], yaw: -PI / 2, foot: [0.45, 0.45], prop: 'cafe_chair' },
    { key: 'parasol', kit: (b) => parasolKit(b, { bare: true }), at: [-1.4, -2.72], foot: [0.36, 0.36], tall: 2.5 },   // the canopy is drawn (decals: parasolTop) — the same striped parasol on every tier
    { key: 'lemon', kit: (b) => lemonTreeKit(b), at: [-0.45, -4.5], foot: [0.6, 0.5], prop: 'lemon_tree' },
    { key: 'planter', kit: (b) => planterKit(b), at: [0.76, -3.76], foot: [1.4, 1.4], prop: 'cobble_planter' },
    { key: 'lamp-a', kit: (b) => lisbonLampKit(b), at: [0.16, -4.66], foot: [0.26, 0.26], prop: 'lisbon_lamp' },
    { key: 'lamp-b', kit: (b) => lisbonLampKit(b), at: [3.78, -4.6], foot: [0.3, 0.3], prop: 'lisbon_lamp' },
    { key: 'lamp-c', kit: (b) => lisbonLampKit(b), at: [-4.75, -4.62], foot: [0.3, 0.3], prop: 'lisbon_lamp' },
    { key: 'shelter', kit: (b) => shelterKit(b, { s: 0.8 }), at: [4.45, -2.8], yaw: -PI / 2, foot: [2.86, 1.54], prop: 'tram_stop_shelter', scale: 0.8 },
    { key: 'suitcase', kit: (b) => suitcaseKit(b), at: [1.95, -2.05], yaw: 0.4, foot: [0.32, 0.28], prop: 'suitcase' },
    { key: 'laundry', kit: (b) => laundryKit(b, { w: 3.6 }), at: [2.2, -5.5], y: 4.0, prop: 'laundry_line', scale: [1.2, 1, 1] },   // high between the top floors: above the tram in the picture, never in front of it
    { key: 'railing', kit: (b) => railingKit(b), at: [6.0, -4.72], y: 2.6, prop: 'balcony_railing', scale: [0.8, 0.8, 0.8] },
    { key: 'tram', kit: (b) => tramKit(b), at: [2.2, -15.0], yaw: PI / 2, prop: 'tram_yellow' },
  ]),
  ANCHORS: Object.freeze({
    local: { npc: true, pos: [-0.2, 2.0, -1.1], stand: [0.65, -1.2], face: -1.45, range: 1.3 },
    table: { pos: [-1.4, 1.05, -2.0], stand: [-2.0, -1.2], face: PI / 2, range: 0.9, seat: { at: [-1.75, -2.0], face: PI / 2, table: { h: 0.72, edge: -0.1, in: 0.05 } } },
    kiosk: { pos: [-3.3, 2.3, -2.85], stand: [-3.3, -2.3], face: PI, range: 1.0 },
    tramstop: { pos: [4.2, 2.3, -2.8], stand: [3.3, -2.8], face: PI / 2, range: 1.0 },
    lemon: { pos: [-0.45, 1.75, -4.5], stand: [-0.45, -3.85], face: PI, range: 0.9 },
    suitcase: { pos: [1.95, 0.95, -2.05], stand: [2.6, -2.05], face: -PI / 2, range: 0.9 },
    door: { pos: [-1.6, 2.75, -5.0], stand: [-1.6, -4.2], face: PI, range: 1.0 },
  }),
  NPC: Object.freeze({
    spot: { pos: [-0.2, -1.1], yaw: 0.4 }, seat: { stand: [-0.8, -1.2], at: [-1.05, -2.0], face: -PI / 2, table: { h: 0.72, edge: -0.1, in: 0.05 } }, centre: [-0.5, -0.7], greet: true,
    castOf: () => 'local-m',
    label: (c) => (c && c.name ? c.name + ' · ' : '') + ((c && c.role) || 'שכן מהרחוב'),   // [life-int2] a story card names the person's role (the manager, the agent)
  }),
  /** [life-env3] A passer-by (extras.js) walks up and down the far pavement of the side street — a lane the player cannot enter. A second body of the neighbour's model in other clothes, grey hair, shorter. */
  EXTRAS: Object.freeze([{ id: 'passer', of: 'npc', scale: 0.95, look: { hue: 200, cloth: [0.95, 0.8, 0.7], hair: [1.5, 1.5, 1.55] }, walk: { path: [[3.3, -5.6], [3.3, -10.2]], pause: 2.2 } }]),
  ENTRY: Object.freeze({ door: { pos: [1.35, -1.75], yaw: -0.3 }, inside: { pos: [1.0, -0.9], yaw: 0 } }),
  CAMERAS: Object.freeze({
    // the camera looks along the ground, not down on it: the fronts stand whole in the picture, with their top floor, the roof line and sky above
    room: { target: [0.2, 2.9, -3.0], dir: [0, 0.13, 1], w: 3.4, h: 3.0, fov: 34, follow: 0.5, followMax: 2.2,
      fit: { always: true, items: false, margin: [6, 34, 6, 58], pan: 0.08, pts: [[-4.3, 0, -2.7], [-4.3, 2.3, -3.4], [4.4, 0, -1.6], [4.4, 2.0, -1.6], [-1.6, 6.35, -5.0], [2.2, 6.35, -5.0], [0, 0, -0.45]] } },
    talk: { dir: [0.5, 0.3, 1], w: 1.6, h: 1.35, fov: 30 },
    arrive: { target: [0.5, 1.6, -3.0], dir: [0.1, 0.6, 1], w: 5.0, h: 4.0, fov: 34, follow: 0, followMax: 0 },
  }),
  CAMERA_BOX: Object.freeze([-10, 1.6, 0.5, 10, 20, 34]),
  /** Late afternoon in Lisbon: a peach sky, a low amber sun from the south-west, a cool fill from the east. Not the shop street's light. */
  LIGHT: Object.freeze({ name: 'lisbon-evening', bg: 0xf3cf9e, fog: 0xf3cf9e, fogNear: 30, fogFar: 70, exposure: 1.02, shadow: 11, hemi: [0xffe6c2, 0xb39672, 1.05], key: [0xffd3a0, 2.3, [-7.5, 6.5, 6]], fill: [0xb9cde6, 0.42, [5, 3, 4]] }),
  HINT: 'הקישו על המדרכה כדי ללכת, או על נקודה.',
  DRESSINGS,
  dressOf() { return DRESSINGS.evening; },
});
