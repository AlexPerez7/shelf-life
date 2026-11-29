import { describe, expect, it } from 'vitest'
import {
  dayKey,
  isMissingTrashColumn,
  shouldPurgeTrash,
  shouldSkipTrashProbe,
  TRASH_DAYS,
  trashCutoff,
  trashDaysLabel,
  trashDaysLeft,
} from './trash'

// Fechas locales (no UTC): los días de calendario no dependen de la zona del equipo.
const at = (month: number, day: number, hour = 12) => new Date(2026, month - 1, day, hour)
const NOW = at(11, 10)
const iso = (d: Date) => d.toISOString()

describe('papelera', () => {
  it('queda 30 días', () => {
    expect(TRASH_DAYS).toBe(30)
    expect(trashDaysLeft(iso(at(11, 10)), NOW)).toBe(30)
    expect(trashDaysLeft(iso(at(11, 1)), NOW)).toBe(21)
  })

  it('cuenta días de calendario, sin importar la hora', () => {
    // Borrado el 11/10 a las 18:00 → vence el 10/11 a las 18:00: hoy.
    expect(trashDaysLeft(iso(at(10, 11, 18)), NOW)).toBe(0)
    // Borrado el 12/10 → vence el 11/11: mañana.
    expect(trashDaysLeft(iso(at(10, 12, 23)), NOW)).toBe(1)
  })

  it('al vencer no baja de cero', () => {
    expect(trashDaysLeft(iso(at(10, 1)), NOW)).toBe(0)
    expect(trashDaysLeft('2025-01-01T00:00:00Z', NOW)).toBe(0)
  })

  it('el corte de lo vencido es hace 30 días', () => {
    expect(trashCutoff(NOW)).toBe(iso(new Date(NOW.getTime() - 30 * 86_400_000)))
  })

  it('lo describe en español', () => {
    expect(trashDaysLabel(iso(at(11, 10)), NOW)).toBe('Se elimina en 30 días')
    expect(trashDaysLabel(iso(at(10, 12)), NOW)).toBe('Se elimina mañana')
    expect(trashDaysLabel(iso(at(10, 11, 18)), NOW)).toBe('Se elimina hoy')
    expect(trashDaysLabel(iso(at(9, 1)), NOW)).toBe('Se elimina hoy')
  })

  it('reconoce el error de la columna que falta, y no otros', () => {
    expect(isMissingTrashColumn({ code: '42703', message: 'column items.deleted_at does not exist' })).toBe(true)
    expect(isMissingTrashColumn({ message: 'Could not find the deleted_at column' })).toBe(true)
    expect(isMissingTrashColumn({ code: '08006', message: 'Failed to fetch' })).toBe(false)
    expect(isMissingTrashColumn(null)).toBe(false)
  })
})

describe('pedidos de la papelera al arrancar', () => {
  it('la clave de día es la fecha local', () => {
    expect(dayKey(at(11, 5))).toBe('2026-11-05')
  })

  it('vacía la papelera vencida una vez por día', () => {
    expect(shouldPurgeTrash(null, NOW)).toBe(true)
    expect(shouldPurgeTrash('2026-11-09', NOW)).toBe(true)
    expect(shouldPurgeTrash(dayKey(NOW), NOW)).toBe(false)
  })

  it('sin papelera en la base, no la prueba de nuevo hasta pasado un día', () => {
    const probe = NOW.getTime() - 3_600_000
    expect(shouldSkipTrashProbe(false, probe, NOW)).toBe(true)
    expect(shouldSkipTrashProbe(false, NOW.getTime() - 86_400_000, NOW)).toBe(false)
  })

  it('prueba siempre si no se sabe, si hay papelera o si no hay marca de cuándo', () => {
    expect(shouldSkipTrashProbe(null, null, NOW)).toBe(false)
    expect(shouldSkipTrashProbe(true, NOW.getTime(), NOW)).toBe(false)
    expect(shouldSkipTrashProbe(false, null, NOW)).toBe(false)
  })
})
