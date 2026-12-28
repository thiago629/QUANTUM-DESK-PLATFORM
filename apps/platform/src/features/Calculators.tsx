import { fibonacci, MathError, percentChange, pipValue, positionSize, profitLoss, riskAmount, riskReward, volatility, type Calc } from '@qd/engines'
import { num, type Side } from '@qd/shared'
import { cx, Field, Segmented, Select } from '@qd/ui'
import { useState } from 'react'
import { PageTitle } from '../components/Shell'

type F = { k: string; label: string; def: string; suffix?: string; text?: boolean }
const CALCS: { id: string; name: string; info: string; fields: F[]; side?: boolean; run(v: Record<string, number>, raw: Record<string, string>, side: Side): Calc }[] = [
  { id: 'tamano', name: 'Tamaño de posición', info: 'Cuántas unidades comprar para no arriesgar más de lo previsto.', fields: [{ k: 'b', label: 'Capital', def: '10000', suffix: '$' }, { k: 'r', label: 'Riesgo por operación', def: '1', suffix: '%' }, { k: 'e', label: 'Entrada', def: '100' }, { k: 's', label: 'Stop loss', def: '98' }], run: (v) => positionSize(v.b!, v.r!, v.e!, v.s!) },
  { id: 'riesgo', name: 'Riesgo', info: 'Pérdida máxima de una operación según tu regla.', fields: [{ k: 'b', label: 'Capital', def: '10000', suffix: '$' }, { k: 'r', label: 'Riesgo', def: '1', suffix: '%' }], run: (v) => riskAmount(v.b!, v.r!) },
  { id: 'rr', name: 'Riesgo / beneficio', info: 'Cuánto buscas ganar por cada unidad que arriesgas.', fields: [{ k: 'e', label: 'Entrada', def: '100' }, { k: 's', label: 'Stop loss', def: '98' }, { k: 't', label: 'Objetivo', def: '105' }], run: (v) => riskReward(v.e!, v.s!, v.t!) },
  { id: 'fibo', name: 'Fibonacci', info: 'Niveles de retroceso entre el inicio y el final de un impulso.', fields: [{ k: 'a', label: 'Inicio del impulso', def: '100' }, { k: 'b', label: 'Final del impulso', def: '150' }], run: (v) => fibonacci(v.a!, v.b!) },
  { id: 'pct', name: 'Porcentaje', info: 'Variación entre dos valores.', fields: [{ k: 'a', label: 'Valor inicial', def: '80' }, { k: 'b', label: 'Valor final', def: '92' }], run: (v) => percentChange(v.a!, v.b!) },
  { id: 'pip', name: 'Pips', info: 'Valor en dólares de un movimiento en divisas.', fields: [{ k: 'l', label: 'Lotes', def: '0.1' }, { k: 'p', label: 'Tamaño del pip', def: '0.0001' }, { k: 'q', label: 'Dólares por unidad de la divisa cotizada', def: '1' }, { k: 'n', label: 'Pips', def: '25' }], run: (v) => pipValue(v.l!, v.p!, v.q!, v.n!) },
  { id: 'pnl', name: 'Ganancia / pérdida', info: 'Resultado de una operación, comisiones incluidas.', side: true, fields: [{ k: 'e', label: 'Entrada', def: '100' }, { k: 'x', label: 'Salida', def: '108' }, { k: 'q', label: 'Cantidad', def: '10' }, { k: 'f', label: 'Comisión por lado', def: '0.1', suffix: '%' }], run: (v, _r, s) => profitLoss(s, v.e!, v.x!, v.q!, v.f!) },
  { id: 'vol', name: 'Volatilidad', info: 'Desviación de los retornos, anualizada.', fields: [{ k: 'c', label: 'Cierres separados por espacios', def: '100 102 101 104 103 106 105', text: true }, { k: 'n', label: 'Periodos por año', def: '252' }], run: (v, r) => volatility(r.c!.trim().split(/[\s;]+/).map((x) => Number(x.replace(',', '.'))), v.n!) },
]
export function Calculators({ initial = 'tamano', compact }: { initial?: string; compact?: boolean }) {
  const [id, setId] = useState(initial), [all, setAll] = useState<Record<string, Record<string, string>>>({}), [side, setSide] = useState<Side>('buy'), c = CALCS.find((x) => x.id === id)!, raw = { ...Object.fromEntries(c.fields.map((f) => [f.k, f.def])), ...all[id] }
  let r: Calc | null = null, err = ''
  try { const v = Object.fromEntries(c.fields.map((f) => [f.k, f.text ? 0 : raw[f.k]!.trim() === '' ? NaN : Number(raw[f.k])])); r = c.run(v, raw, side); if (!Number.isFinite(r.value)) throw new MathError('Completa todos los campos con números.') } catch (e) { r = null; err = e instanceof MathError ? e.message : 'Completa todos los campos con números.' }
  return (
    <div className={cx(!compact && 'grid gap-6 md:grid-cols-[220px_minmax(0,1fr)]')}>
      {compact ? <Select label="Calculadora" value={id} onChange={(e) => setId(e.target.value)} className="mb-5">{CALCS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select> : <div role="tablist" aria-label="Calculadoras" className="scrollbar-slim flex gap-1 overflow-x-auto md:flex-col">{CALCS.map((x) => <button key={x.id} type="button" role="tab" aria-selected={x.id === id} onClick={() => setId(x.id)} className={cx('shrink-0 rounded-md px-3 py-2.5 text-left text-sm', x.id === id ? 'bg-raised font-medium' : 'text-soft hover:bg-panel')}>{x.name}</button>)}</div>}
      <div className={cx(!compact && 'grid gap-8 rounded-lg border bg-panel p-6 lg:grid-cols-2')}>
        <div><p className="mb-5 text-sm text-soft">{c.info}</p><div className="grid grid-cols-2 gap-x-4 gap-y-4">{c.side && <Segmented label="Dirección" className="col-span-2 justify-self-start" value={side} onChange={(v: Side) => setSide(v)} options={[['buy', 'Compra'], ['sell', 'Venta']] as const} />}{c.fields.map((f) => <Field key={f.k} className={cx(f.text && 'col-span-2')} label={f.label} suffix={f.suffix} type={f.text ? 'text' : 'number'} step="any" inputMode="decimal" value={raw[f.k]} onChange={(e) => setAll({ ...all, [id]: { ...all[id], [f.k]: e.target.value } })} />)}</div></div>
        <output className={cx('block', compact && 'mt-6 border-t pt-5')}>{r ? <><p className="num text-3xl font-medium">{num(r.value, Math.abs(r.value) < 1 ? 4 : 2)} <span className="text-lg text-soft">{r.unit}</span></p><p className="mt-5 text-[13px] text-mute">Fórmula</p><p className="num mt-1 text-sm">{r.formula}</p><p className="mt-4 text-[13px] text-mute">Paso a paso</p><ol className="num mt-1 space-y-1 text-sm text-soft">{r.steps.map((s) => <li key={s}>{s}</li>)}</ol>{r.extra && <dl className="mt-5 divide-y border-t">{Object.entries(r.extra).map(([k, v]) => <div key={k} className="flex justify-between py-2 text-sm"><dt className="text-soft">{k}</dt><dd className="num">{v}</dd></div>)}</dl>}</> : <p role="status" className="text-sm text-warn">{err}</p>}</output>
      </div>
    </div>
  )
}
export const CalculatorsPage = () => <><PageTitle title="Calculadoras">Cada resultado muestra su fórmula y los pasos, para que puedas repetirlo a mano.</PageTitle><Calculators /></>
