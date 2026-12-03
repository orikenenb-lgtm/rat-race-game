// Auto camera — the pure framing maths (no three.js, no DOM): node-testable (tests/auto_camera.test.mjs) and used by scene.js.
// Conventions: world = y up, the board lies in the x/z plane; `dir` = unit vector from the look-at target toward the camera;
// screen = CSS px, y down. `off` = the camera's view offset (three.js setViewOffset(W, H, off.x, off.y, W, H)): a point that the
// plain camera draws at (sx, sy) is drawn at (sx - off.x, sy - off.y), so off = screen centre - safe-rect centre puts the look-at
// target in the middle of the safe rect.

export const AUTO_CAM = Object.freeze({
  bias: 0.4,          // look-at target = token + bias · (landing − token): between the two, nearer the token
  tokenTiles: 1.5,    // the token's neighbourhood kept in view: ± this many tiles around it
  destTiles: 0.75,    // the landing tile itself (and a little around it)
  tokenTop: 2.7,      // world height of the pawn's head / the landing arrow: kept inside the safe rect too
  destTop: 2.9,
  inset: 0.6,         // the frame's centre sits this many tiles inward of the pawn (toward the board's middle): more board, less void
  zoomOut: 1.75,         // a move never pulls the camera back more than this × the resting distance (the pawn stays readable)
  phoneZoomOut: 1.3,  // the same limit on a phone (short side ≤ 520 px): the tile labels stay legible; the landing tile comes into view as the pawn walks
  easeInMs: 260,      // the follow gain ramps up over this time (ease in); the exponential chase eases out — ≈ 0.75 s in all
  rate: 5.5,          // chase rate (1/s) of the exponential smoothing in scene.js camStep
});

/** Inner padding (px) of a safe rect: the token never sits right at the edge of the HUD / bar. */
export function safePad(safe) {
  const m = Math.min(safe.x1 - safe.x0, safe.y1 - safe.y0);
  return Math.max(4, Math.min(28, m * 0.08));
}

/**
 * The largest unobstructed rectangle of a W×H viewport, given the rects of the panels that cover the canvas.
 * Rasterised on a `cell` px grid; "largest" = area weighted toward compact shapes (a 12 px strip between two panels loses to
 * a smaller but usable hole). blockers: [{left, top, right, bottom}] (DOMRect-like). Returns {x0, y0, x1, y1}; the whole viewport
 * when nothing blocks; a zero-area rect at the centre when everything is covered.
 */
export function largestFreeRect(W, H, blockers = [], cell = 8) {
  const cols = Math.max(1, Math.floor(W / cell)), rows = Math.max(1, Math.floor(H / cell));
  const grid = new Uint8Array(cols * rows);
  for (const b of blockers) {
    if (!b || !(b.right > b.left) || !(b.bottom > b.top)) continue;
    const c0 = Math.max(0, Math.floor(b.left / cell)), c1 = Math.min(cols, Math.ceil(b.right / cell));
    const r0 = Math.max(0, Math.floor(b.top / cell)), r1 = Math.min(rows, Math.ceil(b.bottom / cell));
    for (let r = r0; r < r1; r++) grid.fill(1, r * cols + c0, r * cols + c1);
  }
  const h = new Int32Array(cols + 1), stack = new Int32Array(cols + 1);
  let best = -1, bc = 0, br = 0, bw = 0, bh = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) h[c] = grid[r * cols + c] ? 0 : h[c] + 1;
    h[cols] = 0;
    let sp = 0;
    for (let c = 0; c <= cols; c++) {
      while (sp > 0 && h[stack[sp - 1]] >= h[c]) {
        const hh = h[stack[--sp]]; const left = sp > 0 ? stack[sp - 1] + 1 : 0; const ww = c - left;
        if (hh > 0 && ww > 0) {
          const score = ww * hh * Math.min(ww, hh);       // area × the short side
          if (score > best) { best = score; bc = left; br = r - hh + 1; bw = ww; bh = hh; }
        }
      }
      stack[sp++] = c;
    }
  }
  if (best < 0) return { x0: W / 2, y0: H / 2, x1: W / 2, y1: H / 2 };
  // the grid drops the last partial column / row: a rect that reaches the grid's edge reaches the viewport's edge
  return { x0: bc * cell, y0: br * cell, x1: bc + bw >= cols ? W : (bc + bw) * cell, y1: br + bh >= rows ? H : (br + bh) * cell };
}

/** View offset that draws the look-at target at the centre of `safe`. */
export function viewOffset(W, H, safe, out = { x: 0, y: 0 }) {
  out.x = W / 2 - (safe.x0 + safe.x1) / 2; out.y = H / 2 - (safe.y0 + safe.y1) / 2; return out;
}

