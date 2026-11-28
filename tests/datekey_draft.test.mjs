#!/usr/bin/env node
// T16 (A3 review 3+4): the NOT-APPLIED draft supabase/migrations/20261128_datekey.sql on the production baseline in PGlite (PostgreSQL in
// WASM): rr_begin returns date_key (daily: the row's daily_key, weekly: its weekly_key, challenge: created_at's Israel day — the same values
// verify-result's ROW dates a game by), rr_group challenge rows carry created_at, and nothing else in the answers changes. Without PGlite
// the suite prints SKIP and exits 0.   RR_PGLITE=/path/to/node_modules/@electric-sql/pglite node tests/datekey_draft.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { dayOf, rulesForDay } from '../js/systems/rules.js';

async function pglite() {
  for (const t of [process.env.RR_PGLITE, '@electric-sql/pglite', '/tmp/pgl/node_modules/@electric-sql/pglite'].filter(Boolean)) {
    try {
      const base = t.startsWith('/') ? pathToFileURL(t.replace(/\/$/, '') + '/dist/index.js').href : t;
      const crypto = t.startsWith('/') ? pathToFileURL(t.replace(/\/$/, '') + '/dist/contrib/pgcrypto.js').href : t + '/contrib/pgcrypto';
      const { PGlite } = await import(base); const { pgcrypto } = await import(crypto);
      return new PGlite({ extensions: { pgcrypto } });
    } catch (e) { /* next */ }
  }
  return null;
}
const db = await pglite();
if (!db) { console.log('SKIP datekey_draft: PGlite not found (set RR_PGLITE=<dir of @electric-sql/pglite>)'); process.exit(0); }
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
let passed = 0, failed = 0;
async function test(name, fn) { const t0 = Date.now(); try { await fn(); passed++; console.log(`✔ ${name} (${Date.now() - t0}ms)`); } catch (e) { failed++; console.log(`✘ ${name}\n   ${String(e && e.stack || e).split('\n').slice(0, 6).join('\n   ')}`); } }

await db.exec(`create schema game; create schema extensions; create extension pgcrypto with schema extensions;
  create role anon; create role authenticated; create sequence game.events_id_seq;`);
{
  const sql = read('supabase/schema/production_baseline.sql');
  const blocks = sql.split(/\n(?=create table |CREATE OR REPLACE FUNCTION )/);
  const tables = {}; const funcs = [];
  for (const b of blocks) { const m = /^create table game\.(\w+)/.exec(b); if (m) tables[m[1]] = b; else if (b.startsWith('CREATE OR REPLACE FUNCTION')) funcs.push(b.replace(/\n--[^\n]*/g, '')); }
  for (const t of ['players', 'groups', 'group_members', 'challenges', 'results', 'events', 'energy_gifts', 'admins', 'admin_setup']) await db.exec(tables[t]);
  for (const f of funcs) await db.exec(f.trim().replace(/;?\s*$/, ';'));
  await db.exec(`grant execute on all functions in schema public to anon, authenticated;`);
}
async function rpc(fn, args) {
  const keys = Object.keys(args); const ph = keys.map((k, i) => `${k} => $${i + 1}`).join(', ');
  const vals = keys.map((k) => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]));
  try { const r = await db.query(`select public.${fn}(${ph}) as r`, vals); return { ok: true, body: r.rows[0].r }; } catch (e) { return { code: e.message }; }
}
const one = async (text, params = []) => (await db.query(text, params)).rows[0];
const reg = async (n) => (await rpc('rr_register2', { p_nickname: n, p_ref: null })).body;
const au = (p) => ({ p_id: p.id, p_secret: p.secret });


const A = await reg('טסט־תאריך'); const g = (await rpc('rr_create_group', { ...au(A), p_name: 'טסט תאריכים' })).body;
const ch = (await rpc('rr_create_challenge2', { ...au(A), p_group: g.id, p_title: 'אתגר תאריך', p_world: 'w1', p_char: 'teacher', p_days: 3 })).body;
const strip = (o) => { const x = { ...o }; delete x.date_key; delete x.result_id; return x; };
const before = {};
for (const [mode, c] of [['daily', null], ['weekly', null], ['challenge', ch.id]]) before[mode] = (await rpc('rr_begin', { ...au(A), p_mode: mode, p_challenge: c })).body;
const groupBefore = (await rpc('rr_group', { ...au(A), p_group: g.id })).body;

