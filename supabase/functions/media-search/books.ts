import { type MediaResult } from './types.ts'
import { normTitle } from './text.ts'

export const GOOGLE_BOOKS_API_KEY = Deno.env.get('GOOGLE_BOOKS_API_KEY')

function normalizeDate(value?: string | null): string | null {
  const m = value?.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/)
  return m ? `${m[1]}-${m[2] ?? '01'}-${m[3] ?? '01'}` : null
}

function stripHtml(text?: string | null): string | null {
  if (!text) return null
  return (
    text
      .replace(/<br\s*\/?>|<\/p>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/\n{3,}/g, '\n\n')
      .trim() || null
  )
}

export async function googleBooks(path: string, params: Record<string, string> = {}): Promise<any> {
  const search = new URLSearchParams({ ...params, key: GOOGLE_BOOKS_API_KEY! })
  const res = await fetch(`https://www.googleapis.com/books/v1${path}?${search}`)
  if (!res.ok) throw new Error(`Error de Google Books (${res.status})`)
  return res.json()
}

function googleToResult(v: any): MediaResult {
  const info = v.volumeInfo ?? {}
  const ids: { type: string; identifier: string }[] = info.industryIdentifiers ?? []
  const cover = info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail ?? null
  return {
    source: 'google_books',
    external_id: v.id,
    media_type: 'book',
    title: info.subtitle ? `${info.title}: ${info.subtitle}` : (info.title ?? ''),
    original_title: null,
    // http -> https y sin el borde "doblado" que agrega Google.
    cover_url: cover ? cover.replace(/^http:/, 'https:').replace('&edge=curl', '') : null,
    release_date: normalizeDate(info.publishedDate),
    genres: info.categories ?? [],
    summary: stripHtml(info.description),
    episodes: null,
    runtime_minutes: null,
    pages: info.pageCount || null,
    authors: info.authors ?? [],
    isbn:
      ids.find((i) => i.type === 'ISBN_13')?.identifier ??
      ids.find((i) => i.type === 'ISBN_10')?.identifier ??
      null,
    publisher: info.publisher ?? null,
  }
}

async function googleSearch(query: string): Promise<MediaResult[]> {
  const data = await googleBooks('/volumes', { q: query, maxResults: '12', printType: 'books' })
  return (data.items ?? []).map(googleToResult)
}

export async function openLibrary(path: string): Promise<any> {
  const res = await fetch(`https://openlibrary.org${path}`, {
    headers: { 'User-Agent': 'ShelfLife/1.0 (+https://alexperez7.github.io/shelf-life/)' },
  })
  if (!res.ok) throw new Error(`Error de Open Library (${res.status})`)
  return res.json()
}

const OL_FIELDS =
  'key,title,subtitle,author_name,first_publish_year,number_of_pages_median,cover_i,subject,isbn'

function olToResult(d: any): MediaResult {
  return {
    source: 'openlibrary',
    external_id: String(d.key ?? '').replace('/works/', ''),
    media_type: 'book',
    title: d.subtitle ? `${d.title}: ${d.subtitle}` : (d.title ?? ''),
    original_title: null,
    cover_url: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : null,
    release_date: d.first_publish_year ? `${d.first_publish_year}-01-01` : null,
    // Los "subjects" de Open Library son muy ruidosos: solo los primeros.
    genres: (d.subject ?? []).slice(0, 4),
    summary: null,
    episodes: null,
    runtime_minutes: null,
    pages: d.number_of_pages_median ?? null,
    authors: d.author_name ?? [],
    isbn: (d.isbn ?? []).find((i: string) => i.length === 13) ?? d.isbn?.[0] ?? null,
    publisher: null,
  }
}

async function olSearch(query: string): Promise<MediaResult[]> {
  const params = new URLSearchParams({ q: query, limit: '12', fields: OL_FIELDS })
  const data = await openLibrary(`/search.json?${params}`)
  return (data.docs ?? []).map(olToResult)
}

/** Detalle de una obra: la búsqueda no trae la sinopsis. */
async function olDetails(id: string): Promise<MediaResult> {
  let work = await openLibrary(`/works/${id}.json`)
  // Obras fusionadas: Open Library responde con una redirección.
  if (work.type?.key === '/type/redirect' && work.location) {
    work = await openLibrary(`${work.location}.json`)
  }
  const workKey = String(work.key ?? `/works/${id}`)
  const params = new URLSearchParams({ q: `key:${workKey}`, limit: '1', fields: OL_FIELDS })
  const doc = (await openLibrary(`/search.json?${params}`)).docs?.[0] ?? {
    key: workKey,
    title: work.title,
  }
  const description =
    typeof work.description === 'string' ? work.description : work.description?.value
  return { ...olToResult(doc), summary: stripHtml(description) }
}

const MAX_BY_AUTHOR = 20
/** Recopilaciones y packs: no son "otro libro" del autor. */
const COMPILATION = /obras? (completas?|escogidas?|selectas?)|complete (works|novels|stories)|collected|box(ed)? set|omnibus|antolog|anthology/i

