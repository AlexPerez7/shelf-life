import { useCallback, useEffect, useState } from 'react'
import { supabase, ensureSession } from '../lib/supabaseClient'
import type { ActivityEntry } from '../types/item'

/** Registro de actividad de un ítem (sesiones de juego, por ahora). */
export function useActivity(itemId: string | undefined) {
  const [entries, setEntries] = useState<ActivityEntry[]>([])
  const [loading, setLoading] = useState(true)

  const fetchEntries = useCallback(async () => {
    if (!itemId) return
    setLoading(true)
    await ensureSession()
    const { data, error } = await supabase
      .from('activity_log')
      .select('*')
      .eq('item_id', itemId)
      .order('occurred_at', { ascending: false })

    if (!error) setEntries(data as ActivityEntry[])
    setLoading(false)
  }, [itemId])

  useEffect(() => {
    fetchEntries()
  }, [fetchEntries])

  const addEntry = useCallback(
    async (entry: { durationMinutes: number; occurredAt: string; notes?: string }) => {
      if (!itemId) return
      const { data, error } = await supabase
        .from('activity_log')
        .insert({
          item_id: itemId,
          duration_minutes: entry.durationMinutes,
          occurred_at: entry.occurredAt,
          notes: entry.notes || null,
        })
        .select()
        .single()

      if (error) throw error
      setEntries((prev) => [data as ActivityEntry, ...prev])
      return data as ActivityEntry
    },
    [itemId]
  )

  const deleteEntry = useCallback(async (id: string) => {
    const { error } = await supabase.from('activity_log').delete().eq('id', id)
    if (error) throw error
    setEntries((prev) => prev.filter((e) => e.id !== id))
  }, [])

  return { entries, loading, addEntry, deleteEntry, refetch: fetchEntries }
}
