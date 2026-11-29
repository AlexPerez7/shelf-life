import { StickyNote } from 'lucide-react'
import { SectionCard } from '../../../components/SectionCard'
import { BlurTextarea } from '../../../components/BlurTextarea'
import { DetailGate } from '../../../components/DetailGate'
import { mediaSections } from '../../../lib/media'
import type { Item, ItemWrite } from '../../../types/item'
import { inputClass } from './shared'

const section = mediaSections.libros

/** Notas y reseña: no vienen en la lista, así que esperan a que llegue el detalle. */
export function NotesCard({
  item: current,
  detail,
  save,
}: {
  item: Item
  detail: { ready: boolean; failed: boolean }
  save: (changes: ItemWrite, message?: string) => void
}) {
  return (
    <SectionCard icon={StickyNote} title="Notas y reseña">
      <DetailGate ready={detail.ready} failed={detail.failed}>
      <div className="flex flex-col gap-3">
        <label className="block">
          <span className="mb-1 block text-xs text-lavender">Notas</span>
          <BlurTextarea
            value={current.notes}
            onSave={(notes) => save({ notes })}
            rows={3}
            placeholder={section.notesPlaceholder}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-lavender">Reseña</span>
          <BlurTextarea
            value={current.review}
            onSave={(review) => save({ review }, 'Reseña guardada')}
            rows={4}
            placeholder="Qué te pareció..."
            className={`font-book ${inputClass}`}
          />
        </label>
      </div>
      </DetailGate>
    </SectionCard>
  )
}
