// מירוץ העכברים 2.0 — three.js scene: per-world board + decor, landmarks, the growing city, the pawn and all the juice
// (drops, dust, labels, sparkles, confetti, shake, launches). No game rules here — game.js tells us what to show.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { AUTO_CAM, frameGoal } from './render/camframe.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { COUNTRY_BAND, COUNTRY_IDS, MOTION, labelColor, worldStyle, normLevel, kitParts, fixtureLevels, fixtureCity, fixtureCount, activityOf, ACTIVITY_ICON, ARCHETYPE_ICON, WORLD_STYLE } from './render/vocab.js';
import { hasStandin, buildStandin, paintWindows, paintPlant, stepBelt, paintBranch, paintStock, paintBuild, stepShop, stepCrane, buildCrane } from './render/standins3d.js';
import { paintEnergy, stepEnergy, paintHold, stepTicker } from './render/standins910.js';
import { paintSub, paintApp, cloudCount } from './render/standins1115.js';
import { paintDiv, paintFarm } from './render/standins1216.js';
import { paintBank, paintLab, paintIns, paintList, paintFund } from './render/standins1420.js';
import { paintPe, paintCity, paintPort, paintApex } from './render/standins2125.js';   // w21 / w22 / w23 / w25: the boardroom table, the master plan, the tanker port, the crowned tower   // w14 / w17 / w18 / w19 / w20: the bank, the lab's flasks, the insurer's lines, the listed company, the fund's book   // w12: a division's guarantee anchor / fence, health, deficit, storm · w16: the farm's fields, hedges, irrigation, silo   // w11: a subsidiary's country band, manager token + trust ring, supply marks · w15: the app's runway fuse + user cloud
import { paintClub, paintBillboard } from './render/standins13.js';   // w13: the stadium (stands ∝ seats, crowd ∝ fill, crane while building), billboards   // w9 / w10: energy sites (pulses ∝ output), holdings blocks (ticker band)   // w5–w8: procedural models (occupancy windows, production lines, storefronts, building sites)
import { resolveTier, TIER_CONFIG, tierDpr, makeGovernor, qualityPref, setEnv } from './render/quality.js';
import { bus } from './bus.js';
import { flattenModel, flatEnabled, LIT_RE, isSharedFlat, litCopy, flatFallback, FLAT_KEY } from './render/flatten.js';
import { createKit } from './render/kit3d.js';
import { tileText } from './render/tiles.js';

let renderer, scene, camera, controls, hemi, sun, fill;
let worldGroup, cityGroup, fxGroup, pawn = null, pawnRing = null, pawnKey = '';
let world = null, theme = null;
let speed = 1;
let hopping = false;
let shakeUntil = 0, shakeDur = 1, shakeAmp = 0;
let viewRect = null;
let centerMat = null, tileFrames = null, landmarkCount = 0, pedestalCount = 0;
const tweens = [];
const updaters = new Set();
const disposables = [];
export let lowPower = false;
// T5: quality tier (§8.1), reduced motion (§7.2), frame accounting (§8.5)
let tier = 'high', cfg = TIER_CONFIG.high, coarse = false, reduced = false, pageHidden = false;
let framesRendered = 0, turnMs = 0, fpsBuf = [], governor = null, kit = null;
let loopFn = null, onVis = null, onPtr = [], offBus = [], perfEl = null, perfTimer = 0, onOnline = null;
const pickCbs = new Set(), tileCbs = new Set();

const loader = new GLTFLoader();
const cache = new Map();   // url -> Promise<Group>
const ready = new Map();   // url -> Group (loaded)
const failed = new Set();  // model names whose GLB failed or timed out (T1: S-N6 notice)
/** T1: renderer kind for game.js ('3d' | '2d' board2d.js | 'none' null.js) */
export const kind = '3d';
const GLB_TIMEOUT_MS = 15000;
let onResize = null, ctxCbs = [];

/** Animation speed factor: 1 normal, 0.5 = turbo (durations are multiplied by it). */
export function setSpeed(f) { speed = f; }
const D = (ms) => Math.max(1, ms * speed);

/* ============================================================ setup */
/** Is the GPU a software renderer? Probed on a throw-away context BEFORE the real one, so antialias can follow the tier. */
function probeLowPower() {
  try {
    const c = document.createElement('canvas'); const gl = c.getContext('webgl2') || c.getContext('webgl'); if (!gl) return false;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rn = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    try { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) { /* ignore */ }
    return /swiftshader|llvmpipe|software|basic render/i.test(rn);
  } catch (e) { return false; }
}
export async function init(canvas) {
  const hq = /[?&]hq\b/.test(location.search);
  lowPower = !hq && probeLowPower();
  coarse = matchMedia('(pointer:coarse)').matches;
  setEnv({ lowPower, coarse, hq }); // the lobby's "עכשיו" line and setQualityPref() resolve the same tier as the scene (M-3)
  tier = resolveTier({ lowPower, coarse, hq }); cfg = TIER_CONFIG[tier];
  // paused only if the lobby really covers the board now (game.js keeps it in sync); a start that throws later never leaves
  // a hidden, paused canvas behind a visible game (review m-3)
  try { const st = document.getElementById('start'); paused = !!(st && !st.hidden); } catch (e) { paused = false; }
  renderer = new THREE.WebGLRenderer({ canvas, antialias: cfg.antialias, alpha: true, powerPreference: 'high-performance' });
  canvasVis();
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rn = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    lowPower = !hq && /swiftshader|llvmpipe|software|basic render/i.test(rn);
  } catch (e) { /* ignore */ }
  setEnv({ lowPower });
  renderer.debug.checkShaderErrors = /[?&]shaderdebug\b/.test(location.search); // the per-program log queries are synchronous GPU waits (T5 freeze note)
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  governor = makeGovernor({ tier, disabled: lowPower || qualityPref() !== 'auto' });

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(42, 1, 0.1, 500);
  camera.position.set(3, 20, 22);
  camInit = false; lastW = lastH = 0; move.on = false; camForce = false;   // a fresh camera (first init, or back from the 2D board): the first resize places it
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.enablePan = false;
  controls.minDistance = 9; controls.maxDistance = 60; controls.maxPolarAngle = 1.36;

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  hemi = new THREE.HemisphereLight(0xfff1d6, 0x7a5a48, 1);
  scene.add(hemi);
  sun = new THREE.DirectionalLight(0xffe2b0, 2.6);
  sun.position.set(12, 22, 9);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 70 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
  scene.add(sun); scene.add(sun.target);
  fill = new THREE.PointLight(0xffffff, 0, 40, 1.6); fill.position.set(0, 6, 0); scene.add(fill);
  applyTierRenderer();

  worldGroup = new THREE.Group(); cityGroup = new THREE.Group(); fxGroup = new THREE.Group();
  kit = createKit(); kit.setTier(tier);
  scene.add(worldGroup, cityGroup, fxGroup, kit.group, pickGroup, labelGroup, markGroup);

  onResize = () => { resize(); invalidate(); };
  addEventListener('resize', onResize);
  // T1: WebGL context loss → game.js decides (keep the save, wait for restore, else offer מצב קל)
  const onLost = (e) => { e.preventDefault(); for (const f of ctxCbs) { try { f('lost'); } catch (x) { console.error(x); } } };
  const onRest = () => { invalidate(); for (const f of ctxCbs) { try { f('restored'); } catch (x) { console.error(x); } } };
  canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onRest);
  onPtr.push([canvas, 'webglcontextlost', onLost], [canvas, 'webglcontextrestored', onRest]);
  // an explicit choice in the lobby applies now and disarms the governor; 'auto' re-arms it (never on software GL) — M-3
  const onQ = (e = {}) => {
    if (e.auto) return;
    if (governor) governor.disabled = lowPower || e.pref !== 'auto';
    setQuality(TIER_CONFIG[e.tier] ? e.tier : resolveTier({ pref: e.pref }));
  };
  offBus.push(bus.on('quality:change', onQ));
  resize();
  controls.addEventListener('start', () => { interacting = true; orbitMoved = false; homing = false; wake(); });
  controls.addEventListener('end', () => { interacting = false; if (orbitMoved) keepUserOrbit(); wake(1500); armInertiaFlush(); });
  controls.addEventListener('change', () => { if (interacting) orbitMoved = true; else if (userDir && !camMoving && !celebrating && !homing) keepUserOrbit(); wake(600); }); // damping inertia after a drag
  let last = performance.now();
  loopFn = (now) => {
    const rawDt = now - last; const dt = Math.min(0.1, rawDt / 1000); last = now;
    // render on demand: full speed while something moves; nothing when idle, under the lobby (paused) or in a hidden tab.
    // (T5: frames under the lobby were wasted and each one is a synchronous GPU wait on software GL — the boot freeze.)
    if (paused || pageHidden || covered() || stalled) return;
    const active = interacting || camMoving || tweens.length > 0 || now < shakeUntil || now < activeUntil;
    if (!active && !dirty) return;
    dirty = false; lastRender = now; framesRendered++;
    if (active && rawDt > 0 && rawDt < 1000) { fpsBuf.push(rawDt); if (fpsBuf.length > 240) fpsBuf.shift(); govern(rawDt, now); }
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i]; if (!tw) continue; const p = Math.min(1, (now - tw.t0) / tw.dur);
      try { tw.fn(p); } catch (e) { console.error(e); }
      if (p >= 1) { tweens.splice(i, 1); clearTimeout(tw.wd); tw.res(); }
    }
    if (active && !reduced) {
      simT += dt;
      if (cfg.updaters) for (const f of updaters) { try { f(simT, dt); } catch (e) { console.error(e); updaters.delete(f); } }
      if (pawn && !hopping) pawn.rotation.y += 0.6 * dt;
      if (pawnRing) pawnRing.rotation.z += dt * 0.8;
    }
    if (pawn && pawnRing) { pawnRing.position.x = pawn.position.x; pawnRing.position.z = pawn.position.z; }
    camStep(dt);
    markStep(now);
    controls.update();
    let off = null;
    if (now < shakeUntil && !reduced) {
      const k = (shakeUntil - now) / shakeDur;
      off = new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.6, Math.random() - 0.5).multiplyScalar(shakeAmp * k);
      camera.position.add(off);
    }
    renderer.render(scene, camera);
    if (off) camera.position.sub(off);
    if (!flatChecked && framesRendered % 30 === 1) setTimeout(checkFlatShader, 1500);
  };
  renderer.setAnimationLoop(loopFn);
  // T5 §8.4: no frames at all while the page is hidden (combines with setPaused, the lobby pause)
  onVis = () => { const h = document.visibilityState === 'hidden'; if (h === pageHidden) return; pageHidden = h; if (h) renderer.setAnimationLoop(null); else { last = performance.now(); renderer.setAnimationLoop(loopFn); wake(800); invalidate(); } };
  document.addEventListener('visibilitychange', onVis);
  onVis();
  initPick(canvas);
  // back online: retry the dice GLBs, the life prefetch and every stand-in still in the city (m-9)
  onOnline = () => { diceReq = false; lifePrefetch = false; for (const [k, it] of city) if (it.obj.userData.fallbackOf) swapWhenReady(k, it.model); };
  addEventListener('online', onOnline);
  try { const l = document.getElementById('loading'); if (l) { const mo = new MutationObserver(() => { canvasVis(); if (!covered()) { invalidate(); wake(800); } }); mo.observe(l, { attributes: true, attributeFilter: ['hidden'] }); onPtr.push([{ removeEventListener() { mo.disconnect(); } }, '', null]); } } catch (e) { /* ignore */ }
  if (/[?&]perf=1\b/.test(location.search)) perfOverlay();
}

/* ---------- render on demand */
// starts paused: game.js unpauses when the board is on screen (no frame — and no synchronous GPU readback — behind the lobby)
let activeUntil = 0, lastRender = 0, dirty = true, paused = true, interacting = false, simT = 0;
/** Keep animating (decor, idle pawn spin) for `ms` more milliseconds. */
export function wake(ms = 4000) { activeUntil = Math.max(activeUntil, performance.now() + ms); }
/** Render one frame at the next tick even when idle or paused (geometry changed, canvas resized…). */
export function invalidate() { dirty = true; }
/** Pause all rendering (e.g. while the lobby covers the board). Tweens resume (and jump to their end) when unpaused. */
export function setPaused(b) { paused = !!b; canvasVis(); if (!paused) { wake(); invalidate(); } }
/** While paused (the lobby covers the board) the canvas is not painted at all: on software compositing every painted WebGL
 * canvas is read back at each commit, which blocks the main thread until the GPU process has finished ALL queued work
 * (shader compiles, PMREM, uploads) — the 8–20 s "boot freeze" behind the lobby (T5 part B notes, CR-19a). */
function canvasVis() { try { if (renderer) renderer.domElement.style.visibility = paused || covered() ? 'hidden' : ''; } catch (e) { /* ignore */ } }
/** the T1 loading overlay (#loading) covers the board: no frames under it either, so its progress keeps updating */
let loadingEl = null;
function covered() { if (!loadingEl) loadingEl = document.getElementById('loading'); return !!(loadingEl && !loadingEl.hidden && loadingEl.isConnected); }
export const isPaused = () => paused;

let skipUntil = 0;
const AWAITED = new Set(['hop', 'dice', 'celebrate']);
function tween(dur, fn, tag = null) {
  if (AWAITED.has(tag)) turnMs += Math.max(1, dur);
  // T5 §4.3 skip(): a tap during the turn animation finishes the awaited tweens that start right after it, too
  if (AWAITED.has(tag) && performance.now() < skipUntil) { try { fn(1); } catch (e) { console.error(e); } invalidate(); return Promise.resolve(); }
  wake(dur + 1500);
  return new Promise((res) => { const tw = { t0: performance.now(), dur: Math.max(1, dur), fn, res, tag, wd: 0 }; tweens.push(tw); armWatch(tw); });
}
/* ---------- wave 1 (B1 G10 / A2 G-08): animation watchdog. A tween normally finishes inside the render loop on wall-clock time.
 * If the loop stalls (no frames while the page is visible and not paused), the tween is finished at its end state by a timer at
 * dur + WATCH_MARGIN_MS. While the page is hidden / paused under the lobby / covered by the loading overlay the watchdog waits
 * and re-arms (the loop finishes the tween on its first frame back). It only ends an animation early: outcomes never change. */
export const WATCH_MARGIN_MS = 1500;
let stalled = false, watchFired = 0;
function armWatch(tw, ms = tw.dur + WATCH_MARGIN_MS) { clearTimeout(tw.wd); tw.wd = setTimeout(() => watchTween(tw), ms); }
function watchTween(tw) {
  const i = tweens.indexOf(tw); if (i < 0) return;
  if (pageHidden || paused || covered()) { armWatch(tw, 1000); return; }
  tweens.splice(i, 1); watchFired++;
  try { tw.fn(1); } catch (e) { console.error(e); }
  tw.res(); invalidate();
}
/** test hook (outside SCENE_API): simulate a stalled render loop (frames stop while the page stays visible). */
export function debugStall(on) { stalled = !!on; if (!stalled) { invalidate(); wake(800); } return { stalled, watchFired }; }
/** T5 §4.3: resolve every running tween at its end state (a tap on the board during dice/hops). */
export function skip() {
  try {
    skipUntil = performance.now() + 400;
    for (const tw of tweens.splice(0)) { clearTimeout(tw.wd); try { tw.fn(1); } catch (e) { console.error(e); } tw.res(); }
    invalidate();
  } catch (e) { console.warn(e); }
}
/** T5 §7.2: reduced motion in 3D (no shake, confetti, particles, camera moves; dice and pawn snap). */
export function setMotion(r) {
  reduced = !!r;
  try { if (controls) controls.enableDamping = !reduced; } catch (e) { /* ignore */ }
  invalidate();
}
export const getMotion = () => reduced;
/** Finish (resolve) and drop running tweens with a tag without applying their last frame. */
function cancelTweens(tag) { for (let i = tweens.length - 1; i >= 0; i--) if (tweens[i].tag === tag) { const tw = tweens[i]; tweens.splice(i, 1); clearTimeout(tw.wd); tw.res(); } }
const easeOutBack = (p) => { const c = 1.7; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
const easeInOut = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
function easeOutBounce(x) {
  const n1 = 7.5625, d1 = 2.75;
  if (x < 1 / d1) return n1 * x * x;
  if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
  if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
  return n1 * (x -= 2.625 / d1) * x + 0.984375;
}

/* ============================================================ camera framing */
/** rect = the free screen area (CSS px) between HUD, sheet and bottom bar; the board is fitted and centred inside it. */
export function frame(rect, safe) {
  const same = !!rect && !!viewRect && rect.x0 === viewRect.x0 && rect.y0 === viewRect.y0 && rect.x1 === viewRect.x1 && rect.y1 === viewRect.y1;
  if (rect) viewRect = rect;
  if (safe !== undefined) safeRect = safe && safe.x1 - safe.x0 >= 24 && safe.y1 - safe.y0 >= 24 ? safe : null;
  // auto camera off = the live follow camera: it is laid out from the free rect only (a panel that changes the safe rect alone —
  // the goal panel, a life chip's panel — does not re-place it, as before the auto camera existed)
  if (!autoCam && same && renderer && lastW === innerWidth && lastH === innerHeight) { invalidate(); return; }
  resize(); invalidate();
}
// auto camera: the unobstructed part of the canvas (ui.safeRect: the largest hole between the HUD, the bar and the report);
// the follow camera centres its target there. null → the free rect (viewRect).
let safeRect = null;
// key points that must stay on screen: the board slab and the corner landmarks
const FIT = [];
for (const x of [-11.1, 11.1]) for (const z of [-11.1, 11.1]) FIT.push(new THREE.Vector3(x, -0.72, z), new THREE.Vector3(x * 0.9, 2.9, z * 0.9));
// camera modes: 'follow' (close, tracks the pawn / dice) and 'overview' (the whole board fitted in the free area)
let camMode = 'follow';
const camGoal = { target: new THREE.Vector3(0, 0.3, 0), dist: 30, dir: new THREE.Vector3(0, 1, 1).normalize() };
let overviewDist = 30, followDist = 20, followOff = { x: 0, y: 0 }, overviewOff = { x: 0, y: 0 }, camAnimUntil = 0;
const focus = new THREE.Vector3();
export function getCameraMode() { return camMode; }
/** Debug/perf: draw calls, triangles and object counts of the last frame. */
export function renderStats() { let objs = 0, meshes = 0; scene.traverse((o) => { objs++; if (o.isMesh) meshes++; }); const r = renderer.info.render; return { calls: r.calls, triangles: r.triangles, objs, meshes, city: cityGroup.children.length, world: worldGroup.children.length, fx: fxGroup.children.length, geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures, px: [renderer.domElement.width, renderer.domElement.height], dpr: renderer.getPixelRatio(), shadows: renderer.shadowMap.enabled }; }
export function cameraState() {
  const off = camera.position.clone().sub(controls.target);
  return { mode: camMode, target: controls.target.toArray().map((x) => +x.toFixed(2)), pos: camera.position.toArray().map((x) => +x.toFixed(2)), focus: focus.toArray(), followDist, overviewDist, goal: camGoal.target.toArray(),
    az: +Math.atan2(off.x, off.z).toFixed(3), az0: +Math.atan2(camGoal.dir.x, camGoal.dir.z).toFixed(3), user: !!userDir, zoom: userZoom, auto: autoCam, move: move.on, safe: followSafe(), dist: +off.length().toFixed(2), goalDist: +camGoal.dist.toFixed(2), moving: camMoving, homing, interacting, azRange: [+controls.minAzimuthAngle.toFixed(3), +controls.maxAzimuthAngle.toFixed(3)] };
}
/** 'follow' | 'overview' — smooth transition. */
export function setCameraMode(m) { camMode = m === 'overview' ? 'overview' : 'follow'; camForce = true; applyCamGoal(true); }
/** Point the follow camera at a world position (pawn, dice landing…). */
export function focusOn(v) { if (v) focus.copy(v); if (camMode === 'follow') applyCamGoal(false); }   // auto camera off: the live follow (followGoal)
function applyCamGoal(transition) {
  if (camMode === 'overview') { camGoal.target.set(0, 0.3, 0); camGoal.dist = overviewDist; }
  else followGoal();
  if (!camMoving) camT0 = performance.now();          // starting from rest: the gain ramps up (ease in)
  camAnimUntil = performance.now() + (transition ? 900 : 700); camMoving = true; wake(1200);
}
/* ---------- auto camera (camframe.js has the maths and the rules) ----------
 * ON (default): every roll drops the user's orbit / zoom and eases back to the default pitch; the target sits between the pawn
 * and the landing tile (nearer the pawn) at the smallest distance that keeps both — and the tiles on the way — inside the
 * unobstructed safe rect; after the landing it settles on the pawn. A user gesture is never fought (camStep skips while
 * `interacting`) and is kept until the next roll. OFF = the live game's follow camera (797f290): it looks at the pawn's tile from
 * the fixed follow distance and chases it smoothly hop by hop, keeping the user's orbit and zoom (no move framing, no zoom-out,
 * no reset on a roll); "מרכז עליי" drops the user's orbit / zoom. Reduced motion: every move is a cut. */
let autoCam = true, camForce = false, camT0 = 0, camInit = false, forceSnap = false;
/* OrbitControls' damping decays per rendered frame, and rendering stops ~1.5 s after a gesture (render on demand): at a low
 * frame rate a tail of the user's own inertia was left over and crept in during the next animation — a camera that "moves by
 * itself". INERTIA_MS after the gesture ends the rest of it is applied in one step (at 60 fps: under 3 % of the release speed). */
const INERTIA_MS = 1200; let inertiaT = 0;
function armInertiaFlush() {
  clearTimeout(inertiaT);
  inertiaT = setTimeout(() => {
    try {
      if (!controls || interacting || !controls.enableDamping) return;
      controls.enableDamping = false; controls.update(); controls.enableDamping = !reduced;   // one undamped update = the whole remaining delta
      if (userDir && !camMoving && !celebrating && !homing) keepUserOrbit();
      invalidate();
    } catch (e) { /* ignore */ }
  }, INERTIA_MS);
}
const move = { on: false, from: [0, 0], dest: [0, 0], path: [], at: 0 };
const fgIn = { centre: [0, 0], token: [0, 0], dest: null, path: null, pathFrom: 0, W: 1, H: 1, safe: null, fovDeg: 42, dir: [0, 1, 0], sz: 2.25, restDist: 20, maxDist: 60, ty: 0.3, bias: AUTO_CAM.bias, zoomOut: AUTO_CAM.zoomOut, zoomFrom: null };
const fgOut = { tx: 0, tz: 0, dist: 20, fits: true, k: 1 };
let followDistL = 20, followOffL = { x: 0, y: 0 };   // the live follow camera's distance / view offset (from the free rect): auto camera off
const curFollowOff = () => (autoCam ? followOff : followOffL);
const followSafe = () => safeRect || viewRect || { x0: 0, y0: 0, x1: innerWidth, y1: innerHeight };
function followGoal() {
  // auto camera off = the live follow camera (797f290): look at the pawn's tile (focus) from the fixed follow distance of the free
  // rect; no move framing, no zoom-out. The user's orbit and zoom ride on top of it (goalDist / userDir in camStep and resize).
  if (!autoCam) { camGoal.target.set(focus.x, 0.3, focus.z); camGoal.dist = followDistL; return; }
  const o = fgIn;
  o.W = innerWidth; o.H = innerHeight; o.safe = followSafe(); o.fovDeg = camera.fov; o.sz = SZ;
  o.dir[0] = camGoal.dir.x; o.dir[1] = camGoal.dir.y; o.dir[2] = camGoal.dir.z;
  o.restDist = followDist; o.maxDist = Math.max(followDist, overviewDist);
  // a phone (either orientation) pulls back at most AUTO_CAM.phoneZoomOut during a move: the tile labels stay legible; a landing
  // tile beyond that comes into view as the pawn walks (frameGoal's "too far apart" branch, re-run on every hop)
  // reduced motion keeps the wide limit: its one cut per roll must hold the start AND the landing (the pawn teleports hop by hop
  // with no camera cut per tile) — a tighter limit let the pawn leave the frame until the landing cut
  const phone = !reduced && Math.min(o.W, o.H) <= 520;
  o.zoomOut = phone ? AUTO_CAM.phoneZoomOut : AUTO_CAM.zoomOut; o.zoomFrom = phone ? followDist : null;
  if (move.on && reduced) {       // reduced motion: one cut that holds the start and the landing; no cut per tile
    o.token[0] = move.from[0]; o.token[1] = move.from[1]; o.dest = move.dest; o.path = move.path; o.pathFrom = 0; o.bias = 0.5;
  } else {
    // the pawn itself is what must stay in view: while it stands (the dice are thrown 2 units inward of it — inside its
    // neighbourhood) frame its own position; while it hops, the tile it is hopping to (focus)
    const tk = pawn && !hopping ? pawn.position : focus;
    o.token[0] = tk.x; o.token[1] = tk.z; o.bias = AUTO_CAM.bias;
    o.dest = move.on ? move.dest : null; o.path = move.on ? move.path : null; o.pathFrom = move.at;
  }
  frameGoal(o, fgOut);
  camGoal.target.set(fgOut.tx, 0.3, fgOut.tz); camGoal.dist = fgOut.dist;
}
/** auto camera on / off (no argument: read). Turning it on recentres at once. SCENE_OPTIONAL. */
export function autoCamera(on) {
  if (on === undefined) return autoCam;
  const was = autoCam; autoCam = !!on;
  if (autoCam && !was) recenter();
  else if (!autoCam && was && controls) { move.on = false; if (camMode === 'follow') { if (reduced) snapGoal(); else applyCamGoal(false); } }   // off: the live follow framing (user orbit / zoom kept)
  return autoCam;
}
/** "מרכז עליי": back to the good framing of the pawn now (also when the auto camera is off). SCENE_OPTIONAL. */
export function recenter() { homeView(); }
/**
 * The roll's camera cues (SCENE_OPTIONAL; no-ops when the auto camera is off):
 *   frameMove(from, [])      the roll starts — return to the good framing of the pawn (drops a manual orbit / zoom)
 *   frameMove(from, steps)   the dice settled — frame the pawn together with its landing tile steps[steps.length − 1]
 *   frameMove(null)          landed — settle on the pawn
 */
export function frameMove(from, steps) {
  try {
    if (!controls) return;
    if (from == null || !Array.isArray(steps) || !steps.length) {
      const start = from != null;
      move.on = false; move.path.length = 0; move.at = 0;
      if (!autoCam) return;
      if (start) {
        const own = !!userDir || userZoom != null; userDir = null; userZoom = null; homing = true;
        // already within a tile of the good framing (no orbit / zoom of the user's): no glide at the roll's start — on a slow
        // device a back-and-forth (pawn → landing tile) read as wobbling (review S8); the dice-settled cue moves it anyway
        if (!own && !reduced && camMode === 'follow') {
          followGoal();
          if (controls.target.distanceTo(camGoal.target) < SZ && Math.abs(camera.position.distanceTo(controls.target) - camGoal.dist) < SZ) { homing = false; return; }
        }
      }
      if (reduced) { if (start) snapGoal(); else if (camMode === 'follow') applyCamGoal(false); return; }
      if (start || camMode === 'follow') applyCamGoal(start);
      return;
    }
    const a = tilePos(from), d = tilePos(steps[steps.length - 1]);
    move.from[0] = a.x; move.from[1] = a.z; move.dest[0] = d.x; move.dest[1] = d.z; move.at = 0;
    move.path.length = 0; for (const i of steps) { const p = tilePos(i); move.path.push([p.x, p.z]); }
    move.on = true;
    if (autoCam && camMode === 'follow') applyCamGoal(false);
  } catch (e) { console.warn('[scene] frameMove', e); }
}
/** cut to the current goal (reduced motion / a forced snap): default direction unless the user's orbit is kept */
function snapGoal() {
  if (camMode === 'overview') { camGoal.target.set(0, 0.3, 0); camGoal.dist = overviewDist; } else followGoal();
  const o = camMode === 'overview' ? overviewOff : curFollowOff();
  camera.setViewOffset(innerWidth, innerHeight, o.x, o.y, innerWidth, innerHeight); camera.updateProjectionMatrix();
  controls.target.copy(camGoal.target);
  camera.position.copy(camGoal.target).addScaledVector(userDir || camGoal.dir, userDir ? goalDist() : camGoal.dist);
  controls.update(); camMoving = false; homing = false; camForce = false; invalidate();
}
/** Per-frame smoothing toward the goal; keeps the user's orbit angle, eases distance/target. */
const csOff = new THREE.Vector3(), csDir = new THREE.Vector3();   // camStep scratch (no per-frame allocation)
function camStep(dt) {
  if (celebrating || interacting || !camMoving) return;
  // ease in: the chase gain ramps up from rest over AUTO_CAM.easeInMs (smoothstep); the exponential chase eases out.
  // auto camera off: the live follow camera's plain exponential chase (no ramp)
  const r = Math.min(1, (performance.now() - camT0) / AUTO_CAM.easeInMs); const ramp = !autoCam ? 1 : Math.max(0.06, r * r * (3 - 2 * r));
  const k = reduced ? 1 : 1 - Math.exp(-dt * AUTO_CAM.rate * ramp); // reduced motion: follow/overview switches snap
  const off = csOff.copy(camera.position).sub(controls.target);
  const len = off.length(); const dir = len > 1e-3 ? csDir.copy(off).divideScalar(len) : csDir.copy(camGoal.dir);
  // wave 1 (G7): a user's orbit is kept (no drift back) until "מבט ראשי"; without one, drift toward the default angle a
  // little; "מבט ראשי" itself (homing) eases all the way back
  const goalDir = userDir || camGoal.dir;
  dir.lerp(goalDir, homing ? (reduced ? 1 : k) : userDir ? 0 : reduced ? 0.35 : k * 0.35).normalize();
  controls.target.lerp(camGoal.target, k);
  const gd = goalDist();
  const nl = len + (gd - len) * k;
  camera.position.copy(controls.target).addScaledVector(dir, nl);
  const o = camMode === 'overview' ? overviewOff : curFollowOff();
  const vo = camera.view; if (vo) { vo.offsetX += (o.x - vo.offsetX) * k; vo.offsetY += (o.y - vo.offsetY) * k; camera.updateProjectionMatrix(); }
  // keep animating until we are there (low frame rates must still converge)
  if (controls.target.distanceTo(camGoal.target) < 0.03 && Math.abs(nl - gd) < 0.05 && (!vo || (Math.abs(vo.offsetX - o.x) < 0.5 && Math.abs(vo.offsetY - o.y) < 0.5))
    && (!homing || dir.angleTo(goalDir) < 0.003)) { camMoving = false; homing = false; camForce = false; }
}
/* ---------- wave 1 (B1 G7): the user's orbit survives resizes, HUD height changes and placePawn; "מבט ראשי" resets it */
let userDir = null, userZoom = null, orbitMoved = false, homing = false;
const AZ_RANGE = Math.PI / 3;              // ±60° around the default azimuth: the tile labels always stay readable
const goalDist = () => { const d = camGoal.dist * (userZoom || 1); return Math.min(controls.maxDistance, Math.max(controls.minDistance, d)); };
function keepUserOrbit() {
  const off = camera.position.clone().sub(controls.target); const len = off.length(); if (len < 1e-3) return;
  userDir = off.divideScalar(len);
  userZoom = Math.min(2.5, Math.max(0.35, len / Math.max(1e-3, camGoal.dist)));
}
/** "מבט ראשי": back to the starting view — follow camera, default angle and distance (smooth; snaps with reduced motion). */
export function homeView() {
  try {
    if (!controls) return;
    userDir = null; userZoom = null; camMode = 'follow'; celebrating = false; controls.enabled = true;
    camForce = true;
    if (reduced) { snapGoal(); return; }
    homing = true; applyCamGoal(true);
  } catch (e) { console.warn('[scene] homeView', e); }
}
/** test hook (outside SCENE_API): orbit like a user drag by `rad` around the vertical axis, then keep it as the user's orbit. */
export function debugOrbit(rad = 0.5) {
  const off = camera.position.clone().sub(controls.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), rad);
  camera.position.copy(controls.target).add(off); controls.update(); keepUserOrbit(); invalidate(); return cameraState();
}
let camMoving = false;
let camDist = 30, lastW = 0, lastH = 0;
const rsPos = new THREE.Vector3(), rsTgt = new THREE.Vector3();
function resize() {
  if (!renderer) return;
  const W = innerWidth, H = innerHeight;
  // auto camera on: the same viewport with a new free rect (the HUD grew) glides to the new framing instead of jumping.
  const sized = W !== lastW || H !== lastH; lastW = W; lastH = H;
  // auto camera off = the live follow camera: every resize re-places it on the pawn (keeping the user's orbit and zoom), as before
  const keep = autoCam && camInit && !forceSnap && !celebrating && !sized && !reduced && !paused;
  forceSnap = false;
  rsPos.copy(camera.position); rsTgt.copy(controls.target);
  const vo0 = camera.view; const keepOx = vo0 ? vo0.offsetX : 0, keepOy = vo0 ? vo0.offsetY : 0;
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  const r = viewRect || { x0: 0, y0: 0, x1: W, y1: H };
  const fw = Math.max(120, r.x1 - r.x0), fh = Math.max(120, r.y1 - r.y0);
  const portrait = fw / fh < 0.95;
  const dir = (portrait ? new THREE.Vector3(0, 0.84, 0.55) : new THREE.Vector3(0.07, 0.66, 0.75)).normalize();
  const tgt = new THREE.Vector3(0, 0.3, 0);
  const m = Math.min(24, Math.max(6, Math.min(fw, fh) * 0.035));
  let offX = W / 2 - (r.x0 + r.x1) / 2, offY = H / 2 - (r.y0 + r.y1) / 2;
  const v = new THREE.Vector3();
  const bbox = (d) => {
    camera.setViewOffset(W, H, offX, offY, W, H); camera.updateProjectionMatrix();
    camera.position.copy(tgt).addScaledVector(dir, d); camera.lookAt(tgt); camera.updateMatrixWorld();
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of FIT) { v.copy(p).project(camera); const sx = ((v.x + 1) / 2) * W, sy = ((1 - v.y) / 2) * H; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
    return { x0, y0, x1, y1 };
  };
  let dist = 40;
  for (let pass = 0; pass < 3; pass++) {
    let lo = 8, hi = 260;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2; const b = bbox(mid);
      const fits = (b.x1 - b.x0) <= fw - 2 * m && (b.y1 - b.y0) <= fh - 2 * m;
      if (fits) hi = mid; else lo = mid;
    }
    dist = hi;
    const b = bbox(dist);
    offX += (b.x0 + b.x1) / 2 - (r.x0 + r.x1) / 2; offY += (b.y0 + b.y1) / 2 - (r.y0 + r.y1) / 2;
  }
  camDist = dist; overviewDist = dist; overviewOff = { x: offX, y: offY };
  // the follow camera centres its target in the unobstructed safe rect (auto camera); the overview keeps the free rect
  const sr = followSafe(); const sw = Math.max(40, sr.x1 - sr.x0), sh = Math.max(40, sr.y1 - sr.y0);
  followOff = { x: W / 2 - (sr.x0 + sr.x1) / 2, y: H / 2 - (sr.y0 + sr.y1) / 2 };
  // follow distance: close enough that ~5–7 tiles fill the free area (the board feels huge); never beyond the overview
  const portraitF = sw / sh < 0.95;
  const wantAcross = (portraitF ? 6.2 : 7.5) * SZ;
  followDist = Math.min(dist * 0.8, Math.max(12, wantAcross / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * (sw / sh))));
  // the live follow camera (auto camera off): the same rule on the free rect, centred in it — exactly as 797f290 did
  followOffL = { x: W / 2 - (r.x0 + r.x1) / 2, y: H / 2 - (r.y0 + r.y1) / 2 };
  followDistL = Math.min(dist * 0.8, Math.max(12, ((portrait ? 6.2 : 7.5) * SZ) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * (fw / fh))));
  camGoal.dir.copy(dir);
  if (camMode === 'overview') { camGoal.target.copy(tgt); camGoal.dist = dist; } else followGoal();
  controls.maxDistance = Math.max(40, dist * 1.7);
  controls.minDistance = Math.min(7, dist * 0.35);
  const az0 = Math.atan2(dir.x, dir.z); controls.minAzimuthAngle = az0 - AZ_RANGE; controls.maxAzimuthAngle = az0 + AZ_RANGE;
  if (scene.fog) { scene.fog.near = dist * 1.25; scene.fog.far = dist * 3.6; }
  if (keep) {
    // the measuring passes above moved the camera: put it back, with its view offset
    camera.setViewOffset(W, H, keepOx, keepOy, W, H); camera.updateProjectionMatrix();
    controls.target.copy(rsTgt); camera.position.copy(rsPos); controls.update();
    if (autoCam) { if (!camMoving) camT0 = performance.now(); camMoving = true; wake(1200); }
    return;
  }
  const o = camMode === 'overview' ? overviewOff : curFollowOff();
  camera.setViewOffset(W, H, o.x, o.y, W, H); camera.updateProjectionMatrix();
  controls.target.copy(camGoal.target);
  // a resize (window, HUD / bar height, placePawn in follow mode) keeps the user's orbit and zoom instead of snapping back
  if (!celebrating) camera.position.copy(camGoal.target).addScaledVector(userDir || dir, userDir ? goalDist() : camGoal.dist);
  controls.update(); camInit = true;
}
let celebrating = false;
export function resetCamera() { celebrating = false; controls.enabled = true; userDir = null; userZoom = null; homing = false; camForce = false; move.on = false; forceSnap = true; resize(); }

