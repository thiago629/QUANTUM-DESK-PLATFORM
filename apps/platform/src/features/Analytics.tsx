import { CONCEPT_NAMES } from '@qd/content'
import { accuracy } from '@qd/engines'
import { addDays, num, pct, signed } from '@qd/shared'
import { buttonClass, Empty, Panel, Segmented, Stat } from '@qd/ui'
import { useMemo, useState } from 'react'
import { PageTitle } from '../components/Shell'
import { Meter, Series, type Datum } from '../components/Viz'
import { app, live, today } from '../core/app'
import { Link } from '../core/router'
import { statsOf, type StoredTrade } from './Simulator'
const short = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`
export function Analytics() {
  const s = app.use((x) => x), p = s.progress, [mode, setMode] = useState<'all' | 'main' | 'replay'>('all'), all = useMemo(() => live<StoredTrade>({ docs: s.docs } as typeof s, 'simulator_trades').map((d) => d.data).sort((a, b) => a.closedAt - b.closedAt), [s.docs]), ts = all.filter((t) => mode === 'all' || t.mode === mode), st = statsOf(ts)
  let eq = 0; const curve: Datum[] = ts.map((t, i) => ({ label: `n.º ${i + 1}`, value: (eq += t.pnl) })), rs = ts.flatMap((t) => (t.r === null ? [] : [t.r])), bins: Datum[] = [-3, -2, -1, 0, 1, 2, 3].map((b) => ({ label: b === -3 ? '< −2' : b === 3 ? '> 3' : `${b} a ${b + 1}`, value: rs.filter((r) => (b === -3 ? r < -2 : b === 3 ? r >= 3 : r >= b && r < b + 1)).length }))
  const by = [...new Set(ts.map((t) => t.symbol))].map((x) => ({ label: x, value: ts.filter((t) => t.symbol === x).reduce((a, t) => a + t.pnl, 0) })).sort((a, b) => b.value - a.value), days = Array.from({ length: 14 }, (_, i) => addDays(today(), i - 13)), cs = Object.entries(p.concepts).sort((a, b) => accuracy(b[1]) - accuracy(a[1])), planned = ts.flatMap((t) => { const j = s.docs.journals[t.id]?.data as { plan?: boolean } | undefined; return j?.plan === undefined ? [] : [{ ok: j.plan, r: t.r ?? 0 }] }), avg = (ok: boolean) => { const x = planned.filter((q) => q.ok === ok); return x.length ? x.reduce((a, q) => a + q.r, 0) / x.length : null }
  return (
    <>
      <PageTitle title="Analítica" action={<Segmented label="Cuenta" value={mode} onChange={(m: typeof mode) => setMode(m)} options={[['all', 'Todo'], ['main', 'Mercado'], ['replay', 'Replay']] as const} />}>Cómo operas en simulación y cómo aprendes. Son tus datos: solo los ves tú.</PageTitle>
      {ts.length ? <div className="grid gap-4 lg:grid-cols-2">
        <Panel className="lg:col-span-2"><div className="grid grid-cols-2 gap-6 sm:grid-cols-4"><Stat label="Resultado" value={`${signed(st.pnl)} $`} tone={st.pnl >= 0 ? 'up' : 'down'} sub={`${st.trades} operaciones`} /><Stat label="Aciertos" value={pct(st.winRate)} /><Stat label="Esperanza" value={`${signed(st.expectancyR)} R`} sub="Media por operación con stop" /><Stat label="Factor de beneficio" value={Number.isFinite(st.profitFactor) ? num(st.profitFactor) : 'Sin pérdidas'} /></div>{ts.length < 30 && <p className="mt-5 text-sm text-mute">Con menos de 30 operaciones estas cifras cambian mucho. Tómalas como orientación.</p>}</Panel>
        <Panel title="Resultado acumulado"><Series title="Resultado acumulado por operación" data={curve} format={(v) => `${num(v, 0)} $`} zero /></Panel>
        <Panel title="Distribución en múltiplos de riesgo (R)">{rs.length ? <Series kind="bar" title="Operaciones por múltiplo de riesgo" data={bins} /> : <p className="text-sm text-soft">Usa stop loss en tus operaciones para medirlas en R.</p>}</Panel>
        <Panel title="Por activo"><Series kind="bar" signed title="Resultado por activo" data={by} format={(v) => `${num(v, 0)} $`} /></Panel>
        <Panel title="Disciplina">{planned.length ? <div className="grid grid-cols-2 gap-6"><Stat label="Siguiendo el plan" value={avg(true) === null ? '–' : `${signed(avg(true)!)} R`} sub="Media" /><Stat label="Saltándote el plan" value={avg(false) === null ? '–' : `${signed(avg(false)!)} R`} sub="Media" /></div> : <p className="text-sm text-soft">Marca en el diario si seguiste tu plan. Aquí compararás el resultado de cumplirlo y de saltártelo.</p>}</Panel>
      </div> : <Empty title="Todavía no hay operaciones" action={<Link to="/simulador" className={buttonClass()}>Ir al simulador</Link>}>Cierra tu primera operación simulada para ver tu curva, tu esperanza y tu distribución de resultados.</Empty>}
      <h2 className="mt-10 mb-4 text-xl">Aprendizaje</h2>
      <div className="grid gap-4 lg:grid-cols-2"><Panel title="Minutos de práctica, últimos 14 días"><Series kind="bar" title="Minutos de práctica por día" data={days.map((d) => ({ label: short(d), value: Math.round(((p.seconds[d] ?? 0) / 60) * 10) / 10 }))} format={(v) => `${num(v, v % 1 ? 1 : 0)} min`} /></Panel><Panel title="Aciertos recientes por concepto">{cs.length ? <div className="-my-2">{cs.map(([k, c]) => <Meter key={k} label={CONCEPT_NAMES[k] ?? k} value={accuracy(c)} detail={`${pct(accuracy(c), 0)} de ${c.recent.length}`} />)}</div> : <p className="text-sm text-soft">Haz una lección y verás qué dominas y qué conviene repasar.</p>}</Panel></div>
    </>
  )
}
