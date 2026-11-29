import { useState } from 'react'
import type { ComponentProps } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Loader2, RotateCcw, Trash2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useToast } from '../contexts/toastStore'
import { useConfirm } from '../contexts/confirmStore'
import { PageContainer } from './PageContainer'
import { TrackerBar } from './TrackerBar'
import { GameThumb } from './GameThumb'
import { Skeleton } from './Skeleton'
import { useTrash } from '../hooks/useTrash'
import { haptic } from '../lib/haptics'
import { TRASH_DAYS, trashDaysLabel } from '../lib/trash'
import type { Item, MediaType } from '../types/item'

interface Props {
  tracker: ComponentProps<typeof TrackerBar>['tracker']
  types: MediaType[]
  backTo: string
  backLabel: string
  /** Cómo se llama lo que se borra, con su artículo: "un libro", "un juego", "un título". */
  noun: { one: string; many: string }
  /** A dónde vuelve lo restaurado: "tu librero", "tu biblioteca". */
  home: string
  /** Lo que se pierde al eliminar para siempre: "su historial de lectura". */
  history: string
  icon: LucideIcon
  subtitle: (item: Item) => string
  trashAvailable: boolean
  restore: (id: string) => Promise<unknown>
  remove: (id: string) => Promise<void>
  /** Clases del título (ej. la tipografía serif de Libros). */
  titleClassName?: string
}

/**
 * Papelera de un tracker: lo que borraste en los últimos 30 días, para
 * restaurar o eliminar para siempre. La comparten Juegos, Pantalla y Libros.
 */
export function TrashPage({
  tracker,
  types,
  backTo,
  backLabel,
  noun,
  home,
  history,
  icon: Icon,
  subtitle,
  trashAvailable,
  restore,
  remove,
  titleClassName = '',
}: Props) {
  const { items, failed, forget, empty } = useTrash(types, trashAvailable)
  const { showToast, showError } = useToast()
  const confirm = useConfirm()
  const [busy, setBusy] = useState<string | null>(null)

  async function handleRestore(item: Item) {
    haptic()
    setBusy(item.id)
    try {
      await restore(item.id)
      forget(item.id)
      showToast(`${item.title} volvió a ${home}`)
    } catch (err) {
      showError(err, 'No se pudo restaurar')
    } finally {
      setBusy(null)
    }
  }

  async function handleDelete(item: Item) {
    const ok = await confirm({
      title: `¿Eliminar ${item.title} para siempre?`,
      message: `Se borra junto con ${history} y no se puede deshacer.`,
      confirmLabel: 'Eliminar para siempre',
      danger: true,
    })
    if (!ok) return
    haptic()
    setBusy(item.id)
    try {
      await remove(item.id)
      forget(item.id)
      showToast(`${item.title} eliminado`)
    } catch (err) {
      showError(err, 'No se pudo eliminar')
    } finally {
      setBusy(null)
    }
  }

  async function handleEmpty() {
    const ok = await confirm({
      title: '¿Vaciar la papelera?',
      message: `Se eliminan para siempre ${items?.length ?? 0} ${items?.length === 1 ? noun.one : noun.many}, con ${history}. No se puede deshacer.`,
      confirmLabel: 'Vaciar papelera',
      danger: true,
    })
    if (!ok) return
    haptic()
    setBusy('all')
    try {
      await empty()
      showToast('Papelera vaciada')
    } catch (err) {
      showError(err, 'No se pudo vaciar la papelera')
    } finally {
      setBusy(null)
    }
  }

  return (
    <PageContainer>
      <TrackerBar tracker={tracker} />
      <Link
        to={backTo}
        className="-ml-2 mb-2 flex min-h-11 w-fit items-center gap-1 rounded-full px-2 text-sm text-accent active:bg-primary-dark/15"
      >
        <ArrowLeft size={16} /> {backLabel}
      </Link>
      <h1 className="text-3xl font-bold text-ink">Papelera</h1>
      <p className="mb-4 text-sm text-lavender">
        Lo que borras queda {TRASH_DAYS} días acá. Después se elimina solo.
      </p>

      {!trashAvailable ? (
        <p className={`${titleClassName} mt-8 text-center text-sm text-lavender`}>
          La papelera todavía no está activada en tu base de datos (falta la migración 0015). Por ahora, borrar{' '}
          {noun.one} lo elimina para siempre.
        </p>
      ) : items == null ? (
        <div className="flex flex-col gap-2" role="status" aria-busy="true">
          <span className="sr-only">Cargando...</span>
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-2xl" />
          ))}
        </div>
      ) : failed && items.length === 0 ? (
        <p className={`${titleClassName} mt-8 text-center text-sm text-error`}>No se pudo cargar la papelera.</p>
      ) : items.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-2 rounded-3xl bg-background-surface p-8 text-center ring-1 ring-primary-dark/15">
          <Trash2 size={28} className="text-lavender" />
          <p className="text-sm text-lavender">La papelera está vacía.</p>
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {items.map((item) => {
              const working = busy === item.id || busy === 'all'
              return (
                <li
                  key={item.id}
                  className="flex items-center gap-3 rounded-2xl bg-background-surface p-2.5 ring-1 ring-primary-dark/15"
                >
                  <GameThumb
                    size="thumb"
                    src={item.cover_url}
                    alt=""
                    className="h-16 w-11 shrink-0 rounded-[3px] object-cover shadow-sm"
                    placeholderClassName="text-lg"
                    icon={Icon}
                  />
                  <div className="min-w-0 flex-1">
                    <p className={`${titleClassName} truncate text-sm font-semibold text-ink`}>{item.title}</p>
                    <p className="truncate text-xs text-lavender">{subtitle(item)}</p>
                    <p className="text-[11px] text-lavender/80">
                      {item.deleted_at ? trashDaysLabel(item.deleted_at) : ''}
                    </p>
                  </div>
                  {working ? (
                    <Loader2 size={18} className="mr-3 animate-spin text-lavender" />
                  ) : (
                    <div className="flex shrink-0 items-center">
                      <button
                        type="button"
                        onClick={() => handleRestore(item)}
                        className="flex min-h-11 items-center gap-1.5 rounded-full bg-accent px-3.5 text-sm font-semibold text-on-accent active:scale-95"
                      >
                        <RotateCcw size={14} /> Restaurar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        aria-label={`Eliminar ${item.title} para siempre`}
                        className="flex h-11 w-11 items-center justify-center rounded-full text-error active:bg-error/10"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
          <button
            type="button"
            onClick={handleEmpty}
            disabled={busy != null}
            className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-medium text-error ring-1 ring-error/40 active:bg-error/10 disabled:opacity-60"
          >
            <Trash2 size={15} /> Vaciar la papelera
          </button>
        </>
      )}
    </PageContainer>
  )
}
