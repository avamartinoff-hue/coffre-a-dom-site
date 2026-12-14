-- =========================================================
-- COFFRE À DOM — « Mon Coffre » : profil enrichi (Lot 1)
-- Ajoute les adresses de livraison et de facturation au profil client.
-- Isolation inchangée : RLS déjà en place sur public.profiles (auth.uid() = id),
-- donc ces nouvelles colonnes sont automatiquement protégées par ligne.
-- À jouer UNE FOIS dans Supabase → SQL Editor. (idempotent)
-- =========================================================

alter table public.profiles
  add column if not exists ship_rue      text,
  add column if not exists ship_numero   text,
  add column if not exists ship_npa      text,
  add column if not exists ship_localite text,
  add column if not exists ship_pays     text default 'CH',
  add column if not exists bill_same     boolean default true,
  add column if not exists bill_rue      text,
  add column if not exists bill_numero   text,
  add column if not exists bill_npa      text,
  add column if not exists bill_localite text,
  add column if not exists bill_pays     text default 'CH';
