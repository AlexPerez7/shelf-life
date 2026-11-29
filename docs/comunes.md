# Lo común a los tres trackers

[← Volver al README](../README.md)

## Inicio

El inicio (`/`, `src/pages/Hub.tsx` y sus piezas en `src/pages/hub/`) junta los tres trackers, de arriba abajo:

- **Continuar**: lo último que usaste de lo que está en curso (el juego con el cronómetro corriendo va siempre primero), con la portada grande, el avance y las acciones de un toque: "Jugar"/"Terminar" con el cronómetro, +1 episodio, "La vi", "Leer" y anotar la página. Toma el color de su tracker.
- **En curso**: el resto (hasta 5 más) en un carrusel de portadas con un anillo de avance y un botón redondo con la misma acción rápida.
- **Esta semana**: la actividad de cada uno de los últimos 7 días (`lib/week.ts`; cuenta los registros de episodios, páginas, sesiones y películas) y los totales (horas jugadas, episodios, películas, páginas).
- **Metas del año** como anillos (las de libros leídos; tocar una lleva a las estadísticas de su tracker) y **Sale esta semana**: los próximos episodios en un carrusel con el día de estreno.
- La **barra inferior** (`components/HomeNav.tsx`) lleva a Juegos, Pantalla, Libros y Listas; arriba a la derecha, el engranaje lleva a Ajustes.
- La barra inferior de cada tracker (`components/TrackerNav.tsx`) tiene el mismo molde: pegada abajo, fondo opaco y píldora en la sección activa, con el "+" central para agregar.
- Los títulos usan Bricolage Grotesque (`font-display`). Lo que no tiene datos (sin metas, sin estrenos) no se muestra. Lo mismo en los títulos de pantalla y de sección de Juegos y Pantalla, y en Listas y Ajustes; Libros conserva su serif (Lora) como identidad. Las tarjetas y paneles van redondeados como los del inicio: `rounded-3xl` los grandes (estado vacío, metas, tarjeta de "Seguir viendo") y `rounded-2xl` los chicos.

Cada tracker vive bajo su propia ruta, con su barra de navegación, su tema (`useTrackerTheme`, tokens en `src/index.css`) y su carpeta en `src/trackers/`. Comparten lógica (búsqueda en `hooks/useMediaSearch`, reglas de avance en `lib/media.ts`) y componentes chicos de `src/components/`, no pantallas. Los datos de los tres están en la misma tabla `items`.

El buscador de las bibliotecas de los tres trackers ignora tildes, mayúsculas y espacios repetidos (`normalizeSearch` en `lib/text.ts`); Libros también busca por autor y Pantalla por título original.

## Búsqueda global

La lupa del inicio abre `/buscar`: un solo buscador sobre juegos, películas, series, anime y libros que ya tienes (sin red, lo que está en memoria; la papelera queda fuera). Busca por título, título original, autor, saga y plataforma, sin distinguir tildes ni mayúsculas, y pide todas las palabras en cualquier orden. Primero salen los que empiezan con lo escrito, después los que lo tienen en alguna palabra y al final los que coinciden por otro campo. Cada resultado abre su detalle en su tracker. El texto queda en la URL (`?q=`). Lógica en `lib/globalSearch.ts`, pantalla en `pages/Search.tsx`.

## Listas

- Comunes a los tres trackers (`/listas`): una lista puede mezclar juegos, películas, series, anime y libros.
- Se agregan desde "Mis listas" en el detalle de cada título; ahí también se puede crear una nueva.
- Compartibles por link público de solo lectura (`/compartir/:id`). La lectura pública pasa por la función `get_public_list` (SECURITY DEFINER), que solo devuelve campos no sensibles de listas marcadas como públicas; las tablas no tienen políticas para `anon`.

## Metas del año

- Una por tracker: juegos terminados, títulos vistos, libros leídos. Libros tiene además una de páginas (ver `libros.md`).
- Arriba de las estadísticas de cada tracker, con el avance y si vas al día según el calendario, y también en el inicio.
- Tabla `goals` (migración `0012`); sin ella la app funciona igual y no muestra las metas. La `0014` suma `kind` (libros leídos o páginas); sin ella no hay meta de páginas. El inicio solo muestra las de libros leídos.

## Ajustes y actualización

