import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { Check, ChevronDown, Eye, Heart, MonitorPlay, Play, Repeat, RotateCcw } from 'lucide-react'
import { useMedia } from '../../contexts/mediaStore'
import { useToast } from '../../contexts/ToastContext'
import { PageContainer } from '../../components/PageContainer'
import { SectionCard } from '../../components/SectionCard'
import { ItemStatusSheet } from '../../components/ItemStatusSheet'
import { BottomSheet } from '../../components/BottomSheet'
import { MediaForm } from '../../components/MediaForm'
import { DetailGate } from '../../components/DetailGate'
import { Synopsis } from '../../components/Synopsis'
import { ListPicker } from '../../components/ListPicker'
import { CoverPicker } from '../../components/CoverPicker'
import { FormatPicker } from '../../components/FormatPicker'
import { useItemDetail } from '../../hooks/useItemDetail'
import { useDeleteItem } from '../../hooks/useDeleteItem'
import { hasDetail } from '../../lib/itemDetail'
import { SCREEN_PLATFORMS } from '../../lib/formats'
import { haptic } from '../../lib/haptics'
import { todayISO } from '../../lib/dates'
import {
  coverOptions,
  formatMinutes,
  itemStatusColor,
  mediaSections,
  mediaTypeIcons,
  episodeLabel,
  progressChanges,
  progressKind,
  itemSeasons,
  statusChanges,
} from '../../lib/media'
import type { Item, ItemStatus, ItemWrite, ScreenType } from '../../types/item'
import { NextSeason } from './NextSeason'
import { Episodes } from './detail/Episodes'
import { NotesCard } from './detail/NotesCard'
import { RecordCard } from './detail/RecordCard'
import { ScreenHero } from './detail/ScreenHero'
import { useFillSeasons } from './detail/useFillSeasons'

const section = mediaSections.pantalla

const isScreenType = (type: string): type is ScreenType =>
  (section.types as string[]).includes(type)

/**
 * Detalle de una película, serie o anime, con diseño de app de streaming:
 * póster sobre su propio fondo difuminado, una acción principal (ver el
 * siguiente episodio, marcar vista) y los episodios como casillas.
 */
