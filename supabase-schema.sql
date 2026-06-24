-- ============================================================
-- Expo Lead Capture — Supabase Schema
-- Exact match to Team 1 Task 11 PDF, Section 3 (Database Schema)
-- Four tables only: users, connections, credit_transactions, expo_events
-- Run in Supabase SQL Editor or via: supabase db push
-- ============================================================

-- ── expo_events ──────────────────────────────────────────────
-- Must be created first (referenced by all other tables)
create table if not exists public.expo_events (
  id           uuid primary key default gen_random_uuid(),
  name         varchar(160) not null,        -- e.g. "Tech Expo Kochi 2026"
  venue        varchar(160),
  city         varchar(80),
  start_date   date,
  end_date     date,
  organizer_id uuid,                         -- FK → users.id (set after users table)
  status       text default 'upcoming'       -- upcoming | live | closed
    check (status in ('upcoming','live','closed'))
);

-- ── users ────────────────────────────────────────────────────
create table if not exists public.users (
  id              uuid primary key default gen_random_uuid(),
  name            varchar(120) not null,
  email           varchar(160) unique not null,
  phone           varchar(20),
  company         varchar(160),
  job_title       varchar(120),
  role            text default 'exhibitor'
    check (role in ('exhibitor','visitor','admin')),
  credit_balance  integer not null default 0,
  qr_code_token   varchar(64) unique default encode(gen_random_bytes(32), 'hex'),
  expo_event_id   uuid references public.expo_events(id) on delete set null,
  created_at      timestamptz default now()
);

-- Now add organizer_id FK on expo_events
alter table public.expo_events
  add constraint fk_expo_organizer
  foreign key (organizer_id) references public.users(id) on delete set null;

-- ── connections ──────────────────────────────────────────────
-- Models "who scanned whom" with self-referencing user FKs.
-- No denormalized visitor fields — contact details are read by
-- joining scanned_user_id → users.
create table if not exists public.connections (
  id               uuid primary key default gen_random_uuid(),
  scanner_user_id  uuid references public.users(id) on delete cascade,  -- credit-spender
  scanned_user_id  uuid references public.users(id) on delete set null,  -- nullable if manual photo
  expo_event_id    uuid references public.expo_events(id) on delete set null,
  timestamp        timestamptz default now(),
  notes            text,
  card_photo_url   varchar(255),             -- nullable; only on manual capture
  capture_method   text default 'qr_scan'
    check (capture_method in ('qr_scan','manual_photo')),
  credit_cost      integer default 1,
  exported         boolean default false     -- true once included in a CSV/Excel export
);
create index if not exists connections_scanner_idx on public.connections (scanner_user_id);
create index if not exists connections_event_idx   on public.connections (expo_event_id);

-- ── credit_transactions ───────────────────────────────────────
-- Single source of truth for the credit ledger
-- users.credit_balance is a cached/denormalised sum kept in sync via this table
create table if not exists public.credit_transactions (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid references public.users(id) on delete cascade,
  expo_event_id        uuid references public.expo_events(id) on delete set null,
  amount               integer not null,            -- positive = top-up; negative = deduct
  type                 text not null
    check (type in ('purchase','deduct','admin_top_up')),
  razorpay_payment_id  varchar(64),                 -- null for deduct / admin_top_up
  razorpay_order_id    varchar(64),                 -- set when Razorpay order created
  status               text default 'pending'
    check (status in ('pending','success','failed')),
  balance_after        integer,                     -- snapshot for auditability
  created_at           timestamptz default now()
);
create index if not exists txn_user_idx  on public.credit_transactions (user_id);
create index if not exists txn_rzp_idx   on public.credit_transactions (razorpay_payment_id);
create index if not exists txn_order_idx on public.credit_transactions (razorpay_order_id);

-- ── Row Level Security ────────────────────────────────────────
alter table public.users               enable row level security;
alter table public.expo_events         enable row level security;
alter table public.connections         enable row level security;
alter table public.credit_transactions enable row level security;

-- Users: read/update own row
create policy "users: own row" on public.users
  for all using (id = auth.uid());

-- Expo events: public read
create policy "expo_events: public read" on public.expo_events
  for select using (true);

-- Connections: scanner sees their own leads
create policy "connections: scanner only" on public.connections
  for all using (scanner_user_id = auth.uid());

-- Credit transactions: user sees their own
create policy "txn: owner only" on public.credit_transactions
  for all using (user_id = auth.uid());

-- ── Helper RPC: mark connections as exported ──────────────────
-- (CSV export bookkeeping only — credit math itself is done inline
-- in application code per PDF §5, not via RPC.)
create or replace function public.mark_exported(p_scanner_user_id uuid)
returns void language plpgsql security definer as $$
begin
  update public.connections
  set    exported = true
  where  scanner_user_id = p_scanner_user_id
    and  exported = false;
end;
$$;
