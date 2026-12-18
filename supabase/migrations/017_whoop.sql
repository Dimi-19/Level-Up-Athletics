-- Level Up Athletics — migration 017: WHOOP integration (OAuth token storage).
-- Run this in the SQL Editor after 016_run_routes.sql has been applied.
-- Safe to run more than once.

create table if not exists public.whoop_connections (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  access_token text not null,
  refresh_token text not null,
  expires_at timestamptz not null,
  connected_at timestamptz not null default now()
);

alter table public.whoop_connections enable row level security;

drop policy if exists "users can view their own whoop connection" on public.whoop_connections;
create policy "users can view their own whoop connection"
  on public.whoop_connections for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "users can create their own whoop connection" on public.whoop_connections;
create policy "users can create their own whoop connection"
  on public.whoop_connections for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "users can update their own whoop connection" on public.whoop_connections;
create policy "users can update their own whoop connection"
  on public.whoop_connections for update
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "users can delete their own whoop connection" on public.whoop_connections;
create policy "users can delete their own whoop connection"
  on public.whoop_connections for delete
  to authenticated
  using (user_id = auth.uid());
