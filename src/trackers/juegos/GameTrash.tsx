import { Gamepad2 } from 'lucide-react'
import { useGames } from '../../contexts/gamesStore'
import { TrashPage } from '../../components/TrashPage'
import { gamesPaths } from './paths'

/** Papelera de Juegos: lo que borraste en los últimos 30 días. */
export function GameTrash() {
  const { trashAvailable, restoreGame, deleteGame } = useGames()
  return (
    <TrashPage
      tracker="juegos"
      types={['game']}
      backTo={gamesPaths.library}
      backLabel="Biblioteca"
      noun={{ one: 'un juego', many: 'juegos' }}
      home="tu biblioteca"
      history="sus sesiones registradas"
      icon={Gamepad2}
      subtitle={(game) => game.metadata.platforms?.join(', ') || 'Sin plataforma'}
      trashAvailable={trashAvailable}
      restore={restoreGame}
      remove={deleteGame}
    />
  )
}
