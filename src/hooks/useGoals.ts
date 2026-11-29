import { useCallback } from 'react'
import { ensureSession, supabase } from '../lib/supabaseClient'
import { getEntry } from '../lib/queryCache'
import type { Goal, GoalKind } from '../lib/goals'
import type { TrackerId } from '../trackers/trackers'
import { useCachedQuery } from './useCachedQuery'

// Metas por año: se pintan al instante desde la cache y se revalidan al montar.
type GoalsState = { goals: Goal[]; available: boolean | null; pages: boolean }
const EMPTY: GoalsState = { goals: [], available: null, pages: false }
const goalsKey = (year: number) => `goals:${year}`

/**
 * Metas de un año. `available` es falso si la tabla `goals` todavía no existe
 * (migración 0012 sin aplicar) o no se pudo leer: la UI de metas se oculta.
 * `pages` es falso si falta la migración 0014 (la meta de páginas).
 */
export function useGoals(year: number) {
  const { data, setData } = useCachedQuery<GoalsState>(goalsKey(year), async () => {
    await ensureSession()
    const withKind = await supabase.from('goals').select('tracker, year, target, kind').eq('year', year)
    let rows: unknown = withKind.data
    let ok = !withKind.error
    // Sin la migración 0014 no existe `kind`: se leen las metas de siempre.
    if (withKind.error) {
      const legacy = await supabase.from('goals').select('tracker, year, target').eq('year', year)
      rows = legacy.data
      ok = !legacy.error
    }
    const pages = !withKind.error
    const goals = ((rows as (Omit<Goal, 'kind'> & { kind?: GoalKind })[] | null) ?? []).map((g) => ({
      ...g,
      kind: g.kind ?? ('items' as GoalKind),
    }))
    return { goals: ok ? goals : [], available: ok, pages: ok && pages }
  })
  const state = data ?? EMPTY

  /** Guarda la meta de un tracker (de libros leídos o de páginas); `null` la quita. */
  const setGoal = useCallback(
    async (tracker: TrackerId, target: number | null, kind: GoalKind = 'items') => {
      const current = getEntry<GoalsState>(goalsKey(year))?.data
      const hasKind = current?.pages ?? false
      const others = (current?.goals ?? []).filter((g) => !(g.tracker === tracker && g.kind === kind))
      let goals: Goal[]
      if (target == null) {
        let query = supabase.from('goals').delete().eq('tracker', tracker).eq('year', year)
        if (hasKind) query = query.eq('kind', kind)
        const { error } = await query
        if (error) throw error
        goals = others
      } else {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (!user) throw new Error('No hay sesión activa')
        const { data, error } = await supabase
          .from('goals')
          .upsert(
            {
              user_id: user.id,
              tracker,
              year,
              target,
              ...(hasKind ? { kind } : {}),
              updated_at: new Date().toISOString(),
            },
            { onConflict: hasKind ? 'user_id,tracker,year,kind' : 'user_id,tracker,year' }
          )
          .select(hasKind ? 'tracker, year, target, kind' : 'tracker, year, target')
          .single()
        if (error) throw error
        goals = [...others, { ...(data as unknown as Goal), kind }]
      }
      setData(() => ({ goals, available: true, pages: hasKind }))
    },
    [year, setData]
  )

  return { goals: state.goals, available: state.available, pagesAvailable: state.pages, setGoal }
}
