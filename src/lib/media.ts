import type { Item, ItemStatus, MediaType } from '../types/item'

export const statuses: ItemStatus[] = [
  'planned',
  'in_progress',
  'completed',
  'dropped',
  'paused',
]

export const statusColors: Record<ItemStatus, string> = {
  planned: 'bg-slate-700 text-slate-200',
  in_progress: 'bg-emerald-700 text-emerald-100',
  completed: 'bg-blue-700 text-blue-100',
  dropped: 'bg-red-800 text-red-100',
  paused: 'bg-amber-700 text-amber-100',
}

interface MediaConfig {
  label: string
  icon: string
  statusLabels: Record<ItemStatus, string>
  /** Textos del diario. */
  startedText: string
  finishedText: string
  activityText: string
}

export const mediaConfig: Record<MediaType, MediaConfig> = {
  game: {
    label: 'Juego',
    icon: '🎮',
    statusLabels: {
      planned: 'Pendiente',
      in_progress: 'Jugando',
      completed: 'Completado',
      dropped: 'Abandonado',
      paused: 'En pausa',
    },
    startedText: 'Empezaste a jugar',
    finishedText: 'Completaste',
    activityText: 'Jugaste',
  },
  movie: {
    label: 'Película',
    icon: '🎬',
    statusLabels: {
      planned: 'Pendiente',
      in_progress: 'Viendo',
      completed: 'Vista',
      dropped: 'Abandonada',
      paused: 'En pausa',
    },
    startedText: 'Empezaste a ver',
    finishedText: 'Viste',
    activityText: 'Viste',
  },
  series: {
    label: 'Serie',
    icon: '📺',
    statusLabels: {
      planned: 'Pendiente',
      in_progress: 'Viendo',
      completed: 'Terminada',
      dropped: 'Abandonada',
      paused: 'En pausa',
    },
    startedText: 'Empezaste a ver',
    finishedText: 'Terminaste',
    activityText: 'Viste',
  },
  anime: {
    label: 'Anime',
    icon: '🍥',
    statusLabels: {
      planned: 'Pendiente',
      in_progress: 'Viendo',
      completed: 'Terminado',
      dropped: 'Abandonado',
      paused: 'En pausa',
    },
    startedText: 'Empezaste a ver',
    finishedText: 'Terminaste',
    activityText: 'Viste',
  },
  book: {
    label: 'Libro',
    icon: '📚',
    statusLabels: {
      planned: 'Pendiente',
      in_progress: 'Leyendo',
      completed: 'Leído',
      dropped: 'Abandonado',
      paused: 'En pausa',
    },
    startedText: 'Empezaste a leer',
    finishedText: 'Terminaste',
    activityText: 'Leíste',
  },
}

export function statusLabel(mediaType: MediaType, status: ItemStatus) {
  return mediaConfig[mediaType].statusLabels[status]
}

/** Ruta del detalle de un ítem. Por ahora solo existe la sección de juegos. */
export function itemPath(item: Pick<Item, 'id' | 'media_type'>) {
  return `/games/${item.id}`
}

/** Año de lanzamiento. Se lee del string para no correrlo por zona horaria. */
export function releaseYear(item: Pick<Item, 'release_date'>) {
  return item.release_date ? item.release_date.slice(0, 4) : null
}

/** Minutos -> horas con un decimal (7.5). */
export function minutesToHours(minutes: number) {
  return Math.round((minutes / 60) * 10) / 10
}
