import type { Item } from '../../../types/item'

export const inputClass =
  'w-full rounded-xl bg-background px-3 py-2.5 text-sm text-ink ring-1 ring-primary-dark/25 focus:outline-none focus:ring-2 focus:ring-primary'

/** Minutos por página, si hay suficiente lectura registrada para estimarlo. */
export function minutesPerPage(item: Item) {
  return item.time_spent_minutes > 0 && item.progress >= 10 ? item.time_spent_minutes / item.progress : null
}
