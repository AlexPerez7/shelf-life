import { trendingMedia } from '../lib/media'
import { getEntry } from '../lib/queryCache'
import type { MediaSearchResult, ScreenType } from '../types/item'
import { useCachedQuery } from './useCachedQuery'

// En memoria, una vez por tipo y por sesión; en `localStorage`, 24 h: las
// tendencias cambian por semana, así el inicio las pinta al instante al abrir.
const TTL_MS = 24 * 60 * 60 * 1000

/**
 * Tendencias de un tipo de Pantalla. `null` mientras carga; si falla (por
 * ejemplo, con la Edge Function sin el modo `trending` desplegado), lista
 * vacía y la pantalla sigue como antes. Una copia vencida se muestra mientras
 * se revalida.
 */
export function useTrending(type: ScreenType) {
  const key = `trending:${type}`
  const { data } = useCachedQuery<MediaSearchResult[]>(
    key,
    async () => {
      try {
        return await trendingMedia(type)
      } catch (err) {
        // Sin red o sin el modo desplegado: se sigue con la copia vieja, si hay; si no, vacío.
        if (getEntry(key)?.hasData) throw err
        return []
      }
    },
    // Una lista vacía por un error no se guarda: al reabrir se vuelve a intentar.
    { ttl: TTL_MS, persist: { storageKey: `shelflife_trending_v2:${type}`, skip: (list) => list.length === 0 } }
  )
  return data ?? null
}
