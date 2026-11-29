import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { supabase, ensureSession } from '../lib/supabaseClient'
import { readCache, removeCacheByPrefix, scheduleWriteCache } from '../lib/localCache'
import { usePendingSync } from '../hooks/usePendingSync'
import { isMissingTrashColumn, trashCutoff } from '../lib/trash'
import { newItem } from '../lib/pendingChanges'
import { DETAIL_SELECT, LIST_COLUMNS, keepDetail, withDetail } from '../lib/itemDetail'
import type { Item, ItemWrite } from '../types/item'

interface Activity {
  duration_minutes?: number | null
  progress_delta?: number | null
}

interface MediaContextValue {
  /** Todo lo que no es juego (películas, series, anime; después libros). */
  items: Item[]
  loading: boolean
  error: string | null
  addItem: (item: ItemWrite & Pick<Item, 'media_type' | 'title'>) => Promise<Item>
  /**
   * Alta en lote (importaciones): un insert cada 200, avisando el avance.
   * Acepta `created_at` para conservar la fecha en que se agregó en otra app.
   */
  addItems: (
    items: (ItemWrite & Pick<Item, 'media_type' | 'title'> & { created_at?: string })[],
    onProgress?: (done: number) => void
  ) => Promise<Item[]>
  updateItem: (id: string, changes: ItemWrite) => Promise<Item>
  /** Borra para siempre (y sus actividades). Los libros van antes a la papelera: ver `trashItem`. */
  deleteItem: (id: string) => Promise<void>
  /** ¿La base tiene papelera (migración 0015)? Entonces los libros se mandan a ella en vez de borrarse. */
  trashAvailable: boolean
  /** Manda un libro a la papelera: sale del librero, de las listas y de las estadísticas hasta restaurarlo. */
  trashItem: (id: string) => Promise<void>
  /** Saca un ítem de la papelera y lo devuelve al librero. */
  restoreItem: (id: string) => Promise<Item>
  /**
   * Las listas no traen la sinopsis, las notas ni la reseña (ver `lib/itemDetail.ts`):
   * el detalle las pide con esto al abrirse. Falla sin conexión.
   */
  loadDetail: (id: string) => Promise<void>
  /**
   * Registra actividad (película vista, episodios) en `activity_log` y aplica
   * `changes` al ítem. El tiempo invertido lo suma el trigger de la DB; el
   * update posterior devuelve la fila ya con ese tiempo.
   */
  logActivity: (id: string, activity: Activity, changes: ItemWrite) => Promise<Item>
  /** Cambios hechos sin conexión que todavía no llegaron a la base. */
  pendingCount: number
  /** Un cambio pendiente que la base rechazó al reintentar. */
  syncError: { message: string; at: number } | null
  /** Intenta mandar ya lo pendiente; devuelve cuántos cambios quedan. */
  flushPending: () => Promise<number>
  /** Descarta lo pendiente (al cerrar sesión). */
  discardPending: () => void
}

const MediaContext = createContext<MediaContextValue | null>(null)

const CACHE_PREFIX = 'shelflife_media_v1:'

/** Si la base tiene papelera, recordado para saberlo antes de la primera respuesta. */
const TRASH_KEY = 'shelflife_trash_available'

