// מסלול חיים · view3d — the STAGE of the room environments (`home-room`, `flat-first`): the same thing stage.js is for the
// shop street, for a place that is one room. Same API, same rule (CONTRACT-scene.md §1): it DRAWS a SceneView and REPORTS
// which entry of SceneView.actions the player chose — it never sees the game state, computes nothing and decides nothing.
//
//   const st = createStage(host, { env: 'home-room', background, variant, hero, cast, quality, reducedMotion, intro, start,
//                                  base, onAction, onSay, onLost, onTier });
//   await st.ready;  st.sync(view, flow);  await st.enter();  await st.exit();  st.dispose();
//
// The environment is data (env-home.js, env-flat.js → room-env.js). What differs from the street stage:
//   • one zone: the room. The camera stands outside the missing south wall, looks in from the doorway side and follows the
//     character sideways; in a conversation it frames the two people from the side.
//   • the other person (a parent, a friend) is optional: there when the view's cast has one. They stand at their spot, turn
//     their head to the player, talk and listen in a conversation, can sit down where the room gives them a seat
//     (`cast[0].pose === 'sit'`), and a friend waves once.
//   • an anchor with a `seat` sits the player down (the desk chair, the edge of the bed, a chair at the table); walking
//     anywhere gets up first. The way to a seat and back is the only place where the character steps over the collision
//     rectangles — one planned step, from the anchor's own standing spot.
// Input is accepted only while phase === 'play' and the flow is 'scene-active'. A point is used only from where the
// character can stand next to it: within its range AND with a straight walkable line to its standing spot.
import * as THREE from 'three';
import { TIERS, autoTier, probeWebGL, stepDown, envOf } from './quality.js';
import { loadCast, heroCast, CAST, WORLD_TINT, disposeObject, createRig, cloneCharacter } from './character.js';
import { greyOf } from '../content/aging.js';
import { createAnimator } from './anim.js';
import { createNav } from './nav.js';
import { createMaterials, disposeKit } from './kit.js';
import { buildRoom, roomNav, roomProps, loadRoomProp, roomItems, footRect } from './room-env.js';
import { createTapGuard } from './tap-guard.js';   // [life-env3] a tap lands on the marker it was aimed at
import { createSeatPose } from './seat-pose.js';
import { recolour } from './extras.js';   // [life-env3] people who are only there: recoloured second bodies of a loaded model   // [life-env3] the arms and the facing of a seated person

/** The environments this stage finds by itself, by `place.env`: [module, export]. [life-env3] The module is fetched when the stage opens (boot) — a place
 *  that arrives as data (opts.def) downloads neither of them (20 KB less for the work and Lisbon environments, 9–11 KB less for a room). */
export const ROOM_ENVS = Object.freeze({ 'home-room': Object.freeze(['./env-home.js', 'HOME']), 'flat-first': Object.freeze(['./env-flat.js', 'FLAT']) });
const ICON = { talk: '💬', inspect: '🔍', paper: '📄', offer: '🤝', consult: '📞', exit: '🚪' };
const LOAD_TIMEOUT_MS = 25000, INTRO_S = 1.3, EXIT_S = 0.9, CAM_S = 0.7, ADAPT_AFTER_MS = 3000, ADAPT_BAD_MS = 50;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
const el = (tag, cls, attrs) => { const e = document.createElement(tag); if (cls) e.className = cls; if (attrs) for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };

