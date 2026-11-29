import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronLeft, Search as SearchIcon, X } from 'lucide-react'
import { useGames } from '../hooks/useGames'
import { useMedia } from '../contexts/mediaStore'
import { useLibrarySearch } from '../hooks/useLibrarySearch'
import { GameThumb } from '../components/GameThumb'
import { PageContainer } from '../components/PageContainer'
import { Loading, Skeleton } from '../components/Skeleton'
import { buildSearchIndex, searchEntries } from '../lib/globalSearch'
import { mediaTypeIcons } from '../lib/media'
import { plural } from '../lib/text'
import { trackers } from '../trackers/trackers'
import type { MediaType } from '../types/item'

const typeIcon = (type: MediaType) => (type === 'game' ? trackers.juegos.Icon : mediaTypeIcons[type])

/** Búsqueda global (`/buscar`): juegos, películas, series, anime y libros a la vez. */
export function Search() {
  const { games, loading: gamesLoading } = useGames()
  const { items, loading: mediaLoading } = useMedia()
  const [params, setParams] = useSearchParams()
  const { text, query, change, clear } = useLibrarySearch(params.get('q') ?? '', (value) =>
    setParams(value ? { q: value } : {}, { replace: true })
  )

  const index = useMemo(() => buildSearchIndex(games, items), [games, items])
  const results = useMemo(() => searchEntries(index, query), [index, query])
  const loading = gamesLoading || mediaLoading
  const searching = query.trim() !== ''

  return (
    <PageContainer>
      <Link
        to="/"
        className="-ml-2 mb-2 flex min-h-11 w-fit items-center gap-1 rounded-full pl-1 pr-3 text-sm text-lavender active:bg-primary-dark/20"
      >
        <ChevronLeft size={18} /> Inicio
      </Link>
      <h1 className="mb-4 font-display text-3xl font-extrabold tracking-tight text-ink">Buscar</h1>

      <div className="relative mb-4">
        <SearchIcon size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-lavender" />
        <input
          type="search"
          value={text}
          onChange={(e) => change(e.target.value)}
          placeholder="Juegos, películas, series, anime, libros..."
          aria-label="Buscar en toda tu biblioteca"
          autoFocus
          enterKeyHint="search"
          className="min-h-12 w-full rounded-2xl bg-background-surface pl-11 pr-11 text-base text-ink ring-1 ring-primary-dark/40 placeholder:text-lavender/70 focus:outline-none focus:ring-2 focus:ring-accent"
        />
        {text && (
          <button
            onClick={clear}
            aria-label="Borrar búsqueda"
            className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-lavender active:text-ink"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {loading && results.length === 0 && (
        <div className="flex flex-col gap-2">
          <Loading />
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-2xl" />
          ))}
        </div>
      )}

      {!searching && !loading && (
        <p className="mt-8 text-center text-sm text-lavender">
          Busca por título, autor o saga en toda tu biblioteca: {plural(index.length, 'cosa', 'cosas')} guardadas.
        </p>
      )}

      {searching && !loading && results.length === 0 && (
        <p className="mt-8 text-center text-sm text-lavender">No hay nada con "{query.trim()}" en tu biblioteca.</p>
      )}

      {results.length > 0 && (
        <>
          <p role="status" className="mb-2 text-xs text-lavender">
            {plural(results.length, 'resultado')}
          </p>
          <ul className="flex flex-col gap-2 sm:grid sm:grid-cols-2 lg:grid-cols-3">
            {results.map((e) => (
              <li key={e.id}>
                <Link
                  to={e.to}
                  className="flex min-h-16 items-center gap-3 rounded-2xl bg-background-surface p-2 ring-1 ring-primary-dark/30 active:bg-primary-dark/20"
                >
                  <div className="h-16 w-11 shrink-0 overflow-hidden rounded-lg bg-primary-dark/20">
                    <GameThumb
                      size="thumb"
                      src={e.cover}
                      alt=""
                      className="h-full w-full object-cover"
                      placeholderClassName="text-lg"
                      icon={typeIcon(e.type)}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-medium leading-tight text-ink">{e.title}</p>
                    <p className="mt-0.5 truncate text-xs text-lavender">
                      {e.typeLabel} · {e.statusLabel}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </PageContainer>
  )
}
