/** Persistencia local en IndexedDB. Si el navegador la bloquea, se avisa y se trabaja en memoria. */
let dbp: Promise<IDBDatabase> | null = null
const mem = new Map<string, unknown>()
export let storageOk = true
function open(): Promise<IDBDatabase> {
  return (dbp ??= new Promise((ok, ko) => {
    const r = indexedDB.open('quantum-desk', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('kv')
    r.onsuccess = () => ok(r.result)
    r.onerror = () => ko(r.error ?? new Error('IndexedDB no disponible'))
  }))
}
const tx = <T,>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => open().then((db) => new Promise((ok, ko) => {
  const t = db.transaction('kv', mode), r = f(t.objectStore('kv'))
  t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => ko(t.error ?? r.error)
}))
export async function load<T>(key: string, fallback: T): Promise<T> {
  try { return ((await tx('readonly', (s) => s.get(key))) as T | undefined) ?? fallback } catch { storageOk = false; return (mem.get(key) as T) ?? fallback }
}
export async function save(key: string, value: unknown): Promise<void> {
  try { await tx('readwrite', (s) => s.put(value, key)) } catch { storageOk = false; mem.set(key, value) }
}
export async function wipe(prefix: string): Promise<void> {
  try { const keys = await tx('readonly', (s) => s.getAllKeys()); for (const k of keys) if (String(k).startsWith(prefix)) await tx('readwrite', (s) => s.delete(k)) } catch { mem.clear() }
}
