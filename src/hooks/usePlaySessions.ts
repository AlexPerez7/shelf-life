import { useCallback } from 'react'
import { supabase, ensureSession } from '../lib/supabaseClient'
import { useGameActions } from './useGames'
import { useCachedQuery } from './useCachedQuery'
import type { PlaySession } from '../types/game'

// Las sesiones viven en `activity_log` (genérica para todos los tipos de
// medio); los alias devuelven la forma de PlaySession que usa la UI.
const SESSION_COLUMNS =
  'id, game_id:item_id, duration_minutes, played_at:occurred_at, notes'

const NO_SESSIONS: PlaySession[] = []

const byDateDesc = (x: PlaySession, y: PlaySession) =>
  new Date(y.played_at).getTime() - new Date(x.played_at).getTime()

/**
 * Sesiones de un juego. Registrar una pasa por `logSession` de GamesContext
 * (optimista, con cola sin conexión); la lista suma las que todavía esperan
 * en la cola, así se ven aunque se haya cerrado la app sin señal.
 */
export function usePlaySessions(gameId: string | undefined) {
  const { logSession, pendingSessions, cancelPendingSession } = useGameActions()
  const {
    data,
    loading,
    refetch: fetchSessions,
    setData: setSaved,
  } = useCachedQuery<PlaySession[]>(gameId ? `sessions:${gameId}` : null, async () => {
    await ensureSession()
    const { data, error } = await supabase
      .from('activity_log')
      .select(SESSION_COLUMNS)
      .eq('item_id', gameId!)
      .order('occurred_at', { ascending: false })
    if (error) throw error
    return data as PlaySession[]
  })
  const saved = data ?? NO_SESSIONS

  const addSession = useCallback(
    async (durationMinutes: number, playedAt: string, notes?: string) => {
      if (!gameId) return
      const session = await logSession(gameId, { minutes: durationMinutes, playedAt, notes })
      // Mantener el orden por fecha (una sesión con fecha pasada, o restaurada
      // con "Deshacer", no va necesariamente primera).
      setSaved((prev) => [session, ...(prev ?? []).filter((s) => s.id !== session.id)].sort(byDateDesc))
      return session
    },
    [gameId, logSession, setSaved]
  )

  /**
   * Una sesión que todavía no se guardó solo sale de la cola; si no, se borra
   * en la base. Devuelve si estaba en la cola (entonces no hace falta releer el juego).
   */
  const deleteSession = useCallback(
    async (id: string) => {
      const wasPending = cancelPendingSession(id)
      if (!wasPending) {
        const { error } = await supabase.from('activity_log').delete().eq('id', id)
        if (error) throw error
      }
      setSaved((prev) => (prev ?? []).filter((s) => s.id !== id))
      return wasPending
    },
    [cancelPendingSession, setSaved]
  )

  // Se calcula en cada render: la cola cambia sin cambiar `saved` (y el
  // contexto vuelve a renderizar cuando cambia).
  const pending = gameId ? pendingSessions(gameId).filter((p) => !saved.some((s) => s.id === p.id)) : []
  const sessions = pending.length ? [...pending, ...saved].sort(byDateDesc) : saved

  /** ¿Esta sesión todavía espera en la cola? (para marcarla en la lista). */
  const isPending = useCallback(
    (id: string) => !!gameId && pendingSessions(gameId).some((p) => p.id === id),
    [gameId, pendingSessions]
  )

  return { sessions, loading, addSession, deleteSession, isPending, refetch: fetchSessions }
}