/* ============================================================ models */
export const modelUrl = (dir, name) => `assets/${dir}/${name}.glb`;
/** the asset folder of a world: history mode ('h') re-uses world 1's city models */
const assetDir = (w) => (w && (w.assetDir || (w.id === 'h' || w.mechanic === 'history' ? 'w1' : w.id)));
const nameOf = (url) => String(url).replace(/^assets\//, '').replace(/\.glb$/, '');
/** a world's model name → URL ('dir/name' names keep their own folder, e.g. 'history/time_machine') */
const urlFor = (w, n) => (String(n).includes('/') ? `assets/${n}.glb` : modelUrl(assetDir(w), n));
/** dispose every geometry/material/texture under `root` that `keepShared` does not use (T5 §8.4, CR-17) */
function disposeTree(root, { keepShared = null } = {}) {
  const keep = new Set();
  if (keepShared) keepShared.traverse((o) => { if (o.geometry) keep.add(o.geometry); for (const m of [].concat(o.material || [])) keep.add(m); });
  root.traverse((o) => {
    if (o.isInstancedMesh) { try { o.dispose(); } catch (e) { /* ignore */ } }
    if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose();
    for (const m of [].concat(o.material || [])) {
      if (!m || keep.has(m) || isSharedFlat(m)) continue;
      for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'aoMap']) if (m[k]) m[k].dispose();
      m.dispose();
    }
  });
}
function loadGLB(url) {
  if (!cache.has(url)) {
    // T1: every GLB has its own timeout; a rejection is dropped from the cache (deferred one tick, so callers that retry
    // in the same chain reuse it) and the next start requests it again. A late success still fills `ready`.
    let timer = 0;
    const timeout = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('glb_timeout ' + url)), GLB_TIMEOUT_MS); });
    const p = Promise.race([loader.loadAsync(url).then((g) => {
      // T5 §8.3: merge the per-material primitives (6–17 draw calls per model → 1–3); ?flat=0 keeps the original
      const s = flatEnabled() ? flattenModel(g.scene) : g.scene;
      if (s !== g.scene) disposeTree(g.scene, { keepShared: s });
      s.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = !(o.material && o.material.transparent) && cfg.casters !== 'none';
          o.receiveShadow = true;
        }
      });
      if (cache.get(url) !== p) { disposeTree(s); return s; } // its world was released while it loaded (m-4)
      ready.set(url, s);
      failed.delete(nameOf(url));
      return s;
    }), timeout]).finally(() => clearTimeout(timer));
    p.catch(() => { failed.add(nameOf(url)); setTimeout(() => { if (cache.get(url) === p) cache.delete(url); }, 0); });
    cache.set(url, p);
  }
  return cache.get(url);
}
/** T1: names (dir/name) of models whose GLB failed or timed out on this page and have not loaded since. */
export function failedModels() { return [...failed]; }
/** T1: stop rendering and release WebGL (switch to מצב קל). Re-initialising three in the same page is not supported. */
export function dispose() {
  try { if (renderer) renderer.setAnimationLoop(null); } catch (e) { /* ignore */ }
  try { for (const tw of tweens) clearTimeout(tw.wd); } catch (e) { /* ignore */ }
  try { clearTimeout(inertiaT); } catch (e) { /* ignore */ }
  try { if (onResize) removeEventListener('resize', onResize); onResize = null; } catch (e) { /* ignore */ }
  try { if (onVis) document.removeEventListener('visibilitychange', onVis); onVis = null; } catch (e) { /* ignore */ }
  try { for (const [el, ev, f] of onPtr) el.removeEventListener(ev, f); onPtr = []; } catch (e) { /* ignore */ }
  try { clearInterval(perfTimer); if (perfEl) perfEl.remove(); perfEl = null; } catch (e) { /* ignore */ }
  try { clearCity(); clearWorld(); if (kit) kit.dispose(); kit = null; } catch (e) { /* ignore */ }
  try { for (const g of ready.values()) disposeTree(g); ready.clear(); cache.clear(); } catch (e) { /* ignore */ }
  try { for (const un of offBus) un(); offBus = []; if (onOnline) removeEventListener('online', onOnline); onOnline = null; } catch (e) { /* ignore */ }
  try { if (renderer) renderer.forceContextLoss(); } catch (e) { /* ignore */ } // the 2D board must not keep a live WebGL context (m-2)
  pickCbs.clear(); tileCbs.clear();
  try { if (controls) controls.dispose(); } catch (e) { /* ignore */ }
  try { if (renderer) renderer.dispose(); } catch (e) { /* ignore */ }
  ctxCbs = [];
}
/** T1: cb('lost' | 'restored') on WebGL context loss / restore. */
export function onContextLost(cb) { if (typeof cb === 'function') ctxCbs.push(cb); }
/** settle-counting helper: onProgress(done/total, {done,total,failed}) for the files not ready yet */
function track(urls, onProgress) {
  const todo = urls.filter((u) => !ready.has(u));
  let done = 0, bad = 0;
  const report = () => { if (onProgress) { try { onProgress(todo.length ? done / todo.length : 1, { done, total: todo.length, failed: bad }); } catch (e) { console.error(e); } } };
  report();
  return Promise.all(urls.map((u) => {
    const counted = todo.includes(u);
    return loadGLB(u).then((g) => g, (e) => { if (counted) bad++; console.warn('model failed', nameOf(u), e && e.message ? e.message : e); return null; })
      .finally(() => { if (counted) { done++; report(); } });
  }));
}
/** Names of every model a world needs (landmarks, city kinds, holdings, decor). */
export function worldModelNames(w) {
  const set = new Set(landmarkNames(w));
  for (const m of Object.values(w.models || {})) if (m) set.add(m);
  for (const t of Object.values(w.tickers || {})) if (t.model) set.add(t.model);
  const dm = DECOR_MODEL[w.theme.decor]; if (dm) set.add(dm);
  if (w.mechanic === 'history' || w.id === 'h') for (const n of HISTORY_MODELS) set.add('history/' + n); // T5 CR-05: only for h
  return [...set].filter((n) => !hasStandin(n, assetDir(w)));   // w5 / w6: stand-in models are built, never fetched (no 404); w6's warehouse only in w6
}
const DECOR_MODEL = { skyline: 'skyline', sea: 'crane', stars: 'turbine', cranes: 'w3/crane', solar: 'w4/turbine' };   // w9: w4's real turbine.glb on the ridge (procedural if it fails; kept by releaseOtherWorlds)   // w8: w3's real crane.glb in the background (procedural if it fails)
function landmarkNames(w) {
  const list = [];
  for (const m of Object.values(w.models || {})) if (m && !list.includes(m)) list.push(m);
  for (const t of Object.values(w.tickers || {})) if (t.model && !list.includes(t.model)) list.push(t.model);
  return list.slice(0, 4);
}
// Life-model GLBs delivered by the 3D lead (list only files that exist — a missing file would log a 404).
// Others use the procedural stand-ins below.
export const LIFE_MODELS = ['home_family', 'university', 'pension', 'index_fund', 'side_hustle', 'wedding', 'hospital'];
export const HISTORY_MODELS = ['time_machine', 'ticker_board'];
/**
 * T5 CR-05: life models are never in the boot path. preloadLife() requests nothing and resolves at once (game.js keeps
 * calling it); a life model is fetched the first time the city needs it (the procedural stand-in shows meanwhile and is
 * swapped when the GLB arrives), and the rest are prefetched one by one at idle time after the first dice throw.
 * History models belong to the history world's model set (worldModelNames).
 */
export function preloadLife(onProgress) {
  try { if (onProgress) onProgress(1, { done: 0, total: 0, failed: 0 }); } catch (e) { console.error(e); }
  return Promise.resolve([]);
}
let lifePrefetch = false;
function prefetchLifeIdle() {
  if (lifePrefetch) return; lifePrefetch = true;
  const q = LIFE_MODELS.map((n) => modelUrl('life', n)).filter((u) => !ready.has(u));
  const idle = (f) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(f, { timeout: 4000 }) : setTimeout(f, 300));
  const next = () => { const u = q.shift(); if (!u) return; loadGLB(u).catch(() => null).finally(() => idle(next)); };
  idle(next);
}
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...o });
const shadowAll = (g) => { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };
const LIFE_FALLBACK = {
  home_family() { return LIFE_FALLBACK.house(); },
  index_fund() { return LIFE_FALLBACK.indexfund(); },
  house() {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1, 1.3), mat('#f4e3c3')); b.position.y = 0.5; g.add(b);
    const r = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.8, 4), mat('#c2553a')); r.position.y = 1.4; r.rotation.y = Math.PI / 4; g.add(r);
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 0.05), mat('#7a4b2a')); d.position.set(0, 0.25, 0.66); g.add(d);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), mat('#ff4f9a', { emissive: '#ff4f9a', emissiveIntensity: 0.6 })); h.position.set(0, 1.95, 0); h.scale.set(1, 0.85, 0.5); g.add(h);
    const lawn = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.06, 20), mat('#7dbb4f')); lawn.position.set(0, 0.03, 0); lawn.scale.set(1, 1, 1); g.add(lawn);
    return shadowAll(g);
  },
  university() {
    const g = new THREE.Group(); const stone = mat('#e9e1d0');
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.2, 1.2), stone); base.position.y = 0.1; g.add(base);
    for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.9, 10), stone); c.position.set(-0.6 + i * 0.4, 0.65, 0.4); g.add(c); }
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 0.7), mat('#d9cdb4')); body.position.set(0, 0.65, -0.15); g.add(body);
    const pd = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 1.0, 0.45, 3), stone); pd.rotation.set(0, 0, 0); pd.position.set(0, 1.32, 0.1); pd.scale.set(1, 1, 0.6); g.add(pd);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.6), mat('#1d1a2b')); cap.position.set(0, 1.7, 0.1); cap.rotation.y = Math.PI / 4; g.add(cap);
    return shadowAll(g);
  },
  pension() {
    const g = new THREE.Group();
    const isl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.7, 0.35, 18), mat('#f1d9a0')); isl.position.y = 0.17; g.add(isl);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.04, 24), mat('#38bdf8', { roughness: 0.2 })); water.position.y = 0.02; g.add(water);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.2, 8), mat('#8b5e34')); trunk.position.set(0.25, 0.9, 0); trunk.rotation.z = 0.2; g.add(trunk);
    for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.8, 4), mat('#2f9e44')); l.position.set(0.13, 1.5, 0); l.rotation.set(0, (i / 5) * Math.PI * 2, 1.2); l.translateY(0.3); g.add(l); }
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.28, 0.3), mat('#f2b632', { metalness: 0.6, roughness: 0.3 })); chest.position.set(-0.35, 0.48, 0.2); g.add(chest);
    return shadowAll(g);
  },
  indexfund() {
    const g = new THREE.Group();
    const t = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 1.1), mat('#1e3a5f', { roughness: 0.25, metalness: 0.3 })); t.position.y = 1.1; g.add(t);
    [0.35, 0.7, 1.05].forEach((h, i) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, h, 0.08), mat('#22c55e', { emissive: '#22c55e', emissiveIntensity: 0.8 })); b.position.set(-0.3 + i * 0.3, 1.0 + h / 2 - 0.5, 0.56); g.add(b); });
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 8), mat('#f2b632', { metalness: 0.6 })); top.position.y = 2.45; g.add(top);
    return shadowAll(g);
  },
};
export function worldLoaded(w) { return worldModelNames(w).every((n) => ready.has(urlFor(w, n))); }
export async function preloadWorld(w, onProgress) {
  const urls = worldModelNames(w).map((n) => urlFor(w, n));
  await track(urls, onProgress);
  return { failed: urls.map(nameOf).filter((n) => failed.has(n)) };
}
function inst(name, dir = assetDir(world)) {
  if (name && name.includes('/')) [dir, name] = name.split('/');
  const g = ready.get(modelUrl(dir, name));
  if (g) return g.clone(true);
  let grp;
  if (hasStandin(name, dir)) { grp = buildStandin(name, dir); grp.userData.ownTree = true; return grp; }   // w5 / w6: procedural, no GLB to swap in later
  if (dir === 'life' && LIFE_FALLBACK[name]) grp = LIFE_FALLBACK[name]();
  else {
    // placeholder so a missing model never breaks the game
    grp = new THREE.Group();
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1.6), new THREE.MeshStandardMaterial({ color: (theme && theme.accent) || '#f2b632', roughness: 0.6 }));
    m.position.y = 0.7; m.castShadow = cfg.casters !== 'none'; grp.add(m);
  }
  grp.userData.ownTree = true; grp.userData.fallbackOf = modelUrl(dir, name); // own geometry: disposed when removed (CR-17)
  return grp;
}
/** remove a city/fx object and free what only it owns */
function dropObj(o, parent = cityGroup) { if (!o) return; parent.remove(o); if (o.userData.ownTree) disposeTree(o); else o.traverse((x) => { if (x.userData.ownMat && x.material) x.material.dispose(); }); }

/* ============================================================ board geometry */
const SZ = 2.25;
let boardN = 24;
// board geometry derived from the tile count (24 → 7×7 ring, 40 → 11×11 ring). K scales everything around the ring.
let HB = 11, CS = 10.6, K = 1;
function setBoardSize(n) {
  boardN = n; const side = n / 4; const ringR = (side / 2) * SZ;
  HB = ringR + 4.25; CS = (side - 1) * SZ - 0.65; K = HB / 11;
  FIT.length = 0;
  for (const x of [-HB - 0.1, HB + 0.1]) for (const z of [-HB - 0.1, HB + 0.1]) FIT.push(new THREE.Vector3(x, -0.72, z), new THREE.Vector3(x * 0.9, 2.9, z * 0.9));
}
export function tilePos(i) {
  const n = boardN, side = n / 4;
  i = ((i % n) + n) % n;
  let gx, gz;
  if (i <= side) { gx = side - i; gz = side; } else if (i <= 2 * side) { gx = 0; gz = side - (i - side); } else if (i <= 3 * side) { gx = i - 2 * side; gz = 0; } else { gx = side; gz = i - 3 * side; }
  return new THREE.Vector3((gx - side / 2) * SZ, 0.26, (gz - side / 2) * SZ);
}
// eslint-disable-next-line no-unused-vars -- kept for a future edge-facing (Monopoly-style) option
function tileRot(i) { const side = boardN / 4; return i < side ? 0 : i < 2 * side ? -Math.PI / 2 : i < 3 * side ? Math.PI : Math.PI / 2; }

/* ============================================================ canvas textures */
function canvasTex(cv, { repeat = null, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
  disposables.push(t);
  return t;
}
const mkCanvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function lum(hex) { const c = new THREE.Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; }
function shade(hex, k) { const c = new THREE.Color(hex); if (k >= 0) c.lerp(new THREE.Color('#ffffff'), k); else c.lerp(new THREE.Color('#000000'), -k); return '#' + c.getHexString(); }

function drawIcon(g, icon, x, y, c) {
  g.save(); g.fillStyle = c; g.strokeStyle = c; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const P = () => g.beginPath();
  switch (icon) {
    case 'coin': P(); g.arc(x, y, 42, 0, 7); g.stroke(); g.font = '800 50px Rubik'; g.fillText('₪', x, y + 3); break;
    case 'trend': P(); g.moveTo(x - 46, y + 34); g.lineTo(x - 14, y + 2); g.lineTo(x + 8, y + 22); g.lineTo(x + 44, y - 26); g.stroke(); P(); g.moveTo(x + 44, y - 26); g.lineTo(x + 16, y - 26); g.moveTo(x + 44, y - 26); g.lineTo(x + 44, y + 2); g.stroke(); break;
    case 'bag': P(); g.roundRect(x - 36, y - 20, 72, 62, 8); g.stroke(); P(); g.arc(x, y - 20, 20, Math.PI, 0); g.stroke(); break;
    case 'bars': [[-34, -10, 30], [-6, -30, 50], [22, -4, 24]].forEach(([dx, dy, h]) => { g.fillRect(x + dx, y + dy, 18, h); g.fillRect(x + dx + 7, y + dy - 12, 4, h + 24); }); break;
    case 'question': g.font = '800 96px Rubik'; g.fillText('?', x, y + 6); P(); g.arc(x, y, 46, 0, 7); g.lineWidth = 7; g.stroke(); break;
    case 'bank': P(); g.moveTo(x - 46, y - 14); g.lineTo(x, y - 44); g.lineTo(x + 46, y - 14); g.closePath(); g.fill(); [-30, -6, 18].forEach((dx) => g.fillRect(x + dx, y - 6, 12, 36)); g.fillRect(x - 46, y + 34, 92, 10); break;
    case 'hammer': g.save(); g.translate(x, y); g.rotate(-Math.PI / 4); g.fillRect(-6, -14, 12, 64); g.fillRect(-30, -38, 60, 24); g.restore(); break;
    case 'dollar': P(); g.arc(x, y, 42, 0, 7); g.stroke(); g.font = '800 58px Rubik'; g.fillText('$', x, y + 4); break;
    case 'ship': P(); g.moveTo(x - 50, y + 4); g.lineTo(x + 50, y + 4); g.lineTo(x + 34, y + 30); g.lineTo(x - 34, y + 30); g.closePath(); g.fill(); g.fillRect(x - 24, y - 24, 30, 24); g.fillRect(x + 12, y - 14, 18, 14); g.lineWidth = 6; P(); g.moveTo(x - 52, y + 44); g.quadraticCurveTo(x - 26, y + 34, x, y + 44); g.quadraticCurveTo(x + 26, y + 54, x + 52, y + 44); g.stroke(); break;
    case 'rocket': P(); g.moveTo(x, y - 50); g.quadraticCurveTo(x + 26, y - 20, x + 18, y + 26); g.lineTo(x - 18, y + 26); g.quadraticCurveTo(x - 26, y - 20, x, y - 50); g.fill(); P(); g.moveTo(x - 18, y + 4); g.lineTo(x - 34, y + 34); g.lineTo(x - 16, y + 26); g.fill(); P(); g.moveTo(x + 18, y + 4); g.lineTo(x + 34, y + 34); g.lineTo(x + 16, y + 26); g.fill(); g.save(); g.globalCompositeOperation = 'destination-out'; P(); g.arc(x, y - 14, 9, 0, 7); g.fill(); g.restore(); P(); g.moveTo(x - 9, y + 32); g.lineTo(x, y + 50); g.lineTo(x + 9, y + 32); g.fill(); break;
    case 'heart': P(); g.moveTo(x, y + 40); g.bezierCurveTo(x - 60, y, x - 40, y - 50, x, y - 22); g.bezierCurveTo(x + 40, y - 50, x + 60, y, x, y + 40); g.fill(); break;
    case 'life': case 'family': // house with a heart
      P(); g.moveTo(x - 44, y - 2); g.lineTo(x, y - 44); g.lineTo(x + 44, y - 2); g.stroke(); g.strokeRect(x - 32, y - 6, 64, 48);
      P(); g.moveTo(x, y + 32); g.bezierCurveTo(x - 26, y + 14, x - 16, y - 6, x, y + 6); g.bezierCurveTo(x + 16, y - 6, x + 26, y + 14, x, y + 32); g.fill(); break;
    case 'edu': case 'school': case 'cap': case 'study': // graduation cap
      P(); g.moveTo(x - 52, y - 8); g.lineTo(x, y - 34); g.lineTo(x + 52, y - 8); g.lineTo(x, y + 18); g.closePath(); g.fill();
      g.fillRect(x - 30, y + 2, 60, 26); g.lineWidth = 6; P(); g.moveTo(x + 40, y - 4); g.lineTo(x + 40, y + 30); g.stroke(); break;
    case 'tax': case 'receipt': // receipt with %
      P(); g.moveTo(x - 32, y - 44); g.lineTo(x + 32, y - 44); g.lineTo(x + 32, y + 42); g.lineTo(x + 20, y + 34); g.lineTo(x + 8, y + 42); g.lineTo(x - 4, y + 34); g.lineTo(x - 16, y + 42); g.lineTo(x - 32, y + 34); g.closePath(); g.stroke();
      g.font = '800 46px Rubik'; g.fillText('%', x, y + 2); break;
    case 'piggy':
      P(); g.ellipse(x, y + 4, 46, 34, 0, 0, 7); g.fill(); g.fillRect(x - 30, y + 28, 12, 18); g.fillRect(x + 18, y + 28, 12, 18);
      P(); g.arc(x + 44, y - 2, 10, 0, 7); g.fill(); g.save(); g.globalCompositeOperation = 'destination-out'; g.fillRect(x - 12, y - 26, 24, 6); P(); g.arc(x + 22, y - 8, 4, 0, 7); g.fill(); g.restore(); break;
    case 'index': case 'fund': case 'pension': case 'chart': // growing bars with a trend
      [[-36, 10, 24], [-12, -6, 40], [12, -22, 56]].forEach(([dx, dy, h]) => g.fillRect(x + dx, y + dy + 6, 18, h)); g.lineWidth = 7;
      P(); g.moveTo(x - 46, y - 2); g.lineTo(x - 10, y - 26); g.lineTo(x + 10, y - 14); g.lineTo(x + 46, y - 44); g.stroke(); break;
    case 'shop': case 'store': case 'business': // storefront: scalloped awning, window, door
      g.lineWidth = 7; g.strokeRect(x - 40, y - 4, 80, 48);
      P(); g.moveTo(x - 50, y - 36); g.lineTo(x + 50, y - 36); g.lineTo(x + 50, y - 14); g.lineTo(x - 50, y - 14); g.closePath(); g.fill();
      for (let k = 0; k < 5; k++) { P(); g.arc(x - 40 + k * 20, y - 14, 10, 0, Math.PI); g.fill(); }
      g.fillRect(x - 32, y + 8, 30, 20); g.fillRect(x + 10, y + 8, 20, 36); break;
    case 'news': case 'newspaper':
      g.strokeRect(x - 44, y - 34, 88, 68); g.fillRect(x - 34, y - 24, 68, 12); [0, 14, 28].forEach((d) => g.fillRect(x - 34, y - 4 + d, 30, 6)); g.fillRect(x + 4, y - 4, 30, 34); break;
    case 'doc': // w6 tile C: a contract page with text lines and a signature
      g.lineWidth = 7; g.strokeRect(x - 34, y - 46, 68, 88); [-28, -12, 4].forEach((d) => g.fillRect(x - 22, y + d, 44, 6));
      P(); g.moveTo(x - 22, y + 30); g.quadraticCurveTo(x - 8, y + 14, x + 2, y + 30); g.quadraticCurveTo(x + 12, y + 42, x + 24, y + 24); g.stroke(); break;
    case 'plane': // w5 tile N
      P(); g.moveTo(x, y - 48); g.lineTo(x + 8, y - 10); g.lineTo(x + 48, y + 10); g.lineTo(x + 8, y + 4); g.lineTo(x + 6, y + 32); g.lineTo(x + 18, y + 44); g.lineTo(x - 18, y + 44);
      g.lineTo(x - 6, y + 32); g.lineTo(x - 8, y + 4); g.lineTo(x - 48, y + 10); g.lineTo(x - 8, y - 10); g.closePath(); g.fill(); break;
    case 'crane': // w8 tile Q: a tower crane (mast, jib, counter-weight, hook)
      g.fillRect(x - 24, y - 40, 10, 86); g.fillRect(x - 44, y - 44, 92, 9); g.fillRect(x - 46, y - 44, 16, 20); g.lineWidth = 5;
      P(); g.moveTo(x + 34, y - 36); g.lineTo(x + 34, y + 4); g.stroke(); g.fillRect(x + 26, y + 4, 16, 12); g.fillRect(x - 40, y + 40, 50, 8); break;
    case 'bolt': // w9 tile V: a lightning bolt
      P(); g.moveTo(x + 8, y - 50); g.lineTo(x - 26, y + 6); g.lineTo(x - 2, y + 6); g.lineTo(x - 12, y + 50); g.lineTo(x + 28, y - 8); g.lineTo(x + 4, y - 8); g.closePath(); g.fill(); break;
    case 'lock': // w10 tile Y: a padlock
      g.lineWidth = 10; P(); g.arc(x, y - 14, 22, Math.PI, 0); g.stroke(); g.fillRect(x - 34, y - 14, 68, 52); g.save(); g.globalCompositeOperation = 'destination-out'; P(); g.arc(x, y + 6, 8, 0, 7); g.fill(); g.fillRect(x - 3, y + 6, 6, 18); g.restore(); break;
    case 'globe': // w11 tile Z: a globe (the rim, the equator, two meridians)
      g.lineWidth = 7; P(); g.arc(x, y, 44, 0, 7); g.stroke(); P(); g.moveTo(x - 44, y); g.lineTo(x + 44, y); g.stroke();
      P(); g.ellipse(x, y, 18, 44, 0, 0, 7); g.stroke(); P(); g.moveTo(x - 38, y - 22); g.quadraticCurveTo(x, y - 12, x + 38, y - 22); g.stroke(); P(); g.moveTo(x - 38, y + 22); g.quadraticCurveTo(x, y + 12, x + 38, y + 22); g.stroke();
      break;
    case 'ball': // w13 tile H: a football (a circle, the centre pentagon and its seams)
      g.lineWidth = 6; P(); g.arc(x, y, 44, 0, 7); g.stroke();
      P(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; g.lineTo(x + Math.cos(a) * 17, y + Math.sin(a) * 17); } g.closePath(); g.fill();
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; P(); g.moveTo(x + Math.cos(a) * 17, y + Math.sin(a) * 17); g.lineTo(x + Math.cos(a) * 40, y + Math.sin(a) * 40); g.stroke(); }
      break;
    case 'crown': // w12 tile Z: a crown (a band with three points and three jewels)
      P(); g.moveTo(x - 46, y + 30); g.lineTo(x - 46, y - 24); g.lineTo(x - 22, y + 2); g.lineTo(x, y - 40); g.lineTo(x + 22, y + 2); g.lineTo(x + 46, y - 24); g.lineTo(x + 46, y + 30); g.closePath(); g.fill();
      g.save(); g.globalCompositeOperation = 'destination-out'; for (const dx of [-24, 0, 24]) { P(); g.arc(x + dx, y + 18, 6, 0, 7); g.fill(); } g.restore(); break;
    case 'flask': // w17 tile V: a lab flask (a narrow neck over a wide cone, the liquid line)
      P(); g.moveTo(x - 12, y - 46); g.lineTo(x - 12, y - 14); g.lineTo(x - 42, y + 38); g.lineTo(x + 42, y + 38); g.lineTo(x + 12, y - 14); g.lineTo(x + 12, y - 46); g.closePath(); g.fill();
      g.fillRect(x - 20, y - 52, 40, 8); g.save(); g.globalCompositeOperation = 'destination-out'; g.fillRect(x - 28, y + 8, 56, 5); g.restore(); break;
    case 'umbrella': // w18 tile Z: an umbrella (a scalloped canopy, the shaft and its hook)
      P(); g.moveTo(x - 48, y); g.quadraticCurveTo(x, y - 62, x + 48, y); for (let k = 3; k >= 0; k--) g.quadraticCurveTo(x - 48 + 24 * k + 12, y - 10, x - 48 + 24 * k, y); g.closePath(); g.fill();
      g.lineWidth = 8; P(); g.moveTo(x, y); g.lineTo(x, y + 36); g.arc(x - 10, y + 36, 10, 0, Math.PI); g.stroke(); break;
    case 'bell': // w19 tile W: the exchange's bell (a flared cup, the clapper, the yoke)
      P(); g.moveTo(x - 42, y + 30); g.quadraticCurveTo(x - 30, y + 18, x - 28, y - 10); g.quadraticCurveTo(x - 26, y - 42, x, y - 42); g.quadraticCurveTo(x + 26, y - 42, x + 28, y - 10); g.quadraticCurveTo(x + 30, y + 18, x + 42, y + 30); g.closePath(); g.fill();
      P(); g.arc(x, y + 38, 9, 0, 7); g.fill(); g.fillRect(x - 6, y - 54, 12, 14); break;
    case 'briefcase': // w21 tile W: a briefcase (the body, the handle, the clasp band)
      P(); g.roundRect(x - 48, y - 18, 96, 60, 8); g.fill(); g.lineWidth = 9; P(); g.roundRect(x - 18, y - 40, 36, 26, 6); g.stroke();
      g.save(); g.globalCompositeOperation = 'destination-out'; g.fillRect(x - 48, y + 4, 96, 5); g.fillRect(x - 7, y - 2, 14, 16); g.restore(); break;
    case 'columns': // w24 tile W: a pediment on three columns over a step
      P(); g.moveTo(x - 50, y - 22); g.lineTo(x, y - 50); g.lineTo(x + 50, y - 22); g.closePath(); g.fill();
      for (const dx of [-34, 0, 34]) g.fillRect(x + dx - 8, y - 16, 16, 46); g.fillRect(x - 52, y + 32, 104, 10); break;
    case 'x': P(); g.moveTo(x - 34, y - 34); g.lineTo(x + 34, y + 34); g.moveTo(x + 34, y - 34); g.lineTo(x - 34, y + 34); g.stroke(); break;
    default: P(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 18 : 42; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.fill();
  }
  g.restore();
}

function tileTexture(tile, frame) {
  const cv = mkCanvas(256), g = cv.getContext('2d');
  g.fillStyle = frame; g.fillRect(0, 0, 256, 256);
  g.fillStyle = tile.color; g.beginPath(); g.roundRect(12, 12, 232, 232, 28); g.fill();
  const gr = g.createLinearGradient(0, 12, 0, 244); gr.addColorStop(0, 'rgba(255,255,255,.18)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.08)');
  g.fillStyle = gr; g.beginPath(); g.roundRect(12, 12, 232, 232, 28); g.fill();
  drawIcon(g, tile.icon, 128, 94, tile.ink || '#fff');
  g.fillStyle = tile.ink || '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  const name = tileText(tile).short || ''; // wave 1 (G5): the short render-side name, never cut
  let fs = 38; g.font = `800 ${fs}px Rubik`;
  const words = name.split(' ');
  if (g.measureText(name).width > 214 && words.length > 1) {
    let a = words[0], b = words.slice(1).join(' ');
    if (words.length > 2 && g.measureText(words.slice(0, 2).join(' ')).width < 214) { a = words.slice(0, 2).join(' '); b = words.slice(2).join(' '); }
    while ((g.measureText(a).width > 220 || g.measureText(b).width > 220) && fs > 24) { fs -= 2; g.font = `800 ${fs}px Rubik`; }
    g.fillText(a, 128, 170); g.fillText(b, 128, 210);
  } else {
    while (g.measureText(name).width > 222 && fs > 22) { fs -= 2; g.font = `800 ${fs}px Rubik`; }
    g.fillText(name, 128, 190);
  }
  return canvasTex(cv);
}

const CAPTION = { w1: 'התיק שלך', w2: 'העיר שלך', w3: 'הנמל שלך', w4: 'העמק שלך', w5: 'המפרץ שלך', w6: 'המפעל שלך', w7: 'הרשת שלך', w8: 'הפרויקטים שלך', w9: 'התחנות שלך', w10: 'המשרד שלך', w13: 'המועדון שלך', w11: 'הקבוצה שלך', w15: 'האפליקציה שלך', w12: 'האימפריה שלך', w16: 'המשק שלך', w14: 'הבנק שלך', w17: 'המעבדה שלך', w18: 'חברת הביטוח שלך', w19: 'החברה שלך', w20: 'הקרן שלך', w21: 'קרן הרכישות שלך', w22: 'העיר החדשה שלך', w23: 'בית המסחר שלך', w24: 'האוצר של האי', w25: 'המגדל שלך' };
/** wave 1 (B1 G8): the empty-city text and the per-world look of an empty lot (render-side, no rules) */
export const EMPTY_CAPTION = 'כאן יקומו הנכסים שלך';
const LOT = { trees: ['#d9e7b4', '#9bbf6a'], skyline: ['#454c5e', '#ffd166'], sea: ['#ead6a6', '#a8805a'], stars: ['#eef4ff', '#22d3ee'], history: ['#e6d6b0', '#8a6a40'], palms: ['#fde3c8', '#ff7a59'], stacks: ['#dcdcd8', '#f97316'], storefronts: ['#f7e1dc', '#e63946'], cranes: ['#e4e0ef', '#eab308'], solar: ['#f3dc9b', '#06b6d4'], towers: ['#334155', '#d4af37'], floodlights: ['#15803d', '#f8fafc'], globe: ['#115e59', '#f59e0b'], servers: ['#a5b4fc', '#7c3aed'] , tower: ['#e7efe9', '#166534'], silos: ['#dbd58a', '#0284c7'], columns: ['#d6cdbd', '#475569'], labs: ['#d1f2ea', '#0d9488'], lighthouse: ['#c7d2e4', '#4f46e5'], bell: ['#57493a', '#d97706'], screens: ['#162033', '#22d3ee'], boardroom: ['#9a7350', '#15803d'], masterplan: ['#dbe8c6', '#2563eb'], tankers: ['#7a8794', '#d97706'], capitol: ['#e0f4f8', '#0f766e'], summit: ['#26382f', '#d4af37'] };
let emptyShown = true, emptyGroup = null;
function drawCenter(n) {
  if (!centerMat || !theme) return;
  const cv = mkCanvas(1024), g = cv.getContext('2d');
  const dark = lum(theme.center) < 0.35;
  g.fillStyle = theme.center; g.fillRect(0, 0, 1024, 1024);
  // soft vignette
  const rg = g.createRadialGradient(512, 512, 120, 512, 512, 720); rg.addColorStop(0, dark ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.25)'); rg.addColorStop(1, 'rgba(0,0,0,.06)');
  g.fillStyle = rg; g.fillRect(0, 0, 1024, 1024);
  const cell = 984 / n;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  if (emptyShown) {
    // an intended empty state: building lots (not plinths), the first one where the first asset will rise glows softly
    const [lot, edge] = LOT[theme.decor] || LOT.trees;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const x = 20 + c * cell + 12, y = 20 + r * cell + 12, s = cell - 24;
      g.fillStyle = lot; g.globalAlpha = 0.85; g.beginPath(); g.roundRect(x, y, s, s, 18); g.fill(); g.globalAlpha = 1;
      g.strokeStyle = edge; g.lineWidth = 4; g.setLineDash([3, 15]); g.lineCap = 'round'; g.beginPath(); g.roundRect(x + 6, y + 6, s - 12, s - 12, 14); g.stroke(); g.setLineDash([]);
    }
    const x0 = 20 + 12, y0 = 20 + 12, s0 = cell - 24;
    g.save(); g.shadowColor = 'rgba(242,182,50,.9)'; g.shadowBlur = 28; g.strokeStyle = '#f2b632'; g.lineWidth = 9; g.beginPath(); g.roundRect(x0, y0, s0, s0, 18); g.stroke(); g.restore();
    g.fillStyle = dark ? '#fff4d6' : '#7a4a12'; g.font = `800 ${Math.round(cell * 0.22)}px Rubik`; g.fillText('+', x0 + s0 / 2, y0 + s0 / 2);
    // caption on a soft band across the middle
    g.font = '800 70px Rubik'; const tw = g.measureText(EMPTY_CAPTION).width + 80;
    g.fillStyle = dark ? 'rgba(10,14,30,.55)' : 'rgba(255,250,240,.82)'; g.beginPath(); g.roundRect(512 - tw / 2, 512 - 56, tw, 112, 56); g.fill();
    g.fillStyle = dark ? '#f8fafc' : '#5b3a1a'; g.fillText(EMPTY_CAPTION, 512, 516);
  } else {
    g.strokeStyle = dark ? 'rgba(160,190,255,.22)' : shade(theme.center, -0.12); g.lineWidth = 5; g.setLineDash([20, 14]);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) g.strokeRect(20 + c * cell + 8, 20 + r * cell + 8, cell - 16, cell - 16);
    g.setLineDash([]);
    g.fillStyle = dark ? 'rgba(200,220,255,.16)' : 'rgba(110,80,40,.2)';
    g.font = '800 92px Rubik';
    g.fillText(CAPTION[world.id] || 'התיק שלך', 512, 512);
  }
  const old = centerMat.map;
  centerMat.map = canvasTex(cv); centerMat.needsUpdate = true;
  if (old) old.dispose();
}