export function ScreenDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { items, loading, updateItem, logActivity, loadDetail } = useMedia()
  const { showToast, showError } = useToast()
  const deleteItem = useDeleteItem({ libraryPath: section.libraryPath, home: 'tu biblioteca', history: 'su historial' })

  const item = items.find((i) => i.id === id)
  const detail = useItemDetail(item?.id, item ? hasDetail(item) : false, loadDetail)
  useFillSeasons(item, updateItem)
  const [statusOpen, setStatusOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [coverOpen, setCoverOpen] = useState(false)

  function goBack() {
    if (location.key !== 'default') navigate(-1)
    else navigate(section.libraryPath)
  }

  if (!item || !isScreenType(item.media_type)) {
    return (
      <PageContainer>
        <p className="text-sm text-lavender">{loading ? 'Cargando...' : 'No se encontró.'}</p>
        {!loading && (
          <button onClick={() => navigate(section.libraryPath)} className="mt-4 min-h-11 text-accent">
            Volver a {section.title}
          </button>
        )}
      </PageContainer>
    )
  }

  const current: Item = item
  const type = item.media_type
  const TypeIcon = mediaTypeIcons[type]
  const isMovie = progressKind(type) === 'none'
  const runtime = current.metadata.runtime_minutes ?? null
  const total = current.progress_total
  const finishedSeries = !isMovie && total != null && current.progress >= total

  async function save(changes: ItemWrite, message?: string) {
    try {
      await updateItem(current.id, changes)
      if (message) showToast(message)
    } catch (err) {
      showError(err, 'No se pudo guardar')
    }
  }

  async function handleStatus(status: ItemStatus) {
    setStatusOpen(false)
    if (status === current.status) return
    haptic()
    await save(statusChanges(current, status, todayISO()))
  }

  /**
   * Lleva el avance a `episode`. Avanzar con `count` registra lo visto
   * (episodios y su tiempo); sin `count` (anotarlo a mano, ej. saltar al
   * 1085 de One Piece) solo mueve el avance, sin sumar tiempo de hoy.
   * Retroceder es una corrección y no descuenta nada. Es optimista.
   */
  async function setProgress(episode: number, count = true) {
    const next = Math.max(0, total != null ? Math.min(total, episode) : episode)
    if (next === current.progress) return
    haptic()
    try {
      if (next > current.progress) {
        const delta = next - current.progress
        const changes = progressChanges(current, next, todayISO())
        const pending = count
          ? logActivity(current.id, { duration_minutes: runtime ? runtime * delta : null, progress_delta: delta }, changes)
          : updateItem(current.id, changes)
        if (changes.status === 'completed' && current.status !== 'completed') {
          showToast(`¡Terminaste ${current.title}!`)
        } else if (!count) {
          showToast(`${current.title}: ${episodeLabel(next, itemSeasons(current))}`)
        }
        await pending
      } else {
        await updateItem(current.id, { progress: next })
      }
    } catch (err) {
      showError(err, 'No se pudo guardar el avance')
    }
  }

  /** Película vista (o vuelta a ver). */
  async function markWatched() {
    haptic()
    const rewatch = current.status === 'completed'
    const changes: ItemWrite = rewatch
      ? { replays: current.replays + 1 }
      : statusChanges(current, 'completed', todayISO())
    const pending = logActivity(current.id, { duration_minutes: runtime }, changes)
    showToast(rewatch ? `Volviste a ver ${current.title}` : `${current.title}: vista`)
    try {
      await pending
    } catch (err) {
      showError(err, 'No se pudo guardar')
    }
  }

  /** Serie terminada: empezar a verla de nuevo desde el episodio 1. */
  async function rewatchSeries() {
    haptic()
    await save(
      { progress: 0, status: 'in_progress', replays: current.replays + 1 },
      `Empezaste de nuevo ${current.title}`
    )
  }


  const year = current.release_date?.slice(0, 4)
  const facts = [
    current.format,
    year,
    isMovie
      ? runtime && formatMinutes(runtime)
      : [total && `${total} episodios`, runtime && `${runtime} min c/u`].filter(Boolean).join(' · '),
  ].filter(Boolean)

  // Acción principal según el tipo y el avance.
  const primary = isMovie
    ? {
        label: current.status === 'completed' ? 'La volví a ver' : 'Marcar como vista',
        Icon: current.status === 'completed' ? Repeat : Eye,
        onClick: markWatched,
      }
    : finishedSeries
      ? { label: 'Volver a verla', Icon: RotateCcw, onClick: rewatchSeries }
      : {
          label: `Ver ${episodeLabel(current.progress + 1, itemSeasons(current)).replace('Ep.', 'episodio')}`,
          Icon: Play,
          onClick: () => setProgress(current.progress + 1),
        }


  return (
    <>
      <ScreenHero
        item={current}
        facts={facts as string[]}
        onBack={goBack}
        onEdit={() => setEditOpen(true)}
        onChangeCover={() => setCoverOpen(true)}
        onDelete={() => deleteItem(current)}
      />

      <PageContainer belowHero>
        <div className="mx-auto md:max-w-xl">
          {current.genres.length > 0 && (
            <div className="scrollbar-hide -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4">
              {current.genres.map((g) => (
                <span
                  key={g}
                  className="shrink-0 rounded-full bg-background-surface px-3 py-1 text-xs text-lavender ring-1 ring-primary-dark/40"
                >
                  {g}
                </span>
              ))}
            </div>
          )}

          {/* Acción principal, estado y favorito. */}
          <button
            type="button"
            onClick={primary.onClick}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent font-semibold text-primary-darker transition-transform active:scale-[0.98] disabled:opacity-60"
          >
            <primary.Icon size={18} fill={primary.Icon === Play ? 'currentColor' : 'none'} />
            {primary.label}
          </button>
          <div className="mb-5 mt-2 flex items-center gap-2">
            <button
              onClick={() => setStatusOpen(true)}
              className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-medium ${itemStatusColor(current.status, section)}`}
            >
              {current.status === 'completed' && <Check size={15} />}
              {section.statusLabels[current.status]}
              <ChevronDown size={14} />
            </button>
            <button
              onClick={() => save({ is_favorite: !current.is_favorite })}
              aria-label={current.is_favorite ? 'Quitar de favoritos' : 'Marcar como favorito'}
              aria-pressed={current.is_favorite}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-primary-dark/40 ${
                current.is_favorite ? 'bg-accent text-primary-darker' : 'bg-background-surface text-lavender'
              }`}
            >
              <Heart size={18} fill={current.is_favorite ? 'currentColor' : 'none'} />
            </button>
          </div>

          <div className="flex flex-col gap-4">
            {current.summary && <Synopsis text={current.summary} />}

            {/* Anime de AniList terminado: la temporada siguiente es otra entrada. */}
            {type === 'anime' &&
              current.source === 'anilist' &&
              current.external_id &&
              (current.status === 'completed' || finishedSeries) && <NextSeason item={current} />}

            {!isMovie && (
              <Episodes
                item={current}
               
                onSetProgress={setProgress}
                onSaveTotal={(progress_total) => save({ progress_total })}
              />
            )}

            <RecordCard item={current} save={save} />

            <SectionCard icon={MonitorPlay} title="Dónde la ves">
              <FormatPicker
                value={current.format}
                onChange={(format) => save({ format: format || null })}
                options={SCREEN_PLATFORMS}
                inactiveClassName="bg-background/40 text-lavender ring-1 ring-primary-dark/40"
              />
            </SectionCard>

            <ListPicker itemId={current.id} />

            <NotesCard item={current} detail={detail} save={save} />
          </div>
        </div>

        <BottomSheet open={editOpen} onClose={() => setEditOpen(false)} title="Editar datos">
          {editOpen && (
            <DetailGate ready={detail.ready} failed={detail.failed}>
            <MediaForm
              section={section}
              item={current}
              submitLabel="Guardar cambios"
              onSubmit={async (data) => {
                await updateItem(current.id, data)
                setEditOpen(false)
                showToast('Datos actualizados')
              }}
            />
            </DetailGate>
          )}
        </BottomSheet>
        <CoverPicker
          itemId={current.id}
          currentUrl={current.cover_url}
          load={() => coverOptions(current)}
          open={coverOpen}
          onClose={() => setCoverOpen(false)}
          icon={TypeIcon}
          onPick={(cover_url) => {
            setCoverOpen(false)
            save({ cover_url }, 'Portada cambiada')
          }}
        />
        <ItemStatusSheet
          open={statusOpen}
          onClose={() => setStatusOpen(false)}
          value={current.status}
          onChange={handleStatus}
          labels={section.statusLabels}
          section={section}
        />
      </PageContainer>
    </>
  )
}
