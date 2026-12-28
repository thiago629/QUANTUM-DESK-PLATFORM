import { useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'

export const cx = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join(' ')

// ── Marca ──
export function Mark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="260 203 504 504" className={className} role="img" aria-label="Quantum Desk">
      <path fill="#C8D0DA" d="M698 602A238 238 0 1 0 617 667L578 626A183 183 0 1 1 660 562Z" />
      <path fill="#C8D0DA" d="M405 455h54v103h-54zM485 406h54v152h-54zM565 352h54v179h-54z" />
      <path fill="#00E5FF" d="M552 558h67l128 135h-67z" />
    </svg>
  )
}
export function Logo({ size = 28, compact }: { size?: number; compact?: boolean }) {
  return <span className="inline-flex items-center gap-2.5"><Mark size={size} />{!compact && <span className="text-[13px] font-semibold tracking-[0.14em] whitespace-nowrap text-fg">QUANTUM DESK</span>}</span>
}
export const Mascot = ({ size = 48, full, className }: { size?: number; full?: boolean; className?: string }) => (
  <img src={full ? '/mascota.webp' : '/mascota-cara.webp'} width={size} height={full ? Math.round((size * 4) / 3) : size} alt="" className={cx(full ? 'rounded-lg' : 'rounded-full', 'shrink-0 object-cover', className)} loading="lazy" />
)

// ── Controles ──
type Variant = 'primary' | 'ghost' | 'outline' | 'danger' | 'buy' | 'sell'
const VARIANT: Record<Variant, string> = {
  primary: 'bg-blue text-white hover:bg-[#4b8dff]', ghost: 'text-soft hover:bg-raised hover:text-fg', outline: 'border border-edge text-fg hover:border-mute hover:bg-raised',
  danger: 'border border-down/50 text-down hover:bg-down/10', buy: 'bg-up text-[#04110c] hover:brightness-110', sell: 'bg-down text-[#1a0507] hover:brightness-110',
}
export const buttonClass = (v: Variant = 'primary', size: 'sm' | 'md' | 'lg' = 'md') => cx('inline-flex items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap transition-[background,color,border,filter,transform] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40', VARIANT[v], size === 'sm' ? 'h-8 px-3 text-[13px]' : size === 'lg' ? 'h-12 px-6' : 'h-10 px-4 text-sm')
export function Button({ variant, size, className, busy, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg'; busy?: boolean }) {
  return <button type="button" {...p} disabled={p.disabled || busy} aria-busy={busy} className={cx(buttonClass(variant, size), className)}>{busy ? 'Un momento…' : children}</button>
}
export function IconButton({ label, active, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }) {
  return <button type="button" aria-label={label} title={label} aria-pressed={active} {...p} className={cx('grid size-9 shrink-0 place-items-center rounded-md transition-colors disabled:opacity-30', active ? 'bg-blue/20 text-bluelift' : 'text-mute hover:bg-raised hover:text-fg', className)}>{children}</button>
}
const FIELD = 'h-10 w-full rounded-md border border-line bg-base px-3 text-sm text-fg placeholder:text-mute hover:border-edge focus:border-blue focus:outline-none'
export function Field({ label, hint, error, suffix, className, ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string; suffix?: string }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[13px] text-soft">{label}</label>
      <div className="relative"><input id={id} {...p} aria-invalid={!!error} aria-describedby={error || hint ? `${id}h` : undefined} className={cx(FIELD, suffix && 'pr-12', error && 'border-down', p.inputMode === 'decimal' && 'num')} />{suffix && <span className="absolute inset-y-0 right-3 grid place-items-center text-xs text-mute">{suffix}</span>}</div>
      {(error || hint) && <p id={`${id}h`} className={cx('mt-1.5 text-xs', error ? 'text-down' : 'text-mute')}>{error || hint}</p>}
    </div>
  )
}
export function Select({ label, className, hideLabel, children, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; hideLabel?: boolean }) {
  const id = useId()
  return <div className={className}><label htmlFor={id} className={hideLabel ? 'sr-only' : 'mb-1.5 block text-[13px] text-soft'}>{label}</label><select id={id} {...p} className={cx(FIELD, 'pr-8')}>{children}</select></div>
}
export function Toggle({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange(v: boolean): void; disabled?: boolean }) {
  return (
    <label className={cx('flex items-center justify-between gap-6 py-3', disabled && 'opacity-50')}>
      <span><span className="block text-sm">{label}</span>{hint && <span className="block text-[13px] text-mute">{hint}</span>}</span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="relative h-6 w-11 shrink-0 rounded-full bg-edge transition-colors peer-checked:bg-blue peer-focus-visible:outline-2 peer-focus-visible:outline-cyan after:absolute after:top-1 after:left-1 after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
    </label>
  )
}
export function Segmented<T extends string>({ value, options, onChange, label, className }: { value: T; options: readonly (readonly [T, string])[]; onChange(v: T): void; label: string; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cx('scrollbar-slim flex max-w-full overflow-x-auto rounded-md border border-line bg-base p-0.5', className)}>
      {options.map(([v, t]) => <button key={v} type="button" role="radio" aria-checked={v === value} onClick={() => onChange(v)} className={cx('h-8 shrink-0 rounded-sm px-3 text-[13px] transition-colors', v === value ? 'bg-raised font-medium text-fg' : 'text-mute hover:text-fg')}>{t}</button>)}
    </div>
  )
}

