// מסלול חיים · view3d — one builder for the ROOM environments (env-home.js, env-flat.js). An environment is DATA: its size,
// its openings (door, window), a list of furniture items, wall marks, and — per dressing — which of them are there.
// This file turns that data into geometry (the kit, kit.js + room-kit.js), a walking area (nav.js rectangles) and the list
// of generated props a quality tier downloads. It knows nothing about a particular room.
//
// Axes as in env-shop.js: X = east (screen right), Y = up, Z = south (towards the fixed camera). The inner floor is
// x −w/2 … w/2, z −d … 0. The south wall is not built: the camera looks in through it (a dark cut line marks it).
//
// An item:  { key, kit(b, dress), at: [x, z], y?, yaw?, foot?: [w, d] (its footprint, local; omitted = nothing to walk around),
//             prop?: a key of the environment's FILES (a dressing may restyle a file: dress.files[key] = { tint?, sat? }), propYaw? (the file's own front is not +Z), scale?: n | [x, y, z], in?: [dressing ids] }
// A FILES entry: { file, tier: 'medium' | 'high', tint?: [r, g, b], sat?: 0…1 } — the lowest tier that downloads the file; the
// LOW tier downloads none: every item is its kit stand-in there, merged into the room's few meshes.
import * as THREE from 'three';
import { PAL, createBuilder, windowFrame, blobLayer, signBoard, disposeGroup, loadProp } from './kit.js';
import { RPAL, roomDoor } from './room-kit.js';

