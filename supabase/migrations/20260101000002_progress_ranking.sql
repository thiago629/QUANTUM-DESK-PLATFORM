-- Quantum Desk · 2/3 · Progreso, XP, rachas, presencia y ranking.
-- La XP solo la escribe el servidor (service_role) a través de record_progress.
create table public.user_stats (
  user_id uuid primary key references auth.users on delete cascade,
  xp int not null default 0 check (xp >= 0), stage smallint not null default 1, correct int not null default 0, wrong int not null default 0,
  lessons int not null default 0, exams int not null default 0, seconds bigint not null default 0, last_xp_at timestamptz,
  version int not null default 0, state jsonb
);
create index user_stats_rank_idx on public.user_stats (xp desc, last_xp_at);
create table public.exercise_attempts (
  id uuid primary key, user_id uuid not null references auth.users on delete cascade, kind text not null, ref text not null, concept text not null,
  ok boolean not null, score real, ms int not null default 0, day date not null, created_at timestamptz not null default now()
);
create index attempts_user_idx on public.exercise_attempts (user_id, created_at desc);
create index attempts_time_idx on public.exercise_attempts (created_at desc);
create table public.user_progress (
  user_id uuid not null references auth.users on delete cascade, kind text not null check (kind in ('lesson', 'exam')), item_id text not null,
  score real not null default 1, completed_at timestamptz not null default now(), primary key (user_id, kind, item_id)
);
create table public.streaks (user_id uuid not null references auth.users on delete cascade, day date not null, primary key (user_id, day));
create table public.achievements (user_id uuid not null references auth.users on delete cascade, badge text not null, earned_at timestamptz not null default now(), primary key (user_id, badge));
create table public.xp_transactions (
  id bigint generated always as identity primary key, user_id uuid not null references auth.users on delete cascade,
  key text not null, amount int not null check (amount between 1 and 100), created_at timestamptz not null default now(), unique (user_id, key)
);
create index xp_period_idx on public.xp_transactions (created_at, user_id) include (amount);
create table public.user_activity_events (id bigint generated always as identity primary key, user_id uuid not null references auth.users on delete cascade, type text not null, data jsonb not null default '{}', created_at timestamptz not null default now());
create index activity_time_idx on public.user_activity_events (created_at desc);
create index activity_user_idx on public.user_activity_events (user_id, created_at desc);
create table public.user_presence (user_id uuid primary key references auth.users on delete cascade, last_seen timestamptz not null default now());
create index presence_idx on public.user_presence (last_seen desc);
create table public.friendships (
  requester uuid not null references auth.users on delete cascade, addressee uuid not null references auth.users on delete cascade,
  accepted boolean not null default false, created_at timestamptz not null default now(), primary key (requester, addressee), check (requester <> addressee)
);
create index friendships_addressee_idx on public.friendships (addressee);
create table public.leaderboard_seasons (id bigint generated always as identity primary key, scope text not null check (scope in ('weekly', 'monthly')), starts date not null, ends date not null, closed_at timestamptz not null default now(), unique (scope, starts));
create table public.leaderboard_snapshots (season_id bigint not null references public.leaderboard_seasons on delete cascade, user_id uuid not null references auth.users on delete cascade, pos int not null, xp int not null, global_pos int, primary key (season_id, user_id));
create index snapshots_user_idx on public.leaderboard_snapshots (user_id);
create table public.api_usage (user_id uuid not null references auth.users on delete cascade, bucket text not null, slot timestamptz not null, hits int not null default 1, primary key (user_id, bucket, slot));
create table public.client_errors (id bigint generated always as identity primary key, user_id uuid references auth.users on delete set null, message text not null, stack text, path text, version text, resolved boolean not null default false, created_at timestamptz not null default now());
create index errors_open_idx on public.client_errors (created_at desc) where not resolved;
create index errors_user_idx on public.client_errors (user_id);
create table public.user_reports (id bigint generated always as identity primary key, reporter uuid not null references auth.users on delete cascade, reported uuid not null references auth.users on delete cascade, reason text not null check (char_length(reason) between 5 and 500), resolved boolean not null default false, created_at timestamptz not null default now());
create index reports_reporter_idx on public.user_reports (reporter);
create index reports_reported_idx on public.user_reports (reported);

