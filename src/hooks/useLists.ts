import { useCallback } from 'react'
import { supabase, ensureSession } from '../lib/supabaseClient'
import { useCachedQuery } from './useCachedQuery'

// La lista de listas se comparte a nivel de app (ver ListsProvider). Las
// listas son comunes a los tres trackers: `list_items` apunta a `items`.
export { useLists } from '../contexts/listsStore'

const NO_IDS: Set<string> = new Set()
const NO_ITEMS: string[] = []

export function useItemListIds(itemId: string | undefined) {
  const { data, loading, setData: setListIds } = useCachedQuery<Set<string>>(
    itemId ? `item-lists:${itemId}` : null,
    async () => {
      await ensureSession()
      const { data, error } = await supabase.from('list_items').select('list_id').eq('item_id', itemId!)
      if (error) throw error
      return new Set(data.map((row) => row.list_id as string))
    }
  )
  const listIds = data ?? NO_IDS

  /** Optimista: el chip cambia al instante; si falla, vuelve atrás. */
  const toggle = useCallback(
    async (listId: string) => {
      if (!itemId) return
      const removing = listIds.has(listId)
      const apply = (add: boolean) =>
        setListIds((prev) => {
          const next = new Set(prev)
          if (add) next.add(listId)
          else next.delete(listId)
          return next
        })
      apply(!removing)
      const { error } = removing
        ? await supabase.from('list_items').delete().eq('list_id', listId).eq('item_id', itemId)
        : await supabase.from('list_items').insert({ list_id: listId, item_id: itemId })
      if (error) {
        apply(removing)
        throw error
      }
    },
    [itemId, listIds, setListIds]
  )

  return { listIds, loading, toggle }
}

export function useListItemIds(listId: string | undefined) {
  const { data, loading, setData: setItemIds } = useCachedQuery<string[]>(
    listId ? `list-items:${listId}` : null,
    async () => {
      await ensureSession()
      const { data, error } = await supabase
        .from('list_items')
        .select('item_id')
        .eq('list_id', listId!)
        .order('added_at', { ascending: false })
      if (error) throw error
      return data.map((row) => row.item_id as string)
    }
  )
  const itemIds = data ?? NO_ITEMS

  const removeItem = useCallback(
    async (itemId: string) => {
      if (!listId) return
      const { error } = await supabase
        .from('list_items')
        .delete()
        .eq('list_id', listId)
        .eq('item_id', itemId)
      if (error) throw error
      setItemIds((prev) => (prev ?? []).filter((id) => id !== itemId))
    },
    [listId, setItemIds]
  )

  /** Vuelve a agregar un ítem quitado (para "Deshacer"), en su posición. */
  const restoreItem = useCallback(
    async (itemId: string, index: number) => {
      if (!listId) return
      const { error } = await supabase
        .from('list_items')
        .insert({ list_id: listId, item_id: itemId })
      if (error) throw error
      setItemIds((prev) => {
        if (prev?.includes(itemId)) return prev
        const next = [...(prev ?? [])]
        next.splice(Math.min(index, next.length), 0, itemId)
        return next
      })
    },
    [listId, setItemIds]
  )

  return { itemIds, loading, removeItem, restoreItem }
}
