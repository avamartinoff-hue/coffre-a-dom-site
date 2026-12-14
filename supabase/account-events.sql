-- =========================================================
-- COFFRE À DOM — « Mon Coffre » : inscriptions aux événements (Lot 3)
-- Un client s'inscrit aux événements (RSVP). Isolation par client (RLS).
-- Le back office lit les inscrits via la clé secrète (service_role).
-- À jouer UNE FOIS dans Supabase → SQL Editor. (idempotent)
-- PRÉREQUIS : la table public.events existe (supabase/events.sql).
-- =========================================================

create table if not exists public.event_registrations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  event_slug  text not null references public.events(slug) on delete cascade,
  event_title text,
  seats       integer not null default 1,
  status      text not null default 'registered',   -- registered | cancelled
  created_at  timestamptz not null default now(),
  unique (user_id, event_slug)
);
alter table public.event_registrations enable row level security;

drop policy if exists event_registrations_select on public.event_registrations;
create policy event_registrations_select on public.event_registrations for select using (auth.uid() = user_id);
drop policy if exists event_registrations_insert on public.event_registrations;
create policy event_registrations_insert on public.event_registrations for insert with check (auth.uid() = user_id and seats >= 1 and seats <= 20);
drop policy if exists event_registrations_update on public.event_registrations;
create policy event_registrations_update on public.event_registrations for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists event_registrations_delete on public.event_registrations;
create policy event_registrations_delete on public.event_registrations for delete using (auth.uid() = user_id);

create index if not exists event_registrations_slug_idx on public.event_registrations (event_slug);
