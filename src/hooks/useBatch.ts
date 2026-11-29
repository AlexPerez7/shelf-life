import { useCallback, useState } from 'react'

/** Elementos por tanda en las cuadrículas largas: cientos de portadas a la vez traban el teléfono. */
export const BATCH = 60

/**
 * Cuántos elementos se muestran y cómo pedir otra tanda (con `components/ShowMore.tsx`).
 * `resetKey` describe lo que se está viendo (filtro, búsqueda, orden): al cambiar,
 * se vuelve a la primera tanda en vez de seguir dibujando las que se habían abierto.
 */
export function useBatch(resetKey = '', size = BATCH) {
  const [state, setState] = useState({ key: resetKey, limit: size })
  const limit = state.key === resetKey ? state.limit : size
  const more = useCallback(
    () => setState((s) => ({ key: resetKey, limit: (s.key === resetKey ? s.limit : size) + size })),
    [resetKey, size]
  )
  return { limit, more }
}
