import { CURRICULUM } from '@qd/content'
import { buildExercise, refsOf, XP, type Answer, type Exercise } from '@qd/engines'
import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { handler, json } from './lib'
import { processEvents } from './score'
const l = CURRICULUM[0]!.units[0]!.lessons[0]!, refs = refsOf(l), now = Date.UTC(2026, 4, 6, 12), solve = (e: Exercise): Answer => (e.kind === 'choice' ? e.correct : e.kind === 'number' ? e.answer : e.kind === 'candles' ? e.correct : e.solution![0]!)
const ev = (ref: string, o = {}) => ({ id: randomUUID(), type: 'exercise', ref, seed: 4, diff: 1, lessonId: l.id, answer: 'answer' in o ? 0 : solve(buildExercise(CURRICULUM, ref, 4)), at: now, ...o })
describe('Puntuación en servidor', () => {
  it('recalcula y no acepta puntos enviados por el navegador', () => {
    const r = processEvents(null, [ev(refs[0]!, { xp: 9999, ok: true, answer: 99 }), ev(refs[1]!, { xp: 9999 })], 'UTC', now); expect(r.state.xp).toBe(XP.exercise); expect(r.rows.map((x) => x.gained)).toEqual([0, XP.exercise])
  })
  it('rechaza eventos falsos: futuro, lección sin hacer, formato y referencias inventadas', () => {
    const r = processEvents(null, [ev(refs[0]!, { at: now + 864e6 }), { id: randomUUID(), type: 'lesson', lessonId: l.id, at: now }, { type: 'exercise' }, null, ev('g:constructor', { answer: 0 }), ev('q:nada:0', { answer: 0 })], 'UTC', now)
    expect(r.state.xp).toBeLessThanOrEqual(XP.exercise); expect(r.rows.every((x) => x.day <= '2026-05-06')).toBe(true); expect(r.rejected).toBeGreaterThanOrEqual(5)
  })
  it('guarda el tiempo como milisegundos enteros, que es lo que admite la base de datos', () => expect(processEvents(null, [ev(refs[0]!, { ms: 400.6 })], 'UTC', now).rows[0]!.ms).toBe(401))
  it('repetir ejercicios de repaso tiene límite diario', () => { const many = Array.from({ length: 60 }, (_, i) => ev('g:rr', { lessonId: undefined, seed: i, answer: solve(buildExercise(CURRICULUM, 'g:rr', i)) })); expect(processEvents(null, many, 'UTC', now).state.xp).toBe(25 * XP.review) })
  it('no filtra errores internos y exige mismo origen', async () => {
    const h = handler('POST', async () => { throw new Error('secreto interno') }), r = await h(new Request('http://app.test/api/x', { method: 'POST', headers: { host: 'app.test' } })); expect(r.status).toBe(500); expect(await r.text()).not.toContain('secreto')
    expect((await handler('POST', async () => json({}))(new Request('http://app.test/api/x', { method: 'POST', headers: { host: 'app.test', origin: 'https://malo.test' } }))).status).toBe(403)
  })
})
