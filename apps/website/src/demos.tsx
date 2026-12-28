import { CURRICULUM, DOCS } from '@qd/content'
import { closePosition, demoCandles, equityOf, generate, localTutor, newAccount, openPosition, positionSize, stepAccount, TOOLS, type ChartEngine, type ChartType, type SimAccount, type Tool } from '@qd/engines'
import { assetOf, num, signed, type DrawKind, type IndicatorConfig } from '@qd/shared'
import { Button, cx, Field, Segmented } from '@qd/ui'
import { Chart } from '@qd/ui/chart'
import { ExerciseView } from '@qd/ui/exercise'
import { useMemo, useRef, useState } from 'react'

const T0 = Date.UTC(2026, 5, 15, 12) // fecha fija: el HTML generado y el navegador pintan lo mismo
/** Ejercicios reales de la academia, corregidos por el mismo motor que usa la app. */
export function ExerciseDemo({ names = ['soporte', 'tendencia', 'fibo', 'rango'] }: { names?: string[] }) {
  const [n, setN] = useState(0), ex = useMemo(() => generate(names[n % names.length]!, 4200 + n), [n, names])
  return <div className="rounded-lg border bg-panel p-4 sm:p-6"><ExerciseView key={n} ex={ex} onAnswer={() => {}} onNext={() => setN(n + 1)} nextLabel="Otro ejercicio" /></div>
}
const EMA: IndicatorConfig[] = [{ id: 'ema', kind: 'EMA', params: [21], color: '#00E5FF' }], RSI: IndicatorConfig[] = [{ id: 'rsi', kind: 'RSI', params: [14], color: '#6FA5FF' }]
export function ChartDemo() {
  const a = assetOf('QTECH'), cs = useMemo(() => demoCandles(a, '4h', 260, T0), [a]), [tool, setTool] = useState<Tool>('cursor'), [type, setType] = useState<ChartType>('candles'), [rsi, setRsi] = useState(false), [n, setN] = useState(0), eng = useRef<ChartEngine | null>(null), ind = useMemo(() => (rsi ? [...EMA, ...RSI] : EMA), [rsi])
  return (
    <div className="overflow-hidden rounded-lg border bg-panel">
      <div className="flex flex-wrap items-center gap-3 border-b p-3"><span className="text-sm">Quantum Tech, 4h <span className="text-mute">(empresa ficticia, datos simulados)</span></span><span className="ml-auto flex flex-wrap gap-2"><Segmented label="Tipo de gráfico" value={type} onChange={(t: ChartType) => setType(t)} options={[['candles', 'Velas'], ['bars', 'Barras'], ['line', 'Línea']] as const} /><Button variant="outline" aria-pressed={rsi} onClick={() => setRsi(!rsi)}>{rsi ? 'Quitar RSI' : 'Añadir RSI'}</Button></span></div>
      <Chart label="Gráfico de demostración de Quantum Tech" candles={cs} decimals={2} indicators={ind} type={type} tool={tool} onToolDone={() => setTool('cursor')} onDrawings={(d) => setN(d.length)} onEngine={(e) => { eng.current = e }} className="h-[min(58vh,480px)]" />
      <div role="toolbar" aria-label="Herramientas de dibujo" className="scrollbar-slim flex gap-1.5 overflow-x-auto border-t p-3">{(Object.keys(TOOLS) as DrawKind[]).map((k) => <button key={k} type="button" aria-pressed={tool === k} onClick={() => setTool(tool === k ? 'cursor' : k)} className={cx('h-9 shrink-0 rounded-md border px-3 text-[13px]', tool === k ? 'border-blue bg-blue/15' : 'text-soft hover:border-edge')}>{TOOLS[k].name}</button>)}</div>
      <p className="flex min-h-12 items-center justify-between gap-4 border-t px-4 py-2 text-sm text-soft">{tool === 'cursor' || tool === 'erase' ? 'Elige una herramienta y dibuja sobre el gráfico.' : TOOLS[tool].info}{n > 0 && <Button size="sm" variant="ghost" onClick={() => eng.current?.clear()}>Borrar dibujos</Button>}</p>
    </div>
  )
}
export function SizeDemo() {
  const [v, set] = useState({ b: '10000', r: '1', e: '100', s: '96' }), f = (k: keyof typeof v) => ({ value: v[k], type: 'number', step: 'any', inputMode: 'decimal' as const, onChange: (x: React.ChangeEvent<HTMLInputElement>) => set({ ...v, [k]: x.target.value }) })
  let out; try { out = positionSize(+v.b, +v.r, +v.e, +v.s) } catch (e) { out = (e as Error).message }
  return <div className="rounded-lg border bg-panel p-5 sm:p-6"><div className="grid grid-cols-2 gap-4"><Field label="Capital" suffix="$" {...f('b')} /><Field label="Riesgo por operación" suffix="%" {...f('r')} /><Field label="Entrada" {...f('e')} /><Field label="Stop loss" {...f('s')} /></div><output className="mt-6 block border-t pt-5">{typeof out === 'string' ? <span className="text-warn">{out}</span> : <><span className="num text-4xl font-medium">{num(out.value)}</span> <span className="text-soft">unidades</span><ol className="num mt-4 space-y-1 text-[13px] text-soft">{out.steps.map((s) => <li key={s}>{s}</li>)}</ol></>}</output></div>
}
export function ReplayDemo() {
  const a = assetOf('GOLDX'), cs = useMemo(() => demoCandles(a, '1h', 160, T0), [a]), [i, setI] = useState(60), [acc, setAcc] = useState<SimAccount>(() => newAccount(10000)), c = cs[i]!, shown = useMemo(() => cs.slice(0, i + 1), [cs, i]), p = acc.positions[0], eq = equityOf(acc, c.c)
  const open = (side: 'buy' | 'sell') => { const d = c.c * 0.006, k = side === 'buy' ? 1 : -1; setAcc(openPosition(acc, { id: `t${i}`, symbol: a.symbol, side, qty: Number((100 / d).toFixed(3)), sl: c.c - d * k, tp: c.c + 2 * d * k }, c.c, c.t)) }, step = () => { setAcc(stepAccount(acc, cs[i + 1]!, a.symbol)); setI(i + 1) }
  const lines = useMemo(() => (p ? [{ price: p.entry, color: '#2F7BFF', label: 'Entrada' }, { price: p.sl!, color: '#F0525F', label: 'SL', dash: true }, { price: p.tp!, color: '#1FC98B', label: 'TP', dash: true }] : []), [p]), last = acc.trades.at(-1)
  return (
    <div className="overflow-hidden rounded-lg border bg-panel"><div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 border-b px-4 py-3 text-sm"><span>Oro de demostración, 1h <span className="text-mute">(datos simulados)</span></span><span className="num ml-auto">{num(eq)} $ <span className={eq > 10000 ? 'text-up' : eq < 10000 ? 'text-down' : 'text-mute'}>{signed(eq - 10000)}</span></span></div>
      <Chart readOnly label="Replay de demostración" view="r" candles={shown} decimals={2} lines={lines} className="h-80 sm:h-96" />
      <div className="flex flex-wrap items-center gap-2 border-t p-3"><Button onClick={step} disabled={i >= cs.length - 1}>Siguiente vela</Button>{p ? <Button variant="outline" onClick={() => setAcc(closePosition(acc, p.id, c.c, c.t))}>Cerrar posición</Button> : <><Button variant="buy" onClick={() => open('buy')}>Comprar</Button><Button variant="sell" onClick={() => open('sell')}>Vender</Button></>}<span role="status" className="text-sm text-soft">{p ? 'Riesgo de 100 $, con objetivo a dos veces el riesgo.' : last ? `Última operación: ${signed(last.pnl)} $ (${signed(last.r ?? 0)} R).` : 'Decide sin ver lo que viene.'}</span></div></div>
  )
}
const ASK = ['¿Qué es un falso rompimiento?', 'Tamaño de posición con 5000, riesgo 1 %, entrada 40 y stop 38', '¿Va a subir Bitcoin mañana?', '¿Cuándo engaña el RSI?']
export function TutorDemo({ app }: { app: string }) {
  const [q, setQ] = useState(ASK[0]!), [t, setT] = useState(''), r = useMemo(() => localTutor(q, DOCS), [q])
  return <div className="rounded-lg border bg-panel p-5 sm:p-6"><div className="flex flex-wrap gap-2">{ASK.map((x) => <button key={x} type="button" aria-pressed={q === x} onClick={() => setQ(x)} className={cx('rounded-md border px-3 py-1.5 text-left text-[13px]', q === x ? 'border-blue bg-blue/15' : 'text-soft hover:border-edge')}>{x}</button>)}</div><div role="status" className="my-6 min-h-40"><p className="mb-4 font-medium">{q}</p><div className="space-y-2.5 text-soft">{r.text.split('\n').filter(Boolean).map((l, i) => <p key={i}>{l.split(/\*\*/).map((s, k) => (k % 2 ? <strong key={k} className="font-semibold text-fg">{s}</strong> : s))}</p>)}</div>{r.links.length > 0 && <p className="mt-4 flex flex-wrap gap-x-4 text-sm">{r.links.map((l) => <a key={l.href} href={app + l.href} className="text-bluelift hover:underline">{l.title}</a>)}</p>}</div><form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (t.trim()) { setQ(t.trim()); setT('') } }}><Field label="Pregunta algo" value={t} maxLength={300} onChange={(e) => setT(e.target.value)} className="flex-1" /><Button type="submit">Preguntar</Button></form><p className="mt-3 text-[13px] text-mute">Esta demostración usa el tutor local, sin IA generativa. En la app, Intelligence también analiza capturas y sigue la conversación.</p></div>
}
/** Las diez etapas como diez velas: se elige una y se ve qué contiene. */
export function StagesDemo() {
  const [k, setK] = useState(0), s = CURRICULUM[k]!, H = [26, 34, 30, 40, 36, 46, 38, 48, 42, 54], B = [4, 14, 26, 32, 46, 56, 74, 84, 102, 116]
  return <div><div className="grid h-52 grid-cols-10 items-end gap-1 border-b sm:h-60 sm:gap-3" role="tablist" aria-label="Etapas de la academia">{CURRICULUM.map((x, i) => <button key={x.id} type="button" role="tab" aria-selected={i === k} aria-controls="etapa" aria-label={`Etapa ${x.n}: ${x.name}`} onClick={() => setK(i)} className="group relative h-full"><span aria-hidden className={cx('absolute left-1/2 w-px -translate-x-1/2', i === k ? 'bg-cyan' : 'bg-edge')} style={{ bottom: B[i]! - 4, height: H[i]! + 24 }} /><span aria-hidden className={cx('absolute inset-x-[14%] rounded-[2px] transition-colors sm:inset-x-[24%]', i === k ? 'bg-cyan' : 'bg-blue/60 group-hover:bg-blue')} style={{ bottom: B[i]! + 4, height: H[i] }} /></button>)}</div><div className="num grid grid-cols-10 gap-1 pt-2 text-center text-xs text-mute sm:gap-3" aria-hidden>{CURRICULUM.map((x, i) => <span key={x.id} className={i === k ? 'text-cyan' : ''}>{x.n}</span>)}</div><div id="etapa" role="tabpanel" className="mt-8 grid gap-x-12 gap-y-5 md:grid-cols-[1fr_2fr]"><div><h3 className="text-2xl">{s.name}</h3><p className="mt-2 text-soft">{s.info}</p></div><ul className="grid gap-x-8 gap-y-5 sm:grid-cols-3">{s.units.map((u) => <li key={u.id}><p className="font-medium">{u.name}</p><ul className="mt-1.5 space-y-1 text-sm text-soft">{u.lessons.map((l) => <li key={l.id}>{l.name}</li>)}</ul></li>)}</ul></div></div>
}
