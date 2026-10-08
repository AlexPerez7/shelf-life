import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { supabase, ensureSession } from '../lib/supabaseClient'
import type { Item, MediaType, NewItem } from '../types/item'

interface ItemsContextValue {
  items: Item[]
  loading: boolean
  error: string | null
  addItem: (item: NewItem) => Promise<Item>
  updateItem: (id: string, changes: Partial<Item>) => Promise<Item>
  deleteItem: (id: string) => Promise<void>
  refetch: () => Promise<void>
}

const ItemsContext = createContext<ItemsContextValue | null>(null)

// La biblioteca completa (todos los tipos) se carga una sola vez a nivel de
// app y se comparte entre pantallas, para no volver a pedirla en cada pestaña.
export function ItemsProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchItems = useCallback(async () => {
    setLoading(true)
    await ensureSession()
    const { data, error } = await supabase
      .from('items')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      setError(error.message)
    } else {
      setItems(data as Item[])
      setError(null)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    fetchItems()
  }, [fetchItems])

  const addItem = useCallback(async (item: NewItem) => {
    const { data, error } = await supabase.from('items').insert(item).select().single()

    if (error) throw error
    setItems((prev) => [data as Item, ...prev])
    return data as Item
  }, [])

  const updateItem = useCallback(async (id: string, changes: Partial<Item>) => {
    const { data, error } = await supabase
      .from('items')
      .update(changes)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    setItems((prev) => prev.map((i) => (i.id === id ? (data as Item) : i)))
    return data as Item
  }, [])

  const deleteItem = useCallback(async (id: string) => {
    const { error } = await supabase.from('items').delete().eq('id', id)
    if (error) throw error
    setItems((prev) => prev.filter((i) => i.id !== id))
  }, [])

  const value: ItemsContextValue = {
    items,
    loading,
    error,
    addItem,
    updateItem,
    deleteItem,
    refetch: fetchItems,
  }

  return <ItemsContext.Provider value={value}>{children}</ItemsContext.Provider>
}

/** Ítems de la biblioteca; con `mediaType`, solo los de ese tipo. */
export function useItems(mediaType?: MediaType) {
  const ctx = useContext(ItemsContext)
  if (!ctx) throw new Error('useItems debe usarse dentro de <ItemsProvider>')

  const items = useMemo(
    () => (mediaType ? ctx.items.filter((i) => i.media_type === mediaType) : ctx.items),
    [ctx.items, mediaType]
  )

  return { ...ctx, items }
}
