import type { Item, ItemWrite } from './item'

/** Alta de un juego: un `Item` (los juegos lo son) sin lo que pone la base; solo el título es obligatorio. */
export type NewGame = ItemWrite & Pick<Item, 'title'>

export interface PlaySession {
  id: string
  game_id: string
  duration_minutes: number
  played_at: string
  notes: string | null
}

export interface GameList {
  id: string
  user_id: string
  name: string
  /** Visible por link público (migración 0010). */
  is_public?: boolean
  created_at: string
  /** Última modificación (para ordenar por actividad reciente). */
  updated_at: string
}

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
