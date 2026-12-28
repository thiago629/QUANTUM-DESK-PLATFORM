/** Learning Engine — currículo, desbloqueos, exámenes, retos, repaso adaptativo y puntuación. */
import { addDays, dayKey, hash, rng, shuffle, weekStart } from '@qd/shared'
import { fromQuestion, generate, grade, type Answer, type Exercise, type Question } from './exercise'
import { DAILY_XP_CAP, REVIEW_PER_DAY, XP } from './gamification'

export interface Card { title: string; text: string; demo?: string }
export interface Lesson { id: string; name: string; concept: string; cards: Card[]; questions: Question[]; drills: string[] }
export interface Unit { id: string; name: string; lessons: Lesson[] }
export interface Stage { id: string; n: number; name: string; info: string; units: Unit[] }
export type Curriculum = Stage[]
export interface Mission { id: string; name: string; info: string; items: string[]; period: 'daily' | 'weekly' }

interface Ev { id: string; at: number; ms?: number }
export type LearnEvent =
  | (Ev & { type: 'exercise'; ref: string; seed: number; diff: number; answer: Answer | null; lessonId?: string })
  | (Ev & { type: 'lesson'; lessonId: string })
  | (Ev & { type: 'exam'; unitId: string; seed: number; answers: (Answer | null)[] })
  | (Ev & { type: 'challenge'; missionId: string; answers: (Answer | null)[] })
export interface Scored { ok: boolean; concept: string; ref: string; key: string | null; xp: number; day: string; kind: LearnEvent['type']; requires?: string[]; lessonId?: string; unitId?: string; items?: { ref: string; concept: string; ok: boolean }[]; score?: number; drawing?: boolean }

export const lessonsOf = (c: Curriculum) => c.flatMap((s) => s.units.flatMap((u) => u.lessons))
export const refsOf = (l: Lesson) => [...l.questions.map((_, i) => `q:${l.id}:${i}`), ...l.drills.map((d) => `g:${d}`)]
export const findUnit = (c: Curriculum, id: string) => c.flatMap((s) => s.units.map((u) => ({ stage: s, unit: u }))).find((x) => x.unit.id === id)
export const findLesson = (c: Curriculum, id: string) => c.flatMap((s) => s.units.flatMap((u) => u.lessons.map((l) => ({ stage: s, unit: u, lesson: l })))).find((x) => x.lesson.id === id)

export function buildExercise(c: Curriculum, ref: string, seed: number, diff = 1): Exercise {
  const [t, a = '', i] = ref.split(':')
  if (t === 'g') return generate(a, seed, diff)
  const f = findLesson(c, a), q = f?.lesson.questions[Number(i)]
  if (t !== 'q' || !f || !q) throw new Error(`Ejercicio desconocido: ${ref}`)
  return fromQuestion(ref, f.lesson.concept, q, seed)
}
export const EXAM_PASS = 0.8
/** Preguntas del examen de unidad: dependen solo del seed, así el servidor puede recalcularlas. */
export function examOf(c: Curriculum, unitId: string, seed: number): Exercise[] {
  const u = findUnit(c, unitId)
  if (!u) throw new Error('Unidad desconocida')
  const refs = [...new Set(u.unit.lessons.flatMap(refsOf))], diff = Math.min(3, 1 + Math.floor(u.stage.n / 4))
  return shuffle(rng(seed), refs).slice(0, 8).map((r, i) => buildExercise(c, r, hash(`${seed}:${i}:${r}`), diff))
}
export function missionsFor(pool: Mission[], day: string): Mission[] {
  const d = pool.filter((m) => m.period === 'daily'), w = pool.filter((m) => m.period === 'weekly'), wk = weekStart(day)
  return [...shuffle(rng(hash(day)), d).slice(0, 3), ...shuffle(rng(hash(wk)), w).slice(0, 1)]
}
export const missionPeriod = (m: Mission, day: string) => (m.period === 'daily' ? day : weekStart(day))
export const missionItems = (c: Curriculum, m: Mission, day: string) => m.items.map((r, i) => buildExercise(c, r, hash(`${m.id}:${missionPeriod(m, day)}:${i}`), 2))

