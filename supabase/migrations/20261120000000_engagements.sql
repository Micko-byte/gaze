-- Signed engagements: Her Gaze Global sponsors, corporate training and delegates; the Gaze Press eBook package.
-- Only the site's server writes here, with the service-role key. Row level security is on with no policies, so the
-- public (anon) key can neither read nor write.

create table if not exists public.engagements (
  id uuid primary key,
  reference text not null unique,
  created_at timestamptz not null default now(),
  division text not null check (division in ('hergaze', 'press')),
  pathway text not null check (pathway in ('sponsor', 'training', 'delegate', 'ebook')),
  details jsonb not null,
  schedule jsonb not null,
  files jsonb not null default '[]',
  pay_method text,
  -- the clickwrap: what was agreed, under which terms, signed by whom, when and from where
  terms_version text not null,
  agreed_text text not null,
  signature_name text not null,
  signed_at timestamptz not null default now(),
  ip text,
  user_agent text,
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment', 'deposit_paid', 'paid', 'cancelled'))
);

create index if not exists engagements_created_at on public.engagements (created_at desc);
alter table public.engagements enable row level security;

-- Manuscripts and sponsor brand assets. Private: files are reached only through signed URLs made by the server.
insert into storage.buckets (id, name, public, file_size_limit)
values ('engagement-files', 'engagement-files', false, 52428800)
on conflict (id) do nothing;
