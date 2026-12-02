// מסלול חיים · view3d — the shared component kit of the life scenes (brief v2 §8: doors, windows, furniture, lighting, signs).
// Everything is built in code, in metres, from boxes / cylinders / cones — no downloaded asset, no texture file.
//
// How it stays cheap and still reads as a place (docs/life-sim/04-VISUAL-3D.md §12):
//   • ONE look: flat colours of one palette, matte PBR (roughness 0.6–0.9, no metal, no environment map) — the hero's look.
//   • Static parts are MERGED: a part is written into a batch (vertex colours carry its colour), and a whole environment
//     becomes a handful of meshes → a handful of draw calls, whatever the number of parts.
//   • "Baked-looking" light without baking: every part is darkened towards its foot through its vertex colours (a fake
//     ambient-occlusion gradient), and a soft dark blob lies under furniture (one instanced quad, one small texture).
//   • Repeated props (goods on shelves, moving boxes) are instanced.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** The palette (sRGB). Names say what a colour is for; a dressing swaps accents only. */
export const PAL = Object.freeze({
  wall: 0xe9dcc6, wallIn: 0xf1e7d6, wallDark: 0xcdbb9d, plinth: 0x9c8a72, trim: 0xfaf4e8, roof: 0x8b7f73,
  nbA: 0xd9b89a, nbB: 0xbfc9c2, nbTrim: 0xf3ead9, nbDoor: 0x5f6f76, nbGlass: 0x9db7c2,
  pave: 0xcfc6b8, paveLine: 0xb9af9f, curb: 0xa9a196, road: 0x5c5f66, roadLine: 0xe8e2d0,
  floor: 0xd8c6a6, floorB: 0xc9b592, wood: 0xb07d4f, woodDark: 0x7b5636, woodLight: 0xd4a877,
  metal: 0x6f7780, metalDark: 0x3d434a, steel: 0xb9c0c6, white: 0xf4f1ea, black: 0x24262b,
  glass: 0xbfe0ea, frame: 0x4a5560, door: 0x2f6f73, doorNew: 0xd96a2a,
  green: 0x5d8f4e, greenDark: 0x3f6b3a, soil: 0x6b4a34, trunk: 0x7a5a3c,
  red: 0xc8452f, orange: 0xe0742a, yellow: 0xf2c14a, blue: 0x3f6fa8, teal: 0x2f8f8a, pink: 0xe58fa6, purple: 0x7d5fa8,
  card: 0xc79a62, cardDark: 0xa57a45, tape: 0xe9dfc8, paper: 0xf7f3e8, ink: 0x2b2f38, lamp: 0xfff1cc, shutter: 0x8f979d,
});
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);

/** The three materials every environment shares (vertex colours carry the colour). Dispose with disposeKit(). */
export function createMaterials() {
  return {
    matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 }),
    satin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05 }),
    glass: new THREE.MeshStandardMaterial({ color: PAL.glass, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.32, depthWrite: false }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };
}

/**
 * A builder of merged static geometry.  b.box('matte', [cx, cy, cz], [sx, sy, sz], colour, {ao, rotY})
 * Positions are the CENTRE of the part, in the builder's current frame (b.at(x, y, z, rotY, () => { … }) nests frames).
 * `ao` (0–1, default 0.78) is how dark the foot of the part gets; 1 = no gradient.
 */
/** [life-env3] Every part of a batch is non-indexed with position, normal and colour: merging them is joining three arrays (this replaced
 *  three's BufferGeometryUtils — 32 KB that every scene downloaded for this one call). */
