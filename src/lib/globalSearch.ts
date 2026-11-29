// Búsqueda global: un solo buscador sobre juegos, películas, series, anime y
// libros (lo que ya está en la biblioteca, sin red).

import { platformsOf } from './gameFields'
import { gameEntry, mediaEntry, type ListEntry } from './listEntries'
import { normalizeSearch } from './text'
import type { Item } from '../types/item'

export interface SearchEntry extends ListEntry {
  /** Título normalizado: para ordenar los resultados. */
  titleText: string
  /** Todo lo buscable, normalizado y unido por saltos de línea. */
  text: string
}

const join = (parts: (string | null | undefined)[]) => normalizeSearch(parts.filter(Boolean).join('\n'))

/** El índice se arma una vez por cambio de la biblioteca, no por tecla. */
export function buildSearchIndex(games: Item[], items: Item[]): SearchEntry[] {
  return [
    ...games.map((g) => ({
      ...gameEntry(g),
      titleText: normalizeSearch(g.title),
      text: join([g.title, g.franchise, ...platformsOf(g)]),
    })),
    ...items.map((i) => ({
      ...mediaEntry(i),
      titleText: normalizeSearch(i.title),
      text: join([i.title, i.metadata.original_title, i.franchise, ...(i.metadata.authors ?? [])]),
    })),
  ]
}

/** 0 = el título empieza con la consulta, 1 = una palabra del título, 2 = el título, 3 = otro campo. */
function rank(entry: SearchEntry, q: string) {
  if (entry.titleText.startsWith(q)) return 0
  if (entry.titleText.includes(' ' + q)) return 1
  if (entry.titleText.includes(q)) return 2
  return 3
}

/**
 * Los que coinciden con la consulta (todas sus palabras, en cualquier orden),
 * mejor primero y, a igual calidad, por título. Consulta vacía: nada.
 */
export function searchEntries(index: SearchEntry[], rawQuery: string, limit = 60): SearchEntry[] {
  const q = normalizeSearch(rawQuery)
  if (!q) return []
  const words = q.split(' ')
  return index
    .filter((e) => words.every((w) => e.text.includes(w)))
    .map((e) => ({ e, r: rank(e, q) }))
    .sort((a, b) => a.r - b.r || a.e.titleText.localeCompare(b.e.titleText, 'es'))
    .slice(0, limit)
    .map((x) => x.e)
}
