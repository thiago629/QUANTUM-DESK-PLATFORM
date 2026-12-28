import { INDICATORS, TOOLS, type ChartEngine, type ChartType, type Tool } from '@qd/engines'
import { ASSETS, assetOf, num, PLANS, signed, TF_MS, TIMEFRAMES, uid, type Candle, type DataOrigin, type DrawKind, type Drawing, type IndicatorConfig, type IndicatorKind, type Timeframe } from '@qd/shared'
import { Button, cx, Empty, Field, IconButton, Modal, Select, Skeleton, Tag } from '@qd/ui'
import { ArrowUpRight, Calculator, Camera, ChartNoAxesColumn, Copy, Crosshair, Eraser, FolderOpen, Highlighter, Lock, LockOpen, Magnet, Maximize, MessageSquareText, Minus, MoveUpRight, Redo2, Ruler, Save, SeparatorVertical, Slash, SlidersHorizontal, Square, Trash2, TrendingUp, Type, Undo2, X, ZoomIn, ZoomOut } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chart } from '../components/Chart'
import { app, dropDoc, live, putDoc, toast, type Layout } from '../core/app'
import { go, query } from '../core/router'
import { getCandles, mergeCandles, ORIGIN } from '../services/market'
import { Calculators } from './Calculators'

const Fib = ({ v = 0 }: { v?: number }) => <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={1.75} aria-hidden>{v === 2 ? <path d="M3 21 21 3M3 21 21 9M3 21l18-6" /> : <><path d="M3 5h18M3 11h18M3 15h18M3 20h18" />{v === 1 && <path d="m6 20 5-15 5 10" />}</>}</svg>
const Channel = () => <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={1.75} aria-hidden><path d="M3 14 17 3M7 21 21 10" /></svg>
const Pos = ({ up }: { up?: boolean }) => <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden><path d="M4 4h16v8H4z" fill={up ? '#1FC98B' : '#F0525F'} opacity=".75" /><path d="M4 13h16v7H4z" fill={up ? '#F0525F' : '#1FC98B'} opacity=".75" /></svg>
const I = 'size-[18px]'
const TOOLBAR: [DrawKind, React.ReactNode][] = [['trend', <Slash className={I} />], ['ray', <MoveUpRight className={I} />], ['extended', <TrendingUp className={I} />], ['hline', <Minus className={I} />], ['vline', <SeparatorVertical className={I} />], ['channel', <Channel />], ['rect', <Square className={I} />], ['fib', <Fib />], ['fibext', <Fib v={1} />], ['fibfan', <Fib v={2} />], ['long', <Pos up />], ['short', <Pos />], ['measure', <Ruler className={I} />], ['arrow', <ArrowUpRight className={I} />], ['text', <Type className={I} />], ['highlight', <Highlighter className={I} />]]
const COLORS = ['#2F7BFF', '#00E5FF', '#E8ECF2', '#F5A524', '#1FC98B', '#F0525F', '#B07CFF']
const IND_COLORS = ['#00E5FF', '#F5A524', '#B07CFF', '#E8ECF2', '#2F7BFF', '#F27EB4']
interface Workspace { symbol: string; tf: Timeframe; type: ChartType; indicators: IndicatorConfig[] }
const START: Workspace = { symbol: 'BTCUSDT', tf: '1h', type: 'candles', indicators: [{ id: 'v', kind: 'VOL', params: [], color: '#2F7BFF' }, { id: 'e', kind: 'EMA', params: [21], color: '#00E5FF' }] }

