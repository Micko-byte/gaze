-- Enquiries from the site's other forms: Director bookings, book orders, the publishing agreement, the Furnishings
-- newsletter, swatch requests and commissions, and the Institute's four forms. One row per submission.
-- As with engagements, only the site's server writes here (service-role key); row level security with no policies
-- keeps the public key out. Uploaded files go to the existing private bucket, under enquiries/.

create table if not exists public.enquiries (
  id uuid primary key,
  reference text not null unique,
  created_at timestamptz not null default now(),
  division text not null check (division in ('holdings', 'furnishings', 'institute', 'press', 'hergaze')),
  form text not null,
  name text,
  email text,
  phone text,
  details jsonb not null,
  files jsonb not null default '[]',
  ip text,
  user_agent text,
  status text not null default 'new' check (status in ('new', 'in_progress', 'done', 'spam'))
);

create index if not exists enquiries_created_at on public.enquiries (created_at desc);
create index if not exists enquiries_form on public.enquiries (form, created_at desc);
alter table public.enquiries enable row level security;
