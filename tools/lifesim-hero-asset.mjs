#!/usr/bin/env node
// מסלול חיים — build the run-time character files (docs/life-sim/ASSETS.md).
//
//   LIFESIM_TOOLS=<dir with node_modules> node tools/lifesim-hero-asset.mjs <dir with rigged.glb + one GLB per clip> [--keep-mouth] [--inspect]
//
// Source (NOT in the repository): the hero skinned to Meshy's 24-bone biped skeleton (`rigged.glb`) and ten library clips,
// each delivered as a whole copy of the model with one animation (idle, walk, sit_idle, stand_to_sit, sit_to_stand, chat,
// listen, phone, agree, confused — about 6.5 MB each). The base mesh is still the MakeHuman character of the first build.
// Needs (never installed by this script): @gltf-transform/core, /extensions, /functions 4.x and sharp in $LIFESIM_TOOLS.
// Writes assets/lifesim/hero/hero.glb (1024² skin), hero-lo.glb (512² skin), hero-anims.glb (ONLY the animation tracks of
// the ten clips — no mesh, no texture) and hero.json (what was done, sizes, SHA-256, what was measured on every clip).
//
// The model — every step is lossless for the look unless marked LOSSY:
//   1. materials: eyebrows and eyelashes are alpha cards (BLEND, double sided); hair, polo and trousers stay double sided
//      (collar, hem and locks are sheets); everything else OPAQUE and single sided.
//   2. textures that carry nothing: hair, polo and trousers are a flat image (the colour is the material's factor) → removed.
//      The shoe texture is a black leather shoe, the chosen look is an off-white shoe → removed (LOSSY: no stitching).
//   3. eyes: the outer cornea shell maps to a transparent texel → those triangles are removed (the viewer has no refraction).
//   4. mouth: the skeleton has no jaw bone and the mesh has no morph targets, so the closed mouth can never open: teeth and
//      tongue are removed unless --keep-mouth.
//   5. KHR_materials_clearcoat (factor 0 everywhere) and the tangents (there is no normal map) removed; the animation that
//      came inside rigged.glb is removed (clips live in hero-anims.glb).
//   6. textures re-encoded as WebP (EXT_texture_webp): skin 1024² q90, eye 512² (LOSSY), lashes / brows 512² lossless alpha.
//   7. KHR_mesh_quantization: normals 10 bit, UV 12, weights 8. Positions stay float32.
//   8. trousers: the vertices of the coarse waist band above the polo's hem are pulled 11 % towards the body axis.
// The clips:
//   a. the bone names of every clip file are checked against rigged.glb (a mismatch stops the build);
//   b. scale tracks, and translation tracks of every bone but the hips, are dropped after checking that they never move
//      (the largest deviation is written to hero.json);
//   c. ONE method of locomotion (brief v2 §7): the game moves the character in code. The hips' horizontal travel is taken
//      out of `walk` (its height stays), and the speed the feet imply is measured and written to hero.json — the game walks
//      at exactly that speed, so a planted foot does not slide;
//   d. keys are thinned from 30 to 15 per second (LOSSY: linear / slerp between them) and rotations stored as normalised
//      16-bit quaternions.
import { readFileSync, writeFileSync, statSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'lifesim', 'hero');
const req = createRequire(join(resolve(process.env.LIFESIM_TOOLS || process.cwd()), 'x.js'));
const load = async (n) => import(pathToFileURL(req.resolve(n)).href);
const { NodeIO } = await load('@gltf-transform/core');
const { ALL_EXTENSIONS } = await load('@gltf-transform/extensions');
const F = await load('@gltf-transform/functions');
const sharp = (await load('sharp')).default;
const pkgv = (n) => JSON.parse(readFileSync(join(dirname(req.resolve(n)), '..', 'package.json'), 'utf8')).version;

