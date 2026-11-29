import { useEffect, useMemo, useState } from 'react'
import { trendingMedia } from '../lib/media'
import { readCacheWithTtl, writeCache } from '../lib/localCache'
import type { MediaSearchResult, ScreenType } from '../types/item'

// En memoria, una vez por tipo y por sesión; en `localStorage`, 24 h: las
// tendencias cambian por semana, así el inicio las pinta al instante al abrir.
const cache = new Map<ScreenType, MediaSearchResult[]>()
const TTL_MS = 24 * 60 * 60 * 1000
const storageKey = (type: ScreenType) => `shelflife_trending_v1:${type}`

/**
 * Tendencias de un tipo de Pantalla. `null` mientras carga; si falla (por
 * ejemplo, con la Edge Function sin el modo `trending` desplegado), lista
 * vacía y la pantalla sigue como antes. Una copia vencida se muestra mientras
 * se revalida.
 */
export function useTrending(type: ScreenType) {
  const stored = useMemo(() => readCacheWithTtl<MediaSearchResult[]>(storageKey(type), TTL_MS), [type])
  const [state, setState] = useState<{ type: ScreenType; results: MediaSearchResult[] } | null>(null)

  useEffect(() => {
    if (cache.has(type)) return
    if (stored?.fresh) {
      cache.set(type, stored.data)
      return
    }
    let cancelled = false
    trendingMedia(type)
      .then((results) => {
        cache.set(type, results)
        writeCache(storageKey(type), results)
        if (!cancelled) setState({ type, results })
      })
      .catch(() => {
        // Sin red o sin el modo desplegado: se sigue con la copia vieja, si hay; si no, vacío.
        if (stored) return
        cache.set(type, [])
        if (!cancelled) setState({ type, results: [] })
      })
    return () => {
      cancelled = true
    }
  }, [type, stored])

  const cached = cache.get(type)
  if (cached) return cached
  if (state?.type === type) return state.results
  return stored?.data ?? null
}
