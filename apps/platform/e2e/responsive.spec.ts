import { expect, test } from '@playwright/test'
import { prepare } from './helpers'
const ROUTES = ['/', '/academia', '/graficos', '/simulador', '/ia', '/analitica', '/retos', '/ranking', '/progreso', '/biblioteca', '/biblioteca/soporte', '/calculadoras', '/perfil', '/ajustes', '/leccion/trading-vs-inversion', '/examen/que-es', '/repaso']
for (let k = 0; k < 4; k++) test(`pantallas sin errores ni desbordes (${k + 1}/4)`, async ({ page }, info) => {
  const errors = await prepare(page)
  for (const r of ROUTES.filter((_, i) => i % 4 === k)) {
    await page.goto(r); await expect(page.locator('main h1, main h2').first()).toBeAttached(); await page.waitForTimeout(500)
    const over = await page.evaluate(() => Math.max(innerWidth, document.documentElement.scrollWidth)) - page.viewportSize()!.width; expect(over, r).toBeLessThanOrEqual(0)
    const nameless = await page.evaluate(() => [...document.querySelectorAll('button,a,input,select,textarea')].filter((e) => { const x = e as HTMLInputElement; return x.offsetParent && !(x.innerText?.trim() || x.getAttribute('aria-label') || x.title || x.labels?.length || x.querySelector?.('[aria-label],[alt]')) }).map((e) => e.outerHTML.slice(0, 120))); expect(nameless, r).toEqual([])
    await page.screenshot({ path: `test-results/capturas/${info.project.name}${r.replace(/\//g, '-')}.png` })
  }
  expect(errors).toEqual([])
})
