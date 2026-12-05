#!/usr/bin/env node
// מסלול חיים — build the run-time files of one cast member (docs/life-sim/ASSETS.md).
//
//   LIFESIM_TOOLS=<dir with node_modules> node tools/lifesim-hero-asset.mjs --cast <character.glb> <id>
//     → assets/lifesim/cast/<id>.glb (the model, no animation), <id>-anims.glb (ONLY animation tracks), <id>.json (manifest)
//
// Source (NOT in the repository): one GLB per character from the producer's Meshy pipeline — a 24-joint biped skeleton, one
// mesh with one baked 1024² WebP base-colour texture, and its library clips as named animations inside (22 for a player
// hero, 13 for an NPC). The player heroes (hero-m / hero-f / hero-n) and the NPCs go through exactly the same steps: a
// character is data (js/lifesim/view3d/character.js `CAST`), so replacing one is replacing its three files.
// Needs (never installed by this script): @gltf-transform/core, /extensions, /functions 4.x in $LIFESIM_TOOLS.
//
// The model, once per quality tier (<id>.glb 22k triangles + 1024² · <id>-md.glb ≈14k + 1024² · <id>-lo.glb ≈8k + 512²):
// the animations are taken out WITH their key data, the mesh is welded and (md / lo) simplified with meshoptimizer, normals
// and UVs are quantised (KHR_mesh_quantization, declared as required), everything unreferenced is pruned.
// The clips — which ones are shipped is the table GAME_CLIPS below (game name ← the first source clip that exists):
//   a. every animated node must be a joint of the skin (a mismatch stops the build);
//   b. scale tracks, and translation tracks of every bone but the hips, are dropped after checking that they never move;
//      every track is put on one 30-per-second grid (the files arrive with keys thinned per track);
//   c. ONE method of locomotion (brief v2 §7): the game moves the character in code. `walk` is checked for root motion
//      (and stripped if it had any), closed into a loop, and the speed its feet imply is measured and written to the
//      manifest — the game walks at exactly that speed;
//   d. keys are thinned to 15 per second (LOSSY; 30 for the short reactions) and rotations stored as normalised 16-bit quaternions;
//   e. every clip is turned so that the mean direction of the HEAD is +Z (the library clips stand at their own angle);
//   f. every clip is centred on the rest position of the hips (sitting down starts there; the seat is where it ends;
//      getting up is brought back to the centre along its length).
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
const pkgv = (n) => JSON.parse(readFileSync(join(dirname(req.resolve(n)), '..', 'package.json'), 'utf8')).version;

const args = process.argv.slice(2);
if (!(args.includes('--cast') || args.includes('--prop')) || args.filter((a) => !a.startsWith('--')).length !== 2) { console.error('usage: node tools/lifesim-hero-asset.mjs --cast <character.glb> <id>   |   --prop <prop.glb> <name>'); process.exit(2); }
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
/**
 * [game clip, source clips in order of preference, loop, {from, to (seconds of the source), step (1 = keep 30 keys / s)}, optional]
 * Not shipped (a player hero has 22 clips): idle (the look-around variation), turn_left / turn_right (their yaw is baked
 * into the hips; the game turns the node in code and lets the walk clip step), sit_talk, texting, texting_walk, open_door,
 * thinking, wave, and the long agree / confused performances where a short reaction clip exists.
 */
const CLIP_FILES = [
  ['idle', ['idle_neutral'], true, null, true], ['walk', ['walk'], true], ['sit_down', ['stand_to_sit'], false], ['sit_idle', ['sit_idle'], true], ['stand_up', ['sit_to_stand'], false],
  ['talk', ['chat'], true], ['listen', ['listen'], true], ['phone', ['phone'], true],
  // looking at a paper on a counter: the "bend over, pick up, look at it" clip from the moment the object is at table height
  ['inspect', ['inspect'], false, { from: 2.5, to: 6.9, step: 1 }, true],
  // the two reactions: the short clip when the character has one (heroes), else one restrained beat of the long performance
  ['agree', ['happy', 'agree'], false, { from: 0.2, to: 4.3, step: 1, only: 'agree' }], ['confused', ['disappointed', 'confused'], false, { from: 0.3, to: 4.0, step: 1, only: 'confused' }]];
const EXTRA = (args.find((a) => a.startsWith('--also=')) || '').slice(7).split(',').filter(Boolean);   // e.g. --also=texting to look at a clip that is not shipped
for (const e of EXTRA) CLIP_FILES.push([e, [e], true, null, true]);
const LO_TRIS = Number((args.find((a) => a.startsWith('--lo-tris=')) || '').slice(10)) || 8000;   // [life-rc] target triangles of the low tier (default 8000 = every earlier entry)
const KEY_STEP = 2;                                      // keep every 2nd key: 30 → 15 per second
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

