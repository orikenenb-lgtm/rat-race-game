// מסלול חיים · view3d — where a character may walk in a scene: a small navigation grid over rectangles. Pure: no three.js,
// no DOM, no randomness — the same input always gives the same path (tests/lifesim_scene_nav.test.mjs runs it in Node).
//
//   const nav = createNav({ walk: [[x0, z0, x1, z1], …], block: [[x0, z0, x1, z1], …], radius: 0.26, cell: 0.2 });
//   nav.walkable(x, z)        may the centre of a character stand here?
//   nav.path([x, z], [x, z])  → [[x, z], …] from the first step to the goal (string-pulled), or null when there is no way
//   nav.nearest(x, z, max)    → the closest standable point (for a tap on a wall, a shelf, or outside the floor)
//   nav.los(a, b)             → can one walk in a straight line from a to b? (also the "not through a wall" test of a point)
//
// `walk` rectangles are FLOOR: the union of them is where feet may be; everything else is wall or void. They are written
// already pulled in from the walls by the character's radius (a doorway is a narrow rectangle that overlaps two rooms).
// `block` rectangles are furniture; they are grown by `radius` here.
const EPS = 1e-6;

export function createNav(spec) {
  const cell = spec.cell || 0.2, radius = spec.radius == null ? 0.26 : spec.radius;
  const walk = spec.walk.map((r) => [Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])]);
  const block = (spec.block || []).map((r) => [Math.min(r[0], r[2]) - radius, Math.min(r[1], r[3]) - radius, Math.max(r[0], r[2]) + radius, Math.max(r[1], r[3]) + radius]);
  const x0 = Math.min(...walk.map((r) => r[0])), z0 = Math.min(...walk.map((r) => r[1])), x1 = Math.max(...walk.map((r) => r[2])), z1 = Math.max(...walk.map((r) => r[3]));
  const W = Math.max(1, Math.round((x1 - x0) / cell) + 1), H = Math.max(1, Math.round((z1 - z0) / cell) + 1);

  const walkable = (x, z) => {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    let on = false; for (const r of walk) if (x >= r[0] - EPS && x <= r[2] + EPS && z >= r[1] - EPS && z <= r[3] + EPS) { on = true; break; }
    if (!on) return false;
    for (const r of block) if (x > r[0] + EPS && x < r[2] - EPS && z > r[1] + EPS && z < r[3] - EPS) return false;
    return true;
  };
  const grid = new Uint8Array(W * H);
  const cx = (i) => x0 + i * cell, cz = (j) => z0 + j * cell;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) grid[j * W + i] = walkable(cx(i), cz(j)) ? 1 : 0;
  const ok = (i, j) => i >= 0 && j >= 0 && i < W && j < H && grid[j * W + i] === 1;

  /** Straight walk from a to b with every sample on the floor (samples 5 cm apart). */
  function los(a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(d / 0.05));
    for (let k = 0; k <= n; k++) if (!walkable(a[0] + dx * k / n, a[1] + dz * k / n)) return false;
    return true;
  }
  /** The closest grid node one can stand on, within `max` metres (rings of cells outwards; ties broken by distance). */
  function nearestCell(x, z, max = 3) {
    const i0 = Math.round((x - x0) / cell), j0 = Math.round((z - z0) / cell), R = Math.ceil(max / cell); let best = null, bd = Infinity;
    for (let r = 0; r <= R; r++) {
      for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) {
        if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r || !ok(i, j)) continue;
        const d = Math.hypot(cx(i) - x, cz(j) - z); if (d < bd) { bd = d; best = [i, j]; }
      }
      if (best && bd <= (r + 0.5) * cell) break;
    }
    return best && bd <= max ? best : null;
  }
  function nearest(x, z, max = 3) {
    if (walkable(x, z)) return [x, z];
    const c = nearestCell(x, z, max); return c ? [cx(c[0]), cz(c[1])] : null;
  }

  /** A* over the grid (8 directions, no cutting of corners), then string-pulling with los(). */
  function path(from, to) {
    const goal = nearest(to[0], to[1]); if (!goal) return null;
    const startOn = walkable(from[0], from[1]);
    if (startOn && los(from, goal)) return [goal];
    const s = nearestCell(from[0], from[1], 2), g = nearestCell(goal[0], goal[1], 1); if (!s || !g) return null;
    const N = W * H, cost = new Float32Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const si = s[1] * W + s[0], gi = g[1] * W + g[0]; cost[si] = 0;
    const open = [si], f = new Float32Array(N).fill(Infinity); const hEst = (n) => Math.hypot((n % W) - g[0], Math.floor(n / W) - g[1]); f[si] = hEst(si);
    let found = false;
    while (open.length) {
      let bi = 0; for (let k = 1; k < open.length; k++) if (f[open[k]] < f[open[bi]] || (f[open[k]] === f[open[bi]] && open[k] < open[bi])) bi = k;
      const cur = open[bi]; open[bi] = open[open.length - 1]; open.pop();
      if (cur === gi) { found = true; break; }
      if (closed[cur]) continue; closed[cur] = 1;
      const ci = cur % W, cj = Math.floor(cur / W);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const ni = ci + di, nj = cj + dj; if (!ok(ni, nj)) continue;
        if (di && dj && (!ok(ci + di, cj) || !ok(ci, cj + dj))) continue;
        const n = nj * W + ni, c = cost[cur] + (di && dj ? Math.SQRT2 : 1);
        if (c < cost[n] - 1e-4) { cost[n] = c; prev[n] = cur; f[n] = c + hEst(n); open.push(n); }
      }
    }
    if (!found) return null;
    const cells = []; for (let n = gi; n !== -1; n = prev[n]) cells.push([cx(n % W), cz(Math.floor(n / W))]); cells.reverse();
    const pts = [startOn ? from : cells[0], ...cells.slice(1)]; if (los(pts[pts.length - 1], goal)) pts.push(goal);
    // string pulling: keep a point only when the straight line past it is not walkable
    const out = []; let a = 0;
    while (a < pts.length - 1) { let b = pts.length - 1; while (b > a + 1 && !los(pts[a], pts[b])) b--; out.push(pts[b]); a = b; }
    if (!startOn) out.unshift(cells[0]);
    return out.length ? out : [goal];
  }
  const length = (from, pts) => { let d = 0, p = from; for (const q of pts) { d += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; } return d; };

  return { walkable, nearest, path, los, length, cell, radius, bounds: [x0, z0, x1, z1], size: [W, H], cells: () => grid.reduce((a, b) => a + b, 0) };
}
