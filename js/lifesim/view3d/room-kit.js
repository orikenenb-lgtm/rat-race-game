// מסלול חיים · view3d — furniture of the home scenes, built from the component kit (kit.js): boxes, cylinders and balls in
// the kit's palette, merged into a few meshes. Every piece is what the LOW tier shows, what is on screen until a generated
// prop arrives (assets/lifesim/rooms/*.glb) and what stays if it never does — so each is modelled to the size of the prop it
// stands in for. A piece is written into a builder with its base centre at the origin and its FRONT towards +Z.
//
// Colours come from PAL plus the few below; nothing here is saturated (the room is modest and warm, never a toy shop).
import { PAL, crate } from './kit.js';

export const RPAL = Object.freeze({
  linen: 0xe8e0d2, blanket: 0x5f8f8c, blanketWarm: 0xa98470, blanketGrey: 0x8c8f96, pillow: 0xf3eee4, mattress: 0xdcd6c8,
  rugA: 0xa3735f, rugB: 0xe3d3b4, rugC: 0x4f7f86, denim: 0x4a5f7d, cloth: 0xa7b0a0, clothWarm: 0xc98f6a, book1: 0x8a4b3c, book2: 0x3f6f7a, book3: 0xc9a44c, book4: 0x5b6e4a,
  appliance: 0xe9e8e3, applianceDark: 0x3c4046, hob: 0x26282c, laptop: 0x4a4f58, screen: 0x9fc4d6, guitar: 0xae7b42, guitarDark: 0x5a3a1e, strap: 0x2b3340, shade: 0xe9d7b0,
  sky: 0xcfe6f2, skyWarm: 0xf6e2c0, stain: 0xb7a888, patch: 0xdacfb9, curtain: 0xc9b79a, curtainRich: 0x7f9a9c, hall: 0x9c8468, hallDark: 0x6e5a44,
});

