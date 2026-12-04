// מסלול חיים · view3d — the cast: which characters exist, how one is loaded, and the rig helper the animator works on.
// Self-contained (three + GLTFLoader + SkeletonUtils). The files come from tools/lifesim-hero-asset.mjs (docs/life-sim/ASSETS.md).
//
// A character is DATA: three files with one stem under assets/lifesim/cast/ —
//   <id>.glb        the model (high tier; <id>-md.glb and <id>-lo.glb are the lighter ones): one skinned mesh on the 24-joint
//                   Meshy skeleton, one baked base-colour texture
//   <id>-anims.glb  ONLY its animation tracks (clips are not shareable between characters: each has its own rest pose)
//   <id>.json       the manifest the tool wrote: height, the speed its walk clip implies, what every clip is
// so replacing a character is replacing those files; nothing here knows what a particular character looks like.
// The player is one of three entries, picked by the life's form (m / f / n); an NPC role maps to an entry by the form the
// scene view gives. Materials are used as baked, matte, under one shared tint (WORLD_TINT) — the same tint the generated
// props get, so cast and props sit in one light.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const DIR = 'assets/lifesim/cast/', LOAD_TIMEOUT_MS = 30000;
export const WORLD_TINT = Object.freeze([0.93, 0.89, 0.85]);
/** The cast. `role`: who may play it. `arms`: degrees the upper arms are brought in while standing idle (the library idle holds
 *  them out in a half A-pose). Height and walk speed are read from the manifest at load time. */
export const CAST = Object.freeze({
  'hero-m': { role: 'player', g: 'm', arms: 13 }, 'hero-f': { role: 'player', g: 'f', arms: 8 }, 'hero-n': { role: 'player', g: 'n', arms: 10 },
  'shop-owner-f': { role: 'shop-owner', g: 'f', arms: 10 }, 'shop-owner-m': { role: 'shop-owner', g: 'm', arms: 8 },
  'parent-f': { role: 'parent', g: 'f', arms: 10 }, 'parent-m': { role: 'parent', g: 'm', arms: 8 }, 'friend-m': { role: 'friend', g: 'm', arms: 8 },
  'friend-f': { role: 'friend', g: 'f', arms: 8 },
  // [life-env2] the people of the work and Lisbon environments, and the player ten years on (chapter 3)
  'manager-f': { role: 'manager', g: 'f', arms: 10 }, 'cafe-manager-f': { role: 'manager', g: 'f', arms: 10 }, 'mentor-m': { role: 'mentor', g: 'm', arms: 8 }, 'colleague-m': { role: 'colleague', g: 'm', arms: 8 }, 'local-m': { role: 'local', g: 'm', arms: 8 },
  'partner-f': { role: 'partner', g: 'f', arms: 8 }, 'partner-m': { role: 'partner', g: 'm', arms: 8 },
  'employee-f': { role: 'employee', g: 'f', arms: 10 }, 'employee-m': { role: 'employee', g: 'm', arms: 8 }, 'customer-f': { role: 'customer', g: 'f', arms: 10 },
  'shop-rival': { role: 'rival', g: 'm', arms: 8 },
  'buyer-m': { role: 'buyer', g: 'm', arms: 8 },
  'realtor-f': { role: 'realtor', g: 'f', arms: 8 },
  'hero-m-30': { role: 'player', g: 'm', arms: 13 }, 'hero-f-30': { role: 'player', g: 'f', arms: 8 }, 'hero-n-30': { role: 'player', g: 'n', arms: 10 },
});
const TIER_SUFFIX = { high: '', medium: '-md', low: '-lo' };
/** The files of a character for a tier's `asset` ('high' | 'medium' | 'low'): the model differs per tier, tracks and manifest do not. */
export const castFiles = (id, asset = 'high') => ({ model: DIR + id + (TIER_SUFFIX[asset] || '') + '.glb', anims: DIR + id + '-anims.glb', manifest: DIR + id + '.json' });
/** The player's character for a life's form ('m' | 'f' | 'n'; anything else is the neutral one). */
export const heroCast = (gender) => 'hero-' + (gender === 'm' || gender === 'f' ? gender : 'n');
/** Which cast entry plays a shop owner: by the grammatical form the scene view gives; an unknown form picks by the name. */
export function ownerCast(cast) {
  const g = cast && (cast.g === 'f' || cast.g === 'm') ? cast.g : null; let h = 0; for (const c of String((cast && cast.name) || '')) h = (h * 31 + c.codePointAt(0)) >>> 0;
  return 'shop-owner-' + (g || (h % 2 ? 'f' : 'm'));
}

/**
 * Fetch and parse a model. Rejects with an Error whose .reason is 'timeout' | 'network' | 'parse' | 'aborted'.
 * @param {string} url
 * @param {{onProgress?:(f:{loaded:number,total:number})=>void, signal?:{aborted:boolean}, timeoutMs?:number}} o
 */
