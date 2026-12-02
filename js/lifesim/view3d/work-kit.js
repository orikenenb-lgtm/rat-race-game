// מסלול חיים · view3d — furniture of the WORK environments (env-cafe.js, env-meet.js, env-office.js), built from the component
// kit (kit.js) exactly as room-kit.js builds the home: every piece is what the LOW tier shows, what is on screen until a
// generated prop arrives (assets/lifesim/work/*.glb) and what stays if it never does — so each is modelled to the size and the
// tone of the prop it stands in for. A piece is written into a builder with its base centre at the origin, FRONT towards +Z.
// Also here: the few things that are DRAWN (a canvas, at run time, never baked into a file): the menu on the board, the chart
// on the whiteboard, a wall clock, a framed print, a notice — `decal(...)` returns a mesh for `dress.decals` (room-env.js).
import * as THREE from 'three';
import { PAL } from './kit.js';

export const WPAL = Object.freeze({
  espresso: 0x9c3a34, cup: 0xf1ede4, displayWood: 0x8a5f44, displayGlass: 0xcfe0e2, pastry: 0xd9a55c, pastryDark: 0xb07a3c, register: 0x3c4046,
  bentwood: 0x6b452c, cane: 0xc9a877, tableTop: 0x5d3f2c, tableLeg: 0x2a2a2c, chalk: 0x2f4a3f, chalkFrame: 0xb5713c, locker: 0x6f879c, lockerDark: 0x566b7e,
  bucket: 0xd9a92c, mop: 0xe6e2d6, rack: 0x4f6f8c, carton: 0xb98d5a, meetTop: 0x8a5a3c, meetLeg: 0x2e2e30, meetChair: 0x2f6470, board: 0xf2f2ee, boardFrame: 0xb9c0c6,
  cooler: 0xe9e8e3, bottle: 0x9cc7dc, pot: 0xe9e6de, leaf: 0x3f7a45, leafDark: 0x2f5f38, desk: 0xe9e7e2, deskDark: 0xcfcdc7, screen: 0x24262b, partition: 0x5f7fa3,
  cabinet: 0xc9c7c0, cabinetDark: 0xb3b1aa, binderA: 0x8a3c34, binderB: 0x2f3f56, binderC: 0x4a4038, printer: 0xe3e2dd, printerDark: 0x4a4f58, clockWood: 0xb5713c, clockBody: 0x2f3640,
  carpet: 0x7d8792, carpetLine: 0x727c87,
});
const PI = Math.PI;

