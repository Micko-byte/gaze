-- Gaze Furnishings orders, and the payments made towards them. As with the other tables, only the site's server writes
-- here (service-role key); row level security with no policies keeps the public key out.

create table if not exists public.furnishings_orders (
  id uuid primary key,
  no text not null unique,
  created_at timestamptz not null default now(),
  name text not null,
  phone text not null,
  email text not null,
  address text not null,
  birthday text,
  pay_by text not null check (pay_by in ('mpesa', 'card', 'bank')),
  items jsonb not null,
  subtotal integer not null check (subtotal > 0),
  vat integer not null,
  total integer not null,
  deposit integer not null check (deposit > 0),
  balance integer not null,
  -- false while any piece is still on an indicative price: those are invoiced, never charged online
  prices_confirmed boolean not null,
  status text not null default 'new' check (status in ('new', 'deposit_paid', 'done', 'cancelled')),
  deposit_paid_at timestamptz,
  ip text,
  user_agent text
);
create index if not exists furnishings_orders_created_at on public.furnishings_orders (created_at desc);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.furnishings_orders (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  provider text not null default 'nexura',
  phone text not null,
  amount integer not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending', 'completed', 'failed', 'expired')),
  merchant_request_id text unique,
  provider_payment_id text,
  receipt text,
  failure_reason text
);
create index if not exists payments_phone on public.payments (phone, created_at desc);
-- one live prompt per order, however many times the button is pressed
create unique index if not exists payments_one_pending on public.payments (order_id) where status = 'pending';

alter table public.furnishings_orders enable row level security;
alter table public.payments enable row level security;

-- Opens a payment for an order's deposit. The amount always comes from the saved order.
create or replace function public.start_payment(p_order uuid, p_phone text)
returns table (payment_id uuid, amount integer, order_no text)
language plpgsql set search_path = public, pg_temp as $$
declare
  o public.furnishings_orders;
  v_id uuid;
begin
  select * into o from public.furnishings_orders where id = p_order for update;
  if not found or o.status = 'cancelled' then raise exception 'ORDER_NOT_FOUND'; end if;
  if o.status <> 'new' then raise exception 'ALREADY_PAID'; end if;
  if not o.prices_confirmed then raise exception 'PRICES_NOT_CONFIRMED'; end if;

  -- a prompt nobody answered is dead after three minutes; if its money does arrive, settle_payment still records it
  update public.payments p set status = 'expired', updated_at = now()
    where p.order_id = p_order and p.status = 'pending' and p.created_at < now() - interval '3 minutes';
  if exists (select 1 from public.payments p where p.order_id = p_order and p.status = 'pending') then
    raise exception 'PROMPT_OPEN';
  end if;
  -- so the checkout can't be used to pester somebody's phone
  if (select count(*) from public.payments p where p.phone = p_phone and p.created_at > now() - interval '1 hour') >= 6 then
    raise exception 'TOO_MANY_PROMPTS';
  end if;

  insert into public.payments (order_id, phone, amount) values (p_order, p_phone, o.deposit) returning id into v_id;
  return query select v_id, o.deposit, o.no;
end $$;

-- Records what the gateway says happened. Safe to repeat: a completed payment never changes again.
create or replace function public.settle_payment(p_request text, p_status text, p_amount numeric, p_receipt text, p_provider_id text)
returns text
language plpgsql set search_path = public, pg_temp as $$
declare
  v public.payments;
begin
  select * into v from public.payments where merchant_request_id = p_request for update;
  if not found then return 'unknown'; end if;
  if v.status = 'completed' then return 'ok'; end if;

  if p_status = 'failed' then
    update public.payments set status = 'failed', updated_at = now() where id = v.id;
    return 'ok';
  elsif p_status <> 'completed' then
    return 'ok';
  end if;

  if p_amount is distinct from v.amount then return 'amount'; end if;
  update public.payments
    set status = 'completed', receipt = p_receipt, provider_payment_id = p_provider_id, failure_reason = null, updated_at = now()
    where id = v.id;
  update public.furnishings_orders set status = 'deposit_paid', deposit_paid_at = now() where id = v.order_id and status = 'new';
  return 'ok';
end $$;

revoke all on function public.start_payment(uuid, text) from public, anon, authenticated;
revoke all on function public.settle_payment(text, text, numeric, text, text) from public, anon, authenticated;
grant execute on function public.start_payment(uuid, text) to service_role;
grant execute on function public.settle_payment(text, text, numeric, text, text) to service_role;
