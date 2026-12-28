/** Gamification Engine — XP, rachas, niveles e insignias. Las mismas reglas corren en cliente y servidor. */
import { addDays, weekStart } from '@qd/shared'

export const XP = { exercise: 10, review: 6, lesson: 20, exam: 60, daily: 30, weekly: 100 } as const
export const DAILY_XP_CAP = 600
export const REVIEW_PER_DAY = 25

export interface Level { level: number; into: number; need: number }
export function levelOf(xp: number): Level {
  let level = 1, need = 100, rest = Math.max(0, xp)
  while (rest >= need) { rest -= need; level++; need = Math.round(need * 1.18) }
  return { level, into: rest, need }
}
/** Racha: días consecutivos con práctica. Sigue viva hasta que termina el día siguiente al último practicado. */
export function streakOf(days: Iterable<string>, today: string): { current: number; best: number; doneToday: boolean } {
  const set = new Set(days), sorted = [...set].sort()
  let best = 0, run = 0, prev = ''
  for (const d of sorted) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d }
  let cur = 0, d = set.has(today) ? today : addDays(today, -1)
  while (set.has(d)) { cur++; d = addDays(d, -1) }
  return { current: cur, best, doneToday: set.has(today) }
}
export interface BadgeInput { xp: number; streak: number; lessons: number; exams: number; correct: number; drawings: number; trades: number; stagesDone: number; challenges: number }
export const BADGES: { id: string; name: string; info: string; test: (i: BadgeInput) => boolean }[] = [
  { id: 'primera-leccion', name: 'Primera lección', info: 'Completa una lección', test: (i) => i.lessons >= 1 },
  { id: 'racha-3', name: 'Constancia', info: 'Racha de 3 días', test: (i) => i.streak >= 3 },
  { id: 'racha-7', name: 'Semana perfecta', info: 'Racha de 7 días', test: (i) => i.streak >= 7 },
  { id: 'racha-30', name: 'Disciplina', info: 'Racha de 30 días', test: (i) => i.streak >= 30 },
  { id: 'cien-aciertos', name: 'Precisión', info: '100 respuestas correctas', test: (i) => i.correct >= 100 },
  { id: 'trazador', name: 'Trazador', info: '20 ejercicios de dibujo correctos', test: (i) => i.drawings >= 20 },
  { id: 'examen-1', name: 'Aprobado', info: 'Supera tu primer examen', test: (i) => i.exams >= 1 },
  { id: 'etapa-1', name: 'Primera etapa', info: 'Completa una etapa entera', test: (i) => i.stagesDone >= 1 },
  { id: 'etapa-5', name: 'Media academia', info: 'Completa cinco etapas', test: (i) => i.stagesDone >= 5 },
  { id: 'elite', name: 'Elite', info: 'Completa las diez etapas', test: (i) => i.stagesDone >= 10 },
  { id: 'simulador-10', name: 'Primeras operaciones', info: '10 operaciones simuladas cerradas', test: (i) => i.trades >= 10 },
  { id: 'retos-10', name: 'Misionero', info: 'Completa 10 retos', test: (i) => i.challenges >= 10 },
]
export const earnedBadges = (i: BadgeInput) => BADGES.filter((b) => b.test(i)).map((b) => b.id)
export const periodStart = (scope: 'weekly' | 'monthly', day: string) => (scope === 'weekly' ? weekStart(day) : `${day.slice(0, 7)}-01`)
