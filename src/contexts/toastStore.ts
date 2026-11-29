import { createContext, useContext } from 'react'

export type ToastKind = 'success' | 'error'

export interface ToastAction {
  label: string
  onClick: () => void
}

export interface Toast {
  id: number
  kind: ToastKind
  message: string
  action?: ToastAction
}

export interface ToastContextValue {
  showToast: (
    message: string,
    options?: { kind?: ToastKind; action?: ToastAction; duration?: number }
  ) => void
  /** Atajo para mostrar el mensaje de un error capturado. */
  showError: (err: unknown, fallback?: string) => void
}

export const ToastContext = createContext<ToastContextValue | null>(null)

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast debe usarse dentro de <ToastProvider>')
  return ctx
}
