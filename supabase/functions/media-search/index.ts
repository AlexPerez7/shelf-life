// Edge Function: búsqueda de películas, series, anime y libros.
//   - Películas y series: TMDB. Secret requerido (nunca en el frontend):
//       supabase secrets set TMDB_API_KEY=xxx
//     Acepta la "API Key" (v3) o el "API Read Access Token" (v4, empieza con eyJ).
//   - Anime: AniList (GraphQL público, sin key).
//   - Libros: Open Library (sin key). Si se configura
//       supabase secrets set GOOGLE_BOOKS_API_KEY=xxx
//     se usa primero Google Books (mejores portadas y sinopsis) y Open Library
//     queda de respaldo. Sin key, Google Books ya no responde (cuota 0).
//
// Body: { type: 'movie' | 'series' | 'anime' | 'book', query?: string, id?: string, source?: string, mode?: 'trending' | 'upcoming' | 'covers' | 'match' | 'mal' | 'sequels' | 'findCovers' | 'byAuthor' | 'editions', ids?: string[], title?: string, author?: string, titles?: { title: string, year?: number }[], books?: { title: string, author?: string, isbn?: string }[] }
//   - con `query` -> búsqueda por texto (hasta 12 resultados)
//   - con `mode: 'trending'` -> lo que es tendencia esta semana (TMDB) o esta
//                    temporada (AniList), para "Descubrir" en Pantalla. No
//                    aplica a libros.
//   - con `mode: 'upcoming'` + `ids` (hasta 40, de series o anime) -> el
//                    próximo episodio de cada uno, si tiene fecha.
//   - con `mode: 'covers'` -> portadas alternativas para elegir: libros por
//                    `title`/`author` (y `id` si es de Open Library) en Open
//                    Library (todas sus ediciones), Apple Books y Google
//                    Books; películas y series por `id` en TMDB.
//   - con `mode: 'match'` + `titles` (hasta 20 películas, con su año) -> la
//                    película de TMDB que corresponde a cada título, con el
//                    detalle, o `null`; en el mismo orden. Para importar de
//                    Letterboxd.
//   - con `mode: 'mal'` + `ids` (hasta 50 ids de MyAnimeList) -> el anime de
//                    AniList de cada uno, con `mal_id`. Para importar de MAL.
//   - con `mode: 'findCovers'` + `books` (hasta 20: { title, author, isbn })
//                    -> la portada de cada libro, o `null`; en el mismo
//                    orden. Para completar las que faltan después de importar.
//   - con `mode: 'sequels'` + `id` (anime de AniList) -> sus secuelas
//                    (relación SEQUEL), con `format` (TV, MOVIE, OVA...):
//                    AniList separa cada temporada en otra entrada.
//   - con `mode: 'byAuthor'` + `author` (libros) -> las obras más conocidas de
//                    ese autor en Open Library (hasta 20, sin repetir
//                    títulos), para "Más de este autor".
//   - con `mode: 'editions'` (libros) + `id` (obra de Open Library) o
//                    `title`/`author` -> las ediciones de la obra (hasta 40,
//                    primero las en español) con editorial, año, páginas,
//                    ISBN, idioma y portada, para elegir la exacta.
//   - con `id`    -> detalle de un resultado (duración, episodios, sinopsis),
//                    que se pide al agregar: algunas búsquedas no lo traen.
//                    Para libros, `source` dice de qué API es el id.
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { handlePreflight, jsonResponse, errorResponse } from '../_shared/http.ts'
import { requireUser } from '../_shared/supabase.ts'
import { type MediaType, NotConfiguredError } from './types.ts'
import { tmdbDetails, tmdbMatchMovie, tmdbSearch, tmdbTrending, tmdbUpcoming } from './tmdb.ts'
import { anilistByMal, anilistDetails, anilistSearch, anilistSequels, anilistTrending, anilistUpcoming } from './anilist.ts'
import { bookDetails, bookSearch, olByAuthor, olEditions } from './books.ts'
import { MAX_FIND_COVERS, appleCovers, collectCovers, findBookCover, googleCovers, olCovers, tmdbCovers } from './covers.ts'

const MAX_TEXT = 200
const MAX_UPCOMING = 40
const MAX_MATCH = 20
const MAX_MAL = 50

// ---------------------------------------------------------------------------

/** Ids aceptados: numéricos (TMDB, AniList) o alfanuméricos (libros). */
const ID_PATTERN: Record<MediaType, RegExp> = {
  movie: /^\d{1,12}$/,
  series: /^\d{1,12}$/,
  anime: /^\d{1,12}$/,
  book: /^[A-Za-z0-9_-]{1,40}$/,
}

