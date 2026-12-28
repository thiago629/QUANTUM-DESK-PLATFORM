import { num } from '@qd/shared'
import { cx } from '@qd/ui'
import { useEffect, useRef, useState } from 'react'
export interface Datum { label: string; value: number }
const BLUE = '#3B82F6', nice = (lo: number, hi: number) => { const span = hi - lo || Math.abs(hi) || 1, raw = span / 3, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].find((m) => m * mag >= raw)! * mag, a = Math.floor(lo / step) * step, out: number[] = []; for (let v = a; v < hi + step; v += step) out.push(Number(v.toPrecision(12))); return out }
function useWidth() { const ref = useRef<HTMLDivElement>(null), [w, set] = useState(600); useEffect(() => { const o = new ResizeObserver(([e]) => set(Math.max(200, e!.contentRect.width))); o.observe(ref.current!); return () => o.disconnect() }, []); return [ref, w] as const }
/** Gráfica de una serie (línea o barras) con lectura al pasar el cursor y tabla alternativa. */
export function Series({ data, kind = 'line', format = (v) => num(v, 0), title, height = 200, zero = kind === 'bar', signed }: { data: Datum[]; kind?: 'line' | 'bar'; format?(v: number): string; title: string; height?: number; zero?: boolean; signed?: boolean }) {
  const [ref, w] = useWidth(), [hi, setHi] = useState<number | null>(null)
  const vs = data.map((d) => d.value), ticks = nice(Math.min(...vs, zero ? 0 : Infinity), Math.max(...vs, zero ? 1 : -Infinity)), lo = ticks[0]!, top = ticks.at(-1)!, L = Math.max(...ticks.map((t) => format(t).length)) * 6.8 + 12, H = height - 24, W = w - L - 8
  const y = (v: number) => 8 + (H - 8) * (1 - (v - lo) / (top - lo || 1)), band = W / Math.max(1, data.length), x = (i: number) => L + (kind === 'bar' ? band * (i + 0.5) : data.length < 2 ? W / 2 : (W * i) / (data.length - 1)), bw = Math.min(28, Math.max(2, band - 2)), every = Math.ceil(data.length / Math.max(2, Math.floor(W / 70)))
  const at = (cx: number) => setHi(Math.min(data.length - 1, Math.max(0, kind === 'bar' ? Math.floor((cx - L) / band) : Math.round(((cx - L) / W) * (data.length - 1)))))
  return (
    <figure className="min-w-0 overflow-hidden">
      <div ref={ref} className="relative" onPointerMove={(e) => at(e.clientX - e.currentTarget.getBoundingClientRect().left)} onPointerDown={(e) => at(e.clientX - e.currentTarget.getBoundingClientRect().left)} onPointerLeave={() => setHi(null)}>
        <svg width={w} height={height} role="img" aria-label={title} className="block">
          {ticks.map((t) => <g key={t}><line x1={L} x2={w - 8} y1={y(t)} y2={y(t)} stroke={t === 0 ? '#2E394B' : '#1A212D'} /><text x={L - 8} y={y(t) + 4} textAnchor="end" className="num fill-mute text-[11px]">{format(t)}</text></g>)}
          {data.map((d, i) => i % every === 0 && <text key={i} x={x(i)} y={height - 5} textAnchor="middle" className="fill-mute text-[11px]">{d.label}</text>)}
          {kind === 'line' ? <polyline fill="none" stroke={BLUE} strokeWidth={2} strokeLinejoin="round" points={data.map((d, i) => `${x(i)},${y(d.value)}`).join(' ')} /> : data.map((d, i) => { const a = y(Math.max(0, d.value)), h = Math.abs(y(d.value) - y(0)); return h > 0 && <rect key={i} x={x(i) - bw / 2} y={a} width={bw} height={Math.max(1, h)} rx={Math.min(3, bw / 2, h)} fill={signed ? (d.value < 0 ? '#F0525F' : '#1FC98B') : BLUE} opacity={hi === null || hi === i ? 1 : 0.55} /> })}
          {hi !== null && kind === 'line' && data[hi] && <><line x1={x(hi)} x2={x(hi)} y1={8} y2={H} stroke="#2E394B" /><circle cx={x(hi)} cy={y(data[hi].value)} r={4.5} fill={BLUE} stroke="#0F131B" strokeWidth={2} /></>}
        </svg>
        {hi !== null && data[hi] && <div className="pointer-events-none absolute top-0 z-10 rounded-md border border-edge bg-raised px-2.5 py-1.5 text-xs whitespace-nowrap shadow-pop" style={{ left: Math.min(w - 110, Math.max(0, x(hi) - 45)) }}><span className="text-mute">{data[hi].label}</span> <b className="num">{format(data[hi].value)}</b></div>}
      </div>
      <details className="mt-1 text-xs text-mute"><summary>Ver como tabla</summary><div className="scrollbar-slim mt-2 max-h-48 overflow-auto"><table className="w-full"><tbody>{data.map((d, i) => <tr key={i} className="border-t"><td className="py-1">{d.label}</td><td className="num py-1 text-right">{format(d.value)}</td></tr>)}</tbody></table></div></details>
    </figure>
  )
}
export const Meter = ({ label, value, detail }: { label: string; value: number; detail: string }) => <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 py-2"><span className="truncate text-sm">{label}</span><span className="num text-[13px] text-soft">{detail}</span><span className="col-span-2 h-1.5 bg-line"><span className={cx('slant block h-full', value >= 0.7 ? 'bg-blue' : 'bg-warn')} style={{ width: `${value * 100}%` }} /></span></div>
