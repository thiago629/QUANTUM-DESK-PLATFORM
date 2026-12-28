-- Quantum Desk · 1/3 · Núcleo: usuarios, contenido, documentos sincronizados y RLS.
-- Principio: nadie tiene permisos por defecto; cada tabla concede solo lo necesario.
-- PUBLIC recibe EXECUTE en toda función nueva por un permiso global de Postgres: solo se retira sin «in schema».
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

create type public.app_role as enum ('user', 'admin', 'owner');
create type public.account_status as enum ('active', 'suspended');

create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40),
  tz text not null default 'UTC' check (char_length(tz) <= 64),
  status public.account_status not null default 'active',
  created_at timestamptz not null default now()
);
create index profiles_created_idx on public.profiles (created_at);

create table public.user_roles (
  user_id uuid primary key references auth.users on delete cascade,
  role public.app_role not null default 'user',
  granted_at timestamptz not null default now()
);
create unique index single_owner_idx on public.user_roles (role) where role = 'owner';

create table public.user_public_profiles (
  user_id uuid primary key references auth.users on delete cascade,
  alias text not null check (alias ~ '^[A-Za-z0-9_]{3,20}$'),
  avatar smallint not null default 0 check (avatar between 0 and 11),
  participates boolean not null default false,
  show_streak boolean not null default true,
  show_badges boolean not null default true,
  show_progress boolean not null default true,
  excluded boolean not null default false
);
create unique index alias_unique_idx on public.user_public_profiles (lower(alias));

create table public.subscriptions (
  user_id uuid primary key references auth.users on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'premium')),
  status text not null default 'active',
  provider text, provider_ref text,
  updated_at timestamptz not null default now()
);

create table public.app_settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());
insert into public.app_settings (key, value) values
  ('features', '{"ai": true, "ranking": true, "challenges": true, "payments": false}'), ('notice', '""');

-- Contenido creado por la administración (se suma al currículo incluido en el código).
create table public.courses (id uuid primary key default gen_random_uuid(), title text not null check (char_length(title) between 3 and 120), info text not null default '', published boolean not null default false, position int not null default 0, created_at timestamptz not null default now());
create table public.modules (id uuid primary key default gen_random_uuid(), course_id uuid not null references public.courses on delete cascade, title text not null check (char_length(title) between 3 and 120), position int not null default 0);
create table public.lessons (id uuid primary key default gen_random_uuid(), module_id uuid not null references public.modules on delete cascade, title text not null check (char_length(title) between 3 and 120), body text not null default '' check (char_length(body) <= 8000), position int not null default 0);
create table public.exercises (id uuid primary key default gen_random_uuid(), lesson_id uuid not null references public.lessons on delete cascade, question text not null check (char_length(question) between 5 and 600), options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 6), explain text not null default '', position int not null default 0);
create index modules_course_idx on public.modules (course_id);
create index lessons_module_idx on public.lessons (module_id);
create index exercises_lesson_idx on public.exercises (lesson_id);

-- ── Funciones de autorización ──
create function public.has_role(p_roles public.app_role[]) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles r join public.profiles p using (user_id) where r.user_id = (select auth.uid()) and r.role = any (p_roles) and p.status = 'active') $$;
create function public.is_active() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where user_id = (select auth.uid()) and status = 'active') $$;

-- El alta ignora cualquier rol enviado por el navegador: siempre se crea como «user».
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id, display_name, tz) values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 40), left(coalesce(new.raw_user_meta_data ->> 'tz', 'UTC'), 64));
  insert into public.user_roles (user_id) values (new.id);
  insert into public.user_public_profiles (user_id, alias) values (new.id, 'trader_' || substr(md5(gen_random_uuid()::text), 1, 12));
  insert into public.subscriptions (user_id) values (new.id);
  insert into public.user_stats (user_id) values (new.id);
  insert into public.user_activity_events (user_id, type) values (new.id, 'signup');
  return new;
end $$;

-- ── Documentos sincronizados (última escritura gana) ──
do $$
declare t text;
begin
  foreach t in array array['user_drawings', 'chart_layouts', 'simulator_accounts', 'simulator_trades', 'journals', 'ai_conversations', 'saved_content'] loop
    execute format('create table public.%I (user_id uuid not null default auth.uid() references auth.users on delete cascade, id text not null check (char_length(id) <= 80), data jsonb not null check (pg_column_size(data) < 400000), updated_at bigint not null, deleted boolean not null default false, server_at timestamptz not null default now(), primary key (user_id, id))', t);
    execute format('create index on public.%I (user_id, server_at)', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy own_select on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('create policy own_insert on public.%I for insert to authenticated with check (user_id = (select auth.uid()) and (select public.is_active()))', t);
    execute format('create policy own_update on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and (select public.is_active()))', t);
    execute format('create policy own_delete on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
create function public.keep_newest() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.updated_at < old.updated_at then return null; end if;
  new.server_at := now(); return new;
end $$;
do $$
declare t text;
begin
  foreach t in array array['user_drawings', 'chart_layouts', 'simulator_accounts', 'simulator_trades', 'journals', 'ai_conversations', 'saved_content'] loop
    execute format('create trigger keep_newest before update on public.%I for each row execute function public.keep_newest()', t);
  end loop;
end $$;

-- ── RLS ──
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.user_public_profiles enable row level security;
alter table public.subscriptions enable row level security;
alter table public.app_settings enable row level security;
create policy own on public.profiles for select to authenticated using (user_id = (select auth.uid()));
create policy own_update on public.profiles for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own on public.user_roles for select to authenticated using (user_id = (select auth.uid()));
create policy own on public.user_public_profiles for select to authenticated using (user_id = (select auth.uid()));
create policy own_update on public.user_public_profiles for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own on public.subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy readable on public.app_settings for select to authenticated using (true);
grant select on public.profiles, public.user_roles, public.user_public_profiles, public.subscriptions, public.app_settings to authenticated;
-- Permisos por columna: el usuario no puede tocar su estado, su rol ni su exclusión del ranking.
grant update (display_name, tz) on public.profiles to authenticated;
grant update (alias, avatar, participates, show_streak, show_badges, show_progress) on public.user_public_profiles to authenticated;

alter table public.courses enable row level security;
alter table public.modules enable row level security;
alter table public.lessons enable row level security;
alter table public.exercises enable row level security;
create policy read_published on public.courses for select to authenticated using (published or (select public.has_role(array['admin', 'owner']::public.app_role[])));
create policy read_published on public.modules for select to authenticated using (exists (select 1 from public.courses c where c.id = course_id));
create policy read_published on public.lessons for select to authenticated using (exists (select 1 from public.modules m where m.id = module_id));
create policy read_published on public.exercises for select to authenticated using (exists (select 1 from public.lessons l where l.id = lesson_id));
do $$
declare t text;
begin
  foreach t in array array['courses', 'modules', 'lessons', 'exercises'] loop
    execute format('create policy staff_insert on public.%I for insert to authenticated with check ((select public.has_role(array[''admin'', ''owner'']::public.app_role[])))', t);
    execute format('create policy staff_update on public.%I for update to authenticated using ((select public.has_role(array[''admin'', ''owner'']::public.app_role[])))', t);
    execute format('create policy staff_delete on public.%I for delete to authenticated using ((select public.has_role(array[''admin'', ''owner'']::public.app_role[])))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
grant execute on function public.has_role(public.app_role[]), public.is_active() to authenticated;