/** three small red-and-white "למכירה" signs on empty lots (shared texture / geometry, freed with the world) */
function buildEmptyLots() {
  const cv = mkCanvas(256, 128), g = cv.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#c0262d'; g.lineWidth = 10; g.strokeRect(5, 5, 246, 118);
  g.fillStyle = '#c0262d'; g.font = '800 58px Rubik'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('למכירה', 128, 68);
  const tex = canvasTex(cv);
  const board = std('#ffffff', { map: tex, roughness: 0.6 }), wood = std('#8b5e34', { roughness: 0.9 }), plain = std('#f1f1f1', { roughness: 0.7 });
  const bGeo = new THREE.BoxGeometry(1.1, 0.55, 0.06), pGeo = new THREE.CylinderGeometry(0.04, 0.05, 0.9, 6);
  disposables.push(board, wood, plain, bGeo, pGeo);
  emptyGroup = new THREE.Group(); emptyGroup.name = 'city:empty';
  const s = Math.min(1.45, CS / 10.6);
  for (const slot of [3, 12, 15]) {   // clear of the caption band and of slot 0 (the glowing "next" lot)
    const [x, z] = slotXZ(slot, 4); const sg = new THREE.Group();
    const pole = new THREE.Mesh(pGeo, wood); pole.position.y = 0.45; sg.add(pole);
    const b = new THREE.Mesh(bGeo, [plain, plain, plain, plain, board, plain]); b.position.y = 0.95; sg.add(b);
    sg.position.set(x, 0.1, z); sg.scale.setScalar(s); sg.rotation.y = (slot % 2 ? 0.12 : -0.1);
    sg.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    emptyGroup.add(sg);
  }
  emptyGroup.visible = emptyShown; worldGroup.add(emptyGroup);
}
/** the city became empty / non-empty: swap the centre between the empty lots and the city grid */
function updateEmpty() {
  const e = ![...city.keys()].some((k) => !isLifeMarker(k)); if (e === emptyShown) return;   // wave 3a (NIT-1): life markers are not assets
  emptyShown = e; drawCenter(gridN); if (emptyGroup) emptyGroup.visible = e; invalidate();
}
function plankTexture(base) {
  const cv = mkCanvas(512), g = cv.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16; i++) {
    const y = i * 32; g.fillStyle = shade(base, (i % 3 - 1) * 0.05); g.fillRect(0, y, 512, 30);
    g.fillStyle = shade(base, -0.25); g.fillRect(0, y + 30, 512, 2);
    const off = (i * 137) % 512; g.fillRect(off, y, 2, 30); g.fillRect((off + 256) % 512, y, 2, 30);
    for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(90,60,20,.06)'; g.fillRect(Math.random() * 512, y + 4 + Math.random() * 22, 40 + Math.random() * 80, 1.5); }
  }
  return canvasTex(cv, { repeat: 3 });
}
function gridTexture(line, bg) {
  const cv = mkCanvas(256), g = cv.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = line; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256);
  g.globalAlpha = 0.4; g.lineWidth = 1.5; g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.moveTo(0, 128); g.lineTo(256, 128); g.stroke();
  return canvasTex(cv, { repeat: 36 });
}
let softTex = null, starTex = null, heartTex = null;
function soft() {
  if (softTex) return softTex;
  const cv = mkCanvas(64), g = cv.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  softTex = new THREE.CanvasTexture(cv); return softTex;
}
function star() {
  if (starTex) return starTex;
  const cv = mkCanvas(64), g = cv.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 30); r.addColorStop(0, 'rgba(255,255,230,1)'); r.addColorStop(0.25, 'rgba(255,214,90,.9)'); r.addColorStop(1, 'rgba(255,180,0,0)');
  g.fillStyle = r; g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, rr = i % 2 ? 6 : 31; g.lineTo(32 + Math.cos(a) * rr, 32 + Math.sin(a) * rr); }
  g.closePath(); g.fill();
  starTex = new THREE.CanvasTexture(cv); starTex.colorSpace = THREE.SRGBColorSpace; return starTex;
}
function heart() {
  if (heartTex) return heartTex;
  const cv = mkCanvas(64), g = cv.getContext('2d');
  g.fillStyle = '#ff4f9a'; g.beginPath(); g.moveTo(32, 54); g.bezierCurveTo(-4, 30, 8, 2, 32, 18); g.bezierCurveTo(56, 2, 68, 30, 32, 54); g.fill();
  heartTex = new THREE.CanvasTexture(cv); heartTex.colorSpace = THREE.SRGBColorSpace; return heartTex;
}

/* ============================================================ world build */
const LIGHTS = {
  history: { hemi: 1.0, sun: 2.3, exp: 1.0, env: 0.3, sunPos: [14, 18, 6] },
  trees: { hemi: 1.0, sun: 2.5, exp: 1.02, env: 0.32, sunPos: [12, 22, 9] },
  skyline: { hemi: 0.95, sun: 1.8, exp: 1.0, env: 0.32, sunPos: [-13, 19, 10], fill: ['#ff4fd8', 9] },
  sea: { hemi: 1.15, sun: 2.7, exp: 1.04, env: 0.42, sunPos: [10, 24, 12] },
  stars: { hemi: 0.75, sun: 1.5, exp: 1.0, env: 0.36, sunPos: [-8, 20, 10], fill: ['#22d3ee', 10] },
  palms: { hemi: 1.1, sun: 2.6, exp: 1.03, env: 0.4, sunPos: [16, 15, 8], fill: ['#ff9f7f', 4] },   // w5: golden hour, a low warm sun
  stacks: { hemi: 1.12, sun: 2.2, exp: 1.02, env: 0.38, sunPos: [-11, 21, 13], fill: ['#fbbf24', 3] },  // w6: morning haze, a soft high sun
  storefronts: { hemi: 1.0, sun: 2.0, exp: 1.03, env: 0.38, sunPos: [15, 11, 9], fill: ['#ef8354', 5] },   // w7: dusk on the shopping street, a low warm sun
  cranes: { hemi: 1.15, sun: 2.6, exp: 1.04, env: 0.42, sunPos: [10, 24, 12], fill: ['#93c5fd', 3] },     // w8: a clear day on the building site
  solar: { hemi: 1.2, sun: 2.8, exp: 1.05, env: 0.4, sunPos: [4, 28, 8], fill: ['#fbbf24', 3] },            // w9: desert noon, the sun high
  towers: { hemi: 0.85, sun: 1.6, exp: 1.02, env: 0.42, sunPos: [-12, 16, 10], fill: ['#3b82f6', 8] },    // w10: blue hour between glass towers
  floodlights: { hemi: 0.8, sun: 2.1, exp: 1.04, env: 0.36, sunPos: [6, 26, 10], fill: ['#e0f2fe', 6] },
  globe: { hemi: 0.78, sun: 1.9, exp: 1.03, env: 0.36, sunPos: [-8, 22, 12], fill: ['#5eead4', 6] },        // w11: a world map at night, a teal glow from the globe
  servers: { hemi: 0.95, sun: 2.1, exp: 1.04, env: 0.4, sunPos: [8, 24, 10], fill: ['#a78bfa', 7] },
  tower: { hemi: 1.1, sun: 2.4, exp: 1.02, env: 0.42, sunPos: [-12, 22, 12], fill: ['#fde68a', 3] },     // w12: marble and bronze in a soft high light
  silos: { hemi: 1.1, sun: 2.7, exp: 1.04, env: 0.38, sunPos: [18, 12, 8], fill: ['#fdba74', 5] },
  columns: { hemi: 1.0, sun: 2.2, exp: 1.02, env: 0.4, sunPos: [16, 13, 9], fill: ['#fbbf24', 4] },      // w14: stone and brass at dusk, a low warm sun
  labs: { hemi: 1.15, sun: 2.6, exp: 1.04, env: 0.42, sunPos: [-10, 24, 12], fill: ['#5eead4', 3] },      // w17: a clean bright sky over the lab hill
  lighthouse: { hemi: 0.9, sun: 1.8, exp: 1.02, env: 0.38, sunPos: [-14, 18, 8], fill: ['#a5b4fc', 6] },   // w18: storm light on the coast
  bell: { hemi: 0.8, sun: 1.9, exp: 1.03, env: 0.4, sunPos: [6, 22, 12], fill: ['#fbbf24', 7] },          // w19: the exchange floor, warm lamps in the dark
  screens: { hemi: 0.72, sun: 1.5, exp: 1.03, env: 0.36, sunPos: [-8, 20, 10], fill: ['#22d3ee', 9] },
  boardroom: { hemi: 0.95, sun: 2.0, exp: 1.03, env: 0.4, sunPos: [12, 18, 10], fill: ['#fbbf24', 5] },       // w21: warm lamps over walnut
  masterplan: { hemi: 1.15, sun: 2.6, exp: 1.04, env: 0.42, sunPos: [-14, 22, 10], fill: ['#bfdbfe', 3] },   // w22: a clear morning over the hills
  tankers: { hemi: 0.85, sun: 2.0, exp: 1.03, env: 0.38, sunPos: [18, 10, 6], fill: ['#fbbf24', 6] },         // w23: a low dusk sun over the harbour
  capitol: { hemi: 1.15, sun: 2.5, exp: 1.04, env: 0.42, sunPos: [10, 24, 12], fill: ['#5eead4', 3] },       // w24: bright island light over the lagoon
  summit: { hemi: 0.7, sun: 1.6, exp: 1.03, env: 0.38, sunPos: [-6, 22, 10], fill: ['#fde68a', 8] },          // w25: night, the gold crown's glow    // w20: night, the screens' cyan glow       // w16: golden hour over the fields, a low warm sun       // w15: violet dusk over the server rows  // w13: a night match — the "sun" is the floodlights, high and white
};

function clearWorld() {
  updaters.clear(); steamHook = null; linkHook = null; tickerDecor = null; energyFlow = { v: 0, n: 0 }; floodState = null; globeDecor = null; cloudDecor = null; hqDecor = null; siloDecor = null; decor1420 = null;
  worldGroup.traverse((o) => {
    if (o.isMesh || o.isPoints || o.isSprite) {
      if (o.userData.ownGeo && o.geometry) o.geometry.dispose();
      if (o.userData.ownMat && o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      if (o.isInstancedMesh) o.dispose(); // instanceMatrix / instanceColor GL buffers (CR-17: they leaked on every rebuild)
    }
  });
  for (const o of worldGroup.children) if (o.userData.ownTree) disposeTree(o);  // inst() placeholders (m-5)
  worldGroup.clear();
  for (const t of disposables.splice(0)) t.dispose();
  centerMat = null; tileFrames = null; emptyGroup = null;
}
function own(mesh) { mesh.userData.ownGeo = true; mesh.userData.ownMat = true; return mesh; }
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });

/** Build the whole board + decor for a world (models must be preloaded). */
let worldDir = null;
/** T5 §8.4: entering a world with another asset folder frees the previous world's models (life/, pawns/, history/ stay). */
function releaseOtherWorlds(dir, w = null) {
  if (dir === worldDir) return; worldDir = dir;
  const keep = new Set(w ? worldModelNames(w).filter((n) => String(n).includes('/')).map((n) => urlFor(w, n)) : []);   // w8 borrows w3's crane.glb
  for (const url of new Set([...cache.keys(), ...ready.keys()])) {
    const m = /^assets\/(w[1-4])\//.exec(url); if (!m || m[1] === dir || keep.has(url)) continue;
    const g = ready.get(url); if (g) disposeTree(g); // still loading → freed when it lands (loadGLB)
    ready.delete(url); cache.delete(url); heightOf.delete(url);
  }
}
export function buildWorld(w) {
  clearWorld(); clearCity(); marks.current = marks.dest = null; if (markObj) placeMarks();
  releaseOtherWorlds(assetDir(w), w);
  world = w; theme = w.mechanic === 'history' ? HISTORY_THEME(w.theme) : w.theme; setBoardSize(w.board.length);
  // worlds wave 1: later worlds take their look from WORLD_STYLE (render-side identity; the engine theme stays legacy data). w1–w4 / h
  // are unchanged (their WORLD_STYLE board is their theme board).
  const sid = w.baseId || w.id;   // ∞ a season world (x…) takes its base map's look
  if (!/^w[1-4]$/.test(sid) && w.mechanic !== 'history' && WORLD_STYLE[sid]) { const ST = WORLD_STYLE[sid]; theme = { ...theme, sky: ST.sky, board: ST.board, boardEdge: ST.edge, center: ST.center, accent: ST.accent, decor: ST.decor || theme.decor, water: ST.sea || theme.water }; }
  const T = theme;
  const L = LIGHTS[T.decor] || LIGHTS.trees;
  scene.fog = new THREE.Fog(T.fog, 42, 130);
  hemi.color.set(T.light.hemiSky); hemi.groundColor.set(T.light.hemiGround); hemi.intensity = L.hemi;
  sun.color.set(T.light.sun); sun.intensity = L.sun; sun.position.set(...L.sunPos);
  renderer.toneMappingExposure = L.exp;
  scene.environmentIntensity = L.env;
  if (L.fill) { fill.color.set(L.fill[0]); fill.intensity = L.fill[1]; } else fill.intensity = 0;

  const dark = lum(T.board) < 0.35;
  const glass = !!T.glass;
  // base + top
  const base = own(new THREE.Mesh(new THREE.BoxGeometry(HB * 2, 0.7, HB * 2), std(T.boardEdge, { roughness: T.planks ? 0.85 : 0.65 })));
  base.position.y = -0.35; base.castShadow = true; base.receiveShadow = true; worldGroup.add(base);
  const topMat = T.planks ? std('#ffffff', { map: plankTexture(T.board), roughness: 0.9 })
    : glass ? std(T.board, { roughness: 0.18, metalness: 0.08 })
    : std(T.board, { roughness: dark ? 0.55 : 0.9 });
  const top = own(new THREE.Mesh(new THREE.BoxGeometry(HB * 2 - 1, 0.1, HB * 2 - 1), topMat));
  top.position.y = 0.05; top.receiveShadow = true; worldGroup.add(top);
  // centre
  centerMat = std('#ffffff', { roughness: glass ? 0.3 : 0.95 });
  const cm = own(new THREE.Mesh(new THREE.PlaneGeometry(CS, CS), centerMat));
  cm.rotation.x = -Math.PI / 2; cm.position.y = 0.102; cm.receiveShadow = true; worldGroup.add(cm);
  drawCenter(gridN);
  // tiles
  const frame = T.planks ? shade(T.board, 0.35) : dark ? shade(T.board, -0.25) : glass ? '#f6f9ff' : shade(T.board, 0.45);
  const tGeo = new THREE.BoxGeometry(2.12, 0.16, 2.12), pGeo = new THREE.PlaneGeometry(2.04, 2.04);
  const tMat = std(frame, { roughness: glass ? 0.25 : 0.85 });
  const emissive = T.neon ? 0.42 : glass ? 0.22 : 0;
  const mats = {};
  disposables.push(tGeo, pGeo, tMat, { dispose() { Object.values(mats).forEach((m) => m.dispose()); } });
  // T5 §8.3.1: tile frames = one InstancedMesh; tile faces = one InstancedMesh per tile type (80 draw calls → ≤ 11)
  const byType = new Map();
  for (let i = 0; i < boardN; i++) { const ch = w.board[i]; if (!byType.has(ch)) byType.set(ch, []); byType.get(ch).push(i); }
  const frames = own(new THREE.InstancedMesh(tGeo, tMat, boardN)); frames.userData.ownGeo = false; frames.userData.ownMat = false; frames.receiveShadow = true; frames.name = 'tiles:frames';
  const d0 = new THREE.Object3D();
  for (let i = 0; i < boardN; i++) { const p = tilePos(i); d0.position.set(p.x, 0.18, p.z); d0.rotation.set(0, 0, 0); d0.updateMatrix(); frames.setMatrixAt(i, d0.matrix); }
  worldGroup.add(frames); tileFrames = frames;
  for (const [ch, list] of byType) {
    const tile = w.tiles[ch];
    const tex = tileTexture(tile, frame);
    mats[ch] = std('#ffffff', { map: tex, roughness: glass ? 0.3 : 0.7, ...(emissive ? { emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: emissive } : {}) });
    const faces = new THREE.InstancedMesh(pGeo, mats[ch], list.length); faces.receiveShadow = true; faces.name = 'tiles:' + ch;
    list.forEach((i, k) => { const p = tilePos(i); d0.position.set(p.x, 0.18 + 0.084, p.z); d0.rotation.set(-Math.PI / 2, 0, 0); d0.updateMatrix(); faces.setMatrixAt(k, d0.matrix); });
    faces.userData.tileIdx = list; worldGroup.add(faces); // labels face the camera (it always looks from the near (+z) side)
  }
  // neon trims (dusk / night worlds)
  if (T.neon || T.aurora) neonTrim(T);
  // landmarks on the four board corners — decoration, so they stand on a square stone pedestal (wave 1, B1 G9): never the round
  // "owned" plinth with the world-coloured rim that the player's own assets get
  const lm = landmarkNames(w); landmarkCount = 0; pedestalCount = 0;
  const stone = std(shade(T.boardEdge, 0.55), { roughness: 0.95 }), stoneTop = std(shade(T.boardEdge, 0.72), { roughness: 0.9 });
  const pedGeo = new THREE.BoxGeometry(1, 1, 1);
  disposables.push(stone, stoneTop, pedGeo);
  [[-1, 1], [-1, -1], [1, -1], [1, 1]].forEach(([sx, sz], k) => {
    const name = lm[k % lm.length]; if (!name) return;
    const x = sx * (HB - 1.7), z = sz * (HB - 1.7), ps = 2.7 * Math.min(1.5, K);
    const ped = new THREE.Group(); ped.name = 'landmark:pedestal'; ped.userData.pedestal = true;
    const b0 = new THREE.Mesh(pedGeo, stone); b0.scale.set(ps, 0.18, ps); b0.position.y = 0.19;
    const b1 = new THREE.Mesh(pedGeo, stoneTop); b1.scale.set(ps * 0.86, 0.12, ps * 0.86); b1.position.y = 0.34;
    for (const b of [b0, b1]) { b.castShadow = true; b.receiveShadow = true; ped.add(b); }
    ped.position.set(x, 0, z); worldGroup.add(ped); pedestalCount++;
    const m = inst(name); m.position.set(x, 0.4, z); m.scale.setScalar(0.88 * Math.min(1.5, K)); m.userData.landmark = true;
    m.lookAt(sx * 3, 0.4, 40);
    worldGroup.add(m); landmarkCount++;
  });
  buildEmptyLots(T);
  // decor
  const before = worldGroup.children.length;
  ({ trees: decorTrees, skyline: decorSkyline, sea: decorSea, stars: decorStars, history: decorHistory, palms: decorPalms, stacks: decorStacks, storefronts: decorStorefronts, cranes: decorCranes, solar: decorSolar, towers: decorTowers, floodlights: decorFloodlights, globe: decorGlobe, servers: decorServers, tower: decorTower, silos: decorSilos, columns: decorColumns, labs: decorLabs, lighthouse: decorLighthouse, bell: decorBell, screens: decorScreens, boardroom: decorBoardroom, masterplan: decorMasterplan, tankers: decorTankers, capitol: decorCapitol, summit: decorSummit }[T.decor] || decorTrees)(T);
  if (K !== 1) spreadDecor(worldGroup.children.slice(before), K);
  for (const o of worldGroup.children.slice(before)) o.userData.decor = true;
  applyCasters();
  kit.setWorld(worldStyle(w), T.center);
  markMeshes().cur.material.color.set(dark ? '#ffffff' : '#2b2540');   // the current-tile outline contrasts with the tile frames
  // history sepia is a full-screen CSS filter (an extra compositing pass): off at the low tier (§3, §8.1)
  try { renderer.domElement.style.filter = (w.mechanic === 'history' && !cfg.sepia) ? 'none' : ''; } catch (e) { /* ignore */ }
  if (w.mechanic === 'history') historyModelsLater(w);
  resize(); invalidate(); wake(1500);
  precompile();
}
/** history GLBs not ready yet (e.g. the start that also waited for init): fetch them now and rebuild the decor when they land */
function historyModelsLater(w) {
  const urls = HISTORY_MODELS.map((n) => modelUrl('history', n)); if (urls.every((u) => ready.has(u))) return;
  Promise.all(urls.map((u) => loadGLB(u).catch(() => null))).then((r) => { if (world === w && r.some(Boolean)) rebuildKeepCity(); });
}
/** T5 freeze fix (CR-19a): compile the world's programs while the lobby still covers the board. With
 * KHR_parallel_shader_compile the GPU process links them in the background (no main-thread wait); the first real frame then
 * finds them ready instead of blocking on every program's link. */
let precompileP = null;
function precompile() {
  if (!paused || precompileP) return;
  try {
    // without the extension (e.g. swiftshader) compile() still queues every compile/link now; the first frame then waits less
    if (!renderer.extensions.has('KHR_parallel_shader_compile')) { renderer.compile(scene, camera); return; }
    precompileP = renderer.compileAsync(scene, camera).catch(() => {}).finally(() => { precompileP = null; });
  } catch (e) { precompileP = null; }
}
/** rebuild the board + decor (quality change, late history models) and put the same city back, silently */
function rebuildKeepCity() {
  if (!world) return;
  const keep = [...city.entries()].sort((a, b) => a[1].slot - b[1].slot).map(([key, it]) => ({ key, model: it.model, level: it.level }));
  buildWorld(world);
  for (const m of keep) spawn(m.key, m.model, { silent: true, level: m.level });
  relayout(false);
}
/** shadow casters per tier: all (city, pawn, landmarks, trees) · main (no decor) · none */
function applyCasters() {
  const on = cfg.casters !== 'none';
  worldGroup.traverse((o) => { if (!o.isMesh) return; if (o.userData.cast0 === undefined) o.userData.cast0 = o.castShadow; const decor = o.userData.decor || (o.parent && o.parent.userData.decor); o.castShadow = o.userData.cast0 && (decor ? cfg.casters === 'all' : on); });
  for (const it of city.values()) it.obj.traverse((o) => { if (o.isMesh) o.castShadow = on && !(o.material && o.material.transparent); });
  if (pawn) pawn.traverse((o) => { if (o.isMesh) o.castShadow = on; });
  if (kit) kit.setShadows(on);
}
function applyTierRenderer() {
  renderer.setPixelRatio(tierDpr(tier, { dpr: devicePixelRatio || 1, coarse, lowPower }));
  const on = cfg.shadows !== 'off';
  renderer.shadowMap.enabled = on; sun.castShadow = on;
  renderer.shadowMap.type = cfg.shadows === 'soft' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  const sm = on ? (coarse ? cfg.shadowMap[1] : cfg.shadowMap[0]) : 512;
  if (sun.shadow.mapSize.x !== sm) { sun.shadow.mapSize.set(sm, sm); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
}
/** T5 §8.1: change the tier at run time (DPR, shadows and casters now; decor density by rebuilding the board, city kept). */
export function setQuality(t) {
  try {
    if (!TIER_CONFIG[t] || !renderer) return;
    if (t === tier) return;
    const decorChange = TIER_CONFIG[t].decor !== cfg.decor;
    tier = t; cfg = TIER_CONFIG[t]; if (governor) governor.tier = t; if (kit) kit.setTier(t);
    while (labelPool.length > cfg.labels) { const e = labelPool.pop(); labelGroup.remove(e.sp); e.tx.dispose(); e.sp.material.dispose(); }
    applyTierRenderer(); resize();
    scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
    if (decorChange && world) rebuildKeepCity(); else applyCasters();
    try { document.body.dataset.quality = t; } catch (e) { /* ignore */ }
    invalidate(); wake(600);
  } catch (e) { console.warn('[scene] setQuality', e); }
}
export function getQuality() { return tier; }
/** P1 governor: active-frame deltas → one step down (auto pref only, never up, ≤ 2 per session) + bus 'quality:change'. */
function govern(dt, now) {
  if (!governor) return;
  const t = governor.step(dt, now); if (!t) return;
  setQuality(t);
  try { bus.emit('quality:change', { tier: t, pref: 'auto', auto: true }); } catch (e) { /* ignore */ }
}

/** "מכונת הזמן": sepia newspaper world, whatever the data theme says. */
export const HISTORY_THEME = (t = {}) => ({ ...t, sky: ['#efe2c4', '#c9b089'], fog: '#d8c7a3', board: '#daceb8', boardEdge: '#5b4127', center: '#e6d6b0', accent: '#c8a24a', decor: 'history',
  light: { hemiSky: '#fff1d6', hemiGround: '#6b5236', sun: '#ffe2b0' } });
function decorHistory(T) {
  island(33, std('#d9c7a0', { roughness: 1 }), '#7a5f3e');
  const plaza = own(new THREE.Mesh(new THREE.RingGeometry(11.4, 14.4, 64), std('#c8b48c', { roughness: 1 })));
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = -0.7; plaza.receiveShadow = true; worldGroup.add(plaza);
  // an old downtown: sepia blocks with cornices, mostly behind the board
  const pts = scatter(dn(40), 16, 31, { seed: 17, backOnly: false });
  const bodyG = new THREE.BoxGeometry(1.6, 1, 1.6), capG = new THREE.BoxGeometry(1.8, 0.16, 1.8);
  const body = new THREE.InstancedMesh(bodyG, std('#ffffff', { roughness: 0.9 }), pts.length);
  const cap = new THREE.InstancedMesh(capG, std('#6b5236', { roughness: 0.8 }), pts.length);
  const d = new THREE.Object3D(); const tones = ['#cdb48a', '#b99b6e', '#e0cfa9', '#a8875c', '#d6c19b'];
  pts.forEach((p, i) => {
    const front = p.z > 4 && Math.abs(p.x) < 18; const h = front ? 1 + p.k * 1.4 : 2 + p.k * 5;
    d.position.set(p.x, -0.72 + h / 2, p.z); d.rotation.set(0, Math.round(p.a * 2) / 2, 0); d.scale.set(1 + p.k * 0.6, h, 1 + (1 - p.k) * 0.6); d.updateMatrix(); body.setMatrixAt(i, d.matrix); body.setColorAt(i, new THREE.Color(tones[i % tones.length]));
    d.position.y = -0.72 + h + 0.08; d.scale.set(1 + p.k * 0.6, 1, 1 + (1 - p.k) * 0.6); d.updateMatrix(); cap.setMatrixAt(i, d.matrix);
  });
  [body, cap].forEach((m) => { m.castShadow = true; m.receiveShadow = true; own(m); worldGroup.add(m); });
  // the time machine: a clock tower behind the board (assets/history/clocktower.glb if the 3D lead delivered one)
  const tower = new THREE.Group(); tower.position.set(0, -0.72, -20);
  const glb = ready.get(modelUrl('history', 'time_machine'));
  if (glb) { const m = glb.clone(true); m.scale.setScalar(5.5); tower.add(m); tower.position.z = -18.5;
    const tb = ready.get(modelUrl('history', 'ticker_board'));
    if (tb) [[-11, -15, 0.5], [11, -15, -0.5]].forEach(([x, z, r]) => { const b = tb.clone(true); b.scale.setScalar(3.2); b.position.set(x, -0.72, z); b.rotation.y = r; worldGroup.add(b); });
  }
  else {
    const st0 = std('#a8875c', { roughness: 0.85 }), st1 = std('#7a5f3e', { roughness: 0.8 });
    const b0 = new THREE.Mesh(new THREE.BoxGeometry(4, 9, 4), st0); b0.position.y = 4.5; b0.castShadow = true; tower.add(b0);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.4, 3.2), st0); b1.position.y = 10.7; tower.add(b1);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.2, 4), st1); roof.position.y = 14; roof.rotation.y = Math.PI / 4; tower.add(roof);
    const cv = mkCanvas(256), g = cv.getContext('2d');
    g.fillStyle = '#f4ead2'; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill(); g.strokeStyle = '#3b2a17'; g.lineWidth = 10; g.stroke();
    g.fillStyle = '#3b2a17'; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillRect(128 + Math.sin(a) * 96 - 5, 128 - Math.cos(a) * 96 - 5, 10, 10); }
    const face = new THREE.Mesh(new THREE.CircleGeometry(1.3, 40), new THREE.MeshStandardMaterial({ map: canvasTex(cv), roughness: 0.6 }));
    face.position.set(0, 10.8, 1.62); tower.add(face);
    const handM = std('#2a1c0e'); const hh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 0.05), handM), mh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.05), handM);
    hh.geometry.translate(0, 0.35, 0); mh.geometry.translate(0, 0.5, 0); hh.position.set(0, 10.8, 1.66); mh.position.set(0, 10.8, 1.68); tower.add(hh, mh);
    tower.traverse((o) => { if (o.isMesh) { o.userData.ownGeo = true; } });
    updaters.add((t) => { mh.rotation.z = -t * 1.6; hh.rotation.z = -t * 0.14; }); // time runs fast in the machine
  }
  worldGroup.add(tower);
  // street lamps
  const glow = new THREE.SpriteMaterial({ map: soft(), color: '#ffcf7a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.7 });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.26; const x = Math.sin(a) * 14.9, z = Math.cos(a) * 14.9;
    const pole = own(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2, 6), std('#3b2a17'))); pole.position.set(x, 0.28, z); worldGroup.add(pole);
    const gl = new THREE.Sprite(glow); gl.position.set(x, 1.4, z); gl.scale.setScalar(1.2); worldGroup.add(gl); }
  disposables.push(glow);
}

/** Spread decor made for the 24-tile board outward for a bigger board (positions × K; centred rings/islands stretched). */
function spreadDecor(list, k) {
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  for (const o of list) {
    if (o.userData.noSpread) continue;   // w9 pulses / w10 ribbon: placed every frame with K already in their positions
    if (o.isInstancedMesh) {
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); m.decompose(p, q, sc); p.x *= k; p.z *= k; m.compose(p, q, sc); o.setMatrixAt(i, m); }
      o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere && o.computeBoundingSphere();
      continue;
    }
    if (Math.abs(o.position.x) + Math.abs(o.position.z) > 0.01) { o.position.x *= k; o.position.z *= k; if (o.userData.k0) o.userData.k0.multiplyScalar(k); continue; }
    if (o.isPoints) continue; // sky
    const flat = Math.abs(Math.abs(o.rotation.x) - Math.PI / 2) < 0.01;
    if (flat) { o.scale.x *= k; o.scale.y *= k; } else { o.scale.x *= k; o.scale.z *= k; }
  }
}

function neonTrim(T) {
  const a = new THREE.MeshStandardMaterial({ color: '#000000', emissive: T.accent || '#ff4fd8', emissiveIntensity: 2.4 });
  const b = new THREE.MeshStandardMaterial({ color: '#000000', emissive: T.accent2 || '#22d3ee', emissiveIntensity: 2.2 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.userData.ownGeo = true; worldGroup.add(m); };
  const L1 = HB * 2 - 0.9, E1 = HB - 0.5, L2 = HB * 2 + 0.1, E2 = HB + 0.02, L3 = CS + 0.3, E3 = CS / 2 + 0.12;
  const gx = new THREE.BoxGeometry(L1, 0.06, 0.1), gz = new THREE.BoxGeometry(0.1, 0.06, L1);
  add(gx, a, 0, 0.13, E1); add(gx, a, 0, 0.13, -E1); add(gz, a, E1, 0.13, 0); add(gz, a, -E1, 0.13, 0);
  const sx = new THREE.BoxGeometry(L2, 0.08, 0.06), sz = new THREE.BoxGeometry(0.06, 0.08, L2);
  add(sx, b, 0, -0.42, E2); add(sx, b, 0, -0.42, -E2); add(sz, b, E2, -0.42, 0); add(sz, b, -E2, -0.42, 0);
  const ix = new THREE.BoxGeometry(L3, 0.04, 0.06), iz = new THREE.BoxGeometry(0.06, 0.04, L3);
  add(ix, b, 0, 0.12, E3); add(ix, b, 0, 0.12, -E3); add(iz, b, E3, 0.12, 0); add(iz, b, -E3, 0.12, 0);
  disposables.push({ dispose() { a.dispose(); b.dispose(); } });
}

/** decor density per tier (100 % / 70 % / 40 %) */
const dn = (n) => Math.max(1, Math.round(n * cfg.decor));
/** Annulus scatter that keeps the camera side (+z) clear near the board. */
function scatter(n, rMin, rMax, { backOnly = false, frontMin = 0, seed = 7 } = {}) {
  let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const out = []; let guard = 0;
  while (out.length < n && guard++ < n * 40) {
    const a = rnd() * Math.PI * 2, r = rMin + Math.sqrt(rnd()) * (rMax - rMin);
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (backOnly && z > -2 && Math.abs(x) < r * 0.75) continue;
    if (frontMin && z > 0 && r < frontMin) continue;
    if (out.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 4)) continue;
    out.push({ x, z, r, a, k: rnd() });
  }
  return out;
}

