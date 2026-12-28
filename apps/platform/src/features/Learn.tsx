import { CATEGORIES, CONCEPT_NAMES, CURRICULUM, LIBRARY, MISSIONS } from '@qd/content'
import { accuracy, BADGES, buildExercise, findLesson, lessonsOf, levelOf, missionItems, missionPeriod, missionsFor, stageDone, XP } from '@qd/engines'
import { hash, num, pct } from '@qd/shared'
import { Button, buttonClass, cx, Empty, Field, Mascot, Panel, Progress, Stat, Tag } from '@qd/ui'
import { Award, Check, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Demo } from '../components/Chart'
import { ExerciseView } from '@qd/ui/exercise'
import { PageTitle } from '../components/Shell'
import { Meter } from '../components/Viz'
import { app, badgesOf, streak, submit, today } from '../core/app'
import { go, Link } from '../core/router'
import { Assessment } from './Academy'
import { Week } from './Dashboard'

export function Library({ id }: { id: string }) {
  const [q, setQ] = useState(''), [cat, setCat] = useState(''), [seed, setSeed] = useState(0), c = LIBRARY.find((x) => x.id === id), norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), list = LIBRARY.filter((x) => (!cat || x.cat === cat) && norm(`${x.title} ${x.body}`).includes(norm(q)))
  const ex = useMemo(() => (c?.drill && seed ? buildExercise(CURRICULUM, `g:${c.drill}`, seed, 1) : null), [c, seed])
  if (id && !c) return <Empty title="Este concepto no existe" action={<Link to="/biblioteca" className="text-bluelift">Ver la biblioteca</Link>} />
  if (c) { const lesson = c.lesson ? findLesson(CURRICULUM, c.lesson)?.lesson : null, near = LIBRARY.filter((x) => x.cat === c.cat && x.id !== c.id); return (
    <article className="mx-auto max-w-3xl"><p className="text-sm text-bluelift"><Link to="/biblioteca" className="hover:underline">Biblioteca</Link> / {c.cat}</p><h1 className="mt-2 text-3xl">{c.title}</h1><p className="mt-4 mb-8 max-w-prose text-[17px] leading-relaxed text-soft">{c.body}</p>
      {c.drill && <Demo name={c.drill} seed={hash(c.id)} className="h-72" />}
      <div className="mt-8 flex flex-wrap gap-3">{c.drill && !ex && <Button onClick={() => setSeed(Math.floor(Math.random() * 2 ** 31) + 1)}>Practicar ahora</Button>}{lesson && <Link to={`/leccion/${lesson.id}`} className={buttonClass('outline')}>Lección: {lesson.name}</Link>}<Link to="/graficos" className={buttonClass('ghost')}>Buscarlo en un gráfico</Link></div>
      {ex && <section className="mt-8 rounded-lg border bg-panel p-5"><ExerciseView key={seed} ex={ex} nextLabel="Otro ejercicio" onAnswer={(answer, _o, ms) => submit({ type: 'exercise', ref: ex.ref, seed, diff: 1, answer, ms })} onNext={() => setSeed(Math.floor(Math.random() * 2 ** 31) + 1)} /></section>}
      {near.length > 0 && <nav aria-label="Conceptos relacionados" className="mt-10 border-t pt-5"><h2 className="mb-2 text-[15px]">También en {c.cat}</h2><p className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">{near.map((x) => <Link key={x.id} to={`/biblioteca/${x.id}`} className="text-bluelift hover:underline">{x.title}</Link>)}</p></nav>}
    </article>) }
  return (
    <><PageTitle title="Biblioteca">{LIBRARY.length} conceptos con ejemplo y práctica.</PageTitle><div className="mb-6 grid gap-4"><Field label="Buscar concepto" type="search" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-md" /><div className="scrollbar-slim flex gap-2 overflow-x-auto pb-1">{['', ...CATEGORIES].map((x) => <button key={x} type="button" aria-pressed={cat === x} onClick={() => setCat(x)} className={cx('h-8 shrink-0 rounded-md border px-3 text-[13px]', cat === x ? 'border-blue bg-blue/15' : 'text-soft hover:border-edge')}>{x || 'Todo'}</button>)}</div></div>
      {list.length ? <div className="gap-x-10 md:columns-2">{CATEGORIES.filter((k) => list.some((x) => x.cat === k)).map((k) => <section key={k} className="mb-8 break-inside-avoid"><h2 className="mb-1 text-lg">{k}</h2><ul className="divide-y border-t">{list.filter((x) => x.cat === k).map((x) => <li key={x.id}><Link to={`/biblioteca/${x.id}`} className="group flex items-center gap-3 py-3"><span className="min-w-0"><span className="block text-[15px] group-hover:text-bluelift">{x.title}</span><span className="line-clamp-1 text-[13px] text-mute">{x.body}</span></span><ChevronRight className="ml-auto size-4 shrink-0 text-mute" /></Link></li>)}</ul></section>)}</div> : <Empty title={`Sin resultados para «${q}»`} action={<Link to="/ia" className="text-bluelift">Preguntar en Intelligence</Link>}>Prueba con otra palabra.</Empty>}</>
  )
}
export function Challenges() {
  const p = app.use((s) => s.progress), day = today(), list = missionsFor(MISSIONS, day)
  return <><PageTitle title="Quantum Missions">Retos que cambian cada día y uno semanal. Son los mismos para todos.</PageTitle><ul className="grid gap-3 md:grid-cols-2">{list.map((m) => { const ok = !!p.ledger[`ch:${missionPeriod(m, day)}:${m.id}`]; return <li key={m.id} className={cx('flex flex-col rounded-lg border bg-panel p-5', m.period === 'weekly' && 'border-blue/50')}><div className="flex items-start justify-between gap-3"><h2 className="text-lg">{m.name}</h2><Tag tone={m.period === 'weekly' ? 'blue' : 'mute'}>{m.period === 'weekly' ? 'Semanal' : 'Hoy'}</Tag></div><p className="mt-1 mb-5 text-sm text-soft">{m.info}</p><div className="mt-auto flex items-center justify-between"><span className="num text-sm text-mute">{m.items.length} ejercicios, {XP[m.period]} XP</span>{ok ? <span className="inline-flex items-center gap-2 text-sm text-bluelift"><Check className="size-4" />Completado</span> : <Link to={`/reto/${m.id}`} className={buttonClass('primary', 'sm')}>Aceptar reto</Link>}</div></li> })}</ul><p className="mt-6 text-sm text-mute">Has completado {p.challenges} {p.challenges === 1 ? 'reto' : 'retos'}. Se superan con el 80 % de aciertos y puedes repetirlos sin límite.</p></>
}
export function ChallengePage({ id }: { id: string }) {
  const day = today(), m = missionsFor(MISSIONS, day).find((x) => x.id === id), exs = useMemo(() => (m ? missionItems(CURRICULUM, m, day) : []), [m, day]), [n, setN] = useState(0)
  if (!m) return <Empty title="Este reto ya no está activo" action={<Link to="/retos" className={buttonClass('outline')}>Ver los de hoy</Link>}>Los retos cambian cada día.</Empty>
  return <Assessment key={n} exs={exs} exit="/retos" onFinish={(answers, ms) => { try { return submit({ type: 'challenge', missionId: id, answers, ms }).gained } catch { return 0 } }} done={(ok) => <>{!ok && <Button size="lg" onClick={() => setN(n + 1)}>Reintentar</Button>}<Button size="lg" variant={ok ? 'primary' : 'outline'} onClick={() => go('/retos')}>Más retos</Button></>} />
}
export const BadgeGrid = () => { const s = app.use((x) => x), got = new Set(badgesOf(s)); return <ul className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">{BADGES.map((b) => <li key={b.id} className={cx('flex items-start gap-3', !got.has(b.id) && 'opacity-45')}><span className={cx('grid size-10 shrink-0 place-items-center', got.has(b.id) ? 'bg-blue text-white' : 'bg-raised text-mute')} style={{ clipPath: 'polygon(0 0,100% 0,100% 72%,78% 100%,0 100%)' }}><Award className="size-5" /></span><span><span className="block text-sm font-medium">{b.name}</span><span className="block text-[13px] text-mute">{b.info}{got.has(b.id) ? '' : ' (pendiente)'}</span></span></li>)}</ul> }
export function ProgressPage() {
  const s = app.use((x) => x), p = s.progress, st = streak(p, s.tz), lv = levelOf(p.xp), min = Object.values(p.seconds).reduce((a, b) => a + b, 0) / 60, all = p.correct + p.wrong
  return (
    <><PageTitle title="Tu progreso" /><div className="grid gap-4 lg:grid-cols-3">
      <Panel><div className="flex items-center gap-5"><Mascot full size={120} /><div><p className="num text-5xl font-medium">{st.current}</p><p className="text-sm text-soft">{st.current === 1 ? 'día de racha' : 'días de racha'}</p><p className="mt-2 text-[13px] text-mute">Mejor racha: {st.best}</p></div></div><div className="mt-5"><Week /></div><p className="mt-4 text-[13px] text-mute">Cuenta cualquier ejercicio, lección, examen o reto. El día cambia según tu zona horaria ({s.tz}).</p></Panel>
      <Panel className="lg:col-span-2"><div className="grid grid-cols-2 gap-6 sm:grid-cols-4"><Stat label="Nivel" value={lv.level} sub={`${num(p.xp, 0)} XP`} /><Stat label="Lecciones" value={`${Object.keys(p.lessons).length}/${lessonsOf(CURRICULUM).length}`} /><Stat label="Aciertos" value={all ? pct(p.correct / all, 0) : '–'} sub={`${all} respuestas`} /><Stat label="Práctica" value={min >= 60 ? `${num(min / 60, 1)} h` : `${num(min, 0)} min`} /></div><Progress className="mt-6" value={lv.into / lv.need} label="Progreso de nivel" /><p className="num mt-2 text-[13px] text-mute">Faltan {lv.need - lv.into} XP para el nivel {lv.level + 1}</p>
        <h2 className="mt-7 mb-1 text-[15px]">Etapas</h2><ol className="grid gap-x-8 sm:grid-cols-2">{CURRICULUM.map((x) => { const ls = x.units.flatMap((u) => u.lessons), n = ls.filter((l) => p.lessons[l.id]).length; return <li key={x.id} className="flex items-center gap-3 border-b py-2.5 text-sm"><span className="num w-5 text-mute">{x.n}</span>{x.name}<span className="num ml-auto text-[13px] text-mute">{stageDone(p, x) ? 'Aprobada' : `${n}/${ls.length}`}</span></li> })}</ol></Panel>
      <Panel title="Insignias" className="lg:col-span-2"><BadgeGrid /></Panel>
      <Panel title="Conceptos">{Object.keys(p.concepts).length ? Object.entries(p.concepts).sort((a, b) => accuracy(a[1]) - accuracy(b[1])).slice(0, 7).map(([k, c]) => <Meter key={k} label={CONCEPT_NAMES[k] ?? k} value={accuracy(c)} detail={pct(accuracy(c), 0)} />) : <p className="text-sm text-soft">Practica para medir cada concepto.</p>}<Link to="/repaso" className={cx(buttonClass('outline'), 'mt-4')}>Repasar lo más flojo</Link></Panel>
      <Panel title="Historial" className="lg:col-span-3">{p.log.length ? <ul className="divide-y">{p.log.slice(0, 20).map((l, i) => <li key={i} className="flex justify-between gap-4 py-2.5 text-sm"><span className="text-soft">{l.text}</span><span className="num shrink-0 text-[13px] text-mute">{l.xp ? `+${l.xp} XP  ` : ''}{new Date(l.at).toLocaleDateString('es-ES')}</span></li>)}</ul> : <p className="text-sm text-soft">Aún no hay actividad.</p>}</Panel>
    </div></>
  )
}
