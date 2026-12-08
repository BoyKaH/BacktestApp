-- Backtest : noter où l'on s'est arrêté sur les charts (date, heure de New York, note libre),
-- une fois par session, pour reprendre au bon endroit.
-- À coller une fois dans Supabase → SQL Editor → Run. Le relancer ne change rien. Aucune donnée existante ne change.

alter table public.sessions add column if not exists resume_date date;
alter table public.sessions add column if not exists resume_time time;
alter table public.sessions add column if not exists resume_note text;

-- L'API relit le schéma pour voir les nouvelles colonnes tout de suite.
notify pgrst, 'reload schema';
