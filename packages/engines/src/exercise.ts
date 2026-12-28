/** Exercise Engine — generadores deterministas (mismo seed ⇒ mismo ejercicio) y corrección. Corre igual en cliente y servidor. */
import { between, int, num, pick, rng, round, shuffle, type Candle, type DrawKind, type Drawing, type IndicatorConfig, type Rng } from '@qd/shared'
import { rsi } from './indicators'
import { expectancy, fibLevel, mean, percentChange, pipValue, positionSize, profitLoss, recoveryNeeded, riskReward, stdev, volatility } from './math'

export interface ExerciseChart { candles: Candle[]; decimals: number; indicators?: IndicatorConfig[]; marks?: number[] }
interface Base { ref: string; seed: number; concept: string; prompt: string; explain: string; hint?: string; chart?: ExerciseChart; solution?: Drawing[] }
export type Exercise = Base & (
  | { kind: 'choice'; options: string[]; correct: number }
  | { kind: 'number'; answer: number; tol: number; unit: string; steps: string[] }
  | { kind: 'candles'; correct: number[] }
  | { kind: 'draw'; tool: DrawKind; check: (d: Drawing) => string | null }
)
export type Answer = number | number[] | Drawing
export interface Question { q: string; options: string[]; explain: string }

const H = 36e5, T0 = Date.UTC(2025, 0, 6)
const GOLD = '#00E5FF'
const mk = (i: number, o: number, h: number, l: number, c: number, v = 100): Candle => ({ t: T0 + i * H, o: round(o), h: round(Math.max(h, o, c)), l: round(Math.min(l, o, c)), c: round(c), v })
/** Velas que recorren una serie de puntos de control [índice, precio] con ruido controlado. */
function path(r: Rng, pts: [number, number][], noise: number): Candle[] {
  const n = pts.at(-1)![0], price = (i: number) => { let k = 0; while (k < pts.length - 2 && i > pts[k + 1]![0]) k++; const [a, pa] = pts[k]!, [b, pb] = pts[k + 1]!; return pa + ((pb - pa) * (i - a)) / (b - a) }
  let prev = price(0); const out: Candle[] = []
  for (let i = 0; i <= n; i++) {
    const node = pts.find((p) => p[0] === i), c = node ? node[1] : price(i) + between(r, -noise, noise), o = prev, w = noise * 0.5
    out.push(mk(i, o, Math.max(o, c) + (node ? 0 : r() * w), Math.min(o, c) - (node ? 0 : r() * w), c, int(r, 60, 180))); prev = c
  }
  return out
}
const chart = (candles: Candle[], o: Partial<ExerciseChart> = {}): ExerciseChart => ({ candles, decimals: 2, ...o })
const draw = (kind: DrawKind, pts: Drawing['pts']): Drawing => ({ id: 'solucion', kind, pts, color: GOLD, width: 2 })
const hi = (cs: Candle[]) => Math.max(...cs.map((c) => c.h)), lo = (cs: Candle[]) => Math.min(...cs.map((c) => c.l))
/** La tolerancia se estrecha con la dificultad: 1 → 6 %, 2 → 4,5 %, 3 → 3 % del rango visible. */
const tolOf = (cs: Candle[], d: number) => (hi(cs) - lo(cs)) * [0.06, 0.045, 0.03][d - 1]!
type Gen = (r: Rng, d: number) => Omit<Extract<Exercise, { kind: 'choice' }>, keyof Meta> | Omit<Extract<Exercise, { kind: 'number' }>, keyof Meta> | Omit<Extract<Exercise, { kind: 'candles' }>, keyof Meta> | Omit<Extract<Exercise, { kind: 'draw' }>, keyof Meta>
interface Meta { ref: string; seed: number; concept: string }

function choice(r: Rng, prompt: string, good: string, bad: string[], explain: string, c?: ExerciseChart) {
  const options = shuffle(r, [good, ...bad])
  return { kind: 'choice' as const, prompt, options, correct: options.indexOf(good), explain, chart: c }
}
function numeric(prompt: string, answer: number, unit: string, steps: string[], explain: string, tol = Math.max(Math.abs(answer) * 0.01, 0.011), c?: ExerciseChart) {
  return { kind: 'number' as const, prompt, answer, unit, steps, explain, tol, chart: c }
}

