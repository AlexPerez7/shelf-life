import { describe, expect, it } from 'vitest'
import { normalizeSearch, plural } from './text'

describe('normalizeSearch', () => {
  it('encuentra títulos y autores aunque se escriban sin tildes', () => {
    expect(normalizeSearch('Gabriel García Márquez')).toContain(normalizeSearch('garcia marquez'))
    expect(normalizeSearch('Fractura')).toContain(normalizeSearch('FRACTÚRA'))
    expect(normalizeSearch('Pokémon')).toContain(normalizeSearch('pokemon'))
  })

  it('unifica acentos compuestos y espacios repetidos', () => {
    expect(normalizeSearch('  Cien\n años   de soledad ')).toBe('cien anos de soledad')
    expect(normalizeSearch('cafe\u0301')).toBe(normalizeSearch('café'))
    expect(normalizeSearch('   ')).toBe('')
  })

  it('conserva alfabetos y números de los títulos originales', () => {
    expect(normalizeSearch('進撃の巨人 2')).toBe('進撃の巨人 2')
  })
})

describe('plural', () => {
  it('elige singular y plural, incluyendo formas irregulares', () => {
    expect(plural(1, 'juego')).toBe('1 juego')
    expect(plural(0, 'juego')).toBe('0 juegos')
    expect(plural(2, 'vez', 'veces')).toBe('2 veces')
  })
})
