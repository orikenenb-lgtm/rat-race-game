// מסלול חיים · view3d — the STAGE: a life scene in 3D (brief v2 §8, §10, §12, §13). One WebGL canvas with an environment,
// the hero, a second character, a fixed camera with a few frames, tap-to-move on a navigation grid, and interaction points.
//
// The one rule (docs/life-sim/CONTRACT-scene.md §1): this file DRAWS a SceneView and REPORTS what the player chose. It never
// sees the game state, computes no money and decides nothing. An interaction point can do exactly one thing: call
// `onAction(actionId, point)` with the id of an entry of SceneView.actions — the page then does what the button of that
// entry does. Where the character stands, which way the camera looks and which animation plays are the only state here,
// and none of it is saved: after a reload the scene is rebuilt from the view.
//
//   const st = createStage(host, { base, quality, reducedMotion, intro, start, onAction, onSay, onLost, onTier });
//   await st.ready;            // rejects with {reason: 'no-webgl' | 'load-failed' | 'load-timeout' | 'context-lost'}
//   st.sync(view, flow);       // after every render of the page: dressing, points, cast, what the flow allows
//   await st.enter();          // the short move into the street; input opens when it ends
//   await st.exit();           // the short beat on the way out
//   st.dispose();
//
// Input is accepted only while phase === 'play' and the flow is 'scene-active' — never during a transition, a dialogue or
// a confirmation (the engine refuses those too; this is the visible half of that rule). A point is used only from where
// the character can really stand next to it: within its range AND with a straight walkable line to it — so nothing is
// used through a wall or across the counter.
import * as THREE from 'three';
import { TIERS, autoTier, probeWebGL, stepDown, envOf } from './quality.js';
import { loadCast, heroCast, ownerCast, CAST, WORLD_TINT, disposeObject, createRig, cloneCharacter } from './character.js';
import { greyOf } from '../content/aging.js';
import { createAnimator } from './anim.js';
import { createNav } from './nav.js';
import { createTapGuard } from './tap-guard.js';   // [life-env3] a tap lands on the marker it was aimed at
import { createMaterials, disposeKit, loadProp } from './kit.js';
import { buildShopEnv, dressOf, propsFor, ANCHORS, WAY_IN, NAV, CAMERAS, CAMERA_BOX, ENTRY, OWNER_SPOT, ENV_ID } from './env-shop.js';

export const STAGE_LIGHTS = Object.freeze({
  day: { bg: 0xcfdde4, exposure: 1.0, hemi: [0xfff6ea, 0xb9a98c, 1.35], key: [0xfff0d6, 2.5, [4.2, 7.5, 5.2]], fill: [0xdfe8ff, 0.55, [-5, 3.5, 4]] },
  interior: { bg: 0x80776a, exposure: 1.0, hemi: [0xffecd6, 0x9a8870, 1.3], key: [0xffe4c0, 1.9, [1.6, 8, 5.5]], fill: [0xffe2c4, 0.5, [-4, 3, 3]] },
});
export const CAMERA_MODES = Object.freeze(['fixed', 'iso', 'third']);
const ICON = { talk: '💬', inspect: '🔍', paper: '📄', offer: '🤝', consult: '📞', exit: '🚪', way: '➜' };
const LOAD_TIMEOUT_MS = 25000, INTRO_S = 1.3, EXIT_S = 1.5, CAM_S = 0.7, ADAPT_AFTER_MS = 3000, ADAPT_BAD_MS = 50;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const el = (tag, cls, attrs) => { const e = document.createElement(tag); if (cls) e.className = cls; if (attrs) for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };

/** The line over the owner's head: the name the scene view gives, in the form it gives. */
export function ownerLabel(cast) { return (cast && cast.name ? cast.name + ' · ' : '') + (cast && cast.g === 'f' ? 'בעלת החנות' : 'בעל החנות'); }

