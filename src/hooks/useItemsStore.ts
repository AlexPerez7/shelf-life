import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase, ensureSession } from '../lib/supabaseClient'
import { readCache, removeCacheByPrefix, scheduleWriteCache } from '../lib/localCache'
import { friendlyError } from '../lib/errors'
import { ImportInterrupted } from '../lib/importErrors'
import { shouldPurgeTrash, dayKey, trashCutoff } from '../lib/trash'
import { queryWithoutTrash, readStorage, readTrashAvailable, writeStorage } from '../lib/trashQuery'
import type { TrashQuery } from '../lib/trashQuery'
import { DETAIL_SELECT, LIST_COLUMNS, keepDetail, withDetail } from '../lib/itemDetail'
import { usePendingSync } from './usePendingSync'
import { useRevalidateOnReturn } from './useRevalidateOnReturn'
import type { Item, ItemWrite } from '../types/item'

/** Los dos almacenes de `items`: los juegos, y todo lo demás (Pantalla y Libros). */
export type ItemsScope = 'games' | 'media'

const CACHE_PREFIX: Record<ItemsScope, string> = {
  games: 'shelflife_items_v1:',
  media: 'shelflife_media_v1:',
}

/** El último día que se vació la papelera vencida. */
const TRASH_PURGE_KEY = 'shelflife_trash_purge_day'

/** Filas por insert en el alta en lote. */
const BATCH_SIZE = 200

type NewRow = ItemWrite & Pick<Item, 'media_type' | 'title'> & { created_at?: string }

/**
 * Lo común de `GamesProvider` y `MediaProvider`: la biblioteca de `items` de un
 * alcance, con cache local para pintar al instante, revalidación contra la DB
 * al iniciar sesión y al volver a la app, cola de cambios sin conexión
 * (`usePendingSync`), papelera, detalle bajo demanda y alta en lote. Cada
 * provider pone encima lo suyo (la traducción a `Game`, las actividades...).
 */
