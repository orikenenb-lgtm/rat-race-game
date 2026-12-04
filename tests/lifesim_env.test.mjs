// מסלול חיים — Node suite of the room environments (js/lifesim/view3d/env-home.js, env-flat.js, room-env.js, stage-room.js),
// of the work and Lisbon environments that play on the same stage (env-cafe.js, env-meet.js, env-office.js, env-lisbon.js)
// and of their shipped assets. No browser, no three.js: data, navigation and files.
//   node tests/lifesim_env.test.mjs
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createNav } from '../js/lifesim/view3d/nav.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'); const read = (f) => readFileSync(join(ROOT, f), 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const glbJson = (buf) => JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
const strip = (src) => src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');

/* The environment modules import three.js through kit.js. In Node the specifier 'three' does not resolve, so the modules are
   loaded through a loader hook that maps it (and three/addons/*) to a stub: the data, the navigation rectangles and the
   scene views — everything this suite checks — never call into three. */
const { register } = await import('node:module');
register('data:text/javascript,' + encodeURIComponent(`
  const STUB = 'data:text/javascript,' + encodeURIComponent("const P = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : P), construct: () => P, apply: () => P }); export default P; export const Color = P, Matrix4 = P, Quaternion = P, Vector3 = P, Euler = P, Group = P, Mesh = P, BufferGeometry = P, BufferAttribute = P, MeshBasicMaterial = P, MeshStandardMaterial = P, CanvasTexture = P, PlaneGeometry = P, BoxGeometry = P, CylinderGeometry = P, ConeGeometry = P, SphereGeometry = P, InstancedMesh = P, AdditiveBlending = 2, SRGBColorSpace = 'srgb', DoubleSide = 2, mergeGeometries = P, GLTFLoader = P;");
  export async function resolve(spec, ctx, next) { if (spec === 'three' || spec.startsWith('three/addons/')) return { url: STUB, shortCircuit: true }; return next(spec, ctx); }
`));
const { HOME, DRESSINGS: HOME_DRESS } = await import('../js/lifesim/view3d/env-home.js');
const { FLAT, DRESSINGS: FLAT_DRESS } = await import('../js/lifesim/view3d/env-flat.js');
const { ENV_IDS, BACKGROUND_IDS, VARIANT_IDS, homeView, flatView } = await import('../js/lifesim/view3d/env-views.js');
const { roomNav, roomItems, roomProps, footRect } = await import('../js/lifesim/view3d/room-env.js');
const TIERS = ['low', 'medium', 'high'];
// [life-env2] the four environments that arrive at the stage as data (opts.def)
const { ENV2_IDS, ENV2 } = await import('../js/lifesim/view3d/env-views-more.js');
const DEF2 = {}; for (const id of ENV2_IDS) DEF2[id] = (await import('../js/lifesim/view3d/' + ENV2[id].mod.slice(2))).DEF;
const ENVS = [[HOME, HOME_DRESS, (d, o) => homeView({ background: d, ...o }), ['f', 'm', null].map((g) => ({ parent: g }))], [FLAT, FLAT_DRESS, (d, o) => flatView({ variant: d, ...o }), [{ friend: false }, { friend: true }, { friend: true, g: 'f' }]],
  ...ENV2_IDS.map((id) => [DEF2[id], DEF2[id].DRESSINGS, (d, o) => ENV2[id].view({ ...o, variant: d }), [{ who: 'none' }, { who: ENV2[id].whoDefault }]])];
const OLD = new Set([HOME, FLAT]);

// --- ids and the pieces every environment must name (the stage reads exactly these)
ok(HOME.id === 'home-room' && FLAT.id === 'flat-first' && ENV_IDS.join() === 'home-room,flat-first', 'the two environments are selected by place.env: home-room, flat-first');
ok(!/\bimport\b/.test(strip(read('js/lifesim/view3d/env-views.js'))) && !/from '\.\/(stage-room|env-home|env-flat|kit|room-env)\.js'/.test(read('js/lifesim/view3d/qa-env.js')) && /import\(STAGE_MOD\)/.test(read('js/lifesim/view3d/qa-env.js')), 'the views import nothing, and the QA page reaches the stage (and three.js) by dynamic import only — the plain view needs no 3D code');
ok(BACKGROUND_IDS.join() === 'rich,middle,poor' && BACKGROUND_IDS.every((b) => read('js/lifesim/content/openings.js').includes(`id: '${b}'`)), 'the three dressings of the home are the background ids of content/openings.js (rich, middle, poor)');
ok(VARIANT_IDS.join() === 'moving-in,settled', 'the flat has two dressings by place.variant');
ok(ENV2_IDS.join() === 'work-cafe,meet-room,office-open,lisbon-street,home-new' &&   /* [ch7] home-new */ ENV2_IDS.every((id) => DEF2[id] && DEF2[id].id === id && existsSync(join(ROOT, 'js/lifesim/view3d', ENV2[id].mod))), 'the new environments are selected by place.env: work-cafe, meet-room, office-open, lisbon-street, home-new — each one a module that exports DEF');
ok(!/\bimport\b/.test(strip(read('js/lifesim/view3d/env-views-more.js'))) && !/from '\.\/(env-cafe|env-meet|env-office|env-lisbon|work-kit|street-env)\.js'/.test(read('js/lifesim/view3d/qa-env.js') + read('js/lifesim/view3d/stage-room.js') + read('js/lifesim/view3d/room-env.js')), 'their views import nothing, and neither the QA page nor the stage nor the builder imports them statically: a room never pays for the café');
ok(/let DEF = O\.def \|\| null;/.test(read('js/lifesim/view3d/stage-room.js')) && !/^import .*env-(home|flat|cafe|meet|office|lisbon)\.js/m.test(read('js/lifesim/view3d/stage-room.js')) && /import\(E2\.mod\)/.test(read('js/lifesim/view3d/qa-env.js')), 'the stage takes such an environment as opts.def; the QA page fetches its module next to the stage');
ok(ENV2_IDS.every((id) => ['m', 'f', 'n'].every((f) => ENV2[id].hero(f) === 'hero-' + f + (id === 'lisbon-street' || id === 'home-new' ? '-30' : ''))), 'the player on the Lisbon street and in the home of chapter 7 is the aged hero of the same form (hero-m-30 / hero-f-30 / hero-n-30); elsewhere the hero as before');
for (const [DEF, DRESS] of ENVS) {
  for (const k of ['SIZE', 'NAV', 'OPENINGS', 'FILES', 'ITEMS', 'ANCHORS', 'NPC', 'ENTRY', 'CAMERAS', 'CAMERA_BOX', 'LIGHT', 'HINT', 'DRESSINGS', 'dressOf']) ok(DEF[k] != null, `${DEF.id}: has ${k}`);
  if (!DEF.outdoor) ok(DEF.OPENINGS.some((o) => o.kind === 'door') && DEF.OPENINGS.some((o) => o.kind === 'window'), `${DEF.id}: a door and a window`);
  else ok(typeof DEF.SHELL === 'function' && DEF.NAV.walk && DEF.STREET && !DEF.OPENINGS.length, `${DEF.id}: an outdoor place — its own ground and fronts (DEF.SHELL), its own walking rectangle`);
  ok(Object.keys(DEF.ANCHORS).length >= 6 && Object.keys(DEF.ANCHORS).length <= 7, `${DEF.id}: ${Object.keys(DEF.ANCHORS).length} interaction anchors (5–7 asked)`);
  ok(DEF.dressOf({ place: {} }) === Object.values(DRESS).find((d) => d === DEF.dressOf(null)) && DEF.dressOf({ place: { background: 'zzz', variant: 'zzz' } }) === DEF.dressOf(null), `${DEF.id}: an unknown or missing dressing falls back to the default one`);
  // the light is the shop's inside light (stage.js STAGE_LIGHTS.interior), apart from the exposure
  const shop = /interior: \{ bg: (0x[0-9a-f]+), exposure: [\d.]+, hemi: \[(0x[0-9a-f]+), (0x[0-9a-f]+), ([\d.]+)\], key: \[(0x[0-9a-f]+), ([\d.]+), \[([\d., -]+)\]\], fill: \[(0x[0-9a-f]+), ([\d.]+), \[([\d., -]+)\]\]/.exec(read('js/lifesim/view3d/stage.js'));
  const L = DEF.LIGHT, mine = [L.bg, L.hemi[0], L.hemi[1], L.hemi[2], L.key[0], L.key[1], L.key[2].join(), L.fill[0], L.fill[1], L.fill[2].join()].map(String);
  if (DEF.outdoor) ok(shop && L.name === 'lisbon-evening' && L.key[0] !== Number(shop[5]) && L.key[2][0] < 0 && L.key[2][1] < 7 && L.bg !== Number(shop[1]) && L.shadow >= 8 && L.exposure >= 1 && L.exposure <= 1.1, `${DEF.id}: its own light — a low warm sun from the west (key ${L.key[0].toString(16)}, height ${L.key[2][1]}), a sky of its own, not the shop street's`);
  else ok(shop && mine.join('|') === [Number(shop[1]), Number(shop[2]), Number(shop[3]), Number(shop[4]), Number(shop[5]), Number(shop[6]), shop[7].replace(/\s/g, ''), Number(shop[8]), Number(shop[9]), shop[10].replace(/\s/g, '')].map(String).join('|') && L.exposure >= 1 && L.exposure <= 1.1, `${DEF.id}: lit like the shop's inside (same sky, key and fill; exposure ${L.exposure})`);
  // the camera: fixed frames outside the missing south wall, the room frame follows the character sideways
  const B = DEF.CAMERA_BOX, C = DEF.CAMERAS.room;
  ok(B[2] >= 0.5 && B[1] >= 1.6 && C.dir[2] > 0 && C.dir[1] > 0 && C.follow > 0 && C.followMax > 0 && C.followMax <= (DEF.outdoor ? 2.5 : 0.8) && DEF.CAMERAS.talk && DEF.CAMERAS.arrive, `${DEF.id}: the camera stays south of the room (z ≥ ${B[2]}), above head height, and follows sideways by at most ${C.followMax} m`);
  const ang = Math.atan2(C.dir[1], Math.hypot(C.dir[0], C.dir[2])) * 180 / Math.PI; ok(ang > (DEF.outdoor ? 5 : 18) && ang < 35,   // [life-env3] the street is looked at along the ground (its fronts and the sky above them are the picture)
    `${DEF.id}: it looks INTO the room (${ang.toFixed(0)}° above the horizontal), not down onto it`);
}

// --- per dressing: items inside the room, no two pieces of furniture in each other, the walking area, the anchors
const overlap = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0.02 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.02;
for (const [DEF, DRESS, mkView, casts] of ENVS) {
  const { w, d, h } = DEF.SIZE;
  for (const dress of Object.values(DRESS)) {
    const tag = `${DEF.id} / ${dress.id}`, items = roomItems(DEF, dress), solid = items.filter((it) => it.foot);
    ok(new Set(items.map((it) => it.key)).size === items.length, `${tag}: item keys are unique`);
    ok(items.every((it) => (DEF.outdoor && !it.foot) || (Math.abs(it.at[0]) <= w / 2 && it.at[1] <= 0 && it.at[1] >= -d && (it.y || 0) < h)), `${tag}: every item stands inside the ${DEF.outdoor ? 'square (fronts and the far tram stand behind it, without a footprint)' : 'room'}`);
    ok(solid.every((it) => { const r = footRect(it); return r[0] >= -w / 2 - 0.02 && r[2] <= w / 2 + 0.02 && r[1] >= -d - 0.02 && r[3] <= 0.06; }), `${tag}: no footprint goes through a wall (${solid.filter((it) => { const r = footRect(it); return !(r[0] >= -w / 2 - 0.02 && r[2] <= w / 2 + 0.02 && r[1] >= -d - 0.02 && r[3] <= 0.06); }).map((it) => it.key)})`);
    const clash = []; for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) if (overlap(footRect(solid[i]), footRect(solid[j]))) clash.push(solid[i].key + '×' + solid[j].key);
    ok(!clash.length, `${tag}: no two pieces of furniture stand in each other (${clash})`);
    ok(items.filter((it) => it.prop).every((it) => DEF.FILES[it.prop]), `${tag}: every prop an item names is in FILES`);
    // nobody may stand in a doorway that is blocked, and the door is not behind furniture
    for (const o of DEF.OPENINGS.filter((q) => q.kind === 'door')) ok(!solid.some((it) => { const r = footRect(it); return r[1] < -d + 0.7 && r[0] < o.x + o.w / 2 && r[2] > o.x - o.w / 2; }), `${tag}: nothing stands in front of the door`);
    for (const npcState of ['none', 'stand', 'sit']) {
      const T = DEF.NPC, p = npcState === 'sit' ? T.seat.at : T.spot.pos, extra = npcState === 'none' ? [] : [[p[0] - 0.12, p[1] - 0.12, p[0] + 0.12, p[1] + 0.12]];
      const N = roomNav(DEF, dress, extra), nav = createNav(N), floor = createNav({ ...N, radius: N.radius - 0.07, walk: N.walk.map((r) => [r[0] - 0.07, r[1] - 0.07, r[2] + 0.07, r[3] + 0.07]) }), t2 = `${tag} (other person: ${npcState})`;
      ok(nav.cells() > 60, `${t2}: ${nav.cells()} walkable grid cells`);
      for (const [name, e] of Object.entries(DEF.ENTRY)) ok(nav.walkable(e.pos[0], e.pos[1]), `${t2}: the entry spot "${name}" is on the floor`);
      const from = DEF.ENTRY.inside.pos, bad = [];
      for (const [name, A] of Object.entries(DEF.ANCHORS)) {
        if (A.npc && npcState !== 'stand') continue;
        if (!nav.walkable(A.stand[0], A.stand[1])) { bad.push(name + ': its standing spot is not floor'); continue; }
        for (const start of [from, DEF.ENTRY.door.pos]) { const path = nav.path(start, A.stand); if (!path || Math.hypot(path[path.length - 1][0] - A.stand[0], path[path.length - 1][1] - A.stand[1]) > 0.01) bad.push(name + ': no way to it'); }
        if (A.pos[1] < 0.3 || A.pos[1] > h || Math.abs(A.pos[0]) > w / 2 + 0.01 || A.pos[2] > 0 || A.pos[2] < -d - 0.01) bad.push(name + ': the marker is outside the room');
        if (A.seat) {
          // the step onto a seat: short, and it starts on floor; the seat itself is a piece of furniture right behind the sitter
          const step = Math.hypot(A.seat.at[0] - A.stand[0], A.seat.at[1] - A.stand[1]), bx = A.seat.at[0] - Math.sin(A.seat.face) * 0.38, bz = A.seat.at[1] - Math.cos(A.seat.face) * 0.38;
          if (step > 1.0) bad.push(name + `: the step to the seat is ${step.toFixed(2)} m`);
          if (!solid.some((it) => { const r = footRect(it); return bx > r[0] - 0.06 && bx < r[2] + 0.06 && bz > r[1] - 0.06 && bz < r[3] + 0.06; })) bad.push(name + ': nothing to sit on behind the seat spot');
        }
      }
      ok(!bad.length, `${t2}: every anchor can be reached from both entry spots, and its seat is real (${bad})`);
      // every pair of anchors: one can walk from each to each (no anchor in a pocket)
      const names = Object.keys(DEF.ANCHORS).filter((n) => !DEF.ANCHORS[n].npc || npcState === 'stand'); let pairs = 0, missing = 0;
      for (const a of names) for (const b of names) if (a !== b) { pairs++; if (!nav.path(DEF.ANCHORS[a].stand, DEF.ANCHORS[b].stand)) missing++; }
      ok(missing === 0, `${t2}: ${pairs} anchor-to-anchor walks, all possible`);
      ok(Object.values(DEF.ANCHORS).filter((A) => !A.npc || npcState === 'stand').every((A) => floor.walkable(A.stand[0], A.stand[1])), `${t2}: the collision floor agrees with the planning grid at every standing spot`);
      if (npcState !== 'none') { const way = createNav(roomNav(DEF, dress, [])).path(T.spot.pos, T.seat.stand); ok(way && createNav(roomNav(DEF, dress, [])).walkable(T.spot.pos[0], T.spot.pos[1]), `${t2}: the other person stands on the floor and can walk to their seat`); }
    }
    // the other person's seat is a real seat too
    { const s = DEF.NPC.seat, bx = s.at[0] - Math.sin(s.face) * 0.38, bz = s.at[1] - Math.cos(s.face) * 0.38; ok(solid.some((it) => { const r = footRect(it); return bx > r[0] - 0.06 && bx < r[2] + 0.06 && bz > r[1] - 0.06 && bz < r[3] + 0.06; }), `${tag}: the other person's seat has furniture behind it`); }
    // the markers' own rule data: anchors are not on top of each other in the room (the layout then keeps buttons ≥ 48 px apart on screen)
    const A = Object.entries(DEF.ANCHORS); let near = [];
    for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const dd = Math.hypot(A[i][1].pos[0] - A[j][1].pos[0], A[i][1].pos[1] - A[j][1].pos[1], A[i][1].pos[2] - A[j][1].pos[2]); if (dd < 0.55) near.push(`${A[i][0]}–${A[j][0]} ${dd.toFixed(2)} m`); }
    ok(!near.length, `${tag}: no two markers are anchored within 0.55 m of each other (${near})`);

    // the scene view of the QA page: every point is an entry of actions, on an anchor that exists (accessible parity)
    for (const c of casts) {
      const v = mkView(dress.id, c), ids = new Set(v.actions.map((a) => a.id));
      ok(v.place.env === DEF.id && DEF.dressOf(v) === dress, `${tag}: the view names the environment and this dressing`);
      ok(v.points.every((p) => ids.has(p.action) && DEF.ANCHORS[p.anchor] && ['talk', 'inspect', 'paper', 'offer', 'consult', 'exit'].includes(p.kind)), `${tag}: every 3D point is an entry of SceneView.actions on a known anchor`);
      ok(v.actions.every((a) => v.points.some((p) => p.action === a.id)) && v.points.length === v.actions.length, `${tag}: and every action has its point (${v.actions.length} actions, ${v.points.length} points)`);
      ok(v.actions.filter((a) => a.exit && a.type === 'leave' && !a.confirm && !a.cost.money && !a.cost.days).length === 1, `${tag}: one free way out`);
      ok(v.actions.every((a) => /[֐-׿]/.test(a.label)) && v.points.every((p) => p.label === v.actions.find((a) => a.id === p.action).label), `${tag}: Hebrew labels, the same on the point and in the list`);
      ok((v.cast.length === 1) === v.points.some((p) => DEF.ANCHORS[p.anchor].npc) && v.points.length >= 5 && v.points.length <= 7, `${tag}: ${v.points.length} points; the talk point exists exactly when somebody is there`);
    }
    // props per tier: low downloads none; medium a subset of high; every file exists
    const per = Object.fromEntries(TIERS.map((t) => [t, roomProps(DEF, dress, t)]));
    ok(per.low.length === 0 && per.medium.length > 0 && per.medium.every((p) => per.high.some((q) => q[0] === p[0])) && per.high.length > per.medium.length, `${tag}: props — low 0, medium ${per.medium.length}, high ${per.high.length}`);
    ok(per.high.every((p) => existsSync(join(ROOT, p[1]))), `${tag}: every prop file is in the repository`);
    const bytes = (t) => per[t].reduce((a, p) => a + statSync(join(ROOT, p[1])).size, 0);
    ok(bytes('medium') <= (DEF.outdoor ? 960 : 900) * 1024, `${tag}: medium props ${bytes('medium')} bytes (≤ ${DEF.outdoor ? 960 : 900} KB, so the tier stays inside 4 MB); high ${bytes('high')}`);
    ok((dress.signs || []).every((s) => /[֐-׿]/.test(s[0])), `${tag}: labels drawn in the engine are Hebrew (${(dress.signs || []).map((s) => s[0]).join(', ')})`);
  }
}
// the three home dressings differ in what the brief asks: furniture count, wall condition, clutter
{ const n = (id) => roomItems(HOME, HOME_DRESS[id]).filter((it) => it.foot).length, keys = (id) => roomItems(HOME, HOME_DRESS[id]).map((it) => it.key);
  ok(n('rich') > n('middle') && keys('rich').includes('bookshelf') && !keys('poor').includes('rug') && !keys('poor').includes('nightstand') && keys('poor').includes('storage'), `home: furniture differs by background (pieces with a footprint: rich ${n('rich')}, middle ${n('middle')}, poor ${n('poor')})`);
  ok(HOME_DRESS.poor.marks.some((m) => m[7] === 'soft') && !HOME_DRESS.rich.marks.some((m) => m[7] === 'soft') && HOME_DRESS.rich.marks.every((m) => m[6] != null), 'home: wall condition differs (a damp stain and a patch only in the struggling home; framed pictures in the well-off one)');
  for (const id of BACKGROUND_IDS) ok(['bed', 'desk', 'chair', 'wardrobe', 'laptop', 'backpack'].every((k) => keys(id).includes(k)), `home / ${id}: bed, desk, chair, wardrobe, laptop and backpack are there in every background`); }

