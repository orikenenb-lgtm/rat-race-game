// מסלול חיים · view3d — the hero: loading, material fix-ups, and the rig helper the animator works on.
// Self-contained (three + GLTFLoader only). The files come from tools/lifesim-hero-asset.mjs (docs/life-sim/ASSETS.md).
//
// Material fix-ups. glTF carries base colour, roughness and textures; it does NOT carry the two Blender shader-node tweaks of
// the chosen look, so they are redone here in the standard material's fragment shader (one extra mix each, no extra pass):
//   skin  — mix 60 % of the warm tint (0.62, 0.36, 0.24 linear) over the skin texture
//   eyes  — the iris (the saturated part of the eye texture) is darkened and partly desaturated; the sclera is left alone
// Everything else is the flat colour of the look: polo, trousers, hair, off-white shoes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

export const HERO_FILES = Object.freeze({ high: 'assets/lifesim/hero/hero.glb', low: 'assets/lifesim/hero/hero-lo.glb' });
export const LOOK = Object.freeze({
  polo: [0.80, 0.22, 0.08], trousers: [0.05, 0.09, 0.19], hair: [0.045, 0.025, 0.012], shoes: [0.82, 0.80, 0.76], brows: [0.05, 0.03, 0.015],
  skinTint: [0.62, 0.36, 0.24], skinMix: 0.6, irisDark: 0.85, irisDesat: 0.75, eyeLift: 0.16, hairLift: 1.6,
});
const LOAD_TIMEOUT_MS = 30000;

/**
 * Fetch and parse the character. Rejects with an Error whose .reason is 'timeout' | 'network' | 'parse' | 'aborted'.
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

const col = (a) => new THREE.Color().setRGB(a[0], a[1], a[2]);   // linear working-space values, like the Blender nodes

function skinShader(mat, look = LOOK) {
  mat.userData.uSkinTint = { value: col(look.skinTint) }; mat.userData.uSkinMix = { value: look.skinMix };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSkinTint = mat.userData.uSkinTint; sh.uniforms.uSkinMix = mat.userData.uSkinMix;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSkinTint; uniform float uSkinMix;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n\tdiffuseColor.rgb = mix( diffuseColor.rgb, uSkinTint, uSkinMix );');
  };
  mat.customProgramCacheKey = () => 'ls-skin';
}
function eyeShader(mat, look = LOOK) {
  mat.userData.uIris = { value: new THREE.Vector2(look.irisDark, look.irisDesat) };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uIris = mat.userData.uIris;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uIris;')
      .replace('#include <map_fragment>', `#include <map_fragment>
	{ float mx = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ), mn = min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) );
	  float iris = smoothstep( 0.10, 0.32, ( mx - mn ) / max( mx, 1e-3 ) );
	  float l = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
	  diffuseColor.rgb = mix( diffuseColor.rgb, mix( diffuseColor.rgb, vec3( l ), uIris.y ) * uIris.x, iris ); }`);
  };
  mat.customProgramCacheKey = () => 'ls-eye';
}

/** Make the loaded materials match the chosen look. Works on the optimised files and on the raw Blender export alike. */
export function fixMaterials(root, tier, look = LOOK) {
  const maxAniso = tier.anisotropy || 1; const seen = new Set(); const parts = {};
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;                       // one character, always in view; the bind-pose bounds do not follow the pose
    const m = o.material; const n = (m.name || '').toLowerCase();
    const part = /body/.test(n) ? 'skin' : /high-poly|eye(?!brow|lash)/.test(n) ? 'eyes' : /eyebrow/.test(n) ? 'brows' : /eyelash/.test(n) ? 'lashes' : /hair/.test(n) ? 'hair'
      : /polo|shirt/.test(n) ? 'polo' : /pants|trouser/.test(n) ? 'trousers' : /shoe/.test(n) ? 'shoes' : /teeth|tongue/.test(n) ? 'mouth' : 'other';
    parts[part] = o; o.userData.part = part;
    const card = part === 'brows' || part === 'lashes';
    o.castShadow = !card; o.receiveShadow = !!tier.selfShadow && !card && part !== 'eyes';
    o.renderOrder = card ? 2 : 0;
    if (seen.has(m)) return; seen.add(m);
    m.metalness = 0; m.envMapIntensity = 0; m.normalMap = null; m.clearcoat = 0;
    m.transparent = card; m.forceSinglePass = true; m.depthWrite = !card; m.alphaTest = card ? 0.02 : 0; m.side = card || part === 'hair' || part === 'polo' || part === 'trousers' ? THREE.DoubleSide : THREE.FrontSide;   // collar, hem and cuffs are single sheets
    if (!card) m.opacity = 1;
    if (m.map) { m.map.anisotropy = maxAniso; m.map.colorSpace = THREE.SRGBColorSpace; }
    switch (part) {
      case 'skin': m.color.setRGB(1, 1, 1); m.roughness = 0.58; skinShader(m, look); break;
      case 'eyes': m.color.setRGB(1, 1, 1); m.roughness = 0.12; m.emissiveMap = m.map; m.emissive.setRGB(look.eyeLift, look.eyeLift, look.eyeLift); eyeShader(m, look); break;   // the lift stands in for light scattered inside the eye socket
      case 'hair': m.map = null; m.color.copy(col(look.hair)).multiplyScalar(look.hairLift); m.roughness = 0.46; break;   // lifted: without the render's bounce light the exact albedo reads as black
      case 'polo': m.map = null; m.color.copy(col(look.polo)); m.roughness = 0.8; break;
      case 'trousers': m.map = null; m.color.copy(col(look.trousers)); m.roughness = 0.85; break;
      case 'shoes': m.map = null; m.color.copy(col(look.shoes)); m.roughness = 0.6; break;
      case 'brows': case 'lashes': m.color.copy(col(look.brows)); m.roughness = 0.7; break;
      default: break;
    }
    m.needsUpdate = true;
  });
  return parts;
}

