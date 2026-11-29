# Mejoras de Juegos

[← Volver a mejoras](../mejoras.md)

Salió de comparar el tracker con los proyectos grandes de GitHub (Playnite, RomM, Yamtrack, Ryot, Gameyfin, Retrom, Questarr, ZGameLib, Slaanesh) y con Backloggd, HowLongToBeat y el inicio de Steam Deck (2026-11-29). La sensación general: es una lista genérica sin identidad propia, cuando Pantalla parece streaming y Libros parece Openreads. Misma regla que `mejoras.md`: al hacer una, sacarla de acá y anotarla en "Hecho" de `mejoras.md`.

## Diagnóstico

- **Biblioteca pesada arriba**: buscador, favoritos, vista y tres filas de chips (`Library.tsx`, Estado/Plataforma/Ordenar) ocupan media pantalla antes del primer juego.
- **Lo que se está jugando no se destaca**: se ve igual que el resto de la lista.
- **Detalle con lo menos útil primero**: los tres anillos de `ProgressCard` casi siempre en 0% y cargados a mano; la duración estimada (`TimeToBeat`) va aparte de las horas.
- **Descubrir es la primera pestaña** de la barra, y es lo que menos se usa.

## Alta

1. **"Jugando ahora" arriba de la biblioteca** (ZGameLib, Steam, Playnite): portada grande, Jugar/Terminar con el cronómetro en vivo, "última sesión hace 2 días · 1h 20m" y su avance. Varios en curso → carrusel.
2. **Filtros en una hoja**: estado como pestañas fijas (Jugando · Pendientes · Completados · Deseados · Todos); plataforma, orden y favoritos en un botón "Filtros", y lo activo como chips con ✕ (ZGameLib).
3. **Horas contra duración estimada en una sola barra**: "12h de ~30h" con marcas en rápido, normal y completista. Los anillos pasan a "Editar progreso" o se muestran solo con datos.
4. **Detalle reordenado**: barra fija abajo con estado y Jugar; precios, "Más detalles" y la sinopsis plegados; las sesiones muestran las últimas 3 y "Ver todas".

## Media

5. **Estantes en "Todos" sin filtro**: Jugando, A continuación (cola manual, como el "Play Next" de ZGameLib, que se ordena arrastrando), Recién agregados y "En pausa hace tiempo".
6. **Terminar un juego como momento propio** (Backloggd): al marcar Completado, hoja con "¿Cómo lo terminaste? Historia / 100% / Lo dejé", puntaje y reseña corta.
7. **Ruleta del backlog** (Questarr, ZGameLib): un dado que elige un pendiente respetando los filtros, con "Otro" y "Empezar a jugar"; dos tiradas seguidas no repiten juego.
8. **Órdenes nuevos**: "Jugado hace poco" (última sesión) y "Más corto primero" (duración estimada).
9. **Biblioteca primero en la barra inferior**; Descubrir en segundo lugar.
10. **Juegos repetidos** (ZGameLib): detectar el mismo juego cargado dos veces (Steam + a mano, ediciones "GOTY"/"Deluxe") y ofrecer unirlos sumando horas, sesiones y listas, sin confundir secuelas (Dark Souls II ≠ III).
11. **Títulos limpios al importar de Steam** (ZGameLib): sin ™/®, sin "Edition"/"Definitive" sobrantes, para que la búsqueda en IGDB acierte más.
12. **Búsqueda tolerante** (ZGameLib): errores de tipeo ("wticher"), siglas ("rdr2", "gtav") y números romanos ("2" = "II") en la biblioteca y en `lib/globalSearch.ts`.
13. **Estados que no dependen solo del color** (Gameyfin, que tiene tema para daltónicos): en las portadas, el punto de estado con forma o ícono propio, no solo verde/azul/ámbar.

## Baja (más trabajo o necesita migración)

