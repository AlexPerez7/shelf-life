import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Entorno node: se simulan localStorage, document y window.
function setup() {
  const store = new Map<string, string>()
  const listeners: Record<string, () => void> = {}
  const doc = {
    visibilityState: 'visible',
    addEventListener: (ev: string, fn: () => void) => (listeners[ev] = fn),
  }
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  })
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', { addEventListener: (ev: string, fn: () => void) => (listeners[ev] = fn) })
  return { store, listeners, doc }
}

describe('scheduleWriteCache', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.resetModules()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('junta varios cambios en una sola escritura tras el debounce', async () => {
    const { store } = setup()
    const { scheduleWriteCache } = await import('./localCache')
    scheduleWriteCache('k', [1])
    scheduleWriteCache('k', [1, 2])
    expect(store.has('k')).toBe(false)
    vi.advanceTimersByTime(1000)
    expect(JSON.parse(store.get('k')!).data).toEqual([1, 2])
  })

  it('fuerza la escritura al ocultar la app', async () => {
    const { store, listeners, doc } = setup()
    const { scheduleWriteCache } = await import('./localCache')
    scheduleWriteCache('k', ['último'])
    doc.visibilityState = 'hidden'
    listeners.visibilitychange()
    expect(JSON.parse(store.get('k')!).data).toEqual(['último'])
  })

  it('no escribe lo pendiente de un prefijo borrado (cierre de sesión)', async () => {
    const { store } = setup()
    const { scheduleWriteCache, removeCacheByPrefix } = await import('./localCache')
    scheduleWriteCache('pre:u1', [1])
    removeCacheByPrefix('pre:')
    vi.advanceTimersByTime(5000)
    expect(store.has('pre:u1')).toBe(false)
  })
})

describe('readCacheWithTtl', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.resetModules()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('devuelve null si no hay nada guardado', async () => {
    setup()
    const { readCacheWithTtl } = await import('./localCache')
    expect(readCacheWithTtl('x', 1000)).toBeNull()
  })

  it('marca como vigente o vencido según el TTL, sin perder el dato', async () => {
    setup()
    const { readCacheWithTtl, writeCache } = await import('./localCache')
    writeCache('x', [1, 2])
    vi.advanceTimersByTime(999)
    expect(readCacheWithTtl('x', 1000)).toEqual({ data: [1, 2], fresh: true })
    vi.advanceTimersByTime(2)
    expect(readCacheWithTtl('x', 1000)).toEqual({ data: [1, 2], fresh: false })
  })
})
