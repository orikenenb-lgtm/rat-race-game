// Auto camera — the pure framing maths (Node, no browser). Run: node tests/auto_camera.test.mjs
//  T-rect  : largestFreeRect — the unobstructed part of a viewport under HUD / bar / report rects
//  T-proj  : projectPoint — the look-at target lands in the middle of the safe rect; right is right, far is up
//  T-goal  : frameGoal — target between the pawn and the landing tile (nearer the pawn), the smallest distance that holds the
//            pawn's neighbourhood, its head, the landing tile and the path inside the padded safe rect, on every viewport of the
//            brief (390×844, 360×640, 844×390, 1280×800); never closer than rest, never farther than the overview; the pawn is
//            never left behind a panel even when the move cannot fit
//  T-opt   : null.js / board2d.js export the optional camera calls (SCENE_OPTIONAL)
import { AUTO_CAM, largestFreeRect, viewOffset, projectPoint, frameGoal, screenOf, safePad } from '../js/render/camframe.js';
let n = 0, fails = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const R = (left, top, right, bottom) => ({ left, top, right, bottom });

/* ---------- T-rect */
{
  const full = largestFreeRect(390, 844, []);
  ok(full.x0 === 0 && full.y0 === 0 && full.x1 === 390 && full.y1 === 844, 'no blockers → the whole viewport ' + JSON.stringify(full));
  // portrait phone: HUD rows on top (to y=194), bar at the bottom (from y=652)
  const p = largestFreeRect(390, 844, [R(8, 8, 382, 104), R(8, 110, 382, 194), R(8, 656, 382, 836)]);
  ok(p.x0 === 0 && p.x1 === 390 && p.y0 >= 194 && p.y0 <= 202 && p.y1 <= 656 && p.y1 >= 648, 'portrait: the band between the HUD and the bar ' + JSON.stringify(p));
  // desktop: HUD on top, bar bottom-left, report on the right
  const d = largestFreeRect(1280, 800, [R(10, 10, 1270, 80), R(10, 610, 916, 790), R(928, 184, 1270, 790)]);
  ok(d.x0 === 0 && d.x1 <= 928 && d.x1 >= 920 && d.y0 >= 80 && d.y0 <= 88 && d.y1 <= 610 && d.y1 >= 600, 'desktop: left of the report, between HUD and bar ' + JSON.stringify(d));
  // a thin strip (844×16) loses to a smaller but usable hole (150×110)
  const l = largestFreeRect(844, 390, [R(0, 0, 844, 184), R(160, 200, 844, 390), R(0, 310, 160, 390)]);
  ok(l.x0 === 0 && l.x1 <= 160 && l.y0 >= 184 && l.y1 <= 310 && l.y1 - l.y0 >= 100, 'a compact hole beats a long thin strip ' + JSON.stringify(l));
  // every blocker is outside the result; the result is inside the viewport
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  let bad = 0;
  for (let k = 0; k < 200; k++) {
    const W = 320 + Math.floor(rnd() * 1000), H = 320 + Math.floor(rnd() * 700); const bl = [];
    for (let i = 0; i < 1 + Math.floor(rnd() * 6); i++) { const x = rnd() * W, y = rnd() * H; bl.push(R(x, y, x + rnd() * W * 0.6, y + rnd() * H * 0.4)); }
    const r = largestFreeRect(W, H, bl);
    if (r.x0 < 0 || r.y0 < 0 || r.x1 > W || r.y1 > H || r.x1 < r.x0 || r.y1 < r.y0) bad++;
    for (const b of bl) if (r.x1 - r.x0 > 0 && r.y1 - r.y0 > 0 && b.left < r.x1 - 8 && b.right > r.x0 + 8 && b.top < r.y1 - 8 && b.bottom > r.y0 + 8) bad++;
  }
  ok(bad === 0, 'random layouts: the rect is inside the viewport and overlaps no blocker (' + bad + ')');
  const none = largestFreeRect(400, 400, [R(0, 0, 400, 400)]);
  ok(none.x1 - none.x0 === 0 && none.y1 - none.y0 === 0, 'everything covered → a zero-area rect');
  const off = viewOffset(390, 844, { x0: 0, y0: 200, x1: 390, y1: 650 });
  ok(off.x === 0 && off.y === 422 - 425, 'viewOffset = screen centre − safe centre');
}

