import type { Card, Lesson, Question, Unit } from '@qd/engines'
/** Formato compacto de contenido. En cada pregunta, la primera opción es la correcta (el motor las baraja). */
type Q = [q: string, good: string, bad1: string, bad2: string, explain: string]
type C = [title: string, text: string, demo?: string]
export const L = (id: string, name: string, concept: string, cards: C[], qs: Q[], drills: string): Lesson => ({
  id, name, concept,
  cards: cards.map(([title, text, demo]): Card => ({ title, text, demo })),
  questions: qs.map(([q, a, b, c, explain]): Question => ({ q, options: [a, b, c], explain })),
  drills: drills ? drills.split(' ') : [],
})
export const U = (id: string, name: string, ...lessons: Lesson[]): Unit => ({ id, name, lessons })
