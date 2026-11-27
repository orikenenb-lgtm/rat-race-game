// w21 בית ההשקעות הפרטי / w22 העיר החדשה / w23 בית המסחר העולמי / w25 מגדל העולם (draft) — the four worlds' own model keys as procedural
// stand-ins (no .glb is ever requested) and the painters that dress them from the city level (vocab.normLevel → vocab2125.js):
//
// w21 boardroom_table (lbo.js cityModels → kind 'pe'): a walnut boardroom table on a green carpet with six places — one per company slot: a
//   block in the company's sector colour whose height grows with the fix (fixed 0–1), red when its debt broke the covenant, no block on an
//   empty seat; a glass column at the head = DPI (cash returned ÷ paid-in) on a 0–3 scale with a gold ring at ×2 (the goal); a wall clock
//   whose brass hand = the months left of the fund (a full turn = the fund's life; red in the last year).
// w22 masterplan_hill (capture.js cityModels → kind 'city'): a terraced hill in five zone strips of four plots: a held plot is a stake with a
//   blue flag, a sold plot is a white building whose height ∝ its residents (0 = a slab under construction); each zone's amenities stand on
//   its back edge (rail / school / park / hospital / mall — solid once open, a pale ghost while building).
// w23 tanker_port (carry.js cityModels → kind 'port'): a quay with up to sixteen round tanks (a tank is "full" for each cargo in it, the rest
//   are empty shells), up to six moored tankers = the open positions (hull in the commodity's colour, a gold flag = sold to a buyer), and four
//   curve posts = the commodities' curves (up = contango / glut, down = backwardation / tight, flat = normal).
// w25 tower_crown (apex.js cityModels → kind 'apex'): a dark glass tower with up to 60 lit floors (= the share price × 5) under a gold crown,
//   and seven division blocks around its base in their home worlds' colours — a gold cable to the tower = guaranteed by HQ, a fence = fenced;
//   a sold or defaulted division is gone.
// The paint* functions are the only writers. Nothing steps (no updater): the same with and without reduced motion. Pure three.js, no DOM,
// no engine import.
import * as THREE from 'three';

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o });
const flat = (c) => new THREE.MeshBasicMaterial({ color: c });
const box = (g, w, h, d, c, x = 0, y = 0, z = 0, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), o === 'flat' ? flat(c) : mat(c, o)); m.position.set(x, y + h / 2, z); g.add(m); return m; };
const cyl = (g, rt, rb, h, c, x = 0, y = 0, z = 0, seg = 12, o) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), o === 'flat' ? flat(c) : mat(c, o)); m.position.set(x, y + h / 2, z); g.add(m); return m; };
/** a vertical bar whose bottom stays at y0: scale.y = h (geometry is 1 tall, centred) */
const setBar = (m, y0, h) => { const k = Math.max(0.01, h); m.scale.y = k; m.position.y = y0 + k / 2; };
export const RED = '#dc2626', GREEN = '#16a34a', AMBER = '#d97706', GOLD = '#d4af37', GREY = '#94a3b8';

