import type { Asset, Plan } from './types'

export const BRAND = {
  name: 'Quantum Desk',
  tagline: 'Trading Intelligence & Learning Platform',
  motto: 'Learn. Analyze. Simulate. Evolve.',
}
export const RISK_NOTICE =
  'Quantum Desk es una herramienta educativa y de simulación. No ofrece asesoramiento financiero ni garantiza resultados. Operar con dinero real puede suponer la pérdida total del capital.'

export const ASSETS: Asset[] = [
  { symbol: 'BTCUSDT', name: 'Bitcoin', market: 'Cripto', provider: 'binance', decimals: 2, base: 60000, vol: 0.028 },
  { symbol: 'ETHUSDT', name: 'Ethereum', market: 'Cripto', provider: 'binance', decimals: 2, base: 3000, vol: 0.035 },
  { symbol: 'SOLUSDT', name: 'Solana', market: 'Cripto', provider: 'binance', decimals: 2, base: 150, vol: 0.045 },
  { symbol: 'BNBUSDT', name: 'BNB', market: 'Cripto', provider: 'binance', decimals: 2, base: 600, vol: 0.03 },
  { symbol: 'XRPUSDT', name: 'XRP', market: 'Cripto', provider: 'binance', decimals: 4, base: 1, vol: 0.04 },
  { symbol: 'EURUSD', name: 'Euro / Dólar', market: 'Forex', provider: 'demo', decimals: 5, base: 1.09, vol: 0.005, pip: 0.0001 },
  { symbol: 'GBPUSD', name: 'Libra / Dólar', market: 'Forex', provider: 'demo', decimals: 5, base: 1.27, vol: 0.006, pip: 0.0001 },
  { symbol: 'USDJPY', name: 'Dólar / Yen', market: 'Forex', provider: 'demo', decimals: 3, base: 148, vol: 0.006, pip: 0.01 },
  { symbol: 'QTECH', name: 'Quantum Tech (ficticia)', market: 'Acciones', provider: 'demo', decimals: 2, base: 180, vol: 0.018 },
  { symbol: 'NOVAB', name: 'Nova Bank (ficticia)', market: 'Acciones', provider: 'demo', decimals: 2, base: 62, vol: 0.014 },
  { symbol: 'IDX500', name: 'Índice 500 (ficticio)', market: 'Índices', provider: 'demo', decimals: 1, base: 5200, vol: 0.01 },
  { symbol: 'GOLDX', name: 'Oro (demostración)', market: 'Materias primas', provider: 'demo', decimals: 2, base: 2300, vol: 0.01 },
  { symbol: 'OILX', name: 'Petróleo (demostración)', market: 'Materias primas', provider: 'demo', decimals: 2, base: 78, vol: 0.02 },
]
export const assetOf = (symbol: string) => ASSETS.find((a) => a.symbol === symbol) ?? ASSETS[0]!

/** Límites por plan. Los pagos están desactivados: durante el acceso inicial todo el mundo usa `free`. */
export const PLANS: Record<Plan, { name: string; aiPerDay: number; layouts: number; features: string[] }> = {
  free: { name: 'Gratuito', aiPerDay: 20, layouts: 20, features: ['Academia completa', 'Quantum Charts con todas las herramientas', 'Simulador y backtesting', 'Ranking y retos', '20 consultas de IA al día'] },
  premium: { name: 'Premium', aiPerDay: 200, layouts: 500, features: ['Todo lo del plan gratuito', '200 consultas de IA al día', '500 gráficos guardados', 'Soporte prioritario'] },
}