/** Corrige un evento y calcula XP. Es la única fuente de puntuación: la usan el modo local y la API del servidor. */
export function scoreEvent(c: Curriculum, pool: Mission[], ev: LearnEvent, tz: string): Scored {
  const day = dayKey(ev.at, tz)
  if (ev.type === 'exercise') {
    const ex = buildExercise(c, ev.ref, ev.seed, ev.diff), { ok } = grade(ex, ev.answer)
    const inLesson = ev.lessonId ? refsOf(findLesson(c, ev.lessonId)?.lesson ?? { id: '', name: '', concept: '', cards: [], questions: [], drills: [] }).includes(ev.ref) : false
    return { ok, concept: ex.concept, ref: ev.ref, kind: ev.type, day, lessonId: inLesson ? ev.lessonId : undefined, drawing: ex.kind === 'draw', xp: ok ? (inLesson ? XP.exercise : XP.review) : 0, key: ok ? (inLesson ? `ex:${ev.lessonId}:${ev.ref}` : `rv:${day}:${ev.ref}:${ev.seed}`) : null }
  }
  if (ev.type === 'lesson') {
    const f = findLesson(c, ev.lessonId)
    if (!f) throw new Error('Lección desconocida')
    return { ok: true, concept: f.lesson.concept, ref: ev.lessonId, kind: ev.type, day, lessonId: ev.lessonId, xp: XP.lesson, key: `ls:${ev.lessonId}`, requires: refsOf(f.lesson) }
  }
  const m = ev.type === 'challenge' ? missionsFor(pool, day).find((x) => x.id === ev.missionId) : undefined
  if (ev.type === 'challenge' && !m) throw new Error('Este reto ya no está disponible.')
  const exs = ev.type === 'exam' ? examOf(c, ev.unitId, ev.seed) : missionItems(c, m!, day)
  const items = exs.map((x, i) => ({ ref: x.ref, concept: x.concept, ok: grade(x, ev.answers[i]).ok })), score = items.filter((x) => x.ok).length / items.length, ok = score >= EXAM_PASS
  const drawing = exs.some((x) => x.kind === 'draw')
  if (ev.type === 'exam') return { ok, score, items, drawing, concept: 'examen', ref: ev.unitId, unitId: ev.unitId, kind: ev.type, day, xp: ok ? XP.exam : 0, key: ok ? `em:${ev.unitId}` : null }
  return { ok, score, items, drawing, concept: 'reto', ref: m!.id, kind: ev.type, day, xp: ok ? XP[m!.period] : 0, key: ok ? `ch:${missionPeriod(m!, day)}:${m!.id}` : null }
}

