import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { ensureSession, supabase } from '../lib/supabaseClient'
import { applyRemote, dirtyPrefs, getPref, markSaved, resetPrefsState, setPref, subscribePrefs } from '../lib/preferences'

const SAVE_DELAY_MS = 1500

let loadStarted = false
/** Lo último que dijo la nube: para subir sin pisar las claves de otros dispositivos. */
let remote: Record<string, unknown> = {}
/** Falso si la base no tiene la columna (migración 0018): las preferencias quedan en el dispositivo. */
let available = true
let saveTimer: ReturnType<typeof setTimeout> | null = null

supabase.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT') {
    loadStarted = false
    remote = {}
    available = true
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = null
    resetPrefsState()
  }
})

async function load() {
  try {
    await ensureSession()
    const { data, error } = await supabase.from('profiles').select('preferences').maybeSingle()
    if (error) {
      available = false
      return
    }
    remote = (data?.preferences as Record<string, unknown> | null) ?? {}
    applyRemote(remote)
  } catch {
    // Sin conexión: se vuelve a intentar la próxima vez que se use una preferencia.
    loadStarted = false
  }
}

async function save() {
  saveTimer = null
  const pending = dirtyPrefs()
  if (!available || Object.keys(pending).length === 0) return
  try {
    const { data: auth } = await supabase.auth.getUser()
    if (!auth.user) return
    const merged = { ...remote, ...pending }
    const { error } = await supabase
      .from('profiles')
      .upsert({ user_id: auth.user.id, preferences: merged, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
    if (error) {
      available = false
      return
    }
    remote = merged
    markSaved(pending)
  } catch {
    /* sin conexión: queda pendiente y sube con el próximo cambio */
  }
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(save, SAVE_DELAY_MS)
}

/**
 * Una preferencia de vista que acompaña a la cuenta. Se lee al instante del
 * dispositivo y, la primera vez que se usa alguna en la sesión, se completa
 * con lo guardado en la nube; cada cambio se sube en segundo plano. `valid`
 * descarta valores viejos o ajenos.
 */
export function usePreference<T extends string>(
  key: string,
  fallback: T,
  valid: readonly T[]
): [T, (value: T) => void] {
  const raw = useSyncExternalStore(subscribePrefs, () => getPref(key))
  const value = raw != null && (valid as readonly string[]).includes(raw) ? (raw as T) : fallback

  useEffect(() => {
    if (!loadStarted) {
      loadStarted = true
      void load()
    }
  }, [])

  const set = useCallback(
    (next: T) => {
      setPref(key, next)
      scheduleSave()
    },
    [key]
  )
  return [value, set]
}