/* ------------------------------------------------------------------ the café */
/** An espresso machine standing on a counter top (origin = the top under it): 0.32 × 0.52 × 0.45, cups on its roof. */
export function espressoKit(b) {
  b.box('satin', [0, 0.2, 0], [0.32, 0.36, 0.42], WPAL.espresso, { ao: 0.82 }); b.box('satin', [0, 0.03, 0.04], [0.3, 0.06, 0.44], PAL.black, { ao: 0.9 });
  b.box('satin', [0, 0.25, 0.212], [0.26, 0.1, 0.01], PAL.steel, { ao: 1 }); b.cyl('satin', [0, 0.14, 0.24], 0.03, 0.05, PAL.metalDark, { seg: 8 }); b.box('satin', [0, 0.02, 0.24], [0.24, 0.02, 0.1], PAL.steel, { ao: 1 });
  for (const x of [-0.09, 0, 0.09]) b.cyl('matte', [x, 0.42, -0.04], 0.035, 0.07, WPAL.cup, { seg: 8, rTop: 0.04, ao: 1 });
}
/** A glass pastry display on a wooden base: 1.7 × 1.3 × 0.76 as produced; `w` scales its length. Trays with pastries behind the glass. */
export function pastryKit(b, o = {}) {
  const w = o.w || 1.7, d = 0.72;
  b.box('matte', [0, 0.04, 0], [w - 0.06, 0.08, d - 0.08], PAL.plinth, { ao: 0.7 }); b.box('matte', [0, 0.39, 0], [w, 0.62, d], WPAL.displayWood, { ao: 0.76 });
  b.box('satin', [0, 0.72, 0], [w + 0.02, 0.04, d + 0.02], PAL.steel, { ao: 1 });
  b.box('satin', [0, 0.98, -d / 2 + 0.03], [w, 0.5, 0.04], WPAL.displayGlass, { ao: 0.95 }); b.box('satin', [0, 1.25, -0.06], [w, 0.04, d - 0.14], PAL.steel, { ao: 1 });
  for (const x of [-1, 1]) b.box('satin', [x * (w / 2 - 0.02), 0.99, -0.04], [0.03, 0.5, d - 0.1], PAL.steel, { ao: 1 });
  b.box('matte', [0, 1.0, 0], [w - 0.1, 0.02, d - 0.2], WPAL.cup, { ao: 1 }); b.box('matte', [0, 0.76, 0.02], [w - 0.1, 0.02, d - 0.14], WPAL.cup, { ao: 1 });
  const n = Math.max(3, Math.round(w / 0.24));
  for (let i = 0; i < n; i++) { const x = -w / 2 + 0.16 + i * ((w - 0.32) / (n - 1)); b.ball('matte', [x, 0.8, 0.06], 0.055, i % 2 ? WPAL.pastry : WPAL.pastryDark, { squash: 0.6, seg: 8, rows: 5 }); b.ball('matte', [x + 0.03, 1.04, -0.02], 0.05, i % 2 ? WPAL.pastryDark : WPAL.pastry, { squash: 0.6, seg: 8, rows: 5 }); }
  b.blob([0, 0.006, 0.06], [w + 0.6, d + 0.8], 0.52);
}
/** A cash register on a counter top: 0.36 × 0.45 × 0.44. The screen faces −Z (the person behind the counter) when the item is turned. */
export function registerKit(b) {
  b.box('satin', [0, 0.06, 0], [0.36, 0.12, 0.44], WPAL.register, { ao: 0.86 }); b.box('satin', [0, 0.2, 0.02], [0.32, 0.18, 0.34], WPAL.register, { ao: 1, rotX: -0.3 });
  b.box('glow', [0, 0.31, 0.1], [0.2, 0.004, 0.12], 0x9fb8b0, { ao: 1, rotX: -0.3, lift: 0.7 }); b.box('matte', [0, 0.215, 0.185], [0.22, 0.004, 0.14], 0x6f7780, { ao: 1, rotX: -0.3 });
}
/** A round café table on one foot: 0.67 across, 0.74 high. */
export function roundTableKit(b, o = {}) {
  const r = o.r || 0.33, top = o.top || WPAL.tableTop;
  b.cyl('satin', [0, 0.72, 0], r, 0.04, top, { seg: 20, ao: 1 }); b.cyl('matte', [0, 0.38, 0], 0.035, 0.66, o.leg || WPAL.tableLeg, { seg: 8, ao: 0.85 }); b.cyl('matte', [0, 0.02, 0], 0.2, 0.04, o.leg || WPAL.tableLeg, { seg: 14, ao: 1 });
  b.blob([0, 0.006, 0], [r * 2 + 0.5, r * 2 + 0.5], 0.42);
}
/** A bentwood café chair: round cane seat at 0.46, a hooped back. 0.45 × 0.86. */
export function cafeChairKit(b, o = {}) {
  const col = o.colour || WPAL.bentwood;
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.cyl('matte', [x * 0.15, 0.22, z * 0.15], 0.016, 0.44, col, { seg: 6, ao: 0.75 });
  b.cyl('matte', [0, 0.45, 0], 0.2, 0.035, o.seat || WPAL.cane, { seg: 16, ao: 1 }); b.cyl('matte', [0, 0.2, 0], 0.17, 0.012, col, { seg: 14, ao: 1 });
  for (const x of [-1, 1]) b.cyl('matte', [x * 0.16, 0.66, -0.17], 0.016, 0.42, col, { seg: 6, ao: 0.95 });
  b.box('matte', [0, 0.84, -0.17], [0.36, 0.035, 0.03], col, { ao: 1 }); b.box('matte', [0, 0.68, -0.17], [0.05, 0.3, 0.02], col, { ao: 1 });
  b.blob([0, 0.006, 0], [0.75, 0.75], 0.4);
}
/** A standing menu board: a chalkboard in a wooden frame on two feet. 1.1 × 1.0 × 0.28. The writing is a decal in front of it. */
export function menuBoardKit(b) {
  for (const x of [-1, 1]) { b.box('matte', [x * 0.5, 0.5, 0.02], [0.07, 1.0, 0.2], WPAL.chalkFrame, { ao: 0.8 }); b.box('matte', [x * 0.5, 0.03, 0], [0.09, 0.06, 0.28], WPAL.chalkFrame, { ao: 1 }); }
  b.box('matte', [0, 0.92, 0.02], [1.0, 0.07, 0.2], WPAL.chalkFrame, { ao: 1 }); b.box('matte', [0, 0.28, 0.02], [1.0, 0.07, 0.2], WPAL.chalkFrame, { ao: 1 });
  b.box('matte', [0, 0.6, 0.09], [0.94, 0.6, 0.03], WPAL.chalk, { ao: 1 }); b.blob([0, 0.006, 0], [1.4, 0.7], 0.4);
}
/** Staff lockers: `n` doors (0.53 wide each), 1.8 high, 0.46 deep, on short legs; vents and a small lock on every door. */
export function lockerKit(b, o = {}) {
  const n = o.n || 3, dw = o.dw || 0.53, w = n * dw, h = o.h || 1.8;
  b.box('satin', [0, h / 2 + 0.06, 0], [w, h - 0.12, 0.46], WPAL.locker, { ao: 0.76 });
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + dw / 2 + i * dw; b.box('satin', [x, h / 2 + 0.06, 0.232], [dw - 0.04, h - 0.2, 0.01], WPAL.locker, { ao: 0.86, lift: 1.05 });
    for (const y of [h - 0.24, h - 0.3, h - 0.36]) b.box('matte', [x, y, 0.24], [dw * 0.5, 0.018, 0.004], WPAL.lockerDark, { ao: 1 });
    b.box('satin', [x + dw * 0.3, h * 0.55, 0.245], [0.03, 0.09, 0.012], PAL.steel, { ao: 1 });
    for (const sx of [-1, 1]) b.box('matte', [x + sx * (dw / 2 - 0.05), 0.06, 0], [0.04, 0.12, 0.4], WPAL.lockerDark, { ao: 0.8 });
  }
  b.blob([0, 0.006, 0.08], [w + 0.5, 1.0], 0.5);
}
/** A mop bucket on castors with the mop standing in it. `s` scales the whole piece (as produced it is 1.1 m wide with the mop). */
export function mopKit(b, o = {}) {
  const s = o.s || 0.62;
  b.cyl('matte', [0, 0.3 * s, 0], 0.3 * s, 0.5 * s, WPAL.bucket, { seg: 14, rTop: 0.36 * s, ao: 0.8 }); b.cyl('matte', [0, 0.56 * s, 0], 0.37 * s, 0.03 * s, 0xc2952a, { seg: 14, ao: 1 });
  b.cyl('matte', [0.34 * s, 0.75 * s, 0.05], 0.02 * s + 0.004, 1.5 * s, PAL.woodLight, { seg: 6, rotZ: -0.12, ao: 0.9 }); b.cyl('matte', [0.44 * s, 0.14 * s, 0.05], 0.12 * s, 0.28 * s, WPAL.mop, { seg: 8, rTop: 0.05 * s, ao: 0.85 });
  b.blob([0.1 * s, 0.006, 0], [1.3 * s, 1.0 * s], 0.45);
}
/** Open metal shelving with cartons: w × h × d (as produced 3.37 × 2.0 × 0.87; the scenes use it at about half that). */
export function stockShelfKit(b, o = {}) {
  const w = o.w || 1.7, h = o.h || 1.0, d = o.d || 0.44, rows = o.rows || 3;
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box('satin', [x * (w / 2 - 0.02), h / 2, z * (d / 2 - 0.02)], [0.035, h, 0.035], WPAL.rack, { ao: 0.8 });
  for (let i = 0; i < rows; i++) {
    const y = 0.1 + i * ((h - 0.2) / Math.max(1, rows - 1)) * 0.86; b.box('satin', [0, y, 0], [w, 0.025, d], WPAL.rack, { ao: 1 });
    const n = Math.max(2, Math.round(w / 0.42)); for (let k = 0; k < n; k++) if ((k + i) % 4 !== 3) { const bw = 0.26 + ((k * 3 + i) % 3) * 0.03, bh = 0.14 + ((k + i * 2) % 3) * 0.035; b.box('matte', [-w / 2 + 0.22 + k * ((w - 0.44) / (n - 1)), y + 0.0125 + bh / 2, 0], [bw, bh, d * 0.7], k % 2 ? WPAL.carton : 0xa98150, { ao: 0.9, rotY: ((k + i) % 3 - 1) * 0.06 }); }
  }
  b.blob([0, 0.006, 0.05], [w + 0.5, d + 0.6], 0.48);
}
/** A back counter (a low cabinet against a wall with a worktop): w × 0.9 × 0.56. */
export function backCounterKit(b, o = {}) {
  const w = o.w || 1.8, d = o.d || 0.56, h = o.h || 0.9, col = o.colour || 0x8a6a50;
  b.box('matte', [0, 0.05, -0.02], [w - 0.04, 0.1, d - 0.08], PAL.plinth, { ao: 0.7 }); b.box('matte', [0, (h + 0.1) / 2 - 0.02, 0], [w, h - 0.14, d], col, { ao: 0.76 });
  const n = Math.max(2, Math.round(w / 0.5)); for (let i = 0; i < n; i++) b.box('matte', [-w / 2 + (i + 0.5) * (w / n), h * 0.5, d / 2 + 0.006], [w / n - 0.05, h * 0.62, 0.012], o.panel || 0x9c7c60, { ao: 0.86 });
  b.box('satin', [0, h - 0.02, 0], [w + 0.03, 0.04, d + 0.03], o.top || 0xd9d2c0, { ao: 1 }); b.blob([0, 0.006, 0.08], [w + 0.6, d + 0.7], 0.52);
}
/** Cups and a jar on a shelf or counter (origin = the surface): small dressing so a back counter is not bare. */
export function cupsKit(b, o = {}) {
  for (let i = 0; i < (o.n || 4); i++) b.cyl('matte', [i * 0.1, 0.04, (i % 2) * 0.03], 0.035, 0.08, i % 3 ? WPAL.cup : 0xb9c7c2, { seg: 8, rTop: 0.04, ao: 1 });
  if (o.jar !== false) { b.cyl('satin', [-0.16, 0.09, 0], 0.06, 0.18, 0xc9b79a, { seg: 10, ao: 0.9 }); b.cyl('matte', [-0.16, 0.19, 0], 0.062, 0.02, WPAL.bentwood, { seg: 10, ao: 1 }); }
}
/** A wall shelf: one board on two brackets, back against a wall at z = 0. */
export function wallShelfKit(b, o = {}) { const w = o.w || 1.2; b.box('matte', [0, 0, 0.11], [w, 0.03, 0.22], o.colour || WPAL.displayWood, { ao: 1 }); for (const x of [-1, 1]) b.box('matte', [x * (w / 2 - 0.12), -0.07, 0.06], [0.03, 0.12, 0.12], PAL.metalDark, { ao: 1 }); }
/** A pendant lamp hanging from the ceiling (origin = the ceiling point): cord, a metal shade, a warm bulb. */
export function pendantKit(b, o = {}) { const l = o.drop || 0.7; b.cyl('matte', [0, -l / 2, 0], 0.006, l, PAL.black, { seg: 5, ao: 1 }); b.cyl('matte', [0, -l - 0.07, 0], 0.17, 0.14, o.colour || 0x3f4a4a, { seg: 14, rTop: 0.05, ao: 1 }); b.cyl('glow', [0, -l - 0.13, 0], 0.07, 0.04, PAL.lamp, { seg: 10, ao: 1 }); }