/**
 * Project a world point to screen px. cam = {tx, ty, tz (look-at target), dx, dy, dz (unit, target → camera), dist, tanV
 * (tan(fov/2), vertical), W, H, ox, oy (view offset)}. Writes out.x / out.y / out.z (z = depth along the view axis, > 0 = in
 * front of the camera) and returns out.
 */
export function projectPoint(cam, px, py, pz, out) {
  // forward f = −dir; right r = f × up(0,1,0) (normalised); up u = r × f
  const fx = -cam.dx, fy = -cam.dy, fz = -cam.dz;
  let rx = -fz, rz = fx; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;        // f × (0,1,0) = (−fz, 0, fx)
  const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;                               // r × f with r.y = 0
  const vx = px - (cam.tx + cam.dx * cam.dist), vy = py - (cam.ty + cam.dy * cam.dist), vz = pz - (cam.tz + cam.dz * cam.dist);
  const z = vx * fx + vy * fy + vz * fz, x = vx * rx + vz * rz, y = vx * ux + vy * uy + vz * uz;
  const zz = Math.max(1e-6, z);
  out.x = (x / (zz * cam.tanV * (cam.W / cam.H)) + 1) / 2 * cam.W - cam.ox;
  out.y = (1 - y / (zz * cam.tanV)) / 2 * cam.H - cam.oy;
  out.z = z;
  return out;
}

const P = { x: 0, y: 0, z: 0 };
const CAM = { tx: 0, ty: 0, tz: 0, dx: 0, dy: 1, dz: 0, dist: 1, tanV: 1, W: 1, H: 1, ox: 0, oy: 0 };
const OFF = { x: 0, y: 0 };
const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];

function inside(cam, x, y, z, safe, pad) {
  projectPoint(cam, x, y, z, P);
  return P.z > 0.05 && P.x >= safe.x0 + pad && P.x <= safe.x1 - pad && P.y >= safe.y0 + pad && P.y <= safe.y1 - pad;
}
/** the pawn's part of the frame: its neighbourhood (± tokenTiles) and its head (cam.tx/tz/dist already set) */
function tokenInside(cam, o, k, pad) {
  const { token, sz, safe } = o; const a = sz * AUTO_CAM.tokenTiles * k;
  for (let c = 0; c < 4; c++) if (!inside(cam, token[0] + CORNERS[c][0] * a, 0, token[1] + CORNERS[c][1] * a, safe, pad)) return false;
  return inside(cam, token[0], AUTO_CAM.tokenTop, token[1], safe, pad);
}
/** the move's part: the landing tile, its arrow and the tiles still to pass */
function moveInside(cam, o, k, pad) {
  const { dest, path, sz, safe } = o; const b = sz * AUTO_CAM.destTiles * k;
  for (let c = 0; c < 4; c++) if (!inside(cam, dest[0] + CORNERS[c][0] * b, 0, dest[1] + CORNERS[c][1] * b, safe, pad)) return false;
  if (!inside(cam, dest[0], AUTO_CAM.destTop, dest[1], safe, pad)) return false;
  if (path) for (let i = o.pathFrom | 0; i < path.length; i++) if (!inside(cam, path[i][0], 0, path[i][1], safe, pad)) return false;
  return true;
}

/**
 * Where the follow camera should look and from how far.
 * o = { token: [x, z] (the pawn now), dest: [x, z] | null (the landing tile of the move in progress), path: [[x, z]…] | null
 *       (tile centres of the move; those from index pathFrom on are still to pass — a move round a corner keeps the corner in
 *       view), W, H (viewport px), safe {x0,y0,x1,y1} (the unobstructed rect), fovDeg (vertical), dir [x, y, z] (unit, target →
 *       camera), sz (tile size), restDist (never closer than this: the resting follow distance), maxDist (never farther: the
 *       whole-board distance), ty (target height), bias, zoomOut (overrides of AUTO_CAM), zoomFrom (optional: the zoom-out limit
 *       is zoomFrom × zoomOut instead of rest × zoomOut, never below rest) }
 * Writes out = { tx, tz, dist, fits, k, rest } and returns it.
 *   o.centre [x, z] (optional, the board's middle): the frame is anchored AUTO_CAM.inset tiles inward of the pawn — read
 *   "the pawn" below as that anchor for the target; the pawn itself is always what must stay inside.
 *   At rest (no dest): target = the pawn; dist = `rest` = the smallest distance ≥ restDist at which the pawn's neighbourhood
 *   and head project inside the padded safe rect.
 *   In a move: target = token + bias·(dest − token); dist = the smallest distance ≥ restDist that also holds the landing tile,
 *   its arrow and the path — but never more than zoomOut × rest (the pawn stays readable). A move that does not fit within
 *   that (fits = false) keeps the camera at zoomOut × rest and slides the target back toward the pawn just enough for the
 *   pawn's neighbourhood to be inside: the pawn is never left behind a panel, and the landing tile comes into view as it walks.
 * No allocation (module scratch objects).
 */
