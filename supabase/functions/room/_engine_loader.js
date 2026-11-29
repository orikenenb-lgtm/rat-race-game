// Load the engine from a bundle {entry, files:{path: source}} WITHOUT writing files and WITHOUT changing the code: every module gets a
// URL, and its relative import specifiers are replaced by the URLs of its dependencies (built leaves first, memoised). Only the import
// specifiers change; the executed code is otherwise byte-identical, and the pin covers the canonical bundle text, not this loader.
// Works in Deno (Supabase Edge Runtime) and Node ≥ 18.
//
// Two ways to make the URLs, tried in this order:
//   1. blob: URLs (URL.createObjectURL(new Blob([src]))). Each URL is short, so every module's source stays its own size. This is the
//      fast path: in Deno 2.9.8 the core imports in ~0.2 s CPU instead of ~1.8 s.
//   2. data: URLs, base64 (the old path). A data: URL cannot point at another module by a short name, so each module embeds its
//      dependencies' whole data: URLs, re-encoded at every level. engine.js alone becomes ~2.2 M chars, and all URLs ~3.75 M chars
//      for 874 K of source. Used when blob: URLs cannot be created or imported. Node cannot import blob: URLs, so Node always ends up
//      here; whether the hosted Edge Runtime can is unknown, and this keeps it working either way.
// A world pack (loadWorldPack) reuses the URLs the core was loaded with, so its imports of core modules are the core's own module
// instances (no second worlds/index.js). It uses the same kind of URL as its core.
const SPEC = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"]+)\2/g;

function join(base, rel) {
  const parts = base.split('/'); parts.pop();
  for (const seg of rel.split('/')) { if (seg === '.' || seg === '') continue; if (seg === '..') parts.pop(); else parts.push(seg); }
  return parts.join('/');
}
function b64(s) {
  const bytes = new TextEncoder().encode(s); let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
const dataUrl = (src) => 'data:text/javascript;base64,' + b64(src);
const blobUrl = (src) => URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));

/** Module URLs for `files`, made with `mk(source)`. `known` = URLs already made for some paths (the core's, for a pack): reused as is.
 *  Static imports must resolve. A DYNAMIC import of a module the bundle leaves out (js/data/real.js, history mode only) is kept as
 *  written and would only fail if called, which a ranked replay never does. */
function urlsFor(files, mk, known = {}) {
  const urls = { ...known }; const made = []; const visiting = new Set();
  const urlOf = (p) => {
    if (urls[p]) return urls[p];
    if (files[p] == null) throw new Error('engine bundle: missing module ' + p);
    if (visiting.has(p)) throw new Error('engine bundle: import cycle at ' + p);
    visiting.add(p);
    const src = files[p].replace(SPEC, (m, pre, q, rel) => { const t = join(p, rel); if (files[t] == null && urls[t] == null && /import\s*\(/.test(pre)) return m; return pre + q + urlOf(t) + q; });
    visiting.delete(p);
    const u = mk(src); made.push(u);
    return (urls[p] = u);
  };
  return { urlOf, urls, made };
}

/** How each loaded engine namespace was built: {kind: 'blob'|'data', urls: {path: url}, files}. Read by loadWorldPack and loaderInfo. */
const LOADED = new WeakMap();
let warned = false;
const revoke = (us) => { for (const u of us) try { if (u.startsWith('blob:')) URL.revokeObjectURL(u); } catch (_e) { /* ignore */ } };

/** Import `entry` of `files` with blob: URLs, else with data: URLs. → {ns, kind, urls}. `known`/`kind` given = a pack on a loaded core. */
async function importFiles(files, entry, known, kind) {
  if (kind !== 'data') {
    let b = null;
    try {
      if (typeof URL.createObjectURL !== 'function' || typeof Blob !== 'function') throw new Error('no blob URLs');
      b = urlsFor(files, blobUrl, known); const u = b.urlOf(entry);
      const ns = await import(u);
      return { ns, kind: 'blob', urls: b.urls };          // never revoked: the engine's own dynamic import('./…') may still need them
    } catch (e) {
      if (b) revoke(b.made);
      if (kind === 'blob') throw e;                        // a pack on a blob core must use the core's blob modules: no silent mix
      if (!warned) { warned = true; console.warn('engine loader: blob: failed, using data:', String(e)); }   // once per process (Node: always)
    }
  }
  const d = urlsFor(files, dataUrl, known);
  return { ns: await import(d.urlOf(entry)), kind: 'data', urls: d.urls };
}

/** bundle: object or JSON text. Returns the engine module namespace (same exports as js/engine.js). */
export async function loadEngine(bundle) {
  const b = typeof bundle === 'string' ? JSON.parse(bundle) : bundle;
  const r = await importFiles(b.files, b.entry, {}, undefined);
  if (!LOADED.has(r.ns)) LOADED.set(r.ns, { kind: r.kind, urls: r.urls, files: b.files, src: { ...b.files } });
  return r.ns;
}
/**
 * Worlds wave 0: load a lazy world's pack on top of a loaded core and register it. core / pack: objects or JSON texts ({entry, files}).
 * The pack's imports of core modules (worlds/common.js …) resolve to the URLs the core was loaded with = the very modules the core
 * engine uses. Returns the world config (E.registerWorld's result).
 */
export async function loadWorldPack(E, core, pack) {
  const c = typeof core === 'string' ? JSON.parse(core) : core; const p = typeof pack === 'string' ? JSON.parse(pack) : pack;
  const rec = LOADED.get(E);
  if (!rec) throw new Error('engine loader: this engine was not loaded by loadEngine (no module map to put the pack on)');
  if (!Object.keys(c.files).every((k) => rec.files[k] === c.files[k]) || Object.keys(rec.files).length !== Object.keys(c.files).length)
    throw new Error('engine loader: the core given is not the core this engine was loaded from');
  for (const k of Object.keys(p.files)) {
    if (c.files[k] != null) throw new Error('engine loader: pack file ' + k + ' is a core module');
    // a module shared by two packs is reused (one instance, like the browser) only if it is the very same source
    if (rec.urls[k] != null && rec.src[k] !== p.files[k]) throw new Error('engine loader: pack file ' + k + ' differs from the one already loaded');
  }
  const r = await importFiles({ ...c.files, ...p.files }, p.entry, rec.urls, rec.kind);
  for (const k of Object.keys(p.files)) if (!rec.urls[k]) { rec.urls[k] = r.urls[k]; rec.src[k] = p.files[k]; }
  return E.registerWorld(r.ns.default);
}
/** {kind, modules} (+ urls with {urls:true}) for an engine namespace this loader made, else null (tests and health). */
export function loaderInfo(E, { urls = false } = {}) { const r = LOADED.get(E); return r ? { kind: r.kind, modules: Object.keys(r.urls).length, ...(urls ? { urls: { ...r.urls } } : {}) } : null; }