export function loadCharacter(url, o = {}) {
  return new Promise((resolve, reject) => {
    let done = false; const t0 = performance.now(); let bytes = 0;
    const fail = (reason, e) => { if (done) return; done = true; clearTimeout(timer); const err = new Error('character: ' + reason + (e && e.message ? ' — ' + e.message : '')); err.reason = reason; reject(err); };
    const timer = setTimeout(() => fail('timeout'), o.timeoutMs || LOAD_TIMEOUT_MS);
    const loader = new GLTFLoader();
    loader.load(url, (gltf) => {
      if (done) { disposeObject(gltf.scene); return; }
      if (o.signal && o.signal.aborted) { disposeObject(gltf.scene); return fail('aborted'); }
      done = true; clearTimeout(timer);
      try { resolve({ gltf, bytes, ms: performance.now() - t0 }); } catch (e) { reject(e); }
    }, (ev) => { bytes = ev.loaded || bytes; if (!done && o.onProgress) o.onProgress({ loaded: ev.loaded || 0, total: ev.lengthComputable ? ev.total : 0 }); },
    (e) => fail(/JSON|parse|glTF|Unexpected/i.test(String(e && e.message)) ? 'parse' : 'network', e));
  });
}

/**
 * The animation tracks of a character (bone rotations and the position of the hips; no mesh, no texture).
 * → { clips: Map<name, THREE.AnimationClip>, bytes }
 */
export function loadAnimations(url, o = {}) {
  return new Promise((resolve, reject) => {
    let done = false, bytes = 0;
    const fail = (reason, e) => { if (done) return; done = true; clearTimeout(timer); const err = new Error('animations: ' + reason + (e && e.message ? ' — ' + e.message : '')); err.reason = reason; reject(err); };
    const timer = setTimeout(() => fail('timeout'), o.timeoutMs || LOAD_TIMEOUT_MS);
    new GLTFLoader().load(url, (gltf) => { if (done) return; done = true; clearTimeout(timer); resolve({ clips: new Map(gltf.animations.map((c) => [c.name, c])), bytes }); },
      (ev) => { bytes = ev.loaded || bytes; }, (e) => fail(/JSON|parse|glTF|Unexpected/i.test(String(e && e.message)) ? 'parse' : 'network', e));
  });
}

/** The manifest of a cast member (small JSON, through three's own loader). */
function loadManifest(url, o = {}) {
  return new Promise((resolve, reject) => {
    let done = false; const fail = (reason) => { if (done) return; done = true; clearTimeout(t); reject(Object.assign(new Error('manifest: ' + reason), { reason })); };
    const t = setTimeout(() => fail('timeout'), o.timeoutMs || LOAD_TIMEOUT_MS), l = new THREE.FileLoader(); l.setResponseType('json');
    l.load(url, (j) => { if (done) return; done = true; clearTimeout(t); if (j && j.animations && j.animations.clips) resolve(j); else reject(Object.assign(new Error('manifest: parse'), { reason: 'parse' })); }, undefined, () => fail('network'));
  });
}
/** Prepare a character for a tier: matte, no metal, the shared tint, shadows. */
export function fixBaked(root, tier, tint = WORLD_TINT) {
  root.traverse((o) => {
    if (!o.isMesh) return; o.frustumCulled = false;      // always in view; the bind-pose bounds do not follow the pose
    o.castShadow = true; o.receiveShadow = !!tier.selfShadow;
    const m = o.material; m.metalness = 0; m.roughness = 0.82; m.envMapIntensity = 0; m.color.setRGB(tint[0], tint[1], tint[2]);
    if (m.map) { m.map.anisotropy = tier.anisotropy || 1; m.map.colorSpace = THREE.SRGBColorSpace; } m.needsUpdate = true;
  });
}
/**
 * Load one cast member: its model, its tracks and its manifest, together.
 * → { id, model, clips: Map<name, AnimationClip>, height, walkSpeed, bytes, manifest }
 */
export async function loadCast(id, tier, base = '', o = {}) {
  if (!CAST[id]) throw Object.assign(new Error('cast: unknown ' + id), { reason: 'parse' });
  const f = castFiles(id, tier.asset), [res, tracks, man] = await Promise.all([loadCharacter(base + f.model, o), loadAnimations(base + f.anims, o), loadManifest(base + f.manifest, o)]);
  fixBaked(res.gltf.scene, tier);
  return { id, arms: CAST[id].arms || 0, model: res.gltf.scene, clips: tracks.clips, height: man.heightM, walkSpeed: man.animations.clips.walk.speedMps, bytes: res.bytes + tracks.bytes, manifest: man };
}
/**
 * A second body from an already loaded character (own skeleton and materials, the SAME geometry and textures): what stands in
 * for a cast member whose own files did not arrive. `tint` makes it read as someone else.
 */
