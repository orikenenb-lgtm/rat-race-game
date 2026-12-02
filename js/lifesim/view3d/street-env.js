// מסלול חיים · view3d — the pieces of an OUTDOOR place that plays on the room stage (stage-room.js + room-env.js): the Lisbon
// street of chapter 3 (env-lisbon.js). Two things live here:
//   lisbonShell(ctx)  what room-env.js calls instead of building four walls (DEF.SHELL): the patterned pavement (drawn on a
//                     canvas — calçada waves), the tram rails, the bodies of the houses behind their fronts, the side street
//                     with the far wall that closes it, a soft band of evening haze on the horizon
//   …Kit(b, o)        the kit stand-in of every generated prop of the street (assets/lifesim/lisbon/*.glb): what the LOW tier
//                     shows and what stays when a file does not arrive — modelled to the size and tone of the prop
// Axes as everywhere: X east, Y up, Z south (towards the camera). A piece: base centre at the origin, FRONT towards +Z.
import * as THREE from 'three';
import { PAL } from './kit.js';

export const LPAL = Object.freeze({
  stoneLight: 0xe4d9c2, stoneDark: 0x6a6763, setts: 0x9a9388, rail: 0x8f979d, plaster: 0xe9d3a8, plasterRose: 0xe3bfa8, tile: 0x8fa7b8, tileDeep: 0x6f8ca3, trim: 0xf1e6cf, plinth: 0xb7ab97,
  shutter: 0x2f4f44, doorGreen: 0x2a4a40, iron: 0x2a2c2e, roof: 0xb0694a, kiosk: 0x2f4f44, kioskCream: 0xe9dfc2, slate: 0x4a5258, shelter: 0x2c4a44, shelterGlass: 0xc9dcd8, benchOrange: 0xc0926a,
  lampGlow: 0xffe3a0, tileTop: 0x9fb4c8, parasol: 0xd4a384, parasolDark: 0xbd8d70, stone: 0xa9a59c, grass: 0x6f9a55, pot: 0xb07a5c, lemon: 0xe8c84a, leaf: 0x4f7f45, leafDark: 0x3a6238,
  linen: 0xf1ede4, red: 0xb5483a, navy: 0x2f3f56, tram: 0xd6b25e, tramCream: 0xf1e6cf, tramDark: 0x3a3f44, flower: 0xd9627a, haze: 0xf6c890,
});
const PI = Math.PI;

