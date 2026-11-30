// מסלול חיים · view3d — the environment `flat-first`: the first cheap rented flat — one room that is everything.
// Data only; room-env.js builds it and stage-room.js plays it. Metres; axes as in env-shop.js. Inner floor 4.6 × 3.8 m
// (x −2.3 … 2.3, z −3.8 … 0), walls 2.5 m. The camera looks in through the south wall.
//
// Along the back wall, west to east: a kitchen unit with a sink, a unit with a two-burner gas hob under a small window, a
// small fridge, a washing machine, and the front door. A mattress on the floor by the west wall with a standing lamp at its
// head, a low table, a table for two with two folding chairs by the east wall. A friend may be visiting (by the door).
// Two dressings by `place.variant`:
//   moving-in   the first days: boxes with their labels still on, a suitcase, bare walls
//   settled     a few months in: one box left, a rug, a curtain, a plant (high tier), a picture and a calendar on the wall
import { PAL, crate } from './kit.js';
import { RPAL, mattressKit, coffeeTableKit, miniFridgeKit, kitchenetteKit, hobKit, tableTwoKit, foldingChairKit, floorLampKit, washerKit, suitcaseKit, boxStackKit, rugKit, curtainKit } from './room-kit.js';

const PI = Math.PI, R = 'assets/lifesim/rooms/';
const LOOK = { wall: 0xe9e2d3, wallSide: 0xe2dac9, floor: 0xc9bfae, floorLine: 0xb3a995, tiles: 0.46, skirt: 0xcfc6b4, door: 0x8a6f52, frame: 0xf0e9da,
  floorMarks: [[-0.46, -1.61, 0.44, 0.44, 0xbfb5a2], [1.38, -0.69, 0.44, 0.44, 0xc2b8a6]] };
const LABEL = { bg: 0xf7f3e8, fg: 0x2b2f38, border: 0x2b2f38 };
/** marks: [wall, along, y, w, h, colour, frame?] · signs: [text, w, h, [x, y, z], yaw, style] (labels on the boxes: drawn here, Hebrew) */
export const DRESSINGS = Object.freeze({
  'moving-in': { id: 'moving-in', label: 'ימים ראשונים', look: LOOK,
    marks: [['back', -0.2, 2.25, 0.5, 0.16, RPAL.stain], ['east', -3.0, 1.3, 0.4, 0.3, RPAL.patch]],
    signs: [['מטבח', 0.26, 0.13, [1.99, 0.46, -0.2], 0, LABEL], ['ספרים', 0.24, 0.12, [-0.75, 0.2, -1.985], 0, LABEL], ['שביר', 0.22, 0.12, [0.1, 0.2, -1.68], 0, { bg: 0xf7f3e8, fg: 0xc8452f, border: 0xc8452f }]] },
  settled: { id: 'settled', label: 'אחרי כמה חודשים', look: LOOK, curtain: RPAL.curtain,
    marks: [['back', -0.2, 2.25, 0.5, 0.16, RPAL.stain], ['east', -3.0, 1.3, 0.4, 0.3, RPAL.patch], ['west', -1.3, 1.5, 0.6, 0.42, 0xc98f6a, 0x7b5636], ['east', -1.5, 1.55, 0.36, 0.46, 0x7f9a9c, 0xfaf4e8]],
    signs: [['לוח שנה', 0.3, 0.2, [0.1, 1.55, -3.788], 0, { bg: 0xf7f3e8, fg: 0x3a3f4a, border: 0xc8452f }]] },
});
export const VARIANT_IDS = Object.freeze(['moving-in', 'settled']);

