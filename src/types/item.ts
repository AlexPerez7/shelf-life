export type MediaType = 'game' | 'movie' | 'series' | 'anime' | 'book'

/** Estado genérico; cada tipo lo muestra con su propio texto (ver lib/media). */
export type ItemStatus =
  | 'planned'
  | 'in_progress'
  | 'completed'
  | 'dropped'
  | 'paused'

export type ItemSource =
  | 'igdb'
  | 'tmdb'
  | 'anilist'
  | 'google_books'
  | 'openlibrary'

/**
 * Datos propios de cada tipo (columna jsonb `metadata`). Todos opcionales:
 * cada tipo usa solo los suyos.
 */
export interface ItemMetadata {
  // Juegos
  platforms?: string[]
  steam_appid?: number
}

export interface Item {
  id: string
  user_id: string
  media_type: MediaType
  title: string
  status: ItemStatus
  rating: number | null
  cover_url: string | null
  genres: string[]
  summary: string | null
  /** 'YYYY-MM-DD' */
  release_date: string | null
  notes: string | null
  review: string | null
  date_started: string | null
  date_finished: string | null
  /** Tiempo invertido: horas jugadas, minutos vistos... */
  time_spent_minutes: number
  /** Avance contable: episodios vistos, páginas leídas... */
  progress: number
  progress_total: number | null
  source: ItemSource | null
  external_id: string | null
  metadata: ItemMetadata
  created_at: string
  updated_at: string
}

export type NewItem = Pick<Item, 'media_type' | 'title'> &
  Partial<
    Omit<Item, 'id' | 'user_id' | 'created_at' | 'updated_at' | 'media_type' | 'title'>
  >

export interface ActivityEntry {
  id: string
  item_id: string
  user_id: string
  occurred_at: string
  duration_minutes: number | null
  progress_delta: number | null
  notes: string | null
  created_at: string
}

export interface ItemList {
  id: string
  user_id: string
  name: string
  created_at: string
}
