-- TradingBook : installation complète de la base Supabase
--
-- Pour un projet Supabase neuf : copier TOUT ce fichier dans
-- Supabase → SQL Editor → New query, puis cliquer sur Run. Une seule fois suffit.
-- (Il contient déjà tout ce que les fichiers de supabase/migrations/ ajoutent :
--  ceux-là ne servent qu'aux bases créées avant leur date.)
-- Le relancer sur une base existante ne supprime aucune donnée.
--
-- Chaque ligne appartient à l'utilisateur connecté (user_id) et la sécurité
-- au niveau des lignes (RLS) empêche quiconque d'autre de la lire ou de la modifier.

-- Sessions de backtest, nommées librement
create table if not exists public.sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null,
  description text,
  archived    boolean not null default false,
  mode        text not null default 'backtest' check (mode in ('backtest','journal')), -- carnet : backtest ou journal
  resume_date date,                  -- backtest : où l'on s'est arrêté sur les charts
  resume_time time,                  --   (heure de New York)
  resume_note text,
  created_at  timestamptz not null default now()
);

-- Colonnes personnalisables (critères du trade)
-- type : select (choix unique), multiselect (choix multiples), checkbox (oui/non),
--        number, text
create table if not exists public.fields (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  label       text not null,
  type        text not null check (type in ('select','multiselect','checkbox','number','text')),
  options     jsonb not null default '[]'::jsonb,   -- liste des valeurs possibles
  exclusive   jsonb not null default '[]'::jsonb,   -- valeurs exclusives dans un multiselect (ex. « Aucune »)
  required    boolean not null default false,
  position    integer not null default 0,
  active      boolean not null default true,        -- masquée du formulaire si false, données conservées
  mode        text not null default 'backtest' check (mode in ('backtest','journal')), -- carnet : backtest ou journal
  created_at  timestamptz not null default now()
);

-- Trades. Les champs fixes servent au calcul des stats,
-- les critères personnalisés sont stockés dans "custom" : { field_id: valeur }
create table if not exists public.trades (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id    uuid not null references public.sessions(id) on delete cascade,
  trade_date    date not null,
  trade_time    time,
  direction     text not null check (direction in ('Long','Short')),
  tv_links      text,
  r_target      numeric check (r_target > 0),   -- vide dans le journal
  result_r      numeric,                       -- journal : résultat réalisé en R
  outcome       text not null check (outcome in ('TP','SL','BE','Non résolu')),
  outcome_no_be text check (outcome_no_be in ('TP','SL','Non résolu')),
  r_max         numeric,
  end_time      time,                -- fin d'observation (trade non résolu)
  comment       text,
  contract      text,                -- backtest : contrat travaillé (ex. MNQZ2026)
  custom        jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

create index if not exists trades_session_idx on public.trades (session_id, trade_date, trade_time);
create index if not exists trades_user_idx on public.trades (user_id);
create index if not exists fields_user_idx on public.fields (user_id, mode, position);
create index if not exists sessions_user_idx on public.sessions (user_id, mode);

alter table public.sessions enable row level security;
alter table public.fields   enable row level security;
alter table public.trades   enable row level security;

drop policy if exists "own sessions" on public.sessions;
create policy "own sessions" on public.sessions
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own fields" on public.fields;
create policy "own fields" on public.fields
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Un trade ne peut être rangé que dans une session de son propriétaire.
drop policy if exists "own trades" on public.trades;
create policy "own trades" on public.trades
  for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.sessions s where s.id = session_id and s.user_id = auth.uid())
  );

-- Accès de l'API pour les utilisateurs connectés uniquement (RLS filtre ensuite par user_id)
revoke all on public.sessions, public.fields, public.trades from anon;
grant select, insert, update, delete on public.sessions, public.fields, public.trades to authenticated;

-- L'API relit le schéma pour voir les tables tout de suite.
notify pgrst, 'reload schema';
