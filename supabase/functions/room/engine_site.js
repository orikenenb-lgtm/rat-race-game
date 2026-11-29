// engine_site.js — the `room` function's engine, loaded exactly like verify-result's (supabase/functions/verify-result/index.ts
// canonicalFromSite / useBundle / worldPack): the pinned files are fetched from the live game site (RR_ENGINE_BASE_URL, default GitHub
// Pages = literally the code the players run), rebuilt into the canonical bundle text of tools/build-edge.mjs bundleText()
// (JSON.stringify({entry, files}) with sorted keys), hashed, and only a text whose SHA-256 equals the pin (_engine_pin.js, a copy of
// verify-result/engine_pin.js) is ever executed (_engine_loader.js → data: URL modules). A request can never supply engine code.
// Missing / unreachable / mismatching engine → EngineUnavailable (the function answers 503 engine_unavailable and writes nothing).
// Cached per isolate; the site is retried at most once per RETRY_MS (core and each world pack separately); concurrent cold calls
// share one attempt. Pure JS (fetch + crypto.subtle), no Deno API: tests/room_engine_site.test.mjs runs it in Node.
export const RETRY_MS = 60_000;
export const MAX_CORE = 900000;    // chars = verify_core.js MAX_BUNDLE = tools/build-edge.mjs MAX_CORE (build-edge --check compares all three)
export const MAX_PACK = 200000;    // chars = verify_core.js MAX_PACK = tools/build-edge.mjs MAX_PACK (compared by --check)
/** A UTF-8 byte is never less than a third of a JS char of the canonical text (≤ 3 bytes per UTF-16 unit; JSON escaping only adds
 *  chars), so more than max × 3 bytes of files can never fit in max chars: the download cap. */
const BYTES_PER_CHAR = 3;

export class EngineUnavailable extends Error {
  constructor(why) { super('engine_unavailable'); this.code = 'engine_unavailable'; this.status = 503; this.why = why; }
}