/* ------------------------------------------------------------------ the meeting room */
/** A meeting table: a rounded wooden top on two dark slab legs. 2.2 × 0.7 × 1.36 as produced (the long side along X). */
export function meetTableKit(b, o = {}) {
  const w = o.w || 2.2, d = o.d || 1.36, h = o.h || 0.7;
  b.box('satin', [0, h - 0.03, 0], [w - d * 0.3, 0.06, d], WPAL.meetTop, { ao: 1 }); for (const x of [-1, 1]) b.cyl('satin', [x * (w / 2 - d * 0.3), h - 0.03, 0], d * 0.3, 0.06, WPAL.meetTop, { seg: 14, ao: 1 });
  for (const x of [-1, 1]) b.box('matte', [x * w * 0.26, (h - 0.06) / 2, 0], [0.34, h - 0.06, d * 0.5], WPAL.meetLeg, { ao: 0.78 });
  b.blob([0, 0.006, 0], [w + 0.5, d + 0.5], 0.5);
}
/** A meeting chair: an upholstered shell with arm rests on four thin legs. 0.58 × 0.85 × 0.64, seat at 0.46. */
export function meetChairKit(b, o = {}) {
  const col = o.colour || WPAL.meetChair;
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.cyl('matte', [x * 0.2, 0.2, z * 0.2], 0.014, 0.42, PAL.black, { seg: 6, rotZ: -x * 0.12, rotX: z * 0.12, ao: 0.85 });
  // [life-env3] a shell, not boxes: a round cushion, a back with a rounded top that wraps a little, arm rests that slope down to the front
  b.cyl('matte', [0, 0.43, 0.03], 0.27, 0.09, col, { seg: 14, ao: 0.9 }); b.cyl('matte', [0, 0.475, 0.03], 0.23, 0.02, col, { seg: 14, ao: 1, lift: 1.12 });
  b.box('matte', [0, 0.62, -0.235], [0.46, 0.3, 0.08], col, { ao: 0.95, rotX: -0.14 }); b.cyl('matte', [0, 0.775, -0.257], 0.23, 0.08, col, { seg: 14, rotX: Math.PI / 2 - 0.14, ao: 1 });
  for (const x of [-1, 1]) { b.box('matte', [x * 0.255, 0.6, -0.17], [0.05, 0.26, 0.1], col, { ao: 0.95, rotY: -x * 0.5, lift: 0.92 }); b.box('matte', [x * 0.275, 0.57, 0.0], [0.04, 0.035, 0.34], col, { ao: 1, lift: 0.84, rotX: 0.1 }); }
  b.blob([0, 0.006, 0], [0.9, 0.9], 0.42);
}
/** A whiteboard on a wheeled stand: 1.7 wide, 1.9 high; the board from 0.75 to 1.85. What is on it is a decal. */
export function whiteboardKit(b) {
  for (const x of [-1, 1]) { b.box('satin', [x * 0.78, 0.95, 0], [0.04, 1.8, 0.04], WPAL.boardFrame, { ao: 0.85 }); b.box('satin', [x * 0.78, 0.07, 0], [0.05, 0.05, 0.6], WPAL.boardFrame, { ao: 1 }); for (const z of [-1, 1]) b.cyl('matte', [x * 0.78, 0.03, z * 0.27], 0.03, 0.03, PAL.black, { seg: 8, rotZ: PI / 2 }); }
  b.box('satin', [0, 1.3, 0.035], [1.6, 1.12, 0.04], WPAL.boardFrame, { ao: 1 }); b.box('matte', [0, 1.3, 0.057], [1.52, 1.04, 0.004], WPAL.board, { ao: 1 }); b.box('satin', [0, 0.73, 0.06], [1.2, 0.02, 0.1], WPAL.boardFrame, { ao: 1 });
  b.box('satin', [0, 0.3, 0], [1.56, 0.03, 0.03], WPAL.boardFrame, { ao: 1 }); b.blob([0, 0.006, 0], [2.0, 0.9], 0.38);
}
/** A water cooler: a white column with a blue bottle on top. 0.49 × 1.35. */
export function coolerKit(b) {
  b.box('satin', [0, 0.47, 0], [0.34, 0.94, 0.34], WPAL.cooler, { ao: 0.8 }); b.box('matte', [0, 0.62, 0.172], [0.2, 0.14, 0.01], 0xd3d2cc, { ao: 1 });
  for (const [x, c] of [[-0.045, PAL.blue], [0.045, PAL.red]]) b.box('satin', [x, 0.66, 0.185], [0.03, 0.035, 0.03], c, { ao: 1, lift: 0.8 });
  b.box('matte', [0, 0.53, 0.2], [0.22, 0.012, 0.07], 0xb9b8b2, { ao: 1 }); b.cyl('satin', [0, 1.14, 0], 0.15, 0.38, WPAL.bottle, { seg: 14, rTop: 0.14, ao: 0.92 }); b.cyl('satin', [0, 0.96, 0], 0.07, 0.06, WPAL.bottle, { seg: 10, ao: 1 });
  b.blob([0, 0.006, 0.04], [0.8, 0.8], 0.48);
}
/** A large-leaved plant in a white pot: 1.5 high. Leaves are flattened balls on a few stems. */
export function plantKit(b, o = {}) {
  const s = o.s || 1;
  b.cyl('matte', [0, 0.17 * s, 0], 0.15 * s, 0.34 * s, WPAL.pot, { seg: 12, rTop: 0.2 * s, ao: 0.82 }); b.cyl('matte', [0, 0.335 * s, 0], 0.18 * s, 0.02, PAL.soil, { seg: 12, ao: 1 });
  const L = [[0, 0.75, 0, 0.26], [0.2, 0.9, 0.08, 0.24], [-0.2, 0.85, -0.06, 0.24], [0.08, 1.15, -0.14, 0.22], [-0.1, 1.2, 0.12, 0.22], [0.02, 1.38, 0, 0.18], [-0.26, 0.6, 0.14, 0.2], [0.26, 0.62, -0.12, 0.2]];
  L.forEach(([x, y, z, r], i) => { b.cyl('matte', [x * 0.5 * s, (0.34 + (y - 0.34) / 2) * s, z * 0.5 * s], 0.012, (y - 0.34) * s, WPAL.leafDark, { seg: 5, rotZ: -x * 0.5, rotX: z * 0.5, ao: 1 }); b.ball('matte', [x * s, y * s, z * s], r * s, i % 2 ? WPAL.leaf : WPAL.leafDark, { squash: 0.42, seg: 8, rows: 5 }); });
  b.blob([0, 0.006, 0], [1.0 * s, 1.0 * s], 0.45);
}
/** A low sideboard against a wall with a tray and a flask on it: w × 0.75 × 0.42. */
export function sideboardKit(b, o = {}) {
  const w = o.w || 1.3, d = 0.42, h = 0.75, col = o.colour || 0x8a6a50;
  for (const x of [-1, 1]) b.box('matte', [x * (w / 2 - 0.06), 0.06, 0], [0.05, 0.12, d - 0.08], PAL.black, { ao: 0.8 });
  b.box('matte', [0, 0.43, 0], [w, 0.62, d], col, { ao: 0.78 }); for (let i = 0; i < 3; i++) b.box('matte', [-w / 3 + i * (w / 3), 0.43, d / 2 + 0.005], [w / 3 - 0.04, 0.52, 0.01], 0x9c7c60, { ao: 0.88 });
  b.box('satin', [0, h, 0], [w + 0.02, 0.03, d + 0.02], 0x6f5642, { ao: 1 });
  b.box('satin', [-0.25, h + 0.025, 0], [0.4, 0.015, 0.26], PAL.steel, { ao: 1 }); b.cyl('satin', [-0.34, h + 0.16, 0], 0.05, 0.26, PAL.metalDark, { seg: 10, ao: 0.9 }); for (const x of [-0.2, -0.1]) b.cyl('matte', [x, h + 0.07, 0.03], 0.03, 0.07, WPAL.cup, { seg: 8, ao: 1 });
  b.blob([0, 0.006, 0.06], [w + 0.5, d + 0.6], 0.5);
}
/** A sheet of paper and a folder lying on a table top (origin = the top under them). */
export function papersKit(b) { b.box('matte', [0, 0.004, 0], [0.22, 0.006, 0.3], PAL.paper, { ao: 1, rotY: 0.2 }); b.box('matte', [0.2, 0.008, 0.06], [0.24, 0.014, 0.32], 0x4f6f8c, { ao: 1, rotY: -0.15 }); b.cyl('satin', [-0.1, 0.008, 0.18], 0.006, 0.14, PAL.black, { seg: 5, rotZ: PI / 2, rotY: 0.6 }); }

