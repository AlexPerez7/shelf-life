import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { normalizeSearch } from '../lib/text'

const URL_DELAY_MS = 300

/**
 * Buscador de una biblioteca. El texto del input vive en estado local (escribir
 * no navega ni redibuja el tracker entero) y se copia a la URL con debounce,
 * así se conserva al volver de un detalle. `query` es el valor diferido para
 * filtrar: el input responde primero y la lista se pone al día después.
 *
 * `urlValue` es lo que dice la URL y `commit` la escribe; si la URL cambia por
 * otro lado (ej. "Limpiar filtros"), el input la sigue.
 */
export function useLibrarySearch(urlValue: string, commit: (value: string) => void) {
  const [text, setText] = useState(urlValue)
  const [seenUrl, setSeenUrl] = useState(urlValue)
  // Lo último que escribimos nosotros en la URL: lo distingue de un cambio externo.
  const [pushed, setPushed] = useState(urlValue)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const commitRef = useRef(commit)
  useEffect(() => {
    commitRef.current = commit
  })

  // Cambio externo de la URL (no el que escribimos nosotros): el input lo sigue.
  if (urlValue !== seenUrl) {
    setSeenUrl(urlValue)
    if (urlValue !== pushed) {
      setPushed(urlValue)
      setText(urlValue)
    }
  }
  // ...y lo que se estaba por escribir ya no vale.
  const pushedRef = useRef(pushed)
  useEffect(() => {
    pushedRef.current = pushed
  }, [pushed])
  useEffect(() => {
    if (urlValue !== pushedRef.current && timer.current) {
      clearTimeout(timer.current)
      timer.current = null
    }
  }, [urlValue])

  const push = useCallback((value: string) => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setPushed(value)
    commitRef.current(value)
  }, [])

  const change = useCallback(
    (value: string) => {
      setText(value)
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => push(value), URL_DELAY_MS)
    },
    [push]
  )

  /** Borrar de una vez (botón de la X, cerrar la búsqueda): sin esperar el debounce. */
  const clear = useCallback(() => {
    setText('')
    push('')
  }, [push])

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    []
  )

  const query = useDeferredValue(text)
  return { text, query, change, clear }
}

/**
 * Texto normalizado de cada ítem, calculado una vez por cambio de la
 * biblioteca (no en cada tecla). Varios campos se unen con salto de línea, que
 * una consulta normalizada nunca contiene.
 */
export function useSearchIndex<T extends { id: string }>(items: T[], textOf: (item: T) => string[]) {
  // `textOf` es una función de módulo en cada tracker: no entra en las dependencias.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => new Map(items.map((i) => [i.id, normalizeSearch(textOf(i).join('\n'))])), [items])
}

/** ¿El ítem coincide con la consulta ya normalizada? Consulta vacía: todo coincide. */
export function matchesIndex(index: Map<string, string>, id: string, normalizedQuery: string) {
  return normalizedQuery === '' || (index.get(id) ?? '').includes(normalizedQuery)
}
