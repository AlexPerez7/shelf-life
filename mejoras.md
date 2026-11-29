# Mejoras

Lo que salió de revisar el proyecto, por área y en orden de impacto. Al hacer una, sacarla de las listas de abajo y anotarla en "Hecho" (y, si cambia algo que se ve, documentarla en `docs/`).

## Hecho

Registro de lo ya resuelto de esta lista (y lo que se sumó en el camino). El detalle de cada cosa que se ve está en `docs/`.

### Rendimiento
- [x] Cache local con debounce (`scheduleWriteCache`), forzada al ocultar la app.
- [x] `memo` en las tarjetas (`GameCard`, `GameCoverCard`, `MediaCoverCard`, `ShelfBook`, filas de `BookList`) y `itemToGame` memoizado.
- [x] Búsqueda sin trabar: texto local con debounce a la URL, valor diferido e índice normalizado (`useLibrarySearch`).
- [x] Contextos partidos en datos y acciones (`useMediaActions` / `useGameActions`).
- [x] Estrenos y tendencias guardados en `localStorage` con TTL (6 h / 24 h).
- [x] Menos pedidos al arrancar: papelera vencida una vez por día y sin probar `deleted_at` si la base no la tiene.
- [x] Cache de portadas del service worker a 2000 entradas.
- [x] Migración `0016` (RLS con `(select auth.uid())` + índice de la biblioteca), aplicada en Supabase.
- [x] Precarga de los trackers y fondo del tema mientras cargan.
- [x] Tandas que se reinician al filtrar y se cargan solas al llegar al final.
- [x] Fuente vietnamita fuera del precache y `fetchpriority` en la portada del detalle.
- Descartadas por ahora: sincronización incremental y separar `supabase-js` (solo si el proyecto crece).

### Accesibilidad
- [x] Hojas inferiores: portal, `inert`, foco que vuelve y botón Cerrar.
- [x] Etiquetas de `GameForm` y del campo de URL de `CoverPicker`.
- [x] Textos de 11 px como mínimo, áreas táctiles de 44 px y tokens `shelf-*` con contraste ≥ 4.5:1 (lomos revisados: ya cumplían).
- [x] Avisos con acción de al menos 8 s y que se pausan al tocarlos.
- [x] Todos los esqueletos avisan "Cargando..." al lector de pantalla: `<Loading />` dentro de cada grupo y `<Skeleton announce />` para uno suelto (`components/Skeleton.tsx`).

### Código
- [x] Ningún warning de fast refresh: en cada contexto (Media, Games, Toast, Confirm, Listas, Cronómetro) el objeto del contexto y su hook viven en un `*Store.ts` y el `*Context.tsx` solo exporta el provider.

### UX
- [x] "Mostrar más" automático al llegar al final de la cuadrícula.
- [x] Cambiar de tracker sin pantalla en blanco.
- [x] Papelera de 30 días también en Juegos y Pantalla (`TrashPage`, `lib/trashQuery.ts`), con "Deshacer" al borrar.
- [x] Sin conexión, crear/borrar listas, agregar a una lista y borrar sesiones ya guardadas quedan desactivados con "Necesita conexión" (`useOnline`), en vez de fallar. Que funcionen sin señal sigue en `plan.md`.
- [x] Importaciones largas: aviso "No cierres la app", confirmación del navegador al cerrar, avance también en Steam y, si se cortan, "se guardaron X de Y". El alta en lote usa `getUserId()` en vez de pedir el usuario al servidor.
- [x] Tests de `gameItem.ts` (incluida la ida y vuelta sin perder `metadata`), `goals.ts`, `csv.ts`, `listEntries.ts` (orden y ausentes de una lista) y `exportData.ts` (paginación de +1000 filas, metas opcionales, papelera fuera del CSV, escapes y BOM).
- [x] `GamesContext` y `MediaContext` comparten `useItemsStore` (carga, cache, auth, revalidación, papelera, detalle y alta en lote): de ~520 líneas entre los dos a ~455, y un arreglo se hace una sola vez.
- [x] Detalles de Pantalla y Libros partidos como el de Juegos: `ScreenDetail` 853 → 323 líneas y `BookDetail` 820 → 323, con sus piezas en `pantalla/detail/` y `libros/detail/`, y `useDeleteItem` común.
- [x] Errores de carga traducidos (`lib/errors.ts`) y con botón "Reintentar" (`LoadError`) en las tres bibliotecas.
- [x] Revalidación en silencio al volver a la app tras más de 5 minutos (`useRevalidateOnReturn`). Queda pendiente el deslizar para refrescar (opcional).