/** A floating island: flat top + rocky sides, so the sky shows beyond it. */
function island(radius, topMat, side = '#8a5a3a', rim = null, y = -0.72) {
  const top = own(new THREE.Mesh(new THREE.CircleGeometry(radius, 80), topMat));
  top.rotation.x = -Math.PI / 2; top.position.y = y; top.receiveShadow = true; worldGroup.add(top);
  const cliff = own(new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.8, 6, 80, 3, true), std(side, { roughness: 1, flatShading: true })));
  const cp = cliff.geometry.attributes.position;
  for (let i = 0; i < cp.count; i++) { const yy = cp.getY(i); if (yy < 2.9) { const k = 1 + Math.sin(i * 12.9898) * 0.04; cp.setX(i, cp.getX(i) * k); cp.setZ(i, cp.getZ(i) * k); } }
  cliff.geometry.computeVertexNormals();
  cliff.position.y = y - 3; worldGroup.add(cliff);
  const bot = own(new THREE.Mesh(new THREE.ConeGeometry(radius * 0.8, 7, 40), std(shade(side, -0.25), { roughness: 1, flatShading: true })));
  bot.rotation.x = Math.PI; bot.position.y = y - 9.5; worldGroup.add(bot);
  if (rim) {
    const r = own(new THREE.Mesh(new THREE.TorusGeometry(radius, 0.12, 8, 120), new THREE.MeshStandardMaterial({ color: '#000', emissive: rim, emissiveIntensity: 2.2 })));
    r.rotation.x = Math.PI / 2; r.position.y = y; worldGroup.add(r);
  }
  return top;
}

/** w5 עיר התיירות: a sandy island in a turquoise bay, palms, beach umbrellas and a few sailboats (golden hour). */
function decorPalms(T) {
  const W = cfg.updaters ? (lowPower ? 36 : 56) : 6;
  const geo = new THREE.PlaneGeometry(220, 220, W, W);
  const water = own(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: T.water || '#2ec4d6', roughness: 0.18, metalness: 0.15 })));
  water.rotation.x = -Math.PI / 2; water.position.y = -1.05; water.receiveShadow = true; worldGroup.add(water);
  if (cfg.updaters) {
    const pos = geo.attributes.position; const base = Float32Array.from(pos.array); let fN = 0;
    updaters.add((t) => { if (lowPower && (fN++ & 1)) return; for (let i = 0; i < pos.count; i++) { const x = base[i * 3], y = base[i * 3 + 1]; pos.array[i * 3 + 2] = Math.sin(x * 0.14 + t * 0.9) * 0.1 + Math.cos(y * 0.19 + t * 1.2) * 0.08; } pos.needsUpdate = true; geo.computeVertexNormals(); });
  }
  const lag = own(new THREE.Mesh(new THREE.PlaneGeometry(58, 58), new THREE.MeshBasicMaterial({ map: soft(), color: '#9be7e0', transparent: true, opacity: 0.55, depthWrite: false })));
  lag.rotation.x = -Math.PI / 2; lag.position.y = -0.98; worldGroup.add(lag);
  island(26, std('#f6dcb4', { roughness: 1 }), '#d9b483');
  const prom = own(new THREE.Mesh(new THREE.RingGeometry(11.6, 13.8, 72), std('#efe2cf', { roughness: 0.95 })));   // the promenade
  prom.rotation.x = -Math.PI / 2; prom.position.y = -0.7; prom.receiveShadow = true; worldGroup.add(prom);
  // palms: curved trunks (3 tilted segments) + a crown of flat leaves, instanced
  const pts = scatter(dn(34), 14.6, 24.5, { seed: 21 });
  const segG = new THREE.CylinderGeometry(0.1, 0.14, 1, 6), leafG = new THREE.ConeGeometry(0.28, 1.7, 3);
  const segs = new THREE.InstancedMesh(segG, std('#9b6b3f', { roughness: 1 }), pts.length * 3);
  const leaves = new THREE.InstancedMesh(leafG, std('#ffffff', { flatShading: true, roughness: 0.9 }), pts.length * 6);
  const d = new THREE.Object3D(); const greens = ['#2f8f4e', '#3fa45b', '#2a7f45', '#4cae63'];
  let si = 0, li = 0;
  pts.forEach((p) => {
    const s = 0.9 + p.k * 0.7; const lean = 0.18 + p.k * 0.22; let x = p.x, y = -0.72, z = p.z; const dx = Math.sin(p.a), dz = Math.cos(p.a);
    for (let k = 0; k < 3; k++) {
      const tilt = lean * (k + 1) * 0.6; d.position.set(x + dx * Math.sin(tilt) * 0.5 * s, y + 0.5 * s, z + dz * Math.sin(tilt) * 0.5 * s);
      d.rotation.set(dz * tilt, 0, -dx * tilt); d.scale.set(s * (1 - k * 0.15), s, s * (1 - k * 0.15)); d.updateMatrix(); segs.setMatrixAt(si++, d.matrix);
      x += dx * Math.sin(tilt) * s; y += Math.cos(tilt) * s; z += dz * Math.sin(tilt) * s;
    }
    const col = new THREE.Color(greens[Math.floor(p.k * 97) % greens.length]);
    for (let k = 0; k < 6; k++) {
      const a = p.a + (k / 6) * Math.PI * 2; d.position.set(x + Math.sin(a) * 0.6 * s, y - 0.05 * s, z + Math.cos(a) * 0.6 * s);
      d.rotation.set(Math.cos(a) * 1.25, 0, -Math.sin(a) * 1.25); d.scale.set(s, s, s * 0.25); d.updateMatrix(); leaves.setMatrixAt(li, d.matrix); leaves.setColorAt(li++, col);
    }
  });
  segs.count = si; leaves.count = li;
  [segs, leaves].forEach((m) => { m.castShadow = true; m.receiveShadow = true; own(m); worldGroup.add(m); });
  // beach umbrellas on the promenade (coral / white / turquoise)
  const ups = scatter(dn(14), 12.2, 13.4, { seed: 8 });
  const poleG = new THREE.CylinderGeometry(0.03, 0.03, 1.1, 5), capG = new THREE.ConeGeometry(0.62, 0.3, 8);
  const poles = new THREE.InstancedMesh(poleG, std('#f5f0e6'), ups.length), caps = new THREE.InstancedMesh(capG, std('#ffffff', { roughness: 0.8 }), ups.length);
  const cols = ['#ff7a59', '#ffffff', '#2ec4d6', '#ffd166'];
  ups.forEach((p, i) => { d.position.set(p.x, -0.15, p.z); d.rotation.set(0, 0, 0); d.scale.setScalar(1); d.updateMatrix(); poles.setMatrixAt(i, d.matrix); d.position.y = 0.45; d.updateMatrix(); caps.setMatrixAt(i, d.matrix); caps.setColorAt(i, new THREE.Color(cols[i % cols.length])); });
  [poles, caps].forEach((m) => { m.castShadow = true; own(m); worldGroup.add(m); });
  // sailboats out in the bay (bobbing)
  const hullG = new THREE.BoxGeometry(1.6, 0.35, 0.55), sailG = new THREE.ConeGeometry(0.55, 1.8, 3);
  disposables.push(hullG, sailG);
  [[-30, 4, 0.6], [28, -9, -0.9], [-6, -36, 0.2], [34, 14, 1.4]].forEach(([x, z, r], i) => {
    const b = new THREE.Group(); const h = new THREE.Mesh(hullG, std('#ffffff')); h.position.y = 0.17; b.add(h);
    const sl = new THREE.Mesh(sailG, std(i % 2 ? '#ff7a59' : '#fff4e6', { roughness: 0.9 })); sl.position.set(0.1, 1.2, 0); sl.scale.set(1, 1, 0.08); b.add(sl);
    b.position.set(x, -1.0, z); b.rotation.y = r; worldGroup.add(b);
    if (cfg.updaters) updaters.add((t) => { b.position.y = -1.0 + Math.sin(t * 1.1 + i) * 0.1; b.rotation.z = Math.sin(t * 0.8 + i) * 0.04; });
  });
}
/** w6 אזור התעשייה: a concrete industrial park in the morning haze — a ring road, chimneys whose steam thickens with the share of your
 *  lines that are running, a water tower, fences and pallets. One updater also runs the city's conveyors (standins3d.js stepBelt): it
 *  only ticks while the scene animates and never under reduced motion (the render loop skips updaters then). */
let steamHook = null;
function decorStacks(T) {
  island(32, std('#c2b59b', { roughness: 1 }), '#8a7a5e');   // the dusty Negev ground around the concrete board
  const road = own(new THREE.Mesh(new THREE.RingGeometry(12.0, 15.2, 72), std('#4b4f56', { roughness: 0.85 })));
  road.rotation.x = -Math.PI / 2; road.position.y = -0.7; road.receiveShadow = true; worldGroup.add(road);
  const d = new THREE.Object3D();
  const dashes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.02, 0.8), std('#fbbf24', { roughness: 0.6 }), 48);
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; d.position.set(Math.sin(a) * 13.6, -0.68, Math.cos(a) * 13.6); d.rotation.set(0, a, 0); d.scale.setScalar(1); d.updateMatrix(); dashes.setMatrixAt(i, d.matrix); }
  own(dashes); worldGroup.add(dashes);
  // background halls (plain blocks, instanced) and chimneys, mostly behind the board
  const halls = scatter(dn(14), 18, 29, { backOnly: true, seed: 17 });
  const hall = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std('#ffffff', { roughness: 0.9 }), halls.length);
  const tones = ['#9ca3af', '#a8a29e', '#8b95a1', '#b5aea3', '#7c8591'];
  halls.forEach((p, i) => { const w = 2.4 + p.k * 2.4, h = 1.2 + p.k * 1.6; d.position.set(p.x, -0.72 + h / 2, p.z); d.rotation.set(0, Math.atan2(p.x, p.z), 0); d.scale.set(w, h, 1.6 + p.k); d.updateMatrix(); hall.setMatrixAt(i, d.matrix); hall.setColorAt(i, new THREE.Color(tones[i % tones.length])); });
  hall.castShadow = true; hall.receiveShadow = true; own(hall); worldGroup.add(hall);
  const sp = scatter(dn(7), 19, 27, { backOnly: true, seed: 29 });
  const stackG = new THREE.CylinderGeometry(0.42, 0.62, 1, 14), bandG = new THREE.CylinderGeometry(0.46, 0.46, 0.5, 14);
  const stacks = new THREE.InstancedMesh(stackG, std('#9ca3af', { roughness: 0.8 }), sp.length), bands = new THREE.InstancedMesh(bandG, std('#f97316', { roughness: 0.7 }), sp.length * 2);
  const tops = [];
  sp.forEach((p, i) => {
    const h = 6 + p.k * 5; d.position.set(p.x, -0.72 + h / 2, p.z); d.rotation.set(0, 0, 0); d.scale.set(1, h, 1); d.updateMatrix(); stacks.setMatrixAt(i, d.matrix);
    for (let k = 0; k < 2; k++) { d.position.set(p.x, -0.72 + h * (0.72 + k * 0.16), p.z); d.scale.set(1, 1, 1); d.updateMatrix(); bands.setMatrixAt(i * 2 + k, d.matrix); }
    tops.push(new THREE.Vector3(p.x, -0.72 + h + 0.2, p.z));
  });
  [stacks, bands].forEach((m) => { m.castShadow = true; own(m); worldGroup.add(m); });
  // a water tower and a few pallet stacks by the road (front side kept clear by scatter)
  const wt = new THREE.Group(); const legG = new THREE.CylinderGeometry(0.08, 0.08, 4, 6); disposables.push(legG);
  for (const [lx, lz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) { const l = new THREE.Mesh(legG, std('#6b7280')); l.position.set(lx, 2, lz); wt.add(l); }
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 1.6, 18), std('#e5e7eb')); tank.position.y = 4.6; wt.add(tank);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.6, 18), std('#f97316')); cap.position.y = 5.7; wt.add(cap);
  wt.position.set(-22, -0.72, -10); wt.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.userData.ownMat = true; if (o.geometry !== legG) o.userData.ownGeo = true; } }); worldGroup.add(wt);
  const pal = scatter(dn(12), 15.8, 18.5, { seed: 41, frontMin: 17.5 });
  const palM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.5, 0.9), std('#ffffff', { roughness: 0.95 }), pal.length);
  const pcol = ['#b45309', '#a16207', '#78716c', '#92400e'];
  pal.forEach((p, i) => { const h = 0.5 + Math.floor(p.k * 3) * 0.5; d.position.set(p.x, -0.72 + h / 2, p.z); d.rotation.set(0, p.a, 0); d.scale.set(1, h / 0.5, 1); d.updateMatrix(); palM.setMatrixAt(i, d.matrix); palM.setColorAt(i, new THREE.Color(pcol[i % pcol.length])); });
  palM.castShadow = true; own(palM); worldGroup.add(palM);
  // steam: soft sprites rising from every chimney; how many are visible follows the running share of the player's lines
  const steamMat = new THREE.SpriteMaterial({ map: soft(), color: '#f5f5f4', transparent: true, depthWrite: false, opacity: 0.55 }); disposables.push(steamMat);
  const puffs = [];
  tops.forEach((tp, i) => { for (let k = 0; k < 5; k++) { const s = new THREE.Sprite(steamMat); s.position.copy(tp); s.userData.k = k; s.userData.i = i; s.scale.setScalar(1.2 + k * 0.5); worldGroup.add(s); puffs.push(s); } });
  const runShare = () => { let n = 0, on = 0; for (const it of city.values()) { const st = it.obj.userData.plantState; if (!st) continue; n++; if (st.conveyor) on++; } return n ? on / n : 0.2; };
  const placeSteam = (t) => {
    const share = runShare(); const show = 1 + Math.round(share * 4);
    for (const s of puffs) { const k = s.userData.k; const ph = ((t * 0.18 + k / 5 + s.userData.i * 0.13) % 1); s.visible = k < show;
      s.position.set(tops[s.userData.i].x + ph * 1.6, tops[s.userData.i].y + ph * 3.2, tops[s.userData.i].z - ph * 0.6); s.scale.setScalar(1 + ph * 2.4); }
    steamMat.opacity = 0.25 + share * 0.4;
  };
  placeSteam(0);   // a static first frame (also the reduced-motion / low-tier look)
  steamHook = () => { placeSteam(simT); invalidate(); };   // a line that starts / stops redraws the steam even when nothing animates
  updaters.add((t, dt) => {
    placeSteam(t);
    for (const it of city.values()) stepBelt(it.obj, dt || 0);   // the conveyors of running lines (standins3d.js)
  });
}
/** w7 רשתות המסחר: a shopping street at dusk — warm paving, a boulevard ring with lamps, rows of lit shopfronts with striped awnings behind
 *  the board. One updater flickers the signs of branches over the management span (standins3d.js stepShop: only while the scene animates,
 *  never under reduced motion). linkHook draws the light lines from every regional manager's office to the (up to) 6 own branches it holds. */
let linkHook = null; const linkState = new Map();
function decorStorefronts(T) {
  island(31, std('#e8cfc8', { roughness: 1 }), '#8b5e57');
  const road = own(new THREE.Mesh(new THREE.RingGeometry(12.0, 15.0, 72), std('#3d3a4b', { roughness: 0.85 })));
  road.rotation.x = -Math.PI / 2; road.position.y = -0.7; road.receiveShadow = true; worldGroup.add(road);
  const d = new THREE.Object3D();
  const dashes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.02, 0.7), std('#f8fafc', { roughness: 0.6 }), 48);
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; d.position.set(Math.sin(a) * 13.5, -0.68, Math.cos(a) * 13.5); d.rotation.set(0, a, 0); d.scale.setScalar(1); d.updateMatrix(); dashes.setMatrixAt(i, d.matrix); }
  own(dashes); worldGroup.add(dashes);
  // shopfront rows behind the board: blocks facing the board, lit window bands and striped awnings (all instanced)
  const shops = scatter(dn(34), 17, 28, { backOnly: true, seed: 33 }).filter((p) => p.z < -3);   // behind the board only (the camera side stays open)
  const blk = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std('#ffffff', { roughness: 0.85 }), shops.length);
  const win = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), shops.length * 2);
  const awn = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.06, 0.6), std('#ffffff', { roughness: 0.7 }), shops.length);
  const walls = ['#f5e6d3', '#e7dccb', '#d6c7b3', '#f1d5d0', '#cbb8a6', '#efe3cf'], awns = ['#e63946', '#f8fafc', '#ffd166', '#e63946', '#2b2d42'], lit = ['#ffd27a', '#ffe3a3', '#ffc46b'];
  shops.forEach((p, i) => {
    const w = 2.2 + p.k * 1.8, h = 1.8 + p.k * 2.6, rot = Math.atan2(-p.x, -p.z);
    d.position.set(p.x, -0.72 + h / 2, p.z); d.rotation.set(0, rot, 0); d.scale.set(w, h, 1.6); d.updateMatrix(); blk.setMatrixAt(i, d.matrix); blk.setColorAt(i, new THREE.Color(walls[i % walls.length]));
    const fx = Math.sin(rot), fz = Math.cos(rot);   // local +z (the block's front face) looks at the board
    for (let k = 0; k < 2; k++) { d.position.set(p.x + fx * 0.81, -0.72 + (k ? h * 0.7 : 0.75), p.z + fz * 0.81); d.rotation.set(0, rot, 0); d.scale.set(w * 0.8, k ? 0.5 : 0.9, 1); d.updateMatrix(); win.setMatrixAt(i * 2 + k, d.matrix); win.setColorAt(i * 2 + k, new THREE.Color(lit[(i + k) % lit.length])); }
    d.position.set(p.x + fx * 1.0, -0.72 + 1.35, p.z + fz * 1.0); d.rotation.set(0.35, rot, 0, 'YXZ'); d.scale.set(w * 0.9, 1, 1); d.updateMatrix(); awn.setMatrixAt(i, d.matrix); awn.setColorAt(i, new THREE.Color(awns[i % awns.length]));
  });
  blk.castShadow = true; blk.receiveShadow = true; [blk, win, awn].forEach((m) => { own(m); worldGroup.add(m); });
  // street lamps on the outer side of the boulevard (warm globes that read at dusk)
  const lamps = scatter(dn(18), 15.6, 16.4, { seed: 12 });
  const poleG = new THREE.CylinderGeometry(0.05, 0.07, 2.4, 6), globeG = new THREE.SphereGeometry(0.22, 10, 8);
  const poles = new THREE.InstancedMesh(poleG, std('#2b2d42', { roughness: 0.6 }), lamps.length), globes = new THREE.InstancedMesh(globeG, new THREE.MeshBasicMaterial({ color: '#ffd166' }), lamps.length);
  lamps.forEach((p, i) => { d.position.set(p.x, -0.72 + 1.2, p.z); d.rotation.set(0, 0, 0); d.scale.setScalar(1); d.updateMatrix(); poles.setMatrixAt(i, d.matrix); d.position.y = -0.72 + 2.5; d.updateMatrix(); globes.setMatrixAt(i, d.matrix); });
  poles.castShadow = true; [poles, globes].forEach((m) => { own(m); worldGroup.add(m); });
  // the manager link lines (thin glowing beams, instanced; rebuilt from the city in linkHook)
  const MAXL = 48; const beam = own(new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.85, depthWrite: false }), MAXL));
  beam.count = 0; beam.frustumCulled = false; beam.name = 'chain:links'; worldGroup.add(beam);
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  linkHook = () => {
    const mgrs = [...city.entries()].filter(([k]) => /^chain:mgr:/.test(k)).sort((x, y) => x[0].localeCompare(y[0], 'en', { numeric: true }));
    const shopsOwn = [...city.entries()].filter(([, it]) => it.level && it.level.kind === 'branch' && it.level.own).sort((x, y) => x[0].localeCompare(y[0], 'en', { numeric: true }));
    linkState.clear(); let n = 0;
    mgrs.forEach(([mk, mit], i) => {
      const list = shopsOwn.slice(i * 6, i * 6 + 6); linkState.set(mk, list.map(([k]) => k));
      const ms = mit.obj.scale.x; a.set(mit.obj.position.x, CITY_Y + (mit.h0 || 1.6) * ms, mit.obj.position.z);
      for (const [, bit] of list) {
        if (n >= MAXL) break;
        const bs = bit.obj.scale.x; b.set(bit.obj.position.x, CITY_Y + (bit.h0 || 1) * bs * 0.9, bit.obj.position.z);
        const len = a.distanceTo(b); if (len < 0.05) continue;
        d.position.copy(a).add(b).multiplyScalar(0.5); d.scale.set(0.05, 0.05, len); d.lookAt(b); d.updateMatrix(); beam.setMatrixAt(n++, d.matrix);
      }
    });
    beam.count = n; beam.instanceMatrix.needsUpdate = true; beam.visible = n > 0;
  };
  updaters.add((t) => { for (const it of city.values()) stepShop(it.obj, t); });   // over-span signs flicker (standins3d.js)
}
/** w8 מטרופולין הנדל"ן: a city that grows upwards — a dusty site ground, a ring road, towers in the background (some still frames), w3's
 *  tower cranes (crane.glb; a procedural crane if it is not there), containers and rebar. One updater turns the jibs of the player's working
 *  sites (standins3d.js stepCrane) and of the background cranes: only while the scene animates, never under reduced motion. */
function decorCranes(T) {
  island(31, std('#d6cfb8', { roughness: 1 }), '#8a7a5e');
  const road = own(new THREE.Mesh(new THREE.RingGeometry(12.0, 15.0, 72), std('#4b5563', { roughness: 0.85 })));
  road.rotation.x = -Math.PI / 2; road.position.y = -0.7; road.receiveShadow = true; worldGroup.add(road);
  const d = new THREE.Object3D();
  const dashes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.02, 0.8), std('#eab308', { roughness: 0.6 }), 48);
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; d.position.set(Math.sin(a) * 13.5, -0.68, Math.cos(a) * 13.5); d.rotation.set(0, a, 0); d.scale.setScalar(1); d.updateMatrix(); dashes.setMatrixAt(i, d.matrix); }
  own(dashes); worldGroup.add(dashes);
  // the skyline behind the board: finished towers (glass / concrete) and a few concrete frames still going up
  const tw = scatter(dn(20), 18, 29, { backOnly: true, seed: 51 });
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std('#ffffff', { roughness: 0.5, metalness: 0.1 }), tw.length);
  const tones = ['#cbd5e1', '#e2e8f0', '#94a3b8', '#bfdbfe', '#d6d3d1', '#a5b4fc'];
  tw.forEach((p, i) => { const h = 4 + p.k * 9, w = 1.6 + p.k * 1.2; d.position.set(p.x, -0.72 + h / 2, p.z); d.rotation.set(0, Math.atan2(p.x, p.z), 0); d.scale.set(w, h, w); d.updateMatrix(); body.setMatrixAt(i, d.matrix); body.setColorAt(i, new THREE.Color(tones[i % tones.length])); });
  body.castShadow = true; body.receiveShadow = true; own(body); worldGroup.add(body);
  const fr = scatter(dn(5), 17.5, 22, { backOnly: true, seed: 77 });
  const slabG = new THREE.BoxGeometry(2.2, 0.12, 2.2); const slabs = new THREE.InstancedMesh(slabG, std('#a8a29e', { roughness: 0.9 }), fr.length * 8);
  let si = 0; fr.forEach((p) => { const n = 4 + Math.floor(p.k * 4); for (let k = 0; k < n; k++) { d.position.set(p.x, -0.72 + 0.6 + k * 0.62, p.z); d.rotation.set(0, 0, 0); d.scale.setScalar(1); d.updateMatrix(); slabs.setMatrixAt(si++, d.matrix); } });
  slabs.count = si; slabs.castShadow = true; own(slabs); worldGroup.add(slabs);
  // tower cranes: w3's crane.glb when it loaded, else procedural (both turn slowly)
  const spots = [[-14, -19], [2, -21], [16, -17]];
  const jibs = [];
  spots.forEach(([x, z], i) => {
    const real = ready.get(modelUrl('w3', 'crane'));
    const c = real ? inst('w3/crane') : buildCrane(7 + i);
    c.position.set(x, -0.72, z); if (real) c.scale.setScalar(2.4 + i * 0.2); c.rotation.y = (i - 1) * 0.6; worldGroup.add(c);
    if (!real) { c.userData.ownTree = true; c.traverse((o) => { if (o.isMesh) { o.userData.ownGeo = true; o.userData.ownMat = true; } }); if (c.userData.jib) jibs.push([c.userData.jib, 0.08 + i * 0.03]); }
    else jibs.push([c, 0.03 + i * 0.01]);
  });
  // containers and rebar bundles by the road
  const ct = scatter(dn(12), 15.8, 18.5, { seed: 43, frontMin: 17.5 });
  const cont = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 0.6, 0.6), std('#ffffff', { roughness: 0.8 }), ct.length);
  const ccol = ['#eab308', '#2563eb', '#ef4444', '#16a34a', '#f97316'];
  ct.forEach((p, i) => { d.position.set(p.x, -0.72 + 0.3, p.z); d.rotation.set(0, p.a, 0); d.scale.setScalar(1); d.updateMatrix(); cont.setMatrixAt(i, d.matrix); cont.setColorAt(i, new THREE.Color(ccol[i % ccol.length])); });
  cont.castShadow = true; own(cont); worldGroup.add(cont);
  updaters.add((t, dt) => {
    for (const it of city.values()) stepCrane(it.obj, dt || 0);   // the player's working sites (standins3d.js)
    for (const [j, v] of jibs) j.rotation.y += (dt || 0) * v;
  });
}
/** w9 מדבר האנרגיה: desert noon — ochre dunes, solar arrays in the background (deep-blue rows), w4's turbines on the ridge (turbine.glb; a
 *  procedural one if it is not there), a high-voltage line around the board whose current pulses run ∝ the player's plants' output (the mean of
 *  their energyState.output: no plant / no output → no pulse). Updaters only while the scene animates, never under reduced motion. */
function decorSolar(T) {
  island(31, std('#e3c27a', { roughness: 1 }), '#a16207');
  const d = new THREE.Object3D();
  // dunes
  const du = scatter(dn(16), 17, 29, { seed: 91, frontMin: 19 });
  const dune = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), std('#d9b46a', { roughness: 1, flatShading: true }), du.length);
  du.forEach((p, i) => { d.position.set(p.x, -0.75, p.z); d.rotation.set(0, p.a, 0); d.scale.set(2.4 + p.k * 3, 0.5 + p.k * 0.9, 1.6 + p.k * 2); d.updateMatrix(); dune.setMatrixAt(i, d.matrix); });
  dune.receiveShadow = true; own(dune); worldGroup.add(dune);
  // solar arrays behind the board: rows of deep-blue panels on short legs
  const ar = scatter(dn(10), 17, 26, { backOnly: true, seed: 57 }).filter((p) => p.z < -4);
  const rowsPer = 5; const pan = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 0.06, 0.55), std('#1e3a8a', { roughness: 0.25, metalness: 0.45 }), ar.length * rowsPer);
  let pi = 0; ar.forEach((p) => { for (let r = 0; r < rowsPer; r++) { d.position.set(p.x + Math.cos(p.a) * 0.2, -0.45, p.z + (r - 2) * 0.85); d.rotation.set(-0.45, 0, 0); d.scale.setScalar(1); d.updateMatrix(); pan.setMatrixAt(pi++, d.matrix); } });
  pan.count = pi; pan.castShadow = true; own(pan); worldGroup.add(pan);
  // turbines on the ridge (w4's turbine.glb when it loaded)
  const tb = scatter(dn(7), 22, 30, { backOnly: true, seed: 17 });
  const blades = [];
  tb.forEach((p, i) => {
    const real = ready.get(modelUrl('w4', 'turbine'));
    if (real) { const m = inst('w4/turbine'); const sc = 2.4 + p.k * 1.2; m.position.set(p.x, -0.72, p.z); m.scale.setScalar(sc); m.rotation.y = Math.atan2(p.x, p.z) + Math.PI; worldGroup.add(m); return; }
    const g = new THREE.Group(); g.position.set(p.x, -0.72, p.z); g.rotation.y = Math.atan2(p.x, p.z); g.userData.ownTree = true;
    const h = 7 + p.k * 3; const tw = own(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, h, 8), std('#f1f5f9'))); tw.position.y = h / 2; g.add(tw);
    const hub = new THREE.Group(); hub.position.set(0, h, 0.3); g.add(hub);
    for (let k = 0; k < 3; k++) { const b = own(new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.0, 0.06), std('#f8fafc'))); b.position.set(Math.sin(k * 2.094) * 1.5, Math.cos(k * 2.094) * 1.5, 0); b.rotation.z = -k * 2.094; hub.add(b); }
    worldGroup.add(g); blades.push([hub, 0.5 + i * 0.07]);
  });
  // the high-voltage line around the board: pylons, one wire ring, current pulses along it
  const R = 15.2, NP = 12; const pyl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 3.2, 0.16), std('#64748b', { roughness: 0.6 }), NP); const arm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.1, 0.1), std('#64748b'), NP);
  for (let i = 0; i < NP; i++) { const a = (i / NP) * Math.PI * 2; d.position.set(Math.sin(a) * R, -0.72 + 1.6, Math.cos(a) * R); d.rotation.set(0, a, 0); d.scale.setScalar(1); d.updateMatrix(); pyl.setMatrixAt(i, d.matrix); d.position.y = -0.72 + 3.0; d.updateMatrix(); arm.setMatrixAt(i, d.matrix); }
  pyl.castShadow = true; [pyl, arm].forEach((m) => { own(m); worldGroup.add(m); });
  const wire = own(new THREE.Mesh(new THREE.TorusGeometry(R, 0.03, 4, 96), new THREE.MeshBasicMaterial({ color: '#1f2937' }))); wire.rotation.x = Math.PI / 2; wire.position.y = -0.72 + 3.0; worldGroup.add(wire);
  const NPU = 18; const pulses = own(new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ color: '#67e8f9' }), NPU)); pulses.count = 0; pulses.frustumCulled = false; pulses.name = 'energy:pulses'; pulses.userData.noSpread = true; worldGroup.add(pulses);
  let ph = 0;
  const flow = () => { let s = 0, n = 0; for (const it of city.values()) { const e = it.obj.userData.energyState; if (e && e.op) { s += e.output || 0; n++; } } return n ? { v: s / n, n } : { v: 0, n: 0 }; };
  updaters.add((t, dt) => {
    for (const [h, v] of blades) h.rotation.z -= (dt || 0) * v;
    for (const it of city.values()) stepEnergy(it.obj, dt || 0);   // the player's plants: pulses along their wires, blades ∝ output
    const f = flow(); pulses.count = f.v > 0 ? Math.min(NPU, 6 + f.n * 2) : 0; energyFlow = f;
    if (!pulses.count) return;
    ph = (ph + (dt || 0) * 0.05 * Math.min(1.5, f.v)) % 1;
    for (let i = 0; i < pulses.count; i++) { const a = (ph + i / pulses.count) * Math.PI * 2; d.position.set(Math.sin(a) * R * K, -0.72 + 3.0, Math.cos(a) * R * K); d.rotation.set(0, 0, 0); d.scale.setScalar(1); d.updateMatrix(); pulses.setMatrixAt(i, d.matrix); }
    pulses.instanceMatrix.needsUpdate = true;
  });
}
let energyFlow = { v: 0, n: 0 };
/** w10 מרכז הפיננסים: glass towers at blue hour — a navy plaza, towers with lit window bands behind the board, and a gold ticker ribbon around
 *  the tallest one that runs (updater) and turns red on a margin call (syncTicker from the holdings' levels — also under reduced motion, still). */
let tickerDecor = null;
function decorTowers(T) {
  island(31, std('#1e293b', { roughness: 0.9 }), '#0f172a');
  const ring = own(new THREE.Mesh(new THREE.RingGeometry(12.2, 14.6, 72), std('#334155', { roughness: 0.6, metalness: 0.2 }))); ring.rotation.x = -Math.PI / 2; ring.position.y = -0.7; ring.receiveShadow = true; worldGroup.add(ring);
  const d = new THREE.Object3D();
  const tw = scatter(dn(22), 17, 29, { backOnly: true, seed: 63 });
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std('#ffffff', { roughness: 0.15, metalness: 0.5 }), tw.length);
  const win = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), tw.length * 3);
  const tones = ['#1d4ed8', '#334155', '#475569', '#1e40af', '#64748b', '#0f172a'], lit = ['#fde68a', '#93c5fd', '#fef3c7'];
  let tallest = null;
  tw.forEach((p, i) => { const h = 6 + p.k * 12, w = 1.6 + p.k * 1.4, rot = Math.atan2(-p.x, -p.z);
    d.position.set(p.x, -0.72 + h / 2, p.z); d.rotation.set(0, rot, 0); d.scale.set(w, h, w); d.updateMatrix(); body.setMatrixAt(i, d.matrix); body.setColorAt(i, new THREE.Color(tones[i % tones.length]));
    const fx = Math.sin(rot), fz = Math.cos(rot);
    for (let k = 0; k < 3; k++) { d.position.set(p.x + fx * (w / 2 + 0.01), -0.72 + h * (0.3 + k * 0.22), p.z + fz * (w / 2 + 0.01)); d.rotation.set(0, rot, 0); d.scale.set(w * 0.8, 0.3, 1); d.updateMatrix(); win.setMatrixAt(i * 3 + k, d.matrix); win.setColorAt(i * 3 + k, new THREE.Color(lit[(i + k) % lit.length])); }
    if (!tallest || h > tallest.h) tallest = { ...p, h, w }; });
  body.castShadow = true; body.receiveShadow = true; [body, win].forEach((m) => { own(m); worldGroup.add(m); });
  // the ticker ribbon: a band of small gold "characters" around the tallest tower, near its top
  if (tallest) {
    const N = 60; const tk = own(new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.32, 0.05), new THREE.MeshBasicMaterial({ color: '#d4af37' }), N)); tk.name = 'ticker:ribbon'; tk.frustumCulled = false; tk.userData.noSpread = true; worldGroup.add(tk);
    const band = own(new THREE.Mesh(new THREE.BoxGeometry(tallest.w + 0.16, 0.6, tallest.w + 0.16), std('#0b1220', { roughness: 0.4 }))); band.position.set(tallest.x, -0.72 + tallest.h * 0.86, tallest.z); worldGroup.add(band);
    tickerDecor = { tk, N, x: tallest.x, z: tallest.z, y: -0.72 + tallest.h * 0.86, r: tallest.w / 2 + 0.11, ph: 0, call: false };
    placeRibbon(); syncTicker();
  }
  updaters.add((t, dt) => {
    for (const it of city.values()) stepTicker(it.obj, dt || 0, t || 0);   // the player's glass tower: its own band
    if (!tickerDecor) return; tickerDecor.ph = (tickerDecor.ph + (dt || 0) * 0.03) % 1; placeRibbon();
    if (tickerDecor.call) tickerDecor.tk.material.color.set(Math.floor((t || 0) * 3) % 2 ? '#7f1d1d' : '#dc2626');
  });
}
function placeRibbon() {
  const D0 = tickerDecor; if (!D0) return; const o = new THREE.Object3D(); const r = D0.r;
  for (let i = 0; i < D0.N; i++) { const f = ((i / D0.N) + D0.ph) % 1; const side = Math.floor(f * 4); const tt = (f * 4) % 1; const a = -r + 2 * r * tt; const on = (i % 5) !== 4;   // gaps between the "tickers"
    const [x, z, ry] = side === 0 ? [a, r, 0] : side === 1 ? [r, -a, Math.PI / 2] : side === 2 ? [-a, -r, Math.PI] : [-r, a, -Math.PI / 2];
    o.position.set(D0.x * K + x, D0.y, D0.z * K + z); o.rotation.set(0, ry, 0); o.scale.setScalar(on ? 1 : 0.001); o.updateMatrix(); D0.tk.setMatrixAt(i, o.matrix); }
  D0.tk.instanceMatrix.needsUpdate = true;
}
/** a margin call on any daily block → the ribbon is red (still under reduced motion; it blinks only while the scene animates) */
function syncTicker() {
  if (!tickerDecor) return; let call = false; for (const it of city.values()) if (it.level && it.level.kind === 'hold' && it.level.call) call = true;
  tickerDecor.call = call; tickerDecor.tk.material.color.set(call ? '#dc2626' : '#d4af37'); invalidate();
}
/** w13 אצטדיון הכוכבים: a night match — a dark turf island, a running track ring around the board, low stands with a red / white crowd in the
 *  back, and four floodlight masts with lit lamp heads at the corners (light cones as soft additive planes). Nothing moves: the lights are on
 *  — the same with or without reduced motion (no updater). */
