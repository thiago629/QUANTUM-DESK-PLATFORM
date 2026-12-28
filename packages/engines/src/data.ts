/** Data Engine — proveedores intercambiables. Cada respuesta declara su procedencia. */
import { assetOf, hash, TF_MS, type Asset, type Candle, type DataOrigin, type Timeframe } from '@qd/shared'

export interface CandleRequest { symbol: string; tf: Timeframe; limit?: number; end?: number; signal?: AbortSignal }
export interface CandleResponse { candles: Candle[]; origin: DataOrigin; source: string; note: string; fetchedAt: number }
export interface MarketDataProvider { id: string; supports(a: Asset): boolean; candles(r: CandleRequest): Promise<CandleResponse> }

// ───── Demostración: ruido fractal determinista, coherente entre temporalidades ─────
const noiseAt = (seed: number, octave: number, i: number) => {
  let h = Math.imul(seed ^ Math.imul(octave + 1, 0x9e3779b1), 0x85ebca6b) ^ Math.imul(i | 0, 0xc2b2ae35)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39)
  return (((h ^ (h >>> 15)) >>> 0) / 4294967295) * 2 - 1
}
export function demoPrice(a: Asset, t: number): number {
  const seed = hash(a.symbol), m = t / 6e4
  let x = 0
  for (let k = 0; k <= 20; k++) {
    const u = m / 2 ** k, i = Math.floor(u), f = u - i, s = f * f * (3 - 2 * f)
    x += (noiseAt(seed, k, i) * (1 - s) + noiseAt(seed, k, i + 1) * s) * 2 ** (k / 2)
  }
  return a.base * Math.exp((x * a.vol) / 62)
}
export function demoCandles(a: Asset, tf: Timeframe, limit: number, end: number): Candle[] {
  const step = TF_MS[tf], last = Math.floor(end / step), seed = hash(a.symbol + tf), n = 12, out: Candle[] = []
  const r = (x: number) => Number(x.toFixed(a.decimals))
  for (let i = last - limit + 1; i <= last; i++) {
    const t = i * step, stop = Math.min(t + step, Math.max(end, t + 6e4))
    let h = -Infinity, l = Infinity, o = 0, c = 0
    for (let j = 0; j <= n; j++) { const p = demoPrice(a, t + ((stop - t) * j) / n); if (j === 0) o = p; if (j === n) c = p; h = Math.max(h, p); l = Math.min(l, p) }
    const w = Math.abs(noiseAt(seed, 1, i)) * (h - l) * 0.15, range = (h - l) / o
    out.push({ t, o: r(o), h: r(h + w), l: r(l - w), c: r(c), v: Math.round(1000 * (0.6 + Math.abs(noiseAt(seed, 2, i)) + (range / a.vol) * 6)) })
  }
  return out
}
export const demoProvider: MarketDataProvider = {
  id: 'demo', supports: () => true,
  async candles({ symbol, tf, limit = 500, end = Date.now() }) {
    return { candles: demoCandles(assetOf(symbol), tf, limit, end), origin: 'demo', source: 'Generador Quantum Desk', note: 'Precios generados por ordenador. No representan ningún mercado real.', fetchedAt: Date.now() }
  },
}

// ───── Binance: datos públicos de mercado, sin clave ─────
const BINANCE_TF: Record<Timeframe, string> = { '1m': '1m', '5m': '5m', '15m': '15m', '30m': '30m', '1h': '1h', '4h': '4h', '1D': '1d', '1W': '1w', '1M': '1M' }
export const binanceProvider: MarketDataProvider = {
  id: 'binance', supports: (a) => a.provider === 'binance',
  async candles({ symbol, tf, limit = 500, end, signal }) {
    const q = new URLSearchParams({ symbol, interval: BINANCE_TF[tf], limit: String(Math.min(limit, 1000)) })
    if (end) q.set('endTime', String(Math.floor(end)))
    const res = await fetch(`https://data-api.binance.vision/api/v3/klines?${q}`, { signal })
    if (!res.ok) throw new Error(`Binance respondió ${res.status}`)
    const rows = (await res.json()) as [number, string, string, string, string, string][]
    if (!Array.isArray(rows)) throw new Error('Respuesta de precios no válida')
    return {
      candles: rows.map(([t, o, h, l, c, v]) => ({ t, o: +o, h: +h, l: +l, c: +c, v: +v })),
      origin: end ? 'historical' : 'realtime', source: 'Binance', fetchedAt: Date.now(),
      note: end ? 'Datos históricos reales de Binance.' : 'Datos públicos reales de Binance, consultados cada 5 segundos.',
    }
  },
}
export class DataEngine {
  private cache = new Map<string, CandleResponse>()
  constructor(private providers: MarketDataProvider[] = [binanceProvider, demoProvider]) {}
  async candles(r: CandleRequest): Promise<CandleResponse> {
    const key = `${r.symbol}:${r.tf}:${r.end ?? 'now'}:${r.limit ?? 500}`, hit = this.cache.get(key)
    if (hit && (r.end || Date.now() - hit.fetchedAt < 3000)) return hit
    const provider = this.providers.find((p) => p.supports(assetOf(r.symbol)))!
    const res = await provider.candles(r)
    if (this.cache.size > 60) this.cache.delete(this.cache.keys().next().value!)
    this.cache.set(key, res)
    return res
  }
}
