import { useState } from 'react'
import { BookOpen } from 'lucide-react'
import { SectionCard } from '../../../components/SectionCard'
import { formatMinutes } from '../../../lib/media'
import type { Item } from '../../../types/item'
import { inputClass, minutesPerPage } from './shared'

/** Atajos para sumar páginas a la que se está escribiendo. */
const PAGE_STEPS = [10, 25, 50]

interface ReadingProps {
  item: Item
  onSetPage: (page: number, minutes: number | null) => void
  onSaveTotal: (total: number | null) => void
}

/**
 * Lectura en curso: dónde vas, cuánto falta (y cuánto tiempo, a tu ritmo) y
 * el registro de la página actual, con minutos opcionales. Se monta con
 * `key` = página actual, así el campo vuelve a ella después de guardar.
 */
export function Reading({ item, onSetPage, onSaveTotal }: ReadingProps) {
  const [page, setPage] = useState(String(item.progress || ''))
  const [minutes, setMinutes] = useState('')

  const total = item.progress_total
  const percent = total ? Math.min(100, Math.round((item.progress / total) * 100)) : null
  const left = total != null ? Math.max(0, total - item.progress) : null
  const pace = minutesPerPage(item)

  const pageNumber = Number(page)
  const valid =
    page !== '' &&
    Number.isInteger(pageNumber) &&
    pageNumber >= 0 &&
    (total == null || pageNumber <= total) &&
    pageNumber !== item.progress

  function step(n: number) {
    const base = Number.isInteger(pageNumber) && page !== '' ? pageNumber : item.progress
    setPage(String(total != null ? Math.min(total, base + n) : base + n))
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!valid) return
    const m = Number(minutes)
    onSetPage(pageNumber, Number.isInteger(m) && m > 0 ? m : null)
    setMinutes('')
  }

  return (
    <SectionCard icon={BookOpen} title="Lectura">
      <div className="flex items-end justify-between gap-3">
        <p className="font-book text-4xl font-bold tabular-nums text-ink">
          {item.progress}
          <span className="font-sans text-base font-normal text-lavender"> / {total ?? '?'} págs.</span>
        </p>
        {percent != null && <p className="font-book text-2xl font-bold text-accent">{percent}%</p>}
      </div>
      {percent != null && (
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-primary-dark/15">
          <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${percent}%` }} />
        </div>
      )}
      {left != null && left > 0 && (
        <p className="mt-1.5 text-xs text-lavender">
          {left === 1 ? 'Te queda 1 página' : `Te quedan ${left} páginas`}
          {pace ? ` · ~${formatMinutes(left * pace)} a tu ritmo` : ''}
        </p>
      )}

      <form onSubmit={submit} className="mt-4">
        <div className="flex items-end gap-2">
          <label className="block flex-1">
            <span className="mb-1 block text-xs text-lavender">Voy en la página</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={total ?? undefined}
              value={page}
              onChange={(e) => setPage(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block w-24">
            <span className="mb-1 block text-xs text-lavender">Minutos</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              placeholder="opc."
              className={inputClass}
            />
          </label>
        </div>
        <div className="mt-2 flex items-center gap-2">
          {PAGE_STEPS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => step(n)}
              className="min-h-10 rounded-full bg-background px-3 text-sm font-medium text-ink ring-1 ring-primary-dark/25 active:bg-primary-dark/10"
            >
              +{n}
            </button>
          ))}
          <button
            type="submit"
            disabled={!valid}
            className="ml-auto min-h-11 rounded-xl bg-primary px-5 text-sm font-semibold text-on-primary disabled:opacity-50"
          >
            Guardar
          </button>
        </div>
      </form>

      <label className="mt-4 flex items-center justify-between gap-3 text-sm text-lavender">
        Total de páginas
        <input
          type="number"
          inputMode="numeric"
          min={1}
          defaultValue={total ?? ''}
          key={total ?? 'none'}
          onBlur={(e) => {
            const n = Number(e.target.value)
            const next = Number.isInteger(n) && n > 0 ? n : null
            if (next !== total) onSaveTotal(next)
          }}
          className="w-20 rounded-lg bg-background px-2 py-1.5 text-right text-ink ring-1 ring-primary-dark/25 focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </label>
    </SectionCard>
  )
}
