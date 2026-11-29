import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { supabase, ensureSession } from '../lib/supabaseClient'
import { readCache, removeCacheByPrefix, scheduleWriteCache } from '../lib/localCache'
import { friendlyError } from '../lib/errors'
import { usePendingSync } from '../hooks/usePendingSync'
import { useRevalidateOnReturn } from '../hooks/useRevalidateOnReturn'
import { queryWithoutTrash, readTrashAvailable } from '../lib/trashQuery'
import type { TrashQuery } from '../lib/trashQuery'
import { ImportInterrupted } from '../lib/importErrors'
import { newItem } from '../lib/pendingChanges'
import { DETAIL_SELECT, LIST_COLUMNS, keepDetail, withDetail } from '../lib/itemDetail'
import { gameChangesToItem, itemToGame, newGameToItem } from '../lib/gameItem'
import { GamesActionsContext, GamesDataContext } from './gamesStore'
import type { GamesActions, GamesContextValue, GamesData } from './gamesStore'
import type { Game, NewGame } from '../types/game'
import type { Item } from '../types/item'

// La DB guarda `items` (multimedia); las pantallas de juegos ven `Game`.
// El estado guarda los Item crudos (hacen falta para combinar `metadata`) y
// expone los juegos ya traducidos.
const CACHE_PREFIX = 'shelflife_items_v1:'

