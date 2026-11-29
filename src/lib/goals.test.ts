import { describe, expect, it } from 'vitest'
import { goalDone, goalPace } from './goals'
import type { Goal } from './goals'
import { makeGame, makeItem } from '../test/factories'

describe('goalDone', () => {
  it('juegos: cuenta los completados con fecha de fin en el año', () => {
    const games = [
      makeGame({ status: 'completado', date_finished: '2026-03-01' }),
      makeGame({ status: 'completado', date_finished: '2026-12-31' }),
      makeGame({ status: 'completado', date_finished: '2025-12-31' }),
      makeGame({ status: 'completado', date_finished: null }),
      makeGame({ status: 'jugando', date_finished: '2026-05-01' }),
    ]
    expect(goalDone('juegos', 2026, games, [])).toBe(2)
  })

  it('libros: cuenta solo libros, y una relectura suma en su año', () => {
    const items = [
      makeItem({ media_type: 'book', status: 'completed', date_finished: '2026-02-10' }),
      makeItem({
        media_type: 'book',
        status: 'in_progress',
        metadata: { readings: [{ started: '2025-12-01', finished: '2026-01-05' }] },
      }),
      makeItem({ media_type: 'book', status: 'completed', date_finished: '2025-02-10' }),
      makeItem({ media_type: 'movie', status: 'completed', date_finished: '2026-02-10' }),
    ]
    expect(goalDone('libros', 2026, [], items)).toBe(2)
  })

  it('pantalla: cuenta películas, series y anime, no libros ni juegos', () => {
    const items = [
      makeItem({ media_type: 'movie', status: 'completed', date_finished: '2026-02-10' }),
      makeItem({ media_type: 'series', status: 'completed', date_finished: '2026-04-10' }),
      makeItem({ media_type: 'anime', status: 'completed', date_finished: '2026-06-10' }),
      makeItem({ media_type: 'book', status: 'completed', date_finished: '2026-02-10' }),
      makeItem({ media_type: 'game', status: 'completed', date_finished: '2026-02-10' }),
    ]
    expect(goalDone('pantalla', 2026, [], items)).toBe(3)
  })
})

describe('goalPace', () => {
  const goal: Goal = { tracker: 'libros', year: 2026, target: 12, kind: 'items' }

  it('adelantado: positivo', () => {
    // A mitad de año se esperan ~6; con 9 va 3 adelantado.
    expect(goalPace(goal, 9, new Date(2026, 6, 2))).toBe(3)
  })

  it('atrasado: negativo', () => {
    expect(goalPace(goal, 2, new Date(2026, 6, 2))).toBeLessThan(0)
  })

  it('al día (redondea hacia abajo)', () => {
    expect(goalPace(goal, 6, new Date(2026, 6, 2))).toBe(0)
  })

  it('sin ritmo si no es el año en curso', () => {
    expect(goalPace(goal, 5, new Date(2027, 0, 10))).toBeNull()
    expect(goalPace(goal, 5, new Date(2025, 11, 31))).toBeNull()
  })
})