await test('baseline: rr_begin has no date_key, rr_group rows no created_at (the live shape the client must survive)', async () => {
  for (const m of ['daily', 'weekly', 'challenge']) assert.equal(before[m].date_key, undefined);
  assert.equal(groupBefore.challenges[0].created_at, undefined); assert.ok(groupBefore.challenges[0].starts_at);
});
await test('draft 20261128_datekey.sql applies on the production baseline', async () => { await db.exec(read('supabase/migrations/20261128_datekey.sql')); });
await test('rr_begin date_key = the verifier\'s day for daily / weekly / challenge; the rest of the answer unchanged', async () => {
  const row = (await one(`select r.daily_key::text as d from game.results r where r.player_id = $1 and r.daily_key is not null`, [A.id])).d;
  const wk = (await one(`select r.weekly_key::text as w, to_char(to_date(r.weekly_key, 'IYYY-"W"IW'), 'YYYY-MM-DD') as ws from game.results r where r.player_id = $1 and r.weekly_key is not null`, [A.id]));
  const cday = (await one(`select to_char(c.created_at at time zone 'Asia/Jerusalem', 'YYYY-MM-DD') as d from game.challenges c where c.id = $1`, [ch.id])).d;
  const after = {};
  for (const [mode, c] of [['daily', null], ['weekly', null], ['challenge', ch.id]]) after[mode] = (await rpc('rr_begin', { ...au(A), p_mode: mode, p_challenge: c })).body;
  assert.equal(after.daily.date_key, row); assert.equal(dayOf(after.daily.date_key), dayOf(row));
  assert.equal(after.weekly.date_key, wk.w); assert.equal(dayOf(after.weekly.date_key), wk.ws);
  assert.equal(after.challenge.date_key, cday);
  for (const m of ['daily', 'weekly', 'challenge']) { assert.deepEqual(strip(after[m]), strip(before[m]), m); assert.equal(after[m].result_id, before[m].result_id, m); }
  assert.equal(rulesForDay(after.challenge.date_key), rulesForDay(cday));
});
await test('rr_begin date_key: an old challenge (created before RULES4_FROM) keeps its old day', async () => {
  const old = (await rpc('rr_create_challenge2', { ...au(A), p_group: g.id, p_title: 'אתגר ישן', p_world: 'w1', p_char: 'teacher', p_days: 3 })).body;
  await db.exec(`update game.challenges set created_at = '2026-11-01T22:30:00Z', starts_at = '2026-11-01T22:30:00Z' where id = '${old.id}'`);
  const b = (await rpc('rr_begin', { ...au(A), p_mode: 'challenge', p_challenge: old.id })).body;
  assert.equal(b.date_key, '2026-11-02');   // 22:30 UTC = 00:30 in Israel the next day
  assert.equal(rulesForDay(b.date_key), 3);
});
await test('rr_group challenge rows carry created_at; everything else unchanged', async () => {
  const gr = (await rpc('rr_group', { ...au(A), p_group: g.id })).body;
  const c0 = gr.challenges.find((c) => c.id === ch.id); const b0 = groupBefore.challenges.find((c) => c.id === ch.id);
  assert.ok(c0.created_at); const { created_at, ...rest } = c0; assert.deepEqual(Object.keys(rest).sort(), Object.keys(b0).sort());
  assert.equal(new Date(created_at).toISOString(), new Date(c0.starts_at).toISOString());   // v1 rows: the same insert's now()
});
await test('grants unchanged: anon may still execute rr_begin / rr_group', async () => {
  for (const f of ['rr_begin', 'rr_group']) assert.equal((await one(`select has_function_privilege('anon', 'public.${f}(uuid,text,${f === 'rr_begin' ? 'text,uuid' : 'uuid'})', 'execute') as ok`)).ok, true, f);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
