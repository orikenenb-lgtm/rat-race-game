// מסלול חיים — THE 3D GLOBE (brief v2 §20). Browser only: three.js (vendored r170, by relative path — no import map, no
// add-on) and the DOM. It is loaded with a dynamic import, only when the globe tab is opened in its 3D view, so a page that
// never shows the globe never fetches three.js.
// It DRAWS the world model (globe/model.js) and REPORTS a pick. It holds no game state and decides nothing: the cards, the
// numbers and every action are the 2D screen's (ui/views/globe.js), and the list alternative there shows the same data.
//   • a procedural sphere; its texture is painted here on a canvas from the hand-authored outlines of
//     content/chapters/countries.js (LAND, COUNTRIES) — no map data set, no image file (docs/life-sim/ASSETS.md "Globe")
//   • rotate with one finger / the mouse / the arrow keys, zoom with two fingers / the wheel / + and − (bounded), pick a
//     country or a marker with a tap or with Enter
//   • markers for what is owned, merged into one marker with a number when they would overlap at the current zoom
//   • draws only when something changed (no frame loop while idle); reduced motion: no glide, the globe jumps
//   • WebGL missing → createGlobe() throws; context lost → state 'lost' and the caller shows the list; restored → 'ready'
import * as THREE from '../../../vendor/three/build/three.module.min.js';
import { COUNTRIES, LAND, shapesOf } from '../content/chapters/countries.js';
import { clusterMarkers, pickCountry } from './model.js';

export const LIMITS = Object.freeze({ distMin: 1.75, distMax: 5.2, latMax: 72, start: { lon: 28, lat: 30, dist: 4.1 } });
const RAD = Math.PI / 180, TEX_W = 2048, TEX_H = 1024;
const COLORS = { ocean0: '#123a63', ocean1: '#1c5a8c', land: '#a9b88a', landEdge: '#6f7f58', open: '#f2b632', openEdge: '#7a4a00', locked: '#8fa6bd', lockedEdge: '#3d5670', planned: '#b8bfc4', plannedEdge: '#6a747b', selected: '#ffffff', grid: 'rgba(255,255,255,.10)' };
const KIND_COLOR = { business: 0xe4572e, stake: 0xf29e4c, property: 0x2a9d8f, fund: 0x6c5ce7 };
/** [lon, lat] in degrees → a point on the unit sphere (the mapping of THREE.SphereGeometry's UVs). */
export const toVec = (lon, lat, r = 1) => new THREE.Vector3(r * Math.cos(lat * RAD) * Math.cos(lon * RAD), r * Math.sin(lat * RAD), -r * Math.cos(lat * RAD) * Math.sin(lon * RAD));
export const webglAvailable = () => { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } };

function paint(cv, data) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, X = (lon) => (lon + 180) / 360 * W, Y = (lat) => (90 - lat) / 180 * H;
  const grad = g.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, COLORS.ocean0); grad.addColorStop(0.5, COLORS.ocean1); grad.addColorStop(1, COLORS.ocean0);
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  g.strokeStyle = COLORS.grid; g.lineWidth = 1; g.beginPath();
  for (let lon = -150; lon <= 180; lon += 30) { g.moveTo(X(lon), 0); g.lineTo(X(lon), H); } for (let lat = -60; lat <= 60; lat += 30) { g.moveTo(0, Y(lat)); g.lineTo(W, Y(lat)); } g.stroke();
  const poly = (shape) => { g.beginPath(); shape.forEach(([lon, lat], i) => (i ? g.lineTo(X(lon), Y(lat)) : g.moveTo(X(lon), Y(lat)))); g.closePath(); };
  g.lineJoin = 'round';
  for (const s of LAND) { poly(s); g.fillStyle = COLORS.land; g.fill(); g.strokeStyle = COLORS.landEdge; g.lineWidth = 2; g.stroke(); }
  const by = Object.fromEntries((data.countries || []).map((c) => [c.id, c]));
  for (const c of COUNTRIES) {
    const d = by[c.id] || { status: 'planned' }, k = d.status === 'open' ? 'open' : d.status === 'locked' ? 'locked' : 'planned', sel = data.selected === c.id;
    // the fill and a thin solid edge are in the texture; the DASHED edge of a country that is not open is drawn as vector
    // lines on the sphere (createGlobe → outlines), so that it stays sharp and evenly spaced at every zoom
    for (const shape of shapesOf(c)) { poly(shape); g.fillStyle = COLORS[k]; g.fill(); g.strokeStyle = sel ? COLORS.selected : COLORS[k + 'Edge']; g.lineWidth = sel ? 7 : k === 'open' ? 3 : 1.5; g.globalAlpha = sel || k === 'open' ? 1 : 0.55; g.stroke(); g.globalAlpha = 1; }
    // a small country would be a few pixels: a ring around its point keeps it findable
    const small = c.shape.reduce((m, p) => Math.max(m, Math.abs(p[0] - c.at[0]), Math.abs(p[1] - c.at[1])), 0) < 4;
    if (small || sel) { g.beginPath(); g.arc(X(c.at[0]), Y(c.at[1]), small ? 15 : 9, 0, Math.PI * 2); g.strokeStyle = sel ? COLORS.selected : COLORS[k + 'Edge']; g.lineWidth = sel ? 6 : 4; g.stroke(); if (small) { g.fillStyle = COLORS[k]; g.globalAlpha = 0.55; g.fill(); g.globalAlpha = 1; } }
  }
}

