import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { BookMarked, BookOpen, ChevronDown, Disc3, Heart, RotateCcw } from 'lucide-react'
import { useMedia } from '../../contexts/mediaStore'
import { useToast } from '../../contexts/toastStore'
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
import { PageSheet } from '../../components/PageSheet'
import { useItemDetail } from '../../hooks/useItemDetail'
import { useDeleteItem } from '../../hooks/useDeleteItem'
import { useQuickProgress } from '../../hooks/useQuickProgress'
import { hasDetail } from '../../lib/itemDetail'
import { editionChanges } from '../../lib/bookEditions'
import { rereadChanges } from '../../lib/readings'
import { BOOK_FORMATS } from '../../lib/formats'
import { haptic } from '../../lib/haptics'
import { parseDate, todayISO } from '../../lib/dates'
import { coverOptions, itemStatusColor, mediaSections, statusChanges } from '../../lib/media'
import type { Item, ItemStatus, ItemWrite } from '../../types/item'
import { ReadingHistory } from './ReadingHistory'
import { MoreByAuthor } from './MoreByAuthor'
import { EditionPicker } from './EditionPicker'
import { BookHero } from './detail/BookHero'
import { EditionCard } from './detail/EditionCard'
import { NotesCard } from './detail/NotesCard'
import { Reading } from './detail/Reading'
import { ReadingTimer } from './detail/ReadingTimer'
import { RecordCard } from './detail/RecordCard'
import { useReadingTimer } from './detail/useReadingTimer'

const section = mediaSections.libros

/**
 * Ficha de un libro, en el tema "papel" del tracker (inspirado en
 * Openreads): portada centrada sobre la misma portada difuminada, la lectura
 * en curso y una acción según el estado (empezar a leer, releer).
 */
