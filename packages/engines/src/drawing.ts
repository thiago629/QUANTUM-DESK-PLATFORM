/** Drawing Engine — geometría pura: cada dibujo se traduce a primitivas que sirven tanto para pintar como para seleccionar. */
import { num, type DrawKind, type Drawing, type Point } from '@qd/shared'
import { FIB_EXT, FIB_LEVELS, fibLevel } from './math'

export const TOOLS: Record<DrawKind, { name: string; points: number; info: string }> = {
  trend: { name: 'Línea de tendencia', points: 2, info: 'Une dos puntos' }, ray: { name: 'Rayo', points: 2, info: 'Se prolonga hacia un lado' },
  extended: { name: 'Línea extendida', points: 2, info: 'Se prolonga hacia ambos lados' }, hline: { name: 'Línea horizontal', points: 1, info: 'Marca un precio' },
  vline: { name: 'Línea vertical', points: 1, info: 'Marca un momento' }, rect: { name: 'Zona', points: 2, info: 'Rectángulo de precio y tiempo' },
  channel: { name: 'Canal paralelo', points: 3, info: 'Dos líneas paralelas' }, fib: { name: 'Fibonacci: retroceso', points: 2, info: 'Del inicio al final del impulso' },
  fibext: { name: 'Fibonacci: extensión', points: 3, info: 'Impulso y retroceso' }, fibfan: { name: 'Fibonacci: abanico', points: 2, info: 'Líneas desde el origen' },
  long: { name: 'Posición larga', points: 1, info: 'Entrada, objetivo y stop' }, short: { name: 'Posición corta', points: 1, info: 'Entrada, objetivo y stop' },
  measure: { name: 'Medir', points: 2, info: 'Distancia, porcentaje y tiempo' }, text: { name: 'Texto', points: 1, info: 'Anotación' },
  arrow: { name: 'Flecha', points: 2, info: 'Señala un punto' }, highlight: { name: 'Resaltador', points: 2, info: 'Subraya una zona' },
}
export interface Projection { x(t: number): number; y(p: number): number; w: number; h: number; barMs: number; decimals: number }
export type Prim =
  | { k: 'line'; x1: number; y1: number; x2: number; y2: number; dash?: boolean; color?: string; width?: number; alpha?: number; head?: boolean }
  | { k: 'rect'; x: number; y: number; w: number; h: number; color?: string; alpha: number; border?: boolean }
  | { k: 'label'; x: number; y: number; text: string; color?: string; box?: boolean; size?: number; align?: CanvasTextAlign }

