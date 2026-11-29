import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'
import { supabase } from '../lib/supabaseClient'
import { clearQueries, getEntry, isStale, revalidate, setQueryData, subscribe } from '../lib/queryCache'

supabase.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT') clearQueries()
})

const noSubscribe = () => () => {}

/**
 * Datos pedidos a pedido, con cache de módulo: al volver a una pantalla se
 * ven al instante lo ya cargado y se revalidan al montar (o pasado `ttl` ms).
 * `key` null = sin pedido. Si falla, queda lo anterior. `loading` es solo
 * "todavía no hay nada que mostrar".
 */
export function useCachedQuery<T>(key: string | null, fetcher: () => Promise<T>, options: { ttl?: number } = {}) {
  const ttl = options.ttl ?? 0
  const subscribeKey = useCallback((cb: () => void) => (key ? subscribe(key, cb) : noSubscribe()), [key])
  const entry = useSyncExternalStore(subscribeKey, () => (key ? getEntry<T>(key) : undefined))

  const fetcherRef = useRef(fetcher)
  useEffect(() => {
    fetcherRef.current = fetcher
  })

  useEffect(() => {
    if (key && isStale(key, ttl)) void revalidate(key, () => fetcherRef.current())
  }, [key, ttl])

  const refetch = useCallback(
    () => (key ? revalidate(key, () => fetcherRef.current()) : Promise.resolve()),
    [key]
  )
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
    refetch,
    setData,
  }
}
