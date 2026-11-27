# ONLINE_RELEASE — האם "חדר חי" (2–4 שחקנים אונליין) מוכן לייצור

## סיכום בעברית

### עדכון 2026-11-27: פריסת `room` בלי CLI

**שורה תחתונה:** אפשר עכשיו לפרוס את הפונקציה `room` דרך MCP.
- **מה השתנה:** הפונקציה כבר לא כוללת את קובץ המנוע הגדול (974 KB). היא טוענת את המנוע מהאתר החי, בדיוק כמו `verify-result`, ומריצה אותו רק אם החתימה (SHA-256) שלו תואמת לנעיצה.
- **אם המנוע חסר או שונה:** השרת עונה 503 "השרת מתעדכן", ושום דבר לא נכתב.
- **מה פורסים:** 6 קבצים, 93 KB, עם `verify_jwt: false` (§6.5). גם `verify-result` נפרס מחדש באותו חלון, כי הטוען שלו השתנה (§6.4).
- **בדיקות:** הכול עבר, 0 כישלונות. כולל staging מקומי עם בדיוק המיגרציות של הייצור, ו-128 בדיקות דפדפן.
- **זמן עלייה קר:** ירד מ-1.5–2.2 שניות CPU ל-0.2–0.3 שניות. הסיבה: טעינת המודולים דרך כתובות blob במקום data. אם השרת המארח לא תומך בזה, הוא חוזר אוטומטית לדרך הישנה, ובדיקת הבריאות מראה `loader: "data"` (§4.3).
- **ספר ההרצה לייצור** נמצא ב-§6. שום דבר ממנו לא הורץ.

### עדכון 2026-11-26: כלי מנהל + צ'אט בחדרים

פירוט מלא נמצא ב-`ADMIN_CHAT.md`.

**שורה תחתונה:** מוכן כטיוטה. זה שחרור נפרד, והוא בא **אחרי** שחרור החדרים, באישור נפרד שלך.

**מה נבנה:** מיגרציה חדשה `20261126_admin_mod_chat.sql`. היא טיוטה ולא הופעלה בשום מקום חוץ מבמכונה.
- **רק אתה, כמנהל:**
  - פותח את כל המפות.
  - משעה שחקן (עם סיבה ומשך) ומבטל השעיה.
  - מעיף שחקן מחדר: בחדר המתנה, או באמצע משחק, ואז השאר ממשיכים לשחק.
  - סוגר חדר.
  - מוציא שחקן מקבוצה.
  - רואה דיווחים מהצ'אט, מסתיר הודעות ומשעה את מי ששלח אותן.
  - רואה יומן פעולות שאי אפשר למחוק.
- **כל פעולה הורסת דורשת לחיצה שנייה.**
- **השרת בודק שאתה המנהל בכל פעולה.**
- **צ'אט בחדר:**
  - רק שחקני החדר.
  - עד 120 תווים.
  - השרת חוסם קישורים, טלפונים, מיילים, @שמות וקללות, בעברית ובאנגלית.
  - עד 5 הודעות ב-10 שניות ועד 60 בשעה.
  - משפטים מהירים, השתקה ו"דווח".
  - נשמר 7 ימים.
  - לא נוגע במשחק.

**בדיקות** (מספרים אמיתיים, על `git archive` של `fcd614b`, 0 כישלונות):
- **אופליין:** 939 מתוך 939.
  - 452 בדיקות החדרים, כמו קודם.
  - 195 בדיקות חדשות למנהל ולצ'אט.
  - 292 בדיקות של הלובי, הקבוצות, p0b, p1_touch ו-admin_e2e.
- **על ה-staging המקומי האמיתי:** 295 מתוך 295.
  - 147 בדיקות החדרים, כמו קודם.
  - 148 בדיקות חדשות: חוזה 75, צ'אט בדפדפן 35, מנהל בדפדפן 38.

**מה דורש את האישור שלך:** ראה §7, סעיפים 7–10.

---

**שורה תחתונה: מוכן לשחרור לייצור, אחרי האישורים שלך. החוסם הגדול (B1) נבדק עכשיו על שרת אמיתי מקומי, ונמצא ותוקן בו באג שהיה שובר כל חדר.**

**מה עשיתי:**
- בניתי "staging" מקומי וחינמי בתוך המכונה, בלי שום פרויקט בענן: PostgreSQL 17 אמיתי, PgBouncer (כמו ה-pooler של Supabase), PostgREST (בדקתי 3 גרסאות), ו-Deno שמריץ את פונקציית השרת `room` עצמה, כמו ש-Supabase מריץ אותה. הכול ב-`tools/staging/`.
- ההרצה האמיתית הראשונה של הפונקציה מצאה באג חמור: postgres.js קידד פעמיים כל ערך JSON. בייצור, **כל** לחיצה על "להתחיל משחק" הייתה נכשלת בשגיאת שרת (500). PGlite לא הראה את זה. תיקנתי, וזה נבדק עכשיו על השרת האמיתי.
- תיקנתי את S1–S6 (ובנוסף S7 חלקית ו-N4):
  - **S1:** חדר שנתקע אחרי עדכון מנוע נסגר עכשיו לבד אחרי 2 דקות, בלי דירוג, עם הודעה ברורה בעברית.
  - **S2:** חדרי המתנה נטושים פגים ב-SQL, בלי cron. הם לא נספרים במגבלת 3 החדרים, ואי אפשר להצטרף אליהם.
  - **S3:** קישור ההזמנה מוסיף `&ff=rooms` בתקופת הניסיון.
  - **S4:** הודעות נכונות על "יותר מדי ניסיונות" ועל "המשחק התעדכן", כולל מה לעשות.
  - **S5:** פחות כתיבות למסד: רק השחקן שזז נכתב, ובדיקת מצב (poll) לא כותבת כלום אם לא עברו 15 שניות.
  - **S6:** פונקציית ניקוי `game.room_purge(30)` שמוחקת חדרים שהסתיימו לפני יותר מ-30 יום. מריצים אותה ידנית, היא לא מתוזמנת.

**בדיקות (מספרים אמיתיים, 0 כישלונות בבדיקות החדרים):**
- אופליין: 452 מתוך 452, ב-10 סוויטות.
- על ה-staging המקומי האמיתי: 147 מתוך 147.
  - פירוט: חוזה ה-API של החדרים 43, smoke של שחרור 27, בדיקת שרת חדשה 22, ו-55 בדיקות דפדפן אמיתיות מול השרת האמיתי.
  - עברו גם עם PostgREST 12.2.3, 13.0.4 ו-14.2, וגם בחיבור ישיר למסד וגם דרך pooler.

