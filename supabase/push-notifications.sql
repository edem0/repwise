-- Run once in the Supabase SQL Editor for Repwise web push.
create table if not exists public.repwise_push_subscriptions (
  endpoint text primary key,
  subscription jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.repwise_push_log (
  dedupe_key text primary key,
  sent_at timestamptz not null default now()
);

alter table public.repwise_push_subscriptions enable row level security;
alter table public.repwise_push_log enable row level security;

-- Access is server-side only through the Supabase service/secret key.
