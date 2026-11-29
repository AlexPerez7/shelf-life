-- Rendimiento de las políticas RLS: `(select auth.uid())` se evalúa una vez por
-- consulta en lugar de una por fila (recomendación de Supabase, "initplan").
-- Mismas reglas que antes; solo cambia cómo se escribe `auth.uid()`.
-- Las políticas de las tablas viejas (`games`, `play_sessions`, `list_games`) no se tocan.

drop policy if exists items_owner on items;
create policy items_owner
  on items for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists activity_log_owner on activity_log;
create policy activity_log_owner
  on activity_log for all
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from items where items.id = item_id and items.user_id = (select auth.uid()))
  );

drop policy if exists list_items_owner on list_items;
create policy list_items_owner
  on list_items for all
  using (exists (select 1 from lists where lists.id = list_id and lists.user_id = (select auth.uid())))
  with check (
    exists (select 1 from lists where lists.id = list_id and lists.user_id = (select auth.uid()))
    and exists (select 1 from items where items.id = item_id and items.user_id = (select auth.uid()))
  );

drop policy if exists goals_owner on goals;
create policy goals_owner
  on goals for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists lists_owner_policy on lists;
create policy lists_owner_policy
  on lists for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- La biblioteca se pide por usuario y tipo, ordenada por fecha de alta.
create index if not exists items_user_type_created_idx on items (user_id, media_type, created_at desc);
