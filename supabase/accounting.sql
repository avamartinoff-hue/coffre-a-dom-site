-- =========================================================
-- COFFRE À DOM — Module comptabilité (v1)
-- Aide-mémoire pour la fiduciaire : CA par semestre, TVA au taux de la dette
-- fiscale nette (TDFN), registre des dépenses (achats + charges). Les rachats
-- de cartes (table buyback_offers) comptent automatiquement comme achats.
--
-- Tables privées (RLS activée, AUCUNE policy publique) : seules les fonctions
-- serveur (clé service_role) y accèdent.
--
-- À jouer UNE FOIS dans Supabase → SQL Editor. (idempotent)
-- =========================================================

-- ---------- Paramètres (singleton id = 1) ----------
create table if not exists public.accounting_config (
  id          smallint primary key default 1,
  tdfn_rate   numeric(6,4) not null default 0.0210,  -- taux dette fiscale nette (2,10 %)
  company     text not null default 'Coffre à Dom Sàrl',
  ide         text not null default 'CHE-142.573.696',
  updated_at  timestamptz not null default now(),
  constraint accounting_config_singleton check (id = 1)
);
insert into public.accounting_config (id) values (1) on conflict (id) do nothing;

-- ---------- Registre des dépenses (achats + charges) ----------
create table if not exists public.expenses (
  id          uuid primary key default gen_random_uuid(),
  date        date not null default current_date,   -- date de la dépense
  kind        text not null default 'charge',       -- 'achat' (marchandise) | 'charge' (frais)
  category    text,                                  -- loyer, fournisseur, électricité, frais bancaires…
  label       text not null,                         -- libellé / description
  supplier    text,                                  -- fournisseur (option.)
  amount_chf  numeric(12,2) not null default 0,      -- montant TTC en CHF
  note        text,
  created_at  timestamptz not null default now()
);
create index if not exists expenses_date_idx on public.expenses (date desc);

alter table public.accounting_config enable row level security;
alter table public.expenses enable row level security;
-- (Aucune policy = aucun accès pour anon/authenticated. Volontaire.)
