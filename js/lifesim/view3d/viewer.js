// מסלול חיים · view3d — the character viewer: one WebGL canvas with the hero, lights, a floor, an orbit camera and readouts.
// Self-contained: imports three (vendored) and its own siblings only — nothing from the game or the engine. It is loaded by a
// page only when that page asks for 3D (dynamic import), so a page that never shows the character never fetches three.js.
//
//   const v = createViewer(container, { quality: 'auto', light: 'day', camera: 'full', reducedMotion: 'auto' });
//   await v.ready;  v.play('walk');  v.setQuality('low');  v.dispose();
//
// States (container.dataset.status): loading → ready, or → fallback (no WebGL · context lost · load failed · the player's
// choice '2d'). A lost context shows the 2D card at once and comes back by itself when the browser restores the context.
// Nothing is hidden behind effects: no bloom, no blur, no fog over the character. Colour: linear workflow, ACES filmic tone
// mapping, sRGB output. Lights: a warm key (the only shadow caster), a cool fill, a rim from behind, a sky/ground hemisphere.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TIERS, autoTier, probeWebGL, stepDown, envOf } from './quality.js';
import { HERO_FILES, ANIM_FILE, loadCharacter, loadAnimations, fixMaterials, disposeObject, createRig } from './character.js';
import { createAnimator, CLIPS } from './anim.js';
import { renderFallback, REASON_TEXT } from './fallback.js';

export { CLIPS };
export const LIGHTS = Object.freeze({
  day: { bg: 0x8c8474, floor: 0xb89f7e, exposure: 1.12, hemi: [0xfff3e4, 0xa08a6c, 1.5], key: [0xfff0dc, 2.3, [2.4, 4.6, 3.2]], fill: [0xdfe6ff, 0.85, [-3.2, 2.2, 2.6]], rim: [0xffffff, 1.5, [-1.6, 3.2, -4.2]] },
  interior: { bg: 0x60574c, floor: 0x8c7a62, exposure: 1.05, hemi: [0xffe6cc, 0x6a5a48, 0.95], key: [0xffdcb4, 2.1, [1.7, 3.3, 2.3]], fill: [0xe6d2bc, 0.55, [-2.8, 1.6, 2.2]], rim: [0xffd2a0, 0.8, [1.8, 2.6, -3.6]] },
});
export const CAMERAS = Object.freeze({
  full: { target: [0, 0.9, 0], pos: [0.95, 1.25, 4.5], fov: 32 },
  face: { target: [0, 1.575, 0.02], pos: [0.2, 1.6, 0.86], fov: 26 },
  walk: { target: [0, 0.92, 0], pos: [1.2, 1.3, 4.9], fov: 34 },
  sit: { target: [0, 0.78, -0.1], pos: [2.5, 1.2, 2.7], fov: 32 },
  talk: { target: [0, 1.36, 0], pos: [0.55, 1.46, 1.75], fov: 30 },
});
const ADAPT_AFTER_MS = 2500, ADAPT_BAD_MS = 45;   // auto quality: after 2.5 s, a median frame above 45 ms steps one tier down

function blobTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.45, 'rgba(0,0,0,0.55)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const texBytes = (t) => { const i = t && t.image; if (!i || !i.width) return 0; return Math.round(i.width * i.height * 4 * (t.generateMipmaps ? 4 / 3 : 1)); };