function mergeFlat(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count; const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) { const a = new Float32Array(n * 3); let o = 0; for (const g of list) { a.set(g.attributes[name].array, o); o += g.attributes[name].count * 3; } out.setAttribute(name, new THREE.BufferAttribute(a, 3)); }
  return out;
}
export function createBuilder() {
  const batches = new Map(), stack = [new THREE.Matrix4()], blobs = [];
  const top = () => stack[stack.length - 1];
  function push(batch, geo, colour, ao, lift) {
    const g = geo.index ? geo.toNonIndexed() : geo; if (g !== geo) geo.dispose();
    g.applyMatrix4(top()); g.deleteAttribute('uv');
    g.computeBoundingBox(); const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y, pos = g.attributes.position, n = pos.count, col = new Float32Array(n * 3);
    _c.set(colour); const top1 = lift == null ? 1 : lift;
    for (let i = 0; i < n; i++) { const t = y1 > y0 ? (pos.getY(i) - y0) / (y1 - y0) : 1, k = (ao + (1 - ao) * Math.min(1, t * 1.6)) * top1; col[i * 3] = _c.r * k; col[i * 3 + 1] = _c.g * k; col[i * 3 + 2] = _c.b * k; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (!batches.has(batch)) batches.set(batch, []); batches.get(batch).push(g);
  }
  const frame = (p, rotY = 0, rotX = 0, rotZ = 0) => _m.compose(_p.set(p[0], p[1], p[2]), _q.setFromEuler(new THREE.Euler(rotX, rotY, rotZ, 'YXZ')), _s.set(1, 1, 1));
  const b = {
    at(x, y, z, rotY, fn) { stack.push(top().clone().multiply(frame([x, y, z], rotY || 0))); try { fn(); } finally { stack.pop(); } },
    box(batch, p, s, colour, o = {}) { const g = new THREE.BoxGeometry(s[0], s[1], s[2]); g.applyMatrix4(frame(p, o.rotY, o.rotX, o.rotZ)); push(batch, g, colour, o.ao == null ? 0.78 : o.ao, o.lift); },
    cyl(batch, p, r, h, colour, o = {}) { const g = new THREE.CylinderGeometry(o.rTop == null ? r : o.rTop, r, h, o.seg || 12); g.applyMatrix4(frame(p, o.rotY, o.rotX, o.rotZ)); push(batch, g, colour, o.ao == null ? 0.78 : o.ao, o.lift); },
    cone(batch, p, r, h, colour, o = {}) { const g = new THREE.ConeGeometry(r, h, o.seg || 10); g.applyMatrix4(frame(p, o.rotY, o.rotX, o.rotZ)); push(batch, g, colour, o.ao == null ? 0.8 : o.ao, o.lift); },
    ball(batch, p, r, colour, o = {}) { const g = new THREE.SphereGeometry(r, o.seg || 10, o.rows || 7); g.scale(1, o.squash || 1, 1); g.applyMatrix4(frame(p)); push(batch, g, colour, o.ao == null ? 0.72 : o.ao, o.lift); },
    /** A flat quad lying on the floor (a tile line, a road marking). */
    floor(batch, p, s, colour, o = {}) { const g = new THREE.PlaneGeometry(s[0], s[1]); g.rotateX(-Math.PI / 2); g.applyMatrix4(frame(p, o.rotY)); push(batch, g, colour, 1, o.lift); },
    /** A soft dark blob on the floor under something (drawn by one instanced mesh at build time). `s` = [width, depth] in metres. */
    blob(p, s, strength = 0.42) { const v = new THREE.Vector3(p[0], p[1] == null ? 0 : p[1], p[2]).applyMatrix4(top()); const e = new THREE.Euler().setFromRotationMatrix(top(), 'YXZ'); blobs.push({ x: v.x, y: v.y, z: v.z, sx: s[0], sz: s[1], rot: e.y, strength }); },
    /** → { group, meshes, blobs, triangles }. `mats` from createMaterials(); `shadow` = meshes cast and receive the key light. */
    build(mats, name = 'env') {
      const group = new THREE.Group(); group.name = name; let triangles = 0; const meshes = {};
      for (const [batch, list] of batches) {
        const geo = mergeFlat(list); for (const g of list) g.dispose();
        const mesh = new THREE.Mesh(geo, mats[batch] || mats.matte); mesh.name = name + ':' + batch; mesh.castShadow = batch !== 'glow'; mesh.receiveShadow = batch !== 'glow';
        triangles += geo.attributes.position.count / 3; group.add(mesh); meshes[batch] = mesh;
      }
      batches.clear();
      return { group, meshes, blobs: blobs.splice(0), triangles };
    },
  };
  return b;
}

/* ------------------------------------------------------------------ the components (each writes into a builder) */
/** A door in its frame, hinged on the −X side. open: 0 closed … 1 swung 100° inwards (towards −Z). w × h, in a 0.2 m wall. */
export function door(b, o = {}) {
  const w = o.w || 1, h = o.h || 2.1, col = o.colour || PAL.door, t = 0.06, a = (o.open || 0) * 100 * Math.PI / 180;
  b.box('matte', [-w / 2 - 0.04, h / 2, 0], [0.08, h, 0.24], PAL.trim, { ao: 0.9 }); b.box('matte', [w / 2 + 0.04, h / 2, 0], [0.08, h, 0.24], PAL.trim, { ao: 0.9 });
  b.box('matte', [0, h + 0.04, 0], [w + 0.16, 0.08, 0.24], PAL.trim, { ao: 1 });
  b.at(-w / 2, 0, 0, a, () => {
    b.box('matte', [w / 2, h / 2, 0], [w - 0.02, h - 0.02, t], col, { ao: 0.82 });
    b.box('satin', [w / 2, h * 0.66, 0], [w * 0.62, h * 0.42, t + 0.012], PAL.glass, { ao: 0.9 });   // the glazed panel
    b.box('satin', [w - 0.12, 1.02, 0.05], [0.04, 0.2, 0.05], PAL.steel, { ao: 1 }); b.box('satin', [w - 0.12, 1.02, -0.05], [0.04, 0.2, 0.05], PAL.steel, { ao: 1 });
  });
}
/** A shop window: frame, sill, two mullions. The glass itself is added by the caller (it is a separate, transparent mesh). */
export function windowFrame(b, o = {}) {
  const w = o.w || 3, h = o.h || 1.6, y = o.y == null ? 0.7 : o.y, col = o.colour || PAL.frame, f = 0.07;
  b.box('matte', [0, y - 0.05, 0.04], [w + 0.2, 0.1, 0.34], PAL.trim, { ao: 0.9 });
  b.box('matte', [0, y + h + f / 2, 0], [w + 0.14, f, 0.22], col, { ao: 1 }); b.box('matte', [0, y + f / 2, 0], [w + 0.14, f, 0.22], col, { ao: 1 });
  for (const x of [-w / 2 - f / 2, w / 2 + f / 2]) b.box('matte', [x, y + h / 2, 0], [f, h + f, 0.22], col, { ao: 0.9 });
  const n = o.mullions == null ? 2 : o.mullions; for (let i = 1; i <= n; i++) b.box('matte', [-w / 2 + (w * i) / (n + 1), y + h / 2, 0], [0.045, h, 0.1], col, { ao: 0.95 });
}
/** A shelving unit against a wall: back panel, sides, `rows` boards. Front faces +Z. → the board tops (for goods): [{y, x0, x1, z}] */
export function shelf(b, o = {}) {
  const w = o.w || 1.1, h = o.h || 1.9, d = o.d || 0.36, rows = o.rows || 4, col = o.colour || PAL.woodLight, slots = [];
  b.box('matte', [0, h / 2, -d / 2 + 0.015], [w, h, 0.03], o.back || PAL.wood, { ao: 0.7 });
  for (const x of [-w / 2 + 0.02, w / 2 - 0.02]) b.box('matte', [x, h / 2, 0], [0.04, h, d], col, { ao: 0.8 });
  for (let i = 0; i < rows; i++) { const y = 0.14 + i * ((h - 0.2) / rows); b.box('matte', [0, y, 0], [w - 0.06, 0.035, d - 0.02], col, { ao: 1, lift: 1 - i * 0.02 }); slots.push({ y: y + 0.0175, x0: -w / 2 + 0.08, x1: w / 2 - 0.08, z: 0.02, gap: (h - 0.2) / rows - 0.06 }); }
  b.box('matte', [0, h - 0.02, 0], [w, 0.04, d], col, { ao: 1 }); b.blob([0, 0.006, 0.12], [w + 0.5, d + 0.7], 0.5);
  return slots;
}
/** A shop counter: body with a recessed plinth, an overhanging top. Length along X, the customer side is +Z. */
export function counter(b, o = {}) {
  const w = o.w || 2.4, d = o.d || 0.6, h = o.h || 0.95, body = o.colour || PAL.wood;
  b.box('matte', [0, 0.05, 0], [w - 0.08, 0.1, d - 0.1], PAL.plinth, { ao: 0.7 });
  b.box('matte', [0, (h - 0.05) / 2 + 0.08, 0], [w, h - 0.13, d], body, { ao: 0.74 });
  for (let i = 0; i < Math.round(w / 0.6); i++) b.box('matte', [-w / 2 + 0.3 + i * 0.6 + (w - Math.round(w / 0.6) * 0.6) / 2, h * 0.5, d / 2 + 0.006], [0.5, h * 0.62, 0.012], o.panel || PAL.woodLight, { ao: 0.85 });
  b.box('satin', [0, h - 0.02, 0], [w + 0.08, 0.045, d + 0.08], o.top || PAL.trim, { ao: 1 });
  b.blob([0, 0.006, 0.1], [w + 0.7, d + 0.9], 0.55);
}
/** A cash register on a counter top: base, sloped display, drawer line. */
export function till(b, o = {}) {
  b.box('satin', [0, 0.06, 0], [0.34, 0.12, 0.32], PAL.metalDark, { ao: 0.85 }); b.box('satin', [0, 0.125, 0.02], [0.3, 0.012, 0.2], PAL.steel, { ao: 1 });
  b.box('satin', [0, 0.22, -0.08], [0.26, 0.2, 0.03], PAL.black, { ao: 1, rotX: -0.35 }); b.box('glow', [0, 0.225, -0.062], [0.21, 0.13, 0.004], o.screen || 0x9fe0c8, { ao: 1, rotX: -0.35 });
  b.box('matte', [0.0, 0.03, 0.165], [0.28, 0.035, 0.01], PAL.steel, { ao: 1 });
}
/** A wooden chair, seat 0.45 m high, facing +Z. */
export function chair(b, o = {}) {
  const col = o.colour || PAL.woodLight, s = 0.4;
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box('matte', [x * (s / 2 - 0.025), 0.22, z * (s / 2 - 0.025)], [0.04, 0.44, 0.04], col, { ao: 0.7 });
  b.box('matte', [0, 0.455, 0], [s, 0.035, s], o.seat || col, { ao: 1 });
  for (const x of [-1, 1]) b.box('matte', [x * (s / 2 - 0.025), 0.68, -s / 2 + 0.025], [0.04, 0.44, 0.04], col, { ao: 0.9 });
  b.box('matte', [0, 0.8, -s / 2 + 0.025], [s, 0.16, 0.03], col, { ao: 0.95 }); b.blob([0, 0.006, 0], [0.75, 0.75], 0.4);
}
/** A small round table on one leg. */
export function table(b, o = {}) {
  const r = o.r || 0.36, h = o.h || 0.74, col = o.colour || PAL.woodLight;
  b.cyl('matte', [0, 0.02, 0], 0.2, 0.04, PAL.metalDark, { seg: 14 }); b.cyl('matte', [0, h / 2, 0], 0.03, h, PAL.metalDark, { seg: 8, ao: 0.8 });
  b.cyl('matte', [0, h, 0], r, 0.035, col, { seg: 20, ao: 1 }); b.blob([0, 0.006, 0], [r * 2 + 0.45, r * 2 + 0.45], 0.42);
}
/** A cardboard box with a tape line. s = [w, h, d]. */
export function crate(b, p, s, o = {}) {
  b.box('matte', [p[0], p[1] + s[1] / 2, p[2]], s, o.colour || PAL.card, { ao: 0.8, rotY: o.rotY || 0 });
  b.box('matte', [p[0], p[1] + s[1] + 0.002, p[2]], [s[0] * 0.16, 0.004, s[2] * 1.002], PAL.tape, { ao: 1, rotY: o.rotY || 0 });
}
/** A street lamp: post, arm, head; the lit face is in the 'glow' batch. */
export function streetLamp(b, o = {}) {
  const h = o.h || 3.6;
  b.cyl('matte', [0, 0.12, 0], 0.11, 0.24, PAL.metalDark, { seg: 10 }); b.cyl('matte', [0, h / 2, 0], 0.045, h, PAL.metalDark, { seg: 8, ao: 0.85 });
  b.box('matte', [0, h, 0.28], [0.06, 0.06, 0.62], PAL.metalDark, { ao: 1 }); b.box('matte', [0, h - 0.03, 0.52], [0.2, 0.07, 0.34], PAL.metalDark, { ao: 1 });
  b.box('glow', [0, h - 0.07, 0.52], [0.15, 0.012, 0.28], PAL.lamp, { ao: 1 }); b.blob([0, 0.006, 0], [0.7, 0.7], 0.45);
}
/** A hanging ceiling lamp: cord, shade, a glowing disc under it. `y` = the ceiling height. */
export function ceilingLamp(b, o = {}) {
  const y = o.y || 3, drop = o.drop || 0.75;
  b.cyl('matte', [0, y - drop / 2, 0], 0.008, drop, PAL.black, { seg: 5, ao: 1 });
  b.cyl('matte', [0, y - drop - 0.07, 0], 0.2, 0.14, o.colour || PAL.teal, { seg: 16, rTop: 0.07, ao: 1 });
  b.cyl('glow', [0, y - drop - 0.142, 0], 0.17, 0.006, PAL.lamp, { seg: 16, ao: 1 });
}
/** A sloped fabric awning with stripes, fixed to a wall at z = 0, reaching `d` towards +Z. */
export function awning(b, o = {}) {
  const w = o.w || 3.3, d = o.d || 0.95, n = Math.max(3, Math.round(w / 0.42)), a = o.colour || PAL.teal, c = o.second || PAL.trim, slope = 0.32;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n), col = i % 2 ? c : a;
    b.box('matte', [x, -Math.sin(slope) * d / 2, Math.cos(slope) * d / 2], [w / n, 0.03, d], col, { ao: 1, rotX: slope, lift: 0.96 });
    b.box('matte', [x, -Math.sin(slope) * d - 0.07, Math.cos(slope) * d], [w / n, 0.14, 0.02], col, { ao: 0.9 });
  }
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) b.box('matte', [x, -0.17, d * 0.46], [0.025, 0.025, d * 0.98], PAL.metalDark, { ao: 1, rotX: slope });
}
/** A bench, 1.5 m, facing +Z. */
export function bench(b, o = {}) {
  const w = o.w || 1.5, col = o.colour || PAL.wood;
  for (const x of [-w / 2 + 0.14, w / 2 - 0.14]) { b.box('matte', [x, 0.21, 0], [0.06, 0.42, 0.42], PAL.metalDark, { ao: 0.75 }); b.box('matte', [x, 0.62, -0.2], [0.06, 0.44, 0.05], PAL.metalDark, { ao: 0.95 }); }
  for (let i = 0; i < 3; i++) b.box('matte', [0, 0.44, -0.14 + i * 0.14], [w, 0.035, 0.115], col, { ao: 1 });
  for (let i = 0; i < 2; i++) b.box('matte', [0, 0.62 + i * 0.15, -0.215], [w, 0.11, 0.03], col, { ao: 0.95 });
  b.blob([0, 0.006, 0], [w + 0.5, 0.95], 0.45);
}
/** A young street tree in a square planter. */
export function tree(b, o = {}) {
  b.box('matte', [0, 0.2, 0], [0.8, 0.4, 0.8], PAL.plinth, { ao: 0.75 }); b.box('matte', [0, 0.405, 0], [0.68, 0.02, 0.68], PAL.soil, { ao: 1 });
  b.cyl('matte', [0, 1.25, 0], 0.07, 1.8, PAL.trunk, { seg: 7, rTop: 0.05, ao: 0.8 });
  b.ball('matte', [0, 2.55, 0], 0.78, PAL.green, { squash: 0.85 }); b.ball('matte', [0.42, 2.25, 0.2], 0.48, PAL.greenDark, { squash: 0.9 }); b.ball('matte', [-0.38, 2.35, -0.15], 0.52, o.second || PAL.green, { squash: 0.9 });
  b.blob([0.15, 0.006, 0.1], [2.3, 2.1], 0.4);
}
/** A tall glass-door fridge (the "equipment" of a kiosk). Front faces +Z. worn: a dull, yellowed body. */
export function fridge(b, o = {}) {
  const w = 0.72, h = 1.95, d = 0.66, body = o.worn ? 0xc9c2ae : PAL.white;
  b.box('satin', [0, h / 2, 0], [w, h, d], body, { ao: 0.82 }); b.box('matte', [0, h - 0.13, d / 2 + 0.004], [w - 0.06, 0.2, 0.01], o.brand || PAL.blue, { ao: 1 });
  b.box('glow', [0, 0.92, d / 2 + 0.004], [w - 0.12, 1.45, 0.006], o.worn ? 0xb9c4bd : 0xd6f0f2, { ao: 0.86 });
  for (let i = 0; i < 4; i++) b.box('satin', [0, 0.36 + i * 0.36, d / 2 + 0.01], [w - 0.14, 0.012, 0.012], PAL.steel, { ao: 1 });
  b.box('satin', [w / 2 - 0.07, 0.95, d / 2 + 0.03], [0.025, 0.5, 0.03], PAL.metalDark, { ao: 1 }); b.blob([0, 0.006, 0.1], [w + 0.6, d + 0.7], 0.55);
}
/** A low cabinet with two doors. */
export function cabinet(b, o = {}) {
  const w = o.w || 0.9, h = o.h || 0.9, d = o.d || 0.4, col = o.colour || PAL.woodLight;
  b.box('matte', [0, h / 2, 0], [w, h, d], col, { ao: 0.76 }); b.box('satin', [0, h + 0.015, 0], [w + 0.04, 0.03, d + 0.04], PAL.wood, { ao: 1 });
  for (const x of [-w / 4, w / 4]) { b.box('matte', [x, h / 2, d / 2 + 0.006], [w / 2 - 0.04, h - 0.1, 0.012], PAL.trim, { ao: 0.85 }); b.box('satin', [x + (x < 0 ? 0.14 : -0.14), h * 0.55, d / 2 + 0.02], [0.02, 0.12, 0.02], PAL.steel, { ao: 1 }); }
  b.blob([0, 0.006, 0.08], [w + 0.5, d + 0.6], 0.5);
}
/** A roll-down shutter over an opening (a closed shop): w × h slats. */
export function shutter(b, o = {}) {
  const w = o.w || 1, h = o.h || 2.1, n = Math.round(h / 0.11);
  for (let i = 0; i < n; i++) b.box('satin', [0, (i + 0.5) * (h / n), 0], [w, h / n - 0.012, 0.03], PAL.shutter, { ao: 1, lift: i % 2 ? 0.92 : 1 });
  b.box('satin', [0, 0.04, 0.01], [w, 0.08, 0.05], PAL.metalDark, { ao: 1 });
}