/* ============================================================ w21: the boardroom table */
export const SECT_COL = Object.freeze(['#78716c', '#e63946', '#ff7a59', '#7c3aed']);   // lbo.js SECT: plant / chain / hotels / software
function boardroomTable() {
  const g = new THREE.Group(); g.name = 'standin:boardroom';
  box(g, 1.9, 0.06, 1.6, '#14532d', 0, 0, 0, { roughness: 0.95 });   // the green carpet
  const top = box(g, 1.5, 0.08, 0.62, '#7c4a24', 0, 0.42, 0.05, { roughness: 0.45 }); top.name = 'standin:table';
  for (const [x, z] of [[-0.62, -0.18], [0.62, -0.18], [-0.62, 0.28], [0.62, 0.28]]) box(g, 0.06, 0.36, 0.06, '#4a2c14', x, 0.06, z);
  const seats = []; for (let i = 0; i < 6; i++) { const x = -0.5 + (i % 3) * 0.5, z = i < 3 ? -0.42 : 0.52;
    const ch = box(g, 0.2, 0.34, 0.2, '#14532d', x, 0.06, z, { roughness: 0.6 }); ch.name = 'standin:chair' + i;
    const co = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1, 0.16), mat(SECT_COL[0], { roughness: 0.55 })); co.position.set(x, 0.5, i < 3 ? -0.08 : 0.18); co.name = 'standin:co' + i; g.add(co);
    seats.push(co); }
  // DPI: a glass column at the head of the table, a gold ring at ×2 (on a 0–3 scale)
  const tube = cyl(g, 0.075, 0.075, 0.9, '#e2e8f0', -0.86, 0.06, 0.05, 14, { transparent: true, opacity: 0.45 }); tube.name = 'standin:dpiTube';
  const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 14), flat(GREEN)); fill.position.set(-0.86, 0.06, 0.05); fill.name = 'standin:dpiFill'; g.add(fill);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.014, 6, 20), flat(GOLD)); ring.rotation.x = Math.PI / 2; ring.position.set(-0.86, 0.06 + (2 / 3) * 0.9, 0.05); g.add(ring);
  // the wall clock: a dial on a post behind the table, the brass hand = the months left
  const clock = new THREE.Group(); clock.name = 'standin:clock'; clock.position.set(0.78, 0.9, -0.62); g.add(clock);
  box(clock, 0.04, 0.5, 0.04, '#4a2c14', 0, -0.9, -0.02);
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 28), mat('#f8fafc', { roughness: 0.4 })); dial.rotation.x = Math.PI / 2; clock.add(dial);
  const hand = new THREE.Group(); clock.add(hand); const hm = box(hand, 0.025, 0.17, 0.01, '#b45309', 0, 0, 0.02, { metalness: 0.6, roughness: 0.3 }); hand.userData.mesh = hm;
  g.userData.pe = { seats, fill, hand };
  paintPe(g, null);
  return g;
}
/** level (normalised, kind 'pe') → the company blocks, the DPI column, the clock's hand */
export function paintPe(g, L) {
  const B = g && g.userData && g.userData.pe; if (!B) return false;
  const on = !!(L && L.kind === 'pe');
  const cos = on ? L.cos : [{ kind: 0, fixed: 0.5, breach: false }];
  const st = B.seats.map((m, i) => { const c = cos[i]; m.visible = !!c; if (!c) return null; const h = 0.06 + 0.34 * c.fixed; setBar(m, 0.5, h);
    m.material.color.set(c.breach ? RED : SECT_COL[c.kind] || SECT_COL[0]); return { kind: c.kind, h: Math.round(h * 100) / 100, breach: !!c.breach }; });
  const dpi = on ? L.dpi : 0; const fh = Math.max(0.01, Math.min(1, dpi / 3)) * 0.9; setBar(B.fill, 0.06, fh); B.fill.material.color.set(dpi >= 2 ? GOLD : dpi >= 1 ? GREEN : AMBER);
  const left = on ? L.left : 72; const end = on ? Math.max(1, L.end) : 72; const k = Math.max(0, Math.min(1, left / end));
  B.hand.rotation.z = -Math.PI * 2 * (1 - k); B.hand.userData.mesh.material.color.set(left <= 12 ? RED : '#b45309');
  g.userData.peState = { companies: st, dpi, dpiFill: Math.round(fh * 100) / 100, dpiColor: dpi >= 2 ? 'gold' : dpi >= 1 ? 'green' : 'amber', left, hand: Math.round(k * 100) / 100, clock: left <= 12 ? 'red' : 'brass' };
  return true;
}

/* ============================================================ w22: the master plan */
export const AMEN_COL = Object.freeze({ rail: '#2563eb', school: '#f59e0b', park: '#16a34a', hospital: '#dc2626', mall: '#a855f7' });
const AMEN_K = ['rail', 'school', 'park', 'hospital', 'mall'];
function masterplanHill() {
  const g = new THREE.Group(); g.name = 'standin:masterplan';
  const zones = [], plots = [], am = [];
  for (let z = 0; z < 5; z++) { const zx = -0.76 + z * 0.38;
    const strip = box(g, 0.34, 0.06 + z % 2 * 0.02, 1.5, ['#a3b18a', '#b5c99a', '#c9d6a6', '#b5c99a', '#a3b18a'][z], zx, 0, 0, { roughness: 1 }); strip.name = 'standin:zone' + z; zones.push(strip);
    for (let k = 0; k < 4; k++) { const i = z * 4 + k; const pz = 0.48 - k * 0.3;
      const flag = new THREE.Group(); flag.position.set(zx, 0.08, pz); flag.name = 'standin:stake' + i; g.add(flag);
      box(flag, 0.015, 0.22, 0.015, '#78350f'); box(flag, 0.09, 0.06, 0.01, '#2563eb', 0.045, 0.15, 0, 'flat');
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1, 0.18), mat('#f8fafc', { roughness: 0.6 })); b.position.set(zx, 0.08, pz); b.name = 'standin:bldg' + i; g.add(b);
      plots.push({ flag, b }); }
    const row = AMEN_K.map((k, j) => { const m = new THREE.Mesh(k === 'park' ? new THREE.ConeGeometry(0.05, 0.14, 8) : new THREE.BoxGeometry(0.06, k === 'rail' ? 0.06 : 0.1, 0.06),
      new THREE.MeshStandardMaterial({ color: AMEN_COL[k], roughness: 0.6, transparent: true, opacity: 1 })); m.position.set(zx - 0.12 + j * 0.06, 0.14, -0.7); m.name = `standin:am:${z}:${k}`; g.add(m); return m; });
    am.push(row); }
  g.userData.city = { zones, plots, am };
  paintCity(g, null);
  return g;
}
/** level (normalised, kind 'city') → the stakes / buildings per plot, the amenities per zone */
export function paintCity(g, L) {
  const B = g && g.userData && g.userData.city; if (!B) return false;
  const on = !!(L && L.kind === 'city');
  const plots = on ? L.plots : B.plots.map(() => ({ own: true, res: 0 }));
  const ps = B.plots.map((P, i) => { const p = plots[i] || { own: true, res: 0 }; P.flag.visible = p.own; P.b.visible = !p.own;
    const h = p.own ? 0 : 0.03 + Math.min(1, p.res / 5000) * 0.42; if (!p.own) setBar(P.b, 0.08, h); return p.own ? 'held' : p.res > 0 ? 'lived' : 'built'; });
  const as = B.am.map((row, z) => { const zz = on ? L.zones[z] : { am: [] }; const o = {}; row.forEach((m, j) => { const a = zz.am.find((x) => x.k === AMEN_K[j]); m.visible = !!a;
    if (a) { m.material.opacity = a.done ? 1 : 0.35; o[AMEN_K[j]] = a.done ? 'open' : 'building'; } }); return o; });
  g.userData.cityState = { plots: ps, held: ps.filter((x) => x === 'held').length, amenities: as };
  return true;
}