- `/ajustes` (el engranaje del inicio): arriba, "Tu cuenta" (el correo, cerrar sesión y exportar; ver más abajo); después muestra la versión instalada (los 7 primeros caracteres del commit y la fecha del build, que fija `vite.config.ts` con `GITHUB_SHA`; `dev` en desarrollo).
- **Actualizar**: la PWA baja la versión nueva en segundo plano pero la pantalla abierta sigue con el código viejo hasta recargar, y el navegador revisa pocas veces. El botón pide la revisión al service worker, espera a que la versión nueva tome el control (`autoUpdate` activa `skipWaiting` y `clientsClaim`) y recarga; avisa si ya tenía la última, si la nueva todavía se está bajando o si no hay service worker (desarrollo). Lógica en `lib/appUpdate.ts`.
- **Cartel de versión nueva** (`components/UpdatePrompt.tsx`): cuando se despliega un cambio con la app abierta y la versión nueva toma el control, aparece "Hay una versión nueva de Shelf Life" con "Actualizar" (recarga) y una X para dejarlo para después; no recarga solo para no cortar lo que se esté escribiendo. La primera instalación no lo muestra. Como una PWA instalada casi nunca se cierra, al volver a la app (cada 15 min como mucho) y cada 20 min se le pide al navegador revisar si hay versión nueva (`lib/appUpdate.ts`).
- **Reinstalar los archivos de la app** (último recurso, con confirmación): desregistra el service worker y borra la caché de archivos; no toca los datos ni los cambios pendientes sin conexión. Hace falta señal para que la app vuelva a abrir.
- La primera vez que se publica esta pantalla hay que recargar la app a mano (o cerrarla y abrirla): el botón viaja en la versión nueva.

## Rendimiento con bibliotecas grandes

- Las listas (`MediaContext`, `GamesContext`) piden solo las columnas que dibujan las tarjetas (`LIST_COLUMNS` en `lib/itemDetail.ts`): no traen la **sinopsis, las notas ni la reseña**, que son lo más pesado. Así la lista, la memoria y la cache local pesan bastante menos con miles de títulos.
- El detalle completa esos tres campos al abrirse (`loadDetail`, `hooks/useItemDetail.ts`). Mientras no llegan, la sección de notas y reseña (y "Editar datos") muestra un esqueleto, o un aviso si no hay conexión, y se reintenta sola al volver la señal. Así nadie escribe sobre un campo que parece vacío y pisa lo guardado (`components/DetailGate.tsx`).
- Lo ya cargado se conserva al volver a pedir la lista, y lo editado sin conexión va encima (`keepDetail` y `withDetail`). Un título que se agregó sin conexión ya trae todo. Límite: una ficha que nunca se abrió con señal muestra ese aviso en vez de las notas si se abre sin conexión.
- Las cuadrículas de Pantalla y de Juegos se muestran por tandas de 60 (`hooks/useBatch.ts`, `components/ShowMore.tsx`): la siguiente se carga sola al llegar al final (el botón "Mostrar más" queda de respaldo) y al cambiar el filtro, la búsqueda o el orden se vuelve a la primera tanda. El librero usa botones propios.

## Cambios sin conexión

