import { BookOpen } from 'lucide-react'
import { useMedia } from '../../contexts/mediaStore'
import { TrashPage } from '../../components/TrashPage'
import { mediaSections } from '../../lib/media'

const section = mediaSections.libros

/** Papelera de Libros: lo que borraste en los últimos 30 días. */
export function BookTrash() {
  const { trashAvailable, restoreItem, deleteItem } = useMedia()
  return (
    <TrashPage
      tracker="libros"
      types={['book']}
      backTo={section.libraryPath}
      backLabel="Librero"
      noun={{ one: 'un libro', many: 'libros' }}
      home="tu librero"
      history="su historial de lectura"
      icon={BookOpen}
      subtitle={(book) => book.metadata.authors?.join(', ') || 'Sin autor'}
      trashAvailable={trashAvailable}
      restore={restoreItem}
      remove={deleteItem}
      titleClassName="font-book"
    />
  )
}