const args = process.argv.slice(2); const srcDir = args.find((a) => !a.startsWith('--'));
if (!srcDir) { console.error('usage: node tools/lifesim-hero-asset.mjs <dir with rigged.glb and the clip GLBs> [--keep-mouth] [--inspect]'); process.exit(2); }
const KEEP_MOUTH = args.includes('--keep-mouth');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const src = args.includes('--cast') ? srcDir : join(srcDir, 'rigged.glb');
/** file → the clip's name in the game. `loop`: the clip is played in a loop (its ends are checked against each other). */
// The library "Idle" is measured but NOT shipped: it is a wary, half-crouched stance with the hips turned 40° from the head —
// not someone standing in a shop. The game's idle is the calm upright start of `listen`, played slowly (anim.js).
const UNUSED = new Set(['idle']);
const CLIP_FILES = [['idle', 'idle', true], ['walk', 'walk', true], ['stand_to_sit', 'sit_down', false], ['sit_idle', 'sit_idle', true], ['sit_to_stand', 'stand_up', false],
  ['chat', 'talk', true], ['listen', 'listen', true], ['phone', 'phone', true],
  // the two reactions are long library performances (13 s and 11.5 s); the game uses one restrained beat of each. Only that
  // window is shipped, at the full 30 keys per second (they are the fastest motion in the set)
  ['agree', 'agree', false, { from: 0.2, to: 4.3, step: 1 }], ['confused', 'confused', false, { from: 0.3, to: 4.0, step: 1 }]];
const KEY_STEP = 2;                                      // keep every 2nd key: 30 → 15 per second
const TUCK_OVER = 0.05, TUCK = 0.11;                      // metres; the hem of the polo is found from the polo itself
let tucked = 0;
const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const matOf = (p) => (p.getMaterial() ? p.getMaterial().getName() : '');

function summary(doc) {
  const r = doc.getRoot(); const meshes = [];
  for (const m of r.listMeshes()) for (const p of m.listPrimitives()) meshes.push({ name: matOf(p).replace(/^hero\./, ''), triangles: p.getIndices().getCount() / 3, vertices: p.getAttribute('POSITION').getCount(), material: matOf(p), morphTargets: p.listTargets().length });
  return {
    meshes, triangles: meshes.reduce((a, m) => a + m.triangles, 0), vertices: meshes.reduce((a, m) => a + m.vertices, 0),
    materials: r.listMaterials().map((m) => ({ name: m.getName(), alphaMode: m.getAlphaMode(), doubleSided: m.getDoubleSided(), baseColorFactor: m.getBaseColorFactor().map((v) => +v.toFixed(3)), roughness: +m.getRoughnessFactor().toFixed(2), baseColorTexture: m.getBaseColorTexture() ? m.getBaseColorTexture().getSize().join('×') : null })),
    textures: r.listTextures().map((t) => ({ name: t.getName(), mime: t.getMimeType(), size: t.getSize(), bytes: t.getImage().byteLength })),
    textureBytes: r.listTextures().reduce((a, t) => a + t.getImage().byteLength, 0),
    bones: r.listSkins().map((s) => s.listJoints().length), boneNames: r.listSkins()[0] ? r.listSkins()[0].listJoints().map((j) => j.getName()) : [], animations: r.listAnimations().length,
  };
}

