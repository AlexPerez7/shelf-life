import { supabase } from './supabaseClient'
import type { IgdbSearchResult, TimeToBeat } from '../types/game'
import type { Item, NewItem } from '../types/item'

export async function searchGames(query: string): Promise<IgdbSearchResult[]> {
  const { data, error } = await supabase.functions.invoke<IgdbSearchResult[]>(
    'igdb-search',
    { body: { query } }
  )

  if (error) throw error
  return data ?? []
}

export async function getPopularGames(): Promise<IgdbSearchResult[]> {
  const { data, error } = await supabase.functions.invoke<IgdbSearchResult[]>(
    'igdb-search',
    { body: { mode: 'popular' } }
  )

  if (error) throw error
  return data ?? []
}

/**
 * Duración estimada de un juego (endpoint oficial game_time_to_beats de IGDB).
 * Pasa `igdbId` cuando lo tengas; si no, `title` y la función lo resuelve
 * buscando por texto. Devuelve null si IGDB no tiene tiempos cargados.
 */
export async function getTimeToBeat(params: {
  igdbId?: number | null
  title?: string
}): Promise<TimeToBeat | null> {
  const { data, error } = await supabase.functions.invoke<TimeToBeat | null>(
    'igdb-search',
    {
      body: {
        mode: 'timeToBeat',
        igdbId: params.igdbId ?? undefined,
        title: params.title,
      },
    }
  )

  if (error) throw error
  return data ?? null
}

/** Fecha unix (segundos) de IGDB -> 'YYYY-MM-DD' en UTC. */
function unixToDate(seconds: number | null): string | null {
  return seconds != null ? new Date(seconds * 1000).toISOString().slice(0, 10) : null
}

export function igdbResultToNewItem(result: IgdbSearchResult): NewItem {
  return {
    media_type: 'game',
    title: result.name,
    cover_url: result.cover_url,
    genres: result.genres,
    summary: result.summary,
    release_date: unixToDate(result.first_release_date),
    source: 'igdb',
    external_id: String(result.id),
    metadata: { platforms: result.platforms },
    status: 'planned',
  }
}

/** Id de IGDB de un juego de la biblioteca, si vino de IGDB. */
export function igdbIdOf(item: Pick<Item, 'source' | 'external_id'>): number | null {
  return item.source === 'igdb' && item.external_id ? Number(item.external_id) : null
}

/** Ids de IGDB ya presentes en la biblioteca (para marcar "ya lo tenés"). */
export function ownedIgdbIds(items: Item[]): Set<number> {
  return new Set(items.map(igdbIdOf).filter((id): id is number => id != null))
}