/* ------------------------------------------------------------------ the office */
/** A workstation: a white L-shaped desk (the short wing on the right, +X), a drawer pedestal, a monitor, a keyboard. 1.6 × 1.25 × 1.4 as produced. The user sits on the +Z side, in the corner of the L. */
export function workDeskKit(b, o = {}) {
  const m = o.mirror ? -1 : 1;   // mirror: the wing on the left (the prop is then drawn with scale [-1, 1, 1])
  b.box('satin', [0, 0.72, -0.4], [1.6, 0.04, 0.6], WPAL.desk, { ao: 1 }); b.box('satin', [m * 0.5, 0.72, 0.2], [0.6, 0.04, 0.9], WPAL.desk, { ao: 1 });
  b.box('matte', [m * -0.76, 0.35, -0.4], [0.04, 0.7, 0.56], WPAL.deskDark, { ao: 0.8 }); b.box('matte', [0, 0.4, -0.68], [1.5, 0.5, 0.03], WPAL.deskDark, { ao: 0.85 });
  b.box('matte', [m * 0.55, 0.33, 0.36], [0.44, 0.62, 0.5], WPAL.desk, { ao: 0.8 }); for (const y of [0.52, 0.32, 0.12]) b.box('satin', [m * 0.55, y, 0.615], [0.16, 0.02, 0.012], PAL.steel, { ao: 1 });
  b.box('satin', [m * -0.2, 0.75, -0.48], [0.2, 0.02, 0.14], WPAL.screen, { ao: 1 }); b.box('satin', [m * -0.2, 0.84, -0.5], [0.04, 0.18, 0.03], WPAL.screen, { ao: 1 }); b.box('satin', [m * -0.2, 1.05, -0.49], [0.52, 0.32, 0.03], WPAL.screen, { ao: 1 });
  b.box('glow', [m * -0.2, 1.05, -0.473], [0.47, 0.27, 0.004], 0x8fb0c4, { ao: 1, lift: 0.7 }); b.box('matte', [m * -0.2, 0.748, -0.26], [0.36, 0.014, 0.12], WPAL.screen, { ao: 1 }); b.box('matte', [m * 0.1, 0.748, -0.26], [0.06, 0.02, 0.09], WPAL.screen, { ao: 1 });
  b.blob([0, 0.006, -0.1], [2.1, 1.7], 0.5);
}
/** A swivel office chair: a five-point base, a column, a padded seat at 0.48 and a back with two arm rests. */
export function officeChairKit(b, o = {}) {
  const col = o.colour || 0xdedcd6;
  for (let i = 0; i < 5; i++) b.box('satin', [Math.sin(i * 1.2566) * 0.15, 0.05, Math.cos(i * 1.2566) * 0.15], [0.04, 0.03, 0.3], PAL.black, { ao: 1, rotY: i * 1.2566 });
  b.cyl('satin', [0, 0.25, 0], 0.03, 0.36, PAL.metalDark, { seg: 8 }); b.cyl('matte', [0, 0.47, 0.02], 0.25, 0.09, col, { seg: 14, ao: 0.9 }); b.box('matte', [0, 0.76, -0.215], [0.44, 0.4, 0.08], col, { ao: 0.95, rotX: -0.1 }); b.cyl('matte', [0, 0.965, -0.235], 0.22, 0.08, col, { seg: 14, rotX: Math.PI / 2 - 0.1, ao: 1 });   // [life-env3] round seat, rounded top of the back
  for (const x of [-1, 1]) { b.box('satin', [x * 0.27, 0.6, -0.02], [0.03, 0.2, 0.03], PAL.black, { ao: 1 }); b.box('satin', [x * 0.27, 0.7, 0.02], [0.05, 0.03, 0.26], PAL.black, { ao: 1 }); }
  b.blob([0, 0.006, 0], [0.9, 0.9], 0.42);
}
/** An office partition: an upholstered panel on two feet. 0.92 × 1.5 (w scales it). */
export function partitionKit(b, o = {}) {
  const w = o.w || 0.92, h = o.h || 1.5;
  b.box('matte', [0, h / 2 + 0.06, 0], [w, h - 0.12, 0.05], o.colour || WPAL.partition, { ao: 0.84 }); for (const x of [-1, 1]) { b.box('satin', [x * (w / 2 - 0.02), h / 2, 0], [0.03, h, 0.06], PAL.steel, { ao: 0.9 }); b.box('satin', [x * (w / 2 - 0.02), 0.02, 0], [0.05, 0.04, 0.5], PAL.steel, { ao: 1 }); }
  b.blob([0, 0.006, 0], [w + 0.3, 0.7], 0.36);
}
/** A four-drawer filing cabinet: 0.4 × 1.32 × 0.52. */
export function filingKit(b) {
  b.box('satin', [0, 0.66, 0], [0.4, 1.32, 0.52], WPAL.cabinet, { ao: 0.78 });
  for (let i = 0; i < 4; i++) { const y = 0.19 + i * 0.315; b.box('satin', [0, y, 0.262], [0.36, 0.285, 0.008], WPAL.cabinet, { ao: 0.9, lift: 1.05 }); b.box('satin', [0, y + 0.05, 0.272], [0.14, 0.02, 0.014], PAL.steel, { ao: 1 }); b.box('matte', [0, y - 0.04, 0.268], [0.1, 0.045, 0.004], PAL.paper, { ao: 1 }); }
  b.blob([0, 0.006, 0.05], [0.8, 0.9], 0.5);
}
/** An open cabinet full of binders: 1.11 × 1.92 × 0.62, four rows in two bays. */
export function binderKit(b, o = {}) {
  const w = o.w || 1.11, h = o.h || 1.92, d = o.d || 0.62, cols = [WPAL.binderA, WPAL.binderB, WPAL.binderC, 0xd9d2c0];
  b.box('matte', [0, h / 2, -d / 2 + 0.012], [w, h, 0.024], WPAL.cabinetDark, { ao: 0.74 }); for (const x of [-1, 0, 1]) b.box('matte', [x * (w / 2 - 0.02), h / 2, 0], [0.04, h, d], 0xe9e7e2, { ao: 0.82 });
  b.box('matte', [0, h - 0.02, 0], [w, 0.04, d], 0xe9e7e2, { ao: 1 }); b.box('matte', [0, 0.04, 0], [w, 0.08, d], 0xe9e7e2, { ao: 0.8 });
  for (let i = 0; i < 4; i++) {
    const y = 0.08 + i * ((h - 0.12) / 4); if (i) b.box('matte', [0, y, 0], [w - 0.06, 0.03, d - 0.02], 0xe9e7e2, { ao: 1 });
    for (const side of [-1, 1]) { const n = (i + (side > 0 ? 1 : 0)) % 3 === 2 ? 3 : 6; let x = side * w / 4 - 0.2;
      for (let k = 0; k < n; k++) { b.box('matte', [x + 0.03, y + 0.015 + 0.16, d * 0.12], [0.058, 0.32, d * 0.5], cols[(k + i + (side > 0 ? 2 : 0)) % 4], { ao: 0.9, rotZ: k === n - 1 && n < 6 ? -0.2 : 0 }); x += 0.066; } }
  }
  b.blob([0, 0.006, 0.08], [w + 0.5, d + 0.6], 0.52);
}
/** A floor-standing office printer: paper trays, a scanner lid, a small panel. 0.49 × 1.1 × 0.57. */
export function printerKit(b) {
  b.box('satin', [0, 0.36, 0], [0.48, 0.6, 0.54], WPAL.printer, { ao: 0.8 }); for (const y of [0.2, 0.38]) b.box('matte', [0, y, 0.272], [0.4, 0.12, 0.008], 0xcfcec8, { ao: 1 });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.cyl('matte', [x * 0.2, 0.03, z * 0.22], 0.03, 0.03, PAL.black, { seg: 8, rotZ: PI / 2 });
  b.box('satin', [0, 0.78, 0], [0.49, 0.26, 0.56], WPAL.printerDark, { ao: 0.9 }); b.box('satin', [0, 0.98, -0.02], [0.47, 0.14, 0.5], WPAL.printer, { ao: 0.95 }); b.box('matte', [0, 0.72, 0.3], [0.34, 0.012, 0.12], PAL.paper, { ao: 1 });
  b.box('glow', [0.15, 0.93, 0.26], [0.12, 0.07, 0.004], 0x8fb0c4, { ao: 1, rotX: -0.5, lift: 0.7 }); b.blob([0, 0.006, 0.05], [0.9, 0.95], 0.5);
}
/** A time clock on a wooden plate, back against a wall at z = 0: a dark body with a dial, a card rack beside it. 0.76 × 0.6. */
export function timeClockKit(b) {
  b.box('matte', [0, 0, 0.02], [0.76, 0.6, 0.04], WPAL.clockWood, { ao: 1 }); b.box('satin', [-0.14, -0.02, 0.1], [0.34, 0.42, 0.14], WPAL.clockBody, { ao: 0.92 });
  b.cyl('matte', [-0.14, 0.04, 0.175], 0.11, 0.01, PAL.paper, { seg: 16, rotX: PI / 2, ao: 1 }); b.box('matte', [-0.14, 0.07, 0.182], [0.012, 0.08, 0.004], PAL.black, { ao: 1 }); b.box('matte', [-0.115, 0.04, 0.182], [0.06, 0.012, 0.004], PAL.black, { ao: 1 });
  for (const y of [0.1, -0.08]) { b.box('satin', [0.22, y, 0.07], [0.22, 0.03, 0.08], WPAL.clockBody, { ao: 1 }); for (const x of [0.16, 0.22, 0.28]) b.box('matte', [x, y + 0.06, 0.07], [0.045, 0.1, 0.008], 0xe9dfc8, { ao: 1 }); }
}
/** A waste bin and a coat stand: small pieces for corners. */
export function binKit(b) { b.cyl('matte', [0, 0.16, 0], 0.11, 0.32, 0x59626b, { seg: 10, rTop: 0.14, ao: 0.8 }); b.blob([0, 0.006, 0], [0.5, 0.5], 0.4); }
export function coatStandKit(b) {
  b.cyl('matte', [0, 0.02, 0], 0.2, 0.04, PAL.black, { seg: 12 }); b.cyl('matte', [0, 0.87, 0], 0.018, 1.7, PAL.black, { seg: 6, ao: 0.85 }); for (let i = 0; i < 4; i++) b.box('matte', [Math.sin(i * PI / 2) * 0.08, 1.66, Math.cos(i * PI / 2) * 0.08], [0.02, 0.02, 0.18], PAL.black, { ao: 1, rotY: i * PI / 2, rotX: -0.5 });
  b.box('matte', [0.08, 1.36, 0.05], [0.13, 0.46, 0.07], 0x8a7a66, { ao: 0.9, rotZ: 0.06 }); b.ball('matte', [-0.07, 1.7, -0.06], 0.1, 0x59626b, { squash: 0.5, seg: 8, rows: 5 }); b.blob([0, 0.006, 0], [0.7, 0.7], 0.42);
}

