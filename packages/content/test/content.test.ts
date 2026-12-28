import { describe, expect, it } from 'vitest'
import { applyEvent, buildExercise, emptyProgress, examOf, findLesson, GENERATORS, grade, lessonsOf, localTutor, missionItems, missionsFor, refsOf, reviewSession, scoreEvent, stageUnlocked, unitPassed, XP, type Answer, type Exercise, type LearnEvent, type Progress } from '@qd/engines'
import { CONCEPT_NAMES, CURRICULUM as C, DOCS, LIBRARY, MISSIONS } from '../src'

const solve = (e: Exercise): Answer => (e.kind === 'choice' ? e.correct : e.kind === 'number' ? e.answer : e.kind === 'candles' ? e.correct : e.solution![0]!)
const at = Date.UTC(2026, 4, 6, 10), run = (p: Progress, ev: LearnEvent) => applyEvent(p, ev, scoreEvent(C, MISSIONS, ev, 'Europe/Madrid'), '')
describe('Currículo', () => {
  it('10 etapas, 3 unidades por etapa e ids únicos', () => {
    expect(C.map((s) => s.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); for (const s of C) expect(s.units).toHaveLength(3)
    const ids = lessonsOf(C).map((l) => l.id), us = C.flatMap((s) => s.units.map((u) => u.id)); expect(new Set(ids).size).toBe(60); expect(new Set(us).size).toBe(30)
  })
  it('todas las referencias existen y son resolubles', () => {
    for (const l of lessonsOf(C)) { expect(CONCEPT_NAMES[l.concept], l.concept).toBeTruthy(); expect(new Set(refsOf(l)).size).toBe(refsOf(l).length); for (const c of l.cards) if (c.demo) expect(GENERATORS[c.demo], c.demo).toBeTruthy(); for (const r of refsOf(l)) { const e = buildExercise(C, r, 5); expect(grade(e, solve(e)).ok, r).toBe(true) } }
    for (const k of LIBRARY) { if (k.drill) expect(GENERATORS[k.drill], k.drill).toBeTruthy(); if (k.lesson) expect(findLesson(C, k.lesson), k.lesson).toBeTruthy() }
    for (const m of MISSIONS) for (const e of missionItems(C, m, '2026-05-06')) expect(grade(e, solve(e)).ok).toBe(true)
  })
})
describe('Learning Engine', () => {
  it('no da XP dos veces por el mismo ejercicio ni por una lección sin resolver', () => {
    const l = C[0]!.units[0]!.lessons[0]!, ref = refsOf(l)[0]!, ex = buildExercise(C, ref, 3), ev: LearnEvent = { id: '1', type: 'exercise', ref, seed: 3, diff: 1, answer: solve(ex), lessonId: l.id, at }
    let r = run(emptyProgress(), ev); expect(r.gained).toBe(XP.exercise); r = run(r.progress, { ...ev, id: '2' }); expect(r.gained).toBe(0)
    expect(run(r.progress, { id: '3', type: 'lesson', lessonId: l.id, at }).gained).toBe(0)
    let p = r.progress; for (const q of refsOf(l)) p = run(p, { ...ev, id: q, ref: q, answer: solve(buildExercise(C, q, 3)) }).progress
    const done = run(p, { id: '4', type: 'lesson', lessonId: l.id, at }); expect(done.gained).toBe(XP.lesson); expect(done.progress.days).toEqual(['2026-05-06'])
  })
  it('el examen exige el 80 % y desbloquea la etapa siguiente', () => {
    let p = emptyProgress(); expect(stageUnlocked(C, p, C[1]!)).toBe(false)
    const u = C[0]!.units[0]!, exs = examOf(C, u.id, 9), bad = run(p, { id: 'x', type: 'exam', unitId: u.id, seed: 9, answers: exs.map(() => null), at }); expect(unitPassed(bad.progress, u.id)).toBe(false); expect(bad.gained).toBe(0)
    for (const q of C[0]!.units) p = run(p, { id: q.id, type: 'exam', unitId: q.id, seed: 9, answers: examOf(C, q.id, 9).map(solve), at }).progress
    expect(stageUnlocked(C, p, C[1]!)).toBe(true); expect(p.xp).toBe(3 * XP.exam)
  })
  it('los retos son los del día y el repaso prioriza lo que falla', () => {
    const m = missionsFor(MISSIONS, '2026-05-06'); expect(m).toHaveLength(4); expect(missionsFor(MISSIONS, '2026-05-06')).toEqual(m)
    const other = MISSIONS.find((x) => !m.includes(x))!; expect(() => scoreEvent(C, MISSIONS, { id: 'z', type: 'challenge', missionId: other.id, answers: [], at }, 'UTC')).toThrow()
    const p = emptyProgress(); p.lessons = { anatomia: '2026-05-01', soporte: '2026-05-01', 'uno-por-ciento': '2026-05-01' }; p.concepts = { soportes: { ok: 1, fail: 4, box: 0, due: '2026-05-01', recent: [false, false, true, false, false] } }
    expect(reviewSession(C, p, '2026-05-06', 1)[0]!.concept).toBe('soportes')
  })
})
describe('Tutor local', () => {
  it('explica, calcula, reconoce límites y no da señales', () => {
    expect(localTutor('¿Qué es el RSI?', DOCS).text).toContain('RSI'); expect(localTutor('tamaño de posición con 10.000, riesgo 1 %, entrada 100 y stop 98', DOCS).text).toContain('50,00')
    expect(localTutor('¿bitcoin va a subir mañana?', DOCS).text).toContain('No puedo'); expect(localTutor('receta de tortilla', DOCS).known).toBe(false); expect(localTutor('¿qué es un soporte?', DOCS).text).toMatch(/soporte/i)
  })
})
