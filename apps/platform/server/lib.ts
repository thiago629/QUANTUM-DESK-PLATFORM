import { createClient, type SupabaseClient } from '@supabase/supabase-js'
export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
export class HttpError extends Error { constructor(public status: number, message: string) { super(message) } }
export const env = (k: string) => process.env[k]?.trim() || undefined
/** Cliente con service_role: solo existe en el servidor. */
export function admin(): SupabaseClient {
  const url = env('SUPABASE_URL') ?? env('VITE_SUPABASE_URL'), key = env('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) throw new HttpError(503, 'El servidor de cuentas no está configurado.')
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}
export async function requireUser(req: Request, db: SupabaseClient): Promise<string> {
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1]
  if (!token) throw new HttpError(401, 'Inicia sesión para continuar.')
  const { data, error } = await db.auth.getUser(token)
  if (error || !data.user) throw new HttpError(401, 'Tu sesión ha caducado. Vuelve a entrar.')
  return data.user.id
}
export async function quota(db: SupabaseClient, user: string, bucket: string, seconds: number, max: number) {
  const { data, error } = await db.rpc('consume_quota', { p_user: user, p_bucket: bucket, p_seconds: seconds, p_max: max })
  if (error?.message.includes('account_suspended')) throw new HttpError(403, 'Tu cuenta está suspendida.')
  if (error) throw error
  if (!data) throw new HttpError(429, bucket === 'ai' ? 'Has usado todas tus consultas de IA de hoy.' : 'Demasiadas peticiones. Espera un momento.')
}
export async function body<T>(req: Request, maxBytes: number): Promise<T> {
  const text = await req.text()
  if (text.length > maxBytes) throw new HttpError(413, 'El contenido es demasiado grande.')
  try { return JSON.parse(text) as T } catch { throw new HttpError(400, 'La petición no es válida.') }
}
/** Envuelve cada función: método, origen y errores sin filtrar detalles internos. */
export const handler = (method: 'GET' | 'POST', f: (req: Request) => Promise<Response>) => async (req: Request): Promise<Response> => {
  try {
    if (req.method !== method) throw new HttpError(405, 'Método no permitido.')
    const origin = req.headers.get('origin'), host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
    if (method === 'POST' && origin && new URL(origin).host !== host) throw new HttpError(403, 'Origen no permitido.')
    return await f(req)
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status)
    console.error(JSON.stringify({ level: 'error', path: new URL(req.url).pathname, message: e instanceof Error ? e.message : JSON.stringify(e) }))
    return json({ error: 'Algo ha fallado en el servidor. Inténtalo de nuevo.' }, 500)
  }
}
