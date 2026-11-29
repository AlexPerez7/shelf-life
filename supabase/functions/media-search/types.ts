export type MediaType = 'movie' | 'series' | 'anime' | 'book'

/** Forma común de un resultado, sea de TMDB o de AniList. */
export interface MediaResult {
  source: 'tmdb' | 'anilist' | 'google_books' | 'openlibrary'
  external_id: string
  media_type: MediaType
  title: string
  original_title: string | null
  cover_url: string | null
  /** 'YYYY-MM-DD' (o 'YYYY-01-01' si solo se conoce el año). */
  release_date: string | null
  genres: string[]
  summary: string | null
  /** Episodios totales (series y anime), si se conocen. */
  episodes: number | null
  /** Duración de la película, o de cada episodio, en minutos. */
  runtime_minutes: number | null
  /** Series de TMDB (solo en el detalle): episodios de cada temporada, sin especiales. */
  seasons?: number[]
  /** Libros. */
  pages?: number | null
  authors?: string[]
  isbn?: string | null
  publisher?: string | null
}

/** Próximo episodio de una serie o anime que se sigue. */
export interface Upcoming {
  external_id: string
  /** 'YYYY-MM-DD' (TMDB) o fecha y hora ISO (AniList). */
  air_date: string
  season: number | null
  episode: number | null
  name: string | null
}

/** Falta un secret: el frontend muestra el mensaje tal cual (503). */
export class NotConfiguredError extends Error {}
