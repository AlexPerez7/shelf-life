import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useItems } from '../contexts/ItemsContext'
import { useActivity } from '../hooks/useActivity'
import { useLists, useItemListIds } from '../hooks/useLists'
import { StarRating } from '../components/StarRating'
import { TagList } from '../components/TagList'
import { PlatformPicker } from '../components/PlatformPicker'
import { StatusPicker } from '../components/StatusPicker'
import { GameDeals } from '../components/GameDeals'
import { CoverImage } from '../components/CoverImage'
import { TimeToBeat } from '../components/TimeToBeat'
import { Skeleton } from '../components/Skeleton'
import { PageContainer } from '../components/PageContainer'
import { igdbIdOf } from '../lib/igdb'
import { minutesToHours, releaseYear } from '../lib/media'
import type { Item } from '../types/item'

function todayISO() {
  return new Date().toISOString().slice(0, 10)
}

export function GameDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { items, loading, updateItem, deleteItem } = useItems('game')
  const game = items.find((g) => g.id === id)
  // Se pasa el id de la URL (no game?.id) para que estas consultas no
  // esperen a que termine de cargar toda la biblioteca antes de arrancar.
  const { entries: sessions, addEntry, deleteEntry } = useActivity(id)
  const { lists } = useLists()
  const { listIds, toggle: toggleList } = useItemListIds(id)

  const [form, setForm] = useState<Partial<Item> | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [sessionMinutes, setSessionMinutes] = useState('')
  const [sessionDate, setSessionDate] = useState(todayISO())
  const [sessionError, setSessionError] = useState<string | null>(null)

  // Texto crudo del input de horas mientras se edita (null = mostrar el valor
  // del modelo). Sin esto, un input controlado de type="number" no deja borrar
  // el 0 ni escribir "7." como paso intermedio hacia "7.5".
  const [hoursText, setHoursText] = useState<string | null>(null)

  const current = form ?? game

  async function handleSave() {
    if (!game || !form) return
    setSaving(true)
    setError(null)
    try {
      await updateItem(game.id, form)
      navigate('/games')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!game) return
    if (!confirm(`¿Eliminar "${game.title}" de tu biblioteca?`)) return
    await deleteItem(game.id)
    navigate('/games')
  }

  async function handleAddSession() {
    if (!game || !current) return
    const minutes = Number(sessionMinutes)
    if (!minutes || minutes <= 0) {
      setSessionError('Ingresa una duración válida en minutos')
      return
    }
    setSessionError(null)
    try {
      await addEntry({ durationMinutes: minutes, occurredAt: new Date(sessionDate).toISOString() })
      const time_spent_minutes = (current.time_spent_minutes ?? 0) + minutes
      await updateItem(game.id, { time_spent_minutes })
      setForm({ ...current, time_spent_minutes })
      setSessionMinutes('')
    } catch (err) {
      setSessionError(err instanceof Error ? err.message : 'Error al guardar la sesión')
    }
  }

  async function handleDeleteSession(sessionId: string, minutes: number) {
    if (!game || !current) return
    await deleteEntry(sessionId)
    const time_spent_minutes = Math.max(0, (current.time_spent_minutes ?? 0) - minutes)
    await updateItem(game.id, { time_spent_minutes })
    setForm({ ...current, time_spent_minutes })
  }

  if (loading) {
    return (
      <PageContainer>
        <Skeleton className="mb-4 h-4 w-16" />
        <div className="mb-4 flex gap-3">
          <Skeleton className="h-32 w-24 flex-shrink-0" />
          <div className="min-w-0 flex-1 space-y-2 pt-1">
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </PageContainer>
    )
  }

  if (!game) {
    return (
      <PageContainer>
        <p className="text-sm text-slate-400">No se encontró el juego.</p>
        <button onClick={() => navigate('/games')} className="mt-4 text-emerald-400">
          Volver a la biblioteca
        </button>
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <button onClick={() => navigate('/games')} className="mb-4 text-sm text-emerald-400">
        ← Volver
      </button>

      <div className="mx-auto md:max-w-xl">
        <div className="mb-4 flex gap-3">
          <div className="h-32 w-24 flex-shrink-0 overflow-hidden rounded bg-slate-800 md:h-48 md:w-36">
            <CoverImage
              src={game.cover_url}
              alt={game.title}
              className="h-full w-full object-cover"
              placeholderClassName="text-3xl"
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold">{game.title}</h1>
            <div className="mt-1">
              <TagList tags={game.genres} />
            </div>
            <div className="mt-1">
              <TagList tags={game.metadata.platforms} />
            </div>
            {game.release_date && (
              <p className="mt-1 text-sm text-slate-500">{releaseYear(game)}</p>
            )}
          </div>
        </div>

        {game.summary && (
          <p className="mb-4 text-sm text-slate-400">{game.summary}</p>
        )}

        <div className="mb-5">
          <TimeToBeat igdbId={igdbIdOf(game)} title={game.title} />
        </div>

        <div className="flex flex-col gap-5">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-300">
              Plataforma(s)
            </label>
            <PlatformPicker
              value={current?.metadata?.platforms}
              onChange={(platforms) => {
                const base = form ?? game
                setForm({ ...base, metadata: { ...base.metadata, platforms } })
              }}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-300">Estado</label>
            <StatusPicker
              mediaType="game"
              value={current?.status ?? 'planned'}
              onChange={(status) => setForm({ ...(form ?? game), status })}
            />
          </div>

          {current?.status === 'planned' && (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-300">
                Dónde comprarlo
              </label>
              <GameDeals title={game.title} steamAppId={game.metadata.steam_appid} />
            </div>
          )}

          <div className="border-t border-slate-800 pt-5">
            <h2 className="mb-3 text-sm font-medium text-slate-300">Tu progreso</h2>
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm text-slate-400">Fecha inicio</label>
                  <input
                    type="date"
                    value={current?.date_started ?? ''}
                    onChange={(e) =>
                      setForm({ ...(form ?? game), date_started: e.target.value || null })
                    }
                    className="w-full rounded-md bg-slate-900 px-3 py-2.5 text-slate-100 ring-1 ring-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-400">Fecha fin</label>
                  <input
                    type="date"
                    value={current?.date_finished ?? ''}
                    onChange={(e) =>
                      setForm({ ...(form ?? game), date_finished: e.target.value || null })
                    }
                    className="w-full rounded-md bg-slate-900 px-3 py-2.5 text-slate-100 ring-1 ring-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm text-slate-400">Horas jugadas</label>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.5"
                  value={hoursText ?? String(minutesToHours(current?.time_spent_minutes ?? 0))}
                  onChange={(e) => {
                    const raw = e.target.value
                    setHoursText(raw)
                    const parsed = raw === '' ? 0 : Number(raw)
                    if (!Number.isNaN(parsed)) {
                      setForm({
                        ...(form ?? game),
                        time_spent_minutes: Math.max(0, Math.round(parsed * 60)),
                      })
                    }
                  }}
                  onBlur={() => setHoursText(null)}
                  className="w-full rounded-md bg-slate-900 px-3 py-2.5 text-slate-100 ring-1 ring-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm text-slate-400">Puntaje</label>
                <StarRating
                  value={current?.rating ?? null}
                  onChange={(rating) => setForm({ ...(form ?? game), rating })}
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-5">
            <h2 className="mb-3 text-sm font-medium text-slate-300">Notas y reseña</h2>
            <div className="flex flex-col gap-4">
              <div>
                <label className="mb-1 block text-sm text-slate-400">Notas</label>
                <textarea
                  value={current?.notes ?? ''}
                  onChange={(e) => setForm({ ...(form ?? game), notes: e.target.value })}
                  rows={3}
                  placeholder="Notas de progreso, spoilers, pendientes..."
                  className="w-full rounded-md bg-slate-900 px-3 py-2.5 text-slate-100 ring-1 ring-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm text-slate-400">Reseña</label>
                <textarea
                  value={current?.review ?? ''}
                  onChange={(e) => setForm({ ...(form ?? game), review: e.target.value })}
                  rows={4}
                  placeholder="Tu opinión sobre el juego..."
                  className="w-full rounded-md bg-slate-900 px-3 py-2.5 text-slate-100 ring-1 ring-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>
          </div>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <div className="flex gap-3">
            <button
              onClick={handleSave}
              disabled={saving || !form}
              className="flex-1 rounded-md bg-emerald-600 py-3 font-medium text-slate-950 disabled:opacity-40"
            >
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </button>
            <button
              onClick={handleDelete}
              className="rounded-md bg-red-900 px-4 py-3 text-sm font-medium text-red-100"
            >
              Eliminar
            </button>
          </div>

          <div className="border-t border-slate-800 pt-4">
            <h2 className="mb-2 text-sm font-medium text-slate-300">
              Mis listas
            </h2>
            {lists.length === 0 ? (
              <p className="text-sm text-slate-500">
                No tienes listas todavía. Crea una desde la pestaña "Listas".
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {lists.map((list) => {
                  const active = listIds.has(list.id)
                  return (
                    <button
                      key={list.id}
                      type="button"
                      onClick={() => toggleList(list.id)}
                      className={`rounded-full px-3 py-1 text-xs ${
                        active
                          ? 'bg-emerald-600 text-slate-950'
                          : 'bg-slate-900 text-slate-400 ring-1 ring-slate-800'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {list.name}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <div className="border-t border-slate-800 pt-4">
            <h2 className="mb-2 text-sm font-medium text-slate-300">
              Sesiones de juego
            </h2>

            <div className="mb-3 flex flex-col gap-2">
              <input
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                className="w-full rounded-md bg-slate-900 px-3 py-2 text-sm text-slate-100 ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-600"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  placeholder="Minutos"
                  value={sessionMinutes}
                  onChange={(e) => setSessionMinutes(e.target.value)}
                  className="min-w-0 flex-1 rounded-md bg-slate-900 px-3 py-2 text-sm text-slate-100 ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-600"
                />
                <button
                  type="button"
                  onClick={handleAddSession}
                  className="flex-shrink-0 rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium"
                >
                  Agregar
                </button>
              </div>
            </div>
            {sessionError && <p className="mb-2 text-sm text-red-400">{sessionError}</p>}

            {sessions.length === 0 ? (
              <p className="text-sm text-slate-500">Todavía no registraste sesiones.</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {sessions.map((s) => (
                  <li
                    key={s.id}
                    className="flex items-center justify-between rounded-md bg-slate-900 px-3 py-2 text-sm ring-1 ring-slate-800"
                  >
                    <span className="text-slate-300">
                      {new Date(s.occurred_at).toLocaleDateString()} — {s.duration_minutes ?? 0} min
                    </span>
                    <button
                      onClick={() => handleDeleteSession(s.id, s.duration_minutes ?? 0)}
                      className="text-xs text-red-400"
                    >
                      Eliminar
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </PageContainer>
  )
}