**מה רק Supabase אמיתי יכול להוכיח (סיכונים שנשארו):**
1. **זמן עלייה קר:** טעינת המנוע לקחה כאן 1.3–1.7 שניות CPU, והמגבלה של Supabase היא 2 שניות. המרווח צר, וצריך לעקוב בלוגים.
2. **הפריסה:** לפרוס **רק** עם `verify_jwt: false` (B2). דרך MCP, 6 קבצים, ‏93 KB (§6.5).
3. **אותו קומיט:** האתר, `room` ו-`verify-result` חייבים לצאת מאותו קומיט (B3).
4. **מהירות:** האזור והמהירות ברשת אמיתית.
5. **החיבור למסד:** סוג החיבור (`SUPABASE_DB_URL`). כאן נבדקו שני הסוגים ושניהם עבדו.

**מה דורש את האישור שלך:**
1. הרצת המיגרציה בייצור.
2. פריסת הפונקציה `room` עם `verify_jwt: false`, יחד עם האתר ו-`verify-result`.
3. בדיקת smoke בייצור. היא יוצרת 2 שחקני טסט וחדר מבוטל אחד.
4. הדלקת הדגל.
5. מדיניות המחיקה: מתי להריץ את `room_purge`.

פרויקט staging בענן כבר לא נדרש. הוא אופציונלי, ויכול לתת ודאות נוספת לגבי ה-CPU והאזור.

**ממצאים בשבילם של סוכנים אחרים (לא תיקנתי, כי אלה לא הקבצים שלי):**
- בקובץ `production_baseline.sql` חסרות הפונקציות `rr_sync_progress2`, `rr_weekly` ו-`rr_admin_*`, והלובי קורא להן.
- הטקסט של `rate_limited` ב-`net.js` עדיין שגוי מחוץ למסכי החדר.

---

## 1. Verdict

| area | state |
|---|---|
| Room logic (`room_core.js`), redaction, fairness, idempotency, timeouts | **ready**: room_core 22/22; server step === client engine byte-for-byte |
| SQL draft `20261124_rooms.sql` | **ready to apply**: additive, atomic, rollback exact (PGlite + real PostgreSQL 17); now with lifecycle without cron |
| Edge Function `index.ts` + `room_store.js` in a real runtime | **verified locally** on Deno 2.9.8 + postgres.js 3.4.5 + PgBouncer / direct + PostgREST 12.2 / 13.0 / 14.2. **One production-breaking bug found and fixed** (§3.1) |
| Client (`rooms.js`, `remote.js`, `net.js`, game.js hook) | **ready behind the flag**: 76/76 browser e2e on the fake, 55/55 (all room checks) against the real local stack |
| Operations | S1 / S2 / S5 / S6 fixed. Remaining: confirm the hosted runtime takes the blob: loader path (health `loader:"blob"`, ≈ 0.2 s cold CPU locally; the data: fallback costs 1.5–2.2 s, §4.3), deploy with `verify_jwt: false` (MCP, §6.5), one release commit |

**Ready for the production release (steps in §6), with the owner's approvals.** A hosted staging project is no longer a blocker.

## 2. Local staging (replaces B1's staging project): `tools/staging/`

It is free and runs inside this machine on 127.0.0.1. No hosted Supabase project is ever contacted.

| piece | what | like Supabase |
|---|---|---|
| PostgreSQL 17.12 (PGDG apt) | initdb with superuser `supabase_admin`; scram over TCP | `postgres` is a non-superuser (createrole, createdb, replication, bypassrls) and owns `public` / `game` / `extensions`. anon / authenticated / service_role are NOLOGIN. `authenticator` (noinherit) is the PostgREST login. pgcrypto lives in `extensions`. Supabase's default privileges are on `public` |
| schema | `production_baseline.sql` (FK-ordered by `baseline.mjs`), then the live `20261123_admin.sql` + the read-only `production_supplement.sql` (= the live public API), then rooms → groups v2 → competitions → the moderation + chat draft `20261126_admin_mod_chat.sql`, each applied **as postgres**, each once (`game.staging_applied`) | the SQL editor / `psql "$DB_URL"` path of the runbook |
| PgBouncer 1.26.1 | transaction pooling | Supavisor :6543 (needs `prepare:false`, which index.ts sets) |
| PostgREST 13.0.4 (default), 12.2.3, 14.2 | `db-schemas=public`, `db-anon-role=anon` | the REST API |
| Deno 2.9.8 + `edge_shim.ts` | runs `supabase/functions/room/index.ts` and `verify-result/index.ts` unchanged: captures their `Deno.serve`, injects `SUPABASE_URL` / `SUPABASE_ANON_KEY` / `SUPABASE_DB_URL`, and logs wall + CPU ms per request | the Edge Runtime |
| `gateway.mjs` | `/rest/v1/*` → PostgREST, `/functions/v1/<fn>` → Deno, `apikey` required. `RR_STAGING_VERIFY_JWT=room` emulates a deploy without `--no-verify-jwt` | `<ref>.supabase.co` |

Run it:

```
bash tools/staging/install.sh                                       # once (apt + GitHub releases)
RR_SRC=<export of commit C> bash tools/staging/setup.sh --reset     # DB + roles + baseline + drafts
RR_STAGING_FAKETIME=1 bash tools/staging/start.sh                   # FAKETIME: tests can move the DB clock
bash tools/staging/run_live.sh                                      # contract (rooms) + smoke + online_local + admin_chat_contract
. /tmp/rr-staging/target.env && python3 tests/rooms_e2e.py http://localhost:<site>/ --hook=… --local
RR_POSTGREST=/opt/staging-bin/postgrest-v14.2 RR_EDGE_DB=direct …   # other PostgREST / a direct DB URL (stop.sh postgrest room verify-result first)
bash tools/staging/stop.sh
```

The client is never edited for this. `tests/online_localstack.py` relays the page's calls to the production URL (rest/v1/rpc, functions/v1/room) to the local gateway and fulfils them; `fakebackend.install`'s guard aborts anything else (`assert_clean`). `net.js` needs no hook.

## 3. What the local staging proved (B1), and what only hosted Supabase can prove

### 3.1 Proved on the real stack