function decorFloodlights(T) {
  island(31, std('#14532d', { roughness: 1 }), '#0b1020');
  const track = own(new THREE.Mesh(new THREE.RingGeometry(12.2, 14.2, 72), std('#9a3412', { roughness: 0.95 }))); track.rotation.x = -Math.PI / 2; track.position.y = -0.7; track.receiveShadow = true; worldGroup.add(track);
  const d = new THREE.Object3D();
  // stands in the back: sloped blocks + crowd dots (red / white / grey)
  const st = scatter(dn(10), 18, 26, { backOnly: true, seed: 131 });
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std('#334155', { roughness: 0.85 }), st.length);
  const crowd = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.18, 0.18), std('#ffffff', { roughness: 0.8 }), st.length * 4);
  const tones = ['#dc2626', '#f8fafc', '#94a3b8', '#dc2626'];
  st.forEach((p, i) => { const w = 4 + p.k * 4, h = 1.6 + p.k * 1.6, rot = Math.atan2(-p.x, -p.z);
    d.position.set(p.x, -0.72 + h / 2, p.z); d.rotation.set(-0.28, rot, 0); d.scale.set(w, h, 1.6); d.updateMatrix(); body.setMatrixAt(i, d.matrix);
    const fx = Math.sin(rot), fz = Math.cos(rot);
    for (let k = 0; k < 4; k++) { d.position.set(p.x + fx * (0.6 - k * 0.32), -0.72 + 0.4 + k * (h / 4.2), p.z + fz * (0.6 - k * 0.32)); d.rotation.set(0, rot, 0); d.scale.set(w * 0.9, 1, 1); d.updateMatrix(); crowd.setMatrixAt(i * 4 + k, d.matrix); crowd.setColorAt(i * 4 + k, new THREE.Color(tones[(i + k) % tones.length])); } });
  body.castShadow = true; body.receiveShadow = true; [body, crowd].forEach((m) => { own(m); worldGroup.add(m); });
  // four floodlight masts at the corners, lamp heads facing the board, a soft light cone under each
  const R = 21.5; const masts = []; const lampMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' }); const coneMat = new THREE.MeshBasicMaterial({ color: '#fef9c3', transparent: true, opacity: 0.08, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  disposables.push(lampMat, coneMat);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const g = new THREE.Group(); g.userData.ownTree = true; g.name = 'decor:floodlight'; const x = sx * R * 0.72, z = sz * R * 0.72; g.position.set(x, -0.72, z); g.rotation.y = Math.atan2(-x, -z);
    const h = 12; const pole = own(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, h, 8), std('#94a3b8', { metalness: 0.4, roughness: 0.5 }))); pole.position.y = h / 2; g.add(pole);
    const head = own(new THREE.Mesh(new THREE.BoxGeometry(3, 1.6, 0.3), std('#e2e8f0', { metalness: 0.3 }))); head.position.set(0, h + 0.6, 0.1); head.rotation.x = 0.35; g.add(head);
    const lamps = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.3), lampMat); lamps.position.set(0, h + 0.6, 0.27); lamps.rotation.x = 0.35; g.add(lamps);
    const cone = own(new THREE.Mesh(new THREE.ConeGeometry(5.5, h, 24, 1, true), coneMat)); cone.userData.ownMat = false; cone.position.set(0, h / 2, 5.2); cone.rotation.x = -0.42; g.add(cone);
    worldGroup.add(g); masts.push(g);
  }
  floodState = { masts: masts.length, lit: true };
}
let floodState = null;
/** w11 התאגיד הבינלאומי: a world map at night — a dark-teal island with a graticule, a wire globe rising behind the board, five country
 *  districts in the back (a few blocks each, banded in the country's FICTIONAL colour, a lit beacon where you run a subsidiary yourself) and
 *  the supply arcs: one per subsidiary, from its supplier's district to its own; a disrupted arc is red and its downstream district dims.
 *  Nothing moves (no updater): the arcs are rebuilt from the city's levels (syncArcs), the same with and without reduced motion. */
function decorGlobe(T) {
  island(31, std('#0f3d3a', { roughness: 1 }), '#020617');
  const grat = own(new THREE.Mesh(new THREE.RingGeometry(12.4, 14.4, 72, 1), std('#134e4a', { roughness: 0.8, metalness: 0.1 }))); grat.rotation.x = -Math.PI / 2; grat.position.y = -0.7; grat.receiveShadow = true; worldGroup.add(grat);
  const lineMat = new THREE.LineBasicMaterial({ color: '#2dd4bf', transparent: true, opacity: 0.35 }); disposables.push(lineMat);
  for (const r of [16, 20, 24]) { const pts = []; for (let i = 0; i <= 96; i++) { const a = (i / 96) * Math.PI * 2; pts.push(new THREE.Vector3(Math.sin(a) * r, -0.69, Math.cos(a) * r)); } const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat); l.userData.ownGeo = true; l.userData.noSpread = true; worldGroup.add(l); }
  // the wire globe behind the board
  const gl = own(new THREE.Mesh(new THREE.SphereGeometry(8, 24, 16), new THREE.MeshBasicMaterial({ color: '#5eead4', wireframe: true, transparent: true, opacity: 0.22 }))); gl.position.set(0, 5, -30); gl.name = 'decor:globe'; worldGroup.add(gl);
  const core = own(new THREE.Mesh(new THREE.SphereGeometry(7.8, 32, 20), std('#0b2f2c', { roughness: 0.9, emissive: '#042f2e', emissiveIntensity: 0.4 }))); core.position.copy(gl.position); worldGroup.add(core);
  // five districts in the back half (the camera side +z stays clear)
  const districts = {}; const blockGeo = new THREE.BoxGeometry(1, 1, 1);
  COUNTRY_IDS.forEach((c, i) => {
    const a = Math.PI * (0.62 + i * 0.19); const r = 19.5; const g = new THREE.Group(); g.position.set(Math.sin(a) * r, -0.72, Math.cos(a) * r); g.rotation.y = Math.atan2(-g.position.x, -g.position.z); g.name = 'decor:district:' + c;
    const [c1, c2] = COUNTRY_BAND[c]; const bandMat = new THREE.MeshStandardMaterial({ color: c1, emissive: c1, emissiveIntensity: 0.25, roughness: 0.6 }); disposables.push(bandMat);
    const base = own(new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.3, 24), std('#0b2f2c', { roughness: 1 }))); base.position.y = 0.15; g.add(base);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.12, 6, 40), bandMat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.32; ring.userData.ownGeo = true; g.add(ring);
    for (let k = 0; k < 4; k++) { const h = 1.6 + ((i * 7 + k * 3) % 5) * 0.7; const m = new THREE.Mesh(blockGeo, std(k % 2 ? '#1e293b' : '#334155', { roughness: 0.5, metalness: 0.2 })); m.userData.ownMat = true; m.scale.set(1.1, h, 1.1); m.position.set(-1.6 + k * 1.05, 0.3 + h / 2, (k % 2) * 0.8 - 0.4); m.castShadow = true; g.add(m);
      const b = new THREE.Mesh(blockGeo, k % 2 ? bandMat : new THREE.MeshBasicMaterial({ color: c2 })); if (!(k % 2)) b.userData.ownMat = true; b.scale.set(1.14, 0.22, 1.14); b.position.set(m.position.x, 0.3 + h * 0.8, m.position.z); g.add(b); }
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), new THREE.MeshBasicMaterial({ color: '#334155' })); beacon.userData.ownGeo = true; beacon.userData.ownMat = true; beacon.position.set(0, 5.6, 0); g.add(beacon);
    worldGroup.add(g); districts[c] = { g, bandMat, beacon };
  });
  const arcs = new THREE.Group(); arcs.name = 'decor:arcs'; arcs.userData.noSpread = true; worldGroup.add(arcs);
  globeDecor = { districts, arcs, n: 0, red: 0, self: [], dim: [] };
  syncArcs();
}
let globeDecor = null;
const ARC_OK = new THREE.Color('#5eead4'), ARC_BAD = new THREE.Color('#dc2626');
/** w11: rebuild the supply arcs from the city's 'sub' levels (supplier district → own district), red when disrupted; light a district's
 *  beacon where a sub is self-run; dim a district whose subs wait on a disrupted supplier. */
function syncArcs() {
  const D = globeDecor; if (!D) return;
  for (const o of [...D.arcs.children]) { D.arcs.remove(o); o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); }
  const subs = [...city.values()].map((it) => it.level).filter((L) => L && L.kind === 'sub');
  const self = new Set(subs.filter((L) => L.self).map((L) => L.country)); const dim = new Set(subs.filter((L) => L.disrupted).map((L) => L.country));
  let red = 0; const seen = new Map();
  for (const L of subs) { if (!L.sup || L.sup === L.country || !D.districts[L.sup] || !D.districts[L.country]) continue;
    const k = L.sup + '>' + L.country; const n = (seen.get(k) || 0) + 1; seen.set(k, n);
    const A = D.districts[L.sup].g.position, B = D.districts[L.country].g.position; const mid = new THREE.Vector3((A.x + B.x) / 2, 7 + 1.6 * n, (A.z + B.z) / 2);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(A.x, 4.8, A.z), mid, new THREE.Vector3(B.x, 4.8, B.z));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, L.disrupted ? 0.16 : 0.11, 6, false), new THREE.MeshBasicMaterial({ color: L.disrupted ? ARC_BAD : ARC_OK, transparent: true, opacity: L.disrupted ? 0.95 : 0.7 }));
    tube.name = 'decor:arc' + (L.disrupted ? ':red' : ''); D.arcs.add(tube); if (L.disrupted) red++; }
  for (const [c, d] of Object.entries(D.districts)) { d.beacon.material.color.set(self.has(c) ? '#f59e0b' : '#334155'); d.bandMat.emissiveIntensity = dim.has(c) ? 0.02 : self.has(c) ? 0.6 : 0.25; d.bandMat.color.set(dim.has(c) ? '#334155' : COUNTRY_BAND[c][0]); }
  D.n = D.arcs.children.length; D.red = red; D.self = [...self]; D.dim = [...dim];
  invalidate();
}
/** w15 מגדלי הענן: violet dusk over server rows — an indigo island, racks in the back with LED dots (violet / cyan / green), and a cloud of
 *  user dots over the board whose count follows the app's users (syncCloud). The cloud drifts slowly through an updater — so it is still
 *  under reduced motion and on the low tier (the render loop runs no updaters then). */
function decorServers(T) {
  island(31, std('#312e81', { roughness: 0.9 }), '#1e1b4b');
  const ring = own(new THREE.Mesh(new THREE.RingGeometry(12.2, 14.4, 72), std('#3730a3', { roughness: 0.5, metalness: 0.3 }))); ring.rotation.x = -Math.PI / 2; ring.position.y = -0.7; ring.receiveShadow = true; worldGroup.add(ring);
  const d = new THREE.Object3D();
  const racks = scatter(dn(26), 17, 28, { backOnly: true, seed: 151 });
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std('#111827', { roughness: 0.4, metalness: 0.5 }), racks.length);
  const leds = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), racks.length * 4);
  const tones = ['#a78bfa', '#22d3ee', '#4ade80', '#c4b5fd'];
  racks.forEach((p, i) => { const h = 3 + p.k * 5, w = 1.4 + p.k * 0.8, rot = Math.atan2(-p.x, -p.z);
    d.position.set(p.x, -0.72 + h / 2, p.z); d.rotation.set(0, rot, 0); d.scale.set(w, h, 1.2); d.updateMatrix(); body.setMatrixAt(i, d.matrix);
    const fx = Math.sin(rot), fz = Math.cos(rot);
    for (let k = 0; k < 4; k++) { d.position.set(p.x + fx * 0.62, -0.72 + h * (0.2 + k * 0.2), p.z + fz * 0.62); d.rotation.set(0, rot, 0); d.scale.set(w * 0.7, 0.12, 1); d.updateMatrix(); leds.setMatrixAt(i * 4 + k, d.matrix); leds.setColorAt(i * 4 + k, new THREE.Color(tones[(i + k) % tones.length])); } });
  body.castShadow = true; body.receiveShadow = true; [body, leds].forEach((m) => { own(m); worldGroup.add(m); });
  // the user cloud: a pool of dots in a flat dome over the board (seeded), drawRange = the shown count
  const N = 720; const pos = new Float32Array(N * 3); let s = 4242; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < N; i++) { const a = rnd() * Math.PI * 2, r = 3 + Math.sqrt(rnd()) * 13, h = 7 + rnd() * 3.5 - r * 0.12; pos[i * 3] = Math.sin(a) * r; pos[i * 3 + 1] = h; pos[i * 3 + 2] = Math.cos(a) * r; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#c4b5fd', size: 0.22, sizeAttenuation: true, transparent: true, opacity: 0.85, depthWrite: false })); pts.userData.ownGeo = true; pts.userData.ownMat = true; pts.userData.noSpread = true; pts.name = 'decor:users'; worldGroup.add(pts);
  cloudDecor = { pts, N, shown: 0, rot: 0 };
  syncCloud();
  updaters.add((t, dt) => { if (!cloudDecor) return; cloudDecor.rot = (cloudDecor.rot + (dt || 0) * 0.02) % (Math.PI * 2); cloudDecor.pts.rotation.y = cloudDecor.rot; });
}
let cloudDecor = null;
/** w15: the board's user cloud ∝ the app's users (3 × the tower's own dots), cyan past the network threshold, none once sold */
function syncCloud() {
  const C = cloudDecor; if (!C) return; const L = [...city.values()].map((it) => it.level).find((x) => x && x.kind === 'app');
  const n = !L || L.sold ? 0 : Math.min(C.N, cloudCount(L.users) * 3); C.pts.geometry.setDrawRange(0, n); C.pts.visible = n > 0; C.shown = n; C.pts.material.color.set(L && L.net ? '#67e8f9' : '#c4b5fd'); invalidate();
}
/** w12 האימפריה: marble and bronze — a pale marble island, a bronze ring, colonnades in the back, and the group's HQ TOWER behind the
 *  board's centre (a marble base, a green glass shaft, a bronze crown). From its top a guarantee CABLE runs to every division HQ guarantees
 *  (red while that division is in a deficit); a ring-fenced division has its own fence (standins1216.js). Nothing moves (no updater): the
 *  cables are rebuilt from the city's 'div' levels (syncCables), the same with and without reduced motion. */
function decorTower(T) {
  island(31, std('#e7efe9', { roughness: 0.6 }), '#a8a29e');
  const ring = own(new THREE.Mesh(new THREE.RingGeometry(12.3, 14.3, 72), std('#b45309', { roughness: 0.35, metalness: 0.6 }))); ring.rotation.x = -Math.PI / 2; ring.position.y = -0.7; ring.receiveShadow = true; worldGroup.add(ring);
  // colonnades: marble columns in the back half
  const cols = scatter(dn(30), 16, 28, { backOnly: true, seed: 121 }); const d = new THREE.Object3D();
  const shaft = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.32, 0.38, 1, 10), std('#f5f5f4', { roughness: 0.5 }), cols.length);
  const cap = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.3, 1), std('#b45309', { roughness: 0.35, metalness: 0.6 }), cols.length);
  cols.forEach((p, i) => { const h = 2.5 + p.k * 3.5; d.position.set(p.x, -0.72 + h / 2, p.z); d.rotation.set(0, 0, 0); d.scale.set(1, h, 1); d.updateMatrix(); shaft.setMatrixAt(i, d.matrix);
    d.position.set(p.x, -0.72 + h + 0.15, p.z); d.scale.set(1, 1, 1); d.updateMatrix(); cap.setMatrixAt(i, d.matrix); });
  shaft.castShadow = true; [shaft, cap].forEach((m) => { own(m); worldGroup.add(m); });
  // the HQ tower behind the board's centre
  const hq = new THREE.Group(); hq.name = 'decor:hq'; hq.position.set(0, -0.72, -16.5); hq.scale.setScalar(0.62);   // low enough to stand in the overview's frame
  const base = own(new THREE.Mesh(new THREE.BoxGeometry(6, 1.4, 6), std('#f5f5f4', { roughness: 0.5 }))); base.position.y = 0.7; hq.add(base);
  const body = own(new THREE.Mesh(new THREE.BoxGeometry(3.6, 12, 3.6), std('#166534', { roughness: 0.15, metalness: 0.45 }))); body.position.y = 7.4; hq.add(body);
  for (let k = 0; k < 5; k++) { const band = own(new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.18, 3.75), std('#e7e5e4', { roughness: 0.5 }))); band.position.y = 2.6 + k * 2.4; hq.add(band); }
  const crown = own(new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.3, 1.4, 4), std('#b45309', { roughness: 0.3, metalness: 0.75 }))); crown.rotation.y = Math.PI / 4; crown.position.y = 14.1; hq.add(crown);
  const tip = own(new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.2, 8), std('#d97706', { roughness: 0.3, metalness: 0.8 }))); tip.position.y = 15.9; hq.add(tip);
  base.castShadow = body.castShadow = true; worldGroup.add(hq);
  const cables = new THREE.Group(); cables.name = 'decor:cables'; cables.userData.noSpread = true; worldGroup.add(cables);
  hqDecor = { hq, cables, n: 0, red: 0, fenced: 0 };
  syncCables();
}
let hqDecor = null;
/** w12: rebuild the guarantee cables from the HQ tower's top to every guaranteed division (rest pose of its slot), red in a deficit */
function syncCables() {
  const D = hqDecor; if (!D) return;
  for (const o of [...D.cables.children]) { D.cables.remove(o); o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); }
  const top = new THREE.Vector3(); D.hq.updateMatrixWorld(true); top.set(0, 14.4, 1.8).applyMatrix4(D.hq.matrixWorld);
  let red = 0, fenced = 0;
  for (const it of city.values()) { const L = it.level; if (!L || L.kind !== 'div') continue; if (L.fence) { fenced++; continue; } if (!L.cable) continue;
    const [x, z] = slotXZ(it.slot, gridN); const s = sOf(it); const end = new THREE.Vector3(x + 0.62 * s, CITY_Y + 1.0 * s, z - 0.55 * s);
    const mid = new THREE.Vector3((top.x + end.x) / 2, Math.max(top.y, end.y) * 0.62 + 2, (top.z + end.z) / 2);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(top.clone(), mid, end), 28, L.distress ? 0.07 : 0.05, 6, false), new THREE.MeshBasicMaterial({ color: L.distress ? '#dc2626' : '#b45309' }));
    tube.name = 'decor:cable' + (L.distress ? ':red' : ''); tube.userData.key = it.obj.userData.key; D.cables.add(tube); if (L.distress) red++; }
  D.n = D.cables.children.length; D.red = red; D.fenced = fenced;
  invalidate();
}
/** w16 ארץ השדות: fields at golden hour — a wheat-olive island with furrowed field strips around the board (gold, green and soil rows),
 *  grain silos and a water tower in the back, a line of cypresses. Nothing moves (no updater), also under reduced motion. */
/* ---------- w14 / w17 / w18 / w19 / w20 decor (CATALOG-25 wave A3 / A4). Nothing moves (no updater), also under reduced motion and on the
 *  low tier (dn() thins the counts); w18's storm clouds follow the insurer's level (syncStorm), nothing else reads the city. */
let decor1420 = null;
/** a row of instanced columns along an arc behind the board (backOnly scatter) + their capitals */
function colonnade(n, r0, r1, seed, shaftCol, capCol, hMin = 2.5, hK = 3.5) {
  const pts = scatter(dn(n), r0, r1, { backOnly: true, seed }); const d = new THREE.Object3D();
  const shaft = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.34, 0.4, 1, 12), std(shaftCol, { roughness: 0.55 }), pts.length);
  const cap = new THREE.InstancedMesh(new THREE.BoxGeometry(1.05, 0.32, 1.05), std(capCol, { roughness: 0.4, metalness: 0.4 }), pts.length);
  pts.forEach((p, i) => { const h = hMin + p.k * hK; d.position.set(p.x, -0.72 + h / 2, p.z); d.rotation.set(0, 0, 0); d.scale.set(1, h, 1); d.updateMatrix(); shaft.setMatrixAt(i, d.matrix);
    d.position.set(p.x, -0.72 + h + 0.16, p.z); d.scale.set(1, 1, 1); d.updateMatrix(); cap.setMatrixAt(i, d.matrix); });
  shaft.castShadow = true; [shaft, cap].forEach((m) => { own(m); worldGroup.add(m); }); return pts.length;
}
const flatRing = (r0, r1, col, o = {}) => { const ring = own(new THREE.Mesh(new THREE.RingGeometry(r0, r1, 72), std(col, o))); ring.rotation.x = -Math.PI / 2; ring.position.y = -0.7; ring.receiveShadow = true; worldGroup.add(ring); return ring; };
/** w14 רובע הבנקים: stone and brass — a sandstone island, a brass ring, a colonnade behind, and the bank's façade behind the board's centre
 *  (steps, eight columns, a pediment) with a round brass vault door leaning beside it. Still. */
function decorColumns(T) {
  island(31, std('#d6cdbd', { roughness: 0.85 }), '#57534e'); flatRing(12.3, 14.3, '#b45309', { roughness: 0.35, metalness: 0.6 });
  const cols = colonnade(18, 17, 28, 141, '#f5f5f4', '#b45309');
  const hall = new THREE.Group(); hall.name = 'decor:bankHall'; hall.position.set(0, -0.72, -17); hall.scale.setScalar(0.7);
  for (let k = 0; k < 3; k++) { const st = own(new THREE.Mesh(new THREE.BoxGeometry(14 - k * 0.8, 0.45, 4.6 - k * 0.5), std('#e7e2d6', { roughness: 0.7 }))); st.position.y = 0.22 + k * 0.45; hall.add(st); }
  const body = own(new THREE.Mesh(new THREE.BoxGeometry(12, 6, 2.6), std('#e7e2d6', { roughness: 0.6 }))); body.position.set(0, 4.35, -0.9); body.castShadow = true; hall.add(body);
  const sh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.48, 6, 14), std('#f5f5f4', { roughness: 0.5 }), 8); const o = new THREE.Object3D();
  for (let i = 0; i < 8; i++) { o.position.set(-5.25 + i * 1.5, 4.35, 0.9); o.updateMatrix(); sh.setMatrixAt(i, o.matrix); } sh.castShadow = true; own(sh); hall.add(sh);
  const ent = own(new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.6, 3.4), std('#d6cdbd', { roughness: 0.6 }))); ent.position.set(0, 7.65, 0); hall.add(ent);
  const ped = own(new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 3.2, 3), std('#e7e2d6', { roughness: 0.6 }))); ped.rotation.set(Math.PI / 2, 0, Math.PI / 2); ped.scale.set(1, 1, 0.26); ped.position.set(0, 8.4, 0); hall.add(ped);
  worldGroup.add(hall);
  const vault = own(new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.5, 32), std('#b45309', { roughness: 0.3, metalness: 0.75 }))); vault.name = 'decor:vault'; vault.rotation.set(Math.PI / 2 - 0.25, 0, 0.4); vault.position.set(13, 1.7, -12); vault.castShadow = true; worldGroup.add(vault);
  const hub = own(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.7, 16), std('#78350f', { roughness: 0.4, metalness: 0.6 }))); hub.rotation.copy(vault.rotation); hub.position.copy(vault.position); worldGroup.add(hub);
  decor1420 = { kind: 'columns', columns: cols, hall: true, vault: true };
}
/** w17 גבעת המעבדות: a lab hill — a mint island, glass lab blocks and greenhouse domes behind, a helix sculpture on a plinth. Still. */
function decorLabs(T) {
  island(32, std('#a7e3d6', { roughness: 0.9 }), '#115e59'); flatRing(12.3, 14.2, '#0d9488', { roughness: 0.5 });
  const d = new THREE.Object3D(); const pts = scatter(dn(14), 17, 29, { backOnly: true, seed: 171 });
  const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std('#f8fafc', { roughness: 0.45 }), pts.length);
  const glass = new THREE.InstancedMesh(new THREE.BoxGeometry(1.02, 0.25, 1.02), std('#5eead4', { roughness: 0.1, metalness: 0.35 }), pts.length * 2);
  pts.forEach((p, i) => { const h = 2.2 + p.k * 3.4, w = 2.2 + p.k * 1.6; d.position.set(p.x, -0.72 + h / 2, p.z); d.rotation.set(0, p.a, 0); d.scale.set(w, h, w * 0.7); d.updateMatrix(); blocks.setMatrixAt(i, d.matrix);
    for (let k = 0; k < 2; k++) { d.position.set(p.x, -0.72 + h * (0.35 + k * 0.35), p.z); d.scale.set(w, 1, w * 0.7); d.updateMatrix(); glass.setMatrixAt(i * 2 + k, d.matrix); } });
  blocks.castShadow = true; [blocks, glass].forEach((m) => { own(m); worldGroup.add(m); });
  const dp = scatter(dn(5), 20, 27, { backOnly: true, seed: 173 });
  const domes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ccfbf1', transparent: true, opacity: 0.6, roughness: 0.1 }), dp.length);
  dp.forEach((p, i) => { d.position.set(p.x * 0.92, -0.72, p.z * 0.92); d.rotation.set(0, 0, 0); d.scale.setScalar(1.6 + p.k); d.updateMatrix(); domes.setMatrixAt(i, d.matrix); }); own(domes); worldGroup.add(domes);
  // the helix: two strands of 24 beads on a plinth behind the board's centre
  const helix = new THREE.Group(); helix.name = 'decor:helix'; helix.position.set(0, -0.72, -17.5);
  const pl = own(new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.7, 0.8, 20), std('#e2e8f0', { roughness: 0.6 }))); pl.position.y = 0.4; helix.add(pl);
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 12, 8), std('#ffffff', { roughness: 0.4 }), 48);
  for (let i = 0; i < 24; i++) for (let s2 = 0; s2 < 2; s2++) { const a = i * 0.5 + s2 * Math.PI; d.position.set(Math.cos(a) * 1.1, 1.2 + i * 0.36, Math.sin(a) * 1.1); d.rotation.set(0, 0, 0); d.scale.setScalar(1); d.updateMatrix(); beads.setMatrixAt(i * 2 + s2, d.matrix); beads.setColorAt(i * 2 + s2, new THREE.Color(s2 ? '#0d9488' : '#f59e0b')); }
  own(beads); helix.add(beads); worldGroup.add(helix);
  decor1420 = { kind: 'labs', blocks: pts.length, domes: dp.length, helix: 48 };
}
/** w18 חוף הסערות: a sandy island in a dark sea, rocks, a lighthouse on the back rocks, white wave crests on a ring, and storm clouds that
 *  gather over the coast in the storm season (they follow the insurer's 'ins' level: syncStorm — no updater). */
function decorLighthouse(T) {
  const sea = own(new THREE.Mesh(new THREE.CircleGeometry(120, 64), std(T.water || '#1e3a8a', { roughness: 0.25, metalness: 0.2 }))); sea.rotation.x = -Math.PI / 2; sea.position.y = -1.05; sea.receiveShadow = true; worldGroup.add(sea);
  island(30, std('#d6c7a1', { roughness: 1 }), '#475569'); flatRing(12.3, 14.2, '#64748b', { roughness: 0.8 });
  const d = new THREE.Object3D(); const rk = scatter(dn(22), 19, 29, { backOnly: true, seed: 181 });
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), std('#64748b', { roughness: 1, flatShading: true }), rk.length);
  rk.forEach((p, i) => { d.position.set(p.x, -0.6, p.z); d.rotation.set(p.a, p.k * 3, 0); d.scale.set(1 + p.k * 1.4, 0.7 + p.k, 1 + p.k); d.updateMatrix(); rocks.setMatrixAt(i, d.matrix); }); rocks.castShadow = true; own(rocks); worldGroup.add(rocks);
  const crest = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.06, 4, 16, Math.PI * 0.7), new THREE.MeshBasicMaterial({ color: '#e2e8f0' }), 36);
  for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; const r = 33 + (i % 3) * 2.5; d.position.set(Math.sin(a) * r, -0.98, Math.cos(a) * r); d.rotation.set(-Math.PI / 2, 0, a); d.scale.setScalar(1.6 + (i % 4) * 0.4); d.updateMatrix(); crest.setMatrixAt(i, d.matrix); } own(crest); worldGroup.add(crest);
  const lh = new THREE.Group(); lh.name = 'decor:lighthouse'; lh.position.set(-11, -0.72, -16);
  for (let k = 0; k < 5; k++) { const seg = own(new THREE.Mesh(new THREE.CylinderGeometry(1.15 - k * 0.12, 1.25 - k * 0.12, 1.8, 18), std(k % 2 ? '#dc2626' : '#f8fafc', { roughness: 0.6 }))); seg.position.y = 0.9 + k * 1.8; seg.castShadow = true; lh.add(seg); }
  const lamp = own(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.1, 14), new THREE.MeshBasicMaterial({ color: '#fde68a' }))); lamp.position.y = 9.6; lh.add(lamp);
  const cap = own(new THREE.Mesh(new THREE.ConeGeometry(1.0, 1.2, 14), std('#1e293b', { roughness: 0.5 }))); cap.position.y = 10.75; lh.add(cap); worldGroup.add(lh);
  const clouds = new THREE.Group(); clouds.name = 'decor:storm'; clouds.visible = false; worldGroup.add(clouds);
  const cl = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), std('#334155', { roughness: 1 }), 30);
  for (let i = 0; i < 30; i++) { const c = Math.floor(i / 5), a = -1.2 + c * 0.5; d.position.set(Math.sin(a) * 22 + (i % 5) * 1.6 - 3, 11 + (i % 2) * 0.8, -Math.abs(Math.cos(a)) * 18 - 2); d.rotation.set(0, 0, 0); d.scale.set(2.2 + (i % 3) * 0.6, 1.3, 1.8); d.updateMatrix(); cl.setMatrixAt(i, d.matrix); }
  own(cl); clouds.add(cl); decor1420 = { kind: 'lighthouse', rocks: rk.length, crests: 36, lighthouse: true, clouds, storm: false };
  syncStorm();
}
/** w18: the storm clouds are shown while the insurer's level is in the storm season (August–October) */
function syncStorm() {
  const D = decor1420; if (!D || D.kind !== 'lighthouse') return;
  const L = [...city.values()].map((it) => it.level).find((x) => x && x.kind === 'ins'); const on = !!(L && L.season);
  if (D.storm !== on) { D.storm = on; D.clouds.visible = on; invalidate(); }
}
/** w19 פעמון הבורסה: the exchange floor — a dark-oak island, a brass ring, the big bell on its frame behind the board's centre and a ticker
 *  wall of lit panels in the back (fixed green / red marks). Still: the bell never swings. */
function decorBell(T) {
  island(31, std('#57493a', { roughness: 0.8 }), '#292524'); flatRing(12.3, 14.3, '#b45309', { roughness: 0.35, metalness: 0.6 });
  const fr = new THREE.Group(); fr.name = 'decor:bell'; fr.position.set(0, -0.72, -17); fr.scale.setScalar(0.85);
  for (const x of [-4.2, 4.2]) { const post = own(new THREE.Mesh(new THREE.BoxGeometry(0.7, 11, 0.7), std('#292524', { roughness: 0.6 }))); post.position.set(x, 5.5, 0); post.castShadow = true; fr.add(post); }
  const beam = own(new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.8, 0.8), std('#292524', { roughness: 0.6 }))); beam.position.y = 11; fr.add(beam);
  const pts = [[0, 3.4], [0.9, 3.25], [1.3, 2.5], [1.5, 1.2], [2.1, 0.25], [2.4, 0]].map(([x, y]) => new THREE.Vector2(x, y));
  const cup = own(new THREE.Mesh(new THREE.LatheGeometry(pts, 32), std('#b45309', { roughness: 0.28, metalness: 0.8, side: THREE.DoubleSide }))); cup.position.y = 7.2; cup.castShadow = true; fr.add(cup);
  const cl = own(new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), std('#78350f', { roughness: 0.4, metalness: 0.6 }))); cl.position.y = 7.0; fr.add(cl); worldGroup.add(fr);
  const d = new THREE.Object3D(); const ps = scatter(dn(16), 18, 28, { backOnly: true, seed: 191 });
  const panel = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.3), std('#111827', { roughness: 0.4 }), ps.length);
  const marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), ps.length * 3);
  ps.forEach((p, i) => { const rot = Math.atan2(-p.x, -p.z), h = 2.4 + p.k * 1.6, w = 3 + p.k * 1.5; d.position.set(p.x, 1.2 + h / 2, p.z); d.rotation.set(0, rot, 0); d.scale.set(w, h, 1); d.updateMatrix(); panel.setMatrixAt(i, d.matrix);
    const fx = Math.sin(rot) * 0.18, fz = Math.cos(rot) * 0.18; for (let k = 0; k < 3; k++) { d.position.set(p.x + fx, 1.2 + h * (0.25 + k * 0.25), p.z + fz); d.scale.set(w * 0.8, 0.18, 1); d.updateMatrix(); marks.setMatrixAt(i * 3 + k, d.matrix); marks.setColorAt(i * 3 + k, new THREE.Color((i + k) % 3 ? '#22c55e' : '#ef4444')); } });
  [panel, marks].forEach((m) => { own(m); worldGroup.add(m); });
  decor1420 = { kind: 'bell', bell: true, panels: ps.length };
}
/** w20 רחוב הקרנות: trading screens at night — a dark island, a cyan ring, dark towers with lit window strips and walls of screens with
 *  fixed bars. Still: nothing moves. */
function decorScreens(T) {
  island(31, std('#162033', { roughness: 0.8 }), '#020617'); flatRing(12.3, 14.3, '#0e7490', { roughness: 0.4, metalness: 0.3 });
  const d = new THREE.Object3D(); const tw = scatter(dn(20), 18, 30, { backOnly: true, seed: 201 });
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std('#0f172a', { roughness: 0.35, metalness: 0.5 }), tw.length);
  const win = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), tw.length * 5);
  const tones = ['#22d3ee', '#67e8f9', '#f43f5e', '#4ade80', '#155e75'];
  tw.forEach((p, i) => { const h = 5 + p.k * 9, w = 2 + p.k * 1.5, rot = Math.atan2(-p.x, -p.z); d.position.set(p.x, -0.72 + h / 2, p.z); d.rotation.set(0, rot, 0); d.scale.set(w, h, w); d.updateMatrix(); body.setMatrixAt(i, d.matrix);
    const fx = Math.sin(rot) * (w / 2 + 0.02), fz = Math.cos(rot) * (w / 2 + 0.02); for (let k = 0; k < 5; k++) { d.position.set(p.x + fx, -0.72 + h * (0.15 + k * 0.17), p.z + fz); d.scale.set(w * 0.78, 0.22, 1); d.updateMatrix(); win.setMatrixAt(i * 5 + k, d.matrix); win.setColorAt(i * 5 + k, new THREE.Color(tones[(i * 3 + k) % tones.length])); } });
  body.castShadow = true; [body, win].forEach((m) => { own(m); worldGroup.add(m); });
  const wall = new THREE.Group(); wall.name = 'decor:screens'; wall.position.set(0, -0.72, -16.5); worldGroup.add(wall);
  const fr = own(new THREE.Mesh(new THREE.BoxGeometry(15, 5.6, 0.5), std('#020617', { roughness: 0.4 }))); fr.position.y = 4.2; wall.add(fr);
  const bars = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 24);
  for (let i = 0; i < 24; i++) { const v = Math.sin(i * 1.7) * 0.5 + Math.cos(i * 0.9) * 0.4; const h = 0.3 + Math.abs(v) * 1.9; d.position.set(-6.9 + i * 0.6, 4.2 + (v >= 0 ? h / 2 : -h / 2), 0.27); d.rotation.set(0, 0, 0); d.scale.set(0.4, h, 1); d.updateMatrix(); bars.setMatrixAt(i, d.matrix); bars.setColorAt(i, new THREE.Color(v >= 0 ? '#22c55e' : '#f43f5e')); }
  own(bars); wall.add(bars);
  decor1420 = { kind: 'screens', towers: tw.length, screens: 24 };
}
/* ---------- w21 / w22 / w23 / w24 / w25 decor (CATALOG-25 wave A5 / A6; w25 waits for its registration). Nothing moves (no updater), also
 *  under reduced motion and on the low tier (dn() thins the counts); decor1420 carries what was drawn (perfStats().decor.<kind>). */
