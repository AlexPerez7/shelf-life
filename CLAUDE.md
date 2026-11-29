# Shelf Life

PWA mobile-first para registrar juegos, películas, series, anime y libros. `README.md` es la presentación (resumen y cómo empezar); el detalle está en `docs/`: cada tracker (`juegos.md`, `pantalla.md`, `libros.md`), lo común (`comunes.md`), las Edge Functions y sus modos (`integraciones.md`), migraciones y secrets (`setup.md`) y deploy (`deploy.md`). Lo pendiente, en orden, en `plan.md`: al terminar algo de ahí, sacarlo del plan. Las mejoras detectadas al revisar el código (rendimiento, etc.), en `mejoras.md`, con la misma regla (las del rediseño de Juegos, en `docs/mejoras-juegos.md`).

## Idioma

- Responder siempre en español.
- Todo el proyecto está en español: textos de la UI, comentarios, nombres de rutas (`/juegos`, `/pantalla`, `/libros`, `agregar`, `?estado=`) y mensajes de commit. Los identificadores de código (variables, funciones, tipos) van en inglés.
- La UI tutea ("Agrega", "tienes") con algún giro rioplatense ("acá").

## Comandos

- `npm run dev`: servidor de desarrollo.
- `npm run build`: type-check (`tsc -b`) + build de Vite. Correrlo antes de commitear.
- `npm run lint`: oxlint. Hay warnings viejos (`set-state-in-effect`, etc.); no sumar nuevos.
- `npm test`: Vitest con los tests de la lógica pura (`src/lib/*.test.ts`; datos de prueba en `src/test/factories.ts`). Corre también en el deploy y lo frena si falla. Al tocar algo de `src/lib`, sumar o ajustar su test.

## Stack

React 19 + Vite + TypeScript + Tailwind CSS v4 (config en `src/index.css` con `@theme`, sin `tailwind.config`), React Router 7, Supabase (Postgres + Auth + RLS + Edge Functions en Deno), `lucide-react` para íconos, `vite-plugin-pwa`.

## Estructura