export function frameGoal(o, out = {}) {
  const { token, dest, W, H, safe } = o;
  const cam = CAM;
  cam.W = W; cam.H = H; cam.tanV = Math.tan((o.fovDeg * Math.PI / 180) / 2);
  cam.dx = o.dir[0]; cam.dy = o.dir[1]; cam.dz = o.dir[2]; cam.ty = o.ty ?? 0.3;
  viewOffset(W, H, safe, OFF); cam.ox = OFF.x; cam.oy = OFF.y;
  const pad = safePad(safe);
  const lo0 = Math.max(0.5, Math.min(o.restDist, o.maxDist)), hi0 = Math.max(lo0, o.maxDist);
  // a small safe rect (a landscape phone between the HUD and the bar) cannot hold the neighbourhood at a readable size:
  // the margins shrink with it (down to the token's own tile) so the token stays as large as possible
  const k = Math.max(0.4, Math.min(1, Math.min(safe.x1 - safe.x0, safe.y1 - safe.y0) / 260));
  // 1) the rest framing: the pawn in the middle — or `inset` tiles outward of it when the caller gives the board's centre
  let ax = token[0], az = token[1];
  if (o.centre) { const ix = o.centre[0] - ax, iz = o.centre[1] - az, l = Math.hypot(ix, iz), s = Math.min(l, (o.inset ?? AUTO_CAM.inset) * o.sz * k); if (l > 1e-6) { ax += ix / l * s; az += iz / l * s; } }
  cam.tx = ax; cam.tz = az;
  let rest = hi0; cam.dist = lo0;
  if (tokenInside(cam, o, k, pad)) rest = lo0;
  else { cam.dist = hi0; if (tokenInside(cam, o, k, pad)) { let lo = lo0, hi = hi0; for (let i = 0; i < 20; i++) { const mid = (lo + hi) / 2; cam.dist = mid; if (tokenInside(cam, o, k, pad)) hi = mid; else lo = mid; } rest = hi; } }
  out.rest = rest; out.k = k;
  if (!dest) { out.tx = ax; out.tz = az; out.dist = rest; out.fits = true; return out; }
  // 2) the move: the pawn and the landing tile together, within the zoom-out limit
  // the zoom-out limit counts from `rest` — or, with o.zoomFrom (a phone), from that fixed distance (the resting follow distance), so
  // a pawn near a corner (a larger local rest) does not let a move pull back further; never closer than `rest` itself
  const zo = o.zoomOut ?? AUTO_CAM.zoomOut;
  const bias = o.bias ?? AUTO_CAM.bias; const cap = Math.min(hi0, o.zoomFrom != null ? Math.max(rest, o.zoomFrom * zo) : rest * zo);
  const ex = dest[0] - ax, ez = dest[1] - az;
  cam.tx = ax + ex * bias; cam.tz = az + ez * bias; cam.dist = cap;
  if (tokenInside(cam, o, k, pad) && moveInside(cam, o, k, pad)) {
    let lo = lo0, hi = cap; cam.dist = lo0;
    if (tokenInside(cam, o, k, pad) && moveInside(cam, o, k, pad)) hi = lo0;
    else for (let i = 0; i < 20; i++) { const mid = (lo + hi) / 2; cam.dist = mid; if (tokenInside(cam, o, k, pad) && moveInside(cam, o, k, pad)) hi = mid; else lo = mid; }
    out.tx = cam.tx; out.tz = cam.tz; out.dist = hi; out.fits = true; return out;
  }
  // 3) too far apart: stay at the limit, look as far toward the landing tile as the pawn's neighbourhood allows
  let tl = 0, th = bias; cam.dist = cap;
  if (tokenInside(cam, o, k, pad)) tl = bias;
  else for (let i = 0; i < 16; i++) { const t = (tl + th) / 2; cam.tx = ax + ex * t; cam.tz = az + ez * t; if (tokenInside(cam, o, k, pad)) tl = t; else th = t; }
  out.tx = ax + ex * tl; out.tz = az + ez * tl; out.dist = cap; out.fits = false;
  return out;
}

/** Test helper: the screen position of a world point under a goal from frameGoal (same camera model as scene.js). */
export function screenOf(o, goal, x, y, z) {
  const cam = { tx: goal.tx, ty: o.ty ?? 0.3, tz: goal.tz, dx: o.dir[0], dy: o.dir[1], dz: o.dir[2], dist: goal.dist, tanV: Math.tan((o.fovDeg * Math.PI / 180) / 2), W: o.W, H: o.H, ox: 0, oy: 0 };
  viewOffset(o.W, o.H, o.safe, OFF); cam.ox = OFF.x; cam.oy = OFF.y;
  const p = projectPoint(cam, x, y, z, { x: 0, y: 0, z: 0 });
  return { x: p.x, y: p.y, z: p.z };
}