export function BookDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { items, loading, updateItem, loadDetail } = useMedia()
  const { showToast, showError } = useToast()
  const deleteItem = useDeleteItem({
    libraryPath: section.libraryPath,
    home: 'tu librero',
    history: 'su historial de lectura',
  })
  const quick = useQuickProgress()

  const item = items.find((i) => i.id === id)
  const detail = useItemDetail(item?.id, item ? hasDetail(item) : false, loadDetail)
  const [statusOpen, setStatusOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [coverOpen, setCoverOpen] = useState(false)
  const [editionOpen, setEditionOpen] = useState(false)

  function goBack() {
    if (location.key !== 'default') navigate(-1)
    else navigate(section.libraryPath)
  }

  async function save(changes: ItemWrite, message?: string) {
    if (!item) return
    try {
      await updateItem(item.id, changes)
      if (message) showToast(message)
    } catch (err) {
      showError(err, 'No se pudo guardar')
    }
  }

  const { timerHere, startTimer, stopTimer, cancelTimer, pageMinutes, setPageMinutes } = useReadingTimer(item, save)

  if (!item || item.media_type !== 'book') {
    return (
      <PageContainer>
        <p className="text-sm text-lavender">{loading ? 'Cargando...' : 'No se encontró.'}</p>
        {!loading && (
          <button onClick={() => navigate(section.libraryPath)} className="mt-4 min-h-11 text-accent">
            Volver al librero
          </button>
        )}
      </PageContainer>
    )
  }

  const current: Item = item
  const authors = current.metadata.authors ?? []
  const notStarted = current.status === 'wishlist' || current.status === 'planned'
  const showReading = !notStarted && current.status !== 'completed'

  async function handleStatus(status: ItemStatus) {
    setStatusOpen(false)
    if (status === current.status) return
    haptic()
    await save(statusChanges(current, status, todayISO()))
  }

  // Página actual (con minutos opcionales): misma lógica que el inicio.
  const setPage = (page: number, minutes: number | null) => quick.setPage(current, page, minutes)

  async function startReading() {
    haptic()
    await save(statusChanges(current, 'in_progress', todayISO()), `Empezaste ${current.title}`)
  }

  /** Releer: la lectura terminada pasa al historial y empieza otra desde la página 0. */
  async function reread() {
    haptic()
    await save(rereadChanges(current, todayISO()), `Empezaste a releer ${current.title}`)
  }

  const facts = [
    current.format,
    current.release_date?.slice(0, 4),
    current.progress_total ? `${current.progress_total} págs.` : null,
    current.metadata.publisher,
  ].filter(Boolean)

  return (
    <>
      <BookHero
        item={current}
        onBack={goBack}
        onEdit={() => setEditOpen(true)}
        onChangeCover={() => setCoverOpen(true)}
        onDelete={() => deleteItem(current)}
      />

      <PageContainer belowHero>
        <div className="mx-auto md:max-w-xl">
          <div className="text-center">
            <h1 className="text-2xl font-bold leading-tight text-ink">{current.title}</h1>
            {authors.length > 0 && <p className="font-book mt-1 text-ink/80">{authors.join(', ')}</p>}
            {facts.length > 0 && <p className="mt-0.5 text-sm text-lavender">{facts.join(' · ')}</p>}
          </div>

          <div className="mb-4 mt-4 flex items-center justify-center gap-2">
            <button
              onClick={() => setStatusOpen(true)}
              className={`flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold ${itemStatusColor(current.status, section)}`}
            >
              {section.statusLabels[current.status]}
              <ChevronDown size={14} />
            </button>
            <button
              onClick={() => save({ is_favorite: !current.is_favorite })}
              aria-label={current.is_favorite ? 'Quitar de favoritos' : 'Marcar como favorito'}
              aria-pressed={current.is_favorite}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full shadow-sm ring-1 ring-primary-dark/20 ${
                current.is_favorite ? 'bg-accent text-white' : 'bg-background-surface text-lavender'
              }`}
            >
              <Heart size={18} fill={current.is_favorite ? 'currentColor' : 'none'} />
            </button>
          </div>

          <div className="flex flex-col gap-4">
            {notStarted && (
              <button
                type="button"
                onClick={startReading}
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-on-primary shadow-sm transition-transform active:scale-[0.98]"
              >
                <BookMarked size={18} /> Empezar a leer
              </button>
            )}

            {(showReading || timerHere) && (
              <ReadingTimer
                startedAt={timerHere?.startedAt ?? null}
                onStart={startTimer}
                onStop={stopTimer}
                onCancel={cancelTimer}
              />
            )}

            {showReading && (
              <Reading
                key={current.progress}
                item={current}
                onSetPage={setPage}
                onSaveTotal={(progress_total) => save({ progress_total })}
              />
            )}

            {current.status === 'completed' && (
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-accent/10 p-4 ring-1 ring-accent/25">
                <div>
                  <p className="font-book font-semibold text-ink">Leído</p>
                  {current.date_finished && (
                    <p className="text-xs text-lavender">
                      {parseDate(current.date_finished).toLocaleDateString('es', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={reread}
                  className="flex min-h-11 items-center gap-1.5 rounded-full bg-background-surface px-4 text-sm font-semibold text-accent shadow-sm ring-1 ring-accent/25 active:bg-accent/10"
                >
                  <RotateCcw size={15} /> Releer
                </button>
              </div>
            )}

            {(current.summary || current.genres.length > 0) && (
              <div>
                {current.genres.length > 0 && (
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {current.genres.map((g) => (
                      <span
                        key={g}
                        className="rounded-full bg-background-surface px-3 py-1 text-xs text-lavender ring-1 ring-primary-dark/20"
                      >
                        {g}
                      </span>
                    ))}
                  </div>
                )}
                {current.summary && <Synopsis text={current.summary} className="font-book" />}
              </div>
            )}

            <RecordCard item={current} save={save} />

            <ReadingHistory item={current} onSave={save} />

            <NotesCard item={current} detail={detail} save={save} />

            <SectionCard icon={Disc3} title="Formato">
              <FormatPicker
                value={current.format}
                onChange={(format) => save({ format: format || null })}
                options={BOOK_FORMATS}
                inactiveClassName="bg-background text-lavender ring-1 ring-primary-dark/25"
              />
            </SectionCard>

            <ListPicker itemId={current.id} inactiveClassName="bg-background text-lavender ring-1 ring-primary-dark/25" />
            <EditionCard item={current} onPick={() => setEditionOpen(true)} />

            <MoreByAuthor item={current} />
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
        <PageSheet
          book={pageMinutes != null ? current : null}
          minutes={pageMinutes}
          onClose={() => {
            // Cerrar sin guardar no pierde el tiempo leído.
            if (pageMinutes) setPage(current.progress, pageMinutes)
            setPageMinutes(null)
          }}
          onSave={(page, minutes) => {
            setPageMinutes(null)
            setPage(page, minutes)
          }}
        />
        <CoverPicker
          itemId={current.id}
          currentUrl={current.cover_url}
          load={() => coverOptions(current)}
          open={coverOpen}
          onClose={() => setCoverOpen(false)}
          icon={BookOpen}
          onPick={(cover_url) => {
            setCoverOpen(false)
            save({ cover_url }, 'Portada cambiada')
          }}
        />
        <EditionPicker
          item={current}
          open={editionOpen}
          onClose={() => setEditionOpen(false)}
          onPick={(edition, withCover) => {
            setEditionOpen(false)
            haptic()
            save(editionChanges(current, edition, withCover), 'Edición actualizada')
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