// ───── Velas y patrones ─────
const PATTERNS: Record<string, { bias: 1 | -1 | 0; why: string; build(p: number, s: number): [number, number, number, number][] }> = {
  Martillo: { bias: -1, why: 'cuerpo pequeño arriba y mecha inferior de al menos dos veces el cuerpo, tras una caída', build: (p, s) => [[p, p + 0.55 * s, p - 2.6 * s, p + 0.45 * s]] },
  'Estrella fugaz': { bias: 1, why: 'cuerpo pequeño abajo y mecha superior larga, tras una subida', build: (p, s) => [[p, p + 2.6 * s, p - 0.55 * s, p - 0.45 * s]] },
  Doji: { bias: 1, why: 'apertura y cierre casi iguales: compradores y vendedores en equilibrio', build: (p, s) => [[p, p + 1.2 * s, p - 1.2 * s, p + 0.03 * s]] },
  'Envolvente alcista': { bias: -1, why: 'una vela verde cuyo cuerpo cubre por completo el cuerpo rojo anterior', build: (p, s) => [[p, p + 0.2 * s, p - 1.1 * s, p - 0.9 * s], [p - 1.1 * s, p + 1.1 * s, p - 1.3 * s, p + 0.9 * s]] },
  'Envolvente bajista': { bias: 1, why: 'una vela roja cuyo cuerpo cubre por completo el cuerpo verde anterior', build: (p, s) => [[p, p + 1.1 * s, p - 0.2 * s, p + 0.9 * s], [p + 1.1 * s, p + 1.3 * s, p - 1.1 * s, p - 0.9 * s]] },
  'Estrella del amanecer': { bias: -1, why: 'vela roja grande, vela pequeña de duda y vela verde que recupera más de la mitad de la primera', build: (p, s) => [[p, p + 0.1 * s, p - 2.2 * s, p - 2 * s], [p - 2.3 * s, p - 2 * s, p - 2.8 * s, p - 2.2 * s], [p - 2.1 * s, p - 0.2 * s, p - 2.2 * s, p - 0.4 * s]] },
  'Estrella del atardecer': { bias: 1, why: 'vela verde grande, vela pequeña de duda y vela roja que borra más de la mitad de la primera', build: (p, s) => [[p, p + 2.2 * s, p - 0.1 * s, p + 2 * s], [p + 2.3 * s, p + 2.8 * s, p + 2 * s, p + 2.2 * s], [p + 2.1 * s, p + 2.2 * s, p + 0.2 * s, p + 0.4 * s]] },
  'Vela interior (inside bar)': { bias: 1, why: 'el rango completo de la última vela queda dentro del rango de la anterior', build: (p, s) => [[p, p + 2 * s, p - 0.3 * s, p + 1.7 * s], [p + 1.2 * s, p + 1.5 * s, p + 0.4 * s, p + 0.7 * s]] },
}
function patternCandles(r: Rng, name: string): { cs: Candle[]; marks: number[] } {
  const p = PATTERNS[name]!, n = 14, start = between(r, 90, 130), step = p.bias * between(r, 0.5, 0.9) * (p.bias === 0 ? 0 : 1)
  const cs = path(r, [[0, start], [n, start + step * n]], 0.35), last = cs.at(-1)!.c
  const extra = p.build(last, 1.3).map(([o, h, l, c], i) => mk(n + 1 + i, o, h, l, c))
  return { cs: [...cs, ...extra], marks: extra.map((_, i) => n + 1 + i) }
}
const SHAPES: Record<string, { pts(b: number, s: number): [number, number][]; why: string }> = {
  'Doble techo': { pts: (b, s) => [[0, b], [10, b + 8 * s], [16, b + 4 * s], [22, b + 7.9 * s], [30, b + 2.6 * s]], why: 'dos máximos a la misma altura y ruptura del mínimo intermedio' },
  'Doble suelo': { pts: (b, s) => [[0, b], [10, b - 8 * s], [16, b - 4 * s], [22, b - 7.9 * s], [30, b - 2.6 * s]], why: 'dos mínimos a la misma altura y ruptura del máximo intermedio' },
  'Hombro-cabeza-hombro': { pts: (b, s) => [[0, b], [7, b + 5 * s], [11, b + 2.5 * s], [17, b + 9 * s], [23, b + 2.5 * s], [28, b + 5 * s], [35, b + 0.6 * s]], why: 'tres máximos, con el central más alto, y ruptura de la línea clavicular' },
  'Triángulo simétrico': { pts: (b, s) => [[0, b - 5 * s], [6, b + 5 * s], [12, b - 3.6 * s], [18, b + 3.2 * s], [23, b - 2 * s], [28, b + 1.6 * s], [32, b - 0.4 * s]], why: 'máximos cada vez más bajos y mínimos cada vez más altos que convergen' },
  'Bandera alcista': { pts: (b, s) => [[0, b], [3, b + 0.4 * s], [12, b + 10 * s], [16, b + 8 * s], [19, b + 9.1 * s], [23, b + 7 * s], [26, b + 8.1 * s], [30, b + 6.4 * s]], why: 'impulso vertical seguido de un canal corto contra la tendencia' },
}

