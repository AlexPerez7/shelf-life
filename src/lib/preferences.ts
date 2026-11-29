// Preferencias de vista (modo de la biblioteca, "Más detalles" abierto...).
// Viven en `localStorage` para leerse al instante y, si hay cuenta, se copian
// a `profiles.preferences` (ver `hooks/usePreference.ts`) para que sigan al
// usuario entre dispositivos. Este módulo es la parte sin red: leer, escribir,
// avisar a quien escucha y aplicar lo que llega de la nube.

const listeners = new Set<() => void>()
/** Claves cambiadas en este dispositivo que todavía no se subieron: la nube no las pisa. */
const dirty = new Set<string>()
// Sin localStorage (modo privado) el valor vive acá, para que el cambio se vea igual.
const memory = new Map<string, string>()

function readLocal(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeLocal(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* preferencia no persistida: igual vale mientras la app esté abierta */
  }
}

export function getPref(key: string): string | null {
  return memory.get(key) ?? readLocal(key)
}

export function subscribePrefs(cb: () => void) {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

function notify() {
  listeners.forEach((cb) => cb())
}

/** Cambio hecho por el usuario: se guarda en el dispositivo y queda para subir. */
export function setPref(key: string, value: string) {
  memory.set(key, value)
  writeLocal(key, value)
  dirty.add(key)
  notify()
}

/** Lo que falta subir: clave -> valor actual. */
export function dirtyPrefs(): Record<string, string> {
  const out: Record<string, string> = {}
  for (const key of dirty) {
    const value = getPref(key)
    if (value != null) out[key] = value
  }
  return out
}

/** Ya se subieron: si no cambiaron mientras tanto, dejan de estar pendientes. */
export function markSaved(saved: Record<string, string>) {
  for (const [key, value] of Object.entries(saved)) if (getPref(key) === value) dirty.delete(key)
}

/**
 * Lo que dice la nube manda sobre lo guardado, salvo lo que se cambió acá y
 * todavía no se subió. Ignora lo que no sea texto.
 */
export function applyRemote(remote: Record<string, unknown>) {
  let changed = false
  for (const [key, value] of Object.entries(remote)) {
    if (typeof value !== 'string' || dirty.has(key) || getPref(key) === value) continue
    memory.set(key, value)
    writeLocal(key, value)
    changed = true
  }
  if (changed) notify()
}

/** Para los tests y al cerrar sesión. */
export function resetPrefsState() {
  dirty.clear()
  memory.clear()
}
