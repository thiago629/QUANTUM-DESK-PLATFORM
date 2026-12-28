/** Math Engine — cálculos financieros con fórmula, pasos y validación. */
import { num, round, type Side } from '@qd/shared'

export interface Calc { value: number; unit: string; formula: string; steps: string[]; extra?: Record<string, string> }
export class MathError extends Error {}

function need(cond: boolean, msg: string): asserts cond { if (!cond) throw new MathError(msg) }
const finite = (...xs: number[]) => need(xs.every(Number.isFinite), 'Rellena todos los campos con números válidos.')

export function percentChange(from: number, to: number): Calc {
  finite(from, to); need(from !== 0, 'El valor inicial no puede ser 0: no se puede dividir entre cero.')
  const v = ((to - from) / Math.abs(from)) * 100
  return { value: round(v, 4), unit: '%', formula: '(final − inicial) / |inicial| × 100', steps: [`${num(to, 4)} − ${num(from, 4)} = ${num(to - from, 4)}`, `${num(to - from, 4)} / ${num(Math.abs(from), 4)} × 100 = ${num(v)} %`] }
}
export function riskAmount(balance: number, riskPct: number): Calc {
  finite(balance, riskPct); need(balance > 0, 'El capital debe ser mayor que 0.'); need(riskPct > 0 && riskPct <= 100, 'El riesgo debe estar entre 0 y 100 %.')
  const v = (balance * riskPct) / 100
  return { value: round(v, 2), unit: '$', formula: 'capital × riesgo % / 100', steps: [`${num(balance)} × ${num(riskPct)} / 100 = ${num(v)} $`] }
}
export function positionSize(balance: number, riskPct: number, entry: number, stop: number): Calc {
  finite(entry, stop); need(entry > 0 && stop > 0, 'Los precios deben ser mayores que 0.'); need(entry !== stop, 'La entrada y el stop no pueden coincidir: la distancia sería 0.')
  const risk = riskAmount(balance, riskPct).value, dist = Math.abs(entry - stop), v = risk / dist
  return {
    value: round(v, 6), unit: 'unidades', formula: 'riesgo en $ / |entrada − stop|',
    steps: [`Riesgo: ${num(balance)} × ${num(riskPct)} % = ${num(risk)} $`, `Distancia: |${num(entry, 4)} − ${num(stop, 4)}| = ${num(dist, 4)}`, `Tamaño: ${num(risk)} / ${num(dist, 4)} = ${num(v, 4)} unidades`],
    extra: { 'Valor de la posición': `${num(v * entry)} $`, 'Apalancamiento necesario': `${num((v * entry) / balance)}×` },
  }
}
export function riskReward(entry: number, stop: number, target: number): Calc {
  finite(entry, stop, target); need(entry !== stop, 'La entrada y el stop no pueden coincidir.')
  need((target - entry) * (entry - stop) > 0, 'El objetivo y el stop deben estar en lados opuestos de la entrada.')
  const r = Math.abs(entry - stop), w = Math.abs(target - entry), v = w / r
  return { value: round(v, 4), unit: 'R', formula: '|objetivo − entrada| / |entrada − stop|', steps: [`Recompensa: ${num(w, 4)}`, `Riesgo: ${num(r, 4)}`, `${num(w, 4)} / ${num(r, 4)} = ${num(v)} → 1:${num(v)}`], extra: { 'Acierto mínimo para no perder': `${num(100 / (1 + v))} %` } }
}
export const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1]
export const FIB_EXT = [0, 0.618, 1, 1.272, 1.618, 2, 2.618]
/** Retroceso medido desde el final del impulso (b) hacia su origen (a). */
export const fibLevel = (a: number, b: number, level: number) => b - (b - a) * level
export function fibonacci(from: number, to: number): Calc {
  finite(from, to); need(from !== to, 'El inicio y el final del impulso no pueden coincidir.')
  return { value: round(fibLevel(from, to, 0.618), 6), unit: '(61,8 %)', formula: 'final − (final − inicio) × nivel', steps: FIB_LEVELS.map((l) => `${num(l * 100, 1)} % → ${num(fibLevel(from, to, l), 4)}`) }
}
export function pipValue(lots: number, pip: number, quoteToUsd: number, pips: number): Calc {
  finite(lots, pip, quoteToUsd, pips); need(lots > 0 && pip > 0 && quoteToUsd > 0, 'Lotes, pip y cambio deben ser mayores que 0.')
  const per = lots * 100000 * pip * quoteToUsd
  return { value: round(per, 4), unit: '$/pip', formula: 'lotes × 100.000 × tamaño del pip × cambio a USD', steps: [`${num(lots)} × 100.000 × ${pip} × ${num(quoteToUsd, 5)} = ${num(per)} $ por pip`, `${num(pips, 1)} pips × ${num(per)} $ = ${num(per * pips)} $`], extra: { 'Total del movimiento': `${num(per * pips)} $` } }
}
export function profitLoss(side: Side, entry: number, exit: number, qty: number, feePct = 0): Calc {
  finite(entry, exit, qty, feePct); need(entry > 0 && exit >= 0 && qty > 0, 'Precios y cantidad deben ser mayores que 0.'); need(feePct >= 0, 'La comisión no puede ser negativa.')
  const gross = (exit - entry) * qty * (side === 'buy' ? 1 : -1), fees = ((entry + exit) * qty * feePct) / 100, v = gross - fees
  return { value: round(v, 2), unit: '$', formula: '(salida − entrada) × cantidad × dirección − comisiones', steps: [`Bruto: ${num(gross)} $`, `Comisiones: ${num(fees)} $`, `Neto: ${num(gross)} − ${num(fees)} = ${num(v)} $`], extra: { Rentabilidad: `${num((v / (entry * qty)) * 100)} %` } }
}
export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)
export const stdev = (xs: number[]) => { if (xs.length < 2) return 0; const m = mean(xs); return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1)) }
export function volatility(closes: number[], periodsPerYear: number): Calc {
  need(closes.length >= 3, 'Hacen falta al menos 3 cierres.'); need(closes.every((c) => Number.isFinite(c) && c > 0), 'Todos los cierres deben ser mayores que 0.'); need(periodsPerYear > 0, 'Los periodos por año deben ser mayores que 0.')
  const rets = closes.slice(1).map((c, i) => Math.log(c / closes[i]!)), s = stdev(rets), v = s * Math.sqrt(periodsPerYear) * 100
  return { value: round(v, 4), unit: '% anual', formula: 'desviación típica de ln(Cₜ/Cₜ₋₁) × √periodos', steps: [`${rets.length} retornos logarítmicos`, `Desviación por periodo: ${num(s * 100, 3)} %`, `× √${periodsPerYear} = ${num(v)} % anual`] }
}
export const expectancy = (winRate: number, avgWin: number, avgLoss: number) => winRate * avgWin - (1 - winRate) * avgLoss
export const recoveryNeeded = (dd: number) => dd / (1 - dd)
export function maxDrawdown(equity: number[]): number {
  let peak = -Infinity, dd = 0
  for (const e of equity) { peak = Math.max(peak, e); if (peak > 0) dd = Math.max(dd, (peak - e) / peak) }
  return dd
}