export const FLAT = Object.freeze({
  id: 'flat-first', title: 'הדירה השכורה הראשונה',
  SIZE: Object.freeze({ w: 4.6, d: 3.8, h: 2.5 }),
  NAV: Object.freeze({ radius: 0.26, cell: 0.2, margin: 0.3, front: 0.2 }),
  OPENINGS: Object.freeze([
    { kind: 'window', x: -0.97, w: 0.9, h: 0.8, y: 1.3, patch: [1.0, 0.4, 0.62] },
    { kind: 'door', x: 1.6, w: 0.9, h: 2.05, open: 0, peephole: true, chain: true },
  ]),
  FILES: Object.freeze({
    mattress_floor: { file: R + 'mattress_floor.glb', tier: 'medium' }, kitchenette: { file: R + 'kitchenette.glb', tier: 'medium' }, mini_fridge: { file: R + 'mini_fridge.glb', tier: 'medium' },
    dining_table_two: { file: R + 'dining_table_two.glb', tier: 'medium' }, folding_chair: { file: R + 'folding_chair.glb', tier: 'medium', tint: [0.8, 0.82, 0.84], sat: 0.5 },
    washing_machine: { file: R + 'washing_machine.glb', tier: 'medium' }, floor_lamp: { file: R + 'floor_lamp.glb', tier: 'medium' }, moving_boxes: { file: 'assets/lifesim/props/moving_boxes.glb', tier: 'medium' },
    coffee_table: { file: R + 'coffee_table.glb', tier: 'high' }, gas_hob: { file: R + 'gas_hob.glb', tier: 'high' }, suitcase: { file: R + 'suitcase.glb', tier: 'high', sat: 0.8 },
    potted_plant: { file: 'assets/lifesim/props/potted_plant.glb', tier: 'high' },
  }),
  ITEMS: Object.freeze([
    { key: 'kitchenette', kit: (b) => kitchenetteKit(b), at: [-1.82, -3.5], foot: [0.86, 0.6], prop: 'kitchenette' },
    { key: 'hob-unit', kit: (b) => kitchenetteKit(b, { w: 0.8, sink: false, colour: 0xd3ccba }), at: [-0.97, -3.5], foot: [0.8, 0.6] },
    { key: 'hob', kit: (b) => hobKit(b), at: [-0.97, -3.5], y: 0.91, prop: 'gas_hob' },
    { key: 'fridge', kit: (b) => miniFridgeKit(b), at: [-0.2, -3.48], foot: [0.57, 0.64], prop: 'mini_fridge' },
    { key: 'washer', kit: (b) => washerKit(b), at: [0.52, -3.48], foot: [0.58, 0.63], prop: 'washing_machine' },
    { key: 'mattress', kit: (b) => mattressKit(b), at: [-1.74, -1.3], yaw: -PI / 2, foot: [1.9, 1.0], prop: 'mattress_floor', scale: [1, 1, 0.86] },
    { key: 'lamp', kit: (b) => floorLampKit(b), at: [-1.98, -2.62], foot: [0.3, 0.3], prop: 'floor_lamp' },
    { key: 'low-table', kit: (b) => coffeeTableKit(b), at: [-0.35, -0.8], foot: [1.0, 0.64], prop: 'coffee_table' },
    { key: 'table', kit: (b) => tableTwoKit(b), at: [1.55, -1.5], yaw: PI / 2, foot: [1.1, 0.86], prop: 'dining_table_two' },
    { key: 'chair-a', kit: (b) => foldingChairKit(b), at: [0.62, -1.5], yaw: PI / 2, foot: [0.42, 0.4], prop: 'folding_chair' },
    { key: 'chair-b', kit: (b) => foldingChairKit(b), at: [1.55, -2.46], yaw: 0, foot: [0.42, 0.4], prop: 'folding_chair' },
    { key: 'boxes-a', kit: (b) => boxStackKit(b, { n: 3 }), at: [1.99, -0.42], foot: [0.58, 0.42], prop: 'moving_boxes' },
    { key: 'boxes-b', in: ['moving-in'], kit: (b) => boxStackKit(b, { n: 1 }), at: [-0.75, -2.2], yaw: 0.1, foot: [0.58, 0.42] },
    { key: 'boxes-c', in: ['moving-in'], kit: (b) => boxStackKit(b, { n: 1 }), at: [0.1, -1.9], yaw: -0.1, foot: [0.58, 0.42] },
    { key: 'suitcase', in: ['moving-in'], kit: (b) => suitcaseKit(b), at: [-1.0, -0.36], yaw: 0.4, foot: [0.32, 0.26], prop: 'suitcase' },
    { key: 'pans', kit: (b) => { b.cyl('satin', [0, 0.04, 0], 0.11, 0.08, PAL.metalDark, { seg: 12 }); b.box('satin', [0.17, 0.06, 0], [0.16, 0.02, 0.025], PAL.black, { ao: 1 }); }, at: [-1.12, -3.53], y: 0.985 },
    { key: 'rug', in: ['settled'], kit: (b) => rugKit(b, { w: 1.6, d: 1.1, colour: RPAL.rugC, second: RPAL.rugB, third: RPAL.rugA }), at: [-0.35, -0.8] },
    { key: 'curtain', in: ['settled'], kit: (b, d) => curtainKit(b, { w: 0.9, h: 0.95, y: 2.2, colour: d.curtain }), at: [-0.97, -3.8] },
    { key: 'plant', in: ['settled'], kit: (b) => { b.cyl('matte', [0, 0.06, 0], 0.07, 0.12, 0xb5673f, { seg: 12, rTop: 0.09 }); b.ball('matte', [0, 0.22, 0], 0.13, PAL.green, { squash: 0.9 }); b.ball('matte', [0.05, 0.28, 0.02], 0.09, PAL.greenDark, { squash: 0.9 }); }, at: [-0.62, -0.84], y: 0.2, prop: 'potted_plant', scale: 0.34 },
  ]),
  ANCHORS: Object.freeze({
    door: { pos: [1.6, 2.2, -3.8], stand: [1.45, -3.15], face: PI, range: 1.0 },
    friend: { npc: true, pos: [1.98, 2.0, -2.95], stand: [1.2, -2.75], face: 1.8, range: 1.3 },
    kitchen: { pos: [-1.6, 1.45, -3.5], stand: [-1.4, -2.85], face: PI, range: 0.9, use: 'look' },
    fridge: { pos: [-0.2, 1.1, -3.48], stand: [-0.2, -2.85], face: PI, range: 0.9 },
    washer: { pos: [0.52, 1.1, -3.48], stand: [0.52, -2.85], face: PI, range: 0.9 },
    table: { pos: [1.55, 1.05, -1.5], stand: [0.98, -0.62], face: PI / 2, range: 0.9, seat: { at: [1.0, -1.5], face: PI / 2 } },
    mattress: { pos: [-1.74, 0.6, -1.3], stand: [-0.95, -1.6], face: -PI / 2, range: 0.9, use: 'look' },
  }),
  NPC: Object.freeze({
    spot: { pos: [1.98, -2.95], yaw: -0.55 }, seat: { stand: [1.0, -2.6], at: [1.55, -2.08], face: 0 }, centre: [0.4, -1.9], greet: true,
    castOf: () => 'friend-m',
    label: (c) => (c && c.name ? c.name + ' · ' : '') + (c && c.g === 'f' ? 'חברה' : 'חבר'),
  }),
  ENTRY: Object.freeze({ door: { pos: [1.45, -3.0], yaw: 0 }, inside: { pos: [0.2, -1.3], yaw: 0 } }),
  CAMERAS: Object.freeze({
    room: { target: [0, 1.0, -2.0], dir: [0, 0.5, 1], w: 2.4, h: 2.0, fov: 34, follow: 0.5, followMax: 0.55 },
    talk: { dir: [-0.5, 0.34, 1], w: 1.5, h: 1.3, fov: 30 },
    arrive: { target: [0, 0.9, -1.9], dir: [-0.12, 1.0, 1], w: 3.4, h: 3.1, fov: 34, follow: 0, followMax: 0 },
  }),
  CAMERA_BOX: Object.freeze([-6, 1.6, 0.5, 6, 20, 30]),
  /** The same light as the shop's inside (stage.js STAGE_LIGHTS.interior): one small window, so no extra exposure. */
  LIGHT: Object.freeze({ bg: 0x80776a, exposure: 1.0, hemi: [0xffecd6, 0x9a8870, 1.3], key: [0xffe4c0, 1.9, [1.6, 8, 5.5]], fill: [0xffe2c4, 0.5, [-4, 3, 3]] }),
  HINT: 'הקשה על הרצפה — ללכת. הקשה על נקודה — לגשת אליה.',
  DRESSINGS,
  /** Which dressing a scene view asks for: `place.variant` ('moving-in' | 'settled'); anything else is 'moving-in'. Pure. */
  dressOf(view, opts = {}) { const id = (view && view.place && view.place.variant) || opts.variant; return DRESSINGS[id] || DRESSINGS['moving-in']; },
});

