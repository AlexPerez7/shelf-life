import { useCallback, useEffect, useState } from 'react'
import { ensureSession, supabase } from '../lib/supabaseClient'
import type { Item, MediaType } from '../types/item'

// Lo que hay en cada papelera (una por tracker): se pinta al instante desde
// acá y se revalida al montar (como useGoals y useActivity).
const caches = new Map<string, Item[]>()
supabase.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT') caches.clear()
})

/**
 * Lo que hay en la papelera de ciertos tipos (los de un tracker), el más
 * reciente primero. `items` es `null` mientras carga por primera vez. Con
 * `enabled` en falso (la base no tiene la migración 0015) no pide nada.
 */
export function useTrash(types: MediaType[], enabled = true) {
  const typesKey = types.join(',')
  const [items, setItems] = useState<Item[] | null>(caches.get(typesKey) ?? null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    ensureSession()
      .then(() =>
        supabase
          .from('items')
          .select('*')
          .in('media_type', typesKey.split(','))
          .not('deleted_at', 'is', null)
          .order('deleted_at', { ascending: false })
      )
      .then(({ data, error }) => {
        if (cancelled) return
        setFailed(error != null)
        if (error) return
        caches.set(typesKey, data as Item[])
        setItems(data as Item[])
      })
    return () => {
      cancelled = true
    }
  }, [enabled, typesKey])

  /** Saca un título de la lista (ya restaurado o eliminado). */
  const forget = useCallback(
    (id: string) => {
      caches.set(typesKey, (caches.get(typesKey) ?? []).filter((i) => i.id !== id))
      setItems((prev) => (prev ? prev.filter((i) => i.id !== id) : prev))
    },
    [typesKey]
  )

  /** Elimina para siempre todo lo que hay en la papelera. */
  const empty = useCallback(async () => {
    const { error } = await supabase
      .from('items')
      .delete()
      .in('media_type', typesKey.split(','))
      .not('deleted_at', 'is', null)
    if (error) throw error
    caches.set(typesKey, [])
    setItems([])
  }, [typesKey])

  return { items: enabled ? items : [], failed, forget, empty }
}
