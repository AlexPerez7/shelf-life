-- Borra las tablas de cuando la app era solo de juegos (`games`, `play_sessions`
-- y `list_games`). La 0011 copió todo a `items`, `activity_log` y `list_items`
-- y el código ya no las usa: desde entonces son una foto vieja (lo que se
-- borró o cambió después solo está en las tablas nuevas).
--
-- IRREVERSIBLE: antes de aplicarla, exportar un respaldo desde Ajustes (JSON).

drop table if exists list_games;
drop table if exists play_sessions;
drop table if exists games;
-- El trigger de `play_sessions` cae con la tabla; su función ya no la usa nadie.
drop function if exists apply_session_hours();
