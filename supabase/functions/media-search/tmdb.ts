import { type MediaResult, type Upcoming, NotConfiguredError } from './types.ts'

const TMDB_API_KEY = Deno.env.get('TMDB_API_KEY')
const TMDB_LANGUAGE = 'es-ES'

export async function tmdb(path: string, params: Record<string, string> = {}): Promise<any> {
  if (!TMDB_API_KEY) {
    throw new NotConfiguredError('La búsqueda de películas y series todavía no está configurada.')
  }
  const isBearer = TMDB_API_KEY.startsWith('eyJ')
  const search = new URLSearchParams({ language: TMDB_LANGUAGE, ...params })
  if (!isBearer) search.set('api_key', TMDB_API_KEY)
  const url = `https://api.themoviedb.org/3${path}?${search}`
  const headers = isBearer ? { Authorization: `Bearer ${TMDB_API_KEY}` } : {}
  let res = await fetch(url, { headers })
  // Límite de pedidos (importaciones grandes): se espera y se reintenta.
  for (let retry = 1; res.status === 429 && retry <= 2; retry++) {
    await new Promise((r) => setTimeout(r, 1000 * retry))
    res = await fetch(url, { headers })
  }
  if (!res.ok) throw new Error(`Error de TMDB (${res.status})`)
  return res.json()
}

const tmdbImage = (path?: string | null) => (path ? `https://image.tmdb.org/t/p/w500${path}` : null)

// La búsqueda devuelve ids de género: la lista de nombres se pide una vez por
// instancia de la función.
const genreCache: Partial<Record<'movie' | 'tv', Map<number, string>>> = {}

async function tmdbGenres(kind: 'movie' | 'tv'): Promise<Map<number, string>> {
  if (!genreCache[kind]) {
    const data = await tmdb(`/genre/${kind}/list`)
    genreCache[kind] = new Map(
      (data.genres ?? []).map((g: { id: number; name: string }) => [g.id, g.name])
    )
  }
  return genreCache[kind]!
}

function tmdbToResult(r: any, type: 'movie' | 'series', genreNames: string[]): MediaResult {
  const isMovie = type === 'movie'
  return {
    source: 'tmdb',
    external_id: String(r.id),
    media_type: type,
    title: (isMovie ? r.title : r.name) ?? '',
    original_title: (isMovie ? r.original_title : r.original_name) ?? null,
    cover_url: tmdbImage(r.poster_path),
    release_date: (isMovie ? r.release_date : r.first_air_date) || null,
    genres: genreNames,
    summary: r.overview || null,
    episodes: isMovie ? null : (r.number_of_episodes ?? null),
    runtime_minutes: isMovie ? (r.runtime || null) : (r.episode_run_time?.[0] ?? null),
  }
}

export async function tmdbSearch(type: 'movie' | 'series', query: string): Promise<MediaResult[]> {
  const kind = type === 'movie' ? 'movie' : 'tv'
  const [data, genres] = await Promise.all([
    tmdb(`/search/${kind}`, { query, include_adult: 'false' }),
    tmdbGenres(kind),
  ])
  return (data.results ?? [])
    .slice(0, 12)
    .map((r: any) =>
      tmdbToResult(
        r,
        type,
        (r.genre_ids ?? []).map((id: number) => genres.get(id)).filter(Boolean)
      )
    )
}

/** Tendencias de la semana en TMDB (hasta 20). */
export async function tmdbTrending(type: 'movie' | 'series'): Promise<MediaResult[]> {
  const kind = type === 'movie' ? 'movie' : 'tv'
  const [data, genres] = await Promise.all([tmdb(`/trending/${kind}/week`), tmdbGenres(kind)])
  return (data.results ?? [])
    .slice(0, 20)
    .map((r: any) =>
      tmdbToResult(
        r,
        type,
        (r.genre_ids ?? []).map((id: number) => genres.get(id)).filter(Boolean)
      )
    )
}

/** Próximo episodio con fecha de una serie de TMDB (o nada). */
export async function tmdbUpcoming(id: string): Promise<Upcoming | null> {
  const r = await tmdb(`/tv/${id}`)
  const next = r.next_episode_to_air
  if (!next?.air_date) return null
  return {
    external_id: id,
    air_date: next.air_date,
    season: next.season_number ?? null,
    episode: next.episode_number ?? null,
    name: next.name || null,
  }
}

export async function tmdbDetails(type: 'movie' | 'series', id: string): Promise<MediaResult> {
  const r = await tmdb(`/${type === 'movie' ? 'movie' : 'tv'}/${id}`)
  const result = tmdbToResult(r, type, (r.genres ?? []).map((g: { name: string }) => g.name))
  if (type === 'series') {
    // La temporada 0 son los especiales: no cuentan para el avance.
    const seasons = (r.seasons ?? [])
      .filter((s: any) => s.season_number > 0 && s.episode_count > 0)
      .sort((a: any, b: any) => a.season_number - b.season_number)
      .map((s: any) => s.episode_count as number)
    if (seasons.length > 0) result.seasons = seasons
  }
  return result
}

/** Año de una fecha 'YYYY-MM-DD' de TMDB. */
const yearOf = (date?: string | null) => (date ? Number(date.slice(0, 4)) : null)

/**
 * La película de TMDB para un título y año (de Letterboxd): primero con ese
 * año de estreno; si no aparece, sin año, aceptando un año de diferencia
 * (los estrenos por país varían). `null` si no hay ninguna.
 */
export async function tmdbMatchMovie(title: string, year: number | null): Promise<MediaResult | null> {
  let results: any[] = []
  if (year) {
    const params = { query: title, include_adult: 'false', primary_release_year: String(year) }
    results = (await tmdb('/search/movie', params)).results ?? []
  }
  if (results.length === 0) {
    const all = (await tmdb('/search/movie', { query: title, include_adult: 'false' })).results ?? []
    results = year
      ? all.filter((r: any) => {
          const y = yearOf(r.release_date)
          return y != null && Math.abs(y - year) <= 1
        })
      : all
  }
  if (results.length === 0) return null
  return tmdbDetails('movie', String(results[0].id))
}
