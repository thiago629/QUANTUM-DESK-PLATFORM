/** Simulation Engine — cuenta virtual, órdenes, estadísticas y backtesting educativo. Nunca envía órdenes reales. */
import type { Candle, Side } from '@qd/shared'
import { atr, bollinger, ema, rsi } from './indicators'
import { maxDrawdown, mean, stdev } from './math'

export interface SimPosition { id: string; symbol: string; side: Side; qty: number; entry: number; sl?: number; tp?: number; openedAt: number; risk: number }
export interface SimTrade extends SimPosition { exit: number; closedAt: number; pnl: number; r: number | null; reason: 'manual' | 'stop' | 'objetivo' | 'fin'; note?: string; tags?: string[] }
export interface SimAccount { start: number; balance: number; feePct: number; positions: SimPosition[]; pending?: PendingOrder[]; trades: SimTrade[]; equity: { t: number; v: number }[] }
export interface OrderInput { id: string; symbol: string; side: Side; qty: number; sl?: number; tp?: number }
export interface PendingOrder extends OrderInput { type: 'limit' | 'stop'; price: number }
/** Precio único (replay, backtest) o precio por símbolo (cuenta con varios activos). */
export type PriceOf = number | ((p: SimPosition) => number)

export const newAccount = (start = 10000, feePct = 0.1): SimAccount => ({ start, balance: start, feePct, positions: [], trades: [], equity: [] })
const dir = (s: Side) => (s === 'buy' ? 1 : -1)
export const unrealized = (p: SimPosition, price: number) => (price - p.entry) * p.qty * dir(p.side)
export const equityOf = (a: SimAccount, price: PriceOf) => a.balance + a.positions.reduce((s, p) => s + unrealized(p, typeof price === 'number' ? price : price(p)), 0)

