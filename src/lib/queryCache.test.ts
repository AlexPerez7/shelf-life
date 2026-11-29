import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearQueries, getEntry, hydrate, isStale, revalidate, setQueryData, subscribe } from './queryCache'

beforeEach(() => clearQueries())

describe('revalidate', () => {
  it('guarda el resultado y avisa a quien escucha', async () => {
    const cb = vi.fn()
    subscribe('a', cb)
    const p = revalidate('a', async () => [1, 2])
    expect(getEntry('a')).toMatchObject({ fetching: true, hasData: false })
    await p
    expect(getEntry('a')).toMatchObject({ data: [1, 2], hasData: true, fetching: false, error: null })
    expect(cb).toHaveBeenCalledTimes(2)
  })

  it('comparte el pedido en vuelo', async () => {
    const fetcher = vi.fn(async () => 'x')
    await Promise.all([revalidate('a', fetcher), revalidate('a', fetcher)])
    expect(fetcher).toHaveBeenCalledTimes(1)
    await revalidate('a', fetcher)
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('si falla conserva lo anterior y guarda el error', async () => {
    await revalidate('a', async () => 'viejo')
    await revalidate('a', async () => {
      throw new Error('sin red')
    })
    expect(getEntry('a')).toMatchObject({ data: 'viejo', hasData: true, fetching: false })
    expect(String(getEntry('a')?.error)).toContain('sin red')
  })

  it('un resultado null o vacío cuenta como resultado', async () => {
    await revalidate('a', async () => null)
    expect(getEntry('a')).toMatchObject({ data: null, hasData: true })
  })

  it('un pedido que vuelve después de limpiar no escribe', async () => {
    const p = revalidate('a', async () => 'de la sesión anterior')
    clearQueries()
    await p
    expect(getEntry('a')).toBeUndefined()
  })
})

describe('hydrate y onSuccess', () => {
  it('lo hidratado se ve al instante, vence por su fecha y no pisa lo que hay', () => {
    hydrate('a', 'guardado', 1000)
    expect(getEntry('a')).toMatchObject({ data: 'guardado', hasData: true, fetching: false })
    expect(isStale('a', 500, 1400)).toBe(false)
    expect(isStale('a', 500, 1500)).toBe(true)
    hydrate('a', 'otro', 2000)
    expect(getEntry('a')?.data).toBe('guardado')
  })

  it('revalidar sobre lo hidratado lo reemplaza y avisa al guardar', async () => {
    hydrate('a', 'viejo', 0)
    const saved = vi.fn()
    await revalidate('a', async () => 'nuevo', saved)
    expect(getEntry('a')?.data).toBe('nuevo')
    expect(saved).toHaveBeenCalledWith('nuevo')
  })

  it('si el pedido falla no llama a onSuccess', async () => {
    const saved = vi.fn()
    await revalidate('a', async () => Promise.reject(new Error('x')), saved)
    expect(saved).not.toHaveBeenCalled()
  })
})

describe('setQueryData', () => {
  it('actualiza a partir de lo guardado, o de nada', () => {
    setQueryData<string[]>('a', (prev) => [...(prev ?? []), 'uno'])
    setQueryData<string[]>('a', (prev) => [...(prev ?? []), 'dos'])
    expect(getEntry('a')?.data).toEqual(['uno', 'dos'])
  })
})

describe('isStale', () => {
  it('sin entrada, siempre; con ttl 0, siempre; con ttl, según la edad', async () => {
    expect(isStale('a', 1000)).toBe(true)
    await revalidate('a', async () => 1)
    const t = getEntry('a')!.updatedAt
    expect(isStale('a', 0, t + 1)).toBe(true)
    expect(isStale('a', 1000, t + 500)).toBe(false)
    expect(isStale('a', 1000, t + 1000)).toBe(true)
  })

  it('con un pedido en vuelo no hace falta otro', () => {
    void revalidate('a', () => new Promise(() => {}))
    expect(isStale('a', 0)).toBe(false)
  })
})

describe('subscribe', () => {
  it('deja de avisar al desuscribirse', async () => {
    const cb = vi.fn()
    const off = subscribe('a', cb)
    off()
    await revalidate('a', async () => 1)
    expect(cb).not.toHaveBeenCalled()
  })
})
