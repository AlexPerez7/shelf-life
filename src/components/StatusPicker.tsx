import { statuses, statusColors, statusLabel } from '../lib/media'
import type { ItemStatus, MediaType } from '../types/item'

interface StatusPickerProps {
  mediaType: MediaType
  value: ItemStatus
  onChange: (value: ItemStatus) => void
}

export function StatusPicker({ mediaType, value, onChange }: StatusPickerProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {statuses.map((s) => {
        const active = s === value
        return (
          <button
            key={s}
            type="button"
            onClick={() => onChange(s)}
            className={`rounded-full px-3 py-1.5 text-sm transition-opacity ${
              active
                ? statusColors[s]
                : 'bg-slate-900 text-slate-500 ring-1 ring-slate-800'
            }`}
          >
            {statusLabel(mediaType, s)}
          </button>
        )
      })}
    </div>
  )
}
