import { useEffect, useState } from 'react'

/** Si el dispositivo tiene conexión; se actualiza al perderla o recuperarla. */
export function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}

/** Aclaración para lo que no se puede hacer sin señal (título del botón y texto de ayuda). */
export const NEEDS_CONNECTION = 'Necesita conexión'