/** Las obras más conocidas de un autor (por cantidad de ediciones), sin repetir títulos. */
export async function olByAuthor(author: string): Promise<MediaResult[]> {
  const wanted = normTitle(author)
  if (!wanted) return []
  const params = new URLSearchParams({
    q: `author_name:"${author.replace(/"/g, '')}"`,
    sort: 'editions',
    limit: '50',
    fields: OL_FIELDS,
  })
  const data = await openLibrary(`/search.json?${params}`)
  const seen = new Set<string>()
  const results: MediaResult[] = []
  for (const doc of data.docs ?? []) {
    const result = olToResult(doc)
    // El autor tiene que ser uno de los de la obra (la búsqueda también trae coautores y menciones).
    if (!(doc.author_name ?? []).some((a: string) => normTitle(a) === wanted)) continue
    if (!result.title || COMPILATION.test(result.title)) continue
    // Mismo título con y sin subtítulo, o en otra edición, es el mismo libro.
    const key = normTitle(String(doc.title ?? ''))
    if (!key || seen.has(key)) continue
    seen.add(key)
    results.push(result)
    if (results.length >= MAX_BY_AUTHOR) break
  }
  return results
}

const MAX_EDITIONS = 40

/** Una edición de una obra de Open Library. */
interface BookEdition {
  id: string
  title: string
  publisher: string | null
  publish_date: string | null
  year: number | null
  pages: number | null
  isbn: string | null
  /** Códigos de idioma de Open Library ('spa', 'eng'...). */
  languages: string[]
  cover_url: string | null
  /** 'Paperback', 'Hardcover'... */
  format: string | null
}

/** Las ediciones de una obra: la dada por id, o la primera que da la búsqueda por título y autor. */
export async function olEditions(workId: string | null, title: string, author: string): Promise<BookEdition[]> {
  let work = workId
  if (!work && title) {
    const params = new URLSearchParams({ q: [title, author].filter(Boolean).join(' '), limit: '1', fields: 'key' })
    const data = await openLibrary(`/search.json?${params}`)
    work = String(data.docs?.[0]?.key ?? '').replace('/works/', '') || null
  }
  if (!work) return []
  const data = await openLibrary(`/works/${work}/editions.json?limit=100`)
  const seen = new Set<string>()
  const editions: (BookEdition & { rank: number })[] = []
  for (const e of data.entries ?? []) {
    const isbn = (e.isbn_13 ?? [])[0] ?? (e.isbn_10 ?? [])[0] ?? null
    const publisher = e.publishers?.[0] ?? null
    const pages = Number.isInteger(e.number_of_pages) && e.number_of_pages > 0 ? e.number_of_pages : null
    // Sin ISBN, editorial ni páginas no hay nada que elegir.
    if (!isbn && !publisher && !pages) continue
    const key = isbn ?? `${publisher}|${e.publish_date}|${pages}`
    if (seen.has(key)) continue
    seen.add(key)
    const cover = (e.covers ?? []).find((c: number) => c > 0)
    const languages = (e.languages ?? []).map((l: any) => String(l.key ?? '').replace('/languages/', '')).filter(Boolean)
    const year = Number(/\b(1[5-9]|20)\d{2}\b/.exec(String(e.publish_date ?? ''))?.[0]) || null
    editions.push({
      id: String(e.key ?? '').replace('/books/', ''),
      title: e.subtitle ? `${e.title}: ${e.subtitle}` : String(e.title ?? title),
      publisher,
      publish_date: e.publish_date ?? null,
      year,
      pages,
      isbn,
      languages,
      cover_url: cover ? `https://covers.openlibrary.org/b/id/${cover}-L.jpg` : null,
      format: e.physical_format ?? null,
      // En español primero; después las más completas.
      rank: (languages.includes('spa') ? 4 : 0) + (pages ? 2 : 0) + (isbn ? 1 : 0),
    })
  }
  return editions
    .sort((a, b) => b.rank - a.rank || (b.year ?? 0) - (a.year ?? 0))
    .slice(0, MAX_EDITIONS)
    .map((e): BookEdition => ({
      id: e.id,
      title: e.title,
      publisher: e.publisher,
      publish_date: e.publish_date,
      year: e.year,
      pages: e.pages,
      isbn: e.isbn,
      languages: e.languages,
      cover_url: e.cover_url,
      format: e.format,
    }))
}

export async function bookSearch(query: string): Promise<MediaResult[]> {
  if (GOOGLE_BOOKS_API_KEY) {
    try {
      const results = await googleSearch(query)
      if (results.length > 0) return results
    } catch {
      /* cuota agotada o caída: se sigue con Open Library */
    }
  }
  return olSearch(query)
}

export async function bookDetails(source: unknown, id: string): Promise<MediaResult> {
  if (source === 'google_books' && GOOGLE_BOOKS_API_KEY) {
    return googleToResult(await googleBooks(`/volumes/${id}`))
  }
  return olDetails(id)
}
