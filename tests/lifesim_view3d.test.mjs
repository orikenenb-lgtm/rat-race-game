// מסלול חיים · view3d — Node checks of what needs no browser: the automatic quality pick, the tier table, the asset manifest
// (sizes within budget, licences documented), and that the viewer stays self-contained (imports three + its own siblings only).
//   node tests/lifesim_view3d.test.mjs
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { TIERS, TIER_IDS, QUALITY_IDS, autoTier, stepDown } from '../js/lifesim/view3d/quality.js';
import { CLIP_LABEL, QUALITY_LABEL, CAMERA_LABEL, LIGHT_LABEL } from '../js/lifesim/view3d/labels.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

// --- automatic pick
const gl = { ok: true, software: false }, phone = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) Mobile', desk = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)';
ok(autoTier({ ok: false }, {}) === '2d', 'no WebGL 2 → the 2D card');
ok(autoTier(null, {}) === '2d', 'no probe → the 2D card');
ok(autoTier({ ok: true, software: true }, { deviceMemory: 16, hardwareConcurrency: 16, userAgent: desk }) === 'low', 'software renderer → low, whatever the machine says');
ok(autoTier(gl, { saveData: true, deviceMemory: 8, hardwareConcurrency: 8, userAgent: desk }) === 'low', 'data saver → low');
ok(autoTier(gl, { deviceMemory: 2, hardwareConcurrency: 8, userAgent: phone }) === 'low', '2 GB phone → low');
ok(autoTier(gl, { deviceMemory: 4, hardwareConcurrency: 8, userAgent: phone }) === 'medium', '4 GB phone → medium');
ok(autoTier(gl, { deviceMemory: 8, hardwareConcurrency: 8, userAgent: phone }) === 'medium', 'a strong phone still starts at medium (never high by itself)');
ok(autoTier(gl, { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile' }) === 'medium', 'iPhone (no deviceMemory) → medium');
ok(autoTier(gl, { deviceMemory: 8, hardwareConcurrency: 12, userAgent: desk, width: 1440 }) === 'high', 'desktop with 8 GB / 12 threads → high');
ok(autoTier(gl, { deviceMemory: 4, hardwareConcurrency: 4, userAgent: desk, width: 1440 }) === 'medium', 'weak desktop → medium');
ok(autoTier(gl, { userAgent: desk, width: 390 }) === 'medium', 'narrow window counts as a phone → medium');
ok(stepDown('high') === 'medium' && stepDown('medium') === 'low' && stepDown('low') === null && stepDown('2d') === null, 'stepDown: high → medium → low → nothing (the 2D card is never picked by the frame-time rule)');
ok(TIER_IDS.join() === 'high,medium,low' && QUALITY_IDS.join() === 'auto,high,medium,low,2d', 'three tiers + auto + the light alternative');
ok(TIERS.high.pixelRatio > TIERS.medium.pixelRatio && TIERS.medium.pixelRatio > TIERS.low.pixelRatio, 'pixel-ratio cap falls with the tier');
ok(TIERS.high.shadow > TIERS.medium.shadow && TIERS.low.shadow === 0 && TIERS.low.antialias === false, 'shadow map shrinks, low has none and no MSAA');
ok(TIERS.low.asset === 'low' && TIERS.medium.asset === 'medium' && TIERS.high.asset === 'high', 'every tier names its own model file');
ok(Object.isFrozen(TIERS) && Object.isFrozen(TIERS.low), 'tiers are frozen');

// --- labels: Hebrew for every clip and every choice
const heb = /[֐-׿]/;
const clips = ['idle', 'walk', 'turn', 'sit', 'stand', 'talk', 'listen', 'phone', 'document', 'success', 'disappointment'];
for (const c of clips) ok(CLIP_LABEL[c] && heb.test(CLIP_LABEL[c][0]) && heb.test(CLIP_LABEL[c][1]), `clip ${c} has a Hebrew name and description`);
ok(/CLIPS = Object\.freeze\(\[([^\]]+)\]/.exec(read('js/lifesim/view3d/anim.js'))[1].replace(/['\s]/g, '') === clips.join(','), 'anim.js CLIPS is the labelled list');
for (const q of QUALITY_IDS) ok(heb.test(QUALITY_LABEL[q] || ''), `quality ${q} has a Hebrew label`);
for (const c of ['face', 'full', 'walk', 'sit', 'talk']) ok(heb.test(CAMERA_LABEL[c] || ''), `camera ${c} has a Hebrew label`);
for (const l of ['day', 'interior']) ok(heb.test(LIGHT_LABEL[l] || ''), `light ${l} has a Hebrew label`);

// --- self-contained: three, vendored addons, own siblings; the gate may import the flags
const DIR = 'js/lifesim/view3d';
for (const f of readdirSync(join(ROOT, DIR)).filter((n) => n.endsWith('.js'))) {
  const src = read(`${DIR}/${f}`);
  for (const m of src.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*)(['"])([^'"]+)\1/g)) {
    const s = m[2]; const fine = s === 'three' || s.startsWith('three/addons/') || /^\.\/[a-z-]+\.js$/.test(s) || (f === 'qa-boot.js' && s === '../../flags.js') || s === '../content/aging.js';
    ok(fine, `${f} imports only three / its siblings (${s})`);
    if (s.startsWith('three/addons/')) ok(existsSync(join(ROOT, 'vendor/three/examples/jsm', s.slice(13))), `${s} is vendored`);
  }
  ok(!/\b(fetch|XMLHttpRequest|localStorage|sessionStorage|indexedDB)\b/.test(src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')), `${f} does no network call of its own and touches no storage`);
}
for (const f of ['js/lifesim/ui/main.js', 'js/main.js', 'js/lobby.js', 'index.html']) ok(!/view3d|lifesim-3d|assets\/lifesim/.test(read(f)), `${f} does not reference the 3D view`);
// life.html shows a scene in 3D: the only way to the 3D code is ONE dynamic import in the scene view (nothing static, so a board-only visit fetches no three.js)
const sceneJs = read('js/lifesim/ui/views/scene.js'), statics = [...sceneJs.matchAll(/^import\s[^;]*?from\s*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
ok(statics.every((x) => !/view3d|three/.test(x)), `ui/views/scene.js imports nothing of the 3D view statically (${statics.join(', ')})`);
ok(/const STAGE_MOD = '\.\.\/\.\.\/view3d\/stage\.js'/.test(sceneJs) && (sceneJs.match(/import\(STAGE_MOD\)/g) || []).length === 2, 'the stage is reached by dynamic import only (on a roll that lands on a scene, and when the scene starts)');
ok(!/view3d|assets\/lifesim/.test(read('life.html')) && /"three":"\.\/vendor\/three\/build\/three\.module\.min\.js"/.test(read('life.html')) && /css\/lifesim-3d\.css/.test(read('life.html')), 'life.html carries the import map and the stage stylesheet, and no 3D script or asset by itself');
for (const f of ['js/lifesim/view3d/stage.js', 'js/lifesim/view3d/env-shop.js', 'js/lifesim/view3d/kit.js', 'js/lifesim/view3d/nav.js']) ok(!/\b(dispatch|sceneView|boardView|Math\.random|Date\.now)\b/.test(read(f).replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')), `${f} never touches the game (no dispatch, no view function), wall-clock time or Math.random`);
ok(/flag\('lifesim'\) !== true/.test(read(`${DIR}/qa-boot.js`)) && !/from\s*['"]\.\/(viewer|qa)\.js/.test(read(`${DIR}/qa-boot.js`)), 'the gate checks the flag before any dynamic import of the viewer');
ok(/"three":"\.\/vendor\/three\/build\/three\.module\.min\.js"/.test(read('life-qa.html')), 'life-qa.html maps three to the vendored build');

// --- the cast: every entry of CAST has its three files, the manifest describes them, the tracks are tracks only
const charSrc = read('js/lifesim/view3d/character.js'), animSrc = read('js/lifesim/view3d/anim.js');
const ids = [...charSrc.matchAll(/'([a-z-]+)': \{ role: '(player|shop-owner)', g: '([mfn])'/g)].map((m) => ({ id: m[1], role: m[2], g: m[3] }));
ok(ids.filter((c) => c.role === 'player').map((c) => c.g).sort().join() === 'f,m,n' && ids.filter((c) => c.role === 'shop-owner').map((c) => c.g).sort().join() === 'f,m', `the cast: a player for each form (m / f / n) and a shop owner for each (${ids.map((c) => c.id).join(', ')})`);
const fileClips = /FILE_CLIPS = Object\.freeze\(\[([^\]]+)\]/.exec(animSrc)[1].replace(/['\s]/g, '').split(',');
const CD = 'assets/lifesim/cast/', glbJson = (buf) => JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
for (const { id, role } of ids) {
  const man = JSON.parse(read(CD + id + '.json')), mb = readFileSync(join(ROOT, CD + id + '.glb')), ab = readFileSync(join(ROOT, CD + id + '-anims.glb')), an = man.animations;
  ok(man.id === id && man.model.bytes === mb.length && man.model.sha256 === createHash('sha256').update(mb).digest('hex') && an.bytes === ab.length && an.sha256 === createHash('sha256').update(ab).digest('hex'), `${id}: the model and the tracks are the files the manifest describes`);
  ok(mb.readUInt32LE(0) === 0x46546c67 && mb.readUInt32LE(4) === 2 && mb.length <= 1.3 * 1048576, `${id}.glb is a binary glTF 2.0 of at most 1.3 MB (${mb.length})`);
  const mj = glbJson(mb), aj = glbJson(ab);
  ok(man.model.bones[0] === 24 && !mj.animations && man.model.triangles <= 25000 && mj.images.every((i) => i.mimeType === 'image/webp'), `${id}.glb: 24 bones, ${man.model.triangles} triangles, no animation inside, WebP texture`);
  ok(!aj.meshes && !aj.images && !aj.textures && !aj.skins && ab.length < 400 * 1024, `${id}-anims.glb: tracks only — no mesh, image or skin — ${ab.length} bytes (the source file with everything inside was ${man.source.bytes})`);
  const names = aj.animations.map((a) => a.name);
  ok(names.every((n) => fileClips.includes(n)) && Object.keys(an.clips).sort().join() === [...names].sort().join(), `${id}: every clip in the file is one the animator knows (${names.join(', ')})`);
  const need = role === 'player' ? fileClips : fileClips.filter((n) => n !== 'inspect');
  ok(need.every((n) => names.includes(n)), `${id}: has every clip its role needs (${role === 'player' ? 'all of them' : 'all but inspect'})`);
  ok(aj.nodes.map((n) => n.name).join() === man.model.boneNames.join(), `${id}: the tracks are written for the bones of its own model, by name`);
  ok(aj.animations.every((a) => a.channels.every((c) => c.target.path === 'rotation' || (c.target.path === 'translation' && aj.nodes[c.target.node].name === 'Hips'))), `${id}: only rotations and the position of the hips — no scale track, no other bone moved`);
  ok(an.clips.walk.rootMotion === false && Math.abs(an.clips.walk.hipsTravelM[1]) < 0.01 && an.clips.walk.speedMps > 0.4 && an.clips.walk.speedMps < 0.9, `${id}: the walk has no root motion; its feet imply ${an.clips.walk.speedMps} m/s (the animator reads this number from the manifest)`);
  ok(Object.values(an.clips).filter((c) => c.loop).every((c) => c.loopGapDeg < 3), `${id}: every looping clip closes on itself (worst gap ${Math.max(...Object.values(an.clips).filter((c) => c.loop).map((c) => c.loopGapDeg))}°)`);
  ok(man.heightM > 1.4 && man.heightM < 2, `${id}: height ${man.heightM} m`);
  // a model per tier, each really lighter, and nothing dead inside any of them
  const want = { high: ['', 22000, 1024, 1.3], medium: ['-md', 14000, 1024, 1.0], low: ['-lo', 8000, 512, 0.55] };
  for (const [tier, [suffix, tris, tex, mbMax]] of Object.entries(want)) {
    const tb = readFileSync(join(ROOT, CD + id + suffix + '.glb')), tj = glbJson(tb), t = man.tiers[tier];
    ok(t.bytes === tb.length && t.sha256 === createHash('sha256').update(tb).digest('hex') && Math.abs(t.triangles - tris) <= 60 && t.textures.every((x) => x.size[0] === tex) && tb.length <= mbMax * 1048576, `${id} ${tier}: ${t.triangles} triangles, ${tex}² texture, ${tb.length} bytes (≤ ${mbMax} MB)`);
    const used = new Set(); for (const m of tj.meshes) for (const pr of m.primitives) { used.add(pr.indices); for (const a of Object.values(pr.attributes)) used.add(a); } for (const sk of tj.skins || []) used.add(sk.inverseBindMatrices);
    const views = new Set(tj.accessors.map((a) => a.bufferView)); for (const im of tj.images || []) views.add(im.bufferView);
    ok(!tj.animations && tj.accessors.every((_, i) => used.has(i)) && tj.bufferViews.every((_, i) => views.has(i)), `${id} ${tier}: no animation, no accessor and no buffer view that nothing refers to (${tj.accessors.length} accessors)`);
    ok((tj.extensionsRequired || []).includes('KHR_mesh_quantization') && !(tj.extensionsUsed || []).some((e) => /draco|meshopt/i.test(e)), `${id} ${tier}: quantised with KHR_mesh_quantization (declared as required), no compression that needs a decoder`);
  }
}
ok(!existsSync(join(ROOT, 'assets/lifesim/hero')) && !/makehuman|fixMaterials|skinShader|HERO_FILES/i.test(charSrc + animSrc + read('js/lifesim/view3d/stage.js') + read('js/lifesim/view3d/viewer.js')), 'the MakeHuman hero and its code paths are gone (no assets/lifesim/hero, no material fix-ups by name)');
ok(/walkSpeed: man\.animations\.clips\.walk\.speedMps/.test(charSrc) && /height: man\.heightM/.test(charSrc), 'height and walk speed come from the manifest: replacing a character is replacing its three files');
ok(statSync(join(ROOT, CD + 'hero-card.webp')).size < 40000, 'the 2D card picture is small');
// props: the files the environment names exist and are small
const envSrc = read('js/lifesim/view3d/env-shop.js'), propFiles = [...envSrc.matchAll(/file: '(assets\/lifesim\/props\/[a-z_]+\.glb)', tier: '(medium|high)'/g)];
ok(propFiles.length === 9 && propFiles.every((m) => existsSync(join(ROOT, m[1])) && statSync(join(ROOT, m[1])).size < 350 * 1024 && glbJson(readFileSync(join(ROOT, m[1]))).images.length === 1), `the ${propFiles.length} generated props the shop names are in the repository, each under 350 KB with one 512² texture`);
ok(readdirSync(join(ROOT, 'assets/lifesim/props')).filter((n) => n.endsWith('.glb')).length === propFiles.length, 'no prop file is shipped that the scene does not use');
const A = read('docs/life-sim/ASSETS.md');
for (const w of ['Meshy', 'to be confirmed by the owner', 'hero-m', 'hero-f', 'hero-n', 'shop-owner-f', 'shop-owner-m', 'gltf-validator', 'MakeHuman', ...propFiles.map((m) => m[1].split('/').pop())]) ok(A.includes(w), `ASSETS.md names ${w}`);

ok(/optedIn/.test(read('js/lifesim/view3d/qa-boot.js')) && /!optedIn/.test(read('js/lifesim/view3d/qa-boot.js')), 'life-qa.html: the QA page needs an explicit ?ff=lifesim opt-in on top of the (default-on) flag, so it is not a public tool');
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);

