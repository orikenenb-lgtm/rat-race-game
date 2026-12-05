// מסלול חיים · view3d — the environment `home-room`: the hero's bedroom in the parents' home at 18 (the start of a life).
// Data only; room-env.js builds it and stage-room.js plays it. Metres; axes as in env-shop.js (X east, Y up, Z south = towards
// the camera). Inner floor 4.6 × 3.6 m (x −2.3 … 2.3, z −3.6 … 0), walls 2.6 m. The camera looks in through the south wall.
//
// In the room: a bed along the west wall (head to the north), a small desk with an old laptop under the window in the back
// wall, its chair, a wardrobe on the east wall, a school backpack, and the door to the hallway in the back wall, right of the desk —
// where a parent stands. What else is there depends on the family background of the life (`place.background`, the ids of
// content/openings.js): three dressings of the SAME room. They differ by how much furniture there is, the state of the
// walls and floor, and what lies about — not by a joke about anyone:
//   rich    (well-off)    bookshelf, armchair, rug, curtains, air conditioner, framed pictures, parquet
//   middle                bedside table and lamp, rug, guitar, two posters, clothes on the floor, plain boards
//   poor    (struggling)  the bed, the desk, the wardrobe (worn, storage boxes on top), a crate for a bedside table, a spare
//                         folded mattress and a stack of boxes (the room is shared and stores things), old tiles, a damp
//                         stain and a patched piece of wall. No rug, no curtain.
// No economic information lives in the picture: the dressing shows the background the opening already stated in words.
import { PAL, chair, crate } from './kit.js';
import { BACKGROUND_IDS } from './env-views.js';
import { RPAL, bedKit, deskKit, nightstandKit, wardrobeKit, bookshelfKit, rugKit, guitarKit, backpackKit, laptopKit, armchairKit, boxStackKit, clothesKit, bookPileKit, acKit, curtainKit } from './room-kit.js';

const PI = Math.PI, R = 'assets/lifesim/rooms/';
const LOOKS = {
  rich: { wall: 0xf2eadc, wallSide: 0xe6e3d6, floor: 0xcfa97c, floorLine: 0xbd9566, planks: 0.3, skirt: 0xfaf4e8, door: 0xf1ebdf, frame: 0xfaf4e8 },
  middle: { wall: 0xefe3cf, wallSide: 0xeadcc5, floor: 0xd8c6a6, floorLine: 0xc9b592, planks: 0.42, skirt: 0xe4d6bd, door: 0xdccdb3, frame: 0xf3ead9 },
  poor: { wall: 0xe3d7bf, wallSide: 0xdccfb5, floor: 0xcdc2ad, floorLine: 0xb5a991, tiles: 0.6, skirt: 0xb9ab90, door: 0xc9b99c, frame: 0xe2d8c4, hallWall: 0x66533f,
    floorMarks: [[-0.3, -0.9, 0.58, 0.58, 0xbfb39c], [0.9, -2.1, 0.58, 0.58, 0xc4b8a2], [-0.9, -2.7, 0.58, 0.58, 0xbcae96]] },
};
/** The three dressings. marks: [wall, along, y, w, h, colour, frame?, 'soft' | 'poster' | 'view' | 'mat'] · files: per-dressing look of a prop file · signs: [text, w, h, [x, y, z], yaw, style] */
export const DRESSINGS = Object.freeze({
  rich: { id: 'rich', label: 'מבוסס', look: LOOKS.rich, blanket: RPAL.blanket, curtain: RPAL.curtainRich,
    marks: [['back', -1.75, 1.5, 0.42, 0.56, 0xa9c0c4, 0x7b5636, 'mat'], ['west', -2.5, 1.62, 0.5, 0.38, 0xd9b48a, 0x7b5636, 'view'], ['east', -2.9, 1.6, 0.4, 0.5, 0xb7c3a5, 0xfaf4e8, 'mat'], ['back', 1.95, 1.75, 0.36, 0.36, 0xe0c9a0, 0x7b5636, 'mat']],
    signs: [['תעודת הצטיינות', 0.36, 0.24, [-0.97, 1.5, -3.588], 0, { bg: 0xfaf4e8, fg: 0x4a4034, border: 0xb9975b }]] },
  middle: { id: 'middle', label: 'ביניים', look: LOOKS.middle, blanket: RPAL.blanket, curtain: RPAL.curtain,
    marks: [['back', -1.72, 1.6, 0.44, 0.6, 0x4f7f86, null, 'poster'], ['west', -2.4, 1.6, 0.56, 0.4, 0xc98f6a, null, 'view'], ['west', -0.8, 1.5, 0.4, 0.52, 0x8c6f9c, null, 'poster'], ['east', -2.9, 1.5, 0.3, 0.3, 0xe7d9bd, 0x7b5636, 'mat']],
    signs: [['מערכת שעות', 0.34, 0.24, [-0.97, 1.5, -3.588], 0, { bg: 0xf7f3e8, fg: 0x3a3f4a }]] },
  poor: { id: 'poor', label: 'מתקשה', look: LOOKS.poor, blanket: RPAL.blanketGrey, worn: true, files: { single_bed: { tint: [0.92, 0.9, 0.9], sat: 0.28 }, wardrobe: { tint: [0.84, 0.86, 0.9], sat: 0.38 } },
    // a damp stain under the ceiling, a patch of newer plaster, a hairline crack — and one small picture
    marks: [['back', -1.75, 2.3, 1.1, 0.5, 0x7d6c4e, null, 'soft'], ['west', -1.0, 2.32, 0.9, 0.46, 0x7d6c4e, null, 'soft'], ['east', -2.9, 1.2, 0.62, 0.5, 0xe9dfc9], ['back', 1.95, 1.9, 0.012, 0.9, 0xb9aa8c], ['west', -2.4, 1.5, 0.3, 0.24, 0xa9bfc4]],
    signs: [['מערכת שעות', 0.34, 0.24, [-0.97, 1.5, -3.588], 0, { bg: 0xf1ebdc, fg: 0x3a3f4a }]] },
});

