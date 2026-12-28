import { admin, env, handler, json } from './lib'
/** Estado del servicio para la monitorización. No revela claves ni datos. */
export default handler('GET', async () => {
  let database: 'ok' | 'error' | 'not_configured' = 'not_configured'; const t = Date.now()
  if (env('SUPABASE_SERVICE_ROLE_KEY')) { try { const { error } = await admin().from('app_settings').select('key').limit(1); database = error ? 'error' : 'ok' } catch { database = 'error' } }
  return json({ status: database === 'error' ? 'degraded' : 'ok', database, databaseMs: Date.now() - t, ai: env('ANTHROPIC_API_KEY') ? 'configured' : 'not_configured', version: env('VERCEL_GIT_COMMIT_SHA')?.slice(0, 7) ?? 'local' }, database === 'error' ? 503 : 200)
})