// --- shipped assets: every room prop and the three new cast members
const RD = 'assets/lifesim/rooms/', files = readdirSync(join(ROOT, RD)).filter((n) => n.endsWith('.glb'));
const named = new Set([...Object.values(HOME.FILES), ...Object.values(FLAT.FILES), ...Object.values(DEF2['home-new'].FILES)].map((f) => f.file));   // [ch7] home-new names rooms props too
ok(files.every((f) => named.has(RD + f)), `no room prop is shipped that no environment names (${files.filter((f) => !named.has(RD + f))})`);
ok([...named].every((f) => existsSync(join(ROOT, f))), 'every named prop file exists');
const A = read('docs/life-sim/ASSETS.md');
function integrity(tag, buf, maxBytes, tex) {
  const j = glbJson(buf), used = new Set(); for (const m of j.meshes || []) for (const pr of m.primitives) { used.add(pr.indices); for (const a of Object.values(pr.attributes)) used.add(a); } for (const sk of j.skins || []) used.add(sk.inverseBindMatrices);
  for (const an of j.animations || []) for (const sm of an.samplers) { used.add(sm.input); used.add(sm.output); }
  const views = new Set((j.accessors || []).map((a) => a.bufferView)); for (const im of j.images || []) views.add(im.bufferView);
  ok(buf.readUInt32LE(0) === 0x46546c67 && buf.readUInt32LE(4) === 2 && buf.length <= maxBytes, `${tag}: binary glTF 2.0, ${buf.length} bytes (≤ ${maxBytes})`);
  ok((j.accessors || []).every((_, i) => used.has(i)) && (j.bufferViews || []).every((_, i) => views.has(i)), `${tag}: no orphaned accessor and no orphaned buffer view (${(j.accessors || []).length} accessors)`);
  ok(!(j.extensionsUsed || []).some((e) => /draco|meshopt/i.test(e)), `${tag}: nothing that needs a decoder`);
  if (tex) { ok((j.images || []).length === 1 && j.images[0].mimeType === 'image/webp' && (j.extensionsRequired || []).includes('KHR_mesh_quantization'), `${tag}: one WebP texture, quantised (KHR_mesh_quantization required)`);
    const v = j.bufferViews[j.images[0].bufferView], bin = buf.subarray(20 + buf.readUInt32LE(12) + 8), img = bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), i = img.indexOf('VP8');   // WebP: read the canvas size from the VP8 / VP8L / VP8X chunk
    const kind = img.subarray(i, i + 4).toString('latin1'), wpx = kind === 'VP8X' ? 1 + img.readUIntLE(i + 12, 3) : kind === 'VP8L' ? 1 + (img.readUInt32LE(i + 9) & 0x3fff) : img.readUInt16LE(i + 14) & 0x3fff;
    ok(wpx === tex, `${tag}: its texture is ${wpx}² (wanted ${tex}²)`); }
  return j;
}
for (const f of files) {
  const buf = readFileSync(join(ROOT, RD + f)), j = integrity(RD + f, buf, 320 * 1024, 512);
  ok(j.meshes.length === 1 && !j.animations && !j.skins, `${f}: one mesh, no animation, no skin`);
  const acc = j.accessors[j.meshes[0].primitives[0].attributes.POSITION]; ok(Math.abs(acc.min[1]) < 0.02 && Math.abs(acc.min[0] + acc.max[0]) < 0.06 && Math.abs(acc.min[2] + acc.max[2]) < 0.06, `${f}: pivot at the base centre (min y ${acc.min[1].toFixed(3)})`);
  ok(A.includes(f), `ASSETS.md names ${f}`);
}
// [life-env2] the props of the work and Lisbon environments: every shipped file is named by an environment, and is whole
{ const named2 = new Set(ENV2_IDS.flatMap((id) => Object.values(DEF2[id].FILES).map((f) => f.file)));
  ok([...named2].every((f) => existsSync(join(ROOT, f))), 'every prop file the new environments name exists');
  for (const [dir, max] of [['assets/lifesim/work/', 320], ['assets/lifesim/lisbon/', 600]]) {
    const list = readdirSync(join(ROOT, dir)).filter((n) => n.endsWith('.glb'));
    ok(list.length > 0 && list.every((f) => named2.has(dir + f)), `${dir}: no prop is shipped that no environment names (${list.filter((f) => !named2.has(dir + f))})`);
    for (const f of list) {
      const buf = readFileSync(join(ROOT, dir + f)), j = integrity(dir + f, buf, max * 1024, 512);
      ok(j.meshes.length === 1 && !j.animations && !j.skins, `${f}: one mesh, no animation, no skin`);
      const acc = j.accessors[j.meshes[0].primitives[0].attributes.POSITION]; ok(Math.abs(acc.min[1]) < 0.02 && Math.abs(acc.min[0] + acc.max[0]) < 0.06 && Math.abs(acc.min[2] + acc.max[2]) < 0.06, `${f}: pivot at the base centre (min y ${acc.min[1].toFixed(3)})`);
      ok(A.includes(f), `ASSETS.md names ${f}`);
    }
  } }
