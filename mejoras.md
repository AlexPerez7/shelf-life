# Mejoras

Lo que salió de revisar el proyecto, por área y en orden de impacto (incluido el rediseño de Juegos, al final). Al hacer una, sacarla de las listas de abajo y anotarla en "Hecho" (y, si cambia algo que se ve, documentarla en `docs/`).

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

- [x] Juegos usa `Item` directo y se borró el adaptador `gameItem.ts` y el tipo `Game`: estados de `Item`, minutos en vez de horas, género/plataforma como listas, fecha de estreno como `release_date`, id de IGDB en `source`/`external_id` y Steam y porcentajes en `metadata` (accesores y tests en `lib/gameFields.ts`). Queda `PlaySession` (la forma de las sesiones en pantalla) y las piezas visuales propias de Juegos (`GameCard`, `GameForm`, `StatusPicker`...), que ya reciben `Item`.

- [x] Migración `0017` aplicada en Supabase (2026-11-29): se borraron las tablas viejas `games`, `play_sessions` y `list_games`.

- [x] Preferencias de vista entre dispositivos (`usePreference`, `profiles.preferences`, migración `0018`): modo de la biblioteca de Juegos y de Libros y "Más detalles". Migración `0018` aplicada en Supabase (2026-11-29).

### Extra (no estaba en la lista)
- [x] Cartel "Hay una versión nueva de Shelf Life" tras un deploy, con revisión al volver a la app (`UpdatePrompt`).

## Rendimiento

El área está hecha en lo que importa. Quedan dos ideas que solo valen si el proyecto crece; no conviene tocarlas antes.

### Baja

1. **Sincronización incremental.** Hoy cada apertura baja la biblioteca completa (sin los textos largos, ya es liviana). Se podría pedir solo lo que cambió (`updated_at > última carga`), pero los borrados no dejan rastro: hace falta una tabla de borrados o comparar ids. Vale la pena solo si las bibliotecas crecen a varios miles.
2. **`supabase-js` pesa ~54 KB gzip** e incluye Realtime, que no se usa. Separarlo exigiría usar `auth-js`, `postgrest-js`, `functions-js` y `storage-js` por separado: mucho cambio para ~15-20 KB. Evaluar solo si el primer arranque se vuelve un problema.

## Código

Estado: build y 248 tests en verde; oxlint da 6 warnings (4 `set-state-in-effect`, 2 `purity`).

## Accesibilidad

Lo grande está hecho (hojas inferiores, etiquetas de formularios, tamaños, contraste, toasts, esqueletos). Queda verificar en un teléfono.

### Baja

1. **Probar con un lector de pantalla real** (TalkBack / VoiceOver). Revisado en el código: las hojas inferiores (`BottomSheet`) son diálogos modales con título, foco al abrir y al cerrar, `inert` en el resto y Escape; el escáner de ISBN ahora también (`aria-modal`, foco, Escape, aviso de errores). Falta verlo en un teléfono. Lista corta:
   - Abrir una hoja (estado, plataforma, lista): el lector dice el título y no llega a leer la página de atrás; "Cerrar" la cierra y el foco vuelve al botón.
   - Una confirmación sobre una hoja: solo se navega la confirmación.
   - Escanear ISBN: dice "Escanear ISBN", avisa si el código no es de un libro y "Cerrar la cámara" funciona.
   - Formularios (agregar juego/libro, detalle): cada campo se lee con su etiqueta.
   - Los avisos ("Guardado", errores) se anuncian solos.

## Juegos

Salió de comparar el tracker con los proyectos grandes de GitHub (Playnite, RomM, Yamtrack, Ryot, Gameyfin, Retrom, Questarr, ZGameLib) y con Backloggd, HowLongToBeat y el inicio de Steam Deck (2026-11-29). La sensación general: es una lista genérica sin identidad propia, cuando Pantalla parece streaming y Libros parece Openreads.

### Diagnóstico

- **Biblioteca pesada arriba**: buscador, favoritos, vista y tres filas de chips (`Library.tsx`, Estado/Plataforma/Ordenar) ocupan media pantalla antes del primer juego.
- **Lo que se está jugando no se destaca**: se ve igual que el resto de la lista.
- **Detalle con lo menos útil primero**: los tres anillos de `ProgressCard` casi siempre en 0% y cargados a mano; la duración estimada (`TimeToBeat`) va aparte de las horas.
- **Descubrir es la primera pestaña** de la barra, y es lo que menos se usa.

### Alta

1. **"Jugando ahora" arriba de la biblioteca** (ZGameLib, Steam, Playnite): portada grande, Jugar/Terminar con el cronómetro en vivo, "última sesión hace 2 días · 1h 20m" y su avance. Varios en curso → carrusel.
2. **Filtros en una hoja**: estado como pestañas fijas (Jugando · Pendientes · Completados · Deseados · Todos); plataforma, orden y favoritos en un botón "Filtros", y lo activo como chips con ✕ (ZGameLib).
3. **Horas contra duración estimada en una sola barra**: "12h de ~30h" con marcas en rápido, normal y completista. Los anillos pasan a "Editar progreso" o se muestran solo con datos.
4. **Detalle reordenado**: barra fija abajo con estado y Jugar; precios, "Más detalles" y la sinopsis plegados; las sesiones muestran las últimas 3 y "Ver todas".

