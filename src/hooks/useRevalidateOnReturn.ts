import { useEffect, useRef } from 'react'

/** Tiempo mínimo desde la última carga para revalidar al volver a la app. */
export const REVALIDATE_AFTER_MS = 5 * 60 * 1000

/**
 * Vuelve a pedir los datos en silencio cuando la app vuelve a verse tras un
 * rato en segundo plano, así lo hecho desde otro dispositivo aparece sin cerrar
 * la PWA. `ready` indica si hay sesión y datos cargados (si no, la carga
 * inicial ya se ocupa); `refetch` no muestra esqueletos porque `hasLoaded` ya
 * está en `true`.
 */
export function useRevalidateOnReturn(refetch: () => Promise<void>, ready: () => boolean) {
  const lastRef = useRef(Date.now())

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      if (!ready() || Date.now() - lastRef.current < REVALIDATE_AFTER_MS) return
      lastRef.current = Date.now()
      void refetch()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refetch, ready])
}