/* ------------------------------------------------------------------ signs, blobs, instanced goods (separate meshes) */
/**
 * A sign board with text drawn on a canvas (Hebrew, right to left). → Mesh (w × h metres, facing +Z); its texture is its own.
 * style: {bg, fg, border, font (CSS family), weight, sub (a second, smaller line)}
 */
export function signBoard(text, w, h, style = {}) {
  const px = 256, cw = Math.max(64, Math.round(px * w / Math.max(w, h))), ch = Math.max(64, Math.round(px * h / Math.max(w, h)));
  const cv = document.createElement('canvas'); cv.width = cw * 2; cv.height = ch * 2; const g = cv.getContext('2d');
  const hex = (n) => '#' + n.toString(16).padStart(6, '0');
  g.fillStyle = hex(style.bg == null ? PAL.trim : style.bg); g.fillRect(0, 0, cv.width, cv.height);
  if (style.border != null) { g.strokeStyle = hex(style.border); g.lineWidth = Math.round(cv.height * 0.07); g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, cv.width - g.lineWidth, cv.height - g.lineWidth); }
  g.fillStyle = hex(style.fg == null ? PAL.ink : style.fg); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  const family = style.font || '"Secular One", "Rubik", "Heebo", "Arial Hebrew", Arial, sans-serif';
  const fit = (t, maxW, maxH) => { let s = Math.floor(maxH); for (; s > 8; s -= 2) { g.font = `${style.weight || 800} ${s}px ${family}`; if (g.measureText(t).width <= maxW) break; } return s; };
  if (style.sub) { fit(text, cv.width * 0.86, cv.height * 0.5); g.fillText(text, cv.width / 2, cv.height * 0.38); fit(style.sub, cv.width * 0.86, cv.height * 0.24); g.fillText(style.sub, cv.width / 2, cv.height * 0.76); }
  else { fit(text, cv.width * 0.86, cv.height * 0.62); g.fillText(text, cv.width / 2, cv.height * 0.53); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, metalness: 0 }));
  mesh.name = 'sign'; mesh.userData.text = style.sub ? text + ' · ' + style.sub : text; mesh.castShadow = false; mesh.receiveShadow = true;
  return mesh;
}
/** The soft blob texture (shared) and one instanced mesh that draws every blob of a build. */
export function blobLayer(blobs) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,0.9)'); r.addColorStop(0.5, 'rgba(0,0,0,0.42)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); const tex = new THREE.CanvasTexture(c);
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, color: 0x1c140c, opacity: 0.55, toneMapped: false }), Math.max(1, blobs.length));
  blobs.forEach((bl, i) => { _m.compose(_p.set(bl.x, bl.y, bl.z), _q.setFromAxisAngle(Y, bl.rot), _s.set(bl.sx, 1, bl.sz)); mesh.setMatrixAt(i, _m); mesh.setColorAt(i, _c.setScalar(bl.strength / 0.55)); });
  mesh.count = blobs.length; mesh.name = 'blobs'; mesh.renderOrder = 1; mesh.frustumCulled = false; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}