function check(o: OrderInput, price: number) {
  if (!(o.qty > 0) || !Number.isFinite(o.qty)) throw new Error('La cantidad debe ser mayor que 0.')
  const d = dir(o.side)
  if (o.sl !== undefined && (price - o.sl) * d <= 0) throw new Error(o.side === 'buy' ? 'En una compra, el stop va por debajo del precio.' : 'En una venta, el stop va por encima del precio.')
  if (o.tp !== undefined && (o.tp - price) * d <= 0) throw new Error(o.side === 'buy' ? 'En una compra, el objetivo va por encima del precio.' : 'En una venta, el objetivo va por debajo del precio.')
}
export function openPosition(a: SimAccount, o: OrderInput, price: number, t: number, prices: PriceOf = price): SimAccount {
  check(o, price)
  const exposure = a.positions.reduce((s, p) => s + p.qty * p.entry, 0) + o.qty * price
  if (exposure > equityOf(a, prices) * 10) throw new Error('La posición supera el apalancamiento máximo del simulador (10×).')
  const fee = (price * o.qty * a.feePct) / 100
  return { ...a, balance: a.balance - fee, positions: [...a.positions, { id: o.id, symbol: o.symbol, side: o.side, qty: o.qty, sl: o.sl, tp: o.tp, entry: price, openedAt: t, risk: o.sl === undefined ? 0 : Math.abs(price - o.sl) * o.qty }] }
}
export function closePosition(a: SimAccount, id: string, price: number, t: number, reason: SimTrade['reason'] = 'manual'): SimAccount {
  const p = a.positions.find((x) => x.id === id)
  if (!p) return a
  const exitFee = (price * p.qty * a.feePct) / 100, entryFee = (p.entry * p.qty * a.feePct) / 100, gross = unrealized(p, price), pnl = gross - exitFee - entryFee
  return { ...a, balance: a.balance + gross - exitFee, positions: a.positions.filter((x) => x.id !== id), trades: [...a.trades, { ...p, exit: price, closedAt: t, pnl, r: p.risk > 0 ? pnl / p.risk : null, reason }] }
}
/** Orden en espera: la límite busca un precio mejor que el actual y la stop se activa si el precio lo alcanza. */
export function placeOrder(a: SimAccount, o: PendingOrder, price: number): SimAccount {
  if (!(o.price > 0)) throw new Error('Escribe el precio de la orden.')
  check(o, o.price)
  const below = (o.type === 'limit') === (o.side === 'buy')
  if (below ? o.price >= price : o.price <= price) throw new Error(`Esta orden ${o.type === 'limit' ? 'límite' : 'stop'} de ${o.side === 'buy' ? 'compra' : 'venta'} va por ${below ? 'debajo' : 'encima'} del precio actual.`)
  return { ...a, pending: [...(a.pending ?? []), o] }
}
export const cancelOrder = (a: SimAccount, id: string): SimAccount => ({ ...a, pending: a.pending?.filter((o) => o.id !== id) })
function fillPending(a: SimAccount, c: Candle, symbol: string | undefined, prices?: PriceOf): SimAccount {
  for (const o of a.pending ?? []) {
    if (symbol && o.symbol !== symbol) continue
    const below = (o.type === 'limit') === (o.side === 'buy')
    if (below ? c.l > o.price : c.h < o.price) continue
    a = cancelOrder(a, o.id)
    // Si el hueco de apertura ya superó el precio, se ejecuta a la apertura. Si no hay margen, la orden se descarta.
    try { a = openPosition(a, o, below ? Math.min(o.price, c.o) : Math.max(o.price, c.o), c.t, prices) } catch { /* orden rechazada */ }
  }
  return a
}
/** Procesa una vela. Si toca stop y objetivo a la vez se asume el stop (criterio conservador); los huecos ejecutan en la apertura. */
export function stepAccount(a: SimAccount, c: Candle, symbol?: string, prices: PriceOf = c.c): SimAccount {
  for (const p of a.positions) {
    if (symbol && p.symbol !== symbol) continue
    const long = p.side === 'buy'
    if (p.sl !== undefined && (long ? c.l <= p.sl : c.h >= p.sl)) a = closePosition(a, p.id, long ? Math.min(p.sl, c.o) : Math.max(p.sl, c.o), c.t, 'stop')
    else if (p.tp !== undefined && (long ? c.h >= p.tp : c.l <= p.tp)) a = closePosition(a, p.id, long ? Math.max(p.tp, c.o) : Math.min(p.tp, c.o), c.t, 'objetivo')
  }
  a = fillPending(a, c, symbol, prices)
  return { ...a, equity: [...a.equity.slice(-1999), { t: c.t, v: equityOf(a, prices) }] }
}
export interface SimStats { trades: number; winRate: number; pnl: number; profitFactor: number; expectancyR: number; avgWin: number; avgLoss: number; maxDD: number; sharpe: number }
export function simStats(a: SimAccount): SimStats {
  const wins = a.trades.filter((t) => t.pnl > 0), losses = a.trades.filter((t) => t.pnl <= 0), sum = (xs: SimTrade[]) => xs.reduce((s, t) => s + t.pnl, 0)
  const rs = a.trades.map((t) => t.r).filter((r): r is number => r !== null)
  let eq = a.start; const curve = [a.start, ...a.trades.map((t) => (eq += t.pnl))]
  return {
    trades: a.trades.length, winRate: a.trades.length ? wins.length / a.trades.length : 0, pnl: sum(a.trades),
    profitFactor: losses.length && sum(losses) !== 0 ? sum(wins) / Math.abs(sum(losses)) : wins.length ? Infinity : 0,
    expectancyR: mean(rs), avgWin: wins.length ? sum(wins) / wins.length : 0, avgLoss: losses.length ? Math.abs(sum(losses)) / losses.length : 0,
    maxDD: Math.max(maxDrawdown(curve), maxDrawdown(a.equity.map((e) => e.v))), sharpe: rs.length > 1 && stdev(rs) > 0 ? mean(rs) / stdev(rs) : 0,
  }
}

