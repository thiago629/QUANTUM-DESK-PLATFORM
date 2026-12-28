import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App'
import { app, boot, reportError } from './core/app'
import './index.css'
addEventListener('error', (e) => { if (e.error) reportError(e.error) })
addEventListener('unhandledrejection', (e) => reportError(e.reason))
const update = registerSW({ onNeedRefresh: () => app.set({ updateReady: () => void update(true) }) })
createRoot(document.getElementById('root')!).render(<App />)
void boot().catch((e) => { reportError(e); app.set({ ready: true }) })