/** The calçada: cream stone with dark waves, one tile of 2 × 2 m repeated. Muted on purpose (a strong black-and-white would shout). */
function pavementTexture() {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
  g.fillStyle = '#e2d7c0'; g.fillRect(0, 0, n, n);
  g.strokeStyle = 'rgba(120,112,100,0.16)'; g.lineWidth = 1; for (let i = 0; i <= n; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, n); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(n, i); g.stroke(); }   // the small setts
  g.strokeStyle = '#7d776e'; g.lineWidth = 15; g.lineCap = 'round';
  for (const y0 of [32, 96, 160, 224]) { g.beginPath(); for (let x = -8; x <= n + 8; x += 4) { const y = y0 + Math.sin(x / n * PI * 4) * 13; if (x === -8) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
/**
 * The ground and the surroundings of the Lisbon street. ctx = { b, root, own, DEF } (room-env.js). DEF.STREET says where things
 * are: { ground: [x0, z0, x1, z1], rails: [xa, xb], gap: [x0, x1], houses: [[x, bodyColour], …], front: z of the house fronts, far: z of the wall that closes the side street }.
 */
export function lisbonShell({ b, root, own, DEF }) {
  const S = DEF.STREET, [gx0, gz0, gx1, gz1] = S.ground, w = gx1 - gx0, d = gz1 - gz0;
  const tex = pavementTexture(); tex.repeat.set(w / 2, d / 2);
  const pave = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0 })); pave.rotation.x = -PI / 2; pave.position.set((gx0 + gx1) / 2, 0, (gz0 + gz1) / 2); pave.receiveShadow = true; pave.name = 'pavement'; root.add(pave); own.push(pave);
  // the side street between the houses: plain setts, and the rails that come down it and cross the square
  const [sx0, sx1] = S.gap, mid = (sx0 + sx1) / 2, len = S.front - S.far;
  b.floor('matte', [mid, 0.003, S.front - len / 2], [sx1 - sx0, len], LPAL.setts);
  const rl = gz1 - S.far; b.floor('matte', [(S.rails[0] + S.rails[1]) / 2, 0.005, S.far + rl / 2], [S.rails[1] - S.rails[0] + 0.5, rl], LPAL.setts, { lift: 0.94 });
  for (const x of S.rails) { b.box('satin', [x, 0.012, S.far + rl / 2], [0.07, 0.024, rl], LPAL.rail, { ao: 1 }); b.box('matte', [x + 0.06, 0.008, S.far + rl / 2], [0.04, 0.016, rl], LPAL.stoneDark, { ao: 1 }); }
  // the houses are fronts (0.9 m deep): their bodies behind them, a roof on each, and the wall that closes the side street
  for (const [x, col] of S.houses) { b.box('matte', [x, 3.0, S.front - 0.5 - 4.5], [3.96, 6.0, 9.0], col, { ao: 0.82 }); b.box('matte', [x, 6.2, S.front - 0.5 - 4.5], [4.1, 0.3, 9.2], LPAL.roof, { ao: 1 }); }
  // the two walls of the side street: shuttered windows and a stone band, so they are houses and not slabs
  for (const [x, sgn] of [[sx0, 1], [sx1, -1]]) for (let i = 0; i < 4; i++) { const zz = S.front - 1.6 - i * 2.2; b.box('matte', [x + sgn * 0.012, 2.46, zz], [0.03, 0.14, 2.3], LPAL.trim, { ao: 1 }); for (const y of [0.9, 3.0]) { b.box('matte', [x + sgn * 0.02, y + 0.75, zz], [0.04, 1.5, 0.9], LPAL.trim, { ao: 1 }); b.box('matte', [x + sgn * 0.045, y + 0.75, zz], [0.03, 1.3, 0.7], LPAL.shutter, { ao: 0.9 }); } }
  b.box('matte', [mid, 3.5, S.far - 0.2], [sx1 - sx0 + 8, 7, 0.4], LPAL.plasterRose, { ao: 0.8 });
  for (const [x, y] of [[-1.1, 1.3], [1.1, 1.3], [-1.1, 4.0], [1.1, 4.0]]) { b.box('matte', [mid + x, y + 0.8, S.far + 0.01], [0.9, 1.6, 0.04], LPAL.trim, { ao: 1 }); b.box('matte', [mid + x, y + 0.8, S.far + 0.03], [0.7, 1.4, 0.04], LPAL.shutter, { ao: 1 }); }
  // evening haze low on the horizon (flat, bright, unlit): the sky is the backdrop colour, this band warms where it meets the roofs
  b.box('glow', [0, 5.5, S.far - 14], [120, 11, 0.1], LPAL.haze, { ao: 1 });
}

/* ------------------------------------------------------------------ the fronts */
/** A Lisbon town house front: 4.0 wide, 6.2 high, three floors — an arched door and two shuttered windows below, three French
 *  windows with iron balconies on the first floor, three windows above, stone bands between. o: { colour, trim, plain } */
