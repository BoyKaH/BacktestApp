-- Sécurité : un trade ne peut être rangé que dans une session de son propriétaire.
-- Facultatif pour les bases créées avant le 2026-12-08 (supabase/schema.sql l'inclut déjà).
-- À coller une fois dans Supabase → SQL Editor → Run. Aucune donnée ne change.

drop policy if exists "own sessions" on public.sessions;
create policy "own sessions" on public.sessions
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own fields" on public.fields;
create policy "own fields" on public.fields
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own trades" on public.trades;
create policy "own trades" on public.trades
  for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.sessions s where s.id = session_id and s.user_id = auth.uid())
  );

notify pgrst, 'reload schema';
