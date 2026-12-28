// Genera un HTML completo por página, con sus metadatos, además de sitemap y robots.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { PAGES, render, SITE } from './dist-ssr/entry-server.js'
const shell = readFileSync('dist/index.html', 'utf8'), esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
for (const [path, p] of Object.entries(PAGES)) {
  const title = path === '/' ? p.title : `${p.title} | Quantum Desk`, url = SITE + (path === '/' ? '/' : path), ld = p.ld ? `<script type="application/ld+json">${JSON.stringify(p.ld).replace(/</g, '\\u003c')}</script>` : ''
  const head = `<title>${esc(title)}</title><meta name="description" content="${esc(p.description)}" />${path === '/404' ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${url}" />`}<meta property="og:type" content="website" /><meta property="og:locale" content="es_ES" /><meta property="og:site_name" content="Quantum Desk" /><meta property="og:title" content="${esc(title)}" /><meta property="og:description" content="${esc(p.description)}" /><meta property="og:url" content="${url}" /><meta property="og:image" content="${SITE}/og.png" /><meta name="twitter:card" content="summary_large_image" />${ld}`
  const file = path === '/' ? 'dist/index.html' : `dist${path}.html`; mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, shell.replace('<!--head-->', () => head).replace('<!--app-->', () => render(path)))
}
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Object.keys(PAGES).filter((p) => p !== '/404').map((p) => `<url><loc>${SITE}${p}</loc></url>`).join('')}</urlset>\n`)
writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`)
rmSync('dist-ssr', { recursive: true, force: true }); console.log(`${Object.keys(PAGES).length} páginas generadas`)
