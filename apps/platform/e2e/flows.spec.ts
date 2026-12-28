import { expect, test } from '@playwright/test'
import { CURRICULUM } from '../../../packages/content/src/index'
import { refsOf } from '../../../packages/engines/src/index'
import { drag, exercise, prepare, solve } from './helpers'

test('aprendizaje: bienvenida, lección completa, XP, racha y persistencia', async ({ page }) => {
  const errors = await prepare(page, { onboarded: false }), l = CURRICULUM[0]!.units[0]!.lessons[0]!
  await page.getByLabel('¿Cómo te llamamos?').fill('Ana'); await page.getByRole('button', { name: 'Empezar desde cero' }).click()
  for (const c of l.cards) { await expect(page.getByRole('heading', { name: c.title })).toBeVisible(); await page.getByRole('button', { name: /Continuar|Practicar/ }).click() }
  for (const r of refsOf(l)) await solve(page, exercise(r))
  await expect(page.getByText('+60 XP')).toBeVisible(); await expect(page.getByText('1 día de racha')).toBeVisible()
  await page.goto('/'); await expect(page.getByRole('heading', { name: 'Hola, Ana' })).toBeVisible(); await expect(page.getByLabel('Racha de 1 días')).toBeVisible(); await expect(page.getByText('60 XP').first()).toBeVisible(); expect(errors).toEqual([])
})
test('ejercicio de dibujo: corrige el trazo sobre el gráfico', async ({ page }) => {
  const errors = await prepare(page)
  for (const [id, g] of [['soporte', 'soporte'], ['tendencia', 'tendencia'], ['retroceso-fibonacci', 'fibo'], ['rango', 'rango']] as const) { await page.goto(`/biblioteca/${id}`); await page.getByRole('button', { name: 'Practicar ahora' }).click(); await solve(page, exercise(`g:${g}`, Math.floor(0.42 * 2 ** 31) + 1)) }
  expect(errors).toEqual([])
})
test('respuesta incorrecta: explica y repite, sin quitar nada', async ({ page }) => {
  await prepare(page); await page.goto('/leccion/oferta-demanda'); for (const _ of [1, 2]) await page.getByRole('button', { name: /Continuar|Practicar/ }).click()
  const ex = exercise('q:oferta-demanda:0'); if (ex.kind !== 'choice') throw new Error('tipo'); await page.getByRole('radio').nth((ex.correct + 1) % 3).click(); await page.getByRole('button', { name: 'Comprobar' }).click()
  await expect(page.getByText('Casi. Mira dónde está la diferencia')).toBeVisible(); await expect(page.getByText('La respuesta correcta es')).toBeVisible()
})
test('gráficos: dibujar, deshacer, indicadores, guardar y recuperar', async ({ page }) => {
  const errors = await prepare(page); await page.goto('/graficos'); await expect(page.getByText('Mercado en directo')).toBeVisible(); const box = (await page.locator('canvas').boundingBox())!
  const line = async (name: string, dy = 0) => { await page.getByRole('toolbar').first().getByRole('button', { name, exact: true }).click(); await page.mouse.move(box.x + 200, box.y + 160 + dy); await page.mouse.down(); await page.mouse.move(box.x + 520, box.y + 260 + dy, { steps: 5 }); await page.mouse.up() }
  const n = () => page.evaluate(() => (window as unknown as { __chart: { drawings: unknown[] } }).__chart.drawings.length)
  await line('Línea de tendencia'); expect(await n()).toBe(1); await line('Fibonacci: retroceso', 60); expect(await n()).toBe(2); await page.getByRole('button', { name: 'Deshacer' }).click(); expect(await n()).toBe(1); await page.getByRole('button', { name: 'Rehacer' }).click(); expect(await n()).toBe(2)
  await page.getByRole('button', { name: 'Indicadores' }).click(); await page.getByRole('button', { name: 'RSI', exact: true }).click(); await page.getByRole('button', { name: 'Cerrar', exact: true }).click()
  await page.getByRole('button', { name: 'Guardar', exact: true }).click(); await page.getByLabel('Nombre').fill('Mi análisis'); await page.getByRole('button', { name: 'Guardar gráfico' }).click(); await page.getByRole('button', { name: 'Borrar todos los dibujos sin bloquear' }).click(); expect(await n()).toBe(0)
  await page.waitForTimeout(300); await page.reload(); await expect(page.getByText('Mercado en directo')).toBeVisible(); await page.getByRole('button', { name: 'Guardados' }).click(); await page.getByRole('button', { name: /^Mi análisis/ }).click(); await expect.poll(n).toBe(2)
  await page.getByRole('radio', { name: '4h' }).click(); await expect(page.getByText('Mercado en directo')).toBeVisible(); expect(await n()).toBe(2); expect(errors).toEqual([])
})
test('todas las herramientas de dibujo crean un elemento', async ({ page }) => {
  const errors = await prepare(page); await page.goto('/graficos'); await expect(page.getByText('Mercado en directo')).toBeVisible(); const box = (await page.locator('canvas').boundingBox())!, bar = page.getByRole('toolbar').first(), names = (await bar.getByRole('button').evaluateAll((b) => b.map((x) => x.getAttribute('aria-label')!))).filter((x) => !/Cursor|Borrador|Imán/.test(x)); expect(names).toHaveLength(16)
  for (const [i, name] of names.entries()) {
    await bar.getByRole('button', { name, exact: true }).click(); const x = box.x + 120 + (i % 6) * 110, y = box.y + 90 + (i % 4) * 90; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 70, y + 40, { steps: 4 }); await page.mouse.up(); if (/Canal|extensión/.test(name)) await page.mouse.click(x + 90, y + 70)
    expect(await page.evaluate(() => (window as unknown as { __chart: { drawings: unknown[] } }).__chart.drawings.length), name).toBe(i + 1); await page.keyboard.press('Escape')
  }
  expect(errors).toEqual([])
})
test('calculadora de posición con fórmula y pasos', async ({ page }) => {
  await prepare(page); await page.goto('/calculadoras'); await page.getByLabel('Capital').fill('20000'); await page.getByLabel('Entrada').fill('50'); await page.getByLabel('Stop loss').fill('48'); await expect(page.locator('output')).toContainText('100,00'); await expect(page.locator('output')).toContainText('Fórmula'); await page.getByLabel('Stop loss').fill('50'); await expect(page.locator('output [role=status]')).toBeVisible()
})
test('simulador: orden con riesgo calculado, cierre, diario y analítica', async ({ page }) => {
  const errors = await prepare(page); await page.goto('/simulador'); await page.getByLabel('Activo').selectOption('QTECH'); const price = await page.locator('section b.num').first().innerText(), p = Number(price.replace(/\./g, '').replace(',', '.'))
  await page.getByLabel('Stop loss').fill((p * 0.95).toFixed(2)); await page.getByRole('button', { name: 'Calcular tamaño' }).click(); expect(Number(await page.getByLabel('Cantidad').inputValue())).toBeCloseTo(100 / (p - Number((p * 0.95).toFixed(2))), 1)
  await page.getByRole('button', { name: /^Comprar QTECH/ }).click(); await expect(page.getByText('Posición simulada abierta')).toBeVisible(); await page.getByRole('button', { name: 'Cerrar', exact: true }).click(); await expect(page.getByText('No hay posiciones abiertas')).toBeVisible()
  await page.getByRole('radio', { name: 'Diario' }).click(); await page.getByRole('button', { name: /QTECH/ }).click(); await page.getByLabel(/Por qué entraste/).fill('Prueba de plan'); await page.getByRole('button', { name: 'Listo' }).click(); await expect(page.getByText('Prueba de plan')).toBeVisible()
  await page.goto('/analitica'); await expect(page.getByText('1 operaciones')).toBeVisible(); expect(errors).toEqual([])
})
test('replay y backtest', async ({ page }) => {
  const errors = await prepare(page); await page.goto('/simulador'); await page.getByRole('radio', { name: 'Replay' }).click(); await page.getByRole('button', { name: 'Empezar replay' }).click(); await expect(page.getByText('299 velas por delante')).toBeVisible(); await page.getByRole('button', { name: 'Siguiente vela' }).click(); await expect(page.getByText('298 velas por delante')).toBeVisible()
  await page.getByRole('radio', { name: 'Backtest' }).click(); await page.getByRole('button', { name: 'Ejecutar backtest' }).click(); await expect(page.getByText('Evolución de la cuenta')).toBeVisible(); await expect(page.getByText('Comprar y mantener')).toBeVisible(); expect(errors).toEqual([])
})
test('Intelligence sin servidor: responde, calcula y reconoce sus límites', async ({ page }) => {
  await prepare(page); await page.goto('/ia'); await expect(page.getByText('Tutor sin IA generativa')).toBeVisible(); const ask = async (q: string) => { await page.getByLabel('Tu pregunta').fill(q); await page.getByLabel('Enviar').click() }
  await ask('tamaño de posición con 5000, riesgo 1 %, entrada 40 y stop 38'); await expect(page.getByText('25,00').first()).toBeVisible(); await ask('¿Bitcoin va a subir mañana?'); await expect(page.getByText(/No puedo/)).toBeVisible()
  await page.getByRole('button', { name: 'Crear ejercicio' }).click(); await expect(page.getByRole('button', { name: 'Comprobar' })).toBeVisible()
})
test('sin servidor, cuentas, ranking y Owner Center lo dicen con claridad', async ({ page }) => {
  await prepare(page); await page.goto('/ranking'); await expect(page.getByText('El servidor todavía no está conectado')).toBeVisible(); await page.goto('/owner'); await expect(page.getByText('No encontramos esta página')).toBeVisible(); await page.goto('/'); await expect(page.getByRole('link', { name: 'Owner Center' })).toHaveCount(0)
})
test('PWA: abre y aprende sin conexión', async ({ page, context }) => {
  await prepare(page); await page.evaluate(() => navigator.serviceWorker.ready); await page.reload(); await page.waitForFunction(() => !!navigator.serviceWorker.controller); await context.setOffline(true); await page.goto('/leccion/anatomia'); await expect(page.getByText('La etapa 2 todavía está cerrada')).toBeVisible(); await page.goto('/leccion/trading-vs-inversion'); await expect(page.getByRole('heading', { name: 'Dos horizontes distintos' })).toBeVisible(); await expect(page.getByTitle('Lo que hagas se guarda en este dispositivo')).toBeVisible()
  const m = await context.request.get('/manifest.webmanifest').then((r) => r.json()).catch(() => null); if (m) expect(m.display).toBe('standalone')
})
test('buscador con teclado', async ({ page }) => { await prepare(page); await page.keyboard.press('Control+k'); await page.getByLabel('Buscar', { exact: true }).last().fill('bollinger'); await page.getByRole('button', { name: /Bandas de Bollinger/ }).first().click(); await expect(page).toHaveURL(/bollinger/) })
void drag
