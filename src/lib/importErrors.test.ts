import { describe, expect, it } from 'vitest'
import { ImportInterrupted } from './importErrors'

describe('ImportInterrupted', () => {
  it('dice cuántos se guardaron y qué hacer', () => {
    const err = new ImportInterrupted(120, 300, new TypeError('Failed to fetch'))
    expect(err).toBeInstanceOf(Error)
    expect(err.saved).toBe(120)
    expect(err.message).toMatch(/Se guardaron 120 de 300/)
    expect(err.message).toMatch(/Vuelve a importar/)
  })

  it('avisa cuando no entró nada', () => {
    expect(new ImportInterrupted(0, 50, 'timeout').message).toMatch(/No se guardó ninguno/)
  })
})
