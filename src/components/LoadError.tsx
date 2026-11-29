import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { haptic } from '../lib/haptics'

/** Aviso de que falló la carga de una biblioteca, con botón para reintentar. */
export default function LoadError({ message, onRetry }: { message: string; onRetry: () => Promise<void> }) {
  const [retrying, setRetrying] = useState(false)

  async function retry() {
    haptic()
    setRetrying(true)
    try {
      await onRetry()
    } finally {
      setRetrying(false)
    }
  }

  return (
    <div role="alert" className="mb-3 flex items-center gap-3 rounded-xl bg-error/10 px-3 py-2 text-sm text-error">
      <p className="min-w-0 flex-1">{message}</p>
      <button
        type="button"
        onClick={retry}
        disabled={retrying}
        className="flex min-h-11 flex-shrink-0 items-center gap-1.5 rounded-full px-3 font-medium active:bg-error/10 disabled:opacity-50"
      >
        <RefreshCw size={16} className={retrying ? 'animate-spin' : ''} aria-hidden />
        Reintentar
      </button>
    </div>
  )
}
