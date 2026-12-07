-- Backtest : le contrat travaillé (ex. MNQZ2026), pour retrouver où l'on en était.
-- À coller une fois dans Supabase → SQL Editor → Run. Aucune donnée existante ne change.

alter table public.trades add column if not exists contract text;

notify pgrst, 'reload schema';
