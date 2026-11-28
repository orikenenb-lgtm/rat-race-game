-- NOT APPLIED — DRAFT, needs owner approval (production schema: two function bodies; no table, no data, no verify-result change).
-- T16 (audit 2026-11-28, R2-19; A3 review items 3+4): a ranked game's rule set must follow the SERVER's day, never the device date.
--   1. public.rr_begin also returns date_key: daily → the result row's daily_key ('D2026-11-28'), weekly → its weekly_key ('2026-W48'),
--      challenge → the Israel date of the challenge's created_at — the same three values verify-result's ROW (index.ts) dates a game by.
--   2. public.rr_group's challenge rows also carry created_at (the live function sends starts_at only, and only for the 20 newest).
-- Both bodies are the LIVE ones (supabase/schema/production_baseline.sql, unchanged in production_supplement.sql) plus one key each;
-- same signatures, so grants stay. Additive JSON keys: old clients ignore them; the client (js/lobby.js rankedDateKey) already prefers
-- date_key, then created_at, and refuses a NEW ranked game without a server day.
-- Order note: the drafts 20261124_competitions.sql (rr_begin, rr_group) and 20261124_groups_v2.sql (rr_group) replace the same functions.
-- If one of them is applied later, it must carry these two keys too (or this file is re-applied after it).
-- Tested: tests/datekey_draft.test.mjs (PGlite, offline) and on the local staging stack (tools/staging, RR_STAGING_MIGRATIONS=… this file)
-- with the real lobby (tests/datekey_staging.py). Apply step: docs/full-upgrade/DATEKEY_RELEASE.md (release R-A.1, before R-B).
-- ROLLBACK: at the bottom.

begin;

CREATE OR REPLACE FUNCTION public.rr_begin(p_id uuid, p_secret text, p_mode text, p_challenge uuid)
 RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare v_c game.challenges; v_r game.results; j json; v_today date;
begin
  perform game.auth(p_id, p_secret);
  if p_mode = 'challenge' then
    select * into v_c from game.challenges where id = p_challenge;
    if not found then raise exception 'challenge_not_found'; end if;
    if not exists(select 1 from game.group_members where group_id = v_c.group_id and player_id = p_id) then raise exception 'not_member'; end if;
    if now() not between v_c.starts_at and v_c.ends_at then raise exception 'challenge_closed'; end if;
    select * into v_r from game.results where challenge_id = v_c.id and player_id = p_id;
    if not found then
      insert into game.results(player_id, challenge_id, profession, world) values (p_id, v_c.id, v_c.profession, v_c.world) returning * into v_r;
    end if;
    return json_build_object('result_id', v_r.id, 'status', v_r.status, 'seed', v_c.seed, 'world', v_c.world,
      'char', v_c.profession, 'char_index', null, 'max_months', null, 'title', v_c.title, 'group_id', v_c.group_id,
      'checkpoint_turn', v_r.checkpoint_turn, 'checkpoint', v_r.checkpoint,
      -- T16: the rule-set day, exactly as verify-result's ROW computes challenge_day
      'date_key', to_char(v_c.created_at at time zone 'Asia/Jerusalem', 'YYYY-MM-DD'));
  elsif p_mode = 'weekly' then
    j := game.week();
    select * into v_r from game.results where weekly_key = j->>'key' and player_id = p_id;
    if not found then
      insert into game.results(player_id, weekly_key, profession, world) values (p_id, j->>'key', 'idx:' || (j->>'char_index'), j->>'world') returning * into v_r;
    end if;
  elsif p_mode = 'daily' then
    j := game.day(); v_today := (j->>'date')::date;
    select * into v_r from game.results where daily_key = j->>'key' and player_id = p_id;
    if not found then
      insert into game.results(player_id, daily_key, profession, world) values (p_id, j->>'key', 'idx:' || (j->>'char_index'), j->>'world') returning * into v_r;
      update game.players set
        daily_streak = case when last_daily = v_today - 1 then daily_streak + 1 when last_daily = v_today then daily_streak else 1 end,
        last_daily = v_today
      where id = p_id;
      update game.players set best_streak = greatest(best_streak, daily_streak) where id = p_id;
    end if;
  else
    raise exception 'bad_mode';
  end if;
  -- the world/char of an existing attempt is what was recorded when it started
  return json_build_object('result_id', v_r.id, 'status', v_r.status, 'seed', (j->>'seed')::bigint, 'world', v_r.world,
    'char', null, 'char_index', case when v_r.profession like 'idx:%' then substr(v_r.profession, 5)::int else (j->>'char_index')::int end,
    'max_months', (j->>'max_months')::int, 'title', null, 'group_id', null,
    'streak', (select daily_streak from game.players where id = p_id),
    'checkpoint_turn', v_r.checkpoint_turn, 'checkpoint', v_r.checkpoint,
    -- T16: the key of THIS result row (daily_key / weekly_key) — the one verify-result dates the game by, also for a resumed row
    'date_key', coalesce(v_r.daily_key::text, v_r.weekly_key::text));
end $function$;

CREATE OR REPLACE FUNCTION public.rr_group(p_id uuid, p_secret text, p_group uuid)
 RETURNS json LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
begin
  perform game.auth(p_id, p_secret);
  if not exists(select 1 from game.group_members where group_id = p_group and player_id = p_id) then raise exception 'not_member'; end if;
  return (select json_build_object('id', g.id, 'code', g.code, 'name', g.name, 'is_owner', g.owner_id = p_id,
    'members', (select coalesce(json_agg(json_build_object('nickname', p.nickname, 'owner', p.id = g.owner_id, 'me', p.id = p_id,
                   'stars', p.total_stars, 'pawn', p.pawn) order by m.joined_at), '[]'::json)
                from game.group_members m join game.players p on p.id = m.player_id where m.group_id = g.id),
    'challenges', (select coalesce(json_agg(json_build_object('id', c.id, 'title', c.title, 'profession', c.profession, 'world', c.world,
                     'starts_at', c.starts_at, 'created_at', c.created_at, 'ends_at', c.ends_at, 'active', now() between c.starts_at and c.ends_at,
                     'my_status', (select r.status from game.results r where r.challenge_id = c.id and r.player_id = p_id),
                     'board', game.board(c.id, null, p_id)) order by c.created_at desc), '[]'::json)
                   from (select * from game.challenges where group_id = g.id order by created_at desc limit 20) c))
    from game.groups g where g.id = p_group);
end $function$;

commit;

-- ROLLBACK (run only if the migration was applied and must be undone; the client then falls back to rr_daily / rr_weekly keys and starts_at):
-- begin;
--   -- restore public.rr_begin and public.rr_group from supabase/schema/production_baseline.sql (the two CREATE OR REPLACE blocks, verbatim)
-- commit;