const CD = 'assets/lifesim/cast/', want = { high: ['', 22000, 1024, 1.3], medium: ['-md', 14000, 1024, 1.0], low: ['-lo', 8000, 512, 0.55] };
const charSrc = read('js/lifesim/view3d/character.js');
for (const id of ['parent-f', 'parent-m', 'friend-m', 'friend-f', 'manager-f', 'cafe-manager-f', 'mentor-m', 'colleague-m', 'local-m', 'partner-f', 'partner-m', 'buyer-m', 'hero-m-30', 'hero-f-30', 'hero-n-30']) {
  ok(new RegExp(`'${id}': \\{ role: '(parent|friend|manager|mentor|colleague|local|partner|buyer|player)'`).test(charSrc), `${id} is in CAST`);
  const man = JSON.parse(read(CD + id + '.json')), ab = readFileSync(join(ROOT, CD + id + '-anims.glb')), aj = integrity(CD + id + '-anims.glb', ab, 400 * 1024, 0);
  ok(man.id === id && man.animations.bytes === ab.length && man.animations.sha256 === createHash('sha256').update(ab).digest('hex'), `${id}: the tracks are the file the manifest describes`);
  ok(!aj.meshes && !aj.images && !aj.skins, `${id}-anims.glb: tracks only`);
  const names = aj.animations.map((a) => a.name);
  ok(['idle', 'walk', 'sit_down', 'sit_idle', 'stand_up', 'talk', 'listen', 'wave'].every((n) => names.includes(n)), `${id}: has the clips the rooms use — idle, walk, sitting, talk, listen, wave (${names.length} clips)`);
  ok(man.animations.clips.walk.rootMotion === false && man.animations.clips.walk.speedMps > 0.4 && man.animations.clips.walk.speedMps < 0.9 && man.heightM > 1.5 && man.heightM < 1.9, `${id}: ${man.heightM} m tall, walk ${man.animations.clips.walk.speedMps} m/s, no root motion`);
  for (const [tier, [suffix, tris0, tex, mbMax]] of Object.entries(want)) {
    const tris = tier === 'low' && id === 'cafe-manager-f' ? 6500 : tris0;   // [life-rc] this entry's low tier is cut to 6,500 triangles (--lo-tris) to keep the café's low download ≤ 2.5 MiB
    const tb = readFileSync(join(ROOT, CD + id + suffix + '.glb')), t = man.tiers[tier], tj = integrity(`${id} ${tier}`, tb, mbMax * 1048576, tex);
    ok(t.bytes === tb.length && t.sha256 === createHash('sha256').update(tb).digest('hex') && Math.abs(t.triangles - tris) <= 60 && !tj.animations, `${id} ${tier}: ${t.triangles} triangles, ${tb.length} bytes, as the manifest says, no animation inside`);
  }
  ok(A.includes(id), `ASSETS.md names ${id}`);
}
// --- download budget, from the files (the browser suite measures the same on the wire): three.js + code + player + other person + props
{ const size = (f) => statSync(join(ROOT, f)).size, code = ['vendor/three/build/three.module.min.js', 'vendor/three/examples/jsm/loaders/GLTFLoader.js', 'vendor/three/examples/jsm/utils/BufferGeometryUtils.js', 'vendor/three/examples/jsm/utils/SkeletonUtils.js',
    ...['stage-room', 'room-env', 'room-kit', 'env-home', 'env-flat', 'env-views', 'env-views-more', 'kit', 'nav', 'anim', 'character', 'quality', 'qa-env', 'qa-boot', 'labels'].map((n) => `js/lifesim/view3d/${n}.js`)].reduce((a, f) => a + size(f), 0);
  const suffix = { low: '-lo', medium: '-md', high: '' };
  for (const [DEF, DRESS] of ENVS) for (const dress of Object.values(DRESS)) for (const [tier, limit] of [['low', 2.5], ['medium', 4.0]]) {
    // [life-env2] a new environment also downloads its own module, the work kit and (the street) street-env.js; its people are its own
    const E = ENV2[DEF.id], more = E ? ['work-kit', E.mod.slice(2, -3), ...(DEF.outdoor ? ['street-env'] : [])].reduce((a, n) => a + size(`js/lifesim/view3d/${n}.js`), 0) : 0;
    // [life-rc] the home with each parent, the flat with each friend (int: friend-f), a new environment with its own person
    for (const other of DEF === HOME ? ['parent-f', 'parent-m'] : DEF === FLAT ? ['friend-m', 'friend-f'] : DEF.id === 'meet-room' ? [DEF.NPC.castOf(null), 'partner-f', 'partner-m', 'buyer-m', 'realtor-f', 'manager-f', 'local-m', 'colleague-m'] : DEF.id === 'work-cafe' ? [DEF.NPC.castOf(null), 'employee-f', 'employee-m', 'customer-f'] : [DEF.NPC.castOf(null)]) {   // [life-ch] the partner of chapter 4 sits in the meeting room

    const cast = [E ? E.hero('n') : 'hero-n', other].reduce((a, id) => a + size(CD + id + suffix[tier] + '.glb') + size(CD + id + '-anims.glb') + size(CD + id + '.json'), 0);
    const props = roomProps(DEF, dress, tier).reduce((a, p) => a + size(p[1]), 0), total = (code + more + cast + props) / 1048576;
    ok(total <= limit, `${DEF.id} / ${dress.id} ${tier} with ${other}: ${total.toFixed(2)} MiB of files (code ${((code + more) / 1048576).toFixed(2)}, cast ${(cast / 1048576).toFixed(2)}, props ${(props / 1048576).toFixed(2)}) ≤ ${limit} MiB`);
  } } }

