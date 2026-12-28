import { useSyncExternalStore, type AnchorHTMLAttributes } from 'react'
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())
window.addEventListener('popstate', emit)
export function go(to: string, replace = false) {
  if (to === location.pathname + location.search) return
  history[replace ? 'replaceState' : 'pushState'](null, '', to); window.scrollTo(0, 0); emit()
}
export const usePath = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => location.pathname)
export const query = (k: string) => new URLSearchParams(location.search).get(k)
export function Link({ to, onClick, ...p }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  return <a href={to} {...p} onClick={(e) => { onClick?.(e); if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(to) }} />
}
