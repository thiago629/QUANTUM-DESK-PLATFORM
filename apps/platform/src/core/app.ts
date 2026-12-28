/** Quantum Core — estado de la aplicación, eventos de aprendizaje, documentos y sincronización. */
import { CURRICULUM, MISSIONS, CONCEPT_NAMES } from '@qd/content'
import { applyEvent, earnedBadges, emptyProgress, findLesson, findUnit, scoreEvent, stageDone, streakOf, type LearnEvent, type Progress, type Scored, type SimTrade } from '@qd/engines'
import { dayKey, deviceTz, uid, type Drawing, type IndicatorConfig, type Role, type Timeframe } from '@qd/shared'
import { api, hasBackend, humanError, rpc, supabase } from '../services/backend'
import { load, save, wipe } from '../services/db'
import { createStore } from './store'

export const COLLECTIONS = ['user_drawings', 'chart_layouts', 'simulator_accounts', 'simulator_trades', 'journals', 'ai_conversations', 'saved_content'] as const
export type Collection = (typeof COLLECTIONS)[number]
export interface Doc<T = unknown> { id: string; data: T; updated_at: number; deleted: boolean; dirty: boolean }
export interface Layout { name: string; symbol: string; tf: Timeframe; type: 'candles' | 'bars' | 'line'; indicators: IndicatorConfig[]; drawings: Drawing[]; template?: boolean }
export interface PublicProfile { alias: string; avatar: number; participates: boolean; show_streak: boolean; show_badges: boolean; show_progress: boolean }
export interface AppState {
  ready: boolean; user: { id: string; email: string } | null; role: Role; name: string; tz: string; pub: PublicProfile | null; progress: Progress; queue: LearnEvent[]
  docs: Record<Collection, Record<string, Doc>>; online: boolean; sync: 'idle' | 'busy' | 'error'; syncError: string; lastSync: number; onboarded: boolean; features: Record<string, boolean>; notice: string
  toasts: { id: string; text: string; tone: 'ok' | 'error' | 'xp' }[]; updateReady: (() => void) | null
}
const emptyDocs = () => Object.fromEntries(COLLECTIONS.map((c) => [c, {}])) as AppState['docs']
export const app = createStore<AppState>({
  ready: false, user: null, role: 'user', name: '', tz: deviceTz(), pub: null, progress: emptyProgress(), queue: [], docs: emptyDocs(), online: navigator.onLine, sync: 'idle', syncError: '', lastSync: 0, onboarded: false,
  features: { ai: true, ranking: true, challenges: true }, notice: '', toasts: [], updateReady: null,
})
const ns = () => app.get().user?.id ?? 'guest', persist = (k: string, v: unknown) => save(`${ns()}:${k}`, v)

// ── Avisos ──
export function toast(text: string, tone: 'ok' | 'error' | 'xp' = 'ok') {
  const id = uid(); app.set((s) => ({ toasts: [...s.toasts.slice(-2), { id, text, tone }] }))
  setTimeout(() => app.set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), tone === 'error' ? 6000 : 3200)
}
export const fail = (e: unknown) => toast(humanError(e), 'error')

// ── Selectores ──
export const today = () => dayKey(Date.now(), app.get().tz)
export const streak = (p: Progress, tz: string) => streakOf(p.days, dayKey(Date.now(), tz))
export const badgesOf = (s: AppState) => earnedBadges({ xp: s.progress.xp, streak: streak(s.progress, s.tz).best, lessons: Object.keys(s.progress.lessons).length, exams: Object.values(s.progress.exams).filter((x) => x >= 0.8).length, correct: s.progress.correct, drawings: s.progress.drawings, trades: live<SimTrade>(s, 'simulator_trades').length, stagesDone: CURRICULUM.filter((x) => stageDone(s.progress, x)).length, challenges: s.progress.challenges })
export const live = <T,>(s: AppState, c: Collection): Doc<T>[] => (Object.values(s.docs[c]) as Doc<T>[]).filter((d) => !d.deleted).sort((a, b) => b.updated_at - a.updated_at)

// ── Aprendizaje ──
function labelOf(ev: LearnEvent, s: Scored): string {
  if (ev.type === 'lesson') return `Lección: ${findLesson(CURRICULUM, ev.lessonId)?.lesson.name}`
  if (ev.type === 'exam') return `Examen: ${findUnit(CURRICULUM, ev.unitId)?.unit.name} (${Math.round((s.score ?? 0) * 100)} %)`
  if (ev.type === 'challenge') return `Reto: ${MISSIONS.find((m) => m.id === ev.missionId)?.name}`
  return `Repaso: ${CONCEPT_NAMES[s.concept] ?? s.concept}`
}
export type NewEvent = LearnEvent extends infer E ? (E extends LearnEvent ? Omit<E, 'id' | 'at'> : never) : never
export function submit(input: NewEvent): { scored: Scored; gained: number } {
  const s = app.get(), ev = { ...input, id: uid(), at: Date.now() } as LearnEvent, scored = scoreEvent(CURRICULUM, MISSIONS, ev, s.tz), before = badgesOf(s)
  const { progress, gained } = applyEvent(s.progress, ev, scored, labelOf(ev, scored)), queue = [...s.queue, ev]
  app.set({ progress, queue }); void persist('progress', progress); void persist('queue', queue)
  const fresh = badgesOf(app.get()).filter((b) => !before.includes(b))
  if (fresh.length) toast(fresh.length === 1 ? 'Has desbloqueado una insignia nueva' : `Has desbloqueado ${fresh.length} insignias`, 'xp')
  scheduleSync(); return { scored, gained }
}