- [x] `useCachedQuery` (`hooks/useCachedQuery.ts` sobre `lib/queryCache.ts`, con test): cache de módulo, pedidos en vuelo compartidos, revalidación al montar o por TTL y cambios optimistas con `setData`; se limpia al cerrar sesión. Con `persist` también guarda en `localStorage` (estrenos y tendencias). Lo usan `TimeToBeat`, `GameDeals`, `usePlaySessions`, `useItemListIds`, `useListItemIds`, `useActivity`, `useGoals`, `useUpcoming` y `useTrending`: al volver a una pantalla se ve lo cargado al instante.

- [x] `media-search` partida por proveedor: `index.ts` (modos y validación, ~200 líneas), `tmdb.ts`, `anilist.ts`, `books.ts` (Open Library y Google Books), `covers.ts` (portadas alternativas) y `types.ts`. Sin cambios de comportamiento; se publica igual con `functions.yml`.

- [x] Tests de `dates.ts`, `status.ts` y `steam.ts`: toda la lógica pura de `src/lib` queda cubierta.
- [x] El plan original pasó de la raíz a `docs/historia.md`.

- [x] Quitadas las redirecciones de la app solo de juegos (`legacyRoutes`: `/home`, `/game/:id`, `/dashboard`...). Esos links viejos ahora caen en el inicio.

- [x] Búsqueda global (`/buscar`, desde la lupa del inicio): juegos, películas, series, anime y libros a la vez, por título, autor o saga, con los mejores resultados primero (`lib/globalSearch.ts`, con test).

### Extra (no estaba en la lista)
- [x] Cartel "Hay una versión nueva de Shelf Life" tras un deploy, con revisión al volver a la app (`UpdatePrompt`).

## Rendimiento

El área está hecha en lo que importa. Quedan dos ideas que solo valen si el proyecto crece; no conviene tocarlas antes.

### Baja

1. **Sincronización incremental.** Hoy cada apertura baja la biblioteca completa (sin los textos largos, ya es liviana). Se podría pedir solo lo que cambió (`updated_at > última carga`), pero los borrados no dejan rastro: hace falta una tabla de borrados o comparar ids. Vale la pena solo si las bibliotecas crecen a varios miles.
2. **`supabase-js` pesa ~54 KB gzip** e incluye Realtime, que no se usa. Separarlo exigiría usar `auth-js`, `postgrest-js`, `functions-js` y `storage-js` por separado: mucho cambio para ~15-20 KB. Evaluar solo si el primer arranque se vuelve un problema.

## Código

Estado: build y 255 tests en verde; oxlint da 6 warnings (4 `set-state-in-effect`, 2 `purity`).

### Media

1. **Aplicar la migración `0017`** (borra `games`, `play_sessions` y `list_games`; escrita, sin aplicar). Antes, exportar el respaldo JSON desde Ajustes; al aplicarla, sacar este punto.

### Alta

