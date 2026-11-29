import { useEffect } from 'react'
import { getMediaDetails } from '../../../lib/media'
import type { Item, ItemWrite, MediaSearchResult } from '../../../types/item'

/** Series de TMDB guardadas antes de que existieran las temporadas: se completan una vez al abrirlas. */
const seasonsTried = new Set<string>()

export function useFillSeasons(item: Item | undefined, updateItem: (id: string, changes: ItemWrite) => Promise<Item>) {
  useEffect(() => {
    if (
      !item ||
      item.media_type !== 'series' ||
      item.source !== 'tmdb' ||
      !item.external_id ||
      item.metadata.seasons?.length ||
      seasonsTried.has(item.id)
    ) {
      return
    }
    seasonsTried.add(item.id)
    getMediaDetails({ source: 'tmdb', external_id: item.external_id, media_type: 'series' } as MediaSearchResult)
      .then((d) => {
        const seasons = d.seasons
        if (!seasons?.length) return
        const total = seasons.reduce((a, b) => a + b, 0)
        if (total < item.progress) return
        return updateItem(item.id, {
          metadata: { ...item.metadata, seasons },
          progress_total: total,
        })
      })
      .catch(() => {
        /* sin temporadas: se sigue contando de corrido */
      })
  }, [item, updateItem])
}
