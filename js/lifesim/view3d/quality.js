// מסלול חיים · view3d — quality tiers of the character view (brief v2 §26: high, medium, low and a light alternative).
// Self-contained: nothing here imports the game, the engine or js/render/**. No DOM access at import time.
//
// A tier is a small, explicit bundle of costs — there is no hidden effect (no bloom, no blur, no darkening):
//   pixelRatio  cap of devicePixelRatio (the main cost on phones: fill rate)
//   antialias   MSAA of the default framebuffer (needs a new WebGL context to change)
//   shadow      size of the one real-time shadow map (0 = none; the two blob shadows under the feet are always drawn)
//   selfShadow  the character also receives the shadow map (needs the larger map to look clean)
//   asset       which model file of a character is fetched: 'high' = 22k triangles + 1024² texture, 'medium' ≈ 14k + 1024²,
//               'low' ≈ 8k + 512² (assets/lifesim/cast/<id>.glb · <id>-md.glb · <id>-lo.glb)
//   anisotropy  cap of anisotropic filtering of the character textures
export const TIERS = Object.freeze({
  high: Object.freeze({ id: 'high', pixelRatio: 2, antialias: true, shadow: 2048, selfShadow: true, asset: 'high', anisotropy: 8 }),
  medium: Object.freeze({ id: 'medium', pixelRatio: 1.5, antialias: true, shadow: 1024, selfShadow: false, asset: 'medium', anisotropy: 4 }),
  low: Object.freeze({ id: 'low', pixelRatio: 1, antialias: false, shadow: 0, selfShadow: false, asset: 'low', anisotropy: 1 }),
});
export const TIER_IDS = Object.freeze(['high', 'medium', 'low']);
/** What the player may choose: 'auto', a tier, or '2d' (the light alternative: no WebGL at all). */
export const QUALITY_IDS = Object.freeze(['auto', 'high', 'medium', 'low', '2d']);

/** Can this browser give three.js r170 a context? (WebGL 2 only.) → { ok, renderer: string|null, software: boolean } */
export function probeWebGL(doc = globalThis.document) {
  const out = { ok: false, renderer: null, software: false, maxTexture: 0 };
  try {
    const c = doc.createElement('canvas'); const gl = c.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    if (!gl) return out;
    out.ok = true; out.maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE) | 0;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    out.renderer = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
    out.software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(out.renderer);
    const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();   // free the probe context at once
  } catch (e) { /* no WebGL */ }
  return out;
}

/**
 * The automatic first pick, from what the browser says about itself. It is a starting point only: the viewer measures real
 * frame times and steps down (never up) when the tier does not hold — see viewer.js `adapt`.
 * @param {{ok:boolean, software:boolean}} gl  result of probeWebGL
 * @param {{deviceMemory?:number, hardwareConcurrency?:number, userAgent?:string, saveData?:boolean, width?:number}} env
 * @returns {'high'|'medium'|'low'|'2d'}
 */
export function autoTier(gl, env = {}) {
  if (!gl || !gl.ok) return '2d';
  if (env.saveData) return 'low';
  if (gl.software) return 'low';
  const mem = env.deviceMemory || 0, cores = env.hardwareConcurrency || 0;
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(env.userAgent || '') || (env.width || 9999) < 600;
  if ((mem && mem <= 2) || (cores && cores <= 2)) return 'low';
  if (mobile) return (mem && mem >= 6 && cores >= 8) ? 'medium' : (mem && mem < 4) ? 'low' : 'medium';
  if ((mem && mem < 8) || (cores && cores < 6)) return 'medium';
  return 'high';
}

/** The tier below, or null when there is none (low is the last 3D tier; below it is the 2D card, never picked by itself). */
export function stepDown(id) { const i = TIER_IDS.indexOf(id); return i >= 0 && i < TIER_IDS.length - 1 ? TIER_IDS[i + 1] : null; }

export function envOf(win = globalThis) {
  const n = win.navigator || {};
  return { deviceMemory: n.deviceMemory, hardwareConcurrency: n.hardwareConcurrency, userAgent: n.userAgent, saveData: !!(n.connection && n.connection.saveData), width: win.innerWidth };
}