export function createStage(host, opts = {}) {
  const O = { base: '', quality: 'auto', reducedMotion: 'auto', intro: true, start: null, env: 'home-room', background: null, variant: null, cast: null, hero: 'hero-n', onAction: null, onSay: null, onLost: null, onTier: null, ...opts };
  let DEF = O.def || null; const envId = DEF ? DEF.id : (ROOM_ENVS[O.env] ? O.env : 'home-room');   // [life-env2] an environment that is not one of the two above arrives as data (opts.def: env-cafe.js, env-meet.js, env-office.js, env-lisbon.js) — its module is fetched by the caller, never by this file
  const S = { status: 'loading', reason: null, phase: 'loading', tier: null, gl: null, disposed: false, paused: false, hidden: false, off: false, reduced: false, zone: 'in', cam: 'room',
    flow: null, view: null, pending: null, goal: null, seat: null, keys: new Set(), recoveries: 0, replans: 0, fired: 0, refused: 0, renders: 0, lost: false, load: { ms: 0, bytes: 0, firstFrameMs: 0 }, autoStepped: 0, waved: false, top: false };
  let extras = [];   // [life-env3]
  let renderer = null, canvas = null, scene = null, camera = null, lights = null, mats = null, env = null, nav = null, floor = null, model = null, dress = null;
  let clips = null, hero = null, npc = null, ring = null, blobTex = null, raf = 0, last = 0, camAnim = null, beat = null, sayT = null, npcWant = null, npcLoading = false;
  const frames = []; let adaptT = 0, lastInfo = { calls: 0, triangles: 0 }, t0 = performance.now(), loadToken = { aborted: false };
  const points = new Map(); let pointSig = '', prev = null;
  const mql = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const _v = new THREE.Vector3(), _w = new THREE.Vector3(), ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  /* ---------------------------------------------------------------- DOM (the classes of the street stage: css/lifesim-3d.css) */
  host.classList.add('s3'); host.dataset.status = 'loading'; host.dataset.phase = 'loading'; host.dataset.env = envId; host.dataset.zone = 'in';
  const stageEl = el('div', 's3-stage');
  const pointsEl = el('div', 's3-points', { role: 'group', 'aria-label': 'נקודות בסצנה. כל הפעולות נמצאות גם ברשימת הפעולות שמתחת לסצנה.' });
  const nameEl = el('p', 's3-name'); nameEl.hidden = true;
  const capEl = el('p', 's3-caption', { role: 'status', 'aria-live': 'polite' });
  const loadEl = el('div', 's3-load', { role: 'status' }); loadEl.innerHTML = '<p class="s3-load-text"></p><div class="v3-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="טעינת הסצנה"><i></i></div>';
  const moreEl = el('button', 's3-more', { type: 'button', 'aria-expanded': 'false', 'aria-controls': 's3Menu' }); moreEl.hidden = true;
  const menuEl = el('div', 's3-menu', { id: 's3Menu', role: 'group', 'aria-label': 'פעולות נוספות בסצנה' }); menuEl.hidden = true; let menuSig = '';
  moreEl.addEventListener('click', (e) => { e.preventDefault(); const open = menuEl.hidden; menuEl.hidden = !open; moreEl.setAttribute('aria-expanded', String(open)); if (open && menuEl.firstChild) menuEl.firstChild.focus({ preventScroll: true }); });
  host.append(stageEl, pointsEl, moreEl, menuEl, nameEl, capEl, loadEl);
  const guard = createTapGuard(host, { points: () => points.values(), use: (id) => usePoint(id, 'tap') });   // [life-env3]
  const setLoad = (text, f) => { loadEl.querySelector('.s3-load-text').textContent = text; const bar = loadEl.querySelector('.v3-bar'); if (f == null) bar.removeAttribute('aria-valuenow'); else { bar.setAttribute('aria-valuenow', String(Math.round(f * 100))); bar.firstChild.style.width = Math.round(f * 100) + '%'; } bar.classList.toggle('v3-bar-busy', f == null); };
  let capT = null;
  function caption(text, kind = '', ms = 0) { clearTimeout(capT); capEl.textContent = text || ''; capEl.dataset.kind = kind; capEl.hidden = !text; if (text && ms) capT = setTimeout(() => { if (capEl.textContent === text) hint(); }, ms); }
  function hint() { if (S.phase !== 'play' || S.flow !== 'scene-active') return caption(''); caption(DEF.HINT, 'hint'); }
  function setStatus(status, reason = null) { S.status = status; S.reason = reason; host.dataset.status = status; host.dataset.reason = reason || ''; loadEl.hidden = status !== 'loading'; }
  function setPhase(p) { S.phase = p; host.dataset.phase = p; refreshLock(); }
  const locked = () => S.phase !== 'play' || S.flow !== 'scene-active';
  function refreshLock() { const l = locked(); host.dataset.locked = l ? '1' : '0'; pointsEl.inert = l; if (l) { S.keys.clear(); moreEl.hidden = true; menuEl.hidden = true; menuSig = '~'; } }
  const reducedNow = () => (O.reducedMotion === 'auto' ? !!(mql && mql.matches) : !!O.reducedMotion);
  function applyReduced() { S.reduced = reducedNow(); host.dataset.motion = S.reduced ? 'reduce' : 'full'; for (const c of [hero, npc, ...extras]) if (c) c.anim.setAmbient(S.reduced ? 0 : 1); S.dirty = true; }

  /* ---------------------------------------------------------------- renderer, scene, lights (the shop's inside light) */
  function buildRenderer() {
    const tier = TIERS[S.tier], A = DEF.LIGHT;
    canvas = el('canvas', 's3-canvas', { tabindex: '0', role: 'application', 'aria-label': 'הסצנה בתלת־ממד. חיצים או WASD — ללכת; Enter — להשתמש בנקודה הקרובה. כל הפעולות נמצאות גם ברשימה שמתחת.' });
    stageEl.append(canvas);
    renderer = new THREE.WebGLRenderer({ canvas, antialias: tier.antialias, alpha: false, powerPreference: 'high-performance', stencil: false });
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = A.exposure;
    renderer.shadowMap.enabled = tier.shadow > 0; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, tier.pixelRatio)); renderer.info.autoReset = false;
    canvas.addEventListener('webglcontextlost', onLost, false);
    canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', () => { down = null; });
    canvas.addEventListener('keydown', onKeyDown); canvas.addEventListener('keyup', onKeyUp); canvas.addEventListener('blur', () => S.keys.clear());
    scene = new THREE.Scene(); scene.background = new THREE.Color(A.bg); scene.fog = new THREE.Fog(A.fog == null ? A.bg : A.fog, A.fogNear || 22, A.fogFar || 46);   // [life-env2] LIGHT.fog / fogNear / fogFar
    camera = new THREE.PerspectiveCamera(30, 1, 0.3, 80);
    const hemi = new THREE.HemisphereLight(A.hemi[0], A.hemi[1], A.hemi[2]), key = new THREE.DirectionalLight(A.key[0], A.key[1]), fill = new THREE.DirectionalLight(A.fill[0], A.fill[1]);
    key.castShadow = tier.shadow > 0; if (tier.shadow) key.shadow.mapSize.set(tier.shadow, tier.shadow);
    key.shadow.bias = -0.0005; key.shadow.normalBias = 0.04; key.shadow.radius = Math.max(1.5, 4 * (tier.shadow || 1024) / 1024 * 5 / (A.shadow || 5));   // [life-env3] the same softness on the floor on every tier and in every place (blur in texels ∝ map size ÷ box size)
    const sc = key.shadow.camera, c = [0, 0, -DEF.SIZE.d / 2], sh = A.shadow || 5; sc.left = -sh; sc.right = sh; sc.top = sh; sc.bottom = -sh;   // [life-env2] LIGHT.shadow: half the side of the shadow box (a street is wider than a room) sc.near = 1; sc.far = 26;
    for (const [l, p] of [[key, A.key[2]], [fill, A.fill[2]]]) { l.target.position.set(c[0], c[1], c[2]); l.position.set(p[0] + c[0], p[1], p[2] + c[2]); }
    scene.add(hemi, key, key.target, fill, fill.target); key.target.updateMatrixWorld(); fill.target.updateMatrixWorld(); lights = { hemi, key, fill };
    host.dataset.light = A.name || 'interior';   // [life-env2] LIGHT.name
  }
  function resize() {
    if (!renderer) return; const w = Math.max(1, stageEl.clientWidth), h = Math.max(1, stageEl.clientHeight);
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    if (!camAnim) placeCamera(frameOf(S.cam)); S.dirty = true;
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => resize()) : null; if (ro) ro.observe(host);
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => { S.off = !es[es.length - 1].isIntersecting; if (S.off) stop(); else { S.dirty = true; start(); } }) : null; if (io) io.observe(host);

  /* ---------------------------------------------------------------- camera: fixed frames, always inside CAMERA_BOX (south of the room) */
  function frameOf(name) {
    const B = DEF.CAMERA_BOX, a = camera.aspect;
    if (S.free) return S.free;   // [life-env3] QA only (debug.look)
    if (S.top) { const c = new THREE.Vector3(0, 0, -DEF.SIZE.d / 2); return { pos: new THREE.Vector3(0, Math.max(13, DEF.SIZE.w * 2.2), -DEF.SIZE.d / 2 + 0.01), target: c, fov: 30 }; }   // QA only: the plan of the room
    let C = DEF.CAMERAS[name] || DEF.CAMERAS.room, target;
    if (name === 'talk' && hero && npc) {
      // the two people seen across the line between them (both faces, nobody's back), from the south: when one stands north
      // of the other the camera goes to the side — the side away from the nearer wall
      const h = hero.anim.position, n = npc.anim.position, mx = (h.x + n.x) / 2, mz = (h.z + n.z) / 2, dx = n.x - h.x, dz = n.z - h.z, l = Math.hypot(dx, dz) || 1;
      let px = -dz / l, pz = dx / l; if (pz < 0) { px = -px; pz = -pz; } if (pz < 0.5) px = Math.abs(px) * (mx > 0 ? -1 : 1);
      const k = Math.abs(C.dir[0]) / 0.5;
      target = new THREE.Vector3(mx, 1.1, mz); C = { ...C, dir: [px * k * 0.8, C.dir[1], pz * 0.6 + C.dir[2] * 0.7], w: Math.max(C.w, l * 0.5 + 0.9), inside: true };
    } else { if (name === 'talk') C = DEF.CAMERAS.room; target = new THREE.Vector3(...C.target); if (C.follow && hero) target.x += clamp(hero.anim.position.x * C.follow, -C.followMax, C.followMax); }
    const vf = C.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * a); let d = Math.max(C.w / Math.tan(hf / 2), C.h / Math.tan(vf / 2));
    // [life-env3] the room frame is composed for the picture's own shape: on a narrow (phone) picture — or always, when the environment asks — the
    // camera stands where every piece of the place is inside the picture, above the caption line and under the name line
    if (name === 'room' && C.fit !== false && (a < 1.3 || (C.fit && C.fit.always))) { const f = fitRoom(C, a); if (f) { d = f.d; target = f.target.clone(); if (C.follow && hero) target.x += clamp(hero.anim.position.x * C.follow, -(f.pan), f.pan); } }
    const pos = new THREE.Vector3(...C.dir).normalize().multiplyScalar(d).add(target);
    pos.x = clamp(pos.x, B[0], B[3]); pos.y = clamp(pos.y, B[1], B[4]); pos.z = clamp(pos.z, B[2], B[5]);
    // a frame that looks in from the side stays in front of the opening: then no wall is ever between the camera and anyone in the room
    if (C.inside) pos.x = clamp(pos.x, -DEF.SIZE.w / 2 + 0.3, DEF.SIZE.w / 2 - 0.3);
    return { pos, target, fov: C.fov };
  }
  /** [life-env3] Where the room camera stands so that the whole place is in the picture: the footprint of every piece (floor and top), the
   *  top of the back wall and the environment's own points (CAMERAS.room.fit.pts) lie inside the picture less its margins (px: the name line and the
   *  markers above, the caption below). The direction of the camera is the environment's; its distance and its aim are solved here. Cached per picture size. */
  const fitCam = new THREE.PerspectiveCamera(30, 1, 0.3, 80); let fitMemo = null;
  function fitRoom(C, a) {
    const w = stageEl.clientWidth, h = stageEl.clientHeight, key = [w, h, dress ? dress.id : '', C.fov].join('|'); if (fitMemo && fitMemo.key === key) return fitMemo.f; if (w < 40 || h < 40 || !dress) return null;
    const F = C.fit || {}, M = F.margin || [10, 46, 10, 62], pts = [...(F.pts || [])], { w: W, d: D, h: H } = DEF.SIZE;
    if (F.items !== false) {
      for (const it of roomItems(DEF, dress)) { if (!it.foot || it.fit === false) continue; const r = footRect(it), top = (it.y || 0) + (it.tall || 0.85); for (const x of [r[0], r[2]]) for (const z of [r[1], r[3]]) pts.push([x, it.y || 0, z], [x, top, z]); }
      const wy = Math.min(H, F.wall || 2.25); pts.push([-W / 2, wy, -D], [W / 2, wy, -D], [-W / 2, 0, -D], [W / 2, 0, -D]);
    }
    if (!pts.length) return null;
    const dir = new THREE.Vector3(...C.dir).normalize(), target = new THREE.Vector3(...C.target), right = new THREE.Vector3(), up = new THREE.Vector3(), q = new THREE.Vector3();
    const x0 = -1 + 2 * M[0] / w, x1 = 1 - 2 * M[2] / w, y1 = 1 - 2 * M[1] / h, y0 = -1 + 2 * M[3] / h, th = Math.tan(C.fov * Math.PI / 360);
    let d = Math.max(C.w / (th * a), C.h / th); fitCam.fov = C.fov; fitCam.aspect = a; fitCam.updateProjectionMatrix();
    for (let i = 0; i < 14; i++) {
      fitCam.position.copy(dir).multiplyScalar(d).add(target); fitCam.up.set(0, 1, 0); fitCam.lookAt(target); fitCam.updateMatrixWorld(true);
      let ax = Infinity, bx = -Infinity, ay = Infinity, by = -Infinity; for (const p of pts) { q.set(p[0], p[1], p[2]).project(fitCam); ax = Math.min(ax, q.x); bx = Math.max(bx, q.x); ay = Math.min(ay, q.y); by = Math.max(by, q.y); }
      right.setFromMatrixColumn(fitCam.matrixWorld, 0); up.setFromMatrixColumn(fitCam.matrixWorld, 1);
      target.addScaledVector(right, ((ax + bx) / 2 - (x0 + x1) / 2) * d * th * a).addScaledVector(up, ((ay + by) / 2 - (y0 + y1) / 2) * d * th);
      d = clamp(d * (1 + (Math.max((bx - ax) / (x1 - x0), (by - ay) / (y1 - y0)) - 1) * 0.9), 3, 60);
    }
    const f = { d, target, pan: F.pan == null ? 0.12 : F.pan, pts, M }; fitMemo = { key, f }; return f;
  }
  function placeCamera(f) { camera.position.copy(f.pos); camera.fov = f.fov; camera.updateProjectionMatrix(); if (S.top) camera.up.set(0, 0, -1); else camera.up.set(0, 1, 0); camera.lookAt(f.target); camera.userData.target = f.target.clone(); S.dirty = true; }
  function setCam(name, instant, seconds = CAM_S) {
    S.cam = name; host.dataset.camera = name; const f = frameOf(name);
    if (instant || S.reduced || !camera.userData.target) { camAnim = null; placeCamera(f); } else camAnim = { t: 0, dur: seconds, p0: camera.position.clone(), t0: camera.userData.target.clone(), f0: camera.fov, name };
  }
  const wantCam = () => (S.flow === 'dialogue' && npc ? 'talk' : 'room');

  /* ---------------------------------------------------------------- loading */
  async function boot() {
    try {
      S.gl = probeWebGL(); if (!S.gl.ok) throw Object.assign(new Error('no webgl'), { reason: 'no-webgl' });
      S.tier = O.quality === 'auto' ? autoTier(S.gl, envOf()) : O.quality; if (!TIERS[S.tier]) throw Object.assign(new Error('no tier'), { reason: 'no-webgl' });
      host.dataset.tier = S.tier; setLoad('טוענים את החדר…', 0);
      if (!DEF) { const [mod, name] = ROOM_ENVS[envId]; DEF = (await import(mod))[name]; if (!DEF) throw new Error('stage-room: no environment ' + envId); if (S.disposed) throw Object.assign(new Error('aborted'), { reason: 'aborted' }); }   // [life-env3]
      try { buildRenderer(); } catch (e) { throw Object.assign(new Error('renderer'), { reason: 'no-webgl' }); }
      const tier = TIERS[S.tier], token = loadToken = { aborted: false };
      const o = { signal: token, timeoutMs: LOAD_TIMEOUT_MS, onProgress: (p) => { if (!token.aborted) setLoad(p.total ? `טוענים את הדמות… ${Math.round(p.loaded / p.total * 100)}%` : 'טוענים את הדמות…', p.total ? p.loaded / p.total : null); } };
      // only the player's character is waited for: the room is usable without the other person, who arrives a moment later
      const res = await loadCast(CAST[O.hero] && CAST[O.hero].role === 'player' ? O.hero : heroCast(null), tier, O.base, o);
      if (token.aborted || S.disposed) { disposeObject(res.model); throw Object.assign(new Error('aborted'), { reason: 'aborted' }); }
      S.load.bytes = res.bytes; S.load.ms = Math.round(performance.now() - t0); clips = res.clips; S.heroCast = res.id; S.npcCast = null;
      setLoad('מסדרים את החדר…', null);
      model = res.model; if (greyOf(O.age)) import('./aging-look.js').then((m) => m.ageLook(model, greyOf(O.age)), () => {}); mats = createMaterials(); for (const m of [mats.matte, mats.satin]) m.shadowSide = THREE.FrontSide;
      hero = makeActor(model, clips, res.walkSpeed, res.height, res.arms); S.heroRes = { walkSpeed: res.walkSpeed, height: res.height };
      buildEnv(DEF.dressOf(S.view, O));
      const st0 = O.start || DEF.ENTRY.door; hero.anim.place(st0.pos[0], st0.pos[1], st0.yaw);
      ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.016; ring.renderOrder = 3; scene.add(ring);
      applyReduced(); resize();
      if (S.view) applyView(S.view, true); else if (O.cast) wantNpc(O.cast);
      syncExtras();
      setCam(O.intro && !S.reduced ? 'arrive' : wantCam(), true);
      setStatus('ready'); tick(0, null, true); S.load.firstFrameMs = Math.round(performance.now() - t0); setPhase('intro'); start();
      return api.state();
    } catch (e) {
      if (!S.disposed) { const reason = e && e.reason === 'timeout' ? 'load-timeout' : e && e.reason === 'no-webgl' ? 'no-webgl' : e && e.reason === 'aborted' ? 'aborted' : 'load-failed'; if (reason === 'load-failed') console.warn('stage-room: load failed', e); teardown(); setStatus('failed', reason); setPhase('failed'); throw Object.assign(new Error('stage: ' + reason), { reason }); }
      throw Object.assign(new Error('stage: disposed'), { reason: 'aborted' });
    }
  }
  /** (Re)build the room for a dressing: geometry, walking area, and the generated props of this tier — one by one, after the room is usable. */
  function buildEnv(d) {
    const tier = TIERS[S.tier], token = loadToken;
    if (env) { scene.remove(env.group); env.dispose(); }
    dress = d; env = buildRoom(DEF, mats, tier, d); scene.add(env.group); host.dataset.dress = d.id;
    env.group.traverse((q) => { if (q.isMesh && !tier.shadow) q.castShadow = false; });
    buildNav();
    const list = roomProps(DEF, d, S.tier), mine = env; S.props = { wanted: list.length, loaded: 0, failed: 0 };
    for (const [key] of list) loadRoomProp(O.base, d.files && d.files[key] ? { ...DEF.FILES[key], ...d.files[key] } : DEF.FILES[key], WORLD_TINT).then((obj) => {
      if (S.disposed || token.aborted || env !== mine) { obj.traverse((q) => { if (q.isMesh) { q.geometry.dispose(); if (q.material.map) q.material.map.dispose(); q.material.dispose(); } }); return; }
      if (!TIERS[S.tier].shadow) obj.traverse((q) => { q.castShadow = false; }); env.addProp(key, obj); S.props.loaded++; S.dirty = true; start();
    }, () => { if (env === mine) S.props.failed++; });
  }
  function makeActor(root, tracks, walkSpeed, height, arms, scale = 1) {
    const rig = createRig(root, { scale, height }), anim = createAnimator(rig, { clips: tracks, walkClipSpeed: walkSpeed, arms }); scene.add(rig.group, anim.props);
    if (!blobTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,0.85)'); r.addColorStop(0.5, 'rgba(0,0,0,0.4)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); blobTex = new THREE.CanvasTexture(c); }
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.75), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: TIERS[S.tier].shadow ? 0.3 : 0.5, color: 0x1c140c, toneMapped: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.018; blob.renderOrder = 2; scene.add(blob);
    return { root, rig, anim, blob, label: '', seat: null, arms: createSeatPose(rig, anim) };   // [life-env3]
  }

  /* ---------------------------------------------------------------- [life-env3] extras (extras.js): a customer, a rival, a passer-by */
  function dropExtra(x) { scene.remove(x.rig.group, x.anim.props, x.blob); x.anim.disposeProps(); x.blob.geometry.dispose(); x.blob.material.dispose(); x.root.traverse((o) => { if (o.isMesh) { o.material.dispose(); if (o.skeleton) o.skeleton.dispose(); } }); }
  /** Bring the extras in line with the place: each needs its dressing and the body it is made from (the other person's own model, or the player's). */
  function syncExtras() {
    if (!scene || !hero) return; const tier = TIERS[S.tier];
    const want = (DEF.EXTRAS || []).filter((x) => (!x.in || (dress && x.in.includes(dress.id))) && (x.of === 'hero' || (npc && S.npcCast !== 'hero-copy')));
    extras = extras.filter((x) => { const keep = want.includes(x.def) && x.src === (x.def.of === 'hero' ? S.heroCast : S.npcCast); if (!keep) dropExtra(x); return keep; });
    for (const X of want) {
      if (extras.some((x) => x.def === X)) continue; const from = X.of === 'hero' ? hero : npc, res = X.of === 'hero' ? S.heroRes : S.npcRes;
      const body = cloneCharacter(from.root, tier, [0.93, 0.89, 0.85]); body.traverse((o) => { const r = o.isBone && from.rig.rest[o.name]; if (r) { o.quaternion.copy(r.q); o.position.copy(r.p); } });   // the copy starts from the rest pose of the file, not from the pose its source is in right now
      const a = makeActor(body, X.of === 'hero' ? clips : S.npcClips, res.walkSpeed, res.height, res.arms || 0, X.scale || 1);
      recolour(a.root, a.rig, X.look || {}); a.root.traverse((o) => { if (o.isMesh) o.castShadow = false; }); a.def = X; a.src = X.of === 'hero' ? S.heroCast : S.npcCast; a.anim.setAmbient(S.reduced ? 0 : 1);
      if (X.seat) { a.anim.place(X.seat.at[0], X.seat.at[1], X.seat.face); a.arms.set({ table: X.seat.table, sip: !!X.seat.sip }); a.anim.play('sit', { seat: false, hold: true, upright: true }); for (let i = 0; i < 90; i++) a.anim.update(1 / 30); }   // already seated when first seen
      else if (X.stand) a.anim.place(X.stand.pos[0], X.stand.pos[1], X.stand.yaw);
      else if (X.walk) { a.anim.place(X.walk.path[0][0], X.walk.path[0][1], 0); a.leg = 0; a.wait = 0.5; }
      extras.push(a);
    }
    S.dirty = true;
  }
  function extrasStep(dt) {
    for (const x of extras) {
      const X = x.def;
      if (X.walk && !S.reduced && !x.anim.travelling) { x.wait -= dt; if (x.wait <= 0) { x.leg = 1 - x.leg; x.anim.walkPath([X.walk.path[x.leg]]); x.wait = X.walk.pause || 2; } }
      if (X.stand && X.stand.look) x.anim.setLook(wrap(Math.atan2(X.stand.look[0] - X.stand.pos[0], X.stand.look[1] - X.stand.pos[1]) - x.anim.yaw));
      x.anim.update(dt);
    }
  }

  /* ---------------------------------------------------------------- the other person */
  function wantNpc(cast) {
    npcWant = cast || null; if (!npcWant) { if (npc) dropNpc(); return; }
    const id = DEF.NPC.castOf(cast, CAST);
    if (npc && S.npcCast !== id && S.npcCast !== 'hero-copy') dropNpc();
    if (npc) { npc.label = DEF.NPC.label(cast); nameEl.textContent = npc.label; nameEl.title = cast.mood || ''; poseNpc(cast.pose === 'sit'); return; }
    if (npcLoading) return; npcLoading = true; const token = loadToken, tier = TIERS[S.tier];
    const add = (a, castId) => {
      npcLoading = false; if (S.disposed || token.aborted || !scene || !npcWant) { scene && scene.remove(a.rig.group, a.anim.props, a.blob); a.anim.disposeProps(); a.blob.geometry.dispose(); a.blob.material.dispose(); disposeObject(a.root); return; }
      npc = a; S.npcCast = castId; syncExtras(); npc.label = DEF.NPC.label(npcWant); nameEl.textContent = npc.label; npc.anim.setAmbient(S.reduced ? 0 : 1);
      npc.anim.place(DEF.NPC.spot.pos[0], DEF.NPC.spot.pos[1], DEF.NPC.spot.yaw); buildNav();
      if (npcWant.pose === 'sit') poseNpc(true, true);
      if (S.flow === 'dialogue') npc.anim.play('talk', { hold: true });
      pointSig = ''; if (S.view) buildPoints(S.view); S.dirty = true; start();
    };
    loadCast(id, tier, O.base, { signal: token, timeoutMs: LOAD_TIMEOUT_MS }).then((other) => { if (S.disposed || token.aborted || !scene) { npcLoading = false; return disposeObject(other.model); } S.load.bytes += other.bytes; S.npcClips = other.clips; S.npcRes = { walkSpeed: other.walkSpeed, height: other.height, arms: other.arms }; add(makeActor(other.model, other.clips, other.walkSpeed, other.height, other.arms), id); },
      (e) => { if (S.disposed || token.aborted || !scene || !model) { npcLoading = false; return; } console.warn('stage-room: the other person\'s model did not load, using a copy of the player\'s', e && e.reason); add(makeActor(cloneCharacter(model, tier), clips, S.heroRes.walkSpeed, S.heroRes.height), 'hero-copy'); });
  }
  function dropNpc() { if (!npc) return; const gone = npc; npc = null; syncExtras(); npc = gone; scene.remove(npc.rig.group, npc.anim.props, npc.blob); npc.anim.disposeProps(); npc.blob.geometry.dispose(); npc.blob.material.dispose(); disposeObject(npc.root); npc = null; S.npcCast = null; S.waved = false; buildNav(); pointSig = ''; S.dirty = true; }
  /** The other person sits down on their seat, or goes back to where they stand. They walk there on the same grid as the player. */
  function poseNpc(sit, instant) {
    const T = DEF.NPC, want = sit && T.seat ? 'sit' : 'stand'; if (!npc || npc.pose === want) return; npc.pose = want;
    const p = [npc.anim.position.x, npc.anim.position.z];
    if (want === 'sit') {
      npc.arms.set({ table: T.seat.table, sip: !!T.seat.sip });   // [life-env3] where the hands rest on this seat
      if (instant || S.reduced) { npc.anim.place(T.seat.at[0], T.seat.at[1], T.seat.face); npc.anim.play('sit', { seat: false, hold: true, upright: true }); npc.seat = 'sat'; }
      else { const path = nav.path(p, T.seat.stand) || [T.seat.stand]; npc.anim.rest(); npc.anim.walkPath([...path.slice(0, -1), T.seat.at], T.seat.face); npc.seat = 'going'; npc.aim = { to: T.seat.at, yaw: T.seat.face, tries: 0 }; }   // the last leg goes straight to the seat's own spot (a waypoint 4 cm before the end makes the walk stop short)
    } else {
      const back = () => { const path = nav.path(T.seat.stand, T.spot.pos) || [T.spot.pos]; return [T.seat.stand, ...path.slice(0, -1), T.spot.pos]; };
      if (instant || S.reduced) { npc.anim.place(T.spot.pos[0], T.spot.pos[1], T.spot.yaw); npc.seat = null; } else { npc.anim.rest(); npc.anim.walkPath(back(), T.spot.yaw); npc.seat = null; npc.aim = { to: T.spot.pos, yaw: T.spot.yaw, tries: 0 }; }
    }
    buildNav(); S.dirty = true; start();
  }
  const npcXZ = () => [npc.anim.position.x, npc.anim.position.z];

  /* ---------------------------------------------------------------- the view → the place and its points */
  function applyView(view, first) {
    const d = DEF.dressOf(view, O); if (d !== dress) { buildEnv(d); syncExtras(); if (!S.seat && !floor.walkable(hero.anim.position.x, hero.anim.position.z)) recover('place'); }
    wantNpc((view.cast && view.cast[0]) || null);
    buildPoints(view);
    const now = { lines: view.dialogue ? view.dialogue.lines.length : -1 };
    if (prev && !first && now.lines > prev.lines && prev.lines >= 0) speak();
    prev = now; S.dirty = true;
  }
  /** A question was asked: the player speaks for a moment, then the other person answers. */
  function speak() { clearTimeout(sayT); hero.anim.play('talk'); if (npc) npc.anim.play('listen', { hold: true }); sayT = setTimeout(() => { if (S.disposed || S.flow !== 'dialogue') return; if (npc) npc.anim.play('talk', { hold: true }); hero.anim.play('listen', { hold: true }); }, S.reduced ? 0 : 1100); }
  /** Where an anchor is right now. The anchor of the other person follows that person (standing at the door, or sitting). */
  function spotOf(name) {
    const A = DEF.ANCHORS[name]; if (!A) return null; if (!A.npc) return A; if (!npc) return null;
    const p = npcXZ(), sat = npc.pose === 'sit'; if (!sat && Math.hypot(p[0] - DEF.NPC.spot.pos[0], p[1] - DEF.NPC.spot.pos[1]) < 0.3) return { ...A, pos: [p[0], npc.rig.height + 0.26, p[1]] };
    // elsewhere: stand a good step away from them, towards the middle of the room, and face them
    const c = DEF.NPC.centre, dx = c[0] - p[0], dz = c[1] - p[1], l = Math.hypot(dx, dz) || 1, st = nav.nearest(p[0] + dx / l * 1.15, p[1] + dz / l * 1.15, 1.5) || A.stand;
    return { ...A, pos: [p[0], (sat ? npc.rig.height * 0.78 : npc.rig.height) + 0.26, p[1]], stand: st, face: Math.atan2(p[0] - st[0], p[1] - st[1]) };
  }
  function buildPoints(view) {
    const acts = new Map((view.actions || []).map((a) => [a.id, a]));
    const list = (view.points || []).filter((p) => DEF.ANCHORS[p.anchor] && acts.has(p.action) && (!DEF.ANCHORS[p.anchor].npc || npc)).map((p) => ({ ...p, a: acts.get(p.action) }));
    const sig = list.map((p) => [p.id, p.action, p.a.state, p.a.reason || '', p.label].join('~')).join('|');
    if (sig === pointSig) return; pointSig = sig; guard.changed();
    const focusId = document.activeElement && pointsEl.contains(document.activeElement) ? document.activeElement.dataset.point : null;
    pointsEl.replaceChildren(); points.clear(); menuSig = '~';
    for (const p of list) {
      const st = p.a.state, b = el('button', 's3-pt', { type: 'button', 'data-point': p.id, 'data-kind': p.kind, 'data-state': st }); b.dataset.does = p.action;
      const why = st === 'blocked' ? ' — חסום: ' + (p.a.reason || '') : st === 'done' ? ' — כבר נעשה, אפשר לראות שוב' : '';
      b.setAttribute('aria-label', p.label + why); if (st === 'blocked') b.setAttribute('aria-disabled', 'true');
      const ic = el('span', 's3-ic', { 'aria-hidden': 'true' }); ic.textContent = st === 'blocked' ? '🔒' : ICON[p.kind] || '•';
      const lb = el('span', 's3-lb'); lb.textContent = p.label; b.append(ic, lb);
      if (st === 'done') { const ok = el('span', 's3-ok', { 'aria-hidden': 'true' }); ok.textContent = '✓'; b.append(ok); }
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (guard.claimed(e, true)) return; usePoint(p.id, 'tap'); });
      b.addEventListener('focus', () => { if (!locked()) caption(p.label + why, st === 'blocked' ? 'blocked' : 'near'); });
      const ld = el('i', 's3-ld', { 'aria-hidden': 'true' }); ld.hidden = true; b.hidden = true; pointsEl.append(ld, b);
      points.set(p.id, { ...p, el: b, ld, x: 0, y: 0, ax: 0, ay: 0, shown: false, inRange: false, inMenu: false, offered: false, get spot() { return spotOf(p.anchor); } });
    }
    if (focusId && points.has(focusId)) points.get(focusId).el.focus({ preventScroll: true });
  }

  /* ---------------------------------------------------------------- walking, sitting and using points */
  const heroXZ = () => [hero.anim.position.x, hero.anim.position.z];
  /** Paths are planned on `nav` (a full body radius away from everything). The collision itself uses `floor`: the same
   *  rectangles 7 cm more generous, so a path that rounds a corner is never stopped by the corner it was planned around.
   *  The other person is an obstacle where they stand. */
  function buildNav() {
    const extra = []; if (npc) { const p = npc.pose === 'sit' ? DEF.NPC.seat.at : DEF.NPC.spot.pos; extra.push([p[0] - 0.12, p[1] - 0.12, p[0] + 0.12, p[1] + 0.12]); }
    const N = roomNav(DEF, dress, extra); nav = createNav(N);
    floor = createNav({ ...N, radius: N.radius - 0.07, walk: N.walk.map((r) => [r[0] - 0.07, r[1] - 0.07, r[2] + 0.07, r[3] + 0.07]) });
    if (hero && !S.seat) hero.anim.setBounds((x, z) => floor.walkable(x, z));
  }
  const inRange = (pt) => { const s = pt.spot; if (!s) return false; const p = heroXZ(); if (S.seat) return S.seat.anchor === pt.anchor; return Math.hypot(p[0] - s.stand[0], p[1] - s.stand[1]) <= (s.range || 1) && floor.los(p, s.stand); };
  function walkTo(goal, face, pending) {
    // from a seat: get up, step back to where the seat was approached from, and go on from there
    const from = S.seat ? S.seat.back : heroXZ(), rest = nav.path(from, goal); if (!rest) { caption('אין דרך להגיע לשם.', 'blocked', 2600); return false; }
    const path = S.seat ? [S.seat.back, ...rest] : rest; if (S.seat) S.seat.stage = 'leaving';
    S.pending = pending || null; S.goal = { to: path[path.length - 1], face: face == null ? null : face, t: 0, from: heroXZ(), tries: 0 };
    hero.anim.rest(); hero.anim.walkPath(path, face); ring.position.set(S.goal.to[0], 0.016, S.goal.to[1]); ring.material.opacity = pending ? 0 : 0.9; ring.userData.t = 0; S.dirty = true; start();
    return true;
  }
  /** A point was chosen (tap, click, keyboard). → 'fired' | 'walking' | 'blocked' | 'locked' | 'no-way' */
  function usePoint(id, how) {
    const pt = points.get(id); if (!pt || !pt.spot) return 'none';
    if (locked()) { S.refused++; return 'locked'; }
    if (pt.a.state === 'blocked') { caption('חסום: ' + (pt.a.reason || 'לא אפשרי כרגע.'), 'blocked', 6000); if (O.onSay) O.onSay(pt.a.reason || 'לא אפשרי כרגע.', 'blocked'); return 'blocked'; }
    if (inRange(pt)) { S.pending = null; if (!S.seat) hero.anim.halt(); return fire(pt, how); }
    caption('הולכים אל: ' + pt.label, 'near');
    return walkTo(pt.spot.stand, pt.spot.seat ? null : pt.spot.face, id) ? 'walking' : 'no-way';
  }
  function fire(pt, how) {
    if (locked() || pt.a.state === 'blocked') return 'locked';
    const s = pt.spot; S.fired++; S.goal = null;
    if (s.seat && !S.seat) sitAt(pt.anchor, s); else if (!s.seat && s.face != null && !S.reduced && !S.seat) hero.anim.face(s.face);
    if (pt.kind === 'paper') hero.anim.play('document'); else if (pt.kind === 'consult') hero.anim.play('phone');
    caption(pt.label, 'near', 2500);
    if (O.onAction) O.onAction(pt.action, { id: pt.id, kind: pt.kind, anchor: pt.anchor, how });
    return 'fired';
  }
  /** Sit down at an anchor's seat: one step from where the character stands to the seat's own spot (the only step that
   *  ignores the collision rectangles — it ends between a chair and its table), turn, and down. */
  function sitAt(anchor, s) {
    const p = heroXZ(), far = Math.hypot(p[0] - s.stand[0], p[1] - s.stand[1]) > 0.15; S.seat = { anchor, at: s.seat.at, face: s.seat.face, back: s.stand, stage: 'approach', t: 0 };
    hero.anim.setBounds(null); hero.arms.set({ table: s.seat.table });   // [life-env3]
    if (S.reduced) { hero.anim.place(s.seat.at[0], s.seat.at[1], s.seat.face); hero.anim.play('sit', { seat: false, hold: true, upright: true }); S.seat.stage = 'sat'; }
    else hero.anim.walkPath(far ? [s.stand, s.seat.at] : [s.seat.at], s.seat.face);
    host.dataset.seated = '1'; S.dirty = true; start();
  }
  function seatStep(dt) {
    const st = S.seat; if (!st) return; st.t += dt;
    if (st.stage === 'approach' && (!hero.anim.travelling || st.t > 6)) { if (st.t > 6) hero.anim.place(st.at[0], st.at[1], st.face); hero.anim.play('sit', { seat: false, hold: true, upright: true }); st.stage = 'sat'; }
    else if (st.stage === 'leaving') { const p = heroXZ(); if (floor.walkable(p[0], p[1]) && Math.hypot(p[0] - st.at[0], p[1] - st.at[1]) > 0.25) { S.seat = null; host.dataset.seated = '0'; hero.anim.setBounds((x, z) => floor.walkable(x, z)); } }
  }
  function recover(why) {
    const p = heroXZ(), spot = nav.nearest(p[0], p[1], 2.5) || DEF.ENTRY.inside.pos;
    hero.anim.place(spot[0], spot[1], hero.anim.yaw); S.goal = null; S.pending = null; S.seat = null; host.dataset.seated = '0'; hero.anim.setBounds((x, z) => floor.walkable(x, z)); S.recoveries++; S.lastRecover = why; S.dirty = true;
  }
  function travel(dt) {
    const g = S.goal; if (!g) return; const p = heroXZ();
    if (!hero.anim.travelling) {
      const arrived = Math.hypot(p[0] - g.to[0], p[1] - g.to[1]) < 0.35, id = S.pending; S.goal = null; S.pending = null;
      if (id && arrived && points.has(id)) { const pt = points.get(id); if (inRange(pt)) fire(pt, 'arrive'); else hint(); } else if (!id) hint();
      return;
    }
    if (S.seat) { g.t = 0; g.from = p; return; }                       // getting up from a seat takes its time: that is not "no progress"
    g.t += dt; const moved = Math.hypot(p[0] - g.from[0], p[1] - g.from[1]);
    if (g.t > 1.2) {
      if (moved < 0.12 && hero.anim.turning) { g.t = 0.6; } else if (moved < 0.12) {
        if (g.tries < 1) { const path = nav.path(p, g.to); S.replans++; g.tries++; g.t = 0; g.from = p; if (path) hero.anim.walkPath(path, g.face); else { hero.anim.halt(); S.goal = null; S.pending = null; } }
        else { hero.anim.halt(); S.goal = null; S.pending = null; caption('לא הצלחנו להגיע לשם. אפשר לנסות שוב, או לבחור מרשימת הפעולות.', 'blocked', 5000); }
      } else { g.t = 0; g.from = p; }
    }
  }
  let down = null;
  function onDown(e) { if (e.button != null && e.button !== 0) return; down = { x: e.clientX, y: e.clientY, t: performance.now() }; }
  function onUp(e) {
    const d = down; down = null; if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10) return;
    if (guard.claimed(e)) return;   // [life-env3] this tap was a marker's ([life-int2] this very release, not any within 450 ms)
    if (beat && beat.skippable) { beat.t = beat.dur; S.quietUntil = performance.now() + 600; return; }
    if (performance.now() < (S.quietUntil || 0)) return;
    if (locked()) { S.refused++; return; }
    const r = canvas.getBoundingClientRect(); _v.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1, 0.5);
    ray.setFromCamera(_v, camera); const hit = ray.ray.intersectPlane(ground, _w); if (!hit) return;
    tapGround(hit.x, hit.z);
  }
  function tapGround(x, z) {
    if (locked()) { S.refused++; return 'locked'; }
    const goal = nav.nearest(x, z, 1.5); if (!goal) { caption('אי אפשר ללכת לשם.', 'blocked', 2200); return 'no-floor'; }
    return walkTo(goal, null, null) ? 'walking' : 'no-way';
  }
  const KEY_DIR = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0] };
  function onKeyDown(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (KEY_DIR[e.key]) { e.preventDefault(); if (!locked()) { S.keys.add(e.key); S.pending = null; start(); } return; }
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'e' || e.key === 'E') {
      e.preventDefault(); if (beat && beat.skippable) { beat.t = beat.dur; return; } if (locked()) return;
      const near = nearestPoint(); if (near) usePoint(near.id, 'key'); else caption('אין נקודה קרובה. אפשר ללכת עם החיצים, או לעבור בין הנקודות עם Tab.', 'hint', 3500);
    }
  }
  function onKeyUp(e) { if (S.keys.delete(e.key) && !S.keys.size && hero && !S.seat) hero.anim.halt(); }
  function keyWalk() {
    if (!S.keys.size || locked()) return;
    if (S.seat) { if (S.seat.stage === 'sat') walkTo(S.seat.back, null, null); return; }              // a key first gets the character up and off the seat
    let dx = 0, dz = 0; for (const k of S.keys) { dx += KEY_DIR[k][0]; dz += KEY_DIR[k][1]; }
    if (!dx && !dz) return; const l = Math.hypot(dx, dz), p = heroXZ();
    for (const step of [0.55, 0.3]) { const t = [p[0] + dx / l * step, p[1] + dz / l * step]; if (floor.los(p, t)) { S.goal = null; hero.anim.walkPath([t]); return; } }
    for (const t of [[p[0] + Math.sign(dx) * 0.3, p[1]], [p[0], p[1] + Math.sign(dz) * 0.3]]) if ((t[0] !== p[0] || t[1] !== p[1]) && floor.los(p, t)) { S.goal = null; hero.anim.walkPath([t]); return; }
  }
  /** The usable point the character is standing next to (the nearest one in range). */
  function nearestPoint() { let best = null, bd = Infinity; const p = heroXZ(); for (const pt of points.values()) { const s = pt.spot; if (!s) continue; const d = Math.hypot(p[0] - s.stand[0], p[1] - s.stand[1]); if (inRange(pt) && d < bd) { bd = d; best = pt; } } return best; }

  /* ---------------------------------------------------------------- one frame */
  function sim(dt) {
    keyWalk();
    hero.anim.update(dt); travel(dt); seatStep(dt); extrasStep(dt);
    if (npc) {
      npc.anim.update(dt);
      // [life-env3] a walk that ended beside its end (a short last leg after a turn can overshoot) is finished with one more step
      if (npc.aim && !npc.anim.travelling) { const a = npc.aim, off = Math.hypot(npc.anim.position.x - a.to[0], npc.anim.position.z - a.to[1]); if (off > 0.06 && a.tries < 2 && npc.anim.info().sitPhase === 'none') { a.tries++; npc.anim.walkPath([a.to], a.yaw); } else npc.aim = null; }
      if (npc.seat === 'going' && !npc.anim.travelling) { npc.anim.play('sit', { seat: false, hold: true, upright: true }); npc.seat = 'sat'; if (S.flow === 'dialogue') npc.anim.play('talk', { hold: true }); }
      // heads turn to each other when near; a friend waves once when the player first comes close
      const h = hero.anim.position, n = npc.anim.position, d = Math.hypot(h.x - n.x, h.z - n.z);
      npc.anim.setLook(d < 3.2 && !npc.anim.travelling ? wrap(Math.atan2(h.x - n.x, h.z - n.z) - npc.anim.yaw) : 0);
      hero.anim.setLook(d < 2.2 && !hero.anim.travelling ? wrap(Math.atan2(n.x - h.x, n.z - h.z) - hero.anim.yaw) : 0);
      if (DEF.NPC.greet && !S.waved && S.phase === 'play' && d < 3.4 && npc.pose !== 'sit' && S.flow !== 'dialogue') { S.waved = true; if (!S.reduced) npc.anim.play('wave'); }
    }
    const p = hero.anim.position; if (!S.seat && !floor.walkable(p.x, p.z)) recover('off-floor');
    if (camAnim) { camAnim.t = Math.min(1, camAnim.t + dt / camAnim.dur); const e = smooth(camAnim.t), f = frameOf(camAnim.name); camera.position.lerpVectors(camAnim.p0, f.pos, e); const tg = camAnim.t0.clone().lerp(f.target, e); camera.fov = camAnim.f0 + (f.fov - camAnim.f0) * e; camera.updateProjectionMatrix(); camera.lookAt(tg); camera.userData.target = tg; if (camAnim.t >= 1) camAnim = null; S.dirty = true; }
    else if (S.cam === 'room' && hero.anim.travelling) placeCamera(frameOf(S.cam));
    else if (S.cam === 'talk' && npc && (hero.anim.travelling || npc.anim.travelling)) placeCamera(frameOf(S.cam));
    if (beat) { beat.t += dt; if (beat.t >= beat.dur) { const b = beat; beat = null; b.done(); } }
    if (ring.material.opacity > 0) { ring.userData.t += dt; ring.material.opacity = Math.max(0, 0.9 - ring.userData.t * 1.3); const k = 1 + ring.userData.t * 0.9; ring.scale.set(k, k, 1); S.dirty = true; }
  }
  function tick(dt, now, force) {
    if (!hero) return;
    for (let rem = Math.min(dt, 0.5); rem > 1e-5;) { const step = Math.min(rem, 1 / 30); sim(step); rem -= step; }
    for (const c of [hero, npc, ...extras]) if (c) { const b = c.rig.bone.Hips; if (b) { b.getWorldPosition(_w); c.blob.position.set(_w.x, 0.018, _w.z + 0.04); } }   // the blob stays under the body, also on a seat
    const moving = hero.anim.moving || (npc && npc.anim.moving) || (!S.reduced && extras.some((x) => x.anim.moving)) || camAnim || beat || S.keys.size;
    if (!(force || S.dirty || moving)) return;
    if (renderer.getContext().isContextLost()) { onLost(); return; }
    renderer.info.reset(); renderer.render(scene, camera); S.dirty = false; S.renders++;
    lastInfo = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    layoutPoints();
    if (now != null) { if (frames.t != null) { frames.push(now - frames.t); if (frames.length > 240) frames.shift(); } frames.t = now; if (O.quality === 'auto') adapt(now); }
  }
  function adapt(now) {
    if (!adaptT) adaptT = now; if (now - adaptT < ADAPT_AFTER_MS || frames.length < 20) return;
    const med = [...frames].sort((a, b) => a - b)[frames.length >> 1]; adaptT = now; const down1 = stepDown(S.tier);
    if (med > ADAPT_BAD_MS && down1 && !S.autoStepped) { S.autoStepped = 1; if (O.onTier) O.onTier(down1, Math.round(med)); }
  }
  function frame(now) { raf = 0; if (S.disposed || S.paused || S.hidden || S.off || S.status !== 'ready' || S.lost) return; raf = requestAnimationFrame(frame); const dt = Math.min(0.5, Math.max(0, (now - last) / 1000)); last = now; tick(dt, now); }
  function start() { if (!raf && !S.paused && !S.hidden && !S.off && !S.frozen && S.status === 'ready' && !S.lost && !S.disposed) { last = performance.now(); frames.t = null; raf = requestAnimationFrame(frame); } }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  const onVis = () => { S.hidden = document.hidden; if (S.hidden) { stop(); S.keys.clear(); } else { S.dirty = true; start(); } };
  document.addEventListener('visibilitychange', onVis);
  const onMql = () => applyReduced(); if (mql && mql.addEventListener) mql.addEventListener('change', onMql);

  /* Where the points go — the rule of the street stage: a point is NEVER drawn on a person; it stands beside its anchor,
     joined to it by a thin leader. A spot is taken only if it is on the canvas, 50 px (the exit, placed last: 78) from
     every point placed, clear of both people. Else: the chip "פעולות נוספות". */
  const OFFS = [[0, -58], [52, -40], [-52, -40], [64, -2], [-64, -2], [0, -108], [88, -58], [-88, -58], [52, 46], [-52, 46], [0, 62], [108, -2], [-108, -2], [0, -158], [120, -90], [-120, -90]];
  const MIN_GAP = 50, HALF = 24;
  const proj = (x, y, z) => { _v.set(x, y, z).project(camera); return _v.z > 1 ? null : { x: (_v.x + 1) / 2 * stageEl.clientWidth, y: (1 - _v.y) / 2 * stageEl.clientHeight }; };
  /** Screen boxes of the people: [{id, head, body}] (CSS pixels of the canvas). Read from the bones, so a seated person's box is where they sit. */
  function peopleBoxes() {
    const out = [];
    for (const [id, c] of [['hero', hero], ['npc', npc], ...extras.map((x) => [x.def.id, x])]) {
      if (!c) continue; const hb = c.rig.bone.Head, hips = c.rig.bone.Hips; if (!hb || !hips) continue;
      hb.getWorldPosition(_w); const hx = _w.x, hy = _w.y, hz = _w.z; hips.getWorldPosition(_w); const px = _w.x, pz = _w.z;
      const top = proj(hx, hy + 0.2, hz), chin = proj(hx, hy - 0.08, hz), foot = proj(px, 0, pz), full = proj(px, c.rig.height, pz); if (!top || !chin || !foot || !full) continue;
      const half = Math.max(9, Math.abs(foot.y - full.y) * 0.2), x0 = Math.min(top.x, foot.x) - half, x1 = Math.max(top.x, foot.x) + half;
      out.push({ id, head: [top.x - half * 0.8, Math.min(top.y, chin.y), top.x + half * 0.8, Math.max(top.y, chin.y)], body: [x0, Math.min(top.y, foot.y), x1, Math.max(top.y, foot.y)] });
    }
    return out;
  }
  /** [life-int2] The name line is never cut: it wraps to two lines — beside the chip when it fits there, else in a row under the
   *  chip across the picture — and shrinks to fit two lines (never under 12 px). */
  let nameFit = '';
  function fitName() {
    const key = nameEl.textContent + '|' + stageEl.clientWidth + '|' + moreEl.hidden; if (key === nameFit) return; nameFit = key;
    nameEl.style.fontSize = ''; delete nameEl.dataset.row; const cs = getComputedStyle(nameEl), pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    let px = parseFloat(cs.fontSize); const two = () => nameEl.clientHeight <= Math.ceil(px * 1.25 * 2 + pad) + 1;
    if (!moreEl.hidden && !two()) nameEl.dataset.row = '2';
    while (px > 12 && !two()) { px -= 1; nameEl.style.fontSize = px + 'px'; }
  }
  const hits = (x, y, r) => x + HALF > r[0] - 3 && x - HALF < r[2] + 3 && y + HALF > r[1] - 3 && y - HALF < r[3] + 3;
  function layoutPoints() {
    const w = stageEl.clientWidth, h = stageEl.clientHeight, lock = locked(), near = lock ? null : nearestPoint(), placed = [], people = peopleBoxes(), menu = [];
    const tag = !nameEl.hidden, tagW = tag ? nameEl.offsetWidth + 8 : 0, tagB = tag ? nameEl.offsetTop + nameEl.offsetHeight : 0, chip = !moreEl.hidden;
    const hp = heroXZ(), dist = (pt) => { const s = pt.spot; return s ? Math.hypot(hp[0] - s.stand[0], hp[1] - s.stand[1]) : 99; };
    const list = [...points.values()].sort((a, b) => (a.kind === 'exit') - (b.kind === 'exit') || (near && a.id === near.id ? -1 : near && b.id === near.id ? 1 : dist(a) - dist(b)));
    const hold = guard.held(), gapOf = (pt, q) => (pt.kind === 'exit' || q.exit ? 78 : MIN_GAP);
    for (const pt of list) {
      const sp = pt.spot, offered = !lock && !!sp && !S.top;
      if (hold) { pt.inRange = offered && inRange(pt); if (pt.shown) placed.push({ x: pt.x, y: pt.y, exit: pt.kind === 'exit' }); continue; }
      let spot = null; const a = offered ? proj(sp.pos[0], sp.pos[1], sp.pos[2]) : null;
      if (a && a.x > -20 && a.x < w + 20 && a.y > -20 && a.y < h + 20) for (const o of pt.kind === 'exit' ? OFFS.concat([[w - 44, 44], [w - 44, h - 84], [44, h - 84]].map((c) => [c[0] - a.x, c[1] - a.y])) : OFFS) {
        const x = a.x + o[0], y = a.y + o[1]; if (x < 30 || x > w - 30 || y < 30 || y > h - 72) continue;
        if ((tag && y < tagB + 22 && x > w - tagW - 30) || (chip && y < 76 && x < 190)) continue;                   // never under the name line or the chip
        if (placed.some((q) => Math.hypot(q.x - x, q.y - y) < gapOf(pt, q)) || people.some((b) => hits(x, y, b.body))) continue;
        spot = { x, y }; break;
      }
      const show = !!spot; pt.offered = offered; pt.inMenu = offered && !spot; if (pt.inMenu) menu.push(pt);
      if (pt.shown && !show) guard.moved(pt, null);
      if (pt.shown !== show) { pt.shown = show; pt.el.hidden = !show; pt.ld.hidden = !show; if (!show && document.activeElement === pt.el && canvas) canvas.focus({ preventScroll: true }); }
      pt.inRange = offered && inRange(pt);
      if (!show) continue;
      placed.push({ ...spot, exit: pt.kind === 'exit' }); guard.moved(pt, spot.x, spot.y); pt.x = spot.x; pt.y = spot.y; pt.ax = a.x; pt.ay = a.y;
      pt.el.style.transform = `translate(${Math.round(spot.x)}px, ${Math.round(spot.y)}px)`; pt.el.dataset.near = near && near.id === pt.id ? '1' : '0'; pt.el.dataset.side = spot.x > w / 2 ? 'r' : 'l';
      const dx = a.x - spot.x, dy = a.y - spot.y, len = Math.max(0, Math.hypot(dx, dy) - HALF);
      pt.ld.style.width = Math.round(len) + 'px'; pt.ld.style.transform = `translate(${Math.round(spot.x)}px, ${Math.round(spot.y)}px) rotate(${Math.atan2(dy, dx).toFixed(3)}rad) translateX(${HALF}px)`;
    }
    const sig = menu.map((p) => p.id + p.a.state).join('|');
    if (sig !== menuSig && !hold) {
      menuSig = sig; moreEl.hidden = !menu.length; moreEl.textContent = 'פעולות נוספות · ' + menu.length; if (!menu.length) { menuEl.hidden = true; moreEl.setAttribute('aria-expanded', 'false'); }
      menuEl.replaceChildren(...menu.map((p) => { const st = p.a.state, b = el('button', 's3-mi', { type: 'button', 'data-menu-point': p.id, 'data-state': st }); b.textContent = (st === 'blocked' ? '🔒 ' : st === 'done' ? '✓ ' : '') + p.label; if (st === 'blocked') b.setAttribute('aria-disabled', 'true'); b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); menuEl.hidden = true; moreEl.setAttribute('aria-expanded', 'false'); usePoint(p.id, 'menu'); }); return b; }));
    }
    S.people = people;
    // the other person's name: a line at the top of the picture (never over a face), in a conversation or when standing with them
    const nearNpc = npc && Math.hypot(hp[0] - npc.anim.position.x, hp[1] - npc.anim.position.z) < 1.7;
    nameEl.hidden = !(npc && (S.flow === 'dialogue' || (!lock && nearNpc))); if (!nameEl.hidden) fitName();
    if (!lock && near && capEl.dataset.kind !== 'blocked' && !S.goal) { const t = near.label; if (capEl.textContent !== t) caption(t, 'near'); }
  }

  /* ---------------------------------------------------------------- context loss, teardown */
  function onLost(e) { if (e && e.preventDefault) e.preventDefault(); if (S.lost || S.disposed) return; S.lost = true; stop(); setStatus('failed', 'context-lost'); setPhase('lost'); if (O.onLost) O.onLost('context-lost'); }
  function teardown() {
    stop(); loadToken.aborted = true; clearTimeout(sayT); clearTimeout(capT);
    for (const x of extras) dropExtra(x); extras = [];
    for (const c of [hero, npc]) if (c) { scene.remove(c.rig.group, c.anim.props, c.blob); c.anim.disposeProps(); c.blob.geometry.dispose(); c.blob.material.dispose(); }
    if (npc) disposeObject(npc.root); if (model) disposeObject(model); hero = npc = model = null;
    if (blobTex) { blobTex.dispose(); blobTex = null; }
    if (ring) { ring.geometry.dispose(); ring.material.dispose(); ring = null; }
    if (env) { env.dispose(); env = null; } if (mats) { disposeKit(mats); mats = null; }
    if (lights && lights.key.shadow.map) { lights.key.shadow.map.dispose(); lights.key.shadow.map = null; }
    if (renderer) {
      canvas.removeEventListener('webglcontextlost', onLost, false);
      S.lastDisposeInfo = { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures };
      renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); renderer = null; canvas = null;
    }
    scene = null; camera = null; lights = null; nav = null; floor = null; points.clear(); pointsEl.replaceChildren(); pointSig = '';
  }

  const api = {
    ready: null, env: envId,
    state() { return { status: S.status, reason: S.reason, phase: S.phase, tier: S.tier, env: envId, dress: dress ? dress.id : null, zone: S.zone, camera: S.cam, mode: 'fixed', flow: S.flow, locked: locked(), reducedMotion: S.reduced, paused: S.paused || S.hidden || S.off, software: S.gl ? S.gl.software : null, renderer: S.gl ? S.gl.renderer : null, load: { ...S.load } }; },
    /** Draw this view under this flow state. Cheap when nothing changed. */
    sync(view, flow) {
      S.view = view; const was = S.flow; S.flow = flow; host.dataset.flow = flow || '';
      if (S.status !== 'ready' || !hero) return;
      applyView(view); refreshLock();
      if (flow !== was) {
        if (flow === 'dialogue' && npc) {
          const c = [...points.values()].find((p) => p.kind === 'talk' && p.spot), spot = (c && c.spot) || spotOf(Object.keys(DEF.ANCHORS).find((k) => DEF.ANCHORS[k].npc)); S.pending = null;
          if (spot && !S.seat) { if (S.reduced) hero.anim.place(spot.stand[0], spot.stand[1], spot.face); else if (Math.hypot(heroXZ()[0] - spot.stand[0], heroXZ()[1] - spot.stand[1]) > 0.4) { const path = nav.path(heroXZ(), spot.stand); if (path) { hero.anim.walkPath(path, spot.face); S.goal = null; } } else hero.anim.face(spot.face); }
          if (spot && npc.pose !== 'sit' && !S.reduced) npc.anim.face(Math.atan2(spot.stand[0] - npc.anim.position.x, spot.stand[1] - npc.anim.position.z));   // the other person turns to where the player comes to stand
          npc.anim.play('talk', { hold: true }); hero.anim.play('listen', { hold: true }); caption('');
        } else if (was === 'dialogue') { clearTimeout(sayT); if (npc) { npc.anim.rest(); if (npc.pose !== 'sit' && !S.reduced) npc.anim.face(DEF.NPC.spot.yaw); } hero.anim.rest(); }
        if (S.phase === 'play') { setCam(wantCam()); if (!locked()) hint(); else if (flow !== 'dialogue') caption(''); }
      }
      S.dirty = true; start();
    },
    /** The short move into the room. Resolves when the player has control. A tap or a key skips it. */
    enter() {
      return new Promise((resolve) => {
        if (S.status !== 'ready') return resolve(false);
        const done = () => { setPhase('play'); setCam(wantCam(), true); hint(); S.dirty = true; start(); resolve(true); };
        if (!O.intro || S.reduced) return done();
        setCam('room', false, INTRO_S); beat = { t: 0, dur: INTRO_S, skippable: true, done: () => { camAnim = null; done(); } }; caption('הגענו. הקשה מדלגת.', 'hint'); start();
      });
    },
    /** The beat on the way out: the character turns to the door for a moment. */
    exit() {
      return new Promise((resolve) => {
        if (S.status !== 'ready' || S.phase === 'exit') return resolve(false);
        setPhase('exit'); S.goal = null; S.pending = null; S.keys.clear(); if (!S.seat) hero.anim.halt(); caption('');
        if (S.reduced || O.skipExit) { tick(0, null, true); return resolve(true); }
        const d = DEF.ANCHORS.door; if (d && !S.seat) { const p = heroXZ(); hero.anim.face(Math.atan2(d.pos[0] - p[0], d.pos[2] - p[1])); }
        beat = { t: 0, dur: EXIT_S, skippable: true, done: () => resolve(true) }; S.dirty = true; start();
      });
    },
    /** Walk (without blocking anything) to the point of an action that was chosen from the list. */
    goTo(actionId) { if (S.status !== 'ready' || S.phase !== 'play' || S.reduced || S.seat) return false; for (const pt of points.values()) if (pt.action === actionId && pt.spot && !inRange(pt)) { const path = nav.path(heroXZ(), pt.spot.stand); if (path) { hero.anim.walkPath(path, pt.spot.seat ? null : pt.spot.face); S.goal = null; S.pending = null; start(); return true; } } return false; },
    usePoint, tapGround,
    setReducedMotion(v) { O.reducedMotion = v; applyReduced(); },
    setCameraMode() { /* one family here: the fixed camera */ },
    pause(on) { S.paused = !!on; if (on) { stop(); S.keys.clear(); } else { S.dirty = true; start(); } },
    where() { return hero && !S.seat ? { pos: heroXZ(), yaw: hero.anim.yaw } : null; },
    stats() {
      const sorted = [...frames].sort((a, b) => a - b), n = sorted.length, avg = n ? sorted.reduce((a, b) => a + b, 0) / n : 0;
      return { frames: n, fps: avg ? +(1000 / avg).toFixed(1) : 0, frameMs: +avg.toFixed(2), frameMedianMs: n ? +sorted[n >> 1].toFixed(2) : 0, frameP95Ms: n ? +sorted[Math.min(n - 1, Math.floor(n * 0.95))].toFixed(2) : 0,
        drawCalls: lastInfo.calls, triangles: lastInfo.triangles, geometries: renderer ? renderer.info.memory.geometries : 0, textures: renderer ? renderer.info.memory.textures : 0, programs: renderer && renderer.info.programs ? renderer.info.programs.length : 0,
        pixelRatio: renderer ? renderer.getPixelRatio() : 0, canvas: renderer ? [renderer.domElement.width, renderer.domElement.height] : [0, 0], env: env ? env.stats() : null, shadowMap: lights && lights.key.castShadow ? lights.key.shadow.mapSize.x : 0, props: S.props ? { ...S.props } : null, navCells: nav ? nav.cells() : 0 };
    },
    dispose() {
      if (S.disposed) return; S.disposed = true; teardown();
      document.removeEventListener('visibilitychange', onVis); if (mql && mql.removeEventListener) mql.removeEventListener('change', onMql); if (ro) ro.disconnect(); if (io) io.disconnect();
      guard.dispose(); stageEl.remove(); pointsEl.remove(); moreEl.remove(); menuEl.remove(); nameEl.remove(); capEl.remove(); loadEl.remove(); host.classList.remove('s3');
      for (const k of ['status', 'reason', 'phase', 'tier', 'light', 'camera', 'motion', 'zone', 'flow', 'locked', 'env', 'dress', 'seated']) delete host.dataset[k];
      S.status = 'disposed';
    },
    /** Test and measurement hooks. The game does not call them. */
    debug: {
      get counters() { return { fired: S.fired, refused: S.refused, recoveries: S.recoveries, replans: S.replans, renders: S.renders, lastRecover: S.lastRecover || null }; },
      get lastDisposeInfo() { return S.lastDisposeInfo || null; },
      hero() { return hero ? { x: +hero.anim.position.x.toFixed(3), z: +hero.anim.position.z.toFixed(3), yaw: +hero.anim.yaw.toFixed(3), zone: 'in', travelling: hero.anim.travelling, clip: hero.anim.clip, onFloor: !!S.seat || floor.walkable(hero.anim.position.x, hero.anim.position.z), pending: S.pending, seat: S.seat ? S.seat.stage : null, sit: hero.anim.info().sitPhase } : null; },
      npc() { return npc ? { ready: true, x: +npc.anim.position.x.toFixed(3), z: +npc.anim.position.z.toFixed(3), yaw: +npc.anim.yaw.toFixed(3), clip: npc.anim.clip, label: npc.label, cast: S.npcCast, pose: npc.pose || 'stand', seat: npc.seat, sit: npc.anim.info().sitPhase, travelling: npc.anim.travelling, height: +npc.rig.height.toFixed(3), heroHeight: +hero.rig.height.toFixed(3), hero: S.heroCast } : null; },
      owner() { return api.debug.npc(); },
      anims() { return [hero, npc].map((c) => (c ? c.anim.info() : null)); },
      points() { layoutPoints(); return [...points.values()].map((p) => { const s = p.spot; return { id: p.id, action: p.action, kind: p.kind, anchor: p.anchor, state: p.a.state, shown: p.shown, inMenu: !!p.inMenu, offered: !!p.offered, x: Math.round(p.x), y: Math.round(p.y), ax: Math.round(p.ax), ay: Math.round(p.ay), inRange: !!p.inRange, label: p.label, stand: s ? s.stand : null }; }); },
      people() { layoutPoints(); return (S.people || []).map((b) => ({ id: b.id, head: b.head.map(Math.round), body: b.body.map(Math.round) })); },
      screenOf(x, z, y = 0) { _v.set(x, y, z).project(camera); return { x: (_v.x + 1) / 2 * stageEl.clientWidth, y: (1 - _v.y) / 2 * stageEl.clientHeight, visible: _v.z < 1 && Math.abs(_v.x) <= 1 && Math.abs(_v.y) <= 1 }; },
      /** Run the scene `seconds` forward in 1/30 s steps without waiting for frames, then draw once. */
      advance(seconds) { if (!hero) return null; for (let i = 0, n = Math.round(seconds * 30); i < n; i++) sim(1 / 30); tick(0, null, true); return api.debug.hero(); },
      freeze(on) { S.frozen = !!on; if (on) stop(); else start(); },
      walkable(x, z) { return nav ? nav.walkable(x, z) : null; },
      path(a, b) { return nav ? nav.path(a, b) : null; },
      place(x, z, yaw = 0) { if (!hero) return false; S.seat = null; host.dataset.seated = '0'; hero.anim.setBounds((px, pz) => floor.walkable(px, pz)); hero.anim.place(x, z, yaw); S.goal = null; S.pending = null; sim(0); tick(0, null, true); return true; },
      /** how the room frame holds the place right now: the solved points that are outside the picture or under the caption line (px beyond the margin) */
      framed() { const C = DEF.CAMERAS.room, f = fitRoom(C, camera.aspect), w = stageEl.clientWidth, h = stageEl.clientHeight, out = []; if (!f) return null; tick(0, null, true);
        for (const p of f.pts) { _v.set(p[0], p[1], p[2]).project(camera); const x = (_v.x + 1) / 2 * w, y = (1 - _v.y) / 2 * h, over = Math.max(-x, x - w, -y, y - (h - f.M[3] + 8)); if (over > 0.5) out.push([p.map((v) => +v.toFixed(2)), Math.round(over)]); }
        return { points: f.pts.length, out, d: +f.d.toFixed(2) }; },
      fit() { const C = DEF.CAMERAS.room; return fitRoom(C, camera.aspect) ? { d: +fitMemo.f.d.toFixed(2), target: fitMemo.f.target.toArray().map((v) => +v.toFixed(2)) } : null; },
      camera() { return camera ? { pos: camera.position.toArray().map((v) => +v.toFixed(3)), target: camera.userData.target ? camera.userData.target.toArray().map((v) => +v.toFixed(3)) : null, fov: camera.fov, name: S.cam, moving: !!camAnim, box: DEF.CAMERA_BOX } : null; },
      /** QA only: look straight down on the room (the plan), or back to the fixed camera. */
      top(on) { S.top = !!on; camAnim = null; placeCamera(frameOf(S.cam)); tick(0, null, true); return S.top; },
      npcPose(sit, instant) { poseNpc(!!sit, !!instant); return npc ? npc.pose : null; },
      dressed() { return env ? env.dressed() : null; },
      memory() { return renderer ? { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs ? renderer.info.programs.length : 0 } : null; },
      /** Draw now and read a grid of pixels: how many distinct colours, how much of the picture is not the backdrop, how much is loud
       *  (bright AND strongly saturated — a brown piece of wood in shade is neither). */
      sample(n = 20) {
        if (!renderer || S.status !== 'ready' || renderer.getContext().isContextLost()) return null; tick(0, null, true);
        const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(4), seen = new Set(); renderer.info.reset(); renderer.render(scene, camera);
        const bg = scene.background.clone().convertLinearToSRGB(), b = [bg.r * 255, bg.g * 255, bg.b * 255]; let filled = 0, loud = 0;
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { gl.readPixels(Math.floor((i + 0.5) * w / n), Math.floor((j + 0.5) * h / n), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); seen.add((px[0] >> 4) << 8 | (px[1] >> 4) << 4 | (px[2] >> 4)); if (Math.abs(px[0] - b[0]) + Math.abs(px[1] - b[1]) + Math.abs(px[2] - b[2]) > 40) filled++; const mx = Math.max(px[0], px[1], px[2]), mn = Math.min(px[0], px[1], px[2]); if (mx > 185 && (mx - mn) / mx > 0.72) loud++; }
        return { total: n * n, filled, colours: seen.size, loud, size: [w, h] };
      },
/** [life-env3] the seated upper body of both people (seat-pose.js info()), and the tap guard: its counters, its grace, and a marker moved by hand the way a new layout moves it */
      /** QA only: look from anywhere (a close look at a seat); null → back to the fixed camera */
      look(pos, target, fov = 30) { S.free = pos ? { pos: new THREE.Vector3(...pos), target: new THREE.Vector3(...target), fov } : null; camAnim = null; placeCamera(frameOf(S.cam)); tick(0, null, true); return !!S.free; },
      extras() { return extras.map((x) => ({ id: x.def.id, of: x.def.of, src: x.src, x: +x.anim.position.x.toFixed(3), z: +x.anim.position.z.toFixed(3), clip: x.anim.clip, sit: x.anim.info().sitPhase, travelling: x.anim.travelling, height: +x.rig.height.toFixed(3), arms: x.arms.info() })); },
      seatPose() { tick(0, null, true); return [hero, npc].map((c) => (c ? c.arms.info() : null)); },
      tap: { stats: () => guard.stats(), grace: (ms) => guard.setGrace(ms), held: () => guard.held(),
        reflow(id, x, y) { const pt = points.get(id); if (!pt || !pt.shown) return false; guard.moved(pt, x, y); pt.x = x; pt.y = y; pt.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; return true; } },
      loseContext() { const e = renderer && renderer.getContext().getExtension('WEBGL_lose_context'); if (!e) return false; e.loseContext(); return true; },
      three: THREE.REVISION,
    },
  };
  applyReduced();
  api.ready = boot();
  api.ready.catch(() => {});
  return api;
}
export { createStage as createRoomStage };
