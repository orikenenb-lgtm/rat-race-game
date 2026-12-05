// מסלול חיים — Node checks of the scene navigation grid (js/lifesim/view3d/nav.js: pure, no three.js, no DOM).
//   node tests/lifesim_scene_nav.test.mjs
// The rectangles below are the ones of the shop environment (env-shop.js NAV); a check at the end keeps the two in step.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createNav } from '../js/lifesim/view3d/nav.js';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const src = readFileSync(join(ROOT, 'js/lifesim/view3d/env-shop.js'), 'utf8');
const body = /export const NAV = Object\.freeze\(\{([\s\S]*?)\n\}\);/.exec(src)[1].replace(/\/\/.*$/gm, '');
const NAV = new Function('return ({' + body + '})')();
const stands = Object.fromEntries([...src.matchAll(/^\s*'?([a-z-]+)'?: \{ pos: \[[^\]]+\], stand: \[([-\d.]+), ([-\d.]+)\]/gm)].map((m) => [m[1], [Number(m[2]), Number(m[3])]]));
const nav = createNav(NAV), START = [0.5, 1.75];
ok(NAV.walk.length === 3 && NAV.block.length >= 14 && Object.keys(stands).length === 10, `read the floor (${NAV.walk.length} rectangles), the furniture (${NAV.block.length}) and the ${Object.keys(stands).length} anchors from env-shop.js`);
ok(nav.walkable(...START), 'the entry point is floor');
for (const [name, s] of Object.entries(stands)) {
  ok(nav.walkable(...s), `${name}: where the character stands is floor`);
  const p = nav.path(START, s);
  ok(p && p.length >= 1 && Math.hypot(p[p.length - 1][0] - s[0], p[p.length - 1][1] - s[1]) < 0.01, `${name}: reachable from the street, and the path ends exactly there`);
  if (p) { let a = START, good = true; for (const q of p) { if (!nav.los(a, q)) good = false; a = q; } ok(good, `${name}: every leg of the path is a straight walk on the floor`); ok(nav.length(START, p) < 12, `${name}: the walk is short (${nav.length(START, p).toFixed(1)} m)`); }
}
// walls: the front wall can only be crossed through the doorway
for (const x of [-2.5, -1, 0, 0.9, 2.4]) ok(!nav.los([x, 0.7], [x, -0.6]), `no straight walk through the front wall at x = ${x}`);
ok(nav.los([1.6, 0.7], [1.6, -0.6]), 'the doorway is open');
const inPath = nav.path([-2.2, 0.7], [-2.2, -2.6]);
ok(inPath && inPath.some((q) => Math.abs(q[0] - 1.6) < 0.25 && q[1] > -0.5 && q[1] < 0.66), 'from the pavement by the window to the shelves behind it: the path goes round through the door');
// furniture and the owner's side
for (const [x, z, what] of [[0.9, -3.2, 'the counter'], [0.9, -3.98, "the owner's side"], [-2.8, -2.5, 'the shelves'], [2.62, -2.25, 'the fridge'], [-1.3, 2.6, 'the bench'], [0, -5.5, 'behind the back wall'], [8, 1.5, 'beyond the street']]) {
  ok(!nav.walkable(x, z), `${what} is not floor`);
  const n = nav.nearest(x, z, 3); ok(!n || nav.walkable(...n), `${what}: the nearest standable point is floor`);
}
ok(nav.nearest(30, 30, 1.5) === null && nav.path(START, [30, 30]) === null, 'a tap far outside the scene finds no floor and no path');
ok(!nav.los([0.9, -2.5], [0.9, -3.98]), 'no straight walk across the counter to the owner');
// determinism and a blocked goal
ok(JSON.stringify(nav.path(START, stands.shelves)) === JSON.stringify(createNav(NAV).path(START, stands.shelves)), 'the same request gives the same path');
const boxed = createNav({ ...NAV, block: [...NAV.block, [1.2, -0.5, 2.0, 0.7]] });
ok(boxed.path(START, stands.counter) === null && boxed.walkable(...START), 'with the doorway blocked there is no path in (and no path through the wall)');
ok(nav.cells() > 500 && nav.size[0] * nav.size[1] < 4000, `the grid is small (${nav.size.join('×')}, ${nav.cells()} standable cells)`);
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
