#!/usr/bin/env node
// The `room` function's engine loader (supabase/functions/room/engine_site.js) — offline, with a fake site that serves this checkout's
// js/ (the same files GitHub Pages serves). Proves: only text that hashes to the pin is ever executed (tampered / missing / oversized /
// unreachable → EngineUnavailable and the loader is never called); per-isolate cache; concurrent cold calls share one attempt; the site
// is retried at most once a minute; a lazy world's pack loads on top of the core (and the same rules hold for it); the room's
// _engine_pin.js / _engine_loader.js are byte copies of verify-result's and pin this checkout's engine; index.ts imports only files of
// its own folder (the MCP deploy list) and that list stays small.
//   node tests/room_engine_site.test.mjs
import { readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collect, bundleText, sha256 } from '../tools/build-edge.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FN = join(ROOT, 'supabase', 'functions', 'room');
const S = await import(join(FN, 'engine_site.js'));
const pin = await import(join(FN, '_engine_pin.js'));
const realLoader = await import(join(FN, '_engine_loader.js'));
let passed = 0, failed = 0;
const check = (name, ok, ev) => { ok ? passed++ : failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '  ' + String(JSON.stringify(ev)).slice(0, 300)}`); };
const BASE = 'https://site.test/js/';

/** A fake site: serves js/<path>, with optional per-path overrides (string = body, number = HTTP status, Error = network failure). */
function site(over = {}) {
  const s = { hits: 0, over };
  s.fetch = async (url) => {
    s.hits++;
    const p = url.slice(BASE.length); const o = s.over[p];
    if (o instanceof Error) throw o;
    if (typeof o === 'number') return new Response('nope', { status: o });
    if (typeof o === 'string') return new Response(o, { status: 200 });
    if (typeof o === 'function') return o();
    try { return new Response(readFileSync(join(ROOT, 'js', p), 'utf8'), { status: 200 }); } catch { return new Response('not found', { status: 404 }); }
  };
  return s;
}
function spyLoader() {
  const l = { core: 0, pack: 0 };
  l.loadEngine = async (t) => { l.core++; return realLoader.loadEngine(t); };
  l.loadWorldPack = async (E, c, p) => { l.pack++; return realLoader.loadWorldPack(E, c, p); };
  l.loaderInfo = realLoader.loaderInfo;
  return l;
}
let clock = 1_000_000; const now = () => clock;
const mk = (s, l = spyLoader()) => ({ l, x: S.engineSite({ base: BASE, pin, loader: l, fetch: s.fetch, now, log: () => {} }) });
const rejects = async (p) => { try { await p; return null; } catch (e) { return e; } };
const nCore = Object.keys(pin.ENGINE_FILES).length;

// ------------------------------------------------ the pins
const files = collect(); const text = bundleText(files);
check('room/_engine_pin.js pins THIS checkout\'s engine core (= sha256(bundleText(collect())))', pin.ENGINE_SHA256 === sha256(text), { pin: pin.ENGINE_SHA256, js: sha256(text) });
for (const [a, b] of [['engine_pin.js', '_engine_pin.js'], ['engine_loader.js', '_engine_loader.js']])
  check(`room/${b} is a byte copy of verify-result/${a}`, readFileSync(join(ROOT, 'supabase', 'functions', 'verify-result', a), 'utf8') === readFileSync(join(FN, b), 'utf8'));
check('canonical() = tools/build-edge.mjs bundleText()', S.canonical(files, 'engine.js') === text);

// ------------------------------------------------ happy path, cache, concurrency
{
  const s = site(); const { l, x } = mk(s);
  check('health before any call: not loaded, no source, no loader kind', !x.status().loaded && x.status().source === null && x.status().loader === null, x.status());
  const all = await Promise.all([x.engine(), x.engine(), x.engine(), x.engine(), x.engine()]);
  check(`5 concurrent cold calls share ONE site attempt (${nCore} files fetched once, loader called once)`, s.hits === nCore && l.core === 1 && all.every((E) => E === all[0]), { hits: s.hits, core: l.core });
  const E = all[0];
  check('the loaded engine works (createGame w1) and status = loaded from the site', typeof E.createGame === 'function' && !!E.createGame({ worldId: 'w1', seed: 7, mode: 'free' }) && x.status().loaded && x.status().source === 'site', x.status());
  const DENO = typeof globalThis.Deno !== 'undefined';
  check(`status().loader = '${DENO ? 'blob' : 'data'}' (what the health GET reports; Node cannot import blob: URLs)`, x.status().loader === (DENO ? 'blob' : 'data'), x.status());
  const h = s.hits; const E2 = await x.engine();
  check('cached per isolate: a later call fetches nothing', E2 === E && s.hits === h && l.core === 1, { hits: s.hits - h });
  check('needsPack: core worlds w1–w4 never need a pack', ['w1', 'w2', 'w3', 'w4'].every((w) => !x.needsPack(E, w)));
  check('needsPack: unknown / missing world id → false (room_core refuses it later)', !x.needsPack(E, 'zz') && !x.needsPack(E, undefined) && !x.needsPack(E, '__proto__'));
  const lazy = Object.keys(pin.WORLD_PACKS); const w = lazy[0];
  if (w && !E.isLoaded(w)) {
    check(`needsPack: lazy world ${w} → true before its pack is loaded`, x.needsPack(E, w));
    const h0 = s.hits; await x.ensureWorld(E, w);
    check(`ensureWorld(${w}): fetches only the pack's ${Object.keys(pin.WORLD_PACKS[w].files).length} files, registers the world, needsPack → false`,
      s.hits - h0 === Object.keys(pin.WORLD_PACKS[w].files).length && l.pack === 1 && E.isLoaded(w) && !x.needsPack(E, w), { hits: s.hits - h0, pack: l.pack });
    const h1 = s.hits; await x.ensureWorld(E, w); await x.ensureWorld(E, 'w1');
    check('ensureWorld again / for a core world: no fetch, no load', s.hits === h1 && l.pack === 1);
  } else check('a lazy world pack exists to test', false, lazy);
}