| B1 item | result |
|---|---|
| postgres.js parameter binding | **Bug found + fixed.** With `prepare:false`, postgres.js still describes the statement. For `$n::jsonb` / `$n::json` it then JSON-encodes the JSON text **again**. `start` failed the settings CHECK (500 `server_error`), and every json column would have held a string. Fixed in `room_store.js`: `$n::text::jsonb` / `$n::text::json` (byte-faithful on both drivers). Now proved: jsonb/json columns hold objects/arrays; the stored state text === `JSON.stringify` and `E.replay(actions)` reproduces it; `$2::smallint[]` arrays work; bigint arrives as a string and the `Number()` conversions are right; `to_timestamp(ms)` works |
| JSON import attribute, pinned bundle | `import bundle … with { type: 'json' }` works in Deno 2.9.8; health answers the checkout's pin |
| `SUPABASE_DB_URL` connection type + pool | all suites pass through **PgBouncer transaction mode** and **direct**. Pool `max:3`: 40 concurrent mixed calls → no 5xx. Two parallel rolls of one seat → one 200, one 409, the seat advanced exactly once (row lock + one transaction per call) |
| PostgREST error mapping | `raise exception 'x'` → HTTP 400 `{code:'P0001', message:'x'}` on 12.2.3 / 13.0.4 / 14.2. `game.auth`'s `unauthorized` (errcode 28000) → **HTTP 403**. That is harmless: `net.js` reads only `.message`. The Edge Function maps it to 401 itself |
| commit-on-400 (`rooms.sql` `game.room_fail`, `response.status`) | **committed** on all three PostgREST versions: 20 failed codes are kept, and the 21st → `rate_limited` |
| STABLE / read-only transactions | `rr_my_rooms` now sweeps, so it is VOLATILE. It works under PostgREST, and the sweep is committed |
| grants through the API | tables are not reachable through REST; schema `game` is not exposed; `game.*` (incl. `room_purge`) is not callable |
| cold start | engine load (first call past `game.auth`) **1.30–1.71 s CPU** over 6 cold starts (Deno on a 2-core box, load average ≈ 6). Warm Edge calls: median 19 ms; p95 242 ms during bursts |
| the whole client | `rooms_e2e.py --local`: 55/55. Real lobby UI, 2–5 browser identities, double click, duplicate delivery, lost answer + resend, two tabs, timeout autopilot (DB clock moved by libfaketime), disconnect / back, host leaves, finish once, the 3D game screen |

### 3.2 S1–S6 end to end on the stack (`tests/online_local.test.mjs`)

- **S1:** a room whose `engine_sha` is not the function's pin → 409 `version_changed {closes_in}`, and `pin_mismatch_at` is stored even on that error answer. After the grace, the tick → 200 `applied:1`: cancelled, `version_changed`, unranked, seed revealed.
- **S2:** a lobby idle 3 h is swept by another player's `rr_my_rooms`; its code → `room_not_found`.
- **S5:** an act rewrites only the acting seat's row (xmin unchanged for the others); 6 fresh polls write nothing.
- **S6:** `room_purge(30)` deletes a room that ended 45 days ago, with its seats and events.

### 3.3 Only hosted Supabase can prove

1. The Edge Runtime's own CPU accounting, its 2 s limit, how often isolates start cold, and whether it can `import()` blob: URLs. On the blob: path the cold engine load is ≈ 0.15–0.3 s here; on the data: fallback it is 1.5–2.2 s, a thin margin (§4.3). The core is 98.4 % of `MAX_BUNDLE`.
2. Which `SUPABASE_DB_URL` the project injects (direct / Supavisor; IPv6). Both modes pass here.
3. The real gateway: `verify_jwt` (B2), body limits, CORS pass-through, the publishable-key → anon mapping.
4. Region placement and per-intent latency (S7). Locally an act is ≈ 20 ms, with no network.
5. Supabase-managed defaults in schema `game` (modelled here; N4 now revokes explicitly).
6. The project's exact PostgREST version (12.2 / 13.0 / 14.2 all pass).
7. Phones on real networks.

## 4. Real test results (this run)

Commit `a179c4f` (plus the `start.sh` FAKETIME-restart fix committed with this document). Offline: a `git archive HEAD` export with private copies on ports 11700–11702, one suite at a time. room_core ran on a byte-identical export (`diff -r` empty).

| suite | offline (fake / PGlite) | live-local (real stack) |
|---|---|---|
| `node tests/room_core.test.mjs` | **22 / 22** (5,982 intents, 25.4 ms/intent; parity 3,333/3,333 metrics, 2,927 events, 0 differ) | — |
| `node tests/room_net.test.mjs` | **70 / 70** (+14: S1 pin change with grace / overlap, S2 sweep) | — |
| `node tests/remote_driver.test.mjs` | **29 / 29** | — |
| `node tests/fairness.test.mjs` | **3 / 3** | — |
| `node tests/flags.test.mjs` | **16 / 16** | — |
| `RR_PGLITE=… node tests/sql_drafts.test.mjs` | **14 / 14** | (the drafts apply as postgres on PG 17: setup.sh) |
| `RR_PGLITE=… node tests/online_migration.test.mjs` | **12 / 12** (the 4 GAP probes are now S2 / S1 / S5 / S6 checks) | — |
| `node tests/backend_contract.mjs` | **185 / 185** (fake) | `--live --local --only=rooms`: **43 passed**, 0 failed, 1 DIFF-ASSUMED (legacy `rr_register` exists in the baseline), 1 skip |
| `node tests/online_smoke.mjs` | **25 / 25** (1 SKIP: no GET on the fake) | `--live --local`: **27 / 27** (health pin, CORS, create → … → cancel vote) |
| `node tests/online_local.test.mjs` | SKIP without the stack | **22 / 22** |
| `python3 tests/rooms_e2e.py … --hook=…` | **76 / 76** | `--local`: **55 / 55** (the 21 groups v2 / competitions checks are skipped: not rooms) |
| **total** | **452 passed, 0 failed** (10 suites) | **147 passed, 0 failed** |

- **PostgREST / DB matrix:** the 3 live-local HTTP suites (92 checks) pass identically with 12.2.3 + pooler, 13.0.4 + pooler, 14.2 + pooler, and 13.0.4 + direct.
- **`node tools/build-edge.mjs --check`:** ✓ pin `f0f3bace…`; core 885,667 chars.
- **`python3 tests/guard_lint.py`:** only the pre-existing `sql_drafts.test.mjs:7` note.
- **Full contract (all sections, `RR_DRAFTS=1`):** 162 passed, 19 failed, 3 DIFF-ASSUMED. All 19 failures are in the pre-draft sections: the fake's model of older RPCs differs from `production_baseline.sql` (missing `rr_sync_progress2` / `rr_weekly`, `{ok:true}` vs `null` answers). Every groups v2 + competitions + rooms case passes on real PostgreSQL. This is for the backend owners (§5, F1).

### 4.1 Moderation + chat (draft `20261126_admin_mod_chat.sql`) — run of 2026-11-26 on a `git archive` export of `fcd614b`

Setup:
- Private copies: `COPY_DIR=/tmp/admchat PORT_BASE=12000`.
- A private stack: `RR_STAGING_DIR=/tmp/rr-staging-adm RR_STAGING_PORT=55421`, `setup.sh --reset` then `RR_STAGING_FAKETIME=1 start.sh`.
- One suite at a time.

