import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { MAX_DURATION_MS, SessionTimerContext, STORAGE_KEY, load, save, type RunningTimer, type TimerKind } from './sessionTimerStore'

export function SessionTimerProvider({ children }: { children: ReactNode }) {
  const [timer, setTimer] = useState<RunningTimer | null>(load)

  // Sincronizar entre pestañas.
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key === STORAGE_KEY) setTimer(load())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const start = useCallback((gameId: string, title: string, kind: TimerKind = 'game') => {
    const t = { gameId, title, kind, startedAt: Date.now() }
    save(t)
    setTimer(t)
  }, [])

  const cancel = useCallback(() => {
    save(null)
    setTimer(null)
  }, [])

  const stop = useCallback(() => {
    const current = load() ?? timer
    if (!current) return null
    save(null)
    setTimer(null)
    const elapsed = Math.min(Date.now() - current.startedAt, MAX_DURATION_MS)
    return {
      gameId: current.gameId,
      kind: current.kind ?? 'game',
      startedAt: current.startedAt,
      minutes: Math.max(1, Math.round(elapsed / 60000)),
    }
  }, [timer])

  const value = useMemo(() => ({ timer, start, stop, cancel }), [timer, start, stop, cancel])

  return <SessionTimerContext.Provider value={value}>{children}</SessionTimerContext.Provider>
}
