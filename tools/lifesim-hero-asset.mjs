#!/usr/bin/env node
// מסלול חיים — build the run-time character files from the Blender export (docs/life-sim/ASSETS.md).
//
//   LIFESIM_TOOLS=<dir with node_modules> node tools/lifesim-hero-asset.mjs <source hero.glb> [--keep-mouth] [--inspect]
//
// Needs (NOT part of the repository, nothing is installed by this script): @gltf-transform/core, /extensions, /functions 4.x and
// sharp, installed in $LIFESIM_TOOLS (default: the current directory). Writes assets/lifesim/hero/hero.glb (1024² skin),
// hero-lo.glb (512² skin, the low tier) and hero.json (what was done + sizes + SHA-256). Nothing is fetched from the network.
//
// What it changes, and why (every step is lossless for the look unless marked LOSSY):
//   1. materials: the Blender exporter wrote every material as alphaMode BLEND + double sided → OPAQUE + single sided, except
//      the eyebrows and eyelashes (alpha cards; hair, polo and trousers stay double sided: collar, hem and locks are sheets). BLEND on a whole body sorts wrongly and writes no depth.
//   2. textures that carry nothing: hair, polo and trousers are a flat white image (the colour is the material's factor); the
//      eyebrow "normal map" is a black image with alpha (not a normal map) → removed. The shoe texture is a black leather shoe,
//      the chosen look is an off-white shoe → removed, the colour is set by the viewer (LOSSY: the stitching detail is gone).
//   3. eyes: the outer cornea shell maps to a transparent texel → those triangles are removed (the viewer has no refraction).
//   4. mouth: the rig has no jaw bone and the mesh has no morph targets, so the closed mouth can never open: teeth and tongue
//      (7,568 triangles, 1.4 MB of textures) are removed unless --keep-mouth. They must come back with the first build that can
//      open the mouth.
//   5. KHR_materials_clearcoat (factor 0 everywhere) removed.
//   6. textures re-encoded as WebP (EXT_texture_webp — decoded by the browser, no decoder script): skin 1024² q90, eye 512²
//      (LOSSY: from 1024²), lashes / brows 512² lossless alpha.
//   8. trousers: the waist band is a coarse ring (the whole garment is 392 triangles) whose corners poke through the polo's hem.
//      Its vertices above the hem are pulled 11 % towards the body axis (eased in over 5 cm), so the band sits under the shirt.
//      (Cutting the hidden triangles away instead opened a strip of bare skin when the character sits.)
//   7. KHR_mesh_quantization: normals 10 bit, UV 12, weights 8 (read natively by three's GLTFLoader). Positions stay float32:
//      quantising them makes gltf-transform write one skin per mesh (8 skeletons instead of 1) for a saving of about 80 KB.
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'lifesim', 'hero');
const req = createRequire(join(resolve(process.env.LIFESIM_TOOLS || process.cwd()), 'x.js'));
const load = async (n) => import(pathToFileURL(req.resolve(n)).href);
const { NodeIO } = await load('@gltf-transform/core');
const { ALL_EXTENSIONS } = await load('@gltf-transform/extensions');
const F = await load('@gltf-transform/functions');
const sharp = (await load('sharp')).default;
const pkgv = (n) => JSON.parse(readFileSync(join(dirname(req.resolve(n)), '..', 'package.json'), 'utf8')).version;

const args = process.argv.slice(2); const src = args.find((a) => !a.startsWith('--'));
if (!src) { console.error('usage: node tools/lifesim-hero-asset.mjs <source.glb> [--keep-mouth] [--inspect]'); process.exit(2); }
const KEEP_MOUTH = args.includes('--keep-mouth');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const TUCK_FROM = 0.0, TUCK_OVER = 0.05, TUCK = 0.11;   // metres in the export's space (the polo's hem is at y = 0.017)
let tucked = 0;
const sha = (buf) => createHash('sha256').update(buf).digest('hex');

function summary(doc) {
  const r = doc.getRoot(); const meshes = [];
  for (const m of r.listMeshes()) for (const p of m.listPrimitives()) meshes.push({ name: m.getName(), triangles: p.getIndices().getCount() / 3, vertices: p.getAttribute('POSITION').getCount(), material: p.getMaterial() && p.getMaterial().getName(), morphTargets: p.listTargets().length });
  return {
    meshes, triangles: meshes.reduce((a, m) => a + m.triangles, 0), vertices: meshes.reduce((a, m) => a + m.vertices, 0),
    materials: r.listMaterials().map((m) => ({ name: m.getName(), alphaMode: m.getAlphaMode(), doubleSided: m.getDoubleSided(), baseColorFactor: m.getBaseColorFactor().map((v) => +v.toFixed(3)), roughness: +m.getRoughnessFactor().toFixed(2), baseColorTexture: m.getBaseColorTexture() ? m.getBaseColorTexture().getName() : null })),
    textures: r.listTextures().map((t) => ({ name: t.getName(), mime: t.getMimeType(), size: t.getSize(), bytes: t.getImage().byteLength })),
    textureBytes: r.listTextures().reduce((a, t) => a + t.getImage().byteLength, 0),
    bones: r.listSkins().map((s) => s.listJoints().length), animations: r.listAnimations().length,
  };
}

