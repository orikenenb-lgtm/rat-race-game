// room — the Edge Function of live rooms (BRIEF §21–§23, design O1 §3–§4). NOT DEPLOYED: needs owner approval
// (deploy with verify_jwt = false — players have no Supabase auth session; the function authenticates them itself, like verify-result).
//
// POST {op:'start', id, secret, room}                                   host; every seat ready → one engine game per seat, round 1
// POST {op:'act',   id, secret, room, action_id, state_version, code, args, engine?}   one intent of the caller's seat
// POST {op:'tick',  id, secret, room}                                   any member; applies overdue timeouts (idempotent)
//   A playing room whose engine pin is not this deploy's: 409 version_changed for 2 minutes, then closed (cancelled
//   'version_changed', unranked) by the next start/act/tick — room_core pinGate, ONLINE_RELEASE.md S1.
//   200 {ok:true, …} · 400 bad_json|bad_op|bad_action · 401 unauthorized · 403 not_in_room|not_host · 409 stale{state_version,view} |
//   not_your_roll | room_not_playing | room_started | not_ready | not_enough_players | seat_finished | action_id_reused · 413 too_big ·
//   409 version_changed (the pin changed under a running room) · 422 illegal_action{msg} · 426 version_mismatch{engine} ·
//   429 rate_limited · 503 engine_unavailable · 500 server_error
// The cheap calls (create / join / ready / leave / state / heartbeat …) are SQL RPCs: supabase/migrations/20261124_rooms.sql.
//
// Order per request (§22): body size → shape → game.auth FIRST (before any engine work) → per-isolate throttle → engine (pinned) →
// ONE transaction: room row FOR UPDATE (every writer, SQL RPCs included, serialises on it) → idempotency lookup → room_core →
// write back → commit. The engine is the exact pinned client engine, loaded like verify-result's: fetched from the live game site
// (RR_ENGINE_BASE_URL, default GitHub Pages), rebuilt into tools/build-edge.mjs's canonical bundle text, and executed only if its
// SHA-256 equals ENGINE_SHA256 of _engine_pin.js (a byte copy of verify-result/engine_pin.js, written and --check'ed by
// tools/build-edge.mjs). Missing / mismatching engine → 503 engine_unavailable, nothing written; retried at most once a minute
// (engine_site.js). A room in a lazy world loads that world's pinned pack the same way, outside the transaction. Requests can never
// supply engine code. The seed and full engine states never leave this function except as redacted views.
// Deploy files (MCP deploy_edge_function, all in this folder): index.ts, room_core.js, room_store.js, engine_site.js, _engine_pin.js,
// _engine_loader.js — ONLINE_RELEASE.md §6. chat_rules.js is not imported (chat is SQL-only).
import postgres from 'npm:postgres@3.4.5';
import { ENGINE_SHA256, ENGINE_FILES, WORLD_PACKS } from './_engine_pin.js';
import { loadEngine, loadWorldPack, loaderInfo } from './_engine_loader.js';
import { engineSite, EngineUnavailable } from './engine_site.js';
import * as C from './room_core.js';
import { loadRoom, saveRoom, priorAction, recentRate } from './room_store.js';

const MAX_BODY = 8192;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CORS = {
  'Access-Control-Allow-Origin': '*',          // no cookies / ambient credentials: auth is the secret in the body
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-region',   // x-region: pin the region later (S7)
  'Access-Control-Max-Age': '86400',
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
class HttpError extends Error { constructor(public code: string, public status: number) { super(code); } }

// ---------------------------------------------------------------- database
let sqlConn: ReturnType<typeof postgres> | null = null;
const db = () => (sqlConn ??= postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 3, idle_timeout: 20, connect_timeout: 10 }));
const pgMsg = (e: unknown) => String((e as any)?.message ?? '');

// ---------------------------------------------------------------- engine (pinned, from the live site, cached per isolate)
const ENGINE_BASE = (Deno.env.get('RR_ENGINE_BASE_URL') ?? 'https://orikenenb-lgtm.github.io/rat-race-game/js/').replace(/\/?$/, '/');
const SITE = engineSite({ base: ENGINE_BASE, pin: { ENGINE_SHA256, ENGINE_FILES, WORLD_PACKS }, loader: { loadEngine, loadWorldPack, loaderInfo } });
const unavailable = (e: unknown) => { if (e instanceof EngineUnavailable) throw new HttpError('engine_unavailable', 503); throw e; };
const engine = () => SITE.engine().catch(unavailable);                       // never executes unpinned code
const ensureWorld = (E: any, w: string) => SITE.ensureWorld(E, w).catch(unavailable);
class NeedPack extends Error { constructor(public world: string) { super('need_pack'); } }

