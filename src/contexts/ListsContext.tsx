import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { supabase, ensureSession } from '../lib/supabaseClient'
import type { GameList } from '../types/game'
import { ListsContext, type ListsContextValue } from './listsStore'

export function ListsProvider({ children }: { children: ReactNode }) {
  const [lists, setLists] = useState<GameList[]>([])
  const [loading, setLoading] = useState(true)
  const hasLoaded = useRef(false)

  const fetchLists = useCallback(async () => {
    if (!hasLoaded.current) setLoading(true)
    await ensureSession()
    const { data, error } = await supabase
      .from('lists')
      .select('*')
      .order('created_at', { ascending: false })

    if (!error) {
      setLists(data as GameList[])
      hasLoaded.current = true
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    // Mismo criterio que GamesContext: solo recargar en login/sesión inicial,
    // no en cada renovación de token (que en mobile ocurre al volver del
    // segundo plano).
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        hasLoaded.current = false
        setLists([])
        setLoading(false)
        return
      }
      if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') {
        setTimeout(fetchLists, 0)
      }
    })
    return () => subscription.unsubscribe()
  }, [fetchLists])

  const createList = useCallback(async (name: string) => {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) throw new Error('No hay sesión activa')

    const { data, error } = await supabase
      .from('lists')
      .insert({ name, user_id: user.id })
      .select()
      .single()

    if (error) throw error
    setLists((prev) => [data as GameList, ...prev])
    return data as GameList
  }, [])

  const deleteList = useCallback(async (id: string) => {
    const { error } = await supabase.from('lists').delete().eq('id', id)
    if (error) throw error
    setLists((prev) => prev.filter((l) => l.id !== id))
  }, [])

  const updateList = useCallback(
    async (id: string, changes: Partial<Pick<GameList, 'name' | 'is_public'>>) => {
      const { data, error } = await supabase
        .from('lists')
        .update(changes)
        .eq('id', id)
        .select()
        .single()
      if (error) throw error
      setLists((prev) => prev.map((l) => (l.id === id ? (data as GameList) : l)))
      return data as GameList
    },
    []
  )

  const value = useMemo<ListsContextValue>(
    () => ({ lists, loading, createList, deleteList, updateList, refetch: fetchLists }),
    [lists, loading, createList, deleteList, updateList, fetchLists]
  )

  return <ListsContext.Provider value={value}>{children}</ListsContext.Provider>
}