export async function sha256Hex(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
/** = tools/build-edge.mjs bundleText(files, entry). */
export function canonical(files, entry) {
  const sorted = {}; for (const k of Object.keys(files).sort()) sorted[k] = files[k];
  return JSON.stringify({ entry, files: sorted });
}

/**
 * @param {object} o
 * @param {string} o.base       URL of the site's js/ folder, ending in '/'
 * @param {{ENGINE_SHA256:string, ENGINE_FILES:Record<string,string>, WORLD_PACKS:Record<string,any>}} o.pin
 * @param {{loadEngine:Function, loadWorldPack:Function, loaderInfo?:Function}} o.loader
 * @param {typeof fetch} [o.fetch]  @param {() => number} [o.now]  @param {number} [o.timeoutMs]  @param {(msg:string) => void} [o.log]
 */
export function engineSite({ base, pin, loader, fetch: f = globalThis.fetch, now = Date.now, timeoutMs = 8000, log = (m) => console.warn(m) }) {
  let mod = null; let coreText = ''; let source = ''; let coreTried = -Infinity; let coreBusy = null;
  const packTried = {}; const packBusy = {};
  const packOf = (w) => (typeof w === 'string' && pin.WORLD_PACKS && Object.prototype.hasOwnProperty.call(pin.WORLD_PACKS, w) ? pin.WORLD_PACKS[w] : null);

  /** Fetch every file of `list`; all bodies together may hold at most `maxBytes` bytes (Content-Length is checked first, then the
   *  stream is cut at the cap), so a broken or hostile site cannot make the isolate buffer more than that. */
  async function fetchFiles(list, maxBytes) {
    const files = {}; let left = maxBytes; const ctl = new AbortController();
    const over = (p) => { ctl.abort(); return new Error(`${p}: the files exceed ${maxBytes} bytes`); };
    await Promise.all(Object.keys(list).map(async (p) => {
      const r = await f(base + p, { signal: AbortSignal.any ? AbortSignal.any([AbortSignal.timeout(timeoutMs), ctl.signal]) : AbortSignal.timeout(timeoutMs) });
      if (!r.ok) throw new Error(`${p}: HTTP ${r.status}`);
      const declared = Number(r.headers.get('content-length'));
      if (Number.isFinite(declared) && declared > left) throw over(p);
      if (!r.body) { files[p] = ''; return; }
      const reader = r.body.getReader(); const parts = []; let n = 0;
      for (;;) {
        const { done, value } = await reader.read(); if (done) break;
        n += value.byteLength; left -= value.byteLength;
        if (left < 0) { try { await reader.cancel(); } catch (_e) { /* ignore */ } throw over(p); }
        parts.push(value);
      }
      const buf = new Uint8Array(n); let o = 0; for (const x of parts) { buf.set(x, o); o += x.byteLength; }
      files[p] = new TextDecoder().decode(buf);
    }));
    return files;
  }
  /** Canonical text of `list` from the site, or throws with a reason (which files differ from their per-file pins, if any). */
  async function pinnedText(list, entry, sha, max, what) {
    const files = await fetchFiles(list, max * BYTES_PER_CHAR);
    const text = canonical(files, entry);
    if (text.length > max) throw new Error(`${what}: ${text.length} chars > ${max}`);
    if (await sha256Hex(text) === sha) return text;
    const bad = []; for (const [p, h] of Object.entries(list)) if (await sha256Hex(files[p]) !== h) bad.push(p);
    throw new Error(`${what}: SHA-256 is not the pin${bad.length ? ' (differs: ' + bad.slice(0, 5).join(', ') + (bad.length > 5 ? ' …' : '') + ')' : ''}`);
  }

  async function loadCore() {
    coreTried = now();
    try {
      const text = await pinnedText(pin.ENGINE_FILES, 'engine.js', pin.ENGINE_SHA256, MAX_CORE, 'core');
      const m = await loader.loadEngine(text);            // only pinned text reaches this line
      mod = m; coreText = text; source = 'site'; return m;
    } catch (e) { log('engine from site: ' + String(e?.message ?? e)); throw new EngineUnavailable(String(e?.message ?? e)); }
  }
  /** The pinned engine core (cached). Throws EngineUnavailable. */
  async function engine() {
    if (mod) return mod;
    if (coreBusy) return coreBusy;
    if (now() - coreTried < RETRY_MS) throw new EngineUnavailable('retry later');   // at most one site attempt per minute
    coreBusy = loadCore().finally(() => { coreBusy = null; });
    return coreBusy;
  }
  /** Does a room of this world need a lazy world pack that this isolate has not loaded yet? (w1–w4 are in the core: false.) */
  function needsPack(E, worldId) {
    return !!packOf(worldId) && !(typeof E?.isLoaded === 'function' && E.isLoaded(worldId));
  }
  /** Load the world's pinned pack on top of the core (no-op when not needed). Throws EngineUnavailable. */
  async function ensureWorld(E, worldId) {
    if (!needsPack(E, worldId)) return;
    if (packBusy[worldId]) return packBusy[worldId];
    if (now() - (packTried[worldId] ?? -Infinity) < RETRY_MS) throw new EngineUnavailable('retry later');
    packTried[worldId] = now();
    const pk = packOf(worldId);
    packBusy[worldId] = (async () => {
      try {
        const text = await pinnedText(pk.files, pk.entry, pk.sha256, MAX_PACK, 'pack ' + worldId);
        await loader.loadWorldPack(E, coreText, text);
      } catch (e) { log('pack from site: ' + worldId + ': ' + String(e?.message ?? e)); throw new EngineUnavailable(String(e?.message ?? e)); }
    })().finally(() => { delete packBusy[worldId]; });
    return packBusy[worldId];
  }
  const status = () => ({ loaded: !!mod, source: source || null, loader: mod && typeof loader.loaderInfo === 'function' ? (loader.loaderInfo(mod)?.kind ?? null) : null });
  return { engine, needsPack, ensureWorld, status };
}