// ───── Generadores ─────
export const GENERATORS: Record<string, { concept: string; name: string; gen: Gen }> = {
  'velas-color': { concept: 'velas', name: 'Señalar velas', gen: (r, d) => {
    const cs = path(r, [[0, 100], [5, 100 + between(r, -3, 4)], [7 + d * 3, 100 + between(r, -4, 4)]], 1.6).slice(1), bear = r() < 0.5
    const correct = cs.flatMap((c, i) => (bear ? c.c < c.o : c.c > c.o) ? [i] : [])
    return { kind: 'candles', prompt: `Toca todas las velas ${bear ? 'bajistas' : 'alcistas'} del gráfico.`, correct, chart: chart(cs), explain: `Una vela es ${bear ? 'bajista cuando cierra por debajo' : 'alcista cuando cierra por encima'} de su apertura. Aquí hay ${correct.length}.` }
  } },
  'velas-rango': { concept: 'velas', name: 'Vela de mayor rango', gen: (r, d) => {
    const cs = path(r, [[0, 100], [8 + d * 3, 100 + between(r, -4, 4)]], 1.4), i = int(r, 2, cs.length - 2), c = cs[i]!
    cs[i] = { ...c, h: round(hi(cs) + 1.5), l: round(c.l - 1) }
    return { kind: 'candles', prompt: 'Toca la vela con mayor rango (distancia entre máximo y mínimo).', correct: [i], chart: chart(cs), explain: 'El rango incluye las mechas: es máximo menos mínimo, no el tamaño del cuerpo.' }
  } },
  patron: { concept: 'patrones', name: 'Reconocer patrones de velas', gen: (r) => {
    const names = Object.keys(PATTERNS), good = pick(r, names), { cs, marks } = patternCandles(r, good)
    return choice(r, '¿Qué patrón forman las velas marcadas?', good, shuffle(r, names.filter((n) => n !== good)).slice(0, 3), `${good}: ${PATTERNS[good]!.why}.`, chart(cs, { marks }))
  } },
  figura: { concept: 'patrones', name: 'Reconocer figuras', gen: (r, d) => {
    const names = Object.keys(SHAPES), good = pick(r, names), s = between(r, 0.8, 1.4)
    return choice(r, '¿Qué figura dibuja el precio?', good, shuffle(r, names.filter((n) => n !== good)).slice(0, 3), `${good}: ${SHAPES[good]!.why}.`, chart(path(r, SHAPES[good]!.pts(100, s), 0.35 + d * 0.15)))
  } },
  tendencia: { concept: 'tendencia', name: 'Leer la tendencia', gen: (r, d) => {
    const k = pick(r, ['Alcista', 'Bajista', 'Lateral'] as const), m = k === 'Alcista' ? 1 : k === 'Bajista' ? -1 : 0, pts: [number, number][] = [[0, 100]]
    for (let i = 1; i <= 6; i++) pts.push([i * 6, 100 + m * i * 2.2 + (i % 2 ? 2.6 : -2.6) * (m < 0 ? -1 : 1)])
    return choice(r, '¿Qué tendencia muestra el gráfico?', k, ['Alcista', 'Bajista', 'Lateral'].filter((x) => x !== k), k === 'Lateral' ? 'Los máximos y mínimos se repiten a la misma altura: no hay dirección.' : `Hay máximos y mínimos cada vez más ${m > 0 ? 'altos' : 'bajos'}.`, chart(path(r, pts, 0.4 + d * 0.25)))
  } },
  soporte: { concept: 'soportes', name: 'Dibujar un soporte', gen: (r, d) => level(r, d, 1) },
  resistencia: { concept: 'soportes', name: 'Dibujar una resistencia', gen: (r, d) => level(r, d, -1) },
  directriz: { concept: 'tendencia', name: 'Trazar una línea de tendencia', gen: (r, d) => {
    const up = r() < 0.5, m = up ? 1 : -1, slope = between(r, 0.28, 0.45) * m, on = (i: number) => 100 + slope * i, touch = [4, 14, 25, 36]
    const pts: [number, number][] = [[0, on(0) + m * 3]]
    touch.forEach((i, k) => { pts.push([i, on(i)]); pts.push([i + 5, on(i + 5) + m * between(r, 3.5, 5.5)]); if (k === 3) pts.push([i + 7, on(i + 7) + m * 4]) })
    const cs = path(r, pts, 0.35).map((c, i) => { const l = on(i); return up && c.l < l ? { ...c, l: round(l) } : !up && c.h > l ? { ...c, h: round(l) } : c })
    const tol = tolOf(cs, d), line = (q: Drawing, i: number) => { const [a, b] = q.pts as [Drawing['pts'][0], Drawing['pts'][0]], ia = (a.t - T0) / H, ib = (b.t - T0) / H; return a.p + ((b.p - a.p) * (i - ia)) / (ib - ia || 1) }
    return { kind: 'draw', tool: 'trend', prompt: up ? 'Traza la línea de tendencia alcista: une los mínimos crecientes.' : 'Traza la línea de tendencia bajista: une los máximos decrecientes.', chart: chart(cs), solution: [draw('trend', [{ t: T0 + 4 * H, p: on(4) }, { t: T0 + 36 * H, p: on(36) }])],
      explain: `Una directriz ${up ? 'alcista se apoya en los mínimos' : 'bajista se apoya en los máximos'}. Cuantos más toques, más relevante.`,
      check: (q) => { if (Math.abs(q.pts[1]!.t - q.pts[0]!.t) < 8 * H) return 'La línea es demasiado corta: une puntos más separados.'; const e = touch.map((i) => Math.abs(line(q, i) - on(i))); return Math.max(...e) <= tol * 1.4 ? null : `La línea se separa de ${e.filter((x) => x > tol * 1.4).length} de los 4 puntos de apoyo. Búscalos en los ${up ? 'mínimos' : 'máximos'}.` } }
  } },
  fibo: { concept: 'fibonacci', name: 'Trazar Fibonacci', gen: (r, d) => {
    const up = r() < 0.5, m = up ? 1 : -1, a = int(r, 6, 9), b = a + int(r, 13, 18), A = 100, B = 100 + m * between(r, 12, 18)
    const cs = path(r, [[0, A + m * 5], [a, A], [b, B], [b + 9, B - (B - A) * pick(r, [0.382, 0.5, 0.618])], [b + 13, B - (B - A) * 0.25]], 0.45)
    const tol = tolOf(cs, d), bars = 5 - d
    return { kind: 'draw', tool: 'fib', prompt: `Traza el retroceso de Fibonacci del impulso ${up ? 'alcista: del mínimo al máximo' : 'bajista: del máximo al mínimo'}.`, chart: chart(cs), solution: [draw('fib', [{ t: T0 + a * H, p: A }, { t: T0 + b * H, p: B }])],
      explain: `El impulso va de ${num(A)} a ${num(B)}. El 61,8 % queda en ${num(fibLevel(A, B, 0.618))}.`,
      check: (q) => { const [p, s] = q.pts as [Drawing['pts'][0], Drawing['pts'][0]], ok = (x: Drawing['pts'][0], i: number, v: number) => Math.abs((x.t - T0) / H - i) <= bars && Math.abs(x.p - v) <= tol; if (ok(p, a, A) && ok(s, b, B)) return null; if (ok(p, b, B) && ok(s, a, A)) return 'Los puntos son correctos, pero al revés: empieza donde nace el impulso.'; return !ok(p, a, A) ? 'El primer punto no está en el inicio del impulso.' : 'El segundo punto no está en el final del impulso.' } }
  } },
  rango: { concept: 'price-action', name: 'Marcar una zona de rango', gen: (r, d) => {
    const s = 10, e = 32, top = 106, bot = 101, pts: [number, number][] = [[0, 92], [s, top]]
    for (let i = 1; i <= 4; i++) pts.push([s + Math.round((i * (e - s)) / 4), i % 2 ? bot : top]); pts.push([e + 5, 112])
    const cs = path(r, pts, 0.3), tol = tolOf(cs, d) * 1.15
    return { kind: 'draw', tool: 'rect', prompt: 'Marca con un rectángulo la zona de consolidación (rango lateral).', chart: chart(cs), solution: [draw('rect', [{ t: T0 + s * H, p: top }, { t: T0 + e * H, p: bot }])], explain: `El precio quedó atrapado entre ${num(bot)} y ${num(top)} antes de romper.`,
      check: (q) => { const ps = q.pts.map((x) => x.p), ts = q.pts.map((x) => (x.t - T0) / H); if (Math.abs(Math.max(...ps) - top) > tol) return 'El borde superior no coincide con el techo del rango.'; if (Math.abs(Math.min(...ps) - bot) > tol) return 'El borde inferior no coincide con el suelo del rango.'; return Math.abs(Math.min(...ts) - s) <= 6 && Math.abs(Math.max(...ts) - e) <= 6 ? null : 'La zona debe cubrir desde que empieza el lateral hasta la ruptura.' } }
  } },
  posicion: { concept: 'riesgo', name: 'Colocar entrada, stop y objetivo', gen: (r, d) => {
    const long = r() < 0.5, m = long ? 1 : -1, S = 100, now = S + m * between(r, 0.8, 1.5), min = d === 1 ? 1.5 : 2
    const cs = path(r, [[0, S + m * 9], [8, S], [14, S + m * 8], [22, S + m * 0.2], [28, S + m * 7], [35, now]], 0.4), px = cs.at(-1)!.c, tol = tolOf(cs, d), t = cs.at(-1)!.t, edge = long ? lo(cs) : hi(cs)
    return { kind: 'draw', tool: long ? 'long' : 'short', prompt: `Prepara una ${long ? 'compra' : 'venta'} al precio actual (${num(px)}): stop ${long ? 'bajo el soporte' : 'sobre la resistencia'} y relación riesgo/beneficio de al menos 1:${num(min, 1)}.`, chart: chart(cs), solution: [draw(long ? 'long' : 'short', [{ t, p: px }, { t: t + 10 * H, p: px + m * Math.abs(px - (edge - m * 0.4)) * 2 }, { t: t + 10 * H, p: edge - m * 0.4 }])],
      hint: 'Coloca la herramienta y arrastra los tres puntos.', explain: `El ${long ? 'mínimo' : 'máximo'} de la zona está en ${num(edge)}. El stop va al otro lado de ese nivel, donde la idea deja de ser válida.`,
      check: (q) => { const [e, tp, sl] = q.pts as [Drawing['pts'][0], Drawing['pts'][0], Drawing['pts'][0]]; if (Math.abs(e.p - px) > tol) return `La entrada debe estar en el precio actual, ${num(px)}.`; if ((edge - sl.p) * m < 0) return `El stop está dentro de la zona: colócalo ${long ? 'por debajo' : 'por encima'} de ${num(edge)}.`; const rr = Math.abs(tp.p - e.p) / Math.abs(e.p - sl.p); return rr + 0.01 >= min ? null : `La relación es 1:${num(rr)}. Necesitas al menos 1:${num(min, 1)}.` } }
  } },
  estructura: { concept: 'liquidez', name: 'Ruptura o barrido', gen: (r) => {
    const up = r() < 0.5, m = up ? 1 : -1, sweep = r() < 0.5, L = 100 + m * 6
    const cs = path(r, [[0, 100 - m * 3], [8, L], [15, 100], [23, L - m * 1.4]], 0.4), n = cs.length, p = cs.at(-1)!.c
    const add: [number, number, number, number][] = sweep ? [[p, L + m * 2.4, p - m * 0.3, L - m * 0.9], [L - m * 0.9, L - m * 0.6, L - m * 3, L - m * 2.8], [L - m * 2.8, L - m * 2.6, L - m * 4.6, L - m * 4.3]] : [[p, L + m * 1.7, p - m * 0.3, L + m * 1.5], [L + m * 1.5, L + m * 2.4, L + m * 0.4, L + m * 2.1], [L + m * 2.1, L + m * 4, L + m * 1.8, L + m * 3.8]]
    const all = [...cs, ...add.map(([o, a, b, c], i) => mk(n + i, o, Math.max(a, b), Math.min(a, b), c, 170))], side = up ? 'del máximo' : 'del mínimo'
    const A = `Ruptura ${side} con cierre al otro lado`, B = `Barrido de liquidez: la mecha supera el nivel y el precio vuelve`
    return choice(r, `El precio llega a un ${up ? 'máximo' : 'mínimo'} anterior (${num(L)}). ¿Qué ocurre en las velas marcadas?`, sweep ? B : A, [sweep ? A : B, 'El precio no llega a tocar el nivel'], sweep ? 'Solo la mecha supera el nivel; el cierre vuelve dentro. Se activaron los stops acumulados, pero no hubo continuidad.' : 'Las velas cierran al otro lado del nivel y continúan: hay aceptación del nuevo precio.', chart(all, { marks: [n, n + 1, n + 2] }))
  } },
  'rsi-lectura': { concept: 'indicadores', name: 'Leer el RSI', gen: (r) => {
    const m = pick(r, [1, -1, 0]), cs = path(r, [[0, 100], [18, 100 + between(r, -2, 2)], [36, 100 + m * 14]], m ? 0.7 : 1.6), v = rsi(cs.map((c) => c.c), 14).at(-1)!, k = v > 70 ? 'Sobrecompra' : v < 30 ? 'Sobreventa' : 'Zona neutral'
    return choice(r, '¿En qué zona termina el RSI de 14 periodos?', k, ['Sobrecompra', 'Sobreventa', 'Zona neutral'].filter((x) => x !== k), `El RSI termina en ${num(v, 1)}. Por encima de 70 se habla de sobrecompra y por debajo de 30 de sobreventa; ninguna de las dos obliga al precio a girar.`, chart(cs, { indicators: [{ id: 'rsi', kind: 'RSI', params: [14], color: '#2F7BFF' }] }))
  } },
  // ── Cálculo ──
  porcentaje: { concept: 'matematicas', name: 'Variación porcentual', gen: (r) => { const a = int(r, 40, 400), b = round(a * between(r, 0.8, 1.25)), k = percentChange(a, b); return numeric(`Un activo pasa de ${num(a)} $ a ${num(b)} $. ¿Cuál es la variación en %? (usa signo menos si baja)`, k.value, '%', k.steps, k.formula, 0.06) } },
  rr: { concept: 'riesgo', name: 'Riesgo/beneficio', gen: (r) => { const e = int(r, 50, 300), s = round(e * between(r, 0.95, 0.985)), t = round(e + (e - s) * pick(r, [1.5, 2, 2.5, 3])), k = riskReward(e, s, t); return numeric(`Compra en ${num(e)} $, stop en ${num(s)} $ y objetivo en ${num(t)} $. ¿Cuál es la relación beneficio/riesgo (R)?`, k.value, 'R', k.steps, k.formula, 0.06) } },
  riesgo: { concept: 'riesgo', name: 'Riesgo en dinero', gen: (r) => { const b = int(r, 10, 200) * 100, p = pick(r, [0.5, 1, 1.5, 2]); return numeric(`Tienes una cuenta de ${num(b)} $ y arriesgas el ${num(p, 1)} %. ¿Cuántos dólares arriesgas?`, (b * p) / 100, '$', [`${num(b)} × ${num(p, 1)} / 100 = ${num((b * p) / 100)}`], 'capital × riesgo % / 100') } },
  tamano: { concept: 'riesgo', name: 'Tamaño de posición', gen: (r) => { const b = int(r, 10, 100) * 100, p = pick(r, [0.5, 1, 2]), e = int(r, 40, 200), s = e - pick(r, [1, 2, 2.5, 4, 5]), k = positionSize(b, p, e, s); return numeric(`Cuenta de ${num(b)} $, riesgo del ${num(p, 1)} %, entrada en ${num(e)} $ y stop en ${num(s)} $. ¿Cuántas unidades compras?`, k.value, 'unidades', k.steps, k.formula) } },
  'fibo-calculo': { concept: 'fibonacci', name: 'Nivel de Fibonacci', gen: (r) => { const a = int(r, 50, 200), b = a + int(r, 20, 100), l = pick(r, [0.382, 0.5, 0.618]), v = fibLevel(a, b, l); return numeric(`El precio sube de ${num(a)} a ${num(b)}. ¿En qué precio está el retroceso del ${num(l * 100, 1)} %?`, v, '$', [`Impulso: ${b} − ${a} = ${b - a}`, `${b} − ${b - a} × ${num(l, 3)} = ${num(v)}`], 'final − (final − inicio) × nivel', 0.06) } },
  pips: { concept: 'matematicas', name: 'Valor en pips', gen: (r) => { const l = pick(r, [0.1, 0.2, 0.5, 1, 2]), p = int(r, 10, 80), k = pipValue(l, 0.0001, 1, p); return numeric(`En EUR/USD operas ${num(l, 1)} lotes y el precio se mueve ${p} pips. ¿Cuántos dólares son?`, k.value * p, '$', k.steps, 'lotes × 100.000 × 0,0001 × pips') } },
  pnl: { concept: 'matematicas', name: 'Ganancia o pérdida', gen: (r) => { const e = int(r, 20, 200), x = round(e * between(r, 0.93, 1.08)), q = int(r, 5, 60), side = pick(r, ['buy', 'sell'] as const), k = profitLoss(side, e, x, q); return numeric(`${side === 'buy' ? 'Compras' : 'Vendes en corto'} ${q} unidades a ${num(e)} $ y cierras a ${num(x)} $, sin comisiones. ¿Cuál es el resultado? (usa signo menos si pierdes)`, k.value, '$', k.steps, k.formula) } },
  media: { concept: 'indicadores', name: 'Media móvil simple', gen: (r) => { const xs = Array.from({ length: 5 }, () => int(r, 90, 130)), v = mean(xs); return numeric(`Los últimos 5 cierres son ${xs.join(', ')}. ¿Cuánto vale la SMA de 5?`, v, '$', [`(${xs.join(' + ')}) / 5 = ${num(v)}`], 'suma de cierres / número de cierres', 0.06) } },
  'rango-real': { concept: 'volatilidad', name: 'Rango verdadero', gen: (r) => { const pc = int(r, 95, 105), h = pc + int(r, 1, 7), l = h - int(r, 2, 6), v = Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)); return numeric(`Cierre anterior ${pc}, máximo ${h} y mínimo ${l}. ¿Cuánto vale el rango verdadero (TR)?`, v, '$', [`máx − mín = ${h - l}`, `|máx − cierre anterior| = ${Math.abs(h - pc)}`, `|mín − cierre anterior| = ${Math.abs(l - pc)}`, `El mayor es ${v}`], 'el mayor de los tres rangos') } },
  esperanza: { concept: 'estadistica', name: 'Esperanza matemática', gen: (r) => { const w = pick(r, [35, 40, 45, 50, 55, 60]), g = pick(r, [1.5, 2, 2.5, 3]), v = expectancy(w / 100, g, 1); return numeric(`Un sistema acierta el ${w} %. Gana ${num(g, 1)} R de media y pierde 1 R. ¿Cuál es su esperanza por operación, en R?`, v, 'R', [`${num(w / 100)} × ${num(g, 1)} = ${num((w / 100) * g, 3)}`, `${num(1 - w / 100)} × 1 = ${num(1 - w / 100)}`, `Resta: ${num(v, 3)} R`], 'acierto × ganancia media − fallo × pérdida media', 0.011) } },
  equilibrio: { concept: 'estadistica', name: 'Acierto de equilibrio', gen: (r) => { const k = pick(r, [1, 1.5, 2, 3, 4]), v = 100 / (1 + k); return numeric(`Con una relación riesgo/beneficio de 1:${num(k, 1)}, ¿qué porcentaje de acierto necesitas para no perder?`, v, '%', [`1 / (1 + ${num(k, 1)}) = ${num(v)} %`], '1 / (1 + R)', 0.11) } },
  recuperacion: { concept: 'riesgo', name: 'Recuperar una caída', gen: (r) => { const d = pick(r, [10, 20, 25, 30, 40, 50]), v = recoveryNeeded(d / 100) * 100; return numeric(`Una cuenta cae un ${d} %. ¿Qué rentabilidad en % necesita para volver al punto de partida?`, v, '%', [`${num(d / 100)} / (1 − ${num(d / 100)}) = ${num(v)} %`], 'caída / (1 − caída)', 0.11) } },
  zscore: { concept: 'cuantitativo', name: 'Puntuación Z', gen: (r) => { const m = int(r, 80, 120), s = pick(r, [2, 2.5, 4, 5]), z = pick(r, [-2.5, -2, -1.5, 1.5, 2, 2.5]), x = m + z * s; return numeric(`La media es ${m}, la desviación típica ${num(s, 1)} y el precio ${num(x)}. ¿Cuál es la puntuación Z?`, z, 'σ', [`(${num(x)} − ${m}) / ${num(s, 1)} = ${num(z)}`], '(precio − media) / desviación típica', 0.02) } },
  sharpe: { concept: 'cuantitativo', name: 'Ratio de Sharpe', gen: (r) => { const a = int(r, 8, 25), f = pick(r, [1, 2, 3]), v = int(r, 8, 25), s = (a - f) / v; return numeric(`Una estrategia rinde un ${a} % anual con un ${v} % de volatilidad. La tasa sin riesgo es del ${f} %. ¿Cuál es su ratio de Sharpe?`, s, '', [`(${a} − ${f}) / ${v} = ${num(s)}`], '(rentabilidad − tasa sin riesgo) / volatilidad', 0.011) } },
  kelly: { concept: 'cuantitativo', name: 'Fracción de Kelly', gen: (r) => { const w = pick(r, [45, 50, 55, 60]), b = pick(r, [1.5, 2, 2.5]), v = (w / 100 - (1 - w / 100) / b) * 100; return numeric(`Acierto del ${w} % y ganancia media de ${num(b, 1)} veces la pérdida media. ¿Qué porcentaje indica la fórmula de Kelly?`, v, '%', [`${num(w / 100)} − ${num(1 - w / 100)} / ${num(b, 1)} = ${num(v)} %`], 'p − (1 − p) / b. En la práctica se usa una fracción, porque p y b son estimaciones', 0.11) } },
  'factor-beneficio': { concept: 'backtesting', name: 'Factor de beneficio', gen: (r) => { const g = int(r, 20, 90) * 100, l = int(r, 15, 60) * 100; return numeric(`Un backtest suma ${num(g)} $ de ganancias y ${num(l)} $ de pérdidas. ¿Cuál es su factor de beneficio?`, g / l, '', [`${num(g)} / ${num(l)} = ${num(g / l)}`], 'ganancias brutas / pérdidas brutas', 0.011) } },
  desviacion: { concept: 'estadistica', name: 'Desviación típica', gen: (r) => { const m = int(r, 2, 6), k = int(r, 1, 3), xs = [m - k, m, m + k], v = stdev(xs); return numeric(`Los retornos son ${xs.join(' %, ')} %. ¿Cuál es la desviación típica muestral, en %?`, v, '%', [`Media: ${m}`, `Suma de cuadrados: ${2 * k * k}`, `√(${2 * k * k} / 2) = ${num(v)}`], 'raíz de la suma de cuadrados entre n − 1', 0.02) } },
  'volatilidad-anual': { concept: 'volatilidad', name: 'Volatilidad anual', gen: (r) => { const d = pick(r, [0.8, 1, 1.2, 1.5, 2, 3]), v = d * Math.sqrt(252); void volatility; return numeric(`La volatilidad diaria es del ${num(d, 1)} %. ¿Cuál es la anual con 252 sesiones, en %?`, v, '%', [`${num(d, 1)} × √252 = ${num(v)}`], 'volatilidad diaria × √252', 0.2) } },
}
function level(r: Rng, d: number, m: 1 | -1) {
  const S = 100, pts: [number, number][] = [[0, S + m * between(r, 6, 9)]]; let i = 0
  for (let k = 0; k < 2 + int(r, 1, 2); k++) { i += int(r, 5, 8); pts.push([i, S]); i += int(r, 4, 7); pts.push([i, S + m * between(r, 5, 9)]) }
  const cs = path(r, pts, 0.4).map((c) => (m > 0 ? { ...c, l: Math.max(c.l, S - 0.15) } : { ...c, h: Math.min(c.h, S + 0.15) })), tol = tolOf(cs, d), w = m > 0 ? 'soporte' : 'resistencia'
  return { kind: 'draw' as const, tool: 'hline' as const, prompt: `Dibuja una línea horizontal en ${m > 0 ? 'el soporte' : 'la resistencia'} del gráfico.`, chart: chart(cs), solution: [draw('hline', [{ t: T0, p: S }])],
    explain: `El precio ${m > 0 ? 'rebotó' : 'fue rechazado'} varias veces cerca de ${num(S)}: ahí está ${m > 0 ? 'el soporte' : 'la resistencia'}.`,
    check: (q: Drawing) => { const e = q.pts[0]!.p - S; return Math.abs(e) <= tol ? null : `Tu ${w} está en ${num(q.pts[0]!.p)}, demasiado ${e > 0 ? 'arriba' : 'abajo'}. Busca dónde ${m > 0 ? 'rebota' : 'se frena'} el precio varias veces.` } }
}