/* ---------- T-proj */
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const PORT = norm([0, 0.84, 0.55]), LAND = norm([0.07, 0.66, 0.75]);
{
  const safe = { x0: 0, y0: 200, x1: 390, y1: 650 };
  const o = { W: 390, H: 844, safe, fovDeg: 42, dir: PORT, ty: 0.3 };
  const g = { tx: 3, tz: -4, dist: 25 };
  const c = screenOf(o, g, 3, 0.3, -4);
  ok(near(c.x, 195, 1e-6) && near(c.y, 425, 1e-6), 'the target projects to the safe rect centre ' + JSON.stringify(c));
  ok(screenOf(o, g, 5, 0.3, -4).x > c.x && screenOf(o, g, 1, 0.3, -4).x < c.x, '+x is to the right (camera on the +z side)');
  ok(screenOf(o, g, 3, 0.3, -8).y < c.y && screenOf(o, g, 3, 0.3, 0).y > c.y, 'far (−z) is up, near is down');
  ok(screenOf(o, g, 3, 3, -4).y < c.y, 'higher is up');
  const a = Math.abs(screenOf(o, { ...g, dist: 20 }, 6, 0.3, -4).x - 195), b = Math.abs(screenOf(o, { ...g, dist: 40 }, 6, 0.3, -4).x - 195);
  ok(b < a && near(a / b, 2, 0.05), 'twice as far → half the size');
  ok(screenOf(o, g, 3, 80, 80).z < 0, 'a point behind the camera has negative depth');
  const out = { x: 0, y: 0, z: 0 };
  ok(projectPoint({ tx: 0, ty: 0, tz: 0, dx: 0, dy: 0, dz: 1, dist: 10, tanV: 1, W: 200, H: 100, ox: 0, oy: 0 }, 0, 10, 0, out) === out && near(out.y, 0) && near(out.x, 100), 'projectPoint writes into out; the frustum edge is the screen edge');
}

