import { createContext, useContext, useEffect, useState } from 'react'

/**
 * Cronómetro de sesión: de juego o de lectura (uno a la vez). Se guarda en localStorage (solo la hora de
 * inicio), así que sigue contando aunque se cierre la PWA o se apague la
 * pantalla: al volver, el tiempo transcurrido se calcula de nuevo.
 * Es una comodidad por dispositivo; la sesión en sí se guarda en Supabase al
 * detenerlo.
 */
export interface RunningTimer {
  /** Id del ítem (juego o libro); se llama así por compatibilidad con lo guardado. */
  gameId: string
  /** Qué se está midiendo (los cronómetros viejos no lo tienen: son juegos). */
  kind?: TimerKind
  title: string
  /** epoch ms */
  startedAt: number
}

export type TimerKind = 'game' | 'book'

export interface SessionTimerValue {
  timer: RunningTimer | null
  start: (gameId: string, title: string, kind?: TimerKind) => void
  /** Detiene y devuelve los minutos transcurridos (mínimo 1). */
  stop: () => { gameId: string; kind: TimerKind; minutes: number; startedAt: number } | null
  cancel: () => void
}

export const STORAGE_KEY = 'shelflife_session_timer'
/** Un cronómetro olvidado más de un día no es una sesión real. */
export const MAX_DURATION_MS = 24 * 60 * 60 * 1000

export function load(): RunningTimer | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const t = JSON.parse(raw) as RunningTimer
    return t && typeof t.startedAt === 'number' && t.gameId ? t : null
  } catch {
    return null
  }
}

export function save(timer: RunningTimer | null) {
  try {
    if (timer) localStorage.setItem(STORAGE_KEY, JSON.stringify(timer))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* sin storage: el cronómetro solo vive mientras la app esté abierta */
  }
}

export const SessionTimerContext = createContext<SessionTimerValue | null>(null)

export function useSessionTimer() {
  const ctx = useContext(SessionTimerContext)
  if (!ctx) throw new Error('useSessionTimer debe usarse dentro de <SessionTimerProvider>')
  return ctx
}

/** "1:05:09" o "12:34" a partir de milisegundos. */
export function formatElapsed(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = String(m).padStart(h ? 2 : 1, '0')
  const ss = String(s).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

/** Re-render cada segundo mientras `active`, devolviendo el "ahora". */
export function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [active])
  return now
}
