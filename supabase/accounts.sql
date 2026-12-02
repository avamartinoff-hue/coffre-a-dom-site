-- =========================================================
-- COFFRE À DOM — Comptes clients (Supabase Auth) — Phase 1
-- Fondation sécurisée : profils liés à auth.users, isolés par RLS
-- (chaque client ne voit QUE ses données, garanti au niveau base).
-- L'authentification (mots de passe hachés, e-mail, 2FA TOTP) est gérée par
-- Supabase Auth — rien n'est codé à la main.
--
-- À jouer UNE FOIS dans Supabase → SQL Editor. (idempotent)
-- PRÉREQUIS côté dashboard : Authentication → activer « Email », configurer le
-- SMTP (Brevo) et les URL de redirection (voir les instructions fournies).
-- =========================================================

-- ---------- Profil client (1 ligne par compte) ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text,
  phone       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Isolation : un client ne peut lire/écrire QUE sa propre ligne (auth.uid() = id).
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select using (auth.uid() = id);
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert with check (auth.uid() = id);
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- Création automatique du profil à l'inscription.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