async function build(variant) {
  const doc = await io.read(src); const r = doc.getRoot(); const buffer = r.listBuffers()[0];
  for (const a of r.listAnimations()) a.dispose();                                  // 5. clips live in hero-anims.glb
  const prims = r.listMeshes().flatMap((m) => m.listPrimitives().map((p) => [m, p]));
  // 4. mouth
  if (!KEEP_MOUTH) for (const [m, p] of prims) if (/teeth_base|tongue01/.test(matOf(p))) { m.removePrimitive(p); p.dispose(); }
  // 3. cornea shell: drop the triangles whose texel is transparent (only if the texture still has an alpha channel)
  for (const [, p] of prims) if (/high-poly/.test(matOf(p))) {
    const t = p.getMaterial().getBaseColorTexture(); const meta = await sharp(t.getImage()).metadata(); if (!meta.hasAlpha) continue;
    const { data, info } = await sharp(t.getImage()).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const uv = p.getAttribute('TEXCOORD_0'), idx = p.getIndices(), keep = [];
    const alpha = (u, v) => data[(Math.min(info.height - 1, Math.max(0, Math.floor(v * info.height))) * info.width + Math.min(info.width - 1, Math.max(0, Math.floor(u * info.width)))) * 4 + 3];
    for (let i = 0; i < idx.getCount(); i += 3) {
      const a = uv.getElement(idx.getScalar(i), []), b = uv.getElement(idx.getScalar(i + 1), []), c = uv.getElement(idx.getScalar(i + 2), []);
      if (alpha((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3) >= 128) keep.push(idx.getScalar(i), idx.getScalar(i + 1), idx.getScalar(i + 2));
    }
    if (keep.length) p.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(keep)).setBuffer(buffer));
  }
  // 8. trousers under the shirt: tuck the waistband in (above the lowest vertex of the polo)
  let hem = Infinity; const v = [0, 0, 0];
  for (const [, p] of prims) if (/polo_shirt/.test(matOf(p))) { const pos = p.getAttribute('POSITION'); for (let i = 0; i < pos.getCount(); i++) hem = Math.min(hem, pos.getElement(i, v)[1]); }
  for (const [, p] of prims) if (/cargo_pants/.test(matOf(p)) && Number.isFinite(hem)) {
    const pos = p.getAttribute('POSITION'); let zc = 0, n = 0;
    for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, v); if (v[1] > hem + TUCK_OVER) { zc += v[2]; n++; } }
    zc = n ? zc / n : 0;
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, v); const t = Math.min(1, Math.max(0, (v[1] - hem) / TUCK_OVER)), k = 1 - TUCK * t * t * (3 - 2 * t);
      if (t > 0) { pos.setElement(i, [v[0] * k, v[1], zc + (v[2] - zc) * k]); tucked++; }
    }
  }
  // 1, 2, 5. materials
  for (const m of r.listMaterials()) {
    const n = m.getName(); const card = /eyebrow|eyelash/.test(n);
    m.setAlphaMode(card ? 'BLEND' : 'OPAQUE').setDoubleSided(card || /hair|polo_shirt|cargo_pants/.test(n));
    if (m.getExtension('KHR_materials_clearcoat')) m.setExtension('KHR_materials_clearcoat', null);
    if (/cargo_pants|hair_05|polo_shirt|shoes04/.test(n)) m.setBaseColorTexture(null);
    if (/shoes04/.test(n)) m.setBaseColorFactor([0.82, 0.8, 0.76, 1]);
    m.setNormalTexture(null);
  }
  for (const [, p] of prims) { const t = p.getAttribute('TANGENT'); if (t) p.setAttribute('TANGENT', null); }
  for (const e of r.listExtensionsUsed()) if (e.extensionName === 'KHR_materials_clearcoat') e.dispose();
  await doc.transform(F.prune({ keepAttributes: false, keepLeaves: true }), F.dedup());
  // 6. textures (by the material that uses them)
  const lo = variant === 'lo';
  for (const m of r.listMaterials()) {
    const t = m.getBaseColorTexture(); if (!t || t.getMimeType() === 'image/webp') continue; const n = m.getName(), [w] = t.getSize();
    const alpha = /eyelash|eyebrow/.test(n), want = /body/.test(n) ? (lo ? 512 : 1024) : /high-poly|eyelash|eyebrow/.test(n) ? (lo ? 256 : 512) : 256;
    let im = sharp(t.getImage()); if (want < w) im = im.resize(want, want, { kernel: 'lanczos3' });
    const buf = await (alpha ? im.webp({ lossless: true, effort: 6 }) : im.removeAlpha().webp({ quality: 90, effort: 6, smartSubsample: true })).toBuffer();
    t.setImage(new Uint8Array(buf)).setMimeType('image/webp').setName(n.replace(/^hero\./, ''));
  }
  doc.createExtension((await load('@gltf-transform/extensions')).EXTTextureWebP).setRequired(true);
  // 7. geometry
  await doc.transform(F.weld(), F.quantize({ pattern: /^(NORMAL|TEXCOORD_\d+|WEIGHTS_\d+)$/, quantizeNormal: 10, quantizeTexcoord: 12, quantizeWeight: 8 }), F.prune({ keepLeaves: true }));
  const file = join(OUT, lo ? 'hero-lo.glb' : 'hero.glb');
  const glb = await io.writeBinary(doc); writeFileSync(file, glb);
  return { file: (lo ? 'hero-lo.glb' : 'hero.glb'), bytes: statSync(file).size, sha256: sha(glb), ...summary(doc) };
}

