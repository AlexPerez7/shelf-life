import { describe, expect, it } from 'vitest'
import { showsDeals, statusColors, statusIcons, statusLabels, statuses } from './status'

describe('estados de juego', () => {
  it('cada estado tiene etiqueta, color e ícono', () => {
    for (const s of statuses) {
      expect(statusLabels[s]).toBeTruthy()
      expect(statusColors[s]).toBeTruthy()
      expect(statusIcons[s]).toBeTruthy()
    }
    expect(Object.keys(statusLabels).sort()).toEqual([...statuses].sort())
  })

  it('el orden es el de la vida de un juego', () => {
    expect(statuses[0]).toBe('wishlist')
    expect(statuses.indexOf('in_progress')).toBeLessThan(statuses.indexOf('completed'))
  })

  it('solo se muestran precios de lo que aún no se tiene o no se empezó', () => {
    expect(statuses.filter(showsDeals)).toEqual(['wishlist', 'planned'])
  })
})
