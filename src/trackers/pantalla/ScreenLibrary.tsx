import { TrashLink } from '../../components/TrashLink'
import LoadError from '../../components/LoadError'
import { useCallback, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, ChevronRight, FileUp, Flame, Plus, Search, X } from 'lucide-react'
import { useMedia } from '../../contexts/mediaStore'
import { useToast } from '../../contexts/toastStore'
import { PageContainer } from '../../components/PageContainer'
import { TrackerBar } from '../../components/TrackerBar'
import { MediaCoverCard } from '../../components/MediaCoverCard'
import { SummaryLine } from '../../components/SummaryLine'
import { ShowMore } from '../../components/ShowMore'
import { useBatch } from '../../hooks/useBatch'
import { ItemStatusSheet } from '../../components/ItemStatusSheet'
import { GameThumb } from '../../components/GameThumb'
import { Skeleton, Loading } from '../../components/Skeleton'
import { useQuickProgress } from '../../hooks/useQuickProgress'
import { useUpcoming } from '../../hooks/useUpcoming'
import { useTrending } from '../../hooks/useTrending'
import { UpcomingEpisodes } from './UpcomingEpisodes'
import { normalizeSearch } from '../../lib/text'
import { matchesIndex, useLibrarySearch, useSearchIndex } from '../../hooks/useLibrarySearch'
import { haptic } from '../../lib/haptics'
import { sizedCover } from '../../lib/images'
import { todayISO } from '../../lib/dates'
import { screenStats } from '../../lib/screenStats'
import {
  episodeLabel,
  episodeProgress,
  formatMinutes,
  itemSeasons,
  itemStatuses,
  mediaSections,
  mediaTypeIcons,
  mediaTypeLabels,
  mediaTypePlurals,
  progressKind,
  statusChanges,
} from '../../lib/media'
import type { Item, ItemStatus, ScreenType } from '../../types/item'

const section = mediaSections.pantalla
type TypeFilter = ScreenType | 'todos'

/** Filas del inicio de Pantalla, en orden (lo que se está viendo va arriba aparte). */
const RAILS: { status: ItemStatus; title: string }[] = [
  { status: 'wishlist', title: 'Quiero ver' },
  { status: 'planned', title: 'Pendientes' },
  { status: 'paused', title: 'En pausa' },
  { status: 'completed', title: 'Vistos' },
  { status: 'dropped', title: 'Abandonados' },
]

const byRecent = (a: Item, b: Item) => b.updated_at.localeCompare(a.updated_at)
const byFinished = (a: Item, b: Item) =>
  (b.date_finished ?? b.updated_at).localeCompare(a.date_finished ?? a.updated_at)

interface ContinueCardProps {
  item: Item
  onOpen: () => void
  onAdvance: () => void
}

