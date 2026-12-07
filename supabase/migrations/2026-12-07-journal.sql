-- Journal de trading : un second carnet à côté du backtest.
-- Chaque session et chaque colonne appartient à un carnet ; les trades suivent leur session.
-- Tout ce qui existe déjà reste dans le backtest. À coller une fois dans Supabase → SQL Editor → Run.

alter table public.sessions add column if not exists mode text not null default 'backtest';
alter table public.fields   add column if not exists mode text not null default 'backtest';

alter table public.sessions drop constraint if exists sessions_mode_check;
alter table public.sessions add constraint sessions_mode_check check (mode in ('backtest','journal'));
alter table public.fields drop constraint if exists fields_mode_check;
alter table public.fields add constraint fields_mode_check check (mode in ('backtest','journal'));

drop index if exists public.fields_user_idx;
create index if not exists fields_user_idx on public.fields (user_id, mode, position);
drop index if exists public.sessions_user_idx;
create index if not exists sessions_user_idx on public.sessions (user_id, mode);

-- L'API relit le schéma pour voir la nouvelle colonne tout de suite.
notify pgrst, 'reload schema';