/**
 * A scene view of the flat for the QA page and the tests (the real one will come from the scene's logic module, after the
 * merge). o: { variant, friend: bool, pose: 'stand' | 'sit', done: [action ids], dialogue: bool }
 */
export function demoView(o = {}) {
  const friend = !!o.friend, done = new Set(o.done || []);
  const act = (id, type, label, extra) => ({ id, type, label, state: done.has(id) ? 'done' : 'available', reason: '', cost: { money: 0, days: 0 }, confirm: false, essential: false, exit: false, args: {}, ...extra });
  const rows = [['kitchen', 'להכין משהו לאכול'], ['fridge', 'לבדוק מה יש במקרר'], ['washer', 'להפעיל מכונת כביסה'], ['table', 'לשבת ליד השולחן'], ['mattress', 'לסדר את המזרן']];
  const actions = [...(friend ? [act('talk', 'talk', 'לדבר עם עומר')] : []), ...rows.map(([id, label]) => act(id, 'inspect', label)), act('leave', 'leave', 'לצאת מהדירה', { exit: true, essential: true })];
  const points = [...(friend ? [{ id: 'pt-talk', kind: 'talk', label: 'לדבר עם עומר', anchor: 'friend', action: 'talk' }] : []), ...rows.map(([id, label]) => ({ id: 'pt-' + id, kind: 'inspect', label, anchor: id, action: id })),
    { id: 'pt-exit', kind: 'exit', label: 'לצאת מהדירה', anchor: 'door', action: 'leave' }];
  return {
    scene: 'flat', instance: 'flat-qa', level: 'B', title: FLAT.title, status: 'open',
    place: { env: FLAT.id, entry: 'door', exit: 'door', variant: DRESSINGS[o.variant] ? o.variant : 'moving-in' },
    cast: friend ? [{ id: 'friend', name: 'עומר', role: 'חבר', g: 'm', mood: 'בא לבקר', pose: o.pose === 'sit' ? 'sit' : 'stand' }] : [],
    intro: 'הדירה השכורה הראשונה שלך.', visits: 1, facts: [], missing: [], numbers: {}, changes: [], offers: [], advice: null, result: null, actions, points,
    dialogue: o.dialogue && friend ? { with: 'friend', lines: [{ who: 'friend', text: 'נו, איך זה לגור לבד?' }], options: [] } : null, save: { safe: true, note: '' },
  };
}
