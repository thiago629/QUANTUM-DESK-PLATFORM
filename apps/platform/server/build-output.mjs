// Empaqueta la PWA y las funciones con la Build Output API de Vercel. Fuera de Vercel también sirve para comprobar el build.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'
import { securityHeaders } from './headers.mjs'
const out = '.vercel/output'
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true }); cpSync('dist', `${out}/static`, { recursive: true })
for (const name of ['progress', 'ai', 'health']) {
  const dir = `${out}/functions/api/${name}.func`
  await build({ stdin: { contents: `import h from './${name}.ts'; import { toNode } from './node-adapter.ts'; export default toNode(h)`, resolveDir: 'server', loader: 'ts' }, outfile: `${dir}/index.mjs`, bundle: true, platform: 'node', target: 'node22', format: 'esm', minify: true, banner: { js: "import{createRequire}from'node:module';const require=createRequire(import.meta.url);" } })
  writeFileSync(`${dir}/.vc-config.json`, JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, supportsResponseStreaming: true, maxDuration: name === 'ai' ? 60 : 15 }))
}
writeFileSync(`${out}/config.json`, JSON.stringify({ version: 3, routes: [
  { src: '/(.*)', headers: securityHeaders, continue: true },
  { src: '/assets/(.*)', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
  { src: '/(sw\\.js|manifest\\.webmanifest|index\\.html)?', headers: { 'cache-control': 'public, max-age=0, must-revalidate' }, continue: true },
  { handle: 'filesystem' }, { src: '/api/(.*)', status: 404 }, { src: '/(.*)', dest: '/index.html' },
] }, null, 2))
console.log('Salida de Vercel lista en', out)