/** Tarjeta de "Seguir viendo": portada sobre su propio fondo difuminado y avance rápido. */
function ContinueCard({ item, onOpen, onAdvance }: ContinueCardProps) {
  const type = item.media_type as ScreenType
  const isMovie = progressKind(type) === 'none'
  const runtime = item.metadata.runtime_minutes
  const pct = item.progress_total ? Math.min(100, (item.progress / item.progress_total) * 100) : null

  return (
    <div className="relative overflow-hidden rounded-3xl bg-background-surface ring-1 ring-primary-dark/40">
      {item.cover_url && (
        <img
          src={sizedCover(item.cover_url, 'thumb') ?? undefined}
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="absolute inset-0 h-full w-full scale-125 object-cover opacity-30 blur-2xl"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-r from-background/40 via-background-surface/70 to-background-surface/90" />

      <div className="relative flex gap-3 p-3">
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Abrir ${item.title}`}
          className="w-20 shrink-0 overflow-hidden rounded-lg shadow-lg shadow-black/40 ring-1 ring-white/10 transition-transform active:scale-[0.97]"
        >
          <GameThumb
            size="poster"
            src={item.cover_url}
            alt=""
            className="aspect-[2/3] w-full object-cover"
            placeholderClassName="text-2xl"
            icon={mediaTypeIcons[type]}
          />
        </button>

        <div className="flex min-w-0 flex-1 flex-col">
          <button type="button" onClick={onOpen} className="min-w-0 text-left">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
              {mediaTypeLabels[type]}
            </p>
            <p className="line-clamp-2 font-semibold leading-tight text-ink">{item.title}</p>
            <p className="mt-0.5 text-xs text-lavender">
              {isMovie
                ? runtime
                  ? formatMinutes(runtime)
                  : 'Película'
                : [episodeProgress(item), runtime ? `${runtime}m c/u` : null].filter(Boolean).join(' · ')}
            </p>
          </button>

          {pct != null && (
            <div
              className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/40"
              role="progressbar"
              aria-valuenow={Math.round(pct)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Avance"
            >
              <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
            </div>
          )}

          <div className="mt-auto flex justify-end pt-2">
            <button
              type="button"
              onClick={onAdvance}
              className="flex min-h-11 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-semibold text-primary-darker transition-transform active:scale-95 disabled:opacity-60"
            >
              {isMovie ? (
                <>
                  <Check size={16} /> La vi
                </>
              ) : (
                <>
                  <Plus size={16} /> {episodeLabel(item.progress + 1, itemSeasons(item))}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

interface RailProps {
  title: string
  items: Item[]
  onSeeAll: () => void
  onOpen: (item: Item) => void
}

/** Fila horizontal de pósters, como en las apps de streaming. Todos tienen el mismo estado: sin insignia. */
function Rail({ title, items, onSeeAll, onOpen }: RailProps) {
  return (
    <section className="mb-6">
      <button
        type="button"
        onClick={onSeeAll}
        className="-mx-1 mb-2 flex min-h-11 w-[calc(100%+0.5rem)] items-center justify-between gap-2 rounded-lg px-1 text-left active:bg-primary-dark/20"
      >
        <h2 className="font-display text-xl font-bold tracking-tight text-ink">
          {title} <span className="text-sm font-normal text-lavender">· {items.length}</span>
        </h2>
        <span className="flex items-center text-sm text-accent">
          Ver todo <ChevronRight size={16} />
        </span>
      </button>
      {/* Sin `snap-mandatory` ni espaciador al final: con pocos pósters el carrusel apenas se pasaba
          del ancho y el snap lo dejaba corrido, con el primero cortado a la izquierda. */}
      <div className="scrollbar-hide -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1">
        {items.slice(0, 15).map((item) => (
          <div key={item.id} className="w-28 shrink-0 snap-start sm:w-32">
            <MediaCoverCard item={item} onClick={onOpen} hideStatus />
          </div>
        ))}
      </div>
    </section>
  )
}

/** Pocos títulos: hasta esta cantidad en la biblioteca se ofrecen tendencias para llenar el espacio. */
const DISCOVER_MAX_ITEMS = 12

/** Carrusel de tendencias para descubrir; tocar un póster lleva a Agregar con ese tipo. */
function Discover({ type, owned }: { type: ScreenType; owned: Set<string> }) {
  const trending = useTrending(type)
  const list = (trending ?? []).filter((r) => !owned.has(`${r.source}:${r.external_id}`)).slice(0, 12)
  if (trending != null && list.length === 0) return null
  const addTo = `${section.addPath}?tipo=${type}`
  return (
    <section className="mb-6">
      <Link
        to={addTo}
        className="-mx-1 mb-2 flex min-h-11 w-[calc(100%+0.5rem)] items-center justify-between gap-2 rounded-lg px-1 active:bg-primary-dark/20"
      >
        <h2 className="flex items-center gap-1.5 font-display text-xl font-bold tracking-tight text-ink">
          <Flame size={18} className="text-accent" /> Para descubrir
        </h2>
        <span className="flex items-center text-sm text-accent">
          Buscar más <ChevronRight size={16} />
        </span>
      </Link>
      <div className="scrollbar-hide -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1">
        {trending == null && <Loading />}
        {trending == null
          ? Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[2/3] w-28 shrink-0 sm:w-32" />
            ))
          : list.map((r) => (
              <Link
                key={`${r.source}:${r.external_id}`}
                to={addTo}
                className="w-28 shrink-0 snap-start active:opacity-80 sm:w-32"
              >
                <div className="aspect-[2/3] w-full overflow-hidden rounded-lg bg-primary-dark/30 ring-1 ring-primary-dark/40">
                  <GameThumb size="poster" src={r.cover_url} alt="" className="h-full w-full object-cover" placeholderClassName="text-3xl" />
                </div>
                <p className="mt-1.5 line-clamp-2 text-xs font-medium leading-tight text-ink">{r.title}</p>
              </Link>
            ))}
      </div>
    </section>
  )
}

/**
 * Biblioteca de Pantalla, con diseño de app de streaming: lo que estás viendo
 * arriba con avance rápido (+1 episodio, "la vi") y una fila por estado. Los
 * atajos de la barra inferior (?estado=) y la búsqueda abren la cuadrícula
 * completa.
 */
export function ScreenLibrary() {
  const navigate = useNavigate()
  const { items, loading, error, refetch, updateItem, trashAvailable } = useMedia()
  const { showToast, showError } = useToast()

  const screenItems = useMemo(
    () => items.filter((i) => (section.types as string[]).includes(i.media_type)),
    [items]
  )

  const [params, setParams] = useSearchParams()
  const typeParam = params.get('tipo') ?? ''
  const typeFilter: TypeFilter = (section.types as string[]).includes(typeParam)
    ? (typeParam as ScreenType)
    : 'todos'
  const statusParam = params.get('estado') ?? ''
  const statusFilter = (itemStatuses as string[]).includes(statusParam)
    ? (statusParam as ItemStatus)
    : null
  const { text: searchText, query: search, change: changeSearch, clear: clearSearch } = useLibrarySearch(
    params.get('q') ?? '',
    (v) => setParam('q', v)
  )
  const [searchOpen, setSearchOpen] = useState(searchText !== '')

  function setParam(key: string, value: string | null, replace = true) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value == null || value === '') next.delete(key)
        else next.set(key, value)
        return next
      },
      { replace }
    )
  }

  function clearFilters() {
    setParams({}, { replace: true })
    setSearchOpen(false)
  }

  const typed = useMemo(
    () => (typeFilter === 'todos' ? screenItems : screenItems.filter((i) => i.media_type === typeFilter)),
    [screenItems, typeFilter]
  )

  // Una sola consulta para todo Pantalla; las pestañas de tipo filtran acá.
  const allUpcoming = useUpcoming(screenItems)
  const upcoming = useMemo(
    () => allUpcoming?.filter((e) => typeFilter === 'todos' || e.item.media_type === typeFilter) ?? null,
    [allUpcoming, typeFilter]
  )

  const watching = useMemo(
    () => typed.filter((i) => i.status === 'in_progress').sort(byRecent),
    [typed]
  )
  const rails = useMemo(
    () =>
      RAILS.map((r) => ({
        ...r,
        items: typed
          .filter((i) => i.status === r.status)
          .sort(r.status === 'completed' ? byFinished : byRecent),
      })).filter((r) => r.items.length > 0),
    [typed]
  )

  const searchIndex = useSearchIndex(typed, (i) => [i.title, i.metadata.original_title ?? ''])

  /** Cuadrícula completa: un estado (atajo o "Ver todo") y/o una búsqueda. */
  const grid = useMemo(() => {
    const query = normalizeSearch(search)
    if (!statusFilter && !query) return null
    return typed
      .filter((i) => (!statusFilter || i.status === statusFilter) && matchesIndex(searchIndex, i.id, query))
      .sort(statusFilter === 'completed' ? byFinished : byRecent)
  }, [typed, searchIndex, statusFilter, search])

  const owned = useMemo(() => {
    const set = new Set<string>()
    for (const i of screenItems) if (i.source && i.external_id) set.add(`${i.source}:${i.external_id}`)
    return set
  }, [screenItems])

  const open = useCallback((item: Item) => navigate(section.detailPath(item.id)), [navigate])

  // Cambio rápido de estado desde el póster.
  const [statusItem, setStatusItem] = useState<Item | null>(null)
  const batch = useBatch(`${statusFilter ?? ''}|${search}`)
  const closeStatusSheet = useCallback(() => setStatusItem(null), [])
  async function handleQuickStatus(status: ItemStatus) {
    const item = statusItem
    setStatusItem(null)
    if (!item || item.status === status) return
    haptic()
    try {
      await updateItem(item.id, statusChanges(item, status, todayISO()))
      showToast(`${item.title}: ${section.statusLabels[status]}`)
    } catch (err) {
      showError(err, 'No se pudo cambiar el estado')
    }
  }

  // Avance rápido desde "Seguir viendo" (misma lógica que el inicio).
  const { advance } = useQuickProgress()

  const isEmpty = !loading && !error && screenItems.length === 0
  const gridTitle = statusFilter
    ? (RAILS.find((r) => r.status === statusFilter)?.title ?? section.statusLabels[statusFilter])
    : 'Resultados'

  return (
    <PageContainer>
      <TrackerBar tracker="pantalla" hideName />

      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink">Pantalla</h1>
          <p className="text-sm text-lavender">Películas, series y anime</p>
        </div>
        {!isEmpty && (
          <button
            type="button"
            onClick={() => {
              if (searchOpen) clearSearch()
              setSearchOpen((v) => !v)
            }}
            aria-label={searchOpen ? 'Cerrar búsqueda' : 'Buscar'}
            aria-pressed={searchOpen}
            className="flex h-11 w-11 items-center justify-center rounded-full text-ink active:bg-primary-dark/30"
          >
            {searchOpen ? <X size={20} /> : <Search size={20} />}
          </button>
        )}
      </div>

      {searchOpen && (
        <input
          type="search"
          autoFocus
          enterKeyHint="search"
          value={searchText}
          onChange={(e) => changeSearch(e.target.value)}
          placeholder="Buscar por título..."
          aria-label="Buscar en Pantalla"
          className="mb-3 w-full rounded-xl bg-background-surface px-4 py-2.5 text-sm text-ink ring-1 ring-primary-dark/40 [&::-webkit-search-cancel-button]:hidden focus:outline-none focus:ring-2 focus:ring-accent md:max-w-sm"
        />
      )}

      {!isEmpty && (
        <div
          role="group"
          aria-label="Tipo"
          className="scrollbar-hide -mx-4 mb-4 flex gap-1 overflow-x-auto px-4"
        >
          {(['todos', ...section.types] as TypeFilter[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setParam('tipo', t === 'todos' ? null : t)}
              aria-pressed={typeFilter === t}
              className={`relative min-h-11 shrink-0 px-3 text-sm font-semibold transition-colors ${
                typeFilter === t
                  ? 'text-ink after:absolute after:inset-x-3 after:bottom-1.5 after:h-0.5 after:rounded-full after:bg-accent'
                  : 'text-lavender'
              }`}
            >
              {t === 'todos' ? 'Todo' : mediaTypePlurals[t]}
            </button>
          ))}
        </div>
      )}

      {error && <LoadError message={error} onRetry={refetch} />}

      {loading ? (
        <div className="flex flex-col gap-4">
          <Loading />
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-36 w-full rounded-2xl" />
          <div className="flex gap-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[2/3] w-28" />
            ))}
          </div>
        </div>
      ) : isEmpty ? (
        <div className="mt-4 flex flex-col items-center rounded-3xl bg-background-surface px-6 py-10 text-center ring-1 ring-primary-dark/40">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-accent/15 text-accent">
            <section.Icon size={30} />
          </div>
          <h2 className="text-lg font-semibold text-ink">Nada en cartelera todavía</h2>
          <p className="mt-1 max-w-xs text-sm text-lavender">{section.emptyText}</p>
          <Link
            to={section.addPath}
            className="mt-6 flex min-h-12 w-full max-w-xs items-center justify-center gap-2 rounded-xl bg-accent font-semibold text-primary-darker"
          >
            <Search size={18} /> Buscar
          </Link>
          <Link
            to={`${section.libraryPath}/importar`}
            className="mt-3 flex min-h-12 w-full max-w-xs items-center justify-center gap-2 rounded-xl text-sm font-medium text-accent ring-1 ring-primary-dark/50 active:bg-primary-dark/30"
          >
            <FileUp size={16} /> Importar de Letterboxd o MyAnimeList
          </Link>
        </div>
      ) : grid ? (
        <>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1">
              {statusFilter && (
                <button
                  type="button"
                  onClick={() => setParam('estado', null, false)}
                  aria-label="Volver a Pantalla"
                  className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-accent active:bg-primary-dark/30"
                >
                  <ArrowLeft size={20} />
                </button>
              )}
              <h2 className="truncate font-display text-xl font-bold tracking-tight text-ink">{gridTitle}</h2>
            </div>
            <span className="shrink-0 text-sm text-lavender">{grid.length}</span>
          </div>
          {grid.length === 0 ? (
            <div className="my-6 rounded-2xl bg-background-surface px-5 py-8 text-center">
              <Search size={28} aria-hidden="true" className="mx-auto mb-3 text-accent" />
              <h3 className="text-lg font-semibold text-ink">
                {search.trim() ? 'Sin coincidencias' : 'Todavía no hay títulos acá'}
              </h3>
              <p className="mx-auto mt-1 max-w-xs text-sm text-lavender">
                {search.trim()
                  ? 'Prueba con otro título o quita los filtros para buscar en toda tu biblioteca.'
                  : 'Explora tu biblioteca o agrega algo para ver después.'}
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 min-h-11 rounded-xl bg-accent px-4 text-sm font-semibold text-primary-darker"
              >
                Ver toda mi biblioteca
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-4 lg:grid-cols-6">
                {grid.slice(0, batch.limit).map((item) => (
                  <MediaCoverCard
                    key={item.id}
                    item={item}
                    onClick={open}
                    onStatusClick={setStatusItem}
                    hideStatus={statusFilter != null}
                  />
                ))}
              </div>
              <ShowMore remaining={grid.length - batch.limit} onClick={batch.more} />
            </>
          )}
        </>
      ) : (
        <>
          <SummaryLine parts={screenStats(typed)} />

          {watching.length > 0 && (
            <section className="mb-6">
              <h2 className="mb-2 font-display text-xl font-bold tracking-tight text-ink">Seguir viendo</h2>
              <div className="grid gap-3 md:grid-cols-2">
                {watching.map((item) => (
                  <ContinueCard
                    key={item.id}
                    item={item}
                    onOpen={() => open(item)}
                    onAdvance={() => advance(item)}
                  />
                ))}
              </div>
            </section>
          )}

          {upcoming && <UpcomingEpisodes entries={upcoming.slice(0, 12)} />}

          {rails.map((r) => (
            <Rail
              key={r.status}
              title={r.title}
              items={r.items}
              onSeeAll={() => setParam('estado', r.status, false)}
              onOpen={open}
            />
          ))}

          {screenItems.length <= DISCOVER_MAX_ITEMS && (
            <Discover type={typeFilter === 'todos' ? 'movie' : typeFilter} owned={owned} />
          )}

          {watching.length === 0 && rails.length === 0 && (
            <div className="my-6 rounded-2xl bg-background-surface px-5 py-8 text-center">
              <h2 className="text-lg font-semibold text-ink">
                {typeFilter === 'todos'
                  ? 'Tu próxima historia empieza acá'
                  : `Todavía no tienes ${mediaTypePlurals[typeFilter].toLowerCase()}`}
              </h2>
              <p className="mt-1 text-sm text-lavender">Busca algo que quieras ver y guárdalo para después.</p>
              <Link
                to={section.addPath}
                className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-primary-darker"
              >
                <Plus size={18} /> Agregar a Pantalla
              </Link>
            </div>
          )}
        </>
      )}

      <TrashLink to={`${section.libraryPath}/papelera`} types={section.types} trashAvailable={trashAvailable} />

      <ItemStatusSheet
        open={statusItem != null}
        onClose={closeStatusSheet}
        value={statusItem?.status ?? 'planned'}
        onChange={handleQuickStatus}
        labels={section.statusLabels}
        section={section}
        title={statusItem?.title ?? 'Cambiar estado'}
      />
    </PageContainer>
  )
}
