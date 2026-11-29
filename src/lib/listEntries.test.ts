import { describe, expect, it } from 'vitest'
import { gameEntry, listEntries, listSummary, mediaEntry } from './listEntries'
import { makeGame, makeItem } from '../test/factories'

describe('gameEntry / mediaEntry', () => {
  it('un juego se muestra como Juego, con su estado y detalle', () => {
    const e = gameEntry(makeGame({ id: 'g1', title: 'Hades', status: 'in_progress' }))
    expect(e).toMatchObject({ id: 'g1', type: 'game', title: 'Hades', typeLabel: 'Juego' })
    expect(e.statusLabel).toBeTruthy()
    expect(e.to).toContain('g1')
  })

  it('un libro y una serie van a su propio tracker', () => {
    const book = mediaEntry(makeItem({ id: 'b1', media_type: 'book' }))
    const serie = mediaEntry(makeItem({ id: 's1', media_type: 'series' }))
    expect(book.typeLabel).toBe('Libro')
    expect(book.to).toContain('/libros')
    expect(serie.to).toContain('/pantalla')
    expect(serie.to).toContain('s1')
  })
})

describe('listEntries', () => {
  it('respeta el orden de la lista y mezcla trackers', () => {
    const g = makeGame({ id: 'g1' })
    const b = makeItem({ id: 'b1', media_type: 'book' })
    const m = makeItem({ id: 'm1', media_type: 'movie' })
    const res = listEntries(['m1', 'g1', 'b1'], [g], [b, m])
    expect(res.map((e) => e.id)).toEqual(['m1', 'g1', 'b1'])
  })

  it('omite ids que ya no existen (borrados o en la papelera)', () => {
    const b = makeItem({ id: 'b1' })
    expect(listEntries(['x', 'b1', 'y'], [], [b]).map((e) => e.id)).toEqual(['b1'])
  })

  it('lista vacía o sin datos da vacío', () => {
    expect(listEntries([], [makeGame()], [makeItem()])).toEqual([])
    expect(listEntries(['a'], [], [])).toEqual([])
  })
})

describe('listSummary', () => {
  it('vacía', () => {
    expect(listSummary([])).toBe('Vacía')
  })

  it('singular y plural, en orden de aparición', () => {
    const types = ['game', 'game', 'game', 'movie', 'movie', 'book'] as const
    expect(listSummary(types.map((type) => ({ type })))).toBe('3 juegos · 2 películas · 1 libro')
    expect(listSummary([{ type: 'anime' }, { type: 'anime' }])).toBe('2 anime')
    expect(listSummary([{ type: 'series' }])).toBe('1 serie')
  })
})