14. **Logros de Steam**: la cuenta ya está vinculada; la API de logros puede completar el % de 100% sola (Edge Function nueva, documentar el modo en `docs/integraciones.md`). Para retro, RetroAchievements (RomM).
15. **Sincronizar la wishlist de Steam** como "Deseado" (Questarr).
16. **Estrenos de los deseados** en el inicio, con la fecha de lanzamiento de IGDB (hoy `pages/hub` no incluye juegos). Más adelante, aviso el día del estreno (junto con los avisos web push de `plan.md`).
17. **Calendario `.ics`** (Yamtrack): un link para suscribirse desde Google Calendar a los estrenos de lo deseado. Necesita una Edge Function pública con token por usuario.
18. **Rejugadas** (Yamtrack): varias partidas por juego, cada una con fechas y puntaje. Migración nueva.
19. **Agrupar la lista** por plataforma o género, con encabezados (Playnite).
20. **Filtros guardados y listas inteligentes** (Playnite, Questarr): guardar una combinación de filtros ("PC · Pendientes · menos de 15 h") como acceso rápido, o como lista que se arma sola.
21. **Portadas y fondos de SteamGridDB** (RomM, ZGameLib) en "Cambiar portada": más opciones que IGDB y Steam, también apaisadas para el detalle. Necesita API key gratuita (secret de Supabase).
22. **Capturas propias** (Questarr): una galería de fotos tuyas por juego (momentos, finales). Necesita Storage de Supabase.
23. **Importar desde otros trackers**: CSV de Backloggd, HowLongToBeat o Grouvee, como ya hacen Pantalla y Libros con sus importadores (Yamtrack y Ryot lo tienen para películas y libros).
24. **Meta semanal de horas** (ZGameLib, anillo en el inicio del tracker): complementa las metas del año (`goals`).
25. **Datos de PC extra** (Questarr): compatibilidad con Steam Deck / ProtonDB y link a PCGamingWiki en "Más detalles".
26. **Importar GOG** (Slaanesh): GOG no tiene una API pública simple; evaluar si alguien lo pide.
27. **Tamaño de las portadas** (ZGameLib): 3, 4 o 5 columnas en la cuadrícula, guardado con `usePreference`.

## Diseño y color

Paleta elegida y aplicada: **grafito + lima** (ver "Hecho" en `mejoras.md`). Se compararon tres caminos en un prototipo (grafito + lima, carbón + coral, violeta sobrio) con el criterio de las guías de UI oscura: base neutra y un solo acento para la acción principal.

- **Ícono de la app**: el lomo de Juegos sigue magenta (`#da3fef` en `public/icons/*.svg`). Pasarlo a lima exige regenerar los PNG (`icon-192`, `icon-512`, `icon-maskable-512`, `apple-touch-icon`).
- **Color de cada juego**: tomar el color dominante de la portada para el fondo del detalle (estilo Spotify / Apple Music). Verificar que las imágenes de IGDB y Steam permitan leerlas en un canvas (CORS).
- **Arte apaisado en el detalle**: artwork o captura de IGDB, el `library_hero` de Steam o SteamGridDB, en vez de la portada difuminada.
- **Portadas protagonistas**: cuadrícula de 3 columnas sin borde, el estado como un punto en una esquina y las horas sobre la portada.
- **Números tipo marcador**: horas y totales grandes con cifras tabulares (`tabular-nums`), como en las apps de estadísticas deportivas.
- **Pequeño festejo al completar** un juego (animación corta + `haptic()`), respetando `prefers-reduced-motion`.
- **Recorrido de bienvenida corto** (ZGameLib tiene uno de 10 a 37 pasos): en la primera visita al tracker, 3 o 4 tips (Jugar, importar Steam, la ruleta). Sin el resto del espectáculo.

## Descartado

- Lanzadores, descargas, jugar en el navegador, sincronizar partidas guardadas y modo para control (Playnite, RomM, Retrom, Gameyfin): Shelf Life registra, no ejecuta.
- Búsqueda con operadores (`rating>=8`, `/regex/`): no encaja en el celular; lo útil va como filtros.
- Lo social (actividad de amigos del inicio de Steam Deck, listas colaborativas de Yamtrack): la app es personal; las listas ya se pueden compartir para ver.
- Notificaciones por Discord/Telegram (Ryot, Yamtrack): con web push alcanza.

## Referencias

[Playnite](https://github.com/JosefNemec/Playnite) · [RomM](https://github.com/rommapp/romm) · [Yamtrack](https://github.com/FuzzyGrim/Yamtrack) · [Ryot](https://github.com/IgnisDa/ryot) · [Gameyfin](https://github.com/gameyfin/gameyfin) · [Retrom](https://github.com/JMBeresford/retrom) · [Questarr](https://github.com/Doezer/Questarr) (ruleta: `docs/BACKLOG_ROULETTE.md`) · [ZGameLib](https://github.com/TheHolyOneZ/ZGameLib) · [Slaanesh](https://github.com/h-quer/Slaanesh) · [Paletas para UI de juegos](https://color-archive.vercel.app/guides/game-ui-color-palette/) · [Modo oscuro en juegos](https://color-archive.vercel.app/guides/gaming-dark-mode-colors/) · [Tips de UI oscura (Toptal)](https://www.toptal.com/designers/ui/dark-ui-design) · [Prototipo de paletas](https://claude.ai/artifact/661RXR6xsxz6V1v7hw7s2G) (privado)
