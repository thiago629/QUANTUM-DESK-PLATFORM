import { ChartEngine, generate, type ChartOptions, type ChartType, type PriceLine, type Tool } from '@qd/engines'
import { cx } from './index'
import type { Candle, Drawing, IndicatorConfig } from '@qd/shared'
import { useEffect, useMemo, useRef } from 'react'

const NONE: never[] = []
export interface ChartProps extends Omit<ChartOptions, 'logo'> {
  candles: Candle[]; step?: number; view?: string; type?: ChartType; indicators?: IndicatorConfig[]; tool?: Tool; magnet?: boolean; style?: { color: string; width: number }
  marks?: Map<number, string>; overlay?: Drawing[]; lines?: PriceLine[]; label: string; className?: string; onEngine?(e: ChartEngine | null): void
}
/** Puente entre React y el motor de gráficos. `view` cambia cuando hay que recolocar la vista (otro activo o ejercicio). */
export function Chart(p: ChartProps) {
  const box = useRef<HTMLCanvasElement>(null), eng = useRef<ChartEngine | null>(null), last = useRef(p), view = useRef<string | undefined>(undefined)
  useEffect(() => { last.current = p })
  useEffect(() => {
    const e = new ChartEngine(box.current!, {
      logo: '/logo-circle.svg', decimals: last.current.decimals, readOnly: last.current.readOnly, compact: last.current.compact, tz: last.current.tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
      onDrawings: (...a) => last.current.onDrawings?.(...a), onSelect: (d) => last.current.onSelect?.(d), onToolDone: () => last.current.onToolDone?.(), onHover: (c) => last.current.onHover?.(c), onPick: (i) => last.current.onPick?.(i), onNeedHistory: (t) => last.current.onNeedHistory?.(t),
    })
    eng.current = e; view.current = undefined; last.current.onEngine?.(e)
    if ((import.meta as { env?: Record<string, string> }).env?.VITE_E2E) (window as unknown as { __chart: ChartEngine }).__chart = e // solo en el build de pruebas
    return () => { last.current.onEngine?.(null); e.destroy(); eng.current = null }
  }, [])
  useEffect(() => { const v = p.view ?? ''; eng.current?.setData(p.candles, { step: p.step, decimals: p.decimals, keepView: view.current === v }); view.current = v }, [p.candles, p.step, p.decimals, p.view])
  useEffect(() => eng.current?.setIndicators(p.indicators ?? NONE), [p.indicators])
  useEffect(() => eng.current?.setType(p.type ?? 'candles'), [p.type])
  useEffect(() => eng.current?.setTool(p.tool ?? 'cursor'), [p.tool])
  useEffect(() => eng.current?.setMagnet(p.magnet ?? false), [p.magnet])
  useEffect(() => { if (p.style) eng.current?.setStyle(p.style) }, [p.style])
  useEffect(() => eng.current?.setMarks(p.marks ?? new Map()), [p.marks])
  useEffect(() => eng.current?.setOverlay(p.overlay ?? NONE), [p.overlay])
  useEffect(() => eng.current?.setPriceLines(p.lines ?? NONE), [p.lines])
  return <div className={cx('relative overflow-hidden bg-base', p.className ?? 'h-72')}><canvas ref={box} role="img" aria-label={p.label} className="absolute inset-0 size-full touch-none" /></div>
}
/** Ejemplo visual de una lección o de la biblioteca: un ejercicio generado con su solución dibujada. */
export function Demo({ name, seed, className }: { name: string; seed: number; className?: string }) {
  const ex = useMemo(() => generate(name, seed), [name, seed]), marks = useMemo(() => new Map((ex.kind === 'candles' ? ex.correct : (ex.chart?.marks ?? [])).map((i) => [i, '#00E5FF'])), [ex])
  if (!ex.chart) return null
  return <figure><Chart compact readOnly label={`Ejemplo: ${ex.prompt}`} view={`${name}${seed}`} candles={ex.chart.candles} decimals={ex.chart.decimals} indicators={ex.chart.indicators} overlay={ex.solution} marks={marks} className={cx('rounded-md border border-line', className ?? 'h-64')} /><figcaption className="mt-2 text-[13px] text-mute">Gráfico generado para este ejemplo. {ex.kind === 'choice' ? `Respuesta: ${ex.options[ex.correct]}.` : ex.explain}</figcaption></figure>
}