// ── Contenedores ──
export const Panel = ({ title, action, children, className, flush }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; flush?: boolean }) => (
  <section className={cx('min-w-0 rounded-lg border border-line bg-panel', className)}>
    {title && <header className="flex min-h-12 items-center justify-between gap-3 px-5 pt-4"><h2 className="flex items-center gap-2.5 text-[15px]"><i className="tick block h-3 w-3.5 bg-cyan" aria-hidden />{title}</h2>{action}</header>}
    <div className={flush ? '' : 'p-5'}>{children}</div>
  </section>
)
export const Progress = ({ value, label, className, tone = 'bg-blue' }: { value: number; label: string; className?: string; tone?: string }) => (
  <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} className={cx('h-1.5 overflow-hidden bg-line', className)}><div className={cx('slant h-full transition-[width] duration-500', tone)} style={{ width: `${Math.min(1, Math.max(0, value)) * 100}%` }} /></div>
)
export const Tag = ({ children, tone = 'mute' }: { children: ReactNode; tone?: 'mute' | 'up' | 'down' | 'warn' | 'blue' }) => (
  <span className={cx('inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-medium whitespace-nowrap', { mute: 'bg-raised text-soft', up: 'bg-up/15 text-up', down: 'bg-down/15 text-down', warn: 'bg-warn/15 text-warn', blue: 'bg-blue/20 text-bluelift' }[tone])}>{children}</span>
)
export const Stat = ({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'up' | 'down' }) => (
  <div className="min-w-0"><div className="text-[13px] text-mute">{label}</div><div className={cx('num mt-0.5 text-[16px] font-medium sm:text-xl', tone === 'up' && 'text-up', tone === 'down' && 'text-down')}>{value}</div>{sub && <div className="text-xs text-mute">{sub}</div>}</div>
)
export const Empty = ({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) => (
  <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-edge p-6"><p className="font-medium">{title}</p>{children && <p className="max-w-prose text-sm text-soft">{children}</p>}{action && <div className="mt-2">{action}</div>}</div>
)
export const Skeleton = ({ className }: { className?: string }) => <div className={cx('animate-pulse rounded-md bg-raised', className)} aria-hidden />
const HUES = [212, 190, 160, 280, 330, 24, 46, 100, 235, 300, 355, 140]
export const Avatar = ({ n, name, size = 36 }: { n: number; name: string; size?: number }) => (
  <span aria-hidden className="grid shrink-0 place-items-center rounded-full font-semibold" style={{ width: size, height: size, fontSize: size * 0.38, background: `hsl(${HUES[n % 12]} 45% 22%)`, color: `hsl(${HUES[n % 12]} 85% 80%)` }}>{name.slice(0, 2).toUpperCase()}</span>
)
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose(): void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current; if (open && !d?.open) d?.showModal(); if (!open && d?.open) d.close() }, [open])
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-label={title} className={cx('m-auto max-h-[88dvh] w-[calc(100%-24px)] rounded-lg border border-edge bg-panel text-fg shadow-pop backdrop:bg-black/70 open:animate-in', wide ? 'max-w-3xl' : 'max-w-md')}>
      {open && <div className="p-6"><div className="mb-5 flex items-start justify-between gap-4"><h2 className="text-lg">{title}</h2><button type="button" onClick={onClose} aria-label="Cerrar" className="-m-2 grid size-9 place-items-center rounded-md text-mute hover:bg-raised hover:text-fg">✕</button></div>{children}</div>}
    </dialog>
  )
}
