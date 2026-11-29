import { useEffect, useRef } from 'react'

/**
 * Final de una lista por tandas (no se ve si no queda nada): la siguiente tanda
 * se carga sola al acercarse al final; el botón queda por si el navegador no
 * soporta `IntersectionObserver`. Ver `hooks/useBatch.ts`.
 */
export function ShowMore({ remaining, onClick }: { remaining: number; onClick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  const clickRef = useRef(onClick)
  useEffect(() => {
    clickRef.current = onClick
  })
  // `remaining` cambia al cargar una tanda: se vuelve a observar, así sigue cargando si el final aún se ve.
  useEffect(() => {
    const el = ref.current
    if (!el || remaining <= 0 || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) clickRef.current()
      },
      { rootMargin: '600px 0px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [remaining])

  if (remaining <= 0) return null
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className="mx-auto mt-4 flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-accent active:bg-primary-dark/15"
    >
      Mostrar más ({remaining})
    </button>
  )
}
