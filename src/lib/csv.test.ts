import { describe, expect, it } from 'vitest'
import { parseCsv } from './csv'

describe('parseCsv', () => {
  it('separa filas y columnas', () => {
    expect(parseCsv('a,b,c\n1,2,3')).toEqual([
      ['a', 'b', 'c'],
      ['1', '2', '3'],
    ])
  })

  it('respeta comas dentro de comillas', () => {
    expect(parseCsv('titulo,autor\n"Dune, parte 1",Herbert')).toEqual([
      ['titulo', 'autor'],
      ['Dune, parte 1', 'Herbert'],
    ])
  })

  it('convierte comillas dobles escapadas', () => {
    expect(parseCsv('"Dijo ""hola"""')).toEqual([['Dijo "hola"']])
  })

  it('acepta saltos de línea dentro de un campo', () => {
    expect(parseCsv('nota,x\n"línea 1\nlínea 2",y')).toEqual([
      ['nota', 'x'],
      ['línea 1\nlínea 2', 'y'],
    ])
  })

  it('entiende \\r\\n y \\r como fin de fila', () => {
    expect(parseCsv('a,b\r\n1,2\r\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ])
    expect(parseCsv('a,b\r1,2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ])
  })

  it('ignora el BOM del principio', () => {
    expect(parseCsv('﻿a,b\n1,2')[0]).toEqual(['a', 'b'])
  })

  it('conserva los campos vacíos y descarta las filas vacías', () => {
    expect(parseCsv('a,,c\n\n,,\n1,2,3\n')).toEqual([
      ['a', '', 'c'],
      ['1', '2', '3'],
    ])
  })

  it('la última fila no necesita salto final', () => {
    expect(parseCsv('a,b\n1,')).toEqual([
      ['a', 'b'],
      ['1', ''],
    ])
  })

  it('texto vacío da cero filas', () => {
    expect(parseCsv('')).toEqual([])
  })
})
