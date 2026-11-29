/**
 * Traduce los errores comunes de red y de Supabase a un mensaje en español que
 * diga qué hacer. Lo que no se reconoce se devuelve tal cual.
 */
export function friendlyError(err: unknown): string {
  const raw =
    typeof err === 'string' ? err : err instanceof Error ? err.message : (err as { message?: unknown } | null)?.message
  const message = typeof raw === 'string' ? raw : ''
  const text = message.toLowerCase()

  if (
    text.includes('failed to fetch') ||
    text.includes('networkerror') ||
    text.includes('network request failed') ||
    text.includes('load failed') ||
    text.includes('fetch failed')
  ) {
    return 'No se pudo conectar. Revisa tu conexión; si la tienes, puede que el servidor esté en pausa o caído.'
  }
  if (
    text.includes('jwt') ||
    text.includes('refresh token') ||
    text.includes('not authenticated') ||
    text.includes('invalid login')
  ) {
    return 'Tu sesión venció. Cierra sesión y vuelve a entrar.'
  }
  if (text.includes('timeout') || text.includes('timed out')) {
    return 'La conexión tardó demasiado. Inténtalo de nuevo.'
  }
  return message || 'Algo salió mal. Inténtalo de nuevo.'
}