export function useMarket(symbol: string, tf: Timeframe, on = true) {
  const [st, set] = useState<{ key: string; candles: Candle[]; origin: DataOrigin; note: string; error: string }>({ key: '', candles: [], origin: 'demo', note: '', error: '' }), key = `${symbol}:${tf}`, busy = useRef(false), [n, retry] = useState(0)
  useEffect(() => {
    if (!on) return
    const c = new AbortController(); let timer = 0
    getCandles(symbol, tf, { limit: 500, signal: c.signal }).then((r) => {
      if (c.signal.aborted) return
      set({ key, candles: r.candles, origin: r.origin, note: r.note, error: '' })
      timer = window.setInterval(() => { if (document.visibilityState === 'visible' && navigator.onLine) getCandles(symbol, tf, { limit: 3, signal: c.signal }).then((x) => set((s) => (s.key === key && x.origin !== 'historical' ? { ...s, origin: x.origin, note: x.note, candles: mergeCandles(s.candles, x.candles) } : s))).catch(() => undefined) }, 5000)
    }).catch((e: Error) => { if (!c.signal.aborted) set({ key, candles: [], origin: 'demo', note: '', error: e.message }) })
    return () => { c.abort(); clearInterval(timer) }
  }, [symbol, tf, key, on, n])
  const older = useCallback((before: number) => { if (busy.current) return; busy.current = true; getCandles(symbol, tf, { limit: 500, end: before - 1 }).then((r) => set((s) => (s.key === key ? { ...s, candles: mergeCandles(r.candles, s.candles) } : s))).catch(() => undefined).finally(() => { busy.current = false }) }, [symbol, tf, key])
  return { ...st, loading: st.key !== key, older, retry: () => retry((x) => x + 1) }
}
export const AssetSelect = ({ value, onChange }: { value: string; onChange(s: string): void }) => <Select label="Activo" hideLabel value={value} onChange={(e) => onChange(e.target.value)} className="w-44 shrink-0">{[...new Set(ASSETS.map((a) => a.market))].map((m) => <optgroup key={m} label={m}>{ASSETS.filter((a) => a.market === m).map((a) => <option key={a.symbol} value={a.symbol}>{a.symbol} · {a.name}</option>)}</optgroup>)}</Select>