const UP = '#1FC98B', DOWN = '#F0525F'
/** Prolonga el segmento a→b hasta los bordes del lienzo. */
function extend(x1: number, y1: number, x2: number, y2: number, w: number, both: boolean): [number, number, number, number] {
  if (Math.abs(x2 - x1) < 1e-6) return [x1, both ? -5000 : y1, x2, y2 >= y1 ? 5000 : -5000]
  const m = (y2 - y1) / (x2 - x1), far = x2 > x1 ? w + 50 : -50, near = x2 > x1 ? -50 : w + 50
  return [both ? near : x1, both ? y1 + (near - x1) * m : y1, far, y1 + (far - x1) * m]
}
export function duration(ms: number): string {
  const a = Math.abs(ms), d = Math.floor(a / 864e5), h = Math.floor((a % 864e5) / 36e5), m = Math.round((a % 36e5) / 6e4)
  return [d && `${d} d`, h && `${h} h`, !d && m && `${m} min`].filter(Boolean).join(' ') || '0 min'
}
/** Crea los puntos iniciales; las posiciones colocan objetivo y stop con relación 2:1. */
export function initialPoints(kind: DrawKind, p: Point, span: { price: number; time: number }): Point[] {
  if (kind !== 'long' && kind !== 'short') return [p]
  const d = kind === 'long' ? 1 : -1, t = p.t + span.time * 0.25
  return [p, { t, p: p.p + d * span.price * 0.16 }, { t, p: p.p - d * span.price * 0.08 }]
}
export function primitives(d: Drawing, pr: Projection): Prim[] {
  const P = d.pts.map((q) => ({ x: pr.x(q.t), y: pr.y(q.p) })), [a, b, c] = P, [qa, qb, qc] = d.pts, L = (x1: number, y1: number, x2: number, y2: number, o = {}): Prim => ({ k: 'line', x1, y1, x2, y2, ...o })
  if (!a || !qa) return []
  if (d.kind === 'hline') return [L(0, a.y, pr.w, a.y), { k: 'label', x: pr.w - 6, y: a.y - 7, text: num(qa.p, pr.decimals), align: 'right' }]
  if (d.kind === 'vline') return [L(a.x, 0, a.x, pr.h)]
  if (d.kind === 'text') return [{ k: 'label', x: a.x, y: a.y, text: d.text || 'Texto', box: true, size: 13 }]
  if (d.kind === 'long' || d.kind === 'short') {
    if (!b || !c || !qb || !qc) return []
    const w = Math.max(b.x - a.x, 40), risk = Math.abs(qa.p - qc.p), rr = risk ? Math.abs(qb.p - qa.p) / risk : 0, pc = (x: number) => `${num(((x - qa.p) / qa.p) * 100)} %`
    return [
      { k: 'rect', x: a.x, y: Math.min(a.y, b.y), w, h: Math.abs(b.y - a.y), color: UP, alpha: 0.16 }, { k: 'rect', x: a.x, y: Math.min(a.y, c.y), w, h: Math.abs(c.y - a.y), color: DOWN, alpha: 0.16 },
      L(a.x, a.y, a.x + w, a.y), L(a.x, b.y, a.x + w, b.y, { color: UP }), L(a.x, c.y, a.x + w, c.y, { color: DOWN }),
      { k: 'label', x: a.x + w / 2, y: b.y + (b.y < a.y ? -9 : 11), text: `Objetivo ${num(qb.p, pr.decimals)} (${pc(qb.p)})`, color: UP, align: 'center' },
      { k: 'label', x: a.x + w / 2, y: c.y + (c.y < a.y ? -9 : 11), text: `Stop ${num(qc.p, pr.decimals)} (${pc(qc.p)})`, color: DOWN, align: 'center' },
      { k: 'label', x: a.x + w / 2, y: a.y, text: `R:R 1:${num(rr)}`, box: true, align: 'center' },
    ]
  }
  if (!b || !qb) return []
  const x0 = Math.min(a.x, b.x), y0 = Math.min(a.y, b.y), w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y)
  switch (d.kind) {
    case 'trend': return [L(a.x, a.y, b.x, b.y)]
    case 'arrow': return [L(a.x, a.y, b.x, b.y, { head: true })]
    case 'ray': return [L(...extend(a.x, a.y, b.x, b.y, pr.w, false))]
    case 'extended': return [L(...extend(a.x, a.y, b.x, b.y, pr.w, true))]
    case 'rect': return [{ k: 'rect', x: x0, y: y0, w, h, alpha: 0.14, border: true }]
    case 'highlight': return [L(a.x, a.y, b.x, b.y, { width: 14 + d.width * 2, alpha: 0.3 })]
    case 'channel': {
      const off = c ? c.y - (a.y + ((b.y - a.y) * (c.x - a.x)) / (b.x - a.x || 1)) : 0
      return [L(a.x, a.y, b.x, b.y), L(a.x, a.y + off, b.x, b.y + off), L(a.x, a.y + off / 2, b.x, b.y + off / 2, { dash: true, alpha: 0.6 })]
    }
    case 'fib': return [L(a.x, a.y, b.x, b.y, { dash: true, alpha: 0.5 }), ...FIB_LEVELS.flatMap((l): Prim[] => {
      const p = fibLevel(qa.p, qb.p, l), y = pr.y(p), x2 = Math.max(a.x, b.x) + 60
      return [L(x0, y, x2, y, { alpha: l === 0.618 || l === 0.5 ? 1 : 0.65 }), { k: 'label', x: x0 - 5, y, text: `${num(l * 100, 1)} %  ${num(p, pr.decimals)}`, align: x0 > 130 ? 'right' : 'left' }]
    })]
    case 'fibext': {
      if (!c || !qc) return [L(a.x, a.y, b.x, b.y, { dash: true })]
      return [L(a.x, a.y, b.x, b.y, { dash: true, alpha: 0.5 }), L(b.x, b.y, c.x, c.y, { dash: true, alpha: 0.5 }), ...FIB_EXT.flatMap((l): Prim[] => {
        const p = qc.p + (qb.p - qa.p) * l, y = pr.y(p)
        return [L(c.x, y, c.x + 140, y, { alpha: 0.8 }), { k: 'label', x: c.x + 146, y, text: `${num(l * 100, 1)} %  ${num(p, pr.decimals)}`, align: 'left' }]
      })]
    }
    case 'fibfan': return [L(a.x, a.y, b.x, b.y), ...[0.382, 0.5, 0.618].flatMap((l): Prim[] => {
      const y = b.y + (a.y - b.y) * l
      return [L(...extend(a.x, a.y, b.x, y, pr.w, false), { alpha: 0.75 }), { k: 'label', x: b.x + 5, y, text: `${num(l * 100, 1)} %`, align: 'left' }]
    })]
    case 'measure': {
      const up = qb.p >= qa.p, col = up ? UP : DOWN, bars = Math.round((qb.t - qa.t) / pr.barMs)
      return [{ k: 'rect', x: x0, y: y0, w, h, color: col, alpha: 0.14, border: true }, L(a.x + (b.x - a.x) / 2, a.y, a.x + (b.x - a.x) / 2, b.y, { head: true, color: col }),
        { k: 'label', x: x0 + w / 2, y: up ? y0 - 14 : y0 + h + 14, text: `${num(qb.p - qa.p, pr.decimals)}  (${num(((qb.p - qa.p) / qa.p) * 100)} %)  ·  ${bars} velas  ·  ${duration(qb.t - qa.t)}`, box: true, align: 'center', color: col }]
    }
  }
  return []
}
function segDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number) {
  const dx = x2 - x1, dy = y2 - y1, u = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(px - x1 - u * dx, py - y1 - u * dy)
}
export const handles = (d: Drawing, pr: Projection) => d.pts.map((q) => ({ x: pr.x(q.t), y: pr.y(q.p) }))
export function hitTest(ds: Drawing[], pr: Projection, px: number, py: number, tol = 7): { id: string; handle: number } | null {
  for (let i = ds.length - 1; i >= 0; i--) {
    const d = ds[i]!, h = handles(d, pr).findIndex((q) => Math.hypot(q.x - px, q.y - py) <= tol + 3)
    if (h >= 0) return { id: d.id, handle: h }
    const hit = primitives(d, pr).some((s) => s.k === 'line' ? segDist(px, py, s.x1, s.y1, s.x2, s.y2) <= tol + (s.width ?? 0) / 2
      : s.k === 'rect' ? px >= s.x - tol && px <= s.x + s.w + tol && py >= s.y - tol && py <= s.y + s.h + tol
      : !!s.box && Math.abs(py - s.y) < 12 && px >= s.x - (s.align === 'center' ? s.text.length * 4 : 4) && px <= s.x + s.text.length * (s.align === 'center' ? 4 : 8))
    if (hit) return { id: d.id, handle: -1 }
  }
  return null
}
export function moveDrawing(d: Drawing, handle: number, dt: number, dp: number): Drawing {
  if (d.locked) return d
  const pts = d.pts.map((q, i) => (handle < 0 || i === handle ? { t: q.t + dt, p: q.p + dp } : q))
  if ((d.kind === 'long' || d.kind === 'short') && handle >= 0) {
    const s = d.kind === 'long' ? 1 : -1, [e, t, l] = pts as [Point, Point, Point], old = d.pts
    if (handle === 0 && ((t.p - e.p) * s <= 0 || (e.p - l.p) * s <= 0)) return d
    if (handle === 1) { if ((t.p - e.p) * s <= 0) return d; l.t = t.t }
    if (handle === 2) { if ((e.p - l.p) * s <= 0) return d; pts[1] = { ...old[1]!, t: l.t } }
  }
  return { ...d, pts }
}
/** Historial inmutable de dibujos: deshacer y rehacer. */
export class DrawingHistory {
  private past: Drawing[][] = []
  private future: Drawing[][] = []
  constructor(public current: Drawing[] = []) {}
  commit(next: Drawing[]) { this.past = [...this.past.slice(-99), this.current]; this.future = []; this.current = next }
  undo() { const p = this.past.pop(); if (p) { this.future.push(this.current); this.current = p } return this.current }
  redo() { const f = this.future.pop(); if (f) { this.past.push(this.current); this.current = f } return this.current }
  reset(ds: Drawing[]) { this.past = []; this.future = []; this.current = ds }
  get canUndo() { return this.past.length > 0 }
  get canRedo() { return this.future.length > 0 }
}
