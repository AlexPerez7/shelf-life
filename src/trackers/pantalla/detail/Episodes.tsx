import { useState } from 'react'
import { Check, ChevronDown, Minus, Play, Plus } from 'lucide-react'
import { SectionCard } from '../../../components/SectionCard'
import { formatMinutes, itemSeasons, seasonEpisode } from '../../../lib/media'
import type { Item } from '../../../types/item'

/** Hasta cuántos episodios se dibujan como casillas (más, solo el contador). */
const MAX_EPISODE_GRID = 120

interface EpisodeGridProps {
  /** Número de corrido del primer episodio de la grilla. */
  from: number
  count: number
  progress: number
  onSetProgress: (episode: number) => void
}

/**
 * Una casilla por episodio. Tocar una marca todo hasta ahí; tocar el último
 * visto lo desmarca. Muestra el número dentro de la temporada.
 */
function EpisodeGrid({ from, count, progress, onSetProgress }: EpisodeGridProps) {
  return (
    <div className="mt-3 grid grid-cols-8 gap-1.5 sm:grid-cols-10" role="group" aria-label="Episodios vistos">
      {Array.from({ length: count }, (_, i) => i).map((i) => {
        const ep = from + i
        const seen = ep <= progress
        return (
          <button
            key={ep}
            type="button"
            onClick={() => onSetProgress(ep === progress ? ep - 1 : ep)}
            aria-label={`Episodio ${i + 1}${seen ? ', visto' : ''}`}
            aria-pressed={seen}
            className={`flex aspect-square items-center justify-center rounded-lg text-xs font-semibold tabular-nums transition-colors ${
              seen
                ? 'bg-accent text-primary-darker'
                : 'bg-background/40 text-lavender ring-1 ring-primary-dark/40 active:bg-primary-dark/40'
            }`}
          >
            {i + 1}
          </button>
        )
      })}
    </div>
  )
}

