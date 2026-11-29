// Cache local de lectura (stale-while-revalidate). NO es la fuente de verdad:
// todo sigue viviendo en Supabase; esto solo permite pintar la última versión
// conocida al instante mientras llega la respuesta de la red (clave en mobile
// con conexiones lentas o sin señal).
//
// Cualquier acceso a localStorage puede fallar (modo privado, cuota llena):
// en ese caso simplemente no hay cache.

interface Entry<T> {
  savedAt: number
  data: T
}

export function readCache<T>(key: string): Entry<T> | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as Entry<T>) : null
  } catch {
    return null
  }
}

/** Lo guardado más si está vigente: `fresh` es falso pasado el TTL (sirve para pintar y revalidar). */
export function readCacheWithTtl<T>(key: string, ttlMs: number): { data: T; fresh: boolean } | null {
  const entry = readCache<T>(key)
  if (!entry) return null
  return { data: entry.data, fresh: Date.now() - entry.savedAt < ttlMs }
}

export function writeCache<T>(key: string, data: T) {
  try {
    localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data }))
  } catch {
    /* sin espacio o sin acceso: se ignora */
  }
}

// Escritura diferida: serializar una biblioteca entera en cada toque (+1
// episodio, página, estado) bloquea el hilo principal. Se junta lo último de
// cada clave y se escribe una vez, con debounce y en un momento libre; al
// ocultar la app se fuerza para no perder el último cambio.
const WRITE_DELAY_MS = 1000
const pending = new Map<string, unknown>()
let timer: ReturnType<typeof setTimeout> | null = null
let listening = false

function flushPending() {
  if (timer !== null) {
    clearTimeout(timer)
    timer = null
  }
  for (const [key, data] of pending) writeCache(key, data)
  pending.clear()
}

function onHide() {
  if (document.visibilityState === 'hidden') flushPending()
}

/** Como `writeCache`, pero con debounce y sin bloquear el toque que originó el cambio. */
export function scheduleWriteCache<T>(key: string, data: T) {
  pending.set(key, data)
  if (!listening && typeof document !== 'undefined') {
    listening = true
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', flushPending)
  }
  if (timer !== null) clearTimeout(timer)
  timer = setTimeout(() => {
    timer = null
    if (typeof requestIdleCallback === 'function') requestIdleCallback(flushPending, { timeout: 2000 })
    else flushPending()
  }, WRITE_DELAY_MS)
}

export function removeCache(key: string) {
  pending.delete(key)
  try {
    localStorage.removeItem(key)
  } catch {
    /* idem */
  }
}

/** Borra todas las entradas con un prefijo (ej. al cerrar sesión). */
export function removeCacheByPrefix(prefix: string) {
  for (const key of [...pending.keys()]) if (key.startsWith(prefix)) pending.delete(key)
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(prefix)) localStorage.removeItem(key)
    }
  } catch {
    /* idem */
  }
}
