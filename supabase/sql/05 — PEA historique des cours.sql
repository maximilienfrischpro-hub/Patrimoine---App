-- 05 — PEA : cache de l'historique quotidien des cours (Yahoo Finance)
-- Données de marché publiques, aucune donnée personnelle.
-- Écriture réservée à l'Edge Function get-historique (service_role).
create table public.cours_historique (
  ticker  text        not null,
  date    date        not null,
  cloture numeric     not null check (cloture > 0),
  maj_at  timestamptz not null default now(),
  primary key (ticker, date)
);

alter table public.cours_historique enable row level security;

revoke all on table public.cours_historique from anon, authenticated;
grant select on table public.cours_historique to authenticated;
grant select, insert, update, delete on table public.cours_historique to service_role;

create policy "cours_historique: select" on public.cours_historique
  for select to authenticated using (true);

-- Retour arrière : drop table public.cours_historique;
