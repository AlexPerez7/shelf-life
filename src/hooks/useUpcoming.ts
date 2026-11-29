import { useEffect, useMemo, useState } from 'react'
import { parseDate } from '../lib/dates'
import { upcomingEpisodes, type UpcomingEpisode } from '../lib/media'
import { readCacheWithTtl, writeCache } from '../lib/localCache'
import type { Item } from '../types/item'

export interface UpcomingEntry {
  item: Item
  episode: UpcomingEpisode
  /** Fecha local de estreno. */
  date: Date
}

/** Estados en los que interesa saber cuándo sale lo próximo. */
const FOLLOWED = new Set(['in_progress', 'paused', 'planned', 'wishlist'])

// En memoria, una vez por conjunto de ids y por sesión de la app; en
// `localStorage`, 6 h: el inicio pinta los estrenos al abrir sin esperar la
// ronda de TMDB/AniList (hasta 40 llamadas). Se borra al cerrar sesión.
type TypedEpisode = UpcomingEpisode & { type: 'series' | 'anime' }
const cache = new Map<string, TypedEpisode[]>()
const UPCOMING_STORAGE_KEY = 'shelflife_upcoming_v1'
const TTL_MS = 6 * 60 * 60 * 1000
interface Stored {
  key: string
  episodes: TypedEpisode[]
}

/**
 * Próximos episodios de las series (TMDB) y anime (AniList) que sigues,
 * de hoy en adelante y ordenados por fecha. `null` mientras carga; si la
 * Edge Function no tiene el modo `upcoming` desplegado, lista vacía.
 */
export function useUpcoming(items: Item[]) {
  const followed = useMemo(
    () =>
      items.filter(
        (i) =>
          FOLLOWED.has(i.status) &&
          i.external_id &&
          ((i.media_type === 'series' && i.source === 'tmdb') || (i.media_type === 'anime' && i.source === 'anilist'))
      ),
    [items]
  )
  const seriesIds = followed.filter((i) => i.media_type === 'series').map((i) => i.external_id!).sort()
  const animeIds = followed.filter((i) => i.media_type === 'anime').map((i) => i.external_id!).sort()
  const key = `${seriesIds.join(',')}|${animeIds.join(',')}`

  const [state, setState] = useState<{ key: string; episodes: TypedEpisode[] } | null>(null)
  // Lo guardado solo vale para el mismo conjunto de ids; vencido, se muestra igual y se revalida.
  const stored = useMemo(() => {
    const entry = readCacheWithTtl<Stored>(UPCOMING_STORAGE_KEY, TTL_MS)
    return entry && entry.data.key === key ? { episodes: entry.data.episodes, fresh: entry.fresh } : null
  }, [key])

  useEffect(() => {
    if (cache.has(key)) return
    if (stored?.fresh) {
      cache.set(key, stored.episodes)
      return
    }
    let cancelled = false
    const [series, anime] = key.split('|').map((part) => (part ? part.split(',') : []))
    let failed = false
    const safe = (type: 'series' | 'anime', ids: string[]) =>
      upcomingEpisodes(type, ids).catch(() => {
        failed = true
        return [] as UpcomingEpisode[]
      })
    Promise.all([safe('series', series), safe('anime', anime)]).then(([s, a]) => {
      // Si algo falló no se pisa la copia guardada (ni se la deja como "fresca").
      if (failed && stored) return
      const episodes: TypedEpisode[] = [
        ...s.map((ep) => ({ ...ep, type: 'series' as const })),
        ...a.map((ep) => ({ ...ep, type: 'anime' as const })),
      ]
      cache.set(key, episodes)
      if (!failed) writeCache<Stored>(UPCOMING_STORAGE_KEY, { key, episodes })
      if (!cancelled) setState({ key, episodes })
    })
    return () => {
      cancelled = true
    }
  }, [key, stored])

  const episodes = cache.get(key) ?? (state?.key === key ? state.episodes : (stored?.episodes ?? null))

  return useMemo(() => {
    if (episodes == null) return null
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const byExternal = new Map(followed.map((i) => [`${i.media_type}:${i.external_id}`, i]))
    const entries: UpcomingEntry[] = []
    for (const ep of episodes) {
      // Los ids de TMDB y AniList pueden coincidir: la clave lleva el tipo.
      const item = byExternal.get(`${ep.type}:${ep.external_id}`)
      const date = parseDate(ep.air_date)
      if (item && date >= today) entries.push({ item, episode: ep, date })
    }
    return entries.sort((a, b) => a.date.getTime() - b.date.getTime())
  }, [episodes, followed])
}

/** "Hoy", "Mañana", "el viernes", "el 12 de octubre". */
export function airLabel(date: Date) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const day = new Date(date)
  day.setHours(0, 0, 0, 0)
  const days = Math.round((day.getTime() - today.getTime()) / 86400000)
  if (days === 0) return 'Hoy'
  if (days === 1) return 'Mañana'
  if (days < 7) return `El ${day.toLocaleDateString('es', { weekday: 'long' })}`
  return `El ${day.toLocaleDateString('es', { day: 'numeric', month: 'long' })}`
}

/** Día corto para una etiqueta: "Hoy", "Mañana" o "Mar", "Jue"... (o "12 nov" pasada la semana). */
export function airShort(date: Date) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const day = new Date(date)
  day.setHours(0, 0, 0, 0)
  const days = Math.round((day.getTime() - today.getTime()) / 86400000)
  if (days === 0) return 'Hoy'
  if (days === 1) return 'Mañana'
  const text =
    days < 7
      ? day.toLocaleDateString('es', { weekday: 'short' })
      : day.toLocaleDateString('es', { day: 'numeric', month: 'short' })
  return text.replace('.', '').replace(/^./, (c) => c.toUpperCase())
}

/** "T2 · E5" (series) o "Ep. 12" (anime). */
export function episodeCode(ep: UpcomingEpisode) {
  if (ep.season != null && ep.episode != null) return `T${ep.season} · E${ep.episode}`
  return ep.episode != null ? `Ep. ${ep.episode}` : 'Nuevo episodio'
}
