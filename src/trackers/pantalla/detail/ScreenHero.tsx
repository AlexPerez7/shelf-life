import { useState } from 'react'
import { ArrowLeft, MoreVertical } from 'lucide-react'
import { GameThumb } from '../../../components/GameThumb'
import { sizedCover } from '../../../lib/images'
import { mediaTypeIcons, mediaTypeLabels } from '../../../lib/media'
import type { Item } from '../../../types/item'

interface ScreenHeroProps {
  item: Item
  /** Año, duración y demás datos sueltos, ya armados. */
  facts: string[]
  onBack: () => void
  onEdit: () => void
  onChangeCover: () => void
  onDelete: () => void
}

/**
 * Portada: el póster a la izquierda sobre su propio fondo difuminado, como la
 * cabecera de las apps de streaming, con el botón de volver y el menú.
 */
export function ScreenHero({ item: current, facts, onBack, onEdit, onChangeCover, onDelete }: ScreenHeroProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const type = current.media_type as keyof typeof mediaTypeIcons
  const TypeIcon = mediaTypeIcons[type]

  return (
    <div
      className="relative w-full overflow-hidden"
      style={{ paddingTop: 'calc(4.5rem + env(safe-area-inset-top))' }}
    >
      {current.cover_url && (
        <img
          src={sizedCover(current.cover_url, 'thumb') ?? undefined}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full scale-125 object-cover opacity-40 blur-2xl"
        />
      )}
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(to top, var(--color-background) 10%, transparent 90%)' }}
      />

      <div className="relative mx-auto flex max-w-md items-end gap-4 px-4 pb-2 md:max-w-xl">
        <button
          type="button"
          onClick={onChangeCover}
          aria-label="Cambiar portada"
          className="block transition-transform active:scale-[0.98] aspect-[2/3] w-32 shrink-0 overflow-hidden rounded-xl bg-primary-dark/30 shadow-2xl shadow-black/60 ring-1 ring-white/10 md:w-40"
        >
          <GameThumb
            src={current.cover_url}
            alt={current.title}
            eager
            className="h-full w-full object-cover"
            placeholderClassName="text-5xl"
            icon={TypeIcon}
          />
        </button>
        <div className="min-w-0 pb-1">
          <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-accent">
            <TypeIcon size={13} /> {mediaTypeLabels[type]}
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-extrabold tracking-tight leading-tight text-ink">{current.title}</h1>
          {current.metadata.original_title && (
            <p className="mt-0.5 text-xs italic text-lavender">{current.metadata.original_title}</p>
          )}
          {facts.length > 0 && <p className="mt-1 text-sm text-lavender">{facts.join(' · ')}</p>}
        </div>
      </div>

      {/* Volver y menú (editar, eliminar). */}
      <div
        className="absolute inset-x-4 flex items-start justify-between"
        style={{ top: 'calc(1rem + env(safe-area-inset-top))' }}
      >
        <button
          onClick={onBack}
          aria-label="Volver"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-background/70 text-ink backdrop-blur"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="relative">
          <button
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Más opciones"
            aria-expanded={menuOpen}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-background/70 text-ink backdrop-blur"
          >
            <MoreVertical size={20} />
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 z-20 mt-2 w-48 rounded-xl bg-background-surface p-1 shadow-lg ring-1 ring-primary-dark/40">
                <button
                  onClick={() => {
                    setMenuOpen(false)
                    onEdit()
                  }}
                  className="w-full rounded-lg px-3 py-3 text-left text-sm font-medium text-ink active:bg-primary-dark/30"
                >
                  Editar datos
                </button>
                <button
                  onClick={() => {
                    setMenuOpen(false)
                    onChangeCover()
                  }}
                  className="w-full rounded-lg px-3 py-3 text-left text-sm font-medium text-ink active:bg-primary-dark/30"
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