/* ============================================================ w23: the tanker port */
export const COM_COL = Object.freeze(['#1f2937', '#b45309', '#ca8a04', '#0891b2']);   // carry.js COM: crude / copper / wheat / LNG
function tankerPort() {
  const g = new THREE.Group(); g.name = 'standin:port';
  box(g, 1.9, 0.08, 0.7, '#94a3b8', 0, 0, -0.45, { roughness: 0.95 });   // the quay
  const water = box(g, 1.9, 0.02, 0.9, '#0f2a44', 0, 0, 0.35, { roughness: 0.3, metalness: 0.2 }); water.name = 'standin:water';
  const tanks = []; for (let i = 0; i < 16; i++) { const x = -0.8 + (i % 8) * 0.23, z = i < 8 ? -0.66 : -0.4;
    const t = cyl(g, 0.09, 0.09, 0.24, '#e2e8f0', x, 0.08, z, 16, { roughness: 0.5 }); t.name = 'standin:tank' + i; tanks.push(t); }
  const ships = []; for (let i = 0; i < 6; i++) { const s = new THREE.Group(); s.position.set(-0.75 + i * 0.3, 0.02, 0.38 + (i % 2) * 0.22); s.name = 'standin:ship' + i; g.add(s);
    const hull = box(s, 0.24, 0.07, 0.1, COM_COL[0], 0, 0, 0, { roughness: 0.6 }); box(s, 0.06, 0.07, 0.08, '#f8fafc', -0.08, 0.07, 0);
    const fl = new THREE.Group(); s.add(fl); box(fl, 0.01, 0.16, 0.01, '#292524', 0.08, 0.07, 0); box(fl, 0.06, 0.04, 0.005, GOLD, 0.11, 0.18, 0, 'flat');
    ships.push({ s, hull, fl }); }
  const posts = []; for (let c = 0; c < 4; c++) { const x = 0.42 + c * 0.13; box(g, 0.1, 0.02, 0.1, '#475569', x, 0.08, -0.1);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1, 0.06), flat(GREY)); m.position.set(x, 0.3, -0.1); m.name = 'standin:curve' + c; g.add(m); posts.push(m); }
  g.userData.port = { tanks, ships, posts };
  paintPort(g, null);
  return g;
}
/** level (normalised, kind 'port') → full / empty tanks, the moored ships, the curve posts */
export function paintPort(g, L) {
  const B = g && g.userData && g.userData.port; if (!B) return false;
  const on = !!(L && L.kind === 'port');
  const tanks = on ? Math.min(16, L.tanks) : 8; const used = on ? Math.min(tanks, L.used) : 2;
  B.tanks.forEach((t, i) => { t.visible = i < tanks; t.material.color.set(i < used ? '#f59e0b' : '#e2e8f0'); });
  const ships = on ? L.ships : [];
  const ss = B.ships.map((S, i) => { const x = ships[i]; S.s.visible = !!x; if (!x) return null; S.hull.material.color.set(COM_COL[x.c] || COM_COL[0]); S.fl.visible = !!x.offtake; return { c: x.c, offtake: !!x.offtake }; });
  const cv = on ? L.curves : [0, 1, 2, 3].map((c) => ({ c, regime: 'normal' }));
  const cs = B.posts.map((m, c) => { const k = cv[c] || { regime: 'normal' }; const h = k.regime === 'glut' ? 0.32 : k.regime === 'tight' ? 0.06 : 0.16; setBar(m, 0.1, h); m.material.color.set(k.regime === 'glut' ? GREEN : k.regime === 'tight' ? RED : GREY); return k.regime; });
  g.userData.portState = { tanks, full: used, ships: ss.filter(Boolean), curves: cs };
  return true;
}