serve(async (req) => {
  const preflight = handlePreflight(req)
  if (preflight) return preflight

  try {
    const auth = await requireUser(req)
    if (auth instanceof Response) return auth

    const body = await req.json().catch(() => ({}))
    const { type, query, id, source, mode } = body
    if (typeof type !== 'string' || !(type in ID_PATTERN)) {
      return jsonResponse({ error: 'Tipo inválido' }, 400)
    }
    const mediaType = type as MediaType

    if (mode === 'covers') {
      const title = typeof body.title === 'string' ? body.title.slice(0, MAX_TEXT) : ''
      const author = typeof body.author === 'string' ? body.author.slice(0, MAX_TEXT) : ''
      const safeId = id != null && ID_PATTERN[mediaType].test(String(id)) ? String(id) : null
      if (mediaType === 'book') {
        const workId = source === 'openlibrary' && safeId && /^OL\d+W$/.test(safeId) ? safeId : null
        return jsonResponse(
          await collectCovers([
            olCovers(workId, title, author),
            appleCovers(title, author),
            googleCovers(title, author),
          ])
        )
      }
      if ((mediaType === 'movie' || mediaType === 'series') && safeId) {
        return jsonResponse(await collectCovers([tmdbCovers(mediaType, safeId)]))
      }
      return jsonResponse([])
    }

    if (mode === 'match') {
      if (mediaType !== 'movie') return jsonResponse({ error: 'Solo películas' }, 400)
      const titles = (Array.isArray(body.titles) ? body.titles : []).slice(0, MAX_MATCH)
      // Una película que falla no corta las demás: queda sin coincidencia.
      const results = await Promise.allSettled(
        titles.map((t: any) => {
          const title = typeof t?.title === 'string' ? t.title.trim().slice(0, MAX_TEXT) : ''
          const year = Number.isInteger(t?.year) && t.year > 1800 && t.year < 3000 ? t.year : null
          return title ? tmdbMatchMovie(title, year) : Promise.resolve(null)
        })
      )
      return jsonResponse(results.map((r) => (r.status === 'fulfilled' ? r.value : null)))
    }

    if (mode === 'mal') {
      if (mediaType !== 'anime') return jsonResponse({ error: 'Solo anime' }, 400)
      const ids = (Array.isArray(body.ids) ? body.ids : [])
        .map(String)
        .filter((x: string) => ID_PATTERN.anime.test(x))
        .slice(0, MAX_MAL)
      return jsonResponse(ids.length ? await anilistByMal(ids) : [])
    }

    if (mode === 'findCovers') {
      if (mediaType !== 'book') return jsonResponse({ error: 'Solo libros' }, 400)
      const books = (Array.isArray(body.books) ? body.books : []).slice(0, MAX_FIND_COVERS)
      const results = await Promise.allSettled(
        books.map((b: any) => {
          const title = typeof b?.title === 'string' ? b.title.trim().slice(0, MAX_TEXT) : ''
          const author = typeof b?.author === 'string' ? b.author.trim().slice(0, MAX_TEXT) : ''
          const isbn = typeof b?.isbn === 'string' && /^[0-9X]{10,13}$/i.test(b.isbn) ? b.isbn : null
          return findBookCover(title, author, isbn)
        })
      )
      return jsonResponse(results.map((r) => (r.status === 'fulfilled' ? r.value : null)))
    }

    if (mode === 'byAuthor') {
      if (mediaType !== 'book') return jsonResponse({ error: 'Solo libros' }, 400)
      const author = typeof body.author === 'string' ? body.author.trim().slice(0, MAX_TEXT) : ''
      return jsonResponse(author ? await olByAuthor(author) : [])
    }

    if (mode === 'editions') {
      if (mediaType !== 'book') return jsonResponse({ error: 'Solo libros' }, 400)
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, MAX_TEXT) : ''
      const author = typeof body.author === 'string' ? body.author.trim().slice(0, MAX_TEXT) : ''
      const safeId = id != null && ID_PATTERN.book.test(String(id)) ? String(id) : null
      const workId = source === 'openlibrary' && safeId && /^OL\d+W$/.test(safeId) ? safeId : null
      return jsonResponse(await olEditions(workId, title, author))
    }

    if (mode === 'sequels') {
      if (mediaType !== 'anime') return jsonResponse({ error: 'Solo anime' }, 400)
      const safeId = String(id ?? '')
      if (!ID_PATTERN.anime.test(safeId)) return jsonResponse({ error: 'Id inválido' }, 400)
      return jsonResponse(await anilistSequels(safeId))
    }

    if (mode === 'upcoming') {
      if (mediaType !== 'series' && mediaType !== 'anime') {
        return jsonResponse({ error: 'Solo series y anime tienen próximos episodios' }, 400)
      }
      const ids = (Array.isArray(body.ids) ? body.ids : [])
        .map(String)
        .filter((x: string) => ID_PATTERN[mediaType].test(x))
        .slice(0, MAX_UPCOMING)
      if (ids.length === 0) return jsonResponse([])
      if (mediaType === 'anime') return jsonResponse(await anilistUpcoming(ids))
      // Una serie que falla (borrada en TMDB, etc.) no corta las demás.
      const results = await Promise.allSettled(ids.map(tmdbUpcoming))
      return jsonResponse(
        results.flatMap((r) => (r.status === 'fulfilled' && r.value ? [r.value] : []))
      )
    }

    if (mode === 'trending') {
      if (mediaType === 'book') return jsonResponse({ error: 'Sin tendencias para libros' }, 400)
      return jsonResponse(mediaType === 'anime' ? await anilistTrending() : await tmdbTrending(mediaType))
    }

    // Detalle por id: después de los modos, que también pueden traer `id`
    // (ej. portadas de una película).
    if (id != null) {
      const safeId = String(id)
      if (!ID_PATTERN[mediaType].test(safeId)) return jsonResponse({ error: 'Id inválido' }, 400)
      if (mediaType === 'book') return jsonResponse(await bookDetails(source, safeId))
      return jsonResponse(
        mediaType === 'anime' ? await anilistDetails(safeId) : await tmdbDetails(mediaType, safeId)
      )
    }

    if (!query || typeof query !== 'string') {
      return jsonResponse({ error: 'Falta el parámetro query' }, 400)
    }
    const text = query.slice(0, MAX_TEXT)
    if (mediaType === 'book') return jsonResponse(await bookSearch(text))
    return jsonResponse(
      mediaType === 'anime' ? await anilistSearch(text) : await tmdbSearch(mediaType, text)
    )
  } catch (err) {
    // 503 con un mensaje claro: el frontend lo muestra tal cual.
    if (err instanceof NotConfiguredError) return errorResponse(err, 503)
    return errorResponse(err)
  }
})