/** A deterministic 0…1 sequence (no Math.random in a view: the same shop always looks the same). */
export function seq(seed) { let s = (seed >>> 0) || 1; return () => { s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0; s ^= s >>> 13; return ((Math.imul(s, 0x297a2d39) >>> 0) % 100000) / 100000; }; }
/**
 * Instanced goods: `items` = [{x, y, z, sx, sy, sz, rotY, colour, rank}] (y = the foot). One draw call. setFill(f) shows the
 * items whose rank is below f (rank 0…1, fixed per item), so a fuller or emptier shelf is the same goods, more or fewer of them.
 */
export function goods(items, shape = 'box') {
  const geo = shape === 'cyl' ? new THREE.CylinderGeometry(0.5, 0.5, 1, 10) : shape === 'ball' ? new THREE.SphereGeometry(0.5, 10, 7) : shape === 'cone' ? new THREE.ConeGeometry(0.5, 1, 9) : new THREE.BoxGeometry(1, 1, 1);
  const sorted = [...items].sort((a, b) => a.rank - b.rank);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0 }), Math.max(1, sorted.length));
  sorted.forEach((it, i) => { _m.compose(_p.set(it.x, it.y + it.sy / 2, it.z), _q.setFromAxisAngle(Y, it.rotY || 0), _s.set(it.sx, it.sy, it.sz)); mesh.setMatrixAt(i, _m); mesh.setColorAt(i, _c.set(it.colour)); });
  mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'goods:' + shape;
  mesh.userData.total = sorted.length; mesh.userData.ranks = sorted.map((it) => it.rank);
  mesh.userData.setFill = (f) => { let n = 0; while (n < sorted.length && sorted[n].rank < f) n++; mesh.count = n; mesh.userData.shown = n; return n; };
  mesh.userData.setFill(1);
  return mesh;
}
/** Free the GPU side of a built group (geometry, materials that are not the shared kit materials, canvas textures). */
export function disposeGroup(root, shared) {
  const keep = new Set(shared ? Object.values(shared) : []);
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of mats) { if (keep.has(m)) continue; if (m.map) m.map.dispose(); m.dispose(); }
    if (o.isInstancedMesh) o.dispose();
  });
}
export function disposeKit(mats) { for (const m of Object.values(mats)) m.dispose(); }

/**
 * A generated prop (assets/lifesim/props/*.glb: one mesh, one baked 1024² base-colour texture, pivot at the base centre, metres).
 * Its material is brought into the kit's light: no metal, matte, multiplied by `tint` (the generated textures are brighter and
 * more saturated than the flat palette). Rejects with .reason 'network' | 'timeout'. The caller disposes it with disposeGroup().
 */
export function loadProp(url, tint = [0.93, 0.89, 0.85], timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    let done = false; const fail = (reason) => { if (done) return; done = true; clearTimeout(t); reject(Object.assign(new Error('prop: ' + reason + ' ' + url), { reason })); };
    const t = setTimeout(() => fail('timeout'), timeoutMs);
    new GLTFLoader().load(url, (g) => {
      if (done) return; done = true; clearTimeout(t); let tris = 0;
      g.scene.traverse((o) => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; const m = o.material; m.metalness = 0; m.roughness = 0.88; m.envMapIntensity = 0; m.color.setRGB(tint[0], tint[1], tint[2]); if (m.map) m.map.anisotropy = 4; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
      g.scene.userData.triangles = tris; resolve(g.scene);
    }, undefined, () => fail('network'));
  });
}