export function generate(name: string, seed: number, diff = 1): Exercise {
  const g = Object.hasOwn(GENERATORS, name) ? GENERATORS[name] : undefined
  if (!g) throw new Error(`Ejercicio desconocido: ${name}`)
  return { ...g.gen(rng(seed), Math.min(3, Math.max(1, Math.round(diff)))), ref: `g:${name}`, seed, concept: g.concept } as Exercise
}
/** Pregunta redactada: la primera opción es la correcta en el contenido y se baraja aquí. */
export function fromQuestion(ref: string, concept: string, q: Question, seed: number): Exercise {
  const options = shuffle(rng(seed), q.options)
  return { ref, seed, concept, kind: 'choice', prompt: q.q, options, correct: options.indexOf(q.options[0]!), explain: q.explain }
}
export function grade(ex: Exercise, a: Answer | null | undefined): { ok: boolean; feedback: string } {
  const no = (feedback: string) => ({ ok: false, feedback }), yes = { ok: true, feedback: ex.explain }
  if (a === null || a === undefined) return no('Falta la respuesta.')
  if (ex.kind === 'choice') return a === ex.correct ? yes : no(`La respuesta correcta es «${ex.options[ex.correct]}». ${ex.explain}`)
  if (ex.kind === 'number') return typeof a === 'number' && Number.isFinite(a) && Math.abs(a - ex.answer) <= ex.tol ? yes : no(`El resultado es ${num(ex.answer)} ${ex.unit}.`)
  if (ex.kind === 'candles') {
    if (!Array.isArray(a)) return no('Selecciona las velas en el gráfico.')
    const s = new Set(a), miss = ex.correct.filter((i) => !s.has(i)).length, extra = [...s].filter((i) => !ex.correct.includes(i)).length
    return !miss && !extra ? yes : no([miss && `Te faltan ${miss}.`, extra && `Sobran ${extra}.`, ex.explain].filter(Boolean).join(' '))
  }
  const d = a as Drawing
  if (typeof a !== 'object' || d.kind !== ex.tool || !Array.isArray(d.pts) || d.pts.length < 1 || !d.pts.every((p) => Number.isFinite(p.t) && Number.isFinite(p.p))) return no('Usa la herramienta indicada para dibujar en el gráfico.')
  if (d.pts.length < ex.solution![0]!.pts.length) return no('El dibujo está incompleto.')
  const err = ex.check(d)
  return err ? no(err) : yes
}