export function cloneCharacter(model, tier, tint = [0.62, 0.74, 0.8]) {
  const copy = cloneSkinned(model); copy.traverse((o) => { if (o.isMesh) o.material = o.material.clone(); }); fixBaked(copy, tier, tint); return copy;
}

/** RULES ≥ 6 (pacing, "the hero grows older"): how grey the hair of the hero looks at this age. The model is about 33; from 45 on a little grey, never more than two thirds. 0 → nothing is touched. */
export const greyOf = (age) => (Number.isFinite(age) && age > 45 ? Math.min(0.65, Math.round((age - 45) * 3) / 100) : 0);
/**
 * No new asset: the hero is ONE baked mesh with ONE texture, so there is no hair material to tint. The material is told to grey the DARK pixels of the
 * top of the head (the hair) by `grey` (0–0.65). The face and the clothes are not dark-and-high at the same time, so they stay as they were.
 */
export function ageLook(root, age) {
  const grey = greyOf(age); if (!grey) return 0;
  root.traverse((o) => {
    if (!o.isMesh || !o.material || o.userData.aged) return;
    const g = o.geometry; if (g && !g.boundingBox) g.computeBoundingBox(); const bb = g && g.boundingBox; if (!bb) return;
    const lo = bb.min.y + (bb.max.y - bb.min.y) * 0.9, hi = bb.max.y; o.userData.aged = grey;
    o.material.onBeforeCompile = (sh) => {
      sh.uniforms.uGrey = { value: grey }; sh.uniforms.uHeadLo = { value: lo }; sh.uniforms.uHeadHi = { value: hi };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAgeY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAgeY = position.y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAgeY; uniform float uGrey; uniform float uHeadLo; uniform float uHeadHi;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n{ float l = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)); float h = smoothstep(0.34, 0.12, l) * smoothstep(uHeadLo, uHeadLo + (uHeadHi - uHeadLo) * 0.25, vAgeY); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.66, 0.66, 0.68), h * uGrey); }');
    };
    o.material.customProgramCacheKey = () => 'aged' + grey; o.material.needsUpdate = true;
  });
  return grey;
}

/** Free everything a loaded object owns on the GPU and in decoded-image memory. */
export function disposeObject(root) {
  const skels = new Set();
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.isSkinnedMesh && o.skeleton) skels.add(o.skeleton);
    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of mats) {
      for (const k of Object.keys(m)) { const v = m[k]; if (v && v.isTexture) { v.dispose(); const img = v.source && v.source.data; if (img && typeof img.close === 'function') { try { img.close(); } catch (e) { /* already closed */ } } } }
      m.dispose();
    }
  });
  for (const s of skels) s.dispose();
}

/* ------------------------------------------------------------ the rig */
/** The 24 bones of the Meshy biped skeleton (head_end and headfront are end markers). */
export const BONES = ['Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'head_end', 'headfront',
  'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];

/**
 * The rig in "character space": X = the character's left, Y = up, Z = the way it faces, the floor at y = 0.
 * `group` is what the locomotion moves (position x/z and rotation.y); the model hangs inside it, lifted so the soles touch 0.
 * `opts.scale` makes a shorter or taller character. For every bone the rest pose is recorded once.
 */
export function createRig(model, opts = {}) {
  const scale = opts.scale || 1; model.scale.setScalar(scale);
  const group = new THREE.Group(); group.name = 'hero'; group.rotation.order = 'YXZ';
  model.position.set(0, 0, 0); group.add(model); group.updateMatrixWorld(true);
  // floor and height: the bounds of the meshes as they stand in the bind pose (the skeleton is in centimetres under a 0.01 node)
  let minY = Infinity, maxY = -Infinity; const box = new THREE.Box3();
  model.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); minY = Math.min(minY, box.min.y); maxY = Math.max(maxY, box.max.y); } });
  model.position.set(0, -minY, 0); group.updateMatrixWorld(true);
  if (!(maxY - minY > 0.5)) { minY = 0; maxY = 1.72 * scale; }
  const bone = {}, rest = {};
  model.traverse((o) => { if (o.isBone) bone[o.name] = o; });
  for (const [name, b] of Object.entries(bone)) rest[name] = { q: b.quaternion.clone(), p: b.position.clone(), wq: b.getWorldQuaternion(new THREE.Quaternion()), wp: b.getWorldPosition(new THREE.Vector3()) };
  return {
    group, model, bone, rest, missing: BONES.filter((n) => !bone[n]),
    // the height comes from the cast table (the bounds of a skinned mesh under a scaled armature are not in world units)
    height: (opts.height || 1.72) * scale,
    /** Back to the bind pose of the file. */
    reset() { for (const [name, b] of Object.entries(bone)) { b.quaternion.copy(rest[name].q); b.position.copy(rest[name].p); } },
  };
}