/** w21 בית ההשקעות הפרטי: a boardroom — a walnut island, a brass ring, a long table with its chairs behind the board, a wall of deal plaques
 *  and a still wall clock (the fund has an end date), bookcases at the sides. */
function decorBoardroom(T) {
  island(31, std('#9a7350', { roughness: 0.7 }), '#3f2a17'); flatRing(12.3, 14.3, '#b45309', { roughness: 0.35, metalness: 0.6 });
  const room = new THREE.Group(); room.name = 'decor:boardroom'; room.position.set(0, -0.72, -17.5); worldGroup.add(room);
  const wall = own(new THREE.Mesh(new THREE.BoxGeometry(22, 9, 0.6), std('#3f2a17', { roughness: 0.8 }))); wall.position.set(0, 4.5, -2.4); wall.receiveShadow = true; room.add(wall);
  const table = own(new THREE.Mesh(new THREE.BoxGeometry(13, 0.5, 3.2), std('#7c4a24', { roughness: 0.4 }))); table.position.set(0, 2.2, 1.2); table.castShadow = true; room.add(table);
  for (const x of [-5.6, 5.6]) { const leg = own(new THREE.Mesh(new THREE.BoxGeometry(0.6, 2, 2.4), std('#4a2c14', { roughness: 0.6 }))); leg.position.set(x, 1, 1.2); room.add(leg); }
  const d = new THREE.Object3D(); const nCh = dn(12);
  const chairs = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 2.4, 1.1), std('#14532d', { roughness: 0.6 }), nCh);
  for (let i = 0; i < nCh; i++) { const k = i % 6, side = i < 6 ? -1 : 1; d.position.set(-5 + k * 2, 1.2, 1.2 + side * 2.3); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); d.updateMatrix(); chairs.setMatrixAt(i, d.matrix); }
  chairs.castShadow = true; own(chairs); room.add(chairs);
  const nPl = dn(14); const plaques = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 1.4, 0.25), new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.1, transparent: true, opacity: 0.75 }), nPl);
  for (let i = 0; i < nPl; i++) { d.position.set(-9 + (i % 7) * 1.6 + (i >= 7 ? 0.8 : 0), 5.2 + (i >= 7 ? 1.9 : 0), -2.0); d.updateMatrix(); plaques.setMatrixAt(i, d.matrix); } own(plaques); room.add(plaques);
  const dial = own(new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.25, 36), std('#f8fafc', { roughness: 0.4 }))); dial.rotation.x = Math.PI / 2; dial.position.set(7.4, 6.2, -2.0); dial.name = 'decor:clock'; room.add(dial);
  const rimC = own(new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.12, 8, 36), std('#b45309', { roughness: 0.3, metalness: 0.7 }))); rimC.position.copy(dial.position); room.add(rimC);
  for (const [len, a] of [[1.0, 0.6], [0.7, -1.9]]) { const h = own(new THREE.Mesh(new THREE.BoxGeometry(0.12, len, 0.08), std('#1f2937'))); h.position.set(7.4 + Math.sin(a) * len / 2, 6.2 + Math.cos(a) * len / 2, -1.8); h.rotation.z = -a; room.add(h); }
  const shelves = scatter(dn(6), 19, 27, { backOnly: true, seed: 211 }); const sh = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 5, 0.9), std('#4a2c14', { roughness: 0.7 }), shelves.length);
  shelves.forEach((p, i) => { d.position.set(p.x * 1.08, -0.72 + 2.5, p.z); d.rotation.set(0, Math.atan2(-p.x, -p.z), 0); d.scale.set(1, 0.8 + p.k * 0.4, 1); d.updateMatrix(); sh.setMatrixAt(i, d.matrix); });
  sh.castShadow = true; own(sh); worldGroup.add(sh);
  decor1420 = { kind: 'boardroom', table: true, chairs: nCh, plaques: nPl, clock: true, shelves: shelves.length };
}
/** w22 העיר החדשה: a master plan on bare hills — a sage island, terraced hills behind the board, survey stakes with blue flags, and a planning
 *  table with a white model city. Still. */
function decorMasterplan(T) {
  island(32, std('#c3d9a5', { roughness: 0.95 }), '#4d7c0f'); flatRing(12.3, 14.2, '#2563eb', { roughness: 0.5 });
  const d = new THREE.Object3D(); const hp = scatter(dn(9), 20, 30, { backOnly: true, seed: 221 });
  const hills = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.6, 1, 1, 18, 1), std('#a3b18a', { roughness: 1, flatShading: true }), hp.length * 3);
  hp.forEach((p, i) => { for (let k = 0; k < 3; k++) { const r = (5 + p.k * 3) * (1 - k * 0.27); d.position.set(p.x, -0.72 + 0.6 + k * 1.1, p.z); d.rotation.set(0, p.a, 0); d.scale.set(r, 1.1, r); d.updateMatrix(); hills.setMatrixAt(i * 3 + k, d.matrix);
    hills.setColorAt(i * 3 + k, new THREE.Color(['#a3b18a', '#b5c99a', '#c9d6a6'][k])); } });
  hills.receiveShadow = true; own(hills); worldGroup.add(hills);
  const sp = scatter(dn(26), 15, 27, { seed: 223, frontMin: 18 }); const stakes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 1.6, 0.14), std('#78350f'), sp.length);
  const flags = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.42, 0.04), new THREE.MeshBasicMaterial({ color: '#2563eb' }), sp.length);
  sp.forEach((p, i) => { d.position.set(p.x, -0.72 + 0.8, p.z); d.rotation.set(0, p.a, 0); d.scale.set(1, 1, 1); d.updateMatrix(); stakes.setMatrixAt(i, d.matrix);
    d.position.set(p.x + Math.cos(p.a) * 0.36, -0.72 + 1.4, p.z - Math.sin(p.a) * 0.36); d.updateMatrix(); flags.setMatrixAt(i, d.matrix); });
  [stakes, flags].forEach((m) => { own(m); worldGroup.add(m); });
  const plan = new THREE.Group(); plan.name = 'decor:planTable'; plan.position.set(12.5, -0.72, -13); worldGroup.add(plan);
  const top = own(new THREE.Mesh(new THREE.BoxGeometry(6, 0.4, 4), std('#e7e5e4', { roughness: 0.6 }))); top.position.y = 2.2; plan.add(top);
  for (const [x, z] of [[-2.7, -1.7], [2.7, -1.7], [-2.7, 1.7], [2.7, 1.7]]) { const l = own(new THREE.Mesh(new THREE.BoxGeometry(0.25, 2, 0.25), std('#57534e'))); l.position.set(x, 1, z); plan.add(l); }
  const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 1, 0.5), std('#ffffff', { roughness: 0.5 }), 20);
  for (let i = 0; i < 20; i++) { const h = 0.3 + ((i * 7) % 5) * 0.25; d.position.set(-2.2 + (i % 5) * 1.1, 2.4 + h / 2, -1.4 + Math.floor(i / 5) * 0.95); d.rotation.set(0, 0, 0); d.scale.set(1, h, 1); d.updateMatrix(); blocks.setMatrixAt(i, d.matrix); }
  own(blocks); plan.add(blocks);
  decor1420 = { kind: 'masterplan', hills: hp.length, stakes: sp.length, model: 20 };
}
/** w23 בית המסחר העולמי: a tanker port at dusk — a dark harbour, a concrete quay island, rows of round storage tanks behind the board, three
 *  tankers moored at the back and two gantry cranes. Still. */
function decorTankers(T) {
  const sea = own(new THREE.Mesh(new THREE.CircleGeometry(120, 64), std(T.water || '#0f2a44', { roughness: 0.25, metalness: 0.2 }))); sea.rotation.x = -Math.PI / 2; sea.position.y = -1.05; sea.receiveShadow = true; worldGroup.add(sea);
  island(30, std('#94a3b8', { roughness: 0.95 }), '#334155'); flatRing(12.3, 14.3, '#d97706', { roughness: 0.5 });
  const d = new THREE.Object3D(); const tp = scatter(dn(18), 17, 27, { backOnly: true, seed: 231 });
  const tanks = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 24), std('#e2e8f0', { roughness: 0.45, metalness: 0.2 }), tp.length);
  const bands = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.02, 1.02, 0.3, 24), new THREE.MeshBasicMaterial({ color: '#ffffff' }), tp.length);
  const tones = ['#d97706', '#0e7490', '#b45309', '#334155'];
  tp.forEach((p, i) => { const r = 1.6 + p.k * 1.2, h = 2.2 + p.k * 1.6; d.position.set(p.x, -0.72 + h / 2, p.z); d.rotation.set(0, 0, 0); d.scale.set(r, h, r); d.updateMatrix(); tanks.setMatrixAt(i, d.matrix);
    d.position.set(p.x, -0.72 + h * 0.72, p.z); d.scale.set(r, 1, r); d.updateMatrix(); bands.setMatrixAt(i, d.matrix); bands.setColorAt(i, new THREE.Color(tones[i % tones.length])); });
  tanks.castShadow = true; [tanks, bands].forEach((m) => { own(m); worldGroup.add(m); });
  const ships = new THREE.Group(); ships.name = 'decor:tankers'; worldGroup.add(ships);
  for (let k = 0; k < 3; k++) { const a = -0.7 + k * 0.7; const sh = new THREE.Group(); sh.position.set(Math.sin(a) * 36, -1.0, -Math.cos(a) * 36); sh.rotation.y = a + Math.PI / 2;
    const hull = own(new THREE.Mesh(new THREE.BoxGeometry(14, 2, 3), std(['#7f1d1d', '#1f2937', '#14532d'][k], { roughness: 0.6 }))); hull.position.y = 1; sh.add(hull);
    const deck = own(new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.3, 2.8), std('#9ca3af'))); deck.position.y = 2.15; sh.add(deck);
    const br = own(new THREE.Mesh(new THREE.BoxGeometry(2, 2.4, 2.6), std('#f8fafc', { roughness: 0.5 }))); br.position.set(-5.4, 3.4, 0); sh.add(br); ships.add(sh); }
  for (const x of [-14, 14]) { const cr = new THREE.Group(); cr.name = 'decor:gantry'; cr.position.set(x, -0.72, -19); worldGroup.add(cr);
    for (const dx of [-1.4, 1.4]) { const leg = own(new THREE.Mesh(new THREE.BoxGeometry(0.4, 9, 0.4), std('#d97706', { roughness: 0.5 }))); leg.position.set(dx, 4.5, 0); cr.add(leg); }
    const boom = own(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 11), std('#d97706', { roughness: 0.5 }))); boom.position.set(0, 9, 3); cr.add(boom); }
  decor1420 = { kind: 'tankers', tanks: tp.length, ships: 3, cranes: 2 };
}
/** w24 אוצר המדינה: a FICTIONAL island treasury — a lagoon, a sandy island, a round white hall with a dome and a ring of columns behind the
 *  board (no flag, no emblem, no real building's shape), palms and coral at the shore. Still. */
function decorCapitol(T) {
  const sea = own(new THREE.Mesh(new THREE.CircleGeometry(120, 64), std(T.water || '#0e7490', { roughness: 0.2, metalness: 0.15 }))); sea.rotation.x = -Math.PI / 2; sea.position.y = -1.05; sea.receiveShadow = true; worldGroup.add(sea);
  const lag = own(new THREE.Mesh(new THREE.RingGeometry(30, 40, 72), std('#5eead4', { roughness: 0.25 }))); lag.rotation.x = -Math.PI / 2; lag.position.y = -1.0; worldGroup.add(lag);
  island(30, std('#efe3c2', { roughness: 1 }), '#a16207'); flatRing(12.3, 14.2, '#0f766e', { roughness: 0.5 });
  const hall = new THREE.Group(); hall.name = 'decor:hall'; hall.position.set(0, -0.72, -17.5); worldGroup.add(hall);
  const base = own(new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.6, 1, 40), std('#f8fafc', { roughness: 0.6 }))); base.position.y = 0.5; hall.add(base);
  const drum = own(new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 5, 40), std('#f1f5f9', { roughness: 0.55 }))); drum.position.y = 3.5; drum.castShadow = true; hall.add(drum);
  const dome = own(new THREE.Mesh(new THREE.SphereGeometry(4.6, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), std('#5eead4', { roughness: 0.35, metalness: 0.2 }))); dome.position.y = 6; hall.add(dome);
  const d = new THREE.Object3D(); const cols = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.34, 5, 12), std('#ffffff', { roughness: 0.5 }), 14);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; d.position.set(Math.cos(a) * 5.4, 3.5, Math.sin(a) * 5.4); d.updateMatrix(); cols.setMatrixAt(i, d.matrix); } cols.castShadow = true; own(cols); hall.add(cols);
  const pp = scatter(dn(14), 16, 28, { seed: 241 }); const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 1, 8), std('#92400e', { roughness: 0.9 }), pp.length);
  const leaves = new THREE.InstancedMesh(new THREE.ConeGeometry(1.6, 1.1, 7), std('#15803d', { roughness: 0.8, flatShading: true }), pp.length);
  pp.forEach((p, i) => { const h = 3.4 + p.k * 2.4; d.position.set(p.x, -0.72 + h / 2, p.z); d.rotation.set(0, p.a, 0.08); d.scale.set(1, h, 1); d.updateMatrix(); trunk.setMatrixAt(i, d.matrix);
    d.position.set(p.x, -0.72 + h + 0.3, p.z); d.rotation.set(Math.PI, p.a, 0); d.scale.set(1, 1, 1); d.updateMatrix(); leaves.setMatrixAt(i, d.matrix); });
  trunk.castShadow = true; [trunk, leaves].forEach((m) => { own(m); worldGroup.add(m); });
  const nC = dn(30); const coral = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.6, 0), std('#fb7185', { roughness: 0.8, flatShading: true }), nC);
  for (let i = 0; i < nC; i++) { const a = (i / nC) * Math.PI * 2 + 0.13; const r = 31.5 + (i % 3) * 1.6; d.position.set(Math.sin(a) * r, -0.95, Math.cos(a) * r); d.rotation.set(i, i * 2, 0); d.scale.setScalar(0.8 + (i % 4) * 0.3); d.updateMatrix(); coral.setMatrixAt(i, d.matrix); coral.setColorAt(i, new THREE.Color(['#fb7185', '#f97316', '#fda4af'][i % 3])); }
  own(coral); worldGroup.add(coral);
  decor1420 = { kind: 'capitol', hall: true, columns: 14, palms: pp.length, coral: nC };
}
/** w25 מגדל העולם (draft): a glass tower with a gold crown at night — a dark-emerald island, a gold ring, dark glass towers with fixed lit
 *  window strips behind the board and one tall tower under a gold crown behind the board's centre. Still. */
function decorSummit(T) {
  island(31, std('#26382f', { roughness: 0.8 }), '#0b1410'); flatRing(12.3, 14.3, '#d4af37', { roughness: 0.3, metalness: 0.7 });
  const d = new THREE.Object3D(); const tw = scatter(dn(16), 18, 30, { backOnly: true, seed: 251 });
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std('#0f172a', { roughness: 0.25, metalness: 0.55 }), tw.length);
  const win = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), tw.length * 4);
  tw.forEach((p, i) => { const h = 6 + p.k * 8, w = 2.2 + p.k * 1.4, rot = Math.atan2(-p.x, -p.z); d.position.set(p.x, -0.72 + h / 2, p.z); d.rotation.set(0, rot, 0); d.scale.set(w, h, w); d.updateMatrix(); body.setMatrixAt(i, d.matrix);
    const fx = Math.sin(rot) * (w / 2 + 0.02), fz = Math.cos(rot) * (w / 2 + 0.02); for (let k = 0; k < 4; k++) { d.position.set(p.x + fx, -0.72 + h * (0.2 + k * 0.2), p.z + fz); d.scale.set(w * 0.8, 0.2, 1); d.updateMatrix(); win.setMatrixAt(i * 4 + k, d.matrix); win.setColorAt(i * 4 + k, new THREE.Color((i + k) % 3 ? '#fde68a' : '#475569')); } });
  body.castShadow = true; [body, win].forEach((m) => { own(m); worldGroup.add(m); });
  const big = new THREE.Group(); big.name = 'decor:crownTower'; big.position.set(0, -0.72, -18.5); worldGroup.add(big);
  const shaft = own(new THREE.Mesh(new THREE.BoxGeometry(4.5, 20, 4.5), std('#111827', { roughness: 0.2, metalness: 0.6 }))); shaft.position.y = 10; shaft.castShadow = true; big.add(shaft);
  const strips = new THREE.InstancedMesh(new THREE.PlaneGeometry(4, 0.25), new THREE.MeshBasicMaterial({ color: '#fbbf24' }), 24);
  for (let i = 0; i < 24; i++) { d.position.set(0, 1 + i * 0.8, 2.27); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); d.updateMatrix(); strips.setMatrixAt(i, d.matrix); } own(strips); big.add(strips);
  const crown = own(new THREE.Mesh(new THREE.CylinderGeometry(3, 2.4, 1.2, 8), std('#d4af37', { roughness: 0.3, metalness: 0.8 }))); crown.position.y = 20.6; big.add(crown);
  const spikes = new THREE.InstancedMesh(new THREE.ConeGeometry(0.5, 2.2, 6), std('#d4af37', { roughness: 0.3, metalness: 0.8 }), 8);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; d.position.set(Math.cos(a) * 2.6, 22.2, Math.sin(a) * 2.6); d.rotation.set(0, 0, 0); d.updateMatrix(); spikes.setMatrixAt(i, d.matrix); } own(spikes); big.add(spikes);
  decor1420 = { kind: 'summit', towers: tw.length, crown: true };
}
function decorSilos(T) {
  island(32, std('#a3b84a', { roughness: 1 }), '#713f12');
  const ring = own(new THREE.Mesh(new THREE.RingGeometry(12.3, 14.2, 72), std('#8a6a3a', { roughness: 1 }))); ring.rotation.x = -Math.PI / 2; ring.position.y = -0.7; ring.receiveShadow = true; worldGroup.add(ring);
  // field strips: 4 rings of 18 strips in crop colours
  const tones = ['#eab308', '#ca8a04', '#65a30d', '#7c4a21', '#f1f5f9', '#4d7c0f'];
  const strips = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.06, 1), std('#ffffff', { roughness: 1 }), 72); const d = new THREE.Object3D(); let n = 0;
  for (let r = 0; r < 4; r++) for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2 + r * 0.17; const rr = 16.5 + r * 3.4;
    d.position.set(Math.sin(a) * rr, -0.69, Math.cos(a) * rr); d.rotation.set(0, a, 0); d.scale.set(rr * 0.3, 1, 2.9); d.updateMatrix(); strips.setMatrixAt(n, d.matrix); strips.setColorAt(n, new THREE.Color(tones[(i * 7 + r * 3) % tones.length])); n++; }
  strips.receiveShadow = true; own(strips); worldGroup.add(strips);
  // silos + a water tower in the back
  const silos = new THREE.Group(); silos.name = 'decor:silos'; silos.position.set(-6, -0.72, -19);
  for (let k = 0; k < 4; k++) { const h = 6 + (k % 2) * 1.6; const c = own(new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, h, 18), std('#cbd5e1', { roughness: 0.4, metalness: 0.55 }))); c.position.set(k * 2.7, h / 2, 0); c.castShadow = true; silos.add(c);
    const cone = own(new THREE.Mesh(new THREE.ConeGeometry(1.35, 1.2, 18), std('#94a3b8', { roughness: 0.4, metalness: 0.6 }))); cone.position.set(k * 2.7, h + 0.6, 0); silos.add(cone); }
  worldGroup.add(silos);
  const wt = new THREE.Group(); wt.name = 'decor:waterTower'; wt.position.set(12, -0.72, -16);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = own(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 7, 6), std('#78716c'))); l.position.set(x, 3.5, z); wt.add(l); }
  const tank = own(new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 2.4, 20), std('#0284c7', { roughness: 0.4 }))); tank.position.y = 8.2; tank.castShadow = true; wt.add(tank); worldGroup.add(wt);
  // cypresses along the back edge
  const pts = scatter(dn(22), 26, 30, { backOnly: true, seed: 161 });
  const cyp = new THREE.InstancedMesh(new THREE.ConeGeometry(0.6, 3.4, 7), std('#3f6212', { roughness: 0.9, flatShading: true }), pts.length);
  pts.forEach((p, i) => { const sc = 0.8 + p.k * 0.6; d.position.set(p.x, -0.72 + 1.7 * sc, p.z); d.rotation.set(0, p.a, 0); d.scale.setScalar(sc); d.updateMatrix(); cyp.setMatrixAt(i, d.matrix); });
  cyp.castShadow = true; own(cyp); worldGroup.add(cyp);
  siloDecor = { silos: 4, strips: n, regime: null };
}
let siloDecor = null;
function decorTrees(T) {
  island(33, std('#9cc46a', { roughness: 1 }), '#8a5a3a');
  const plaza = own(new THREE.Mesh(new THREE.RingGeometry(11.4, 14.2, 64), std('#ead8b0', { roughness: 1 })));
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = -0.7; plaza.receiveShadow = true; worldGroup.add(plaza);
  const pts = scatter(dn(58), 15.5, 31, { seed: 11 });
  const trunkG = new THREE.CylinderGeometry(0.12, 0.17, 0.9, 6), roundG = new THREE.IcosahedronGeometry(0.85, 0), pineG = new THREE.ConeGeometry(0.75, 1.9, 7);
  const trunk = new THREE.InstancedMesh(trunkG, std('#7a5236'), pts.length);
  const round = new THREE.InstancedMesh(roundG, std('#ffffff', { flatShading: true, roughness: 0.9 }), pts.length);
  const pine = new THREE.InstancedMesh(pineG, std('#ffffff', { flatShading: true, roughness: 0.9 }), pts.length);
  const d = new THREE.Object3D(); const greens = ['#5f9e3f', '#4f8f3a', '#79b04a', '#e2a23b', '#c9772e', '#6aa84f'];
  let ri = 0, pi = 0;
  pts.forEach((p, i) => {
    const s = 0.9 + p.k * 0.9;
    d.position.set(p.x, -0.72 + 0.45 * s, p.z); d.rotation.set(0, p.a, 0); d.scale.setScalar(s); d.updateMatrix(); trunk.setMatrixAt(i, d.matrix);
    const col = new THREE.Color(greens[Math.floor(p.k * 97) % greens.length]);
    if (p.k < 0.6) { d.position.y = -0.72 + 1.45 * s; d.rotation.set(p.k * 3, p.a, p.k); d.updateMatrix(); round.setMatrixAt(ri, d.matrix); round.setColorAt(ri++, col); }
    else { d.position.y = -0.72 + 1.6 * s; d.rotation.set(0, p.a, 0); d.updateMatrix(); pine.setMatrixAt(pi, d.matrix); pine.setColorAt(pi++, col.lerp(new THREE.Color('#2f6b3a'), 0.4)); }
  });
  round.count = ri; pine.count = pi;
  [trunk, round, pine].forEach((m) => { m.castShadow = true; m.receiveShadow = true; own(m); worldGroup.add(m); });
  // flower bushes on the plaza edge
  const bushes = scatter(dn(34), 14.4, 15.4, { seed: 5 });
  const bush = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.42, 1), std('#ffffff', { flatShading: true, roughness: 0.9 }), bushes.length);
  const flowers = ['#5f9e3f', '#6aa84f', '#f28ab2', '#4f8f3a', '#ffd166', '#79b04a'];
  bushes.forEach((p, i) => { d.position.set(p.x, -0.55, p.z); d.rotation.set(p.k, p.a, 0); d.scale.set(1 + p.k * 0.5, 0.7 + p.k * 0.3, 1 + p.k * 0.5); d.updateMatrix(); bush.setMatrixAt(i, d.matrix); bush.setColorAt(i, new THREE.Color(flowers[i % flowers.length])); });
  bush.castShadow = true; own(bush); worldGroup.add(bush);
}

function decorSkyline(T) {
  island(34, std('#1c2133', { roughness: 0.85 }), '#2b2440', T.accent || '#ff4fd8');
  const road = own(new THREE.Mesh(new THREE.RingGeometry(12.2, 16.6, 72), std('#2a3042', { roughness: 0.7 })));
  road.rotation.x = -Math.PI / 2; road.position.y = -0.7; road.receiveShadow = true; worldGroup.add(road);
  const dashes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.02, 0.9), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffd166', emissiveIntensity: 1.6 }), 56);
  const d = new THREE.Object3D();
  for (let i = 0; i < 56; i++) { const a = (i / 56) * Math.PI * 2; d.position.set(Math.sin(a) * 14.4, -0.68, Math.cos(a) * 14.4); d.rotation.set(0, a, 0); d.scale.setScalar(1); d.updateMatrix(); dashes.setMatrixAt(i, d.matrix); }
  own(dashes); worldGroup.add(dashes);
  // street lamps glow
  const glowMat = new THREE.SpriteMaterial({ map: soft(), color: '#ffb36b', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2; const x = Math.sin(a) * 17.2, z = Math.cos(a) * 17.2;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.2, 6), std('#40465a')); pole.position.set(x, 0.38, z); own(pole); worldGroup.add(pole);
    const gl = new THREE.Sprite(glowMat); gl.position.set(x, 1.55, z); gl.scale.setScalar(1.6); worldGroup.add(gl);
  }
  // distant skyline ring, mostly behind the board
  const pts = scatter(dn(16), 21, 31.5, { backOnly: true, seed: 3 });
  pts.forEach((p) => {
    const m = inst('skyline'); const s = 2.4 + p.k * 1.8;
    m.position.set(p.x, -0.72, p.z); m.scale.setScalar(s); m.rotation.y = Math.atan2(-p.x, -p.z) + Math.PI + (p.k - 0.5) * 0.6;
    m.traverse((o) => { if (o.isMesh) { o.castShadow = false; } });
    worldGroup.add(m);
  });
  // side blocks, smaller
  scatter(dn(8), 19, 30, { seed: 9 }).filter((p) => p.z < 8).forEach((p) => {
    const m = inst('skyline'); m.position.set(p.x, -0.72, p.z); m.scale.setScalar(1.5 + p.k * 0.5); m.rotation.y = p.a; worldGroup.add(m);
  });
  disposables.push(glowMat);
}

function decorSea(T) {
  const W = cfg.updaters ? (lowPower ? 44 : 72) : 8; // static water at low: no vertex animation
  const geo = new THREE.PlaneGeometry(220, 220, W, W);
  const water = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: shade(T.water || '#0284c7', -0.18), roughness: 0.16, metalness: 0.25 }));
  water.rotation.x = -Math.PI / 2; water.position.y = -1.05; water.receiveShadow = true; own(water); worldGroup.add(water);
  const pos = geo.attributes.position; const base = Float32Array.from(pos.array);
  let frameN = 0;
  updaters.add((t) => {
    if (lowPower && (frameN++ & 1)) return;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3], y = base[i * 3 + 1];
      pos.array[i * 3 + 2] = Math.sin(x * 0.16 + t * 1.1) * 0.13 + Math.cos(y * 0.21 + t * 1.4) * 0.1 + Math.sin((x + y) * 0.07 + t * 0.6) * 0.08;
    }
    pos.needsUpdate = true; geo.computeVertexNormals();
  });
  // shallow lagoon tint around the pier
  const lag = own(new THREE.Mesh(new THREE.PlaneGeometry(48, 48), new THREE.MeshBasicMaterial({ map: soft(), color: '#5eead4', transparent: true, opacity: 0.45, depthWrite: false })));
  lag.rotation.x = -Math.PI / 2; lag.position.y = -0.8; worldGroup.add(lag);
  // pier posts under the board
  const postG = new THREE.CylinderGeometry(0.32, 0.36, 3, 8), postM = std('#6b4a2b');
  for (const x of [-10, -3.4, 3.4, 10]) for (const z of [-10, 10]) { const p = new THREE.Mesh(postG, postM); p.position.set(x, -2.1, z); worldGroup.add(p); }
  for (const z of [-3.4, 3.4]) for (const x of [-10, 10]) { const p = new THREE.Mesh(postG, postM); p.position.set(x, -2.1, z); worldGroup.add(p); }
  disposables.push(postG, postM);
  // quay with cranes and containers behind the board
  const quay = own(new THREE.Mesh(new THREE.BoxGeometry(46, 1.2, 7), std('#c9c2b4', { roughness: 0.95 })));
  quay.position.set(0, -1.2, -18.5); quay.receiveShadow = true; worldGroup.add(quay);
  [[-12, -18], [0.5, -18.4], [13, -18]].forEach(([x, z], i) => { const c = inst('crane'); c.position.set(x, -0.6, z); c.scale.setScalar(2.3 + i * 0.15); c.rotation.y = (i - 1) * 0.25; worldGroup.add(c); });
  const cont = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 0.7, 0.7), std('#ffffff', { roughness: 0.7 }), 40);
  const d = new THREE.Object3D(); const cols = ['#e2483d', '#2f6fdb', '#f2b632', '#1f9d63', '#0ea5e9', '#f97316'];
  for (let i = 0; i < 40; i++) {
    const col = i % 10, row = Math.floor(i / 10) % 2, h = Math.floor(i / 20);
    d.position.set(-20 + col * 1.75 + (col > 4 ? 18 : 0), -0.25 + h * 0.72, -16.6 - row * 0.8); d.rotation.set(0, 0, 0); d.updateMatrix();
    cont.setMatrixAt(i, d.matrix); cont.setColorAt(i, new THREE.Color(cols[(i * 7) % cols.length]));
  }
  cont.castShadow = true; own(cont); worldGroup.add(cont);
  // ships out at sea (hide their own water plate)
  [[-27, 2, 2.4, 1.2], [26, -6, 2.1, -0.9], [-8, -34, 2.6, 0.3]].forEach(([x, z, s, r], i) => {
    const sh = inst('ship'); sh.scale.setScalar(s); sh.position.set(x, -1.0, z); sh.rotation.y = r;
    sh.traverse((o) => { if (o.isMesh && o.material && /^water$/i.test(o.material.name)) o.visible = false; });
    worldGroup.add(sh);
    updaters.add((t) => { sh.position.y = -1.0 + Math.sin(t * 1.2 + i) * 0.12; sh.rotation.z = Math.sin(t * 0.9 + i) * 0.03; });
  });
  // gulls (tiny white sprites circling)
  const gm = new THREE.SpriteMaterial({ map: soft(), color: '#ffffff', transparent: true, depthWrite: false, opacity: 0.85 });
  const gulls = [0, 1, 2].map(() => { const s = new THREE.Sprite(gm); s.scale.set(0.5, 0.2, 1); s.position.set(5, 9, 5); worldGroup.add(s); return s; });
  updaters.add((t) => gulls.forEach((g, i) => { const a = t * 0.25 + i * 2.1; g.position.set(Math.sin(a) * (16 + i * 3) * K, 9 + i * 1.5 + Math.sin(t * 2 + i), (Math.cos(a) * (14 + i * 2) - 4) * K); }));
  disposables.push(gm);
}

function decorStars(T) {
  const gt = gridTexture('#22d3ee', '#0b1030');
  gt.repeat.set(10, 10);
  island(34, new THREE.MeshStandardMaterial({ color: '#0e1438', emissive: '#22d3ee', emissiveMap: gt, emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.2 }), '#151a3f', T.accent || '#22d3ee');
  // halo under the board
  const halo = own(new THREE.Mesh(new THREE.RingGeometry(11.6, 15.5, 72), new THREE.MeshBasicMaterial({ color: T.accent || '#22d3ee', transparent: true, opacity: 0.12, depthWrite: false })));
  halo.rotation.x = -Math.PI / 2; halo.position.y = -0.69; worldGroup.add(halo);
  // starfield
  const n = dn(2200), arr = new Float32Array(n * 3), colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = Math.random(), v = Math.random() * 2 - 1; const th = u * Math.PI * 2, ph = Math.acos(v); // full sphere: the island floats in space
    const r = 120 + Math.random() * 60; arr[i * 3] = Math.sin(ph) * Math.cos(th) * r; arr[i * 3 + 1] = Math.cos(ph) * r * 0.8; arr[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
    const c = new THREE.Color().setHSL(0.6 + Math.random() * 0.1, 0.5, 0.75 + Math.random() * 0.25); colors.set([c.r, c.g, c.b], i * 3);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(arr, 3)); sg.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.95, fog: false, depthWrite: false }));
  own(stars); worldGroup.add(stars);
  updaters.add((t) => { stars.rotation.y = t * 0.006; stars.material.opacity = 0.85 + Math.sin(t * 1.7) * 0.1; });
  // aurora ribbons
  if (T.aurora) {
    const cv = mkCanvas(512, 128), g = cv.getContext('2d');
    const hg = g.createLinearGradient(0, 0, 512, 0); hg.addColorStop(0, 'rgba(52,211,153,0)'); hg.addColorStop(0.2, 'rgba(52,211,153,1)'); hg.addColorStop(0.55, 'rgba(34,211,238,1)'); hg.addColorStop(0.85, 'rgba(167,139,250,1)'); hg.addColorStop(1, 'rgba(167,139,250,0)');
    g.fillStyle = hg; g.fillRect(0, 0, 512, 128);
    g.globalCompositeOperation = 'destination-in';
    const vg = g.createLinearGradient(0, 0, 0, 128); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.55, 'rgba(0,0,0,.9)'); vg.addColorStop(0.8, 'rgba(0,0,0,.45)'); vg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = vg; g.fillRect(0, 0, 512, 128);
    const tex = canvasTex(cv);
    [[-72, -4, 0.55, 0], [-92, 8, 0.4, 1.7], [-110, 30, 0.35, 3.1]].forEach(([z, y, op, ph]) => {
      const geo = new THREE.PlaneGeometry(220, 36, 60, 1);
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const rib = own(new THREE.Mesh(geo, mat)); rib.position.set(0, y, z); worldGroup.add(rib);
      const p = geo.attributes.position; const b = Float32Array.from(p.array);
      updaters.add((t) => {
        for (let i = 0; i < p.count; i++) { const x = b[i * 3]; p.array[i * 3 + 1] = b[i * 3 + 1] + Math.sin(x * 0.035 + t * 0.5 + ph) * 5; p.array[i * 3 + 2] = -(x * x) / 260 + Math.sin(x * 0.05 + t * 0.3 + ph) * 6; }
        p.needsUpdate = true; mat.opacity = op * (0.75 + Math.sin(t * 0.7 + ph) * 0.25);
      });
    });
  }
  // wind turbines
  scatter(dn(9), 21, 31.5, { backOnly: true, seed: 21 }).forEach((p) => {
    const m = inst('turbine'); const s = 2.2 + p.k * 1.3; m.position.set(p.x, -0.72, p.z); m.scale.setScalar(s); m.rotation.y = Math.atan2(p.x, p.z) + Math.PI;
    m.traverse((o) => { if (o.isMesh) o.castShadow = false; }); worldGroup.add(m);
  });
  // floating light motes
  const mm = new THREE.SpriteMaterial({ map: soft(), color: T.accent2 || '#a78bfa', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.7 });
  const motes = Array.from({ length: dn(14) }, (_, i) => { const s = new THREE.Sprite(mm); s.scale.setScalar(0.5); s.position.set(5, 2, 5); worldGroup.add(s); return { s, a: i * 0.45, r: 12 + (i % 4) * 2.5, h: 1.5 + (i % 5) }; });
  updaters.add((t) => motes.forEach((m) => { const a = m.a + t * 0.07; m.s.position.set(Math.sin(a) * m.r * K, m.h + Math.sin(t + m.a * 3) * 0.6, Math.cos(a) * m.r * K); }));
  disposables.push(mm);
}

