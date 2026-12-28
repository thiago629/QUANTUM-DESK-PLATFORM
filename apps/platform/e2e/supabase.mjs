// Doble de Supabase para las pruebas: habla su protocolo HTTP (la parte que usa la app) y ejecuta las migraciones reales en PGlite.
import { PGlite } from '@electric-sql/pglite'
import { randomUUID } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
const root = join(import.meta.dirname, '../../../supabase'), CODE = '123456', b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), q = (n) => { if (!/^[a-z_]+$/.test(n)) throw new Error('nombre'); return `"${n}"` }
export async function startSupabase(port) {
  const db = new PGlite(), pass = new Map()
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth;
    create table auth.users (id uuid primary key, email text unique, email_confirmed_at timestamptz, raw_user_meta_data jsonb default '{}');
    create table auth.mfa_factors (id uuid default gen_random_uuid(), user_id uuid references auth.users on delete cascade, status text);
    create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
    grant usage on schema public, auth to anon, authenticated, service_role; grant execute on all functions in schema auth to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role; alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;`)
  for (const f of readdirSync(join(root, 'migrations')).sort()) await db.exec(readFileSync(join(root, 'migrations', f), 'utf8'))
  const user = async (id) => { const u = (await db.query('select * from auth.users where id=$1', [id])).rows[0]; if (!u) return null; const fs = (await db.query('select id, status from auth.mfa_factors where user_id=$1', [id])).rows; return { id, aud: 'authenticated', role: 'authenticated', email: u.email, user_metadata: u.raw_user_meta_data, app_metadata: {}, created_at: new Date().toISOString(), factors: fs.map((f) => ({ ...f, factor_type: 'totp', friendly_name: '', created_at: '', updated_at: '' })) } }
  const session = async (id, aal = 'aal1') => { const exp = Math.floor(Date.now() / 1000) + 3600; return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: id, role: 'authenticated', aal, exp, amr: [{ method: 'password', timestamp: exp - 3600 }], session_id: randomUUID() })}.${b64('firma')}`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: `${id}|${aal}`, user: await user(id) } }
  const as = (c, sql, params = []) => db.transaction(async (tx) => { await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(c)]); await tx.exec(`set local role ${c.role}`); return (await tx.query(sql, params)).rows })
  const claimsOf = (req) => { const t = (req.headers.authorization ?? '').replace('Bearer ', ''); if (t === 'servicio') return { role: 'service_role' }; try { return JSON.parse(Buffer.from(t.split('.')[1], 'base64url')) } catch { return { role: 'anon' } } }
  async function auth(path, url, req, body) {
    const c = claimsOf(req), bad = (m, s = 400) => [s, { code: s, msg: m, message: m }]
    if (path === 'signup') { if (pass.has(body.email)) return bad('User already registered', 422); const id = randomUUID(); await db.query('insert into auth.users values ($1,$2,now(),$3)', [id, body.email, JSON.stringify(body.data ?? {})]); pass.set(body.email, { id, p: body.password }); return [200, await session(id)] }
    if (path === 'token') { if (url.searchParams.get('grant_type') === 'refresh_token') { const [id, aal] = body.refresh_token.split('|'); return [200, await session(id, aal)] } const u = pass.get(body.email); return u && u.p === body.password ? [200, await session(u.id)] : bad('Invalid login credentials') }
    if (path === 'user') { const u = c.sub && (await user(c.sub)); return u ? [200, u] : bad('invalid', 401) }
    if (path === 'logout') return [204, null]
    if (path === 'factors') { const r = (await db.query(`insert into auth.mfa_factors (user_id, status) values ($1,'unverified') returning id`, [c.sub])).rows[0]; return [200, { id: r.id, type: 'totp', totp: { qr_code: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>', secret: 'SECRETODEPRUEBA', uri: '' } }] }
    const f = path.match(/^factors\/([^/]+)(\/challenge|\/verify)?$/)
    if (f?.[2] === '/challenge') return [200, { id: randomUUID(), type: 'totp', expires_at: 9e9 }]
    if (f?.[2] === '/verify') { if (body.code !== CODE) return bad('Invalid TOTP code entered', 422); await db.query(`update auth.mfa_factors set status='verified' where id=$1 and user_id=$2`, [f[1], c.sub]); return [200, await session(c.sub, 'aal2')] }
    if (f && req.method === 'DELETE') { await db.query('delete from auth.mfa_factors where id=$1 and user_id=$2', [f[1], c.sub]); return [200, { id: f[1] }] }
    return bad('no implementado', 501)
  }
  async function rpc(name, c, args) {
    const p = (await db.query(`select proretset, prorettype::regtype::text ret, proargnames names, (select array_agg(t::regtype::text) from unnest(proargtypes) t) types from pg_proc where proname=$1 and pronamespace='public'::regnamespace`, [name])).rows[0]; if (!p) return [404, { message: `no existe ${name}` }]
    const ks = Object.keys(args); for (const k of ks) if (!p.names?.includes(k)) return [404, { message: `${name} no tiene el argumento ${k}` }]
    const rows = await as(c, `select * from public.${q(name)}(${ks.map((k, i) => `${k} => $${i + 1}`).join(',')})`, ks.map((k) => (p.types[p.names.indexOf(k)] === 'jsonb' ? JSON.stringify(args[k]) : args[k])))
    return [200, p.proretset ? (p.ret === 'record' || Object.keys(rows[0] ?? {}).length !== 1 ? rows : rows.map((r) => Object.values(r)[0])) : p.ret === 'record' ? rows[0] : Object.values(rows[0])[0]]
  }
  async function table(name, c, url, req, body) {
    const s = url.searchParams, w = [], v = [], ref = (x) => { v.push(x); return `$${v.length}` }
    for (const [k, x] of s) { if (['select', 'order', 'limit', 'on_conflict', 'columns', 'offset'].includes(k)) continue; const [op, ...r] = x.split('.'), y = r.join('.'); w.push(op === 'in' ? `${q(k)}::text = any(${ref(y.slice(1, -1).split(',').map((z) => z.replace(/"/g, '')))})` : `${q(k)} ${{ eq: '=', gt: '>' }[op]} ${ref(y)}`) }
    const where = w.length ? ` where ${w.join(' and ')}` : '', T = `public.${q(name)}`
    if (req.method === 'HEAD') return [200, null, { 'content-range': `*/${(await as(c, `select count(*)::int n from ${T}${where}`, v))[0].n}` }]
    if (req.method === 'GET') {
      const sel = s.get('select') ?? '*', nest = (t, fk, id, cols, inner = '') => `coalesce((select json_agg(x) from (select ${cols}${inner} from public.${t} where ${fk} = ${id} order by position) x), '[]')`
      const cols = sel.includes('(') ? `id,title,info,published,${nest('modules m', 'm.course_id', 'courses.id', 'm.id,m.title', `,${nest('lessons l', 'l.module_id', 'm.id', 'l.id,l.title,l.body', `,${nest('exercises e', 'e.lesson_id', 'l.id', 'e.id,e.question,e.options,e.explain')} exercises`)} lessons`)} modules` : sel === '*' ? '*' : sel.split(',').map((x) => q(x.trim())).join(',')
      const rows = await as(c, `select ${cols} from ${T}${where}${s.get('order') ? ` order by ${s.get('order').split(',').map((o) => q(o.split('.')[0])).join(',')}` : ''}${s.get('limit') ? ` limit ${Number(s.get('limit'))}` : ''}`, v)
      return req.headers.accept?.includes('pgrst.object') ? (rows.length === 1 ? [200, rows[0]] : [406, { code: 'PGRST116', message: 'filas' }]) : [200, rows]
    }
    if (req.method === 'POST') { const list = [body].flat(), ks = Object.keys(list[0]); await as(c, `insert into ${T} (${ks.map(q)}) select ${ks.map(q)} from jsonb_populate_recordset(null::${T}, $1)${req.headers.prefer?.includes('merge') ? ` on conflict (user_id, id) do update set ${ks.filter((k) => !['user_id', 'id'].includes(k)).map((k) => `${q(k)} = excluded.${q(k)}`)}` : ''}`, [JSON.stringify(list)]); return [201, null] }
    if (req.method === 'PATCH') { const ks = Object.keys(body); await as(c, `update ${T} set (${ks.map(q)}) = row(${ks.map((k) => `r.${q(k)}`)}) from jsonb_populate_record(null::${T}, ${ref(JSON.stringify(body))}) r${where.replace(/"(\w+)" =/g, `${T}."$1" =`)}`, v); return [204, null] }
    if (req.method === 'DELETE') { await as(c, `delete from ${T}${where}`, v); return [204, null] }
    return [405, null]
  }
  createServer(async (req, res) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': req.headers['access-control-request-headers'] ?? '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }; if (req.method === 'OPTIONS') return res.writeHead(204, cors).end()
    const url = new URL(req.url, 'http://x'), chunks = []; for await (const x of req) chunks.push(x); const raw = Buffer.concat(chunks).toString(), body = raw ? JSON.parse(raw) : {}; let out
    try {
      const [, a, , ...r] = url.pathname.split('/'), path = r.join('/')
      if (url.pathname === '/prueba/owner') { await db.exec(readFileSync(join(root, 'provision_owner.sql'), 'utf8').replace('TU_CORREO_AQUI', body.email)); out = [200, {}] }
      else out = a === 'auth' ? await auth(path, url, req, body) : path.startsWith('rpc/') ? await rpc(path.slice(4), claimsOf(req), body) : await table(path, claimsOf(req), url, req, body)
    } catch (e) { out = [e.code === '42501' ? 403 : 400, { code: e.code, message: e.message, details: e.detail ?? null, hint: null }] }
    if (out[0] >= 400) console.log(`[supabase] ${out[0]} ${req.method} ${url.pathname}: ${out[1]?.message}`)
    res.writeHead(out[0], { ...cors, 'content-type': 'application/json', ...out[2] }).end(out[1] === null ? undefined : JSON.stringify(out[1]))
  }).listen(port)
}