export function createStage(host, opts = {}) {
  const O = { base: '', quality: 'auto', reducedMotion: 'auto', intro: true, start: null, camera: 'fixed', env: ENV_ID, shop: 'kiosk', cast: null, hero: 'hero-n', onAction: null, onSay: null, onLost: null, onTier: null, ...opts };
  const S = { status: 'loading', reason: null, phase: 'loading', tier: null, gl: null, disposed: false, paused: false, hidden: false, off: false, reduced: false, zone: 'out', cam: 'street', mode: CAMERA_MODES.includes(O.camera) ? O.camera : 'fixed',
    flow: null, view: null, pending: null, goal: null, keys: new Set(), recoveries: 0, replans: 0, fired: 0, refused: 0, renders: 0, lost: false, lightK: 0, frontK: 0, load: { ms: 0, bytes: 0, firstFrameMs: 0 }, autoStepped: 0 };
  let renderer = null, canvas = null, scene = null, camera = null, lights = null, mats = null, env = null, nav = null, floor = null, model = null;
  let clips = null, hero = null, owner = null, ring = null, blobTex = null, raf = 0, last = 0, camAnim = null, beat = null, sayT = null;
  const frames = []; let adaptT = 0, lastInfo = { calls: 0, triangles: 0 }, t0 = performance.now(), loadToken = { aborted: false };
  const points = new Map(); let pointSig = '', prev = null;
  const mql = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const _v = new THREE.Vector3(), _w = new THREE.Vector3(), ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  /* ---------------------------------------------------------------- DOM */
  host.classList.add('s3'); host.dataset.status = 'loading'; host.dataset.phase = 'loading';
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
  /** One line under the picture (and for a screen reader): the name of the nearest point, a blocked reason, a hint. */
  function caption(text, kind = '', ms = 0) { clearTimeout(capT); capEl.textContent = text || ''; capEl.dataset.kind = kind; capEl.hidden = !text; if (text && ms) capT = setTimeout(() => { if (capEl.textContent === text) hint(); }, ms); }
  function hint() { if (S.phase !== 'play' || S.flow !== 'scene-active') return caption(''); caption(S.zone === 'out' ? 'הקשה על המדרכה — ללכת. על הדלת — להיכנס.' : 'הקשה על נקודה — לגשת אליה.', 'hint'); }
  function setStatus(status, reason = null) { S.status = status; S.reason = reason; host.dataset.status = status; host.dataset.reason = reason || ''; loadEl.hidden = status !== 'loading'; }
  function setPhase(p) { S.phase = p; host.dataset.phase = p; refreshLock(); }
  const locked = () => S.phase !== 'play' || S.flow !== 'scene-active';
  function refreshLock() { const l = locked(); host.dataset.locked = l ? '1' : '0'; pointsEl.inert = l; if (l) { S.keys.clear(); moreEl.hidden = true; menuEl.hidden = true; menuSig = '~'; } }
  const reducedNow = () => (O.reducedMotion === 'auto' ? !!(mql && mql.matches) : !!O.reducedMotion);
  function applyReduced() { S.reduced = reducedNow(); host.dataset.motion = S.reduced ? 'reduce' : 'full'; for (const c of [hero, owner]) if (c) c.anim.setAmbient(S.reduced ? 0 : 1); S.dirty = true; }

  /* ---------------------------------------------------------------- renderer, scene, lights */
  function buildRenderer() {
    const tier = TIERS[S.tier];
    canvas = el('canvas', 's3-canvas', { tabindex: '0', role: 'application', 'aria-label': 'הסצנה בתלת־ממד. חיצים או WASD — ללכת; Enter — להשתמש בנקודה הקרובה. כל הפעולות נמצאות גם ברשימה שמתחת.' });
    stageEl.append(canvas);
    renderer = new THREE.WebGLRenderer({ canvas, antialias: tier.antialias, alpha: false, powerPreference: 'high-performance', stencil: false });
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = tier.shadow > 0; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, tier.pixelRatio)); renderer.info.autoReset = false;
    canvas.addEventListener('webglcontextlost', onLost, false);
    canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', () => { down = null; });
    canvas.addEventListener('keydown', onKeyDown); canvas.addEventListener('keyup', onKeyUp); canvas.addEventListener('blur', () => S.keys.clear());
    scene = new THREE.Scene(); scene.background = new THREE.Color(STAGE_LIGHTS.day.bg); scene.fog = new THREE.Fog(STAGE_LIGHTS.day.bg, 20, 44);
    camera = new THREE.PerspectiveCamera(30, 1, 0.3, 80);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1), key = new THREE.DirectionalLight(0xffffff, 1), fill = new THREE.DirectionalLight(0xffffff, 1);
    key.castShadow = tier.shadow > 0; if (tier.shadow) key.shadow.mapSize.set(tier.shadow, tier.shadow);
    key.shadow.bias = -0.0005; key.shadow.normalBias = 0.04; key.shadow.radius = 4;
    const sc = key.shadow.camera; sc.left = -9; sc.right = 9; sc.top = 9; sc.bottom = -9; sc.near = 1; sc.far = 34; key.target.position.set(0, 0, -1);
    scene.add(hemi, key, key.target, fill, fill.target); lights = { hemi, key, fill };
    applyLight(0);
  }
  /** k = 0 the street by day … 1 the shop's inside. Lights and backdrop are blended, never switched. */
  function applyLight(k) {
    S.lightK = k; const A = STAGE_LIGHTS.day, B = STAGE_LIGHTS.interior, c = new THREE.Color(), d = new THREE.Color();
    const mixC = (a, b) => c.set(a).lerp(d.set(b), k).clone(), mix = (a, b) => a + (b - a) * k;
    scene.background.copy(mixC(A.bg, B.bg)); scene.fog.color.copy(scene.background); renderer.toneMappingExposure = mix(A.exposure, B.exposure);
    lights.hemi.color.copy(mixC(A.hemi[0], B.hemi[0])); lights.hemi.groundColor.copy(mixC(A.hemi[1], B.hemi[1])); lights.hemi.intensity = mix(A.hemi[2], B.hemi[2]);
    for (const n of ['key', 'fill']) { const l = lights[n]; l.color.copy(mixC(A[n][0], B[n][0])); l.intensity = mix(A[n][1], B[n][1]); l.position.set(mix(A[n][2][0], B[n][2][0]), mix(A[n][2][1], B[n][2][1]), mix(A[n][2][2], B[n][2][2])).add(l.target.position); l.target.updateMatrixWorld(); }
    host.dataset.light = k > 0.5 ? 'interior' : 'day'; S.dirty = true;
  }
  function resize() {
    if (!renderer) return; const w = Math.max(1, stageEl.clientWidth), h = Math.max(1, stageEl.clientHeight);
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    if (!camAnim) placeCamera(frameOf(S.cam)); S.dirty = true;
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => resize()) : null; if (ro) ro.observe(host);
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => { S.off = !es[es.length - 1].isIntersecting; if (S.off) stop(); else { S.dirty = true; start(); } }) : null; if (io) io.observe(host);

  /* ---------------------------------------------------------------- camera: three families, one rule — never inside a wall */
  /** The camera position and target of a frame for this canvas shape. Always inside CAMERA_BOX (south of the front wall). */
  function frameOf(name) {
    if (S.mode === 'third' && name !== 'arrive') {
      const p = hero ? hero.anim.position : new THREE.Vector3(), yaw = hero ? hero.anim.yaw : Math.PI; let d = 3.1;
      // pull the camera in until it stands on floor the character could stand on: it never passes through a wall
      for (; d > 0.9; d -= 0.15) if (!nav || nav.walkable(p.x - Math.sin(yaw) * d, p.z - Math.cos(yaw) * d)) break;
      return { pos: new THREE.Vector3(p.x - Math.sin(yaw) * d, 1.95, p.z - Math.cos(yaw) * d), target: new THREE.Vector3(p.x, 1.25, p.z), fov: 46 };
    }
    const C = S.mode === 'iso' && name !== 'arrive' ? { target: S.zone === 'in' || name === 'talk' ? [0, 0.6, -2.5] : [0.2, 0.9, 1.2], dir: [1, 0.82, 1], w: S.zone === 'in' ? 4.3 : 5.2, h: 3.6, fov: 12, follow: 0, followMax: 0 } : (CAMERAS[name] || CAMERAS.street);
    const a = camera.aspect, vf = C.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * a);
    const d = Math.max(C.w / Math.tan(hf / 2), C.h / Math.tan(vf / 2));
    const target = new THREE.Vector3(...C.target); if (C.follow && hero) target.x += clamp(hero.anim.position.x * C.follow, -C.followMax, C.followMax);
    const pos = new THREE.Vector3(...C.dir).normalize().multiplyScalar(d).add(target);
    if (S.mode !== 'iso') { pos.x = clamp(pos.x, CAMERA_BOX[0], CAMERA_BOX[3]); pos.y = clamp(pos.y, CAMERA_BOX[1], CAMERA_BOX[4]); pos.z = clamp(pos.z, CAMERA_BOX[2], CAMERA_BOX[5]); }
    return { pos, target, fov: C.fov };
  }
  function placeCamera(f) { camera.position.copy(f.pos); camera.fov = f.fov; camera.updateProjectionMatrix(); camera.lookAt(f.target); camera.userData.target = f.target.clone(); S.dirty = true; }
  function setCam(name, instant, seconds = CAM_S) {
    S.cam = name; host.dataset.camera = name; const f = frameOf(name);
    if (instant || S.reduced || !camera.userData.target) { camAnim = null; placeCamera(f); } else camAnim = { t: 0, dur: seconds, p0: camera.position.clone(), t0: camera.userData.target.clone(), f0: camera.fov, name };
  }
  /** Which frame the flow and the character's place ask for. */
  const wantCam = () => (S.flow === 'dialogue' && S.zone === 'in' ? 'talk' : S.zone === 'in' ? 'interior' : 'street');

  /* ---------------------------------------------------------------- loading */
  async function boot() {
    try {
      S.gl = probeWebGL(); if (!S.gl.ok) throw Object.assign(new Error('no webgl'), { reason: 'no-webgl' });
      S.tier = O.quality === 'auto' ? autoTier(S.gl, envOf()) : O.quality; if (!TIERS[S.tier]) throw Object.assign(new Error('no tier'), { reason: 'no-webgl' });
      host.dataset.tier = S.tier; setLoad('טוענים את הרחוב…', 0);
      try { buildRenderer(); } catch (e) { throw Object.assign(new Error('renderer'), { reason: 'no-webgl' }); }
      const tier = TIERS[S.tier], token = loadToken = { aborted: false };
      const o = { signal: token, timeoutMs: LOAD_TIMEOUT_MS, onProgress: (p) => { if (!token.aborted) setLoad(p.total ? `טוענים את הדמויות… ${Math.round(p.loaded / p.total * 100)}%` : 'טוענים את הדמויות…', p.total ? p.loaded / p.total : null); } };
      const who0 = O.cast || (S.view && S.view.cast && S.view.cast[0]), castId = ownerCast(who0);
      // only the player's character is waited for: the street is usable without the owner, who arrives a moment later
      const res = await loadCast(CAST[O.hero] && CAST[O.hero].role === 'player' ? O.hero : heroCast(null), tier, O.base, o);
      if (token.aborted || S.disposed) { disposeObject(res.model); throw Object.assign(new Error('aborted'), { reason: 'aborted' }); }
      S.load.bytes = res.bytes; S.load.ms = Math.round(performance.now() - t0); clips = res.clips; S.heroCast = res.id; S.ownerCast = null;
      setLoad('מסדרים את החנות…', null);
      model = res.model; if (greyOf(O.age)) import('./aging-look.js').then((m) => m.ageLook(model, greyOf(O.age)), () => {}); mats = createMaterials();      // rules ≥ 6: a little grey from 45 on (aging-look.js, on demand)
      env = buildShopEnv(mats, tier, O.shop); scene.add(env.group); for (const m of [mats.matte, mats.satin]) m.shadowSide = THREE.FrontSide;
      env.group.traverse((o) => { if (o.isMesh && !tier.shadow) { o.castShadow = false; } });
      buildNav([]);
      // the hero and the second character (a clone: own skeleton and materials, shared geometry and textures)
      hero = makeActor(model, 1, clips, res.walkSpeed, res.height, res.arms);
      // the owner: her own model when it arrives; if it does not, a re-tinted copy of the player's — never a missing person
      const addOwner = (a, cast) => { if (S.disposed || token.aborted || !scene) { if (a.root) disposeObject(a.root); return; } owner = a; S.ownerCast = cast; owner.label = ownerLabel(who0 || (S.view && S.view.cast && S.view.cast[0])); owner.anim.setAmbient(S.reduced ? 0 : 1); owner.anim.place(OWNER_SPOT.pos[0], OWNER_SPOT.pos[1], OWNER_SPOT.yaw); if (S.flow === 'dialogue') owner.anim.play('talk', { hold: true }); S.dirty = true; start(); };
      loadCast(castId, tier, O.base, { signal: token, timeoutMs: LOAD_TIMEOUT_MS }).then((other) => { if (S.disposed || token.aborted || !scene) return disposeObject(other.model); S.load.bytes += other.bytes; addOwner(makeActor(other.model, 1, other.clips, other.walkSpeed, other.height, other.arms), castId); },
        (e) => { if (S.disposed || token.aborted || !scene || !model) return; console.warn('stage: the owner\'s model did not load, using a copy of the player\'s', e && e.reason); addOwner(makeActor(cloneCharacter(model, tier), 0.96, clips, res.walkSpeed, res.height), 'hero-copy'); });
      hero.anim.setBounds((x, z) => floor.walkable(x, z));
      const st0 = O.start || ENTRY.street; hero.anim.place(st0.pos[0], st0.pos[1], st0.yaw);
      S.zone = hero.anim.position.z < 0.1 ? 'in' : 'out'; S.frontK = S.zone === 'in' ? 1 : 0; env.setFront(S.frontK); applyLight(S.frontK);
      ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; ring.renderOrder = 3; scene.add(ring);
      applyReduced(); resize();
      if (S.view) applyView(S.view, true);
      setCam(O.intro && !S.reduced ? 'arrive' : wantCam(), true);
      // generated props: fetched after the scene is usable, one by one; until (or unless) one arrives its kit stand-in is shown
      S.props = { wanted: propsFor(S.tier).length, loaded: 0, failed: 0, bytes: 0 };
      for (const [name, file] of propsFor(S.tier)) loadProp(O.base + file, WORLD_TINT).then((obj) => { if (S.disposed || token.aborted || !env) { obj.traverse((q) => { if (q.isMesh) { q.geometry.dispose(); if (q.material.map) q.material.map.dispose(); q.material.dispose(); } }); return; } if (!TIERS[S.tier].shadow) obj.traverse((q) => { q.castShadow = false; }); env.addProp(name, obj); S.props.loaded++; S.dirty = true; start(); }, () => { S.props.failed++; });
      setStatus('ready'); tick(0, null, true); S.load.firstFrameMs = Math.round(performance.now() - t0); setPhase('intro'); start();
      return api.state();
    } catch (e) {
      if (!S.disposed) { const reason = e && e.reason === 'timeout' ? 'load-timeout' : e && e.reason === 'no-webgl' ? 'no-webgl' : e && e.reason === 'aborted' ? 'aborted' : 'load-failed'; if (reason === 'load-failed') console.warn('stage: load failed', e); teardown(); setStatus('failed', reason); setPhase('failed'); throw Object.assign(new Error('stage: ' + reason), { reason }); }
      throw Object.assign(new Error('stage: disposed'), { reason: 'aborted' });
    }
  }
  function makeActor(root, scale, tracks, walkSpeed, height, arms) {
    const rig = createRig(root, { scale, height }), anim = createAnimator(rig, { clips: tracks, walkClipSpeed: walkSpeed, arms }); scene.add(rig.group, anim.props);
    if (!blobTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,0.85)'); r.addColorStop(0.5, 'rgba(0,0,0,0.4)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); blobTex = new THREE.CanvasTexture(c); }
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.75), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: TIERS[S.tier].shadow ? 0.3 : 0.5, color: 0x1c140c, toneMapped: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.01; blob.renderOrder = 2; scene.add(blob);
    return { root, rig, anim, blob, label: '' };
  }

  /* ---------------------------------------------------------------- the view → the place and its points */
  function applyView(view, first) {
    const d = env.dress(dressOf(view)); host.dataset.variant = d.variant; host.dataset.closed = d.closed ? '1' : '0'; host.dataset.fill = String(d.fill);
    const boxes = d.boxes ? [[-0.1, -1.5, 0.95, -0.82]] : [];
    if (!nav || nav.extra !== boxes.length) { buildNav(boxes); if (!floor.walkable(hero.anim.position.x, hero.anim.position.z)) recover('place'); }
    const cast = view.cast && view.cast[0]; if (cast) { const lb = ownerLabel(cast); if (owner) owner.label = lb; nameEl.textContent = lb; nameEl.title = cast.mood || ''; }   // the mood is in the sheet's header; the tag stays one short line
    buildPoints(view);
    // small reactions to what just happened (pictures of results the engine already applied)
    const n = view.numbers || {}, now = { offers: (view.offers || []).length, inspected: (n.inspected || []).length, advice: view.advice ? JSON.stringify(view.advice).length : 0, bought: d.fresh, lines: view.dialogue ? view.dialogue.lines.length : -1 };
    if (prev && !first) {
      if (now.bought && !prev.bought) hero.anim.play('success');
      else if (now.offers > prev.offers) {
        // both react to the answer the engine already gave: an accepted offer, a refusal, an insult
        const o = view.offers[view.offers.length - 1]; hero.anim.play(o.accepted ? 'success' : 'disappointment');
        if (owner) owner.anim.play(o.accepted ? 'success' : o.ended || o.hardened ? 'disappointment' : 'talk');
      }
      else if (now.advice !== prev.advice && now.advice) hero.anim.play('phone');
      else if (now.inspected > prev.inspected) { const what = n.inspected[n.inspected.length - 1]; if (what === 'books' || what === 'lease') hero.anim.play('document'); else if (what === 'watch' && S.zone === 'out' && !S.reduced) sitOnBench(); }
      if (now.lines > prev.lines && prev.lines >= 0) speak();
    }
    prev = now; S.dirty = true;
  }
  /** "A day of counting customers": the character sits down on the bench it stands in front of, for a moment, and gets up. */
  function sitOnBench() { const b = ANCHORS.street; if (Math.hypot(heroXZ()[0] - b.stand[0], heroXZ()[1] - b.stand[1]) > 0.5) return; hero.anim.place(b.stand[0], b.stand[1], b.face); hero.anim.play('sit', { seat: false }); S.dirty = true; start(); }
  /** A question was asked: the hero speaks for a moment, then the owner answers. */
  function speak() { clearTimeout(sayT); hero.anim.play('talk'); if (owner) owner.anim.play('listen', { hold: true }); sayT = setTimeout(() => { if (S.disposed || S.flow !== 'dialogue') return; if (owner) owner.anim.play('talk', { hold: true }); hero.anim.play('listen', { hold: true }); }, S.reduced ? 0 : 1100); }
  function buildPoints(view) {
    const acts = new Map((view.actions || []).map((a) => [a.id, a]));
    const list = (view.points || []).filter((p) => ANCHORS[p.anchor] && acts.has(p.action)).map((p) => ({ ...p, a: acts.get(p.action), spot: ANCHORS[p.anchor] }));
    list.push({ id: 'way-in', kind: 'way', label: 'להיכנס לחנות', anchor: 'way-in', action: null, a: null, spot: WAY_IN });
    const sig = list.map((p) => [p.id, p.action, p.a ? p.a.state : '', p.a ? p.a.reason || '' : '', p.label].join('~')).join('|');
    if (sig === pointSig) return; pointSig = sig; guard.changed();
    const focusId = document.activeElement && pointsEl.contains(document.activeElement) ? document.activeElement.dataset.point : null;
    pointsEl.replaceChildren(); points.clear(); menuSig = '~';
    for (const p of list) {
      const st = p.a ? p.a.state : 'available', b = el('button', 's3-pt', { type: 'button', 'data-point': p.id, 'data-kind': p.kind, 'data-state': st });
      if (p.action) b.dataset.does = p.action;   // not data-action: that name belongs to the buttons of the sheet
      const why = st === 'blocked' ? ' — חסום: ' + (p.a.reason || '') : st === 'done' ? ' — כבר נעשה, אפשר לראות שוב' : '';
      b.setAttribute('aria-label', p.label + why); if (st === 'blocked') b.setAttribute('aria-disabled', 'true');
      const ic = el('span', 's3-ic', { 'aria-hidden': 'true' }); ic.textContent = st === 'blocked' ? '🔒' : ICON[p.kind] || '•';
      const lb = el('span', 's3-lb'); lb.textContent = p.label; b.append(ic, lb);
      if (st === 'done') { const ok = el('span', 's3-ok', { 'aria-hidden': 'true' }); ok.textContent = '✓'; b.append(ok); }
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (guard.claimed(e, true)) return; usePoint(p.id, 'tap'); });
      b.addEventListener('focus', () => { if (!locked()) caption(p.label + why, st === 'blocked' ? 'blocked' : 'near'); });
      const ld = el('i', 's3-ld', { 'aria-hidden': 'true' }); ld.hidden = true; b.hidden = true; pointsEl.append(ld, b); points.set(p.id, { ...p, el: b, ld, x: 0, y: 0, ax: 0, ay: 0, shown: false, inRange: false, inMenu: false, offered: false });
    }
    if (focusId && points.has(focusId)) points.get(focusId).el.focus({ preventScroll: true });
  }

  /* ---------------------------------------------------------------- walking and using points */
  const heroXZ = () => [hero.anim.position.x, hero.anim.position.z];
  /** Paths are planned on `nav` (a full body radius away from everything). The collision itself uses `floor`: the same
   *  rectangles 7 cm more generous, so a path that rounds a corner is never stopped by the corner it was planned around. */
  function buildNav(extra) {
    nav = createNav({ ...NAV, block: [...NAV.block, ...extra] }); nav.extra = extra.length;
    floor = createNav({ ...NAV, radius: NAV.radius - 0.07, walk: NAV.walk.map((r) => [r[0] - 0.07, r[1] - 0.07, r[2] + 0.07, r[3] + 0.07]), block: [...NAV.block, ...extra] });
    if (hero) hero.anim.setBounds((x, z) => floor.walkable(x, z));
  }
  const inRange = (pt) => { const p = heroXZ(), s = pt.spot.stand; return Math.hypot(p[0] - s[0], p[1] - s[1]) <= (pt.spot.range || 1) && floor.los(p, s); };
  function walkTo(goal, face, pending) {
    const path = nav.path(heroXZ(), goal); if (!path) { caption('אין דרך להגיע לשם.', 'blocked', 2600); return false; }
    S.pending = pending || null; S.goal = { to: path[path.length - 1], face: face == null ? null : face, t: 0, from: heroXZ(), tries: 0 };
    hero.anim.rest(); hero.anim.walkPath(path, face); ring.position.set(S.goal.to[0], 0.012, S.goal.to[1]); ring.material.opacity = pending ? 0 : 0.9; ring.userData.t = 0; S.dirty = true; start();
    return true;
  }
  /** A point was chosen (tap, click, keyboard). → 'fired' | 'walking' | 'blocked' | 'locked' | 'no-way' */
  function usePoint(id, how) {
    const pt = points.get(id); if (!pt) return 'none';
    if (locked()) { S.refused++; return 'locked'; }
    if (pt.a && pt.a.state === 'blocked') { caption('חסום: ' + (pt.a.reason || 'לא אפשרי כרגע.'), 'blocked', 6000); if (O.onSay) O.onSay(pt.a.reason || 'לא אפשרי כרגע.', 'blocked'); return 'blocked'; }
    if (!pt.action) return walkTo(pt.spot.stand, pt.spot.face, null) ? 'walking' : 'no-way';      // the way in: walking only
    if (inRange(pt)) { S.pending = null; hero.anim.halt(); return fire(pt, how); }
    caption('הולכים אל: ' + pt.label, 'near');
    return walkTo(pt.spot.stand, pt.spot.face, id) ? 'walking' : 'no-way';
  }
  function fire(pt, how) {
    if (locked() || !pt.a || pt.a.state === 'blocked') return 'locked';
    S.fired++; S.goal = null; if (pt.spot.face != null && !S.reduced) hero.anim.face(pt.spot.face);
    if (pt.kind === 'paper') hero.anim.play('document'); else if (pt.kind === 'consult') hero.anim.play('phone');
    caption(pt.label, 'near', 2500);
    if (O.onAction) O.onAction(pt.action, { id: pt.id, kind: pt.kind, anchor: pt.anchor, how });
    return 'fired';
  }
  /** Put the character back on floor it can stand on (it should never be needed; it is here so that nobody is ever stuck). */
  function recover(why) {
    const p = heroXZ(), spot = nav.nearest(p[0], p[1], 2.5) || (S.zone === 'in' ? ENTRY.inside.pos : ENTRY.street.pos);
    hero.anim.place(spot[0], spot[1], hero.anim.yaw); S.goal = null; S.pending = null; S.recoveries++; S.lastRecover = why; S.dirty = true;
  }
  function travel(dt) {
    const g = S.goal; if (!g) return; const p = heroXZ();
    if (!hero.anim.travelling) {
      const arrived = Math.hypot(p[0] - g.to[0], p[1] - g.to[1]) < 0.35, id = S.pending; S.goal = null; S.pending = null;
      if (id && arrived && points.has(id)) { const pt = points.get(id); if (inRange(pt)) fire(pt, 'arrive'); else hint(); } else if (!id) hint();
      return;
    }
    g.t += dt; const moved = Math.hypot(p[0] - g.from[0], p[1] - g.from[1]);
    if (g.t > 1.2) {
      // no progress for 1.2 s, or held back by an obstacle: plan again from here; the second time, stop and say so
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
    if (beat && beat.skippable) { beat.t = beat.dur; S.quietUntil = performance.now() + 600; return; }   // a tap skips the entry move / the exit beat — and the taps that follow it at once are part of that skip, not a walk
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
  function onKeyUp(e) { if (S.keys.delete(e.key) && !S.keys.size && hero) hero.anim.halt(); }
  function keyWalk() {
    if (!S.keys.size || locked()) return; let dx = 0, dz = 0; for (const k of S.keys) { dx += KEY_DIR[k][0]; dz += KEY_DIR[k][1]; }
    if (!dx && !dz) return; const l = Math.hypot(dx, dz), p = heroXZ();
    if (S.mode === 'third') { const yaw = hero.anim.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw), ox = dx; dx = -dz * fx - ox * fz; dz = -dz * fz + ox * fx; }   // forward = the way the character faces
    for (const step of [0.55, 0.3]) { const t = [p[0] + dx / l * step, p[1] + dz / l * step]; if (floor.los(p, t)) { S.goal = null; hero.anim.walkPath([t]); return; } }
    // straight ahead is not floor: slide along what is in the way
    for (const t of [[p[0] + Math.sign(dx) * 0.3, p[1]], [p[0], p[1] + Math.sign(dz) * 0.3]]) if ((t[0] !== p[0] || t[1] !== p[1]) && floor.los(p, t)) { S.goal = null; hero.anim.walkPath([t]); return; }
  }
  /** The usable point the character is standing next to (the nearest one in range), or the way in. */
  function nearestPoint() { let best = null, bd = Infinity; const p = heroXZ(); for (const pt of points.values()) { if (!pt.offered && !(pt.spot.zone === S.zone && !(pt.id === 'way-in' && S.zone === 'in'))) continue; const s = pt.spot.stand, d = Math.hypot(p[0] - s[0], p[1] - s[1]); const ok = pt.action ? inRange(pt) : d < 2.6 && S.zone === 'out'; if (ok && d < bd) { bd = d; best = pt; } } return best; }

  /* ---------------------------------------------------------------- one frame */
  function sim(dt) {
    keyWalk();
    hero.anim.update(dt); if (owner) owner.anim.update(dt); travel(dt);
    const p = hero.anim.position; if (!floor.walkable(p.x, p.z)) recover('off-floor');
    const zone = p.z < 0.12 ? 'in' : 'out';
    if (zone !== S.zone) { S.zone = zone; host.dataset.zone = zone; if (S.phase === 'play') setCam(wantCam()); hint(); }
    const fk = S.zone === 'in' || S.mode === 'third' && false ? 1 : 0, want = S.mode === 'third' ? 0 : fk;
    if (S.frontK !== want) { S.frontK = S.reduced ? want : clamp(S.frontK + Math.sign(want - S.frontK) * dt / 0.45, 0, 1); env.setFront(S.frontK); applyLight(smooth(S.frontK)); }
    if (camAnim) { camAnim.t = Math.min(1, camAnim.t + dt / camAnim.dur); const e = smooth(camAnim.t), f = frameOf(camAnim.name); camera.position.lerpVectors(camAnim.p0, f.pos, e); const tg = camAnim.t0.clone().lerp(f.target, e); camera.fov = camAnim.f0 + (f.fov - camAnim.f0) * e; camera.updateProjectionMatrix(); camera.lookAt(tg); camera.userData.target = tg; if (camAnim.t >= 1) camAnim = null; S.dirty = true; }
    else if (((CAMERAS[S.cam] && CAMERAS[S.cam].follow) || S.mode === 'third') && hero.anim.travelling) placeCamera(frameOf(S.cam));
    if (beat) { beat.t += dt; if (beat.t >= beat.dur) { const b = beat; beat = null; b.done(); } }
    if (ring.material.opacity > 0) { ring.userData.t += dt; ring.material.opacity = Math.max(0, 0.9 - ring.userData.t * 1.3); const k = 1 + ring.userData.t * 0.9; ring.scale.set(k, k, 1); S.dirty = true; }
  }
  function tick(dt, now, force) {
    if (!hero) return;
    for (let rem = Math.min(dt, 0.5); rem > 1e-5;) { const step = Math.min(rem, 1 / 30); sim(step); rem -= step; }
    for (const c of [hero, owner]) if (c) { const q = c.anim.position; c.blob.position.set(q.x, 0.01, q.z + 0.04); }
    const moving = hero.anim.moving || (owner && owner.anim.moving) || camAnim || beat || S.keys.size;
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

  /* Where the points go. A point is NEVER drawn on a person: it stands beside its anchor, joined to it by a thin leader.
     Candidates around the anchor are tried in order; a spot is taken only if it is on the canvas, at least 50 px (centre to
     centre) from every point already placed, and does not touch the screen box of the hero or the owner. A point with no
     free spot goes into the one chip "פעולות נוספות", which opens a list — nothing is ever hidden without a way to it.
     Only the points of the zone the character is in are offered (the rest are in the action list under the scene). */
  const OFFS = [[0, -58], [52, -40], [-52, -40], [64, -2], [-64, -2], [0, -108], [88, -58], [-88, -58], [52, 46], [-52, 46], [0, 62], [108, -2], [-108, -2], [0, -158], [120, -90], [-120, -90]];
  const MIN_GAP = 50, HALF = 24;
  const proj = (x, y, z) => { _v.set(x, y, z).project(camera); return _v.z > 1 ? null : { x: (_v.x + 1) / 2 * stageEl.clientWidth, y: (1 - _v.y) / 2 * stageEl.clientHeight }; };
  /** Screen boxes of the people in the picture: [{id, head: [x0, y0, x1, y1], body: […]}] (CSS pixels of the canvas). */
  function peopleBoxes() {
    const out = [];
    for (const [id, c] of [['hero', hero], ['owner', owner]]) {
      if (!c || (id === 'owner' && S.zone !== 'in' && S.mode === 'fixed')) continue;
      const p = c.anim.position, H = c.rig.height, top = proj(p.x, H + 0.04, p.z), foot = proj(p.x, 0, p.z), chin = proj(p.x, H * 0.82, p.z); if (!top || !foot || !chin) continue;
      const tall = Math.abs(foot.y - top.y), half = Math.max(9, tall * 0.2), cx = (top.x + foot.x) / 2;
      out.push({ id, head: [top.x - half * 0.8, Math.min(top.y, chin.y), top.x + half * 0.8, Math.max(top.y, chin.y)], body: [cx - half, Math.min(top.y, foot.y), cx + half, Math.max(top.y, foot.y)] });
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
    const hp = heroXZ(), list = [...points.values()].sort((a, b) => (a.kind === 'exit') - (b.kind === 'exit') || (near && a.id === near.id ? -1 : near && b.id === near.id ? 1 : Math.hypot(hp[0] - a.spot.stand[0], hp[1] - a.spot.stand[1]) - Math.hypot(hp[0] - b.spot.stand[0], hp[1] - b.spot.stand[1])));
    const hold = guard.held(), gapOf = (pt, q) => (pt.kind === 'exit' || q.exit ? 78 : MIN_GAP);   // [life-env3] while a pointer is down no marker moves, appears or goes
    for (const pt of list) {
      if (hold) { if (pt.shown) placed.push({ x: pt.x, y: pt.y, exit: pt.kind === 'exit' }); continue; }
      const offered = !lock && (S.mode === 'fixed' ? pt.spot.zone === S.zone : !!pt.action || S.zone === 'out') && !(pt.id === 'way-in' && S.zone === 'in');
      let spot = null; const a = offered ? proj(pt.spot.pos[0], pt.spot.pos[1], pt.spot.pos[2]) : null;
      if (a && a.x > -20 && a.x < w + 20 && a.y > -20 && a.y < h + 20) for (const o of pt.kind === 'exit' ? OFFS.concat([[w - 44, 44], [w - 44, h - 84], [44, h - 84]].map((c) => [c[0] - a.x, c[1] - a.y])) : OFFS) {
        const x = a.x + o[0], y = a.y + o[1]; if (x < 30 || x > w - 30 || y < 30 || y > h - 72) continue;
        if (placed.some((q) => Math.hypot(q.x - x, q.y - y) < gapOf(pt, q)) || people.some((b) => hits(x, y, b.body))) continue;
        spot = { x, y }; break;
      }   // the exit: placed last, 78 px from every action, else in a corner
      const show = !!spot; pt.offered = offered; pt.inMenu = offered && !spot; if (pt.inMenu) menu.push(pt);
      if (pt.shown && !show) guard.moved(pt, null);
      if (pt.shown !== show) { pt.shown = show; pt.el.hidden = !show; pt.ld.hidden = !show; if (!show && document.activeElement === pt.el && canvas) canvas.focus({ preventScroll: true }); }   // a point that leaves never takes the focus with it
      pt.inRange = offered && !!pt.action && inRange(pt);
      if (!show) continue;
      placed.push({ ...spot, exit: pt.kind === 'exit' }); guard.moved(pt, spot.x, spot.y); pt.x = spot.x; pt.y = spot.y; pt.ax = a.x; pt.ay = a.y;
      pt.el.style.transform = `translate(${Math.round(spot.x)}px, ${Math.round(spot.y)}px)`; pt.el.dataset.near = near && near.id === pt.id ? '1' : '0'; pt.el.dataset.side = spot.x > w / 2 ? 'r' : 'l';
      const dx = a.x - spot.x, dy = a.y - spot.y, len = Math.max(0, Math.hypot(dx, dy) - HALF);
      pt.ld.style.width = Math.round(len) + 'px'; pt.ld.style.transform = `translate(${Math.round(spot.x)}px, ${Math.round(spot.y)}px) rotate(${Math.atan2(dy, dx).toFixed(3)}rad) translateX(${HALF}px)`;
    }
    // the chip of the points that found no free spot
    const sig = menu.map((p) => p.id + (p.a ? p.a.state : '')).join('|');
    if (sig !== menuSig && !hold) {
      menuSig = sig; moreEl.hidden = !menu.length; moreEl.textContent = 'פעולות נוספות · ' + menu.length; if (!menu.length) { menuEl.hidden = true; moreEl.setAttribute('aria-expanded', 'false'); }
      menuEl.replaceChildren(...menu.map((p) => { const st = p.a ? p.a.state : 'available', b = el('button', 's3-mi', { type: 'button', 'data-menu-point': p.id, 'data-state': st }); b.textContent = (st === 'blocked' ? '🔒 ' : st === 'done' ? '✓ ' : '') + p.label; if (st === 'blocked') b.setAttribute('aria-disabled', 'true'); b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); menuEl.hidden = true; moreEl.setAttribute('aria-expanded', 'false'); usePoint(p.id, 'menu'); }); return b; }));
    }
    S.people = people;
    // the owner's name: a line at the top of the picture (never over a face), while talking or standing at the counter
    const nearOwner = Math.hypot(hp[0] - ANCHORS.counter.stand[0], hp[1] - ANCHORS.counter.stand[1]) < 1.6;
    nameEl.hidden = !(owner && S.zone === 'in' && (S.flow === 'dialogue' || (!lock && nearOwner))); if (!nameEl.hidden) fitName();
    if (!lock && near && capEl.dataset.kind !== 'blocked' && !S.goal) { const t = near.label; if (capEl.textContent !== t) caption(t, 'near'); }
  }

  /* ---------------------------------------------------------------- context loss, teardown */
  function onLost(e) { if (e && e.preventDefault) e.preventDefault(); if (S.lost || S.disposed) return; S.lost = true; stop(); setStatus('failed', 'context-lost'); setPhase('lost'); if (O.onLost) O.onLost('context-lost'); }
  function teardown() {
    stop(); loadToken.aborted = true; clearTimeout(sayT); clearTimeout(capT);
    for (const c of [hero, owner]) if (c) { scene.remove(c.rig.group, c.anim.props, c.blob); c.anim.disposeProps(); c.blob.geometry.dispose(); c.blob.material.dispose(); }
    if (owner) disposeObject(owner.root); if (model) disposeObject(model); hero = owner = model = null;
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
    ready: null,
    state() { return { status: S.status, reason: S.reason, phase: S.phase, tier: S.tier, zone: S.zone, camera: S.cam, mode: S.mode, flow: S.flow, locked: locked(), reducedMotion: S.reduced, paused: S.paused || S.hidden || S.off, software: S.gl ? S.gl.software : null, renderer: S.gl ? S.gl.renderer : null, load: { ...S.load } }; },
    /** Draw this view under this flow state. Cheap when nothing changed. */
    sync(view, flow) {
      S.view = view; const was = S.flow; S.flow = flow; host.dataset.flow = flow || '';
      if (S.status !== 'ready' || !hero) return;
      applyView(view); refreshLock();
      if (flow !== was) {
        if (flow === 'dialogue') {
          const c = points.get('pt-talk'), spot = (c && c.spot) || ANCHORS.counter; S.pending = null;
          if (S.reduced) { hero.anim.place(spot.stand[0], spot.stand[1], spot.face); } else if (Math.hypot(heroXZ()[0] - spot.stand[0], heroXZ()[1] - spot.stand[1]) > 0.4) { const path = nav.path(heroXZ(), spot.stand); if (path) { hero.anim.walkPath(path, spot.face); S.goal = null; } }
          if (owner) owner.anim.play('talk', { hold: true }); hero.anim.play('listen', { hold: true }); caption('');
        } else if (was === 'dialogue') { clearTimeout(sayT); if (owner) owner.anim.rest(); hero.anim.rest(); }
        if (S.phase === 'play') { setCam(wantCam()); if (!locked()) hint(); else if (flow !== 'dialogue') caption(''); }
      }
      S.dirty = true; start();
    },
    /** The short move into the street (brief §10). Resolves when the player has control. A tap or a key skips it. */
    enter() {
      return new Promise((resolve) => {
        if (S.status !== 'ready') return resolve(false);
        const done = () => { setPhase('play'); setCam(wantCam(), true); hint(); S.dirty = true; start(); resolve(true); };
        if (!O.intro || S.reduced) return done();
        setCam('street', false, INTRO_S); beat = { t: 0, dur: INTRO_S, skippable: true, done: () => { camAnim = null; done(); } }; caption('הגענו. הקשה מדלגת.', 'hint'); start();
      });
    },
    /** The beat on the way out: the street, the shop as it is now (its new sign, or its shutters), a small reaction. */
    exit() {
      return new Promise((resolve) => {
        if (S.status !== 'ready' || S.phase === 'exit') return resolve(false);
        setPhase('exit'); S.goal = null; S.pending = null; S.keys.clear(); hero.anim.halt(); caption('');
        if (S.reduced || O.skipExit) { tick(0, null, true); return resolve(true); }
        const d = env.dressed() || {}; hero.anim.place(ENTRY.street.pos[0] + 0.9, ENTRY.street.pos[1] + 0.2, 0); S.zone = 'out'; host.dataset.zone = 'out'; S.frontK = 0; env.setFront(0); applyLight(0);
        setCam('street', true); if (d.fresh) hero.anim.play('success'); else if (d.closed) hero.anim.play('disappointment');
        beat = { t: 0, dur: d.fresh || d.closed ? EXIT_S + 0.5 : EXIT_S * 0.6, skippable: true, done: () => resolve(true) }; S.dirty = true; start();
      });
    },
    /** Walk (without blocking anything) to the point of an action that was chosen from the list. */
    goTo(actionId) { if (S.status !== 'ready' || S.phase !== 'play' || S.reduced) return false; for (const pt of points.values()) if (pt.action === actionId && !inRange(pt)) { const path = nav.path(heroXZ(), pt.spot.stand); if (path) { hero.anim.walkPath(path, pt.spot.face); S.goal = null; S.pending = null; start(); return true; } } return false; },
    usePoint, tapGround,
    setReducedMotion(v) { O.reducedMotion = v; applyReduced(); },
    setCameraMode(m) { if (CAMERA_MODES.includes(m) && camera) { S.mode = m; setCam(wantCam(), true); S.frontK = -1; } },
    pause(on) { S.paused = !!on; if (on) { stop(); S.keys.clear(); } else { S.dirty = true; start(); } },
    /** Where the character stands (so a rebuilt stage — another quality tier — can start from the same spot). */
    where() { return hero ? { pos: heroXZ(), yaw: hero.anim.yaw } : null; },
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
      for (const k of ['status', 'reason', 'phase', 'tier', 'light', 'camera', 'motion', 'zone', 'flow', 'locked', 'variant', 'closed', 'fill']) delete host.dataset[k];
      S.status = 'disposed';
    },
    /** Test and measurement hooks. The game does not call them. */
    debug: {
      get counters() { return { fired: S.fired, refused: S.refused, recoveries: S.recoveries, replans: S.replans, renders: S.renders, lastRecover: S.lastRecover || null }; },
      get lastDisposeInfo() { return S.lastDisposeInfo || null; },
      hero() { return hero ? { x: +hero.anim.position.x.toFixed(3), z: +hero.anim.position.z.toFixed(3), yaw: +hero.anim.yaw.toFixed(3), zone: S.zone, travelling: hero.anim.travelling, clip: hero.anim.clip, onFloor: floor.walkable(hero.anim.position.x, hero.anim.position.z), pending: S.pending } : null; },
      owner() { return owner ? { ready: true, x: owner.anim.position.x, z: owner.anim.position.z, clip: owner.anim.clip, label: owner.label, cast: S.ownerCast, height: +owner.rig.height.toFixed(3), heroHeight: +hero.rig.height.toFixed(3), hero: S.heroCast } : null; },
      points() { layoutPoints(); return [...points.values()].map((p) => ({ id: p.id, action: p.action, kind: p.kind, anchor: p.anchor, state: p.a ? p.a.state : 'available', shown: p.shown, inMenu: !!p.inMenu, offered: !!p.offered, x: Math.round(p.x), y: Math.round(p.y), ax: Math.round(p.ax), ay: Math.round(p.ay), inRange: !!p.inRange, label: p.label })); },
      /** The screen boxes of the people, as the layout of the points used them. */
      people() { layoutPoints(); return (S.people || []).map((b) => ({ id: b.id, head: b.head.map(Math.round), body: b.body.map(Math.round) })); },
      /** Canvas-relative CSS pixels of a spot on the floor (to aim a real tap). */
      screenOf(x, z, y = 0) { _v.set(x, y, z).project(camera); return { x: (_v.x + 1) / 2 * stageEl.clientWidth, y: (1 - _v.y) / 2 * stageEl.clientHeight, visible: _v.z < 1 && Math.abs(_v.x) <= 1 && Math.abs(_v.y) <= 1 }; },
      /** Run the scene `seconds` forward in 1/30 s steps without waiting for frames, then draw once. */
      advance(seconds) { if (!hero) return null; for (let i = 0, n = Math.round(seconds * 30); i < n; i++) sim(1 / 30); tick(0, null, true); return api.debug.hero(); },
      freeze(on) { S.frozen = !!on; if (on) stop(); else start(); },
      walkable(x, z) { return nav ? nav.walkable(x, z) : null; },
      path(a, b) { return nav ? nav.path(a, b) : null; },
      place(x, z, yaw = 0) { if (!hero) return false; hero.anim.place(x, z, yaw); S.goal = null; S.pending = null; sim(0); tick(0, null, true); return true; },
      camera() { return camera ? { pos: camera.position.toArray().map((v) => +v.toFixed(3)), target: camera.userData.target ? camera.userData.target.toArray().map((v) => +v.toFixed(3)) : null, fov: camera.fov, name: S.cam, moving: !!camAnim, box: CAMERA_BOX } : null; },
      dressed() { return env ? env.dressed() : null; },
      memory() { return renderer ? { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs ? renderer.info.programs.length : 0 } : null; },
      /** Draw now and read a grid of pixels: how many distinct colours, and how much of the picture is not the backdrop. */
      sample(n = 20) {
        if (!renderer || S.status !== 'ready' || renderer.getContext().isContextLost()) return null; tick(0, null, true);
        const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(4), seen = new Set(); renderer.info.reset(); renderer.render(scene, camera);
        const bg = scene.background.clone().convertLinearToSRGB(), b = [bg.r * 255, bg.g * 255, bg.b * 255]; let filled = 0, warm = 0;
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { gl.readPixels(Math.floor((i + 0.5) * w / n), Math.floor((j + 0.5) * h / n), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); seen.add((px[0] >> 4) << 8 | (px[1] >> 4) << 4 | (px[2] >> 4)); if (Math.abs(px[0] - b[0]) + Math.abs(px[1] - b[1]) + Math.abs(px[2] - b[2]) > 40) filled++; if (px[0] > 200 && px[0] > px[2] * 1.7 && px[1] > px[2] * 1.05 && px[1] < px[0] * 0.75) warm++; }
        return { total: n * n, filled, colours: seen.size, orange: warm, size: [w, h] };
      },
      /** How much of the scene a camera family shows from where the character stands (the experiment of brief §10). */
      probe() {
        tick(0, null, true); const w = stageEl.clientWidth, h = stageEl.clientHeight, meshes = []; env.group.traverse((o) => { if (o.isMesh && o.visible && o.name !== 'blobs') { let p = o.parent, vis = true; while (p) { if (!p.visible) vis = false; p = p.parent; } if (vis) meshes.push(o); } });
        const out = { mode: S.mode, zone: S.zone, canvas: [w, h], total: 0, onScreen: 0, clear: 0, minGapPx: null, heroPx: 0, heroClear: false };
        const scr = []; const seenBy = (x, y, z) => { _v.set(x, y, z).project(camera); if (_v.z > 1 || Math.abs(_v.x) > 0.96 || Math.abs(_v.y) > 0.96) return null; const s = [(_v.x + 1) / 2 * w, (1 - _v.y) / 2 * h]; _w.set(x, y, z); const dir = _w.clone().sub(camera.position), dist = dir.length(); ray.set(camera.position, dir.normalize()); ray.far = dist - 0.35; const hit = ray.intersectObjects(meshes, false); ray.far = Infinity; return { s, clear: hit.length === 0 }; };
        for (const pt of points.values()) { if (!pt.action) continue; out.total++; const r = seenBy(pt.spot.pos[0], pt.spot.pos[1], pt.spot.pos[2]); if (!r) continue; out.onScreen++; if (r.clear) { out.clear++; scr.push(r.s); } }
        for (let i = 0; i < scr.length; i++) for (let j = i + 1; j < scr.length; j++) { const g = Math.hypot(scr[i][0] - scr[j][0], scr[i][1] - scr[j][1]); if (out.minGapPx == null || g < out.minGapPx) out.minGapPx = Math.round(g); }
        const p = hero.anim.position, top = seenBy(p.x, hero.rig.height, p.z), foot = seenBy(p.x, 0.05, p.z), mid = seenBy(p.x, 1.1, p.z);
        if (top && foot) out.heroPx = Math.round(Math.hypot(top.s[0] - foot.s[0], top.s[1] - foot.s[1])); out.heroClear = !!(mid && mid.clear);
        return out;
      },
      /** [life-env3] the tap guard: its counters, its grace, and a marker moved by hand the way a new layout moves it */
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