1. **Juegos tiene su propio modelo encima de `items`.** `Game` se traduce desde y hacia `Item` en `lib/gameItem.ts`, y por eso hay piezas duplicadas: `GameCard`/`MediaCoverCard`, `StatusPicker`/`ItemStatusSheet`, `GameForm`/`MediaForm`, `logSession`/`logActivity`. Es la mayor fuente de doble trabajo del proyecto. Se hace por etapas, cada una con build y tests en verde:
   - [x] **1. Estados:** Juegos usa los de `Item` (`wishlist`, `planned`, `in_progress`, `paused`, `completed`, `dropped`); el filtro de la URL pasa a `?estado=in_progress`, como Pantalla y Libros. Etiquetas, colores e íconos siguen en `lib/status.ts`.
   - [x] **2. Horas → minutos:** `Game.time_spent_minutes` en lugar de `hours_played`; las pantallas muestran horas con `minutesToHours` (`lib/media.ts`) y Steam se convierte al importar.
   - [ ] **3. Género y plataforma como listas** (`genres`, `metadata.platforms`) en vez de texto con comas (`parseTags` desaparece del adaptador).
   - [ ] **4. Fecha de estreno** como `release_date` ('YYYY-MM-DD') en vez de segundos unix, y `igdb_id`/`steam_appid` desde `source`/`external_id`/`metadata`.
   - [ ] **5. Porcentajes de avance** (`story/general/completionist_percent`) directo desde `metadata`.
   - [ ] **6. Pantallas y componentes** (`GameCard`, `GameForm`, `StatusPicker`...) sobre `Item`, unificando con los de Pantalla y Libros donde se pueda; `logSession` → `logActivity`.
   - [ ] **7. Borrar** `gameItem.ts`, `Game`/`NewGame` y `GamesContext` (queda `useMedia`).

## Accesibilidad
- [x] Hojas inferiores: portal, `inert`, foco que vuelve y botón Cerrar.
- [x] Etiquetas de `GameForm` y del campo de URL de `CoverPicker`.
- [x] Textos de 11 px como mínimo, áreas táctiles de 44 px y tokens `shelf-*` con contraste ≥ 4.5:1 (lomos revisados: ya cumplían).
- [x] Avisos con acción de al menos 8 s y que se pausan al tocarlos.
- [x] Todos los esqueletos avisan "Cargando..." al lector de pantalla: `<Loading />` dentro de cada grupo y `<Skeleton announce />` para uno suelto (`components/Skeleton.tsx`).

### Código
- [x] Ningún warning de fast refresh: en cada contexto (Media, Games, Toast, Confirm, Listas, Cronómetro) el objeto del contexto y su hook viven en un `*Store.ts` y el `*Context.tsx` solo exporta el provider.

### UX
- [x] "Mostrar más" automático al llegar al final de la cuadrícula.
- [x] Cambiar de tracker sin pantalla en blanco.
- [x] Papelera de 30 días también en Juegos y Pantalla (`TrashPage`, `lib/trashQuery.ts`), con "Deshacer" al borrar.
- [x] Sin conexión, crear/borrar listas, agregar a una lista y borrar sesiones ya guardadas quedan desactivados con "Necesita conexión" (`useOnline`), en vez de fallar. Que funcionen sin señal sigue en `plan.md`.
- [x] Importaciones largas: aviso "No cierres la app", confirmación del navegador al cerrar, avance también en Steam y, si se cortan, "se guardaron X de Y". El alta en lote usa `getUserId()` en vez de pedir el usuario al servidor.
- [x] Tests de `gameItem.ts` (incluida la ida y vuelta sin perder `metadata`), `goals.ts`, `csv.ts`, `listEntries.ts` (orden y ausentes de una lista) y `exportData.ts` (paginación de +1000 filas, metas opcionales, papelera fuera del CSV, escapes y BOM).
- [x] `GamesContext` y `MediaContext` comparten `useItemsStore` (carga, cache, auth, revalidación, papelera, detalle y alta en lote): de ~520 líneas entre los dos a ~455, y un arreglo se hace una sola vez.
- [x] Detalles de Pantalla y Libros partidos como el de Juegos: `ScreenDetail` 853 → 323 líneas y `BookDetail` 820 → 323, con sus piezas en `pantalla/detail/` y `libros/detail/`, y `useDeleteItem` común.
- [x] Errores de carga traducidos (`lib/errors.ts`) y con botón "Reintentar" (`LoadError`) en las tres bibliotecas.
- [x] Revalidación en silencio al volver a la app tras más de 5 minutos (`useRevalidateOnReturn`). Queda pendiente el deslizar para refrescar (opcional).

