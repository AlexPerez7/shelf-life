import { useState } from 'react'
import { useToast } from '../../../contexts/ToastContext'
import { useConfirm } from '../../../contexts/ConfirmContext'
import { useSessionTimer } from '../../../contexts/SessionTimerContext'
import { useSaveStoppedTimer } from '../../../hooks/useSaveStoppedTimer'
import { haptic } from '../../../lib/haptics'
import { todayISO } from '../../../lib/dates'
import { statusChanges } from '../../../lib/media'
import type { Item, ItemWrite } from '../../../types/item'

/**
 * Cronómetro de lectura de un libro: arrancarlo (guardando antes el de otro
 * título, si lo había), detenerlo y descartarlo. `item` puede faltar mientras
 * la ficha carga (los hooks no pueden ir después del early return). Al detenerlo deja los minutos
 * medidos en `pageMinutes`, para que la hoja de página los use.
 */
export function useReadingTimer(item: Item | undefined, save: (changes: ItemWrite, message?: string) => Promise<void>) {
  const { showError } = useToast()
  const confirm = useConfirm()
  const sessionTimer = useSessionTimer()
  const saveStoppedTimer = useSaveStoppedTimer()
  const [pageMinutes, setPageMinutes] = useState<number | null>(null)

  const timerHere = item && sessionTimer.timer?.gameId === item.id ? sessionTimer.timer : null

  /** Arranca el cronómetro de lectura; si había otro corriendo, se guarda antes. */
  async function startTimer() {
    if (!item) return
    const other = sessionTimer.timer
    if (other && other.gameId !== item.id) {
      const ok = await confirm({
        title: 'Ya hay un cronómetro corriendo',
        message: `Se está midiendo ${other.kind === 'book' ? 'la lectura' : 'una sesión'} de ${other.title}. ¿Detenerlo (se guarda) y empezar a leer este libro?`,
        confirmLabel: 'Detener y empezar',
      })
      if (!ok) return
      const stopped = sessionTimer.stop()
      if (stopped) {
        try {
          await saveStoppedTimer(stopped)
        } catch (err) {
          showError(err, 'No se pudo guardar el cronómetro anterior')
        }
      }
    }
    haptic()
    sessionTimer.start(item.id, item.title, 'book')
    if (item.status !== 'in_progress') save(statusChanges(item, 'in_progress', todayISO()))
  }

  function stopTimer() {
    const stopped = sessionTimer.stop()
    if (!stopped) return
    haptic([10, 40, 10])
    setPageMinutes(stopped.minutes)
  }

  async function cancelTimer() {
    const ok = await confirm({
      title: '¿Descartar el cronómetro?',
      message: 'El tiempo medido no se va a guardar.',
      confirmLabel: 'Descartar',
      danger: true,
    })
    if (ok) sessionTimer.cancel()
  }

  return { timerHere, startTimer, stopTimer, cancelTimer, pageMinutes, setPageMinutes }
}