/* ------------------------------------------------------------------ the clips → one small file of tracks */
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qrot = (q, v) => { const [x, y, z, w] = q, ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2]; return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x]; };
async function buildClips(rigDoc, source, outFile) {
  const rig = rigDoc.getRoot(), joints = rig.listSkins()[0].listJoints(), names = joints.map((j) => j.getName());
  const restOf = Object.fromEntries(joints.map((j) => [j.getName(), { t: j.getTranslation(), r: j.getRotation(), s: j.getScale(), parent: (j.getParentNode() && names.includes(j.getParentNode().getName())) ? j.getParentNode().getName() : null }]));
  const armature = joints[0].getParentNode(), unit = armature ? armature.getScale()[1] : 1;      // Meshy writes the skeleton in centimetres under a 0.01 node
  const out = new (await load('@gltf-transform/core')).Document(); const buf = out.createBuffer(); const scene = out.createScene('clips');
  const node = Object.fromEntries(names.map((n) => { const nd = out.createNode(n).setTranslation(restOf[n].t).setRotation(restOf[n].r).setScale(restOf[n].s); scene.addChild(nd); return [n, nd]; }));
  const report = {}, unused = {}; let seatXZ = [0, 0];
  for (const [file, name, loop, cut] of CLIP_FILES) {
    const { root, an: picked } = await source(file);
    const got = root.listSkins()[0].listJoints().map((j) => j.getName());
    if (got.join() !== names.join()) throw new Error(`${file}.glb: its bones are not the bones of rigged.glb`);
    const an = picked; if (!an) throw new Error(`${file}: the clip is missing`);
    const tracks = {}, raws = []; let times = null, maxScale = 0, maxTrans = 0, maxOff = 0, offBone = null;
    for (const ch of an.listChannels()) {
      const n = ch.getTargetNode().getName(), s = ch.getSampler(), tin = s.getInput().getArray(), o = s.getOutput(), path2 = ch.getTargetPath();
      if (!names.includes(n)) throw new Error(`${file}.glb animates "${n}", which is not a bone`);
      if (s.getInterpolation() !== 'LINEAR') throw new Error(`${file}.glb: ${n}.${path2} is not linear`);
      const raw = []; for (let i = 0; i < o.getCount(); i++) raw.push(o.getElement(i, []));
      // every track on the same 30-per-second grid (the cast files arrive with keys already thinned, each track on its own times)
      const end = tin[tin.length - 1]; if (!times || end > times[times.length - 1] + 1e-4) { times = []; for (let t = 0; t <= end + 1e-4; t += 1 / 30) times.push(Math.min(t, end)); }
      raws.push({ n, path2, tin: Array.from(tin), raw }); const rows = raw;
      if (path2 === 'scale') { for (const r of rows) for (let k = 0; k < 3; k++) maxScale = Math.max(maxScale, Math.abs(r[k] - restOf[n].s[k])); continue; }
      if (path2 === 'translation' && n !== 'Hips') { for (const r of rows) for (let k = 0; k < 3; k++) { maxTrans = Math.max(maxTrans, Math.abs(r[k] - rows[0][k]) * unit); const off = Math.abs(rows[0][k] - restOf[n].t[k]) * unit; if (off > maxOff) { maxOff = off; offBone = n; } } continue; }
    }
    const lerpRow = (a, b, t, quat) => { if (!quat) return a.map((c, k) => c + (b[k] - c) * t); let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const bb = d < 0 ? b.map((c) => -c) : b; const r = a.map((c, k) => c + (bb[k] - c) * t), l = Math.hypot(...r) || 1; return r.map((c) => c / l); };
    for (const { n, path2, tin, raw } of raws) {
      if (path2 === 'scale' || (path2 === 'translation' && n !== 'Hips')) continue;
      let j = 0; (tracks[n] = tracks[n] || {})[path2] = times.map((t) => { while (j < tin.length - 2 && tin[j + 1] < t) j++; const a = tin[j], b = tin[Math.min(j + 1, tin.length - 1)], f = b > a ? Math.min(1, Math.max(0, (t - a) / (b - a))) : 0; return lerpRow(raw[j], raw[Math.min(j + 1, raw.length - 1)], f, path2 === 'rotation'); });
    }
    if (maxScale > 2e-3) throw new Error(`${file}.glb: a bone is scaled by the clip (${maxScale})`);
    if (maxTrans > 2e-3) throw new Error(`${file}.glb: a bone other than the hips is moved by the clip (${maxTrans} m)`);
    const hips = tracks.Hips.translation, N = times.length, dur = times[N - 1] - times[0];
    // e. one heading for every clip: the library clips stand at their own angle to the root (the idle is turned 43°).
    //    The mean heading of the HEAD over the clip (a speaker stands at an angle to the listener but looks at him) is measured and turned to +Z — the hips' rotation and position about Y.
    const chain = ['Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head'], wq = (get) => chain.reduce((q, b) => qmul(q, get(b)), [0, 0, 0, 1]);
    const restW = wq((b) => restOf[b].r), restInv = [-restW[0], -restW[1], -restW[2], restW[3]]; let fx = 0, fz = 0;
    for (let i = 0; i < N; i++) { const f = qrot(qmul(wq((b) => (tracks[b] && tracks[b].rotation ? tracks[b].rotation[i] : restOf[b].r)), restInv), [0, 0, 1]); fx += f[0]; fz += f[2]; }
    const heading = Math.atan2(fx, fz), qy = [0, Math.sin(-heading / 2), 0, Math.cos(-heading / 2)];
    for (let i = 0; i < N; i++) { tracks.Hips.rotation[i] = qmul(qy, tracks.Hips.rotation[i]); hips[i] = qrot(qy, hips[i]); }
    // f. one place for every clip: the library clips also stand off-centre (after the turn, `talk` is 0.3 m to the side), so a
    //    cross-fade would slide the whole body. Standing clips are centred on the rest position of the hips (by their mean);
    //    sitting down starts there; the seat is where sitting down ends; getting up starts on the seat and is brought back
    //    to the centre along its length (LOSSY: a few centimetres of foot travel while getting up).
    const R0 = [restOf.Hips.t[0], restOf.Hips.t[2]], mean = (k) => hips.reduce((a, r) => a + r[k], 0) / N, shift = (dx, dz) => { for (const r of hips) { r[0] += dx; r[2] += dz; } };
    if (name === 'sit_down') { shift(R0[0] - hips[0][0], R0[1] - hips[0][2]); seatXZ = [hips[N - 1][0], hips[N - 1][2]]; }
    else if (name === 'sit_idle') shift(seatXZ[0] - mean(0), seatXZ[1] - mean(2));
    else if (name === 'stand_up') { shift(seatXZ[0] - hips[0][0], seatXZ[1] - hips[0][2]); const ex = R0[0] - hips[N - 1][0], ez = R0[1] - hips[N - 1][2]; for (let i = 0; i < N; i++) { const f = i / (N - 1), e2 = f * f * (3 - 2 * f); hips[i][0] += ex * e2; hips[i][2] += ez * e2; } }
    else shift(R0[0] - mean(0), R0[1] - mean(2));
    const range = (k) => (Math.max(...hips.map((r) => r[k])) - Math.min(...hips.map((r) => r[k]))) * unit;
    const travel = [hips[N - 1][0] - hips[0][0], hips[N - 1][2] - hips[0][2]].map((d) => d * unit), info = { file: file + '.glb', source: an.getName(), loop, seconds: +dur.toFixed(3), sourceKeys: N, hipsRangeM: [0, 1, 2].map((k) => +range(k).toFixed(3)), hipsTravelM: travel.map((d) => +d.toFixed(3)), headingTurnedDeg: +(heading * 180 / Math.PI).toFixed(1), droppedScaleMax: +maxScale.toExponential(1), droppedTranslationMaxM: +maxTrans.toExponential(1), restOffsetMaxM: +maxOff.toFixed(4), restOffsetBone: offBone };
    if (name === 'walk') {
      // c. no root motion: the hips keep their height and their small side sway, the forward travel is taken out
      const rootSpeed = Math.hypot(travel[0], travel[1]) / dur; info.rootMotion = rootSpeed > 0.05; info.rootSpeedMps = +rootSpeed.toFixed(3);
      const z0 = hips[0][2], x0 = hips[0][0]; for (let i = 0; i < N; i++) { const f = i / (N - 1); hips[i][0] -= (hips[N - 1][0] - x0) * 0; hips[i][2] = info.rootMotion ? z0 + (hips[i][2] - z0 - (travel[1] / unit) * f) : hips[i][2]; if (info.rootMotion) hips[i][0] = x0 + (hips[i][0] - x0 - (travel[0] / unit) * f); }
      // the speed the feet imply: forward kinematics of both feet in the character's space; the lower foot is the one on the ground
      const world = (i, bone) => { const chain = []; for (let b = bone; b; b = restOf[b].parent) chain.unshift(b); let q = [0, 0, 0, 1], p = [0, 0, 0]; for (const b of chain) { const t = tracks[b] && tracks[b].translation ? tracks[b].translation[i] : restOf[b].t, r = tracks[b] && tracks[b].rotation ? tracks[b].rotation[i] : restOf[b].r; const o = qrot(q, t); p = [p[0] + o[0], p[1] + o[1], p[2] + o[2]]; q = qmul(q, r); } return p.map((c) => c * unit); };
      const L = times.map((_, i) => world(i, 'LeftFoot')), R = times.map((_, i) => world(i, 'RightFoot')); let sum = 0, cnt = 0, steps = 0, lastSide = null;
      for (let i = 1; i < N; i++) { const side = L[i][1] < R[i][1] ? 'L' : 'R', F2 = side === 'L' ? L : R, dt = times[i] - times[i - 1]; if (Math.abs(L[i][1] - R[i][1]) < 0.012) continue; sum += -(F2[i][2] - F2[i - 1][2]) / dt; cnt++; if (side !== lastSide) { steps++; lastSide = side; } }
      info.feetSpeedMps = +(sum / Math.max(1, cnt)).toFixed(3); info.steps = steps; info.cycleSeconds = +(dur / Math.max(1, steps / 2)).toFixed(3);
      info.speedMps = info.rootMotion ? info.rootSpeedMps : info.feetSpeedMps;
    }
    let first = 0, lastK = N - 1;
    const gap = (i, j) => { let worst = 0; for (const n of names) { const r = tracks[n] && tracks[n].rotation; if (!r) continue; const a = r[i], b = r[j], d = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]); worst = Math.max(worst, 2 * Math.acos(Math.min(1, d)) * 180 / Math.PI); } return worst; };
    if (name === 'walk' && gap(0, N - 1) > 1) {
      // the delivered walk does not close on itself: cut it to the pair of frames, whole steps apart, that match best
      let best = Infinity; for (let i = 0; i < N * 0.3; i++) for (let j = N - 1; j > N * 0.6; j--) { if (j - i < N * 0.45) continue; const g = gap(i, j); if (g < best) { best = g; first = i; lastK = j; } }
      info.loopCut = { fromKey: first, toKey: lastK, seconds: +(times[lastK] - times[first]).toFixed(3), gapBeforeDeg: +gap(0, N - 1).toFixed(2), gapAtCutDeg: +best.toFixed(2), blendedKeys: 8 };
      // what is left of the gap is blended away over the last 8 source keys (LOSSY: those keys lean towards the first pose)
      const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const bb = d < 0 ? b.map((c) => -c) : b; d = Math.abs(d); if (d > 0.9995) return a.map((c, k) => c + (bb[k] - c) * t); const th = Math.acos(d), sn = Math.sin(th), wa = Math.sin((1 - t) * th) / sn, wb = Math.sin(t * th) / sn; return a.map((c, k) => c * wa + bb[k] * wb); };
      for (let k = 1; k <= 8; k++) { const i = lastK - 8 + k, w = k / 8, e = w * w * (3 - 2 * w); for (const n of names) { const r = tracks[n] && tracks[n].rotation; if (r) r[i] = slerp(r[i], r[first], e); } hips[i] = hips[i].map((c, q) => c + (hips[first][q] - c) * e); }
    }
    if (cut) { while (first < N - 2 && times[first] - times[0] < cut.from) first++; while (lastK > first + 1 && times[lastK] - times[0] > cut.to) lastK--; info.window = [+(times[first] - times[0]).toFixed(2), +(times[lastK] - times[0]).toFixed(2)]; }
    const stepK = cut && cut.step ? cut.step : KEY_STEP; info.keysPerSecond = 30 / stepK;
    if (loop) { info.loopGapDeg = +gap(first, lastK).toFixed(2); }
    if (false) { let worst = 0; for (const n of names) { const r = tracks[n] && tracks[n].rotation; if (!r) continue; const a = r[0], b = r[N - 1], d = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]); worst = Math.max(worst, 2 * Math.acos(Math.min(1, d)) * 180 / Math.PI); } info.loopGapDeg = +worst.toFixed(2); }
    if (UNUSED.has(name)) { info.shipped = false; info.why = 'not a calm standing pose (hips turned away from the head, knees bent); the idle is built from listen'; unused[name] = info; continue; }
    // d. thin the keys and write
    const keep = []; for (let i = first; i <= lastK; i += stepK) keep.push(i); if (keep[keep.length - 1] !== lastK) keep.push(lastK);
    info.seconds = +(times[lastK] - times[first]).toFixed(3);
    const input = out.createAccessor().setType('SCALAR').setArray(new Float32Array(keep.map((i) => times[i] - times[first]))).setBuffer(buf);
    const anim = out.createAnimation(name);
    for (const n of names) {
      const tr = tracks[n]; if (!tr) continue;
      if (tr.rotation) { const arr = new Int16Array(keep.length * 4); let prev = null; keep.forEach((i, k) => { let q = tr.rotation[i]; const l = Math.hypot(...q) || 1; q = q.map((c) => c / l); if (prev && prev[0] * q[0] + prev[1] * q[1] + prev[2] * q[2] + prev[3] * q[3] < 0) q = q.map((c) => -c); prev = q; for (let c = 0; c < 4; c++) arr[k * 4 + c] = Math.round(Math.max(-1, Math.min(1, q[c])) * 32767); });
        const s = out.createAnimationSampler().setInput(input).setOutput(out.createAccessor().setType('VEC4').setArray(arr).setNormalized(true).setBuffer(buf)).setInterpolation('LINEAR'); anim.addSampler(s).addChannel(out.createAnimationChannel().setTargetNode(node[n]).setTargetPath('rotation').setSampler(s)); }
      if (tr.translation && n === 'Hips') { const arr = new Float32Array(keep.length * 3); keep.forEach((i, k) => arr.set(tr.translation[i], k * 3));
        const s = out.createAnimationSampler().setInput(input).setOutput(out.createAccessor().setType('VEC3').setArray(arr).setBuffer(buf)).setInterpolation('LINEAR'); anim.addSampler(s).addChannel(out.createAnimationChannel().setTargetNode(node[n]).setTargetPath('translation').setSampler(s)); }
    }
    info.keys = keep.length; info.tracks = anim.listChannels().length; report[name] = info;
  }
  const glb = await io.writeBinary(out); writeFileSync(outFile, glb);
  return { file: outFile.split('/').pop(), bytes: glb.byteLength, sha256: sha(glb), keysPerSecond: 30 / KEY_STEP, unitM: unit, clips: report, measuredButNotShipped: unused };
}