/* ------------------------------------------------------------------ the clips → one small file of tracks */
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qrot = (q, v) => { const [x, y, z, w] = q, ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2]; return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x]; };
async function buildClips(rigDoc, source, outFile) {
  const rig = rigDoc.getRoot(), joints = rig.listSkins()[0].listJoints(), names = joints.map((j) => j.getName());
  const restOf = Object.fromEntries(joints.map((j) => [j.getName(), { t: j.getTranslation(), r: j.getRotation(), s: j.getScale(), parent: (j.getParentNode() && names.includes(j.getParentNode().getName())) ? j.getParentNode().getName() : null }]));
  const armature = joints[0].getParentNode(), unit = armature ? armature.getScale()[1] : 1;      // Meshy writes the skeleton in centimetres under a 0.01 node
  const out = new (await load('@gltf-transform/core')).Document(); const buf = out.createBuffer(); const scene = out.createScene('clips');
  const node = Object.fromEntries(names.map((n) => { const nd = out.createNode(n).setTranslation(restOf[n].t).setRotation(restOf[n].r).setScale(restOf[n].s); scene.addChild(nd); return [n, nd]; }));
  const report = {}; let seatXZ = [0, 0];
  for (const [name, sources, loop, cut0, optional] of CLIP_FILES) {
    let file = null, got0 = null; for (const f of sources) { got0 = await source(f); if (got0.an) { file = f; break; } }
    if (!file) { if (optional) continue; throw new Error(`no source clip for ${name} (${sources.join(', ')})`); }
    const { root, an: picked } = got0, cut = cut0 && (!cut0.only || cut0.only === file) ? cut0 : cut0 && cut0.only ? { step: 1 } : cut0;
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
    const travel = [hips[N - 1][0] - hips[0][0], hips[N - 1][2] - hips[0][2]].map((d) => d * unit), info = { source: file, loop, seconds: +dur.toFixed(3), sourceKeys: N, hipsRangeM: [0, 1, 2].map((k) => +range(k).toFixed(3)), hipsTravelM: travel.map((d) => +d.toFixed(3)), headingTurnedDeg: +(heading * 180 / Math.PI).toFixed(1), droppedScaleMax: +maxScale.toExponential(1), droppedTranslationMaxM: +maxTrans.toExponential(1), restOffsetMaxM: +maxOff.toFixed(4), restOffsetBone: offBone };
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
    if (cut && cut.from != null) { while (first < N - 2 && times[first] - times[0] < cut.from) first++; while (lastK > first + 1 && times[lastK] - times[0] > cut.to) lastK--; info.window = [+(times[first] - times[0]).toFixed(2), +(times[lastK] - times[0]).toFixed(2)]; }
    const stepK = cut && cut.step ? cut.step : KEY_STEP; info.keysPerSecond = 30 / stepK;
    if (loop) { info.loopGapDeg = +gap(first, lastK).toFixed(2); }
    if (false) { let worst = 0; for (const n of names) { const r = tracks[n] && tracks[n].rotation; if (!r) continue; const a = r[0], b = r[N - 1], d = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]); worst = Math.max(worst, 2 * Math.acos(Math.min(1, d)) * 180 / Math.PI); } info.loopGapDeg = +worst.toFixed(2); }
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
  return { file: outFile.split('/').pop(), bytes: glb.byteLength, sha256: sha(glb), keysPerSecond: 30 / KEY_STEP, unitM: unit, clips: report };
}

/* ------------------------------------------------------------------ a prop: the producer's file with a 512² texture
   node tools/lifesim-hero-asset.mjs --prop <prop.glb> <name>  →  assets/lifesim/props/<name>.glb */
if (args.includes('--prop')) {
  const [file, name] = args.filter((a) => !a.startsWith('--')); const OUTP = join(ROOT, 'assets', 'lifesim', 'props'); mkdirSync(OUTP, { recursive: true });
  const sharp = (await load('sharp')).default, { KHRMeshQuantization } = await load('@gltf-transform/extensions'), d = await io.read(file);
  for (const t of d.getRoot().listTextures()) { const [w] = t.getSize(); if (w > 512) t.setImage(new Uint8Array(await sharp(t.getImage()).resize(512, 512, { kernel: 'lanczos3' }).webp({ quality: 86, effort: 6 }).toBuffer())).setMimeType('image/webp'); }
  await d.transform(F.weld(), F.quantize({ pattern: /^(NORMAL|TEXCOORD_\d+)$/, quantizeNormal: 10, quantizeTexcoord: 12 }), F.prune(), F.dedup()); d.createExtension(KHRMeshQuantization).setRequired(true);
  const out = await io.writeBinary(d); writeFileSync(join(OUTP, name + '.glb'), out); console.log(`${name}.glb: ${out.byteLength} bytes (source ${statSync(file).size})`); process.exit(0);
}

/* ------------------------------------------------------------------ a cast member: one GLB with its ten clips inside
   node tools/lifesim-hero-asset.mjs --cast <char.glb> <id>  →  assets/lifesim/cast/<id>.glb + <id>-anims.glb + <id>.json
   The clips are NOT shareable between characters (every character has its own rest pose), so each gets its own tracks file,
   put through exactly the same steps as the hero's (a–f above). */