/* ============================================================ pawn */
export async function setPawn(id = 'classic', color = '#e2483d') {
  const key = id + '|' + color;
  if (pawn && pawnKey === key) return;
  let src = null;
  try { src = await loadGLB(modelUrl('pawns', id)); } catch (e) { console.warn('pawn failed', id, e); }
  if (!src) { try { src = await loadGLB(modelUrl('pawns', 'classic')); } catch (e) { src = null; } }
  const p = src ? src.clone(true) : inst('pawn');
  p.traverse((o) => { if (o.isMesh && o.material && o.material.name === 'PawnColor') { o.material = o.material.clone(); o.material.color.set(color); o.material.roughness = Math.min(o.material.roughness, 0.45); } });
  p.scale.setScalar(1.7);
  const pos = pawn ? pawn.position.clone() : tilePos(0);
  if (pawn) scene.remove(pawn);
  pawn = p; pawn.position.copy(pos); scene.add(pawn); pawnKey = key; invalidate();
  if (!pawnRing) {
    pawnRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide }));
    pawnRing.rotation.x = -Math.PI / 2; pawnRing.position.y = 0.27; scene.add(pawnRing);
  } else pawnRing.material.color.set(ringColor || color);
  if (ringColor) pawnRing.material.color.set(ringColor);
}
export function placePawn(i) { cancelTweens('hop'); hopping = false; if (pawn) { pawn.position.copy(tilePos(i)); pawn.scale.setScalar(1.7); pawn.userData.away = false; } focus.copy(tilePos(i)); move.on = false; if (camMode === 'follow') { forceSnap = autoCam; resize(); } invalidate(); }
/* ---------- wave 1 (B1 G6): tile markers — a persistent outline on the current tile; during a move the destination tile gets a
 * gold outline and a bobbing arrow before the first hop, cleared after landing (game.js drives both through markTile). */
const markGroup = new THREE.Group(); markGroup.name = 'marks';
const marks = { current: null, dest: null };
let markObj = null;
function markMeshes() {
  if (markObj) return markObj;
  const sq = (rIn, rOut) => new THREE.RingGeometry(rIn, rOut, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2); // a square outline, axis-aligned
  const cur = new THREE.Mesh(sq(1.3, 1.5), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false }));
  const dest = new THREE.Group();
  const ring = new THREE.Mesh(sq(1.24, 1.5), new THREE.MeshBasicMaterial({ color: '#f2b632', transparent: true, opacity: 0.95, depthWrite: false }));
  const fillM = new THREE.Mesh(new THREE.PlaneGeometry(2.04, 2.04).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f2b632', transparent: true, opacity: 0.22, depthWrite: false }));
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.62, 4).rotateX(Math.PI), new THREE.MeshStandardMaterial({ color: '#f2b632', emissive: '#f2b632', emissiveIntensity: 0.55, roughness: 0.4 }));
  arrow.position.y = 2.1; arrow.name = 'arrow';
  dest.add(ring, fillM, arrow);
  cur.renderOrder = dest.renderOrder = 3; cur.visible = dest.visible = false; cur.name = 'mark:current'; dest.name = 'mark:dest';
  markGroup.add(cur, dest);
  markObj = { cur, dest, arrow, ring };
  return markObj;
}
function placeMarks() {
  const m = markMeshes();
  for (const [k, o] of [['current', m.cur], ['dest', m.dest]]) {
    const i = marks[k]; o.visible = i != null && i >= 0 && i < boardN;
    if (o.visible) { const p = tilePos(i); o.position.set(p.x, 0.285, p.z); }
  }
  invalidate();
}
/** markTile('current' | 'dest', tileIndex | null) — show / move / clear a tile marker (SCENE_OPTIONAL, no-op in null.js). */
export function markTile(kind, i) {
  try { if (!(kind in marks)) return; marks[kind] = i == null || i < 0 ? null : Number(i); placeMarks(); if (kind === 'dest' && marks.dest != null) wake(1200); } catch (e) { console.warn('[scene] markTile', e); }
}
function markStep(now) {
  if (!markObj || !markObj.dest.visible) return;
  const t = now / 1000;
  if (reduced) { markObj.arrow.position.y = 2.1; markObj.ring.material.opacity = 0.95; return; }
  markObj.arrow.position.y = 2.1 + Math.sin(t * 5) * 0.22; markObj.arrow.rotation.y = t * 1.6;
  markObj.ring.material.opacity = 0.7 + Math.sin(t * 6) * 0.25;
}
let glowMesh = null;
function tileGlow(i) {
  if (!glowMesh) { glowMesh = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.05, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f2b632', transparent: true, depthWrite: false })); glowMesh.visible = false; }
  const m = glowMesh.clone(); m.material = glowMesh.material.clone(); m.visible = true; m.position.copy(tilePos(i)); m.position.y = 0.36; fxGroup.add(m);
  tween(300, (p) => { m.material.opacity = 1 - p; }).then(() => { fxGroup.remove(m); m.material.dispose(); });
}
/** One hop from tile `from` to tile `to`. last=true adds a squash on landing. */
export async function hop(from, to, last = false) {
  if (!pawn) return;
  const a = tilePos(from), b = tilePos(to);
  if (move.on) for (let i = move.at; i < move.path.length; i++) if (Math.abs(move.path[i][0] - b.x) < 0.01 && Math.abs(move.path[i][1] - b.z) < 0.01) { move.at = i + 1; break; }
  if (reduced) { // T5 §4.3: teleport (≤ 300 ms per move, not per tile) + a 300 ms glow on every tile passed
    hopping = true; tileGlow(to);
    if (!pawn.userData.away) { pawn.userData.away = true; await tween(80, (p) => pawn.scale.setScalar(1.7 * Math.max(0.001, 1 - p)), 'hop'); }
    pawn.position.copy(b); focusOn(b);
    if (last) { await tween(120, (p) => pawn.scale.setScalar(1.7 * Math.max(0.001, p)), 'hop'); pawn.userData.away = false; pawn.scale.setScalar(1.7); }
    hopping = false; invalidate(); return;
  }
  hopping = true; focusOn(b);
  pawn.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
  await tween(D(MOTION.hop), (p) => {
    if (!pawn) return;
    pawn.position.lerpVectors(a, b, p); pawn.position.y = a.y + Math.sin(p * Math.PI) * 0.85;
    const k = Math.sin(p * Math.PI); pawn.scale.set(1.7 * (1 - k * 0.04), 1.7 * (1 + k * 0.1), 1.7 * (1 - k * 0.04));
  }, 'hop');
  if (last) await tween(D(MOTION.hopSquash), (p) => { const k = Math.sin(p * Math.PI) * 0.14; pawn.scale.set(1.7 * (1 + k), 1.7 * (1 - k), 1.7 * (1 + k)); }, 'hop');
  pawn.scale.setScalar(1.7);
  hopping = false;
}

/* ============================================================ the city (bought assets) — T5 living city */
const CITY_Y = 0.18;                      // every item stands on a 0.08 "owned" plinth (A-41)
const city = new Map(); // key -> {obj, slot, model, level, h0, annex, badgeCell, badgeUntil, lastAnim}
let gridN = 4, hlKey = null, hoverKey = null;
const heightOf = new Map();               // model url → height at scale 1 (bounding box)
const slotScale = (n) => ((0.86 * 4) / n) * Math.min(1.45, CS / 10.6);
const slotSpacing = () => (CS - 0.6) / gridN;
function slotXZ(idx, n) { const sp = (CS - 0.6) / n; const r = Math.floor(idx / n), c = idx % n; return [(c - (n - 1) / 2) * sp, (r - (n - 1) / 2) * sp]; }
function freeSlot() { const used = new Set([...city.values()].map((x) => x.slot)); let i = 0; while (used.has(i)) i++; return i; }
/** the item's model scale: slot scale × the stage factor (stage 0 ×0.8, stage 3 ×1.12) */
const sOf = (it) => slotScale(gridN) * kitParts(it.level).scale;
function measure(obj, model) {
  const k = String(model);
  if (heightOf.has(k)) return heightOf.get(k);
  const p = obj.position.clone(), s = obj.scale.clone(), r = obj.rotation.clone();
  obj.position.set(0, 0, 0); obj.scale.setScalar(1); obj.rotation.set(0, 0, 0); obj.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(obj); const h = Math.max(0.6, Math.min(4, b.max.y - Math.max(0, b.min.y)));
  obj.position.copy(p); obj.scale.copy(s); obj.rotation.copy(r);
  if (!obj.userData.ownTree) heightOf.set(k, h);
  return h;
}
/* ---------- kit + pick proxies (rebuilt from the city map; cheap for ≤ 64 items) */
const pickGroup = new THREE.Group(); const pickGeo = new THREE.BoxGeometry(1, 1, 1); const pickMat = new THREE.MeshBasicMaterial({ visible: false });
let kitDirty = false;
function syncKit() {
  if (!kit) return;
  const now = performance.now(); const items = []; const sp = slotSpacing();
  while (pickGroup.children.length > city.size) pickGroup.remove(pickGroup.children[pickGroup.children.length - 1]);
  let i = 0;
  for (const [key, it] of city) {
    const o = it.obj; const s = o.scale.x; const h = (it.h0 || 1.4) * s;
    let badge = it.badgeUntil > now ? it.badgeCell : null;
    if (!badge && it.level) { const a = activityOf({ ...it.level, trouble: false }); if (a) badge = ACTIVITY_ICON[a]; }
    items.push({ key, x: o.position.x, y: CITY_Y, z: o.position.z, s, sp, h, level: it.level, highlight: key === hlKey || key === hoverKey, badge, life: isLifeMarker(key),
      sign: it.level && it.level.kind === 'biz' ? (ARCHETYPE_ICON[it.level.type] || 'shop') : null });
    let px = pickGroup.children[i];
    if (!px) { px = new THREE.Mesh(pickGeo, pickMat); px.layers.set(1); pickGroup.add(px); }
    const w = Math.min(sp * 0.98, 2 * 1.15 * Math.max(Math.min(0.47 * sp, 1.05 * s), 0.8 * s)); px.userData.key = key; // bounds × 1.15
    px.position.set(o.position.x, CITY_Y + h * 0.575, o.position.z); px.scale.set(w, h * 1.15, w); px.updateMatrixWorld();
    i++;
  }
  kit.sync(items); kitDirty = false; if (linkHook) linkHook(); updateEmpty(); invalidate();
}
function relayout(animate = true) {
  // compact slots in current order so a bigger grid stays tidy
  const items = [...city.values()].sort((a, b) => a.slot - b.slot);
  items.forEach((it, i) => {
    it.slot = i; const [x, z] = slotXZ(i, gridN); const o = it.obj; const s = sOf(it);
    if (!animate || reduced) { o.position.set(x, CITY_Y, z); o.scale.setScalar(s); return; }
    const p0 = o.position.clone(), s0 = o.scale.x;
    tween(D(MOTION.tmax * 0.8), (p) => { const e = easeInOut(p); o.position.set(p0.x + (x - p0.x) * e, CITY_Y, p0.z + (z - p0.z) * e); o.scale.setScalar(s0 + (s - s0) * e); syncKit(); });
  });
  syncKit();
}
function ensureGrid(count, animate = true) {
  ensureGridRaw(count, animate); syncCables();   // w12: the cables follow the divisions' rest slots
}
function ensureGridRaw(count, animate = true) {
  let n = 4; while (n * n < count && n < 8) n++;
  if (n !== gridN) { gridN = n; relayout(animate); drawCenter(n); }
}
export function clearCity() { for (const it of city.values()) dropObj(it.obj); city.clear(); for (const o of [...cityGroup.children]) dropObj(o); fxGroup.clear(); hlKey = hoverKey = null; if (gridN !== 4) { gridN = 4; drawCenter(4); } syncKit(); syncCables(); syncStorm(); }
export function hasKey(key) { return city.has(key); }
/** wave 1 (A2 G-03): the keys the city shows now (SCENE_OPTIONAL) — game.js reconciles them with E.cityModels(S) + L:* */
export function cityKeys() { return [...city.keys()]; }
/** life events (not owned assets) get the "life" base instead of the owned plinth + rim; the pension and the index fund are real holdings */
export const isLifeMarker = (key) => /^L:/.test(String(key)) && key !== 'L:pension' && key !== 'L:index';
/** test / debug (outside SCENE_API): what the board shows right now */
export function boardUx() {
  return { empty: emptyShown && !!(emptyGroup && emptyGroup.visible), city: city.size, current: marks.current, dest: marks.dest, landmarks: landmarkCount, pedestals: pedestalCount,
    life: [...city.keys()].filter(isLifeMarker), watchFired, stalled, pawnTile: pawnTileNow() };
}
function pawnTileNow() { if (!pawn) return null; let best = null, bd = 1e9; for (let i = 0; i < boardN; i++) { const p = tilePos(i); const d = (p.x - pawn.position.x) ** 2 + (p.z - pawn.position.z) ** 2; if (d < bd) { bd = d; best = i; } } return bd < 0.05 ? best : null; }
/** life models arrive lazily (CR-05): swap the stand-in for the real model in place */
function swapWhenReady(key, model) {
  const it = city.get(key); if (!it || !it.obj.userData.fallbackOf) return;
  loadGLB(it.obj.userData.fallbackOf).then(() => {
    const cur = city.get(key); if (!cur || cur !== it || !it.obj.userData.fallbackOf) return;
    const n = inst(model); if (n.userData.ownTree) { dropObj(n, new THREE.Group()); return; }
    // the rest pose, not the stand-in's current pose: a spawn bounce / relayout tween may still be animating the old object (M-1)
    const [x, z] = slotXZ(it.slot, gridN); n.position.set(x, CITY_Y, z); n.rotation.y = it.obj.rotation.y; n.scale.setScalar(sOf(it));
    n.userData.key = key; n.userData.level = it.obj.userData.level;
    dropObj(it.obj); it.obj = n; it.annex = null; if (it.level) applyLevelParts(it); it.h0 = measure(n, n.userData.fallbackOf || modelUrlOf(model)); cityGroup.add(n); syncKit();
  }, () => {});
}
const modelUrlOf = (model) => { let dir = assetDir(world), name = model; if (String(model).includes('/')) [dir, name] = String(model).split('/'); return modelUrl(dir, name); };

/** Drop a model into the city. opts {label, color, golden, silent, level} */
export function spawn(key, model, opts = {}) {
  if (!key || city.has(key)) return;
  ensureGrid(city.size + 1, !opts.silent);
  const obj = inst(model);
  const slot = freeSlot(); const [x, z] = slotXZ(slot, gridN);
  obj.position.set(x, CITY_Y, z); obj.rotation.y = (Math.random() - 0.5) * 0.3;
  const it = { obj, slot, model, level: normLevel(opts.level), h0: 1.4, annex: null, badgeCell: null, badgeUntil: 0, lastAnim: 0 };
  it.h0 = measure(obj, modelUrlOf(model));
  obj.userData.key = key; obj.userData.level = it.level ? { ...it.level, parts: kitParts(it.level) } : null;
  city.set(key, it); cityGroup.add(obj);
  if (obj.userData.fallbackOf) swapWhenReady(key, model);
  if (it.level) applyLevelParts(it);
  const s = sOf(it);
  if (opts.silent) { obj.scale.setScalar(s); syncKit(); return; }
  if (reduced) { // fade-in feel without motion: a 120 ms scale 0.9 → 1, static label, no dust
    obj.scale.setScalar(s * 0.9); syncKit();
    tween(MOTION.t1, (p) => obj.scale.setScalar(s * (0.9 + 0.1 * p))).then(() => { if (opts.label) floatLabel(opts.label, opts.color || 'green', key); if (opts.golden) sparkle(key); });
    return;
  }
  obj.position.y = 7; obj.scale.setScalar(s * 0.8); syncKit();
  tween(D(MOTION.spawn), (p) => { obj.position.y = CITY_Y + (1 - easeOutBounce(p)) * 7; obj.scale.setScalar(s * (0.8 + 0.2 * Math.min(1, p * 1.6))); })
    .then(() => { dust(key); if (opts.label) floatLabel(opts.label, opts.color || 'green', key); if (opts.golden) sparkle(key); });
}
/** Shrink a model away. */
export function despawn(key) {
  const it = city.get(key); if (!it) return;
  city.delete(key); syncKit(); syncArcs(); syncCloud(); syncCables(); syncStorm();
  const o = it.obj, s0 = o.scale.x;
  tween(reduced ? MOTION.t1 : D(MOTION.despawn), (p) => { o.scale.setScalar(Math.max(0.001, s0 * (1 - p))); if (!reduced) o.rotation.y += 0.08; }).then(() => dropObj(o));
}
/** Startup exit: success = rocket lifts off; fail = it topples into dust. */
export function launch(key, success) {
  const it = city.get(key); if (!it) return;
  city.delete(key); syncKit(); syncArcs(); syncCloud();
  const o = it.obj, y0 = o.position.y, s0 = o.scale.x;
  if (reduced) { tween(MOTION.t2, (p) => o.scale.setScalar(Math.max(0.001, s0 * (1 - p)))).then(() => dropObj(o)); return; }
  dust(key, success ? '#f8fafc' : '#94a3b8', 16);
  if (success) {
    tween(D(1300), (p) => { o.position.y = y0 + p * p * 16; o.rotation.y += 0.05; o.position.x += Math.sin(p * 30) * 0.01; if (p > 0.7) o.scale.setScalar(s0 * (1 - (p - 0.7) / 0.3)); }).then(() => dropObj(o));
  } else {
    tween(D(800), (p) => { o.rotation.z = p * 1.3; o.position.y = y0 - p * 0.4; o.scale.setScalar(Math.max(0.001, s0 * (1 - p * p))); }).then(() => dropObj(o));
  }
}
/** Rebuild the city to match the engine's cityModels() list (resume). Entries may carry `level` (applied silently). */
export function syncCity(list, { silent = true } = {}) {
  list = [...(list || []), ...fixtureItems()];
  const want = new Set(list.map((m) => m.key));
  for (const k of [...city.keys()]) if (!want.has(k)) { dropObj(city.get(k).obj); city.delete(k); } syncArcs(); syncCloud();
  ensureGrid(list.length, false);
  for (const m of list) if (!city.has(m.key)) spawn(m.key, m.model, { silent, level: m.level });
  for (const m of list) if ('level' in m) setLevel(m.key, m.level, { animate: false });
  relayout(false);
}
/** `?fx=levels[:N]` dev fixture (T5 §13): the "mixed levels" city (stages 0–3, two busy; upgrades 1/2, 2/2; rest plain). */
function fixtureItems() {
  const n = fixtureCount(location.search); return n && world ? fixtureCity(world, n) : [];
}
export function bump(key) {
  const it = city.get(key); if (!it) return;
  const o = it.obj, s0 = sOf(it);
  if (reduced) { o.scale.setScalar(s0); return; }
  tween(D(MOTION.bump), (p) => o.scale.setScalar(s0 * (1 + Math.sin(p * Math.PI) * 0.18)));
  sparkle(key, 14);
}

/* ---------- T5 §5.2: levels (business stages, upgrades), pulses, activity badges */
function applyLevelParts(it) {
  if (it.level && it.level.kind === 'occ') { paintWindows(it.obj, it.level); return; }   // w5: lit windows = occupancy decile (no kit parts)
  if (it.level && it.level.kind === 'plant') { paintPlant(it.obj, it.level); return; }    // w6: lamp, pips, conveyor, scaffold, shutter on the model
  if (it.level && it.level.kind === 'branch') { paintBranch(it.obj, it.level); return; }  // w7: lit windows = ramp stage, sign, awning, fit-out boards
  if (it.level && it.level.kind === 'stock') { paintStock(it.obj, it.level); return; }    // w7: pallet stacks = months of stock
  if (it.level && (it.level.kind === 'mgr')) return;                                    // w7: a regional office (its light lines: linkHook)
  if (it.level && it.level.kind === 'build') { paintBuild(it.obj, it.level); return; }    // w8: slabs, crane, tarp, permit board, presale banner
  if (it.level && it.level.kind === 'energy') { paintEnergy(it.obj, it.level); return; }  // w9: rows / turbines / boxes, crane, barrier, loose cable vs wire, pulses
  if (it.level && it.level.kind === 'hold') { paintHold(it.obj, it.level); syncTicker(); return; }   // w10: floors ∝ value, ticker red on a call, frost, vault
  if (it.level && it.level.kind === 'club') { paintClub(it.obj, it.level); return; }      // w13: stands ∝ seats, crowd ∝ fill, crane + scaffold while building, tier stars
  if (it.level && it.level.kind === 'sponsor') { paintBillboard(it.obj, it.level); return; }
  if (it.level && it.level.kind === 'sub') { paintSub(it.obj, it.level); syncArcs(); return; }   // w11: the country band, the manager + trust ring, supply marks; the decor's arcs
  if (it.level && it.level.kind === 'app') { paintApp(it.obj, it.level); syncCloud(); return; }
  if (it.level && it.level.kind === 'div') { paintDiv(it.obj, it.level); syncCables(); return; }   // w12: the guarantee anchor (+ the decor's cable) or the fence, health, deficit, storm
  if (it.level && it.level.kind === 'bank') { paintBank(it.obj, it.level); return; }     // w14: the book's stacks, the capital column, the queue, the vault door
  if (it.level && it.level.kind === 'lab') { paintLab(it.obj, it.level); return; }       // w17: a flask per candidate slot
  if (it.level && it.level.kind === 'ins') { paintIns(it.obj, it.level); syncStorm(); return; }   // w18: the line umbrellas, XoL rings, solvency; the decor's storm clouds
  if (it.level && it.level.kind === 'listco') { paintList(it.obj, it.level); return; }   // w19: the bell, the ticker, EBITDA bars, divisions, the activist
  if (it.level && it.level.kind === 'fund') { paintFund(it.obj, it.level); return; }
  if (it.level && it.level.kind === 'pe') { paintPe(it.obj, it.level); return; }         // w21: the companies on the table, the DPI column, the fund's clock
  if (it.level && it.level.kind === 'city') { paintCity(it.obj, it.level); return; }     // w22: stakes / buildings per plot, the amenities per zone
  if (it.level && it.level.kind === 'port') { paintPort(it.obj, it.level); return; }     // w23: full tanks, the moored ships, the curve posts
  if (it.level && it.level.kind === 'apex') { paintApex(it.obj, it.level); return; }     // w25: the lit floors, the divisions' cables / fences     // w20: the twelve positions, the AUM ring, the gate
  if (it.level && it.level.kind === 'farm') { paintFarm(it.obj, it.level); if (siloDecor) siloDecor.regime = it.level.regime; return; }   // w16: the fields, hedge bands, pipes, the silo  // w15: the runway fuse, the tower's user dots; the board's cloud   // w13: a lit billboard, dark once the contract ended
  const P = kitParts(it.level);
  if (P.annex && !it.annex) {
    const a = inst(it.model); a.position.set(-0.78, 0, -0.78); a.scale.set(0.55, 0.42, 0.55); a.userData.annex = true; it.obj.add(a); it.annex = a;
  } else if (!P.annex && it.annex) { it.obj.remove(it.annex); if (it.annex.userData.ownTree) disposeTree(it.annex); it.annex = null; }
  // stage ≥ 1: windows lit (+0.2 emissive on the item's own copy of its "lit window" materials)
  const lit = !!(it.level && it.level.kind === 'biz' && it.level.n >= 1);
  it.obj.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material) || o.userData.annexPart) return;
    if (isSharedFlat(o.material) || (o.userData.ownMat && o.material.userData.uLit)) { // flattened: one uniform on a per-item copy
      if (!lit && !o.userData.ownMat) return;
      if (!o.userData.ownMat) { o.material = litCopy(o.material, 0.2); o.userData.ownMat = true; }
      o.material.userData.uLit.value = lit ? 0.2 : 0; return;
    }
    if (!LIT_RE.test(o.material.name || '')) return;                                       // ?flat=0: the original material
    if (!o.userData.ownMat) { o.userData.baseEI = o.material.emissiveIntensity; o.material = o.material.clone(); o.userData.ownMat = true; }
    o.material.emissiveIntensity = o.userData.baseEI + (lit ? 0.2 : 0);
  });
}
function flashBadge(it, cell, ms) {
  it.badgeCell = cell; it.badgeUntil = performance.now() + ms; syncKit();
  setTimeout(() => { if (it.badgeUntil <= performance.now() + 5) { it.badgeCell = null; syncKit(); } }, ms + 30);
}
/** setLevel(key, level, {animate}) — plinth pips, stage kit, scale (T5 §5.2). level = null → plinth only (A-16). */
export function setLevel(key, level, { animate = false } = {}) {
  try {
    const it = city.get(key); if (!it) return;
    const L = normLevel(level); const prev = it.level;
    if (JSON.stringify(L) === JSON.stringify(prev)) return;
    it.level = L; it.obj.userData.level = L ? { ...L, parts: kitParts(L) } : null;
    const down = prev && L && prev.kind === 'biz' && L.kind === 'biz' && L.n < prev.n;
    if (down || (L && L.trouble && !(prev && prev.trouble))) flashBadge(it, 'alert', 1500);
    applyLevelParts(it);
    if (L && L.kind === 'plant' && steamHook) steamHook();
    const s1 = sOf(it), o = it.obj, now = performance.now();
    const up = !down && animate && !reduced && now - it.lastAnim > 2500; // ≤ 1 level animation per item per payday
    if (up) {
      it.lastAnim = now; const s0 = o.scale.x;
      tween(D(MOTION.bump), (p) => { o.scale.setScalar((s0 + (s1 - s0) * easeInOut(p)) * (1 + Math.sin(p * Math.PI) * 0.12)); syncKit(); }).then(() => { o.scale.setScalar(s1); syncKit(); sparkle(key, 10); });
    } else o.scale.setScalar(s1);
    syncKit();
  } catch (e) { console.warn('[scene] setLevel', e); }
}
/** pulse(key, kind 'good'|'bad'|'event') — bob 300 ms + an arrow badge for 1.2 s (T5 §4.1 business pulse). */
export function pulse(key, kind = 'good') {
  try {
    const it = city.get(key); if (!it) return;
    flashBadge(it, kind === 'bad' ? 'down' : kind === 'event' ? 'garland' : 'up', 1200);
    if (reduced) return;
    const o = it.obj; tween(D(MOTION.pulse), (p) => { o.position.y = CITY_Y + Math.sin(p * Math.PI) * 0.35 * o.scale.x; }).then(() => { o.position.y = CITY_Y; });
  } catch (e) { console.warn('[scene] pulse', e); }
}
/** highlight(key|null) — brightens the item's plinth rim (taps that are not allowed to open the modal, hover). */
export function highlight(key) { try { hlKey = key && city.has(key) ? key : null; syncKit(); } catch (e) { console.warn(e); } }
/** for tests and the info modal: the level object an item currently shows */
export function levelOf(key) {
  const it = city.get(key); if (!it || !it.level) return null; const ud = it.obj.userData;
  const model = it.level.kind === 'div' && ud.divState ? { ...ud.divState } : it.level.kind === 'farm' && ud.farmState ? { ...ud.farmState, fields: ud.farmState.fields.map((f) => (f ? { ...f } : null)) }   // w12 / w16: the dress over a shared stand-in that keeps its own state
    : ud.bankState ? { ...ud.bankState, stacks: ud.bankState.stacks.slice() } : ud.labState ? { ...ud.labState, flasks: ud.labState.flasks.map((f) => (f ? { ...f } : null)) } : ud.insState ? { ...ud.insState, lines: ud.insState.lines.map((x) => ({ ...x })) }   // w14 / w17 / w18
    : ud.listState ? { ...ud.listState, bars: ud.listState.bars.slice(), divs: { ...ud.listState.divs } } : ud.fundState ? { ...ud.fundState, book: ud.fundState.book.slice() }   // w19 / w20
    : ud.peState ? { ...ud.peState, companies: ud.peState.companies.map((c) => (c ? { ...c } : null)) } : ud.cityState ? { ...ud.cityState, plots: ud.cityState.plots.slice(), amenities: ud.cityState.amenities.map((a) => ({ ...a })) }   // w21 / w22
    : ud.portState ? { ...ud.portState, ships: ud.portState.ships.map((x) => ({ ...x })), curves: ud.portState.curves.slice() } : ud.apexState ? { ...ud.apexState, divs: { ...ud.apexState.divs } }   // w23 / w25
    : ud.plantState ? { ...ud.plantState, beltPhase: ud.belt ? ud.belt.phase : null } : ud.shopState ? { ...ud.shopState } : ud.buildState ? { ...ud.buildState, jib: ud.jib ? ud.jib.rotation.y : null } : ud.stockState ? { ...ud.stockState }
    : ud.energyState ? { ...ud.energyState } : ud.clubState ? { ...ud.clubState } : ud.subState ? { ...ud.subState } : ud.appState ? { ...ud.appState } : ud.boardState ? { ...ud.boardState } : ud.holdState ? { ...ud.holdState, ribbonCall: !!(tickerDecor && tickerDecor.call) } : null;
  return { ...it.level, parts: kitParts(it.level), annex: !!it.annex, ...(model ? { model } : {}), ...(it.level.kind === 'mgr' ? { links: linkState.get(key) || [] } : {}) };
}
export function shield(keys) {
  for (const key of keys || []) {
    const it = city.get(key); if (!it) continue;
    const m = new THREE.Mesh(new THREE.SphereGeometry(1.25, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.copy(it.obj.position); m.scale.setScalar(0.01); fxGroup.add(m);
    const s = slotScale(gridN) * 1.25;
    if (reduced) m.scale.setScalar(s); // reduced motion: a static dome, opacity fade 200 ms in / out (m-8)
    const T = D(1700), f = 200 / T;
    tween(T, (p) => { if (reduced) { m.material.opacity = 0.3 * Math.min(1, p / f, (1 - p) / f); return; } m.scale.setScalar(s * Math.min(1, p * 4)); m.material.opacity = p < 0.6 ? 0.35 : 0.35 * (1 - (p - 0.6) / 0.4); })
      .then(() => { fxGroup.remove(m); m.geometry.dispose(); m.material.dispose(); });
  }
}

/* ============================================================ effects */
function anchor(at) {
  if (at && at !== 'pawn' && city.has(at)) { const o = city.get(at).obj; return new THREE.Vector3(o.position.x, CITY_Y, o.position.z); }
  return pawn ? new THREE.Vector3(pawn.position.x, 0.26, pawn.position.z) : new THREE.Vector3();
}
function anchorTop(at) {
  const p = anchor(at);
  p.y += (at && at !== 'pawn' && city.has(at)) ? 2.7 * slotScale(gridN) / 0.86 : 2.3;
  return p;
}
/** Screen position (CSS px) of a pawn/asset anchor — for DOM effects like flying coins. */
export function project(at = 'pawn') {
  const p = anchorTop(at); p.y -= 0.8; p.project(camera);
  const r = renderer.domElement.getBoundingClientRect();
  return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
}
/* ---------- float labels: a pool of sprite + canvas pairs (size = the tier's concurrency cap), no per-label allocation (§8.3.4) */
const labelPool = []; const labelGroup = new THREE.Group();
function labelSlot() {
  let e = labelPool.find((x) => !x.busy);
  if (!e && labelPool.length < cfg.labels) {
    const cv = mkCanvas(1024, 128); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, transparent: true })); sp.renderOrder = 20; sp.visible = false;
    e = { cv, g: cv.getContext('2d'), tx, sp, busy: false, gen: 0, t0: 0 }; labelPool.push(e); labelGroup.add(sp);
  }
  if (!e) { e = labelPool.reduce((a, b) => (a.t0 <= b.t0 ? a : b)); } // the oldest is removed early
  e.gen++; e.busy = true; e.t0 = performance.now();
  return e;
}
function drawLabel(e, text, col, big) {
  const g = e.g; g.clearRect(0, 0, 1024, 128);
  g.font = `800 ${big ? 70 : 64}px Rubik`; g.direction = 'rtl';
  const w = Math.min(1000, g.measureText(text).width + 56);
  g.fillStyle = 'rgba(255,250,240,.96)'; g.beginPath(); g.roundRect(512 - w / 2, 12, w, 104, 52); g.fill();
  g.strokeStyle = col; g.lineWidth = 5; g.stroke();
  g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 66);
  e.tx.needsUpdate = true;
}
function showLabel(text, color, pos, { rise = 1.5, dur = 1900, w = 8, h = 1 } = {}) {
  if (!text) return Promise.resolve();
  const e = labelSlot(); const gen = e.gen; const col = labelColor(color);
  drawLabel(e, String(text), col); const sp = e.sp; sp.visible = true; sp.material.opacity = 1; sp.position.copy(pos); sp.scale.set(w, h, 1);
  const y0 = pos.y; const T = reduced ? 1200 : D(Math.min(dur, 1900)) * 0.85; // rise ≤ 600 ms, then a readable hold (label 1.2 s)
  return tween(T, (p) => {
    if (e.gen !== gen) return;
    if (!reduced) { const r = Math.min(1, (p * T) / MOTION.label); sp.position.y = y0 + easeOutBack(r) * rise * 0.8; const s = 0.7 + Math.min(1, r * 3) * 0.3; sp.scale.set(w * s, h * s, 1); }
    sp.material.opacity = p < 0.75 ? 1 : 1 - (p - 0.75) / 0.25;
  }).then(() => { if (e.gen === gen) { e.busy = false; sp.visible = false; } });
}
export function floatLabel(text, color = 'green', at = 'pawn', opts = {}) { return showLabel(text, color, anchorTop(at), opts); }
function particles(at, n, o) { const base = anchor(at); const s0 = (at && at !== 'pawn' && city.has(at)) ? slotScale(gridN) / 0.86 : 1; return particlesAt(base, n, { ...o, s0 }); }
const DUST = { trees: '#e8dcc4', skyline: '#9aa3c0', sea: '#f3e6c8', stars: '#c7d2fe', palms: '#fde3c8', stacks: '#d6d3d1', storefronts: '#f3d4cc', cranes: '#d6cfb8', solar: '#e9c46a', towers: '#93c5fd', floodlights: '#bbf7d0', globe: '#99f6e4', servers: '#ddd6fe' , tower: '#e7e5e4', silos: '#e9d8a6', columns: '#d6cdbd', labs: '#ccfbf1', lighthouse: '#cbd5e1', bell: '#a8a29e', screens: '#67e8f9', boardroom: '#d6b48a', masterplan: '#e7e5e4', tankers: '#cbd5e1', capitol: '#f0fdfa', summit: '#fde68a' };
const nPart = (n) => Math.max(1, Math.round(n * cfg.particles));
export function dust(at, color, n = 12) { if (reduced || cfg.particles < 0.5) return Promise.resolve(); return particles(at, nPart(n), { tex: soft(), color: color || DUST[theme && theme.decor] || '#e8dcc4', size: 0.75, spread: 1.6, up: 0.6, dur: MOTION.dust, y: 0.15 }); }
export function sparkle(at = 'pawn', n = 26) {
  if (reduced) { // golden: a static star badge, 800 ms hold
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: star(), transparent: true, depthWrite: false })); sp.position.copy(anchorTop(at)); sp.scale.setScalar(1.2); fxGroup.add(sp);
    return tween(800, () => {}).then(() => { fxGroup.remove(sp); sp.material.dispose(); });
  }
  return particles(at, nPart(n * 0.6), { tex: star(), color: '#ffffff', size: 0.55, spread: 1.4, up: 2.2, dur: MOTION.sparkle, additive: true, y: 0.5 });
}
export function hearts(at = 'pawn', n = 9) { if (reduced) return Promise.resolve(); return particles(at, nPart(n), { tex: heart(), color: '#ffffff', size: 0.45, spread: 0.9, up: 2.4, dur: MOTION.tmax, y: 1 }); }
export function shake(amp = 0.25, dur = 300) { if (reduced) return; amp = Math.min(amp, 0.25); dur = Math.min(dur, MOTION.shake); shakeAmp = amp; shakeDur = D(dur); shakeUntil = performance.now() + shakeDur; wake(dur + 500); }
export function confetti() {
  const n = cfg.confetti; if (reduced || !n) return Promise.resolve();
  const geo = new THREE.BoxGeometry(0.18, 0.04, 0.12), mat = new THREE.MeshStandardMaterial({ roughness: 0.5 });
  const im = new THREE.InstancedMesh(geo, mat, n); const cols = ['#f2b632', '#e2483d', '#1f9d63', '#2f6fdb', '#ffffff', '#ff4fd8']; const P = []; const d = new THREE.Object3D();
  for (let i = 0; i < n; i++) { P.push({ x: (Math.random() - 0.5) * 18, y: 7 + Math.random() * 6, z: (Math.random() - 0.5) * 18, v: 3 + Math.random() * 4, r: Math.random() * 6, s: Math.random() * 4 }); im.setColorAt(i, new THREE.Color(cols[i % cols.length])); }
  fxGroup.add(im);
  return tween(MOTION.confetti, (p) => {
    const t = p * 2.4;
    P.forEach((q, i) => { d.position.set(q.x + Math.sin(t * 2 + i) * 0.4, q.y - q.v * t, q.z); d.rotation.set(q.r + t * q.s, t * q.s, q.r); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
    im.instanceMatrix.needsUpdate = true;
  }).then(() => { fxGroup.remove(im); geo.dispose(); mat.dispose(); im.dispose(); });
}
/** End-of-game camera move (≤ 1.2 s; resolves at once with reduced motion). */
export async function celebrate(win) {
  if (reduced) return;
  celebrating = true; controls.enabled = false;
  const tgt = controls.target.clone();
  const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(tgt));
  const to = from.clone();
  if (win) { to.theta += 0.75; to.phi = Math.min(from.phi + 0.18, 1.15); to.radius *= 0.8; } else { to.radius *= 1.1; to.phi = Math.max(from.phi - 0.12, 0.35); }
  to.theta = Math.min(controls.maxAzimuthAngle, Math.max(controls.minAzimuthAngle, to.theta)); // never ends outside the orbit limits (no jump after it)
  await tween(win ? MOTION.celebrate : MOTION.celebrate * 0.8, (p) => {
    const e = easeInOut(p);
    const s = new THREE.Spherical(from.radius + (to.radius - from.radius) * e, from.phi + (to.phi - from.phi) * e, from.theta + (to.theta - from.theta) * e);
    camera.position.copy(tgt).add(new THREE.Vector3().setFromSpherical(s)); camera.lookAt(tgt);
  }, 'celebrate');
  controls.enabled = true;
}
/** T5 G-7: first game in a world — camera from overview to follow in 600 ms, not awaited (no-op with reduced motion). */
export function introWorld() {
  try {
    if (reduced || !controls) return;
    const m = camMode; camMode = 'overview'; applyCamGoal(false); camera.position.copy(camGoal.target).addScaledVector(camGoal.dir, camGoal.dist); controls.target.copy(camGoal.target);
    camMode = m; applyCamGoal(true); camAnimUntil = performance.now() + MOTION.intro;
  } catch (e) { console.warn(e); }
}
/** T5 G-8: the pawn ring takes the character colour (§3.1); the pawn keeps the colour the player chose. */
let ringColor = null;
export function setPawnRing(color) { try { ringColor = color || null; if (pawnRing && ringColor) { pawnRing.material.color.set(ringColor); invalidate(); } } catch (e) { console.warn(e); } }


/* ============================================================ 3D dice thrown by a hand
   Scripted, not simulated: every throw ends EXACTLY on the engine's faces. Die faces (standard: opposite sides sum to 7):
   +Y=1 −Y=6 +Z=2 −Z=5 +X=3 −X=4. BoxGeometry material order is [+X, −X, +Y, −Y, +Z, −Z]. */
const DIE = 0.62;
const FACE_NORMAL = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1], 3: [1, 0, 0], 4: [-1, 0, 0] };
const FACE_ORDER = [3, 4, 1, 6, 2, 5];
let diceObjs = [], hand = null, handFingers = [], handGLB = false, holding = false, holdT0 = 0, diceHideT = 0;
const PIPXY = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
function dieFaceTex(n) {
  const cv = mkCanvas(128), g = cv.getContext('2d');
  g.fillStyle = '#e9e4da'; g.fillRect(0, 0, 128, 128);
  const gr = g.createRadialGradient(64, 54, 10, 64, 64, 90); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#efe9de');
  g.fillStyle = gr; g.beginPath(); g.roundRect(5, 5, 118, 118, 22); g.fill();
  g.fillStyle = n === 1 ? '#d23b30' : '#1d1a2b';
  for (const [x, y] of PIPXY[n]) { g.beginPath(); g.arc(64 + x * 33, 64 + y * 33, n === 1 ? 15 : 11.5, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let dieMats = null, dieGeo = null;
function makeDie() {
  const g = ready.get(modelUrl('life', 'die'));
  if (g) { const m = g.clone(true); m.scale.setScalar(DIE); m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); m.visible = false; scene.add(m); return m; }
  if (!dieMats) { dieMats = FACE_ORDER.map((n) => new THREE.MeshStandardMaterial({ map: dieFaceTex(n), roughness: 0.35, metalness: 0.02 })); dieGeo = new THREE.BoxGeometry(DIE, DIE, DIE); }
  const m = new THREE.Mesh(dieGeo, dieMats); m.castShadow = true; m.receiveShadow = true; m.visible = false;
  scene.add(m); return m;
}
/** Quaternion that puts face `n` on top, then turns it by `yaw` around the vertical. */
export function faceUpQuat(n, yaw = 0) {
  const nv = new THREE.Vector3(...FACE_NORMAL[n]);
  const q = new THREE.Quaternion().setFromUnitVectors(nv, new THREE.Vector3(0, 1, 0));
  return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw).multiply(q);
}
/** Which face points up for a quaternion (used by the tests). */
export function faceUpOf(q) {
  let best = 1, bd = -2; const up = new THREE.Vector3(0, 1, 0);
  for (const [n, v] of Object.entries(FACE_NORMAL)) { const d = new THREE.Vector3(...v).applyQuaternion(q).dot(up); if (d > bd) { bd = d; best = +n; } }
  return best;
}
/** Faces currently showing on the 3D dice (null when none). */
export function diceTopFaces() { return diceObjs.filter((d) => d.visible).map((d) => faceUpOf(d.quaternion)); }

function skin(c) { return new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }); }
function makeHand() {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const open = ready.get(modelUrl('life', 'hand')), fist = ready.get(modelUrl('life', 'hand_closed'));
  if (open && fist) {
    // glb: origin at the wrist, fingers +Z, palm −Y — same frame as the procedural hand; swap meshes to open/close
    const o = open.clone(true), c = fist.clone(true); const S = 1.25; o.scale.setScalar(S); c.scale.setScalar(S);
    o.position.z = c.position.z = -0.55; o.visible = false; g.add(o, c); handGLB = { open: o, fist: c };
    return g;
  }
  const sk = skin('#f1c9a5'), sl = skin('#2f6fdb');
  const palm = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.32, 1.05), sk); palm.castShadow = true; g.add(palm);
  palm.geometry.translate(0, 0, 0);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 1.1, 14), sl); cuff.rotation.x = Math.PI / 2; cuff.position.z = -1.05; cuff.castShadow = true; g.add(cuff);
  const fg = new THREE.CapsuleGeometry(0.11, 0.55, 4, 8);
  [-0.36, -0.12, 0.12, 0.36].forEach((x, i) => {
    const pivot = new THREE.Group(); pivot.position.set(x, -0.02, 0.5); g.add(pivot);
    const f = new THREE.Mesh(fg, sk); f.rotation.x = Math.PI / 2; f.position.z = 0.33 - (i === 0 || i === 3 ? 0.06 : 0); f.castShadow = true; pivot.add(f);
    handFingers.push(pivot);
  });
  const tp = new THREE.Group(); tp.position.set(0.55, -0.02, 0.05); tp.rotation.y = -0.7; g.add(tp);
  const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.38, 4, 8), sk); th.rotation.x = Math.PI / 2; th.position.z = 0.25; th.castShadow = true; tp.add(th);
  handFingers.push(tp);
  return g;
}
function curl(k) {
  if (handGLB) { handGLB.fist.visible = k > 0.5; handGLB.open.visible = k <= 0.5; return; }
  handFingers.forEach((f, i) => { f.rotation.x = (i === 4 ? 0.6 : 1.25) * k; });
}
/** T5 CR-05: the dice/hand GLBs live in assets/life/ — not in the boot path either. preloadDice() requests nothing; the first
 * hold/throw starts the download (that throw uses the procedural die and hand) and later throws use the GLBs. */
