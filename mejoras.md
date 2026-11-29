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

## Código

Estado: build y 156 tests en verde; oxlint da 20 warnings (12 `set-state-in-effect`, 7 `only-export-components`, 1 `purity`).

### Alta

1. **`GamesContext` y `MediaContext` son casi el mismo archivo.** Repiten el listener de `onAuthStateChange`, la cache local, `fetch` con `hasLoaded`, `loadDetail`, el alta en lote y el armado del valor (~150 líneas iguales). Cualquier arreglo (como el debounce de la cache, en Rendimiento 1) hay que hacerlo dos veces.
   - Propuesta: un hook común `useItemsStore({ scope: 'games' | 'media', cachePrefix, query })` que devuelva `items`, `setItems`, `loading`, `error`, `loadDetail`, `addMany` y el `sync`; cada provider queda con lo suyo (la traducción a `Game`, la papelera).

2. **Juegos tiene su propio modelo encima de `items`.** `Game` (con estados en español: `jugando`, `completado`) se traduce desde y hacia `Item` en `lib/gameItem.ts`, y por eso hay piezas duplicadas: `GameCard`/`MediaCoverCard`, `StatusPicker`/`ItemStatusSheet`, `GameForm`/`MediaForm`, `logSession`/`logActivity`. Es la mayor fuente de doble trabajo del proyecto.
   - Propuesta (grande, por etapas): que Juegos use `Item` directo, con sus etiquetas en `mediaSections` como Pantalla y Libros. Primero tests de `gameItem.ts` (ver punto 5), después ir migrando pantalla por pantalla hasta poder borrar el adaptador.

3. **Los detalles de Pantalla y Libros son archivos enormes.** `ScreenDetail.tsx` (831 líneas) y `BookDetail.tsx` (820) mezclan carga, autoguardado, cronómetro, hojas y secciones. Juegos ya resolvió lo mismo con `juegos/detail/` (un hook por lógica y una sección por archivo).
   - Propuesta: el mismo esquema, `pantalla/detail/` y `libros/detail/`, empezando por sacar el borrador con autoguardado (`useItemDraft`, que puede compartirse) y las secciones más largas.

### Media

4. **Muchos hooks de carga hechos a mano.** `useLists`, `useItemListIds`, `usePlaySessions`, `TimeToBeat`, `GameDeals`, `useActivity`, `useGoals`, `useUpcoming` y `useTrending` repiten "estado + `useEffect` + `setLoading` + cache de módulo + cancelación". De ahí sale la mayoría de los warnings `set-state-in-effect`, y cada uno cachea distinto.
   - Propuesta: un hook chico propio (`useCachedQuery(key, fetcher, { ttl, persist })`) con cache de módulo, revalidación al montar y opción de guardar en `localStorage` (cubre también Rendimiento 5). Sin sumar una librería.

5. **Lógica pura sin tests.** De `src/lib` no tienen test: `gameItem.ts` (137 líneas, traduce todo Juegos), `goals.ts`, `dates.ts`, `status.ts`, `listEntries.ts`, `csv.ts`, `exportData.ts`, `steam.ts` y `localCache.ts`. Los más riesgosos son `gameItem.ts` (ida y vuelta `Item` → `Game` → `Item` sin perder `metadata`), `goals.ts` (avance del año) y `csv.ts` (comillas, saltos de línea).

6. **Tablas viejas en la base.** `games`, `play_sessions` y `list_games` siguen existiendo desde la migración 0011, que copió sus datos a `items`/`activity_log`/`list_items`; el código ya no las usa. Una migración que las borre (después de un export de respaldo) evita confusiones y espacio en el plan gratuito.

7. **Alta en lote fuera de la cola.** `addItems`/`addGames` llaman a `supabase.auth.getUser()` (un request al servidor de auth) en vez de `getUserId()`, e insertan directo: si la señal se corta a mitad de una importación, queda a medias y sin aviso de qué entró. Al menos, informar cuántos se guardaron y permitir reintentar el resto (la importación ya sabe evitar duplicados por `external_id`).

### Baja

8. **`media-search/index.ts` tiene 940 líneas** con TMDB, AniList, Open Library, Google Books y todos los modos juntos. Separar cada proveedor en `_shared/` o en archivos propios de la función.
9. **Warnings de fast refresh:** los contextos exportan el provider y el hook en el mismo archivo. Mover los hooks (`useMedia`, `useGames`, `useToast`...) a `hooks/` o ignorar la regla para `contexts/` en `.oxlintrc.json`; hoy esos 7 warnings tapan los que sí importan.
10. **`shelf-life-plan.md` en la raíz** es el plan original ya completo: moverlo a `docs/historia.md` o borrarlo (queda en git).
11. **Redirecciones viejas** (`legacyRoutes` en `App.tsx`, de cuando la app era solo de juegos): revisar si siguen haciendo falta; si nadie tiene ya la PWA vieja, se pueden quitar.

## Accesibilidad

### Alta

