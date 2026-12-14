-- =========================================================
-- COFFRE À DOM — « Mon Coffre » : collection + valeur + revente (Lot 2)
-- Tables isolées par client (RLS : auth.uid() = user_id). Le back office lit
-- via la clé secrète (service_role, qui contourne la RLS).
-- À jouer UNE FOIS dans Supabase → SQL Editor. (idempotent)
-- =========================================================

-- ---------- Cartes de la collection ----------
create table if not exists public.collection_items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  game          text not null default 'pokemon',   -- pokemon | onepiece | autre
  card_ref      text,                               -- id externe (recotation auto)
  card_name     text not null,
  set_name      text,
  number        text,
  image         text,
  cm_url        text,
  qty           integer not null default 1,
  buy_price_chf numeric,                            -- PRIX D'ACHAT saisi à la main (facultatif)
  market_eur    numeric,                            -- dernière cote Cardmarket € (unité)
  market_chf    numeric,                            -- dernière valeur CHF (unité)
  priced_at     timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
alter table public.collection_items enable row level security;
drop policy if exists collection_items_select on public.collection_items;
create policy collection_items_select on public.collection_items for select using (auth.uid() = user_id);
drop policy if exists collection_items_insert on public.collection_items;
create policy collection_items_insert on public.collection_items for insert with check (auth.uid() = user_id);
drop policy if exists collection_items_update on public.collection_items;
create policy collection_items_update on public.collection_items for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists collection_items_delete on public.collection_items;
create policy collection_items_delete on public.collection_items for delete using (auth.uid() = user_id);
create index if not exists collection_items_user_idx on public.collection_items (user_id);

-- ---------- Instantanés de valeur (photo quotidienne) ----------
create table if not exists public.collection_snapshots (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  snap_date        date not null default current_date,
  total_market_chf numeric not null default 0,
  total_buy_chf    numeric not null default 0,
  item_count       integer not null default 0,
  created_at       timestamptz not null default now(),
  unique (user_id, snap_date)
);
alter table public.collection_snapshots enable row level security;
drop policy if exists collection_snapshots_select on public.collection_snapshots;
create policy collection_snapshots_select on public.collection_snapshots for select using (auth.uid() = user_id);
-- (insertion/mise à jour réservées au serveur via la clé secrète)
create index if not exists collection_snapshots_user_idx on public.collection_snapshots (user_id, snap_date);

-- ---------- Demandes de revente (« je souhaite la vendre ») ----------
create table if not exists public.sell_requests (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  item_id       uuid references public.collection_items(id) on delete set null,
  game          text,
  card_name     text not null,
  number        text,
  set_name      text,
  qty           integer not null default 1,
  market_chf    numeric,
  buy_price_chf numeric,
  client_email  text,
  client_name   text,
  note          text,
  status        text not null default 'new',        -- new | contacted | done | declined
  created_at    timestamptz not null default now()
);
alter table public.sell_requests enable row level security;
drop policy if exists sell_requests_select on public.sell_requests;
create policy sell_requests_select on public.sell_requests for select using (auth.uid() = user_id);
drop policy if exists sell_requests_insert on public.sell_requests;
create policy sell_requests_insert on public.sell_requests for insert with check (auth.uid() = user_id);
-- (le back office lit/gère via la clé secrète, qui contourne la RLS)
create index if not exists sell_requests_status_idx on public.sell_requests (status, created_at desc);