async function build(variant) {
  const doc = await io.read(src); const r = doc.getRoot();
  // 4. mouth
  if (!KEEP_MOUTH) for (const n of r.listNodes()) { const m = n.getMesh(); if (m && /^(teeth_base|tongue01)$/.test(m.getName())) { n.setMesh(null); n.dispose(); } }
  // 3. cornea shell: drop the triangles whose texel is transparent
  for (const m of r.listMeshes()) if (m.getName() === 'high-poly') for (const p of m.listPrimitives()) {
    const t = p.getMaterial().getBaseColorTexture(); const { data, info } = await sharp(t.getImage()).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const uv = p.getAttribute('TEXCOORD_0'), idx = p.getIndices(), keep = [];
    const alpha = (u, v) => data[(Math.min(info.height - 1, Math.floor(v * info.height)) * info.width + Math.min(info.width - 1, Math.floor(u * info.width))) * 4 + 3];
    for (let i = 0; i < idx.getCount(); i += 3) {
      const a = uv.getElement(idx.getScalar(i), []), b = uv.getElement(idx.getScalar(i + 1), []), c = uv.getElement(idx.getScalar(i + 2), []);
      if (alpha((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3) >= 128) keep.push(idx.getScalar(i), idx.getScalar(i + 1), idx.getScalar(i + 2));
    }
    p.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(keep)).setBuffer(r.listBuffers()[0]));
  }
  // 8. trousers under the shirt: tuck the waistband in
  for (const m of r.listMeshes()) if (m.getName() === 'cargo_pants') for (const p of m.listPrimitives()) {
    const pos = p.getAttribute('POSITION'), v = [0, 0, 0]; let zc = 0, n = 0;
    for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, v); if (v[1] > TUCK_FROM + TUCK_OVER) { zc += v[2]; n++; } }
    zc = n ? zc / n : 0;
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, v); const t = Math.min(1, Math.max(0, (v[1] - TUCK_FROM) / TUCK_OVER)), k = 1 - TUCK * t * t * (3 - 2 * t);
      if (t > 0) { pos.setElement(i, [v[0] * k, v[1], zc + (v[2] - zc) * k]); tucked++; }
    }
  }
  // 1, 2, 5. materials
  for (const m of r.listMaterials()) {
    const n = m.getName(); const card = /eyebrow|eyelash/.test(n);
    m.setAlphaMode(card ? 'BLEND' : 'OPAQUE').setDoubleSided(card || /hair|polo_shirt|cargo_pants/.test(n));
    const cc = m.getExtension('KHR_materials_clearcoat'); if (cc) { m.setExtension('KHR_materials_clearcoat', null); }
    if (/cargo_pants|hair_05|polo_shirt|shoes04/.test(n)) m.setBaseColorTexture(null);
    if (/shoes04/.test(n)) m.setBaseColorFactor([0.82, 0.8, 0.76, 1]);
    m.setNormalTexture(null);
  }
  for (const e of r.listExtensionsUsed()) if (e.extensionName === 'KHR_materials_clearcoat') e.dispose();
  await doc.transform(F.prune({ keepAttributes: false, keepLeaves: true }), F.dedup());
  // 6. textures
  const lo = variant === 'lo';
  for (const t of r.listTextures()) {
    const n = t.getName(); const [w] = t.getSize();
    const want = /diffuse/.test(n) && /skinned/.test(n) ? (lo ? 512 : 1024) : /eye$|brown_eye/.test(n) ? (lo ? 256 : 512) : /eyelash|eyebrow/.test(n) ? (lo ? 256 : 512) : 256;
    let im = sharp(t.getImage()); if (want < w) im = im.resize(want, want, { kernel: 'lanczos3' });
    const alpha = /eyelash|eyebrow/.test(n);
    const buf = await (alpha ? im.webp({ lossless: true, effort: 6 }) : im.removeAlpha().webp({ quality: 90, effort: 6, smartSubsample: true })).toBuffer();
    t.setImage(new Uint8Array(buf)).setMimeType('image/webp');
  }
  doc.createExtension((await load('@gltf-transform/extensions')).EXTTextureWebP).setRequired(true);
  // 7. geometry
  await doc.transform(F.weld(), F.quantize({ pattern: /^(NORMAL|TEXCOORD_\d+|WEIGHTS_\d+)$/, quantizeNormal: 10, quantizeTexcoord: 12, quantizeWeight: 8 }), F.prune({ keepLeaves: true }));
  const file = join(OUT, lo ? 'hero-lo.glb' : 'hero.glb');
  const glb = await io.writeBinary(doc); writeFileSync(file, glb);
  return { file: (lo ? 'hero-lo.glb' : 'hero.glb'), bytes: statSync(file).size, sha256: sha(glb), ...summary(doc) };
}

const srcBuf = readFileSync(src); const before = summary(await io.read(src));
if (args.includes('--inspect')) { console.log(JSON.stringify({ bytes: srcBuf.length, sha256: sha(srcBuf), ...before }, null, 1)); process.exit(0); }
const hi = await build('hi'), lo = await build('lo');
const manifest = {
  note: 'Written by tools/lifesim-hero-asset.mjs — do not edit by hand. Licences and sources: docs/life-sim/ASSETS.md',
  tools: { '@gltf-transform/core': pkgv('@gltf-transform/core'), sharp: pkgv('sharp'), node: process.version },
  options: { keepMouth: KEEP_MOUTH, waistTuck: TUCK, trouserVerticesTucked: tucked / 2 },
  source: { file: 'hero.glb (Blender export, not in the repository)', bytes: srcBuf.length, sha256: sha(srcBuf), ...before },
  variants: { high: hi, low: lo },
};
writeFileSync(join(OUT, 'hero.json'), JSON.stringify(manifest, null, 1) + '\n');
for (const v of [hi, lo]) console.log(`${v.file}: ${v.bytes} bytes, ${v.triangles} triangles, ${v.vertices} vertices, textures ${v.textureBytes} bytes (${v.textures.map((t) => `${t.name} ${t.size.join('×')} ${t.bytes}`).join(', ')})`);
console.log(`source: ${srcBuf.length} bytes, ${before.triangles} triangles, textures ${before.textureBytes} bytes`);