1. **Las hojas inferiores no manejan bien el foco.** `BottomSheet` enfoca la hoja al abrir y cierra con Escape, pero:
   - no atrapa el foco (con teclado o lector de pantalla se puede salir a la página de atrás, que sigue siendo navegable: falta `inert` en el resto);
   - al cerrar, el foco no vuelve al botón que la abrió (queda al principio de la página);
   - no tiene botón de cerrar: solo arrastrar, tocar el fondo o Escape, y ninguno de esos funciona con un lector de pantalla en el teléfono.
   - Propuesta: un botón "Cerrar" con `aria-label` en el encabezado, guardar `document.activeElement` al abrir y devolverle el foco al cerrar, y poner `inert` en `#root` mientras está abierta; para eso la hoja tiene que dibujarse en un portal (`createPortal` a `document.body`; hoy se dibuja dentro de la página). Las confirmaciones (`ConfirmContext`) usan `BottomSheet`, así que se arreglan con lo mismo.

2. **Etiquetas sueltas en `GameForm`.** Los 7 `<label>` del formulario de juego están al lado del campo, sin `htmlFor` ni envolverlo: el lector de pantalla anuncia "campo de texto" sin decir cuál, y tocar la etiqueta no enfoca el campo. `MediaForm` ya lo resuelve con su `Field` (la etiqueta envuelve al campo): usar lo mismo. También falta etiqueta en el campo de URL de `CoverPicker` (solo tiene `placeholder`).

### Media

3. **Textos muy chicos.** Hay 13 usos de `text-[9px]`/`text-[10px]` (cinta de % del librero, placa de las repisas, "Ver todos"): por debajo de 11-12 px cuesta leer en el teléfono y no escalan bien con el tamaño de letra del sistema. Subirlos a `text-[11px]` como mínimo, o usar `rem`.
4. **Contraste en el librero.** La placa de las repisas usa `#8a6a45` sobre papel claro; conviene medirlo (debe dar ≥ 4.5:1 para texto chico) y oscurecerlo si no llega. Esos colores fijos también son la excepción a "usar siempre tokens": pasarlos a tokens del tema de Libros (`--color-shelf-ink`...).
5. **Áreas táctiles por debajo de 44 px.** La placa de la repisa (`min-h-8`) y las filas de `RankBars` (`min-h-9`) son tocables pero más chicas que la regla del proyecto (`min-h-11`).
6. **Avisos que se van solos.** Los toasts duran 3,5 s y los que tienen "Deshacer", 5-6 s: quien usa lector de pantalla o se mueve lento puede no llegar. Que los que tienen acción duren al menos ~8 s (un valor común en `ToastContext`, no un número en cada llamada) y que el tiempo se pause mientras el toast tiene el foco o el dedo encima.

### Baja

7. **Estado de carga sin anunciar.** Los esqueletos (`Skeleton`) no tienen `aria-busy` en su contenedor ni un texto oculto ("Cargando..."); el lector de pantalla lee una página vacía.
8. **Lomos de libros:** el título va en vertical con `writing-mode`; está bien porque el botón tiene `aria-label`, pero los colores de los lomos (`SPINE_COLORS`, ej. lino `#d9cbb2` con texto oscuro) deberían revisarse con el mismo criterio de contraste.

## UX

### Alta

1. **Los datos no se actualizan al volver a la app.** Las bibliotecas se piden solo al iniciar sesión (`INITIAL_SESSION`/`SIGNED_IN`); al volver del segundo plano no se revalidan (a propósito, para que no parpadee). Si usas la app en dos dispositivos, lo hecho en el otro no aparece hasta cerrar y abrir la PWA.
   - Propuesta: en `visibilitychange` (visible), revalidar en silencio si pasaron más de ~5 min desde la última carga (ya no muestra esqueletos porque `hasLoaded` está en `true`). Y, opcional, deslizar hacia abajo en las bibliotecas para refrescar.

2. **Errores en crudo.** Si falla la carga, las bibliotecas muestran el mensaje de Supabase tal cual (ej. "NetworkError when attempting to fetch resource"), en inglés y sin nada que hacer. Traducir los errores comunes (sin conexión, sesión vencida, proyecto pausado) en un helper (`lib/errors.ts`) y mostrar un botón "Reintentar" que llame al fetch.

3. **Borrar es para siempre fuera de Libros.** Libros tiene papelera de 30 días; borrar un juego, una película o una serie elimina también su historial de sesiones o episodios, sin vuelta atrás. La columna `deleted_at` ya sirve para todos los tipos: extender la papelera a Juegos y Pantalla (o al menos un "Deshacer" en el toast, como en las sesiones).

### Media

4. **"Mostrar más" a mano.** En las cuadrículas largas hay que tocar el botón cada 60 títulos. Cargar la siguiente tanda sola al acercarse al final (ver Rendimiento 11).
5. **Cambiar de tracker con pantalla en blanco** (ver Rendimiento 9): además de precargar, un fallback con el fondo del tema hace que se sienta continuo.
6. **Sin conexión, algunas acciones fallan con error** (borrar sesiones guardadas, listas): ya está en `plan.md`; mientras tanto, desactivar esos botones sin señal con una aclaración ("Necesita conexión") en vez de dejar que fallen.
7. **Importaciones largas sin poder salir.** Durante una importación grande no queda claro qué pasa si se cierra la app. Avisar antes de empezar, o seguir mostrando el avance en la barra de sincronización si se sale de la pantalla.

### Baja

8. **Búsqueda solo dentro de cada tracker.** No hay una búsqueda global desde el inicio (juegos, series y libros a la vez); con todo en `items` sería un filtro sobre los dos contextos.
9. **Orden y vistas que se pierden entre dispositivos:** las preferencias de vista viven en `localStorage` (por diseño). Si se usa en varios dispositivos, podrían guardarse en `profiles`.