// ------------------------------------------------ tampered / missing / oversized / unreachable core: never executed, 1 attempt / minute
{
  const s = site({ 'engine.js': readFileSync(join(ROOT, 'js', 'engine.js'), 'utf8') + '\nglobalThis.__pwned = 1;\n' }); const { l, x } = mk(s);
  const e = await rejects(x.engine());
  check('tampered engine.js → EngineUnavailable (503 engine_unavailable), the loader is never called, the reason names the file',
    e instanceof S.EngineUnavailable && e.status === 503 && e.code === 'engine_unavailable' && l.core === 0 && !globalThis.__pwned && /engine\.js/.test(e.why), { e: String(e), why: e?.why, core: l.core });
  const h = s.hits; const e2 = await rejects(x.engine());
  check('a second call within the minute → EngineUnavailable without touching the site', e2 instanceof S.EngineUnavailable && s.hits === h, { hits: s.hits - h });
  clock += 59_000; const e3 = await rejects(x.engine());
  check('59 s later: still no site call', e3 instanceof S.EngineUnavailable && s.hits === h);
  clock += 2_000; delete s.over['engine.js']; const E = await x.engine();
  check('after a minute the site is retried once; the (now pinned) engine loads', !!E && l.core === 1 && s.hits === h + nCore && x.status().loaded, { hits: s.hits - h, core: l.core });
}
{
  const s = site({ 'rng.js': 404 }); const { l, x } = mk(s); const e = await rejects(x.engine());
  check('a pinned file missing on the site (HTTP 404) → EngineUnavailable, loader never called', e instanceof S.EngineUnavailable && l.core === 0 && /rng\.js: HTTP 404/.test(e.why), e?.why);
}
{
  const s = site({ 'money.js': new TypeError('connection refused') }); const { l, x } = mk(s); const e = await rejects(x.engine());
  check('site unreachable (fetch throws) → EngineUnavailable, loader never called', e instanceof S.EngineUnavailable && l.core === 0, e?.why);
}
{
  const s = site({ 'rng.js': 'x'.repeat(S.MAX_CORE + 1) }); const { l, x } = mk(s); const e = await rejects(x.engine());
  check('an oversized core (> MAX_CORE chars) → EngineUnavailable before hashing, loader never called', e instanceof S.EngineUnavailable && l.core === 0 && /chars >/.test(e.why), e?.why);
}
{
  let pulled = 0; const stream = () => new ReadableStream({ pull(c) { pulled++; c.enqueue(new Uint8Array(64 * 1024).fill(120)); } });   // endless 'xxxx…'
  const s = site({ 'rng.js': () => new Response(stream(), { status: 200, headers: { 'content-length': String(S.MAX_CORE * 3 + 1) } }) }); const { l, x } = mk(s);
  const e = await rejects(x.engine());
  check('a declared Content-Length over the cap (3 × MAX_CORE bytes) → EngineUnavailable before the body is read, loader never called', e instanceof S.EngineUnavailable && l.core === 0 && pulled <= 2 && /exceed/.test(e.why), { why: e?.why, pulled });
  pulled = 0; const s2 = site({ 'rng.js': () => new Response(stream(), { status: 200 }) }); const m2 = mk(s2);
  const e2 = await rejects(m2.x.engine());
  check('an endless body without Content-Length is cut at the cap (≈ 3 × MAX_CORE bytes read, never more), loader never called', e2 instanceof S.EngineUnavailable && m2.l.core === 0 && /exceed/.test(e2.why) && pulled * 64 * 1024 <= S.MAX_CORE * 3 + 4 * 64 * 1024, { why: e2?.why, read: pulled * 64 * 1024 });
}
{
  const s = site(); const bad = { ...pin, ENGINE_SHA256: '0'.repeat(64) };
  const l = spyLoader(); const x = S.engineSite({ base: BASE, pin: bad, loader: l, fetch: s.fetch, now, log: () => {} }); const e = await rejects(x.engine());
  check('the site carries another engine than this deploy pins (pin ≠ site) → EngineUnavailable, loader never called', e instanceof S.EngineUnavailable && l.core === 0, e?.why);
}

