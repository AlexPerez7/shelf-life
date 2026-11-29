import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatDate, parseDate, sessionTimestamp, todayISO, unixToYear, yearToUnix } from './dates'

afterEach(() => vi.useRealTimers())

describe('parseDate', () => {
  it('una fecha sola es medianoche local, no UTC', () => {
    const d = parseDate('2026-09-28')
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 8, 28, 0])
  })

  it('un timestamp con hora se delega a Date', () => {
    expect(parseDate('2026-09-28T15:30:00Z').toISOString()).toBe('2026-09-28T15:30:00.000Z')
  })
})

describe('todayISO', () => {
  it('usa la fecha local, también cerca de la medianoche', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 0, 5, 23, 59))
    expect(todayISO()).toBe('2026-01-05')
    vi.setSystemTime(new Date(2026, 11, 31, 0, 1))
    expect(todayISO()).toBe('2026-12-31')
  })
})

describe('sessionTimestamp', () => {
  it('hoy conserva la hora actual', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 5, 10, 18, 45))
    expect(sessionTimestamp('2026-06-10')).toBe(new Date().toISOString())
  })

  it('otro día va al mediodía local', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 5, 10, 18, 45))
    const d = new Date(sessionTimestamp('2026-06-01'))
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2026, 5, 1, 12, 0])
  })
})

describe('formatDate', () => {
  it('formatea el día pedido (no el anterior)', () => {
    expect(formatDate('2026-09-28')).toBe(new Date(2026, 8, 28).toLocaleDateString())
  })
})

describe('yearToUnix / unixToYear', () => {
  it('ida y vuelta de un año', () => {
    expect(yearToUnix('2020')).toBe(Date.UTC(2020, 0, 1) / 1000)
    expect(unixToYear(yearToUnix(' 2020 '))).toBe('2020')
  })

  it('texto que no es un año no convierte', () => {
    expect(yearToUnix('')).toBeUndefined()
    expect(yearToUnix('20')).toBeUndefined()
    expect(yearToUnix('2020a')).toBeUndefined()
  })

  it('sin valor, texto vacío', () => {
    expect(unixToYear(null)).toBe('')
    expect(unixToYear(undefined)).toBe('')
  })
})