if (args.includes('--cast')) {
  const [file, id] = args.filter((a) => !a.startsWith('--')); const CAST_OUT = join(ROOT, 'assets', 'lifesim', 'cast'); mkdirSync(CAST_OUT, { recursive: true });
  const buf = readFileSync(file), before = summary(await io.read(file)), clipDoc = await io.read(file);
  const { MeshoptSimplifier } = await load('meshoptimizer'); await MeshoptSimplifier.ready;
  const { KHRMeshQuantization } = await load('@gltf-transform/extensions'); const sharp = (await load('sharp')).default;
  /** One model per quality tier: [suffix, target triangles (null = as produced), texture size]. */
  const TIER_FILES = [['', null, 1024], ['-md', 14000, 1024], ['-lo', LO_TRIS, 512]], models = {};
  let doc = null, glb = null;
  for (const [suffix, tris, tex] of TIER_FILES) {
    const d = await io.read(file), r = d.getRoot();
    // the animations leave the model WITH their samplers and accessors (disposing only the animation left 1.1–1.2 MB of dead key data in the file)
    for (const a of r.listAnimations()) { for (const c of a.listChannels()) c.dispose(); for (const sm of a.listSamplers()) sm.dispose(); a.dispose(); }
    await d.transform(F.prune({ keepLeaves: true }), F.weld());
    if (tris) await d.transform(F.simplify({ simplifier: MeshoptSimplifier, ratio: tris / before.triangles, error: 0.02 }));
    for (const t of r.listTextures()) { const [w] = t.getSize(); if (w > tex) t.setImage(new Uint8Array(await sharp(t.getImage()).resize(tex, tex, { kernel: 'lanczos3' }).webp({ quality: 88, effort: 6 }).toBuffer())).setMimeType('image/webp'); }
    // KHR_mesh_quantization (read natively by three's GLTFLoader, no decoder): normals 10 bit, UVs 12 bit. The extension must be
    // declared as required — without it the Khronos validator rightly rejects a non-float NORMAL accessor.
    await d.transform(F.quantize({ pattern: /^(NORMAL|TEXCOORD_\d+)$/, quantizeNormal: 10, quantizeTexcoord: 12 }), F.prune({ keepLeaves: true }), F.dedup());
    if (args.includes('--lean') && suffix) await d.transform(F.quantize({ pattern: /^(NORMAL|WEIGHTS_0)$/, quantizeNormal: 8, quantizeWeight: 8 }), F.prune({ keepLeaves: true }), F.dedup());   // [life-ch] a model whose seams split many vertices (the partner): 8-bit normals and weights, md / lo only
    d.createExtension(KHRMeshQuantization).setRequired(true);
    const out = await io.writeBinary(d); writeFileSync(join(CAST_OUT, id + suffix + '.glb'), out);
    models[suffix ? suffix.slice(1) : 'high'] = { file: id + suffix + '.glb', bytes: out.byteLength, sha256: sha(out), accessors: r.listAccessors().length, ...summary(d) };
    if (!suffix) { doc = d; glb = out; }
  }
  const byName = Object.fromEntries(clipDoc.getRoot().listAnimations().map((a) => [a.getName(), a]));
  const anims = await buildClips(await io.read(file), async (f) => ({ root: clipDoc.getRoot(), an: byName[f] }), join(CAST_OUT, id + '-anims.glb'));
  let minY = Infinity, maxY = -Infinity; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const pos = p.getAttribute('POSITION'), v = []; for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, v); minY = Math.min(minY, v[1]); maxY = Math.max(maxY, v[1]); } }
  const man = { note: 'Written by tools/lifesim-hero-asset.mjs --cast — do not edit by hand. Licences and sources: docs/life-sim/ASSETS.md', id, tools: { '@gltf-transform/core': pkgv('@gltf-transform/core'), node: process.version },
    source: { file: file.split('/').pop() + ' (not in the repository)', bytes: buf.length, sha256: sha(buf), triangles: before.triangles, animations: before.animations, clipNames: clipDoc.getRoot().listAnimations().map((a) => a.getName()) }, heightM: +(maxY - minY).toFixed(3),
    model: models.high, tiers: { high: models.high, medium: models.md, low: models.lo }, animations: anims };
  writeFileSync(join(CAST_OUT, id + '.json'), JSON.stringify(man, null, 1) + '\n');
  console.log(`${id}: high ${models.high.bytes} B / ${models.high.triangles} tris · md ${models.md.bytes} B / ${models.md.triangles} · lo ${models.lo.bytes} B / ${models.lo.triangles} · height ${man.heightM} m · ${id}-anims.glb: ${anims.bytes} bytes · walk ${anims.clips.walk.speedMps} m/s`);
  process.exit(0);
}