// ───── Progreso ─────
export interface ConceptStat { ok: number; fail: number; box: number; due: string; recent: boolean[] }
export interface Progress {
  xp: number; ledger: Record<string, { xp: number; day: string }>; lessons: Record<string, string>; exams: Record<string, number>; passed: Record<string, string[]>
  concepts: Record<string, ConceptStat>; days: string[]; seconds: Record<string, number>; correct: number; wrong: number; drawings: number; challenges: number; log: { at: number; text: string; ok: boolean; xp: number }[]
}
export const emptyProgress = (): Progress => ({ xp: 0, ledger: {}, lessons: {}, exams: {}, passed: {}, concepts: {}, days: [], seconds: {}, correct: 0, wrong: 0, drawings: 0, challenges: 0, log: [] })
const BOX_DAYS = [0, 1, 2, 4, 8, 16]
function learnConcept(p: Progress, concept: string, ok: boolean, day: string) {
  const s = p.concepts[concept] ?? { ok: 0, fail: 0, box: 0, due: day, recent: [] }, box = ok ? Math.min(5, s.due <= day ? s.box + 1 : s.box) : 0
  p.concepts[concept] = { ok: s.ok + +ok, fail: s.fail + +!ok, box, due: addDays(day, BOX_DAYS[box]!), recent: [...s.recent.slice(-9), ok] }
  if (ok) p.correct++; else p.wrong++
}
/** Aplica un evento ya puntuado. Idempotente por clave: repetir una respuesta no da XP dos veces. */
export function applyEvent(prev: Progress, ev: LearnEvent, s: Scored, label: string): { progress: Progress; gained: number } {
  const p = structuredClone(prev)
  if (s.kind === 'lesson' && !s.requires!.every((r) => p.passed[s.lessonId!]?.includes(r))) return { progress: prev, gained: 0 }
  if (s.items) for (const i of s.items) learnConcept(p, i.concept, i.ok, s.day)
  else if (s.kind === 'exercise') learnConcept(p, s.concept, s.ok, s.day)
  if (s.drawing && s.ok) p.drawings++
  if (s.kind === 'exercise' && s.ok && s.lessonId) p.passed[s.lessonId] = [...new Set([...(p.passed[s.lessonId] ?? []), s.ref])]
  if (s.kind === 'lesson') p.lessons[s.lessonId!] ??= s.day
  if (s.kind === 'exam') p.exams[s.unitId!] = Math.max(p.exams[s.unitId!] ?? 0, s.score!)
  let gained = 0
  if (s.key && !p.ledger[s.key]) {
    const today = Object.entries(p.ledger).filter(([, v]) => v.day === s.day), used = today.reduce((a, [, v]) => a + v.xp, 0), reviews = today.filter(([k]) => k.startsWith('rv:')).length
    gained = s.key.startsWith('rv:') && reviews >= REVIEW_PER_DAY ? 0 : Math.min(s.xp, Math.max(0, DAILY_XP_CAP - used))
    p.ledger[s.key] = { xp: gained, day: s.day }; p.xp += gained
    if (s.kind === 'challenge') p.challenges++
  }
  if (!p.days.includes(s.day)) p.days = [...p.days, s.day].sort()
  p.seconds[s.day] = (p.seconds[s.day] ?? 0) + Math.min(600, Math.round((ev.ms ?? 0) / 1000))
  if (s.kind !== 'exercise' || !s.lessonId) p.log = [{ at: ev.at, text: label, ok: s.ok, xp: gained }, ...p.log].slice(0, 100)
  return { progress: p, gained }
}
export const accuracy = (s?: ConceptStat) => (s && s.recent.length ? s.recent.filter(Boolean).length / s.recent.length : 0)
export const difficultyFor = (p: Progress, concept: string) => { const s = p.concepts[concept]; return !s || s.recent.length < 5 ? 1 : accuracy(s) >= 0.9 ? 3 : accuracy(s) >= 0.7 ? 2 : 1 }
export const unitPassed = (p: Progress, unitId: string) => (p.exams[unitId] ?? 0) >= EXAM_PASS
export const stageDone = (p: Progress, s: Stage) => s.units.every((u) => unitPassed(p, u.id))
export const stageUnlocked = (c: Curriculum, p: Progress, s: Stage) => s.n === 1 || stageDone(p, c[s.n - 2]!)
export function nextLesson(c: Curriculum, p: Progress) {
  for (const s of c) if (stageUnlocked(c, p, s)) for (const u of s.units) if (!unitPassed(p, u.id)) { const l = u.lessons.find((x) => !p.lessons[x.id]); return { stage: s, unit: u, lesson: l ?? null } }
  return null
}
export const dueConcepts = (p: Progress, day: string) => Object.entries(p.concepts).filter(([, s]) => s.due <= day || accuracy(s) < 0.7).sort((a, b) => accuracy(a[1]) - accuracy(b[1]) || a[1].box - b[1].box).map(([k]) => k)
/** Conceptos con menos del 70 % de aciertos recientes. */
export const weakList = (p: Progress) => Object.entries(p.concepts).filter(([, s]) => s.recent.length >= 3 && accuracy(s) < 0.7).map(([k]) => k)
/** Repaso: prioriza conceptos flojos o vencidos y solo usa ejercicios de lecciones ya vistas. */
export function reviewSession(c: Curriculum, p: Progress, day: string, seed: number, n = 8): Exercise[] {
  const seen = lessonsOf(c).filter((l) => p.lessons[l.id] || p.passed[l.id]), base = seen.length ? seen : c[0]!.units[0]!.lessons, weak = dueConcepts(p, day), r = rng(seed)
  const all = shuffle(r, [...new Set(base.flatMap(refsOf))].map((ref, i) => buildExercise(c, ref, hash(`${seed}:${i}`))))
  const rank = (e: Exercise) => { const k = weak.indexOf(e.concept); return k < 0 ? 99 : k }
  return all.sort((a, b) => rank(a) - rank(b)).slice(0, n).map((e) => buildExercise(c, e.ref, e.seed, difficultyFor(p, e.concept)))
}