| suite | offline (fake / PGlite) | live-local (real stack) |
|---|---|---|
| the §4 room regression (room_core 22, room_net 70, remote_driver 29, fairness 3, flags 16, sql_drafts 14, online_migration 12, backend_contract 185, online_smoke 25, rooms_e2e 76) | **452 / 452** | contract-rooms 43 (+1 DIFF-ASSUMED, 1 skip), smoke 27, online_local 22, rooms_e2e 55: **147 / 147** |
| `node tests/admin_chat_sql.test.mjs` (PGlite: additive, only `game.board` + `game.room_purge` replaced, rollback exact, 84 filter cases in SQL, every rule) | **22 / 22** | (the draft applies as postgres on PG 17: `setup.sh`) |
| `node tests/chat_rules.test.mjs` | **7 / 7** | — |
| `node tests/admin_unlock.test.mjs` | **19 / 19** | — |
| `node tests/admin_chat_contract.mjs` | **74 / 74** (fake) | `--live --local`: **75 / 75** |
| `python3 tests/chat_e2e.py` | **35 / 35** | `--local`: **35 / 35** |
| `python3 tests/admin_mod_e2e.py` | **38 / 38** | `--local`: **38 / 38** |
| lobby_e2e 46, groups_e2e 54, p0b 21, p1_touch 13, admin_e2e 18, fakebackend_test 20, groups.test 120 | **292 / 292** | — |
| **total** | **939 passed, 0 failed** | **295 passed, 0 failed** |

Findings of this run:
- **libfaketime on the stack:** a moved DB clock reaches each pooled PostgreSQL backend on its own schedule. About 10 calls on the old time were seen. So short windows (the 10 s chat limit) use real time in `--local`; minutes / hours still use the clock.
- **The client's room screen used to scroll to the top on every poll repaint.** It now keeps the reading position (chat, opponents).
- **A focused, half-typed chat message holds a poll repaint for ≤ 8 s.** This is so the phone keyboard stays open.

### 4.2 `room` loads its engine from the site (2026-11-27, branch `work/online` on `f843a18`)

**Why:** the function used to import `verify-result/engine.bundle.json` (974 KB) statically. The only deploy path (MCP
`deploy_edge_function`, every file inline) could not carry it. Now `room` works like `verify-result`:
- it fetches the 29 pinned core files from the site (`RR_ENGINE_BASE_URL`);
- rebuilds `bundleText()`;
- checks the SHA-256 against `_engine_pin.js`;
- and only then imports the engine (`engine_site.js`).

How it behaves:
- **Failures:** missing, tampered, oversized or unreachable → 503 `engine_unavailable` (the client already shows "השרת מתעדכן"). This
  happens before the transaction, so nothing is written.
- **Retries and caching:** at most one site attempt per minute per instance. Concurrent cold calls share one attempt. The engine is
  cached per instance.
- **World packs:** a room in a lazy world would load its pinned pack the same way, outside the transaction. Today `room_core.WORLDS` is
  w1–w4, which are all in the core, so this path only runs in the offline test.

Setup: a private stack (`RR_STAGING_DIR=/tmp/rr-staging-online RR_STAGING_PORT=56421`) with exactly the production migration set
(`20261123_admin.sql`, `production_supplement.sql`, `20261124_rooms.sql`, `20261126_admin_mod_chat.sql`), then `RR_STAGING_FAKETIME=1`.
Copies on ports 13000–13002.

