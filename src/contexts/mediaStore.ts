import { createContext, useContext, useMemo } from 'react'
import type { Item, ItemWrite } from '../types/item'

interface Activity {
  duration_minutes?: number | null
  progress_delta?: number | null
}

/** Lo que cambia con los datos: quien lo lee se vuelve a dibujar cuando cambian. */
export interface MediaData {
  /** Todo lo que no es juego (películas, series, anime; después libros). */
  items: Item[]
  loading: boolean
  error: string | null
  /** ¿La base tiene papelera (migración 0015)? Entonces los libros se mandan a ella en vez de borrarse. */
  trashAvailable: boolean
  /** Cambios hechos sin conexión que todavía no llegaron a la base. */
  pendingCount: number
  /** Un cambio pendiente que la base rechazó al reintentar. */
  syncError: { message: string; at: number } | null
}

/** Funciones estables: quien solo escribe (`useMediaActions`) no se redibuja cuando cambian los datos. */
export interface MediaActions {
  addItem: (item: ItemWrite & Pick<Item, 'media_type' | 'title'>) => Promise<Item>
  /**
   * Alta en lote (importaciones): un insert cada 200, avisando el avance.
   * Acepta `created_at` para conservar la fecha en que se agregó en otra app.
   */
  addItems: (
    items: (ItemWrite & Pick<Item, 'media_type' | 'title'> & { created_at?: string })[],
    onProgress?: (done: number) => void
  ) => Promise<Item[]>
  updateItem: (id: string, changes: ItemWrite) => Promise<Item>
  /** Borra para siempre (y sus actividades). Los libros van antes a la papelera: ver `trashItem`. */
  deleteItem: (id: string) => Promise<void>
  /** Manda un libro a la papelera: sale del librero, de las listas y de las estadísticas hasta restaurarlo. */
  trashItem: (id: string) => Promise<void>
  /** Saca un ítem de la papelera y lo devuelve al librero. */
  restoreItem: (id: string) => Promise<Item>
  /**
   * Las listas no traen la sinopsis, las notas ni la reseña (ver `lib/itemDetail.ts`):
   * el detalle las pide con esto al abrirse. Falla sin conexión.
   */
  loadDetail: (id: string) => Promise<void>
  /**
   * Registra actividad (película vista, episodios) en `activity_log` y aplica
   * `changes` al ítem. El tiempo invertido lo suma el trigger de la DB; el
   * update posterior devuelve la fila ya con ese tiempo.
   */
  logActivity: (id: string, activity: Activity, changes: ItemWrite) => Promise<Item>
  /** Vuelve a pedir la biblioteca (el botón Reintentar de un error de carga). */
  refetch: () => Promise<void>
  /** Intenta mandar ya lo pendiente; devuelve cuántos cambios quedan. */
  flushPending: () => Promise<number>
  /** Descarta lo pendiente (al cerrar sesión). */
  discardPending: () => void
}

export type MediaContextValue = MediaData & MediaActions

export const MediaDataContext = createContext<MediaData | null>(null)
export const MediaActionsContext = createContext<MediaActions | null>(null)

/** Solo las funciones (estables): no se redibuja cuando cambian los datos. */
export function useMediaActions() {
  const ctx = useContext(MediaActionsContext)
  if (!ctx) throw new Error('useMediaActions debe usarse dentro de <MediaProvider>')
  return ctx
}

/** Datos y funciones juntos. Quien solo escribe usa `useMediaActions`. */
export function useMedia(): MediaContextValue {
  const data = useContext(MediaDataContext)
  const actions = useContext(MediaActionsContext)
  if (!data || !actions) throw new Error('useMedia debe usarse dentro de <MediaProvider>')
  return useMemo(() => ({ ...data, ...actions }), [data, actions])
}
