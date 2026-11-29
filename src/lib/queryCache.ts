// Cache de módulo para datos que se piden a pedido (listas de una lista,
// sesiones de un juego, duración, ofertas...). La parte sin React de
// `hooks/useCachedQuery.ts`: una entrada por clave, con dedupe de pedidos en
// vuelo y avisos a quien la escucha.

export interface QueryEntry<T = unknown> {
  data: T | undefined
  /** `data` puede ser `null` o vacío a propósito: esto dice si ya hubo un resultado. */
  hasData: boolean
  error: unknown
  fetching: boolean
  /** epoch ms del último resultado bueno. */
  updatedAt: number
}

const entries = new Map<string, QueryEntry>()
const listeners = new Map<string, Set<() => void>>()
const inflight = new Map<string, Promise<void>>()
/** Sube al limpiar: un pedido que vuelve después no escribe datos de la sesión anterior. */
let generation = 0

function put(key: string, entry: QueryEntry) {
  entries.set(key, entry)
  listeners.get(key)?.forEach((cb) => cb())
}

export function getEntry<T>(key: string): QueryEntry<T> | undefined {
  return entries.get(key) as QueryEntry<T> | undefined
}

export function subscribe(key: string, cb: () => void) {
  let set = listeners.get(key)
  if (!set) listeners.set(key, (set = new Set()))
  const mine = set
  mine.add(cb)
  return () => {
    mine.delete(cb)
  }
}

/** ¿Hay que volver a pedirlo? Sin entrada, o más vieja que `ttl` (0: siempre al montar). */
export function isStale(key: string, ttl: number, now = Date.now()) {
  const entry = entries.get(key)
  if (!entry) return true
  if (entry.fetching) return false
  return now - entry.updatedAt >= ttl
}

/**
 * Carga en memoria algo que venía de otro lado (la copia en `localStorage`)
 * para pintarlo al instante. No pisa lo que ya haya y no avisa a nadie: se
 * llama al renderizar, antes de leer la entrada.
 */
export function hydrate<T>(key: string, data: T, savedAt: number) {
  if (entries.has(key)) return
  entries.set(key, { data, hasData: true, error: null, fetching: false, updatedAt: savedAt })
}

/** Pide los datos y los guarda. Si ya hay un pedido de esa clave en vuelo, lo comparte. Si falla, conserva lo que había. `onSuccess` corre con cada resultado nuevo. */
export function revalidate<T>(
  key: string,
  fetcher: () => Promise<T>,
  onSuccess?: (data: T) => void
): Promise<void> {
  const running = inflight.get(key)
  if (running) return running
  const gen = generation
  const prev = entries.get(key)
  put(key, {
    data: prev?.data,
    hasData: prev?.hasData ?? false,
    error: null,
    fetching: true,
    updatedAt: prev?.updatedAt ?? 0,
  })
  const run = fetcher().then(
    (data) => {
      if (gen !== generation) return
      put(key, { data, hasData: true, error: null, fetching: false, updatedAt: Date.now() })
      onSuccess?.(data)
    },
    (error) => {
      if (gen !== generation) return
      const cur = entries.get(key)
      put(key, {
        data: cur?.data,
        hasData: cur?.hasData ?? false,
        error,
        fetching: false,
        updatedAt: cur?.updatedAt ?? 0,
      })
    }
  )
  const tracked: Promise<void> = run.finally(() => {
    if (inflight.get(key) === tracked) inflight.delete(key)
  })
  inflight.set(key, tracked)
  return tracked
}

/** Cambia lo guardado a mano (cambios optimistas). */
export function setQueryData<T>(key: string, updater: (prev: T | undefined) => T) {
  const cur = entries.get(key)
  put(key, {
    data: updater(cur?.hasData ? (cur.data as T) : undefined),
    hasData: true,
    error: null,
    fetching: cur?.fetching ?? false,
    updatedAt: cur?.updatedAt ?? Date.now(),
  })
}

/** Al cerrar sesión: nada de lo cacheado debe verse en la cuenta siguiente. */
export function clearQueries() {
  generation++
  inflight.clear()
  const keys = [...entries.keys()]
  entries.clear()
  for (const key of keys) listeners.get(key)?.forEach((cb) => cb())
}