export const HOME = Object.freeze({
  id: 'home-room', title: 'החדר בבית ההורים',
  SIZE: Object.freeze({ w: 4.6, d: 3.6, h: 2.6 }),
  NAV: Object.freeze({ radius: 0.26, cell: 0.2, margin: 0.3, front: 0.2 }),
  OPENINGS: Object.freeze([
    { kind: 'window', x: -0.17, w: 1.2, h: 1.15, y: 0.95, patch: [1.5, 0.55] },
    { kind: 'door', x: 1.07, w: 0.9, h: 2.05, open: 1, hall: true },
  ]),
  /** Generated props (assets/lifesim/rooms/, docs/life-sim/ASSETS.md §5): the lowest tier that downloads each. */
  FILES: Object.freeze({
    single_bed: { file: R + 'single_bed.glb', tier: 'medium' }, teen_desk: { file: R + 'teen_desk.glb', tier: 'medium' }, desk_chair: { file: R + 'desk_chair.glb', tier: 'medium' },
    wardrobe: { file: R + 'wardrobe.glb', tier: 'medium', tint: [0.9, 0.94, 1], sat: 0.62 }, nightstand_lamp: { file: R + 'nightstand_lamp.glb', tier: 'high' }, guitar: { file: R + 'guitar.glb', tier: 'medium' },
    backpack: { file: R + 'backpack.glb', tier: 'high' }, old_laptop: { file: R + 'old_laptop.glb', tier: 'high' }, rug: { file: R + 'rug.glb', tier: 'high', tint: [0.9, 0.9, 0.92], sat: 0.7 },
    bookshelf: { file: R + 'bookshelf.glb', tier: 'high' }, armchair: { file: R + 'armchair.glb', tier: 'high', tint: [0.86, 0.84, 0.8], sat: 0.24 },
  }),
  ITEMS: Object.freeze([
    { key: 'bed', kit: (b, d) => bedKit(b, { blanket: d.blanket }), at: [-1.78, -2.52], foot: [1.0, 2.0], prop: 'single_bed', scale: [0.62, 1, 1] },
    { key: 'nightstand', in: ['rich', 'middle'], kit: (b) => nightstandKit(b), at: [-0.97, -3.34], foot: [0.5, 0.46], prop: 'nightstand_lamp', scale: 0.84 },
    { key: 'bedside-crate', in: ['poor'], kit: (b) => { crate(b, [0, 0, 0], [0.42, 0.36, 0.36], { colour: PAL.cardDark }); b.at(0, 0.365, 0, 0.3, () => bookPileKit(b, { n: 2 })); b.blob([0, 0.006, 0], [0.8, 0.7], 0.42); }, at: [-0.99, -3.36], foot: [0.42, 0.36] },
    { key: 'desk', kit: (b) => deskKit(b), at: [-0.17, -3.3], foot: [0.9, 0.6], prop: 'teen_desk' },
    { key: 'laptop', kit: (b) => laptopKit(b), at: [-0.21, -3.32], y: 0.76, prop: 'old_laptop', scale: 0.95 },
    { key: 'books-desk', in: ['rich', 'middle'], kit: (b) => bookPileKit(b, { n: 3 }), at: [0.13, -3.38], y: 0.76, yaw: 0.4 },
    { key: 'chair', kit: (b) => chair(b), at: [-0.17, -2.7], yaw: PI, foot: [0.42, 0.42], prop: 'desk_chair' },
    { key: 'wardrobe', kit: (b, d) => wardrobeKit(b, { worn: d.worn }), at: [2.0, -1.5], yaw: -PI / 2, foot: [1.2, 0.6], prop: 'wardrobe', scale: [0.73, 0.975, 0.55] },
    { key: 'guitar', in: ['rich', 'middle'], kit: (b) => guitarKit(b), at: [1.95, -3.5], foot: [0.36, 0.2], prop: 'guitar' },
    { key: 'backpack', kit: (b) => backpackKit(b), at: [-1.06, -0.9], yaw: 0.9, foot: [0.36, 0.3], prop: 'backpack' },
    { key: 'rug', in: ['rich', 'middle'], kit: (b) => rugKit(b), at: [-0.1, -1.5], prop: 'rug' },
    { key: 'bookshelf', in: ['rich'], kit: (b) => bookshelfKit(b, { fill: 0.9 }), at: [-2.1, -0.72], yaw: PI / 2, foot: [0.96, 0.36], prop: 'bookshelf', scale: [0.6, 1, 0.45] },
    { key: 'armchair', in: ['rich'], kit: (b) => armchairKit(b), at: [1.72, -0.47], yaw: -2.3, foot: [0.6, 0.6], prop: 'armchair', scale: 0.9 },
    { key: 'curtain', in: ['rich', 'middle'], kit: (b, d) => curtainKit(b, { w: 1.2, h: 1.42, y: 2.26, colour: d.curtain }), at: [-0.17, -3.6] },
    { key: 'ac', in: ['rich'], kit: (b) => acKit(b), at: [-1.62, -3.6], y: 2.3 },
    { key: 'clothes', in: ['middle'], kit: (b) => clothesKit(b), at: [1.35, -0.5], yaw: 0.6 },
    { key: 'laundry', in: ['poor'], kit: (b) => clothesKit(b, { colours: [RPAL.cloth, RPAL.denim, 0xb9b3a4] }), at: [1.95, -3.36], foot: [0.4, 0.3] },
    { key: 'spare-mattress', in: ['poor'], kit: (b) => { b.box('matte', [0, 0.5, 0], [0.92, 1.0, 0.16], RPAL.mattress, { ao: 0.8, rotX: -0.12 }); b.box('matte', [0, 0.5, 0.16], [0.92, 1.0, 0.16], 0xcfc8b8, { ao: 0.8, rotX: -0.12 }); b.blob([0, 0.006, 0.1], [1.3, 0.8], 0.45); }, at: [2.08, -0.45], yaw: -PI / 2, foot: [0.9, 0.42] },
    { key: 'storage', in: ['poor'], kit: (b) => boxStackKit(b, { n: 3 }), at: [-1.94, -0.62], yaw: 0.2, foot: [0.6, 0.46] },
    { key: 'storage-top', in: ['poor'], kit: (b) => { crate(b, [-0.25, 0, 0], [0.5, 0.26, 0.4], { rotY: 0.05 }); crate(b, [0.3, 0, 0.02], [0.4, 0.2, 0.36], { colour: PAL.cardDark, rotY: -0.1 }); }, at: [2.0, -1.5], y: 1.99, yaw: -PI / 2 },
  ]),
  /**
   * Interaction anchors. pos = where the marker's leader points (metres), stand = where the character stands to use it (on the
   * walking grid), face = the way it looks there, range = how near is near enough. `seat` = it sits down: from `stand` one
   * step to `seat.at`, then down onto what is behind it. `npc` = the anchor is the other person, wherever that person is.
   */
  ANCHORS: Object.freeze({
    door: { pos: [1.07, 2.14, -3.6], stand: [1.25, -2.9], face: PI, range: 1.0 },
    parent: { npc: true, pos: [0.8, 2.0, -3.1], stand: [1.5, -2.7], face: -2.09, range: 1.3 },
    desk: { pos: [-0.17, 1.3, -3.3], stand: [0.39, -2.7], face: PI, range: 0.9, seat: { at: [-0.17, -3.12], face: PI, table: { h: 0.76, edge: -0.12 } } },
    bed: { pos: [-1.7, 1.05, -2.0], stand: [-1.0, -2.0], face: PI / 2, range: 0.9, seat: { at: [-1.04, -2.0], face: PI / 2 } },
    wardrobe: { pos: [1.86, 2.12, -1.5], stand: [1.3, -1.5], face: PI / 2, range: 1.0 },
    backpack: { pos: [-1.06, 0.62, -0.9], stand: [-0.4, -0.9], face: -PI / 2, range: 0.9 },
  }),
  /** The other person: where they stand, where they can sit (the edge of the bed), who plays them. */
  NPC: Object.freeze({
    spot: { pos: [0.8, -3.1], yaw: 0.2 }, seat: { stand: [-1.0, -2.85], at: [-1.04, -2.85], face: PI / 2 }, centre: [0, -1.9], greet: false,
    castOf: (c) => (c && c.g === 'm' ? 'parent-m' : 'parent-f'),
    label: (c) => { const role = c && c.g === 'm' ? 'אבא' : 'אמא'; return c && c.name && c.name !== role ? c.name + ' · ' + role : role; },      // (in the game the parent's name IS "אבא" / "אמא": said once)
  }),
  ENTRY: Object.freeze({ door: { pos: [1.35, -2.55], yaw: -0.3 }, inside: { pos: [0.3, -1.5], yaw: 0 } }),
  CAMERAS: Object.freeze({
    room: { target: [0, 1.0, -1.9], dir: [0, 0.5, 1], w: 2.4, h: 2.0, fov: 34, follow: 0.5, followMax: 0.5 },
    talk: { dir: [0.5, 0.34, 1], w: 1.5, h: 1.3, fov: 30 },
    arrive: { target: [0, 0.9, -1.8], dir: [0.12, 1.0, 1], w: 3.2, h: 3.0, fov: 34, follow: 0, followMax: 0 },
  }),
  CAMERA_BOX: Object.freeze([-6, 1.6, 0.5, 6, 20, 30]),
  /** The same light as the shop's inside (stage.js STAGE_LIGHTS.interior), a touch brighter for the window. */
  LIGHT: Object.freeze({ bg: 0x80776a, exposure: 1.04, hemi: [0xffecd6, 0x9a8870, 1.3], key: [0xffe4c0, 1.9, [1.6, 8, 5.5]], fill: [0xffe2c4, 0.5, [-4, 3, 3]] }),
  HINT: 'הקשה על הרצפה — ללכת. הקשה על נקודה — לגשת אליה.',
  DRESSINGS,
  /** Which dressing a scene view asks for: `place.background` ('rich' | 'middle' | 'poor'); anything else is 'middle'. Pure. */
  dressOf(view, opts = {}) { const id = (view && view.place && view.place.background) || opts.background; return DRESSINGS[id] || DRESSINGS.middle; },
});
export { BACKGROUND_IDS };