// ------------------------------------------------ a lazy world's pack: same rules
{
  const lazy = Object.keys(pin.WORLD_PACKS); const w = lazy[1];
  const entry = pin.WORLD_PACKS[w].entry;
  const s = site({ [entry]: readFileSync(join(ROOT, 'js', entry), 'utf8') + '\n// tampered\n' }); const { l, x } = mk(s);
  const E = await x.engine();
  if (E.isLoaded(w)) check(`pack ${w} not yet loaded in this process`, false);
  else {
    const e = await rejects(x.ensureWorld(E, w));
    check(`tampered pack ${w} → EngineUnavailable, loadWorldPack never called, the world stays unloaded`, e instanceof S.EngineUnavailable && l.pack === 0 && !E.isLoaded(w) && x.needsPack(E, w), e?.why);
    const h = s.hits; const e2 = await rejects(x.ensureWorld(E, w));
    check(`pack ${w}: retried at most once a minute (no site call)`, e2 instanceof S.EngineUnavailable && s.hits === h);
    clock += 61_000; delete s.over[entry]; await x.ensureWorld(E, w);
    check(`pack ${w}: after a minute it loads from the (fixed) site`, l.pack === 1 && E.isLoaded(w));
  }
}

// ------------------------------------------------ the deploy file list (MCP deploy_edge_function: every file inline, this folder only)
{
  const src = readFileSync(join(FN, 'index.ts'), 'utf8');
  const imports = [...src.matchAll(/^import\s.*?from\s+'([^']+)'/gm)].map((m) => m[1]);
  const local = imports.filter((i) => i.startsWith('.'));
  check('index.ts imports only npm:postgres and ./ files of its own folder (no ../, no JSON bundle)', imports.every((i) => i === 'npm:postgres@3.4.5' || i.startsWith('./')) && !/\.json'/.test(src), imports);
  const deps = new Set(['index.ts']); const todo = [...local.map((i) => i.slice(2))];
  while (todo.length) { const f = todo.pop(); if (deps.has(f)) continue; deps.add(f); const t = readFileSync(join(FN, f), 'utf8'); for (const m of t.matchAll(/^import\s.*?from\s+'(\.[^']+)'/gm)) { if (!m[1].startsWith('./')) deps.add('BAD:' + m[1]); else todo.push(m[1].slice(2)); } }
  const list = [...deps].sort(); const bytes = list.reduce((n, f) => n + (f.startsWith('BAD:') ? 1e9 : statSync(join(FN, f)).size), 0);
  const want = ['_engine_loader.js', '_engine_pin.js', 'engine_site.js', 'index.ts', 'room_core.js', 'room_store.js'];
  check(`deploy list = ${want.join(', ')} (transitive imports), ${bytes} bytes < 150 KB`, JSON.stringify(list) === JSON.stringify(want) && bytes < 150_000, { list, bytes });
}

console.log(`\nroom_engine_site (${typeof globalThis.Deno !== 'undefined' ? 'deno' : 'node'}): ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