| suite | result |
|---|---|
| `node tests/room_core.test.mjs` | **22 / 22** |
| `node tests/room_net.test.mjs` | **70 / 70** |
| `node tests/online_migration.test.mjs` (PGlite) | **12 / 12** |
| `node tests/admin_chat_sql.test.mjs` (PGlite) | **22 / 22** |
| `node tests/chat_rules.test.mjs` | **7 / 7** |
| `node tests/verify.test.mjs` | **10 / 10** |
| `node tests/sql_drafts.test.mjs` (PGlite) | **14 / 14** |
| `node tests/room_engine_site.test.mjs` (new, offline) | **26 / 26** (28 / 28 with §4.3's download-cap cases): pins = checkout; byte copies; tampered / 404 / unreachable / oversized / pin ≠ site → never executed; 1 attempt a minute; concurrency; w5 + w6 packs; the deploy list = 6 files (88,338 bytes then, 93,264 after §4.3) |
| `node tools/build-edge.mjs --check` | ✓ core `8dfce347…` + 20 packs + room byte copies; `--check-site <local gateway>` ✓ |
| `run_live.sh`: contract-rooms | **43** passed, 0 failed (1 DIFF-ASSUMED, 1 skip, as before) |
| `run_live.sh`: smoke | **27 / 27** |
| `run_live.sh`: online-local | **22 / 22** |
| `run_live.sh`: admin-chat | **75 / 75** |
| `run_live.sh`: engine-site (new, `tests/room_engine_live.mjs`) | **14 / 14**: three extra real isolates. A tampered site → 503, the beacon in the tampered `engine.js` never fires, the room / seats / actions / events are byte-unchanged, and the second call does not touch the site. A 404 site → 503. Auth still comes first (401). The pinned site → 200 `playing` with the pin |
| `rooms_e2e.py --local` | **55 / 55** |
| `chat_e2e.py --local` | **35 / 35** |
| `admin_mod_e2e.py --local` | **38 / 38** |

No flaky re-runs were needed.

**Cold start, before §4.3 (CPU of the first engine-loading POST; `process.cpuUsage` of the Deno process; 2-core box, load average 3.5–10
from other work):**
- The stack's own `room`, restarted 4 times, first POST of `online_smoke`: 2059 / 1692 / 1606 / 2244 ms. In the `run_live` run it was
  1950 ms. The log's `"cold":true` line there is a 401, which loads nothing: the engine loads at the first authenticated call.
- A fresh isolate whose first call is `start` (also includes the first DB connection): median 1569 ms. The old static bundle on the
  same box: median 1543 ms.
- Fetching the 29 files took 27–34 ms, and canonical text plus hash 9–14 ms. Loading from the site therefore added about 40 ms.

I first attributed the remaining 1.5–1.9 s to the engine's own import cost. **That was wrong.** It is the loader's nested data: URLs
(found in review; §4.3).

### 4.3 The loader: blob: URLs first, data: URLs as the fallback (2026-11-27)

**Cause.** A data: URL cannot name another module briefly. So `engine_loader.js` embedded each dependency's whole data: URL inside its
importer, and base64-encoded it again at every level:
- `engine.js`'s URL alone was 2,158,804 chars;
- all module URLs together were ≈ 3.75 M chars, for 874 K of source.

Deno spent the cold start parsing and decoding that.

**Fix** (`supabase/functions/verify-result/engine_loader.js`; `room/_engine_loader.js` is its byte copy, written by `build-edge`):
- Each module gets `URL.createObjectURL(new Blob([src], {type: 'text/javascript'}))`. Modules are built leaves first, and import
  specifiers are rewritten to the dependencies' blob: URLs.
- The executed text is the pinned source, with only the in-bundle specifiers replaced. The pin is unchanged, because the loader is not
  part of the hashed text.
- A world pack reuses the core's path → URL map, so it gets the same module instances and no second `worlds/index.js`.
- **Fallback:** if blob: URLs are missing, or creating or importing one throws, the old data: path is used. Node cannot import blob:
  URLs, so Node always takes it. It is not yet known whether the hosted Edge Runtime can import blob: URLs; this way it works either way.
- A pack on a blob: core never silently mixes in data: copies of the core: that case fails (503), and it is retried a minute later.

**CPU of `loadEngine(core)` alone (fresh process each time, the pinned `engine.bundle.json`):**

| runtime | before (data: URLs) | after |
|---|---|---|
| Deno 2.9.8 | 1579 / 1466 / 1528 / 1542 / 1720 ms | **169 / 168 / 151 / 165 / 149 ms** (blob:) |
| Node 22.23 | 349 / 347 / 349 / 312 / 350 ms | 377 / 348 / 348 / 335 / 396 ms (data: fallback by design; +≈ 15 ms for the failed blob: attempt) |

**On the local stack** (Deno + edge_shim, load average ≈ 13):

| measurement | before | after |
|---|---|---|
| `room`, first engine-loading POST of `online_smoke` after a restart | 1606–2244 ms (4 runs) | **204 / 202 / 211 / 206 ms** |
| the same in the `run_live` run | 1950 ms | **177 ms** |
| a fresh isolate's first `start` (engine + DB connect + 2 games), 6 runs | median 1569 ms | **258–303 ms, median 266 ms** |
| the `room_engine_live` pinned isolate | 1683 ms | **295 ms** |
| `verify-result`, heaviest POST of `verify_staging.mjs` (cold load + replay) | — | 328 ms |

**Tests after the fix:**

| suite | result |
|---|---|
| new `tests/engine_loader.test.mjs` under Node | **10 / 10** (data: path) |
| new `tests/engine_loader.test.mjs` under Deno | **13 / 13**. Covers: pin unchanged; every module's text read back through `fetch(blob:)` = pinned source modulo specifiers; packs w22 + w5 register on the core's E and add exactly their own modules; `createObjectURL` missing / throwing / unimportable → data:, same games; blob: and data: engines play byte-identical games in w1–w4; a pack on a blob: core fails cleanly when blob: stops working, then loads |
| `room_core` | **22 / 22** |
| `room_net` | **70 / 70** |
| `room_engine_site` | **28 / 28** |
| `verify` | **10 / 10** |
| `sql_drafts` | **14 / 14** |
| `build-edge --check` | ✓ |
| staging `run_live.sh` (4 production migrations) | contract-rooms 43 (+1 DIFF-ASSUMED, 1 skip), smoke 27, online-local 22, admin-chat 75, engine-site 14 |
| `rooms_e2e --local` | **55 / 55** |
| `verify_staging.mjs` (the real verify-result with the new loader) | **94 / 94** |

**So:** the cold start is now about a tenth of Supabase's 2 s limit, on the blob: path. If the hosted runtime cannot import blob: URLs,
it falls back to data: URLs and the old 1.5–2.2 s. The health GET then reports `loader: "data"` (once an engine is loaded), and the log
has one `engine loader: blob: failed, using data:` warning per isolate; watch the CPU in §6.6 / §6.9.

**Second review follow-up (same day):**
- **Health:** both health replies (`room`, `verify-result`) now report `loader` (`"blob"` | `"data"` | `null` until loaded).
- **Log:** a blob: failure on the core logs `engine loader: blob: failed, using data: …`, once per process.
- **Packs:** `loadWorldPack` now throws when E was not loaded by `loadEngine`, when the given core differs from E's, when a pack file is a
  core module, and when a module already loaded by another pack has a different source. A shared pack module is reused only when its
  source is identical.
- **`verify-result`:** shares in-flight core and pack loads, like `engine_site`, and caps its site download the same way.
- **Tests:** `engine_loader` Node 14 / 14 + 1 skipped (the blob-vs-data game comparison only means something under Deno), Deno 18 / 18;
  `room_engine_site` Node 29 / 29 and Deno 29 / 29 (`status().loader`); `room_core` 22, `room_net` 70, `verify` 10, `sql_drafts` 14;
  `build-edge --check` ✓.
- **Local staging** (4 production migrations): `run_live` all ok (43 / 27 / 22 / 75 / 14; `room_engine_live` now also asserts health
  `loader:"blob"`); first engine-loading POST 167 ms CPU; `rooms_e2e --local` 55 / 55; health showed `"loader":"blob"` for both functions.
- **`verify_staging.mjs`:** the first run was 93 / 94. The failing case was "forged claim + real log → claim_mismatch", which got
  `replay` instead. Its row has `daily_key D2026-12-15` but was finished on 2026-12-23: `rr_begin` was answered by a pooled backend
  still on the old libfaketime clock (§4.1 finding). So the server replayed it with rules 4, while the client had played rules 7. That
  is a stack-clock artifact, and it does not depend on the loader. Re-run once: **94 / 94**.

**Also in this change:**
- `engine_site.js` caps the download: Content-Length is checked first, then the stream is cut at 3 × `MAX_CORE` bytes in all.
- `build-edge --check` now also compares the three copies of the size caps (`build-edge`, `verify_core.js`, `room/engine_site.js`).

## 5. Gaps (status)

| # | gap | status |
|---|---|---|
| B1 | Edge Function never ran in a real runtime | **done locally** (§3.1). The bug found is fixed. Hosted-only items: §3.3 |
| B2 | `verify_jwt` must be false | **open (deploy flag):** MCP `deploy_edge_function` with `verify_jwt: false` (§6.5); the curl smoke of §6.6 tells the function's 401 from the gateway's |
| B3 | pin coupling: one release commit | **open (process):** release from one tagged commit where `build-edge --check` passes. S1 now cleans up rooms the deploy interrupts |
| S1 | stuck rooms after a pin change | **fixed** (`room_core.pinGate`, `rooms.pin_mismatch_at`). 409 `version_changed {closes_in}` for 2 minutes. A server with the room's own pin clears it: deploy overlap, or a rollback inside the window. Then the next start/act/tick cancels the room (`version_changed`, unranked). Hebrew: "המשחק התעדכן לגרסה חדשה… החדר ייסגר תוך כמה דקות בלי דירוג. אפשר לצאת עכשיו, להצביע על ביטול, או לפתוח חדר חדש." Games in progress at deploy time are therefore lost: deploy at quiet hours |
| S2 | lobby expiry / abandon only in a client tick | **fixed** in SQL. `game.room_sweep()` (≤ 50 rows, `SKIP LOCKED`) runs at the start of `rr_room_create` / `rr_room_join` / `rr_my_rooms`. The cap counts lobbies + playing rooms active in the last 2 h. An idle *playing* room is still ranked as `abandoned` by the next Edge tick (that needs the engine) |
| S3 | canary invite links lose `?ff=rooms` | **fixed** (`rooms.js` `roomLink`: adds `&ff=rooms` while `DEFAULTS.rooms` is false; nothing after the flip) |
| S4 | Hebrew for `rate_limited` / `version_changed` | **fixed on the room screens** (`rooms.js` `roomMsg`: create 10/day, join 20 codes/hour, acts, reactions; version_changed with what to do, shown once). `net.js` `ERR.rate_limited` ("יותר מדי עדכונים היום") is still generic for other screens. Owner of `net.js`: e.g. "יותר מדי ניסיונות — נסה שוב בעוד כמה דקות" |
| S5 | write amplification | **fixed:** `saveRoom` writes only changed seats (state/view only when replaced); `rr_room_state` takes no lock and writes nothing while `last_seen` < 15 s (heartbeat 15 s keeps "connected"). Proved by row versions on the stack |
| S6 | no retention | **fixed (callable):** `game.room_purge(p_days default 30)`. Owner-run; not granted to the API roles; never touches lobby/playing rooms. When to run it is the owner's decision |
| S7 | region / latency | **partly:** `x-region` is allowed by CORS now. Measure on the first hosted calls (`online_smoke` prints latencies); `net.js` does not send it |
| S8 | per-isolate throttle | acceptable (unchanged) |
| N1 | client never sends `engine` | open |
| N2 | 3D screen: no round timer / opponents | open (`game.js`, not this lane) |
| N3 | polling stops in a hidden tab | open (harmless) |
| N4 | explicit revoke on room tables | **done** |
| N5–N7 | Realtime, run_all, `rooms` gating v2 UI | open, as before |

**New findings (for other lanes):**
- **F1.** `production_baseline.sql` has no `rr_sync_progress2`, `rr_weekly` or `rr_admin_*`, but the lobby calls them (404 on the local stack), and its older RPCs answer differently from the fake. Either the snapshot is incomplete or production differs: re-snapshot before the next migration review.
- **F2.** The baseline's `game.auth` raises `unauthorized` with errcode 28000, which PostgREST serves as HTTP **403**, not 400. Clients must keep reading `.message` (they do).
- **F3.** The local stack starts `verify-result` too. On the baseline, the contract's honest-game case is rejected (`replay_mismatch … inspect:2`). This is most likely a test artifact: the baseline `rr_create_challenge2` returns no `starts_at`, so the contract builds the game in another rules era. It is for the verify owner to confirm.

## 6. Production runbook (NOT executed — every step needs the owner's approval)

Nothing in this section has been run against production. Every command below was rehearsed on the local stack (`tools/staging`) with
exactly the production migration set, except the MCP deploy itself and the production smoke.

**Order:** pre-check → migration rooms → post-check → pre-check + migration moderation/chat → post-check → site + verify-result from
`C` → `--check-site` → deploy `room` (MCP) → curl smoke → canary → flag flip (a separate site commit). Pick a quiet hour.

### 6.0 Preconditions (local, no approval needed)

- Release commit `C` is tagged, with a clean tree. The site, `verify-result` and `room` all come from `C`: they share one engine pin (B3).
- `node tools/build-edge.mjs --check` passes on `C`. It checks the core, every world pack, and that `room/_engine_pin.js` +
  `room/_engine_loader.js` are byte copies of verify-result's. If not: run `node tools/build-edge.mjs` and commit what it writes.
- The §4 offline suites pass on `C`, plus `tests/room_engine_site.test.mjs` and `tests/engine_loader.test.mjs` under **both** runtimes:
  `node tests/<t>.test.mjs` and `/opt/staging-bin/deno run -A tests/<t>.test.mjs` (Node checks the data: fallback; Deno checks the blob: path
  and the forced fallback).
- Local staging run from `C` (a `git archive` export, or the checkout):
```
RR_STAGING_MIGRATIONS="20261123_admin.sql supabase/schema/production_supplement.sql 20261124_rooms.sql 20261126_admin_mod_chat.sql" \
  bash tools/staging/setup.sh --reset && RR_STAGING_FAKETIME=1 bash tools/staging/start.sh && bash tools/staging/run_live.sh
```
  Then run `rooms_e2e.py`, `chat_e2e.py` and `admin_mod_e2e.py` with `--local`. In `log/edge-room.log`, the first POST that loads the
  engine must stay under 2 s CPU (§4.2).

### 6.1 Pre-check (SQL editor, read-only). Abort if any answer differs.

```sql
select to_regclass('game.rooms') is null as rooms_fresh, to_regclass('game.bans') is null as mod_fresh;             -- true, true
select extnamespace::regnamespace from pg_extension where extname = 'pgcrypto';                                      -- extensions
select to_regprocedure('game.auth(uuid,text)') is not null as auth, to_regclass('game.group_members') is not null as gm,
       to_regclass('game.energy_gifts') is not null as gifts, to_regclass('game.admins') is not null as admins;     -- all true
select count(*) from game.admins;                                                                                     -- 1 (the owner)
select count(*) from pg_proc where proname like 'rr_room_%' or proname = 'rr_my_rooms';                              -- 0
select count(*) from pg_proc where proname like 'rr_admin_%';                                                         -- 4 (the live admin RPCs)
select md5(pg_get_functiondef('game.board(uuid,text,uuid,text)'::regprocedure));                                      -- 196121a405cc7edf900e7ffd1ad72ca7
```
The md5 is the live `game.board` read on 2026-11-26. It was byte-compared with the migration's body, which is identical plus the ban
filter. A different md5 means production changed since then. In that case stop: the migration and its ROLLBACK would overwrite it.

### 6.2 Migration 1: `supabase/migrations/20261124_rooms.sql`

- Paste the file into the SQL editor (or MCP `apply_migration` with the file's content as is). It is one transaction (`begin … commit`).
- Post-check:
```sql
notify pgrst, 'reload schema';
select count(*), bool_and(has_function_privilege('anon', oid, 'execute')) from pg_proc
 where proname in ('rr_my_rooms','rr_room_cancel','rr_room_create','rr_room_heartbeat','rr_room_join','rr_room_kick','rr_room_leave',
                   'rr_room_react','rr_room_ready','rr_room_state');                                                  -- 10, true
select count(*), bool_or(has_function_privilege('anon', oid, 'execute')) from pg_proc where proname in ('room_sweep','room_purge');  -- 2, false
select relname, relrowsecurity from pg_class where relnamespace = 'game'::regnamespace and relkind = 'r' and relname like 'room%';  -- 5 rows, all true
```
- **Rollback:** the commented ROLLBACK block at the bottom of the file (drops every room table and function; export first if rooms
  exist). The catalog then equals the baseline (proved by `online_migration.test.mjs`). If migration 2 is applied, roll it back first (6.3).

### 6.3 Migration 2: `supabase/migrations/20261126_admin_mod_chat.sql` (right after 6.2, in the same window, before the site of 6.4)

- Re-run the md5 line of 6.1 first: it must still be `196121a405cc7edf900e7ffd1ad72ca7`.
- Paste the file (one transaction).
- Post-check:
```sql
notify pgrst, 'reload schema';
select count(*), bool_and(has_function_privilege('anon', oid, 'execute')) from pg_proc
 where proname like 'rr_admin_%' or proname like 'rr_room_chat_%' or proname = 'rr_ban_status';                     -- 20, true
select count(*) from pg_trigger where tgname in ('room_seats_ban_guard','group_members_ban_guard','admins_mod_log','energy_gifts_mod_log',
  'mod_log_no_change','mod_log_no_truncate');                                                                          -- 6
select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and has_function_privilege('anon', p.oid, 'execute')
  and p.proname in ('is_banned','need_admin','mod','chat_check','chat_refuse','chat_member','admin_seat_out','admin_group_out');  -- 0
select md5(pg_get_functiondef('game.board(uuid,text,uuid,text)'::regprocedure)) <> '196121a405cc7edf900e7ffd1ad72ca7' as board_replaced;  -- true
```
  These numbers are from the local stack with exactly this migration set (2026-11-27): 20 / 6 / 0.
- **Rollback:** the ROLLBACK block at the bottom of the file. It drops bans, the mod log and all chat, and restores `game.board` and
  `game.room_purge` byte for byte. Faster options: R5a / R5b in the table below.

### 6.4 Site + verify-result from `C` (flag `rooms` still OFF)

- Deploy the site from `C` (`docs/VERIFY_INTEGRATION.md` §4).
- **Before deploying:** record the live `verify-result` version, with MCP `get_edge_function` (`project_id: "xvqaxphyfqdzkddmoosu"`,
  `function_slug: "verify-result"`): its `version` number and the commit it came from. Save its current files too, if the tool returns
  them. This is what the rollback redeploys.
- **Redeploy `verify-result` from `C` in the same window**, even if the pin did not change. Two of its files changed: `engine_loader.js`
  (§4.3, blob: URLs with a data: fallback), and `index.ts` (`loader` in the health reply, shared in-flight loads, a download cap on the
  site fetch). Use MCP `deploy_edge_function` with `project_id: "xvqaxphyfqdzkddmoosu"`, `name: "verify-result"`,
  `entrypoint_path: "index.ts"`, **`verify_jwt: false`**, and these files from `C`:

| name | bytes (this commit) |
|---|---|
| `index.ts` | 14,994 |
| `verify_core.js` | 12,707 |
| `engine_pin.js` | 11,148 |
| `engine_loader.js` | 6,851 |
| **total** | **45,700** |

  `engine.bundle.json`, `engine/` and `packs/` are not imported, so they are not deployed.
- **From a checkout of `C`** (the check reads `C`'s `engine_pin.js`), confirm that the live site serves the pinned engine. This is
  read-only (GETs of public files):
  `node tools/build-edge.mjs --check-site https://orikenenb-lgtm.github.io/rat-race-game/js/` → `✓ core … ✓ all N world packs served`.
  GitHub Pages may need a few minutes. Until this passes, `room` answers 503 `engine_unavailable`, which is harmless while the flag is OFF.
- **Post-check:**
  - **The deploy took:** MCP `list_edge_functions` / `get_edge_function` shows the `verify-result` version one higher than recorded.
    Don't use `engine` for this: the pin may be the same as before.
  - **The pin:** `curl -s https://xvqaxphyfqdzkddmoosu.supabase.co/functions/v1/verify-result -H "apikey: <publishable>"`. Its `"engine"`
    must equal `C`'s `ENGINE_SHA256` (`node -e "import('./supabase/functions/verify-result/engine_pin.js').then(m=>console.log(m.ENGINE_SHA256))"`),
    and it must have a `"loader"` field. A reply without `"loader"` is the old code.
  - **The loader kind:** after the next real verification (any ranked game finishing), a GET answered by a warm isolate shows
    `"engineLoaded":true,"loader":"blob"`. If it shows `"data"`, record it in this document and watch CPU / WORKER_LIMIT (§6.9).
- **Rollback:** redeploy the previous site commit, and the previous `verify-result`: the 4 files of the commit recorded above, with the
  same MCP parameters. Its version goes up again. The migrations can
  stay; they are additive. **Note:** once `room` is deployed (6.5), rolling the site back to an older engine makes `room` answer 503
  `engine_unavailable` for every new isolate, because the site no longer serves `C`'s pin. Warm isolates keep `C`'s engine until they
  recycle. So roll `room` back together with the site (R3b), or stop it (R3).

### 6.5 Deploy the `room` function (MCP `deploy_edge_function`; replaces the old `supabase functions deploy` CLI step)

Parameters: `project_id: "xvqaxphyfqdzkddmoosu"`, `name: "room"`, `entrypoint_path: "index.ts"`, **`verify_jwt: false`** (the MCP default is `true`; players have no
Supabase session, the function authenticates them itself with `game.auth`). No env to set: `SUPABASE_DB_URL` is injected, and
`RR_ENGINE_BASE_URL` defaults to the GitHub Pages `js/`. Files: the content of each file of `supabase/functions/room/` **from `C`**,
inline, under exactly these names:

| name | bytes (at `C` = this commit) | what |
|---|---|---|
| `index.ts` | 9,986 | HTTP, auth, transaction |
| `room_core.js` | 49,543 | room logic |
| `room_store.js` | 9,048 | Postgres read/write |
| `engine_site.js` | 7,441 | fetch from the site → pin check → load; 503 + retry once a minute |
| `_engine_pin.js` | 11,148 | byte copy of `verify-result/engine_pin.js` (generated, `--check`ed) |
| `_engine_loader.js` | 6,851 | byte copy of `verify-result/engine_loader.js` (blob: URLs, data: fallback) |
| **total** | **94,017** (≈ 92 KB) | no `../` paths, no JSON bundle |

The list is checked by `tests/room_engine_site.test.mjs`: the transitive imports of `index.ts` are exactly these 6 files, and the total
is under 150 KB. `chat_rules.js` is **not** deployed: it is not imported, because chat is SQL-only. The 974 KB `engine.bundle.json` is
no longer imported. The function fetches the engine from the site at the first authenticated call of each instance, and executes it only
if its SHA-256 equals the pin.

**Post-check:** MCP `list_edge_functions` shows `room` (version 1, `verify_jwt` false). On a later redeploy, its version goes up by one.
**Rollback:** see R3 / R3b in the table below. This is the first deploy of `room`, so there is no previous version to go back to.

### 6.6 Smoke (curl; read-only except the last line)

```
U=https://xvqaxphyfqdzkddmoosu.supabase.co/functions/v1/room; K=<publishable key>
curl -s $U -H "apikey: $K"
#  → {"ok":true,"engine":"<pin of C>","engineLoaded":false,"engineSource":null,"loader":null,"core":1}   (GET loads nothing; engine = C's ENGINE_SHA256)
curl -s -X POST $U -H "apikey: $K" -H 'content-type: application/json' -w ' %{http_code}\n' \
  -d '{"op":"tick","id":"00000000-0000-4000-8000-000000000000","secret":"not-a-real-secret","room":"00000000-0000-4000-8000-000000000000"}'
#  → {"ok":false,"error":"unauthorized"} 401   (the function's own answer. A gateway {"code":401,"message":"Missing authorization header"}
#     means verify_jwt is still on: redeploy with verify_jwt:false)
curl -s -X OPTIONS $U -H 'Origin: https://orikenenb-lgtm.github.io' -H 'Access-Control-Request-Method: POST' -o /dev/null -w '%{http_code}\n'   # → 204
# writes 2 טסט-חדר-* players + 1 cancelled room (owner approval):
RR_SMOKE_URL=https://xvqaxphyfqdzkddmoosu.supabase.co RR_SMOKE_ANON=$K RR_SMOKE_CONFIRM=production node tests/online_smoke.mjs --live
#  → start = 200 proves the engine loaded from the site and matched the pin (a 503 engine_unavailable = the site is not at C: 6.4)
```
**After the first authenticated POST** (the smoke's `start`), run `curl -s $U -H "apikey: $K"` a few times. An instance that served it
answers `"engineLoaded":true,"engineSource":"site","loader":"blob"`. A GET can land on a fresh instance (`engineLoaded:false`): repeat
it, or read the function log.
- `"loader":"data"`, or a log line `engine loader: blob: failed, using data:`, means the hosted runtime cannot import blob: URLs. Record
  that here, and watch the cold CPU: 1.5–2.2 s locally, next to the 2 s limit.
- In either case, the log line of the first authenticated POST must have no CPU-limit / WORKER_LIMIT error. Locally it is ≈ 0.2 s on the
  blob: path (§4.3).

### 6.7 Canary

The owner and friends play through `<site>/?ff=rooms`. While the flag is OFF, invite links add `&ff=rooms` by themselves.

### 6.8 Flag flip (a separate site commit, owner approval)

`js/flags.js` `DEFAULTS.rooms: false → true`. Commit it alone, and deploy the site. It is UI only: the engine files and the pin do not
change, so `room` and `verify-result` are untouched. The flag also gates the groups v2 / competitions UI, but that stays hidden because
`my_role` only comes from the groups v2 draft, which is not applied.
**Rollback:** revert that commit (R1).

### 6.9 Watch (first days), and later releases

- Function logs: one JSON line per request. Alert on 500 `server_error`, 503 `engine_unavailable` (the site and the pin are out of step,
  or the site is down; it is retried once a minute per instance), or any CPU-limit error.
- SQL:
```sql
select status, end_reason, count(*) from game.rooms group by 1, 2;
select count(*) from game.rooms where status = 'playing' and last_activity < now() - interval '2 hours';
```
- **Every later engine-changing release:** run `node tools/build-edge.mjs`, which rewrites both pins and the room copies. Then deploy the
  site, then `verify-result`, then `room`, all from one commit. Between the site and the `room` redeploy, `room` answers 503 for new
  instances, and warm instances keep the old engine until they recycle. S1 closes the rooms the pin change interrupts (409 for 2
  minutes, then cancelled). **Retention:** `select game.room_purge(30);`, on the owner's schedule.

### Rollback (least to most drastic)

| level | action | effect |
|---|---|---|
| R1 UI | revert the flag commit (`rooms: false`) → deploy the site | entry points disappear (`?ff=rooms` still shows them) |
| R2 stop new rooms (instant) | `revoke execute on function public.rr_room_create(uuid,text,jsonb,uuid), public.rr_room_join(uuid,text,text) from anon, authenticated;` | running rooms finish; undo with `grant` |
| R3 stop play | MCP-deploy `room` again with one file `index.ts` = `Deno.serve((r) => new Response(r.method === 'OPTIONS' ? null : '{"ok":false,"error":"engine_unavailable"}', { status: r.method === 'OPTIONS' ? 204 : 503, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-region', 'Content-Type': 'application/json' } }));` (`project_id: "xvqaxphyfqdzkddmoosu"`, `verify_jwt: false`), or delete the function in the dashboard | rooms freeze (the client shows "השרת מתעדכן"); RPCs still answer (leave / cancel work) |
| R3b roll the function back | MCP-redeploy the 6 files from the previous release commit (`project_id: "xvqaxphyfqdzkddmoosu"`, `verify_jwt: false`), together with that commit's site + verify-result | rooms started on the new pin get 409 for 2 min, then close (S1). Roll back inside 2 minutes to keep them |
| R4 remove rooms | export if needed, then R5 first (if 6.3 ran), then the ROLLBACK block of `20261124_rooms.sql` | all room data dropped; catalog = baseline |
| R5a stop chat only (instant) | `revoke execute on function public.rr_room_chat_send(uuid,text,uuid,text) from anon, authenticated;` | sending is refused; reading / reports / admin tools keep working; undo with `grant` |
| R5b lift every ban (instant) | `delete from game.bans;` (do it only on purpose) | everybody is back on boards / rooms / chat |
| R5 remove moderation + chat | export if needed, then the ROLLBACK block of `20261126_admin_mod_chat.sql`, **before** R4 | bans, mod log and chat dropped; `game.board` + `game.room_purge` restored byte for byte; triggers gone |

## 7. Needs the owner's explicit approval

1. Applying `20261124_rooms.sql` to production (step 3).
2. Deploying `room` (MCP, `verify_jwt: false`, the 6 files of §6.5), in lockstep with the site and verify-result (§6.4–6.5).
3. Running `online_smoke.mjs --live` against production (step 6).
4. Flipping `rooms` to default ON (step 7).
5. The retention policy: when to run `game.room_purge(N)` (step 9).
6. Optional: a hosted staging project (step 1).
7. Applying `20261126_admin_mod_chat.sql` to production (step 3b). It adds triggers on 4 live tables (`room_seats`, `group_members`, `admins`, `energy_gifts`) and **replaces the live `game.board`** with the same body + a "no active ban" filter (same JSON for everyone not banned, proved against the original body).
8. The chat content policy: the word list (`game.chat_lists`), blocking social-app names, phone numbers = 0… with 9+ digits, 972… with 11+, or + and 8+ digits (plain amounts like `1500000` or `3000000000` pass), 120 chars, 5 / 10 s + 60 / h.
9. Data retention: chat and reported messages are deleted after 7 days (also before the owner looked at a report); refused messages keep no text; the mod log is kept forever (append-only).
10. Known gap to decide before the competitions release: `game.board2` (competitions draft) does not filter banned players yet — add the same `not exists (active ban)` filter there when competitions ship.

Groups v2, competitions and worlds drafts are **not** part of this release. On the local stack they apply and their contract cases pass, but they have their own approvals (`ONLINE.md` §12, `20261125_worlds.sql`).
