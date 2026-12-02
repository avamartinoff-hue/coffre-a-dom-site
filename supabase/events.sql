-- =========================================================
-- COFFRE À DOM — Événements (agenda) gérés en base
-- Jusqu'ici les événements étaient dans data/events.json (statique). On les
-- passe en base pour les gérer depuis le back office. Le site les lit avec la
-- clé publishable (lecture publique des événements visibles). Les fonctions
-- serveur (service_role) gèrent la création/édition.
--
-- À jouer UNE FOIS dans Supabase → SQL Editor. (idempotent)
-- =========================================================

create table if not exists public.events (
  slug         text primary key,
  title        text not null,
  date         date not null,
  time         text,                 -- ex. "14h00"
  place        text,
  cover        text,                 -- emoji (ex. 🏆)
  excerpt      text,
  description  text,                 -- texte long (page événement), option.
  price        text,                 -- ex. "10 CHF / joueur", "Entrée libre"
  link         text,                 -- lien d'inscription externe, option.
  visible      boolean not null default true,
  position     integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists events_date_idx on public.events (date);

-- Reprise des 2 événements existants (ne réécrit pas s'ils sont déjà là).
insert into public.events (slug, title, date, time, place, cover, excerpt, price) values
  ('tournoi-pokemon-rentree', 'Tournoi Pokémon de la rentrée', '2026-09-13', '14h00', 'Coffre à Dom, Le Bouveret', '🏆', 'Affrontez les meilleurs dresseurs de la région pour remporter des lots exclusifs et des coffres mystères.', '10 CHF / joueur'),
  ('soiree-retro-gaming', 'Soirée rétro-gaming', '2026-09-27', '18h00', 'Coffre à Dom, Le Bouveret', '🕹️', 'Une soirée dédiée aux classiques : consoles rétro, snacks, ambiance arcade et bonne humeur garantie.', 'Entrée libre')
on conflict (slug) do nothing;

-- RLS : lecture publique des événements visibles (le site), écriture réservée au service_role.
alter table public.events enable row level security;
drop policy if exists events_public_read on public.events;
create policy events_public_read on public.events for select using (visible = true);
