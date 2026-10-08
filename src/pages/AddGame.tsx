import { useNavigate } from 'react-router-dom'
import { GameForm } from '../components/GameForm'
import { PageContainer } from '../components/PageContainer'
import { useItems } from '../contexts/ItemsContext'
import { ownedIgdbIds } from '../lib/igdb'
import type { NewItem } from '../types/item'

export function AddGame() {
  const { items: games, addItem } = useItems('game')
  const navigate = useNavigate()

  const existingIgdbIds = ownedIgdbIds(games)

  async function handleSubmit(item: NewItem) {
    await addItem(item)
    navigate('/games')
  }

  return (
    <PageContainer>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Agregar juego</h1>
        <button onClick={() => navigate('/games/steam-import')} className="text-sm text-emerald-400">
          Importar de Steam →
        </button>
      </div>
      <div className="md:mx-auto md:max-w-md">
        <GameForm onSubmit={handleSubmit} existingIgdbIds={existingIgdbIds} />
      </div>
    </PageContainer>
  )
}
