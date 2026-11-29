import { Clapperboard } from 'lucide-react'
import { useMedia } from '../../contexts/mediaStore'
import { TrashPage } from '../../components/TrashPage'
import { mediaSections } from '../../lib/media'

const section = mediaSections.pantalla

const TYPE_LABEL = { movie: 'Película', series: 'Serie', anime: 'Anime' } as const

/** Papelera de Pantalla: lo que borraste en los últimos 30 días. */
export function ScreenTrash() {
  const { trashAvailable, restoreItem, deleteItem } = useMedia()
  return (
    <TrashPage
      tracker="pantalla"
      types={['movie', 'series', 'anime']}
      backTo={section.libraryPath}
      backLabel="Pantalla"
      noun={{ one: 'un título', many: 'títulos' }}
      home="tu biblioteca"
      history="su historial"
      icon={Clapperboard}
      subtitle={(item) =>
        [TYPE_LABEL[item.media_type as keyof typeof TYPE_LABEL], item.release_date?.slice(0, 4)]
          .filter(Boolean)
          .join(' · ')
      }
      trashAvailable={trashAvailable}
      restore={restoreItem}
      remove={deleteItem}
    />
  )
}