- `src/pages/Hub.tsx` y `src/pages/hub/`: inicio común (`/`): "Continuar" y el carrusel de lo en curso de los tres trackers con avance rápido, la semana, las metas y los estrenos; `components/HomeNav.tsx` es su barra inferior (lleva a cada tracker y a las listas). Cuenta y exportar viven en Ajustes; la lupa lleva a la búsqueda global (`pages/Search.tsx`, `/buscar`, con `lib/globalSearch.ts`). El avance rápido de Pantalla y Libros está en `hooks/useQuickProgress.ts` (también lo usa la biblioteca de Pantalla).
- `src/trackers/{juegos,pantalla,libros}/`: un tracker por carpeta, cada uno con su `*Tracker.tsx` (rutas propias + barra inferior) cargado con `lazy` desde `App.tsx`. Metadatos de cada tracker en `src/trackers/trackers.ts`.
- Cada tracker tiene todas sus pantallas propias: Juegos (el detalle, `GameDetail`, arma la pantalla con las piezas de `juegos/detail/`: `useGameDraft` para el autoguardado, `useGameSessions` para sesiones y cronómetro, y una sección por archivo); Pantalla, estilo streaming (`ScreenLibrary`, `ScreenAdd`, `ScreenDetail`, con sus piezas en `pantalla/detail/`); Libros, estilo Openreads (`BooksLibrary`/`Bookshelf`, `BookAdd`, `BookDetail`, con las suyas en `libros/detail/`). Los tres detalles siguen el mismo esquema: la pantalla arma, cada sección es un archivo y la lógica pesada va en un hook (`useDeleteItem` es común a Pantalla y Libros). Pantalla y Libros comparten lógica, no pantallas: la búsqueda (`hooks/useMediaSearch.ts`), las reglas de `lib/media.ts` y componentes chicos (`BlurTextarea`, `Synopsis`, `MediaForm`, `ItemStatusSheet`...). Sus estadísticas (`ScreenStats`, `BookStats`) usan `hooks/useActivity.ts`, los cálculos de `lib/stats.ts` y las piezas de `components/stats/`; su historial (`ScreenHistory`, `BookHistory`), `lib/history.ts` y `components/HistoryFeed.tsx`; el `Dashboard` de Juegos usa las mismas piezas.
- Metas del año: tabla `goals` (migraciones `0012` y `0014`, esta última para la meta de páginas de Libros), `hooks/useGoals.ts`, `lib/goals.ts` (el avance se calcula con lo terminado en el año) y `components/stats/GoalCard.tsx`; si la tabla no existe, la UI de metas se oculta.
- Ajustes: `src/pages/Settings.tsx` (`/ajustes`): versión instalada y el botón Actualizar, que fuerza la revisión del service worker y recarga; el cartel "Hay una versión nueva" (`components/UpdatePrompt.tsx`) avisa solo tras un deploy (`lib/appUpdate.ts`, `lib/appInfo.ts`).
- Listas: comunes a los tres trackers, en `src/pages/Lists.tsx` y `ListDetail.tsx` (`/listas`); el detalle de cada tracker usa `components/ListPicker.tsx`. `list_items` apunta a `items`.
- Datos: todo vive en la tabla `items` (migración `0011`). Borrar un juego, título o libro lo manda a la papelera (`deleted_at`, migración `0015`, `lib/trash.ts`; página común `components/TrashPage.tsx`): `MediaContext`, `GamesContext` (ambos con `lib/trashQuery.ts`) y `useActivity` excluyen lo que está en ella, y sin la migración borran como antes. Juegos también usa `Item` (`media_type: 'game'`) vía `GamesContext`, con lo propio de los juegos (id de IGDB, plataformas, app de Steam, porcentajes de duración) en `source`/`external_id`/`metadata` y sus accesores en `src/lib/gameFields.ts`; el resto lo usa vía `MediaContext` (`src/types/item.ts`). Ya no hay un modelo `Game` aparte ni adaptador. La carga, la cache local, la cola sin conexión, la papelera, el detalle y el alta en lote de ambos contextos viven en un solo hook, `hooks/useItemsStore.ts`; cada provider pone encima lo suyo (las sesiones de Juegos, las actividades). Cada contexto se parte en datos y acciones (`contexts/mediaStore.ts`, `gamesStore.ts`; en los demás contextos, el hook también va en su `*Store.ts` y el `*Context.tsx` solo exporta el provider): quien solo escribe usa `useMediaActions()` / `useGameActions()` y no se redibuja cuando cambian los datos; `useMedia()` / `useGames()` devuelven todo.
- Configuración de Pantalla y Libros (etiquetas de estado, rutas, colores) en `mediaSections` de `src/lib/media.ts`. Ahí también están las reglas de avance y de alta: `statusChanges`, `progressChanges`, `withDetails` y `resultToItemWithStatus`. Reusarlas en vez de duplicar la lógica.
- Actividad (episodios, sesiones, lecturas) en `activity_log`; un trigger de la DB suma `time_spent_minutes`. El frontend no suma tiempo a mano.
- Guardado: `updateItem`/`logActivity` (Media) y `updateGame`/`logSession` (Juegos) son optimistas y pasan por `hooks/usePendingSync.ts`: sin conexión el cambio queda en una cola por usuario en el dispositivo (`lib/pendingChanges.ts`) y se reintenta solo. Un cambio nuevo de esos ítems va por ahí, no directo a Supabase; las actividades llevan id generado en el cliente (upsert sin duplicar).

## Temas y estilos

