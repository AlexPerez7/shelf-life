import { describe, expect, it } from 'vitest'
import { friendlyError } from './errors'

describe('friendlyError', () => {
  it('traduce los errores de red', () => {
    expect(friendlyError('NetworkError when attempting to fetch resource.')).toMatch(/No se pudo conectar/)
    expect(friendlyError(new TypeError('Failed to fetch'))).toMatch(/No se pudo conectar/)
  })

  it('traduce la sesión vencida', () => {
    expect(friendlyError({ message: 'JWT expired' })).toMatch(/sesión venció/)
  })

  it('traduce los tiempos agotados', () => {
    expect(friendlyError('request timed out')).toMatch(/tardó demasiado/)
  })

  it('deja igual lo que no reconoce y cubre lo vacío', () => {
    expect(friendlyError('duplicate key value')).toBe('duplicate key value')
    expect(friendlyError(null)).toMatch(/Algo salió mal/)
  })
})