export function houseKit(b, o = {}) {
  const w = 4.0, h = 6.2, col = o.colour || LPAL.tile, tr = o.trim || LPAL.trim, z = 0.4;
  b.box('matte', [0, h / 2, 0], [w, h, 0.8], col, { ao: 0.86 }); b.box('matte', [0, 0.28, 0.02], [w + 0.04, 0.56, 0.84], LPAL.plinth, { ao: 0.8 });
  for (const y of [2.42, 4.4]) b.box('matte', [0, y, z + 0.02], [w + 0.06, 0.14, 0.1], tr, { ao: 1 });
  b.box('matte', [0, h - 0.12, z + 0.05], [w + 0.14, 0.26, 0.18], tr, { ao: 1 }); for (const x of [-1, 1]) b.box('matte', [x * (w / 2 - 0.09), h / 2, z + 0.01], [0.18, h, 0.05], tr, { ao: 0.9 });
  // ground floor: the door in a stone arch, a window on each side
  b.box('matte', [0, 1.25, z + 0.02], [1.3, 2.5, 0.08], tr, { ao: 0.95 }); b.cyl('matte', [0, 2.5 - 0.65 + 0.6, z + 0.02], 0.65, 0.08, tr, { seg: 16, rotX: PI / 2, ao: 1 });
  b.box('matte', [0, 1.1, z + 0.05], [1.0, 2.2, 0.06], LPAL.doorGreen, { ao: 0.86 }); b.cyl('matte', [0, 2.2, z + 0.05], 0.5, 0.06, LPAL.doorGreen, { seg: 16, rotX: PI / 2, ao: 1 }); b.box('satin', [0.3, 1.05, z + 0.09], [0.04, 0.14, 0.03], 0xc9a44c, { ao: 1 });
  const win = (x, y, ww, hh, shut) => { b.box('matte', [x, y + hh / 2, z + 0.02], [ww + 0.22, hh + 0.22, 0.07], tr, { ao: 1 }); b.box('satin', [x, y + hh / 2, z + 0.05], [ww, hh, 0.04], 0x54656e, { ao: 0.9 }); b.box('matte', [x, y + hh / 2, z + 0.075], [0.04, hh, 0.02], tr, { ao: 1 }); if (shut) for (const s of [-1, 1]) b.box('matte', [x + s * (ww / 2 + 0.19), y + hh / 2, z + 0.06], [0.34, hh, 0.04], LPAL.shutter, { ao: 0.9 }); };
  for (const x of [-1.35, 1.35]) win(x, 0.95, 0.62, 1.2, false);
  // first floor: French windows, each with its balcony (a slab and an iron rail)
  for (const x of [-1.25, 0, 1.25]) {
    win(x, 2.6, 0.7, 1.6, false); b.box('matte', [x, 2.56, z + 0.24], [1.0, 0.08, 0.44], tr, { ao: 1 });
    b.box('matte', [x, 3.42, z + 0.44], [1.0, 0.04, 0.03], LPAL.iron, { ao: 1 }); for (let i = 0; i < 7; i++) b.box('matte', [x - 0.48 + i * 0.16, 3.0, z + 0.44], [0.022, 0.84, 0.022], LPAL.iron, { ao: 1 });
    for (const s of [-1, 1]) b.box('matte', [x + s * 0.49, 3.0, z + 0.24], [0.022, 0.84, 0.42], LPAL.iron, { ao: 1 });
  }
  for (const x of [-1.25, 0, 1.25]) win(x, 4.62, 0.66, 1.1, !o.plain);
  b.blob([0, 0.006, 0.5], [w + 0.6, 1.4], 0.4);
}
/** A street kiosk: eight-sided, cream below, dark green above with a serving hatch, a slate roof with a finial. `s` scales it (2.5 × 3.1 as produced). */
export function kioskKit(b, o = {}) {
  const s = o.s || 1;
  b.cyl('matte', [0, 0.5 * s, 0], 1.0 * s, 1.0 * s, LPAL.kioskCream, { seg: 8, ao: 0.8 }); b.cyl('matte', [0, 1.02 * s, 0], 1.08 * s, 0.07 * s, LPAL.kiosk, { seg: 8, ao: 1 });
  b.cyl('matte', [0, 1.6 * s, 0], 0.98 * s, 1.1 * s, LPAL.kiosk, { seg: 8, ao: 0.9 }); b.box('glow', [0, 1.55 * s, 0.9 * s], [0.74 * s, 0.7 * s, 0.03], 0xe9d9b0, { ao: 1, lift: 0.82 });
  b.box('matte', [0, 1.16 * s, 0.98 * s], [0.9 * s, 0.05 * s, 0.26 * s], LPAL.kioskCream, { ao: 1 }); for (const sx of [-1, 1]) b.box('matte', [sx * 0.42 * s, 1.55 * s, 0.92 * s], [0.06 * s, 0.76 * s, 0.05], LPAL.kioskCream, { ao: 1 });
  b.cone('matte', [0, 2.62 * s, 0], 1.3 * s, 0.9 * s, LPAL.slate, { seg: 8, ao: 0.9 }); b.cyl('matte', [0, 2.19 * s, 0], 1.3 * s, 0.07 * s, LPAL.kiosk, { seg: 8, ao: 1 }); b.ball('matte', [0, 3.08 * s, 0], 0.07 * s, LPAL.slate, { seg: 8, rows: 6 });
  b.blob([0, 0.006, 0.1], [3.0 * s, 2.8 * s], 0.55);
}
/** A tram stop shelter: a slab, three posts, a glazed back, a rounded dark-green roof and a slatted bench. 3.57 × 2.5 × 1.93; `s` scales it. The open side is +Z. */
export function shelterKit(b, o = {}) {
  const s = o.s || 1;
  b.box('matte', [0, 0.03, 0], [3.5 * s, 0.06, 1.9 * s], 0x7d7b78, { ao: 1 });
  for (const x of [-1.5, 0, 1.5]) b.box('satin', [x * s, 1.2 * s, -0.78 * s], [0.08, 2.3 * s, 0.08], LPAL.shelter, { ao: 0.85 });
  b.box('satin', [0, 1.3 * s, -0.8 * s], [2.9 * s, 1.5 * s, 0.03], LPAL.shelterGlass, { ao: 0.95 });
  b.box('satin', [0, 2.38 * s, -0.1 * s], [3.57 * s, 0.1 * s, 1.5 * s], LPAL.shelter, { ao: 1 }); b.box('satin', [0, 2.3 * s, 0.68 * s], [3.57 * s, 0.14 * s, 0.14 * s], LPAL.shelter, { ao: 1 });
  for (const z of [-0.5, -0.36, -0.22]) b.box('matte', [0, 0.47 * s, z * s], [1.6 * s, 0.035, 0.1 * s], LPAL.benchOrange, { ao: 1 }); b.box('matte', [0, 0.72 * s, -0.6 * s], [1.6 * s, 0.14 * s, 0.035], LPAL.benchOrange, { ao: 1 });
  for (const x of [-0.7, 0.7]) b.box('satin', [x * s, 0.25 * s, -0.4 * s], [0.05, 0.44 * s, 0.4 * s], LPAL.shelter, { ao: 0.9 });
  b.blob([0, 0.006, 0], [4.0 * s, 2.3 * s], 0.42);
}
/** A Lisbon street lamp: a fluted dark post on a wide foot, a four-sided lantern that glows. 3.4 high. */
export function lisbonLampKit(b) {
  b.cyl('matte', [0, 0.2, 0], 0.16, 0.4, LPAL.iron, { seg: 10, rTop: 0.09, ao: 0.85 }); b.cyl('matte', [0, 1.55, 0], 0.05, 2.5, LPAL.iron, { seg: 8, ao: 0.9 }); b.cyl('matte', [0, 2.82, 0], 0.11, 0.06, LPAL.iron, { seg: 8 });
  b.cyl('glow', [0, 3.02, 0], 0.11, 0.34, LPAL.lampGlow, { seg: 4, rTop: 0.17, ao: 1 }); b.cone('matte', [0, 3.27, 0], 0.22, 0.16, LPAL.iron, { seg: 4 }); b.ball('matte', [0, 3.37, 0], 0.035, LPAL.iron, { seg: 6, rows: 5 });
  b.blob([0, 0.006, 0], [0.8, 0.8], 0.45);
}
/** A café table with a tiled top on an iron foot: 0.89 across, 0.72 high. */
export function tiledTableKit(b) {
  b.cyl('satin', [0, 0.7, 0], 0.445, 0.04, LPAL.iron, { seg: 20, ao: 1 }); b.cyl('satin', [0, 0.723, 0], 0.4, 0.006, LPAL.tileTop, { seg: 20, ao: 1 }); b.cyl('satin', [0, 0.727, 0], 0.2, 0.004, 0xe9eef0, { seg: 16, ao: 1 });
  b.cyl('matte', [0, 0.36, 0], 0.035, 0.66, LPAL.iron, { seg: 8, ao: 0.9 }); for (let i = 0; i < 3; i++) b.box('matte', [Math.sin(i * 2.094) * 0.17, 0.03, Math.cos(i * 2.094) * 0.17], [0.05, 0.05, 0.36], LPAL.iron, { ao: 1, rotY: i * 2.094 });
  b.blob([0, 0.006, 0], [1.3, 1.3], 0.42);
}
/** A café parasol: a heavy foot, a wooden pole, a wide canvas canopy with a scalloped rim. 2.2 across, 2.5 high. */
export function parasolKit(b, o = {}) {
  b.cyl('matte', [0, 0.06, 0], 0.26, 0.12, 0x4a4c4e, { seg: 12 }); b.cyl('matte', [0, 1.25, 0], 0.025, 2.4, PAL.woodLight, { seg: 6, ao: 0.9 });
  if (!o.bare) { b.cone('matte', [0, 2.28, 0], o.r || 1.09, 0.44, o.colour || LPAL.parasol, { seg: 12, ao: 0.92 }); b.cyl('matte', [0, 2.03, 0], o.r || 1.09, 0.08, LPAL.parasolDark, { seg: 12, ao: 1 }); }   // bare: the pole and the foot only — the canopy is parasolTop()
  b.blob([0, 0.006, 0], [2.0, 2.0], 0.3);
}
/** A round stone planter with grass and a clipped bush: 1.4 across, 0.67 high. */
export function planterKit(b) {
  b.cyl('matte', [0, 0.2, 0], 0.7, 0.4, LPAL.stone, { seg: 14, rTop: 0.66, ao: 0.8 }); b.cyl('matte', [0, 0.405, 0], 0.56, 0.02, LPAL.grass, { seg: 14, ao: 1 });
  b.ball('matte', [0, 0.55, 0], 0.2, LPAL.leafDark, { squash: 0.9 }); for (let i = 0; i < 5; i++) b.ball('matte', [Math.sin(i * 1.3) * 0.36, 0.43, Math.cos(i * 1.3) * 0.36], 0.035, i % 2 ? 0xf1ede4 : LPAL.flower, { seg: 6, rows: 4 });
  b.blob([0, 0.006, 0], [1.9, 1.9], 0.5);
}
/** A lemon tree in a terracotta pot: 1.6 high, lemons in the crown and two fallen by the pot. */
export function lemonTreeKit(b) {
  b.cyl('matte', [0, 0.2, 0], 0.22, 0.4, LPAL.pot, { seg: 12, rTop: 0.28, ao: 0.8 }); b.cyl('matte', [0, 0.41, 0], 0.25, 0.02, PAL.soil, { seg: 12 }); b.cyl('matte', [0, 0.72, 0], 0.03, 0.62, PAL.trunk, { seg: 6 });
  for (const [x, y, z, r] of [[0, 1.2, 0, 0.36], [0.28, 1.05, 0.05, 0.26], [-0.28, 1.1, -0.04, 0.27], [0.05, 1.42, 0.02, 0.22]]) b.ball('matte', [x, y, z], r, x > 0 ? LPAL.leaf : LPAL.leafDark, { squash: 0.86 });
  for (const [x, y, z] of [[0.2, 1.22, 0.3], [-0.24, 1.0, 0.24], [0.42, 0.98, 0.14], [-0.05, 1.42, 0.22], [-0.4, 1.2, 0.1], [0.12, 0.92, 0.3], [0.36, 0.05, 0.2], [0.44, 0.05, 0.02]]) b.ball('matte', [x, y, z], 0.055, LPAL.lemon, { seg: 7, rows: 5, squash: 1.15 });
  b.blob([0, 0.006, 0], [1.2, 1.0], 0.45);
}
/** A laundry line: a cord between two walls with a shirt, a T-shirt, trousers and socks on it. w wide, the cord at 1.3 above the item's base. */
export function laundryKit(b, o = {}) {
  const w = o.w || 3.0, k = w / 3.0;
  b.box('matte', [0, 1.3, 0], [w, 0.014, 0.014], 0xd9c9a8, { ao: 1 }); for (const x of [-1, 1]) b.box('matte', [x * (w / 2 - 0.03), 1.3, 0], [0.06, 0.2, 0.05], PAL.woodLight, { ao: 1 });
  b.box('matte', [-0.75 * k, 0.98, 0], [0.5, 0.6, 0.03], LPAL.linen, { ao: 0.95 }); b.box('matte', [-0.05 * k, 1.03, 0], [0.42, 0.5, 0.03], LPAL.red, { ao: 0.95 }); b.box('matte', [0.02 * k, 0.5, 0], [0.4, 0.62, 0.03], LPAL.navy, { ao: 0.95 });
  for (const x of [0.55, 0.72]) b.box('matte', [x * k, 1.12, 0], [0.1, 0.32, 0.025], LPAL.red, { ao: 1 });
}
/** An iron balcony rail with flower pots hanging on it: 1.6 wide, 1.34 high. */
export function railingKit(b) {
  for (const y of [0.06, 1.0]) b.box('matte', [0, y, 0], [1.6, 0.05, 0.05], LPAL.iron, { ao: 1 }); for (let i = 0; i < 9; i++) b.box('matte', [-0.76 + i * 0.19, 0.53, 0], [0.025, 0.94, 0.025], LPAL.iron, { ao: 1 });
  for (const x of [-0.5, 0, 0.5]) { b.cyl('matte', [x, 0.42, 0.14], 0.09, 0.16, LPAL.pot, { seg: 8, rTop: 0.11 }); b.ball('matte', [x, 0.58, 0.14], 0.13, LPAL.flower, { squash: 0.7, seg: 8, rows: 5 }); b.ball('matte', [x + 0.06, 0.52, 0.16], 0.09, LPAL.leaf, { squash: 0.7, seg: 6, rows: 4 }); }
}
/** The yellow tram, far away: a yellow skirt, a cream window band, dark windows, a grey roof with its pole. 8.4 long (X), 2.9 wide, 3.3 high. */
export function tramKit(b) {
  b.box('matte', [0, 0.35, 0], [7.6, 0.4, 2.2], LPAL.tramDark, { ao: 0.8 }); b.box('satin', [0, 1.2, 0], [8.3, 1.3, 2.7], LPAL.tram, { ao: 0.86 }); b.box('satin', [0, 2.35, 0], [8.3, 1.0, 2.7], LPAL.tramCream, { ao: 1 });
  for (let i = 0; i < 7; i++) for (const z of [-1, 1]) b.box('satin', [-3.3 + i * 1.1, 2.35, z * 1.36], [0.86, 0.72, 0.03], LPAL.tramDark, { ao: 1 });
  for (const x of [-1, 1]) { b.box('satin', [x * 4.16, 2.35, 0], [0.03, 0.72, 2.0], LPAL.tramDark, { ao: 1 }); b.cyl('glow', [x * 4.17, 1.0, 0], 0.14, 0.03, LPAL.lampGlow, { seg: 10, rotZ: PI / 2 }); }
  b.box('matte', [0, 2.98, 0], [8.4, 0.26, 2.5], 0x8a8f94, { ao: 1 }); b.box('matte', [0.6, 3.7, 0], [0.05, 1.3, 0.05], LPAL.tramDark, { ao: 1, rotZ: 0.5 });
  b.blob([0, 0.006, 0], [9.2, 3.6], 0.5);
}

