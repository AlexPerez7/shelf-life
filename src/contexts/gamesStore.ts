import { createContext, useContext, useMemo } from 'react'
import type { NewGame, PlaySession } from '../types/game'
import type { Item, ItemWrite } from '../types/item'

/** Lo que cambia con los datos: quien lo lee se vuelve a dibujar cuando cambian. */
export interface GamesData {
  /** Los juegos: `Item` con `media_type: 'game'`. */
  games: Item[]
  loading: boolean
  error: string | null
  /** ¿La base tiene papelera (migración 0015)? Entonces borrar un juego lo manda a ella. */
  trashAvailable: boolean
  /** Cambios hechos sin conexión que todavía no llegaron a la base. */
  pendingCount: number
  /** Un cambio pendiente que la base rechazó al reintentar. */
  syncError: { message: string; at: number } | null
}

/** Funciones estables: quien solo escribe (`useGameActions`) no se redibuja cuando cambian los datos. */
export interface GamesActions {
  addGame: (game: NewGame) => Promise<Item>
  /** Alta en lote (importación masiva): un insert por cada 200 juegos. */
  addGames: (games: NewGame[], onProgress?: (done: number) => void) => Promise<Item[]>
  updateGame: (id: string, changes: ItemWrite) => Promise<Item>
  /** Borra para siempre (y sus sesiones). Antes se manda a la papelera: ver `trashGame`. */
  deleteGame: (id: string) => Promise<void>
  /** Manda un juego a la papelera: sale de la biblioteca, las listas y las estadísticas hasta restaurarlo. */
  trashGame: (id: string) => Promise<void>
  /** Saca un juego de la papelera y lo devuelve a la biblioteca. */
  restoreGame: (id: string) => Promise<void>
  /**
   * Registra una sesión de juego (las horas las suma un trigger en la DB).
   * Optimista y con cola sin conexión, como los cambios. Devuelve la sesión.
   */
  logSession: (gameId: string, session: { minutes: number; playedAt: string; notes?: string | null }) => Promise<PlaySession>
  /** Sesiones de un juego hechas sin conexión que todavía no llegaron a la base. */
  pendingSessions: (gameId: string) => PlaySession[]
  /** Saca de la cola una sesión sin guardar; `false` si ya está en la base. */
  cancelPendingSession: (sessionId: string) => boolean
  /** Relee un juego de la DB (ej. después de que un trigger lo modificó). */
  refreshGame: (id: string) => Promise<void>
  /**
   * La lista no trae la sinopsis, las notas ni la reseña (ver `lib/itemDetail.ts`):
   * el detalle las pide con esto al abrirse. Falla sin conexión.
   */
  loadDetail: (id: string) => Promise<void>
  refetch: () => Promise<void>
  /** Intenta mandar ya lo pendiente; devuelve cuántos cambios quedan. */
  flushPending: () => Promise<number>
  /** Descarta lo pendiente (al cerrar sesión). */
  discardPending: () => void
}

export type GamesContextValue = GamesData & GamesActions

export const GamesDataContext = createContext<GamesData | null>(null)
export const GamesActionsContext = createContext<GamesActions | null>(null)

/** Solo las funciones (estables): no se redibuja cuando cambian los datos. */
export function useGameActions() {
  const ctx = useContext(GamesActionsContext)
  if (!ctx) throw new Error('useGameActions debe usarse dentro de <GamesProvider>')
  return ctx
}

/** Datos y funciones juntos. Quien solo escribe usa `useGameActions`. */
export function useGames(): GamesContextValue {
  const data = useContext(GamesDataContext)
  const actions = useContext(GamesActionsContext)
  if (!data || !actions) throw new Error('useGames debe usarse dentro de <GamesProvider>')
  return useMemo(() => ({ ...data, ...actions }), [data, actions])
}
