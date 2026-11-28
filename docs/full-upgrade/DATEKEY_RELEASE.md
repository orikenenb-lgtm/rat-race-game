# T16 — the ranked rule-set day comes from the server (`date_key`) — release note

Status 2026-11-28: **client done (A3, site only); server part is a DRAFT, NOT APPLIED.** Production is untouched.

## What and why
A ranked game (daily / weekly / group challenge) takes its rule set from ONE day (`js/systems/rules.js` `rulesForDay` = `verify_core.js`
`rulesFor`). The verifier dates a result by the server row: `daily_key`, `weekly_key` (its Monday) or the challenge's `created_at`
(Israel time) — `supabase/functions/verify-result/index.ts` `ROW`. Before A3 the client fell back to the DEVICE date when it had no
server key, so a wrong phone clock near a `RULES*_FROM` cut-over could play a game under rules the verifier then rejects (audit R2-19).

## Client (A3, `js/lobby.js` `rankedDateKey`) — ships with the site (release R-A)
Order of sources, all from the server: `rr_begin.date_key` → a fresh `rr_daily` / `rr_weekly` key read before AND after `rr_begin`
(if they differ: "היום/השבוע התחלף", no start) → for a challenge its `created_at` from `rr_group`, or `starts_at` only on a v1 row
(no `status` / `rules` keys; there `starts_at` and `created_at` are the same insert's `now()` — `production_baseline.sql`
`game.challenges`). No server day → a NEW ranked game does not start (toast); resuming a started game never needs one (its save /
checkpoint carries `dateKey` / `st.rules`). A challenge missing from `rr_group` (only the 20 newest are listed) → "האתגר הזה ישן מדי…".
Works against today's live API (live `rr_daily` key `D2026-11-28`, `rr_weekly` key `2026-W48`, v1 `starts_at`).

## Server draft: `supabase/migrations/20261128_datekey.sql`
1. `rr_begin` also returns `date_key` (daily → the row's `daily_key`, weekly → its `weekly_key`, challenge → `created_at`'s Israel day).
2. `rr_group` challenge rows also carry `created_at`.
Both are the live bodies + one JSON key; same signatures, grants unchanged; old clients ignore the keys. Rollback = re-create the two
functions from `supabase/schema/production_baseline.sql`.

**Order with other drafts:** `20261124_competitions.sql` (rr_begin, rr_group) and `20261124_groups_v2.sql` (rr_group) replace the same
functions. Whichever is applied later must include these keys (or re-apply this file after it).
**Wiring for lane C (competitions):** a competition row (it has `status` / `rules`) starts in the client only with `created_at` (its
`starts_at` may be a scheduled future time, not the verifier's day) — the competitions draft's `rr_group` must add `'created_at',
c.created_at` and its `rr_begin` / `rr_begin_attempt` `date_key`. `tests/rooms_e2e.py` models that in the fake (`rr_group` override).

## Tests
- `tests/datekey_draft.test.mjs` (PGlite, offline): applies on the baseline; date_key = the verifier's day for all three modes (an old
  challenge created 22:30 UTC → the next Israel day, rules 3); nothing else in the answers changes; anon still has EXECUTE.
- `tests/datekey_staging.py` on the local staging stack (`tools/staging`, `RR_STAGING_MIGRATIONS="20261123_admin.sql
  supabase/schema/production_supplement.sql 20261128_datekey.sql"`) with the real lobby: rr_begin sends date_key, rr_group sends
  created_at, and the lobby's ranked cfg carries exactly that day for daily / weekly / challenge (9/9 on 2026-11-28).
- `tests/a3_lobby_e2e.py` (fake backend, live shape): no key → no start; day flip → no start; v1 starts_at; v2 row without
  created_at → no start; rr_begin date_key wins; challenge not listed → "ישן מדי".

## Which release step applies it
**R-A.1** (PLAN §4: "T16 + T05 confirmed live, must be live before R-B"): after the A site is live, apply this migration (owner approval,
SQL editor, one transaction), then confirm with one read-only call that `rr_begin` answers `date_key`. It must be live **before R-B**
(the rules-8 cut-over), because from `RULES8_FROM` on a wrong day changes the rule set. It needs no `verify-result` redeploy and no re-pin.