/** [life-env3] The canopy of the terrace parasol, drawn here (the generated parasol's texture was blotchy): a shallow cone of eight
 *  gores in two tones with a scalloped valance, one small canvas texture. Its origin is the middle of the cone's height. */
export function parasolTop(o = {}) {
  const r = o.r || 1.12, h = o.h || 0.46, n = o.gores || 8, cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d'), cols = o.colours || ['#f1e3c6', '#c9623f'];
  for (let i = 0; i < n * 2; i++) { g.fillStyle = cols[i % 2]; g.fillRect(i * 256 / (n * 2), 0, 256 / (n * 2) + 1, 64); }
  const sh = g.createLinearGradient(0, 0, 0, 64); sh.addColorStop(0, 'rgba(255,255,255,0.10)'); sh.addColorStop(1, 'rgba(60,30,10,0.16)'); g.fillStyle = sh; g.fillRect(0, 0, 256, 64);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, metalness: 0, side: THREE.DoubleSide }), grp = new THREE.Group(); grp.name = 'parasol-top';
  const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, n * 2, 1, true), mat), skirt = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.985, 0.11, n * 2, 1, true), mat); skirt.position.y = -h / 2 - 0.05;
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.8 })); tip.position.y = h / 2 + 0.02;
  for (const m of [cone, skirt, tip]) { m.castShadow = true; m.receiveShadow = false; grp.add(m); }
  return grp;
}
/** [life-env3] The top of the kit's terrace table, drawn: blue-and-white tiles in a round, lying flat (one 128 px canvas). `d` = its diameter. */
export function tileTop(d = 0.86) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), n = 6, c = 128 / n;
  g.beginPath(); g.arc(64, 64, 63, 0, PI * 2); g.clip(); g.fillStyle = '#f2ecdc'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = i * c, y = j * c; g.strokeStyle = '#3f6f9c'; g.lineWidth = 1.6; g.strokeRect(x + 1.5, y + 1.5, c - 3, c - 3); g.fillStyle = (i + j) % 2 ? '#3f6f9c' : '#7fa3c4'; g.beginPath(); g.moveTo(x + c / 2, y + 4); g.lineTo(x + c - 4, y + c / 2); g.lineTo(x + c / 2, y + c - 4); g.lineTo(x + 4, y + c / 2); g.closePath(); g.fill(); g.fillStyle = '#f2ecdc'; g.beginPath(); g.arc(x + c / 2, y + c / 2, 2.6, 0, PI * 2); g.fill(); }
  g.strokeStyle = '#2f3a44'; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 61, 0, PI * 2); g.stroke();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.CircleGeometry(d / 2, 24), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0 })); m.rotation.order = 'YXZ'; m.rotation.x = -PI / 2; m.receiveShadow = true; m.name = 'tile-top'; return m;
}
