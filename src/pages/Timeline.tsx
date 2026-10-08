import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase, ensureSession } from '../lib/supabaseClient'
import { useItems } from '../contexts/ItemsContext'
import { PageContainer } from '../components/PageContainer'
import { itemPath, mediaConfig } from '../lib/media'
import type { Item } from '../types/item'

interface TimelineEvent {
  date: string
  icon: string
  text: string
  path: string
}

interface ActivityRow {
  id: string
  duration_minutes: number | null
  occurred_at: string
  item_id: string
  items: Pick<Item, 'title' | 'media_type'> | null
}

export function Timeline() {
  const navigate = useNavigate()
  const { items, loading: loadingItems } = useItems()
  const [activity, setActivity] = useState<ActivityRow[]>([])
  const [loadingActivity, setLoadingActivity] = useState(true)

  useEffect(() => {
    ensureSession().then(() => {
      supabase
        .from('activity_log')
        .select('id, duration_minutes, occurred_at, item_id, items(title, media_type)')
        .order('occurred_at', { ascending: false })
        .limit(50)
        .then(({ data }) => {
          setActivity((data as unknown as ActivityRow[]) ?? [])
          setLoadingActivity(false)
        })
    })
  }, [])

  const loading = loadingItems || loadingActivity

  const events: TimelineEvent[] = []

  for (const item of items) {
    const config = mediaConfig[item.media_type]
    const path = itemPath(item)
    events.push({
      date: item.created_at,
      icon: '➕',
      text: `Agregaste ${item.title} a tu biblioteca`,
      path,
    })
    if (item.date_started) {
      events.push({
        date: item.date_started,
        icon: '▶️',
        text: `${config.startedText} ${item.title}`,
        path,
      })
    }
    if (item.date_finished) {
      events.push({
        date: item.date_finished,
        icon: '🏁',
        text: `${config.finishedText} ${item.title}`,
        path,
      })
    }
  }

  for (const a of activity) {
    if (!a.items) continue
    const config = mediaConfig[a.items.media_type]
    events.push({
      date: a.occurred_at,
      icon: '⏱️',
      text: a.duration_minutes
        ? `${config.activityText} ${a.duration_minutes} min de ${a.items.title}`
        : `${config.activityText} ${a.items.title}`,
      path: itemPath({ id: a.item_id, media_type: a.items.media_type }),
    })
  }

  events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

  return (
    <PageContainer>
      <button onClick={() => navigate('/dashboard')} className="mb-4 text-sm text-emerald-400">
        ← Dashboard
      </button>

      <h1 className="mb-4 text-xl font-semibold">Diario</h1>

      {loading && <p className="text-sm text-slate-400">Cargando...</p>}

      {!loading && events.length === 0 && (
        <p className="mt-8 text-center text-sm text-slate-500">
          Todavía no hay actividad registrada.
        </p>
      )}

      <ul className="flex flex-col gap-2">
        {events.map((e, i) => (
          <li key={i}>
            <button
              onClick={() => navigate(e.path)}
              className="flex w-full items-start gap-3 rounded-lg bg-slate-900 p-3 text-left ring-1 ring-slate-800"
            >
              <span className="text-lg">{e.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-slate-100">{e.text}</p>
                <p className="text-xs text-slate-500">
                  {new Date(e.date).toLocaleDateString()}
                </p>
              </div>
            </button>
          </li>
        ))}
      </ul>
    </PageContainer>
  )
}