export function createViewer(container, opts = {}) {
  const O = { quality: 'auto', light: 'day', camera: 'full', reducedMotion: 'auto', base: '', onState: null, labels: {}, ...opts };
  const S = { status: 'loading', reason: null, quality: O.quality, tier: null, light: O.light, camera: O.camera, disposed: false, paused: false, contextLost: false, autoStepped: 0,
    load: { url: null, bytes: 0, ms: 0, firstFrameMs: 0 }, gl: null, reduced: false, dirty: true };
  let renderer = null, canvas = null, scene = null, camera = null, controls = null, lights = null, floor = null, blobs = [], blobTex = null;
  let clipsP = null, rig = null, anim = null, model = null, raf = 0, last = 0, t0 = performance.now(), loadToken = { aborted: false };
  const frames = [], renders = []; let adaptT = 0, lastInfo = { calls: 0, triangles: 0 }, camAnim = null, prevPos = new THREE.Vector3();
  const subs = new Set(); const mql = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

  // ---- DOM
  container.classList.add('v3'); container.dataset.status = 'loading';
  const stage = document.createElement('div'); stage.className = 'v3-stage';
  const loadEl = document.createElement('div'); loadEl.className = 'v3-load'; loadEl.setAttribute('role', 'status');
  loadEl.innerHTML = '<p class="v3-load-text"></p><div class="v3-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="טעינת הדמות"><i></i></div>';
  const fbEl = document.createElement('div'); fbEl.className = 'v3-fallback'; fbEl.hidden = true; fbEl.tabIndex = 0; fbEl.setAttribute('role', 'group'); fbEl.setAttribute('aria-label', 'תצוגה קלה של הדמות');   // focusable: on a short screen the card scrolls
  container.append(stage, loadEl, fbEl);
  const setLoad = (text, f) => { loadEl.querySelector('.v3-load-text').textContent = text; const bar = loadEl.querySelector('.v3-bar'); if (f == null) bar.removeAttribute('aria-valuenow'); else { bar.setAttribute('aria-valuenow', String(Math.round(f * 100))); bar.firstChild.style.width = Math.round(f * 100) + '%'; } bar.classList.toggle('v3-bar-busy', f == null); };

  function setStatus(status, reason = null) {
    S.status = status; S.reason = reason; container.dataset.status = status; container.dataset.reason = reason || '';
    loadEl.hidden = status !== 'loading'; fbEl.hidden = status !== 'fallback'; stage.hidden = status === 'fallback';
    if (status === 'fallback') renderFallback(fbEl, { reason, base: O.base, onRetry: reason === '2d' ? null : () => api.retry(), detail: REASON_TEXT[reason] });
    notify();
  }
  const notify = () => { const s = api.state(); if (O.onState) O.onState(s); for (const f of subs) f(s); };
  const reducedNow = () => (O.reducedMotion === 'auto' ? !!(mql && mql.matches) : !!O.reducedMotion);
  function applyReduced() { S.reduced = reducedNow(); container.dataset.motion = S.reduced ? 'reduce' : 'full'; if (anim) anim.setAmbient(S.reduced ? 0 : 1); if (controls) controls.enableDamping = !S.reduced; S.dirty = true; }

  // ---- renderer and scene (rebuilt when the tier changes: antialiasing is a property of the context)
  function buildRenderer() {
    const tier = TIERS[S.tier];
    canvas = document.createElement('canvas'); canvas.className = 'v3-canvas'; canvas.tabIndex = 0; canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', O.labels.canvas || 'הדמות בתלת־ממד. אפשר לסובב בגרירה ולהתקרב בצביטה או בגלגלת; מקשי החצים מסובבים, פלוס ומינוס מקרבים ומרחיקים.');
    stage.append(canvas);
    renderer = new THREE.WebGLRenderer({ canvas, antialias: tier.antialias, alpha: false, powerPreference: 'high-performance', stencil: false });
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = tier.shadow > 0; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, tier.pixelRatio));
    renderer.info.autoReset = false;   // reset by hand before each frame, so the counts include the shadow pass
    canvas.addEventListener('webglcontextlost', onLost, false); canvas.addEventListener('webglcontextrestored', onRestored, false);
    canvas.addEventListener('keydown', onKey);
    if (!scene) buildScene();
    applyTierToScene(); applyLight(S.light);
    controls = new OrbitControls(camera, canvas);
    controls.enablePan = false; controls.enableDamping = !S.reduced; controls.dampingFactor = 0.09; controls.minDistance = 0.5; controls.maxDistance = 9; controls.maxPolarAngle = Math.PI * 0.515; controls.minPolarAngle = 0.15;
    controls.zoomSpeed = 0.9; controls.rotateSpeed = 0.75; controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    controls.addEventListener('change', () => { S.dirty = true; });
    controls.addEventListener('start', () => { camAnim = null; });
    setCamera(S.camera, true); resize();
  }
  function buildScene() {
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(32, 1, 0.08, 60);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1), key = new THREE.DirectionalLight(0xffffff, 1), fill = new THREE.DirectionalLight(0xffffff, 1), rim = new THREE.DirectionalLight(0xffffff, 1);
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 3;
    const sc = key.shadow.camera; sc.left = -1.7; sc.right = 1.7; sc.top = 2.3; sc.bottom = -1.2; sc.near = 0.5; sc.far = 14;
    scene.add(hemi, key, key.target, fill, fill.target, rim, rim.target); lights = { hemi, key, fill, rim };
    floor = new THREE.Mesh(new THREE.CircleGeometry(11, 48), new THREE.MeshStandardMaterial({ color: 0xb89f7e, roughness: 0.92, metalness: 0 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    scene.fog = new THREE.Fog(0x8c8474, 7.5, 11);   // only blends the far edge of the floor into the backdrop; the character stays well in front of it
    blobTex = blobTexture();
    for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.5, toneMapped: false, color: 0x000000 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.004 + i * 0.001; m.renderOrder = 1; scene.add(m); blobs.push(m); }
  }
  function applyTierToScene() {
    const tier = TIERS[S.tier], key = lights.key; key.castShadow = tier.shadow > 0;
    if (tier.shadow && key.shadow.mapSize.x !== tier.shadow) { key.shadow.mapSize.set(tier.shadow, tier.shadow); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } }
    if (!tier.shadow && key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; }
    if (model) fixMaterials(model, tier);
    container.dataset.tier = S.tier; S.dirty = true;
  }
  function applyLight(name) {
    const L = LIGHTS[name] || LIGHTS.day; S.light = LIGHTS[name] ? name : 'day';
    scene.background = new THREE.Color(L.bg); scene.fog.color.set(L.bg); floor.material.color.set(L.floor); renderer.toneMappingExposure = L.exposure;
    lights.hemi.color.set(L.hemi[0]); lights.hemi.groundColor.set(L.hemi[1]); lights.hemi.intensity = L.hemi[2];
    for (const k of ['key', 'fill', 'rim']) { lights[k].color.set(L[k][0]); lights[k].intensity = L[k][1]; lights[k].userData.off = new THREE.Vector3(...L[k][2]); }
    container.dataset.light = S.light; S.dirty = true; placeLights();
  }
  function placeLights() { const p = anim ? anim.position : prevPos; for (const k of ['key', 'fill', 'rim']) { const l = lights[k]; l.target.position.set(p.x, 0.9, p.z); l.position.copy(l.userData.off).add(l.target.position); l.target.updateMatrixWorld(); } }

  // ---- camera
  function setCamera(name, instant) {
    const C = CAMERAS[name] || CAMERAS.full; S.camera = CAMERAS[name] ? name : 'full'; const p = anim ? anim.position : new THREE.Vector3();
    const portrait = container.clientHeight > container.clientWidth * 1.15, wide = container.clientWidth > container.clientHeight * 1.9;
    const tgt = new THREE.Vector3(...C.target).add(p), pos = new THREE.Vector3(...C.pos).add(p);
    // a narrow portrait canvas sees less to the sides (move back a little); a wide short one has room to come closer
    const k = portrait && (name === 'walk' || name === 'sit') ? 1.2 : wide && (name === 'full' || name === 'walk') ? 0.8 : 1; pos.sub(tgt).multiplyScalar(k).add(tgt);
    if (instant || S.reduced || !controls) { camera.position.copy(pos); camera.fov = C.fov; camera.updateProjectionMatrix(); if (controls) { controls.target.copy(tgt); controls.update(); } camAnim = null; } else camAnim = { t: 0, p0: camera.position.clone(), t0: controls.target.clone(), f0: camera.fov, p1: pos.sub(p), t1: tgt.sub(p), f1: C.fov, base: p.clone() };
    container.dataset.camera = S.camera; S.dirty = true; notify();
  }
  /** Orbit / zoom without a pointer: used by the keyboard and by the on-screen buttons. */
  function orbit(dTheta, dPhi, zoom) {
    if (!controls) return; camAnim = null;
    const off = camera.position.clone().sub(controls.target), sp = new THREE.Spherical().setFromVector3(off);
    sp.theta += dTheta; sp.phi = Math.min(controls.maxPolarAngle, Math.max(controls.minPolarAngle, sp.phi + dPhi)); sp.radius = Math.min(controls.maxDistance, Math.max(controls.minDistance, sp.radius * (zoom || 1)));
    camera.position.copy(off.setFromSpherical(sp).add(controls.target)); controls.update(); S.dirty = true;
  }
  function onKey(e) {
    const k = e.key; const step = 12 * Math.PI / 180;
    if (k === 'ArrowLeft') orbit(-step, 0); else if (k === 'ArrowRight') orbit(step, 0); else if (k === 'ArrowUp') orbit(0, -step / 2); else if (k === 'ArrowDown') orbit(0, step / 2);
    else if (k === '+' || k === '=') orbit(0, 0, 0.85); else if (k === '-' || k === '_') orbit(0, 0, 1 / 0.85); else return;
    e.preventDefault();
  }
  function resize() {
    if (!renderer) return; const w = Math.max(1, container.clientWidth), h = Math.max(1, stage.clientHeight || container.clientHeight);
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); S.dirty = true;
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => resize()) : null; if (ro) ro.observe(container);

  // ---- the loop
  function frame(now) {
    raf = 0; if (S.disposed || S.paused || S.status !== 'ready' || S.contextLost) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
    tick(dt, now);
  }
  function tick(dt, now, force) {
    const wasMoving = anim.moving;
    anim.update(dt);
    const p = anim.position; if (p.x !== prevPos.x || p.z !== prevPos.z) { const dx = p.x - prevPos.x, dz = p.z - prevPos.z; camera.position.x += dx; camera.position.z += dz; controls.target.x += dx; controls.target.z += dz; prevPos.copy(p); placeLights(); }
    if (camAnim) { camAnim.t = Math.min(1, camAnim.t + dt / 0.7); const e = camAnim.t * camAnim.t * (3 - 2 * camAnim.t); camera.position.lerpVectors(camAnim.p0, camAnim.p1.clone().add(p), e); controls.target.lerpVectors(camAnim.t0, camAnim.t1.clone().add(p), e); camera.fov = camAnim.f0 + (camAnim.f1 - camAnim.f0) * e; camera.updateProjectionMatrix(); if (camAnim.t >= 1) camAnim = null; S.dirty = true; }
    controls.update();
    const f = anim.feetWorld(); const fy = [f.liftL, f.liftR], fp = [f.l, f.r];
    for (let i = 0; i < 2; i++) { const b = blobs[i]; const yw = anim.info().yaw; b.position.x = fp[i].x + Math.sin(yw) * 0.045; b.position.z = fp[i].z + Math.cos(yw) * 0.045; const k = 1 - Math.min(1, fy[i] / 0.09); b.scale.set(0.2 + 0.1 * (1 - k), 0.34 + 0.1 * (1 - k), 1); b.rotation.z = yw; b.material.opacity = (TIERS[S.tier].shadow ? 0.34 : 0.5) * (0.45 + 0.55 * k); }
    // render on demand under reduced motion: an idle, unmoving character is not redrawn 60 times a second
    if (!(force || S.dirty || wasMoving || anim.moving || camAnim)) return;
    // a context can be gone before its 'webglcontextlost' event arrives: drawing then makes three.js compile against a dead
    // context and throw. Never draw on a lost context; show the card now, the event (and the restore) follow.
    if (renderer.getContext().isContextLost()) { if (!S.contextLost) { S.contextLost = true; stop(); setStatus('fallback', 'context-lost'); } return; }
    const r0 = performance.now(); renderer.info.reset(); renderer.render(scene, camera); const r1 = performance.now(); S.dirty = false; S.renders = (S.renders || 0) + 1;
    lastInfo = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    if (now != null) { if (frames.t != null) { frames.push(now - frames.t); if (frames.length > 180) frames.shift(); } frames.t = now; renders.push(r1 - r0); if (renders.length > 180) renders.shift(); }
    if (!S.load.firstFrameMs) { S.load.firstFrameMs = Math.round(performance.now() - t0); notify(); }
    if (S.quality === 'auto' && now != null) adapt(now);
  }
  function adapt(now) {
    if (!adaptT) adaptT = now; if (now - adaptT < ADAPT_AFTER_MS || frames.length < 20) return;
    const med = [...frames].sort((a, b) => a - b)[frames.length >> 1]; adaptT = now;
    const down = stepDown(S.tier); if (med > ADAPT_BAD_MS && down) { S.autoStepped++; switchTier(down); }
  }
  function start() { if (!raf && !S.paused && !S.frozen && S.status === 'ready' && !S.contextLost) { last = performance.now(); frames.t = null; raf = requestAnimationFrame(frame); } }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  const onVis = () => { S.paused = document.hidden; if (S.paused) stop(); else { S.dirty = true; start(); } notify(); };
  document.addEventListener('visibilitychange', onVis);
  const onMql = () => applyReduced(); if (mql && mql.addEventListener) mql.addEventListener('change', onMql);

  // ---- context loss
  function onLost(e) { e.preventDefault(); S.contextLost = true; stop(); if (S.status !== 'fallback' || S.reason !== 'context-lost') setStatus('fallback', 'context-lost'); }
  function onRestored() {
    if (S.disposed) return; S.contextLost = false; if (S.quality === '2d') return;
    if (!model) return void boot();
    // three.js re-creates its GL state by itself; if the first frame on the restored context still fails, start over
    try { setStatus('ready'); S.dirty = true; resize(); tick(0, null, true); start(); } catch (e) { console.warn('view3d: restore failed, rebuilding', e); teardownGL(); boot(); }
  }

  // ---- loading
  async function loadModel() {
    const tier = TIERS[S.tier], url = O.base + HERO_FILES[tier.asset]; const token = loadToken = { aborted: false };
    if (model && S.load.url === url) return;
    setStatus('loading'); setLoad(O.labels.loading || 'טוען את הדמות…', 0);
    const [res, tracks] = await Promise.all([loadCharacter(url, { signal: token, onProgress: (p) => { if (!token.aborted) setLoad(p.total ? `טוען את הדמות… ${Math.round(p.loaded / p.total * 100)}%` : `טוען את הדמות… ${(p.loaded / 1048576).toFixed(1)} מ״ב`, p.total ? p.loaded / p.total : null); } }), clipsP || (clipsP = loadAnimations(O.base + ANIM_FILE))]).catch((e) => { clipsP = null; throw e; });
    if (token.aborted || S.disposed) { disposeObject(res.gltf.scene); return; }
    dropModel();
    model = res.gltf.scene; fixMaterials(model, tier); rig = createRig(model); anim = createAnimator(rig, { clips: tracks.clips }); S.load.animBytes = tracks.bytes; anim.setAmbient(S.reduced ? 0 : 1);
    anim.on(() => notify());
    scene.add(rig.group, anim.props); S.load.url = url; S.load.bytes = res.bytes; S.load.ms = Math.round(res.ms); prevPos.set(0, 0, 0);
    if (rig.missing.length) console.warn('view3d: bones missing from the rig', rig.missing);
  }
  function dropModel() {
    if (!model) return; scene.remove(rig.group, anim.props); anim.disposeProps(); disposeObject(model); model = null; rig = null; anim = null;
  }
  async function boot() {
    try {
      S.gl = S.gl || probeWebGL();
      if (S.quality === '2d') { teardownGL(); return setStatus('fallback', '2d'); }
      if (!S.gl.ok) return setStatus('fallback', 'no-webgl');
      S.tier = S.quality === 'auto' ? (S.tier || autoTier(S.gl, envOf())) : S.quality; if (S.tier === '2d') return setStatus('fallback', 'no-webgl');
      if (!renderer) { try { buildRenderer(); } catch (e) { console.warn('view3d: no renderer', e); teardownGL(); return setStatus('fallback', 'no-webgl'); } }
      await loadModel(); if (S.disposed || S.quality === '2d') return;
      placeLights(); setCamera(S.camera, true); setStatus('ready'); S.dirty = true; start();
    } catch (e) { if (S.disposed) return; console.warn('view3d: load failed', e && e.reason, e); setStatus('fallback', e && e.reason === 'timeout' ? 'load-timeout' : 'load-failed'); }
  }
  function teardownGL() {
    stop(); loadToken.aborted = true; dropModel();
    if (controls) { controls.dispose(); controls = null; }
    if (scene) {
      if (lights.key.shadow.map) { lights.key.shadow.map.dispose(); lights.key.shadow.map = null; }
      floor.geometry.dispose(); floor.material.dispose(); for (const b of blobs) { b.geometry.dispose(); b.material.dispose(); } blobTex.dispose(); blobs = []; scene = null; camera = null; lights = null; floor = null;
    }
    if (renderer) {
      canvas.removeEventListener('webglcontextlost', onLost, false); canvas.removeEventListener('webglcontextrestored', onRestored, false); canvas.removeEventListener('keydown', onKey);
      S.lastDisposeInfo = { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs ? renderer.info.programs.length : 0 };
      renderer.dispose(); S.lastDisposeInfo.after = { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures };
      renderer.forceContextLoss(); canvas.remove(); renderer = null; canvas = null;
    }
    S.load.url = null; S.contextLost = false;
  }
  /** Change tier: a new context (antialiasing, pixel ratio, shadow map) and, when the asset differs, a new download. */
  async function switchTier(id) {
    if (S.disposed) return; const cam = camera ? { p: camera.position.clone(), t: controls.target.clone(), f: camera.fov } : null; const clip = anim ? anim.clip : 'idle';
    teardownGL(); S.tier = id; frames.length = 0; renders.length = 0; frames.t = null; adaptT = 0;
    await boot();
    if (cam && camera && S.status === 'ready') { camera.position.copy(cam.p); controls.target.copy(cam.t); camera.fov = cam.f; camera.updateProjectionMatrix(); controls.update(); S.dirty = true; }
    return clip;
  }

  const api = {
    ready: null,
    state() {
      return { status: S.status, reason: S.reason, quality: S.quality, tier: S.status === 'fallback' ? null : S.tier, light: S.light, camera: S.camera, clip: anim ? anim.clip : 'idle', reducedMotion: S.reduced, paused: S.paused,
        renderer: S.gl ? S.gl.renderer : null, software: S.gl ? S.gl.software : null, autoStepped: S.autoStepped, load: { ...S.load } };
    },
    on(fn) { subs.add(fn); return () => subs.delete(fn); },
    play(name, o) { if (!anim || S.status !== 'ready') return false; const ok = anim.play(name, o); S.dirty = true; start(); return ok; },
    async setQuality(q) {
      if (S.disposed || !['auto', 'high', 'medium', 'low', '2d'].includes(q)) return; S.quality = q; S.autoStepped = 0;
      if (q === '2d') { teardownGL(); S.tier = null; setStatus('fallback', '2d'); return; }
      const next = q === 'auto' ? autoTier(S.gl || (S.gl = probeWebGL()), envOf()) : q;
      if (next === '2d') { teardownGL(); return setStatus('fallback', 'no-webgl'); }
      if (S.status === 'ready' && next === S.tier && renderer) { notify(); return; }
      await switchTier(next); notify();
    },
    setLight(name) { if (scene && renderer) { applyLight(name); notify(); } else S.light = name; },
    setCamera(name, instant) { if (camera) setCamera(name, instant); else S.camera = name; },
    setReducedMotion(v) { O.reducedMotion = v; applyReduced(); notify(); },
    orbit,
    async retry() { if (S.disposed) return; if (S.quality === '2d') S.quality = 'auto'; teardownGL(); S.gl = null; await boot(); },
    /** Frame statistics and renderer.info. Texture memory is an ESTIMATE (RGBA8 + mip chain) — WebGL does not report real use. */
    stats() {
      const sorted = [...frames].sort((a, b) => a - b), n = sorted.length, rs = [...renders].sort((a, b) => a - b);
      const avg = n ? sorted.reduce((a, b) => a + b, 0) / n : 0; let tex = 0, texN = 0;
      if (model) { const seen = new Set(); model.traverse((o) => { const m = o.material; if (m && m.map && !seen.has(m.map)) { seen.add(m.map); tex += texBytes(m.map); texN++; } if (o.isSkinnedMesh && o.skeleton && o.skeleton.boneTexture && !seen.has(o.skeleton)) { seen.add(o.skeleton); const s = o.skeleton.boneTexture.image; tex += s.width * s.height * 16; texN++; } }); }
      const shadow = lights && lights.key.shadow.map ? lights.key.shadow.mapSize.x * lights.key.shadow.mapSize.y * 4 * (renderer && renderer.shadowMap.type === THREE.PCFSoftShadowMap ? 1 : 1) : 0;
      if (blobTex) { tex += texBytes(blobTex); texN++; }
      const dpr = renderer ? renderer.getPixelRatio() : 0;
      return { frames: n, fps: avg ? +(1000 / avg).toFixed(1) : 0, frameMs: +avg.toFixed(2), frameMedianMs: n ? +sorted[n >> 1].toFixed(2) : 0, frameP95Ms: n ? +sorted[Math.min(n - 1, Math.floor(n * 0.95))].toFixed(2) : 0,
        renderMs: rs.length ? +(rs.reduce((a, b) => a + b, 0) / rs.length).toFixed(2) : 0, renderMedianMs: rs.length ? +rs[rs.length >> 1].toFixed(2) : 0,
        drawCalls: lastInfo.calls, triangles: lastInfo.triangles, geometries: renderer ? renderer.info.memory.geometries : 0, textures: renderer ? renderer.info.memory.textures : 0, programs: renderer && renderer.info.programs ? renderer.info.programs.length : 0,
        textureBytesEstimate: tex, shadowMapBytesEstimate: shadow, pixelRatio: dpr, canvas: renderer ? [renderer.domElement.width, renderer.domElement.height] : [0, 0] };
    },
    dispose() {
      if (S.disposed) return; S.disposed = true; stop(); teardownGL();
      document.removeEventListener('visibilitychange', onVis); if (mql && mql.removeEventListener) mql.removeEventListener('change', onMql); if (ro) ro.disconnect();
      subs.clear(); stage.remove(); loadEl.remove(); fbEl.remove(); container.classList.remove('v3'); for (const k of ['status', 'reason', 'tier', 'light', 'camera', 'motion']) delete container.dataset[k];
      S.status = 'disposed';
    },
    /** Test and measurement hooks. Not used by the game. */
    debug: {
      get lastDisposeInfo() { return S.lastDisposeInfo || null; },
      /** Run the animation `seconds` forward in fixed 1/60 s steps without drawing, then draw once. */
      advance(seconds, measure) { if (!anim || S.status !== 'ready') return null; if (measure != null) anim.setMeasure(measure); const n = Math.round(seconds * 60); for (let i = 0; i < n; i++) { anim.update(1 / 60); } tick(0, null, true); return anim.info(); },
      info() { return anim ? anim.info() : null; },
      /** Stop / restart the live loop, so a test drives time with advance() alone. */
      freeze(on) { S.frozen = !!on; if (on) stop(); else start(); },
      footSlide(reset) { return anim ? anim.footSlide(reset) : null; },
      walkClipSpeed(v) { if (anim) anim.setWalkClipSpeed(v); },
      continuity(reset) { return anim ? anim.continuity(reset) : null; },
      signature() { return anim ? anim.signature() : null; },
      camera() { if (!camera) return null; const o = camera.position.clone().sub(controls.target); return { distance: +o.length().toFixed(4), azimuth: +Math.atan2(o.x, o.z).toFixed(4), polar: +Math.acos(o.y / o.length()).toFixed(4), fov: camera.fov, target: controls.target.toArray().map((v) => +v.toFixed(3)) }; },
      get renders() { return S.renders || 0; },
      /** Draw now and read a grid of pixels back. `model` counts samples that are neither the backdrop (top-left corner) nor the
       *  floor (bottom-left corner); orange / blue / skin count the polo, the trousers and the skin by colour. */
      sample(n = 24) {
        if (!renderer || S.status !== 'ready' || renderer.getContext().isContextLost()) return null; tick(0, null, true);
        const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(4), seen = new Set();
        const out = { total: 0, model: 0, orange: 0, blue: 0, skin: 0, colours: 0, size: [w, h] };
        renderer.info.reset(); renderer.render(scene, camera);
        const at = (x, y) => { gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [px[0], px[1], px[2]]; };
        const far = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 45;
        const bg = at(2, h - 3), fl = at(2, 2);   // GL rows start at the bottom
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
          const c = at(Math.floor((i + 0.5) * w / n), Math.floor((j + 0.5) * h / n)); out.total++; seen.add((c[0] >> 3) << 10 | (c[1] >> 3) << 5 | (c[2] >> 3));
          if (far(c, bg) && far(c, fl)) { out.model++; if (c[0] > 150 && c[0] > c[2] * 1.9 && c[1] > c[2] * 1.15 && c[1] < c[0] * 0.8) out.orange++; else if (c[2] > c[0] * 1.5 && c[2] > 50) out.blue++; else if (c[0] > 150 && c[1] > 100 && c[2] > 80 && c[0] > c[2] * 1.12) out.skin++; }
        }
        out.colours = seen.size; return out;
      },
      loseContext() { const e = renderer && renderer.getContext().getExtension('WEBGL_lose_context'); if (!e) return false; S._lose = e; e.loseContext(); return true; },
      restoreContext() { if (!S._lose) return false; S._lose.restoreContext(); return true; },
      bones() { return rig ? Object.keys(rig.bone).length : 0; },
      /** Draw the export's own rest pose (A-pose) once, untouched by the animator — to tell asset defects from animation defects. */
      restPose() { if (!rig || S.status !== 'ready') return false; stop(); rig.reset(); rig.group.position.set(0, 0, 0); rig.group.rotation.set(0, 0, 0); renderer.info.reset(); renderer.render(scene, camera); return true; },
      three: THREE.REVISION,
    },
  };
  applyReduced();
  api.ready = boot().then(() => api.state());
  return api;
}