/* ---------- T-goal */
const SZ = 2.25;
const VIEWS = {
  'portrait 390×844': { W: 390, H: 844, safe: { x0: 0, y0: 194, x1: 390, y1: 652 }, dir: PORT, restDist: 21.3, maxDist: 102 },
  'portrait 360×640': { W: 360, H: 640, safe: { x0: 0, y0: 180, x1: 360, y1: 430 }, dir: PORT, restDist: 22.7, maxDist: 88 },
  'landscape 844×390': { W: 844, H: 390, safe: { x0: 0, y0: 184, x1: 160, y1: 310 }, dir: LAND, restDist: 12, maxDist: 70 },
  'desktop 1280×800': { W: 1280, H: 800, safe: { x0: 0, y0: 82, x1: 922, y1: 606 }, dir: LAND, restDist: 12.5, maxDist: 55 },
};
const E = 11.25;                                   // the board's edge line (40 tiles, 11 per side)
const tile = (i) => { const s = Math.floor(i / 10), k = i % 10, a = -E + k * SZ; return s === 0 ? [-a, E] : s === 1 ? [-E, -a] : s === 2 ? [a, -E] : [E, a]; };
const insideSafe = (p, safe, pad = 0) => p.z > 0 && p.x >= safe.x0 + pad - 0.01 && p.x <= safe.x1 - pad + 0.01 && p.y >= safe.y0 + pad - 0.01 && p.y <= safe.y1 - pad + 0.01;
for (const [name, v] of Object.entries(VIEWS)) {
  const base = { ...v, fovDeg: 42, sz: SZ, ty: 0.3 };
  const pad = safePad(v.safe);
  let restBad = 0, moveBad = 0, tokenBad = 0, tBad = 0, dBad = 0, n2 = 0, fitsN = 0;
  for (let from = 0; from < 40; from++) {
    // at rest: the target is the pawn, the distance ≥ rest, the pawn (foot + head) inside the padded safe rect
    const t = tile(from); const o = { ...base, token: t, dest: null, path: null };
    const g = frameGoal(o);
    if (!near(g.tx, t[0]) || !near(g.tz, t[1]) || g.dist < v.restDist - 1e-6 || g.dist > v.maxDist + 1e-6) restBad++;
    if (!insideSafe(screenOf(o, g, t[0], 0, t[1]), v.safe, pad) || !insideSafe(screenOf(o, g, t[0], AUTO_CAM.tokenTop, t[1]), v.safe, pad)) tokenBad++;
    for (let steps = 2; steps <= 12; steps++) {
      n2++;
      const path = []; for (let s = 1; s <= steps; s++) path.push(tile((from + s) % 40));
      const d = path[path.length - 1]; const om = { ...base, token: t, dest: d, path, pathFrom: 0 };
      const gm = frameGoal(om);
      if (gm.dist < v.restDist - 1e-6 || gm.dist > Math.min(v.maxDist, gm.rest * AUTO_CAM.zoomOut) + 1e-6 || !near(gm.rest, g.dist, 1e-9)) dBad++;
      // the target lies on the segment pawn → landing, never past the bias point
      const L = Math.hypot(d[0] - t[0], d[1] - t[1]), a = Math.hypot(gm.tx - t[0], gm.tz - t[1]), b = Math.hypot(gm.tx - d[0], gm.tz - d[1]);
      if (!near(a + b, L, 1e-4) || a > AUTO_CAM.bias * L + 1e-6) tBad++;
      // the pawn is always inside the padded safe rect — foot and head
      if (!insideSafe(screenOf(om, gm, t[0], 0, t[1]), v.safe, pad) || !insideSafe(screenOf(om, gm, t[0], AUTO_CAM.tokenTop, t[1]), v.safe, pad)) tokenBad++;
      if (gm.fits) {
        fitsN++;
        if (!near(a, AUTO_CAM.bias * L, 1e-6)) tBad++;
        // the landing tile, its arrow and every tile on the way are inside too
        const pts = [[d[0], 0, d[1]], [d[0], AUTO_CAM.destTop, d[1]], ...path.map((p) => [p[0], 0, p[1]])];
        for (const p of pts) if (!insideSafe(screenOf(om, gm, ...p), v.safe, pad)) { moveBad++; break; }
        // smallest: unless it is the rest distance, a 3 % closer camera drops something
        if (gm.dist > v.restDist + 0.05) {
          const closer = { ...gm, dist: gm.dist * 0.97 };
          const k = gm.k, A = SZ * AUTO_CAM.tokenTiles * k, B = SZ * AUTO_CAM.destTiles * k;
          const all = [...pts, [t[0], AUTO_CAM.tokenTop, t[1]]];
          for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) all.push([t[0] + sx * A, 0, t[1] + sz * A], [d[0] + sx * B, 0, d[1] + sz * B]);
          if (all.every((p) => insideSafe(screenOf(om, closer, ...p), v.safe, pad))) dBad++;
        }
      }
    }
  }
  ok(restBad === 0, `${name}: at rest the target is the pawn and rest ≤ dist ≤ overview (${restBad})`);
  ok(tokenBad === 0, `${name}: the pawn (foot and head) is inside the padded safe rect, at rest and in every move (${tokenBad})`);
  ok(tBad === 0, `${name}: the target is between the pawn and the landing tile, at the bias point when the move fits (${tBad})`);
  ok(moveBad === 0, `${name}: when a move fits, the landing tile, its arrow and the path are inside the safe rect (${moveBad})`);
  ok(dBad === 0, `${name}: the distance is within [rest, zoomOut × rest ≤ overview] and minimal (${dBad})`);
  ok(fitsN > 20, `${name}: short moves fit whole (${fitsN}/${n2})`);
}
{
  // a short move keeps the rest distance; a long one zooms out; the remaining path shrinks the frame as the pawn advances
  const v = VIEWS['portrait 390×844']; const base = { ...v, fovDeg: 42, sz: SZ, ty: 0.3 };
  const path = []; for (let s = 1; s <= 9; s++) path.push(tile(2 + s));
  const g0 = frameGoal({ ...base, token: tile(2), dest: tile(11), path, pathFrom: 0 }, {});
  const g1 = frameGoal({ ...base, token: tile(9), dest: tile(11), path, pathFrom: 7 }, {});
  const g2 = frameGoal({ ...base, token: tile(11), dest: tile(11), path, pathFrom: 9 }, {});
  const rest = frameGoal({ ...base, token: tile(11), dest: null, path: null }, {});
  ok(g0.dist > g1.dist && g1.dist >= g2.dist && near(g2.dist, rest.dist, 0.01) && near(g2.tx, rest.tx) && near(g2.tz, rest.tz), `the frame tightens toward the rest framing as the pawn arrives (${g0.dist.toFixed(1)} → ${g1.dist.toFixed(1)} → ${g2.dist.toFixed(1)})`);
  const short = frameGoal({ ...base, token: tile(2), dest: tile(4), path: [tile(3), tile(4)], pathFrom: 0 }, {});
  ok(short.fits && short.dist >= rest.dist && short.dist < rest.dist * 1.6, `a 2-step move fits with a small zoom-out (${rest.dist.toFixed(1)} → ${short.dist.toFixed(1)})`);
  const far = frameGoal({ ...base, token: tile(2), dest: tile(22), path: null }, {});
  ok(!far.fits && near(far.dist, far.rest * AUTO_CAM.zoomOut, 1e-6) && Math.hypot(far.tx - tile(2)[0], far.tz - tile(2)[1]) > 0.5, 'a move across the board: the zoom-out limit, the target as far toward the landing tile as the pawn allows');
  const out = {}; ok(frameGoal({ ...base, token: tile(0), dest: null, path: null }, out) === out, 'frameGoal writes into out');
  // a phone: the zoom-out limit counts from a fixed distance (zoomFrom × phoneZoomOut), never below the local rest
  const ph = frameGoal({ ...base, token: tile(2), dest: tile(22), path: null, zoomOut: AUTO_CAM.phoneZoomOut, zoomFrom: v.restDist }, {});
  ok(AUTO_CAM.phoneZoomOut <= 1.3 && near(ph.dist, Math.max(ph.rest, v.restDist * AUTO_CAM.phoneZoomOut), 1e-6) && ph.dist < far.dist, `phone cap: a long move pulls back to ${ph.dist.toFixed(1)} (≤ ${AUTO_CAM.phoneZoomOut} × ${v.restDist.toFixed(1)}), not ${far.dist.toFixed(1)}`);
  for (let i = 0; i < 40; i++) {
    const g = frameGoal({ ...base, token: tile(i), dest: tile((i + 9) % 40), path: null, zoomOut: AUTO_CAM.phoneZoomOut, zoomFrom: v.restDist }, {});
    if (g.dist > Math.max(g.rest, v.restDist * AUTO_CAM.phoneZoomOut) + 1e-6) { ok(false, 'phone cap exceeded at tile ' + i); break; }
    if (i === 39) ok(true, 'phone cap: no move from any tile pulls back beyond max(rest, 1.3 × the follow distance)');
  }
  // the inward anchor: with the board's centre given, the frame's middle sits 0.6 tile inward of the pawn, which stays inside
  for (const [vn, vv] of Object.entries(VIEWS)) {
    const b2 = { ...vv, fovDeg: 42, sz: SZ, ty: 0.3, centre: [0, 0] }; let bad = 0;
    for (let i = 0; i < 40; i++) {
      const t = tile(i); const o = { ...b2, token: t, dest: null, path: null }; const g = frameGoal(o, {});
      const sh = Math.hypot(g.tx - t[0], g.tz - t[1]), inward = Math.hypot(g.tx, g.tz) < Math.hypot(t[0], t[1]);
      if (!inward || !near(sh, AUTO_CAM.inset * SZ * g.k, 1e-6)) bad++;
      if (!insideSafe(screenOf(o, g, t[0], 0, t[1]), vv.safe, safePad(vv.safe)) || !insideSafe(screenOf(o, g, t[0], AUTO_CAM.tokenTop, t[1]), vv.safe, safePad(vv.safe))) bad++;
      const d = tile((i + 7) % 40); const om = { ...b2, token: t, dest: d, path: null }; const gm = frameGoal(om, {});
      if (!insideSafe(screenOf(om, gm, t[0], 0, t[1]), vv.safe, safePad(vv.safe)) || !insideSafe(screenOf(om, gm, t[0], AUTO_CAM.tokenTop, t[1]), vv.safe, safePad(vv.safe))) bad++;
    }
    ok(bad === 0, `${vn}: inward anchor — the frame's middle is ${AUTO_CAM.inset} tile inward, the pawn stays inside (${bad})`);
  }
  // degenerate safe rects never throw and keep the pawn at the centre
  const z = frameGoal({ ...base, safe: { x0: 100, y0: 100, x1: 100, y1: 100 }, token: tile(5), dest: tile(15), path: null }, {});
  ok(Number.isFinite(z.dist) && Number.isFinite(z.tx) && near(z.tx, tile(5)[0]) && near(z.tz, tile(5)[1]), 'zero-area safe rect: finite, target on the pawn');
}

/* ---------- T-opt */
{
  const nul = await import('../js/render/null.js'); const b2d = await import('../js/render/board2d.js');
  for (const f of ['autoCamera', 'recenter', 'frameMove']) {
    ok(nul.SCENE_OPTIONAL.includes(f), 'SCENE_OPTIONAL has ' + f);
    ok(typeof nul[f] === 'function' && typeof b2d[f] === 'function', 'null.js and board2d.js export ' + f);
    let threw = false; try { nul[f](); b2d[f](); nul[f](3, [4, 5]); b2d[f](null); } catch (e) { threw = true; } ok(!threw, f + '() is a no-op without a 3D scene');
  }
  ok(nul.autoCamera() === false && b2d.autoCamera() === false, 'no camera → autoCamera() reads false');
  ok(nul.SCENE_API.length === 48, 'SCENE_API unchanged (48)');
}
console.log(`auto_camera: ${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
