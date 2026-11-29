// Los juegos son `Item` con `media_type: 'game'`. Lo propio de ellos (id de
// IGDB, plataformas, app de Steam, porcentajes de duración) vive en las
// columnas genéricas (`source`/`external_id`) y en `metadata`; acá están los
// accesores y la forma de escribirlos sin pisar el resto del jsonb.

import type { Item, ItemMetadata, ItemWrite } from '../types/item'

export const igdbIdOf = (item: Pick<Item, 'source' | 'external_id'>): number | null =>
  item.source === 'igdb' && item.external_id ? Number(item.external_id) : null

export const platformsOf = (item: Pick<Item, 'metadata'>): string[] => item.metadata?.platforms ?? []

export const steamAppIdOf = (item: Pick<Item, 'metadata'>): number | null => item.metadata?.steam_appid ?? null

export type GamePercentKey = 'story_percent' | 'general_percent' | 'completionist_percent'

export const percentOf = (item: Pick<Item, 'metadata'>, key: GamePercentKey): number => item.metadata?.[key] ?? 0

/** Escribe el id de IGDB (o lo quita) en las columnas genéricas. */
export function igdbWrite(igdbId: number | null): Pick<ItemWrite, 'source' | 'external_id'> {
  return igdbId != null ? { source: 'igdb', external_id: String(igdbId) } : { source: null, external_id: null }
}

/** Cambios de `metadata` mezclados con la actual, para no perder el resto del jsonb. */
export function metadataWrite(item: Pick<Item, 'metadata'> | undefined, patch: Partial<ItemMetadata>): ItemWrite {
  return { metadata: { ...(item?.metadata ?? {}), ...patch } }
}

/** Segundos unix (como los manda IGDB) -> 'YYYY-MM-DD'. */
export function unixToDate(seconds: number | null | undefined): string | null {
  return seconds != null ? new Date(seconds * 1000).toISOString().slice(0, 10) : null
}

/** Año ('2020') -> fecha de estreno ('2020-01-01'); `undefined` si no es un año. */
export function yearToDate(year: string): string | undefined {
  const y = year.trim()
  return /^\d{4}$/.test(y) ? `${y}-01-01` : undefined
}

/** Fecha de estreno -> año como texto ('' si no hay). */
export function dateToYear(date: string | null | undefined): string {
  return date ? date.slice(0, 4) : ''
}
