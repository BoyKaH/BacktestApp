-- Journal : on note le résultat en R, plus de R target. Un trade peut être complété plus tard.
-- Le backtest ne change pas. À coller une fois dans Supabase → SQL Editor → Run,
-- après 2026-12-07-journal.sql.

alter table public.trades add column if not exists result_r numeric;
alter table public.trades alter column r_target drop not null;

-- Les trades du journal déjà saisis gardent leur résultat.
update public.trades t
set result_r = case t.outcome when 'TP' then t.r_target when 'SL' then -1 when 'BE' then 0 end
from public.sessions s
where s.id = t.session_id and s.mode = 'journal' and t.result_r is null and t.outcome <> 'Non résolu';

notify pgrst, 'reload schema';
