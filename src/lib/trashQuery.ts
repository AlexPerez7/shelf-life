import { isMissingTrashColumn, shouldSkipTrashProbe } from './trash'

/** Si la base tiene papelera, recordado para saberlo antes de la primera respuesta. */
const TRASH_KEY = 'shelflife_trash_available'

/** Cuándo se probó por última vez si la base tiene papelera. */
const TRASH_PROBE_KEY = 'shelflife_trash_probe_at'

export function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* solo ahorra pedidos */
  }
}

/** ¿La base tenía papelera la última vez que se probó? */
export function readTrashAvailable() {
  return readStorage(TRASH_KEY) === '1'
}

/** Lo mínimo que se usa de una consulta de Supabase. */
export interface TrashQuery extends PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }> {
  is(column: string, value: null): TrashQuery
}

/**
 * Pide una biblioteca sin lo que está en la papelera. Sin la migración 0015 no
 * existe la columna `deleted_at`: se pide todo, como antes (y, ya sabido, sin
 * probar primero con ella: ver `shouldSkipTrashProbe`). Recuerda el resultado
 * para la próxima vez; lo comparten Juegos y Media.
 */
export async function queryWithoutTrash(base: () => TrashQuery) {
  const stored = readStorage(TRASH_KEY)
  const probeAt = Number(readStorage(TRASH_PROBE_KEY)) || null
  const skipProbe = shouldSkipTrashProbe(stored == null ? null : stored === '1', probeAt)
  let { data, error } = skipProbe ? await base() : await base().is('deleted_at', null)
  let hasTrash = !skipProbe && !error
  if (!skipProbe && error && isMissingTrashColumn(error)) {
    ;({ data, error } = await base())
    hasTrash = false
  }
  if (!error) {
    writeStorage(TRASH_KEY, hasTrash ? '1' : '0')
    if (!skipProbe) writeStorage(TRASH_PROBE_KEY, String(Date.now()))
  }
  return { data, error, hasTrash }
}
