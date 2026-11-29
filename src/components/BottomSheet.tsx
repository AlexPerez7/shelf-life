import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

interface BottomSheetProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

/** Distancia de arrastre (px) a partir de la cual soltar cierra la hoja. */
const DRAG_CLOSE_THRESHOLD = 90

/**
 * Hojas abiertas, de abajo hacia arriba. Solo la de arriba (y nada de la página
 * de atrás) es navegable con teclado o lector de pantalla: el resto se marca
 * `inert`. Una confirmación abierta sobre otra hoja es el caso común.
 */
const openSheets: HTMLElement[] = []

function syncInert() {
  const root = document.getElementById('root')
  if (root) root.inert = openSheets.length > 0
  openSheets.forEach((el, i) => {
    el.inert = i < openSheets.length - 1
  })
}

export function BottomSheet({ open, onClose, title, children }: BottomSheetProps) {
  const titleId = useId()
  const sheetRef = useRef<HTMLDivElement>(null)
  const [dragY, setDragY] = useState(0)
  const dragStart = useRef<number | null>(null)

  // onClose en una ref: si el padre pasa una función en línea (nueva en cada
  // render), el efecto de abajo no debe re-ejecutarse (re-enfocaría la hoja).
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  // Bloquear el scroll de la página de fondo y cerrar con Escape.
  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', onKey)
    // Al cerrar, el foco vuelve a lo que abrió la hoja (no al principio de la página).
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const sheet = sheetRef.current
    if (sheet) {
      openSheets.push(sheet)
      syncInert()
      sheet.focus()
    }
    return () => {
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKey)
      if (sheet) {
        openSheets.splice(openSheets.indexOf(sheet), 1)
        sheet.inert = false
        syncInert()
      }
      if (opener?.isConnected) opener.focus({ preventScroll: true })
    }
  }, [open])

  if (!open) return null

  // Deslizar hacia abajo desde la manija / título para cerrar.
  function onTouchStart(e: React.TouchEvent) {
    dragStart.current = e.touches[0].clientY
  }
  function onTouchMove(e: React.TouchEvent) {
    if (dragStart.current == null) return
    setDragY(Math.max(0, e.touches[0].clientY - dragStart.current))
  }
  function onTouchEnd() {
    if (dragY > DRAG_CLOSE_THRESHOLD) onClose()
    dragStart.current = null
    setDragY(0)
  }

  // En un portal al <body>: así el resto de la app (#root) puede quedar `inert` mientras la hoja está abierta.
  return createPortal(
    <>
      <div className="fade-in fixed inset-0 z-40 bg-black/60" onClick={onClose} />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="sheet-in fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[85dvh] max-w-lg overflow-y-auto overscroll-contain rounded-t-3xl bg-background-surface px-5 shadow-lg outline-none"
        style={{
          paddingBottom: 'calc(2rem + env(safe-area-inset-bottom))',
          transform: dragY ? `translateY(${dragY}px)` : undefined,
          transition: dragY ? 'none' : 'transform 150ms ease-out',
        }}
      >
        <div
          className="sticky top-0 z-10 -mx-5 bg-background-surface px-5 pb-3 pt-3"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-primary-dark/40" />
          <h2 id={titleId} className="pr-11 text-lg font-bold text-ink">
            {title}
          </h2>
          {/* Cerrar sin arrastrar ni tocar el fondo: lo único que funciona con un lector de pantalla. */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="absolute right-2 top-5 flex h-11 w-11 items-center justify-center rounded-full text-lavender active:bg-primary-dark/20"
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </>,
    document.body
  )
}
