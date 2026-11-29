import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'
import { supabase } from '../lib/supabaseClient'
import { readCache, writeCache } from '../lib/localCache'
import { clearQueries, getEntry, hydrate, isStale, revalidate, setQueryData, subscribe } from '../lib/queryCache'

supabase.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT') clearQueries()
})

const noSubscribe = () => () => {}

interface Persist<T> {
  /** Dónde guardar la última respuesta en `localStorage`, para pintarla al abrir la app. */
  storageKey: string
  /** Respuestas que no conviene guardar (parciales, vacías por un error). */
  skip?: (data: T) => boolean
}

/**
 * Datos pedidos a pedido, con cache de módulo: al volver a una pantalla se
 * ven al instante lo ya cargado y se revalidan al montar (o pasado `ttl` ms).
 * `key` null = sin pedido. Si falla, queda lo anterior. `loading` es solo
 * "todavía no hay nada que mostrar". Con `persist`, la última respuesta
 * también va a `localStorage` (vale para esa `key`; una copia vencida se
 * muestra igual mientras se revalida).
 */
export function useCachedQuery<T>(
  key: string | null,
  fetcher: () => Promise<T>,
  options: { ttl?: number; persist?: Persist<T> } = {}
) {
  const ttl = options.ttl ?? 0

  // La copia guardada se carga al renderizar (idempotente), antes de leer la entrada.
  const storageKey = options.persist?.storageKey
  if (key && storageKey && !getEntry(key)) {
    const stored = readCache<{ key: string; data: T }>(storageKey)
    if (stored && stored.data?.key === key) hydrate(key, stored.data.data, stored.savedAt)
  }

  const subscribeKey = useCallback((cb: () => void) => (key ? subscribe(key, cb) : noSubscribe()), [key])
  const entry = useSyncExternalStore(subscribeKey, () => (key ? getEntry<T>(key) : undefined))

  const fetcherRef = useRef(fetcher)
  const persistRef = useRef(options.persist)
  useEffect(() => {
    fetcherRef.current = fetcher
    persistRef.current = options.persist
  })

  const load = useCallback(() => {
    if (!key) return Promise.resolve()
    return revalidate(
      key,
      () => fetcherRef.current(),
      (data) => {
        const p = persistRef.current
        if (p && !p.skip?.(data)) writeCache(p.storageKey, { key, data })
      }
    )
  }, [key])

  useEffect(() => {
    if (key && isStale(key, ttl)) void load()
  }, [key, ttl, load])

  /** Cambio optimista de lo guardado. */
  const setData = useCallback(
    (updater: (prev: T | undefined) => T) => {
      if (key) setQueryData<T>(key, updater)
    },
    [key]
  )

  return {
    data: entry?.hasData ? (entry.data as T) : undefined,
    loading: key != null && (!entry || (entry.fetching && !entry.hasData)),
    error: entry?.error ?? null,
    refetch: load,
    setData,
  }
}
