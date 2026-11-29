import { describe, expect, it } from 'vitest'
import { steamGameToNewGame, type SteamGame } from './steam'
import type { IgdbSearchResult } from '../types/game'

const game: SteamGame = { appid: 620, name: 'Portal 2', hours_played: 12, cover_url: 'https://steam/620.jpg' }

describe('steamGameToNewGame', () => {
  it('con horas, queda jugando; sin horas, pendiente', () => {
    expect(steamGameToNewGame(game).status).toBe('in_progress')
    expect(steamGameToNewGame({ ...game, hours_played: 0 }).status).toBe('planned')
  })

  it('sin IGDB usa los datos de Steam', () => {
    expect(steamGameToNewGame(game)).toEqual({
      title: 'Portal 2',
      status: 'in_progress',
      time_spent_minutes: 720,
      cover_url: 'https://steam/620.jpg',
      metadata: { platforms: ['PC'], steam_appid: 620 },
    })
  })

  it('con IGDB completa los datos pero mantiene el nombre de Steam', () => {
    const igdb = {
      id: 72,
      name: 'Portal 2 (IGDB)',
      cover_url: 'https://igdb/cover.jpg',
      genres: ['Puzzle', 'Aventura'],
      summary: 'Sinopsis',
      first_release_date: 1303171200,
    } as IgdbSearchResult
    const res = steamGameToNewGame(game, igdb)
    expect(res).toMatchObject({
      title: 'Portal 2',
      cover_url: 'https://igdb/cover.jpg',
      source: 'igdb',
      external_id: '72',
      genres: ['Puzzle', 'Aventura'],
      summary: 'Sinopsis',
      release_date: '2011-04-19',
      metadata: { platforms: ['PC'], steam_appid: 620 },
    })
  })

  it('IGDB sin sinopsis ni fecha no deja null', () => {
    const igdb = { id: 1, name: 'x', cover_url: null, genres: [], summary: null, first_release_date: null } as unknown as IgdbSearchResult
    const res = steamGameToNewGame(game, igdb)
    expect(res.summary).toBe('')
    expect(res.release_date).toBeUndefined()
    expect(res.cover_url).toBe('https://steam/620.jpg')
  })
})
