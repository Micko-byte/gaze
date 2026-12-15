-- Her Furnishings prices, saved from /furnishings/price-list. Every save adds a row and the newest one is live, so an
-- earlier price list is never lost. Server only, as with the other tables: row level security on, no policies.

create table if not exists public.price_sheets (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  sheet jsonb not null
);

alter table public.price_sheets enable row level security;