- Editar un título, cambiar su estado o puntaje, el avance rápido (+1 episodio, la página), anotar episodios o páginas, registrar sesiones de juego y terminar el cronómetro (de juegos o de lectura) funcionan sin señal.
- El cambio se ve al instante, queda en una cola guardada en el dispositivo (`lib/pendingChanges.ts`, `hooks/usePendingSync.ts`) y se manda solo al volver la conexión, al abrir la app o volver a ella, y cada 30 s.
- Un aviso arriba a la derecha ("3 cambios sin guardar") lo muestra; tocarlo reintenta en el momento.
- Los cambios de un mismo título se guardan en el orden en que se hicieron. Cada actividad lleva un id generado en el dispositivo, así un reintento no la duplica ni suma dos veces el tiempo.
- Si la base rechaza un cambio al reintentar (por ejemplo, el título se borró en otro dispositivo), se descarta con un aviso.
- Al cerrar sesión se intenta guardar lo pendiente y, si no se puede, se pregunta antes de perderlo.
- Las sesiones de juego hechas sin señal aparecen en la lista con la marca "sin guardar"; borrar una de esas solo la saca de la cola.
- **Agregar un título** también queda en la cola: se ve al instante con un id generado en el dispositivo, así se puede abrir, editar y registrar avance antes de que llegue a la base (un reintento no lo duplica). Buscar en las APIs (IGDB, TMDB, Open Library...) sí necesita señal, así que sin conexión se agrega "a mano" o un título que ya se buscó.
- **Borrar un título** (o mandarlo a la papelera) sale al instante y se guarda en segundo plano. "Deshacer" sobre una papelera que todavía no llegó a la base solo la cancela. Un título agregado sin conexión que se borra antes de salir se descarta sin tocar la base. Lo que todavía necesita red (crear o borrar listas, agregar a una lista, borrar sesiones ya guardadas) se desactiva sin señal, con "Necesita conexión" (`hooks/useOnline.ts`).
- **Papelera** en Juegos, Pantalla y Libros: borrar desde la ficha manda el título a la papelera de su tracker (30 días, con "Deshacer" en el aviso); ahí se restaura, se elimina para siempre o se vacía. Detalle en `docs/libros.md#papelera`. Lo borrado desde una selección o la papelera misma elimina para siempre.
- Todavía necesitan conexión: las importaciones (Steam, Goodreads...), agregar un título a una lista (si el título todavía no está en la base, falla), borrar una sesión ya guardada y las listas.
- **Importaciones largas** (Steam, Goodreads, Letterboxd...): entran por tandas de 200 y muestran el avance. Mientras corren, la barra avisa "No cierres la app" y el navegador pregunta antes de cerrar o recargar (`hooks/useLeaveWarning.ts`); salir de la pantalla no las corta. Si se cortan, el aviso dice cuántos se guardaron (`lib/importErrors.ts`) y volver a importar es seguro: lo que ya está se salta.

## Fotos propias como portada

- En "Cambiar portada" de los tres trackers, "Subir una foto" usa la cámara o la galería.
- La foto se achica en el teléfono (600 px de ancho, JPEG) y se sube al bucket `covers` de Supabase Storage, en la carpeta del usuario (`lib/coverUpload.ts`, migración `0013`).
- El service worker la cachea como cualquier otra portada. Necesita conexión para subirla.
- Las fotos reemplazadas no se borran del bucket (ocupan poco: ~50-100 KB cada una).

## Cuenta y datos

- Login y registro con Supabase Auth, con recuperación de contraseña por email. El origen de la app tiene que estar en *Authentication → URL Configuration → Redirect URLs* de Supabase.
- **Exportar** desde Ajustes ("Tu cuenta"): respaldo completo en JSON (biblioteca, actividad, listas y metas) o la biblioteca en CSV. En el teléfono se entrega con el menú de compartir.

## Accesibilidad

- Las hojas inferiores (`components/BottomSheet.tsx`, también las confirmaciones) se dibujan en un portal al `<body>`, dejan el resto de la app `inert` mientras están abiertas (la de más arriba, si hay varias apiladas), devuelven el foco a quien las abrió y tienen un botón "Cerrar".
- Cada campo de formulario tiene su etiqueta asociada (`htmlFor`/`id` o `Field`). Los textos no bajan de 11 px y las áreas táctiles son de 44 px como mínimo.
- Los colores del librero (placas y madera) son tokens `shelf-*` en `index.css`; el texto sobre la placa cumple 4.5:1.
- Los avisos (`ToastContext`) con acción duran al menos 8 s y se quedan mientras tienen el dedo, el cursor o el foco encima.

## PWA y rendimiento

- Instalable (manifest, ícono, service worker) y responsive: mobile-first, con ajustes para tablet.
- Rutas con carga diferida y portadas cacheadas por el service worker.
- La biblioteca y los populares se pintan al instante desde una cache local y se revalidan contra Supabase en segundo plano. Al volver a la app tras más de 5 minutos fuera, las bibliotecas de Juegos y Media se vuelven a pedir en silencio (`hooks/useRevalidateOnReturn.ts`), así lo hecho en otro dispositivo aparece sin cerrar la PWA. Si la carga falla, el aviso sale en español (`lib/errors.ts`: sin conexión, sesión vencida, tiempo agotado) con un botón "Reintentar" (`components/LoadError.tsx`).
