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

/* ------------------------------------------------------------ the rig */
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3();
export const BONES = ['Root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head',
  'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r',
  'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r'];
const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'];

/**
 * The rig in "character space": X = the character's left, Y = up, Z = the way it faces, the floor at y = 0.
 * `group` is what the locomotion moves (position x/z and rotation.y); the model hangs inside it, lifted so the soles touch 0.
 * For every bone the rest pose is recorded once: local position / rotation and the rotation and position in character space.
 */
export function createRig(model, opts = {}) {
  const scale = opts.scale || 1; model.scale.setScalar(scale);
  const group = new THREE.Group(); group.name = 'hero'; group.rotation.order = 'YXZ';
  // floor: the lowest vertex of the bind pose (positions are not quantised, so the geometry bounds are metres)
  let minY = Infinity, maxY = -Infinity;
  model.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); minY = Math.min(minY, o.geometry.boundingBox.min.y); maxY = Math.max(maxY, o.geometry.boundingBox.max.y); } });
  model.position.set(0, -minY * scale, 0); group.add(model); group.updateMatrixWorld(true);
  const bone = {}, rest = {};
  model.traverse((o) => { if (o.isBone) bone[o.name] = o; });
  for (const [name, b] of Object.entries(bone)) {
    rest[name] = { q: b.quaternion.clone(), p: b.position.clone(), wq: b.getWorldQuaternion(new THREE.Quaternion()), wp: b.getWorldPosition(new THREE.Vector3()) };
    rest[name].wqi = rest[name].wq.clone().invert();
  }
  const missing = BONES.filter((n) => !bone[n]);
  const fingers = { l: [], r: [] };
  for (const s of ['l', 'r']) for (const f of FINGERS) for (const i of [1, 2, 3]) { const b = bone[`${f}_0${i}_${s}`]; if (b) fingers[s].push({ b, f, i, q: b.quaternion.clone() }); }
  const len = (a, b) => rest[a].wp.distanceTo(rest[b].wp);
  const rig = {
    group, model, bone, rest, missing, fingers, height: (maxY - minY) * scale,
    upper: { l: len('upperarm_l', 'lowerarm_l'), r: len('upperarm_r', 'lowerarm_r') }, fore: { l: len('lowerarm_l', 'hand_l'), r: len('lowerarm_r', 'hand_r') },
    thigh: { l: len('thigh_l', 'calf_l'), r: len('thigh_r', 'calf_r') }, calf: { l: len('calf_l', 'foot_l'), r: len('calf_r', 'foot_r') },
    /** Rotate a bone by `d` given in character-space axes of the rest pose, carried by whatever its parents do. */
    setDelta(name, d) { const r = rest[name]; bone[name].quaternion.copy(r.q).multiply(_q.copy(r.wqi)).multiply(d).multiply(_q2.copy(r.wq)); },
    /** Back to the rest pose (the A-pose of the export). */
    reset() { for (const [name, b] of Object.entries(bone)) { b.quaternion.copy(rest[name].q); b.position.copy(rest[name].p); } },
    /** Finger curl 0..1 (0 = the export's open hand). Thumb curls less. */
    curl(side, c, spread = 0) {
      for (const f of fingers[side]) {
        const k = f.f === 'thumb' ? 0.35 : 1; const a = c * k * (f.i === 1 ? 0.85 : f.i === 2 ? 1.15 : 0.8) + (f.i === 1 && f.f !== 'thumb' ? spread : 0);
        f.b.quaternion.copy(f.q).multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), a));
      }
    },
  };
  return rig;
}
