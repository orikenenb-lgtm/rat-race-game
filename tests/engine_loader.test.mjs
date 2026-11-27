#!/usr/bin/env node
// supabase/functions/verify-result/engine_loader.js (and its byte copy room/_engine_loader.js): blob: URLs first, data: URLs as the
// fallback. Runs under BOTH runtimes:
//   node tests/engine_loader.test.mjs                         Node cannot import blob: URLs → the data: fallback is the path under test
//   /opt/staging-bin/deno run -A tests/engine_loader.test.mjs  Deno (= the Edge Runtime family) → the blob: path, and the fallback
//                                                             forced by removing / breaking URL.createObjectURL
// Proves: the pin is unchanged (the loader is not part of the hashed bundle); each loaded module's source = the pinned source with only
// its in-bundle import specifiers replaced (Deno, read back through fetch(blob:)); a world pack registers on the core's E and reuses the
// core's module URLs (the module count grows by exactly the pack's files: no second worlds/index.js …); createObjectURL missing /
// throwing / returning a URL that cannot be imported → data: URLs, same engine behaviour; a pack on a blob: core never silently mixes in
// data: copies of the core (it fails, and works again once blob: URLs work); a blob: engine and a data: engine play the same game.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectAll } from '../tools/build-edge.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DENO = typeof globalThis.Deno !== 'undefined';
const L = await import(join(ROOT, 'supabase', 'functions', 'verify-result', 'engine_loader.js'));
const pin = await import(join(ROOT, 'supabase', 'functions', 'verify-result', 'engine_pin.js'));
let passed = 0, failed = 0, skipped = 0;
const skip = (name, why) => { skipped++; console.log(`SKIP  ${name}  (${why})`); };
const check = (name, ok, ev) => { ok ? passed++ : failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '  ' + String(JSON.stringify(ev)).slice(0, 300)}`); };
const rejects = async (p) => { try { await p; return null; } catch (e) { return e; } };
const all = collectAll();
const real = URL.createObjectURL;
const withCOU = async (fn, body) => { if (fn === undefined) delete URL.createObjectURL; else URL.createObjectURL = fn; try { return await body(); } finally { URL.createObjectURL = real; } };

console.log(`engine_loader · ${DENO ? 'Deno ' + Deno.version.deno : 'Node ' + process.version}`);
check('the pin is unchanged: sha256(canonical core) = engine_pin ENGINE_SHA256 (the loader is not in the hashed text)', all.core.hash === pin.ENGINE_SHA256, { js: all.core.hash, pin: pin.ENGINE_SHA256 });
check('room/_engine_loader.js is a byte copy of this loader', readFileSync(join(ROOT, 'supabase', 'functions', 'room', '_engine_loader.js'), 'utf8') === readFileSync(join(ROOT, 'supabase', 'functions', 'verify-result', 'engine_loader.js'), 'utf8'));

// a fixed game: up to 120 rolls, every event answered with room_core's safe default (else its first enabled option) → the serialized
// state (it must really advance: ≥ 40 recorded actions)
const RC = await import(join(ROOT, 'supabase', 'functions', 'room', 'room_core.js'));
function play(E, worldId, seed) {
  const st = E.createGame({ worldId, seed, mode: 'free' });
  for (let i = 0; i < 240 && !st.over; i++) {
    if (st.pending) { const ev = E.currentEvent(st); const id = RC.safeDefault(ev) || (ev?.options || []).find((x) => x.enabled)?.id; if (!id) break; const r = E.choose(st, null, id, {}); if (r && r.ok === false) break; }
    else { E.rollDice(st); if (!st.over) E.landing(st); }
  }
  if ((st.actions || []).length < 40) throw new Error(`play(${worldId}) did not advance: ${(st.actions || []).length} actions`);
  return E.serialize(st);
}

const E = await L.loadEngine(all.core.text);
const info = L.loaderInfo(E);
check(`core loads with ${DENO ? 'blob:' : 'data: (fallback: Node has no blob: imports)'} URLs, ${Object.keys(all.core.files).length} modules`, info && info.kind === (DENO ? 'blob' : 'data') && info.modules === Object.keys(all.core.files).length, info);

if (DENO) {
  // the executed text of every module = the pinned source, only in-bundle specifiers replaced
  const SPEC = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"]+)\2/g;
  const urls = L.loaderInfo(E, { urls: true }).urls; const bad = [];
  const joinp = (b, r) => { const p = b.split('/'); p.pop(); for (const s of r.split('/')) { if (s === '.' || !s) continue; if (s === '..') p.pop(); else p.push(s); } return p.join('/'); };
  for (const [p, u] of Object.entries(urls)) {
    const got = (await (await fetch(u)).text()).replace(/blob:[^'"]+/g, '@');
    const want = all.core.files[p].replace(SPEC, (m, pre, q, rel) => (all.core.files[joinp(p, rel)] == null ? m : pre + q + '@' + q));
    if (got !== want) bad.push(p);
  }
  check('Deno: every module\'s executed text = its pinned source with only in-bundle import specifiers replaced (read back via fetch(blob:))', !bad.length && Object.keys(urls).length === Object.keys(all.core.files).length, bad);
}

// world packs on the core: the core's URLs are reused
for (const w of ['w22', 'w5']) {
  const n0 = L.loaderInfo(E).modules; const pk = all.packs[w];
  await L.loadWorldPack(E, all.core.text, pk.text);
  const n1 = L.loaderInfo(E).modules;
  check(`pack ${w}: registers on the core's E (isLoaded, getWorld, a game plays) and adds exactly its ${Object.keys(pk.files).length} module(s) — the core's modules are reused, never copied`,
    E.isLoaded(w) && E.getWorld(w).id === w && n1 - n0 === Object.keys(pk.files).length && play(E, w, 5).length > 100, { n0, n1, files: Object.keys(pk.files) });
}

// the fallback, forced (Node is always on it; these make Deno take it too)
for (const [name, fn] of [['missing', undefined], ['throwing', () => { throw new Error('no blobs here'); }], ['unimportable', () => 'blob:null/00000000-0000-4000-8000-000000000000']]) {
  const E2 = await withCOU(fn, () => L.loadEngine(all.core.text));
  // Node: E is already a data: engine, so the same data: URLs give back the very same namespace — only that is checked there
  if (DENO) check(`createObjectURL ${name} → data: URLs, a second engine instance that plays the same game as the blob: engine`, L.loaderInfo(E2)?.kind === 'data' && E2 !== E && play(E2, 'w1', 11) === play(E, 'w1', 11), L.loaderInfo(E2));
  else check(`createObjectURL ${name} → data: URLs (Node: the same namespace as the first data: engine)`, L.loaderInfo(E2)?.kind === 'data' && E2 === E, L.loaderInfo(E2));
}
const Ed = await withCOU(undefined, () => L.loadEngine(all.core.text));
if (DENO) check('a blob: engine and a data: engine give byte-identical games (w1, w2, w3, w4)', Ed !== E && ['w1', 'w2', 'w3', 'w4'].every((w, i) => play(E, w, 100 + i) === play(Ed, w, 100 + i)));
else skip('a blob: engine and a data: engine give byte-identical games', 'Node has no blob: engine; run under Deno');
{
  await L.loadWorldPack(Ed, all.core.text, all.packs.w7.text);
  const n = L.loaderInfo(Ed).modules;
  check('a pack on a data: core uses data: URLs and the data: core\'s modules', Ed.isLoaded('w7') && n === Object.keys(all.core.files).length + Object.keys(all.packs.w7.files).length + (DENO ? 0 : Object.keys(all.packs.w22.files).length + Object.keys(all.packs.w5.files).length), { n });
}
// loadWorldPack refuses what it cannot put on the core's module map
{
  const fake = { registerWorld: () => { throw new Error('must not register'); } };
  let e = await rejects(L.loadWorldPack(fake, all.core.text, all.packs.w8.text));
  check('loadWorldPack: an engine this loader did not load → throws (no guessing at module URLs)', /not loaded by loadEngine/.test(String(e)), String(e));
  const other = JSON.parse(all.core.text); other.files['rng.js'] += '\n';
  e = await rejects(L.loadWorldPack(E, other, all.packs.w8.text));
  check('loadWorldPack: a core other than the one E was loaded from → throws', /not the core/.test(String(e)) && !E.isLoaded('w8'), String(e));
  const pk = JSON.parse(all.packs.w8.text); pk.files['rng.js'] = all.core.files['rng.js'];
  e = await rejects(L.loadWorldPack(E, all.core.text, pk));
  check('loadWorldPack: a pack file that is a core module → throws', /is a core module/.test(String(e)) && !E.isLoaded('w8'), String(e));
  const w22 = JSON.parse(all.packs.w22.text); const k = Object.keys(w22.files).find((f) => f !== w22.entry);
  const clash = { entry: 'worlds/w8.js', files: { ...JSON.parse(all.packs.w8.text).files, [k]: w22.files[k] + '\n// another version\n' } };
  e = await rejects(L.loadWorldPack(E, all.core.text, clash));
  check(`loadWorldPack: a module already loaded by another pack (${k}) with a DIFFERENT source → throws`, /differs from the one already loaded/.test(String(e)) && !E.isLoaded('w8'), String(e));
  const n0 = L.loaderInfo(E).modules; const same = { entry: 'worlds/w8.js', files: { ...JSON.parse(all.packs.w8.text).files, [k]: w22.files[k] } };
  await L.loadWorldPack(E, all.core.text, same);
  check(`loadWorldPack: … with the SAME source it is reused (one instance): only w8's own ${Object.keys(all.packs.w8.files).length} module(s) are added`, E.isLoaded('w8') && L.loaderInfo(E).modules - n0 === Object.keys(all.packs.w8.files).length, { added: L.loaderInfo(E).modules - n0 });
}
if (DENO) {
  const e = await withCOU(() => { throw new Error('blobs gone'); }, () => rejects(L.loadWorldPack(E, all.core.text, all.packs.w6.text)));
  check('Deno: a pack on a blob: core when blob: URLs stop working → fails (no data: copies of core modules mixed in), the world stays unloaded', !!e && !E.isLoaded('w6'), String(e));
  await L.loadWorldPack(E, all.core.text, all.packs.w6.text);
  check('Deno: … and loads once blob: URLs work again', E.isLoaded('w6'));
}

console.log(`\nengine_loader (${DENO ? 'deno' : 'node'}): ${passed} passed, ${failed} failed, ${skipped} skipped`);
if (failed) { if (DENO) Deno.exit(1); else process.exit(1); }
