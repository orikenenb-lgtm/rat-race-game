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
ok(TIERS.low.asset === 'low' && TIERS.medium.asset === 'high', 'low fetches the smaller file');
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
    const s = m[2]; const fine = s === 'three' || s.startsWith('three/addons/') || /^\.\/[a-z-]+\.js$/.test(s) || (f === 'qa-boot.js' && s === '../../flags.js');
    ok(fine, `${f} imports only three / its siblings (${s})`);
    if (s.startsWith('three/addons/')) ok(existsSync(join(ROOT, 'vendor/three/examples/jsm', s.slice(13))), `${s} is vendored`);
  }
  ok(!/\b(fetch|XMLHttpRequest|localStorage|sessionStorage|indexedDB)\b/.test(src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')), `${f} does no network call of its own and touches no storage`);
}
for (const f of ['js/lifesim/ui/main.js', 'js/main.js', 'js/lobby.js', 'index.html', 'life.html']) ok(!/view3d|lifesim-3d|assets\/lifesim/.test(read(f)), `${f} does not reference the 3D view (it is reached only from life-qa.html)`);
ok(/flag\('lifesim'\) !== true/.test(read(`${DIR}/qa-boot.js`)) && !/from\s*['"]\.\/(viewer|qa)\.js/.test(read(`${DIR}/qa-boot.js`)), 'the gate checks the flag before any dynamic import of the viewer');
ok(/"three":"\.\/vendor\/three\/build\/three\.module\.min\.js"/.test(read('life-qa.html')), 'life-qa.html maps three to the vendored build');

// --- assets: manifest matches the files, sizes within the budget, the licence file names every source
const man = JSON.parse(read('assets/lifesim/hero/hero.json'));
for (const [k, file] of [['high', 'hero.glb'], ['low', 'hero-lo.glb']]) {
  const p = join(ROOT, 'assets/lifesim/hero', file), buf = readFileSync(p), v = man.variants[k];
  ok(v.bytes === statSync(p).size && v.sha256 === createHash('sha256').update(buf).digest('hex'), `${file} is the file the manifest describes`);
  ok(buf.readUInt32LE(0) === 0x46546c67 && buf.readUInt32LE(4) === 2, `${file} is a binary glTF 2.0`);
  ok(v.bytes <= 2.5 * 1048576, `${file} ≤ 2.5 MB (${v.bytes})`);
  ok(v.bones[0] === 53 && v.animations === 0 && v.meshes.every((m) => m.morphTargets === 0), `${file}: 53 bones, no baked animation, no morph targets (as documented)`);
  ok(v.textures.every((t) => t.mime === 'image/webp'), `${file}: textures are WebP`);
}
ok(man.variants.low.bytes < man.variants.high.bytes && man.variants.high.triangles < man.source.triangles, 'the low file is smaller; the run-time file has fewer triangles than the export');
ok(statSync(join(ROOT, 'assets/lifesim/hero/hero-card.webp')).size < 40000, 'the 2D card picture is small');
const A = read('docs/life-sim/ASSETS.md');
for (const w of ['MakeHuman', 'CC0', 'MPFB', 'GPL', 'makehuman_system_assets', 'hair01', 'culturalibre_hair_05', 'shirts01', 'namuhekam_male_polo_shirt', 'pants01', 'cortu_cargo_pants', 'static.makehumancommunity.org/assets/assetpacks', 'gltf-transform', man.source.sha256.slice(0, 16)]) ok(A.includes(w), `ASSETS.md names ${w}`);

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
