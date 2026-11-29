import { Ban, Bookmark, Gamepad2, Layers, Pause, Trophy, type LucideIcon } from 'lucide-react'
import type { ItemStatus } from '../types/item'

/** Orden "de vida" de un juego: se desea, se tiene, se juega, se termina. */
export const statuses: ItemStatus[] = [
  'wishlist',
  'planned',
  'in_progress',
  'paused',
  'completed',
  'dropped',
]

export const statusLabels: Record<ItemStatus, string> = {
  wishlist: 'Deseado',
  planned: 'Pendiente',
  in_progress: 'Jugando',
  completed: 'Completado',
  dropped: 'Abandonado',
  paused: 'En pausa',
}

export const statusColors: Record<ItemStatus, string> = {
  wishlist: 'bg-warning/15 text-warning ring-1 ring-warning/40',
  planned: 'bg-primary-dark/40 text-lavender',
  in_progress: 'bg-accent text-primary-darker',
  // Completado y En pausa tienen tokens propios: cada tema decide su color
  // (en Juegos, verde y azul apagado; en el resto, los de antes).
  completed: 'bg-status-completed text-on-status-completed',
  dropped: 'bg-background-surface text-lavender ring-1 ring-primary-dark',
  paused: 'bg-status-paused text-on-status-paused',
}

export const statusIcons: Record<ItemStatus, LucideIcon> = {
  wishlist: Bookmark,
  planned: Layers,
  in_progress: Gamepad2,
  completed: Trophy,
  dropped: Ban,
  paused: Pause,
}

/** Estados en los que tiene sentido mostrar precios de tiendas. */
export function showsDeals(status: ItemStatus) {
  return status === 'wishlist' || status === 'planned'
}
