import { Mark } from '@qd/ui'
import { Component, lazy, Suspense, type ReactNode } from 'react'
import { Shell } from './components/Shell'
import { app, reportError } from './core/app'
import { usePath } from './core/router'
import { Dashboard } from './features/Dashboard'

const page = <K extends string>(f: () => Promise<Record<K, React.ComponentType<{ id: string }>>>, k: K) => lazy(() => f().then((m) => ({ default: m[k] })))
const academy = () => import('./features/Academy'), account = () => import('./features/Account'), learn = () => import('./features/Learn')
const ROUTES: [RegExp, React.ComponentType<{ id: string }>][] = [
  [/^\/$/, Dashboard], [/^\/academia$/, page(academy, 'Academy')], [/^\/leccion\/(.+)$/, page(academy, 'LessonPage')], [/^\/examen\/(.+)$/, page(academy, 'ExamPage')], [/^\/repaso$/, page(academy, 'ReviewPage')], [/^\/curso\/(.+)$/, page(academy, 'CoursePage')],
  [/^\/graficos$/, page(() => import('./features/Lab'), 'Lab')], [/^\/calculadoras$/, page(() => import('./features/Calculators'), 'CalculatorsPage')], [/^\/ia$/, page(() => import('./features/Intelligence'), 'Intelligence')], [/^\/simulador$/, page(() => import('./features/Simulator'), 'Simulator')], [/^\/analitica$/, page(() => import('./features/Analytics'), 'Analytics')],
  [/^\/biblioteca(?:\/(.+))?$/, page(learn, 'Library')], [/^\/retos$/, page(learn, 'Challenges')], [/^\/reto\/(.+)$/, page(learn, 'ChallengePage')], [/^\/progreso$/, page(learn, 'ProgressPage')],
  [/^\/ranking$/, page(() => import('./features/Ranking'), 'Ranking')], [/^\/u\/(.+)$/, page(() => import('./features/Ranking'), 'PublicProfilePage')], [/^\/(entrar|registro|recuperar|nueva-clave)$/, page(account, 'AuthPage')], [/^\/perfil$/, page(account, 'ProfilePage')], [/^\/ajustes$/, page(account, 'SettingsPage')],
  [/^\/owner$/, page(() => import('./features/Owner'), 'OwnerCenter')], [/^\/admin$/, page(() => import('./features/Owner'), 'AdminPage')],
]
export const Loading = () => <div role="status" aria-label="Cargando" className="grid min-h-[50dvh] place-items-center"><Mark size={44} className="animate-pulse" /></div>
class Boundary extends Component<{ children: ReactNode; path: string }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError = (error: Error) => ({ error })
  componentDidCatch(e: Error) { reportError(e, this.props.path) }
  componentDidUpdate(p: { path: string }) { if (p.path !== this.props.path && this.state.error) this.setState({ error: null }) }
  render() {
    if (!this.state.error) return this.props.children
    return <div role="alert" className="mx-auto max-w-md px-5 py-20"><h1 className="text-2xl">Esta pantalla ha fallado</h1><p className="mt-3 text-soft">Tu progreso está guardado. Recarga la página para continuar{app.get().user ? '; ya hemos registrado el error' : ''}.</p><button type="button" onClick={() => location.reload()} className="mt-6 h-11 rounded-md bg-blue px-5 font-medium text-white">Recargar</button></div>
  }
}
export function App() {
  const path = usePath(), ready = app.use((s) => s.ready)
  if (!ready) return <Loading />
  const clean = path.replace(/(.)\/$/, '$1'), hit = ROUTES.find(([r]) => r.test(clean)), Page = hit?.[1], id = decodeURIComponent(hit?.[0].exec(clean)?.[1] ?? '')
  return <Shell path={clean}><Boundary path={clean}><Suspense fallback={<Loading />}>{Page ? <Page key={clean} id={id} /> : <div className="mx-auto max-w-md px-5 py-20"><h1 className="text-2xl">No encontramos esta página</h1><p className="mt-3 text-soft">Puede que el enlace sea antiguo. Usa el menú o el buscador para seguir.</p></div>}</Suspense></Boundary></Shell>
}
