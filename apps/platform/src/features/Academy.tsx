import { CURRICULUM } from '@qd/content'
import { buildExercise, difficultyFor, EXAM_PASS, examOf, findLesson, findUnit, grade, lessonsOf, refsOf, reviewSession, stageDone, stageUnlocked, unitPassed, type Answer, type Exercise } from '@qd/engines'
import { hash, pct } from '@qd/shared'
import { Button, buttonClass, cx, Empty, IconButton, Mascot, Progress, Tag } from '@qd/ui'
import { ArrowLeft, Check, ChevronDown, Lock, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Demo } from '../components/Chart'
import { ExerciseView } from '@qd/ui/exercise'
import { NextStep, PageTitle } from '../components/Shell'
import { app, streak, submit, today } from '../core/app'
import { go, Link } from '../core/router'
import { supabase } from '../services/backend'

const newSeed = () => Math.floor(Math.random() * 2 ** 31)
interface Course { id: string; title: string; info: string; modules: { id: string; title: string; position: number; lessons: { id: string; title: string; body: string; position: number; exercises: { id: string; question: string; options: string[]; explain: string }[] }[] }[] }
const COURSE = 'id,title,info,modules(id,title,position,lessons(id,title,body,position,exercises(id,question,options,explain)))'

export function Academy() {
  const p = app.use((s) => s.progress), user = app.use((s) => s.user), next = NextStep(), [open, setOpen] = useState(next?.stage.id ?? CURRICULUM[0]!.id), [courses, setCourses] = useState<Course[]>([])
  useEffect(() => { if (user) void supabase().then((sb) => sb.from('courses').select(COURSE).eq('published', true).order('position')).then(({ data }) => setCourses((data as unknown as Course[]) ?? [])) }, [user])
  return (
    <>
      <PageTitle title="Academia" action={<Link to="/repaso" className={buttonClass('outline')}>Repaso inteligente</Link>}>Diez etapas, de cero a sistemas cuantitativos. Aprueba los exámenes de una etapa para abrir la siguiente; si ya dominas una unidad, ve directo a su examen.</PageTitle>
      <ol className="space-y-2">
        {CURRICULUM.map((s) => {
          const ok = stageUnlocked(CURRICULUM, p, s), done = stageDone(p, s), ls = s.units.flatMap((u) => u.lessons), n = ls.filter((l) => p.lessons[l.id]).length, isOpen = open === s.id
          return (
            <li key={s.id} className={cx('overflow-hidden rounded-lg border', isOpen ? 'bg-panel' : 'bg-base')}>
              <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? '' : s.id)} className="flex w-full items-center gap-4 px-4 py-4 text-left sm:px-5">
                <span className={cx('num grid size-11 shrink-0 place-items-center text-lg font-medium', done ? 'bg-blue text-white' : ok ? 'bg-raised text-fg' : 'bg-raised text-mute')} style={{ clipPath: 'polygon(0 0,100% 0,100% 72%,78% 100%,0 100%)' }}>{done ? <Check className="size-5" /> : ok ? s.n : <Lock className="size-4" />}</span>
                <span className="min-w-0 flex-1"><span className="block font-medium">{s.name}</span><span className="block truncate text-sm text-mute">{s.info}</span></span>
                <span className="hidden w-32 sm:block"><Progress value={n / ls.length} label={`Lecciones de ${s.name}`} /><span className="num mt-1.5 block text-right text-xs text-mute">{n}/{ls.length}</span></span><ChevronDown className={cx('size-5 text-mute transition-transform', isOpen && 'rotate-180')} />
              </button>
              {isOpen && <div className="grid animate-in gap-x-8 gap-y-6 border-t px-4 py-5 sm:px-5 md:grid-cols-3">
                {!ok && <p className="text-sm text-soft md:col-span-3">Aprueba los tres exámenes de la etapa {s.n - 1} para abrirla. Mientras tanto puedes ver qué incluye.</p>}
                {s.units.map((u) => { const best = p.exams[u.id]; return (
                  <div key={u.id}><h3 className="mb-2 text-[15px]">{u.name}</h3>
                    <ul>{u.lessons.map((l) => { const d = !!p.lessons[l.id], body = <><span className={cx('grid size-5 shrink-0 place-items-center rounded-full border', d ? 'border-blue bg-blue text-white' : 'border-edge')}>{d && <Check className="size-3" />}</span>{l.name}</>; return <li key={l.id}>{ok ? <Link to={`/leccion/${l.id}`} className="flex items-center gap-3 rounded-md py-2 text-sm hover:text-bluelift">{body}</Link> : <span className="flex items-center gap-3 py-2 text-sm text-mute">{body}</span>}</li> })}</ul>
                    {ok ? <Link to={`/examen/${u.id}`} className={cx(buttonClass(unitPassed(p, u.id) ? 'ghost' : 'outline', 'sm'), 'mt-2')}>{unitPassed(p, u.id) ? `Aprobado (${pct(best!, 0)})` : best !== undefined ? `Repetir examen (${pct(best, 0)})` : 'Hacer examen'}</Link> : <span className="mt-2 inline-block text-[13px] text-mute">Examen de 8 preguntas</span>}
                  </div>) })}
              </div>}
            </li>)
        })}
      </ol>
      {courses.length > 0 && <section className="mt-10"><h2 className="mb-3 text-xl">Cursos adicionales</h2><ul className="divide-y rounded-lg border">{courses.map((c) => <li key={c.id}><Link to={`/curso/${c.id}`} className="block px-5 py-4 hover:bg-panel"><b className="font-medium">{c.title}</b><span className="block text-sm text-mute">{c.info}</span></Link></li>)}</ul></section>}
    </>
  )
}
const Bar = ({ value, onExit, label }: { value: number; onExit: string; label: string }) => <div className="mb-8 flex items-center gap-3"><IconButton label="Salir" onClick={() => go(onExit)}><X className="size-5" /></IconButton><Progress className="h-2 flex-1" value={value} label={label} /></div>
function Finish({ title, text, xp, children }: { title: string; text: string; xp: number; children: React.ReactNode }) {
  const p = app.use((s) => s.progress), tz = app.use((s) => s.tz), st = streak(p, tz)
  return <div className="flex animate-in flex-col items-center py-8 text-center"><Mascot full size={150} /><h1 className="mt-6 text-3xl">{title}</h1><p className="mt-3 max-w-md text-soft">{text}</p><div className="num mt-6 flex gap-8 text-lg"><span>{xp > 0 ? `+${xp}` : '0'} XP</span><span>{st.current} {st.current === 1 ? 'día' : 'días'} de racha</span></div><div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div></div>
}
export function LessonPage({ id }: { id: string }) {
  const found = findLesson(CURRICULUM, id), p = app.use((s) => s.progress), [i, setI] = useState(0), [xp, setXp] = useState(0), [had] = useState(() => !!app.get().progress.lessons[id]), [done, setDone] = useState(false)
  const [queue, setQueue] = useState(() => (found ? refsOf(found.lesson).map((ref) => ({ ref, seed: newSeed() })) : [])), cards = found?.lesson.cards ?? [], cur = queue[i - cards.length], ex = useMemo(() => (cur ? buildExercise(CURRICULUM, cur.ref, cur.seed, 1) : null), [cur]), next = NextStep()
  if (!found) return <Empty title="Esta lección no existe" action={<Link to="/academia" className="text-bluelift">Volver a la academia</Link>} />
  const { lesson, unit, stage } = found
  if (!stageUnlocked(CURRICULUM, p, stage)) return <Empty title={`La etapa ${stage.n} todavía está cerrada`} action={<Link to="/academia" className={buttonClass('outline')}>Ver la academia</Link>}>Aprueba los exámenes de la etapa anterior para acceder a «{lesson.name}».</Empty>
  if (done) return <Finish title={lesson.name} xp={xp} text={had ? 'Repaso completado. La experiencia de esta lección ya la tenías.' : 'Lección completada. Este concepto volverá en tus repasos para que no se olvide.'}>{next && <Link to={next.to} className={buttonClass('primary', 'lg')}>{next.lesson ? 'Siguiente lección' : 'Hacer el examen'}</Link>}<Link to="/academia" className={buttonClass('outline', 'lg')}>Academia</Link></Finish>
  const card = cards[i], total = cards.length + queue.length
  return (
    <>
      <Bar value={i / total} onExit="/academia" label="Progreso de la lección" />
      {card ? <article key={i} className="animate-in"><p className="mb-2 text-sm text-bluelift">{unit.name}: {lesson.name}</p><h1 className="text-2xl sm:text-3xl">{card.title}</h1><p className="mt-4 mb-6 max-w-prose text-[17px] leading-relaxed text-soft">{card.text}</p>{card.demo && <Demo name={card.demo} seed={hash(`${id}${i}`)} className="h-72" />}<div className="mt-8 flex gap-3">{i > 0 && <Button variant="ghost" size="lg" onClick={() => setI(i - 1)}><ArrowLeft className="size-4" />Atrás</Button>}<Button size="lg" onClick={() => setI(i + 1)}>{i === cards.length - 1 ? 'Practicar' : 'Continuar'}</Button></div></article>
        : ex && <ExerciseView key={`${ex.ref}${ex.seed}`} ex={ex} onAnswer={(answer, ok, ms) => { const r = submit({ type: 'exercise', ref: ex.ref, seed: ex.seed, diff: 1, answer, lessonId: id, ms }); setXp((x) => x + r.gained); if (!ok) setQueue((q) => [...q, { ref: ex.ref, seed: newSeed() }]) }} onNext={() => { if (i + 1 < total) setI(i + 1); else { const r = submit({ type: 'lesson', lessonId: id }); setXp((x) => x + r.gained); setDone(true) } }} />}
    </>
  )
}
/** Examen o reto: sin correcciones hasta el final; después se revisa cada respuesta. */
export function Assessment({ exs, exit, onFinish, done }: { exs: Exercise[]; exit: string; onFinish(a: (Answer | null)[], ms: number): number; done(ok: boolean, score: number): React.ReactNode }) {
  const [answers, setAnswers] = useState<(Answer | null)[]>([]), [result, setResult] = useState<{ xp: number; score: number } | null>(null), [ms, setMs] = useState(0), i = answers.length, ex = exs[i]
  const finish = (all: (Answer | null)[], t: number) => { const ok = exs.filter((e, k) => grade(e, all[k]).ok).length; setResult({ xp: onFinish(all, t), score: ok / exs.length }) }
  if (result) { const pass = result.score >= EXAM_PASS; return <><Finish title={pass ? 'Superado' : 'Todavía no'} xp={result.xp} text={`${pct(result.score, 0)} de aciertos. ${pass ? 'Buen trabajo.' : 'Necesitas el 80 %. No pierdes nada: revisa los fallos y repite cuando quieras.'}`}>{done(pass, result.score)}</Finish>
    <section className="mt-6 border-t pt-6"><h2 className="mb-3 text-lg">Revisión</h2><ol className="divide-y">{exs.map((e, k) => { const g = grade(e, answers[k]); return <li key={k} className="py-4"><p className="flex items-start gap-3 text-[15px]"><Tag tone={g.ok ? 'blue' : 'warn'}>{g.ok ? 'Bien' : 'Repasar'}</Tag><span>{e.prompt}</span></p><p className="mt-1.5 text-sm text-soft">{g.feedback}</p></li> })}</ol></section></> }
  if (!ex) return null
  return <><Bar value={i / exs.length} onExit={exit} label="Progreso" /><p className="num mb-3 text-sm text-mute">{i + 1} de {exs.length}</p><ExerciseView key={i} exam ex={ex} onNext={() => undefined} onAnswer={(a, _ok, t) => { const all = [...answers, a], sum = ms + t; setAnswers(all); setMs(sum); if (all.length === exs.length) finish(all, sum) }} /></>
}
export function ExamPage({ id }: { id: string }) {
  const found = findUnit(CURRICULUM, id), p = app.use((s) => s.progress), [seed, setSeed] = useState(newSeed), exs = useMemo(() => (found ? examOf(CURRICULUM, id, seed) : []), [found?.unit.id, id, seed]), next = NextStep() // eslint-disable-line react-hooks/exhaustive-deps
  if (!found || !stageUnlocked(CURRICULUM, p, found.stage)) return <Empty title="Este examen no está disponible" action={<Link to="/academia" className={buttonClass('outline')}>Ver la academia</Link>}>Aprueba antes la etapa anterior.</Empty>
  return <Assessment key={seed} exs={exs} exit="/academia" onFinish={(answers, ms) => submit({ type: 'exam', unitId: id, seed, answers, ms }).gained} done={(ok) => <>{ok ? next && <Link to={next.to} className={buttonClass('primary', 'lg')}>Continuar</Link> : <Button size="lg" onClick={() => setSeed(newSeed())}>Repetir con otras preguntas</Button>}<Link to="/academia" className={buttonClass('outline', 'lg')}>Academia</Link></>} />
}
export function ReviewPage() {
  const [seed, setSeed] = useState(newSeed), [i, setI] = useState(0), [xp, setXp] = useState(0), [right, setRight] = useState(0)
  const { exs, base } = useMemo(() => { const base = app.get().progress; return { base, exs: reviewSession(CURRICULUM, base, today(), seed) } }, [seed]), ex = exs[i]
  if (!ex) return <Finish title="Repaso terminado" xp={xp} text={`${right} de ${exs.length} correctos. Los conceptos que fallas vuelven antes; los que dominas, se espacian.`}><Button size="lg" onClick={() => { setSeed(newSeed()); setI(0); setXp(0); setRight(0) }}>Otra ronda</Button><Link to="/" className={buttonClass('outline', 'lg')}>Inicio</Link></Finish>
  return <><Bar value={i / exs.length} onExit="/" label="Progreso del repaso" /><ExerciseView key={`${seed}${i}`} ex={ex} onAnswer={(answer, ok, ms) => { setXp(xp + submit({ type: 'exercise', ref: ex.ref, seed: ex.seed, diff: difficultyFor(base, ex.concept), answer, ms }).gained); setRight(right + +ok) }} onNext={() => setI(i + 1)} /></>
}
export function CoursePage({ id }: { id: string }) {
  const [c, set] = useState<Course | null | undefined>(undefined), [at, setAt] = useState(''), [ok, setOk] = useState<Record<string, boolean>>({})
  useEffect(() => { void supabase().then((sb) => sb.from('courses').select(COURSE).eq('id', id).maybeSingle()).then(({ data }) => set((data as unknown as Course) ?? null)).catch(() => set(null)) }, [id])
  if (c === undefined) return <p className="text-soft">Cargando curso…</p>
  if (!c) return <Empty title="Este curso no está disponible" action={<Link to="/academia" className="text-bluelift">Volver a la academia</Link>} />
  const lesson = c.modules.flatMap((m) => m.lessons).find((l) => l.id === at)
  return <><PageTitle title={c.title}>{c.info}</PageTitle><div className="grid gap-8 md:grid-cols-[260px_minmax(0,1fr)]"><nav aria-label="Lecciones" className="space-y-5">{c.modules.sort((a, b) => a.position - b.position).map((m) => <div key={m.id}><h2 className="text-[15px]">{m.title}</h2><ul className="mt-1">{m.lessons.sort((a, b) => a.position - b.position).map((l) => <li key={l.id}><button type="button" onClick={() => setAt(l.id)} className={cx('py-1.5 text-left text-sm hover:text-bluelift', at === l.id ? 'text-bluelift' : 'text-soft')}>{l.title}</button></li>)}</ul></div>)}</nav>
    <article>{lesson ? <><h2 className="text-2xl">{lesson.title}</h2><p className="mt-4 max-w-prose whitespace-pre-line text-soft">{lesson.body}</p>{lesson.exercises.map((e) => <div key={e.id} className="mt-8 border-t pt-6">{ok[e.id] !== undefined ? <p className="text-sm text-soft">{ok[e.id] ? 'Correcto.' : 'Revisa la explicación.'} {e.explain}</p> : <ExerciseView ex={{ ref: e.id, seed: hash(e.id), concept: 'curso', kind: 'choice', prompt: e.question, options: [...e.options].sort((a, b) => hash(a) - hash(b)), correct: [...e.options].sort((a, b) => hash(a) - hash(b)).indexOf(e.options[0]!), explain: e.explain }} onAnswer={() => undefined} onNext={() => setOk((o) => ({ ...o, [e.id]: true }))} />}</div>)}</> : <p className="text-soft">Elige una lección. Los ejercicios de estos cursos son de práctica y no suman XP.</p>}</article></div></>
}
export const countLessons = lessonsOf(CURRICULUM).length
