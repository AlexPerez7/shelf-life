/** Título comparable: sin tildes, mayúsculas ni signos. */
export const normTitle = (t: string) =>
  t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
