import { useCallback, useMemo } from 'react'
import type { ReactNode } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useItemsStore } from '../hooks/useItemsStore'
import { newItem } from '../lib/pendingChanges'
import { GamesActionsContext, GamesDataContext } from './gamesStore'
import type { GamesActions, GamesContextValue, GamesData } from './gamesStore'
import type { NewGame } from '../types/game'
import type { Item, ItemWrite } from '../types/item'

// Los juegos son `Item` con `media_type: 'game'`, igual que el resto. La
// carga, la cache, la cola sin conexión y la papelera son las de
// `useItemsStore`, compartidas con MediaProvider; acá solo está lo propio de
// Juegos (las sesiones, con la forma `PlaySession` que usa la pantalla).
export function GamesProvider({ children }: { children: ReactNode }) {
  const store = useItemsStore('games')
  const { items, setItems, loading, error, trashAvailable, sync, refetch, addMany, restore, loadDetail } =
    store
  const games = items
  const {
    applyPending,
    save,
    create,
    remove,
    getUserId,
    pendingCount,
    syncError,
    flush,
    discard,
    pendingActivitiesFor,
    cancelActivity,
  } = sync

  /** Optimista y con cola sin conexión, como `updateGame`: el juego se ve al instante con su id. */
  const addGame = useCallback(
    async (game: NewGame) => {
      const userId = getUserId()
      if (!userId) throw new Error('No hay sesión activa')
      return create(newItem({ ...game, media_type: 'game' }, userId))
    },
    [create, getUserId]
  )

  const addGames = useCallback(
    (newGames: NewGame[], onProgress?: (done: number) => void) =>
      addMany(newGames.map((g) => ({ ...g, media_type: 'game' as const })), onProgress),
    [addMany]
  )

  /** Optimista, como en MediaContext: se ve al instante; sin conexión queda en la cola. */
  const updateGame = useCallback(
    (id: string, changes: ItemWrite) =>
      save({ type: 'update', itemId: id, changes }, (i) => ({ ...i, ...changes }) as Item),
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
      await restore(id)
    },
    [restore]
  )

  const refreshGame = useCallback(
    async (id: string) => {
      const { data, error } = await supabase.from('items').select('*').eq('id', id).single()
      if (error) throw error
      const fresh = applyPending(data as Item)
      setItems((prev) => prev.map((i) => (i.id === id ? fresh : i)))
    },
    [applyPending, setItems]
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
      refetch,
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
      refetch,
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