// ---------------------------------------------------------------- per-player throttle (per isolate; the core also caps 120 intents/seat/min)
const recent = new Map<string, number[]>();
function throttle(id: string) {
  const now = Date.now(); const l = (recent.get(id) ?? []).filter((t) => now - t < 60_000);
  if (l.length >= 240) throw new HttpError('rate_limited', 429);
  l.push(now); recent.set(id, l); if (recent.size > 10000) recent.clear();
}

async function handle(body: any) {
  if (!body || typeof body !== 'object') throw new HttpError('bad_json', 400);
  const { op, id, secret, room } = body;
  if (typeof id !== 'string' || !UUID.test(id) || typeof secret !== 'string' || secret.length < 8 || secret.length > 200) throw new HttpError('unauthorized', 401);
  if (!['start', 'act', 'tick'].includes(op)) throw new HttpError('bad_op', 400);
  if (typeof room !== 'string' || !UUID.test(room)) throw new HttpError('not_in_room', 403);
  const sql = db();
  try { await sql`select game.auth(${id}::uuid, ${secret})`; }                          // 1. identity first
  catch (e) { if (pgMsg(e) === 'unauthorized') throw new HttpError('unauthorized', 401); throw e; }
  throttle(id);
  const E = await engine();                                                             // 2. engine (503: not the player's fault)
  const intent = op === 'act' ? { action_id: body.action_id, state_version: body.state_version, code: body.code, args: body.args ?? [], engine: body.engine } : {};
  // 3. one transaction, the room row locked (a lazy world's pack is fetched OUTSIDE it: roll back, load, run the transaction once more)
  for (let pass = 0; ; pass++) {
    try { return await tx1(sql, E, op, id, room, intent); }
    catch (e) { if (!(e instanceof NeedPack)) throw e; if (pass) throw new HttpError('engine_unavailable', 503); await ensureWorld(E, e.world); }
  }
}

async function tx1(sql: any, E: any, op: string, id: string, room: string, intent: any) {
  return await sql.begin(async (tx: any) => {
    const q = (text: string, params: unknown[] = []) => tx.unsafe(text, params as any[]);
    const [{ now }] = await q('select game.ms(now()) as now');                          // the DB clock = the clock of the SQL RPCs
    const r = await loadRoom(q, room, { lock: true });
    if (!r) throw new HttpError('not_in_room', 403);
    const me = r.seats.find((s: any) => s.player_id === id);
    if (!me) throw new HttpError('not_in_room', 403);
    if (SITE.needsPack(E, r.settings?.world)) throw new NeedPack(r.settings.world);   // rolls back: nothing written yet
    // a deploy changed the pinned engine while this room was playing: old states are never continued with another engine.
    // room_core.dispatch → pinGate (S1): 409 version_changed during a 2-minute grace (the deploy window), then the room is closed
    // (cancelled 'version_changed', unranked) by the first start/act/tick — it never stays stuck or counts toward the cap.
    const ctx: Record<string, unknown> = { engine_sha: ENGINE_SHA256 };
    if (op === 'act' && typeof intent.action_id === 'string' && intent.action_id.length <= 64) {
      ctx.prior = await priorAction(q, room, me.seat, intent.action_id);
      me.rate = await recentRate(q, room, me.seat, Number(now));
    }
    const v0 = r.version; const before = { next_event: r.next_event };
    const res = C.dispatch(E, r, op, { id, nickname: me.nickname, pawn: me.pawn }, intent, Number(now), ctx);
    if (r.version !== v0 || res.actions.length || (r as any).__dirty) await saveRoom(q, r, before, res.actions);
    console.log(JSON.stringify({ room, op, code: intent.code ?? null, status: res.status, error: res.body?.error ?? null, rows: res.actions.length }));
    return res;
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  try {
    if (req.method === 'GET') return json(200, { ok: true, engine: ENGINE_SHA256, engineLoaded: SITE.status().loaded, engineSource: SITE.status().source, loader: SITE.status().loader, core: C.CORE_VERSION });   // health: loads nothing; loader = 'blob' | 'data' once loaded
    if (req.method !== 'POST') return json(405, { ok: false, error: 'method_not_allowed' });
    if (+(req.headers.get('content-length') ?? 0) > MAX_BODY) return json(413, { ok: false, error: 'too_big' });
    const text = await req.text();
    if (new TextEncoder().encode(text).length > MAX_BODY) return json(413, { ok: false, error: 'too_big' });
    let body: unknown; try { body = JSON.parse(text); } catch (_e) { return json(400, { ok: false, error: 'bad_json' }); }
    const res = await handle(body);
    return json(res.status ?? 500, res.body);
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { ok: false, error: e.code });
    console.error('room failed', String((e as Error)?.stack || e));
    return json(500, { ok: false, error: 'server_error' });
  }
});