function readTrashAvailable() {
  try {
    return localStorage.getItem(TRASH_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * Biblioteca de las secciones que no son juegos. Mismo esquema que
 * GamesProvider: cache local para pintar al instante y revalidación contra la
 * DB al iniciar sesión.
 */
export function MediaProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [trashAvailable, setTrashAvailable] = useState(readTrashAvailable)
  const hasLoaded = useRef(false)
  const userIdRef = useRef<string | null>(null)
  // Estado actual, para tener el "antes" de un cambio optimista.
  const itemsRef = useRef<Item[]>([])
  useEffect(() => {
    itemsRef.current = items
  }, [items])
  const sync = usePendingSync('media', setItems, itemsRef)
  const { overlay, setUser, pendingFieldsFor } = sync

  const fetchItems = useCallback(async () => {
    if (!hasLoaded.current) setLoading(true)
    await ensureSession()
    const base = () =>
      supabase.from('items').select(LIST_COLUMNS).neq('media_type', 'game').order('created_at', { ascending: false })
    // Lo de la papelera no se ve. Sin la migración 0015 no existe la columna: se pide todo, como antes.
    let { data, error } = await base().is('deleted_at', null)
    let hasTrash = !error
    if (error && isMissingTrashColumn(error)) {
      ;({ data, error } = await base())
      hasTrash = false
    }

    if (error) {
      if (!hasLoaded.current) setError(error.message)
    } else {
      setTrashAvailable(hasTrash)
      try {
        localStorage.setItem(TRASH_KEY, hasTrash ? '1' : '0')
      } catch {
        /* solo evita un parpadeo al abrir */
      }
      // Lo que lleva más de 30 días en la papelera se elimina (sin esperar el resultado).
      if (hasTrash) void supabase.from('items').delete().lt('deleted_at', trashCutoff())
      // Lo hecho sin conexión que todavía no llegó se sigue viendo.
      // El detalle que ya se había cargado se conserva.
      setItems(overlay(keepDetail(data as unknown as Item[], itemsRef.current)))
      setError(null)
      hasLoaded.current = true
    }
    setLoading(false)
  }, [overlay])

  useEffect(() => {
    // Ver GamesProvider: mismos eventos y mismas razones.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        hasLoaded.current = false
        userIdRef.current = null
        setUser(null)
        removeCacheByPrefix(CACHE_PREFIX)
        setItems([])
        setError(null)
        setLoading(false)
        return
      }
      if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') {
        if (userIdRef.current !== session.user.id) {
          userIdRef.current = session.user.id
          setUser(session.user.id)
          const cached = readCache<Item[]>(CACHE_PREFIX + session.user.id)
          if (cached) {
            setItems(cached.data)
            setLoading(false)
            hasLoaded.current = true
          }
        }
        setTimeout(fetchItems, 0)
      }
    })
    return () => subscription.unsubscribe()
  }, [fetchItems, setUser])

  useEffect(() => {
    if (hasLoaded.current && userIdRef.current) {
      scheduleWriteCache(CACHE_PREFIX + userIdRef.current, items)
    }
  }, [items])

  const { save, create, remove, cancelTrash, getUserId } = sync

  /** Optimista y con cola sin conexión, como `updateItem`: el título se ve al instante con su id. */
  const addItem = useCallback<MediaContextValue['addItem']>(
    async (item) => {
      const userId = getUserId()
      if (!userId) throw new Error('No hay sesión activa')
      return create(newItem(item, userId))
    },
    [create, getUserId]
  )

  const addItems = useCallback<MediaContextValue['addItems']>(async (newItems, onProgress) => {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) throw new Error('No hay sesión activa')

    const created: Item[] = []
    for (let i = 0; i < newItems.length; i += 200) {
      const rows = newItems.slice(i, i + 200).map((item) => ({ ...item, user_id: user.id }))
      const { data, error } = await supabase.from('items').insert(rows).select()
      if (error) throw error
      created.push(...(data as Item[]))
      // Por tandas, para que se vea el avance.
      setItems((prev) => [...(data as Item[]), ...prev])
      onProgress?.(created.length)
    }
    return created
  }, [])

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

  const restoreItem = useCallback<MediaContextValue['restoreItem']>(async (id) => {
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
  }, [cancelTrash])

  const loadDetail = useCallback<MediaContextValue['loadDetail']>(
    async (id) => {
      const { data, error } = await supabase.from('items').select(DETAIL_SELECT).eq('id', id).single()
      if (error) throw error
      const detail = data as unknown as Pick<Item, 'summary' | 'review' | 'notes'>
      setItems((prev) => prev.map((i) => (i.id === id ? withDetail(i, detail, pendingFieldsFor(id)) : i)))
    },
    [pendingFieldsFor]
  )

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

  const { pendingCount, syncError, flush, discard } = sync
  const value = useMemo<MediaContextValue>(
    () => ({
      items,
      loading,
      error,
      addItem,
      addItems,
      updateItem,
      deleteItem,
      trashAvailable,
      trashItem,
      restoreItem,
      loadDetail,
      logActivity,
      pendingCount,
      syncError,
      flushPending: flush,
      discardPending: discard,
    }),
    [
      items,
      loading,
      error,
      addItem,
      addItems,
      updateItem,
      deleteItem,
      trashAvailable,
      trashItem,
      restoreItem,
      loadDetail,
      logActivity,
      pendingCount,
      syncError,
      flush,
      discard,
    ]
  )

  return <MediaContext.Provider value={value}>{children}</MediaContext.Provider>
}

export function useMedia() {
  const ctx = useContext(MediaContext)
  if (!ctx) throw new Error('useMedia debe usarse dentro de <MediaProvider>')
  return ctx
}
