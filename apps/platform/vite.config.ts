import tailwind from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { version } from '../../package.json'
/** En desarrollo, sirve las mismas funciones que se despliegan. */
const localApi = (): Plugin => ({
  name: 'qd-local-api', apply: 'serve',
  configureServer(s) {
    s.middlewares.use('/api', async (req, res, next) => {
      const name = req.url?.split(/[/?]/)[1]; if (!['progress', 'ai', 'health'].includes(name ?? '')) return next()
      try { const [m, a] = await Promise.all([s.ssrLoadModule(`/server/${name}.ts`), s.ssrLoadModule('/server/node-adapter.ts')]); await a.toNode(m.default)(req, res) } catch (e) { next(e) }
    })
  },
})
export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, '../..', ''))
  return {
    envDir: '../..', server: { watch: { ignored: ['**/dist*/**', '**/.vercel/**', '**/test-results/**'] } }, define: { __APP_VERSION__: JSON.stringify(version) }, build: { target: 'es2022' },
    plugins: [react(), tailwind(), localApi(), VitePWA({
      registerType: 'prompt', injectRegister: false,
      manifest: {
        id: '/', name: 'Quantum Desk', short_name: 'Quantum Desk', description: 'Aprende, analiza y practica trading sin arriesgar dinero.', lang: 'es', start_url: '/?origen=pwa', scope: '/', display: 'standalone', background_color: '#07090D', theme_color: '#07090D', categories: ['education', 'finance'],
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
        shortcuts: [{ name: 'Gráficos', url: '/graficos' }, { name: 'Academia', url: '/academia' }, { name: 'Simulador', url: '/simulador' }],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,webp,woff2,png}'], globIgnores: ['**/*{cyrillic,vietnamese,symbols}*'], navigateFallback: '/index.html', navigateFallbackDenylist: [/^\/api\//], cleanupOutdatedCaches: true },
    })],
  }
})
