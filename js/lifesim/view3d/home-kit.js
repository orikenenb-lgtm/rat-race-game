// מסלול חיים · view3d — furniture of the home the player owns (env-home-new.js): a modern sofa, a four-seat dining set, a kitchen island,
// the apartment's front door. The same rules as room-kit.js: boxes, cylinders and balls of the component kit; each piece is what the LOW tier
// shows, what stands until the generated prop arrives (assets/lifesim/rooms/*.glb) and what stays if it never does — so each is modelled to the
// size of its prop (sofa 2.1 × 0.87, set 1.68 × 1.7, island 1.8 × 1.14, door 1.24 × 0.72). Base centre at the origin, FRONT towards +Z.
import { PAL } from './kit.js';

export const HPAL = Object.freeze({ sofa: 0x8a8f8c, sofaDark: 0x6f746f, cushion: 0xd4b48a, cushion2: 0x5f7f86, top: 0xdad5c8, island: 0xe4dfd3, islandBase: 0x6f7b73, doorWood: 0xb98a5a, doorFrame: 0x4a4e57, step: 0x8f8c86, stool: 0x3f464a, chair: 0xb48f6c, tableTop: 0xc7a37c, mat: 0xb5aea0 });

/** A modern three-seat sofa: low back, two arms, three cushions, a throw cushion at each end. 2.1 wide, 0.87 deep, seat at 0.42. */
export function sofaModernKit(b, o = {}) {
  const col = o.colour || HPAL.sofa;
  b.box('matte', [0, 0.2, 0.02], [2.1, 0.3, 0.85], col, { ao: 0.78 });
  b.box('matte', [0, 0.52, -0.33], [2.1, 0.44, 0.2], col, { ao: 0.85 });
  for (const x of [-1, 1]) b.box('matte', [x * 0.97, 0.38, 0.02], [0.16, 0.52, 0.85], HPAL.sofaDark, { ao: 0.85 });
  for (const x of [-0.6, 0, 0.6]) b.box('matte', [x, 0.42, 0.1], [0.56, 0.12, 0.62], col, { ao: 1, lift: 1.05 });
  b.box('matte', [-0.78, 0.6, -0.1], [0.36, 0.34, 0.12], HPAL.cushion, { ao: 1, rotX: -0.25 }); b.box('matte', [0.78, 0.6, -0.1], [0.36, 0.34, 0.12], HPAL.cushion2, { ao: 1, rotX: -0.25 });
  for (const x of [-0.95, 0.95]) b.box('satin', [x, 0.03, 0.3], [0.05, 0.06, 0.05], PAL.woodDark, { ao: 0.7 });
  b.blob([0, 0.006, 0.05], [2.7, 1.4], 0.5);
}
/** A dining table for four with four chairs (two on each long side). 1.68 × 1.7 including the chairs; the long side runs along X. */
export function diningSetFourKit(b, o = {}) {
  b.box('matte', [0, 0.73, 0], [1.4, 0.05, 0.84], HPAL.tableTop, { ao: 1 });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box('matte', [x * 0.62, 0.36, z * 0.34], [0.06, 0.72, 0.06], PAL.woodDark, { ao: 0.7 });
  for (const [x, z] of [[-0.4, -1], [0.4, -1], [-0.4, 1], [0.4, 1]]) {
    const c = HPAL.chair; b.box('matte', [x, 0.44, z * 0.66], [0.42, 0.04, 0.42], c, { ao: 1 }); b.box('matte', [x, 0.7, z * 0.87], [0.42, 0.4, 0.04], c, { ao: 1 });
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box('matte', [x + dx * 0.18, 0.21, z * 0.66 + dz * 0.18], [0.04, 0.42, 0.04], PAL.woodDark, { ao: 0.7 });
  }
  b.blob([0, 0.006, 0], [2.2, 2.2], 0.45);
}
/** A kitchen island: a cabinet block with a worktop and an overhang on the +Z side, two stools. 1.8 wide, 1.14 deep, worktop at 0.92. */
export function kitchenIslandKit(b, o = {}) {
  b.box('matte', [0, 0.05, -0.1], [1.7, 0.1, 0.7], PAL.plinth, { ao: 0.7 }); b.box('matte', [0, 0.5, -0.1], [1.72, 0.8, 0.74], HPAL.islandBase, { ao: 0.8 });
  for (const x of [-0.42, 0.42]) b.box('matte', [x, 0.5, 0.275], [0.8, 0.68, 0.012], HPAL.island, { ao: 0.9 });
  b.box('satin', [0, 0.92, 0.04], [1.8, 0.05, 1.0], HPAL.top, { ao: 1 });
  for (const x of [-0.45, 0.45]) { b.cyl('satin', [x, 0.3, 0.8], 0.02, 0.6, PAL.steel, { seg: 6 }); b.cyl('matte', [x, 0.62, 0.8], 0.17, 0.05, HPAL.stool, { seg: 12 }); }
  b.blob([0, 0.006, 0.2], [2.4, 1.9], 0.5);
}
/** The apartment's front door in its frame, on a step: 1.24 wide, 0.72 deep, 2.15 high; the door leaf faces +Z. */
export function apartmentDoorKit(b, o = {}) {
  b.box('matte', [0, 0.05, 0.06], [1.24, 0.1, 0.6], HPAL.step, { ao: 0.8 });
  for (const x of [-1, 1]) b.box('matte', [x * 0.57, 1.12, -0.2], [0.1, 2.1, 0.3], HPAL.doorFrame, { ao: 0.8 });
  b.box('matte', [0, 2.1, -0.2], [1.24, 0.1, 0.3], HPAL.doorFrame, { ao: 0.8 });
  b.box('matte', [0, 1.08, -0.2], [1.0, 1.96, 0.05], HPAL.doorWood, { ao: 0.9 }); b.box('satin', [0.34, 1.0, -0.16], [0.14, 0.03, 0.03], PAL.steel, { ao: 1 }); b.cyl('satin', [0, 1.55, -0.16], 0.05, 0.02, PAL.steel, { seg: 10, rotX: Math.PI / 2 });
  b.box('matte', [0, 0.11, 0.12], [0.8, 0.012, 0.5], HPAL.mat, { ao: 1 });
}

