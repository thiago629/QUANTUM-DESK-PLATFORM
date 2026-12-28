import { grade, TOOLS, type Answer, type Exercise } from '@qd/engines'
import type { Drawing } from '@qd/shared'
import { Button, cx } from './index'
import { Check, Eraser, Lightbulb, RotateCcw } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChartEngine, Tool } from '@qd/engines'
import { Chart } from './chart'

/** Un ejercicio completo. En modo `exam` no corrige: entrega la respuesta y avanza. */
export function ExerciseView({ ex, exam, onAnswer, onNext, nextLabel = 'Continuar' }: { ex: Exercise; exam?: boolean; onAnswer(a: Answer | null, ok: boolean, ms: number): void; onNext(): void; nextLabel?: string }) {
  const [choice, setChoice] = useState<number | null>(null), [text, setText] = useState(''), [picked, setPicked] = useState<number[]>([]), [drawing, setDrawing] = useState<Drawing | null>(null)
  const [tool, setTool] = useState<Tool>(ex.kind === 'draw' ? ex.tool : 'cursor'), [result, setResult] = useState<{ ok: boolean; feedback: string } | null>(null), [hint, setHint] = useState(false)
  const start = useRef(0), eng = useRef<ChartEngine | null>(null), next = useRef<HTMLButtonElement>(null)
  useEffect(() => { start.current = performance.now() }, [])
  useEffect(() => { if (result) next.current?.focus({ preventScroll: true }) }, [result])
  const answer: Answer | null = ex.kind === 'choice' ? choice : ex.kind === 'number' ? (text.trim() === '' ? null : Number(text)) : ex.kind === 'candles' ? (picked.length ? picked : null) : drawing
  const check = (a = answer) => { if (a === null || result) return; const r = grade(ex, a); onAnswer(a, r.ok, performance.now() - start.current); if (exam) onNext(); else { setResult(r); setTool('cursor') } }
  const marks = useMemo(() => {
    const m = new Map((ex.chart?.marks ?? []).map((i) => [i, '#00E5FF'])); for (const i of picked) m.set(i, '#2F7BFF')
    if (result && ex.kind === 'candles') for (const i of ex.correct) m.set(i, '#00E5FF')
    return m
  }, [ex, picked, result])
  useEffect(() => {
    if (ex.kind !== 'choice' || result) return
    const f = (e: KeyboardEvent) => { const i = Number(e.key) - 1; if (i >= 0 && i < ex.options.length && !(e.target instanceof HTMLInputElement)) setChoice(i) }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [ex, result])
  return (
    <div className="animate-in">
      <h2 className="mb-4 max-w-prose text-xl leading-snug">{ex.prompt}</h2>
      {ex.chart && (
        <Chart compact label={`Gráfico del ejercicio. ${ex.prompt}`} view={`${ex.ref}${ex.seed}`} candles={ex.chart.candles} decimals={ex.chart.decimals} indicators={ex.chart.indicators} marks={marks} readOnly={ex.kind !== 'draw'} tool={result ? 'cursor' : tool}
          overlay={result && !result.ok ? ex.solution : undefined} className="mb-4 h-[min(46dvh,420px)] min-h-64 rounded-md border border-line" onEngine={(e) => { eng.current = e }}
          onToolDone={() => setTool('cursor')} onDrawings={(ds) => setDrawing(ds.at(-1) ?? null)} onPick={(i) => { if (ex.kind === 'candles' && !result) setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i])) }} />
      )}
      {ex.kind === 'choice' && (
        <div role="radiogroup" aria-label="Respuestas" className="grid gap-2">
          {ex.options.map((o, i) => { const right = result && i === ex.correct, wrong = result && i === choice && !right; return (
            <button key={o} type="button" role="radio" aria-checked={choice === i} disabled={!!result} onClick={() => setChoice(i)} className={cx('flex items-center gap-3 rounded-md border px-4 py-3 text-left transition-colors', right ? 'border-cyan bg-cyan/10' : wrong ? 'border-warn bg-warn/10' : choice === i ? 'border-blue bg-blue/15' : 'border-line bg-base enabled:hover:border-edge')}>
              <span className="num grid size-6 shrink-0 place-items-center rounded-sm bg-raised text-xs text-soft">{i + 1}</span>{o}{right && <Check className="ml-auto size-4 text-cyan" aria-label="Correcta" />}
            </button>) })}
        </div>
      )}
      {ex.kind === 'number' && <form onSubmit={(e) => { e.preventDefault(); check() }} className="flex max-w-xs items-center gap-3"><input autoFocus type="number" step="any" inputMode="decimal" aria-label="Tu respuesta" value={text} disabled={!!result} onChange={(e) => setText(e.target.value)} className="num h-12 w-full rounded-md border border-line bg-base px-4 text-lg focus:border-blue focus:outline-none" /><span className="text-soft">{ex.unit}</span></form>}
      {ex.kind === 'candles' && <p className="text-sm text-soft">Pulsa las velas en el gráfico. Seleccionadas: <b className="num">{picked.length}</b></p>}
      {ex.kind === 'draw' && !result && <div className="flex flex-wrap items-center gap-3 text-sm text-soft"><span>{drawing ? 'Puedes arrastrar los puntos para ajustar el dibujo.' : `Herramienta activa: ${TOOLS[ex.tool].name}. ${TOOLS[ex.tool].points > 1 ? 'Arrastra o marca los puntos' : 'Pulsa'} sobre el gráfico.`}</span>{drawing && <Button variant="ghost" size="sm" onClick={() => { eng.current?.clear(); setDrawing(null); setTool(ex.tool) }}><Eraser className="size-4" />Borrar y repetir</Button>}</div>}
      {hint && !result && ex.hint && <p className="mt-4 border-l-2 border-cyan pl-3 text-sm text-soft">{ex.hint}</p>}
      {result && (
        <div role="status" className={cx('mt-5 animate-in rounded-md border p-4', result.ok ? 'border-cyan/40 bg-cyan/5' : 'border-warn/40 bg-warn/5')}>
          <p className="font-medium">{result.ok ? 'Correcto' : 'Casi. Mira dónde está la diferencia'}</p><p className="mt-1 max-w-prose text-sm text-soft">{result.feedback}</p>
          {ex.kind === 'number' && <ol className="num mt-2 space-y-0.5 text-[13px] text-soft">{ex.steps.map((s) => <li key={s}>{s}</li>)}</ol>}
          {!result.ok && ex.solution && <p className="mt-2 text-[13px] text-mute">La solución aparece ahora sobre el gráfico.</p>}
        </div>
      )}
      <div className="mt-6 flex items-center gap-3">
        {result ? <button ref={next} type="button" onClick={onNext} className="inline-flex h-12 items-center gap-2 rounded-md bg-blue px-7 font-medium text-white hover:bg-[#4b8dff]">{result.ok ? nextLabel : <><RotateCcw className="size-4" />Seguir</>}</button> : <Button size="lg" disabled={answer === null || (typeof answer === 'number' && !Number.isFinite(answer))} onClick={() => check()}>{exam ? 'Responder' : 'Comprobar'}</Button>}
        {!result && ex.hint && !hint && !exam && <Button variant="ghost" size="lg" onClick={() => setHint(true)}><Lightbulb className="size-4" />Pista</Button>}
      </div>
    </div>
  )
}