/** A single bed: frame, legs, headboard at −Z, mattress, pillow, a blanket over the foot two thirds. w × l (the long side along Z). */
export function bedKit(b, o = {}) {
  const w = o.w || 1.0, l = o.l || 2.0, col = o.colour || PAL.woodLight, bl = o.blanket || RPAL.blanket;
  b.box('matte', [0, 0.2, 0], [w, 0.16, l], col, { ao: 0.76 });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box('matte', [x * (w / 2 - 0.05), 0.06, z * (l / 2 - 0.05)], [0.07, 0.12, 0.07], PAL.woodDark, { ao: 0.7 });
  b.box('matte', [0, 0.52, -l / 2 + 0.03], [w, 0.86, 0.06], col, { ao: 0.8 });
  b.box('matte', [0, 0.37, 0.02], [w - 0.06, 0.18, l - 0.1], RPAL.mattress, { ao: 0.86 });
  // [life-env3] a made bed, not slabs: a soft pillow, the sheet folded back over the blanket, a band across the blanket, its edge hanging over the side
  b.ball('matte', [0, 0.5, -l / 2 + 0.33], 0.2, RPAL.pillow, { squash: 0.34, ao: 0.88 }); b.box('matte', [0, 0.49, -l / 2 + 0.33], [w * 0.6, 0.07, 0.3], RPAL.pillow, { ao: 0.92 });
  b.box('matte', [0, 0.475, l * 0.17], [w - 0.02, 0.05, l * 0.62], bl, { ao: 0.9 }); b.box('matte', [0, 0.482, l * 0.17 - l * 0.31 + 0.07], [w - 0.01, 0.05, 0.14], RPAL.linen, { ao: 1 });
  b.box('matte', [0, 0.503, l * 0.3], [w - 0.02, 0.006, 0.16], bl, { ao: 1, lift: 0.8 }); for (const x of [-1, 1]) b.box('matte', [x * (w / 2 - 0.005), 0.4, l * 0.17], [0.012, 0.16, l * 0.6], bl, { ao: 0.86, lift: 0.9 });
  b.box('matte', [0, 0.36, l / 2 - 0.035], [w - 0.02, 0.24, 0.03], bl, { ao: 0.8 });
  b.blob([0, 0.006, 0], [w + 0.7, l + 0.7], 0.5);
}
/** A mattress on the floor (the long side along X, pillow at −X): mattress, sheet, pillow, a folded blanket. */
export function mattressKit(b, o = {}) {
  const l = o.l || 1.9, w = o.w || 0.95;
  b.box('matte', [0, 0.1, 0], [l, 0.2, w], RPAL.mattress, { ao: 0.8 });
  b.box('matte', [0.02, 0.215, 0], [l - 0.04, 0.03, w - 0.04], RPAL.linen, { ao: 1 });
  b.ball('matte', [-l / 2 + 0.3, 0.28, 0], 0.21, RPAL.pillow, { squash: 0.3, ao: 0.88 }); b.box('matte', [-l / 2 + 0.3, 0.27, 0], [0.34, 0.07, w * 0.6], RPAL.pillow, { ao: 0.92 }); b.box('matte', [l * 0.22 - l * 0.21 + 0.05, 0.268, 0.02], [0.1, 0.07, w - 0.07], RPAL.linen, { ao: 1, rotY: 0.04 });   // [life-env3] a soft pillow, the sheet folded back
  b.box('matte', [l * 0.22, 0.26, 0.02], [l * 0.42, 0.07, w - 0.08], o.blanket || RPAL.blanketWarm, { ao: 0.9, rotY: 0.04 });
  b.blob([0, 0.006, 0], [l + 0.5, w + 0.5], 0.5);
}
/** A small study desk: top, four legs, one drawer. 0.9 × 0.6, 0.76 high; the user sits on the +Z side. */
export function deskKit(b, o = {}) {
  const w = o.w || 0.9, d = o.d || 0.6, h = o.h || 0.76, col = o.colour || PAL.woodLight;
  b.box('satin', [0, h - 0.02, 0], [w, 0.04, d], col, { ao: 1 });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box('matte', [x * (w / 2 - 0.04), (h - 0.04) / 2, z * (d / 2 - 0.04)], [0.05, h - 0.04, 0.05], col, { ao: 0.72 });
  b.box('matte', [0, h - 0.1, 0], [w - 0.12, 0.1, d - 0.12], col, { ao: 0.84, lift: 0.92 });
  b.box('satin', [0, h - 0.1, d / 2 - 0.05], [0.12, 0.02, 0.02], PAL.steel, { ao: 1 });
  b.blob([0, 0.006, 0], [w + 0.5, d + 0.55], 0.42);
}
/** A rectangular table for two: 1.1 × 0.86, 0.75 high. */
export function tableTwoKit(b, o = {}) {
  const w = o.w || 1.1, d = o.d || 0.86, h = o.h || 0.75, col = o.colour || PAL.woodLight;
  b.box('satin', [0, h - 0.02, 0], [w, 0.04, d], col, { ao: 1 });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box('matte', [x * (w / 2 - 0.06), (h - 0.04) / 2, z * (d / 2 - 0.06)], [0.06, h - 0.04, 0.06], col, { ao: 0.72 });
  b.box('matte', [0, h - 0.09, 0], [w - 0.16, 0.07, d - 0.16], col, { ao: 0.86, lift: 0.9 });
  b.blob([0, 0.006, 0], [w + 0.55, d + 0.55], 0.45);
}
/** A low coffee table: a slab on two short feet. 1.0 × 0.64, 0.2 high. */
export function coffeeTableKit(b, o = {}) {
  const w = o.w || 1.0, d = o.d || 0.64;
  b.box('satin', [0, 0.17, 0], [w, 0.06, d], o.colour || 0x9a7a5e, { ao: 1 });
  for (const x of [-1, 1]) b.box('matte', [x * (w / 2 - 0.12), 0.07, 0], [0.12, 0.14, d - 0.1], PAL.woodDark, { ao: 0.75 });
  b.blob([0, 0.006, 0], [w + 0.4, d + 0.4], 0.45);
}
/** A bedside table with a small lamp on it: 0.5 wide, table top at 0.5, lamp to 0.95. */
export function nightstandKit(b, o = {}) {
  const col = o.colour || PAL.wood;
  b.box('matte', [0, 0.3, 0], [0.5, 0.42, 0.46], col, { ao: 0.76 }); b.box('satin', [0, 0.52, 0], [0.54, 0.03, 0.5], col, { ao: 1 });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box('matte', [x * 0.2, 0.05, z * 0.18], [0.05, 0.1, 0.05], PAL.woodDark, { ao: 0.7 });
  b.box('satin', [0, 0.33, 0.235], [0.1, 0.03, 0.02], PAL.steel, { ao: 1 });
  if (o.lamp !== false) { b.cyl('matte', [0, 0.55, 0], 0.07, 0.03, PAL.metalDark, { seg: 10 }); b.cyl('matte', [0, 0.66, 0], 0.012, 0.2, PAL.metalDark, { seg: 6 }); b.cyl('glow', [0, 0.83, 0], 0.13, 0.2, RPAL.shade, { seg: 14, rTop: 0.09, ao: 1 }); }
  b.blob([0, 0.006, 0], [0.95, 0.9], 0.45);
}
/** A two-door wardrobe: 1.2 wide, 0.6 deep, 1.95 high. `worn`: a duller body and one door that hangs a little open. */
export function wardrobeKit(b, o = {}) {
  const w = o.w || 1.2, d = o.d || 0.6, h = o.h || 1.95, col = o.worn ? 0x7e6853 : (o.colour || 0x8a5f44);   // the tone of the generated wardrobe, so the low tier is the same room
  b.box('matte', [0, h / 2, 0], [w, h, d], col, { ao: 0.74 }); b.box('matte', [0, h + 0.02, 0], [w + 0.06, 0.04, d + 0.04], PAL.woodDark, { ao: 1 });
  b.box('matte', [0, 0.05, d / 2 + 0.004], [w, 0.1, 0.01], PAL.woodDark, { ao: 0.8 });
  for (const x of [-1, 1]) {
    b.box('matte', [x * w / 4, h / 2 + 0.04, d / 2 + 0.008], [w / 2 - 0.03, h - 0.18, 0.016], o.worn ? 0x8d7660 : 0x9c6f52, { ao: 0.8, rotY: o.worn && x > 0 ? -0.08 : 0 });
    b.box('satin', [x * 0.05, h * 0.5, d / 2 + 0.03], [0.02, 0.16, 0.025], PAL.steel, { ao: 1 });
  }
  b.blob([0, 0.006, 0.1], [w + 0.6, d + 0.7], 0.55);
}
/** An open bookshelf, 0.96 wide, 0.36 deep, 1.8 high, with rows of books (how full: o.fill 0…1). */
export function bookshelfKit(b, o = {}) {
  const w = o.w || 0.96, d = o.d || 0.36, h = o.h || 1.8, rows = 4, fill = o.fill == null ? 0.8 : o.fill, col = o.colour || PAL.woodLight;
  b.box('matte', [0, h / 2, -d / 2 + 0.012], [w, h, 0.024], PAL.wood, { ao: 0.72 });
  for (const x of [-1, 1]) b.box('matte', [x * (w / 2 - 0.02), h / 2, 0], [0.04, h, d], col, { ao: 0.8 });
  b.box('matte', [0, h - 0.02, 0], [w, 0.04, d], col, { ao: 1 });
  const cols = [RPAL.book1, RPAL.book2, RPAL.book3, RPAL.book4, PAL.white, RPAL.denim];
  for (let i = 0; i < rows; i++) {
    const y = 0.1 + i * ((h - 0.16) / rows); b.box('matte', [0, y, 0], [w - 0.06, 0.03, d - 0.02], col, { ao: 1 });
    const n = Math.round(fill * 9); let x = -w / 2 + 0.09;
    for (let k = 0; k < n; k++) { const bw = 0.045 + ((k * 7 + i * 3) % 4) * 0.012, bh = 0.2 + ((k * 5 + i) % 5) * 0.022; b.box('matte', [x + bw / 2, y + 0.015 + bh / 2, 0.01], [bw, bh, d * 0.62], cols[(k + i * 2) % cols.length], { ao: 0.9, rotZ: k === n - 1 && n < 9 ? -0.18 : 0 }); x += bw + 0.008; }
  }
  b.blob([0, 0.006, 0.1], [w + 0.5, d + 0.6], 0.5);
}
/** A flat woven rug with two stripes. w × d on the floor. */
export function rugKit(b, o = {}) {
  const w = o.w || 1.8, d = o.d || 1.2, a = o.colour || RPAL.rugA, c = o.second || RPAL.rugB;
  b.floor('matte', [0, 0.008, 0], [w, d], a); b.floor('matte', [0, 0.01, 0], [w - 0.24, d - 0.24], c);
  b.floor('matte', [0, 0.012, 0], [w - 0.5, d - 0.5], a, { lift: 1.06 }); for (const x of [-1, 1]) b.floor('matte', [x * (w / 2 - 0.04), 0.012, 0], [0.03, d], o.third || RPAL.rugC);
}
/** An acoustic guitar leaning back against a wall: body, neck, head. Stands 1.0 high. */
export function guitarKit(b) {
  b.at(0, 0, 0, 0, () => {
    b.cyl('matte', [0, 0.2, 0.02], 0.17, 0.09, RPAL.guitar, { seg: 14, rotX: Math.PI / 2 - 0.16, ao: 0.9 }); b.cyl('matte', [0, 0.4, -0.012], 0.125, 0.09, RPAL.guitar, { seg: 14, rotX: Math.PI / 2 - 0.16, ao: 1 });
    b.cyl('matte', [0, 0.33, 0.045], 0.045, 0.012, RPAL.guitarDark, { seg: 10, rotX: Math.PI / 2 - 0.16, ao: 1 });
    b.box('matte', [0, 0.7, -0.06], [0.045, 0.5, 0.025], RPAL.guitarDark, { ao: 1, rotX: -0.16 }); b.box('matte', [0, 0.96, -0.1], [0.065, 0.1, 0.022], RPAL.guitarDark, { ao: 1, rotX: -0.16 });
  });
  b.blob([0, 0.006, 0.02], [0.6, 0.5], 0.4);
}
/** A school backpack standing on the floor. 0.38 wide, 0.46 high. */
export function backpackKit(b, o = {}) {
  const col = o.colour || RPAL.denim;
  b.box('matte', [0, 0.21, 0], [0.34, 0.42, 0.2], col, { ao: 0.78 }); b.box('matte', [0, 0.44, 0], [0.3, 0.05, 0.17], col, { ao: 1, lift: 0.9 });
  b.box('matte', [0, 0.16, 0.115], [0.24, 0.2, 0.05], RPAL.strap, { ao: 0.9 }); b.box('matte', [0, 0.265, 0.143], [0.2, 0.012, 0.004], PAL.yellow, { ao: 1, lift: 0.8 });
  for (const x of [-1, 1]) b.box('matte', [x * 0.1, 0.24, -0.11], [0.05, 0.34, 0.02], RPAL.strap, { ao: 1 });
  b.blob([0, 0.006, 0], [0.62, 0.5], 0.42);
}
/** An old laptop, open, on a table top (origin = the table top under it). The screen faces +Z. */
export function laptopKit(b) {
  b.box('satin', [0, 0.012, 0.02], [0.34, 0.024, 0.24], RPAL.laptop, { ao: 1 }); b.box('matte', [0, 0.026, 0.03], [0.28, 0.004, 0.13], PAL.black, { ao: 1 });
  b.box('satin', [0, 0.13, -0.115], [0.34, 0.23, 0.016], RPAL.laptop, { ao: 1, rotX: -0.22 }); b.box('glow', [0, 0.132, -0.104], [0.29, 0.18, 0.004], RPAL.screen, { ao: 1, rotX: -0.22, lift: 0.8 });
}
/** A folding chair: thin metal legs, a seat at 0.45 and a back. Faces +Z. */
export function foldingChairKit(b, o = {}) {
  const col = o.colour || 0x9a6c5e, m = PAL.steel;
  for (const x of [-1, 1]) { b.box('satin', [x * 0.19, 0.4, -0.04], [0.02, 0.84, 0.02], m, { ao: 0.9, rotX: 0.2 }); b.box('satin', [x * 0.19, 0.22, 0.03], [0.02, 0.5, 0.02], m, { ao: 0.9, rotX: -0.42 }); }
  b.box('matte', [0, 0.45, 0.02], [0.38, 0.03, 0.34], col, { ao: 1 }); b.box('matte', [0, 0.7, -0.115], [0.38, 0.16, 0.025], col, { ao: 1, rotX: 0.2 });
  b.blob([0, 0.006, 0], [0.7, 0.65], 0.38);
}
/** An upholstered armchair: 0.9 wide, seat at 0.42. Faces +Z. */
export function armchairKit(b, o = {}) {
  const col = o.colour || 0x98766a;
  b.box('matte', [0, 0.24, 0.02], [0.86, 0.3, 0.8], col, { ao: 0.76 }); b.box('matte', [0, 0.42, 0.06], [0.6, 0.1, 0.62], col, { ao: 1, lift: 1.06 });
  b.box('matte', [0, 0.6, -0.34], [0.86, 0.6, 0.18], col, { ao: 0.85 }); for (const x of [-1, 1]) b.box('matte', [x * 0.38, 0.45, 0.04], [0.14, 0.3, 0.76], col, { ao: 0.9 });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box('matte', [x * 0.36, 0.045, z * 0.32], [0.05, 0.09, 0.05], PAL.woodDark, { ao: 0.7 });
  b.blob([0, 0.006, 0], [1.4, 1.3], 0.5);
}
/** A small fridge: 0.57 wide, 0.85 high. The door faces +Z. */
export function miniFridgeKit(b) {
  b.box('satin', [0, 0.44, 0], [0.56, 0.82, 0.58], RPAL.appliance, { ao: 0.82 }); b.box('matte', [0, 0.03, 0], [0.5, 0.06, 0.52], RPAL.applianceDark, { ao: 0.8 });
  b.box('satin', [0, 0.46, 0.295], [0.53, 0.76, 0.012], RPAL.appliance, { ao: 0.9, lift: 1.04 }); b.box('satin', [0.21, 0.5, 0.31], [0.022, 0.3, 0.025], PAL.steel, { ao: 1 });
  b.blob([0, 0.006, 0.06], [1.0, 1.0], 0.5);
}
/** A kitchen unit with a sink: two doors, a worktop at 0.9, a tap. 0.86 wide, 0.6 deep. Faces +Z. */
export function kitchenetteKit(b, o = {}) {
  const w = o.w || 0.86, d = 0.6, col = o.colour || 0xd9d2c0;
  b.box('matte', [0, 0.05, -0.02], [w - 0.04, 0.1, d - 0.08], PAL.plinth, { ao: 0.7 }); b.box('matte', [0, 0.48, 0], [w, 0.78, d], col, { ao: 0.78 });
  for (const x of [-1, 1]) { b.box('matte', [x * w / 4, 0.48, d / 2 + 0.006], [w / 2 - 0.04, 0.68, 0.012], PAL.trim, { ao: 0.85 }); b.box('satin', [x * 0.05, 0.62, d / 2 + 0.02], [0.02, 0.12, 0.02], PAL.steel, { ao: 1 }); }
  b.box('satin', [0, 0.89, 0], [w + 0.03, 0.04, d + 0.03], 0xb9ae9a, { ao: 1 });
  if (o.sink !== false) { b.box('satin', [-0.08, 0.912, 0.02], [0.4, 0.008, 0.34], PAL.steel, { ao: 1, lift: 0.8 }); b.cyl('satin', [-0.08, 1.0, -0.2], 0.014, 0.2, PAL.steel, { seg: 6 }); b.box('satin', [-0.08, 1.1, -0.13], [0.022, 0.022, 0.16], PAL.steel, { ao: 1 }); }
  b.blob([0, 0.006, 0.08], [w + 0.6, d + 0.7], 0.52);
}
/** A two-burner gas hob lying on a worktop (origin = the worktop under it). 0.6 × 0.44. */
export function hobKit(b) {
  b.box('satin', [0, 0.03, 0], [0.6, 0.06, 0.42], RPAL.hob, { ao: 1 });
  for (const x of [-0.15, 0.15]) { b.cyl('satin', [x, 0.075, -0.03], 0.085, 0.02, PAL.metalDark, { seg: 12 }); b.cyl('satin', [x, 0.09, -0.03], 0.04, 0.012, PAL.steel, { seg: 10 }); b.cyl('satin', [x, 0.05, 0.215], 0.022, 0.03, PAL.steel, { seg: 8, rotX: Math.PI / 2 }); }
}
/** A front-loading washing machine: 0.58 wide, 0.85 high. The door faces +Z. */
export function washerKit(b) {
  b.box('satin', [0, 0.43, 0], [0.57, 0.84, 0.6], RPAL.appliance, { ao: 0.82 }); b.box('matte', [0, 0.78, 0.303], [0.53, 0.1, 0.008], 0xd3d2cc, { ao: 1 });
  b.cyl('satin', [0, 0.4, 0.3], 0.19, 0.03, PAL.steel, { seg: 18, rotX: Math.PI / 2 }); b.cyl('satin', [0, 0.4, 0.312], 0.14, 0.02, RPAL.applianceDark, { seg: 18, rotX: Math.PI / 2 });
  b.cyl('satin', [0.18, 0.78, 0.31], 0.03, 0.02, PAL.steel, { seg: 10, rotX: Math.PI / 2 });
  b.blob([0, 0.006, 0.06], [1.0, 1.0], 0.5);
}
/** A standing lamp with a drum shade: 1.6 high. The shade is in the 'glow' batch (it reads as lit). */
export function floorLampKit(b) {
  b.cyl('matte', [0, 0.015, 0], 0.15, 0.03, PAL.metalDark, { seg: 14 }); b.cyl('matte', [0, 0.72, 0], 0.014, 1.4, PAL.metalDark, { seg: 6, ao: 0.85 });
  b.cyl('glow', [0, 1.45, 0], 0.2, 0.3, RPAL.shade, { seg: 16, ao: 1 }); b.blob([0, 0.006, 0], [0.6, 0.6], 0.4);
}
/** A hard-shell suitcase standing upright: 0.32 × 0.7. */
export function suitcaseKit(b, o = {}) {
  b.box('matte', [0, 0.33, 0], [0.32, 0.56, 0.24], o.colour || 0x6f9a9c, { ao: 0.8 }); b.box('satin', [0, 0.66, 0], [0.16, 0.1, 0.02], PAL.metalDark, { ao: 1 });
  for (const x of [-1, 1]) b.cyl('matte', [x * 0.11, 0.025, 0], 0.025, 0.04, PAL.black, { seg: 8, rotZ: Math.PI / 2 });
  b.blob([0, 0.006, 0], [0.6, 0.5], 0.42);
}
/** A stack of two or three cardboard boxes (0.58 × 0.42 footprint, up to 0.9 high). */
export function boxStackKit(b, o = {}) {
  const n = o.n || 3; let y = 0; const sizes = [[0.56, 0.34, 0.42], [0.5, 0.3, 0.38], [0.42, 0.26, 0.34]];
  for (let i = 0; i < n; i++) { const s = sizes[i]; crate(b, [(i % 2 ? 0.02 : -0.01), y, 0], s, { rotY: (i - 1) * 0.12 }); y += s[1]; }
  b.blob([0, 0.006, 0], [0.95, 0.8], 0.48);
}
/** A small heap of clothes on the floor (or on a chair): a few squashed balls. */
export function clothesKit(b, o = {}) {
  const cols = o.colours || [RPAL.denim, RPAL.cloth, RPAL.clothWarm];
  b.ball('matte', [0, 0.06, 0], 0.2, cols[0], { squash: 0.42 }); b.ball('matte', [0.14, 0.07, 0.06], 0.15, cols[1], { squash: 0.5 }); b.ball('matte', [-0.1, 0.1, -0.05], 0.13, cols[2], { squash: 0.5 });
}
/** A short pile of books lying flat. */
export function bookPileKit(b, o = {}) {
  const cols = [RPAL.book2, RPAL.book1, RPAL.book3, RPAL.book4]; let y = 0;
  for (let i = 0; i < (o.n || 4); i++) { b.box('matte', [(i % 2) * 0.012, y + 0.02, 0], [0.2 - i * 0.008, 0.04, 0.27 - i * 0.01], cols[i % 4], { ao: 1, rotY: (i - 1.5) * 0.14 }); y += 0.04; }
}
/** A wall-mounted air conditioner (well-off dressing): a white slab with a louvre. Back against the wall at z = 0. */
export function acKit(b) { b.box('satin', [0, 0, 0.1], [0.9, 0.26, 0.2], PAL.white, { ao: 0.92 }); b.box('matte', [0, -0.09, 0.195], [0.8, 0.03, 0.02], 0xc9c8c2, { ao: 1 }); }
/** A curtain on a rail: two gathered panels beside a window of width w (rail at height y, panels of height h). Against a wall at z = 0. */
export function curtainKit(b, o = {}) {
  const w = o.w || 1.2, h = o.h || 1.5, y = o.y || 2.25, col = o.colour || RPAL.curtain;
  b.cyl('matte', [0, y, 0.07], 0.012, w + 0.5, PAL.metalDark, { seg: 6, rotZ: Math.PI / 2, ao: 1 });
  for (const x of [-1, 1]) for (let k = 0; k < 3; k++) b.box('matte', [x * (w / 2 + 0.06 + k * 0.07), y - h / 2 - 0.02, 0.06 + (k % 2) * 0.015], [0.075, h, 0.03], col, { ao: 0.86, lift: k % 2 ? 0.94 : 1 });
}
/** An inside door in its frame, hinged on the −X side: a plain leaf with two sunk panels and a lever. open: 0 closed … 1 swung
 *  100° away from the room (towards −Z). `chain`: a front door's safety chain and a second lock. */