/** Temporadas plegables: se abre la que estás viendo; cada una con su avance. */
function SeasonList({
  item,
  seasons,
  onSetProgress,
}: {
  item: Item
  seasons: number[]
  onSetProgress: (episode: number) => void
}) {
  // La temporada del próximo episodio (o la última, si ya está todo visto).
  const next = seasonEpisode(Math.min(item.progress + 1, seasons.reduce((a, b) => a + b, 0)), seasons)
  const [open, setOpen] = useState<number | null>(next?.season ?? 1)
  // Número de corrido del primer episodio de cada temporada.
  const starts = seasons.map((_, i) => 1 + seasons.slice(0, i).reduce((a, b) => a + b, 0))

  return (
    <div className="mt-4 flex flex-col divide-y divide-primary-dark/30 overflow-hidden rounded-2xl ring-1 ring-primary-dark/40">
      {seasons.map((count, i) => {
        const season = i + 1
        const from = starts[i]
        const seen = Math.max(0, Math.min(count, item.progress - from + 1))
        const isOpen = open === season
        return (
          <div key={season}>
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : season)}
              aria-expanded={isOpen}
              className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left active:bg-primary-dark/20"
            >
              <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                {seen === count && <Check size={14} className="text-accent" />}
                Temporada {season}
              </span>
              <span className="flex items-center gap-1 text-xs tabular-nums text-lavender">
                {seen}/{count}
                <ChevronDown size={14} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </span>
            </button>
            {isOpen && (
              <div className="px-3 pb-3">
                <EpisodeGrid
                  from={from}
                  count={count}
                  progress={item.progress}
                 
                  onSetProgress={onSetProgress}
                />
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

/**
 * Anotar el episodio a mano: para saltar lejos (series largas, o algo que
 * ya venías viendo) sin tocar +1 mil veces. Por defecto no suma tiempo de
 * hoy; "Lo vi hoy" lo registra como visto ahora.
 */
function ManualEpisode({
  item,
  seasons,
  onSave,
}: {
  item: Item
  seasons: number[] | undefined
  onSave: (episode: number, count?: boolean) => void
}) {
  const [value, setValue] = useState('')
  const [today, setToday] = useState(false)
  const total = item.progress_total
  const n = Number(value)
  const valid = value !== '' && Number.isInteger(n) && n >= 0 && (total == null || n <= total) && n !== item.progress
  const se = valid ? seasonEpisode(n, seasons) : null

  return (
    <form
      className="mt-4 rounded-2xl bg-background/40 p-3 ring-1 ring-primary-dark/40"
      onSubmit={(e) => {
        e.preventDefault()
        if (!valid) return
        onSave(n, today && n > item.progress)
        setValue('')
        setToday(false)
      }}
    >
      <div className="flex items-end gap-2">
        <label className="block flex-1">
          <span className="mb-1 block text-xs text-lavender">Voy en el episodio</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={total ?? undefined}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={String(item.progress)}
            className="w-full rounded-lg bg-background/60 px-3 py-2 text-ink ring-1 ring-primary-dark/40 focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </label>
        <button
          type="submit"
          disabled={!valid}
          className="min-h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-primary-darker disabled:opacity-40"
        >
          Guardar
        </button>
      </div>
      {se && (
        <p className="mt-1 text-xs text-lavender">
          = Temporada {se.season}, episodio {se.episode}
        </p>
      )}
      {valid && n > item.progress && (
        <label className="mt-2 flex min-h-11 items-center gap-2 text-xs text-lavender">
          <input
            type="checkbox"
            checked={today}
            onChange={(e) => setToday(e.target.checked)}
            className="h-4 w-4 accent-[var(--color-accent)]"
          />
          Los vi hoy (suma {n - item.progress === 1 ? 'el episodio' : `los ${n - item.progress} episodios`} a mi
          tiempo e historial)
        </label>
      )}
    </form>
  )
}

interface EpisodesProps {
  item: Item
  /** `count` = registrar lo visto con su tiempo (falso al anotarlo a mano). */
  onSetProgress: (episode: number, count?: boolean) => void
  onSaveTotal: (total: number | null) => void
}

/**
 * Episodios de una serie o anime: contador, lo que falta y una casilla por
 * episodio. Tocar una casilla marca todo hasta ahí; tocar el último visto lo
 * desmarca.
 */
export function Episodes({ item, onSetProgress, onSaveTotal }: EpisodesProps) {
  const total = item.progress_total
  const runtime = item.metadata.runtime_minutes
  const left = total != null ? Math.max(0, total - item.progress) : null
  const pct = total ? Math.min(100, (item.progress / total) * 100) : null
  // Con temporadas (y si cuadran con el total), el avance se lee "T2 · E5".
  const seasons = itemSeasons(item)
  const current = seasonEpisode(item.progress, seasons)

  return (
    <SectionCard
      icon={Play}
      title="Episodios"
      action={
        left != null && left > 0 ? (
          <span className="text-xs text-lavender">
            {left === 1 ? 'Queda 1' : `Quedan ${left}`}
            {runtime ? ` · ~${formatMinutes(left * runtime)}` : ''}
          </span>
        ) : null
      }
    >
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onSetProgress(item.progress - 1)}
          disabled={item.progress === 0}
          aria-label="Quitar un episodio"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-background/40 text-lavender ring-1 ring-primary-dark/40 disabled:opacity-40"
        >
          <Minus size={20} />
        </button>
        {current ? (
          <div className="text-center">
            <p className="text-3xl font-bold tabular-nums text-ink">
              T{current.season} · E{current.episode}
            </p>
            <p className="text-xs text-lavender">
              {item.progress} de {total ?? '?'} episodios
            </p>
          </div>
        ) : (
          <p className="text-center text-3xl font-bold tabular-nums text-ink">
            {item.progress}
            <span className="text-lg font-normal text-lavender"> / {total ?? '?'}</span>
          </p>
        )}
        <button
          type="button"
          onClick={() => onSetProgress(item.progress + 1)}
          disabled={total != null && item.progress >= total}
          aria-label="Sumar un episodio"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-primary-darker disabled:opacity-40"
        >
          <Plus size={22} />
        </button>
      </div>

      {pct != null && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-primary-dark/40">
          <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
        </div>
      )}

      {seasons ? (
        <SeasonList item={item} seasons={seasons} onSetProgress={onSetProgress} />
      ) : (
        total != null &&
        total <= MAX_EPISODE_GRID && (
          <EpisodeGrid from={1} count={total} progress={item.progress} onSetProgress={onSetProgress} />
        )
      )}

      <ManualEpisode item={item} seasons={seasons} onSave={onSetProgress} />

      <label className="mt-4 flex items-center justify-between gap-3 text-sm text-lavender">
        Total de episodios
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
          className="w-20 rounded-lg bg-background/40 px-2 py-1.5 text-right text-ink ring-1 ring-primary-dark/40 focus:outline-none focus:ring-2 focus:ring-accent"
        />
      </label>
    </SectionCard>
  )
}
