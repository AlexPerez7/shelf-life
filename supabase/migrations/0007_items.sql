-- Modelo multimedia: juegos, películas, series, anime y libros en una sola
-- tabla `items`. Reemplaza a `games`, `play_sessions` y `list_games`.
--
-- - Los estados son genéricos (planned / in_progress / completed / dropped /
--   paused); el frontend los muestra según el tipo ("Jugando", "Viendo",
--   "Leyendo"...).
-- - `time_spent_minutes` es el tiempo invertido (horas jugadas, minutos vistos).
-- - `progress` / `progress_total` es el avance contable (episodios, páginas).
-- - Lo propio de cada tipo va en `metadata` (plataformas y steam_appid en
--   juegos; director, autor, ISBN, etc. en los demás).
-- - `source` + `external_id` identifican el ítem en la API de origen
--   (igdb, tmdb, anilist, google_books, openlibrary).
--
-- Se conservan los mismos ids, así que las URLs y los vínculos con listas no
-- cambian. Las tablas viejas NO se borran acá (queda rollback posible); se
-- eliminan en una migración posterior. La migración es re-ejecutable: los
-- inserts usan `on conflict do nothing`, así que correrla de nuevo copia lo que
-- se haya agregado a `games` mientras tanto.

create table if not exists items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  media_type text not null check (media_type in ('game','movie','series','anime','book')),
  title text not null,
  status text not null default 'planned'
    check (status in ('planned','in_progress','completed','dropped','paused')),
  rating integer check (rating between 1 and 10),
  cover_url text,
  genres text[] not null default '{}',
  summary text,
  release_date date,
  notes text,
  review text,
  date_started date,
  date_finished date,
  time_spent_minutes integer not null default 0 check (time_spent_minutes >= 0),
  progress integer not null default 0 check (progress >= 0),
  progress_total integer check (progress_total > 0),
  source text,
  external_id text,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists items_user_type_idx on items (user_id, media_type);
create index if not exists items_external_idx on items (user_id, source, external_id);

alter table items enable row level security;

drop policy if exists items_owner on items;
create policy items_owner
  on items for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists items_set_updated_at on items;
create trigger items_set_updated_at
  before update on items
  for each row execute function set_updated_at();

-- Registro de actividad: sesiones de juego, capítulos/páginas leídas,
-- episodios vistos... `duration_minutes` y `progress_delta` son opcionales
-- según el tipo.
create table if not exists activity_log (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references items(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  occurred_at timestamptz not null default now(),
  duration_minutes integer check (duration_minutes > 0),
  progress_delta integer,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists activity_log_user_date_idx on activity_log (user_id, occurred_at desc);
create index if not exists activity_log_item_idx on activity_log (item_id);

alter table activity_log enable row level security;

drop policy if exists activity_log_owner on activity_log;
create policy activity_log_owner
  on activity_log for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from items where items.id = item_id and items.user_id = auth.uid())
  );

create table if not exists list_items (
  list_id uuid not null references lists(id) on delete cascade,
  item_id uuid not null references items(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (list_id, item_id)
);

create index if not exists list_items_item_idx on list_items (item_id);

alter table list_items enable row level security;

drop policy if exists list_items_owner on list_items;
create policy list_items_owner
  on list_items for all
  using (exists (select 1 from lists where lists.id = list_id and lists.user_id = auth.uid()))
  with check (
    exists (select 1 from lists where lists.id = list_id and lists.user_id = auth.uid())
    and exists (select 1 from items where items.id = item_id and items.user_id = auth.uid())
  );

-- ---------------------------------------------------------------------------
-- Copia de datos desde el modelo viejo
-- ---------------------------------------------------------------------------

insert into items (
  id, user_id, media_type, title, status, rating, cover_url, genres, summary,
  release_date, notes, review, date_started, date_finished, time_spent_minutes,
  source, external_id, metadata, created_at
)
select
  g.id,
  g.user_id,
  'game',
  g.title,
  case g.status
    when 'jugando' then 'in_progress'
    when 'completado' then 'completed'
    when 'abandonado' then 'dropped'
    when 'en_pausa' then 'paused'
    else 'planned'
  end,
  g.rating,
  g.cover_url,
  coalesce(array(select trim(t) from unnest(string_to_array(g.genre, ',')) as t where trim(t) <> ''), '{}'),
  g.summary,
  case when g.first_release_date is not null
    then (to_timestamp(g.first_release_date) at time zone 'UTC')::date
  end,
  g.notes,
  g.review,
  g.date_started,
  g.date_finished,
  greatest(0, round(coalesce(g.hours_played, 0) * 60))::integer,
  case when g.igdb_id is not null then 'igdb' end,
  g.igdb_id::text,
  jsonb_strip_nulls(jsonb_build_object(
    'platforms', to_jsonb(coalesce(array(select trim(t) from unnest(string_to_array(g.platform, ',')) as t where trim(t) <> ''), '{}')),
    'steam_appid', g.steam_appid
  )),
  coalesce(g.created_at, now())
from games g
on conflict (id) do nothing;

insert into activity_log (id, item_id, user_id, occurred_at, duration_minutes, notes, created_at)
select s.id, s.game_id, g.user_id, coalesce(s.played_at, now()), s.duration_minutes, s.notes,
  coalesce(s.played_at, now())
from play_sessions s
join games g on g.id = s.game_id
where s.duration_minutes > 0
on conflict (id) do nothing;

insert into list_items (list_id, item_id, added_at)
select lg.list_id, lg.game_id, coalesce(lg.added_at, now())
from list_games lg
join items i on i.id = lg.game_id
on conflict (list_id, item_id) do nothing;
