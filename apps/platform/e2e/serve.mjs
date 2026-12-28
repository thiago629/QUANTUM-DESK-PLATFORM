// Builds de pruebas, sin claves: «local» (sin servidor) y «cloud» (con el doble de Supabase y las funciones reales del servidor).
import { build, createServer, preview } from 'vite'
const cloud = process.argv[2] === 'cloud', port = cloud ? 4175 : 4173, outDir = cloud ? 'dist-e2e-cloud' : 'dist-e2e', plugins = []
Object.assign(process.env, { VITE_E2E: '1', VITE_SUPABASE_URL: cloud ? 'http://localhost:4199' : '', VITE_SUPABASE_ANON_KEY: cloud ? 'anonima' : '', SUPABASE_SERVICE_ROLE_KEY: cloud ? 'servicio' : '', ANTHROPIC_API_KEY: '' })
if (cloud) {
  await (await import('./supabase.mjs')).startSupabase(4199)
  const dev = await createServer({ server: { middlewareMode: true, ws: false, hmr: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } })
  plugins.push({ name: 'api', configurePreviewServer(s) { s.middlewares.use('/api', async (req, res, next) => { try { const n = req.url.split(/[/?]/)[1], [m, a] = await Promise.all([dev.ssrLoadModule(`/server/${n}.ts`), dev.ssrLoadModule('/server/node-adapter.ts')]); await a.toNode(m.default)(req, res) } catch (e) { next(e) } }) } })
}
await build({ logLevel: 'warn', build: { outDir } })
await preview({ plugins, build: { outDir }, preview: { port, strictPort: true } })
