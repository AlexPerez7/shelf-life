import { useState } from 'react'
import { ArrowLeft, BookOpen, MoreVertical } from 'lucide-react'
import { GameThumb } from '../../../components/GameThumb'
import { sizedCover } from '../../../lib/images'
import type { Item } from '../../../types/item'

interface BookHeroProps {
  item: Item
  onBack: () => void
  onEdit: () => void
  onChangeCover: () => void
  onDelete: () => void
}

/**
 * La portada centrada sobre sí misma difuminada (recortarla a todo el ancho
 * cortaría el título y el autor impresos en la tapa), con el botón de volver y
 * el menú.
 */
export function BookHero({ item: current, onBack, onEdit, onChangeCover, onDelete }: BookHeroProps) {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div
      className="relative w-full overflow-hidden pb-5"
      style={{ paddingTop: 'calc(4.5rem + env(safe-area-inset-top))' }}
    >
      {current.cover_url && (
        <img
          src={sizedCover(current.cover_url, 'thumb') ?? undefined}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full scale-125 object-cover opacity-50 blur-2xl"
        />
      )}
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(to top, var(--color-background) 5%, transparent 85%)' }}
      />
      <button
        type="button"
        onClick={onChangeCover}
        aria-label="Cambiar portada"
        className="block transition-transform active:scale-[0.98] relative mx-auto aspect-[2/3] w-40 overflow-hidden rounded-[4px] bg-primary-dark/20 shadow-[0_18px_30px_-8px_rgba(42,38,32,0.55)] md:w-48"
      >
        <GameThumb
          src={current.cover_url}
          alt={current.title}
          eager
          className="h-full w-full object-cover"
          placeholderClassName="text-5xl"
          icon={BookOpen}
        />
        {/* Lomo: una sombra fina a la izquierda, como un libro de verdad. */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/25 to-transparent" />
        {!current.cover_url && (
          <span className="font-book absolute inset-x-2 bottom-3 line-clamp-4 text-center text-sm font-semibold leading-tight text-ink">
            {current.title}
          </span>
        )}
      </button>

      <div
        className="absolute inset-x-4 flex items-start justify-between"
        style={{ top: 'calc(1rem + env(safe-area-inset-top))' }}
      >
        <button
          onClick={onBack}
          aria-label="Volver"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-background/80 text-ink shadow-sm backdrop-blur"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="relative">
          <button
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Más opciones"
            aria-expanded={menuOpen}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-background/80 text-ink shadow-sm backdrop-blur"
          >
            <MoreVertical size={20} />
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 z-20 mt-2 w-48 rounded-xl bg-background-surface p-1 shadow-lg ring-1 ring-primary-dark/20">
                <button
                  onClick={() => {
                    setMenuOpen(false)
                    onEdit()
                  }}
                  className="w-full rounded-lg px-3 py-3 text-left text-sm font-medium text-ink active:bg-primary-dark/10"
                >
                  Editar datos
                </button>
                <button
                  onClick={() => {
                    setMenuOpen(false)
                    onChangeCover()
                  }}
                  className="w-full rounded-lg px-3 py-3 text-left text-sm font-medium text-ink active:bg-primary-dark/10"
                >
                  Cambiar portada
                </button>
                <button
                  onClick={() => {
                    setMenuOpen(false)
                    onDelete()
                  }}
                  className="w-full rounded-lg px-3 py-3 text-left text-sm font-medium text-error active:bg-error/10"
                >
                  Eliminar
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
