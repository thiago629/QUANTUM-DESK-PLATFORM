/** Tutor local — responde solo con la biblioteca y el motor matemático. No genera texto: si no lo sabe, lo dice. */
import { num } from '@qd/shared'
import { fibonacci, MathError, percentChange, positionSize, riskReward, type Calc } from './math'

export interface Doc { id: string; title: string; body: string; kind: 'concepto' | 'lección'; href: string }
export interface TutorReply { text: string; links: { title: string; href: string }[]; known: boolean }
const STOP = new Set('de la el los las un una unos unas y o en a que es por para con del al se lo como cual cuales mas me mi su sus esta este eso ese si no hay ser son explica explicame dime quiero saber significa sirve funciona hacer hago puedo trading'.split(' '))
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
export const tokens = (s: string) => norm(s).split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w)).map((w) => w.replace(/(es|s)$/, ''))
/** Acepta «10.000», «10,5» y «1 %». */
export const numbersIn = (s: string) => (s.match(/-?\d+(?:[.,]\d+)*/g) ?? []).map((x) => Number(/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(x) ? x.replace(/\./g, '').replace(',', '.') : x.replace(',', '.'))).filter(Number.isFinite)

export function search(q: string, docs: Doc[], n = 5): { doc: Doc; score: number }[] {
  const qs = [...new Set(tokens(q))]
  if (!qs.length) return []
  return docs.map((doc) => {
    const t = tokens(doc.title), b = tokens(doc.body)
    return { doc, score: qs.reduce((s, w) => s + (t.includes(w) ? 4 : t.some((x) => w.length > 3 && x.startsWith(w)) ? 2 : 0) + Math.min(2, b.filter((x) => x === w).length * 0.5), 0) / qs.length + (doc.kind === 'concepto' ? 0.1 : 0) }
  }).filter((x) => x.score > 0.4).sort((a, b) => b.score - a.score).slice(0, n)
}
const show = (title: string, c: Calc) => `**${title}: ${num(c.value)} ${c.unit}**\n\nFórmula: ${c.formula}\n\n${c.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}${c.extra ? '\n\n' + Object.entries(c.extra).map(([k, v]) => `${k}: ${v}`).join('\n') : ''}`
export function localTutor(q: string, docs: Doc[]): TutorReply {
  const t = norm(q), n = numbersIn(q), ok = (text: string): TutorReply => ({ text, links: [{ title: 'Abrir calculadoras', href: '/calculadoras' }], known: true })
  try {
    if (/tamano|posicion|lote/.test(t) && n.length >= 4) return ok(show('Tamaño de posición', positionSize(n[0]!, n[1]!, n[2]!, n[3]!)) + '\n\nHe leído los números en este orden: capital, riesgo %, entrada y stop.')
    if (/riesgo.*(beneficio|recompensa)|r:r|ratio/.test(t) && n.length >= 3) return ok(show('Riesgo/beneficio', riskReward(n[0]!, n[1]!, n[2]!)) + '\n\nHe leído los números en este orden: entrada, stop y objetivo.')
    if (/fibo/.test(t) && n.length >= 2) return ok(show('Retroceso de Fibonacci', fibonacci(n[0]!, n[1]!)))
    if (/porcentaje|variacion|%/.test(t) && n.length === 2) return ok(show('Variación', percentChange(n[0]!, n[1]!)))
  } catch (e) { if (e instanceof MathError) return ok(e.message); throw e }
  if (/(subira|bajara|va a subir|va a bajar|comprar ahora|vender ahora|debo comprar|debo vender|prediccion|senal)/.test(t)) return { known: true, links: [], text: 'No puedo decirte si un precio va a subir o bajar, ni darte señales. Nadie lo sabe con certeza.\n\nLo que sí podemos hacer es analizar un escenario: qué tendría que pasar para que tu idea fuese válida, dónde quedaría invalidada y cuánto arriesgarías.' }
  const hits = search(q, docs)
  if (!hits.length || hits[0]!.score < 1) return { known: false, links: hits.slice(0, 3).map((h) => ({ title: h.doc.title, href: h.doc.href })), text: 'No tengo información suficiente en la biblioteca para responder a eso con seguridad. Prueba con un concepto concreto, por ejemplo «RSI», «soporte» o «tamaño de posición».' }
  return { known: true, text: `**${hits[0]!.doc.title}**\n\n${hits[0]!.doc.body}`, links: hits.map((h) => ({ title: h.doc.title, href: h.doc.href })) }
}