export function roomDoor(b, o = {}) {
  const w = o.w || 0.9, h = o.h || 2.05, col = o.colour || 0xd9cbb2, t = 0.045, a = (o.open || 0) * 100 * Math.PI / 180, fr = o.frame || PAL.trim;
  for (const x of [-1, 1]) b.box('matte', [x * (w / 2 + 0.04), h / 2, 0], [0.08, h, 0.24], fr, { ao: 0.9 });
  b.box('matte', [0, h + 0.04, 0], [w + 0.16, 0.08, 0.24], fr, { ao: 1 });
  b.at(-w / 2, 0, 0, a, () => {
    b.box('matte', [w / 2, h / 2, 0], [w - 0.02, h - 0.02, t], col, { ao: 0.84 });
    for (const [y, ph] of [[h * 0.72, h * 0.4], [h * 0.26, h * 0.34]]) for (const z of [-1, 1]) b.box('matte', [w / 2, y, z * (t / 2 + 0.002)], [w * 0.66, ph, 0.006], col, { ao: 1, lift: 0.9 });
    for (const z of [-1, 1]) { b.box('satin', [w - 0.1, 1.0, z * 0.045], [0.13, 0.025, 0.03], PAL.steel, { ao: 1 }); b.box('satin', [w - 0.07, 1.0, z * 0.03], [0.03, 0.12, 0.012], PAL.steel, { ao: 1 }); }
    if (o.chain) { b.box('satin', [w - 0.08, 1.32, 0.03], [0.05, 0.09, 0.012], PAL.steel, { ao: 1 }); b.box('satin', [w - 0.2, 1.45, 0.03], [0.22, 0.014, 0.01], PAL.steel, { ao: 1, rotZ: 0.25 }); }
  });
}
