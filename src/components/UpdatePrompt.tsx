import { useEffect, useState } from 'react'
import { RefreshCw, X } from 'lucide-react'
import { createUpdateChecker, watchForUpdate } from '../lib/appUpdate'
import { haptic } from '../lib/haptics'
import { useSessionTimer } from '../contexts/SessionTimerContext'

/**
 * Cartel "Hay una versión nueva" cuando se despliega un cambio mientras la app
 * está abierta. La versión nueva ya está lista (el service worker se activó
 * solo): falta recargar para que la pantalla use su código. No recarga sola
 * para no cortar lo que se esté escribiendo.
 */
export function UpdatePrompt() {
  const [available, setAvailable] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const { timer } = useSessionTimer()

  useEffect(() => {
    const stop = watchForUpdate(() => setAvailable(true))
    const check = createUpdateChecker()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check()
    }
    document.addEventListener('visibilitychange', onVisible)
    // Una PWA abierta horas seguidas también se revisa.
    const interval = setInterval(() => void check(), 20 * 60_000)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisible)
      clearInterval(interval)
    }
  }, [])

  if (!available || dismissed) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="toast-in fixed left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center gap-2 rounded-2xl bg-background-surface py-1.5 pl-4 pr-1.5 text-sm text-ink shadow-lg shadow-black/40 ring-1 ring-accent/60"
      style={{ bottom: `calc(${timer ? '8.75rem' : '5.75rem'} + env(safe-area-inset-bottom))` }}
    >
      <span className="min-w-0 flex-1 font-medium">Hay una versión nueva de Shelf Life</span>
      <button
        type="button"
        onClick={() => {
          haptic()
          window.location.reload()
        }}
        className="flex min-h-11 flex-shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3 text-sm font-semibold text-primary-darker active:opacity-80"
      >
        <RefreshCw size={14} />
        Actualizar
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Más tarde"
        className="flex min-h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-lavender active:bg-primary-dark/20"
      >
        <X size={16} />
      </button>
    </div>
  )
}