export function GamesProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([])
  const games = useMemo(() => items.map(itemToGame), [items])
  // Estado actual, para tener el "antes" de un cambio optimista (se actualiza
  // después de cada render, no durante).
  const itemsRef = useRef<Item[]>([])
  useEffect(() => {
    itemsRef.current = items
  }, [items])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [trashAvailable, setTrashAvailable] = useState(readTrashAvailable)
  // Una vez que hay datos, las recargas son silenciosas (sin esqueletos).
  const hasLoaded = useRef(false)
  // Usuario dueño de los datos en memoria (para la cache local).
  const userIdRef = useRef<string | null>(null)
  const sync = usePendingSync('games', setItems, itemsRef)
  const {
    overlay,
    applyPending,
    pendingFieldsFor,
    setUser,
    save,
    create,
    remove,
    getUserId,
    cancelTrash,
    pendingCount,
    syncError,
    flush,
    discard,
    pendingActivitiesFor,
    cancelActivity,
  } = sync

  const fetchGames = useCallback(async () => {
    if (!hasLoaded.current) setLoading(true)
    await ensureSession()
    const base = () =>
      supabase.from('items').select(LIST_COLUMNS).eq('media_type', 'game').order('created_at', { ascending: false })
    // Lo que está en la papelera no se ve.
    const { data, error, hasTrash } = await queryWithoutTrash(base as unknown as () => TrashQuery)

    if (error) {
      // Si ya hay datos (de la cache o de antes), un fallo de red no borra
      // la biblioteca ni muestra error: se sigue viendo lo último conocido.
      if (!hasLoaded.current) setError(friendlyError(error))
    } else {
      setTrashAvailable(hasTrash)
      // Lo hecho sin conexión que todavía no llegó se sigue viendo.
      // El detalle que ya se había cargado se conserva.
      setItems(overlay(keepDetail(data as unknown as Item[], itemsRef.current)))
      setError(null)
      hasLoaded.current = true
    }
    setLoading(false)
  }, [overlay])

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
        removeCacheByPrefix(CACHE_PREFIX)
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
          const cached = readCache<Item[]>(CACHE_PREFIX + session.user.id)
          if (cached) {
            setItems(cached.data)
            setLoading(false)
            hasLoaded.current = true
          }
        }
        // Diferido: no se debe llamar a otros métodos de supabase dentro del
        // callback de onAuthStateChange (puede bloquearse esperando el lock).
        setTimeout(fetchGames, 0)
      }
    })
    return () => subscription.unsubscribe()
  }, [fetchGames, setUser])

  // Al volver a la app tras un rato, revalidar en silencio (ej. cambios hechos en otro dispositivo).
  const isReady = useCallback(() => hasLoaded.current && !!userIdRef.current, [])
  useRevalidateOnReturn(fetchGames, isReady)

  // Mantener la cache local al día con cada cambio (alta, edición, borrado).
  useEffect(() => {
    if (hasLoaded.current && userIdRef.current) {
      scheduleWriteCache(CACHE_PREFIX + userIdRef.current, items)
    }
  }, [items])

  /** Optimista y con cola sin conexión, como `updateGame`: el juego se ve al instante con su id. */
  const addGame = useCallback(
    async (game: NewGame) => {
      const userId = getUserId()
      if (!userId) throw new Error('No hay sesión activa')
      return itemToGame(await create(newItem(newGameToItem(game), userId)))
    },
    [create, getUserId]
  )

  const addGames = useCallback(
    async (newGames: NewGame[], onProgress?: (done: number) => void) => {
      const userId = getUserId()
      if (!userId) throw new Error('No hay sesión activa')

      const created: Game[] = []
      for (let i = 0; i < newGames.length; i += 200) {
        const rows = newGames.slice(i, i + 200).map((g) => ({ ...newGameToItem(g), user_id: userId }))
        const { data, error } = await supabase.from('items').insert(rows).select()
        // Lo de las tandas anteriores ya quedó guardado: se avisa cuánto.
        if (error) throw new ImportInterrupted(created.length, newGames.length, error)
        created.push(...(data as Item[]).map(itemToGame))
        // Actualizar por tandas para que se vea el avance.
        setItems((prev) => [...(data as Item[]), ...prev])
        onProgress?.(created.length)
      }
      return created
    },
    [getUserId]
  )

  /** Optimista, como en MediaContext: se ve al instante; sin conexión queda en la cola. */
  const updateGame = useCallback(
    async (id: string, changes: Partial<Game>) => {
      const current = itemsRef.current.find((i) => i.id === id)
      const write = gameChangesToItem(changes, current?.metadata)
      const saved = await save({ type: 'update', itemId: id, changes: write }, (i) => ({ ...i, ...write }) as Item)
      return itemToGame(saved)
    },
    [save]
  )

  const logSession = useCallback<GamesContextValue['logSession']>(
    async (gameId, { minutes, playedAt, notes }) => {
      const id = crypto.randomUUID()
      await save(
        {
          type: 'activity',
          itemId: gameId,
          activity: { id, duration_minutes: minutes, progress_delta: null, occurred_at: playedAt, notes: notes || null },
          changes: {},
        },
        (i) => ({ ...i, time_spent_minutes: i.time_spent_minutes + minutes })
      )
      return { id, game_id: gameId, duration_minutes: minutes, played_at: playedAt, notes: notes || null }
    },
    [save]
  )

  const pendingSessions = useCallback<GamesContextValue['pendingSessions']>(
    (gameId) =>
      pendingActivitiesFor(gameId).map((a) => ({
        id: a.id,
        game_id: gameId,
        duration_minutes: a.duration_minutes ?? 0,
        played_at: a.occurred_at,
        notes: a.notes ?? null,
      })),
    [pendingActivitiesFor]
  )

  const deleteGame = useCallback((id: string) => remove(id, { trash: false }), [remove])

  const trashGame = useCallback((id: string) => remove(id, { trash: true }), [remove])

  const restoreGame = useCallback(
    async (id: string) => {
      // Si la papelera todavía no llegó a la base, alcanza con cancelarla.
      if (cancelTrash(id)) return
      const { data, error } = await supabase.from('items').update({ deleted_at: null }).eq('id', id).select().single()
      if (error) throw error
      const item = data as Item
      setItems((prev) =>
        prev.some((i) => i.id === id) ? prev : [...prev, item].sort((a, b) => b.created_at.localeCompare(a.created_at))
      )
    },
    [cancelTrash]
  )

  const refreshGame = useCallback(async (id: string) => {
    const { data, error } = await supabase.from('items').select('*').eq('id', id).single()
    if (error) throw error
    const fresh = applyPending(data as Item)
    setItems((prev) => prev.map((i) => (i.id === id ? fresh : i)))
  }, [applyPending])

  const loadDetail = useCallback(
    async (id: string) => {
      const { data, error } = await supabase.from('items').select(DETAIL_SELECT).eq('id', id).single()
      if (error) throw error
      const detail = data as unknown as Pick<Item, 'summary' | 'review' | 'notes'>
      setItems((prev) => prev.map((i) => (i.id === id ? withDetail(i, detail, pendingFieldsFor(id)) : i)))
    },
    [pendingFieldsFor]
  )

  const data = useMemo<GamesData>(
    () => ({ games, loading, error, trashAvailable, pendingCount, syncError }),
    [games, loading, error, trashAvailable, pendingCount, syncError]
  )
  const actions = useMemo<GamesActions>(
    () => ({
      addGame,
      addGames,
      updateGame,
      deleteGame,
      trashGame,
      restoreGame,
      refreshGame,
      loadDetail,
      logSession,
      pendingSessions,
      cancelPendingSession: cancelActivity,
      refetch: fetchGames,
      flushPending: flush,
      discardPending: discard,
    }),
    [
      addGame,
      addGames,
      updateGame,
      deleteGame,
      trashGame,
      restoreGame,
      refreshGame,
      loadDetail,
      logSession,
      pendingSessions,
      cancelActivity,
      fetchGames,
      flush,
      discard,
    ]
  )

  return (
    <GamesActionsContext.Provider value={actions}>
      <GamesDataContext.Provider value={data}>{children}</GamesDataContext.Provider>
    </GamesActionsContext.Provider>
  )
}