// ── Documentos ──
export function putDoc<T>(c: Collection, id: string, data: T) {
  app.set((s) => ({ docs: { ...s.docs, [c]: { ...s.docs[c], [id]: { id, data, updated_at: Date.now(), deleted: false, dirty: true } } } })); void persist(`docs:${c}`, app.get().docs[c]); scheduleSync()
}
export function dropDoc(c: Collection, id: string) {
  const d = app.get().docs[c][id]; if (!d) return
  app.set((s) => ({ docs: { ...s.docs, [c]: { ...s.docs[c], [id]: { ...d, data: {}, updated_at: Date.now(), deleted: true, dirty: true } } } })); void persist(`docs:${c}`, app.get().docs[c]); scheduleSync()
}

// ── Quantum Sync ──
let timer = 0
export function scheduleSync(ms = 1500) { if (!hasBackend || !app.get().user) return; clearTimeout(timer); timer = window.setTimeout(() => void syncNow(), ms) }
let running: Promise<void> | null = null
export const syncNow = (): Promise<void> => (running ??= doSync().finally(() => { running = null }))
async function doSync() {
  const me = app.get().user
  if (!me || !navigator.onLine) return
  app.set({ sync: 'busy' })
  try {
    const sb = await supabase()
    // 1. Eventos de aprendizaje: el servidor los vuelve a corregir y decide la XP.
    while (app.get().queue.length) {
      const batch = app.get().queue.slice(0, 40), res = await api('progress', { events: batch, tz: app.get().tz })
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? 'El servidor no pudo guardar tu progreso.')
      const { state } = (await res.json()) as { state: Progress }, sent = new Set(batch.map((e) => e.id)), queue = app.get().queue.filter((e) => !sent.has(e.id))
      app.set(queue.length ? { queue } : { queue, progress: state }); await persist('queue', queue); await persist('progress', app.get().progress)
    }
    const { data: st, error: e1 } = await sb.from('user_stats').select('state').maybeSingle(); if (e1) throw e1
    if (st?.state && !app.get().queue.length) { app.set({ progress: st.state as Progress }); await persist('progress', st.state) }
    // 2. Documentos: se envían los cambios y se reciben los nuevos; gana la última escritura.
    const since = await load<Record<string, string>>(`${me.id}:cursor`, {})
    await Promise.all(COLLECTIONS.map(async (c) => {
      const dirty = Object.values(app.get().docs[c]).filter((d) => d.dirty)
      for (let i = 0; i < dirty.length; i += 50) { const { error } = await sb.from(c).upsert(dirty.slice(i, i + 50).map((d) => ({ user_id: me.id, id: d.id, data: d.data, updated_at: d.updated_at, deleted: d.deleted }))); if (error) throw error }
      const { data, error } = await sb.from(c).select('id,data,updated_at,deleted,server_at').gt('server_at', since[c] ?? '1970-01-01').order('server_at').limit(1000); if (error) throw error
      const cur = { ...app.get().docs[c] }
      for (const d of dirty) if (cur[d.id]?.updated_at === d.updated_at) cur[d.id] = { ...d, dirty: false }
      for (const r of data) { if (!cur[r.id] || r.updated_at > cur[r.id]!.updated_at) cur[r.id] = { id: r.id, data: r.data, updated_at: r.updated_at, deleted: r.deleted, dirty: false }; since[c] = r.server_at }
      app.set((s) => ({ docs: { ...s.docs, [c]: cur } })); await persist(`docs:${c}`, cur)
    }))
    await persist('cursor', since); app.set({ sync: 'idle', syncError: '', lastSync: Date.now() })
  } catch (e) { app.set({ sync: 'error', syncError: humanError(e) }) }
}