/* ------------------------------------------------------------------ drawn things: one canvas, one plane */
const FONT = '"Secular One", "Rubik", "Heebo", "Arial Hebrew", Arial, sans-serif';
/**
 * A drawn decal: a plane w × h metres facing +Z whose picture `draw(g, W, H)` paints on a canvas (the long side `px` pixels).
 * `text` names what is written on it (the tests and the dressing report read it). Lit like everything else, never shiny.
 */
export function decal(w, h, draw, o = {}) {
  const px = o.px || 512, W = Math.round(w >= h ? px : px * w / h), H = Math.round(w >= h ? px * h / w : px), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; draw(g, W, H);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, metalness: 0, transparent: !!o.alpha, alphaTest: o.alpha ? 0.05 : 0 }));
  m.name = 'decal'; m.userData.text = o.text || ''; m.castShadow = false; m.receiveShadow = !o.alpha; if (o.alpha) m.renderOrder = 1; return m;
}
const font = (g, size, weight = 800) => { g.font = `${weight} ${Math.round(size)}px ${FONT}`; };
/** The menu on the chalkboard: a title and rows of [name, price] in chalk. Hebrew, right to left; the price column on the left. */
export const menuDraw = (title, rows, o = {}) => (g, W, H) => {
  g.fillStyle = '#2f4a3f'; g.fillRect(0, 0, W, H);
  if (o.frame) { const f = H * 0.045; g.strokeStyle = o.frame; g.lineWidth = f * 2; g.strokeRect(0, 0, W, H); g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = Math.max(2, f * 0.18); g.strokeRect(f, f, W - 2 * f, H - 2 * f); }   // a wooden frame drawn with the board
  g.fillStyle = '#f3efe2'; font(g, H * 0.17); g.fillText(title, W / 2, H * 0.16);
  g.strokeStyle = 'rgba(243,239,226,0.7)'; g.lineWidth = Math.max(2, H * 0.012); g.beginPath(); g.moveTo(W * 0.14, H * 0.28); g.lineTo(W * 0.86, H * 0.28); g.stroke();
  const rh = (H * 0.63) / rows.length; font(g, Math.min(rh * 0.86, H * 0.16), 700);
  rows.forEach(([name, price], i) => { const y = H * 0.31 + rh * (i + 0.5); g.textAlign = 'right'; g.fillStyle = '#f3efe2'; g.fillText(name, W * 0.9, y); g.textAlign = 'left'; g.fillStyle = '#f0d58a'; g.direction = 'ltr'; g.fillText(price, W * 0.1, y); g.direction = 'rtl'; });
  g.textAlign = 'center';
};
/** A simple chart on a whiteboard: a title, two axes, five bars growing, a marker line through them. */
export const chartDraw = (title, o = {}) => (g, W, H) => {
  g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, W, H); g.fillStyle = '#2b3f5c'; font(g, H * 0.13); g.fillText(title, W / 2, H * 0.12);
  const x0 = W * 0.14, x1 = W * 0.9, y0 = H * 0.86, y1 = H * 0.26; g.strokeStyle = '#2b2f38'; g.lineWidth = Math.max(3, H * 0.012); g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y1); g.lineTo(x0, y0); g.lineTo(x1, y0); g.stroke();
  const v = o.values || [0.26, 0.38, 0.34, 0.56, 0.78], bw = (x1 - x0) / (v.length * 1.6); g.fillStyle = '#3f7fa8';
  v.forEach((k, i) => { const x = x0 + (i + 0.5) * ((x1 - x0) / v.length); g.fillStyle = i === v.length - 1 ? '#3f8f6a' : '#3f7fa8'; g.fillRect(x - bw / 2, y0 - (y0 - y1) * k, bw, (y0 - y1) * k - g.lineWidth / 2); });
  g.strokeStyle = '#c8452f'; g.lineWidth = Math.max(3, H * 0.014); g.beginPath(); v.forEach((k, i) => { const x = x0 + (i + 0.5) * ((x1 - x0) / v.length), y = y0 - (y0 - y1) * k - H * 0.05; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke();
};
/** A round wall clock (hands at ten past ten). Transparent outside the rim. */
export const clockDraw = (o = {}) => (g, W, H) => {
  const r = W / 2; g.clearRect(0, 0, W, H); g.fillStyle = o.rim || '#3d434a'; g.beginPath(); g.arc(r, r, r * 0.98, 0, 7); g.fill(); g.fillStyle = '#f7f3e8'; g.beginPath(); g.arc(r, r, r * 0.86, 0, 7); g.fill();
  g.fillStyle = '#2b2f38'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.arc(r + Math.sin(a) * r * 0.72, r - Math.cos(a) * r * 0.72, r * (i % 3 ? 0.025 : 0.05), 0, 7); g.fill(); }
  g.strokeStyle = '#2b2f38'; g.lineCap = 'round'; for (const [a, l, wd] of [[-1.05, 0.42, 0.07], [1.05, 0.62, 0.05]]) { g.lineWidth = r * wd; g.beginPath(); g.moveTo(r, r); g.lineTo(r + Math.sin(a) * r * l, r - Math.cos(a) * r * l); g.stroke(); }
};
/** A framed print: a mount, and inside it a calm landscape of a few bands (sky, hills, a sun) or — kind 'plan' — a line drawing; `caption` under it. */
export const printDraw = (o = {}) => (g, W, H) => {
  const f = Math.round(Math.min(W, H) * 0.06), m = Math.round(Math.min(W, H) * 0.12); g.fillStyle = o.frame || '#5a4636'; g.fillRect(0, 0, W, H); g.fillStyle = '#f6f0e4'; g.fillRect(f, f, W - 2 * f, H - 2 * f);
  const x = f + m, y = f + m, w = W - 2 * (f + m), h = H - 2 * (f + m) - (o.caption ? H * 0.1 : 0); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  if (o.kind === 'plan') { g.fillStyle = '#eef1f2'; g.fillRect(x, y, w, h); g.strokeStyle = '#4f6f8c'; g.lineWidth = Math.max(2, W * 0.008); for (let i = 1; i < 5; i++) { g.strokeRect(x + w * 0.1 * i, y + h * (0.8 - i * 0.14), w * 0.16, h * i * 0.14 + h * 0.06); } g.beginPath(); g.moveTo(x, y + h * 0.86); g.lineTo(x + w, y + h * 0.86); g.stroke(); }
  else { const [sky, far, near, sun] = o.colours || ['#cfe0e6', '#9fb7a8', '#6f8f72', '#f0d9a0']; g.fillStyle = sky; g.fillRect(x, y, w, h); g.fillStyle = sun; g.beginPath(); g.arc(x + w * 0.7, y + h * 0.32, h * 0.12, 0, 7); g.fill();
    g.fillStyle = far; g.beginPath(); g.moveTo(x, y + h * 0.62); g.quadraticCurveTo(x + w * 0.3, y + h * 0.36, x + w * 0.56, y + h * 0.6); g.quadraticCurveTo(x + w * 0.8, y + h * 0.44, x + w, y + h * 0.58); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill();
    g.fillStyle = near; g.beginPath(); g.moveTo(x, y + h * 0.8); g.quadraticCurveTo(x + w * 0.5, y + h * 0.6, x + w, y + h * 0.84); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill(); }
  g.restore(); if (o.caption) { g.fillStyle = '#4a4034'; font(g, H * 0.075, 700); g.fillText(o.caption, W / 2, H - f - m * 0.5 - H * 0.03); }
};
/** A notice sheet: a heading and a few lines of Hebrew text on paper (a rota, the rules of the house, a board of notes). */
export const noticeDraw = (title, lines, o = {}) => (g, W, H) => {
  g.fillStyle = o.bg || '#f7f3e8'; g.fillRect(0, 0, W, H); if (o.border) { g.strokeStyle = o.border; g.lineWidth = Math.round(H * 0.04); g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, W - g.lineWidth, H - g.lineWidth); }
  g.fillStyle = o.head || '#c8452f'; font(g, H * 0.17); g.fillText(title, W / 2, H * 0.16); g.fillStyle = '#2b2f38'; const rh = (H * 0.7) / lines.length; font(g, Math.min(rh * 0.66, H * 0.13), 700);
  lines.forEach((t, i) => g.fillText(t, W / 2, H * 0.3 + rh * (i + 0.5)));
};

