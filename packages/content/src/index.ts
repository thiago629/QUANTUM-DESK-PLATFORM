import type { Curriculum, Doc } from '@qd/engines'
import { lessonsOf } from '@qd/engines'
import { LIBRARY } from './library'
import { stages1to5 } from './stages-1-5'
import { stages6to10 } from './stages-6-10'
export const CURRICULUM: Curriculum = [...stages1to5, ...stages6to10]
export * from './library'
export * from './missions'
/** Documentos que consulta el tutor local y que se envían como contexto a la IA. */
export const DOCS: Doc[] = [
  ...LIBRARY.map((c): Doc => ({ id: c.id, title: c.title, body: c.body, kind: 'concepto', href: `/biblioteca/${c.id}` })),
  ...lessonsOf(CURRICULUM).map((l): Doc => ({ id: l.id, title: l.name, body: l.cards.map((c) => c.text).join(' '), kind: 'lección', href: `/leccion/${l.id}` })),
]
