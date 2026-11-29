# Mejoras

Lo que salió de revisar el proyecto, por área y en orden de impacto. Al hacer una, sacarla de acá (y, si cambia algo que se ve, documentarla en `docs/`).

## Rendimiento

Punto de partida (build del 29/11/2026): el código ya está bien dividido (`lazy` por tracker, chunks propios de React y Supabase, portadas al tamaño justo, tandas y `cv-auto` en listas largas). Lo que sigue es lo que más se nota en un teléfono de gama media con bibliotecas grandes.

### Alta

1. **La cache local se reescribe entera en cada cambio.** `GamesContext` y `MediaContext` hacen `writeCache(..., items)` en un efecto sobre `items`: cada toque optimista (+1 episodio, página, estado) serializa toda la biblioteca con `JSON.stringify` y la escribe en `localStorage`, de forma sincrónica y en el hilo principal. Con cientos o miles de libros son decenas de ms por toque.
   - Propuesta: escribir con debounce (~1 s) y en `requestIdleCallback` cuando exista, y forzar la escritura en `visibilitychange` (oculta) / `pagehide` para no perder lo último.
   - Archivos: `src/lib/localCache.ts` (un `scheduleWriteCache`), `src/contexts/GamesContext.tsx`, `src/contexts/MediaContext.tsx`.

2. **Cada cambio vuelve a dibujar todas las tarjetas.** No hay ningún `React.memo` en el proyecto, y en Juegos `games = items.map(itemToGame)` crea un `Game` nuevo para todos los juegos en cada cambio, así que ni siquiera un `memo` serviría.
   - Propuesta: memoizar `itemToGame` por ítem (un `WeakMap<Item, Game>`: los ítems que no cambiaron conservan su objeto) y envolver en `memo` las piezas que se repiten: `GameCard`, `GameCoverCard`, `MediaCoverCard`, `ShelfBook` y las filas de `BookList`. Para que sirva, los `onOpen={() => ...}` en línea pasan a un callback estable que recibe el ítem.
   - Archivos: `src/lib/gameItem.ts`, `src/contexts/GamesContext.tsx`, los componentes nombrados y quienes los usan (`Library`, `ScreenLibrary`, `Bookshelf`, `BookList`).

3. **La búsqueda trabaja de más en cada tecla.** Cada letra hace `setSearchParams` (navegación del router: se vuelve a dibujar el tracker entero) y vuelve a pasar por `normalizeSearch` el título y los autores de toda la biblioteca.
   - Propuesta: precomputar el texto normalizado de cada ítem en un `useMemo` sobre la biblioteca (`Map<id, string>`, solo cambia cuando cambian los datos), filtrar con `useDeferredValue(query)` para que el input no se trabe, y mantener el texto del input en estado local sincronizando la URL con debounce (~300 ms; así se sigue conservando al volver del detalle).
   - Archivos: `src/trackers/libros/BooksLibrary.tsx`, `src/trackers/pantalla/ScreenLibrary.tsx`, `src/trackers/juegos/Library.tsx`; quizá un hook común (`useLibrarySearch`).

4. **Un solo valor por contexto.** `GamesContext` y `MediaContext` exponen datos y acciones juntos: cuando cambian `items`, `pendingCount` o `syncError`, se vuelven a dibujar sus ~34 consumidores, incluso los que solo llaman a `updateItem` o `logActivity` (hojas, botones de avance rápido).
   - Propuesta: separar un contexto de acciones (funciones estables) del de datos, con `useMediaActions()` / `useGameActions()` para los que solo escriben. `useMedia()` sigue devolviendo todo, así el cambio puede ser gradual.

### Media

