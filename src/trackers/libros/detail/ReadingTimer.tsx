import { Square, Timer, X } from 'lucide-react'
import { formatElapsed, useNow } from '../../../contexts/sessionTimerStore'

/**
 * Cronómetro de lectura: "Leer" lo arranca (sigue contando aunque se cierre
 * la app); "Terminar" abre la hoja de página con los minutos ya puestos.
 */
export function ReadingTimer({
  startedAt,
  onStart,
  onStop,
  onCancel,
}: {
  startedAt: number | null
  onStart: () => void
  onStop: () => void
  onCancel: () => void
}) {
  const now = useNow(startedAt != null)
  if (startedAt == null) {
    return (
      <button
        type="button"
        onClick={onStart}
        className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-on-primary shadow-sm transition-transform active:scale-[0.98]"
      >
        <Timer size={18} /> Leer
      </button>
    )
  }
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-accent/10 p-3 ring-1 ring-accent/30">
      <Timer size={20} className="shrink-0 animate-pulse text-accent" />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-lavender">Leyendo ahora</p>
        <p className="font-book text-2xl font-bold tabular-nums text-ink">{formatElapsed(now - startedAt)}</p>
      </div>
      <button
        type="button"
        onClick={onCancel}
        aria-label="Descartar el cronómetro"
        className="flex h-11 w-11 items-center justify-center rounded-full text-lavender active:bg-primary-dark/10"
      >
        <X size={18} />
      </button>
      <button
        type="button"
        onClick={onStop}
        className="flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-on-primary"
      >
        <Square size={13} fill="currentColor" /> Terminar
      </button>
    </div>
  )
}