do $$
declare t text;
begin
  foreach t in array array['user_stats', 'exercise_attempts', 'user_progress', 'streaks', 'achievements', 'xp_transactions', 'user_activity_events'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy own on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
  -- Sin políticas: solo accesibles mediante funciones.
  foreach t in array array['user_presence', 'friendships', 'leaderboard_seasons', 'leaderboard_snapshots', 'api_usage', 'client_errors', 'user_reports'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ── Escritura de progreso (solo servidor) ──
create function public.record_progress(p_user uuid, p_version int, p_state jsonb, p_stats jsonb, p_events jsonb, p_badges text[]) returns boolean language plpgsql security definer set search_path = '' as $$
declare e jsonb; v_added int; v_today int;
begin
  if not exists (select 1 from public.profiles where user_id = p_user and status = 'active') then raise exception 'account_suspended' using errcode = '42501'; end if;
  perform 1 from public.user_stats where user_id = p_user and version = p_version for update;
  if not found then return false; end if;
  select coalesce(sum(amount), 0) into v_today from public.xp_transactions where user_id = p_user and created_at > now() - interval '24 hours';
  for e in select * from jsonb_array_elements(p_events) loop
    insert into public.exercise_attempts (id, user_id, kind, ref, concept, ok, score, ms, day)
      values ((e ->> 'id')::uuid, p_user, e ->> 'kind', e ->> 'ref', e ->> 'concept', (e ->> 'ok')::boolean, (e ->> 'score')::real, least(coalesce((e ->> 'ms')::int, 0), 600000), (e ->> 'day')::date) on conflict (id) do nothing;
    continue when not found;
    insert into public.streaks values (p_user, (e ->> 'day')::date) on conflict do nothing;
    if (e ->> 'gained')::int > 0 then
      -- Segunda barrera contra abusos: tope por 24 h aunque la API tuviera un fallo.
      if v_today + (e ->> 'gained')::int > 1800 then raise exception 'xp_limit' using errcode = '54000'; end if;
      insert into public.xp_transactions (user_id, key, amount) values (p_user, e ->> 'key', (e ->> 'gained')::int) on conflict do nothing;
      get diagnostics v_added = row_count;
      if v_added = 1 then v_today := v_today + (e ->> 'gained')::int; end if;
    end if;
    if e ->> 'kind' in ('lesson', 'exam') and (e ->> 'ok')::boolean then
      insert into public.user_progress (user_id, kind, item_id, score) values (p_user, e ->> 'kind', e ->> 'ref', coalesce((e ->> 'score')::real, 1)) on conflict (user_id, kind, item_id) do update set score = greatest(user_progress.score, excluded.score);
    end if;
    if e ->> 'kind' <> 'exercise' and (e ->> 'ok')::boolean then insert into public.user_activity_events (user_id, type, data) values (p_user, e ->> 'kind', jsonb_build_object('ref', e ->> 'ref')); end if;
  end loop;
  with n as (insert into public.achievements (user_id, badge) select p_user, unnest(p_badges) on conflict do nothing returning badge)
    insert into public.user_activity_events (user_id, type, data) select p_user, 'badge', jsonb_build_object('ref', badge) from n;
  update public.user_stats set version = version + 1, state = p_state, stage = (p_stats ->> 'stage')::smallint, correct = (p_stats ->> 'correct')::int, wrong = (p_stats ->> 'wrong')::int, seconds = (p_stats ->> 'seconds')::bigint,
    xp = (select coalesce(sum(amount), 0) from public.xp_transactions where user_id = p_user), last_xp_at = (select max(created_at) from public.xp_transactions where user_id = p_user),
    lessons = (select count(*) from public.user_progress where user_id = p_user and kind = 'lesson'), exams = (select count(*) from public.user_progress where user_id = p_user and kind = 'exam') where user_id = p_user;
  return true;
end $$;
create function public.consume_quota(p_user uuid, p_bucket text, p_seconds int, p_max int) returns boolean language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  if not exists (select 1 from public.profiles where user_id = p_user and status = 'active') then raise exception 'account_suspended' using errcode = '42501'; end if;
  insert into public.api_usage values (p_user, p_bucket, to_timestamp(floor(extract(epoch from now()) / p_seconds) * p_seconds), 1)
    on conflict (user_id, bucket, slot) do update set hits = api_usage.hits + 1 returning hits into v;
  return v <= p_max;
end $$;
grant execute on function public.record_progress(uuid, int, jsonb, jsonb, jsonb, text[]), public.consume_quota(uuid, text, int, int) to service_role;

-- ── Presencia: el cliente solo llama si hubo interacción real, no por tener la pestaña abierta ──
create function public.heartbeat() returns void language sql security definer set search_path = '' as $$
  insert into public.user_presence select auth.uid(), now() where (select public.is_active()) on conflict (user_id) do update set last_seen = now() $$;

create function public.current_streak(p_user uuid) returns int language sql stable security definer set search_path = '' as $$
  with d as (select day, day - (row_number() over (order by day))::int as grp from public.streaks where user_id = p_user),
  g as (select max(day) as last, count(*)::int as n from d group by grp order by 1 desc limit 1)
  select coalesce((select n from g where last >= (now() at time zone 'UTC')::date - 2), 0) $$;

-- ── Ranking ── Empates: gana quien alcanzó antes su puntuación; después, orden alfabético del alias.
create function public.ranking_rows(p_scope text) returns table (user_id uuid, xp bigint, pos bigint) language plpgsql stable security definer set search_path = '' as $$
declare v_from timestamptz := case p_scope when 'weekly' then date_trunc('week', now() at time zone 'UTC') at time zone 'UTC' when 'monthly' then date_trunc('month', now() at time zone 'UTC') at time zone 'UTC' end; v_me uuid := auth.uid();
begin
  if p_scope not in ('global', 'weekly', 'monthly', 'friends', 'level') then raise exception 'invalid_scope'; end if;
  if v_from is not null then
    return query select t.user_id, sum(t.amount)::bigint, row_number() over (order by sum(t.amount) desc, max(t.created_at), min(lower(p.alias)))
      from public.xp_transactions t join public.user_public_profiles p on p.user_id = t.user_id join public.profiles a on a.user_id = t.user_id
      where t.created_at >= v_from and p.participates and not p.excluded and a.status = 'active' group by t.user_id;
  else
    return query select s.user_id, s.xp::bigint, row_number() over (order by case when p_scope = 'level' then s.stage end desc nulls last, s.xp desc, s.last_xp_at nulls last, lower(p.alias))
      from public.user_stats s join public.user_public_profiles p on p.user_id = s.user_id join public.profiles a on a.user_id = s.user_id
      where p.participates and not p.excluded and a.status = 'active'
        and (p_scope <> 'friends' or s.user_id = v_me or exists (select 1 from public.friendships f where f.accepted and ((f.requester = v_me and f.addressee = s.user_id) or (f.addressee = v_me and f.requester = s.user_id))));
  end if;
end $$;
create function public.leaderboard(p_scope text default 'global', p_limit int default 50, p_offset int default 0) returns table (pos bigint, alias text, avatar smallint, stage smallint, xp bigint, streak int, badges int, is_me boolean) language sql stable security definer set search_path = '' as $$
  select r.pos, p.alias, p.avatar, s.stage, r.xp, case when p.show_streak then public.current_streak(r.user_id) end, case when p.show_badges then (select count(*)::int from public.achievements a where a.user_id = r.user_id) end, r.user_id = auth.uid()
  from public.ranking_rows(p_scope) r join public.user_public_profiles p using (user_id) join public.user_stats s using (user_id)
  where auth.uid() is not null order by r.pos limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0) $$;
create function public.my_rank(p_scope text default 'global') returns jsonb language sql stable security definer set search_path = '' as $$
  with r as (select * from public.ranking_rows(p_scope)), me as (select * from r where user_id = auth.uid()),
  prev as (select s.pos, s.global_pos from public.leaderboard_snapshots s join public.leaderboard_seasons q on q.id = s.season_id where s.user_id = auth.uid() and q.scope = case when p_scope = 'monthly' then 'monthly' else 'weekly' end order by q.starts desc limit 1)
  select jsonb_build_object('pos', (select pos from me), 'xp', (select xp from me), 'total', (select count(*) from r), 'to_next', (select n.xp - me.xp + 1 from r n, me where n.pos = me.pos - 1),
    'previous', (select case when p_scope in ('weekly', 'monthly') then pos when p_scope = 'global' then global_pos end from prev)) $$;
create function public.public_profile(p_alias text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('alias', p.alias, 'avatar', p.avatar, 'stage', s.stage, 'xp', s.xp, 'streak', case when p.show_streak then public.current_streak(p.user_id) end,
    'badges', case when p.show_badges then (select coalesce(jsonb_agg(a.badge), '[]') from public.achievements a where a.user_id = p.user_id) end, 'lessons', case when p.show_progress then s.lessons end, 'exams', case when p.show_progress then s.exams end,
    'global', (select pos from public.ranking_rows('global') r where r.user_id = p.user_id), 'weekly', (select pos from public.ranking_rows('weekly') r where r.user_id = p.user_id))
  from public.user_public_profiles p join public.user_stats s using (user_id) join public.profiles a using (user_id)
  where lower(p.alias) = lower(p_alias) and a.status = 'active' and not p.excluded and (p.participates or p.user_id = auth.uid()) and auth.uid() is not null $$;
/** Cierra la semana o el mes anterior y guarda las posiciones: el historial nunca se borra. */
create function public.close_leaderboard_period(p_scope text) returns int language plpgsql security definer set search_path = '' as $$
declare v_unit text := case p_scope when 'weekly' then 'week' when 'monthly' then 'month' end; v_end timestamptz; v_start timestamptz; v_id bigint; v_n int;
begin
  if v_unit is null then raise exception 'invalid_scope'; end if;
  v_end := date_trunc(v_unit, now() at time zone 'UTC') at time zone 'UTC'; v_start := (date_trunc(v_unit, now() at time zone 'UTC') - ('1 ' || v_unit)::interval) at time zone 'UTC';
  insert into public.leaderboard_seasons (scope, starts, ends) values (p_scope, (v_start at time zone 'UTC')::date, (v_end at time zone 'UTC')::date) on conflict do nothing returning id into v_id;
  if v_id is null then return 0; end if;
  insert into public.leaderboard_snapshots (season_id, user_id, pos, xp, global_pos)
    select v_id, t.user_id, row_number() over (order by sum(t.amount) desc, max(t.created_at)), sum(t.amount), (select g.pos from public.ranking_rows('global') g where g.user_id = t.user_id)
    from public.xp_transactions t join public.user_public_profiles p on p.user_id = t.user_id where t.created_at >= v_start and t.created_at < v_end and p.participates and not p.excluded group by t.user_id;
  get diagnostics v_n = row_count; return v_n;
end $$;

-- ── Amigos, denuncias, errores y cuenta ──
create function public.friend_add(p_alias text) returns text language plpgsql security definer set search_path = '' as $$
declare v_other uuid; v_me uuid := auth.uid();
begin
  if not public.is_active() then raise exception 'not_allowed' using errcode = '42501'; end if;
  select user_id into v_other from public.user_public_profiles where lower(alias) = lower(p_alias) and participates and not excluded;
  if v_other is null or v_other = v_me then return 'not_found'; end if;
  update public.friendships set accepted = true where requester = v_other and addressee = v_me; if found then return 'accepted'; end if;
  if (select count(*) from public.friendships where requester = v_me and created_at > now() - interval '1 day') >= 30 then return 'limit'; end if;
  insert into public.friendships (requester, addressee) values (v_me, v_other) on conflict do nothing; return 'sent';
end $$;
create function public.friend_remove(p_alias text) returns void language sql security definer set search_path = '' as $$
  delete from public.friendships f using public.user_public_profiles p where lower(p.alias) = lower(p_alias) and ((f.requester = auth.uid() and f.addressee = p.user_id) or (f.addressee = auth.uid() and f.requester = p.user_id)) $$;
create function public.friend_list() returns table (alias text, avatar smallint, accepted boolean, incoming boolean) language sql stable security definer set search_path = '' as $$
  select p.alias, p.avatar, f.accepted, f.addressee = auth.uid() from public.friendships f join public.user_public_profiles p on p.user_id = case when f.requester = auth.uid() then f.addressee else f.requester end where auth.uid() in (f.requester, f.addressee) order by f.accepted, p.alias $$;
create function public.report_user(p_alias text, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  select user_id into v from public.user_public_profiles where lower(alias) = lower(p_alias);
  if v is null or v = auth.uid() or not public.is_active() then raise exception 'not_allowed' using errcode = '42501'; end if;
  if (select count(*) from public.user_reports where reporter = auth.uid() and created_at > now() - interval '1 day') < 10 then insert into public.user_reports (reporter, reported, reason) values (auth.uid(), v, p_reason); end if;
end $$;
create function public.log_client_error(p_message text, p_stack text, p_path text, p_version text) returns void language sql security definer set search_path = '' as $$
  insert into public.client_errors (user_id, message, stack, path, version) select auth.uid(), left(p_message, 500), left(p_stack, 4000), left(p_path, 200), left(p_version, 40)
  where auth.uid() is not null and (select count(*) from public.client_errors where user_id = auth.uid() and created_at > now() - interval '1 hour') < 20 $$;
create function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'owner') then raise exception 'not_allowed' using errcode = '42501'; end if;
  delete from auth.users where id = auth.uid();
end $$;
grant execute on function public.heartbeat(), public.leaderboard(text, int, int), public.my_rank(text), public.public_profile(text), public.friend_add(text), public.friend_remove(text), public.friend_list(), public.report_user(text, text), public.log_client_error(text, text, text, text), public.delete_my_account() to authenticated;
grant execute on function public.close_leaderboard_period(text) to service_role;

-- Cierre automático si el proyecto tiene pg_cron activado (Supabase → Database → Extensions).
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('qd-weekly', '5 0 * * 1', $c$select public.close_leaderboard_period('weekly')$c$);
    perform cron.schedule('qd-monthly', '10 0 1 * *', $c$select public.close_leaderboard_period('monthly')$c$);
  end if;
end $$;
