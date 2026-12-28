-- Quantum Desk · 3/3 · Owner Center. Toda función exige rol OWNER en el servidor y segundo factor si está activado.
create table public.admin_audit_logs (id bigint generated always as identity primary key, actor uuid references auth.users on delete set null, action text not null, target uuid, detail jsonb not null default '{}', created_at timestamptz not null default now());
create index audit_time_idx on public.admin_audit_logs (created_at desc);
create index audit_actor_idx on public.admin_audit_logs (actor);
create table public.account_status_history (id bigint generated always as identity primary key, user_id uuid not null references auth.users on delete cascade, status public.account_status not null, reason text not null, changed_by uuid references auth.users on delete set null, created_at timestamptz not null default now());
create index status_user_idx on public.account_status_history (user_id);
create index status_actor_idx on public.account_status_history (changed_by);
alter table public.admin_audit_logs enable row level security;
alter table public.account_status_history enable row level security;

create function public.require_owner() returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_role(array['owner']::public.app_role[]) then raise exception 'forbidden' using errcode = '42501'; end if;
  if exists (select 1 from auth.mfa_factors where user_id = auth.uid() and status::text = 'verified') and coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' then raise exception 'mfa_required' using errcode = '42501'; end if;
  return auth.uid();
end $$;
create function public.owner_log(p_action text, p_target uuid, p_detail jsonb) returns void language sql security definer set search_path = '' as $$
  insert into public.admin_audit_logs (actor, action, target, detail) values (auth.uid(), p_action, p_target, coalesce(p_detail, '{}')) $$;
-- Registro automático de cambios de contenido y configuración.
create function public.audit_content() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.owner_log(lower(tg_op) || ':' || tg_table_name, null, jsonb_build_object('row', case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end));
  return null;
end $$;
do $$
declare t text;
begin
  foreach t in array array['courses', 'modules', 'lessons', 'exercises', 'app_settings'] loop execute format('create trigger audit after insert or update or delete on public.%I for each row execute function public.audit_content()', t); end loop;
end $$;

create function public.owner_enter() returns void language plpgsql security definer set search_path = '' as $$ begin perform public.require_owner(); perform public.owner_log('access', null, null); end $$;
create function public.owner_metrics() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare d timestamptz := date_trunc('day', now());
begin
  perform public.require_owner();
  return (select jsonb_build_object(
    'users', (select count(*) from public.profiles), 'now', (select count(*) from public.user_presence where last_seen > now() - interval '2 minutes'),
    'today', (select count(*) from public.user_presence where last_seen >= d),
    'd7', (select count(distinct user_id) from (select user_id from public.exercise_attempts where created_at > now() - interval '7 days' union all select user_id from public.user_presence where last_seen > now() - interval '7 days') x),
    'd30', (select count(distinct user_id) from (select user_id from public.exercise_attempts where created_at > now() - interval '30 days' union all select user_id from public.user_presence where last_seen > now() - interval '30 days') x),
    'new_today', (select count(*) from public.profiles where created_at >= d), 'new_week', (select count(*) from public.profiles where created_at >= date_trunc('week', now())), 'new_month', (select count(*) from public.profiles where created_at >= date_trunc('month', now())),
    'first_lesson', (select count(*) from public.user_stats where lessons > 0), 'lessons', (select coalesce(sum(lessons), 0) from public.user_stats), 'seconds', (select coalesce(sum(seconds), 0) from public.user_stats),
    'returned', (select count(*) from public.profiles p where exists (select 1 from public.streaks s where s.user_id = p.user_id and s.day > p.created_at::date)),
    'retention_base', (select count(*) from public.profiles where created_at < now() - interval '7 days'),
    'retention_7', (select count(*) from public.profiles p where created_at < now() - interval '7 days' and exists (select 1 from public.streaks s where s.user_id = p.user_id and s.day >= p.created_at::date + 7)),
    'ai_today', (select coalesce(sum(hits), 0) from public.api_usage where bucket = 'ai' and slot >= d), 'errors_open', (select count(*) from public.client_errors where not resolved), 'reports_open', (select count(*) from public.user_reports where not resolved),
    'db_bytes', pg_database_size(current_database())));
end $$;
create function public.owner_growth(p_days int default 30) returns table (day date, signups bigint, active bigint, lessons bigint) language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_owner();
  return query select g::date, (select count(*) from public.profiles p where p.created_at::date = g::date), (select count(distinct a.user_id) from public.exercise_attempts a where a.created_at >= g and a.created_at < g + interval '1 day'), (select count(*) from public.user_progress u where u.kind = 'lesson' and u.completed_at >= g and u.completed_at < g + interval '1 day')
    from generate_series(date_trunc('day', now()) - make_interval(days => least(greatest(p_days, 1), 365) - 1), date_trunc('day', now()), interval '1 day') g;
