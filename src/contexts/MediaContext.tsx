import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { supabase, ensureSession } from '../lib/supabaseClient'
import { readCache, removeCacheByPrefix, scheduleWriteCache } from '../lib/localCache'
import { friendlyError } from '../lib/errors'
import { usePendingSync } from '../hooks/usePendingSync'
import { useRevalidateOnReturn } from '../hooks/useRevalidateOnReturn'
import { isMissingTrashColumn, shouldPurgeTrash, shouldSkipTrashProbe, dayKey, trashCutoff } from '../lib/trash'
import { newItem } from '../lib/pendingChanges'
import { DETAIL_SELECT, LIST_COLUMNS, keepDetail, withDetail } from '../lib/itemDetail'
import { MediaActionsContext, MediaDataContext } from './mediaStore'
import type { MediaActions, MediaContextValue, MediaData } from './mediaStore'
import type { Item } from '../types/item'

const CACHE_PREFIX = 'shelflife_media_v1:'

/** Si la base tiene papelera, recordado para saberlo antes de la primera respuesta. */
const TRASH_KEY = 'shelflife_trash_available'

/** Cuándo se probó por última vez si la base tiene papelera, y el último día que se vació la vencida. */
const TRASH_PROBE_KEY = 'shelflife_trash_probe_at'
const TRASH_PURGE_KEY = 'shelflife_trash_purge_day'

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* solo ahorra pedidos */
  }
}

function readTrashAvailable() {
  return readStorage(TRASH_KEY) === '1'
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
    // Lo de la papelera no se ve. Sin la migración 0015 no existe la columna: se pide todo, como antes
    // (y, ya sabido, sin probar primero con `deleted_at`: ver `shouldSkipTrashProbe`).
    const stored = readStorage(TRASH_KEY)
    const probeAt = Number(readStorage(TRASH_PROBE_KEY)) || null
    const skipProbe = shouldSkipTrashProbe(stored == null ? null : stored === '1', probeAt)
    let { data, error } = skipProbe ? await base() : await base().is('deleted_at', null)
    let hasTrash = !skipProbe && !error
    if (!skipProbe && error && isMissingTrashColumn(error)) {
      ;({ data, error } = await base())
      hasTrash = false
    }

    if (error) {
      if (!hasLoaded.current) setError(friendlyError(error))
    } else {
      setTrashAvailable(hasTrash)
      writeStorage(TRASH_KEY, hasTrash ? '1' : '0')
      if (!skipProbe) writeStorage(TRASH_PROBE_KEY, String(Date.now()))
      // Lo que lleva más de 30 días en la papelera se elimina (sin esperar el resultado), una vez por día.
      if (hasTrash && shouldPurgeTrash(readStorage(TRASH_PURGE_KEY))) {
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
        removeCacheByPrefix('shelflife_upcoming')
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

  // Al volver a la app tras un rato, revalidar en silencio (ej. cambios hechos en otro dispositivo).
  const isReady = useCallback(() => hasLoaded.current && !!userIdRef.current, [])
  useRevalidateOnReturn(fetchItems, isReady)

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
  const data = useMemo<MediaData>(
    () => ({ items, loading, error, trashAvailable, pendingCount, syncError }),
    [items, loading, error, trashAvailable, pendingCount, syncError]
  )
  const actions = useMemo<MediaActions>(
    () => ({
      addItem,
      addItems,
      updateItem,
      deleteItem,
      trashItem,
      restoreItem,
      loadDetail,
      logActivity,
      refetch: fetchItems,
      flushPending: flush,
      discardPending: discard,
    }),
    [addItem, addItems, updateItem, deleteItem, trashItem, restoreItem, loadDetail, logActivity, fetchItems, flush, discard]
  )

  return (
    <MediaActionsContext.Provider value={actions}>
      <MediaDataContext.Provider value={data}>{children}</MediaDataContext.Provider>
    </MediaActionsContext.Provider>
  )
}
