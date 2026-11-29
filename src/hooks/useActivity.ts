import { ensureSession, supabase } from '../lib/supabaseClient'
import type { ActivityRow } from '../lib/stats'
import { isMissingTrashColumn } from '../lib/trash'
import type { MediaType } from '../types/item'
import { useCachedQuery } from './useCachedQuery'

/**
 * Actividad de los últimos `months` meses de ciertos tipos (sesiones de
 * juego, episodios y películas vistas, páginas leídas), para las
 * estadísticas, el historial y el inicio; con `months` = null, toda. `null`
 * solo la primera vez, mientras carga; si falla, queda vacía. Al volver a una
 * pantalla se pinta al instante lo último y se revalida en segundo plano.
 */
export function useActivity(types: MediaType[], months: number | null = 12) {
  const typesKey = types.join(',')
  const { data, error } = useCachedQuery<ActivityRow[]>(`activity:${typesKey}|${months ?? 'all'}`, async () => {
    await ensureSession()
    const since = new Date()
    if (months != null) since.setMonth(since.getMonth() - months, 1)
    const run = (excludeTrash: boolean) => {
      let query = supabase
        .from('activity_log')
        .select('id, item_id, occurred_at, duration_minutes, progress_delta, items!inner(media_type)')
        .in('items.media_type', typesKey.split(','))
      // La actividad de lo que está en la papelera no cuenta (migración 0015).
      if (excludeTrash) query = query.is('items.deleted_at', null)
      if (months != null) query = query.gte('occurred_at', since.toISOString())
      return query.order('occurred_at', { ascending: true })
    }
    let { data, error } = await run(true)
    // Sin la migración 0015 no existe la columna: se pide todo, como antes.
    if (error && isMissingTrashColumn(error)) ({ data, error } = await run(false))
    // Un error no borra lo que ya había en cache.
    if (error) throw error
    return (data as ActivityRow[] | null) ?? []
  })
  // Si falla y no había nada, vacía (no queda cargando para siempre).
  return data ?? (error ? NO_ROWS : null)
}

const NO_ROWS: ActivityRow[] = []