export async function preloadDice(onProgress) {
  try { if (onProgress) onProgress(1, { done: 0, total: 0, failed: 0 }); } catch (e) { console.error(e); }
}
let diceReq = false, diceStale = false;
function ensureDiceModels() {
  if (diceReq) return; diceReq = true;
  Promise.all(['hand', 'hand_closed', 'die'].map((n) => loadGLB(modelUrl('life', n)).catch(() => null))).then((r) => { if (r.some(Boolean)) diceStale = true; });
}
/** rebuild dice + hand from the GLBs once they arrived (never while they are on screen) */
function refreshDice() {
  if (!diceStale || holding || diceObjs.some((d) => d.visible) || (hand && hand.visible)) return;
  diceStale = false;
  const glbDie = ready.has(modelUrl('life', 'die'));
  for (const d of diceObjs) scene.remove(d); diceObjs = [];
  if (glbDie && dieGeo) { dieGeo.dispose(); for (const m of dieMats) { m.map && m.map.dispose(); m.dispose(); } dieGeo = null; dieMats = null; } // procedural die no longer used (CR-17)
  if (hand) { scene.remove(hand); if (!handGLB) disposeTree(hand); hand = null; handFingers = []; handGLB = false; }
}

function throwFrame() {
  const P = pawn ? pawn.position.clone() : new THREE.Vector3();
  const inward = new THREE.Vector3(-P.x, 0, -P.z); if (inward.lengthSq() < 0.01) inward.set(0, 0, -1); inward.normalize();
  const side = new THREE.Vector3(inward.z, 0, -inward.x);
  const land = P.clone().addScaledVector(inward, 2.0); land.y = 0.12 + DIE / 2;
  const start = land.clone().addScaledVector(inward, -3.2).add(new THREE.Vector3(0, 3.3, 0));
  return { P, inward, side, land, start };
}
function placeHand(f, t, shake = 0) {
  if (!hand) hand = makeHand();
  hand.visible = true;
  const pos = f.start.clone().add(new THREE.Vector3(0, 0.55, 0)).addScaledVector(f.inward, -0.35);
  hand.position.copy(pos);
  hand.position.x += Math.sin(t * 38) * shake * 0.18; hand.position.y += Math.cos(t * 31) * shake * 0.12;
  hand.lookAt(pos.clone().add(f.inward)); hand.rotateX(0.55 + Math.sin(t * 30) * shake * 0.15);
}
function diceInHand(f, t) {
  diceObjs.forEach((d, i) => {
    d.visible = true; d.scale.setScalar(1);
    d.position.copy(f.start).addScaledVector(f.side, (i - (diceObjs.length - 1) / 2) * 0.38);
    d.position.y -= 0.05; d.rotation.set(t * 9 + i, t * 7 + i * 2, t * 5);
  });
}
/** Touch/mouse hold: the hand comes in and shakes the dice until throwDice() is called. */
export function holdDice(count = 2) {
  if (holding || reduced) return;
  ensureDiceModels(); refreshDice();
  holding = true; holdT0 = performance.now();
  while (diceObjs.length < count) diceObjs.push(makeDie());
  clearTimeout(diceHideT);
  const f = throwFrame(); focusOn(f.land);
  const step = () => {
    if (!holding) return;
    const t = (performance.now() - holdT0) / 1000;
    placeHand(f, t, 1); curl(1); diceInHand(f, t);
    wake(300); requestAnimationFrame(step);
  };
  step();
}
export function cancelHold() { holding = false; if (hand) hand.visible = false; diceObjs.forEach((d) => { d.visible = false; }); invalidate(); }

/**
 * Throw dice that land showing exactly `faces` (array of 1..6). opts {held, onBounce(i), turbo}. Resolves when settled.
 */
export async function throwDice(faces, opts = {}) {
  faces = (faces || []).map((n) => Math.max(1, Math.min(6, n | 0)));
  turnMs = 0; ensureDiceModels(); refreshDice();
  while (diceObjs.length < faces.length) diceObjs.push(makeDie());
  diceObjs.forEach((d, i) => { d.visible = i < faces.length; });
  const dice = diceObjs.slice(0, faces.length);
  clearTimeout(diceHideT);
  const f = throwFrame(); focusOn(f.land);
  const wasHeld = holding; holding = false;
  if (reduced) { // T5 §7.2: no hand; the dice appear already showing their faces (150 ms), stay 600 ms, then hide
    if (hand) hand.visible = false;
    dice.forEach((d, i) => { d.visible = true; d.quaternion.copy(faceUpQuat(faces[i], Math.atan2(f.inward.x, f.inward.z))); d.position.copy(f.land).addScaledVector(f.side, (i - (dice.length - 1) / 2) * (DIE * 1.45)); d.position.y = DIE / 2 + 0.12; d.scale.setScalar(0.01); });
    if (opts.onBounce) { try { opts.onBounce(1); } catch (e) { console.error(e); } }
    await tween(150, (p) => dice.forEach((d) => d.scale.setScalar(Math.max(0.01, p))), 'dice');
    prefetchLifeIdle();
    invalidate(); clearTimeout(diceHideT); diceHideT = setTimeout(() => { dice.forEach((d) => { d.visible = false; d.scale.setScalar(1); }); invalidate(); }, 600);
    return faces;
  }
  // 1) the hand swoops in (skipped when the player was already holding) and shakes — total throw ≤ 1200 ms (T5 §4.3)
  if (!wasHeld) {
    const from = f.start.clone().add(new THREE.Vector3(0, 5, 0)).addScaledVector(f.inward, -5);
    await tween(D(180), (p) => { placeHand(f, p, 0); curl(1); const e = 1 - Math.pow(1 - p, 3); hand.position.lerpVectors(from, hand.position, e); diceInHand(f, p); hand.visible = true; }, 'dice');
    await tween(D(opts.held ? 80 : 220), (p) => { placeHand(f, p * 2, 1); curl(1); diceInHand(f, p * 2); }, 'dice');
  }
  // 2) release: fingers open, dice fly in an arc, bounce twice and roll to their faces
  const yaw = () => (Math.random() - 0.5) * 0.9;
  const finals = dice.map((d, i) => ({
    q: faceUpQuat(faces[i], Math.atan2(f.inward.x, f.inward.z) + yaw()),
    land: f.land.clone().addScaledVector(f.side, (i - (dice.length - 1) / 2) * (DIE * 1.45)).addScaledVector(f.inward, (Math.random() - 0.5) * 0.35),
    from: dice[i].position.clone(),
    ax: new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.3, Math.random() - 0.5).normalize(),
    spin: Math.PI * (4 + Math.floor(Math.random() * 3)) + Math.random(),
    q0: dice[i].quaternion.clone(),
  }));
  const T = D(800);
  const handFrom = hand ? hand.position.clone() : null;
  let bounced = [0, 0];
  const yAt = (u, h0) => {
    // flight 0..0.5 (parabola from start height to floor), bounce 0.5..0.72 (h .42), bounce 0.72..0.88 (h .12), settle
    const fl = DIE / 2 + 0.12;
    if (u < 0.5) { const t = u / 0.5; return h0 + (fl - h0) * t + Math.sin(t * Math.PI) * 0.9; }
    if (u < 0.72) { const t = (u - 0.5) / 0.22; return fl + Math.sin(t * Math.PI) * 0.42; }
    if (u < 0.88) { const t = (u - 0.72) / 0.16; return fl + Math.sin(t * Math.PI) * 0.12; }
    return fl;
  };
  await tween(T, (u) => {
    if (hand) { curl(Math.max(0, 1 - u * 5)); hand.position.lerpVectors(handFrom, handFrom.clone().add(new THREE.Vector3(0, 3.5, 0)).addScaledVector(f.inward, -4), Math.min(1, u * 1.6)); if (u > 0.6) hand.visible = false; }
    dice.forEach((d, i) => {
      const F = finals[i];
      const ex = 1 - Math.pow(1 - Math.min(1, u / 0.95), 2.2); // horizontal: fast then slow (roll out)
      d.position.lerpVectors(F.from, F.land, ex);
      d.position.y = yAt(u, F.from.y);
      // rotation decays to exactly the final quaternion (angle → 0 at u = 1)
      const left = Math.pow(1 - u, 1.7) * F.spin;
      d.quaternion.copy(F.q).multiply(new THREE.Quaternion().setFromAxisAngle(F.ax, left));
    });
    const hit = u >= 0.5 ? (u >= 0.72 ? 2 : 1) : 0;
    if (hit > bounced[0]) { bounced[0] = hit; if (opts.onBounce) opts.onBounce(hit); if (hit === 1) shake(0.12, 220); }
  }, 'dice');
  dice.forEach((d, i) => { d.quaternion.copy(finals[i].q); d.position.copy(finals[i].land); d.position.y = DIE / 2 + 0.12; });
  if (hand) hand.visible = false;
  if (faces.length === 2 && faces[0] === faces[1]) {
    const mid = finals[0].land.clone().lerp(finals[1].land, 0.5);
    particlesAt(mid, nPart(14), { tex: star(), color: '#ffffff', size: 0.5, spread: 1.2, up: 2.2, dur: MOTION.sparkle, additive: true, y: 0.4 });
    showLabel('דאבל!', 'gold', mid.clone().add(new THREE.Vector3(0, 1.6, 0)), { w: 4, h: 0.5, rise: 1.2, dur: 1500 });
  }
  invalidate();
  diceHideT = setTimeout(() => hideDice(), 2600 * speed + 400);
  prefetchLifeIdle();   // after the first roll: the remaining life models, one by one at idle (m-9)
  return faces;
}
export function hideDice() {
  const ds = diceObjs.filter((d) => d.visible); if (!ds.length) return;
  tween(D(300), (p) => ds.forEach((d) => d.scale.setScalar(Math.max(0.001, 1 - p)))).then(() => ds.forEach((d) => { d.visible = false; d.scale.setScalar(1); }));
}
function particlesAt(pos, n, o) {
  const s0 = o.s0 || 1;
  const mat = new THREE.SpriteMaterial({ map: o.tex, color: o.color, transparent: true, depthWrite: false, blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  const ps = [];
  for (let i = 0; i < n; i++) { const sp = new THREE.Sprite(mat); ps.push({ sp, a: Math.random() * 6.28, r: (0.3 + Math.random() * 0.9) * o.spread * s0, h: Math.random(), v: 0.6 + Math.random() * 0.8 }); sp.position.copy(pos); sp.scale.setScalar(o.size); fxGroup.add(sp); }
  return tween(D(o.dur), (p) => {
    for (const q of ps) {
      const rr = q.r * (0.3 + p * 0.9);
      q.sp.position.set(pos.x + Math.cos(q.a) * rr, pos.y + (o.y || 0) + q.h * 0.4 + p * o.up * q.v * s0, pos.z + Math.sin(q.a) * rr);
      q.sp.material.opacity = 1 - p;
      q.sp.scale.setScalar(o.size * (0.6 + p * 0.9) * (o.additive ? 0.7 + Math.sin((p * 10 + q.h * 6)) * 0.3 : 1));
    }
  }).then(() => { for (const q of ps) fxGroup.remove(q.sp); mat.dispose(); });
}

/* ============================================================ T5 §6.1: tap an asset → bus 'city:pick' + onPick callbacks */
const raycaster = new THREE.Raycaster(); raycaster.layers.set(1); // proxies live on layer 1: the camera (layer 0) never draws them
const ndc = new THREE.Vector2();
/** key of the city item under a screen point: raycast the proxies, else the nearest projected centre within 22 px (44 px target). */
export function pickAt(cx, cy) {
  try {
    if (!renderer || !city.size) return null;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    // 1) the first pick proxy under the point (bounding box × 1.15, layer 1) — §6.1
    camera.updateMatrixWorld(); raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(pickGroup.children, false)[0];
    if (hit && hit.object.userData.key && city.has(hit.object.userData.key)) return hit.object.userData.key;
    // 2) the ray missed: the nearest projected centre within 22 px (small / far items still get a 44 px target)
    let best = null, bd = 22.5 * 22.5;
    for (const k of city.keys()) { const p = project(k); const d = (p.x - cx) ** 2 + (p.y - cy) ** 2; if (d <= bd) { bd = d; best = k; } }
    return best;
  } catch (e) { console.warn('[scene] pickAt', e); return null; }
}
/** wave 1 (B1 G5): index of the board tile under a screen point (raycast the instanced tile frames), else null. */
const tileRay = new THREE.Raycaster();
export function tileAt(cx, cy) {
  try {
    if (!renderer || !tileFrames) return null;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    camera.updateMatrixWorld(); tileRay.setFromCamera(ndc, camera);
    const hit = tileRay.intersectObject(tileFrames, false)[0];
    return hit && hit.instanceId != null ? hit.instanceId : null;
  } catch (e) { console.warn('[scene] tileAt', e); return null; }
}
/** onTilePick(cb) → unsubscribe; cb(tileIndex, {x, y}) on a tap on a board tile that is not a city item (same tap rule as onPick). */
export function onTilePick(cb) { if (typeof cb !== 'function') return () => {}; tileCbs.add(cb); return () => tileCbs.delete(cb); }
function emitTile(i, x, y) {
  for (const f of [...tileCbs]) { try { f(i, { x, y }); } catch (e) { console.error(e); } }
  try { bus.emit('tile:pick', { index: i, x, y, source: '3d' }); } catch (e) { console.error(e); }
}
/** onPick(cb) → unsubscribe; cb(key, {x, y}) on a tap (one pointer, < 8 px, < 350 ms; drags/pinches/orbits never pick). */
export function onPick(cb) { if (typeof cb !== 'function') return () => {}; pickCbs.add(cb); return () => pickCbs.delete(cb); }
function emitPick(key, x, y) {
  for (const f of [...pickCbs]) { try { f(key, { x, y }); } catch (e) { console.error(e); } }
  try { bus.emit('city:pick', { key, x, y, source: '3d' }); } catch (e) { console.error(e); }
}
function initPick(canvas) {
  const down = new Map(); let multi = false, hoverRaf = 0, hx = 0, hy = 0;
  const fine = matchMedia('(pointer:fine)').matches;
  const on = (ev, f) => { canvas.addEventListener(ev, f, { passive: true }); onPtr.push([canvas, ev, f]); };
  on('pointerdown', (e) => { down.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() }); if (down.size > 1) multi = true; });
  on('pointerup', (e) => {
    const d = down.get(e.pointerId); down.delete(e.pointerId);
    const was = multi; if (!down.size) multi = false;
    if (!d || was || e.button > 0) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) >= 8 || performance.now() - d.t >= 350) return;
    const key = pickAt(e.clientX, e.clientY); if (key) { emitPick(key, e.clientX, e.clientY); return; }
    const t = tileAt(e.clientX, e.clientY); if (t != null) emitTile(t, e.clientX, e.clientY);
  });
  on('pointercancel', (e) => { down.delete(e.pointerId); if (!down.size) multi = false; });
  if (fine) on('pointermove', (e) => {
    if (down.size) return; hx = e.clientX; hy = e.clientY; if (hoverRaf) return;
    hoverRaf = requestAnimationFrame(() => {
      hoverRaf = 0; if (paused) return; const k = pickAt(hx, hy);
      if (k !== hoverKey) { hoverKey = k; syncKit(); }
      canvas.style.cursor = k || (tileCbs.size && tileAt(hx, hy) != null) ? 'pointer' : '';
    });
  });
}

/* ============================================================ T5 §8.5: measuring */
function texBytes() {
  const seen = new Set(); let b = 0;
  const add = (t) => { if (!t || seen.has(t)) return; seen.add(t); const im = t.image || {}; const w = im.width || (t.source && t.source.data && t.source.data.width) || 0, h = im.height || 0; b += w * h * 4 * (t.generateMipmaps !== false && !t.isRenderTargetTexture ? 1.33 : 1); };
  scene.traverse((o) => { for (const m of [].concat(o.material || [])) { if (!m) continue; for (const k of ['map', 'emissiveMap', 'normalMap', 'alphaMap', 'roughnessMap', 'metalnessMap']) add(m[k]); } });
  if (scene.environment) { const t = scene.environment; b += (t.image && t.image.width ? t.image.width * t.image.height * 8 : 0); }
  if (renderer.shadowMap.enabled) b += sun.shadow.mapSize.x * sun.shadow.mapSize.y * 4;
  return b;
}
/** perfStats() → {calls, triangles, geos, textures, texMB, dpr, tier, framesRendered, lastTurnMs, fps:{median,p95,samples}, programs, city} */
export function perfStats() {
  const r = renderer.info; const s = [...fpsBuf].sort((a, b) => a - b);
  const q = (f) => (s.length ? s[Math.min(s.length - 1, Math.floor(s.length * f))] : null);
  return { calls: r.render.calls, triangles: r.render.triangles, geos: r.memory.geometries, textures: r.memory.textures, texMB: +(texBytes() / 1048576).toFixed(1),
    dpr: renderer.getPixelRatio(), tier, lowPower, shadows: renderer.shadowMap.enabled, antialias: !!renderer.getContextAttributes()?.antialias, framesRendered, lastTurnMs: Math.round(turnMs),
    fps: { median: q(0.5) ? +(1000 / q(0.5)).toFixed(1) : null, p95: q(0.95) ? +q(0.95).toFixed(1) : null, samples: s.length }, programs: (r.programs || []).length, city: city.size,
    decor: { energyFlow: { ...energyFlow }, ticker: tickerDecor ? { call: tickerDecor.call, ph: tickerDecor.ph } : null, floodlights: floodState && theme && theme.decor === 'floodlights' ? { ...floodState } : null,
      globe: globeDecor && theme && theme.decor === 'globe' ? { districts: Object.keys(globeDecor.districts).length, arcs: globeDecor.n, red: globeDecor.red, self: [...globeDecor.self], dim: [...globeDecor.dim] } : null,
      servers: cloudDecor && theme && theme.decor === 'servers' ? { dots: cloudDecor.shown, max: cloudDecor.N, rot: Math.round(cloudDecor.rot * 1000) / 1000 } : null,
      tower: hqDecor && theme && theme.decor === 'tower' ? { cables: hqDecor.n, red: hqDecor.red, fenced: hqDecor.fenced, keys: hqDecor.cables.children.map((c) => c.userData.key) } : null,
      silos: siloDecor && theme && theme.decor === 'silos' ? { ...siloDecor } : null,
      ...(decor1420 && theme && theme.decor === decor1420.kind ? { [decor1420.kind]: Object.fromEntries(Object.entries(decor1420).filter(([k]) => k !== 'clouds')) } : {}) },   // w14 columns / w17 labs / w18 lighthouse (+ storm) / w19 bell / w20 screens   // w9 pulses / w10 ribbon (tests)
    paused, hidden: pageHidden, reduced, damping: !!(controls && controls.enableDamping), shaking: performance.now() < shakeUntil, fx: fxGroup.children.length,
    kit: kit ? { ...Object.fromEntries(Object.entries(kit.meshes).map(([k, m]) => [k, m.visible ? m.count : 0])), sprites: kit.group.children.filter((o) => o.isSprite).length, rimColor: '#' + kit.meshes.rim.material.color.getHexString() } : null,
    shader: { checked: flatChecked, ok: flatOk }, glb: [...ready.keys()] };
}
function perfOverlay() {
  perfEl = document.createElement('div'); perfEl.setAttribute('aria-hidden', 'true');
  perfEl.style.cssText = 'position:fixed;top:4px;inset-inline-start:4px;z-index:200;background:rgba(0,0,0,.72);color:#fff;font:12px/1.35 monospace;padding:4px 6px;border-radius:6px;pointer-events:none;direction:ltr;white-space:pre';
  document.body.appendChild(perfEl);
  perfTimer = setInterval(() => { try { const p = perfStats(); perfEl.textContent = `${p.tier} dpr ${p.dpr} calls ${p.calls} tris ${p.triangles}\ntex ${p.texMB}MB geo ${p.geos} frames ${p.framesRendered}\nfps ${p.fps.median} p95 ${p.fps.p95}ms turn ${p.lastTurnMs}`; } catch (e) { /* ignore */ } }, 1000);
  // governor test hook (?perf=1 only): feed fake active-frame deltas
  window.__rrPerfInject = (ms = 50, n = 90) => { const t = performance.now(); for (let i = 0; i < n; i++) govern(ms, t + i); return tier; };
  window.__rrPerfRun = perfRun;
}
/** scripted 10 s run (?perf=1): overview + 360° orbit, the 24-item mixed-level city, one level-up, one purchase → fps stats */
export async function perfRun(ms = 10000) {
  const was = camMode; setCameraMode('overview'); fpsBuf = [];
  const keep = [...city.keys()];
  const lv = fixtureLevels(24); const models = Object.values((world && world.models) || {}).filter(Boolean);
  lv.forEach((level, i) => spawn('perf' + i, models[i % models.length] || 'business', { silent: true, level }));
  const t0 = performance.now(); const sph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  let lvUp = false, buy = false;
  await tween(ms, (p) => {
    sph.theta += 0.02; camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sph)); camera.lookAt(controls.target);
    if (!lvUp && p > 0.3) { lvUp = true; setLevel('perf0', { kind: 'biz', n: 1, type: 'coffee' }, { animate: true }); }
    if (!buy && p > 0.6) { buy = true; spawn('perfBuy', models[0] || 'business', { label: '-₪1', color: 'red' }); }
  });
  const out = perfStats();
  for (const k of [...city.keys()]) if (!keep.includes(k)) { dropObj(city.get(k).obj); city.delete(k); }
  relayout(false); setCameraMode(was);
  return { ms: Math.round(performance.now() - t0), ...out.fps, calls: out.calls, tier: out.tier };
}
/* ---------- review M-2: one guarded check of the shared flatten shader, after its link has finished (no boot-path wait) */
let flatChecked = false, flatOk = null;
function checkFlatShader() {
  if (flatChecked || !renderer) return;
  try {
    const gl = renderer.getContext(); const progs = (renderer.info.programs || []).filter((p) => String(p.cacheKey || '').includes(FLAT_KEY));
    if (!progs.length) return;                       // no flattened model drawn yet: try again on a later frame
    flatChecked = true;
    const bad = progs.filter((p) => p.program && gl.getProgramParameter(p.program, gl.LINK_STATUS) === false);
    flatOk = !bad.length;
    if (bad.length) {
      console.error('[render] the flattened-model shader failed to link; falling back to plain materials', gl.getProgramInfoLog(bad[0].program));
      try { (window.__rrErrors = window.__rrErrors || []).push({ msg: 'flat_shader_link', where: 'scene', at: Date.now() }); } catch (e) { /* ignore */ }
      flatFallback(); invalidate();
    }
  } catch (e) { console.warn('[render] shader check', e); }
}
/** debug / tests: the shader check state; `fail` simulates a link failure (the fallback path) */
export function shaderCheck({ fail = false } = {}) { if (fail) { flatChecked = true; flatOk = false; flatFallback(); invalidate(); } return { checked: flatChecked, ok: flatOk }; }
/** debug / tests (outside SCENE_API): pick-proxy screen rects {key: [x0, y0, x1, y1]} and a board tile's screen point */
export function pickRects() {
  const out = {}; const r = renderer.domElement.getBoundingClientRect(); const v = new THREE.Vector3(); camera.updateMatrixWorld();
  for (const px of pickGroup.children) {
    if (!city.has(px.userData.key)) continue; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const sx of [-0.5, 0.5]) for (const sy of [-0.5, 0.5]) for (const sz of [-0.5, 0.5]) { v.set(sx, sy, sz).applyMatrix4(px.matrixWorld).project(camera); const X = r.left + ((v.x + 1) / 2) * r.width, Y = r.top + ((1 - v.y) / 2) * r.height; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
    out[px.userData.key] = [x0, y0, x1, y1];
  }
  return out;
}
export function itemPose(key) { const it = city.get(key); if (!it) return null; const o = it.obj; return { y: +o.position.y.toFixed(3), s: +o.scale.x.toFixed(3), rest: +sOf(it).toFixed(3), restY: CITY_Y, fallback: !!o.userData.fallbackOf, inScene: o.parent === cityGroup }; }
export function projectTile(i) { const p = tilePos(i); p.project(camera); const r = renderer.domElement.getBoundingClientRect(); return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height }; }
/** debug / tests (outside SCENE_API): the pawn on screen now — its foot, its head and its pixel height (auto camera e2e) */
export function pawnScreen() {
  if (!pawn || !renderer) return null;
  const r = renderer.domElement.getBoundingClientRect(); const v = new THREE.Vector3(); camera.updateMatrixWorld();
  const at = (y) => { v.set(pawn.position.x, y, pawn.position.z).project(camera); return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height, front: v.z < 1 }; };
  const foot = at(0.26), head = at(AUTO_CAM.tokenTop), mid = at(1.3);
  return { foot, head, mid, px: Math.hypot(head.x - foot.x, head.y - foot.y) };
}
/** debug (outside SCENE_API): approximate draw calls per group — visible renderables inside the camera frustum */
export function perfBreakdown() {
  const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const groups = { world: worldGroup, city: cityGroup, fx: fxGroup, kit: kit && kit.group, labels: labelGroup, other: null }; const out = {};
  const seen = new Set();
  for (const [k, g] of Object.entries(groups)) {
    if (!g) continue; let n = 0; const names = {};
    g.traverseVisible((o) => { if (!(o.isMesh || o.isSprite || o.isPoints)) return; seen.add(o); if (o.frustumCulled && !o.isInstancedMesh && !fr.intersectsObject(o)) return; const c = Array.isArray(o.material) ? o.material.length : 1; n += c; const nm = (o.name || o.parent?.name || o.type).slice(0, 24); names[nm] = (names[nm] || 0) + c; });
    out[k] = { n, top: Object.entries(names).sort((a, b) => b[1] - a[1]).slice(0, 8) };
  }
  let other = 0; scene.traverseVisible((o) => { if ((o.isMesh || o.isSprite || o.isPoints) && !seen.has(o)) other++; }); out.other = other;
  return out;
}