/* ------------------------------------------------------------------ a cast member: one GLB with its ten clips inside
   node tools/lifesim-hero-asset.mjs --cast <char.glb> <id>  →  assets/lifesim/cast/<id>.glb + <id>-anims.glb + <id>.json
   The clips are NOT shareable between characters (every character has its own rest pose), so each gets its own tracks file,
   put through exactly the same steps as the hero's (a–f above). */
if (args.includes('--cast')) {
  const [file, id] = args.filter((a) => !a.startsWith('--')); const CAST_OUT = join(ROOT, 'assets', 'lifesim', 'cast'); mkdirSync(CAST_OUT, { recursive: true });
  const buf = readFileSync(file), doc = await io.read(file), before = summary(doc), clipDoc = await io.read(file);
  for (const a of doc.getRoot().listAnimations()) a.dispose();
  await doc.transform(F.prune({ keepLeaves: true }), F.weld(), F.quantize({ pattern: /^(NORMAL|TEXCOORD_\d+|WEIGHTS_\d+)$/, quantizeNormal: 10, quantizeTexcoord: 12, quantizeWeight: 8 }), F.prune({ keepLeaves: true }));
  const glb = await io.writeBinary(doc); writeFileSync(join(CAST_OUT, id + '.glb'), glb);
  const byName = Object.fromEntries(clipDoc.getRoot().listAnimations().map((a) => [a.getName(), a]));
  const anims = await buildClips(await io.read(file), async (f) => ({ root: clipDoc.getRoot(), an: byName[f] }), join(CAST_OUT, id + '-anims.glb'));
  let minY = Infinity, maxY = -Infinity; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const pos = p.getAttribute('POSITION'), v = []; for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, v); minY = Math.min(minY, v[1]); maxY = Math.max(maxY, v[1]); } }
  const man = { note: 'Written by tools/lifesim-hero-asset.mjs --cast — do not edit by hand. Licences and sources: docs/life-sim/ASSETS.md', id, tools: { '@gltf-transform/core': pkgv('@gltf-transform/core'), node: process.version },
    source: { file: file.split('/').pop() + ' (not in the repository)', bytes: buf.length, sha256: sha(buf), triangles: before.triangles, animations: before.animations }, heightM: +(maxY - minY).toFixed(3),
    model: { file: id + '.glb', bytes: glb.byteLength, sha256: sha(glb), ...summary(doc) }, animations: anims };
  writeFileSync(join(CAST_OUT, id + '.json'), JSON.stringify(man, null, 1) + '\n');
  console.log(`${id}.glb: ${glb.byteLength} bytes, ${man.model.triangles} triangles, height ${man.heightM} m · ${id}-anims.glb: ${anims.bytes} bytes · walk ${anims.clips.walk.speedMps} m/s`);
  process.exit(0);
}
const srcBuf = readFileSync(src); const rigDoc = await io.read(src), before = summary(rigDoc);
if (args.includes('--inspect')) { console.log(JSON.stringify({ bytes: srcBuf.length, sha256: sha(srcBuf), ...before }, null, 1)); process.exit(0); }
const hi = await build('hi'), lo = await build('lo'), anims = await buildClips(rigDoc, async (f) => { const r = (await io.read(join(srcDir, f + '.glb'))).getRoot(); if (r.listAnimations().length !== 1) throw new Error(`${f}.glb: expected exactly one animation`); return { root: r, an: r.listAnimations()[0] }; }, join(OUT, 'hero-anims.glb'));
const sources = Object.fromEntries(CLIP_FILES.map(([f]) => { const b = readFileSync(join(srcDir, f + '.glb')); return [f + '.glb', { bytes: b.length, sha256: sha(b) }]; }));
const manifest = {
  note: 'Written by tools/lifesim-hero-asset.mjs — do not edit by hand. Licences and sources: docs/life-sim/ASSETS.md',
  tools: { '@gltf-transform/core': pkgv('@gltf-transform/core'), sharp: pkgv('sharp'), node: process.version },
  options: { keepMouth: KEEP_MOUTH, waistTuck: TUCK, trouserVerticesTucked: tucked / 2 },
  source: { file: 'rigged.glb (the hero skinned to Meshy\'s biped skeleton; not in the repository)', bytes: srcBuf.length, sha256: sha(srcBuf), ...before, clipFiles: sources },
  variants: { high: hi, low: lo }, animations: anims,
};
writeFileSync(join(OUT, 'hero.json'), JSON.stringify(manifest, null, 1) + '\n');
for (const v of [hi, lo]) console.log(`${v.file}: ${v.bytes} bytes, ${v.triangles} triangles, ${v.vertices} vertices, ${v.bones} bones, textures ${v.textureBytes} bytes (${v.textures.map((t) => `${t.name} ${t.size.join('×')} ${t.bytes}`).join(', ')})`);
console.log(`hero-anims.glb: ${anims.bytes} bytes`); for (const [n, c] of Object.entries(anims.clips)) console.log(' ', n, JSON.stringify(c));
console.log(`source: ${srcBuf.length} bytes, ${before.triangles} triangles, textures ${before.textureBytes} bytes`);
