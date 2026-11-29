import { describe, expect, it } from 'vitest'
import { buildSearchIndex, searchEntries } from './globalSearch'
import { makeGame, makeItem } from '../test/factories'

const index = buildSearchIndex(
  [
    makeGame({ id: 'g1', title: 'Hollow Knight', franchise: null }),
    makeGame({ id: 'g2', title: 'The Legend of Zelda', franchise: 'Zelda' }),
  ],
  [
    makeItem({ id: 'b1', media_type: 'book', title: 'El nombre del viento', metadata: { authors: ['Patrick Rothfuss'] } }),
    makeItem({ id: 'm1', media_type: 'movie', title: 'Amélie', metadata: { original_title: 'Le Fabuleux Destin' } }),
    makeItem({ id: 's1', media_type: 'series', title: 'Knight Rider' }),
  ]
)
const ids = (q: string) => searchEntries(index, q).map((e) => e.id)

describe('searchEntries', () => {
  it('busca en todos los trackers a la vez', () => {
    expect(ids('knight').sort()).toEqual(['g1', 's1'])
  })

  it('ignora mayúsculas, tildes y espacios repetidos', () => {
    expect(ids('  AMELIE ')).toEqual(['m1'])
    expect(ids('el   nombre')).toEqual(['b1'])
  })

  it('encuentra por autor, título original y saga', () => {
    expect(ids('rothfuss')).toEqual(['b1'])
    expect(ids('fabuleux')).toEqual(['m1'])
    expect(ids('zelda')).toEqual(['g2'])
  })

  it('exige todas las palabras, en cualquier orden', () => {
    expect(ids('viento nombre')).toEqual(['b1'])
    expect(ids('viento zelda')).toEqual([])
  })

  it('primero los que empiezan con la consulta, después los demás', () => {
    // "Knight Rider" empieza con "knight"; en "Hollow Knight" es la segunda palabra.
    expect(ids('knight')).toEqual(['s1', 'g1'])
  })

  it('consulta vacía no devuelve nada', () => {
    expect(ids('')).toEqual([])
    expect(ids('   ')).toEqual([])
  })

  it('respeta el límite', () => {
    expect(searchEntries(index, 'e', 2)).toHaveLength(2)
  })

  it('cada resultado lleva a su detalle', () => {
    const [book] = searchEntries(index, 'viento')
    expect(book.to).toContain('/libros')
    expect(book.typeLabel).toBe('Libro')
  })
})
