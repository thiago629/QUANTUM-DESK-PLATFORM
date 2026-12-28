import { CURRICULUM, DOCS, LIBRARY, MISSIONS } from '@qd/content'
import { dueConcepts, levelOf, missionPeriod, missionsFor, nextLesson, search } from '@qd/engines'
import { ASSETS } from '@qd/shared'
import { Button, cx, Logo, Mascot, Modal, Progress } from '@qd/ui'
import { BarChart3, Bell, BookOpen, Calculator, CandlestickChart, CloudOff, GraduationCap, House, Library, LogIn, Menu, MessageSquareText, RefreshCw, Search, Settings, ShieldCheck, Target, TrendingUp, Trophy, UserRound, Wallet } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { app, setPrefs, streak, syncNow, today, type AppState } from '../core/app'
import { go, Link } from '../core/router'
import { hasBackend } from '../services/backend'

const NAV = [
  ['/', 'Inicio', House], ['/academia', 'Academia', GraduationCap], ['/graficos', 'Gráficos', CandlestickChart], ['/simulador', 'Simulador', Wallet], ['/ia', 'Intelligence', MessageSquareText], ['/analitica', 'Analítica', BarChart3],
  ['/retos', 'Retos', Target], ['/ranking', 'Ranking', Trophy], ['/progreso', 'Progreso', TrendingUp], ['/biblioteca', 'Biblioteca', Library], ['/calculadoras', 'Calculadoras', Calculator],
] as const
const active = (path: string, to: string) => (to === '/' ? path === '/' : path.startsWith(to) || (to === '/academia' && /^\/(leccion|examen|repaso|curso)/.test(path)) || (to === '/retos' && path.startsWith('/reto/')))
function notices(s: AppState): { text: string; to: string }[] {
  const out: { text: string; to: string }[] = [], day = today(), st = streak(s.progress, s.tz), due = dueConcepts(s.progress, day).length
  if (s.notice) out.push({ text: s.notice, to: '/' })
  if (st.current && !st.doneToday) out.push({ text: `Practica hoy para mantener tu racha de ${st.current} ${st.current === 1 ? 'día' : 'días'}`, to: '/repaso' })
  if (due) out.push({ text: `${due} ${due === 1 ? 'concepto pendiente' : 'conceptos pendientes'} de repaso`, to: '/repaso' })
  const open = missionsFor(MISSIONS, day).filter((m) => !s.progress.ledger[`ch:${missionPeriod(m, day)}:${m.id}`]).length
  if (open && s.features.challenges) out.push({ text: `${open} ${open === 1 ? 'reto disponible' : 'retos disponibles'}`, to: '/retos' })
  if (s.sync === 'error') out.push({ text: `No se pudo sincronizar: ${s.syncError}`, to: '/ajustes' })
  return out
}
function Finder({ open, onClose }: { open: boolean; onClose(): void }) {
  const [q, setQ] = useState(''), role = app.use((s) => s.role)
  const hits = useMemo(() => {
    const k = q.trim().toLowerCase(), pages = [...NAV, ['/ajustes', 'Ajustes', Settings] as const, ['/perfil', 'Perfil', UserRound] as const].filter(([, n]) => !k || n.toLowerCase().includes(k)).map(([to, n]) => ({ to, title: n as string, kind: 'Sección' }))
    if (!k) return pages.slice(0, 8)
    return [...pages, ...ASSETS.filter((a) => `${a.symbol} ${a.name}`.toLowerCase().includes(k)).map((a) => ({ to: `/graficos?activo=${a.symbol}`, title: `${a.symbol} · ${a.name}`, kind: 'Gráfico' })), ...search(q, DOCS, 8).map(({ doc }) => ({ to: doc.href, title: doc.title, kind: doc.kind === 'lección' ? 'Lección' : (LIBRARY.find((c) => c.id === doc.id)?.cat ?? 'Concepto') }))].slice(0, 14)
  }, [q])
  const pick = (to: string) => { onClose(); setQ(''); go(to) }
  return (
    <Modal open={open} onClose={onClose} title="Buscar en Quantum Desk">
      <form onSubmit={(e) => { e.preventDefault(); if (hits[0]) pick(hits[0].to) }}><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar" placeholder="RSI, tamaño de posición, BTC…" className="h-11 w-full rounded-md border border-line bg-base px-3 focus:border-blue focus:outline-none" /></form>
      <ul className="scrollbar-slim mt-3 max-h-80 overflow-y-auto">{hits.map((h) => <li key={h.to}><button type="button" onClick={() => pick(h.to)} className="flex w-full items-center justify-between gap-4 rounded-md px-3 py-2.5 text-left text-sm hover:bg-raised"><span className="truncate">{h.title}</span><span className="shrink-0 text-xs text-mute">{h.kind}</span></button></li>)}{!hits.length && <li className="px-3 py-6 text-sm text-soft">Nada coincide con «{q}». Prueba con otra palabra o pregunta en Intelligence.</li>}</ul>
      {role === 'owner' && !q && <button type="button" onClick={() => pick('/owner')} className="mt-2 px-3 text-xs text-mute hover:text-fg">Owner Center</button>}
    </Modal>
  )
}
function Welcome() {
  const [name, setName] = useState('')
  const start = (to: string) => { setPrefs({ name: name.trim().slice(0, 40), onboarded: true }); go(to) }
  return (
    <Modal open onClose={() => start('/')} title="Bienvenido a Quantum Desk">
      <div className="flex items-center gap-4"><Mascot full size={92} /><p className="text-sm text-soft">Aprende a leer el mercado con ejercicios sobre gráficos reales y simulados. Aquí no se arriesga dinero: fallar es gratis y no pierdes nada por intentarlo.</p></div>
      <label className="mt-5 block text-[13px] text-soft">¿Cómo te llamamos?<input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Opcional" className="mt-1.5 h-11 w-full rounded-md border border-line bg-base px-3 text-fg focus:border-blue focus:outline-none" /></label>
      <div className="mt-5 grid gap-2"><Button size="lg" onClick={() => start(`/leccion/${CURRICULUM[0]!.units[0]!.lessons[0]!.id}`)}>Empezar desde cero</Button><Button size="lg" variant="outline" onClick={() => start('/academia')}>Ya sé algo: ver las etapas</Button></div>
      <p className="mt-4 text-xs text-mute">Contenido educativo. No es asesoramiento financiero.</p>
    </Modal>
  )
}
export function Shell({ path, children }: { path: string; children: ReactNode }) {
  const s = app.use((x) => x), [finder, setFinder] = useState(false), [more, setMore] = useState(false), [bell, setBell] = useState(false)
  const st = streak(s.progress, s.tz), lv = levelOf(s.progress.xp), news = notices(s), full = path === '/graficos', focus = /^\/(leccion|examen|repaso|reto)(\/|$)/.test(path), staff = s.role !== 'user', nav = NAV.filter(([to]) => (to !== '/ranking' || s.features.ranking) && (to !== '/retos' || s.features.challenges))
  useEffect(() => { const f = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setFinder(true) } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [])
  useEffect(() => { document.title = `${[...NAV].reverse().find(([to]) => active(path, to))?.[1] ?? 'Quantum Desk'} · Quantum Desk` }, [path])
  const item = ([to, name, Icon]: readonly [string, string, typeof House]) => <Link key={to} to={to} onClick={() => setMore(false)} aria-current={active(path, to) ? 'page' : undefined} className={cx('relative flex h-10 items-center gap-3 rounded-md px-3 text-sm transition-colors', active(path, to) ? 'bg-raised font-medium text-fg before:absolute before:inset-y-2 before:-left-3 before:w-0.5 before:bg-cyan' : 'text-soft hover:bg-panel hover:text-fg')}><Icon className="size-[18px]" strokeWidth={1.75} />{name}</Link>
  const who = <Link to={s.user ? '/perfil' : hasBackend ? '/entrar' : '/perfil'} onClick={() => setMore(false)} className="block rounded-md p-3 hover:bg-panel"><span className="flex items-baseline justify-between text-sm"><b className="truncate font-medium">{s.name || (s.user ? 'Tu cuenta' : 'Invitado')}</b><span className="num shrink-0 text-xs text-mute">Nivel {lv.level}</span></span><Progress className="mt-2" value={lv.into / lv.need} label={`Progreso al nivel ${lv.level + 1}`} /><span className="num mt-1.5 block text-xs text-mute">{lv.into} / {lv.need} XP</span></Link>
  return (
    <div className="lg:grid lg:grid-cols-[224px_minmax(0,1fr)]">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-blue focus:px-4 focus:py-2">Saltar al contenido</a>
      <aside className="sticky top-0 hidden h-dvh flex-col border-r px-3 py-4 lg:flex">
        <Link to="/" className="mb-5 px-2" aria-label="Quantum Desk, inicio"><Logo /></Link>
        <nav aria-label="Principal" className="scrollbar-slim flex-1 space-y-0.5 overflow-y-auto pl-3 -ml-3">{nav.map(item)}{s.role === 'owner' && item(['/owner', 'Owner Center', ShieldCheck])}{s.role === 'admin' && item(['/admin', 'Contenido', ShieldCheck])}</nav>
        <div className="mt-3 border-t pt-3">{who}{item(['/ajustes', 'Ajustes', Settings])}</div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-1.5 border-b bg-ink/95 px-4 pt-[env(safe-area-inset-top)] sm:gap-2 sm:px-6">
          <Link to="/" className="lg:hidden" aria-label="Quantum Desk, inicio"><span className="sm:hidden"><Logo compact size={30} /></span><span className="hidden sm:block"><Logo /></span></Link>
          <button type="button" onClick={() => setFinder(true)} className="ml-auto flex h-9 items-center gap-2 rounded-md text-mute hover:text-fg max-sm:size-9 max-sm:justify-center sm:border sm:bg-base sm:px-3 lg:ml-0 lg:w-72" aria-label="Buscar"><Search className="size-4" /><span className="hidden text-sm sm:inline">Buscar</span><kbd className="num ml-auto hidden text-[11px] lg:inline">Ctrl K</kbd></button>
          <div className="flex items-center gap-1 lg:ml-auto">
            {!s.online && <span className="flex items-center gap-1.5 px-2 text-xs text-warn" title="Lo que hagas se guarda en este dispositivo"><CloudOff className="size-4" /><span className="hidden sm:inline">Sin conexión</span></span>}
            {s.user && s.online && s.sync !== 'idle' && <button type="button" onClick={() => void syncNow()} aria-label={s.sync === 'busy' ? 'Sincronizando' : 'Reintentar sincronización'} className={cx('grid size-9 place-items-center', s.sync === 'error' ? 'text-warn' : 'text-mute')}><RefreshCw className={cx('size-4', s.sync === 'busy' && 'animate-spin')} /></button>}
            <Link to="/progreso" className="flex h-9 items-center gap-1.5 rounded-md pr-2 pl-1 hover:bg-raised" aria-label={`Racha de ${st.current} días`}><Mascot size={28} className={cx(!st.doneToday && 'opacity-60 grayscale')} /><b className="num text-sm font-medium">{st.current}</b></Link>
            <span className="num hidden rounded-md px-2 text-sm text-soft sm:inline">{s.progress.xp} XP</span>
            <div className="relative">
              <button type="button" aria-label={`Avisos: ${news.length}`} aria-expanded={bell} onClick={() => setBell(!bell)} className="relative grid size-9 place-items-center rounded-md text-mute hover:bg-raised hover:text-fg"><Bell className="size-[18px]" />{news.length > 0 && <i className="absolute top-2 right-2 size-1.5 rounded-full bg-cyan" />}</button>
              {bell && <><button type="button" aria-label="Cerrar avisos" className="fixed inset-0 z-10 cursor-default" onClick={() => setBell(false)} /><ul className="absolute right-0 z-20 mt-2 w-72 animate-in rounded-lg border border-edge bg-panel p-1.5 shadow-pop">{news.map((n) => <li key={n.text}><Link to={n.to} onClick={() => setBell(false)} className="block rounded-md px-3 py-2.5 text-sm text-soft hover:bg-raised hover:text-fg">{n.text}</Link></li>)}{!news.length && <li className="px-3 py-4 text-sm text-soft">Estás al día.</li>}</ul></>}
            </div>
            {hasBackend && !s.user && <Link to="/entrar" className="inline-flex h-9 items-center gap-2 rounded-md bg-blue px-3 text-sm font-medium text-white"><LogIn className="size-4" /><span className="hidden sm:inline">Entrar</span></Link>}
          </div>
        </header>
        {s.updateReady && <div role="status" className="flex items-center justify-center gap-4 border-b bg-blue/15 px-4 py-2 text-sm">Hay una versión nueva de Quantum Desk.<button type="button" className="font-medium text-bluelift underline underline-offset-4" onClick={s.updateReady}>Actualizar ahora</button></div>}
        <main id="contenido" tabIndex={-1} className={cx('outline-none', full ? '' : 'mx-auto px-4 pt-6 pb-28 sm:px-6 lg:px-8 lg:pt-8 lg:pb-12', !full && (focus ? 'max-w-3xl' : 'max-w-[1240px]'))}>{children}</main>
      </div>
      <nav aria-label="Principal" className={cx('fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-ink pb-[env(safe-area-inset-bottom)] lg:hidden', focus && 'hidden')}>
        {nav.slice(0, 4).map(([to, name, Icon]) => <Link key={to} to={to} aria-current={active(path, to) ? 'page' : undefined} className={cx('flex h-15 flex-col items-center justify-center gap-1 text-[11px]', active(path, to) ? 'text-fg [&>svg]:text-cyan' : 'text-mute')}><Icon className="size-5" strokeWidth={1.75} />{name}</Link>)}
        <button type="button" aria-expanded={more} onClick={() => setMore(true)} className="flex h-15 flex-col items-center justify-center gap-1 text-[11px] text-mute"><Menu className="size-5" strokeWidth={1.75} />Más</button>
      </nav>
      <Modal open={more} onClose={() => setMore(false)} title="Quantum Desk"><nav aria-label="Más secciones" className="-mt-2 grid grid-cols-2 gap-1 pl-3">{nav.slice(4).map(item)}{item(['/ajustes', 'Ajustes', Settings])}{staff && item([s.role === 'owner' ? '/owner' : '/admin', s.role === 'owner' ? 'Owner Center' : 'Contenido', ShieldCheck])}</nav><div className="mt-3 border-t pt-2">{who}</div></Modal>
      <Finder open={finder} onClose={() => setFinder(false)} />
      {!s.onboarded && path === '/' && <Welcome />}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 lg:bottom-6">{s.toasts.map((t) => <div key={t.id} className={cx('animate-in rounded-md border bg-raised px-4 py-2.5 text-sm shadow-pop', t.tone === 'error' ? 'border-warn/60' : t.tone === 'xp' ? 'border-cyan/60' : 'border-edge')}>{t.text}</div>)}</div>
    </div>
  )
}
export const PageTitle = ({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) => <header className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-[26px] sm:text-3xl">{title}</h1>{children && <p className="mt-2 max-w-prose text-soft">{children}</p>}</div>{action}</header>
export const NextStep = () => { const p = app.use((s) => s.progress), n = nextLesson(CURRICULUM, p); return n ? { ...n, to: n.lesson ? `/leccion/${n.lesson.id}` : `/examen/${n.unit.id}` } : null }
export { BookOpen }
