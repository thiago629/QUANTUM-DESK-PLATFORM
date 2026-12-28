import type { SupabaseClient } from '@supabase/supabase-js'
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined, key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
/** Sin Supabase configurado la app funciona en modo local: todo se guarda en el dispositivo. */
export const hasBackend = !!url && !!key
let client: Promise<SupabaseClient> | null = null
export function supabase(): Promise<SupabaseClient> {
  if (!hasBackend) return Promise.reject(new Error('El servidor de cuentas todavía no está conectado.'))
  return (client ??= import('@supabase/supabase-js').then((m) => m.createClient(url!, key!, { auth: { flowType: 'pkce' } })))
}
const MESSAGES: Record<string, string> = {
  forbidden: 'No tienes permiso para hacer esto.', mfa_required: 'Confirma el segundo factor para continuar.', reason_required: 'Escribe un motivo de al menos 5 caracteres.', owner_protected: 'La cuenta de propietario no se puede suspender.',
  payments_not_configured: 'Los pagos no se pueden activar hasta configurar un proveedor.', not_allowed: 'Esta acción no está permitida con tu cuenta.', 'Invalid login credentials': 'El correo o la contraseña no coinciden.', 'Email not confirmed': 'Confirma tu correo antes de entrar. Revisa tu bandeja de entrada.',
  'User already registered': 'Ya hay una cuenta con ese correo. Prueba a iniciar sesión.', alias_unique_idx: 'Ese alias ya está en uso.', user_public_profiles_alias_check: 'El alias admite de 3 a 20 letras, números o guiones bajos.', 'Failed to fetch': 'No hay conexión con el servidor.', 'rate limit': 'Demasiados intentos. Espera unos minutos.',
}
export function humanError(e: unknown): string {
  const m = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String(e.message) : String(e)
  return Object.entries(MESSAGES).find(([k]) => m.includes(k))?.[1] ?? m
}
export async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await (await supabase()).rpc(fn, args)
  if (error) throw new Error(humanError(error))
  return data as T
}
export async function api(path: string, body: unknown, signal?: AbortSignal): Promise<Response> {
  const { data } = await (await supabase()).auth.getSession()
  if (!data.session) throw new Error('Inicia sesión para usar esta función.')
  return fetch(`/api/${path}`, { method: 'POST', signal, headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session.access_token}` }, body: JSON.stringify(body) })
}