/**
 * A second character from the same file: its own skeleton and its own materials (so it can wear another look), the SAME
 * geometry and textures as the original — nothing is downloaded or decoded twice. Dress it with fixMaterials(copy, tier, look).
 */
export function cloneCharacter(model) {
  const copy = cloneSkinned(model);
  copy.traverse((o) => { if (o.isMesh) o.material = o.material.clone(); });
  return copy;
}
/** A look for someone who is not the hero: the hero's values with other clothes, hair and skin tint. */
export function lookOf(over = {}) { return Object.freeze({ ...LOOK, ...over }); }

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

/**
 * The animation tracks of the library clips (assets/lifesim/hero/hero-anims.glb: bones' rotations and the hips' position, no
 * mesh, no texture). One download serves every character: an AnimationClip is bound to a skeleton only by an animator.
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

/* ------------------------------------------------------------ the cast
   A character is an entry here: a model file per tier, its own file of animation tracks (clips are NOT shareable between
   characters — each has its own rest pose), the speed its walk clip implies, and how its materials are prepared:
     'makehuman'  the first hero: flat colours and shader fix-ups by material name (fixMaterials)
     'baked'      a Meshy character: one baked base-colour texture, used as it is, under the shared world tint (fixBaked)
   The hero is just the entry `hero`; replacing it with a Meshy-made hero is a change of this table (and of the asset files). */
export const WORLD_TINT = Object.freeze([0.93, 0.89, 0.85]);   // what generated props and cast are multiplied by, so their toy-bright textures sit in the same light as the hero
export const CAST = Object.freeze({
  hero: { files: HERO_FILES, anims: 'assets/lifesim/hero/hero-anims.glb', look: 'makehuman', walkSpeed: 0.667, height: 1.72 },
  'shop-owner-f': { files: { high: 'assets/lifesim/cast/shop-owner-f.glb', low: 'assets/lifesim/cast/shop-owner-f.glb' }, anims: 'assets/lifesim/cast/shop-owner-f-anims.glb', look: 'baked', walkSpeed: 0.572, height: 1.58 },
  'shop-owner-m': { files: { high: 'assets/lifesim/cast/shop-owner-m.glb', low: 'assets/lifesim/cast/shop-owner-m.glb' }, anims: 'assets/lifesim/cast/shop-owner-m-anims.glb', look: 'baked', walkSpeed: 0.675, height: 1.74 },
});
/** Which cast entry plays a shop owner: by the grammatical form the scene view gives; an unknown form picks by the name. */
export function ownerCast(cast) {
  const g = cast && (cast.g === 'f' || cast.g === 'm') ? cast.g : null; let h = 0; for (const c of String((cast && cast.name) || '')) h = (h * 31 + c.codePointAt(0)) >>> 0;
  return 'shop-owner-' + (g || (h % 2 ? 'f' : 'm'));
}
/** Prepare a character whose look is baked into one texture. */
export function fixBaked(root, tier) {
  root.traverse((o) => {
    if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = true; o.receiveShadow = !!tier.selfShadow;
    const m = o.material; m.metalness = 0; m.roughness = 0.82; m.envMapIntensity = 0; m.color.setRGB(WORLD_TINT[0], WORLD_TINT[1], WORLD_TINT[2]);
    if (m.map) { m.map.anisotropy = tier.anisotropy || 1; m.map.colorSpace = THREE.SRGBColorSpace; } m.needsUpdate = true;
  });
}
/** Load one cast member for a tier: its model and its tracks, together. → { id, entry, model, clips, bytes } */
export async function loadCast(id, tier, base = '', o = {}) {
  const entry = CAST[id]; if (!entry) throw Object.assign(new Error('cast: unknown ' + id), { reason: 'parse' });
  const [res, tracks] = await Promise.all([loadCharacter(base + entry.files[tier.asset] , o), loadAnimations(base + entry.anims, o)]);
  if (entry.look === 'baked') fixBaked(res.gltf.scene, tier); else fixMaterials(res.gltf.scene, tier);
  return { id, entry, model: res.gltf.scene, clips: tracks.clips, bytes: res.bytes + tracks.bytes };
}

/* ------------------------------------------------------------ the rig */
export const ANIM_FILE = 'assets/lifesim/hero/hero-anims.glb';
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