/** [ch9] A bunk bed for the child's corner: two frames on four posts, two mattresses, a blanket, a ladder. 2.0 wide (X), 1.35 deep, 1.6 high (the prop is 2.0 × 1.35 × 1.8). */
export function bunkBedKit(b, o = {}) {
  const wood = o.colour || 0xb88f5c, cloth = 0xe8e2d4, blanket = 0x5f7f86;
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box('matte', [x * 0.95, 0.8, z * 0.62], [0.08, 1.6, 0.08], wood, { ao: 0.8 });
  for (const y of [0.32, 1.05]) {
    b.box('matte', [0, y, 0], [1.96, 0.06, 1.28], wood, { ao: 0.9 }); b.box('matte', [0, y + 0.1, 0], [1.88, 0.14, 1.2], cloth, { ao: 1 });
    b.box('matte', [0.3, y + 0.19, 0], [1.2, 0.04, 1.14], blanket, { ao: 1 }); b.box('matte', [-0.78, y + 0.2, 0], [0.34, 0.08, 0.5], 0xf3efe4, { ao: 1 });
  }
  b.box('matte', [0, 1.35, 0.62], [1.96, 0.3, 0.04], wood, { ao: 0.9 });
  for (const y of [0.4, 0.7, 0.95]) b.box('matte', [0.5, y, 0.7], [0.4, 0.04, 0.05], wood, { ao: 0.8 });
  b.blob([0, 0.006, 0], [2.5, 1.9], 0.45);
}
/** [ch9] Three toy blocks and a ball on the floor (the child's things in the living space). */
export function toyBlocksKit(b) {
  b.box('matte', [0, 0.05, 0], [0.1, 0.1, 0.1], 0xd9604a, { ao: 1, rotY: 0.3 }); b.box('matte', [0.13, 0.05, 0.05], [0.1, 0.1, 0.1], 0xe0b84a, { ao: 1, rotY: -0.2 });
  b.box('matte', [0.06, 0.15, 0.02], [0.1, 0.1, 0.1], 0x4f8fa6, { ao: 1, rotY: 0.1 }); b.ball('matte', [-0.2, 0.06, 0.12], 0.06, 0x6fae6a, {});
}
