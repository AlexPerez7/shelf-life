import { friendlyError } from './errors'

/**
 * Una importación en lote que se cortó a mitad de camino. El mensaje dice
 * cuántos alcanzaron a guardarse y qué hacer: volver a importar es seguro,
 * porque lo que ya está se salta.
 */
export class ImportInterrupted extends Error {
  readonly saved: number
  readonly total: number

  constructor(saved: number, total: number, cause: unknown) {
    const reason = friendlyError(cause).replace(/\.$/, '')
    const progress = saved === 0 ? 'No se guardó ninguno' : `Se guardaron ${saved} de ${total}`
    super(`${progress}. ${reason}. Vuelve a importar: lo que ya está se salta.`)
    this.name = 'ImportInterrupted'
    this.saved = saved
    this.total = total
    this.cause = cause
  }
}
