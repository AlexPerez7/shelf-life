import { useEffect, useId, useRef, useState } from 'react'
import { Loader2, Search, X } from 'lucide-react'
import { igdbResultToNewGame, searchGames } from '../lib/igdb'
import { PlatformPicker } from './PlatformPicker'
import { StatusPicker } from './StatusPicker'
import { TagList } from './TagList'
import { dateToYear, igdbIdOf, platformsOf, yearToDate } from '../lib/gameFields'
import { parseTags } from '../lib/tags'
import type { IgdbSearchResult, NewGame } from '../types/game'
import type { ItemStatus } from '../types/item'

/** Espera tras la última tecla antes de consultar IGDB. */
const SEARCH_DEBOUNCE_MS = 350
const MIN_QUERY_LENGTH = 2

const emptyForm: NewGame = {
  title: '',
  status: 'planned',
  genres: [],
  cover_url: '',
  summary: '',
  release_date: null,
  metadata: { platforms: [] },
}

interface GameFormProps {
  onSubmit: (game: NewGame) => Promise<void>
  existingIgdbIds?: Set<number>
}

export function GameForm({ onSubmit, existingIgdbIds }: GameFormProps) {
  const uid = useId()
  const ids = { search: `${uid}-buscar`, title: `${uid}-titulo`, cover: `${uid}-portada`, year: `${uid}-anio`, platform: `${uid}-plataforma`, status: `${uid}-estado`, genre: `${uid}-genero` }
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<IgdbSearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [form, setForm] = useState<NewGame>(emptyForm)
  // El año y las etiquetas se editan como texto; se traducen al escribir.
  const [yearText, setYearText] = useState('')
  const [genreText, setGenreText] = useState('')
  const [searched, setSearched] = useState(false)
  // Id de la última búsqueda lanzada: descarta respuestas que llegan tarde
  // (una búsqueda vieja no debe pisar los resultados de una más nueva).
  const searchSeq = useRef(0)

  // Búsqueda mientras se escribe, con debounce.
  useEffect(() => {
    const q = query.trim()
    if (q.length < MIN_QUERY_LENGTH) {
      searchSeq.current++
      setResults([])
      setSearching(false)
      setSearched(false)
      return
    }
    const seq = ++searchSeq.current
    const timer = setTimeout(async () => {
      setSearching(true)
      setError(null)
      try {
        const data = await searchGames(q)
        if (seq === searchSeq.current) {
          setResults(data)
          setSearched(true)
        }
      } catch (err) {
        if (seq === searchSeq.current) {
          setError(err instanceof Error ? err.message : 'Error buscando en IGDB')
        }
      } finally {
        if (seq === searchSeq.current) setSearching(false)
      }
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [query])

  function applyResult(result: IgdbSearchResult) {
    const next = igdbResultToNewGame(result)
    setForm((prev) => ({ ...prev, ...next }))
    setYearText(dateToYear(next.release_date))
    setGenreText((next.genres ?? []).join(', '))
    setQuery('')
    // Cerrar el teclado para que se vea la ficha elegida.
    ;(document.activeElement as HTMLElement | null)?.blur()
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title.trim()) return
    setSaving(true)
    setError(null)
    try {
      await onSubmit(form)
      setForm(emptyForm)
      setYearText('')
      setGenreText('')
      setQuery('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar')
    } finally {
      setSaving(false)
    }
  }

  const formIgdbId = igdbIdOf({ source: form.source ?? null, external_id: form.external_id ?? null })
  const owned = formIgdbId != null && existingIgdbIds?.has(formIgdbId)

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div>
        <label htmlFor={ids.search} className="mb-1 block text-sm font-medium text-lavender">
          Buscar en IGDB
        </label>
        <div className="relative">
          <Search
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-lavender"
          />
          <input
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              // Enter no debe enviar el formulario: la búsqueda ya es automática.
              if (e.key === 'Enter') e.preventDefault()
            }}
            placeholder="Escribe el nombre del juego..."
            id={ids.search}
            className="w-full rounded-xl bg-background-surface py-3 pl-10 pr-11 text-ink ring-1 ring-primary-dark/30 [&::-webkit-search-cancel-button]:hidden focus:outline-none focus:ring-2 focus:ring-primary"
          />
          {searching ? (
            <Loader2
              size={18}
              className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-lavender"
            />
          ) : (
            query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Borrar búsqueda"
                className="absolute right-0 top-0 flex h-full w-11 items-center justify-center text-lavender"
              >
                <X size={18} />
              </button>
            )
          )}
        </div>

        {searched && !searching && results.length === 0 && (
          <p className="mt-2 text-sm text-lavender">
            Sin resultados en IGDB. Puedes cargarlo a mano con los campos de abajo.
          </p>
        )}

        {results.length > 0 && (
          <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto rounded-lg bg-background-surface p-2 ring-1 ring-primary-dark/30">
            {results.map((r) => {
              const resultOwned = existingIgdbIds?.has(r.id)
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => applyResult(r)}
                    className="flex min-h-16 w-full items-center gap-3 rounded-lg p-2 text-left text-sm active:bg-primary-dark/20"
                  >
                    <div className="h-14 w-10 flex-shrink-0 overflow-hidden rounded bg-primary-dark/20">
                      {r.cover_url && (
                        <img
                          src={r.cover_url}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-ink">{r.name}</p>
                      {r.first_release_date && (
                        <p className="text-xs text-lavender">
                          {new Date(r.first_release_date * 1000).getFullYear()}
                        </p>
                      )}
                    </div>
                    {resultOwned && (
                      <span className="flex-shrink-0 rounded-full bg-primary-dark/20 px-2 py-0.5 text-xs text-accent">
                        ya en tu biblioteca
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {form.cover_url && (
        <div className="flex gap-3 rounded-lg bg-background-surface p-3 ring-1 ring-primary-dark/30">
          <div className="h-24 w-16 flex-shrink-0 overflow-hidden rounded bg-primary-dark/20">
            <img
              src={form.cover_url}
              alt={form.title}
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium text-ink">{form.title}</p>
            {form.release_date && <p className="text-sm text-lavender">{dateToYear(form.release_date)}</p>}
            <div className="mt-1.5">
              <TagList value={form.genres ?? []} />
            </div>
            {owned && (
              <p className="mt-1.5 text-xs text-warning">
                Ya está en tu biblioteca. Puedes agregarlo igual si quieres otra copia.
              </p>
            )}
          </div>
        </div>
      )}

      <div>
        <label htmlFor={ids.title} className="mb-1 block text-sm font-medium text-lavender">Título *</label>
        <input
          id={ids.title}
          required
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          className="w-full rounded-xl bg-background-surface px-3 py-2.5 text-ink ring-1 ring-primary-dark/30 focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <div>
          <label htmlFor={ids.cover} className="mb-1 block text-sm font-medium text-lavender">Portada (URL)</label>
          <input
            id={ids.cover}
            type="url"
            inputMode="url"
            value={form.cover_url ?? ''}
            onChange={(e) => setForm({ ...form, cover_url: e.target.value })}
            placeholder="https://..."
            className="w-full rounded-xl bg-background-surface px-3 py-2.5 text-ink ring-1 ring-primary-dark/30 focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <div>
          <label htmlFor={ids.year} className="mb-1 block text-sm font-medium text-lavender">Año</label>
          <input
            id={ids.year}
            inputMode="numeric"
            maxLength={4}
            value={yearText}
            onChange={(e) => {
              setYearText(e.target.value)
              setForm({ ...form, release_date: yearToDate(e.target.value) ?? null })
            }}
            placeholder="2024"
            className="w-full rounded-xl bg-background-surface px-3 py-2.5 text-ink ring-1 ring-primary-dark/30 focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
      </div>

      <div role="group" aria-labelledby={ids.platform}>
        <span id={ids.platform} className="mb-1 block text-sm font-medium text-lavender">
          Plataforma(s)
        </span>
        <PlatformPicker
          value={platformsOf({ metadata: form.metadata ?? {} })}
          onChange={(platforms) => setForm({ ...form, metadata: { ...form.metadata, platforms } })}
        />
      </div>

      <div role="group" aria-labelledby={ids.status}>
        <span id={ids.status} className="mb-1 block text-sm font-medium text-lavender">Estado</span>
        <StatusPicker
          value={form.status ?? 'planned'}
          onChange={(status: ItemStatus) => setForm({ ...form, status })}
        />
      </div>

      <div>
        <label htmlFor={ids.genre} className="mb-1 block text-sm font-medium text-lavender">Género</label>
        <input
          id={ids.genre}
          value={genreText}
          onChange={(e) => {
            setGenreText(e.target.value)
            setForm({ ...form, genres: parseTags(e.target.value) })
          }}
          placeholder="Separa varios con coma"
          className="w-full rounded-xl bg-background-surface px-3 py-2.5 text-ink ring-1 ring-primary-dark/30 focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      {error && <p className="text-sm text-error">{error}</p>}

      <button
        type="submit"
        disabled={saving || !form.title.trim()}
        className="min-h-12 rounded-xl bg-primary font-semibold text-on-primary disabled:opacity-40"
      >
        {saving ? 'Guardando...' : 'Guardar juego'}
      </button>
    </form>
  )
}
