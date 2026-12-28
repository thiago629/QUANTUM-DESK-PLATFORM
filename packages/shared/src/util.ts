export type Rng = () => number
/** Generador pseudoaleatorio determinista (mulberry32): mismo seed, mismo ejercicio en cliente y servidor. */
export function rng(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
export const pick = <T,>(r: Rng, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!
export const between = (r: Rng, a: number, b: number) => a + r() * (b - a)
export const int = (r: Rng, a: number, b: number) => Math.floor(between(r, a, b + 1))
export function shuffle<T>(r: Rng, xs: readonly T[]): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!] }
  return a
}
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export const round = (x: number, d = 2) => { const k = 10 ** d; return Math.round((x + Number.EPSILON) * k) / k }
export const uid = () => crypto.randomUUID()

const formats = new Map<string, Intl.NumberFormat>()
export function num(x: number, d = 2): string {
  if (!Number.isFinite(x)) return '—'
  const key = String(d)
  if (!formats.has(key)) formats.set(key, new Intl.NumberFormat('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' }))
  return formats.get(key)!.format(x)
}
export const pct = (x: number, d = 1) => `${num(x * 100, d)} %`
export const signed = (x: number, d = 2) => (x > 0 ? '+' : '') + num(x, d)

/** Día natural (AAAA-MM-DD) en la zona horaria del usuario. */
export function dayKey(at: number | Date, tz: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at)
}
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
/** Lunes de la semana ISO a la que pertenece el día. */
export const weekStart = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7))
export const deviceTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