- Cada tracker activa su tema con `useTrackerTheme(id)`, que pone `body[data-theme]`. Los colores son tokens (`primary`, `accent`, `lavender`, `background`, `background-surface`, `ink`...) redefinidos por tema en `src/index.css`. Usar siempre los tokens, nunca colores fijos, para que la UI se adapte sola.
- Juegos: grafito neutro con un solo acento lima (texto oscuro encima: `on-primary` / `on-accent`; Completado y En pausa con tokens `status-*`). Pantalla: oscuro azulado con celeste. Libros: tema claro "papel" con serif Lora. Marca (inicio/login): azul tinta y ámbar.
- Mobile-first: áreas táctiles de al menos 44 px (`min-h-11`), `PageContainer` para márgenes seguros y espacio de la barra inferior, `haptic()` en acciones, `scrollbar-hide` en filas horizontales.
- Rendimiento (se nota en teléfonos de gama media):
  - Portadas con `GameThumb size="thumb"` (miniaturas, fondos difuminados) o `size="poster"` (cuadrículas, repisas): `lib/images.ts` pide al CDN el tamaño justo.
  - Nada de `backdrop-blur` en lo que queda fijo al hacer scroll (barras, encabezados sticky): fondo casi opaco en su lugar.
  - Listas que pueden ser largas (librero, estantes) se muestran por tandas o con `cv-auto` (`content-visibility`).
  - Datos que no viven en un contexto se cachean a nivel de módulo y se revalidan al montar: todos usan `hooks/useCachedQuery.ts` (clave + fetcher; `setData` para lo optimista; `persist` para guardar la respuesta en `localStorage` con TTL, como estrenos y tendencias).
  - Lo que cambia cada segundo (cronómetro) va en un componente chico propio, no en la pantalla entera.
- Los esqueletos (`components/Skeleton.tsx`) son decorativos: cada grupo lleva un `<Loading />` adentro (o `<Skeleton announce />` si es uno suelto) para que el lector de pantalla diga "Cargando...".
- Feedback con `useToast` (`showToast` / `showError`) y confirmaciones con `useConfirm`, nunca `alert`/`confirm`.
- Las búsquedas de texto en las bibliotecas comparan con `normalizeSearch` (`lib/text.ts`): sin tildes, mayúsculas ni espacios repetidos. No usar `toLowerCase().includes` a mano.
- Filtros y vistas en la URL (`useSearchParams`), así se conservan al volver de un detalle. Las preferencias de vista usan `hooks/usePreference.ts` (`lib/preferences.ts`): se leen al instante de `localStorage` y se copian a `profiles.preferences` (migración `0018`) para seguir a la cuenta; sin la migración quedan en el dispositivo. Los datos van a Supabase.

## Supabase

- Migraciones en `supabase/migrations/` numeradas (`0001`...); una nueva va con el número siguiente y se documenta en `docs/setup.md`.
- Un modo nuevo de una Edge Function se documenta en `docs/integraciones.md`.
- Las APIs externas (IGDB, Steam, TMDB, AniList, Open Library, CheapShark) se llaman solo desde Edge Functions (`supabase/functions/`), nunca desde el frontend. Todas exigen usuario logueado. Secrets con `supabase secrets set`.

## Documentación

- Ningún `.md` (este incluido) debe crecer sin control. Si uno pasa de ~200 líneas o ~15 KB, o una sección se vuelve muy larga, dividirlo: lo detallado va a archivos en `docs/` (uno por tema, ej. `docs/pantalla.md`, `docs/supabase.md`) y el principal queda como índice corto que resume y enlaza a cada uno.
- En `CLAUDE.md`, lo que se divida se referencia con su ruta para que se sepa dónde leer; las reglas generales se quedan acá.
- `README.md` es la excepción al "índice corto": es la portada del repo en GitHub, así que sigue siendo una presentación completa y legible por sí sola (qué es, link, resumen de cada tracker en pocas viñetas, stack y cómo empezar). El detalle va a `docs/` y se enlaza desde ahí; GitHub muestra esos links como páginas.
- Al agregar contenido, ponerlo en el archivo del tema que corresponde, no en el principal.

## Git y deploy

- Push a `main` = deploy a producción (GitHub Actions → GitHub Pages, https://alexperez7.github.io/shelf-life/, base `/shelf-life/`).
- Workflows en `.github/workflows/`: `deploy.yml` (app), `functions.yml` (Edge Functions) y `keep-alive.yml`, que cada 3 días consulta la API para que Supabase (plan gratuito) no pause el proyecto. Si la app muestra "NetworkError when attempting to fetch resource", lo primero es revisar que el proyecto no esté pausado (detalle en `docs/deploy.md`).
- Commits en español: título corto en infinitivo o sustantivo ("Logo y colores propios de Shelf Life", "Separar la app en tres trackers...") y cuerpo con viñetas de qué cambia para el usuario.
- Al cambiar funcionalidades, actualizar el doc del tema en `docs/`, y el resumen del `README.md` solo si cambia algo que se ve desde afuera (una función nueva importante).
