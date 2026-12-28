import { DataEngine, type CandleResponse } from '@qd/engines'
import type { Candle, DataOrigin, Timeframe } from '@qd/shared'
import { load, save } from './db'
const engine = new DataEngine()
export const ORIGIN: Record<DataOrigin, string> = { realtime: 'Mercado en directo', historical: 'Datos históricos', delayed: 'Con retraso', demo: 'Datos de demostración', simulated: 'Simulación' }
/** Pide velas; si no hay red, devuelve las últimas guardadas y lo indica. */
export async function getCandles(symbol: string, tf: Timeframe, o: { limit?: number; end?: number; signal?: AbortSignal } = {}): Promise<CandleResponse> {
  const key = `market:${symbol}:${tf}`
  try { const r = await engine.candles({ symbol, tf, ...o }); if (!o.end && (o.limit ?? 500) >= 300) void save(key, r); return r } catch (e) {
    if (o.signal?.aborted) throw e
    const saved = o.end ? null : await load<CandleResponse | null>(key, null)
    if (saved) return { ...saved, origin: 'historical', note: `Sin conexión con el proveedor. Últimos datos guardados: ${new Date(saved.fetchedAt).toLocaleString('es-ES')}.` }
    throw new Error('No se han podido cargar los precios. Comprueba tu conexión y vuelve a intentarlo.')
  }
}
export function mergeCandles(a: Candle[], b: Candle[]): Candle[] {
  if (!a.length || !b.length) return a.length ? a : b
  const m = new Map(a.map((c) => [c.t, c])); for (const c of b) m.set(c.t, c)
  return [...m.values()].sort((x, y) => x.t - y.t)
}
