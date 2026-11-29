import { createContext, useContext } from 'react'
import type { GameList } from '../types/game'

export interface ListsContextValue {
  lists: GameList[]
  loading: boolean
  createList: (name: string) => Promise<GameList>
  deleteList: (id: string) => Promise<void>
  updateList: (id: string, changes: Partial<Pick<GameList, 'name' | 'is_public'>>) => Promise<GameList>
  refetch: () => Promise<void>
}

export const ListsContext = createContext<ListsContextValue | null>(null)

export function useLists() {
  const ctx = useContext(ListsContext)
  if (!ctx) throw new Error('useLists debe usarse dentro de <ListsProvider>')
  return ctx
}
