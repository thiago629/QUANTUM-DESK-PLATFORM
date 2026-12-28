export interface Candle { t: number; o: number; h: number; l: number; c: number; v: number }
export const TIMEFRAMES = ['1m', '5m', '15m', '30m', '1h', '4h', '1D', '1W', '1M'] as const
export type Timeframe = (typeof TIMEFRAMES)[number]
export const TF_MS: Record<Timeframe, number> = {
  '1m': 6e4, '5m': 3e5, '15m': 9e5, '30m': 18e5, '1h': 36e5, '4h': 144e5, '1D': 864e5, '1W': 6048e5, '1M': 2592e6,
}

export type Market = 'Cripto' | 'Forex' | 'Acciones' | 'Índices' | 'Materias primas'
/** Procedencia de los datos. Se muestra siempre en pantalla: nunca se confunden demo y mercado real. */
export type DataOrigin = 'realtime' | 'historical' | 'delayed' | 'demo' | 'simulated'
export interface Asset { symbol: string; name: string; market: Market; provider: 'binance' | 'demo'; decimals: number; base: number; vol: number; pip?: number }

export interface Point { t: number; p: number }
export type DrawKind =
  | 'trend' | 'ray' | 'extended' | 'hline' | 'vline' | 'rect' | 'channel' | 'fib' | 'fibext' | 'fibfan'
  | 'long' | 'short' | 'measure' | 'text' | 'arrow' | 'highlight'
export interface Drawing { id: string; kind: DrawKind; pts: Point[]; color: string; width: number; text?: string; locked?: boolean }

export type IndicatorKind = 'SMA' | 'EMA' | 'BB' | 'VWAP' | 'RSI' | 'MACD' | 'ATR' | 'VOL'
export interface IndicatorConfig { id: string; kind: IndicatorKind; params: number[]; color: string }

export type Side = 'buy' | 'sell'
export type Role = 'user' | 'admin' | 'owner'
export type Plan = 'free' | 'premium'