### Media

5. **Estantes en "Todos" sin filtro**: Jugando, A continuación (cola manual, como el "Play Next" de ZGameLib), Recién agregados y "En pausa hace tiempo".
6. **Terminar un juego como momento propio** (Backloggd): al marcar Completado, hoja con "¿Cómo lo terminaste? Historia / 100% / Lo dejé", puntaje y reseña corta.
7. **Ruleta del backlog** (Questarr, ZGameLib): un dado que elige un pendiente respetando los filtros, con "Otro" y "Empezar a jugar".
8. **Órdenes nuevos**: "Jugado hace poco" (última sesión) y "Más corto primero" (duración estimada).
9. **Biblioteca primero en la barra inferior**; Descubrir en segundo lugar.

### Baja (más trabajo o necesita migración)

10. **Logros de Steam**: la cuenta ya está vinculada; la API de logros puede completar el % de 100% sola (Edge Function nueva, documentar el modo en `docs/integraciones.md`).
11. **Sincronizar la wishlist de Steam** como "Deseado" (Questarr).
12. **Estrenos de los deseados** en el inicio, con la fecha de lanzamiento de IGDB (hoy `pages/hub` no incluye juegos).
13. **Rejugadas** (Yamtrack): varias partidas por juego, cada una con fechas y puntaje. Migración nueva.
14. **Agrupar la lista** por plataforma o género, con encabezados (Playnite).

### Diseño y color

El violeta y magenta actuales tiñen todo (fondo, superficie, texto secundario `lavender`, bordes) y compiten dos acentos saturados: queda "gamer genérico". Las guías y referencias de UI oscura coinciden en **base neutra + un solo acento** reservado para la acción principal o "lo tuyo", y separar por brillo y estructura antes que por color.

- **Paleta**, tres caminos (los tokens se cambian solo en `body[data-theme='juegos']` y en `[data-tracker='juegos']` de `src/index.css`):
  - **A. Grafito + lima** (recomendada): fondo `#0e0f12`, superficie `#181a1f`, texto secundario gris `#a1a6b0`, acento lima `#c6f135` con texto oscuro encima. Se distingue bien del azul de Pantalla, el verde azulado de Libros y el ámbar de la marca.
  - **B. Carbón cálido + coral**: fondo `#121012`, superficie `#1c191c`, acento `#ff6b4a`. Neutros cálidos, más "cartucho"; ojo que queda cerca del ámbar de la marca.
  - **C. Violeta sobrio**: conservar la identidad pero con fondo casi negro neutro (`#111016` / `#1b1a22`), un solo violeta (`#8b5cf6`) y sin magenta.
- **Color de cada juego**: tomar el color dominante de la portada para el fondo del detalle (estilo Spotify / Apple Music). Verificar que las imágenes de IGDB y Steam permitan leerlas en un canvas (CORS).
- **Arte apaisado en el detalle**: artwork o captura de IGDB, o el `library_hero` de Steam, en vez de la portada difuminada.
- **Portadas protagonistas**: cuadrícula de 3 columnas sin borde, el estado como un punto en una esquina y las horas sobre la portada.
- **Estados con colores semánticos fijos**: Jugando = acento, Completado = verde, Abandonado = gris, Deseado = ámbar, En pausa = azul apagado.
- **Números tipo marcador**: horas y totales grandes con cifras tabulares (`tabular-nums`), como en las apps de estadísticas deportivas.
- **Pequeño festejo al completar** un juego (animación corta + `haptic()`), respetando `prefers-reduced-motion`.
- Antes de elegir paleta, armar una página de comparación con las tres aplicadas a la tarjeta, la portada y el detalle.

### Descartado

Lanzadores, descargas, modo para control y búsqueda con operadores (`rating>=8`): no encajan en una PWA móvil.

### Referencias

[Playnite](https://github.com/JosefNemec/Playnite) · [RomM](https://github.com/rommapp/romm) · [Yamtrack](https://github.com/FuzzyGrim/Yamtrack) · [Ryot](https://github.com/IgnisDa/ryot) · [Gameyfin](https://github.com/gameyfin/gameyfin) · [Retrom](https://github.com/JMBeresford/retrom) · [Questarr](https://github.com/Doezer/Questarr) (ruleta: `docs/BACKLOG_ROULETTE.md`) · [ZGameLib](https://github.com/TheHolyOneZ/ZGameLib) · [Paletas para UI de juegos](https://color-archive.vercel.app/guides/game-ui-color-palette/) · [Modo oscuro en juegos](https://color-archive.vercel.app/guides/gaming-dark-mode-colors/) · [Tips de UI oscura (Toptal)](https://www.toptal.com/designers/ui/dark-ui-design)