const TIER_RANK = { low: 0, medium: 1, high: 2 };
const has = (it, dress) => !it.in || it.in.includes(dress.id);
/** The items of a dressing. */
export const roomItems = (DEF, dress) => DEF.ITEMS.filter((it) => has(it, dress));
/** World rectangle [x0, z0, x1, z1] an item stands on (its footprint turned by its yaw). */
export function footRect(it) {
  const [w, d] = it.foot, c = Math.abs(Math.cos(it.yaw || 0)), s = Math.abs(Math.sin(it.yaw || 0)), hx = (w * c + d * s) / 2, hz = (w * s + d * c) / 2, o = it.footAt || it.at;   // [life-env2] footAt: the footprint's own middle, for a piece that is not solid all over (an L-shaped desk)
  return [+(o[0] - hx).toFixed(3), +(o[1] - hz).toFixed(3), +(o[0] + hx).toFixed(3), +(o[1] + hz).toFixed(3)];
}
/** The walking area of a dressing: the floor pulled in from the walls, and everything with a footprint as an obstacle. */
export function roomNav(DEF, dress, extra = []) {
  const { w, d } = DEF.SIZE, m = DEF.NAV.margin;
  return { radius: DEF.NAV.radius, cell: DEF.NAV.cell, walk: DEF.NAV.walk || [[-w / 2 + m, -d + m, w / 2 - m, -DEF.NAV.front]], block: [...roomItems(DEF, dress).filter((it) => it.foot).map(footRect), ...(DEF.EXTRAS || []).filter((x) => x.stand && (!x.in || x.in.includes(dress.id))).map((x) => [x.stand.pos[0] - 0.12, x.stand.pos[1] - 0.12, x.stand.pos[0] + 0.12, x.stand.pos[1] + 0.12]), ...extra] };   // [life-env3] a standing extra (extras.js) is walked around
}
/** The prop files a tier downloads for a dressing. → [[fileKey, url], …] (each file once, however many items use it) */
export function roomProps(DEF, dress, tierId) {
  const seen = new Set(), out = [];
  for (const it of roomItems(DEF, dress)) { const F = it.prop && DEF.FILES[it.prop]; if (!F || TIER_RANK[tierId] < TIER_RANK[F.tier] || seen.has(it.prop)) continue; seen.add(it.prop); out.push([it.prop, F.file]); }
  return out;
}
/** Take colour out of a generated prop's material (sat 1 = as painted, 0 = grey). One shader variant per value. */
function desaturate(material, sat) {
  material.userData.sat = sat;
  material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n\tdiffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), diffuseColor.rgb, ${sat.toFixed(3)} );`); };
  material.customProgramCacheKey = () => 'sat' + sat.toFixed(3);
  material.needsUpdate = true;
}
/** Load a generated prop of an environment: the kit's loader (matte, the shared tint) × the file's own tint, less saturated when asked. */
export function loadRoomProp(base, F, worldTint) {
  const t = F.tint || [1, 1, 1];
  return loadProp(base + F.file, [worldTint[0] * t[0], worldTint[1] * t[1], worldTint[2] * t[2]]).then((obj) => { if (F.sat != null && F.sat < 1) obj.traverse((o) => { if (o.isMesh) desaturate(o.material, F.sat); }); return obj; });
}

/** A soft patch of daylight on the floor in front of a window (one small gradient texture, additive, never a real light). */
function lightPatch(x, z, w, len, lean) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,238,200,0.95)'); gr.addColorStop(0.55, 'rgba(255,232,190,0.5)'); gr.addColorStop(1, 'rgba(255,230,180,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 128); const side = g.createLinearGradient(0, 0, 64, 0); side.addColorStop(0, 'rgba(0,0,0,1)'); side.addColorStop(0.14, 'rgba(0,0,0,0)'); side.addColorStop(0.86, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = side; g.fillRect(0, 0, 64, 128); g.globalCompositeOperation = 'source-over'; g.clearRect(30, 0, 4, 128);     // the mullion's shadow
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.BufferGeometry(), y = 0.014;
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([x - w / 2, y, z, x + w / 2, y, z, x + w / 2 + lean, y, z + len, x - w / 2 + lean, y, z + len]), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), 2)); geo.setIndex([0, 2, 1, 0, 3, 2]);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.2, toneMapped: false }));
  m.name = 'daylight'; m.renderOrder = 2; m.frustumCulled = false; return m;
}

/** A damp stain on a wall: a few soft blotches that darken the paint (one small texture, no straight outline). */
function stainPatch(wl, a, y, w, h, colour, W, D) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'), col = new THREE.Color(colour), rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;
  for (const [x, yy, r, k] of [[46, 26, 34, 0.5], [78, 30, 30, 0.42], [100, 24, 20, 0.3], [24, 30, 20, 0.28], [62, 40, 22, 0.3]]) {
    const gr = g.createRadialGradient(x, yy, r * 0.15, x, yy, r); gr.addColorStop(0, `rgba(${rgb},${k})`); gr.addColorStop(0.7, `rgba(${rgb},${k * 0.45})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(0, 0, 128, 64);
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.44, toneMapped: false }));
  if (wl === 'back') m.position.set(a, y, -D + 0.004); else { m.position.set((wl === 'west' ? -1 : 1) * (W / 2 - 0.004), y, a); m.rotation.y = wl === 'west' ? Math.PI / 2 : -Math.PI / 2; }
  m.name = 'stain'; m.renderOrder = 1; return m;
}

/**
 * Build a room for one dressing. → { group, addProp(fileKey, object), props(), dressed(), stats(), dispose() }
 * `mats` = createMaterials(); `tier` = a quality tier; `dress` = an entry of DEF.DRESSINGS.
 */
