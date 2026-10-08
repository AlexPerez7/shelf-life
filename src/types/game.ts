// Tipos de las integraciones de juegos (IGDB). El modelo de la biblioteca
// está en types/item.ts.

export interface IgdbSearchResult {
  id: number
  name: string
  cover_url: string | null
  genres: string[]
  platforms: string[]
  first_release_date: number | null
  summary: string | null
}

/** Duración estimada en horas (endpoint game_time_to_beats de IGDB). */
export interface TimeToBeat {
  hastilyHours: number | null
  normallyHours: number | null
  completelyHours: number | null
  count: number
}
