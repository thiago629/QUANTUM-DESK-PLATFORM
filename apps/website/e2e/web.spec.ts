import { expect, test } from '@playwright/test'
const BASE = 'http://localhost:4174', ROUTES = ['/', '/academia', '/charts', '/inteligencia', '/simulador', '/caracteristicas', '/planes', '/faq', '/legal/privacidad', '/legal/cookies', '/legal/terminos', '/legal/riesgos', '/legal/ia', '/404']
for (const vp of [{ n: 'movil', width: 390, height: 844 }, { n: 'tableta', width: 820, height: 1100 }, { n: 'escritorio', width: 1366, height: 860 }]) test(`páginas sin errores ni desbordes en ${vp.n}`, async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) }); await page.setViewportSize(vp)
  for (const r of ROUTES) { await page.goto(BASE + (r === '/' ? r : `${r}.html`)); await expect(page.locator('h1')).toHaveCount(1); await page.waitForTimeout(200); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), r).toBeLessThanOrEqual(0); if (['/', '/academia', '/simulador', '/planes'].includes(r)) await page.screenshot({ path: `test-results/capturas/web-${vp.n}${r.replace(/\//g, '-')}.png`, fullPage: true }) }
  expect(errors).toEqual([])
})
test('SEO: título, descripción, canónica y contenido sin JavaScript', async ({ request }) => {
  const seen = new Set<string>()
  for (const r of ROUTES.slice(0, -1)) { const h = await (await request.get(BASE + (r === '/' ? r : `${r}.html`))).text(), t = h.match(/<title>(.*?)<\/title>/)![1]!; expect(seen.has(t), t).toBe(false); seen.add(t); expect(h).toMatch(/<link rel="canonical" href="https:/); expect(h).toMatch(/<h1/); expect(h.match(/name="description"/g)).toHaveLength(1) }
  expect(await (await request.get(`${BASE}/sitemap.xml`)).text()).toContain('/legal/riesgos')
})
test('las demostraciones funcionan', async ({ page }) => {
  await page.goto(`${BASE}/simulador.html`); await page.getByRole('button', { name: 'Comprar', exact: true }).click(); await page.getByRole('button', { name: 'Siguiente vela' }).click(); await expect(page.getByRole('button', { name: 'Cerrar posición' }).or(page.getByText('Última operación'))).toBeVisible()
  await page.goto(`${BASE}/inteligencia.html`); await page.getByRole('button', { name: '¿Va a subir Bitcoin mañana?' }).click(); await expect(page.getByText(/No puedo/)).toBeVisible()
  await page.goto(BASE); await page.getByRole('tab', { name: 'Etapa 10: Elite' }).click(); await expect(page.getByRole('heading', { name: 'Elite' })).toBeVisible(); await page.getByLabel('Stop loss').fill('98'); await expect(page.locator('output')).toContainText('50,00')
})
