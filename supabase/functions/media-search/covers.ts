import { tmdb } from './tmdb.ts'
import { normTitle } from './text.ts'
import { GOOGLE_BOOKS_API_KEY, googleBooks, openLibrary } from './books.ts'

interface CoverOption {
  url: string
  source: 'openlibrary' | 'apple' | 'google_books' | 'tmdb'
  /** Edición o idioma, para distinguirlas ("Salamandra · 2000", "ES"). */
  label: string | null
}

const MAX_COVERS = 60

/** Portadas de las ediciones de una obra en Open Library, primero las en español. */
export async function olCovers(workId: string | null, title: string, author: string): Promise<CoverOption[]> {
  let works = workId ? [workId] : []
  if (works.length === 0 && title) {
    // `q` busca también en los títulos de cada edición (ej. el título en
    // español); solo la primera obra: las siguientes suelen ser otros libros.
    const params = new URLSearchParams({ q: [title, author].filter(Boolean).join(' '), limit: '1', fields: 'key' })
    const data = await openLibrary(`/search.json?${params}`)
    works = (data.docs ?? []).map((d: any) => String(d.key ?? '').replace('/works/', '')).filter(Boolean)
  }
  const out: (CoverOption & { spanish: boolean })[] = []
  for (const work of works.slice(0, 1)) {
    const data = await openLibrary(`/works/${work}/editions.json?limit=100`)
    for (const e of data.entries ?? []) {
      const cover = (e.covers ?? []).find((c: number) => c > 0)
      if (!cover) continue
      out.push({
        url: `https://covers.openlibrary.org/b/id/${cover}-L.jpg`,
        source: 'openlibrary',
        label: [e.publishers?.[0], e.publish_date].filter(Boolean).join(' · ') || null,
        spanish: (e.languages ?? []).some((l: any) => l.key === '/languages/spa'),
      })
    }
  }
  return out.sort((a, b) => Number(b.spanish) - Number(a.spanish)).map(({ spanish: _, ...c }) => c)
}

/** Portadas de Apple Books (ebooks), de las tiendas de España, México y EE. UU. */
export async function appleCovers(title: string, author: string): Promise<CoverOption[]> {
  const term = [title, author].filter(Boolean).join(' ')
  if (!term) return []
  const results = await Promise.allSettled(
    ['es', 'mx', 'us'].map(async (country) => {
      const params = new URLSearchParams({ term, entity: 'ebook', limit: '15', country })
      const res = await fetch(`https://itunes.apple.com/search?${params}`)
      if (!res.ok) return []
      const data = await res.json()
      return (data.results ?? [])
        // Fuera guías de lectura y resúmenes de terceros.
        .filter((r: any) => r.artworkUrl100 && !/resumen|gu[ií]a de lectura|summary|study guide/i.test(r.trackName ?? ''))
        .map((r: any) => ({
          // La URL acepta el tamaño: 600 px alcanza para el detalle.
          url: String(r.artworkUrl100).replace(/\/\d+x\d+bb\./, '/600x900bb.'),
          source: 'apple' as const,
          label: `Apple Books · ${country.toUpperCase()}`,
        }))
    })
  )
  return results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
}

/** Portadas de Google Books (solo con key). */
export async function googleCovers(title: string, author: string): Promise<CoverOption[]> {
  if (!GOOGLE_BOOKS_API_KEY || !title) return []
  const q = [`intitle:${title}`, author ? `inauthor:${author}` : ''].filter(Boolean).join('+')
  const data = await googleBooks('/volumes', { q, maxResults: '20', printType: 'books' })
  return (data.items ?? [])
    .map((v: any) => {
      const info = v.volumeInfo ?? {}
      const cover = info.imageLinks?.thumbnail
      if (!cover) return null
      return {
        url: String(cover).replace(/^http:/, 'https:').replace('&edge=curl', ''),
        source: 'google_books' as const,
        label: [info.publisher, info.publishedDate?.slice(0, 4)].filter(Boolean).join(' · ') || null,
      }
    })
    .filter(Boolean)
}

/** Pósters de TMDB de una película o serie: español, inglés y sin texto. */
export async function tmdbCovers(type: 'movie' | 'series', id: string): Promise<CoverOption[]> {
  const data = await tmdb(`/${type === 'movie' ? 'movie' : 'tv'}/${id}/images`, {
    include_image_language: 'es,en,null',
  })
  return (data.posters ?? []).map((p: any) => ({
    url: `https://image.tmdb.org/t/p/w500${p.file_path}`,
    source: 'tmdb' as const,
    label: p.iso_639_1 ? String(p.iso_639_1).toUpperCase() : 'Sin texto',
  }))
}

export const MAX_FIND_COVERS = 20

/**
 * Una portada para un libro sin portada: Open Library por ISBN, después por
 * título y autor; si no, Google Books (con key) o Apple Books, solo si el
 * título coincide. `null` si no aparece.
 */
export async function findBookCover(title: string, author: string, isbn: string | null): Promise<string | null> {
  const olCover = (docs: any[]) => {
    const id = docs.find((d) => d.cover_i)?.cover_i
    return id ? `https://covers.openlibrary.org/b/id/${id}-L.jpg` : null
  }
  if (isbn) {
    const params = new URLSearchParams({ q: `isbn:${isbn}`, limit: '1', fields: 'cover_i' })
    const found = olCover((await openLibrary(`/search.json?${params}`)).docs ?? [])
    if (found) return found
  }
  if (!title) return null
  const params = new URLSearchParams({ title, limit: '3', fields: 'cover_i' })
  if (author) params.set('author', author)
  const found = olCover((await openLibrary(`/search.json?${params}`)).docs ?? [])
  if (found) return found

  // Google Books busca con intitle/inauthor; Apple Books filtra por título.
  const others = await Promise.allSettled([
    googleCovers(title, author).then((c) => c.map((o) => o.url)),
    appleBookCovers(title, author),
  ])
  for (const r of others) {
    if (r.status === 'fulfilled' && r.value[0]) return r.value[0]
  }
  return null
}

/** Apple Books: la primera portada cuyo título coincide con el buscado. */
async function appleBookCovers(title: string, author: string): Promise<string[]> {
  const params = new URLSearchParams({ term: [title, author].filter(Boolean).join(' '), entity: 'ebook', limit: '5' })
  const res = await fetch(`https://itunes.apple.com/search?${params}`)
  if (!res.ok) return []
  const wanted = normTitle(title)
  return ((await res.json()).results ?? [])
    .filter((r: any) => r.artworkUrl100 && normTitle(r.trackName ?? '').startsWith(wanted.slice(0, 12)))
    .map((r: any) => String(r.artworkUrl100).replace(/\/\d+x\d+bb\./, '/600x900bb.'))
}

/** Sin repetidas y con un tope; si una fuente falla, quedan las demás. */
export async function collectCovers(sources: Promise<CoverOption[]>[]): Promise<CoverOption[]> {
  const results = await Promise.allSettled(sources)
  const seen = new Set<string>()
  const out: CoverOption[] = []
  for (const r of results) {
    if (r.status !== 'fulfilled') continue
    for (const c of r.value) {
      if (seen.has(c.url)) continue
      seen.add(c.url)
      out.push(c)
    }
  }
  return out.slice(0, MAX_COVERS)
}