export function buildRoom(DEF, mats, tier, dress) {
  const { w: W, d: D, h: H } = DEF.SIZE, L = dress.look, root = new THREE.Group(); root.name = DEF.id;
  const own = [], blobs = []; let tris = 0, propTris = 0;
  const wanted = new Set(roomProps(DEF, dress, tier.id).map((p) => p[0]));

  /* ---- the shell: floor, back wall with its openings, side walls, skirting, the cut line at the front */
  const b = createBuilder(), softMarks = [], glassPanes = [];
  // [life-env2] DEF.SHELL(ctx): an environment that is not a room (the Lisbon street, street-env.js) builds its own ground and fronts; furniture, props, labels and the walking area stay this file's
  if (DEF.SHELL) DEF.SHELL({ b, root, own, mats, tier, dress, DEF }); else {
  b.floor('matte', [0, 0.001, -D / 2], [W, D], L.floor);
  if (L.planks) for (let x = -W / 2 + L.planks; x < W / 2 - 0.05; x += L.planks) b.floor('matte', [x, 0.004, -D / 2], [0.018, D], L.floorLine);
  if (L.tiles) { for (let x = -W / 2 + L.tiles; x < W / 2 - 0.05; x += L.tiles) b.floor('matte', [x, 0.004, -D / 2], [0.018, D], L.floorLine); for (let z = -D + L.tiles; z < -0.05; z += L.tiles) b.floor('matte', [0, 0.004, z], [W, 0.018], L.floorLine); }
  for (const t of L.floorMarks || []) b.floor('matte', [t[0], 0.005, t[1]], [t[2], t[3]], t[4]);
  const ops = [...DEF.OPENINGS].sort((a, c) => a.x - c.x); let x0 = -W / 2 - 0.2;
  const wall = (xa, xb, ya, yb) => { if (xb - xa > 0.01 && yb - ya > 0.01) b.box('matte', [(xa + xb) / 2, (ya + yb) / 2, -D - 0.1], [xb - xa, yb - ya, 0.2], L.wall, { ao: ya === 0 ? 0.84 : 1 }); };
  for (const o of ops) { const y0 = o.kind === 'door' ? 0 : o.y, y1 = y0 + o.h; wall(x0, o.x - o.w / 2, 0, H); wall(o.x - o.w / 2, o.x + o.w / 2, 0, y0); wall(o.x - o.w / 2, o.x + o.w / 2, y1, H); x0 = o.x + o.w / 2; }
  wall(x0, W / 2 + 0.2, 0, H);
  for (const sx of [-1, 1]) b.box('matte', [sx * (W / 2 + 0.1), H / 2, -D / 2 - 0.1], [0.2, H, D + 0.2], L.wallSide || L.wall, { ao: 0.82 });
  // skirting (broken at a door), and the cut line of the wall the camera looks through
  let sx0 = -W / 2; for (const o of ops.filter((q) => q.kind === 'door')) { b.box('matte', [(sx0 + o.x - o.w / 2) / 2, 0.05, -D + 0.012], [o.x - o.w / 2 - sx0, 0.1, 0.024], L.skirt, { ao: 1 }); sx0 = o.x + o.w / 2; }
  b.box('matte', [(sx0 + W / 2) / 2, 0.05, -D + 0.012], [W / 2 - sx0, 0.1, 0.024], L.skirt, { ao: 1 });
  for (const sx of [-1, 1]) b.box('matte', [sx * (W / 2 - 0.012), 0.05, -D / 2], [0.024, 0.1, D], L.skirt, { ao: 1 });
  b.box('matte', [0, 0.04, 0.1], [W + 0.4, 0.08, 0.2], L.cut || PAL.wallDark, { ao: 1 });
  b.floor('matte', [0, -0.02, -D / 2 + 1], [W + 9, D + 9], L.ground || 0x6f665a);                          // what is around the room: dark ground, so the room does not hang in the air
  // wall marks: patches, posters, framed pictures — thin boxes a few millimetres off a wall; a stain is a soft texture.
  // [wall, along, y, w, h, colour, frame?, kind?]  kind: 'soft' (a stain) · 'poster' / 'view' (something on the sheet) · 'mat' (a framed picture with a mount)
  for (const mk of dress.marks || []) {
    const [wl, a, y, mw, mh, col, frame, kind] = mk, t = 0.008;
    if (kind === 'soft') { softMarks.push(stainPatch(wl, a, y, mw, mh, col, W, D)); continue; }
    const put = (dw, dh, c, off, du = 0, dv = 0) => { if (wl === 'back') b.box('matte', [a + du, y + dv, -D + off], [dw, dh, t], c, { ao: 1 }); else b.box('matte', [(wl === 'west' ? -1 : 1) * (W / 2 - off), y + dv, a + (wl === 'west' ? -du : du)], [t, dh, dw], c, { ao: 1 }); };
    const base = frame != null ? 0.012 : 0.005; if (frame != null) put(mw + 0.06, mh + 0.06, frame, 0.006); put(mw, mh, col, base);
    const sh = (k) => new THREE.Color(col).multiplyScalar(k).getHex(), li = (k) => new THREE.Color(col).lerp(new THREE.Color(0xfff6e6), k).getHex();
    if (kind === 'poster') { put(mw * 0.56, mw * 0.56, li(0.55), base + 0.002, 0, mh * 0.12); put(mw * 0.3, mw * 0.3, sh(0.72), base + 0.004, 0, mh * 0.12); put(mw * 0.7, mh * 0.07, li(0.75), base + 0.002, 0, -mh * 0.34); }
    if (kind === 'view') { put(mw, mh * 0.42, sh(0.78), base + 0.002, 0, -mh * 0.29); put(mw * 0.5, mh * 0.24, sh(0.62), base + 0.004, -mw * 0.14, -mh * 0.02); put(mw * 0.16, mw * 0.16, li(0.7), base + 0.002, mw * 0.26, mh * 0.24); }
    if (kind === 'mat') { put(mw, mh, 0xf6f0e4, base); put(mw * 0.62, mh * 0.62, col, base + 0.002); put(mw * 0.62, mh * 0.22, sh(0.8), base + 0.004, 0, -mh * 0.2); }
  }
  /* ---- openings: a door with what is behind it, a window with the sky behind it and a patch of daylight in front */
  for (const o of ops) {
    if (o.kind === 'door') {
      b.at(o.x, 0, -D - 0.1, 0, () => roomDoor(b, { w: o.w, h: o.h, open: o.open || 0, colour: o.colour || L.door, chain: !!o.chain }));
      if (o.hall) {   // a short piece of hallway seen through the open door: floor, far wall, a strip of light under a far door
        b.floor('matte', [o.x, 0.001, -D - 0.95], [o.w + 1.6, 1.5], RPAL.hall); b.box('matte', [o.x, H / 2, -D - 1.75], [o.w + 1.8, H, 0.1], L.hallWall || RPAL.hallDark, { ao: 0.7, lift: 0.8 });
        for (const sx of [-1, 1]) b.box('matte', [o.x + sx * (o.w / 2 + 0.85), H / 2, -D - 0.95], [0.1, H, 1.5], L.hallWall || RPAL.hallDark, { ao: 0.7, lift: 0.7 });
        b.box('matte', [o.x + 0.25, 1.5, -D - 1.69], [0.5, 0.36, 0.02], 0xd9c7a2, { ao: 1 });
      }
      if (o.peephole) b.cyl('satin', [o.x, 1.5, -D - 0.06], 0.018, 0.02, PAL.steel, { seg: 8, rotX: Math.PI / 2 });
    } else {
      b.at(o.x, 0, -D - 0.1, 0, () => windowFrame(b, { w: o.w, h: o.h, y: o.y, mullions: o.mullions == null ? 1 : o.mullions, colour: L.frame || PAL.trim }));
      // behind the pane: sky, and the top of a neighbouring house — flat, bright, in the 'glow' batch (it is daylight, it is not lit by the room)
      b.box('glow', [o.x, o.y + o.h * 0.62, -D - 0.24], [o.w, o.h * 0.76, 0.01], RPAL.sky, { ao: 1 }); b.box('glow', [o.x, o.y + o.h * 0.12, -D - 0.238], [o.w, o.h * 0.24, 0.01], 0xd8c9ad, { ao: 1 });
      b.box('glow', [o.x - o.w * 0.2, o.y + o.h * 0.3, -D - 0.236], [o.w * 0.34, o.h * 0.16, 0.01], 0xc4b294, { ao: 1 });
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), mats.glass); pane.position.set(o.x, o.y + o.h / 2, -D - 0.08); pane.name = 'glass'; pane.renderOrder = 2; glassPanes.push(pane);
      const patch = lightPatch(o.x, -D + 0.06 + (o.patch ? o.patch[2] || 0 : 0), o.w * 0.92, o.patch ? o.patch[0] : 1.5, o.patch ? o.patch[1] : 0.5); root.add(patch); own.push(patch);
    }
  }
  }   // [life-env2] end of the room's own shell
  /* ---- furniture: the kit stand-in of every item. One that a prop of this tier will replace is built on its own, so it can go. */
  const standIn = {}, places = {};
  const place = (q, it) => q.at(it.at[0], it.y || 0, it.at[1], it.yaw || 0, () => it.kit(q, dress));
  for (const it of roomItems(DEF, dress)) {
    if (it.prop && wanted.has(it.prop)) {
      const q = createBuilder(); place(q, it); const built = q.build(mats, 'kit:' + it.key); root.add(built.group); tris += built.triangles; blobs.push(...built.blobs); standIn[it.key] = built.group;
      (places[it.prop] = places[it.prop] || []).push(it);
    } else place(b, it);
  }
  const shell = b.build(mats, 'room'); root.add(shell.group); tris += shell.triangles; blobs.push(...shell.blobs);
  for (const p of glassPanes) root.add(p);
  const layer = blobLayer(blobs); root.add(layer); own.push(layer);
  for (const m of softMarks) { root.add(m); own.push(m); tris += 2; }
  /* ---- Hebrew labels drawn here (never baked into a texture): [text, w, h, [x, y, z], yaw, style] */
  for (const s of dress.signs || []) { const m = signBoard(s[0], s[1], s[2], s[5] || {}); m.position.set(s[3][0], s[3][1], s[3][2]); m.rotation.y = s[4] || 0; root.add(m); own.push(m); tris += 2; }

  // [life-env2] decals: meshes the environment's data makes itself (a menu written on a board, a chart on a whiteboard, a wall clock): { make(), at: [x, y, z], yaw? }
  for (const d of dress.decals || []) { if (d.tiers && !d.tiers.includes(tier.id)) continue; const m = d.make();   // [life-env3] d.tiers: only on these tiers (a drawn top for a kit table that a generated one replaces on high)
    m.position.set(d.at[0], d.at[1], d.at[2]); m.rotation.y = d.yaw || 0; root.add(m); own.push(m); tris += 2; }

  const placed = {};
  const api = {
    group: root, id: DEF.id,
    /** A generated prop arrived: put it (and copies) where its items stand and retire their stand-ins. */
    addProp(fileKey, object) {
      const list = places[fileKey]; if (!list || placed[fileKey]) return false; const g = new THREE.Group(); g.name = 'prop:' + fileKey;
      list.forEach((it, i) => {
        const o = i ? object.clone() : object, s = it.scale == null ? 1 : it.scale; o.position.set(it.at[0], it.y || 0, it.at[1]); o.rotation.y = (it.yaw || 0) + (it.propYaw || 0);
        if (Array.isArray(s)) o.scale.set(s[0], s[1], s[2]); else o.scale.setScalar(s);
        if (it.tint) o.traverse((q) => { if (q.isMesh) { q.material = q.material.clone(); q.material.color.multiply(new THREE.Color(it.tint[0], it.tint[1], it.tint[2])); } });   // [life-env2] a copy of a prop may have its own tone (the row of house fronts)
        g.add(o); standIn[it.key].visible = false;
      });
      propTris += (object.userData.triangles || 0) * list.length; placed[fileKey] = g; root.add(g); return true;
    },
    props: () => Object.keys(placed),
    dressed: () => ({ id: dress.id, key: dress.id, items: roomItems(DEF, dress).map((it) => it.key), signs: [...(dress.signs || []).map((s) => s[0]), ...(dress.decals || []).filter((d) => d.text).map((d) => d.text)] }),
    stats: () => ({ triangles: Math.round(tris), propTriangles: Math.round(propTris), props: Object.keys(placed).length, items: roomItems(DEF, dress).length, blobs: blobs.length }),
    dispose() { disposeGroup(root, mats); },
  };
  return api;
}
