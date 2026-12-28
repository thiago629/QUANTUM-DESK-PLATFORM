import { CONCEPT_NAMES, CURRICULUM, LIBRARY, MISSIONS } from '@qd/content'
import { accuracy, dueConcepts, lessonsOf, levelOf, missionPeriod, missionsFor, nextLesson, type CandleResponse } from '@qd/engines'
import { addDays, assetOf, hash, num, pct, signed } from '@qd/shared'
import { buttonClass, cx, Empty, Mascot, Panel, Progress, Skeleton, Tag } from '@qd/ui'
import { ArrowRight, Check } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Chart, Demo } from '../components/Chart'
import { app, live, streak, today, type Layout } from '../core/app'
import { Link } from '../core/router'
import { getCandles, ORIGIN } from '../services/market'

export function Week() {
  const s = app.use((x) => x), day = today(), done = new Set(s.progress.days), names = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
  return <ol className="flex gap-1.5" aria-label="Últimos siete días">{Array.from({ length: 7 }, (_, i) => addDays(day, i - 6)).map((d) => { const n = names[(new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7]; return <li key={d} aria-label={`${d}: ${done.has(d) ? 'practicado' : 'sin práctica'}`} className={cx('grid h-9 flex-1 place-items-center rounded-sm text-xs', done.has(d) ? 'bg-blue text-white' : d === day ? 'border border-dashed border-edge text-soft' : 'bg-raised text-mute')}>{done.has(d) ? <Check className="size-3.5" /> : n}</li> })}</ol>
}
function QuickChart() {
  const [r, set] = useState<CandleResponse | null>(null), [err, setErr] = useState(''), a = assetOf('BTCUSDT')
  useEffect(() => { const c = new AbortController(); getCandles(a.symbol, '4h', { limit: 300, signal: c.signal }).then((x) => set({ ...x, candles: x.candles.slice(-90) })).catch((e: Error) => !c.signal.aborted && setErr(e.message)); return () => c.abort() }, [a.symbol])
  const last = r?.candles.at(-1), chg = r && last ? last.c / r.candles.at(-7)!.c - 1 : 0
  return (
    <Panel flush className="flex flex-col overflow-hidden lg:col-span-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4"><h2 className="text-[15px]">{a.name}</h2>{last && <><b className="num font-medium">{num(last.c)}</b><span className={cx('num text-sm', chg >= 0 ? 'text-up' : 'text-down')}>{signed(chg * 100)} % en 24 h</span><span className="text-xs text-mute">{ORIGIN[r!.origin]}</span></>}<Link to="/graficos" className="ml-auto inline-flex items-center gap-1.5 text-sm text-bluelift hover:underline">Abrir Quantum Charts<ArrowRight className="size-4" /></Link></div>
      {err ? <p className="px-5 pb-6 text-sm text-soft">{err}</p> : r ? <Chart readOnly compact label={`Gráfico de ${a.name} en velas de 4 horas`} candles={r.candles} decimals={a.decimals} className="h-72 border-t" /> : <Skeleton className="m-5 h-60" />}
    </Panel>
  )
}
export function Dashboard() {
  const s = app.use((x) => x), p = s.progress, day = today(), st = streak(p, s.tz), next = nextLesson(CURRICULUM, p), lv = levelOf(p.xp), total = lessonsOf(CURRICULUM).length, done = Object.keys(p.lessons).length, due = dueConcepts(p, day)
  const missions = missionsFor(MISSIONS, day), layouts = live<Layout>(s, 'chart_layouts').filter((l) => !l.data.template).slice(0, 3), demo = next?.lesson?.cards.find((c) => c.demo)?.demo ?? 'tendencia', weakest = due[0], rec = LIBRARY.filter((c) => c.drill).at(hash(day) % LIBRARY.filter((c) => c.drill).length)!
  return (
    <>
      <h1 className="mb-6 text-[26px] sm:text-3xl">{s.name ? `Hola, ${s.name}` : 'Tu mesa de trabajo'}</h1>
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="grid overflow-hidden rounded-lg border bg-panel sm:grid-cols-2 lg:col-span-2">
          {next ? <div className="flex flex-col p-6"><p className="text-sm text-bluelift">Etapa {next.stage.n}: {next.stage.name}</p><h2 className="mt-2 text-2xl">{next.lesson ? next.lesson.name : `Examen: ${next.unit.name}`}</h2><p className="mt-2 text-sm text-soft">{next.lesson ? next.lesson.cards[0]!.text.split('. ')[0] + '.' : 'Has terminado las lecciones de esta unidad. Demuestra lo aprendido con el 80 % de aciertos.'}</p><Link to={next.lesson ? `/leccion/${next.lesson.id}` : `/examen/${next.unit.id}`} className={cx(buttonClass('primary', 'lg'), 'mt-6 self-start')}>{done ? 'Continuar' : 'Empezar'}<ArrowRight className="size-4" /></Link><div className="mt-auto pt-8"><Progress value={done / total} label="Progreso en la academia" /><p className="mt-2 text-[13px] text-mute"><span className="num">{done}</span> de <span className="num">{total}</span> lecciones</p></div></div>
            : <div className="p-6"><h2 className="text-2xl">Has completado la academia</h2><p className="mt-2 text-soft">Mantén lo aprendido con el repaso diario.</p><Link to="/repaso" className={cx(buttonClass('primary', 'lg'), 'mt-6')}>Repasar</Link></div>}
          <div className="border-t p-4 sm:border-t-0 sm:border-l"><Demo name={demo} seed={7} className="h-60 sm:h-64" /></div>
        </section>
        <Panel>
          <div className="flex items-center gap-4"><Mascot full size={84} className={cx(!st.doneToday && 'opacity-80')} /><div><p className="num text-4xl font-medium">{st.current}</p><p className="text-sm text-soft">{st.current === 1 ? 'día de racha' : 'días de racha'}</p></div></div>
          <p className="mt-4 mb-3 text-sm text-soft">{st.doneToday ? 'Hoy ya has practicado. Vuelve mañana para seguir sumando.' : st.current ? 'Te falta practicar hoy para mantenerla.' : 'Un solo ejercicio enciende la racha.'}</p><Week />
          <div className="mt-5 border-t pt-4"><div className="flex justify-between text-sm"><span>Nivel {lv.level}</span><span className="num text-mute">{lv.into} / {lv.need} XP</span></div><Progress className="mt-2" value={lv.into / lv.need} label="Progreso de nivel" /></div>
        </Panel>
        <QuickChart />
        {s.features.challenges && <Panel title="Retos de hoy" action={<Link to="/retos" className="text-sm text-bluelift hover:underline">Ver todos</Link>}><ul className="-my-2 divide-y">{missions.map((m) => { const ok = !!p.ledger[`ch:${missionPeriod(m, day)}:${m.id}`]; return <li key={m.id}><Link to={`/reto/${m.id}`} className="group flex items-center gap-3 py-3"><span className={cx('grid size-7 shrink-0 place-items-center rounded-sm', ok ? 'bg-blue text-white' : 'bg-raised text-mute')}>{ok ? <Check className="size-4" /> : <span className="num text-xs">{m.items.length}</span>}</span><span className="min-w-0"><span className="block text-sm group-hover:text-bluelift">{m.name}</span><span className="block truncate text-[13px] text-mute">{m.info}</span></span>{m.period === 'weekly' && <span className="ml-auto"><Tag>Semanal</Tag></span>}</Link></li> })}</ul></Panel>}
        <Panel title="Para ti hoy">
          {weakest ? <><p className="text-sm text-soft">Refuerza <b className="font-medium text-fg">{CONCEPT_NAMES[weakest] ?? weakest}</b>: aciertas el {pct(accuracy(p.concepts[weakest]), 0)} en tus últimos intentos.</p><Link to="/repaso" className={cx(buttonClass('outline'), 'mt-4')}>Repaso de 8 ejercicios</Link></> : <><p className="text-sm text-soft">Lectura recomendada: <b className="font-medium text-fg">{rec.title}</b>. {rec.body.split('. ')[0]}.</p><Link to={`/biblioteca/${rec.id}`} className={cx(buttonClass('outline'), 'mt-4')}>Leer y practicar</Link></>}
        </Panel>
        <Panel title="Últimos análisis">{layouts.length ? <ul className="-my-2 divide-y">{layouts.map((l) => <li key={l.id}><Link to={`/graficos?guardado=${l.id}`} className="flex items-baseline justify-between gap-3 py-3 text-sm hover:text-bluelift"><span className="truncate">{l.data.name}</span><span className="num shrink-0 text-xs text-mute">{l.data.symbol} {l.data.tf}</span></Link></li>)}</ul> : <Empty title="Aún no has guardado gráficos" action={<Link to="/graficos" className="text-sm text-bluelift hover:underline">Crear un análisis</Link>}>Dibuja sobre un activo y guárdalo para revisarlo después.</Empty>}</Panel>
        <Panel title="Actividad reciente">{p.log.length ? <ul className="-my-2 divide-y">{p.log.slice(0, 5).map((l, i) => <li key={i} className="flex items-baseline justify-between gap-3 py-2.5 text-sm"><span className="truncate text-soft">{l.text}</span>{l.xp > 0 && <span className="num shrink-0 text-xs text-bluelift">+{l.xp} XP</span>}</li>)}</ul> : <p className="text-sm text-soft">Aquí verás tus lecciones, exámenes y retos.</p>}</Panel>
      </div>
    </>
  )
}
