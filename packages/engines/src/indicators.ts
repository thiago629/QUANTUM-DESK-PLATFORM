/** Indicator Engine — series alineadas con las velas; `null` mientras no hay datos suficientes. */
import type { Candle, IndicatorConfig, IndicatorKind } from '@qd/shared'
import { mean } from './math'
export type Series = (number | null)[]

export function sma(xs: number[], n: number): Series {
  let sum = 0
  return xs.map((x, i) => { sum += x; if (i >= n) sum -= xs[i - n]!; return i >= n - 1 ? sum / n : null })
}
export function ema(xs: number[], n: number): Series {
  const k = 2 / (n + 1); let prev: number | null = null
  return xs.map((x, i) => {
    if (i < n - 1) return null
    prev = prev === null ? mean(xs.slice(0, n)) : x * k + prev * (1 - k)
    return prev
  })
}
export function bollinger(xs: number[], n: number, k: number) {
  const mid = sma(xs, n)
  const dev = mid.map((m, i) => (m === null ? null : Math.sqrt(xs.slice(i - n + 1, i + 1).reduce((a, x) => a + (x - m) ** 2, 0) / n)))
  return { mid, up: mid.map((m, i) => (m === null ? null : m + k * dev[i]!)), low: mid.map((m, i) => (m === null ? null : m - k * dev[i]!)) }
}
/** RSI con suavizado de Wilder. */
export function rsi(xs: number[], n: number): Series {
  let g = 0, l = 0
  return xs.map((x, i) => {
    if (i === 0) return null
    const d = x - xs[i - 1]!, up = Math.max(d, 0), dn = Math.max(-d, 0)
    if (i <= n) { g += up / n; l += dn / n; if (i < n) return null } else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n }
    return l === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / l)
  })
}
export function macd(xs: number[], fast: number, slow: number, sig: number) {
  const f = ema(xs, fast), s = ema(xs, slow), line = xs.map((_, i) => (f[i] == null || s[i] == null ? null : f[i]! - s[i]!))
  const start = line.findIndex((v) => v !== null), signal: Series = xs.map(() => null)
  if (start >= 0) ema(line.slice(start) as number[], sig).forEach((v, i) => { signal[start + i] = v })
  return { line, signal, hist: line.map((v, i) => (v === null || signal[i] == null ? null : v - signal[i]!)) }
}
export function atr(cs: Candle[], n: number): Series {
  let a = 0
  return cs.map((c, i) => {
    const pc = cs[i - 1]?.c ?? c.o, tr = Math.max(c.h - c.l, Math.abs(c.h - pc), Math.abs(c.l - pc))
    if (i < n) { a += tr / n; return i === n - 1 ? a : null }
    a = (a * (n - 1) + tr) / n
    return a
  })
}
/** VWAP anclado al inicio de cada día UTC (o acumulado si la vela es diaria o mayor). */
export function vwap(cs: Candle[]): Series {
  const daily = cs.length > 1 && cs[1]!.t - cs[0]!.t >= 864e5
  let pv = 0, v = 0, day = -1
  return cs.map((c) => {
    const d = Math.floor(c.t / 864e5)
    if (!daily && d !== day) { pv = 0; v = 0; day = d }
    pv += ((c.h + c.l + c.c) / 3) * c.v; v += c.v
    return v > 0 ? pv / v : null
  })
}

export const INDICATORS: Record<IndicatorKind, { name: string; params: { label: string; def: number; min: number; max: number }[]; pane: 'price' | 'sub' | 'volume'; info: string }> = {
  SMA: { name: 'Media simple', pane: 'price', params: [{ label: 'Periodo', def: 50, min: 2, max: 400 }], info: 'Promedio de los últimos N cierres.' },
  EMA: { name: 'Media exponencial', pane: 'price', params: [{ label: 'Periodo', def: 21, min: 2, max: 400 }], info: 'Media que da más peso al precio reciente.' },
  BB: { name: 'Bandas de Bollinger', pane: 'price', params: [{ label: 'Periodo', def: 20, min: 2, max: 200 }, { label: 'Desviaciones', def: 2, min: 0.5, max: 5 }], info: 'Media con bandas a K desviaciones típicas.' },
  VWAP: { name: 'VWAP', pane: 'price', params: [], info: 'Precio medio ponderado por volumen, reiniciado cada día UTC.' },
  RSI: { name: 'RSI', pane: 'sub', params: [{ label: 'Periodo', def: 14, min: 2, max: 100 }], info: 'Fuerza relativa entre 0 y 100.' },
  MACD: { name: 'MACD', pane: 'sub', params: [{ label: 'Rápida', def: 12, min: 2, max: 100 }, { label: 'Lenta', def: 26, min: 3, max: 200 }, { label: 'Señal', def: 9, min: 2, max: 100 }], info: 'Diferencia entre dos EMA y su señal.' },
  ATR: { name: 'ATR', pane: 'sub', params: [{ label: 'Periodo', def: 14, min: 2, max: 100 }], info: 'Rango medio real: mide volatilidad.' },
  VOL: { name: 'Volumen', pane: 'volume', params: [], info: 'Cantidad negociada en cada vela.' },
}
export interface ComputedIndicator { cfg: IndicatorConfig; lines: { s: Series; color: string }[]; hist?: Series; range?: [number, number]; guides?: number[] }
export function computeIndicator(cfg: IndicatorConfig, cs: Candle[]): ComputedIndicator {
  const xs = cs.map((c) => c.c), [a = 0, b = 0, d = 0] = cfg.params
  switch (cfg.kind) {
    case 'SMA': return { cfg, lines: [{ s: sma(xs, a), color: cfg.color }] }
    case 'EMA': return { cfg, lines: [{ s: ema(xs, a), color: cfg.color }] }
    case 'VWAP': return { cfg, lines: [{ s: vwap(cs), color: cfg.color }] }
    case 'BB': { const r = bollinger(xs, a, b); return { cfg, lines: [{ s: r.up, color: cfg.color }, { s: r.mid, color: cfg.color + '88' }, { s: r.low, color: cfg.color }] } }
    case 'RSI': return { cfg, lines: [{ s: rsi(xs, a), color: cfg.color }], range: [0, 100], guides: [30, 70] }
    case 'MACD': { const r = macd(xs, a, b, d); return { cfg, lines: [{ s: r.line, color: cfg.color }, { s: r.signal, color: '#F5A524' }], hist: r.hist, guides: [0] } }
    case 'ATR': return { cfg, lines: [{ s: atr(cs, a), color: cfg.color }] }
    case 'VOL': return { cfg, lines: [] }
  }
}