5. **Los próximos episodios se piden en cada apertura.** `useUpcoming` guarda la respuesta solo en memoria, y el modo `upcoming` hace hasta 40 llamadas a TMDB/AniList: cada vez que se abre la PWA, el inicio espera esa ronda para mostrar "Estrenos". Lo mismo pasa con `useTrending` (cambia una vez por semana).
   - Propuesta: guardar el resultado en `localStorage` con fecha (TTL ~6 h para estrenos, ~24 h para tendencias), pintar desde ahí al instante y revalidar solo si venció.
   - Archivos: `src/hooks/useUpcoming.ts`, `src/hooks/useTrending.ts` (usar `readCache`/`writeCache`, que ya guardan `savedAt`).

6. **Pedidos de más al arrancar.**
   - `MediaContext` borra la papelera vencida en cada carga: un request extra en cada apertura. Alcanza con una vez por día (marca con la fecha en `localStorage`).
   - Sin la migración 0015, cada carga prueba primero con `deleted_at` y falla: dos requests. Si `TRASH_KEY` ya dice `'0'`, ir directo a la consulta sin papelera (y volver a probar de vez en cuando, por si se aplicó la migración).

7. **Las imágenes en cache no alcanzan para una biblioteca grande.** El cache de portadas del service worker tiene `maxEntries: 500`, y cada portada puede estar en dos tamaños (`thumb` y `poster`). Con más de ~250 títulos, recorrer el librero va expulsando portadas y bajándolas de nuevo (y sin conexión aparecen huecos).
   - Propuesta: subir a ~2000; `purgeOnQuotaError` ya protege si el navegador se queda sin espacio. Archivo: `vite.config.ts`.

8. **RLS evalúa `auth.uid()` por fila.** Las políticas de `items`, `activity_log`, `goals`, `lists` y `list_items` usan `auth.uid() = user_id`; Supabase recomienda `(select auth.uid()) = user_id`, que se evalúa una vez por consulta. Con miles de filas (la carga de la biblioteca, la actividad de "todo el tiempo") se nota en el tiempo de respuesta.
   - Propuesta: migración `0016` que recree esas políticas con el `select` (y documentarla en `docs/setup.md`). De paso, un índice `items (user_id, media_type, created_at desc)` para la consulta de la biblioteca, que ordena por `created_at`.

9. **Cambiar de tracker muestra un instante en blanco.** Los trackers se cargan con `lazy` y el `Suspense` tiene `fallback={null}`: al tocar un tracker desde el inicio, el módulo (20-36 KB) se descarga si hace falta y se evalúa recién ahí.
   - Propuesta: después de pintar el inicio, precargar los tres trackers en `requestIdleCallback` (`import('./trackers/...')`), y usar un fallback con el fondo del tema en vez de `null`.
   - Archivos: `src/App.tsx`, `src/pages/Hub.tsx`.

### Baja

10. **Sincronización incremental.** Hoy cada apertura baja la biblioteca completa (sin los textos largos, ya es liviana). Se podría pedir solo lo que cambió (`updated_at > última carga`), pero los borrados no dejan rastro: hace falta una tabla de borrados o comparar ids. Vale la pena solo si las bibliotecas crecen a varios miles.
11. **Las tandas no se reinician al filtrar.** `useBatch` conserva el límite al cambiar la búsqueda o el filtro: si se mostraron 300 y se filtra, se siguen dibujando hasta 300. Reiniciarlo cuando cambia la consulta, y de paso cargar la siguiente tanda sola al llegar al final (`IntersectionObserver` sobre `ShowMore`).
12. **Fuentes precacheadas que casi no se usan.** Bricolage vietnamita (~9 KB) entra al precache; sumarla a `globIgnores` como las de Lora.
13. **`supabase-js` pesa ~54 KB gzip** e incluye Realtime, que no se usa. Separarlo exigiría usar `auth-js`, `postgrest-js`, `functions-js` y `storage-js` por separado: mucho cambio para ~15-20 KB. Evaluar solo si el primer arranque se vuelve un problema.
14. **Portada del detalle.** La imagen principal del detalle (`eager`) podría llevar `fetchpriority="high"` para que el navegador la pida antes que el resto.