end $$;
create function public.owner_users(p_search text default '', p_sort text default 'recent', p_from date default null, p_to date default null, p_limit int default 50, p_offset int default 0) returns table (user_id uuid, name text, alias text, created_at timestamptz, last_seen timestamptz, presence text, stage smallint, xp int, streak int, lessons int, status public.account_status, excluded boolean, total bigint) language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_owner();
  return query select p.user_id, p.display_name, u.alias, p.created_at, x.last_seen, case when x.last_seen > now() - interval '2 minutes' then 'now' when x.last_seen > now() - interval '15 minutes' then 'recent' when x.last_seen >= date_trunc('day', now()) then 'today' else 'inactive' end,
      s.stage, s.xp, public.current_streak(p.user_id), s.lessons, p.status, u.excluded, count(*) over ()
    from public.profiles p join public.user_public_profiles u on u.user_id = p.user_id join public.user_stats s on s.user_id = p.user_id left join public.user_presence x on x.user_id = p.user_id
    where (p_search = '' or strpos(lower(p.display_name || ' ' || u.alias || ' ' || p.user_id::text), lower(p_search)) > 0) and (p_from is null or p.created_at >= p_from) and (p_to is null or p.created_at < p_to + 1)
    order by case when p_sort = 'xp' then s.xp when p_sort = 'level' then s.stage end desc nulls last, case when p_sort = 'seen' then x.last_seen end desc nulls last, p.created_at desc limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end $$;
create function public.owner_user_detail(p_user uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_owner(); perform public.owner_log('view_user', p_user, null);
  return jsonb_build_object('stats', (select to_jsonb(s) - 'state' - 'version' from public.user_stats s where s.user_id = p_user),
    'activity', (select coalesce(jsonb_agg(x), '[]') from (select type, data, created_at from public.user_activity_events where user_id = p_user order by created_at desc limit 40) x),
    'progress', (select coalesce(jsonb_agg(x), '[]') from (select kind, item_id, score, completed_at from public.user_progress where user_id = p_user order by completed_at desc limit 100) x),
    'simulator', (select jsonb_build_object('trades', count(*), 'pnl', coalesce(sum((data ->> 'pnl')::numeric), 0), 'wins', count(*) filter (where (data ->> 'pnl')::numeric > 0)) from public.simulator_trades where user_id = p_user and not deleted),
    'status_history', (select coalesce(jsonb_agg(x), '[]') from (select status, reason, created_at from public.account_status_history where user_id = p_user order by created_at desc limit 20) x));
end $$;
create function public.owner_live() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_owner();
  return jsonb_build_object('online', (select coalesce(jsonb_agg(x), '[]') from (select p.alias, u.last_seen from public.user_presence u join public.user_public_profiles p using (user_id) where u.last_seen > now() - interval '15 minutes' order by u.last_seen desc limit 50) x),
    'events', (select coalesce(jsonb_agg(x), '[]') from (select p.alias, e.type, e.data, e.created_at from public.user_activity_events e join public.user_public_profiles p using (user_id) order by e.created_at desc limit 60) x),
    'exercises_hour', (select count(*) from public.exercise_attempts where created_at > now() - interval '1 hour'));
end $$;
create function public.owner_set_status(p_user uuid, p_status public.account_status, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_owner();
  if char_length(trim(coalesce(p_reason, ''))) < 5 then raise exception 'reason_required'; end if;
  if exists (select 1 from public.user_roles where user_id = p_user and role = 'owner') then raise exception 'owner_protected'; end if;
  update public.profiles set status = p_status where user_id = p_user; if not found then raise exception 'not_found'; end if;
  insert into public.account_status_history (user_id, status, reason, changed_by) values (p_user, p_status, p_reason, auth.uid());
  perform public.owner_log('set_status', p_user, jsonb_build_object('status', p_status, 'reason', p_reason));
end $$;
create function public.owner_set_excluded(p_user uuid, p_excluded boolean, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_owner(); if char_length(trim(coalesce(p_reason, ''))) < 5 then raise exception 'reason_required'; end if;
  update public.user_public_profiles set excluded = p_excluded where user_id = p_user; perform public.owner_log('ranking_exclusion', p_user, jsonb_build_object('excluded', p_excluded, 'reason', p_reason));
end $$;
create function public.owner_issues() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_owner();
  return jsonb_build_object('errors', (select coalesce(jsonb_agg(x), '[]') from (select id, message, path, version, resolved, created_at from public.client_errors order by resolved, created_at desc limit 100) x),
    'reports', (select coalesce(jsonb_agg(x), '[]') from (select r.id, p.alias, r.reason, r.resolved, r.created_at from public.user_reports r join public.user_public_profiles p on p.user_id = r.reported order by r.resolved, r.created_at desc limit 100) x));
end $$;
create function public.owner_resolve(p_kind text, p_id bigint) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_owner();
  if p_kind = 'error' then update public.client_errors set resolved = true where id = p_id; elsif p_kind = 'report' then update public.user_reports set resolved = true where id = p_id; else raise exception 'invalid_kind'; end if;
  perform public.owner_log('resolve_' || p_kind, null, jsonb_build_object('id', p_id));
end $$;
create function public.owner_audit(p_limit int default 100) returns table (id bigint, action text, target uuid, detail jsonb, created_at timestamptz) language plpgsql stable security definer set search_path = '' as $$
begin perform public.require_owner(); return query select a.id, a.action, a.target, a.detail, a.created_at from public.admin_audit_logs a order by a.id desc limit least(greatest(p_limit, 1), 500); end $$;
create function public.owner_set_setting(p_key text, p_value jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_owner(); if p_key not in ('features', 'notice') then raise exception 'invalid_key'; end if;
  if p_key = 'features' and (p_value ->> 'payments')::boolean then raise exception 'payments_not_configured'; end if;
  update public.app_settings set value = p_value, updated_at = now() where key = p_key;
end $$;
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'owner\_%' and p.proname <> 'owner_log' loop execute format('grant execute on function %s to authenticated', f); end loop;
end $$;
