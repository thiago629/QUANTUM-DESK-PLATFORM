import { CURRICULUM, MISSIONS } from '@qd/content'
import { applyEvent, emptyProgress, scoreEvent, type LearnEvent, type Progress, type Scored } from '@qd/engines'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, DAY = 864e5
const str = (x: unknown, n = 80): x is string => typeof x === 'string' && x.length <= n, fin = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
export function validEvent(e: unknown): e is LearnEvent {
  if (typeof e !== 'object' || !e) return false
  const v = e as Record<string, unknown>
  if (!str(v.id) || !UUID.test(v.id) || !fin(v.at) || (v.ms !== undefined && !fin(v.ms))) return false
  if (v.type === 'exercise') return str(v.ref) && fin(v.seed) && fin(v.diff) && (v.lessonId === undefined || str(v.lessonId))
  if (v.type === 'lesson') return str(v.lessonId)
  if (v.type === 'exam') return str(v.unitId) && fin(v.seed) && Array.isArray(v.answers) && v.answers.length <= 20
  return v.type === 'challenge' && str(v.missionId) && Array.isArray(v.answers) && v.answers.length <= 20
}
export interface Row extends Omit<Scored, 'requires' | 'items'> { id: string; ms: number; gained: number }
/** Vuelve a corregir cada evento con los mismos motores del cliente. Ignora lo que el navegador diga sobre puntos o aciertos. */
export function processEvents(state: Progress | null, events: unknown[], tz: string, now = Date.now()): { state: Progress; rows: Row[]; rejected: number } {
  let progress = state ?? emptyProgress(), rejected = 0; const rows: Row[] = []
  for (const raw of events) {
    if (!validEvent(raw)) { rejected++; continue }
    // Solo se admite hasta 3 días de retraso (trabajo sin conexión) y nunca el futuro. Un reto se puntúa en su propio día o no se puntúa.
    const at = raw.type === 'challenge' ? raw.at : Math.min(now, Math.max(raw.at, now - 3 * DAY)), ev = { ...raw, at, ms: Math.round(Math.min(6e5, Math.max(0, raw.ms ?? 0))) } as LearnEvent
    if (at > now + 3e5 || at < now - 8 * DAY) { rejected++; continue }
    try {
      const s = scoreEvent(CURRICULUM, MISSIONS, ev, tz), r = applyEvent(progress, ev, s, s.ref)
      progress = r.progress
      const { requires: _r, items: _i, ...rest } = s
      if (s.kind !== 'lesson' || progress.lessons[s.lessonId!]) rows.push({ ...rest, id: ev.id, ms: ev.ms ?? 0, gained: r.gained }); else rejected++
    } catch { rejected++ }
  }
  return { state: progress, rows, rejected }
}
