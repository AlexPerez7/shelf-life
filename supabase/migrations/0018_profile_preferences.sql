-- Preferencias de vista por usuario (cómo se ve la biblioteca de Juegos y de
-- Libros, si "Más detalles" va abierto...), para que acompañen a la cuenta en
-- cada dispositivo. Un jsonb de clave -> texto. Sin esta columna la app sigue
-- guardándolas solo en el dispositivo.

alter table profiles add column if not exists preferences jsonb not null default '{}'::jsonb;
