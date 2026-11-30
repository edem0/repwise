-- Repwise: felhasználónként elkülönített, verziózott alkalmazásadat.
-- Futtasd a Supabase Dashboard > SQL Editor felületén.
create table if not exists public.user_app_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  schema_version integer not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.user_app_data enable row level security;

drop policy if exists "Users can read their own Repwise data" on public.user_app_data;
create policy "Users can read their own Repwise data"
  on public.user_app_data for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own Repwise data" on public.user_app_data;
create policy "Users can insert their own Repwise data"
  on public.user_app_data for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own Repwise data" on public.user_app_data;
create policy "Users can update their own Repwise data"
  on public.user_app_data for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Nincs publikus hozzáférés: kizárólag bejelentkezett tulajdonos érheti el a saját sorát.
revoke all on public.user_app_data from anon;
grant select, insert, update on public.user_app_data to authenticated;
