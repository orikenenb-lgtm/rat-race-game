#!/usr/bin/env node
// The `room` function loads its engine from the SITE (RR_ENGINE_BASE_URL) — end to end on the LOCAL staging stack (tools/staging).
// Starts three extra room isolates (Deno + tools/staging/edge_shim.ts, the real supabase/functions/room/index.ts) next to the stack's
// own, each pointed at a different local "site" (a small static server of this checkout's js/):
//   bad  — js/engine.js tampered with a top-level beacon (fetches /__executed if it ever runs) → start = 503 engine_unavailable,
//          the beacon never fires, nothing is written (room row, seats, actions, events unchanged), a second call in the minute does not
//          touch the site again;
//   none — every file 404 → 503 engine_unavailable, nothing written;
//   good — the checkout's js/ → start = 200, health {engineLoaded:true, engineSource:'site'}; its cold-start CPU is printed.
// Never a hosted project: RR_LOCAL_URL must be http://127.0.0.1:<port>. Ports: RR_ENGINE_TEST_PORT (default RR_STAGING_PORT + 13) … +3.
//   . tools/staging/env.sh && . $RR_STAGING_DIR/target.env && node tests/room_engine_live.mjs
import { spawn, execFileSync } from 'node:child_process';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const URL_ = (process.env.RR_LOCAL_URL || '').replace(/\/$/, ''); const KEY = process.env.RR_LOCAL_ANON; const DB = process.env.RR_LOCAL_DB;
const DENO = process.env.RR_DENO;
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d{2,5}$/.test(URL_) || !KEY || !/^postgresql:\/\/[^@]+@127\.0\.0\.1:\d+\/postgres$/.test(DB || '') || !DENO) {
  console.log('SKIP room_engine_live: needs the local staging stack (. tools/staging/env.sh; . $RR_STAGING_DIR/target.env)'); process.exit(0);
}
const P0 = +(process.env.RR_ENGINE_TEST_PORT || (+(process.env.RR_STAGING_PORT || 54321) + 13));
const [SITE_PORT, BAD_PORT, NONE_PORT, GOOD_PORT] = [P0, P0 + 1, P0 + 2, P0 + 3];
let passed = 0, failed = 0;
const check = (name, ok, ev) => { ok ? passed++ : failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '  ' + String(JSON.stringify(ev)).slice(0, 400)}`); return ok; };
const psql = (text) => execFileSync('psql', [DB, '-X', '-At', '-v', 'ON_ERROR_STOP=1', '-c', text], { encoding: 'utf8' }).trim();
const H = { apikey: KEY, 'Content-Type': 'application/json' };
async function rpc(fn, args = {}) {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: H, body: JSON.stringify(args) });
  return { status: r.status, body: await r.json().catch(() => null) };
}
const call = async (port, p, op, room) => {
  const r = await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, id: p.id, secret: p.secret, room }) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const health = async (port) => (await fetch(`http://127.0.0.1:${port}/`)).json();

