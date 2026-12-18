-- Level Up Athletics — migration 015: Training sessions (Liftoff-style flow for skills).
-- Run this in the SQL Editor after 014_training_library.sql has been applied.
-- Safe to run more than once.

create table if not exists public.skill_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  sport text not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create table if not exists public.session_skills (
  id uuid primary key default gen_random_uuid(),
  skill_session_id uuid not null references public.skill_sessions (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.skill_logs add column if not exists skill_session_id uuid references public.skill_sessions (id) on delete cascade;
alter table public.skill_logs add column if not exists is_confirmed boolean not null default true;

create or replace function public.owns_skill_session(p_skill_session_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.skill_sessions
    where id = p_skill_session_id and user_id = auth.uid()
  );
$$;

alter table public.skill_sessions enable row level security;
alter table public.session_skills enable row level security;

drop policy if exists "users can view their own skill sessions" on public.skill_sessions;
create policy "users can view their own skill sessions"
  on public.skill_sessions for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "users can create their own skill sessions" on public.skill_sessions;
create policy "users can create their own skill sessions"
  on public.skill_sessions for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "users can update their own skill sessions" on public.skill_sessions;
create policy "users can update their own skill sessions"
  on public.skill_sessions for update
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "users can delete their own skill sessions" on public.skill_sessions;
create policy "users can delete their own skill sessions"
  on public.skill_sessions for delete
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "users can view their own session skills" on public.session_skills;
create policy "users can view their own session skills"
  on public.session_skills for select
  to authenticated
  using (public.owns_skill_session(skill_session_id));

drop policy if exists "users can add their own session skills" on public.session_skills;
create policy "users can add their own session skills"
  on public.session_skills for insert
  to authenticated
  with check (public.owns_skill_session(skill_session_id));

drop policy if exists "users can delete their own session skills" on public.session_skills;
create policy "users can delete their own session skills"
  on public.session_skills for delete
  to authenticated
  using (public.owns_skill_session(skill_session_id));