// ── Sesión ──
async function hydrate(user: AppState['user']) {
  const k = user?.id ?? 'guest', [progress, queue, prefs, ...ds] = await Promise.all([load(`${k}:progress`, emptyProgress()), load<LearnEvent[]>(`${k}:queue`, []), load(`${k}:prefs`, { name: '', tz: deviceTz(), onboarded: false }), ...COLLECTIONS.map((c) => load<Record<string, Doc>>(`${k}:docs:${c}`, {}))])
  app.set({ user, progress, queue, ...prefs, docs: Object.fromEntries(COLLECTIONS.map((c, i) => [c, ds[i]!])) as AppState['docs'], role: 'user', pub: null, lastSync: 0, sync: 'idle' })
}
/** Al entrar por primera vez, lo hecho como invitado pasa a la cuenta. */
async function adoptGuest(id: string) {
  const [q, own] = await Promise.all([load<LearnEvent[]>('guest:queue', []), load<LearnEvent[]>(`${id}:queue`, [])])
  if (q.length) await save(`${id}:queue`, [...own, ...q])
  for (const c of COLLECTIONS) { const [g, mine] = await Promise.all([load<Record<string, Doc>>(`guest:docs:${c}`, {}), load<Record<string, Doc>>(`${id}:docs:${c}`, {})]); if (Object.keys(g).length) await save(`${id}:docs:${c}`, { ...Object.fromEntries(Object.entries(g).map(([k, d]) => [k, { ...d, dirty: true }])), ...mine }) }
  const prefs = await load<object | null>('guest:prefs', null); if (prefs && !(await load(`${id}:prefs`, null))) await save(`${id}:prefs`, prefs)
  await wipe('guest:')
}
export async function loadAccount() {
  const me = app.get().user; if (!me) return
  const sb = await supabase(), [p, r, u, a] = await Promise.all([sb.from('profiles').select('display_name,tz').maybeSingle(), sb.from('user_roles').select('role').maybeSingle(), sb.from('user_public_profiles').select('alias,avatar,participates,show_streak,show_badges,show_progress').maybeSingle(), sb.from('app_settings').select('key,value')])
  const set = Object.fromEntries((a.data ?? []).map((x) => [x.key, x.value]))
  app.set((s) => ({ role: (r.data?.role as Role) ?? 'user', pub: (u.data as PublicProfile) ?? null, name: p.data?.display_name || s.name, features: { ...s.features, ...(set.features ?? {}) }, notice: typeof set.notice === 'string' ? set.notice : '' }))
  const { name, tz, onboarded } = app.get(); void persist('prefs', { name, tz, onboarded })
  if (p.data && (p.data.tz !== tz || p.data.display_name !== name)) await sb.from('profiles').update({ tz, display_name: name }).eq('user_id', me.id)
}
export function setPrefs(p: { name?: string; tz?: string; onboarded?: boolean }) {
  app.set(p); const { name, tz, onboarded, user } = app.get(); void persist('prefs', { name, tz, onboarded })
  if (user && (p.name !== undefined || p.tz)) void supabase().then((sb) => sb.from('profiles').update({ display_name: name, tz }).eq('user_id', user.id))
}
export async function boot() {
  addEventListener('online', () => { app.set({ online: true }); scheduleSync(200) }); addEventListener('offline', () => app.set({ online: false }))
  if (hasBackend) {
    const sb = await supabase(), { data } = await sb.auth.getSession(), start = async (u: { id: string; email?: string } | null) => {
      if (u) await adoptGuest(u.id)
      await hydrate(u ? { id: u.id, email: u.email ?? '' } : null)
      if (u) { await loadAccount().catch(() => undefined); void syncNow() }
    }
    await start(data.session?.user ?? null).catch(() => hydrate(null))
    sb.auth.onAuthStateChange((_e, s) => { if ((s?.user.id ?? null) !== (app.get().user?.id ?? null)) setTimeout(() => void start(s?.user ?? null), 0) })
    presence(); setInterval(() => scheduleSync(0), 120000)
  } else await hydrate(null)
  app.set({ ready: true })
}
/** Presencia: solo se envía señal si la pestaña está visible y hubo interacción en los últimos 2 minutos. */
function presence() {
  let last = Date.now(); for (const e of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(e, () => { last = Date.now() }, { passive: true })
  const beat = () => { if (app.get().user && document.visibilityState === 'visible' && navigator.onLine && Date.now() - last < 120000) void rpc('heartbeat').catch(() => undefined) }
  setTimeout(beat, 3000); setInterval(beat, 60000)
}
export function reportError(e: unknown, path = location.pathname) {
  const err = e instanceof Error ? e : new Error(String(e)); console.error(err)
  if (app.get().user) void rpc('log_client_error', { p_message: err.message, p_stack: err.stack ?? '', p_path: path, p_version: __APP_VERSION__ }).catch(() => undefined)
}
export async function clearLocal() { await wipe(`${ns()}:`); await hydrate(app.get().user) }
export function exportData() {
  const { user, name, tz, pub, progress, docs, queue } = app.get(), blob = new Blob([JSON.stringify({ exportado: new Date().toISOString(), cuenta: user, nombre: name, zonaHoraria: tz, perfilPublico: pub, progreso: progress, pendienteDeEnviar: queue, documentos: docs }, null, 2)], { type: 'application/json' }), a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = `quantum-desk-${today()}.json`; a.click(); URL.revokeObjectURL(a.href)
}
