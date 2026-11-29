import { useCallback, useMemo } from 'react'
import type { ReactNode } from 'react'
import { useItemsStore } from '../hooks/useItemsStore'
import { newItem } from '../lib/pendingChanges'
import { MediaActionsContext, MediaDataContext } from './mediaStore'
import type { MediaActions, MediaContextValue, MediaData } from './mediaStore'
import type { Item } from '../types/item'

/**
 * Biblioteca de las secciones que no son juegos. Mismo esquema que
 * GamesProvider: la carga, la cache, la cola sin conexión y la papelera son las
 * de `useItemsStore`.
 */
export function MediaProvider({ children }: { children: ReactNode }) {
  const { items, loading, error, trashAvailable, sync, refetch, addMany, restore, loadDetail } = useItemsStore('media')
  const { save, create, remove, getUserId, pendingCount, syncError, flush, discard } = sync

  /** Optimista y con cola sin conexión, como `updateItem`: el título se ve al instante con su id. */
  const addItem = useCallback<MediaContextValue['addItem']>(
    async (item) => {
      const userId = getUserId()
      if (!userId) throw new Error('No hay sesión activa')
      return create(newItem(item, userId))
    },
    [create, getUserId]
  )

  /**
   * Optimista: el cambio se ve al instante y se guarda en segundo plano (la
   * ida y vuelta a Supabase en el teléfono puede tardar segundos). Sin
   * conexión queda en la cola de cambios pendientes.
   */
  const updateItem = useCallback<MediaContextValue['updateItem']>(
    (id, changes) => save({ type: 'update', itemId: id, changes }, (i) => ({ ...i, ...changes }) as Item),
    [save]
  )

  const deleteItem = useCallback<MediaContextValue['deleteItem']>((id) => remove(id, { trash: false }), [remove])

  const trashItem = useCallback<MediaContextValue['trashItem']>((id) => remove(id, { trash: true }), [remove])

  /**
   * También optimista: el avance (y el tiempo, que en la base suma un
   * trigger) se ve al instante; el registro y el cambio se guardan en fila,
   * o en la cola si no hay conexión.
   */
  const logActivity = useCallback<MediaContextValue['logActivity']>(
    (id, activity, changes) =>
      save(
        {
          type: 'activity',
          itemId: id,
          activity: {
            id: crypto.randomUUID(),
            duration_minutes: activity.duration_minutes || null,
            progress_delta: activity.progress_delta ?? null,
            occurred_at: new Date().toISOString(),
          },
          changes,
        },
        (i) =>
          ({
            ...i,
            ...changes,
            time_spent_minutes: i.time_spent_minutes + (activity.duration_minutes || 0),
          }) as Item
      ),
    [save]
  )

  const data = useMemo<MediaData>(
    () => ({ items, loading, error, trashAvailable, pendingCount, syncError }),
    [items, loading, error, trashAvailable, pendingCount, syncError]
  )
  const actions = useMemo<MediaActions>(
    () => ({
      addItem,
      addItems: addMany,
      updateItem,
      deleteItem,
      trashItem,
      restoreItem: restore,
      loadDetail,
      logActivity,
      refetch,
      flushPending: flush,
      discardPending: discard,
    }),
    [addItem, addMany, updateItem, deleteItem, trashItem, restore, loadDetail, logActivity, refetch, flush, discard]
  )

  return (
    <MediaActionsContext.Provider value={actions}>
      <MediaDataContext.Provider value={data}>{children}</MediaDataContext.Provider>
    </MediaActionsContext.Provider>
  )
}
