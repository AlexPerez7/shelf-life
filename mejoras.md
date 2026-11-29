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
- [x] Esqueleto de la cuadrícula con "Cargando..." para el lector de pantalla.

### Código
- [x] Los contextos de Media y Games ya no tienen warnings de fast refresh (hooks en `mediaStore.ts` y `gamesStore.ts`).

### UX
- [x] "Mostrar más" automático al llegar al final de la cuadrícula.
- [x] Cambiar de tracker sin pantalla en blanco.

### Extra (no estaba en la lista)
- [x] Cartel "Hay una versión nueva de Shelf Life" tras un deploy, con revisión al volver a la app (`UpdatePrompt`).

## Rendimiento

El área está hecha en lo que importa. Quedan dos ideas que solo valen si el proyecto crece; no conviene tocarlas antes.

### Baja

1. **Sincronización incremental.** Hoy cada apertura baja la biblioteca completa (sin los textos largos, ya es liviana). Se podría pedir solo lo que cambió (`updated_at > última carga`), pero los borrados no dejan rastro: hace falta una tabla de borrados o comparar ids. Vale la pena solo si las bibliotecas crecen a varios miles.
2. **`supabase-js` pesa ~54 KB gzip** e incluye Realtime, que no se usa. Separarlo exigiría usar `auth-js`, `postgrest-js`, `functions-js` y `storage-js` por separado: mucho cambio para ~15-20 KB. Evaluar solo si el primer arranque se vuelve un problema.

## Código

Estado: build y 165 tests en verde; oxlint da 18 warnings (12 `set-state-in-effect`, 5 `only-export-components`, 1 `purity`).

### Alta

1. **`GamesContext` y `MediaContext` son casi el mismo archivo.** Repiten el listener de `onAuthStateChange`, la cache local, `fetch` con `hasLoaded`, `loadDetail`, el alta en lote y el armado del valor (~150 líneas iguales). Cualquier arreglo (como el debounce de la cache, ya hecho) hay que hacerlo dos veces.
   - Propuesta: un hook común `useItemsStore({ scope: 'games' | 'media', cachePrefix, query })` que devuelva `items`, `setItems`, `loading`, `error`, `loadDetail`, `addMany` y el `sync`; cada provider queda con lo suyo (la traducción a `Game`, la papelera).

2. **Juegos tiene su propio modelo encima de `items`.** `Game` (con estados en español: `jugando`, `completado`) se traduce desde y hacia `Item` en `lib/gameItem.ts`, y por eso hay piezas duplicadas: `GameCard`/`MediaCoverCard`, `StatusPicker`/`ItemStatusSheet`, `GameForm`/`MediaForm`, `logSession`/`logActivity`. Es la mayor fuente de doble trabajo del proyecto.
   - Propuesta (grande, por etapas): que Juegos use `Item` directo, con sus etiquetas en `mediaSections` como Pantalla y Libros. Primero tests de `gameItem.ts` (ver punto 5), después ir migrando pantalla por pantalla hasta poder borrar el adaptador.

3. **Los detalles de Pantalla y Libros son archivos enormes.** `ScreenDetail.tsx` (831 líneas) y `BookDetail.tsx` (820) mezclan carga, autoguardado, cronómetro, hojas y secciones. Juegos ya resolvió lo mismo con `juegos/detail/` (un hook por lógica y una sección por archivo).
   - Propuesta: el mismo esquema, `pantalla/detail/` y `libros/detail/`, empezando por sacar el borrador con autoguardado (`useItemDraft`, que puede compartirse) y las secciones más largas.

### Media

4. **Muchos hooks de carga hechos a mano.** `useLists`, `useItemListIds`, `usePlaySessions`, `TimeToBeat`, `GameDeals`, `useActivity`, `useGoals`, `useUpcoming` y `useTrending` repiten "estado + `useEffect` + `setLoading` + cache de módulo + cancelación". De ahí sale la mayoría de los warnings `set-state-in-effect`, y cada uno cachea distinto.
   - Propuesta: un hook chico propio (`useCachedQuery(key, fetcher, { ttl, persist })`) con cache de módulo, revalidación al montar y opción de guardar en `localStorage` (cubre también lo ya hecho de estrenos y tendencias). Sin sumar una librería.

5. **Lógica pura sin tests.** De `src/lib` no tienen test: `gameItem.ts` (137 líneas, traduce todo Juegos), `goals.ts`, `dates.ts`, `status.ts`, `listEntries.ts`, `csv.ts`, `exportData.ts`, `steam.ts` y `localCache.ts`. Los más riesgosos son `gameItem.ts` (ida y vuelta `Item` → `Game` → `Item` sin perder `metadata`), `goals.ts` (avance del año) y `csv.ts` (comillas, saltos de línea).

