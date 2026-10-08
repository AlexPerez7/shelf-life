import { useNavigate, useParams } from 'react-router-dom'
import { useLists, useListItemIds } from '../hooks/useLists'
import { useItems } from '../contexts/ItemsContext'
import { ItemCard } from '../components/ItemCard'
import { itemPath } from '../lib/media'
import { PageContainer } from '../components/PageContainer'

export function ListDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { lists } = useLists()
  const { itemIds, loading, removeItem } = useListItemIds(id)
  const { items } = useItems()

  const list = lists.find((l) => l.id === id)
  const listItems = itemIds
    .map((itemId) => items.find((i) => i.id === itemId))
    .filter((i): i is NonNullable<typeof i> => i != null)

  return (
    <PageContainer>
      <button onClick={() => navigate('/lists')} className="mb-4 text-sm text-emerald-400">
        ← Mis listas
      </button>

      <h1 className="mb-4 text-xl font-semibold">{list?.name ?? 'Lista'}</h1>

      {loading && <p className="text-sm text-slate-400">Cargando...</p>}

      {!loading && listItems.length === 0 && (
        <p className="mt-8 text-center text-sm text-slate-500">
          Esta lista todavía no tiene juegos. Agregalos desde el detalle de cada juego.
        </p>
      )}

      <div className="flex flex-col gap-2 sm:grid sm:grid-cols-2 lg:grid-cols-3">
        {listItems.map((item) => (
          <div key={item.id} className="flex flex-col gap-1">
            <ItemCard item={item} onClick={(i) => navigate(itemPath(i))} />
            <button
              onClick={() => removeItem(item.id)}
              className="self-end text-xs text-red-400"
            >
              Quitar de la lista
            </button>
          </div>
        ))}
      </div>
    </PageContainer>
  )
}
