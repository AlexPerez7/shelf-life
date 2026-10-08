import { TagList } from './TagList'
import { CoverImage } from './CoverImage'
import { mediaConfig, minutesToHours, statusColors, statusLabel } from '../lib/media'
import type { Item } from '../types/item'

interface ItemCardProps {
  item: Item
  onClick?: (item: Item) => void
}

export function ItemCard({ item, onClick }: ItemCardProps) {
  const platforms = item.metadata.platforms ?? []

  return (
    <button
      onClick={() => onClick?.(item)}
      className="flex w-full items-center gap-3 rounded-lg bg-slate-900 p-3 text-left shadow-sm ring-1 ring-slate-800 active:scale-[0.99]"
    >
      <div className="h-20 w-14 flex-shrink-0 overflow-hidden rounded bg-slate-800">
        <CoverImage
          src={item.cover_url}
          alt={item.title}
          placeholder={mediaConfig[item.media_type].icon}
          className="h-full w-full object-cover"
          placeholderClassName="text-2xl"
        />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-slate-100">{item.title}</p>
        {item.media_type === 'game' &&
          (platforms.length > 0 ? (
            <div className="mt-0.5">
              <TagList tags={platforms} />
            </div>
          ) : (
            <p className="text-sm text-slate-400">Sin plataforma</p>
          ))}
        <div className="mt-1 flex items-center gap-2">
          <span className={`rounded-full px-2 py-0.5 text-xs ${statusColors[item.status]}`}>
            {statusLabel(item.media_type, item.status)}
          </span>
          {item.media_type === 'game' && (
            <span className="text-xs text-slate-500">
              {minutesToHours(item.time_spent_minutes)}h
            </span>
          )}
        </div>
      </div>
    </button>
  )
}
