import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeItem } from '../test/factories'

// Tablas falsas: cada una devuelve sus filas respetando range() como Supabase.
const tables: Record<string, unknown[]> = {}
const failing = new Set<string>()

vi.mock('./supabaseClient', () => ({
  ensureSession: async () => {},
  supabase: {
    from: (table: string) => ({
      select: () => ({
        order: () => ({
          range: async (from: number, to: number) =>
            failing.has(table)
              ? { data: null, error: new Error(`sin ${table}`) }
              : { data: (tables[table] ?? []).slice(from, to + 1), error: null },
        }),
      }),
    }),
  },
}))

import { exportCsv, exportJson } from './exportData'

beforeEach(() => {
  for (const k of Object.keys(tables)) delete tables[k]
  failing.clear()
})

describe('exportJson', () => {
  it('incluye las cinco tablas y baja más de 1000 filas', async () => {
    tables.items = Array.from({ length: 2300 }, (_, i) => ({ id: `i${i}` }))
    tables.activity_log = [{ id: 'a1' }]
    tables.lists = [{ id: 'l1' }]
    tables.list_items = [{ id: 'li1' }]
    tables.goals = [{ year: 2026 }]
    const data = JSON.parse(await (await exportJson()).text())
    expect(data.app).toBe('Shelf Life')
    expect(data.items).toHaveLength(2300)
    expect(data.activity_log).toHaveLength(1)
    expect(data.lists).toHaveLength(1)
    expect(data.list_items).toHaveLength(1)
    expect(data.goals).toHaveLength(1)
  })

  it('sin la tabla de metas igual exporta', async () => {
    failing.add('goals')
    tables.items = [{ id: 'i1' }]
    const data = JSON.parse(await (await exportJson()).text())
    expect(data.goals).toEqual([])
    expect(data.items).toHaveLength(1)
  })

  it('si falla una tabla principal, no entrega un respaldo incompleto', async () => {
    failing.add('lists')
    await expect(exportJson()).rejects.toThrow('sin lists')
  })
})

describe('exportCsv', () => {
  it('empieza con BOM y encabezados, y escapa comas, comillas y saltos', async () => {
    tables.items = [
      makeItem({ title: 'Dune, "Parte 1"', notes: 'línea 1\nlínea 2', genres: ['SF', 'Épico'], is_favorite: true }),
    ]
    const blob = await exportCsv()
    // text() descarta el BOM al decodificar: se mira en los bytes.
    expect([...new Uint8Array(await blob.arrayBuffer()).slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    const [header, ...rest] = (await blob.text()).split('\r\n')
    expect(header.split(',')[0]).toBe('tipo')
    const body = rest.join('\r\n')
    expect(body).toContain('"Dune, ""Parte 1"""')
    expect(body).toContain('"línea 1\nlínea 2"')
    expect(body).toContain('SF; Épico')
    expect(body).toContain('sí')
  })

  it('deja afuera lo que está en la papelera', async () => {
    tables.items = [
      makeItem({ title: 'Vivo' }),
      makeItem({ title: 'Borrado', deleted_at: '2026-02-01T00:00:00Z' }),
    ]
    const text = await (await exportCsv()).text()
    expect(text).toContain('Vivo')
    expect(text).not.toContain('Borrado')
  })

  it('campos vacíos quedan vacíos, no "null"', async () => {
    tables.items = [makeItem({ title: 'X' })]
    const text = await (await exportCsv()).text()
    expect(text).not.toMatch(/null|undefined/)
  })
})