6. **Tablas viejas en la base.** `games`, `play_sessions` y `list_games` siguen existiendo desde la migración 0011, que copió sus datos a `items`/`activity_log`/`list_items`; el código ya no las usa. Una migración que las borre (después de un export de respaldo) evita confusiones y espacio en el plan gratuito.

7. **Alta en lote fuera de la cola.** `addItems`/`addGames` llaman a `supabase.auth.getUser()` (un request al servidor de auth) en vez de `getUserId()`, e insertan directo: si la señal se corta a mitad de una importación, queda a medias y sin aviso de qué entró. Al menos, informar cuántos se guardaron y permitir reintentar el resto (la importación ya sabe evitar duplicados por `external_id`).

### Baja

8. **`media-search/index.ts` tiene 940 líneas** con TMDB, AniList, Open Library, Google Books y todos los modos juntos. Separar cada proveedor en `_shared/` o en archivos propios de la función.
9. **Warnings de fast refresh:** los contextos exportan el provider y el hook en el mismo archivo (ya resuelto en Media y Games, con `mediaStore.ts` y `gamesStore.ts`). Mover los hooks que quedan (`useToast`, `useConfirm`, listas, cronómetro) a `hooks/` o ignorar la regla para `contexts/` en `.oxlintrc.json`; hoy esos 7 warnings tapan los que sí importan.
10. **`shelf-life-plan.md` en la raíz** es el plan original ya completo: moverlo a `docs/historia.md` o borrarlo (queda en git).
11. **Redirecciones viejas** (`legacyRoutes` en `App.tsx`, de cuando la app era solo de juegos): revisar si siguen haciendo falta; si nadie tiene ya la PWA vieja, se pueden quitar.

## Accesibilidad

Lo grande está hecho (hojas inferiores, etiquetas de formularios, tamaños, contraste, toasts). Queda un resto menor.

### Baja

1. **Esqueletos sin anunciar en el resto de las pantallas.** La cuadrícula de tarjetas (`GameCardGridSkeleton`) ya avisa "Cargando..." con `role="status"` y `aria-busy`; los demás (`PopularCardSkeleton`, `StatsCardSkeleton` y los que se arman a mano en cada pantalla) todavía no.
2. **Probar con un lector de pantalla real** (TalkBack / VoiceOver) las hojas inferiores y los formularios: el foco y el `inert` están hechos por criterio, no verificados en un teléfono.

## UX

### Alta

1. **Los datos no se actualizan al volver a la app.** Las bibliotecas se piden solo al iniciar sesión (`INITIAL_SESSION`/`SIGNED_IN`); al volver del segundo plano no se revalidan (a propósito, para que no parpadee). Si usas la app en dos dispositivos, lo hecho en el otro no aparece hasta cerrar y abrir la PWA.
   - Propuesta: en `visibilitychange` (visible), revalidar en silencio si pasaron más de ~5 min desde la última carga (ya no muestra esqueletos porque `hasLoaded` está en `true`). Y, opcional, deslizar hacia abajo en las bibliotecas para refrescar.

2. **Errores en crudo.** Si falla la carga, las bibliotecas muestran el mensaje de Supabase tal cual (ej. "NetworkError when attempting to fetch resource"), en inglés y sin nada que hacer. Traducir los errores comunes (sin conexión, sesión vencida, proyecto pausado) en un helper (`lib/errors.ts`) y mostrar un botón "Reintentar" que llame al fetch.

3. **Borrar es para siempre fuera de Libros.** Libros tiene papelera de 30 días; borrar un juego, una película o una serie elimina también su historial de sesiones o episodios, sin vuelta atrás. La columna `deleted_at` ya sirve para todos los tipos: extender la papelera a Juegos y Pantalla (o al menos un "Deshacer" en el toast, como en las sesiones).

### Media

4. **Sin conexión, algunas acciones fallan con error** (borrar sesiones guardadas, listas): ya está en `plan.md`; mientras tanto, desactivar esos botones sin señal con una aclaración ("Necesita conexión") en vez de dejar que fallen.
5. **Importaciones largas sin poder salir.** Durante una importación grande no queda claro qué pasa si se cierra la app. Avisar antes de empezar, o seguir mostrando el avance en la barra de sincronización si se sale de la pantalla.

### Baja

6. **Búsqueda solo dentro de cada tracker.** No hay una búsqueda global desde el inicio (juegos, series y libros a la vez); con todo en `items` sería un filtro sobre los dos contextos.
7. **Orden y vistas que se pierden entre dispositivos:** las preferencias de vista viven en `localStorage` (por diseño). Si se usa en varios dispositivos, podrían guardarse en `profiles`.
