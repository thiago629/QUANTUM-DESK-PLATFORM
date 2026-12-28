import { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

const dir = join(import.meta.dirname, '../migrations'), A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b', O = '00000000-0000-4000-8000-00000000000c'
let db: PGlite
async function as<T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = [], o: { aal?: string; role?: string } = {}): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(user ? { sub: user, aal: o.aal ?? 'aal1' } : {})])
    await tx.exec(`set local role ${o.role ?? (user ? 'authenticated' : 'anon')}`)
    return (await tx.query<T>(sql, params)).rows
  })
}
const id = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const award = (user: string, version: number, n: number, gained: number, o = {}) => as<{ record_progress: boolean }>(null, 'select public.record_progress($1,$2,$3,$4,$5,$6)', [user, version, '{}', JSON.stringify({ stage: 1, correct: 1, wrong: 0, seconds: 30 }), JSON.stringify([{ id: id(n), kind: 'lesson', ref: `l${n}`, concept: 'velas', ok: true, day: new Date().toISOString().slice(0, 10), key: `k${n}`, gained, ms: 1000, ...o }]), ['primera-leccion']], { role: 'service_role' })

beforeAll(async () => {
  db = new PGlite()
  // Réplica mínima del entorno de Supabase, incluidos sus permisos amplios por defecto.
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb default '{}');
    create table auth.mfa_factors (id uuid default gen_random_uuid(), user_id uuid, status text);
    create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
    grant usage on schema public, auth to anon, authenticated, service_role; grant execute on all functions in schema auth to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role; alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;`)
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(join(dir, f), 'utf8'))
  await db.query(`insert into auth.users values ($1,'a@x.test',now(),'{"display_name":"Ana","role":"owner"}'),($2,'b@x.test',now(),'{}'),($3,'o@x.test',now(),'{}')`, [A, B, O])
  await db.exec(readFileSync(join(dir, '../provision_owner.sql'), 'utf8').replace('TU_CORREO_AQUI', 'o@x.test'))
}, 60000)

describe('Aislamiento y escalada de privilegios', () => {
  it('toda tabla pública tiene RLS y anon no tiene ningún permiso', async () => {
    expect((await db.query(`select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and relkind='r' and not relrowsecurity`)).rows).toEqual([])
    expect((await db.query(`select table_name, privilege_type from information_schema.role_table_grants where grantee='anon' and table_schema='public'`)).rows).toEqual([])
    expect((await db.query(`select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and has_function_privilege('anon', p.oid, 'execute')`)).rows).toEqual([])
  })
  it('el alta ignora el rol enviado por el navegador', async () => expect(await as(A, 'select role from public.user_roles')).toEqual([{ role: 'user' }]))
  it('un usuario no puede cambiar su rol, su estado ni su exclusión', async () => {
    await expect(as(A, `update public.user_roles set role='owner'`)).rejects.toThrow(/permission denied/); await expect(as(A, `insert into public.user_roles values ('${A}','owner')`)).rejects.toThrow(/permission denied/)
    await expect(as(A, `update public.profiles set status='active'`)).rejects.toThrow(/permission denied/); await expect(as(A, `update public.user_public_profiles set excluded=false`)).rejects.toThrow(/permission denied/)
  })
  it('un usuario no ve ni escribe documentos de otro', async () => {
    await as(A, `insert into public.chart_layouts (id, data, updated_at) values ('x','{}',1)`); expect(await as(B, 'select * from public.chart_layouts')).toEqual([])
    await expect(as(B, `insert into public.chart_layouts (user_id, id, data, updated_at) values ('${A}','y','{}',1)`)).rejects.toThrow(/row-level security/)
    expect(await as(B, `update public.chart_layouts set data='{"h":1}' returning id`)).toEqual([]); expect(await as(B, 'select user_id from public.profiles')).toEqual([{ user_id: B }])
  })
  it('la sincronización conserva la versión más nueva', async () => {
    const up = (v: number, d: string) => as(A, `insert into public.journals (id, data, updated_at) values ('j',$1,$2) on conflict (user_id,id) do update set data=excluded.data, updated_at=excluded.updated_at`, [d, v])
    await up(10, '{"v":10}'); await up(5, '{"v":5}'); expect(await as(A, 'select data from public.journals')).toEqual([{ data: { v: 10 } }])
  })
})
describe('XP y ranking', () => {
  it('el navegador no puede otorgarse XP', async () => {
    await expect(as(A, `insert into public.xp_transactions (user_id,key,amount) values ('${A}','x',100)`)).rejects.toThrow(/permission denied/); await expect(as(A, 'update public.user_stats set xp=9999')).rejects.toThrow(/permission denied/)
    await expect(as(A, `select public.record_progress('${A}',0,'{}','{}','[]','{}')`)).rejects.toThrow(/permission denied/); await expect(as(A, `select public.ranking_rows('global')`)).rejects.toThrow(/permission denied/)
  })
  it('es idempotente, detecta conflictos de versión y aplica el tope', async () => {
    expect((await award(A, 0, 1, 20))[0]!.record_progress).toBe(true); expect((await award(A, 0, 2, 20))[0]!.record_progress).toBe(false)
    await award(A, 1, 1, 20); await award(A, 2, 3, 20, { key: 'k1' }); expect(await as(A, 'select xp, lessons from public.user_stats')).toEqual([{ xp: 20, lessons: 2 }])
    await expect(award(A, 3, 99, 101)).rejects.toThrow()
  })
  it('solo aparecen participantes, sin datos privados, y los empates son estables', async () => {
    await award(B, 0, 20, 20); expect(await as(A, 'select * from public.leaderboard()')).toEqual([])
    await as(A, `update public.user_public_profiles set participates=true, alias='Ana_FX', show_streak=false where user_id='${A}'`); await as(B, `update public.user_public_profiles set participates=true, alias='Beto' where user_id='${B}'`)
    const rows = await as(B, 'select * from public.leaderboard()'); expect(rows.map((r) => r.alias)).toEqual(['Ana_FX', 'Beto']); expect(Object.keys(rows[0]!)).not.toContain('user_id'); expect(rows[0]!.streak).toBeNull(); expect(rows[1]).toMatchObject({ is_me: true, streak: 1 })
    expect((await as<{ my_rank: object }>(B, `select public.my_rank('weekly')`))[0]!.my_rank).toMatchObject({ pos: 2, total: 2, to_next: 1 }); expect(JSON.stringify(await as(B, `select public.public_profile('ana_fx')`))).not.toMatch(/@|0000-4000/)
    await expect(as(B, `update public.user_public_profiles set alias='ANA_fx' where user_id='${B}'`)).rejects.toThrow(/duplicate/)
  })
  it('los periodos se cierran una sola vez y guardan historial', async () => {
    await db.exec(`insert into public.xp_transactions (user_id,key,amount,created_at) values ('${B}','old',50, date_trunc('week', now()) - interval '2 days')`)
    const close = () => as<{ n: number }>(null, `select public.close_leaderboard_period('weekly') n`, [], { role: 'service_role' }); expect((await close())[0]!.n).toBe(1); expect((await close())[0]!.n).toBe(0)
    expect((await as<{ r: { previous: number } }>(B, `select public.my_rank('weekly') r`))[0]!.r.previous).toBe(1)
  })
  it('amigos: solicitud, aceptación y ranking', async () => {
    expect((await as<{ f: string }>(A, `select public.friend_add('beto') f`))[0]!.f).toBe('sent'); expect(await as(A, `select alias from public.leaderboard('friends')`)).toHaveLength(1)
    expect((await as<{ f: string }>(B, `select public.friend_add('Ana_FX') f`))[0]!.f).toBe('accepted'); expect(await as(A, `select alias from public.leaderboard('friends')`)).toHaveLength(2)
  })
})
describe('Owner Center', () => {
  it('ninguna función de propietario responde a un usuario normal', async () => {
    const fns = (await db.query<{ f: string; n: number }>(`select proname f, pronargs - pronargdefaults n from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and proname like 'owner\\_%' and proname <> 'owner_log'`)).rows
    expect(fns.length).toBeGreaterThan(10); for (const { f } of fns) { const args = f === 'owner_set_status' ? `'${B}','suspended','motivo largo'` : f === 'owner_set_excluded' ? `'${B}',true,'motivo largo'` : f === 'owner_resolve' ? `'error',1` : f === 'owner_user_detail' ? `'${B}'` : f === 'owner_set_setting' ? `'notice','"x"'` : ''; await expect(as(A, `select * from public.${f}(${args})`), f).rejects.toThrow(/forbidden/) }
    await expect(as(A, `select public.owner_log('x',null,null)`)).rejects.toThrow(/permission denied/); await expect(as(A, `insert into public.courses (title) values ('Curso falso')`)).rejects.toThrow(/row-level security/)
  })
  it('métricas correctas para el propietario', async () => {
    await as(A, 'select public.heartbeat()'); const m = (await as<{ m: Record<string, number> }>(O, 'select public.owner_metrics() m'))[0]!.m; expect(m).toMatchObject({ users: 3, now: 1, today: 1, new_today: 3, first_lesson: 2, lessons: 3 })
    const u = await as(O, `select * from public.owner_users('ana')`); expect(u).toHaveLength(1); expect(u[0]).toMatchObject({ name: 'Ana', presence: 'now', total: 1 }); expect(await as(O, 'select * from public.owner_growth(7)')).toHaveLength(7)
    expect((await as<{ l: { online: unknown[] } }>(O, 'select public.owner_live() l'))[0]!.l.online).toHaveLength(1); await as(O, `select public.owner_user_detail('${A}')`)
  })
  it('exige segundo factor si está activado', async () => {
    await db.query(`insert into auth.mfa_factors (user_id,status) values ($1,'verified')`, [O]); await expect(as(O, 'select public.owner_metrics()')).rejects.toThrow(/mfa_required/); expect(await as(O, 'select public.owner_metrics()', [], { aal: 'aal2' })).toHaveLength(1)
  })
  it('suspende con motivo, lo audita y bloquea la cuenta', async () => {
    const o = { aal: 'aal2' }; await expect(as(O, `select public.owner_set_status('${B}','suspended','')`, [], o)).rejects.toThrow(/reason/); await expect(as(O, `select public.owner_set_status('${O}','suspended','motivo largo')`, [], o)).rejects.toThrow(/protected/)
    await as(O, `select public.owner_set_status('${B}','suspended','Uso de bots')`, [], o); await expect(award(B, 1, 50, 10)).rejects.toThrow(/suspended/); await expect(as(B, `insert into public.journals (id,data,updated_at) values ('z','{}',1)`)).rejects.toThrow(/row-level security/)
    expect((await as(A, 'select alias from public.leaderboard()')).map((r) => r.alias)).toEqual(['Ana_FX']); expect((await as<{ action: string }>(O, 'select action from public.owner_audit()', [], o)).map((x) => x.action)).toContain('set_status')
  })
  it('publica contenido visible solo cuando está publicado', async () => {
    const o = { aal: 'aal2' }; await as(O, `insert into public.courses (title) values ('Curso nuevo')`, [], o); expect(await as(A, 'select title from public.courses')).toEqual([]); await as(O, `update public.courses set published=true`, [], o); expect(await as(A, 'select title from public.courses')).toHaveLength(1)
    await expect(as(O, `select public.owner_set_setting('features','{"payments":true}')`, [], o)).rejects.toThrow(/payments/)
  })
  it('cuotas y borrado de cuenta', async () => {
    const q = () => as<{ q: boolean }>(null, `select public.consume_quota('${A}','ai',86400,2) q`, [], { role: 'service_role' }); expect([(await q())[0]!.q, (await q())[0]!.q, (await q())[0]!.q]).toEqual([true, true, false])
    await expect(as(O, 'select public.delete_my_account()')).rejects.toThrow(/not_allowed/); await as(A, 'select public.delete_my_account()'); expect((await db.query(`select 1 from public.profiles where user_id=$1`, [A])).rows).toEqual([])
  })
})