/**
 * createGlobe(host, {onPick(countryId | null, assetIds[]), onState(status), onView(view), reducedMotion: () => boolean})
 * host: an element that will hold the canvas and the label layer (the caller keeps this element alive between renders).
 * → { setData({countries, markers, selected}), view(), rotateBy(dLon, dLat), zoomBy(factor), focus(countryId), pickCentre(),
 *     resize(), status(), dispose(), debug }
 */
export function createGlobe(host, opts = {}) {
  if (!webglAvailable()) throw new Error('webgl-unavailable');
  const canvas = document.createElement('canvas'); canvas.className = 'gl-canvas'; canvas.setAttribute('aria-hidden', 'true');
  const labels = document.createElement('div'); labels.className = 'gl-labels'; labels.setAttribute('aria-hidden', 'true');
  host.append(canvas, labels);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' }); } catch (e) { canvas.remove(); labels.remove(); throw new Error('webgl-unavailable'); }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50), world = new THREE.Group(); scene.add(world);
  scene.add(new THREE.AmbientLight(0xffffff, 1.15)); const sun = new THREE.DirectionalLight(0xffffff, 1.25); sun.position.set(-2.5, 2.2, 4); scene.add(sun);
  const texCanvas = document.createElement('canvas'); texCanvas.width = TEX_W; texCanvas.height = TEX_H;
  const tex = new THREE.CanvasTexture(texCanvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const sphereGeo = new THREE.SphereGeometry(1, 72, 48), sphereMat = new THREE.MeshLambertMaterial({ map: tex }), sphere = new THREE.Mesh(sphereGeo, sphereMat); world.add(sphere);
  const haloGeo = new THREE.SphereGeometry(1.045, 48, 32), haloMat = new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.16, side: THREE.BackSide }), halo = new THREE.Mesh(haloGeo, haloMat); scene.add(halo);
  const markerGeo = new THREE.SphereGeometry(0.022, 16, 12), stemGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.06, 6), markerGroup = new THREE.Group(); world.add(markerGroup);
  const markerMats = {}; const matOf = (kind) => (markerMats[kind] ||= new THREE.MeshBasicMaterial({ color: KIND_COLOR[kind] || 0x333333 }));
  const stemMat = new THREE.MeshBasicMaterial({ color: 0x1b1b1b });
  // dashed outlines of the countries that are not open: line loops on the sphere (long dashes: locked · short: planned).
  // The dash is kept at about the same size ON THE SCREEN at every zoom (frame() sets the materials' scale).
  const outlineGroup = new THREE.Group(); world.add(outlineGroup);
  const dashMats = { locked: new THREE.LineDashedMaterial({ color: 0x24384d, dashSize: 0.02, gapSize: 0.012 }), planned: new THREE.LineDashedMaterial({ color: 0x4a5258, dashSize: 0.007, gapSize: 0.012 }) };
  let outlineGeos = [];
  function buildOutlines() {
    for (const g of outlineGeos) g.dispose(); outlineGeos = []; outlineGroup.clear();
    const by = Object.fromEntries((data.countries || []).map((c) => [c.id, c]));
    for (const c of COUNTRIES) {
      const d = by[c.id] || { status: 'planned' }; if (d.status === 'open') continue;
      for (const shape of shapesOf(c)) {
        const pts = [];
        for (let i = 0; i < shape.length; i++) { const a = shape[i], b = shape[(i + 1) % shape.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5)); for (let k = 0; k < n; k++) pts.push(toVec(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, 1.004)); }
        pts.push(pts[0].clone());
        const geo = new THREE.BufferGeometry().setFromPoints(pts), line = new THREE.Line(geo, dashMats[d.status === 'locked' ? 'locked' : 'planned']);
        line.computeLineDistances(); line.userData = { id: c.id, kind: d.status === 'locked' ? 'locked' : 'planned', points: pts.length }; outlineGeos.push(geo); outlineGroup.add(line);
      }
    }
  }
  const dashScale = () => (LIMITS.start.dist - 1) / Math.max(0.2, v.dist - 1);        // nearer → more dashes per unit of the sphere: the same length on the screen

  const v = { ...LIMITS.start }, target = { lon: null, lat: null, t0: 0, from: null };
  let data = { countries: [], markers: [], selected: null }, clusters = [], status = 'ready', dirty = true, raf = 0, disposed = false, w = 0, h = 0, clusterDeg = -1;
  const setStatus = (s) => { if (s !== status) { status = s; if (opts.onState) opts.onState(s); } };
  const clampView = () => { v.lat = Math.max(-LIMITS.latMax, Math.min(LIMITS.latMax, v.lat)); v.dist = Math.max(LIMITS.distMin, Math.min(LIMITS.distMax, v.dist)); v.lon = ((v.lon + 540) % 360) - 180; };
  const applyView = () => { world.rotation.set(v.lat * RAD, (-90 - v.lon) * RAD, 0); camera.position.set(0, 0, v.dist); camera.lookAt(0, 0, 0); };
  const degPerPx = () => (2 * Math.tan(17 * RAD) * (v.dist - 1) / Math.max(1, h)) / RAD;        // degrees of the globe under one CSS pixel at the centre
  function buildMarkers() {
    const deg = Math.max(0.6, degPerPx() * 22); if (Math.abs(deg - clusterDeg) < clusterDeg * 0.15 && clusters.length) return; clusterDeg = deg;
    clusters = clusterMarkers(data.markers || [], deg);
    markerGroup.clear();
    for (const c of clusters) {
      const p = toVec(c.at[0], c.at[1], 1.06), s = toVec(c.at[0], c.at[1], 1.03), m = new THREE.Mesh(markerGeo, matOf(c.count > 1 ? 'cluster' : c.kinds[0])), stem = new THREE.Mesh(stemGeo, stemMat);
      m.position.copy(p); m.scale.setScalar(c.count > 1 ? 1.5 : 1); stem.position.copy(s); stem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize()); markerGroup.add(stem, m);
    }
    markerMats.cluster ||= new THREE.MeshBasicMaterial({ color: 0x111111 });
  }
  /** A point of the globe → CSS pixels inside the host, and whether it faces the camera. */
  function project(lon, lat, r = 1) {
    const p = toVec(lon, lat, r).applyEuler(world.rotation), front = p.z > 0.12, q = p.clone().project(camera);
    return { x: (q.x + 1) / 2 * w, y: (1 - q.y) / 2 * h, front };
  }
  function drawLabels() {
    const out = [];
    for (const c of data.countries || []) { if (c.status !== 'open' && data.selected !== c.id) continue; const s = project(c.at[0], c.at[1], 1.0); if (s.front) out.push(`<span class="gl-name${data.selected === c.id ? ' sel' : ''}" style="left:${s.x.toFixed(1)}px;top:${(s.y + 14).toFixed(1)}px">${c.name}</span>`); }
    for (const c of clusters) { if (c.count < 2) continue; const s = project(c.at[0], c.at[1], 1.06); if (s.front) out.push(`<span class="gl-count" style="left:${s.x.toFixed(1)}px;top:${s.y.toFixed(1)}px">${c.count}</span>`); }
    labels.innerHTML = out.join('');
  }
  function frame(now) {
    raf = 0; if (disposed || status !== 'ready') return;
    if (!canvas.isConnected) { dirty = true; return; }                                           // the tab is not shown: nothing is drawn until it is
    if (target.from) {
      const k = Math.min(1, (now - target.t0) / 420), e = 1 - (1 - k) * (1 - k); let dl = target.lon - target.from.lon; dl = ((dl + 540) % 360) - 180;
      v.lon = target.from.lon + dl * e; v.lat = target.from.lat + (target.lat - target.from.lat) * e; if (k >= 1) target.from = null; dirty = true;
    }
    if (!dirty) return; dirty = false;
    clampView(); applyView(); buildMarkers(); dashMats.locked.scale = dashMats.planned.scale = dashScale();
    if (renderer.getContext().isContextLost()) { setStatus('lost'); return; }
    renderer.render(scene, camera); drawLabels();
    if (opts.onView) opts.onView({ ...v });
    if (target.from) request();
  }
  const request = () => { if (!raf && !disposed) raf = requestAnimationFrame(frame); };
  const touch = () => { dirty = true; request(); };
  function resize() {
    const r = host.getBoundingClientRect(), nw = Math.max(1, Math.round(r.width)), nh = Math.max(1, Math.round(r.height)); if (nw === w && nh === h) return;
    w = nw; h = nh; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); clusterDeg = -1; touch();
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null; if (ro) ro.observe(host);

  /* ---- input: one pointer rotates, two zoom, a short tap picks */
  const ptr = new Map(); let moved = 0, pinch = 0, loseExt = null;
  const hitGlobe = (cx, cy) => {
    const r = canvas.getBoundingClientRect(), ndc = new THREE.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), ray = new THREE.Raycaster(); ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(sphere, false)[0]; if (!hit) return null;
    const p = world.worldToLocal(hit.point.clone()).normalize();
    return [Math.atan2(-p.z, p.x) / RAD, Math.asin(Math.max(-1, Math.min(1, p.y))) / RAD];
  };
  function pickAt(cx, cy) {
    const r = canvas.getBoundingClientRect(), x = cx - r.left, y = cy - r.top;
    let best = null, bd = 26;                                                                   // a marker first: it is the smaller target
    for (const c of clusters) { const s = project(c.at[0], c.at[1], 1.06); if (!s.front) continue; const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = c; } }
    if (best) return { country: best.country, assets: best.ids.slice() };
    const pt = hitGlobe(cx, cy); if (!pt) return { country: null, assets: [] };
    return { country: pickCountry(pt, Math.max(2.5, degPerPx() * 22)), assets: [] };
  }
  const onDown = (e) => { canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) moved = 0; target.from = null; };
  const onMove = (e) => {
    const a = ptr.get(e.pointerId); if (!a) return;
    if (ptr.size === 1) { const dx = e.clientX - a[0], dy = e.clientY - a[1]; moved += Math.abs(dx) + Math.abs(dy); const k = degPerPx(); v.lon -= dx * k; v.lat += dy * k; touch(); }
    ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 2) { const [p, q] = [...ptr.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinch > 0) { v.dist *= pinch / d; touch(); } pinch = d; moved += 10; }
  };
  const onUp = (e) => { const had = ptr.has(e.pointerId); ptr.delete(e.pointerId); if (ptr.size < 2) pinch = 0; if (had && ptr.size === 0 && moved < 8 && e.type === 'pointerup') { const r = pickAt(e.clientX, e.clientY); if (opts.onPick) opts.onPick(r.country, r.assets); } };
  const onWheel = (e) => { e.preventDefault(); v.dist *= e.deltaY > 0 ? 1.12 : 1 / 1.12; touch(); };
  const onLost = (e) => { e.preventDefault(); setStatus('lost'); };
  const onRestored = () => { tex.needsUpdate = true; setStatus('ready'); touch(); };
  canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false }); canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onRestored);

  const api = {
    setData(d) { const sel = d.selected !== data.selected, shape = JSON.stringify((d.countries || []).map((c) => [c.id, c.status])) !== JSON.stringify((data.countries || []).map((c) => [c.id, c.status]));
      const mk = JSON.stringify(d.markers) !== JSON.stringify(data.markers); data = { countries: d.countries || [], markers: d.markers || [], selected: d.selected || null };
      if (shape || !api._painted) buildOutlines();
      if (sel || shape || !api._painted) { paint(texCanvas, data); tex.needsUpdate = true; api._painted = true; } if (mk) clusterDeg = -1; touch(); },
    view: () => ({ ...v }),
    rotateBy(dLon, dLat) { target.from = null; v.lon += dLon; v.lat += dLat; clampView(); touch(); return { ...v }; },
    zoomBy(f) { v.dist *= f; clampView(); touch(); return { ...v }; },
    /** Turn the globe so that a country faces the viewer (a short glide; a jump with reduced motion). */
    focus(id) { const c = COUNTRIES.find((x) => x.id === id); if (!c) return false; const lat = Math.max(-LIMITS.latMax, Math.min(LIMITS.latMax, c.at[1]));
      if (opts.reducedMotion && opts.reducedMotion()) { v.lon = c.at[0]; v.lat = lat; target.from = null; } else { target.from = { lon: v.lon, lat: v.lat }; target.lon = c.at[0]; target.lat = lat; target.t0 = performance.now(); }
      touch(); return true; },
    /** What is under the middle of the view (the keyboard's "pick"). */
    pickCentre() { const r = canvas.getBoundingClientRect(); return pickAt(r.left + r.width / 2, r.top + r.height / 2); },
    resize, status: () => status,
    dispose() { if (disposed) return; disposed = true; cancelAnimationFrame(raf); if (ro) ro.disconnect();
      canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('wheel', onWheel); canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onRestored);
      for (const x of [sphereGeo, haloGeo, markerGeo, stemGeo, sphereMat, haloMat, stemMat, tex, ...Object.values(markerMats), ...Object.values(dashMats), ...outlineGeos]) x.dispose();
      renderer.dispose(); canvas.remove(); labels.remove(); },
    canvas,
    // for the browser suite: read the picture back, find a country on the screen, lose the context on purpose
    debug: {
      /** Draw now and sample an n × n grid: → {total, globe (pixels that are not transparent), colours}. */
      sample(n = 24) { dirty = true; frame(performance.now()); const gl = renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(4), seen = new Set(); let globe = 0;
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { gl.readPixels(Math.floor((i + 0.5) * W / n), Math.floor((j + 0.5) * H / n), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (px[3] > 200) { globe++; seen.add((px[0] >> 4) + ',' + (px[1] >> 4) + ',' + (px[2] >> 4)); } }
        return { total: n * n, globe, colours: seen.size }; },
      screenOf(id) { const c = COUNTRIES.find((x) => x.id === id); if (!c) return null; dirty = true; frame(performance.now()); const s = project(c.at[0], c.at[1]), r = canvas.getBoundingClientRect(); return { x: r.left + s.x, y: r.top + s.y, front: s.front }; },
      /** The dashed outlines: vector lines, with the scale that keeps a dash the same size on the screen. */
      outlines: () => ({ scale: dashMats.locked.scale, lines: outlineGroup.children.map((l) => ({ ...l.userData, dashed: !!l.material.isLineDashedMaterial })) }),
      clusters: () => clusters.map((c) => ({ count: c.count, ids: c.ids.slice(), country: c.country })),
      settle() { if (target.from) { v.lon = target.lon; v.lat = target.lat; target.from = null; } dirty = true; frame(performance.now()); return { ...v }; },
      lose() { loseExt = loseExt || renderer.getContext().getExtension('WEBGL_lose_context'); if (loseExt) loseExt.loseContext(); return !!loseExt; },      // (the extension cannot be asked for once the context is lost)
      restore() { if (loseExt) loseExt.restoreContext(); return !!loseExt; },
      info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, three: THREE.REVISION }),
    },
  };
  resize(); applyView(); touch();
  return api;
}
