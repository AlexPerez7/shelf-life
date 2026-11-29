import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMedia } from '../contexts/mediaStore'
import { useToast } from '../contexts/ToastContext'
import { useConfirm } from '../contexts/ConfirmContext'
import { TRASH_DAYS } from '../lib/trash'
import type { Item } from '../types/item'

interface Options {
  /** A dónde se vuelve tras borrar (la biblioteca del tracker). */
  libraryPath: string
  /** De dónde sale el título: "tu biblioteca", "tu librero". */
  home: string
  /** Lo que se pierde al eliminar para siempre: "su historial", "su historial de lectura". */
  history: string
}

/**
 * "Borrar" un título de Pantalla o Libros desde su ficha: lo manda a la papelera
 * (con "Deshacer") o, si la base no la tiene, pide confirmar y lo elimina para
 * siempre. Después vuelve a la biblioteca.
 */
export function useDeleteItem({ libraryPath, home, history }: Options) {
  const navigate = useNavigate()
  const { deleteItem, trashItem, restoreItem, trashAvailable } = useMedia()
  const { showToast, showError } = useToast()
  const confirm = useConfirm()

  return useCallback(
    async (item: Item) => {
      const { id, title } = item
      const ok = await confirm(
        trashAvailable
          ? {
              title: `¿Mandar ${title} a la papelera?`,
              message: `Sale de ${home}, tus listas y tus estadísticas. Queda ${TRASH_DAYS} días en la papelera y lo puedes restaurar.`,
              confirmLabel: 'Mandar a la papelera',
            }
          : {
              title: `¿Eliminar ${title}?`,
              message: `Se borra de ${home} junto con ${history}.`,
              confirmLabel: 'Eliminar',
              danger: true,
            }
      )
      if (!ok) return
      try {
        if (trashAvailable) {
          await trashItem(id)
          showToast(`${title} está en la papelera`, {
            duration: 6000,
            action: {
              label: 'Deshacer',
              onClick: () => restoreItem(id).catch((err) => showError(err, 'No se pudo restaurar')),
            },
          })
        } else {
          await deleteItem(id)
          showToast(`${title} eliminado`)
        }
        navigate(libraryPath, { replace: true })
      } catch (err) {
        showError(err, 'No se pudo eliminar')
      }
    },
    [confirm, trashAvailable, home, history, trashItem, restoreItem, deleteItem, showToast, showError, navigate, libraryPath]
  )
}