export const STRATEGIES = {
  ema: { name: 'Cruce de medias EMA', params: [['Rápida', 9], ['Lenta', 21]], info: 'Compra cuando la EMA rápida cruza por encima de la lenta y vende en el cruce contrario.' },
  rsi: { name: 'Reversión con RSI', params: [['Periodo', 14], ['Sobreventa', 30]], info: 'Compra cuando el RSI sale de sobreventa y vende cuando sale de sobrecompra.' },
  bb: { name: 'Ruptura de Bollinger', params: [['Periodo', 20], ['Desviaciones', 2]], info: 'Entra a favor cuando el cierre rompe la banda.' },
} as const
export type StrategyId = keyof typeof STRATEGIES
/** Señal calculada al cierre de la vela `i`; se ejecuta en la apertura de la siguiente para no mirar al futuro. */
export function signals(cs: Candle[], id: StrategyId, p: number[]): number[] {
  const xs = cs.map((c) => c.c), [a = 0, b = 0] = p
  if (id === 'ema') { const f = ema(xs, a), s = ema(xs, b); return xs.map((_, i) => (i && s[i - 1] != null && f[i - 1] != null ? (f[i - 1]! <= s[i - 1]! && f[i]! > s[i]! ? 1 : f[i - 1]! >= s[i - 1]! && f[i]! < s[i]! ? -1 : 0) : 0)) }
  if (id === 'rsi') { const r = rsi(xs, a); return xs.map((_, i) => (i && r[i - 1] != null ? (r[i - 1]! < b && r[i]! >= b ? 1 : r[i - 1]! > 100 - b && r[i]! <= 100 - b ? -1 : 0) : 0)) }
  const bb = bollinger(xs, a, b)
  return xs.map((x, i) => (i && bb.up[i - 1] != null ? (xs[i - 1]! <= bb.up[i - 1]! && x > bb.up[i]! ? 1 : xs[i - 1]! >= bb.low[i - 1]! && x < bb.low[i]! ? -1 : 0) : 0))
}
export interface BacktestConfig { strategy: StrategyId; params: number[]; start: number; riskPct: number; atrStop: number; rr: number; feePct: number }
export function backtest(cs: Candle[], cfg: BacktestConfig, symbol = 'BT'): { account: SimAccount; stats: SimStats; buyHold: number } {
  if (cs.length < 60) throw new Error('Hacen falta al menos 60 velas para el backtest.')
  if (cfg.strategy === 'ema' && cfg.params[0]! >= cfg.params[1]!) throw new Error('La media rápida debe ser menor que la lenta.')
  const sig = signals(cs, cfg.strategy, cfg.params), vol = atr(cs, 14)
  let acc = newAccount(cfg.start, cfg.feePct)
  for (let i = 1; i < cs.length; i++) {
    const c = cs[i]!, s = sig[i - 1]!, v = vol[i - 1]
    if (s && v) {
      const side: Side = s > 0 ? 'buy' : 'sell'
      for (const p of acc.positions) if (p.side !== side) acc = closePosition(acc, p.id, c.o, c.t)
      if (!acc.positions.length && acc.balance > 0) {
        const dist = v * cfg.atrStop, qty = Math.min((acc.balance * cfg.riskPct) / 100 / dist, (acc.balance * 9.5) / c.o)
        acc = openPosition(acc, { id: `bt${i}`, symbol, side, qty, sl: c.o - s * dist, tp: c.o + s * dist * cfg.rr }, c.o, c.t)
      }
    }
    acc = stepAccount(acc, c)
  }
  const last = cs.at(-1)!
  for (const p of acc.positions) acc = closePosition(acc, p.id, last.c, last.t, 'fin')
  return { account: acc, stats: simStats(acc), buyHold: last.c / cs[0]!.o - 1 }
}
