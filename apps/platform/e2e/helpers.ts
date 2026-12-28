import { expect, type Page } from '@playwright/test'
import { CURRICULUM } from '../../../packages/content/src/index'
import { buildExercise, demoCandles, type Exercise } from '../../../packages/engines/src/index'
import { assetOf, TF_MS, type Timeframe } from '../../../packages/shared/src/index'
export const SEED = Math.floor(0.42 * 2 ** 31)
/** Azar fijo y mercado simulado, para que las pruebas no dependan de la red. */
export async function prepare(page: Page, o: { onboarded?: boolean; market?: boolean } = {}) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(m.text())) errors.push(m.text()) })
  await page.addInitScript(() => { Math.random = () => 0.42 })
  if (o.market !== false) await page.route('https://data-api.binance.vision/**', (r) => {
    const u = new URL(r.request().url()).searchParams, tf = u.get('interval')!.replace('d', 'D').replace('w', 'W') as Timeframe
    return r.fulfill({ json: demoCandles(assetOf(u.get('symbol')!), tf in TF_MS ? tf : '1h', Number(u.get('limit') ?? 500), Number(u.get('endTime') ?? Date.now())).map((c) => [c.t, String(c.o), String(c.h), String(c.l), String(c.c), String(c.v)]) })
  })
  await page.goto('/')
  if (o.onboarded !== false) { await page.getByLabel('¿Cómo te llamamos?').fill('Ana'); await page.getByRole('button', { name: 'Ya sé algo: ver las etapas' }).click(); await expect(page.getByRole('heading', { name: 'Academia' })).toBeVisible() }
  return errors
}
interface Loc { __chart: { locate(p: { t: number; p: number }): { x: number; y: number } } }
export async function drag(page: Page, pts: { t: number; p: number }[]) {
  await page.locator('canvas').last().scrollIntoViewIfNeeded()
  const box = (await page.locator('canvas').last().boundingBox())!, at = await page.evaluate((ps) => ps.map((p) => (window as unknown as Loc).__chart.locate(p)), pts), xy = at.map((q) => ({ x: Math.min(box.x + box.width - 80, Math.max(box.x + 4, box.x + q.x)), y: box.y + q.y }))
  await page.mouse.move(xy[0]!.x, xy[0]!.y); await page.mouse.down(); if (xy[1]) await page.mouse.move(xy[1].x, xy[1].y, { steps: 6 }); await page.mouse.up()
}
export async function solve(page: Page, ex: Exercise) {
  await expect(page.getByRole('heading', { name: ex.prompt })).toBeVisible()
  if (ex.kind === 'choice') await page.getByRole('radio', { name: ex.options[ex.correct]!, exact: false }).first().click()
  else if (ex.kind === 'number') await page.getByLabel('Tu respuesta').fill(String(ex.answer))
  else if (ex.kind === 'draw') await drag(page, ex.solution![0]!.pts)
  await page.getByRole('button', { name: 'Comprobar' }).click(); await expect(page.getByText('Correcto', { exact: true })).toBeVisible(); await page.getByRole('button', { name: 'Continuar' }).or(page.getByRole('button', { name: 'Otro ejercicio' })).click()
}
export const exercise = (ref: string, seed = SEED) => buildExercise(CURRICULUM, ref, seed, 1)
