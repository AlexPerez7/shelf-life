import { Calendar, Clock } from 'lucide-react'
import { SectionCard } from '../../../components/SectionCard'
import { StarRating } from '../../../components/StarRating'
import { formatMinutes } from '../../../lib/media'
import type { Item, ItemWrite } from '../../../types/item'
import { inputClass } from './shared'

/** "Mi registro": tiempo visto, veces vista de nuevo, puntaje y fechas. */
export function RecordCard({ item: current, save }: { item: Item; save: (changes: ItemWrite) => void }) {
  return (
    <SectionCard icon={Clock} title="Mi registro">
      <div className="mb-3 grid grid-cols-2 gap-3 text-sm">
        <div>
          <p className="text-xs text-lavender">Tiempo visto</p>
          <p className="font-semibold text-ink">
            {current.time_spent_minutes > 0 ? formatMinutes(current.time_spent_minutes) : '—'}
          </p>
        </div>
        <div>
          <p className="text-xs text-lavender">Veces vista de nuevo</p>
          <p className="font-semibold text-ink">{current.replays}</p>
        </div>
      </div>
      <StarRating value={current.rating} onChange={(rating) => save({ rating })} />
      <div className="mt-3 grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 flex items-center gap-1 text-xs text-lavender">
            <Calendar size={12} /> Empecé
          </span>
          <input
            type="date"
            value={current.date_started ?? ''}
            onChange={(e) => save({ date_started: e.target.value || null })}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1 flex items-center gap-1 text-xs text-lavender">
            <Calendar size={12} /> Terminé
          </span>
          <input
            type="date"
            value={current.date_finished ?? ''}
            onChange={(e) => save({ date_finished: e.target.value || null })}
            className={inputClass}
          />
        </label>
      </div>
    </SectionCard>
  )
}
