// Datos de prueba para los tests de src/lib.

import type { Item } from '../types/item'

let seq = 0

/** Un ítem con valores por defecto razonables; se pisan los que importan al test. */
export function makeItem(overrides: Partial<Item> = {}): Item {
  seq++
  return {
    id: `item-${seq}`,
    user_id: 'user-1',
    media_type: 'book',
    title: `Título ${seq}`,
    status: 'planned',
    rating: null,
    cover_url: null,
    genres: [],
    summary: null,
    release_date: null,
    notes: null,
    review: null,
    date_started: null,
    date_finished: null,
    time_spent_minutes: 0,
    progress: 0,
    progress_total: null,
    source: null,
    external_id: null,
    metadata: {},
    is_favorite: false,
    format: null,
    replays: 0,
    franchise: null,
    created_at: '2026-01-01T12:00:00Z',
    updated_at: '2026-01-01T12:00:00Z',
    ...overrides,
  }
}

/** Un juego: un `Item` de tipo `game`. */
export function makeGame(overrides: Partial<Item> = {}): Item {
  return makeItem({ media_type: 'game', title: `Juego ${seq + 1}`, ...overrides })
}
