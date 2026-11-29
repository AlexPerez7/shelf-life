import { Library } from 'lucide-react'
import { SectionCard } from '../../../components/SectionCard'
import type { Item } from '../../../types/item'

/** Datos de la edición (editorial, páginas, ISBN) y el acceso para elegir otra. */
export function EditionCard({ item: current, onPick }: { item: Item; onPick: () => void }) {
  return (
    <SectionCard
      icon={Library}
      title="Edición"
      action={
        <button
          type="button"
          onClick={() => onPick()}
          className="-mr-2 flex min-h-11 items-center rounded-full px-3 text-sm font-medium text-accent active:bg-primary-dark/10"
        >
          Elegir edición
        </button>
      }
    >
      {current.metadata.publisher || current.metadata.isbn || current.metadata.original_title ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {current.metadata.publisher && (
            <>
              <dt className="text-lavender">Editorial</dt>
              <dd className="text-ink">{current.metadata.publisher}</dd>
            </>
          )}
          {current.progress_total != null && (
            <>
              <dt className="text-lavender">Páginas</dt>
              <dd className="tabular-nums text-ink">{current.progress_total}</dd>
            </>
          )}
          {current.metadata.isbn && (
            <>
              <dt className="text-lavender">ISBN</dt>
              <dd className="tabular-nums text-ink">{current.metadata.isbn}</dd>
            </>
          )}
          {current.metadata.original_title && (
            <>
              <dt className="text-lavender">Título original</dt>
              <dd className="italic text-ink">{current.metadata.original_title}</dd>
            </>
          )}
        </dl>
      ) : (
        <p className="text-sm text-lavender">
          Sin datos de la edición. Elige la tuya para completar las páginas, el ISBN y la editorial.
        </p>
      )}
    </SectionCard>
  )
}
