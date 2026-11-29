import { beforeEach, describe, expect, it, vi } from 'vitest'

const store = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
})

import { applyRemote, dirtyPrefs, getPref, markSaved, resetPrefsState, setPref, subscribePrefs } from './preferences'

beforeEach(() => {
  store.clear()
  resetPrefsState()
})

describe('setPref', () => {
  it('guarda en el dispositivo, avisa y queda pendiente de subir', () => {
    const cb = vi.fn()
    subscribePrefs(cb)
    setPref('vista', 'portadas')
    expect(store.get('vista')).toBe('portadas')
    expect(getPref('vista')).toBe('portadas')
    expect(dirtyPrefs()).toEqual({ vista: 'portadas' })
    expect(cb).toHaveBeenCalledTimes(1)
  })
})

describe('applyRemote', () => {
  it('lo de la nube se aplica y avisa', () => {
    const cb = vi.fn()
    subscribePrefs(cb)
    applyRemote({ vista: 'lomos' })
    expect(getPref('vista')).toBe('lomos')
    expect(cb).toHaveBeenCalledTimes(1)
  })

  it('no pisa lo que se cambió acá y todavía no se subió', () => {
    setPref('vista', 'lista')
    applyRemote({ vista: 'lomos', otra: 'x' })
    expect(getPref('vista')).toBe('lista')
    expect(getPref('otra')).toBe('x')
  })

  it('ignora lo que no es texto y no avisa si no cambia nada', () => {
    const cb = vi.fn()
    store.set('vista', 'lista')
    subscribePrefs(cb)
    applyRemote({ vista: 'lista', n: 3, o: { a: 1 }, z: null })
    expect(cb).not.toHaveBeenCalled()
    expect(getPref('n')).toBeNull()
  })
})

describe('markSaved', () => {
  it('lo subido deja de estar pendiente, salvo si cambió mientras tanto', () => {
    setPref('a', '1')
    setPref('b', '1')
    const sent = dirtyPrefs()
    setPref('b', '2')
    markSaved(sent)
    expect(dirtyPrefs()).toEqual({ b: '2' })
  })
})
