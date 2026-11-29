import { useCallback, useMemo } from 'react'
import type { ReactNode } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useItemsStore } from '../hooks/useItemsStore'
import { newItem } from '../lib/pendingChanges'
import { gameChangesToItem, itemToGame, newGameToItem } from '../lib/gameItem'
import { GamesActionsContext, GamesDataContext } from './gamesStore'
import type { GamesActions, GamesContextValue, GamesData } from './gamesStore'
import type { Game, NewGame } from '../types/game'
import type { Item } from '../types/item'

// La DB guarda `items` (multimedia); las pantallas de juegos ven `Game`.
// El estado guarda los Item crudos (hacen falta para combinar `metadata`) y
// expone los juegos ya traducidos. La carga, la cache, la cola sin conexión y
// la papelera son las de `useItemsStore`, compartidas con MediaProvider.
export function GamesProvider({ children }: { children: ReactNode }) {
  const store = useItemsStore('games')
  const { items, setItems, itemsRef, loading, error, trashAvailable, sync, refetch, addMany, restore, loadDetail } =
    store
  const games = useMemo(() => items.map(itemToGame), [items])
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
      return itemToGame(await create(newItem(newGameToItem(game), userId)))
    },
    [create, getUserId]
  )

  const addGames = useCallback(
    async (newGames: NewGame[], onProgress?: (done: number) => void) =>
      (await addMany(newGames.map(newGameToItem), onProgress)).map(itemToGame),
    [addMany]
  )

  /** Optimista, como en MediaContext: se ve al instante; sin conexión queda en la cola. */
  const updateGame = useCallback(
    async (id: string, changes: Partial<Game>) => {
      const current = itemsRef.current.find((i) => i.id === id)
      const write = gameChangesToItem(changes, current?.metadata)
      const saved = await save({ type: 'update', itemId: id, changes: write }, (i) => ({ ...i, ...write }) as Item)
      return itemToGame(saved)
    },
    [save, itemsRef]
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
