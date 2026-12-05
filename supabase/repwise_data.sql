create table if not exists public.repwise_data (
  id text primary key check (id = 'primary'),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.repwise_data enable row level security;

-- A böngészőből érkező anon/authenticated kliensek nem kapnak közvetlen hozzáférést.
revoke all on table public.repwise_data from anon, authenticated;
grant all on table public.repwise_data to service_role;