/** [life-env3] A name plate: one line of text filling the plate, a border. o: { bg, fg, border } */
export const plateDraw = (text, o = {}) => (g, W, H) => {
  g.fillStyle = o.bg || '#f7f3e8'; g.fillRect(0, 0, W, H); const lw = Math.round(H * 0.09); g.strokeStyle = o.border || o.fg || '#2b2f38'; g.lineWidth = lw; g.strokeRect(lw / 2, lw / 2, W - lw, H - lw);
  g.fillStyle = o.fg || '#2b2f38'; let size = H * 0.6; font(g, size); const tw = g.measureText(text).width; if (tw > W * 0.84) font(g, size * W * 0.84 / tw); g.fillText(text, W / 2, H * 0.54);
};
/** [life-env3] A sign board with body: a thin dark slab with the drawn plate on its face, so a plate is a thing fixed to its prop and not a
 *  sheet in the air. Its origin is the middle of its BACK face: put that on the surface it hangs on. o: { depth, back, text, px } */
export function signPlate(w, h, draw, o = {}) {
  const dp = o.depth || 0.05, grp = new THREE.Group(); grp.name = 'sign-plate'; grp.userData.text = o.text || '';
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, h + 0.05, dp), new THREE.MeshStandardMaterial({ color: o.back || 0x3a3028, roughness: 0.85, metalness: 0 })); slab.position.z = dp / 2; slab.castShadow = true;
  const face = decal(w, h, draw, { px: o.px || 512 }); face.position.z = dp + 0.003; grp.add(slab, face); return grp;
}
