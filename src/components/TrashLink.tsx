import { Link } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import { useTrash } from '../hooks/useTrash'
import type { MediaType } from '../types/item'

/** Acceso a la papelera al pie de una biblioteca; solo si la base la tiene, y con cuántos hay. */
export function TrashLink({ to, types, trashAvailable }: { to: string; types: MediaType[]; trashAvailable: boolean }) {
  const { items } = useTrash(types, trashAvailable)
  if (!trashAvailable) return null
  return (
    <Link
      to={to}
      className="mt-6 flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-medium text-lavender ring-1 ring-primary-dark/25 active:bg-primary-dark/10"
    >
      <Trash2 size={15} /> Papelera{items?.length ? ` · ${items.length}` : ''}
    </Link>
  )
}
