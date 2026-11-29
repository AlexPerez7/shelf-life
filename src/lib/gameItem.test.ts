import { describe, expect, it } from 'vitest'
import { gameChangesToItem, gameStatusFromItem, itemToGame, newGameToItem } from './gameItem'
import { makeItem } from '../test/factories'
import type { ItemStatus } from '../types/item'

describe('estados', () => {
  it('traduce cada estado de Item al de Juegos', () => {
    const expected: Record<ItemStatus, string> = {
      wishlist: 'deseado',
      planned: 'pendiente',
      in_progress: 'jugando',
      paused: 'en_pausa',
      completed: 'completado',
      dropped: 'abandonado',
    }
    for (const [status, game] of Object.entries(expected)) {
      expect(gameStatusFromItem(status as ItemStatus)).toBe(game)
    }
  })
})

describe('itemToGame', () => {
  it('traduce los campos y los datos propios del jsonb', () => {
    const item = makeItem({
      media_type: 'game',
      status: 'in_progress',
      time_spent_minutes: 95,
      genres: ['RPG', 'Acción'],
      release_date: '2020-01-02',
      source: 'igdb',
      external_id: '1234',
      metadata: { platforms: ['PC', 'PS5'], steam_appid: 42, story_percent: 60 },
    })
    const game = itemToGame(item)
    expect(game).toMatchObject({
      id: item.id,
      status: 'jugando',
      hours_played: 1.6,
      genre: 'RPG, Acción',
      platform: 'PC, PS5',
      igdb_id: 1234,
      steam_appid: 42,
      story_percent: 60,
      general_percent: 0,
      completionist_percent: 0,
      first_release_date: Date.UTC(2020, 0, 2) / 1000,
    })
  })

  it('deja en null lo que no hay', () => {
    const game = itemToGame(makeItem({ media_type: 'game' }))
    expect(game.platform).toBeNull()
    expect(game.genre).toBeNull()
    expect(game.igdb_id).toBeNull()
    expect(game.first_release_date).toBeNull()
    expect(game.steam_appid).toBeNull()
  })

  it('no toma por IGDB una fuente que no lo es', () => {
    expect(itemToGame(makeItem({ source: 'tmdb', external_id: '9' })).igdb_id).toBeNull()
  })

  it('devuelve el mismo Game para el mismo Item (para los memo)', () => {
    const item = makeItem({ media_type: 'game' })
    expect(itemToGame(item)).toBe(itemToGame(item))
  })
})

describe('gameChangesToItem', () => {
  it('solo escribe lo que cambió', () => {
    expect(gameChangesToItem({ notes: 'hola' })).toEqual({ notes: 'hola' })
  })

  it('traduce el estado y las horas a minutos', () => {
    expect(gameChangesToItem({ status: 'completado', hours_played: 2.5 })).toEqual({
      status: 'completed',
      time_spent_minutes: 150,
    })
  })

  it('no deja minutos negativos', () => {
    expect(gameChangesToItem({ hours_played: -3 }).time_spent_minutes).toBe(0)
  })

  it('traduce género y fecha de salida', () => {
    const out = gameChangesToItem({ genre: 'RPG, , Acción', first_release_date: Date.UTC(2021, 4, 6) / 1000 })
    expect(out.genres).toEqual(['RPG', 'Acción'])
    expect(out.release_date).toBe('2021-05-06')
    expect(gameChangesToItem({ first_release_date: null }).release_date).toBeNull()
  })

  it('traduce el id de IGDB y lo limpia con null', () => {
    expect(gameChangesToItem({ igdb_id: 77 })).toEqual({ source: 'igdb', external_id: '77' })
    expect(gameChangesToItem({ igdb_id: null })).toEqual({ source: null, external_id: null })
  })

  it('al cambiar una plataforma conserva el resto del jsonb', () => {
    const out = gameChangesToItem({ platform: 'PC, Switch' }, { steam_appid: 5, story_percent: 40 })
    expect(out.metadata).toEqual({ steam_appid: 5, story_percent: 40, platforms: ['PC', 'Switch'] })
  })

  it('no toca el jsonb si no cambió nada de él', () => {
    expect(gameChangesToItem({ title: 'Otro' }, { steam_appid: 5 })).not.toHaveProperty('metadata')
  })
})

describe('ida y vuelta Item → Game → Item', () => {
  it('no pierde datos ni metadata al volver', () => {
    const item = makeItem({
      media_type: 'game',
      status: 'paused',
      time_spent_minutes: 120,
      genres: ['Aventura'],
      release_date: '2019-09-30',
      source: 'igdb',
      external_id: '55',
      metadata: { platforms: ['PC'], steam_appid: 7, story_percent: 10, general_percent: 20, completionist_percent: 30 },
    })
    const game = itemToGame(item)
    const back = gameChangesToItem(game, item.metadata)
    expect(back.status).toBe(item.status)
    expect(back.time_spent_minutes).toBe(item.time_spent_minutes)
    expect(back.genres).toEqual(item.genres)
    expect(back.release_date).toBe(item.release_date)
    expect(back.source).toBe(item.source)
    expect(back.external_id).toBe(item.external_id)
    expect(back.metadata).toEqual(item.metadata)
  })
})

describe('newGameToItem', () => {
  it('arma un ítem de tipo juego con su título', () => {
    const out = newGameToItem({ title: 'Hades', status: 'jugando', platform: 'PC' })
    expect(out).toMatchObject({ media_type: 'game', title: 'Hades', status: 'in_progress' })
    expect(out.metadata).toEqual({ platforms: ['PC'] })
  })
})