export function Lab() {
  const docs = app.use((s) => s.docs), [ws, setWs] = useState<Workspace>(() => { const saved = app.get().docs.saved_content.workspace?.data as Workspace | undefined, a = query('activo'); return { ...START, ...saved, ...(a ? { symbol: assetOf(a).symbol } : {}) } })
  const m = useMarket(ws.symbol, ws.tf), a = assetOf(ws.symbol), eng = useRef<ChartEngine | null>(null), loaded = useRef(''), [tool, setTool] = useState<Tool>('cursor'), [magnet, setMagnet] = useState(false), [style, setStyle] = useState({ color: COLORS[0]!, width: 2 }), [sel, setSel] = useState<Drawing | null>(null), [hist, setHist] = useState({ canUndo: false, canRedo: false, n: 0 }), [hover, setHover] = useState<Candle | null>(null), [panel, setPanel] = useState<'' | 'indicadores' | 'guardados' | 'calculadora' | 'guardar'>(''), [name, setName] = useState(''), [reload, setReload] = useState(0)
  const update = (p: Partial<Workspace>) => setWs((w) => { const n = { ...w, ...p }; putDoc('saved_content', 'workspace', n); return n })
  // Los dibujos se guardan por activo; se cargan una vez que hay velas para situarlos.
  useEffect(() => { if (!m.loading && m.candles.length && loaded.current !== ws.symbol && eng.current) { const ds = (app.get().docs.user_drawings[ws.symbol]?.data as { drawings?: Drawing[] } | undefined)?.drawings ?? []; loaded.current = ''; eng.current.setDrawings(ds); loaded.current = ws.symbol } }, [m.loading, m.candles.length, ws.symbol, reload])
  const onDrawings = (ds: Drawing[], h: { canUndo: boolean; canRedo: boolean }) => { setHist({ ...h, n: ds.length }); if (loaded.current === ws.symbol) putDoc('user_drawings', ws.symbol, { drawings: ds }) }
  const openLayout = useCallback((l: Layout) => {
    setPanel('')
    if (l.template) { update({ type: l.type, indicators: l.indicators }); toast(`Plantilla «${l.name}» aplicada`); return }
    putDoc('user_drawings', l.symbol, { drawings: l.drawings }); loaded.current = ''; setReload((n) => n + 1); update({ symbol: l.symbol, tf: l.tf, type: l.type, indicators: l.indicators })
  }, [])
  useEffect(() => { const id = query('guardado'), l = id && (app.get().docs.chart_layouts[id]?.data as Layout | undefined); if (l) { openLayout(l); go('/graficos', true) } }, [openLayout])
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.target instanceof HTMLElement && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key.toLowerCase(), g = eng.current; if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); if (e.shiftKey) g?.redo(); else g?.undo() } else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); g?.redo() } else if (k === 'delete' || k === 'backspace') g?.removeSelected(); else if (k === 'escape') { g?.cancel(); setTool('cursor') } }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [])
  const layouts = useMemo(() => live<Layout>({ docs } as never, 'chart_layouts'), [docs]), c = hover ?? m.candles.at(-1), prev = c && m.candles[m.candles.indexOf(c) - 1], chg = c ? (prev ? c.c / prev.c - 1 : c.c / c.o - 1) : 0
  const save = (template: boolean) => { const n = name.trim() || `${ws.symbol} ${ws.tf}`; if (layouts.length >= PLANS.free.layouts) return toast(`Has llegado al límite de ${PLANS.free.layouts} gráficos guardados. Borra alguno para continuar.`, 'error'); putDoc<Layout>('chart_layouts', uid(), { name: n, ...ws, drawings: template ? [] : (eng.current?.drawings ?? []), template }); setName(''); setPanel(''); toast(`${template ? 'Plantilla' : 'Gráfico'} «${n}» guardado`) }
  const shot = () => { const u = eng.current?.snapshot(); if (!u) return; const l = document.createElement('a'); l.href = u; l.download = `${ws.symbol}-${ws.tf}.png`; l.click() }
  const ask = () => { sessionStorage.setItem('qd-chart', JSON.stringify({ image: eng.current?.snapshot(), context: `Activo ${a.symbol} (${a.name}), velas de ${ws.tf}. Procedencia: ${ORIGIN[m.origin]}. Últimas 60 velas [apertura,máximo,mínimo,cierre]: ${m.candles.slice(-60).map((x) => `[${[x.o, x.h, x.l, x.c].map((v) => v.toFixed(a.decimals)).join(',')}]`).join(' ')}` })); go('/ia') }
  const tools = <><IconButton label="Cursor" active={tool === 'cursor'} onClick={() => setTool('cursor')}><Crosshair className={I} /></IconButton>{TOOLBAR.map(([k, icon]) => <IconButton key={k} label={TOOLS[k].name} active={tool === k} onClick={() => setTool(tool === k ? 'cursor' : k)}>{icon}</IconButton>)}<IconButton label="Borrador" active={tool === 'erase'} onClick={() => setTool(tool === 'erase' ? 'cursor' : 'erase')}><Eraser className={I} /></IconButton><IconButton label="Imán: ajustar a la vela" active={magnet} onClick={() => setMagnet(!magnet)}><Magnet className={I} /></IconButton></>
  return (
    <div className="flex h-[calc(100dvh-56px)] flex-col pb-[calc(60px+env(safe-area-inset-bottom))] lg:pb-0">
      <h1 className="sr-only">Quantum Charts</h1>
      <div className="scrollbar-slim flex shrink-0 items-center gap-2 overflow-x-auto border-b px-3 py-2">
        <AssetSelect value={ws.symbol} onChange={(symbol) => update({ symbol })} />
        <div role="radiogroup" aria-label="Temporalidad" className="flex shrink-0">{TIMEFRAMES.map((t) => <button key={t} type="button" role="radio" aria-checked={ws.tf === t} onClick={() => update({ tf: t })} className={cx('num h-9 rounded-md px-2.5 text-[13px]', ws.tf === t ? 'bg-raised text-fg' : 'text-mute hover:text-fg')}>{t}</button>)}</div>
        <Select label="Tipo de gráfico" hideLabel className="w-28 shrink-0" value={ws.type} onChange={(e) => update({ type: e.target.value as ChartType })}><option value="candles">Velas</option><option value="bars">Barras</option><option value="line">Línea</option></Select>
        <Button variant="ghost" size="sm" onClick={() => setPanel('indicadores')}><SlidersHorizontal className="size-4" />Indicadores</Button>
        <Button variant="ghost" size="sm" onClick={() => setPanel('calculadora')}><Calculator className="size-4" /><span className="lg:max-[1500px]:sr-only">Calcular</span></Button>
        <Button variant="ghost" size="sm" onClick={() => setPanel('guardados')}><FolderOpen className="size-4" /><span className="lg:max-[1500px]:sr-only">Guardados</span></Button>
        <Button variant="ghost" size="sm" onClick={() => setPanel('guardar')}><Save className="size-4" />Guardar</Button>
        <span className="ml-auto flex shrink-0"><IconButton label="Preguntar a Intelligence sobre este gráfico" onClick={ask}><MessageSquareText className={I} /></IconButton><IconButton label="Descargar imagen" onClick={shot}><Camera className={I} /></IconButton></span>
      </div>
      <div className="flex min-h-0 flex-1">
        <div role="toolbar" aria-label="Herramientas de dibujo" className="scrollbar-slim hidden w-12 shrink-0 flex-col items-center gap-0.5 overflow-y-auto border-r py-2 md:flex">{tools}</div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 border-b px-3 py-1.5 text-xs">
            {sel ? <>
              <span className="text-soft">{TOOLS[sel.kind].name}</span><span className="flex gap-1.5">{COLORS.map((x) => <button key={x} type="button" aria-label={`Color ${x}`} aria-pressed={sel.color === x} onClick={() => { const s = { color: x, width: sel.width }; setStyle(s) }} className={cx('size-5 rounded-full border-2', sel.color === x ? 'border-white' : 'border-transparent')} style={{ background: x }} />)}</span>
              <span className="flex">{[1, 2, 3, 4].map((w) => <button key={w} type="button" aria-label={`Grosor ${w}`} aria-pressed={sel.width === w} onClick={() => setStyle({ color: sel.color, width: w })} className={cx('grid h-8 w-8 place-items-center rounded-sm', sel.width === w && 'bg-raised')}><i className="block w-4 bg-fg" style={{ height: w }} /></button>)}</span>
              {sel.kind === 'text' && <input aria-label="Texto de la anotación" value={sel.text ?? ''} maxLength={80} onChange={(e) => eng.current?.patchSelected({ text: e.target.value })} className="h-8 w-40 rounded-md border bg-base px-2 text-sm" />}
              <IconButton label={sel.locked ? 'Desbloquear' : 'Bloquear'} active={sel.locked} onClick={() => eng.current?.patchSelected({ locked: !sel.locked })}>{sel.locked ? <Lock className="size-4" /> : <LockOpen className="size-4" />}</IconButton><IconButton label="Duplicar" onClick={() => { const g = eng.current; if (g) g.setDrawings([...g.drawings, { ...sel, id: uid(), locked: false, pts: sel.pts.map((p) => ({ t: p.t + TF_MS[ws.tf] * 4, p: p.p })) }]) }}><Copy className="size-4" /></IconButton><IconButton label="Eliminar dibujo" disabled={sel.locked} onClick={() => eng.current?.removeSelected()}><Trash2 className="size-4" /></IconButton>
            </> : c && <div className="num flex flex-wrap items-center gap-x-3 text-soft"><b className="text-sm font-medium text-fg">{num(c.c, a.decimals)}</b><span className={chg >= 0 ? 'text-up' : 'text-down'}>{signed(chg * 100)} %</span><span className="hidden sm:inline">A {num(c.o, a.decimals)}</span><span className="hidden sm:inline">Máx {num(c.h, a.decimals)}</span><span className="hidden sm:inline">Mín {num(c.l, a.decimals)}</span></div>}
            <span className="ml-auto flex items-center"><span title={m.note}><Tag tone={m.origin === 'realtime' ? 'blue' : 'warn'}>{ORIGIN[m.origin]}</Tag></span><IconButton label="Deshacer" disabled={!hist.canUndo} onClick={() => eng.current?.undo()}><Undo2 className="size-4" /></IconButton><IconButton label="Rehacer" disabled={!hist.canRedo} onClick={() => eng.current?.redo()}><Redo2 className="size-4" /></IconButton><IconButton label="Borrar todos los dibujos sin bloquear" disabled={!hist.n} onClick={() => { eng.current?.clear(); toast('Dibujos borrados. Puedes deshacerlo.') }}><X className="size-4" /></IconButton><span className="hidden sm:flex"><IconButton label="Alejar" onClick={() => eng.current?.zoom(0.8)}><ZoomOut className="size-4" /></IconButton><IconButton label="Acercar" onClick={() => eng.current?.zoom(1.25)}><ZoomIn className="size-4" /></IconButton></span><IconButton label="Ajustar vista" onClick={() => eng.current?.fit()}><Maximize className="size-4" /></IconButton></span>
          </div>
          <div className="relative min-h-0 flex-1">
            <Chart className="h-full" label={`Gráfico de ${a.name}, temporalidad ${ws.tf}. Procedencia: ${ORIGIN[m.origin]}`} view={`${ws.symbol}${ws.tf}${m.loading}`} candles={m.loading ? [] : m.candles} step={TF_MS[ws.tf]} decimals={a.decimals} type={ws.type} indicators={ws.indicators} tool={tool} magnet={magnet} style={style} onEngine={(e) => { eng.current = e }} onDrawings={onDrawings} onSelect={setSel} onToolDone={() => setTool('cursor')} onHover={setHover} onNeedHistory={m.older} />
            {m.loading && <Skeleton className="absolute inset-4" />}{m.error && <div className="absolute inset-0 grid place-items-center bg-base p-6"><Empty title="No hay precios que mostrar" action={<Button variant="outline" onClick={m.retry}>Reintentar</Button>}>{m.error}</Empty></div>}
          </div>
          <div role="toolbar" aria-label="Herramientas de dibujo" className="scrollbar-slim flex shrink-0 gap-0.5 overflow-x-auto border-t px-2 py-1 md:hidden">{tools}</div>
        </div>
      </div>
      <Modal open={panel === 'indicadores'} onClose={() => setPanel('')} title="Indicadores"><IndicatorPanel list={ws.indicators} onChange={(indicators) => update({ indicators })} /></Modal>
      <Modal open={panel === 'calculadora'} onClose={() => setPanel('')} title="Calculadora"><Calculators compact /></Modal>
      <Modal open={panel === 'guardar'} onClose={() => setPanel('')} title="Guardar"><Field label="Nombre" value={name} maxLength={60} placeholder={`${ws.symbol} ${ws.tf}`} onChange={(e) => setName(e.target.value)} hint="Una plantilla guarda indicadores y estilo, sin activo ni dibujos." /><div className="mt-5 flex gap-3"><Button onClick={() => save(false)}>Guardar gráfico</Button><Button variant="outline" onClick={() => save(true)}>Guardar como plantilla</Button></div></Modal>
      <Modal open={panel === 'guardados'} onClose={() => setPanel('')} title="Gráficos y plantillas">{layouts.length ? <ul className="divide-y">{layouts.map((l) => <li key={l.id} className="flex items-center gap-3 py-2.5"><button type="button" onClick={() => openLayout(l.data)} className="min-w-0 flex-1 text-left hover:text-bluelift"><span className="block truncate text-sm">{l.data.name}</span><span className="num block text-xs text-mute">{l.data.template ? 'Plantilla' : `${l.data.symbol} ${l.data.tf}`} · {new Date(l.updated_at).toLocaleDateString('es-ES')}</span></button><IconButton label={`Borrar ${l.data.name}`} onClick={() => { dropDoc('chart_layouts', l.id); toast('Eliminado') }}><Trash2 className="size-4" /></IconButton></li>)}</ul> : <Empty title="No hay nada guardado">Guarda un gráfico para volver a él con sus dibujos e indicadores.</Empty>}</Modal>
    </div>
  )
}
function IndicatorPanel({ list, onChange }: { list: IndicatorConfig[]; onChange(l: IndicatorConfig[]): void }) {
  const patch = (id: string, p: Partial<IndicatorConfig>) => onChange(list.map((x) => (x.id === id ? { ...x, ...p } : x)))
  return <>{list.length > 0 && <ul className="mb-6 divide-y border-b">{list.map((x) => { const d = INDICATORS[x.kind]; return <li key={x.id} className="flex flex-wrap items-end gap-3 py-3"><div className="min-w-32 flex-1"><p className="text-sm font-medium">{d.name}</p><p className="text-xs text-mute">{d.info}</p></div>{d.params.map((q, i) => <label key={q.label} className="text-xs text-mute">{q.label}<input type="number" min={q.min} max={q.max} step={q.min < 1 ? 0.5 : 1} defaultValue={x.params[i]} onChange={(e) => { const v = Number(e.target.value); if (v >= q.min && v <= q.max) patch(x.id, { params: x.params.map((y, k) => (k === i ? v : y)) }) }} className="num mt-1 block h-9 w-18 rounded-md border bg-base px-2 text-sm text-fg" /></label>)}{x.kind !== 'VOL' && <input type="color" aria-label={`Color de ${d.name}`} value={x.color} onChange={(e) => patch(x.id, { color: e.target.value })} className="h-9 w-9 rounded-md border bg-base p-1" />}<IconButton label={`Quitar ${d.name}`} onClick={() => onChange(list.filter((y) => y.id !== x.id))}><Trash2 className="size-4" /></IconButton></li> })}</ul>}
    <p className="mb-2 text-sm text-soft">Añadir</p><div className="flex flex-wrap gap-2">{(Object.keys(INDICATORS) as IndicatorKind[]).map((k) => <Button key={k} size="sm" variant="outline" disabled={k === 'VOL' && list.some((x) => x.kind === 'VOL')} onClick={() => onChange([...list, { id: uid(), kind: k, params: INDICATORS[k].params.map((q) => q.def), color: IND_COLORS[list.length % IND_COLORS.length]! }])}><ChartNoAxesColumn className="size-4" />{INDICATORS[k].name}</Button>)}</div></>
}
