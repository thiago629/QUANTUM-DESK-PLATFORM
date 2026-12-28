import { describe, expect, it } from 'vitest'
import { assetOf, type Drawing } from '@qd/shared'
import { backtest, bollinger, closePosition, demoCandles, difficultyFor, DrawingHistory, ema, emptyProgress, fibLevel, GENERATORS, generate, grade, hitTest, levelOf, macd, MathError, moveDrawing, newAccount, numbersIn, openPosition, percentChange, positionSize, primitives, riskReward, rsi, simStats, sma, stepAccount, streakOf, vwap, type Answer, type Exercise, type Projection } from '../src'

describe('Math Engine', () => {
  it('calcula tamaño, R:R y porcentaje', () => {
    expect(positionSize(10000, 1, 100, 98).value).toBe(50)
    expect(riskReward(100, 95, 110).value).toBe(2)
    expect(percentChange(200, 150).value).toBe(-25)
    expect(fibLevel(100, 200, 0.618)).toBeCloseTo(138.2)
  })
  it('valida divisiones por cero y datos incoherentes', () => {
    expect(() => percentChange(0, 5)).toThrow(MathError)
    expect(() => positionSize(1000, 1, 50, 50)).toThrow(MathError)
    expect(() => riskReward(100, 95, 90)).toThrow(MathError)
    expect(() => positionSize(NaN, 1, 50, 49)).toThrow(MathError)
  })
})
describe('Indicator Engine', () => {
  it('SMA y EMA esperan a tener datos', () => { expect(sma([1, 2, 3, 4], 3)).toEqual([null, null, 2, 3]); expect(ema([1, 2, 3, 4], 3)).toEqual([null, null, 2, 3]) })
  it('RSI: serie conocida de Wilder', () => {
    const xs = [44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.1, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28, 46.0]
    const r = rsi(xs, 14); expect(r[13]).toBeNull(); expect(r[14]).toBeCloseTo(70.46, 1); expect(r[15]).toBeCloseTo(66.25, 1)
    expect(rsi([1, 1, 1, 1], 2)[3]).toBe(50)
  })
  it('Bollinger, MACD y VWAP', () => {
    const b = bollinger([1, 2, 3], 3, 2); expect(b.up[2]! - b.mid[2]!).toBeCloseTo(1.633, 3)
    const m = macd(Array.from({ length: 60 }, (_, i) => i), 12, 26, 9); expect(m.line[24]).toBeNull(); expect(m.line[25]).toBeCloseTo(7); expect(m.hist[59]).toBeCloseTo(0)
    expect(vwap([{ t: 0, o: 1, h: 3, l: 1, c: 2, v: 10 }, { t: 6e4, o: 2, h: 5, l: 3, c: 4, v: 30 }])[1]).toBe(3.5)
  })
})
describe('Data Engine', () => {
  it('la demo es determinista y coherente entre temporalidades', () => {
    const a = assetOf('EURUSD'), end = Date.UTC(2026, 0, 10), h = demoCandles(a, '1h', 48, end), h4 = demoCandles(a, '4h', 12, end)
    expect(demoCandles(a, '1h', 48, end)).toEqual(h)
    const m = h.find((c) => c.t === h4[5]!.t)!; expect(m.o).toBeCloseTo(h4[5]!.o, 4)
    for (const c of h) { expect(c.h).toBeGreaterThanOrEqual(Math.max(c.o, c.c)); expect(c.l).toBeLessThanOrEqual(Math.min(c.o, c.c)) }
  })
})
describe('Drawing Engine', () => {
  const pr: Projection = { x: (t) => t, y: (p) => 100 - p, w: 200, h: 100, barMs: 1, decimals: 2 }, line: Drawing = { id: 'a', kind: 'trend', pts: [{ t: 0, p: 0 }, { t: 100, p: 100 }], color: '#fff', width: 1 }
  it('selecciona cuerpo y extremos', () => { expect(hitTest([line], pr, 50, 50)).toEqual({ id: 'a', handle: -1 }); expect(hitTest([line], pr, 100, 0)).toEqual({ id: 'a', handle: 1 }); expect(hitTest([line], pr, 10, 10)).toBeNull() })
  it('mueve, respeta el bloqueo y mantiene el lado del stop', () => {
    expect(moveDrawing(line, -1, 5, 5).pts[0]).toEqual({ t: 5, p: 5 }); expect(moveDrawing({ ...line, locked: true }, -1, 5, 5).pts[0]).toEqual({ t: 0, p: 0 })
    const long: Drawing = { ...line, kind: 'long', pts: [{ t: 0, p: 50 }, { t: 10, p: 60 }, { t: 10, p: 45 }] }; expect(moveDrawing(long, 2, 0, 20)).toBe(long)
  })
  it('Fibonacci pinta los siete niveles', () => expect(primitives({ ...line, kind: 'fib' }, pr).filter((x) => x.k === 'label')).toHaveLength(7))
  it('deshacer y rehacer', () => { const h = new DrawingHistory(); h.commit([line]); h.undo(); expect(h.current).toEqual([]); h.redo(); expect(h.current).toEqual([line]) })
})
const solve = (e: Exercise): Answer => (e.kind === 'choice' ? e.correct : e.kind === 'number' ? e.answer : e.kind === 'candles' ? e.correct : e.solution![0]!)
describe('Exercise Engine', () => {
  for (const name of Object.keys(GENERATORS)) it(`${name}: resoluble, determinista y rechaza respuestas malas`, () => {
    for (let s = 1; s <= 40; s++) for (const d of [1, 2, 3]) {
      const e = generate(name, s * 7919, d), g = grade(e, solve(e))
      expect(g.ok, `${name} seed ${s * 7919} dif ${d}: ${g.feedback}`).toBe(true)
      expect(generate(name, s * 7919, d).prompt).toBe(e.prompt)
      expect(grade(e, null).ok).toBe(false)
      if (e.kind === 'choice') { expect(new Set(e.options).size).toBe(e.options.length); expect(grade(e, (e.correct + 1) % e.options.length).ok).toBe(false) }
      if (e.kind === 'number') expect(grade(e, e.answer + Math.max(1, Math.abs(e.answer))).ok).toBe(false)
      if (e.kind === 'candles') { expect(e.correct.length).toBeGreaterThan(0); expect(grade(e, []).ok).toBe(false) }
      if (e.kind === 'draw') expect(grade(e, { ...e.solution![0]!, pts: e.solution![0]!.pts.map((p) => ({ ...p, p: p.p + 8 })) }).ok).toBe(false)
    }
  })
  it('no acepta números no finitos ni dibujos manipulados', () => { expect(grade(generate('rr', 1), Infinity).ok).toBe(false); expect(grade(generate('fibo', 1), { kind: 'fib', pts: [{ t: NaN, p: 1 }] } as unknown as Drawing).ok).toBe(false) })
})
describe('Simulation Engine', () => {
  const c = (t: number, o: number, h: number, l: number, cl: number) => ({ t, o, h, l, c: cl, v: 1 })
  it('ejecuta stop antes que objetivo y descuenta comisiones', () => {
    let a = openPosition(newAccount(1000, 0.1), { id: 'x', symbol: 'S', side: 'buy', qty: 1, sl: 95, tp: 110 }, 100, 0)
    expect(a.balance).toBeCloseTo(999.9); a = stepAccount(a, c(1, 100, 111, 94, 100))
    expect(a.trades[0]!.reason).toBe('stop'); expect(a.trades[0]!.pnl).toBeCloseTo(-5.195); expect(a.balance).toBeCloseTo(1000 + a.trades[0]!.pnl)
  })
  it('un hueco ejecuta en la apertura', () => { const a = stepAccount(openPosition(newAccount(1000, 0), { id: 'x', symbol: 'S', side: 'sell', qty: 1, sl: 105 }, 100, 0), c(1, 108, 109, 107, 108)); expect(a.trades[0]!.exit).toBe(108) })
  it('rechaza stops del lado contrario y exceso de apalancamiento', () => { const a = newAccount(1000); expect(() => openPosition(a, { id: 'x', symbol: 'S', side: 'buy', qty: 1, sl: 101 }, 100, 0)).toThrow(); expect(() => openPosition(a, { id: 'x', symbol: 'S', side: 'buy', qty: 1000 }, 100, 0)).toThrow() })
  it('estadísticas y backtest cuadran con el saldo', () => {
    let a = openPosition(newAccount(1000, 0), { id: 'x', symbol: 'S', side: 'buy', qty: 1, sl: 90 }, 100, 0); a = closePosition(a, 'x', 120, 1); expect(simStats(a)).toMatchObject({ trades: 1, winRate: 1, pnl: 20, expectancyR: 2 })
    const b = backtest(demoCandles(assetOf('EURUSD'), '1h', 600, Date.UTC(2026, 1, 1)), { strategy: 'ema', params: [9, 21], start: 10000, riskPct: 1, atrStop: 2, rr: 2, feePct: 0.02 })
    expect(b.stats.trades).toBeGreaterThan(5); expect(b.account.balance).toBeCloseTo(10000 + b.stats.pnl, 4)
  })
})
describe('Gamification y tutor', () => {
  it('racha por días naturales, sin duplicados', () => {
    expect(streakOf(['2026-03-01', '2026-03-02', '2026-03-02'], '2026-03-03')).toEqual({ current: 2, best: 2, doneToday: false })
    expect(streakOf(['2026-03-01'], '2026-03-03').current).toBe(0); expect(streakOf(['2026-02-28', '2026-03-01'], '2026-03-01').current).toBe(2)
  })
  it('niveles y dificultad', () => { expect(levelOf(0).level).toBe(1); expect(levelOf(100).level).toBe(2); expect(difficultyFor(emptyProgress(), 'velas')).toBe(1) })
  it('lee números en formato español', () => expect(numbersIn('10.000 € al 1,5 % entre 100 y 98.5')).toEqual([10000, 1.5, 100, 98.5]))
})