export function useItemsStore(scope: ItemsScope) {
  const cachePrefix = CACHE_PREFIX[scope]
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [trashAvailable, setTrashAvailable] = useState(readTrashAvailable)
  // Una vez que hay datos, las recargas son silenciosas (sin esqueletos).
  const hasLoaded = useRef(false)
  // Usuario dueño de los datos en memoria (para la cache local).
  const userIdRef = useRef<string | null>(null)
  // Estado actual, para tener el "antes" de un cambio optimista (se actualiza
  // después de cada render, no durante).
  const itemsRef = useRef<Item[]>([])
  useEffect(() => {
    itemsRef.current = items
  }, [items])
  const sync = usePendingSync(scope, setItems, itemsRef)
  const { overlay, setUser, pendingFieldsFor, getUserId, cancelTrash } = sync

  const refetch = useCallback(async () => {
    if (!hasLoaded.current) setLoading(true)
    await ensureSession()
    const base = () => {
      const select = supabase.from('items').select(LIST_COLUMNS)
      return (scope === 'games' ? select.eq('media_type', 'game') : select.neq('media_type', 'game')).order(
        'created_at',
        { ascending: false }
      )
    }
    // Lo que está en la papelera no se ve.
    const { data, error, hasTrash } = await queryWithoutTrash(base as unknown as () => TrashQuery)

    if (error) {
      // Si ya hay datos (de la cache o de antes), un fallo de red no borra
      // la biblioteca ni muestra error: se sigue viendo lo último conocido.
      if (!hasLoaded.current) setError(friendlyError(error))
    } else {
      setTrashAvailable(hasTrash)
      // Lo que lleva más de 30 días en la papelera se elimina (sin esperar el
      // resultado), una vez por día. Alcanza con que lo haga un solo almacén:
      // la consulta no distingue tipos.
      if (scope === 'media' && hasTrash && shouldPurgeTrash(readStorage(TRASH_PURGE_KEY))) {
        writeStorage(TRASH_PURGE_KEY, dayKey())
        void supabase.from('items').delete().lt('deleted_at', trashCutoff())
      }
      // Lo hecho sin conexión que todavía no llegó se sigue viendo.
      // El detalle que ya se había cargado se conserva.
      setItems(overlay(keepDetail(data as unknown as Item[], itemsRef.current)))
      setError(null)
      hasLoaded.current = true
    }
    setLoading(false)
  }, [overlay, scope])

  useEffect(() => {
    // onAuthStateChange dispara INITIAL_SESSION apenas nos suscribimos (con la
    // sesión ya restaurada o null), así que no hace falta un fetch aparte al
    // montar. SIGNED_IN cubre el caso en que el provider ya estaba montado sin
    // sesión cuando el usuario hace login.
    //
    // Se ignoran TOKEN_REFRESHED y USER_UPDATED: en mobile el token se renueva
    // cada vez que la PWA vuelve del segundo plano, y recargar ahí hacía
    // parpadear toda la app con esqueletos.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        hasLoaded.current = false
        userIdRef.current = null
        setUser(null)
        removeCacheByPrefix(cachePrefix)
        if (scope === 'media') removeCacheByPrefix('shelflife_upcoming')
        setItems([])
        setError(null)
        setLoading(false)
        return
      }
      if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') {
        // Pintar al instante la última biblioteca conocida de este usuario y
        // revalidar contra la DB en segundo plano.
        if (userIdRef.current !== session.user.id) {
          userIdRef.current = session.user.id
          setUser(session.user.id)
          const cached = readCache<Item[]>(cachePrefix + session.user.id)
          if (cached) {
            setItems(cached.data)
            setLoading(false)
            hasLoaded.current = true
          }
        }
        // Diferido: no se debe llamar a otros métodos de supabase dentro del
        // callback de onAuthStateChange (puede bloquearse esperando el lock).
        setTimeout(refetch, 0)
      }
    })
    return () => subscription.unsubscribe()
  }, [refetch, setUser, cachePrefix, scope])

  // Al volver a la app tras un rato, revalidar en silencio (ej. cambios hechos en otro dispositivo).
  const isReady = useCallback(() => hasLoaded.current && !!userIdRef.current, [])
  useRevalidateOnReturn(refetch, isReady)

  // Mantener la cache local al día con cada cambio (alta, edición, borrado).
  useEffect(() => {
    if (hasLoaded.current && userIdRef.current) {
      scheduleWriteCache(cachePrefix + userIdRef.current, items)
    }
  }, [items, cachePrefix])

  /**
   * Alta en lote (importaciones): un insert cada 200, avisando el avance. Si se
   * corta, lo de las tandas anteriores ya quedó guardado y el error dice cuánto.
   */
  const addMany = useCallback(
    async (rows: NewRow[], onProgress?: (done: number) => void) => {
      const userId = getUserId()
      if (!userId) throw new Error('No hay sesión activa')

      const created: Item[] = []
      for (let i = 0; i < rows.length; i += BATCH_SIZE) {
        const batch = rows.slice(i, i + BATCH_SIZE).map((row) => ({ ...row, user_id: userId }))
        const { data, error } = await supabase.from('items').insert(batch).select()
        if (error) throw new ImportInterrupted(created.length, rows.length, error)
        created.push(...(data as Item[]))
        // Por tandas, para que se vea el avance.
        setItems((prev) => [...(data as Item[]), ...prev])
        onProgress?.(created.length)
      }
      return created
    },
    [getUserId]
  )

  /** Saca un ítem de la papelera y lo devuelve a la biblioteca. */
  const restore = useCallback(
    async (id: string): Promise<Item> => {
      // Si la papelera todavía no llegó a la base, alcanza con cancelarla.
      const cancelled = cancelTrash(id)
      if (cancelled) return cancelled
      const { data, error } = await supabase.from('items').update({ deleted_at: null }).eq('id', id).select().single()
      if (error) throw error
      const item = data as Item
      setItems((prev) =>
        prev.some((i) => i.id === id) ? prev : [...prev, item].sort((a, b) => b.created_at.localeCompare(a.created_at))
      )
      return item
    },
    [cancelTrash]
  )

  /**
   * Las listas no traen la sinopsis, las notas ni la reseña (ver `lib/itemDetail.ts`):
   * el detalle las pide con esto al abrirse. Falla sin conexión.
   */
  const loadDetail = useCallback(
    async (id: string) => {
      const { data, error } = await supabase.from('items').select(DETAIL_SELECT).eq('id', id).single()
      if (error) throw error
      const detail = data as unknown as Pick<Item, 'summary' | 'review' | 'notes'>
      setItems((prev) => prev.map((i) => (i.id === id ? withDetail(i, detail, pendingFieldsFor(id)) : i)))
    },
    [pendingFieldsFor]
  )

  return { items, setItems, itemsRef, loading, error, trashAvailable, sync, refetch, addMany, restore, loadDetail }
}
