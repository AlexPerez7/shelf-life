import { type MediaResult, type Upcoming } from './types.ts'

const ANILIST_FIELDS = `
  id
  title { romaji english native }
  coverImage { large extraLarge }
  startDate { year month day }
  genres
  description(asHtml: false)
  episodes
  duration
`

export async function anilist(query: string, variables: Record<string, unknown>): Promise<any> {
  const res = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables }),
  })
  if (!res.ok) throw new Error(`Error de AniList (${res.status})`)
  const json = await res.json()
  if (json.errors?.length) throw new Error(`Error de AniList: ${json.errors[0].message}`)
  return json.data
}

const pad = (n: number) => String(n).padStart(2, '0')

/** La descripción de AniList trae <br>, <i> y marcas de spoiler. */
function cleanDescription(text?: string | null): string | null {
  if (!text) return null
  return (
    text
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/~!.*?!~/gs, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim() || null
  )
}

function anilistToResult(m: any): MediaResult {
  const d = m.startDate ?? {}
  return {
    source: 'anilist',
    external_id: String(m.id),
    media_type: 'anime',
    title: m.title?.english || m.title?.romaji || m.title?.native || '',
    original_title: m.title?.romaji ?? null,
    cover_url: m.coverImage?.extraLarge ?? m.coverImage?.large ?? null,
    release_date: d.year ? `${d.year}-${pad(d.month ?? 1)}-${pad(d.day ?? 1)}` : null,
    genres: m.genres ?? [],
    summary: cleanDescription(m.description),
    episodes: m.episodes ?? null,
    runtime_minutes: m.duration ?? null,
  }
}

export async function anilistSearch(query: string): Promise<MediaResult[]> {
  const data = await anilist(
    `query ($search: String) {
      Page(perPage: 12) {
        media(search: $search, type: ANIME, isAdult: false, sort: SEARCH_MATCH) { ${ANILIST_FIELDS} }
      }
    }`,
    { search: query }
  )
  return (data.Page?.media ?? []).map(anilistToResult)
}

/** Anime en tendencia en AniList (hasta 20). */
export async function anilistTrending(): Promise<MediaResult[]> {
  const data = await anilist(
    `query {
      Page(perPage: 20) {
        media(type: ANIME, isAdult: false, sort: TRENDING_DESC) { ${ANILIST_FIELDS} }
      }
    }`,
    {}
  )
  return (data.Page?.media ?? []).map(anilistToResult)
}

/** Próximos episodios de varios anime de AniList, en una consulta. */
export async function anilistUpcoming(ids: string[]): Promise<Upcoming[]> {
  const data = await anilist(
    `query ($ids: [Int]) {
      Page(perPage: 50) {
        media(id_in: $ids, type: ANIME) { id nextAiringEpisode { airingAt episode } }
      }
    }`,
    { ids: ids.map(Number) }
  )
  return (data.Page?.media ?? [])
    .filter((m: any) => m.nextAiringEpisode?.airingAt)
    .map((m: any) => ({
      external_id: String(m.id),
      air_date: new Date(m.nextAiringEpisode.airingAt * 1000).toISOString(),
      season: null,
      episode: m.nextAiringEpisode.episode ?? null,
      name: null,
    }))
}

/** Anime de AniList por id de MyAnimeList (hasta 50 en una consulta). */
export async function anilistByMal(ids: string[]): Promise<(MediaResult & { mal_id: string })[]> {
  const data = await anilist(
    `query ($ids: [Int]) {
      Page(perPage: 50) {
        media(idMal_in: $ids, type: ANIME) { idMal ${ANILIST_FIELDS} }
      }
    }`,
    { ids: ids.map(Number) }
  )
  return (data.Page?.media ?? []).map((m: any) => ({ ...anilistToResult(m), mal_id: String(m.idMal) }))
}

/** Orden de las secuelas: primero lo que sigue la serie (TV), después películas y extras. */
const FORMAT_ORDER = ['TV', 'TV_SHORT', 'ONA', 'MOVIE', 'OVA', 'SPECIAL']

/** Secuelas de un anime de AniList (la temporada siguiente suele ser otra entrada). */
export async function anilistSequels(id: string): Promise<(MediaResult & { format: string | null })[]> {
  const data = await anilist(
    `query ($id: Int) {
      Media(id: $id, type: ANIME) {
        relations { edges { relationType node { type format ${ANILIST_FIELDS} } } }
      }
    }`,
    { id: Number(id) }
  )
  const rank = (f: string | null) => {
    const i = FORMAT_ORDER.indexOf(f ?? '')
    return i < 0 ? FORMAT_ORDER.length : i
  }
  return (data.Media?.relations?.edges ?? [])
    .filter((e: any) => e.relationType === 'SEQUEL' && e.node?.type === 'ANIME')
    .map((e: any) => ({ ...anilistToResult(e.node), format: e.node.format ?? null }))
    .sort((a: { format: string | null }, b: { format: string | null }) => rank(a.format) - rank(b.format))
}

export async function anilistDetails(id: string): Promise<MediaResult> {
  const data = await anilist(`query ($id: Int) { Media(id: $id, type: ANIME) { ${ANILIST_FIELDS} } }`, {
    id: Number(id),
  })
  return anilistToResult(data.Media)
}