/* ============================================================ w25: the crowned tower */
export const DIV_COL = Object.freeze({ hotels: '#ff7a59', plant: '#f97316', retail: '#e63946', energy: '#06b6d4', bank: '#475569', insure: '#4f46e5', platform: '#7c3aed' });
const DIVK = ['hotels', 'plant', 'retail', 'energy', 'bank', 'insure', 'platform'];
function towerCrown() {
  const g = new THREE.Group(); g.name = 'standin:tower';
  box(g, 1.9, 0.06, 1.6, '#26382f', 0, 0, 0, { roughness: 0.9 });
  box(g, 0.5, 1.5, 0.5, '#0f172a', 0, 0.06, -0.15, { roughness: 0.25, metalness: 0.5 });
  // 60 floors: one instanced strip each, the lit ones gold; the dark ones stay dark glass
  const fl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.52, 0.016, 0.52), flat('#ffffff'), 60); const o = new THREE.Object3D();
  for (let i = 0; i < 60; i++) { o.position.set(0, 0.08 + i * 0.024, -0.15); o.updateMatrix(); fl.setMatrixAt(i, o.matrix); fl.setColorAt(i, new THREE.Color('#1e293b')); } fl.name = 'standin:floors'; g.add(fl);
  const crown = new THREE.Group(); crown.name = 'standin:crown'; crown.position.set(0, 1.56, -0.15); g.add(crown);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; const sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 6), mat(GOLD, { metalness: 0.7, roughness: 0.3 })); sp.position.set(Math.cos(a) * 0.19, 0.11, Math.sin(a) * 0.19); crown.add(sp); }
  box(crown, 0.46, 0.05, 0.46, GOLD, 0, 0, 0, { metalness: 0.7, roughness: 0.3 });
  const divs = DIVK.map((k, i) => { const a = Math.PI * (0.15 + (i / 6) * 0.7); const d = new THREE.Group(); d.position.set(Math.cos(a) * 0.72, 0.06, 0.25 + Math.sin(a) * 0.45 - 0.2); d.name = 'standin:div:' + k; g.add(d);
    box(d, 0.2, 0.16 + (i % 3) * 0.05, 0.16, DIV_COL[k], 0, 0, 0, { roughness: 0.6 });
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 6), flat(GOLD)); const dx = -d.position.x, dz = -0.15 - d.position.z; const len = Math.hypot(dx, dz);
    cable.scale.y = len; cable.position.set(dx / 2, 0.22, dz / 2); cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, 0, dz / len)); d.add(cable);
    const fence = new THREE.Group(); d.add(fence); for (const [x, z] of [[-0.13, 0], [0.13, 0], [0, -0.11], [0, 0.11]]) box(fence, x ? 0.015 : 0.28, 0.08, z ? 0.015 : 0.24, '#a8a29e', x, 0, z);
    return { d, cable, fence }; });
  g.userData.apex = { fl, divs };
  paintApex(g, null);
  return g;
}
/** level (normalised, kind 'apex') → the lit floors, the division blocks with their cable or fence */
export function paintApex(g, L) {
  const B = g && g.userData && g.userData.apex; if (!B) return false;
  const on = !!(L && L.kind === 'apex');
  const floors = on ? L.floors : 30; const lit = new THREE.Color('#fbbf24'), dark = new THREE.Color('#1e293b');
  for (let i = 0; i < 60; i++) B.fl.setColorAt(i, i < floors ? lit : dark); if (B.fl.instanceColor) B.fl.instanceColor.needsUpdate = true;
  const ds = {}; B.divs.forEach((D, i) => { const x = on ? L.divs[i] : { gone: false, gtd: false }; const show = !!x && !x.gone; D.d.visible = show; D.cable.visible = show && !!x.gtd; D.fence.visible = show && !x.gtd;
    ds[DIVK[i]] = !x ? 'none' : x.gone ? 'gone' : x.gtd ? 'cable' : 'fence'; });
  g.userData.apexState = { floors, divs: ds };
  return true;
}

/** The four model keys, built in every world (unique names: no other world has a .glb for them). */
export const W2125 = Object.freeze({ boardroom_table: boardroomTable, masterplan_hill: masterplanHill, tanker_port: tankerPort, tower_crown: towerCrown });