// --- the code keeps the rules of the view (as tests/lifesim_view3d.test.mjs checks them for the shop's files)
for (const f of ['stage-room', 'room-env', 'room-kit', 'env-home', 'env-flat', 'env-views', 'qa-env', 'env-views-more', 'work-kit', 'street-env', 'env-cafe', 'env-meet', 'env-office', 'env-lisbon']) {
  const src = strip(read(`js/lifesim/view3d/${f}.js`));
  ok(!/\b(dispatch|sceneView|boardView|Math\.random|Date\.now)\b/.test(src), `${f}.js never touches the game, wall-clock time or Math.random`);
  ok(!/\b(fetch|XMLHttpRequest|localStorage|sessionStorage|indexedDB)\b/.test(src), `${f}.js makes no network call of its own and touches no storage`);
}
ok(/export function createStage\(host, opts = \{\}\)/.test(read('js/lifesim/view3d/stage-room.js')) && /export function createStage\(host, opts = \{\}\)/.test(read('js/lifesim/view3d/stage.js')), 'stage-room.js exports createStage(host, opts) — the signature of stage.js');
{ const api = (f) => { const s = read(f); return ['sync(view, flow)', 'enter()', 'exit()', 'goTo(actionId)', 'usePoint, tapGround', 'setReducedMotion(v)', 'pause(on)', 'where()', 'stats()', 'dispose()'].filter((m) => !s.includes(m)); };
  ok(!api('js/lifesim/view3d/stage-room.js').length && !api('js/lifesim/view3d/stage.js').length, `both stages offer the same calls (${api('js/lifesim/view3d/stage-room.js')})`); }
ok(!/stage-room|env-home|env-flat|room-env|env-cafe|env-meet|env-office|env-lisbon|env-views-more|work-kit|street-env/.test(read('js/lifesim/view3d/stage.js') + read('js/lifesim/ui/views/scene.js') + read('js/lifesim/game.js') + read('life.html')), 'nothing of the game is wired to the room environments yet (stage.js, ui/views/scene.js, game.js, life.html are untouched)');
ok(/lifesim: false/.test(read('js/flags.js')) || /lifesim['"]?\s*:\s*false/.test(read('js/flags.js')), 'the flag lifesim is off by default');
ok(/has\('env'\)/.test(read('js/lifesim/view3d/qa-boot.js')) && /flag\('lifesim'\) !== true/.test(read('js/lifesim/view3d/qa-boot.js')), 'the QA gate opens an environment only behind the flag');

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