- [x] `useCachedQuery` (`hooks/useCachedQuery.ts` sobre `lib/queryCache.ts`, con test): cache de módulo, pedidos en vuelo compartidos, revalidación al montar o por TTL y cambios optimistas con `setData`; se limpia al cerrar sesión. Con `persist` también guarda en `localStorage` (estrenos y tendencias). Lo usan `TimeToBeat`, `GameDeals`, `usePlaySessions`, `useItemListIds`, `useListItemIds`, `useActivity`, `useGoals`, `useUpcoming` y `useTrending`: al volver a una pantalla se ve lo cargado al instante.

- [x] `media-search` partida por proveedor: `index.ts` (modos y validación, ~200 líneas), `tmdb.ts`, `anilist.ts`, `books.ts` (Open Library y Google Books), `covers.ts` (portadas alternativas) y `types.ts`. Sin cambios de comportamiento; se publica igual con `functions.yml`.

- [x] Tests de `dates.ts`, `status.ts` y `steam.ts`: toda la lógica pura de `src/lib` queda cubierta.
- [x] El plan original pasó de la raíz a `docs/historia.md`.

- [x] Quitadas las redirecciones de la app solo de juegos (`legacyRoutes`: `/home`, `/game/:id`, `/dashboard`...). Esos links viejos ahora caen en el inicio.

- [x] Búsqueda global (`/buscar`, desde la lupa del inicio): juegos, películas, series, anime y libros a la vez, por título, autor o saga, con los mejores resultados primero (`lib/globalSearch.ts`, con test).

### Extra (no estaba en la lista)
- [x] Cartel "Hay una versión nueva de Shelf Life" tras un deploy, con revisión al volver a la app (`UpdatePrompt`).

## Rendimiento

El área está hecha en lo que importa. Quedan dos ideas que solo valen si el proyecto crece; no conviene tocarlas antes.

### Baja

1. **Sincronización incremental.** Hoy cada apertura baja la biblioteca completa (sin los textos largos, ya es liviana). Se podría pedir solo lo que cambió (`updated_at > última carga`), pero los borrados no dejan rastro: hace falta una tabla de borrados o comparar ids. Vale la pena solo si las bibliotecas crecen a varios miles.
2. **`supabase-js` pesa ~54 KB gzip** e incluye Realtime, que no se usa. Separarlo exigiría usar `auth-js`, `postgrest-js`, `functions-js` y `storage-js` por separado: mucho cambio para ~15-20 KB. Evaluar solo si el primer arranque se vuelve un problema.

## Código

Estado: build y 255 tests en verde; oxlint da 6 warnings (4 `set-state-in-effect`, 2 `purity`).

### Media

1. **Aplicar la migración `0017`** (borra `games`, `play_sessions` y `list_games`; escrita, sin aplicar). Antes, exportar el respaldo JSON desde Ajustes; al aplicarla, sacar este punto.

### Alta

1. **Juegos tiene su propio modelo encima de `items`.** `Game` (con estados en español: `jugando`, `completado`) se traduce desde y hacia `Item` en `lib/gameItem.ts`, y por eso hay piezas duplicadas: `GameCard`/`MediaCoverCard`, `StatusPicker`/`ItemStatusSheet`, `GameForm`/`MediaForm`, `logSession`/`logActivity`. Es la mayor fuente de doble trabajo del proyecto.
   - Propuesta (grande, por etapas): que Juegos use `Item` directo, con sus etiquetas en `mediaSections` como Pantalla y Libros. Los tests de `gameItem.ts` ya están; falta ir migrando pantalla por pantalla hasta poder borrar el adaptador.

## Accesibilidad

Lo grande está hecho (hojas inferiores, etiquetas de formularios, tamaños, contraste, toasts, esqueletos). Queda verificar en un teléfono.

### Baja

1. **Probar con un lector de pantalla real** (TalkBack / VoiceOver) las hojas inferiores y los formularios: el foco y el `inert` están hechos por criterio, no verificados en un teléfono.

## UX

Lo importante está hecho; queda una idea menor.

1. **Orden y vistas que se pierden entre dispositivos:** las preferencias de vista viven en `localStorage` (por diseño). Si se usa en varios dispositivos, podrían guardarse en `profiles`.
