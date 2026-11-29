import { describe, expect, it } from 'vitest'
import { dateToYear, igdbIdOf, igdbWrite, metadataWrite, percentOf, platformsOf, steamAppIdOf, yearToDate } from './gameFields'
import { makeItem } from '../test/factories'

describe('accesores', () => {
  it('lee id de IGDB, plataformas, Steam y porcentajes', () => {
    const g = makeItem({
      media_type: 'game',
      source: 'igdb',
      external_id: '1234',
      metadata: { platforms: ['PC', 'PS5'], steam_appid: 42, story_percent: 60 },
    })
    expect(igdbIdOf(g)).toBe(1234)
    expect(platformsOf(g)).toEqual(['PC', 'PS5'])
    expect(steamAppIdOf(g)).toBe(42)
    expect(percentOf(g, 'story_percent')).toBe(60)
    expect(percentOf(g, 'general_percent')).toBe(0)
  })

  it('sin datos: nulos y vacíos', () => {
    const g = makeItem({ media_type: 'game' })
    expect(igdbIdOf(g)).toBeNull()
    expect(platformsOf(g)).toEqual([])
    expect(steamAppIdOf(g)).toBeNull()
  })

  it('un external_id de otra fuente no es de IGDB', () => {
    expect(igdbIdOf(makeItem({ source: 'tmdb', external_id: '55' }))).toBeNull()
  })
})

describe('escritura', () => {
  it('igdbWrite escribe y quita', () => {
    expect(igdbWrite(7)).toEqual({ source: 'igdb', external_id: '7' })
    expect(igdbWrite(null)).toEqual({ source: null, external_id: null })
  })

  it('metadataWrite conserva el resto del jsonb', () => {
    const g = makeItem({ metadata: { platforms: ['PC'], steam_appid: 1 } })
    expect(metadataWrite(g, { story_percent: 40 })).toEqual({
      metadata: { platforms: ['PC'], steam_appid: 1, story_percent: 40 },
    })
    expect(metadataWrite(undefined, { platforms: ['Switch'] })).toEqual({ metadata: { platforms: ['Switch'] } })
  })
})

describe('año de estreno', () => {
  it('ida y vuelta', () => {
    expect(yearToDate(' 2020 ')).toBe('2020-01-01')
    expect(dateToYear('2020-01-01')).toBe('2020')
    expect(dateToYear(null)).toBe('')
  })

  it('texto que no es un año', () => {
    expect(yearToDate('')).toBeUndefined()
    expect(yearToDate('20')).toBeUndefined()
    expect(yearToDate('2020a')).toBeUndefined()
  })
})