// ------------------------------------------------ the local "sites"
const hits = { bad: 0, none: 0, good: 0, executed: 0 };
const ENGINE = readFileSync(join(ROOT, 'js', 'engine.js'), 'utf8');
const TAMPERED = `fetch('http://127.0.0.1:${SITE_PORT}/__executed').catch(() => {});\n` + ENGINE;
const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/__executed') { hits.executed++; res.end('!'); return; }
  const m = /^\/(bad|none|good)\/js\/(.+)$/.exec(u.pathname);
  if (!m) { res.writeHead(404); res.end(); return; }
  hits[m[1]]++;
  const rel = normalize(decodeURIComponent(m[2]));
  if (m[1] === 'none' || rel.includes('..')) { res.writeHead(404); res.end('not found'); return; }
  try {
    const body = m[1] === 'bad' && rel === 'engine.js' ? TAMPERED : readFileSync(join(ROOT, 'js', rel), 'utf8');
    res.writeHead(200, { 'content-type': 'text/javascript' }); res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((r) => srv.listen(SITE_PORT, '127.0.0.1', r));

// ------------------------------------------------ extra room isolates
const kids = []; const logs = {};
async function isolate(name, port, site) {
  logs[name] = '';
  const k = spawn(DENO, ['run', '--no-prompt', '--allow-net', '--allow-env', '--allow-read', '--allow-sys', join(ROOT, 'tools', 'staging', 'edge_shim.ts'), 'supabase/functions/room/index.ts'], {
    cwd: ROOT, env: { ...process.env, RR_EDGE_PORT: String(port), RR_EDGE_NAME: `room-${name}`, SUPABASE_DB_URL: DB, SUPABASE_URL: URL_, SUPABASE_ANON_KEY: KEY,
      RR_ENGINE_BASE_URL: `http://127.0.0.1:${SITE_PORT}/${site}/js/`, DENO_NO_UPDATE_CHECK: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  k.stdout.on('data', (d) => { logs[name] += d; }); k.stderr.on('data', (d) => { logs[name] += d; });
  kids.push(k);
  for (let i = 0; i < 300; i++) { try { await health(port); return; } catch { await new Promise((r) => setTimeout(r, 200)); } }
  throw new Error(`isolate ${name} did not start: ${logs[name].slice(-500)}`);
}
const cleanup = () => { for (const k of kids) try { k.kill('SIGTERM'); } catch {} srv.close(); };
process.on('exit', cleanup);

try {
  await Promise.all([isolate('bad', BAD_PORT, 'bad'), isolate('none', NONE_PORT, 'none'), isolate('good', GOOD_PORT, 'good')]);
  const tag = Math.floor(Math.random() * 9000 + 1000);
  const reg = async (n) => (await rpc('rr_register2', { p_nickname: `טסט-${n}-${tag}`.slice(0, 20), p_ref: null })).body;
  const [A, B] = [await reg('מנ-א'), await reg('מנ-ב')];
  const au = (p) => ({ p_id: p.id, p_secret: p.secret });
  const c = (await rpc('rr_room_create', { ...au(A), p_settings: { world: 'w1', mode: 'casual', max_rounds: 10, max_seats: 4, turn_secs: 60 }, p_group: null })).body;
  await rpc('rr_room_join', { ...au(B), p_code: c.code });
  for (const p of [A, B]) await rpc('rr_room_ready', { ...au(p), p_room: c.room_id, p_ready: true, p_char: null });
  const snap = () => psql(`select r.status || '|' || r.version || '|' || coalesce(r.engine_sha, '-') || '|' || (select count(*) from game.room_seats s where s.room_id = r.id and s.state is not null)
    || '|' || (select count(*) from game.room_actions a where a.room_id = r.id) || '|' || (select count(*) from game.room_events e where e.room_id = r.id) || '|' || r.next_event
    from game.rooms r where r.id = '${c.room_id}'`);
  const s0 = snap();
  check('setup: a ready lobby room (2 seats) on the real stack', /^lobby\|/.test(s0), s0);

  let r = await call(BAD_PORT, A, 'start', c.room_id);
  check('tampered site: start → 503 {error:engine_unavailable}', r.status === 503 && r.body?.error === 'engine_unavailable', r);
  await new Promise((res) => setTimeout(res, 300));
  check('tampered site: the tampered engine.js was fetched but NEVER executed (its beacon never fired)', hits.bad > 0 && hits.executed === 0, hits);
  check('tampered site: nothing written (room status/version/pin, seat states, actions, events, next_event unchanged)', snap() === s0, { before: s0, after: snap() });
  check('tampered site: the function log names the file that differs', /engine from site: core: SHA-256 is not the pin \(differs: engine\.js\)/.test(logs.bad), logs.bad.slice(-400));
  const hb = hits.bad;
  r = await call(BAD_PORT, B, 'tick', c.room_id);
  check('tampered site: a second call within the minute → 503 again without touching the site', r.status === 503 && r.body?.error === 'engine_unavailable' && hits.bad === hb, { r, fetched: hits.bad - hb });
  const hB = await health(BAD_PORT);
  check('tampered site: health GET loads nothing and reports engineLoaded:false', hB.ok && hB.engineLoaded === false && hB.engineSource === null && hB.loader === null && hits.bad === hb, hB);
  r = await call(BAD_PORT, A, 'start', c.room_id).catch(() => null);
  check('tampered site: still nothing written after 3 calls', snap() === s0);

  r = await call(NONE_PORT, A, 'start', c.room_id);
  check('missing engine on the site (404): start → 503 engine_unavailable, nothing written', r.status === 503 && r.body?.error === 'engine_unavailable' && snap() === s0 && hits.none > 0, { r, snap: snap() });
  r = await call(NONE_PORT, { id: A.id, secret: 'wrong-secret-000' }, 'start', c.room_id);
  check('auth still comes first: a wrong secret → 401, not 503', r.status === 401 && r.body?.error === 'unauthorized', r);

  r = await call(GOOD_PORT, A, 'start', c.room_id);
  const pin = (await import(join(ROOT, 'supabase', 'functions', 'room', '_engine_pin.js'))).ENGINE_SHA256;
  check('pinned site: start → 200, the room plays with this checkout\'s pin', r.status === 200 && psql(`select status || '|' || engine_sha from game.rooms where id = '${c.room_id}'`) === `playing|${pin}`, { r: r.status, body: r.body?.error });
  const hG = await health(GOOD_PORT);
  check('pinned site: health {engineLoaded:true, engineSource:"site", loader:"blob", engine:<pin>} (Deno loads blob: module URLs)', hG.engineLoaded === true && hG.engineSource === 'site' && hG.loader === 'blob' && hG.engine === pin, hG);
  const cold = logs.good.split('\n').filter((l) => l.includes('"cold":true')).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  check('pinned site: one cold POST logged', cold.length === 1, logs.good.slice(-400));
  if (cold[0]) console.log(`      cold start (fetch ${Object.keys((await import(join(ROOT, 'supabase', 'functions', 'room', '_engine_pin.js'))).ENGINE_FILES).length} files from the site + hash + load + start): ${cold[0].cpu_ms} ms CPU, ${cold[0].ms} ms wall`);
  const hMain = await (await fetch(`${URL_}/functions/v1/room`, { headers: { apikey: KEY } })).json();
  check('the stack\'s own room function (via the gateway) has the same pin', hMain.engine === pin, hMain);
} catch (e) { check('run', false, String(e?.stack || e)); }
cleanup();
console.log(`\nroom_engine_live: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
