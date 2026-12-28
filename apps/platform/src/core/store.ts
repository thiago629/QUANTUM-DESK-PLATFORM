import { useSyncExternalStore } from 'react'
/** Almacén mínimo con selector: evita una dependencia de estado global. */
export function createStore<T extends object>(initial: T) {
  let state = initial
  const subs = new Set<() => void>()
  const api = {
    get: () => state,
    set: (p: Partial<T> | ((s: T) => Partial<T>)) => { state = { ...state, ...(typeof p === 'function' ? p(state) : p) }; subs.forEach((f) => f()) },
    subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f) } },
    use: <R,>(sel: (s: T) => R): R => useSyncExternalStore(api.subscribe, () => sel(state)),
  }
  return api
}
